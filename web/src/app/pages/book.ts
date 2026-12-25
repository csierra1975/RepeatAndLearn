import { Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  Book, Books, Courses, ImportFile, LEVELS, Level, PAGE_SIZES, Phrase, PhrasePage, Review, Session, ShownError, TranslationStatus, errorMessage,
} from '../api';
import { BookMarket, BookUpdateNotice } from '../book-market';
import { bookName, levelName } from '../book-name';
import { Draft, TranslationField } from '../translation-fields';

const MAX_BYTES = 5 * 1024 * 1024;
const EMPTY: Draft = { text: '', automatic: false };
/** What the examples of the import note say in each language. */
const SAMPLES: Record<string, [string, string]> = {
  es: ['Hola', 'Gracias'],
  en: ['Hello', 'Thank you'],
  fr: ['Bonjour', 'Merci'],
  de: ['Hallo', 'Danke'],
};

type Dialog = { kind: 'close' } | { kind: 'settings' } | { kind: 'delete' } | { kind: 'delete-phrase'; phrase: Phrase };

/** A book: writing it, importing into it, checking its translations and closing it. */
@Component({
  imports: [BookMarket, BookUpdateNotice, RouterLink, TranslationField],
  template: `
    <div class="page">
      <nav class="row between">
        <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: book()?.standard ? 'situaciones' : null }">{{ book()?.standard ? 'Volver a los libros' : 'Volver a mis libros' }}</a>
        @if (book(); as current) {
          <div class="row">
            @if (!current.copied) { <a class="link" [href]="'/api/books/' + current.id + '/export'">Exportar para compartir</a> }
            @if (!current.standard) {
              <button type="button" class="link" (click)="open({ kind: 'settings' })">Ajustes del libro</button>
              <button type="button" class="link danger" (click)="open({ kind: 'delete' })">{{ current.copied ? 'Quitar de mis libros' : 'Borrar el libro' }}</button>
            }
          </div>
        }
      </nav>
      @if (!dialog() && !errorIn()) { <p role="alert" class="error">{{ error() }}</p> }
      <p role="status" class="notice-line">{{ notice() }}</p>

      @if (book(); as current) {
        <div class="row between">
          <div>
            <span class="hint">
              @if (current.standard) { Libro de situaciones, no se puede cambiar }
              @else if (current.copied) { Del market@if (current.author) { · de {{ current.author }} } · {{ levelName(current.level) }} · no se puede cambiar }
              @else { {{ current.collection }} · {{ current.closed ? levelName(current.level) : 'borrador' }} }
            </span>
            <h1>{{ current.standard ? current.title : name(current) }}</h1>
          </div>
          @if (!current.closed) {
            <button type="button" class="primary" [disabled]="!current.phraseCount" (click)="open({ kind: 'close' })">Listo para practicar</button>
          }
        </div>

        @if (current.copied) {
          <app-book-update [book]="current" (answered)="reloadAll()" />
          <div class="row">
            <a class="button primary" [routerLink]="['/libros', current.id, 'elegir']">Practicar</a>
            @if (current.published) { <a class="button" [routerLink]="['/market', current.marketId]">Valorar o ver reseñas</a> }
          </div>
        } @else if (!current.standard) {
          <app-book-market [book]="current" />
        }

        @if (!current.standard && current.phraseCount) {
          <section class="panel stack" aria-labelledby="coverage-title">
            <h2 id="coverage-title">Frases traducidas</h2>
            @for (lang of languages(); track lang) {
              <div class="row between">
                <span><strong>{{ session.languageName(lang) }}: {{ percent(lang) }} %</strong>&ngsp;
                  <span class="hint">{{ current.languages[lang] ?? 0 }} de {{ current.phraseCount }}</span></span>
                @if (filling().includes(lang)) {
                  <span role="status" class="hint">Traduciendo…</span>
                } @else if ((current.languages[lang] ?? 0) < current.phraseCount) {
                  <button type="button" (click)="fill(lang)">Traducir las que faltan</button>
                }
              </div>
              <progress [value]="current.languages[lang] ?? 0" [max]="current.phraseCount"
                [attr.aria-label]="'Traducido al ' + session.languageName(lang).toLowerCase()"></progress>
            }
            @if (others(languages()).length) {
              <label class="inline">
                <span>Traducir todo el libro a otro idioma</span>
                <select (change)="fillNew($any($event.target))">
                  <option value="">Elige idioma</option>
                  @for (other of others(languages()); track other.code) { <option [value]="other.code">{{ other.name }}</option> }
                </select>
              </label>
            }
            <span class="hint">En un aprendizaje de un idioma solo salen las frases traducidas a él.</span>
          </section>
        }

        <div class="columns">
          @if (!current.standard && !current.copied) {
            <div class="stack wide">
              <form class="stack panel" (submit)="add($event)" aria-labelledby="add-title">
                <h2 id="add-title">Añadir una frase</h2>
                <label class="field">
                  <span>{{ session.languageName(current.baseLanguage) }}</span>
                  <textarea rows="2" maxlength="500" [value]="source()" (input)="source.set($any($event.target).value)"></textarea>
                </label>
                @for (lang of addLanguages(); track lang) {
                  <app-translation-field [from]="current.baseLanguage" [lang]="lang" [source]="source()"
                    [draft]="draft(lang)" (draftChange)="setDraft(lang, $event)" />
                }
                @if (others(addLanguages()).length) {
                  <label class="inline">
                    <span>Añadir traducción en otro idioma</span>
                    <select (change)="addLanguage($any($event.target))">
                      <option value="">Elige idioma</option>
                      @for (other of others(addLanguages()); track other.code) { <option [value]="other.code">{{ other.name }}</option> }
                    </select>
                  </label>
                }
                @if (errorIn() === 'add') { <p role="alert" class="error">{{ error() }}</p> }
                <button class="primary start" [disabled]="busy() || !source().trim()">Añadir la frase</button>
              </form>
            </div>
            <section class="stack side" aria-labelledby="import-title">
              <h2 id="import-title">O importa un fichero</h2>
              <label class="field">
                <span>TXT, CSV, Excel o JSON</span>
                <input type="file" accept=".txt,.json,.csv,.xlsx" (change)="pick($event)" />
              </label>
              <p role="alert" class="error">{{ importError() }}</p>
              @if (review(); as found) {
                <div class="notice stack" role="status">
                  <span>Frases nuevas: {{ found.phrases }}. Con traducción: {{ found.translated }}.
                    Repetidas: {{ found.duplicates }}.
                    @if (found.completed) { Traducciones que se añaden a frases que ya estaban: {{ found.completed }}. }</span>
                  <button type="button" class="primary" [disabled]="busy() || (!found.phrases && !found.completed)"
                    (click)="confirm(found)">Importar</button>
                </div>
              }
              <div class="notice stack format-note" role="note" aria-labelledby="format-title">
                <h3 id="format-title">Cómo tiene que ser el fichero</h3>
                <p>La primera columna es siempre tu idioma ({{ session.languageName(current.baseLanguage) }}). Si traes
                  traducciones, la primera fila es la cabecera con el idioma de cada columna:
                  @for (language of session.languages(); track language.code) {
                    <b>{{ language.code }}</b> {{ language.name }}{{ $last ? '.' : ', ' }}
                  }</p>
                <p><b>TXT o CSV:</b> separa los idiomas con punto y coma o con coma. Si un texto lleva comas, usa punto y coma
                  o ponlo entre comillas.</p>
                <pre>{{ example().table }}</pre>
                <p><b>Excel:</b> un idioma en cada columna, con la cabecera en la primera fila.</p>
                <div class="table-box">
                  <table>
                    @for (row of example().rows; track $index) {
                      <tr>@for (cell of row; track $index) { @if (row === example().rows[0]) { <th scope="col">{{ cell }}</th> } @else { <td>{{ cell }}</td> } }</tr>
                    }
                  </table>
                </div>
                <p><b>JSON:</b> una lista de frases, cada una con tu idioma y al menos una traducción. Entran validadas.</p>
                <pre>{{ example().json }}</pre>
                <p>¿Solo tienes frases en tu idioma? Usa un TXT con una frase por línea, sin cabecera. Se traducen cuando marques el libro como listo.</p>
              </div>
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
                    @for (lang of editLanguages(); track lang) {
                      <app-translation-field [from]="current.baseLanguage" [lang]="lang"
                        [source]="phrase.text[current.baseLanguage] ?? ''" [draft]="draft(lang, true)" (draftChange)="setDraft(lang, $event, true)" />
                    }
                    @if (others(editLanguages()).length) {
                      <label class="inline">
                        <span>Añadir traducción en otro idioma</span>
                        <select (change)="addLanguage($any($event.target), true)">
                          <option value="">Elige idioma</option>
                          @for (other of others(editLanguages()); track other.code) { <option [value]="other.code">{{ other.name }}</option> }
                        </select>
                      </label>
                    }
                    @if (errorIn() === 'edit') { <p role="alert" class="error">{{ error() }}</p> }
                    <div class="row">
                      <button class="primary" [disabled]="busy()">Guardar</button>
                      <button type="button" (click)="cancelEdit()">Cancelar</button>
                    </div>
                  </form>
                } @else {
                  <div class="grow">
                    <strong>{{ phrase.text[current.baseLanguage] }}</strong>
                    @for (lang of languages(); track lang) {
                      <div class="row translation-line">
                        <span class="hint">{{ session.languageName(lang) }}:</span>
                        <span [lang]="lang">{{ phrase.text[lang] || (!current.targets.includes(lang) ? 'sin traducir' : current.closed ? 'pendiente' : 'se traducirá cuando esté listo') }}</span>
                        @if (!current.standard && !current.copied && phrase.automatic.includes(lang)) {
                          <label class="inline"><input type="checkbox" (change)="validate(phrase, lang)" /> validar</label>
                        }
                      </div>
                    }
                  </div>
                  @if (!current.standard && !current.copied) {
                    <div class="row">
                      <button type="button" class="link" (click)="edit(phrase)">Corregir</button>
                      <button type="button" class="link danger" (click)="open({ kind: 'delete-phrase', phrase })">Borrar</button>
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
              <h2 id="dialog-title">¿Está listo para practicar?</h2>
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
              @if (book()!.copied) {
                <label class="inline">
                  <span>Frases por página</span>
                  <select name="perPage">
                    @for (size of pageSizes; track size) { <option [value]="size" [selected]="size === book()!.phrasesPerPage">{{ size }}</option> }
                  </select>
                </label>
              } @else {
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
            }
            @case ('delete') {
              <h2 id="dialog-title">{{ book()!.copied ? '¿Quitar este libro?' : '¿Borrar este libro?' }}</h2>
              <p>Se borran sus {{ book()!.phraseCount }} frases y tu progreso en ellas, también de tus aprendizajes. No se puede deshacer.</p>
              @if (book()!.copied) { <p class="hint">Mientras siga en el market, puedes volver a añadirlo.</p> }
              @else if (book()!.published) { <p class="hint">Está en el market: desaparecerá de allí con sus reseñas. Quien lo haya añadido lo conserva. Si solo quieres que no se vea, despublícalo.</p> }
            }
            @case ('delete-phrase') {
              <h2 id="dialog-title">¿Borrar esta frase?</h2>
              <p>{{ current.phrase.text[book()!.baseLanguage] }}</p>
            }
          }
          <p role="alert" class="error">{{ error() }}</p>
          <div class="row end">
            <button type="button" (click)="closeDialog()">Cancelar</button>
            <button class="primary" [class.danger]="current.kind === 'delete' || current.kind === 'delete-phrase'" [disabled]="busy()">
              {{ current.kind === 'close' ? 'Sí, está listo' : current.kind === 'settings' ? 'Guardar' : current.kind === 'delete' && book()!.copied ? 'Quitar' : 'Borrar' }}
            </button>
          </div>
        </form>
      }
    </dialog>

    <dialog #leaveElement closedby="any" aria-labelledby="leave-title" (close)="answerLeave(false)">
      <div class="stack">
        <h2 id="leave-title">El libro sigue en borrador</h2>
        <p>Las frases añadidas quedan guardadas, pero no podrás usar el libro en un aprendizaje hasta que lo marques como listo.</p>
        <div class="row end">
          <button type="button" (click)="answerLeave(true)">Salir y dejarlo en borrador</button>
          @if (book()?.phraseCount) {
            <button type="button" class="primary" (click)="answerLeave(false, true)">Listo para practicar</button>
          } @else {
            <button type="button" class="primary" (click)="answerLeave(false)">Seguir en el libro</button>
          }
        </div>
      </div>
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
  private readonly leaveElement = viewChild.required<ElementRef<HTMLDialogElement>>('leaveElement');
  /** Answers the navigation that is waiting for the person. */
  private leaving?: (leave: boolean) => void;
  private removed = false;
  readonly id = input.required<string>();
  protected readonly levels: Level[] = LEVELS;
  protected readonly pageSizes = PAGE_SIZES;
  private readonly market = viewChild(BookMarket);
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
  /** The form whose saving failed, which shows the error itself: the top of the page can be far away. */
  protected readonly errorIn = signal<'' | 'add' | 'edit'>('');
  /** Why the chosen file was not read, said next to where it was chosen. */
  protected readonly importError = signal('');
  protected readonly notice = signal('');
  /** The languages the book is translated into. */
  protected readonly languages = computed(() => {
    const book = this.book();
    if (!book) return [];
    return [...new Set([...book.targets, ...Object.keys(book.languages)])].filter((lang) => lang !== book.baseLanguage);
  });
  /** Languages the person asked for in a form, on top of the ones the book has. */
  private readonly addExtra = signal<string[]>([]);
  private readonly editExtra = signal<string[]>([]);
  protected readonly addLanguages = computed(() => [...new Set([...this.languages(), ...this.addExtra()])]);
  protected readonly editLanguages = computed(() => [...new Set([...this.languages(), ...this.editExtra()])]);
  /** The examples of the import note, starting with the language of the book. */
  protected readonly example = computed(() => {
    const base = this.book()?.baseLanguage ?? 'es';
    const codes = [base, ...['en', 'es', 'fr'].filter((code) => code !== base).slice(0, 2)];
    const rows = [codes, ...[0, 1].map((line) => codes.map((code) => SAMPLES[code]?.[line] ?? ''))];
    const entry = (line: number, count: number) =>
      `  { ${codes.slice(0, count).map((code, i) => `"${code}": "${rows[line]![i]}"`).join(', ')} }`;
    return { rows, table: rows.map((row) => row.join(';')).join('\n'), json: `[\n${entry(1, 2)},\n${entry(2, 3)}\n]` };
  });
  /** Languages being translated at the person's request. */
  protected readonly filling = signal<string[]>([]);
  private gone = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.gone = true));
  }

  ngOnInit() {
    void this.run(() => this.load(1));
  }

  /** Asked by the router: a book left without closing is easy not to notice. */
  canLeave(): boolean | Promise<boolean> {
    const book = this.book();
    if (!book || book.closed || book.standard || this.removed || !this.session.profile()) return true;
    this.leaveElement().nativeElement.showModal();
    return new Promise((resolve) => (this.leaving = resolve));
  }

  protected answerLeave(leave: boolean, close = false) {
    const resolve = this.leaving;
    if (!resolve) return;
    this.leaving = undefined;
    this.leaveElement().nativeElement.close();
    resolve(leave);
    if (close) this.open({ kind: 'close' });
  }

  private async load(page: number) {
    this.book.set(await this.books.get(this.id()));
    this.data.set(await this.books.phrases(this.id(), page));
  }

  private async reload() {
    await this.load(this.data()?.page ?? 1);
    // What is left to publish changes with the phrases.
    await this.market()?.refresh();
  }

  protected reloadAll() {
    void this.run(() => this.reload());
  }

  protected goTo(page: number) {
    this.editing.set('');
    void this.run(() => this.load(page));
  }

  private async run(work: () => Promise<unknown>, form: '' | 'add' | 'edit' = '') {
    this.busy.set(true);
    this.errorIn.set(form);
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

  /** Rounded down, so it only says 100 when nothing is missing. */
  protected percent(lang: string) {
    const book = this.book()!;
    return Math.floor((100 * (book.languages[lang] ?? 0)) / book.phraseCount);
  }

  protected fillNew(select: HTMLSelectElement) {
    const lang = select.value;
    select.value = '';
    if (lang) void this.fill(lang);
  }

  /** Has the server translate what the book lacks in a language; from then on it is kept complete. */
  protected async fill(lang: string) {
    this.error.set('');
    this.errorIn.set('');
    this.filling.update((langs) => [...langs, lang]);
    try {
      let status = await this.books.translate(this.id(), lang);
      while (status.status !== 'done' && !this.gone) {
        if (status.status === 'error') throw new ShownError(status.message);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        status = await this.books.translation(this.id(), lang);
        await this.reload();
        if (status.status === 'pending') status = await this.books.translate(this.id(), lang);
      }
      if (!this.gone) await this.reload();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.filling.update((langs) => langs.filter((other) => other !== lang));
    }
  }

  protected others(shown: string[]) {
    const base = this.book()?.baseLanguage;
    return this.session.languages().filter((language) => language.code !== base && !shown.includes(language.code));
  }

  protected addLanguage(select: HTMLSelectElement, editing = false) {
    const lang = select.value;
    select.value = '';
    if (lang) (editing ? this.editExtra : this.addExtra).update((langs) => [...langs, lang]);
  }

  protected add(event: Event) {
    event.preventDefault();
    const book = this.book()!;
    const written = this.addLanguages().filter((lang) => this.draft(lang).text.trim());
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
      await this.market()?.refresh();
    }, 'add');
  }

  protected edit(phrase: Phrase) {
    this.error.set('');
    this.editExtra.set([]);
    this.edited.set(
      Object.fromEntries(
        this.languages().map((lang) => [lang, { text: phrase.text[lang] ?? '', automatic: phrase.automatic.includes(lang) }]),
      ),
    );
    this.editing.set(phrase.id);
  }

  protected cancelEdit() {
    this.editing.set('');
    this.error.set('');
  }

  protected correct(event: Event, phrase: Phrase) {
    event.preventDefault();
    const book = this.book()!;
    const source = String(new FormData(event.target as HTMLFormElement).get('source')).trim();
    void this.run(async () => {
      // The original first: changing it throws away the machine translations of the old one.
      const rewritten = !!source && source !== phrase.text[book.baseLanguage];
      if (rewritten) await this.books.setText(book.id, phrase.id, book.baseLanguage, source);
      for (const lang of this.editLanguages()) {
        const { text, automatic } = this.draft(lang, true);
        const changed = text.trim() && text.trim() !== phrase.text[lang];
        // What the translator proposed and nobody touched stays without validating.
        if (changed) await this.books.setText(book.id, phrase.id, lang, text, automatic);
      }
      this.editing.set('');
      await this.reload();
    }, 'edit');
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
    this.importError.set('');
    if (!file) return;
    if (file.size > MAX_BYTES) return this.importError.set('El fichero supera los 5 MB.');
    void this.run(async () => {
      try {
        this.review.set(await this.books.reviewImport(await this.read(file)));
      } catch (error) {
        this.importError.set(errorMessage(error));
      }
    });
    // The same file can be chosen again once it is corrected.
    field.value = '';
  }

  /** The kind of file is told by what it holds, and by its name for spreadsheets. */
  private async read(file: File): Promise<ImportFile> {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new ShownError('No se ha podido leer el fichero. Elígelo otra vez.'));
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
      await this.market()?.refresh();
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
          await this.books.update(book.id, book.copied ? { phrasesPerPage: Number(data.get('perPage')) } : {
            title: String(data.get('title')),
            collection: String(data.get('collection')),
            level: data.get('level') as Level,
          });
          break;
        case 'delete':
          await this.books.remove(book.id);
          this.removed = true;
          this.closeDialog();
          await this.router.navigateByUrl('/libros');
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
    // Only the languages meant for the whole book: one written in a few phrases never finishes.
    const langs = this.book()!.targets;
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
