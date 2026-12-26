import { Component, DestroyRef, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Book, Books, Session, ShownError, TranslationStatus, errorMessage } from './api';

interface Fill {
  lang: string;
  step: 'checking' | 'complete' | 'ask' | 'running' | 'done' | 'failed';
  done: number;
  total: number;
  /** The first phrases without translation, when only some are missing. */
  missing: string[];
  message: string;
}

/** Translates a whole book into a language: says what is missing and keeps the page blocked until it is done. */
@Component({
  selector: 'app-book-translate',
  template: `
    <dialog #element [attr.closedby]="blocked() ? 'none' : 'any'" aria-labelledby="translate-title" [attr.aria-busy]="blocked()"
      (cancel)="keepOpen($event)" (close)="closed()">
      @if (fill(); as now) {
        <div class="stack">
          @switch (now.step) {
            @case ('checking') {
              <h2 id="translate-title" tabindex="-1" autofocus>Comprobando qué frases faltan…</h2>
            }
            @case ('complete') {
              <h2 id="translate-title">Las frases ya están traducidas al {{ language() }}</h2>
              <p>{{ now.total === 1 ? 'Su única frase ya tiene' : 'Sus ' + now.total + ' frases ya tienen' }} traducción. No hay nada que traducir.</p>
            }
            @case ('ask') {
              <h2 id="translate-title">¿Traducir las frases al {{ language() }}?</h2>
              @if (now.done) {
                <p>{{ left() === 1 ? 'Falta 1 frase' : 'Faltan ' + left() + ' frases' }} de {{ now.total }}. Las que ya están traducidas no se tocan.</p>
                <ul class="missing">
                  @for (text of now.missing; track $index) { <li>{{ text }}</li> }
                </ul>
                @if (left() > now.missing.length) { <p class="hint">Y {{ left() - now.missing.length }} más.</p> }
              } @else {
                <p>{{ now.total === 1 ? 'Se va a traducir su única frase.' : 'Se van a traducir sus ' + now.total + ' frases.' }}</p>
              }
              <p class="hint">Mientras se traduce no podrás hacer nada más en esta página.</p>
            }
            @case ('running') {
              <h2 id="translate-title" tabindex="-1">Traduciendo las frases al {{ language() }}</h2>
              <p class="translate-percent">{{ percent() }} %</p>
              <progress [value]="now.done" [max]="now.total" [attr.aria-label]="'Traducido al ' + language()"></progress>
              <p>{{ now.done }} de {{ now.total }} frases</p>
              <p class="hint">Espera a que termine para seguir. Puede tardar unos minutos.</p>
            }
            @case ('done') {
              <h2 id="translate-title">Listo, las frases están traducidas al {{ language() }}</h2>
              <p>{{ now.total === 1 ? 'Su única frase ya tiene' : 'Sus ' + now.total + ' frases ya tienen' }} traducción.</p>
            }
            @case ('failed') {
              <h2 id="translate-title">No se ha podido terminar de traducir al {{ language() }}</h2>
              <p role="alert" class="error">{{ now.message }}</p>
              <p class="hint">Lo que ya estaba traducido queda guardado.</p>
            }
          }
          @if (!blocked()) {
            <div class="row end">
              @if (now.step === 'ask' || now.step === 'failed') {
                <button type="button" (click)="close()">{{ now.step === 'ask' ? 'Cancelar' : 'Cerrar' }}</button>
                <button type="button" class="primary" (click)="start(now.lang)">{{ now.step === 'ask' ? 'Traducir' : 'Volver a intentarlo' }}</button>
              } @else {
                <button type="button" class="primary" (click)="close()">Entendido</button>
              }
            </div>
          }
        </div>
      }
    </dialog>
  `,
  styles: `:host { display: contents; }`,
})
export class BookTranslate {
  private readonly books = inject(Books);
  private readonly session = inject(Session);
  private readonly element = viewChild.required<ElementRef<HTMLDialogElement>>('element');
  readonly book = input.required<Book>();
  /** The book has new translations. */
  readonly changed = output();
  /** The person has read how it ended, or has cancelled. */
  readonly ended = output();
  protected readonly fill = signal<Fill | null>(null);
  /** The language being asked about or translated, or nothing. */
  readonly lang = computed(() => this.fill()?.lang ?? '');
  protected readonly blocked = computed(() => ['checking', 'running'].includes(this.fill()?.step ?? ''));
  protected readonly language = computed(() => this.session.languageName(this.lang()).toLowerCase());
  protected readonly left = computed(() => (this.fill()?.total ?? 0) - (this.fill()?.done ?? 0));
  /** Rounded down, so it only says 100 when nothing is missing. */
  protected readonly percent = computed(() => {
    const { done, total } = this.fill()!;
    return total ? Math.floor((100 * done) / total) : 100;
  });
  private gone = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.gone = true));
  }

  /** Looks at what the book lacks in a language and asks before translating it. */
  async ask(lang: string) {
    if (this.fill()) return;
    this.show(lang, { step: 'checking' });
    try {
      const status = await this.books.translation(this.book().id, lang);
      if (status.status === 'running') return await this.follow(lang, status);
      const missing = status.done && status.done < status.total ? await this.books.missing(this.book().id, lang) : [];
      this.show(lang, { ...this.counts(status), missing, step: status.done === status.total ? 'complete' : 'ask' });
    } catch (error) {
      this.show(lang, { step: 'failed', message: errorMessage(error) });
    }
  }

  /** Has the server translate what is missing; from then on it is kept complete. */
  async start(lang: string) {
    if (this.blocked()) return;
    this.show(lang, { step: 'checking' });
    await this.follow(lang);
  }

  /** Blocks the page again when it is opened while the book is still being translated. */
  async resume(langs: string[]) {
    for (const lang of langs) {
      const status = await this.books.translation(this.book().id, lang);
      if (this.gone || (this.fill() && this.fill()!.step !== 'done')) return;
      if (status.status === 'running') await this.follow(lang, status);
    }
  }

  protected close() {
    this.element().nativeElement.close();
    // The dialog says it is closed a little later, and another language can be chosen before.
    this.clear();
  }

  /** For the browsers that do not know `closedby`. */
  protected keepOpen(event: Event) {
    if (this.blocked()) event.preventDefault();
  }

  protected closed() {
    if (!this.element().nativeElement.open) this.clear();
  }

  private clear() {
    if (!this.fill()) return;
    this.fill.set(null);
    this.ended.emit();
  }

  private async follow(lang: string, status?: TranslationStatus) {
    const { id } = this.book();
    try {
      status ??= await this.books.translate(id, lang);
      while (status.status !== 'done' && !this.gone) {
        if (status.status === 'error') throw new ShownError(status.message);
        this.show(lang, { ...this.counts(status), step: 'running' });
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (this.gone) return;
        status = await this.books.translation(id, lang);
        if (status.status === 'pending') status = await this.books.translate(id, lang);
      }
      this.show(lang, { ...this.counts(status), step: 'done' });
    } catch (error) {
      this.show(lang, { step: 'failed', message: errorMessage(error) });
    }
    if (!this.gone) this.changed.emit();
  }

  private counts({ done, total }: TranslationStatus) {
    return { done, total };
  }

  private show(lang: string, fill: Partial<Fill> & Pick<Fill, 'step'>) {
    if (this.gone) return;
    this.fill.set({ lang, done: 0, total: 0, missing: [], message: '', ...fill });
    const element = this.element().nativeElement;
    if (!element.open) element.showModal();
  }
}
