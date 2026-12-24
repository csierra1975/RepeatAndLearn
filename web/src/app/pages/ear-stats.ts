import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { EarSummary, Progress } from '../progress';

/** The statistics of «Oído» for one book, apart from those of repeating. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="link back" [routerLink]="['/libros', id(), 'elegir']" [queryParams]="{ aprendizaje: aprendizaje() }">Volver al libro</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (book(); as current) {
        <h1>Estadísticas de {{ current.standard ? current.title : name(current) }}</h1>
        <nav class="tabs" aria-label="Modo">
          <a class="button" [routerLink]="['/libros', id(), 'estadisticas']" [queryParams]="{ aprendizaje: aprendizaje() }">Repetir</a>
          <a class="button primary" aria-current="page" [routerLink]="[]" queryParamsHandling="preserve">Oído</a>
        </nav>
        @if (summary(); as mine) {
          <section class="panel stack">
            <h2>{{ mine.good }} de {{ mine.total }} frases entendidas</h2>
            <progress class="bar-progress" [value]="mine.good" [max]="mine.total || 1"></progress>
            <p class="hint">Has probado {{ mine.heard }}. Cuenta el último resultado de cada una.</p>
            <a class="button primary start" [routerLink]="['/libros', id(), 'oido']" [queryParams]="{ aprendizaje: aprendizaje() }">Practicar el oído</a>
          </section>
          @if (mine.hard.length) {
            <div class="row between">
              <h2>Se te resisten</h2>
              <a class="button" [routerLink]="['/libros', id(), 'oido']" [queryParams]="{ aprendizaje: aprendizaje(), frases: codes(mine) }">Practicar solo estas</a>
            </div>
            <ul class="entries">
              @for (phrase of mine.hard; track phrase.code) {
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
  protected readonly name = bookName;
  protected readonly book = signal<Book | null>(null);
  protected readonly summary = signal<EarSummary | null>(null);
  protected readonly error = signal('');

  protected codes(summary: EarSummary) {
    return summary.hard.map((phrase) => phrase.code).join(',');
  }

  ngOnInit() {
    void (async () => {
      try {
        if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
        else this.session.course.set(null);
        this.book.set(await this.books.get(this.id()));
        this.summary.set(await this.progress.ear(this.id(), this.aprendizaje()));
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }
}
