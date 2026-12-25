import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage } from './api';
import { Lookup, Notebook, sayUrl, wordKey } from './notebook';
import { Picked } from './words';

/** What a word means, how it sounds, and the button that saves it. */
@Component({
  selector: 'app-word-card',
  imports: [RouterLink],
  template: `
    <dialog #dialog class="word-card" closedby="any" aria-labelledby="word-title">
      @if (picked(); as word) {
        <div class="row between">
          <h2 id="word-title" [lang]="word.lang">{{ word.word }}</h2>
          <button type="button" class="round" aria-label="Cerrar" (click)="dialog.close()">✕</button>
        </div>
        @if (found(); as entry) {
          @if (entry.word.toLowerCase() !== word.word.toLowerCase()) {
            <p class="hint">Forma de <strong [lang]="word.lang">{{ entry.word }}</strong></p>
          }
          @for (meaning of entry.meanings; track $index) {
            <p>@if (meaning.part) {<strong>{{ meaning.part }}: </strong>}<span [lang]="entry.to">{{ meaning.translations.join(', ') }}</span></p>
          }
          @if (entry.source === 'traductor') {
            <p class="hint">Traducción automática de la palabra sola: revísala antes de guardarla.</p>
          }
        } @else if (!error()) {
          <p role="status">Buscando…</p>
        }
        <div class="row">
          <button type="button" (click)="listen(1)">▶ Escuchar</button>
          <button type="button" (click)="listen(0.65)">▶ Despacio</button>
        </div>
        @if (already(); as kept) {
          <p class="kept">✓ Ya está en tu vocabulario: <strong [lang]="kept.lang">{{ kept.word }}</strong>, {{ kept.meaning }}</p>
          <a class="button" routerLink="/cuaderno" [queryParams]="{ tab: 'vocabulario', palabra: kept.id }" (click)="dialog.close()">Ver en Mi cuaderno</a>
        } @else if (found() && (word.lang === learn() || word.lang === speak())) {
          <form class="stack" (submit)="save($event)">
            <label class="field">
              <span>Se guardará en tu vocabulario</span>
              <input name="word" required data-ask="Escribe la palabra." maxlength="60" [value]="saveWord()" [lang]="learn()" />
              <input name="meaning" required data-ask="Escribe el significado." maxlength="300" [value]="saveMeaning()" [lang]="speak()" aria-label="Significado" />
            </label>
            <button class="primary" [disabled]="busy()">Añadir a vocabulario</button>
          </form>
        }
        <p role="alert" class="error">{{ error() }}</p>
      }
    </dialog>
  `,
})
export class WordCard {
  private readonly session = inject(Session);
  private readonly notebook = inject(Notebook);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly picked = signal<Picked | null>(null);
  protected readonly found = signal<Lookup | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  /** The word in the vocabulary, when what would be saved is already there. */
  protected readonly already = computed(() => {
    const word = this.picked();
    if (!word) return undefined;
    const found = this.found();
    const spellings = word.lang === this.speak() ? [] : [word.word];
    if (found && (word.lang === this.speak() || word.lang === this.learn())) spellings.push(this.saveWord());
    return spellings.map((spelling) => this.notebook.saved().get(wordKey(this.learn(), spelling))).find(Boolean);
  });
  private phraseId: string | undefined;

  protected speak = () => this.session.profile()!.speakLanguage;
  protected learn = () => this.session.profile()!.learnLanguage;

  /** A word of the language being learned is saved as it is; one of your own, by its translation. */
  private readonly own = () => this.picked()!.lang === this.speak();
  protected saveWord = () => (this.own() ? this.found()!.meanings[0]!.translations[0]! : this.found()!.word);
  protected saveMeaning = () =>
    this.own()
      ? this.picked()!.word
      : [...new Set(this.found()!.meanings.flatMap((meaning) => meaning.translations))].slice(0, 4).join(', ').slice(0, 300);

  async open(picked: Picked, phraseId?: string) {
    this.phraseId = phraseId;
    this.picked.set(picked);
    this.found.set(null);
    this.error.set('');
    const dialog = this.dialog().nativeElement;
    // On a wide screen the card opens next to the word; on a phone it comes up from the bottom.
    dialog.style.setProperty('--x', `${Math.max(16, Math.min(picked.x - 40, innerWidth - 376))}px`);
    dialog.style.setProperty('--y', `${Math.max(16, Math.min(picked.y + 18, innerHeight - 480))}px`);
    if (!dialog.open) dialog.showModal();
    try {
      const found = await this.notebook.lookup(picked.word, picked.lang);
      if (this.picked() === picked) this.found.set(found);
    } catch (error) {
      if (this.picked() === picked) this.error.set(errorMessage(error));
    }
  }

  protected listen(rate: number) {
    const { word, lang } = this.picked()!;
    const audio = new Audio(sayUrl(lang, word));
    audio.defaultPlaybackRate = rate;
    audio.play().catch(() => this.error.set('No se ha podido reproducir. Inténtalo otra vez.'));
  }

  protected async save(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    const form = new FormData(event.target as HTMLFormElement);
    this.error.set('');
    this.busy.set(true);
    try {
      await this.notebook.addWord(String(form.get('word')), this.learn(), String(form.get('meaning')), this.phraseId);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
