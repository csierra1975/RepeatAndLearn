import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Attempt, Books, Progress, Session, errorMessage } from '../api';

const WIDTH = 420;
const HEIGHT = 140;
const TOP = 20;
const SHOWN = 14;

/** Marks of each page over time, for the language pair being practised. */
@Component({
  imports: [RouterLink, DatePipe],
  template: `
    <div class="page">
      <a class="link back" [routerLink]="['/libros', id()]">Volver al libro</a>
      <h1>Mi progreso</h1>
      @if (session.profile(); as me) {
        <p class="hint">Hablo {{ session.languageName(me.speakLanguage).toLowerCase() }} y aprendo
          {{ session.languageName(me.learnLanguage).toLowerCase() }}. Cada pareja de idiomas tiene sus propias notas.</p>
      }
      <p role="alert" class="error">{{ error() }}</p>
      @if (progress(); as data) {
        @if (!data.pages.length) {
          <p>Todavía no has completado ninguna página con la corrección de voz.</p>
        }
        @for (page of data.pages; track page.page) {
          <section class="summary stack" [attr.aria-label]="'Página ' + page.page">
            <div class="row between">
              <h2>Página {{ page.page }}</h2>
              @if (page.mastered) { <span class="badge">Superada el {{ page.mastered | date: 'd/M/y' }}</span> }
            </div>
            <svg class="chart" [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img"
              [attr.aria-label]="'Nota de los últimos intentos de la página ' + page.page">
              <line x1="0" [attr.x2]="width" [attr.y1]="height - 1" [attr.y2]="height - 1" stroke="var(--line)" />
              @for (bar of bars(page.attempts); track $index) {
                <path [attr.d]="bar.path" fill="var(--green)">
                  <title>{{ bar.date | date: 'd/M H:mm' }}: {{ bar.score }} puntos</title>
                </path>
                <text [attr.x]="bar.x" [attr.y]="bar.y - 6" text-anchor="middle" font-size="13" fill="var(--ink)">{{ bar.score }}</text>
              }
            </svg>
            <div class="table-box">
              <table>
                <thead><tr><th>Día</th><th>Nota</th><th>Frases bien</th><th>Pausas</th></tr></thead>
                <tbody>
                  @for (attempt of page.attempts.slice().reverse(); track $index) {
                    <tr>
                      <td>{{ attempt.date | date: 'd/M/y H:mm' }}</td>
                      <td>{{ attempt.score }}</td>
                      <td>{{ attempt.good }} de {{ attempt.total }}</td>
                      <td>{{ attempt.pauses }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
        @if (data.words.length) {
          <section class="stack">
            <h2>Palabras para practicar</h2>
            <p>@for (item of data.words; track item.word; let last = $last) {
              {{ item.word }} ({{ item.count }}){{ last ? '' : ', ' }}
            }</p>
          </section>
        }
      }
    </div>
  `,
})
export class ProgressPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  readonly id = input.required<string>();
  protected readonly progress = signal<Progress | null>(null);
  protected readonly error = signal('');
  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;

  ngOnInit() {
    this.books.progress(this.id()).then(
      (progress) => this.progress.set(progress),
      (error) => this.error.set(errorMessage(error)),
    );
  }

  /** Columns from a zero baseline with a rounded top. */
  protected bars(attempts: Attempt[]) {
    const step = WIDTH / SHOWN;
    const wide = 20;
    return attempts.slice(-SHOWN).map((attempt, index) => {
      const left = index * step + (step - wide) / 2;
      const tall = Math.max(1, (attempt.score / 100) * (HEIGHT - TOP));
      const y = HEIGHT - tall;
      const round = Math.min(4, tall);
      const path = `M${left} ${HEIGHT}V${y + round}q0 ${-round} ${round} ${-round}h${wide - 2 * round}q${round} 0 ${round} ${round}V${HEIGHT}z`;
      return { path, x: left + wide / 2, y, score: attempt.score, date: attempt.date };
    });
  }
}
