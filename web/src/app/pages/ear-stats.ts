import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { EarSummary, Progress } from '../progress';

/** The statistics of «Oído», «Variaciones» or «Conversación» for one book, apart from those of repeating. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" [routerLink]="['/libros', id(), 'elegir']" [queryParams]="{ aprendizaje: aprendizaje() }">Volver al libro</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (book(); as current) {
        <h1>Estadísticas de {{ current.standard ? current.title : name(current) }}</h1>
        <nav class="tabs" aria-label="Modo">
          <a class="button" [routerLink]="['/libros', id(), 'estadisticas']" [queryParams]="{ aprendizaje: aprendizaje() }">Repetir</a>
          <a class="button" [class.primary]="mode() === 'oido'" [routerLink]="['/libros', id(), 'oido', 'estadisticas']" [queryParams]="{ aprendizaje: aprendizaje() }">Oído</a>
          @if (hasVariations()) {
            <a class="button" [class.primary]="mode() === 'variaciones'" [routerLink]="['/libros', id(), 'variaciones', 'estadisticas']" [queryParams]="{ aprendizaje: aprendizaje() }">Variaciones</a>
          }
          @if (hasConversations()) {
            <a class="button" [class.primary]="mode() === 'conversacion'" [routerLink]="['/libros', id(), 'conversacion', 'estadisticas']" [queryParams]="{ aprendizaje: aprendizaje() }">Conversación</a>
          }
        </nav>
        @if (summary(); as mine) {
          <section class="panel stack">
            <h2>{{ mine.good }} de {{ mine.total }} {{ words().counted }}</h2>
            <progress class="bar-progress" [value]="mine.good" [max]="mine.total || 1"></progress>
            <p class="hint">Has probado {{ mine.heard }}. Cuenta el último resultado de cada una.</p>
            <a class="button primary start" [routerLink]="['/libros', id(), mode()]" [queryParams]="{ aprendizaje: aprendizaje() }">{{ words().practise }}</a>
          </section>
          @if (mine.hard.length) {
            <div class="row between">
              <h2>Se te resisten</h2>
              @if (mode() !== 'conversacion') {
                <a class="button" [routerLink]="['/libros', id(), mode()]" [queryParams]="{ aprendizaje: aprendizaje(), frases: codes(mine) }">Practicar solo estas</a>
              }
            </div>
            <ul class="entries">
              @for (phrase of mine.hard; track phrase.code + ':' + phrase.n) {
                <li><div class="phrase"><span>{{ phrase.target }}</span><span class="hint">{{ phrase.source }}</span></div></li>
              }
            </ul>
          }
        }
      }
    </div>
  `,
})
export class EarStatsPage implements OnInit {
  private readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  private readonly progress = inject(Progress);
  readonly id = input.required<string>();
  readonly aprendizaje = input<string>();
  /** From the route. */
  readonly mode = input<'oido' | 'variaciones' | 'conversacion'>('oido');
  protected readonly words = computed(
    () =>
      ({
        oido: { counted: 'frases entendidas', practise: 'Practicar el oído' },
        variaciones: { counted: 'variaciones bien', practise: 'Practicar variaciones' },
        conversacion: { counted: 'frases de los diálogos bien', practise: 'Practicar conversación' },
      })[this.mode()],
  );
  protected readonly hasConversations = signal(false);
  protected readonly hasVariations = signal(false);
  protected readonly name = bookName;
  protected readonly book = signal<Book | null>(null);
  protected readonly summary = signal<EarSummary | null>(null);
  protected readonly error = signal('');

  protected codes(summary: EarSummary) {
    return summary.hard.map((phrase) => (phrase.n === undefined ? phrase.code : `${phrase.code}:${phrase.n}`)).join(',');
  }

  ngOnInit() {
    void (async () => {
      try {
        if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
        else this.session.course.set(null);
        this.book.set(await this.books.get(this.id()));
        this.hasVariations.set((await this.progress.variations(this.id())).length > 0);
        this.hasConversations.set((await this.progress.conversations(this.id())).length > 0);
        const summary = { oido: this.progress.ear, variaciones: this.progress.varied, conversacion: this.progress.conversed }[this.mode()];
        this.summary.set(await summary(this.id(), this.aprendizaje()));
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }
}
