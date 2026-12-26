import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, CourseDetail, Courses, Session, StudyCard, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';
import { LanguagePair } from '../language-pair';
import { KIND_NAMES } from '../levels';
import { Notebook, Summary } from '../notebook';
import { BookProgress, Progress, STATES, stateOf, sum } from '../progress';
import { TodayReview } from '../today-review';

/** Inside an aprendizaje: what was chosen for it, and the notebook and review of its language. */
@Component({
  imports: [LanguagePair, RouterLink, TodayReview],
  styles: `.title { font-weight: 700; color: inherit; }`,
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (course(); as current) {
        <div class="row between">
          <div>
            <h1>{{ current.title }}</h1>
            <p class="hint">Nivel {{ levelName(current.level) }}</p>
            <app-language-pair />
          </div>
          <a class="button" [routerLink]="['/aprendizajes', current.id, 'estadisticas']">Ver estadísticas</a>
        </div>

        @if (books().length) {
          <section class="panel stack" aria-label="Lo que llevas">
            <div class="row between">
              <h2>Llevas un {{ total().percent }} % de las frases</h2>
              @if (total().booksMastered) { <span class="badge">{{ total().booksMastered }} de {{ books().length }} superadas</span> }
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

        @for (part of bookParts(); track part.id) {
          <section class="stack" [attr.aria-label]="part.name">
            <div class="row between">
              <h2>{{ part.name }}</h2>
              <a class="button" [routerLink]="['/aprendizajes', current.id, 'anadir', part.id]" [attr.aria-label]="'Añadir ' + part.name.toLowerCase()">+ Añadir</a>
            </div>
            <ul class="books">
              @for (book of part.books; track book.id) {
                @let far = progressOf(book.id);
                <li>
                  <a class="progress-card" [class]="stateOf(far).id" [routerLink]="['/libros', book.id, 'elegir']" [queryParams]="{ aprendizaje: current.id }">
                    <span class="row between"><strong>{{ name(book) }}</strong><span class="badge">{{ stateOf(far).name }}</span></span>
                    <span>{{ book.phraseCount }} frases · {{ levelName(book.level) }}</span>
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
                <li class="hint">{{ part.empty }}</li>
              }
            </ul>
          </section>
        }

        <section class="stack" aria-label="Actividades">
          <div class="row between">
            <h2>Actividades</h2>
            <a class="button" [routerLink]="['/aprendizajes', current.id, 'anadir', 'actividades']" aria-label="Añadir actividades">+ Añadir</a>
          </div>
          <ul class="entries">
            @for (activity of current.activities; track activity.id) {
              <li>
                <div class="grow"><a class="title" [routerLink]="['/actividades', activity.id]" [queryParams]="{ aprendizaje: current.id }">{{ activity.title }}</a>
                  <div class="hint">{{ activity.level }} · {{ activity.done }} de {{ activity.total }} ejercicios hechos</div></div>
                <span class="badge">{{ activity.done >= activity.total ? 'hecha' : activity.done ? 'en marcha' : 'nueva' }}</span>
              </li>
            } @empty {
              <li class="hint">Todavía no hay ninguna.</li>
            }
          </ul>
        </section>

        <section class="stack" aria-label="Fichas">
          <div class="row between">
            <h2>Fichas</h2>
            <a class="button" [routerLink]="['/aprendizajes', current.id, 'anadir', 'fichas']" aria-label="Añadir fichas">+ Añadir</a>
          </div>
          <ul class="entries">
            @for (card of current.fichas; track card.id) {
              <li>
                <div class="grow"><a class="title" [routerLink]="['/fichas', card.id]" [queryParams]="{ aprendizaje: current.id }">{{ card.title }}</a>
                  <div class="hint">{{ card.learned }} de {{ card.total }} palabras</div></div>
              </li>
            } @empty {
              <li class="hint">Todavía no hay ninguna.</li>
            }
          </ul>
        </section>

        @if (session.grammar() || current.expressions.length) {
          <section class="stack" aria-label="Palabras y expresiones">
            <div class="row between">
              <h2>Palabras y expresiones</h2>
              <a class="button" [routerLink]="['/aprendizajes', current.id, 'anadir', 'palabras']" aria-label="Añadir palabras y expresiones">+ Añadir</a>
            </div>
            <ul class="entries">
              @for (pack of packs(); track pack.id) {
                <li>
                  <div class="grow"><a class="title" [routerLink]="['/aprendizajes', current.id, 'anadir', 'palabras']" [queryParams]="{ nivel: pack.level }">{{ pack.name }} {{ pack.level }}</a>
                    <div class="hint">{{ pack.learned }} de {{ pack.total }} aprendidos</div></div>
                </li>
              } @empty {
                <li class="hint">Todavía no hay ninguna. Añade las de tu nivel de una vez.</li>
              }
            </ul>
            @if (today(); as cards) {
              @if (cards.review.length || cards.fresh.length) {
                <div class="panel stack">
                  <h3>Hoy te tocan {{ cards.review.length + cards.fresh.length }}</h3>
                  <p class="hint">{{ cards.fresh.length }} nuevas y {{ cards.review.length }} de repaso</p>
                  <a class="button primary start" [routerLink]="['/aprendizajes', current.id, 'tarjetas']">Practicar con tarjetas</a>
                </div>
              } @else if (current.expressions.length) {
                <p class="hint">Hoy no te toca ninguna tarjeta más.</p>
              }
            }
          </section>
        }

        <div class="row">
          <a class="link" [routerLink]="['/aprendizajes', current.id, 'editar']">Cambiar el título o el nivel</a>
          <button type="button" class="link danger" (click)="confirmDelete.showModal()">Borrar el aprendizaje</button>
        </div>
      }
    </div>

    <dialog #confirmDelete closedby="any" aria-labelledby="delete-course-title">
      <div class="stack">
        <h2 id="delete-course-title">¿Borrar este aprendizaje?</h2>
        <p>Dejarás de ver sus estadísticas. Tus frases, actividades y el cuaderno no se borran.</p>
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
  protected readonly course = signal<CourseDetail | null>(null);
  protected readonly today = signal<{ review: StudyCard[]; fresh: StudyCard[] } | null>(null);
  protected readonly bookParts = computed(() => [
    { id: 'frases', name: 'Frases', empty: 'Todavía no hay ninguna.', books: this.books().filter((book) => !book.standard) },
    { id: 'situaciones', name: 'Situaciones', empty: 'Todavía no hay ninguna.', books: this.books().filter((book) => book.standard) },
  ]);
  /** The expressions, gathered by kind and level. */
  protected readonly packs = computed(() => {
    const packs = new Map<string, { id: string; name: string; level: string; total: number; learned: number }>();
    for (const item of this.course()?.expressions ?? []) {
      const id = `${item.kind}:${item.level}`;
      const pack = packs.get(id) ?? { id, name: KIND_NAMES[item.kind] ?? item.kind, level: item.level, total: 0, learned: 0 };
      pack.total++;
      if (item.learned) pack.learned++;
      packs.set(id, pack);
    }
    return [...packs.values()].sort((a, b) => a.level.localeCompare(b.level) || a.name.localeCompare(b.name));
  });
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
    const [course, notebook, progress, today] = await Promise.all([
      this.courses.get(this.id()),
      this.notebooks.summary(),
      this.progressApi.courses(),
      this.courses.study(this.id()),
    ]);
    this.today.set(today);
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
