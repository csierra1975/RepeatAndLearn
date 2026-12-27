import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Books, Entry, Session, errorMessage } from './api';
import { LengthLimit, MAX_PHRASE, MAX_TRANSLATION, tooLong } from './length-limit';

/**
 * Adds a phrase step by step: it is written in one's own language and then each other language, one at a
 * time, by hand or asked to the translator, and validated.
 */
@Component({
  selector: 'app-phrase-adder',
  imports: [LengthLimit],
  template: `
    <form class="stack panel" (submit)="save($event)" aria-labelledby="add-title">
      <h2 id="add-title">Añadir una frase</h2>
      <label class="field">
        <span>Frase en {{ name(from()) }}</span>
        <textarea name="source" rows="2" [appLimit]="max.phrase" required data-ask="Escribe la frase." [value]="source()"
          (input)="source.set($any($event.target).value)"></textarea>
      </label>

      @for (one of done(); track one.lang) {
        <div class="validated">
          <div class="grow">
            <small>✓ {{ capital(one.lang) }}</small>
            <span [lang]="one.lang">{{ one.text }}</span>
          </div>
          <button type="button" class="link" [attr.aria-label]="'Cambiar ' + name(one.lang)" (click)="change(one.lang)">Cambiar</button>
        </div>
      }

      @if (open(); as now) {
        <label class="inline">
          <span>Idioma</span>
          <select (change)="pick($any($event.target).value)">
            <option value="" disabled [selected]="!now.lang">Elige idioma</option>
            @for (option of free(); track option.code) {
              <option [value]="option.code" [selected]="option.code === now.lang">{{ option.name }}</option>
            }
          </select>
        </label>
        @if (now.lang) {
          <label class="field">
            <span>Frase en {{ name(now.lang) }}</span>
            <textarea rows="2" [appLimit]="max.translation" [lang]="now.lang" [value]="now.text" (input)="write($any($event.target).value)"></textarea>
          </label>
          <div class="row">
            <button type="button" class="primary" [disabled]="!now.text.trim() || translating() || !!over(now.text)" (click)="validate()">Validar</button>
            <button type="button" [disabled]="translating() || !source().trim()" (click)="translate()">
              {{ translating() ? 'Traduciendo…' : 'Traducir' }}
            </button>
            <button type="button" class="link" (click)="open.set(null)">Quitar</button>
          </div>
        } @else {
          <button type="button" class="link start" (click)="open.set(null)">Cancelar</button>
        }
      } @else if (free().length) {
        <div class="row">
          @for (lang of usual(); track lang) {
            <button type="button" class="add-language" (click)="pick(lang)">+ {{ capital(lang) }}</button>
          }
          <button type="button" class="add-language" (click)="pick('')">
            {{ usual().length ? '+ Otro idioma' : done().length ? '+ Añadir otro idioma' : '+ Añadir idioma' }}
          </button>
        </div>
      }

      @if (failed()) { <p role="alert" class="error">{{ failed() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (open()?.text) { <p class="hint">Valida el idioma para poder guardar la frase.</p> }
      <button class="primary start" [disabled]="busy() || translating() || !!open()?.text">Guardar la frase</button>
    </form>
  `,
  styles: `
    :host { display: block; }
    .validated { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 14px; background: var(--good-bg); }
    .validated small { display: block; color: var(--good); font-weight: 700; }
    .add-language { flex: 1 1 140px; border-style: dashed; }
  `,
})
export class PhraseAdder {
  protected readonly max = { phrase: MAX_PHRASE, translation: MAX_TRANSLATION };
  protected readonly over = (text: string) => tooLong(text, MAX_TRANSLATION);
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  /** The language the phrases are written in. */
  readonly from = input.required<string>();
  /** The languages the list already has, offered with one touch. */
  readonly languages = input.required<string[]>();
  readonly busy = input(false);
  /** Why the phrase could not be saved. */
  readonly error = input('');
  readonly added = output<Entry>();

  protected readonly source = signal('');
  protected readonly done = signal<{ lang: string; text: string; automatic: boolean }[]>([]);
  protected readonly open = signal<{ lang: string; text: string; automatic: boolean } | null>(null);
  readonly translating = signal(false);
  protected readonly failed = signal('');
  protected readonly free = computed(() =>
    this.session.languages().filter((language) => language.code !== this.from() && !this.done().some((one) => one.lang === language.code)),
  );
  protected readonly usual = computed(() => this.languages().filter((lang) => this.free().some((language) => language.code === lang)));

  protected name(lang: string) {
    return this.session.languageName(lang).toLowerCase();
  }

  protected capital(lang: string) {
    return this.session.languageName(lang);
  }

  protected pick(lang: string) {
    this.failed.set('');
    this.open.set({ lang, text: '', automatic: false });
  }

  protected write(text: string) {
    this.open.update((now) => now && { ...now, text, automatic: false });
  }

  protected validate() {
    const now = this.open()!;
    this.done.update((done) => [...done, { lang: now.lang, text: now.text.trim(), automatic: false }]);
    this.open.set(null);
  }

  protected change(lang: string) {
    const one = this.done().find((other) => other.lang === lang)!;
    this.done.update((done) => done.filter((other) => other.lang !== lang));
    this.open.set({ ...one });
  }

  protected async translate() {
    const lang = this.open()!.lang;
    this.translating.set(true);
    this.failed.set('');
    try {
      const { text } = await this.books.translateText(this.from(), lang, this.source());
      // The language may have been changed or taken away while the translator worked.
      this.open.update((now) => (now?.lang === lang ? { lang, text, automatic: true } : now));
    } catch (error) {
      this.failed.set(errorMessage(error));
    } finally {
      this.translating.set(false);
    }
  }

  private form?: HTMLFormElement;

  protected save(event: Event) {
    event.preventDefault();
    this.form = event.target as HTMLFormElement;
    const done = this.done();
    this.added.emit({
      text: Object.fromEntries([[this.from(), this.source()], ...done.map((one) => [one.lang, one.text])]),
      automatic: done.filter((one) => one.automatic).map((one) => one.lang),
    });
  }

  /** Empty again, once the phrase has been saved. */
  reset() {
    // Otherwise the field just emptied would show as one the person left empty.
    this.form?.reset();
    this.source.set('');
    this.done.set([]);
    this.open.set(null);
    this.failed.set('');
  }
}
