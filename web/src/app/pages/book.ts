import { Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  Book, Books, Courses, ImportFile, LEVELS, Level, Phrase, PhrasePage, Review, Session, TranslationStatus, errorMessage,
} from '../api';
import { bookName, levelName } from '../book-name';
import { Draft, TranslationField } from '../translation-fields';

const MAX_BYTES = 5 * 1024 * 1024;
const EMPTY: Draft = { text: '', automatic: false };

type Dialog = { kind: 'close' } | { kind: 'settings' } | { kind: 'delete' } | { kind: 'delete-phrase'; phrase: Phrase };

/** A book: writing it, importing into it, checking its translations and closing it. */
@Component({
  imports: [RouterLink, TranslationField],
  template: `
    <div class="page">
      <nav class="row between">
        <a class="link" routerLink="/">Volver al inicio</a>
        @if (book(); as current) {
          <div class="row">
            <a class="link" [href]="'/api/books/' + current.id + '/export'">Exportar</a>
            @if (!current.standard) {
              <button type="button" class="link" (click)="open({ kind: 'settings' })">Ajustes del libro</button>
              <button type="button" class="link" (click)="open({ kind: 'delete' })">Borrar el libro</button>
            }
          </div>
        }
      </nav>
      @if (!dialog()) { <p role="alert" class="error">{{ error() }}</p> }
      <p role="status" class="notice-line">{{ notice() }}</p>

      @if (book(); as current) {
        <div class="row between">
          <div>
            <span class="hint">
              @if (current.standard) { Libro de situaciones, no se puede cambiar }
              @else { {{ current.collection }} · {{ current.closed ? levelName(current.level) : 'sin cerrar' }} }
            </span>
            <h1>{{ current.standard ? current.title : name(current) }}</h1>
          </div>
          @if (!current.closed) {
            <button type="button" class="primary" [disabled]="!current.phraseCount" (click)="open({ kind: 'close' })">Cerrar el libro</button>
          }
        </div>

        <div class="columns">
          @if (!current.standard) {
            <div class="stack wide">
              <form class="stack panel" (submit)="add($event)" aria-labelledby="add-title">
                <h2 id="add-title">Añadir una frase</h2>
                <label class="field">
                  <span>{{ session.languageName(current.baseLanguage) }}</span>
                  <textarea rows="2" maxlength="500" [value]="source()" (input)="source.set($any($event.target).value)"></textarea>
                </label>
                @for (lang of languages(); track lang) {
                  <app-translation-field [from]="current.baseLanguage" [lang]="lang" [source]="source()"
                    [draft]="draft(lang)" (draftChange)="setDraft(lang, $event)" />
                }
                <button class="primary start" [disabled]="busy() || !source().trim()">Añadir la frase</button>
              </form>
            </div>
            <section class="stack side" aria-labelledby="import-title">
              <h2 id="import-title">O importa un fichero</h2>
              <label class="field">
                <span>Texto (una frase por línea), JSON, Excel o CSV</span>
                <input type="file" accept=".txt,.json,.csv,.xlsx" (change)="pick($event)" />
              </label>
              <span class="hint">El texto se traduce al cerrar el libro. El JSON necesita al menos una traducción por frase y entra validado.</span>
              @if (review(); as found) {
                <div class="notice stack" role="status">
                  <span>Frases nuevas: {{ found.phrases }}. Con traducción: {{ found.translated }}.
                    Repetidas: {{ found.duplicates }}.
                    @if (found.completed) { Traducciones que se añaden a frases que ya estaban: {{ found.completed }}. }</span>
                  <button type="button" class="primary" [disabled]="busy() || (!found.phrases && !found.completed)"
                    (click)="confirm(found)">Importar</button>
                </div>
              }
            </section>
          }
        </div>

        @if (data(); as page) {
          <h2>{{ page.total === 1 ? '1 frase' : page.total + ' frases' }}</h2>
          <ol class="entries">
            @for (phrase of page.phrases; track phrase.id) {
              <li>
                @if (editing() === phrase.id) {
                  <form class="stack grow" (submit)="correct($event, phrase)">
                    <label class="field">
                      <span>{{ session.languageName(current.baseLanguage) }}</span>
                      <textarea name="source" rows="2" maxlength="500" [value]="phrase.text[current.baseLanguage] ?? ''"></textarea>
                    </label>
                    @for (lang of languages(); track lang) {
                      <app-translation-field [from]="current.baseLanguage" [lang]="lang"
                        [source]="phrase.text[current.baseLanguage] ?? ''" [draft]="draft(lang, true)" (draftChange)="setDraft(lang, $event, true)" />
                    }
                    <div class="row">
                      <button class="primary" [disabled]="busy()">Guardar</button>
                      <button type="button" (click)="editing.set('')">Cancelar</button>
                    </div>
                  </form>
                } @else {
                  <div class="grow">
                    <strong>{{ phrase.text[current.baseLanguage] }}</strong>
                    @for (lang of languages(); track lang) {
                      <div class="row translation-line">
                        <span class="hint">{{ session.languageName(lang) }}:</span>
                        <span [lang]="lang">{{ phrase.text[lang] || (current.closed ? 'pendiente' : 'se traduce al cerrar') }}</span>
                        @if (!current.standard && phrase.automatic.includes(lang)) {
                          <label class="inline"><input type="checkbox" (change)="validate(phrase, lang)" /> validar</label>
                        }
                      </div>
                    }
                  </div>
                  @if (!current.standard) {
                    <div class="row">
                      <button type="button" class="link" (click)="edit(phrase)">Corregir</button>
                      <button type="button" class="link" (click)="open({ kind: 'delete-phrase', phrase })">Borrar</button>
                    </div>
                  }
                }
              </li>
            }
          </ol>
          @if (page.pages > 1) {
            <nav class="row center" aria-label="Páginas">
              <button type="button" [disabled]="page.page === 1" (click)="goTo(page.page - 1)">Anterior</button>
              <span>Página {{ page.page }} de {{ page.pages }}</span>
              <button type="button" [disabled]="page.page === page.pages" (click)="goTo(page.page + 1)">Siguiente</button>
            </nav>
          }
        }
      }
    </div>

    <dialog #dialogElement closedby="any" aria-labelledby="dialog-title" (close)="dialog.set(null)">
      @if (dialog(); as current) {
        <form class="stack" (submit)="submit($event)">
          @switch (current.kind) {
            @case ('close') {
              <h2 id="dialog-title">¿Das por cerrado el libro?</h2>
              <p>Podrás seguir añadiendo y corrigiendo frases después.</p>
              <label class="inline">
                <span>Nivel</span>
                <select name="level">
                  @for (level of levels; track level) { <option [value]="level">{{ levelName(level) }}</option> }
                </select>
              </label>
            }
            @case ('settings') {
              <h2 id="dialog-title">Ajustes del libro</h2>
              <label class="field"><span>Nombre (opcional)</span><input name="title" maxlength="200" [value]="book()!.title" /></label>
              <label class="field"><span>Colección</span><input name="collection" maxlength="200" [value]="book()!.collection" /></label>
              <label class="inline">
                <span>Nivel</span>
                <select name="level">
                  @for (level of levels; track level) {
                    <option [value]="level" [selected]="level === book()!.level">{{ levelName(level) }}</option>
                  }
                </select>
              </label>
            }
            @case ('delete') {
              <h2 id="dialog-title">¿Borrar este libro?</h2>
              <p>Se borran sus {{ book()!.phraseCount }} frases, también de tus aprendizajes. No se puede deshacer.</p>
            }
            @case ('delete-phrase') {
              <h2 id="dialog-title">¿Borrar esta frase?</h2>
              <p>{{ current.phrase.text[book()!.baseLanguage] }}</p>
            }
          }
          <p role="alert" class="error">{{ error() }}</p>
          <div class="row end">
            <button type="button" (click)="closeDialog()">Cancelar</button>
            <button class="primary" [disabled]="busy()">
              {{ current.kind === 'close' ? 'Sí, cerrar' : current.kind === 'settings' ? 'Guardar' : 'Borrar' }}
            </button>
          </div>
        </form>
      }
    </dialog>

    <dialog #waitElement aria-labelledby="wait-title" closedby="none">
      <div class="stack">
        <h2 id="wait-title">Espera, estamos creando el libro</h2>
        @for (job of jobs(); track job.lang) {
          <label class="field">
            <span>{{ session.languageName(job.lang) }}: {{ job.status.done }} de {{ job.status.total }}
              @if (job.status.status === 'error') { <span class="error">{{ job.status.message }}</span> }</span>
            <progress [value]="job.status.done" [max]="job.status.total"></progress>
          </label>
        }
        <div class="row end"><button type="button" (click)="finish()">No esperar</button></div>
      </div>
    </dialog>
  `,
})
export class BookPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  private readonly router = inject(Router);
  private readonly dialogElement = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');
  private readonly waitElement = viewChild.required<ElementRef<HTMLDialogElement>>('waitElement');
  readonly id = input.required<string>();
  protected readonly levels: Level[] = LEVELS;
  protected readonly name = bookName;
  protected readonly levelName = levelName;
  protected readonly book = signal<Book | null>(null);
  protected readonly data = signal<PhrasePage | null>(null);
  protected readonly source = signal('');
  private readonly added = signal<Record<string, Draft>>({});
  private readonly edited = signal<Record<string, Draft>>({});
  protected readonly editing = signal('');
  protected readonly review = signal<Review | null>(null);
  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly jobs = signal<{ lang: string; status: TranslationStatus }[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  /** The languages the book is translated into. */
  protected readonly languages = computed(() => {
    const book = this.book();
    if (!book) return [];
    return [...new Set([...book.targets, ...Object.keys(book.languages)])].filter((lang) => lang !== book.baseLanguage);
  });
  private gone = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.gone = true));
  }

  ngOnInit() {
    void this.run(() => this.load(1));
  }

  private async load(page: number) {
    this.book.set(await this.books.get(this.id()));
    this.data.set(await this.books.phrases(this.id(), page));
  }

  private reload() {
    return this.load(this.data()?.page ?? 1);
  }

  protected goTo(page: number) {
    this.editing.set('');
    void this.run(() => this.load(page));
  }

  private async run(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected draft(lang: string, editing = false): Draft {
    return (editing ? this.edited : this.added)()[lang] ?? EMPTY;
  }

  protected setDraft(lang: string, draft: Draft, editing = false) {
    (editing ? this.edited : this.added).update((drafts) => ({ ...drafts, [lang]: draft }));
  }

  protected add(event: Event) {
    event.preventDefault();
    const book = this.book()!;
    const written = this.languages().filter((lang) => this.draft(lang).text.trim());
    const entry = {
      text: Object.fromEntries([[book.baseLanguage, this.source()], ...written.map((lang) => [lang, this.draft(lang).text])]),
      automatic: written.filter((lang) => this.draft(lang).automatic),
    };
    void this.run(async () => {
      const result = await this.books.addEntries(book.id, [entry]);
      this.notice.set(result.added ? '' : 'Esa frase ya estaba en el libro.');
      this.source.set('');
      this.added.set({});
      // The new phrase is at the end.
      await this.load(1);
      if (this.data()!.pages > 1) await this.load(this.data()!.pages);
    });
  }

  protected edit(phrase: Phrase) {
    this.edited.set(
      Object.fromEntries(
        this.languages().map((lang) => [lang, { text: phrase.text[lang] ?? '', automatic: phrase.automatic.includes(lang) }]),
      ),
    );
    this.editing.set(phrase.id);
  }

  protected correct(event: Event, phrase: Phrase) {
    event.preventDefault();
    const book = this.book()!;
    const source = String(new FormData(event.target as HTMLFormElement).get('source')).trim();
    void this.run(async () => {
      // The original first: changing it throws away the machine translations of the old one.
      const rewritten = !!source && source !== phrase.text[book.baseLanguage];
      if (rewritten) await this.books.setText(book.id, phrase.id, book.baseLanguage, source);
      for (const lang of this.languages()) {
        const { text, automatic } = this.draft(lang, true);
        const changed = text.trim() && text.trim() !== phrase.text[lang];
        // What the translator proposed and nobody touched stays without validating.
        if (changed) await this.books.setText(book.id, phrase.id, lang, text, automatic);
      }
      this.editing.set('');
      await this.reload();
    });
  }

  protected validate(phrase: Phrase, lang: string) {
    void this.run(async () => {
      await this.books.validate(this.id(), phrase.id, lang);
      await this.reload();
    });
  }

  protected pick(event: Event) {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    this.review.set(null);
    this.error.set('');
    if (!file) return;
    if (file.size > MAX_BYTES) return this.error.set('El fichero supera los 5 MB.');
    void this.run(async () => this.review.set(await this.books.reviewImport(await this.read(file))));
  }

  /** The kind of file is told by what it holds, and by its name for spreadsheets. */
  private async read(file: File): Promise<ImportFile> {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const extension = file.name.split('.').pop()!.toLowerCase();
    const start = (await file.slice(0, 200).text()).replace(/^\uFEFF/, '').trimStart();
    const format: ImportFile['format'] =
      extension === 'xlsx' ? 'xlsx' : /^[[{]/.test(start) ? 'json' : extension === 'csv' ? 'csv' : 'txt';
    return {
      content: url.slice(url.indexOf(',') + 1),
      encoding: 'base64',
      format,
      baseLanguage: this.book()!.baseLanguage,
      bookId: this.id(),
    };
  }

  protected confirm(found: Review) {
    void this.run(async () => {
      const result = await this.books.confirmImport(found.importId);
      this.review.set(null);
      this.notice.set(`Frases añadidas: ${result.added}. Repetidas: ${result.duplicates}.`);
      await this.load(1);
    });
  }

  protected open(dialog: Dialog) {
    this.error.set('');
    this.dialog.set(dialog);
    this.dialogElement().nativeElement.showModal();
  }

  protected closeDialog() {
    this.dialogElement().nativeElement.close();
  }

  protected submit(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const dialog = this.dialog()!;
    const book = this.book()!;
    void this.run(async () => {
      switch (dialog.kind) {
        case 'close': {
          await this.books.close(book.id, data.get('level') as Level);
          this.closeDialog();
          await this.wait();
          return;
        }
        case 'settings':
          await this.books.update(book.id, {
            title: String(data.get('title')),
            collection: String(data.get('collection')),
            level: data.get('level') as Level,
          });
          break;
        case 'delete':
          await this.books.remove(book.id);
          this.closeDialog();
          await this.router.navigateByUrl('/');
          return;
        case 'delete-phrase':
          await this.books.removePhrase(book.id, dialog.phrase.id);
          break;
      }
      this.closeDialog();
      await this.reload();
    });
  }

  /** Follows the translation of the closed book until it is done, or until the person stops waiting. */
  private async wait() {
    await this.load(1);
    const langs = this.languages();
    const element = this.waitElement().nativeElement;
    this.jobs.set([]);
    element.showModal();
    while (element.open && !this.gone) {
      const jobs = await Promise.all(langs.map(async (lang) => ({ lang, status: await this.books.translation(this.id(), lang) })));
      this.jobs.set(jobs);
      if (jobs.every((job) => job.status.status === 'done')) return this.finish();
      // With nothing left running, the person reads what failed and leaves.
      if (jobs.every((job) => job.status.status !== 'running')) return;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  protected async finish() {
    const element = this.waitElement().nativeElement;
    if (!element.open) return;
    element.close();
    if (this.gone) return;
    const [books, courses] = await Promise.all([this.books.list(), this.courses.list()]);
    const firstBook = books.filter((book) => book.closed).length === 1 && !courses.length;
    await this.router.navigateByUrl('/', { state: { firstBook } });
  }
}
