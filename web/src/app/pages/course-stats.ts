import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookState, CourseStats, Courses, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { ChartPoint, LineChart } from '../line-chart';
import { BookProgress, Progress } from '../progress';
import { plural, shortDay, sparkLine } from './stats';

type BookRow = CourseStats['books'][number];

const STATES: Record<BookState, string> = {
  nuevo: 'Sin empezar',
  empezando: 'Empezando',
  bien: 'Vas bien',
  cuesta: 'Te cuesta',
  superada: 'Superado',
};

/** The level above the statistics of a book: all the books of an aprendizaje. */
@Component({
  imports: [LineChart, RouterLink],
  template: `
    <div class="page stats">
      <a class="button go-back" [routerLink]="['/aprendizajes', id()]">Volver al aprendizaje</a>
      <p role="alert" class="error">{{ error() }}</p>

      @if (stats(); as data) {
        <div>
          <h1>Estadísticas de {{ session.course()?.title }}</h1>
          <span class="hint">{{ pair() }}</span>
        </div>

        <div class="stats-top">
          <section class="summary stack" aria-label="Cómo vas">
            @if (data.line.length) {
              <p class="headline"><strong>{{ data.good }}</strong> de {{ data.total }} frases ya te salen bien</p>
              <p>{{ text() }}</p>
              @if (data.line.length > 1) {
                <app-line-chart name="Frases que te salen bien, día a día" [points]="line()" [max]="data.total" />
              } @else {
                <p class="hint">Cuando practiques otro día, aquí verás la línea de tu progreso.</p>
              }
            } @else {
              <h2>Aún no hay nada que contar</h2>
              <p>Practica una página con «Corregir mi voz» y aquí verás cómo vas. Con «Solo escuchar» no hay notas.</p>
            }
          </section>

          @if (data.books.length) {
            <section class="advice" aria-label="Por dónde seguir">
              <span>Por dónde seguir</span>
              @if (next(); as go) {
                <h2>{{ go.title }}</h2>
                <p>{{ go.text }}</p>
                <a class="button" [routerLink]="['/libros', go.book.id]" [queryParams]="{ aprendizaje: id(), pagina: go.page }">{{ go.page ? 'Practicar la página ' + go.page : 'Practicar' }}</a>
              } @else if (data.total) {
                <h2>¡Aprendizaje superado!</h2>
                <p>Lo tienes todo superado. Vuelve a ello cuando te toque el repaso, o añade más.</p>
              } @else {
                <h2>Todavía no hay frases traducidas</h2>
                <p>Cuando las frases estén traducidas a este idioma, podrás practicarlas.</p>
              }
            </section>
          }
        </div>

        <section class="summary">
          <h2>Una a una</h2>
          <ul class="stat-list">
            @for (book of data.books; track book.id) {
              <li>
                <a class="stat-page" [routerLink]="['/libros', book.id, 'estadisticas']" [queryParams]="{ aprendizaje: id() }">
                  <span class="name">
                    <strong>{{ name(book) }}</strong>
                    <span class="hint">{{ detail(book) }}</span>
                  </span>
                  @if (book.line.length) {
                    @let line = spark(book);
                    <svg class="spark" width="160" height="40" viewBox="0 0 160 40" aria-hidden="true">
                      <path [attr.d]="line.line" /><circle cx="154" [attr.cy]="line.y" r="4" />
                    </svg>
                  }
                  <strong class="last percent">{{ percent(book) }}%<span class="unseen"> de las frases bien</span></strong>
                  <span class="state" [class]="book.state">{{ book.state === 'nuevo' && book.listens ? 'Sin nota' : states[book.state] }}</span>
                  <svg class="chevron" width="12" height="20" viewBox="0 0 12 20" aria-hidden="true"><path d="M2 3l7 7-7 7" /></svg>
                </a>
              </li>
            } @empty {
              <li>Este aprendizaje no tiene frases ni situaciones.</li>
            }
          </ul>
          <p class="hint">El porcentaje es el de frases que te salen bien en cada una.</p>
        </section>
      }
    </div>
  `,
})
export class CourseStatsPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly courses = inject(Courses);
  readonly id = input.required<string>();
  protected readonly states = STATES;
  protected readonly stats = signal<CourseStats | null>(null);
  private readonly progress = inject(Progress);
  /** Pages gone through, listening or speaking: the same count the aprendizaje shows. */
  private readonly gone = signal<BookProgress[]>([]);
  protected readonly error = signal('');

  protected readonly pair = computed(() => {
    const me = this.session.profile()!;
    return `De ${this.session.languageName(me.speakLanguage).toLowerCase()} a ${this.session.languageName(me.learnLanguage).toLowerCase()}`;
  });
  protected readonly line = computed<ChartPoint[]>(() =>
    this.stats()!.line.map(({ day, good }) => {
      const label = shortDay(day, 'UTC');
      return { label, value: good, detail: `${label}: ${plural(good, 'frase bien', 'frases bien')}` };
    }),
  );
  protected readonly text = computed(() => {
    const { weekAgo, books } = this.stats()!;
    const before = weekAgo === null ? '' : `Hace una semana ${weekAgo === 1 ? 'era' : 'eran'} ${weekAgo}. `;
    const started = books.filter((book) => book.state !== 'nuevo' || book.listens).length;
    const mastered = books.filter((book) => book.state === 'superada').length;
    return `${before}Has empezado ${started} de ${plural(books.length, 'lista o situación', 'listas y situaciones')}${mastered ? ` y superado ${mastered}` : ''}.`;
  });
  protected readonly next = computed(() => {
    const { next, books } = this.stats()!;
    if (!next) return null;
    const book = books[next.book]!;
    const name = this.name(book);
    if (book.state === 'cuesta') {
      const pages = new Intl.ListFormat('es').format(book.hardPages.map(String));
      return { book, page: next.page, title: `Repasa «${name}»`, text: `Te ${book.hardPages.length === 1 ? 'cuesta la página' : 'cuestan las páginas'} ${pages}.` };
    }
    return book.state === 'nuevo'
      ? { book, page: next.page, title: `Empieza «${name}»`, text: book.listens ? 'Lo has escuchado, pero aún no tiene ninguna nota.' : 'Todavía no lo has practicado en este aprendizaje.' }
      : { book, page: next.page, title: `Sigue con «${name}»`, text: `Ya te salen bien ${book.good} de ${book.total} frases.` };
  });

  ngOnInit() {
    this.courses
      .enter(this.id())
      .then(() => Promise.all([this.courses.stats(this.id()), this.progress.courses()]))
      .then(
        ([stats, progress]) => {
          this.gone.set(progress.find((course) => course.id === this.id())?.books ?? []);
          this.stats.set(stats);
        },
        (error) => this.error.set(errorMessage(error)),
      );
  }

  protected name(book: BookRow) {
    return book.standard ? book.title : bookName(book);
  }

  protected percent(book: BookRow) {
    return book.total ? Math.round((book.good * 100) / book.total) : 0;
  }

  protected detail(book: BookRow) {
    if (!book.total) return 'Sin frases traducidas';
    const done = this.gone().find((one) => one.id === book.id)?.done ?? 0;
    const pages = `${done} de ${plural(book.pageCount, 'página hecha', 'páginas hechas')}`;
    return [
      pages,
      ...(book.pagesDone ? [`${book.pagesDone} con nota`] : []),
      ...(book.attempts ? [plural(book.attempts, 'intento', 'intentos')] : []),
      ...(book.listens ? [plural(book.listens, 'página escuchada', 'páginas escuchadas')] : []),
      ...(book.pagesMastered ? [plural(book.pagesMastered, 'superada', 'superadas')] : []),
    ].join(' · ');
  }

  protected spark(book: BookRow) {
    return sparkLine(book.line, book.total);
  }
}
