import { Component, OnChanges, inject, input, signal } from '@angular/core';
import { errorMessage } from './api';
import { GroupPerson, GroupProgress, Group, Groups, Period, SharedItem, placed } from './groups';
import { RHYTHMS } from './rhythm';
import { duration } from './study-period';

const DAY = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * How people are doing with what is shared: the class of a «teaching» group, seen by whoever teaches, or the
 * classification of a «ranking» one, seen by everybody.
 */
@Component({
  selector: 'app-group-progress',
  template: `
    <section class="stack" aria-labelledby="progress-title">
      <p role="alert" class="error">{{ error() }}</p>
      @if (progress(); as current) {
        @if (current.kind === 'ranking') {
          <div class="row between">
            <h2 id="progress-title">Clasificación</h2>
            <div class="row" role="group" aria-label="Qué se cuenta">
              <button type="button" class="chip" [attr.aria-pressed]="period() === 'week'" (click)="period.set('week')">Esta semana</button>
              <button type="button" class="chip" [attr.aria-pressed]="period() === 'all'" (click)="period.set('all')">Desde el principio</button>
            </div>
          </div>
          <p class="hint">Un punto por cada frase de una página hecha entera o respondida en «Oído», y por cada ejercicio de una actividad completada. Solo cuenta lo compartido aquí, desde que cada persona entró.</p>
          <ol class="standings">
            @for (row of ranked(current.people); track row.person.id) {
              <li [class.me]="row.person.me">
                <span class="place" [class.first]="row.place === 1 && row.person[period()].points">{{ row.place }}</span>
                <span class="grow"><strong>{{ row.person.name }}</strong>@if (row.person.me) { (tú) }</span>
                <span class="score"><strong>{{ points(row.person[period()].points) }}</strong><small>{{ time(row.person[period()].seconds) }}</small></span>
              </li>
            }
          </ol>
        } @else {
          <h2 id="progress-title">{{ current.mine ? 'Cómo va cada persona' : 'Tu progreso' }}</h2>
          <p class="hint">{{ current.mine
            ? 'Solo lo ves tú. Cuenta lo compartido en este grupo, no el resto de lo que estudian.'
            : 'Esto es lo que ve quien creó el grupo. Cada una de las demás personas solo ve lo suyo.' }}</p>
          @if (!current.people.length) { <p class="hint">Todavía no se ha unido nadie.</p> }
          <ul class="pupils">
            @for (person of current.people; track person.id) {
              <li>
                <details [open]="!current.mine">
                  <summary>
                    <span class="grow"><strong>{{ person.name }}</strong></span>
                    <span class="badge">{{ overall(person) }} % hecho</span>
                    <span class="hint">{{ time(person.week.seconds) }} esta semana</span>
                  </summary>
                  <dl class="facts">
                    <div><dt>Esta semana</dt><dd>{{ time(person.week.seconds) }} · {{ points(person.week.points) }}</dd></div>
                    <div><dt>Desde que entró</dt><dd>{{ time(person.all.seconds) }} · {{ points(person.all.points) }}</dd></div>
                    <div><dt>Último día</dt><dd>{{ last(person) }}</dd></div>
                    <div><dt>Ritmo del audio</dt><dd>{{ rhythm(person) }}</dd></div>
                  </dl>
                  <ul class="reached">
                    @for (one of person.items ?? []; track one.id) {
                      @if (item(one.id); as shared) {
                        <li>
                          <span class="row between"><span>{{ title(shared) }}</span><strong>{{ one.percent }} %</strong></span>
                          <progress class="bar-progress" [value]="one.percent" max="100" [attr.aria-label]="title(shared)"></progress>
                          <small class="hint">{{ one.done }} de {{ one.total }} {{ shared.activityId ? 'ejercicios' : 'páginas' }}@if (one.score !== null) { · nota media {{ one.score }} }</small>
                        </li>
                      }
                    }
                  </ul>
                </details>
              </li>
            }
          </ul>
          <p class="hint">Los puntos son frases practicadas y ejercicios de actividades completadas.</p>
        }
      }
    </section>
  `,
})
export class GroupProgressView implements OnChanges {
  readonly group = input.required<Group>();
  private readonly api = inject(Groups);
  protected readonly progress = signal<GroupProgress | null>(null);
  protected readonly period = signal<Period>('week');
  protected readonly error = signal('');

  /** Again whenever the group is read again: something shared or somebody taken out changes it. */
  async ngOnChanges() {
    try {
      this.progress.set(await this.api.progress(this.group().id));
      this.error.set('');
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected ranked(people: GroupPerson[]) {
    return placed(people, this.period());
  }

  protected item(id: number): SharedItem | undefined {
    return this.group().items.find((one) => one.id === id);
  }

  protected title(one: SharedItem) {
    return one.title || `Libro ${one.number}`;
  }

  protected overall({ items = [] }: GroupPerson) {
    return items.length ? Math.round(items.reduce((sum, one) => sum + one.percent, 0) / items.length) : 0;
  }

  protected points(points: number) {
    return points === 1 ? '1 punto' : `${points} puntos`;
  }

  protected time(seconds: number) {
    return seconds ? duration(seconds) : 'sin tiempo';
  }

  protected last({ lastDay }: GroupPerson) {
    return lastDay ? DAY.format(new Date(`${lastDay}T00:00:00Z`)) : 'todavía ninguno';
  }

  protected rhythm({ rhythm }: GroupPerson) {
    return RHYTHMS.find((one) => one.id === rhythm)?.name ?? 'sin datos';
  }
}
