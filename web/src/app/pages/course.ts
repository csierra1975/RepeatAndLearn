import { Component, ElementRef, OnInit, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, CourseDetail, Courses, Session, StudyCard, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';
import { about, bookTime, fichaTime, flashcardsTime } from '../estimate';
import { ICONS, Icon } from '../icon';
import { LanguagePair } from '../language-pair';
import { KIND_NAMES } from '../levels';
import { Notebook, Summary } from '../notebook';
import { BookProgress, Progress, STATES, stateOf, sum } from '../progress';
import { TodayPlan } from '../today-plan';
import { TodayReview } from '../today-review';

/** Inside an aprendizaje: what was chosen for it, and the notebook and review of its language. */
@Component({
  imports: [Icon, LanguagePair, RouterLink, TodayPlan, TodayReview],
  // Everything sits on one card, so what goes inside is told apart by its background.
  styles: `
    .course-panel :is(.panel, .progress-card.nuevo) { background: var(--bg); }
    .head { flex-wrap: nowrap; align-items: flex-start; gap: 8px; }
    .head h1 { min-width: 0; overflow-wrap: anywhere; }
    .kind { flex: none; font-size: 1rem; padding: 6px 14px; }
    /* Everything chosen is a small card, three in a row also on a phone. */
    .minis { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .minis > li { position: relative; display: flex; }
    .minis > li.hint { grid-column: 1 / -1; }
    .mini { flex: 1; min-width: 0; gap: 6px; padding: 10px 10px 50px; border-radius: 16px; font-size: 0.8125rem; line-height: 1.3; overflow-wrap: anywhere; hyphens: auto; }
    .mini strong { font-size: 0.9375rem; line-height: 1.2; }
    .mini progress { flex: none; height: 6px; margin-top: auto; }
    .bin { position: absolute; right: 6px; bottom: 6px; width: 40px; min-height: 40px; padding: 0; color: var(--bad); }
  `,
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (course(); as current) {
        <section class="panel stack course-panel">
        <div class="row between head">
          <h1>{{ current.title }}</h1>
          <span class="badge kind">Aprendizaje</span>
        </div>
        <div class="stack">
          <p class="hint">{{ session.languageName(current.language) }} · nivel {{ levelName(current.level) }}</p>
          <app-language-pair />
          <div class="row">
            <a class="button" [routerLink]="['/aprendizajes', current.id, 'estadisticas']">Ver estadísticas</a>
            <a class="button" [routerLink]="['/aprendizajes', current.id, 'guia']">Guía de estudio</a>
          </div>
        </div>

        <app-today-plan [course]="current.id" />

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
            <ul class="minis">
              @for (book of part.books; track book.id) {
                @let far = progressOf(book.id);
                <li>
                  <a class="progress-card mini" [class]="stateOf(far).id" [routerLink]="['/libros', book.id, 'elegir']" [queryParams]="{ aprendizaje: current.id }">
                    <strong>{{ name(book) }}</strong>
                    <span>{{ book.phraseCount === 1 ? '1 frase' : book.phraseCount + ' frases' }} · {{ levelName(book.level) }}</span>
                    <span>{{ about(bookTime(book, current.language, session.pauses())) }}</span>
                    @if (!book.standard && (book.languages[current.language] ?? 0) < book.phraseCount && current.language !== book.baseLanguage) {
                      <span>{{ book.languages[current.language] ?? 0 }} en {{ session.languageName(current.language).toLowerCase() }}</span>
                    }
                    <progress [value]="far.done" [max]="far.pages || 1" [attr.aria-label]="far.done + ' de ' + far.pages + ' páginas'"></progress>
                    <span>{{ stateOf(far).name }}@if (far.done) { · {{ far.done }} de {{ far.pages }} pág. }</span>
                    @if (book.due) { <strong>{{ book.due }} para repasar hoy</strong> }
                  </a>
                  <button type="button" class="option bin" [attr.aria-label]="'Quitar ' + name(book)" title="Quitar del aprendizaje"
                    (click)="ask(name(book), 'bookIds', [book.id])"><app-icon [path]="icons.trash" /></button>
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
          <ul class="minis">
            @for (activity of current.activities; track activity.id) {
              <li>
                <a class="progress-card mini" [class]="share(activity.done, activity.total)" [routerLink]="['/actividades', activity.id]" [queryParams]="{ aprendizaje: current.id }">
                  <strong>{{ activity.title }}</strong>
                  <span>{{ activity.level }} · {{ activity.total === 1 ? '1 ejercicio' : activity.total + ' ejercicios' }}</span>
                  <span>{{ about(activity.seconds) }}</span>
                  <progress [value]="activity.done" [max]="activity.total || 1" [attr.aria-label]="activity.done + ' de ' + activity.total + ' ejercicios hechos'"></progress>
                  <span>{{ activity.done >= activity.total ? 'Hecha' : activity.done ? activity.done + ' de ' + activity.total + ' hechos' : 'Nueva' }}</span>
                </a>
                <button type="button" class="option bin" [attr.aria-label]="'Quitar ' + activity.title" title="Quitar del aprendizaje"
                  (click)="ask(activity.title, 'activityIds', [activity.id])"><app-icon [path]="icons.trash" /></button>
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
          <ul class="minis">
            @for (card of current.fichas; track card.id) {
              <li>
                <a class="progress-card mini" [class]="share(card.learned, card.total)" [routerLink]="['/fichas', card.id]" [queryParams]="{ aprendizaje: current.id }">
                  <strong>{{ card.title }}</strong>
                  <span>{{ card.total }} palabras</span>
                  <span>{{ about(fichaTime(card.total)) }}</span>
                  <progress [value]="card.learned" [max]="card.total || 1" [attr.aria-label]="card.learned + ' de ' + card.total + ' palabras'"></progress>
                  <span>{{ card.learned }} de {{ card.total }}</span>
                </a>
                <button type="button" class="option bin" [attr.aria-label]="'Quitar ' + card.title" title="Quitar del aprendizaje"
                  (click)="ask(card.title, 'cardIds', [card.id])"><app-icon [path]="icons.trash" /></button>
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
            <ul class="minis">
              @for (pack of packs(); track pack.id) {
                <li>
                  <a class="progress-card mini" [class]="share(pack.learned, pack.total)" [routerLink]="['/aprendizajes', current.id, 'anadir', 'palabras']" [queryParams]="{ nivel: pack.level }">
                    <strong>{{ pack.name }}</strong>
                    <span>{{ pack.level }} · {{ pack.total }}</span>
                    <span>{{ about(flashcardsTime(pack.total)) }}</span>
                    <progress [value]="pack.learned" [max]="pack.total || 1" [attr.aria-label]="pack.learned + ' de ' + pack.total + ' aprendidos'"></progress>
                    <span>{{ pack.learned }} aprendidos</span>
                  </a>
                  <button type="button" class="option bin" [attr.aria-label]="'Quitar ' + pack.name + ' ' + pack.level" title="Quitar del aprendizaje"
                    (click)="ask(pack.name + ' ' + pack.level, 'items', keysOf(pack.id))"><app-icon [path]="icons.trash" /></button>
                </li>
              } @empty {
                <li class="hint">Todavía no hay ninguna. Añade las de tu nivel de una vez.</li>
              }
            </ul>
            @if (today(); as cards) {
              @if (cards.review.length || cards.fresh.length) {
                <div class="panel stack">
                  <h3>Hoy te tocan {{ cards.review.length + cards.fresh.length }}</h3>
                  <p class="hint">{{ cards.fresh.length }} nuevas y {{ cards.review.length }} de repaso · {{ about(flashcardsTime(cards.review.length + cards.fresh.length)) }}</p>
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
        </section>
      }
    </div>

    <dialog #confirmTake closedby="any" aria-labelledby="take-title" (close)="taking.set(null)">
      @if (taking(); as one) {
        <div class="stack">
          <h2 id="take-title">¿Seguro que quieres quitar «{{ one.name }}»?</h2>
          <p>Sale de este aprendizaje y de su guía de estudio. Sigue en la Biblioteca y no se pierde lo que has practicado.</p>
          <div class="row end">
            <button type="button" (click)="confirmTake.close()">Cancelar</button>
            <button type="button" class="primary danger" [disabled]="removing()" (click)="take()">Quitar</button>
          </div>
        </div>
      }
    </dialog>

    <dialog #confirmDelete closedby="any" aria-labelledby="delete-course-title">
      <div class="stack">
        <h2 id="delete-course-title">¿Borrar este aprendizaje?</h2>
        <p>Tus frases, actividades, lo que has practicado y el cuaderno no se borran.</p>
        <div class="row end">
          <button type="button" (click)="confirmDelete.close()">Cancelar</button>
          <button type="button" class="primary danger" [disabled]="removing()" (click)="remove()">Borrar el aprendizaje</button>
        </div>
      </div>
    </dialog>
  `,
})
export class CoursePage implements OnInit {
  protected readonly about = about;
  protected readonly bookTime = bookTime;
  protected readonly fichaTime = fichaTime;
  protected readonly flashcardsTime = flashcardsTime;
  protected readonly session = inject(Session);
  private readonly courses = inject(Courses);
  private readonly notebooks = inject(Notebook);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  protected readonly course = signal<CourseDetail | null>(null);
  protected readonly today = signal<{ review: StudyCard[]; fresh: StudyCard[] } | null>(null);
  protected readonly bookParts = computed(() => [
    { id: 'frases', name: 'Frases', empty: 'Todavía no hay ninguna.', books: this.books().filter((book) => !book.standard && !book.asSituation) },
    { id: 'situaciones', name: 'Situaciones', empty: 'Todavía no hay ninguna.', books: this.books().filter((book) => book.standard || book.asSituation) },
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
  /** The colour of what is counted in exercises or words, like that of the lists of phrases. */
  protected share(done: number, total: number) {
    return total && done >= total ? 'superado' : done ? 'marcha' : 'nuevo';
  }
  protected readonly error = signal('');
  protected readonly removing = signal(false);
  protected readonly name = bookName;
  protected readonly levelName = levelName;
  protected readonly icons = ICONS;
  /** What is about to be taken out, while it is confirmed. */
  protected readonly taking = signal<{ name: string; part: 'bookIds' | 'activityIds' | 'cardIds' | 'items'; ids: string[] } | null>(null);
  private readonly takeDialog = viewChild.required<ElementRef<HTMLDialogElement>>('confirmTake');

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

  protected keysOf(pack: string) {
    return (this.course()?.expressions ?? []).filter((item) => `${item.kind}:${item.level}` === pack).map((item) => item.key);
  }

  protected ask(name: string, part: 'bookIds' | 'activityIds' | 'cardIds' | 'items', ids: string[]) {
    this.taking.set({ name, part, ids });
    this.takeDialog().nativeElement.showModal();
  }

  protected take() {
    const one = this.taking();
    if (!one || this.removing()) return;
    this.removing.set(true);
    void this.attempt(async () => {
      await this.courses.update(this.id(), { [one.part]: this.course()![one.part].filter((id) => !one.ids.includes(id)) });
      await this.load();
    }).finally(() => {
      this.removing.set(false);
      this.takeDialog().nativeElement.close();
    });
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
