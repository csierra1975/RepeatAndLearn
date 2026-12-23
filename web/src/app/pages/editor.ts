import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Added, Book, Books, LEVELS, Level, Review, Session, errorMessage, ImportFile } from '../api';
import { bookName, orderWarning } from '../book-name';

const MAX_BYTES = 5 * 1024 * 1024;

/** Creates a book, or adds phrases to the book given in the address. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page">
      <a class="link back" [routerLink]="id() ? ['/libros', id()] : ['/']">
        {{ id() ? 'Volver al libro' : 'Volver a los libros' }}
      </a>
      <h1>{{ heading() }}</h1>

      <div class="columns">
        <form #form class="stack wide" (submit)="save($event)">
          @if (!id()) {
            <label class="field">
              <span>Colección: elige una o escribe un nombre nuevo</span>
              <input name="collection" list="collections" maxlength="200" placeholder="General" autocomplete="off"
                (input)="collection.set($any($event.target).value)" />
            </label>
            <datalist id="collections">
              @for (name of collectionNames(); track name) {
                <option [value]="name"></option>
              }
            </datalist>
            <label class="field">
              <span>Nombre del libro (opcional; se numera solo)</span>
              <input name="title" maxlength="200" />
            </label>
            <div class="row">
              <label class="inline">
                <span>Nivel</span>
                <select name="level" (change)="level.set($any($event.target).value)">
                  @for (level of levels; track level) {
                    <option [value]="level">{{ level }}</option>
                  }
                </select>
              </label>
              <label class="inline">
                <span>Idioma de las frases</span>
                <select name="baseLanguage" (change)="language.set($any($event.target).value)">
                  @for (option of session.languages(); track option.code) {
                    <option [value]="option.code" [selected]="option.code === baseLanguage()">{{ option.name }}</option>
                  }
                </select>
              </label>
            </div>
            <p role="status" class="notice">{{ warning() }}</p>
          }
          <label class="field">
            <span>Escribe una frase por línea, en {{ session.languageName(baseLanguage()).toLowerCase() }}</span>
            <textarea rows="12" [value]="text()" (input)="text.set($any($event.target).value)"></textarea>
          </label>
          <div class="row between">
            <span role="status">{{ lines().length === 1 ? '1 frase' : lines().length + ' frases' }}</span>
            <button class="primary" [disabled]="busy() || !lines().length || (!!id() && !book())">
              {{ id() ? 'Añadir las frases' : 'Guardar el libro' }}
            </button>
          </div>
        </form>

        <section class="stack side" aria-labelledby="import-title">
          <h2 id="import-title">O importa un fichero</h2>
          <label class="field">
            <span>Excel, CSV, texto, o el JSON exportado de un libro</span>
            <input type="file" accept=".xlsx,.csv,.txt,.json" (change)="pick($event)" />
          </label>
          <span class="hint">Una frase por fila. En Excel y CSV, una segunda columna opcional es su traducción.
            @if (!id()) { Con Excel, CSV y texto, rellena antes la colección, el nivel y el idioma. }</span>
          @if (review(); as found) {
            <div class="notice stack" role="status">
              @if (!id() && found.describesBook) {
                <strong>{{ found.collection }}{{ found.title ? ' · ' + found.title : '' }} ({{ found.level }})</strong>
                <span>{{ importWarning(found) }}</span>
              }
              <span>Frases nuevas: {{ found.phrases }}. Con traducción: {{ found.translated }}.
                Repetidas, que no se añaden: {{ found.duplicates }}.</span>
              <button type="button" class="primary" [disabled]="busy() || (!!id() && !found.phrases)" (click)="confirm(found, form)">
                Importar
              </button>
            </div>
          }
        </section>
      </div>
      <p role="alert" class="error">{{ error() }}</p>
    </div>
  `,
})
export class EditorPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly router = inject(Router);

  /** Book id from the address, when adding to an existing book. */
  readonly id = input<string>();
  protected readonly levels: Level[] = LEVELS;
  protected readonly book = signal<Book | null>(null);
  private readonly allBooks = signal<Book[]>([]);
  protected readonly collection = signal('');
  protected readonly level = signal<Level>('principiante');
  protected readonly collectionNames = computed(() => [...new Set(this.allBooks().map((book) => book.collection))]);
  protected readonly warning = computed(() => orderWarning(this.allBooks(), this.collection(), this.level()));
  protected readonly heading = computed(() => {
    if (!this.id()) return 'Crear un libro';
    const book = this.book();
    return book ? `Añadir frases a ${book.collection}, ${bookName(book)}` : 'Añadir frases';
  });
  protected readonly language = signal('');
  protected readonly baseLanguage = computed(
    () => this.book()?.baseLanguage ?? (this.language() || this.session.learning()?.baseLanguage || 'es'),
  );
  protected readonly text = signal('');
  protected readonly lines = computed(() => this.text().split('\n').filter((line) => line.trim()));
  protected readonly review = signal<Review | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private file: File | null = null;

  ngOnInit() {
    const id = this.id();
    void this.run(async () => {
      if (id) this.book.set(await this.books.get(id));
      else this.allBooks.set(await this.books.list());
    });
  }

  protected importWarning(found: Review) {
    return orderWarning(this.allBooks(), found.collection, found.level);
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

  private open(result: Added) {
    return this.router.navigate(['/libros', result.bookId], {
      state: { added: result.added, duplicates: result.duplicates },
    });
  }

  protected save(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const id = this.id();
    void this.run(async () =>
      this.open(
        id
          ? await this.books.addPhrases(id, this.lines())
          : await this.books.create({
              collection: String(data.get('collection')),
              title: String(data.get('title')),
              level: data.get('level') as Level,
              baseLanguage: this.baseLanguage(),
              phrases: this.lines(),
            }),
      ),
    );
  }

  protected pick(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.review.set(null);
    this.error.set('');
    if (!file) return;
    if (file.size > MAX_BYTES) return this.error.set('El fichero supera los 5 MB.');
    const format = file.name.split('.').pop()!.toLowerCase() as ImportFile['format'];
    if (!['json', 'txt', 'csv', 'xlsx'].includes(format)) {
      return this.error.set('Elige un fichero .xlsx, .csv, .txt o .json.');
    }
    this.file = file;
    void this.run(async () => this.review.set(await this.books.reviewImport(await this.read(file, format))));
  }

  private async read(file: File, format: ImportFile['format']): Promise<ImportFile> {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const content = url.slice(url.indexOf(',') + 1);
    return { content, encoding: 'base64', format, baseLanguage: this.baseLanguage(), bookId: this.id() };
  }

  protected confirm(found: Review, form: HTMLFormElement) {
    const data = new FormData(form);
    const details =
      this.id() || found.describesBook
        ? undefined
        : {
            collection: String(data.get('collection')),
            title: String(data.get('title')),
            level: data.get('level') as Level,
          };
    // The language of the columns is decided when reviewing: if it changed since, review again.
    if (!found.describesBook && found.baseLanguage !== this.baseLanguage()) {
      const format = this.file!.name.split('.').pop()!.toLowerCase() as ImportFile['format'];
      void this.run(async () => this.review.set(await this.books.reviewImport(await this.read(this.file!, format))));
      return;
    }
    void this.run(async () => this.open(await this.books.confirmImport(found.importId, details)));
  }
}
