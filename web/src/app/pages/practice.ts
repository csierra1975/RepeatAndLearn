import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, LEVELS, Level, PAGE_SIZES, Phrase, PhrasePage, Session, errorMessage } from '../api';
import { bookName, orderWarning } from '../book-name';
import { LanguagePair } from '../language-pair';

type Dialog =
  | { kind: 'edit'; phrase: Phrase }
  | { kind: 'delete-phrase'; phrase: Phrase }
  | { kind: 'delete-book' }
  | { kind: 'settings' };

@Component({
  imports: [LanguagePair, RouterLink],
  templateUrl: './practice.html',
})
export class PracticePage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  private readonly dialogElement = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');

  readonly id = input.required<string>();
  protected readonly levels = LEVELS;
  protected readonly sizes = PAGE_SIZES;
  protected readonly book = signal<Book | null>(null);
  private readonly allBooks = signal<Book[]>([]);
  protected readonly heading = computed(() => (this.book() ? bookName(this.book()!) : ''));
  protected readonly warning = signal('');
  protected readonly data = signal<PhrasePage | null>(null);
  protected readonly shown = signal<ReadonlySet<string>>(new Set());
  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly speak = computed(() => this.session.profile()!.speakLanguage);
  protected readonly learn = computed(() => this.session.profile()!.learnLanguage);
  protected readonly allShown = computed(() => {
    const phrases = this.data()?.phrases ?? [];
    return phrases.length > 0 && phrases.every((phrase) => this.shown().has(phrase.id));
  });
  protected readonly range = computed(() => {
    const data = this.data();
    if (!data?.phrases.length) return 'Este libro no tiene frases';
    const first = (data.page - 1) * this.book()!.phrasesPerPage + 1;
    return `Frases ${first} a ${first + data.phrases.length - 1} de ${data.total}`;
  });

  constructor() {
    const state = this.router.currentNavigation()?.extras.state;
    if (state?.['added'] !== undefined) {
      this.notice.set(`Frases añadidas: ${state['added']}. Repetidas, que no se han añadido: ${state['duplicates']}.`);
    }
  }

  ngOnInit() {
    void this.run(() => this.load(1));
  }

  private async run(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  private async load(page: number) {
    const book = await this.books.get(this.id());
    this.book.set(book);
    this.data.set(await this.books.phrases(book.id, page));
  }

  protected goTo(page: number) {
    this.shown.set(new Set());
    void this.run(() => this.load(page));
  }

  protected reveal(id: string) {
    this.shown.update((shown) => {
      const next = new Set(shown);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected toggleAll() {
    this.shown.set(new Set(this.allShown() ? [] : this.data()!.phrases.map((phrase) => phrase.id)));
  }

  protected hideAll() {
    this.shown.set(new Set());
  }

  protected open(dialog: Dialog) {
    this.error.set('');
    this.warning.set('');
    this.dialog.set(dialog);
    if (dialog.kind === 'settings') void this.run(async () => this.allBooks.set(await this.books.list()));
    this.dialogElement().nativeElement.showModal();
  }

  /** Warns before saving when the new level or collection changes the numbering. */
  protected preview(event: Event) {
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const book = this.book()!;
    const collection = String(form.get('collection'));
    const level = form.get('level') as Level;
    const moved = level !== book.level || collection !== book.collection;
    const others = this.allBooks().filter((other) => other.id !== book.id);
    this.warning.set(moved ? orderWarning(others, collection, level) : '');
  }

  protected close() {
    this.dialogElement().nativeElement.close();
  }

  protected async submit(event: Event) {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const dialog = this.dialog()!;
    const book = this.book()!;
    const page = this.data()!.page;
    await this.run(async () => {
      switch (dialog.kind) {
        case 'edit':
          // Only the texts that changed are sent, so untouched machine translations stay marked.
          for (const lang of [this.speak(), this.learn()]) {
            const text = String(form.get(lang) ?? '').trim();
            if (text && text !== dialog.phrase.text[lang]) await this.books.setText(book.id, dialog.phrase.id, lang, text);
          }
          break;
        case 'delete-phrase':
          await this.books.removePhrase(book.id, dialog.phrase.id);
          break;
        case 'delete-book':
          await this.books.remove(book.id);
          this.close();
          await this.router.navigateByUrl('/');
          return;
        case 'settings':
          await this.books.update(book.id, {
            collection: String(form.get('collection')),
            title: String(form.get('title')),
            level: form.get('level') as Level,
            phrasesPerPage: Number(form.get('phrasesPerPage')),
          });
          break;
      }
      this.close();
      await this.load(page);
    });
  }
}
