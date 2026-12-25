import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, Courses, LEVELS, Level, Session, errorMessage } from '../api';
import { CourseHelp } from '../course-help';
import { bookName, levelName } from '../book-name';

/** Creates an aprendizaje, or changes the title and books of the one in the address. */
@Component({
  imports: [CourseHelp, RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" [routerLink]="id() ? ['/aprendizajes', id()] : ['/']">Volver</a>
      <h1>{{ id() ? 'Cambiar el aprendizaje' : 'Nuevo aprendizaje' }}</h1>
      <app-course-help />
      <form class="stack" novalidate (submit)="save($event)">
        @if (!id()) {
          <fieldset class="stack">
            <legend>¿Qué idioma quieres aprender?</legend>
            <div class="row">
              @for (option of targets(); track option.code) {
                <button type="button" class="chip" [attr.aria-pressed]="language() === option.code"
                  (click)="choose(option.code)">{{ option.name }}</button>
              }
            </div>
          </fieldset>
        }
        <label class="field">
          <span>Título</span>
          <input name="title" maxlength="200" [value]="title()" (input)="title.set($any($event.target).value)" />
        </label>
        <label class="inline">
          <span>Nivel</span>
          <select name="level" (change)="level.set($any($event.target).value)">
            @for (option of levels; track option) { <option [value]="option" [selected]="option === level()">{{ levelName(option) }}</option> }
          </select>
        </label>
        @for (group of groups(); track group.name) {
          <fieldset class="stack">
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
                  <button type="button" [disabled]="busy()" [attr.aria-label]="'Traducir ' + name(book)" (click)="translate(book)">Traducir</button></li>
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
        <p role="alert" class="error">{{ error() }}</p>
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

  /** Books asked to be translated on this page; the server does it in the background. */
  private readonly requested = signal<ReadonlySet<string>>(new Set());
  /** The books an existing aprendizaje already had, which stay on the list whatever they lack. */
  private readonly before = signal<ReadonlySet<string>>(new Set());
  protected readonly untranslated = computed(() => this.own().filter((book) => !this.available(book)));
  protected readonly languageName = computed(() => this.session.languageName(this.language()).toLowerCase());

  /** Whether a book has something in the language to learn. The ready-made ones always can be chosen. */
  private available(book: Book) {
    const lang = this.language();
    return !lang || book.standard || lang === book.baseLanguage || !!book.languages[lang] ||
      this.requested().has(`${book.id} ${lang}`) || this.before().has(book.id);
  }

  /** Books chosen before that lack the new language are no longer chosen. */
  protected choose(lang: string) {
    this.language.set(lang);
    const lacking = new Set(this.untranslated().map((book) => book.id));
    this.chosen.update((chosen) => new Set([...chosen].filter((id) => !lacking.has(id))));
  }

  protected translate(book: Book) {
    const lang = this.language();
    void this.run(async () => {
      await this.books.translate(book.id, lang);
      this.requested.update((all) => new Set(all).add(`${book.id} ${lang}`));
      this.chosen.update((chosen) => new Set(chosen).add(book.id));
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
    if (this.requested().has(`${book.id} ${lang}`)) return ` · traduciéndose al ${this.languageName()}`;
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
    const missing = [
      !this.language() && 'elegir el idioma',
      !this.title().trim() && 'escribir un título',
      !id && !bookIds.length && 'elegir al menos un libro',
    ].filter(Boolean);
    if (missing.length) return this.error.set(`Te falta ${new Intl.ListFormat('es').format(missing as string[])}.`);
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
