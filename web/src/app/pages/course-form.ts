import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';

/** Creates an aprendizaje, or changes the title and books of the one in the address. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page">
      <a class="link back" [routerLink]="id() ? ['/aprendizajes', id()] : ['/']">Volver</a>
      <h1>{{ id() ? 'Cambiar el aprendizaje' : 'Nuevo aprendizaje' }}</h1>
      <form class="stack" (submit)="save($event)">
        <label class="field">
          <span>Título</span>
          <input name="title" maxlength="200" required [value]="title()" (input)="title.set($any($event.target).value)" />
        </label>
        @if (!id()) {
          <div class="row" role="group" aria-label="Idioma que quieres aprender">
            @for (option of targets(); track option.code) {
              <button type="button" class="chip" [attr.aria-pressed]="language() === option.code"
                (click)="language.set(option.code)">{{ option.name }}</button>
            }
          </div>
        }
        @for (group of groups(); track group.name) {
          <fieldset class="stack">
            <legend>{{ group.name }}</legend>
            <div class="choices">
              @for (book of group.books; track book.id) {
                <label class="choice">
                  <input type="checkbox" [checked]="chosen().has(book.id)" (change)="toggle(book.id)" />
                  <span><strong>{{ book.standard ? book.title : name(book) }}</strong>
                    <span class="hint">{{ book.standard ? '' : levelName(book.level) + ' · ' }}{{ book.phraseCount }} frases</span></span>
                </label>
              }
            </div>
          </fieldset>
        }
        <p role="alert" class="error">{{ error() }}</p>
        <button class="primary start" [disabled]="busy() || !title().trim() || !language() || !chosen().size">
          {{ id() ? 'Guardar' : 'Crear el aprendizaje' }}
        </button>
      </form>
    </div>
  `,
})
export class CourseFormPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly courses = inject(Courses);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  readonly id = input<string>();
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
      { name: 'Mis libros', books: this.own() },
      { name: 'Libros de situaciones', books: this.situations() },
    ].filter((group) => group.books.length),
  );

  ngOnInit() {
    const id = this.id();
    void this.run(async () => {
      const [own, situations] = await Promise.all([this.books.list(), this.books.situations()]);
      this.own.set(own.filter((book) => book.closed));
      this.situations.set(situations);
      if (!id) return;
      const course = await this.courses.get(id);
      this.title.set(course.title);
      this.language.set(course.language);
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
    void this.run(async () => {
      const course = id
        ? await this.courses.update(id, { title: this.title(), bookIds })
        : await this.courses.create({ title: this.title(), language: this.language(), bookIds });
      await this.router.navigate(['/aprendizajes', course.id]);
    });
  }
}
