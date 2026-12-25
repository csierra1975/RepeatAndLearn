import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Course, Courses, Session, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';
import { LanguagePair } from '../language-pair';
import { Notebook, Summary } from '../notebook';
import { BookProgress, Progress, STATES, stateOf, sum } from '../progress';
import { TodayReview } from '../today-review';

/** Inside an aprendizaje: its books, and the notebook and review of its language. */
@Component({
  imports: [LanguagePair, RouterLink, TodayReview],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (course(); as current) {
        <div class="row between">
          <div>
            <h1>{{ current.title }}</h1>
            <p class="hint">Nivel {{ levelName(current.level) }} · {{ books().length === 1 ? '1 libro' : books().length + ' libros' }}</p>
            <app-language-pair />
          </div>
          <a class="button" [routerLink]="['/aprendizajes', current.id, 'estadisticas']">Ver estadísticas</a>
        </div>

        @if (books().length) {
          <section class="panel stack" aria-label="Lo que llevas">
            <div class="row between">
              <h2>Llevas un {{ total().percent }} %</h2>
              @if (total().booksMastered) { <span class="badge">{{ total().booksMastered }} de {{ books().length }} libros superados</span> }
            </div>
            <progress class="bar-progress" [value]="total().percent" max="100" [attr.aria-label]="total().percent + ' % hecho'"></progress>
            <p class="hint">{{ total().done }} de {{ total().pages }} páginas hechas · {{ total().mastered }} superadas</p>
          </section>
          <ul class="legend" aria-label="Colores">
            @for (state of states; track state.id) { <li><span [class]="'swatch ' + state.id"></span>{{ state.name }}</li> }
          </ul>
        }

        @if (notebook(); as mine) {
          @if (mine.review.failed || mine.review.favorites || mine.review.words || mine.today) {
            <app-today-review [summary]="mine" />
          }
        }

        <h2>Elige con qué libro empezar</h2>
        <ul class="books">
          @for (book of books(); track book.id) {
            @let far = progressOf(book.id);
            <li>
              <a class="progress-card" [class]="stateOf(far).id" [routerLink]="['/libros', book.id, 'elegir']" [queryParams]="{ aprendizaje: current.id }">
                <span class="row between"><strong>{{ book.standard ? book.title : name(book) }}</strong><span class="badge">{{ stateOf(far).name }}</span></span>
                <span>{{ book.phraseCount }} frases · {{ book.standard ? 'situación' : levelName(book.level) }}</span>
                @if (!book.standard && (book.languages[current.language] ?? 0) < book.phraseCount && current.language !== book.baseLanguage) {
                  <span>{{ book.languages[current.language] ?? 0 }} en {{ session.languageName(current.language).toLowerCase() }}</span>
                }
                <progress [value]="far.done" [max]="far.pages || 1" [attr.aria-label]="far.done + ' de ' + far.pages + ' páginas'"></progress>
                <span>
                  @if (stateOf(far).id === 'superado') { {{ far.mastered }} de {{ far.pages }} páginas superadas }
                  @else if (stateOf(far).id === 'repasado') { {{ far.done }} de {{ far.pages }} páginas hechas · te falta superarlas }
                  @else if (far.done) { {{ far.done }} de {{ far.pages }} páginas hechas }
                  @else { Sin empezar }
                </span>
                @if (book.due) { <strong>{{ book.due }} para repasar hoy</strong> }
              </a>
            </li>
          } @empty {
            <li>Este aprendizaje se ha quedado sin libros. Elige alguno.</li>
          }
        </ul>
        <div class="row">
          <a class="link" [routerLink]="['/aprendizajes', current.id, 'editar']">Editar: título, nivel o libros</a>
          <button type="button" class="link danger" (click)="confirmDelete.showModal()">Borrar el aprendizaje</button>
        </div>
      }
    </div>

    <dialog #confirmDelete closedby="any" aria-labelledby="delete-course-title">
      <div class="stack">
        <h2 id="delete-course-title">¿Borrar este aprendizaje?</h2>
        <p>Dejarás de ver sus estadísticas. Los libros y el cuaderno no se borran.</p>
        <div class="row end">
          <button type="button" (click)="confirmDelete.close()">Cancelar</button>
          <button type="button" class="primary danger" [disabled]="removing()" (click)="remove()">Borrar el aprendizaje</button>
        </div>
      </div>
    </dialog>
  `,
})
export class CoursePage implements OnInit {
  protected readonly session = inject(Session);
  private readonly courses = inject(Courses);
  private readonly notebooks = inject(Notebook);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  protected readonly course = signal<Course | null>(null);
  protected readonly books = signal<Book[]>([]);
  protected readonly notebook = signal<Summary | null>(null);
  private readonly progressApi = inject(Progress);
  private readonly progress = signal<BookProgress[]>([]);
  protected readonly total = computed(() => sum(this.progress()));
  protected readonly states = STATES;
  protected readonly stateOf = stateOf;
  protected readonly error = signal('');
  protected readonly removing = signal(false);
  protected readonly name = bookName;
  protected readonly levelName = levelName;

  constructor() {
    // What is due depends on the direction being practised.
    let saved = this.session.pairSaved();
    effect(() => {
      const now = this.session.pairSaved();
      if (now === saved) return;
      saved = now;
      untracked(() => {
        if (this.course()) void this.attempt(() => this.load());
      });
    });
  }

  ngOnInit() {
    void this.attempt(async () => {
      const course = await this.courses.get(this.id());
      await this.session.practise(course.baseLanguage, course.language);
      this.session.course.set(course);
      await this.load();
    });
  }

  private async load() {
    const [course, notebook, progress] = await Promise.all([
      this.courses.get(this.id()),
      this.notebooks.summary(),
      this.progressApi.courses(),
    ]);
    this.progress.set(progress.find((one) => one.id === course.id)?.books ?? []);
    this.course.set(course);
    this.books.set(course.books);
    this.notebook.set(notebook);
  }

  private async attempt(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected progressOf(id: string): BookProgress {
    return this.progress().find((book) => book.id === id) ?? { id, pages: 0, done: 0, mastered: 0 };
  }

  protected remove() {
    if (this.removing()) return;
    this.removing.set(true);
    void this.attempt(async () => {
      await this.courses.remove(this.id());
      this.session.course.set(null);
      await this.router.navigateByUrl('/');
    }).finally(() => this.removing.set(false));
  }
}
