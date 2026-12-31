import { track } from '../telemetry';
import { Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { GrammarNote, Notebook, Notes, SavedItem, SavedPhrase, Word, sayUrl } from '../notebook';
import { focusNext } from '../focus';
import { bookName } from '../book-name';
import { WordCard } from '../word-card';
import { WordSearch } from '../word-search';
import { Words } from '../words';

type Tab = 'favoritas' | 'vocabulario' | 'notas';
type Dialog =
  | { kind: 'phrase-note'; phrase: SavedPhrase }
  | { kind: 'item-note'; note: GrammarNote }
  | { kind: 'section'; id: number | null; name: string }
  | { kind: 'note'; sectionId: number; id: number | null; content: string }
  | { kind: 'delete'; title: string; detail: string; work: () => Promise<unknown> };

/** Learned after being known on several different days. */
const LEARNED_STEP = 3;

function readReversed() {
  try {
    return localStorage.getItem('cards') === 'reversed';
  } catch {
    return false;
  }
}

@Component({
  imports: [RouterLink, WordCard, Words],
  templateUrl: './notebook.html',
})
export class NotebookPage {
  protected readonly session = inject(Session);
  private readonly notebook = inject(Notebook);
  private readonly router = inject(Router);
  private readonly dialogElement = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');
  readonly tab = input<string>();
  /** «1» opens the cards straight away. */
  readonly tarjetas = input<string>();
  /** The word arrived at from a phrase, shown and marked. */
  readonly palabra = input<string>();
  protected readonly current = computed<Tab>(() =>
    this.tab() === 'vocabulario' || this.tab() === 'notas' ? (this.tab() as Tab) : 'favoritas',
  );
  protected readonly speak = computed(() => this.session.profile()!.speakLanguage);
  protected readonly learn = computed(() => this.session.profile()!.learnLanguage);
  protected readonly favorites = signal<SavedPhrase[] | null>(null);
  protected readonly items = signal<SavedItem[]>([]);
  protected readonly words = signal<Word[] | null>(null);
  protected readonly notes = signal<Notes | null>(null);
  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly error = signal('');
  /** The cards of this round, the one on screen and whether its meaning is showing. */
  protected readonly cards = signal<Word[] | null>(null);
  protected readonly card = signal(0);
  protected readonly revealed = signal(false);
  /** Cards the other way round: the meaning shows first and the word has to be said. */
  protected readonly reversed = signal(readReversed());

  protected setReversed(reversed: boolean) {
    this.reversed.set(reversed);
    this.revealed.set(false);
    try {
      localStorage.setItem('cards', reversed ? 'reversed' : 'word');
    } catch {
      // Without storage it starts with the word.
    }
  }
  private answering = false;
  protected readonly dictionary = inject(WordSearch);
  protected readonly onlyFavorites = signal(false);
  protected readonly favoriteWords = computed(() => (this.words() ?? []).filter((word) => word.favorite));
  protected readonly listed = computed(() => (this.onlyFavorites() ? this.favoriteWords() : (this.words() ?? [])));
  protected readonly due = computed(() => (this.words() ?? []).filter((word) => word.due));
  protected readonly tabs: { id: Tab; name: string }[] = [
    { id: 'favoritas', name: 'Favoritas' },
    { id: 'vocabulario', name: 'Vocabulario' },
    { id: 'notas', name: 'Notas' },
  ];

  constructor() {
    // Vocabulary belongs to the language being learned, so it is read again when that changes.
    effect(() => {
      this.session.pairSaved();
      untracked(() => void this.load());
    });
    // Words saved or removed in the dictionary, which opens over this page.
    effect(() => {
      if (this.notebook.changed()) untracked(() => void this.attempt(async () => this.words.set(await this.notebook.words())));
    });
    effect(() => {
      const id = this.palabra();
      if (!id || this.current() !== 'vocabulario' || !this.words()) return;
      // After the list has been drawn.
      setTimeout(() => document.getElementById(`palabra-${id}`)?.scrollIntoView({ block: 'center' }));
    });
  }

  private async load() {
    await this.attempt(async () => {
      const [{ phrases, items }, words, notes] = await Promise.all([
        this.notebook.favorites(),
        this.notebook.words(),
        this.notebook.notes(),
      ]);
      this.favorites.set(phrases);
      this.items.set(items);
      this.words.set(words);
      this.notes.set(notes);
      this.cards.set(null);
      if (this.tarjetas() && this.due().length) this.startCards();
    });
  }

  private async attempt(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
      return true;
    } catch (error) {
      this.error.set(errorMessage(error));
      return false;
    }
  }

  protected show(tab: Tab) {
    void this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }

  protected where(phrase: SavedPhrase): string {
    return `${bookName({ number: phrase.bookNumber, title: phrase.bookTitle })} · página ${phrase.page}`;
  }

  protected original(phrase: SavedPhrase): string {
    return phrase.text[this.speak()] ?? Object.values(phrase.text)[0] ?? '';
  }

  private readonly audio = new Audio();

  private play(url: string) {
    this.audio.src = url;
    this.audio.play().catch(() => this.error.set('No se ha podido reproducir. Inténtalo otra vez.'));
  }

  protected playPhrase(phrase: SavedPhrase) {
    const lang = phrase.text[this.learn()] ? this.learn() : Object.keys(phrase.text)[0];
    this.play(`/api/books/${phrase.bookId}/phrases/${phrase.code}/audio/${lang}`);
  }

  protected say(lang: string, text: string) {
    this.play(sayUrl(lang, text));
  }

  protected async removeFavorite(phrase: SavedPhrase) {
    await this.attempt(async () => {
      await this.notebook.setFavorite(phrase.phraseId, false);
      this.favorites.update((all) => all!.filter((other) => other !== phrase));
    });
  }

  protected async removeItem(item: SavedItem) {
    await this.attempt(async () => {
      await this.notebook.removeItem(item.item);
      this.items.update((all) => all.filter((other) => other !== item));
    });
  }

  protected state(word: Word): { name: string; css: string } {
    if (word.fresh) return { name: 'Nueva', css: '' };
    if (word.lapsed) return { name: 'Cuesta', css: 'cuesta' };
    return word.step >= LEARNED_STEP ? { name: 'Aprendida', css: 'superada' } : { name: 'Bien', css: 'bien' };
  }

  protected startCards() {
    this.cards.set(this.due());
    this.card.set(0);
    this.revealed.set(false);
    focusNext('.flash [data-next]');
  }

  protected reveal() {
    this.revealed.set(true);
    focusNext('.flash [data-next]');
  }

  protected closeCards() {
    this.cards.set(null);
    focusNext('main h1');
  }

  /** The phrase the word came from, with the word left out. */
  protected gap(word: Word): string {
    if (!word.phrase) return '';
    const bare = word.word.replace(/^to /i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const gapped = word.phrase.replace(new RegExp(`(?<![\\p{L}\\p{M}])${bare}(?![\\p{L}\\p{M}])`, 'giu'), '___');
    return gapped === word.phrase ? '' : gapped;
  }

  protected async answer(knew: boolean) {
    if (this.answering) return;
    this.answering = true;
    const word = this.cards()![this.card()]!;
    if (await this.attempt(() => this.notebook.answer(word.id, knew))) {
      this.card.update((card) => card + 1);
      this.revealed.set(false);
      if (this.card() === this.cards()!.length) track('repaso_terminado', { frases: this.cards()!.length });
      focusNext('.flash [data-next]');
      await this.attempt(async () => this.words.set(await this.notebook.words()));
    }
    this.answering = false;
  }

  /** Favourite phrases whose note is unfolded. */
  protected readonly openNotes = signal(new Set<number | string>());

  protected pressNote(phrase: SavedPhrase) {
    if (!phrase.note) return this.open({ kind: 'phrase-note', phrase });
    this.openNotes.update((open) => {
      const next = new Set(open);
      if (!next.delete(phrase.phraseId)) next.add(phrase.phraseId);
      return next;
    });
  }

  protected open(dialog: Dialog) {
    this.error.set('');
    this.dialog.set(dialog);
    this.dialogElement().nativeElement.showModal();
  }

  protected close() {
    this.dialogElement().nativeElement.close();
  }

  protected async starWord(word: Word) {
    await this.attempt(async () => {
      await this.notebook.setWordFavorite(word, !word.favorite);
      this.words.update((all) => all!.map((other) => (other.id === word.id ? { ...other, favorite: !word.favorite } : other)));
    });
  }

  /** Its meanings and examples, and where it can be taken out of the vocabulary. */
  protected openWord(word: Word) {
    this.dictionary.open(word.word.replace(/^to /i, ''), word.lang);
  }

  protected removeSection(section: Notes['sections'][number]) {
    this.open({
      kind: 'delete',
      title: '¿Borrar esta sección?',
      detail: `${section.name}, con sus ${section.notes.length} notas`,
      work: () => this.notebook.removeSection(section.id),
    });
  }

  protected removeNote(note: { id: number; content: string }) {
    this.open({ kind: 'delete', title: '¿Borrar esta nota?', detail: note.content, work: () => this.notebook.removeNote(note.id) });
  }

  /** So that pressing twice does not save it twice. */
  protected readonly saving = signal(false);

  protected async submit(event: Event) {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const value = String(form.get('value') ?? '');
    const dialog = this.dialog()!;
    if (this.saving()) return;
    this.saving.set(true);
    const done = await this.attempt(() => {
      switch (dialog.kind) {
        case 'phrase-note':
          return this.notebook.setNote(dialog.phrase.phraseId, value);
        case 'item-note':
          return this.notebook.setItemNote(dialog.note.item, value);
        case 'section':
          return dialog.id ? this.notebook.renameSection(dialog.id, value) : this.notebook.addSection(value);
        case 'note':
          return dialog.id ? this.notebook.editNote(dialog.id, value) : this.notebook.addNote(dialog.sectionId, value);
        case 'delete':
          return dialog.work();
      }
    });
    this.saving.set(false);
    if (!done) return;
    this.close();
    await this.load();
  }
}
