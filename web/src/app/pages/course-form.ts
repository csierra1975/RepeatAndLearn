import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, Courses, LEVELS, Level, Session, errorMessage } from '../api';
import { BookTranslate } from '../book-translate';
import { CourseHelp } from '../course-help';
import { bookName, levelName } from '../book-name';

type Missing = 'language' | 'title' | 'books';

/** How to say that each part is missing, and the control that gets the focus. */
const MISSING: Record<Missing, { text: string; control: string }> = {
  language: { text: 'elegir el idioma', control: 'button.chip' },
  title: { text: 'escribir un título', control: '[name=title]' },
  books: { text: 'elegir al menos un libro', control: '.choice input' },
};

/** Creates an aprendizaje, or changes the title and books of the one in the address. */
@Component({
  imports: [BookTranslate, CourseHelp, RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" [routerLink]="id() ? ['/aprendizajes', id()] : ['/']">Volver</a>
      <h1>{{ id() ? 'Cambiar el aprendizaje' : 'Nuevo aprendizaje' }}</h1>
      <app-course-help />
      <form class="stack" novalidate (submit)="save($event)">
        @if (!id()) {
          <fieldset class="stack" [class.unfilled]="lacks('language')" [attr.aria-describedby]="lacks('language') ? 'language-missing' : null">
            <legend>¿Qué idioma quieres aprender?</legend>
            <div class="row">
              @for (option of targets(); track option.code) {
                <button type="button" class="chip" [attr.aria-pressed]="language() === option.code"
                  (click)="choose(option.code)">{{ option.name }}</button>
              }
            </div>
            @if (lacks('language')) { <p id="language-missing" class="error">Elige un idioma.</p> }
          </fieldset>
        }
        <label class="field" [class.unfilled]="lacks('title')">
          <span>Título</span>
          <input name="title" maxlength="200" aria-required="true" [attr.aria-invalid]="lacks('title') || null"
            [value]="title()" (input)="title.set($any($event.target).value)" />
          @if (lacks('title')) { <span class="error">Escribe un título.</span> }
        </label>
        <label class="inline">
          <span>Nivel</span>
          <select name="level" (change)="level.set($any($event.target).value)">
            @for (option of levels; track option) { <option [value]="option" [selected]="option === level()">{{ levelName(option) }}</option> }
          </select>
        </label>
        @if (lacks('books')) { <p id="books-missing" class="error">Elige al menos un libro.</p> }
        @for (group of groups(); track group.name) {
          <fieldset class="stack" [class.unfilled]="lacks('books')" [attr.aria-describedby]="lacks('books') ? 'books-missing' : null">
            <legend>{{ group.name }}</legend>
            @if (group.books.length > 1) {
              <button type="button" class="link back" (click)="toggleAll(group.books)">
                {{ allChosen(group.books) ? 'Quitar todos' : 'Elegir todos' }}
              </button>
            }
            <div class="choices">
              @for (book of group.books; track book.id) {
                <label class="choice">
                  <input type="checkbox" [checked]="chosen().has(book.id)" (change)="toggle(book.id)" />
                  <span><strong>{{ book.standard ? book.title : name(book) }}</strong>
                    <span class="hint">{{ book.standard ? '' : levelName(book.level) + ' · ' }}{{ book.phraseCount }} frases{{ translated(book) }}</span></span>
                </label>
              }
            </div>
          </fieldset>
        }
        @if (untranslated().length) {
          <div class="stack">
            <p class="hint">Estos libros tuyos todavía no tienen {{ languageName() }}. Tradúcelos para poder elegirlos.</p>
            <ul class="compact">
              @for (book of untranslated(); track book.id) {
                <li class="row"><span><strong>{{ name(book) }}</strong> <span class="hint">{{ book.phraseCount }} frases</span></span>
                  <button type="button" [disabled]="busy()" [attr.aria-label]="'Traducir ' + name(book)" (click)="translate.start(language())">Traducir</button>
                  <app-book-translate #translate [book]="book" (ended)="refresh(book.id)" /></li>
              }
            </ul>
          </div>
        }
        @if (unclosed().length) {
          <div class="stack">
            <p class="hint">Estos libros tuyos están en borrador. Márcalos como listos para poder elegirlos.</p>
            <ul class="compact">
              @for (book of unclosed(); track book.id) {
                <li><a [routerLink]="['/libros', book.id, 'editar']"><strong>{{ name(book) }}</strong>
                  <span class="hint">borrador · {{ book.phraseCount }} frases</span></a></li>
              }
            </ul>
          </div>
        }
        <p role="alert" class="error">{{ missingText() || error() }}</p>
        <button class="primary start" [disabled]="busy()">
          {{ id() ? 'Guardar' : 'Crear el aprendizaje' }}
        </button>
      </form>
    </div>

    <dialog #emptyDialog aria-labelledby="empty-title" closedby="any">
      <div class="stack">
        <h2 id="empty-title">No hay ningún libro</h2>
        <p>Si no añades ninguno, borramos este aprendizaje y dejarás de ver sus estadísticas. Tus libros y tu cuaderno no se borran.</p>
        <div class="row end">
          <button type="button" (click)="emptyDialog.close()">Elegir libros</button>
          <button type="button" class="primary danger" [disabled]="busy()" (click)="remove()">Borrar el aprendizaje</button>
        </div>
      </div>
    </dialog>
  `,
})
export class CourseFormPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly courses = inject(Courses);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  private readonly emptyDialog = viewChild.required<ElementRef<HTMLDialogElement>>('emptyDialog');
  readonly id = input<string>();
  protected readonly levels: Level[] = LEVELS;
  protected readonly level = signal<Level>('principiante');
  /** The person's books that cannot be chosen yet. */
  protected readonly unclosed = signal<Book[]>([]);
  protected readonly title = signal('');
  protected readonly language = signal('');
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  private readonly own = signal<Book[]>([]);
  private readonly situations = signal<Book[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** What is still to be filled in. It is only marked once the person has tried to save. */
  private readonly missing = computed(() => {
    const missing: Missing[] = [];
    if (!this.language()) missing.push('language');
    if (!this.title().trim()) missing.push('title');
    if (!this.id() && !this.chosen().size) missing.push('books');
    return missing;
  });
  private readonly tried = signal(false);
  protected readonly missingText = computed(() =>
    this.tried() && this.missing().length
      ? `Te falta ${new Intl.ListFormat('es').format(this.missing().map((part) => MISSING[part].text))}.`
      : '',
  );
  protected readonly name = bookName;
  protected readonly levelName = levelName;
  protected readonly targets = computed(() =>
    this.session.languages().filter((language) => language.code !== this.session.profile()?.baseLanguage),
  );
  protected readonly groups = computed(() =>
    [
      { name: 'Mis libros', books: this.own().filter((book) => this.available(book)) },
      { name: 'Libros de situaciones', books: this.situations() },
    ].filter((group) => group.books.length),
  );

  /** The books an existing aprendizaje already had, which stay on the list whatever they lack. */
  private readonly before = signal<ReadonlySet<string>>(new Set());
  protected readonly untranslated = computed(() => this.own().filter((book) => !this.available(book)));
  protected readonly languageName = computed(() => this.session.languageName(this.language()).toLowerCase());

  protected lacks(part: Missing) {
    return this.tried() && this.missing().includes(part);
  }

  /** Whether a book has something in the language to learn. The ready-made ones always can be chosen. */
  private available(book: Book) {
    const lang = this.language();
    return !lang || book.standard || lang === book.baseLanguage || !!book.languages[lang] || this.before().has(book.id);
  }

  /** Books chosen before that lack the new language are no longer chosen. */
  protected choose(lang: string) {
    this.language.set(lang);
    const lacking = new Set(this.untranslated().map((book) => book.id));
    this.chosen.update((chosen) => new Set([...chosen].filter((id) => !lacking.has(id))));
  }

  /** After translating a book, which is chosen if nothing is missing in it. */
  protected refresh(id: string) {
    const lang = this.language();
    void this.run(async () => {
      this.own.set((await this.books.list()).filter((book) => book.closed));
      const book = this.own().find((one) => one.id === id);
      if (book && book.languages[lang] === book.phraseCount) this.chosen.update((chosen) => new Set(chosen).add(id));
    });
  }

  ngOnInit() {
    const id = this.id();
    void this.run(async () => {
      const [own, situations] = await Promise.all([this.books.list(), this.books.situations()]);
      this.own.set(own.filter((book) => book.closed));
      this.unclosed.set(own.filter((book) => !book.closed));
      this.situations.set(situations);
      if (!id) return;
      const course = await this.courses.get(id);
      this.title.set(course.title);
      this.level.set(course.level);
      this.language.set(course.language);
      this.before.set(new Set(course.bookIds));
      this.chosen.set(new Set(course.bookIds));
    });
  }

  protected toggle(bookId: string) {
    this.chosen.update((chosen) => {
      const next = new Set(chosen);
      if (!next.delete(bookId)) next.add(bookId);
      return next;
    });
  }

  /** How much of an own book there is in the language of the aprendizaje, when not all of it. */
  protected translated(book: Book) {
    const lang = this.language();
    if (book.standard || !lang || lang === book.baseLanguage) return '';
    const done = book.languages[lang] ?? 0;
    return done < book.phraseCount ? ` · ${done} en ${this.session.languageName(lang).toLowerCase()}` : '';
  }

  protected allChosen(books: Book[]) {
    return books.every((book) => this.chosen().has(book.id));
  }

  protected toggleAll(books: Book[]) {
    const all = this.allChosen(books);
    this.chosen.update((chosen) => {
      const next = new Set(chosen);
      for (const book of books) {
        if (all) next.delete(book.id);
        else next.add(book.id);
      }
      return next;
    });
  }

  protected remove() {
    void this.run(async () => {
      await this.courses.remove(this.id()!);
      this.session.course.set(null);
      await this.router.navigateByUrl('/');
    });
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

  protected save(event: Event) {
    event.preventDefault();
    const id = this.id();
    const bookIds = [...this.chosen()];
    this.tried.set(true);
    const [first] = this.missing();
    if (first) {
      this.error.set('');
      const control = (event.target as HTMLFormElement).querySelector<HTMLElement>(MISSING[first].control);
      control?.focus({ preventScroll: true });
      control?.scrollIntoView({ block: 'center' });
      return;
    }
    if (id && !bookIds.length) return this.emptyDialog().nativeElement.showModal();
    const level = this.level();
    void this.run(async () => {
      const course = id
        ? await this.courses.update(id, { title: this.title(), level, bookIds })
        : await this.courses.create({ title: this.title(), level, language: this.language(), bookIds });
      await this.router.navigate(['/aprendizajes', course.id]);
    });
  }
}
