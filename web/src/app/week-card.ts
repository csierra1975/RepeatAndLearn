// On Inicio: what has been studied this week, and the way to «Mi progreso».
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { localDay } from './api';
import { StudyData, daysOf, duration, level, minutes, rangeOf, streaks } from './study-period';
import { StudyTime } from './study-time';

@Component({
  selector: 'app-week-card',
  imports: [RouterLink],
  template: `
    @if (data()?.days?.length) {
      <section class="panel stack" aria-labelledby="week-title">
        <div class="row between">
          <h2 id="week-title">Esta semana</h2>
          <span class="hint">{{ streak() === 1 ? '1 día seguido' : streak() + ' días seguidos' }}</span>
        </div>
        <p class="week-total">{{ total() }}</p>
        <ol class="heat-grid">
          @for (day of week(); track day.day) {
            <li [class]="'heat l' + day.level" [class.future]="day.day > today" [attr.aria-label]="day.label">
              <span aria-hidden="true">{{ day.letter }}</span>
              <b aria-hidden="true">{{ day.number }}</b>
            </li>
          }
        </ol>
        <a class="button primary start" routerLink="/progreso">Ver mi progreso</a>
      </section>
    }
  `,
  styles: `.week-total { font-family: var(--display); font-size: 2.25rem; font-weight: 800; line-height: 1; }`,
})
export class WeekCard {
  protected readonly today = localDay();
  private readonly range = rangeOf('semana', this.today);
  protected readonly data = signal<StudyData | null>(null);
  private readonly seconds = computed(() => new Map(this.data()?.days.map(({ day, seconds }) => [day, seconds])));
  protected readonly total = computed(() => duration(daysOf(this.range).reduce((all, day) => all + (this.seconds().get(day) ?? 0), 0)));
  protected readonly streak = computed(() => streaks([...this.seconds().keys()], this.today).now);
  protected readonly week = computed(() =>
    daysOf(this.range).map((day, index) => {
      const seconds = this.seconds().get(day);
      const letter = 'LMXJVSD'[index]!;
      const number = Number(day.slice(8));
      const what = seconds === undefined ? 'sin estudiar' : seconds ? `${minutes(seconds)} minutos` : 'estudiado';
      return { day, letter, number, level: level(seconds), label: `Día ${number}: ${what}` };
    }),
  );

  constructor() {
    // If it cannot be read, Inicio simply goes without it.
    inject(StudyTime).read(this.range.from, this.range.to).then((data) => this.data.set(data), () => {});
  }
}
