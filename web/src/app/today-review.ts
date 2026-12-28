import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from './api';
import { about, phrasesTime } from './estimate';
import { Summary } from './notebook';

/** What is left to go over today, with the daily goal and the run of days. */
@Component({
  selector: 'app-today-review',
  imports: [RouterLink],
  template: `
    @let mine = summary();
    <section class="panel stack" aria-label="Repaso de hoy">
      <div class="row between">
        <h2>Repaso de hoy</h2>
        @if (mine.streak) { <span class="badge">racha: {{ mine.streak === 1 ? '1 día' : mine.streak + ' días' }}</span> }
      </div>
      <p class="hint">{{ text() }}</p>
      <progress class="bar-progress" [value]="mine.today" [max]="mine.goal">{{ mine.today }}</progress>
      <p class="hint">Objetivo diario: {{ mine.today }} de {{ mine.goal }}</p>
      @if (mine.review.failed || mine.review.favorites || mine.review.words) {
        <a class="button start" routerLink="/repaso">Empezar el repaso</a>
      }
    </section>
  `,
})
export class TodayReview {
  private readonly session = inject(Session);
  readonly summary = input.required<Summary>();
  protected readonly text = computed(() => {
    const { review } = this.summary();
    const count = (total: number, one: string, many: string) => (total ? [`${total} ${total === 1 ? one : many}`] : []);
    const parts = [
      ...count(review.failed, 'frase que toca repasar', 'frases que toca repasar'),
      ...count(review.favorites, 'favorita', 'favoritas'),
      ...count(review.words, 'palabra', 'palabras'),
    ];
    const time = about(phrasesTime(review.failed + review.favorites + review.words, this.session.pauses()));
    return parts.length ? `${parts.join(', ').replace(/, ([^,]*)$/, ' y $1')} · ${time}` : 'Hoy no te queda nada pendiente.';
  });
}
