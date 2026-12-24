import { Component, OnInit, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Course, Courses, Session, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';
import { LanguagePair } from '../language-pair';
import { Notebook, Summary } from '../notebook';

/** Inside an aprendizaje: its books, and the notebook and review of its language. */
@Component({
  imports: [LanguagePair, RouterLink],
  template: `
    <div class="page">
      <a class="link back" routerLink="/">Volver al inicio</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (course(); as current) {
        <div class="row between">
          <div>
            <h1>{{ current.title }}</h1>
            <p class="hint">Nivel {{ levelName(current.level) }} · {{ books().length === 1 ? '1 libro' : books().length + ' libros' }}</p>
            <app-language-pair />
          </div>
          <div class="row">
            @if (session.hasGrammar()) { <a class="link" routerLink="/gramatica">Gramática</a> }
            <a class="button" [routerLink]="['/aprendizajes', current.id, 'estadisticas']">Ver estadísticas</a>
            <a class="button" routerLink="/cuaderno">Mi cuaderno</a>
          </div>
        </div>

        @if (notebook(); as mine) {
          @if (mine.review.failed || mine.review.favorites || mine.review.words || mine.today) {
            <section class="today" aria-label="Repaso de hoy">
              <div>
                <h2>Repaso de hoy en {{ session.languageName(current.language).toLowerCase() }}</h2>
                <p>{{ reviewText(mine) }}</p>
                <progress [value]="mine.today" [max]="mine.goal">{{ mine.today }}</progress>
                <p class="small">Objetivo diario: {{ mine.today }} de {{ mine.goal }}@if (mine.streak) { · racha de {{ mine.streak === 1 ? '1 día' : mine.streak + ' días' }} }</p>
              </div>
              @if (mine.review.failed || mine.review.favorites) {
                <a class="button" routerLink="/cuaderno/practicar/repaso">Empezar el repaso</a>
              } @else if (mine.review.words) {
                <a class="button" routerLink="/cuaderno" [queryParams]="{ tab: 'vocabulario', tarjetas: 1 }">Repasar las palabras</a>
              }
            </section>
          }
        }

        <h2>Elige con qué libro empezar</h2>
        <ul class="books">
          @for (book of books(); track book.id) {
            <li>
              <a class="book" [class]="book.level" [routerLink]="['/libros', book.id]" [queryParams]="{ aprendizaje: current.id }">
                <span>{{ book.standard ? 'situación' : levelName(book.level) }}</span>
                <span class="book-title">{{ book.standard ? book.title : name(book) }}</span>
                <span>{{ book.phraseCount }} frases
                  @if (!book.standard && (book.languages[current.language] ?? 0) < book.phraseCount && current.language !== book.baseLanguage) {
                    <br />{{ book.languages[current.language] ?? 0 }} en {{ session.languageName(current.language).toLowerCase() }}
                  }
                  @if (book.due) { <br /><strong>{{ book.due }} para repasar hoy</strong> }
                </span>
              </a>
            </li>
          } @empty {
            <li>Este aprendizaje se ha quedado sin libros. Elige alguno.</li>
          }
        </ul>
        <div class="row">
          <a class="link" [routerLink]="['/aprendizajes', current.id, 'editar']">Editar: título, nivel o libros</a>
          @if (deleting()) {
            <span>Dejarás de ver sus estadísticas. Los libros y el cuaderno no se borran.</span>
            <button type="button" (click)="deleting.set(false)">Cancelar</button>
            <button type="button" (click)="remove()">Borrar el aprendizaje</button>
          } @else {
            <button type="button" class="link" (click)="deleting.set(true)">Borrar el aprendizaje</button>
          }
        </div>
      }
    </div>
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
  protected readonly deleting = signal(false);
  protected readonly error = signal('');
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
    const [course, notebook] = await Promise.all([this.courses.get(this.id()), this.notebooks.summary()]);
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

  protected reviewText({ review }: Summary) {
    const count = (total: number, one: string, many: string) => (total ? [`${total} ${total === 1 ? one : many}`] : []);
    const parts = [
      ...count(review.failed, 'frase que toca repasar', 'frases que toca repasar'),
      ...count(review.favorites, 'favorita', 'favoritas'),
      ...count(review.words, 'palabra', 'palabras'),
    ];
    return parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' y $1') : 'Hoy no te queda nada pendiente.';
  }

  protected remove() {
    void this.attempt(async () => {
      await this.courses.remove(this.id());
      this.session.course.set(null);
      await this.router.navigateByUrl('/');
    });
  }
}
