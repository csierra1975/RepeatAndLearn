import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Activities, ActivityReading, typeOf } from '../activities';
import { Session, errorMessage } from '../api';
import { about } from '../estimate';
import { Icon } from '../icon';
import { JsonSource } from '../json-source';
import { injectQuotas } from '../quotas';

/** Creates an activity from a JSON file, showing first what is in it. */
@Component({
  imports: [Icon, JsonSource, RouterLink],
  template: `
    <div class="page act">
      <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: 'actividades' }">Volver a las actividades</a>
      <div>
        <h1>Crear una actividad</h1>
        <p class="hint">Una actividad es un conjunto de ejercicios. Se crea con un fichero JSON y después la puedes cambiar.</p>
      </div>
      @if (quotas.full('activities'); as full) { <p class="callout">{{ full }}</p> }
      @else if (quotas.room('activities')) {
      <div class="two">
        <section class="panel"><app-json-source [text]="text()" (changed)="read($event)" /></section>
        <section class="panel stack" aria-live="polite">
          <h2>Así queda</h2>
          @if (error()) { <p class="error message">{{ error() }}</p> }
          @if (reading(); as one) {
            <div class="activity-card" [attr.data-color]="one.color">
              <span class="cover"><app-icon [path]="kind(one.exercises[0]!.type).icon" /></span>
              <span class="activity-text">
                <span><span class="lvl">{{ one.level }}</span></span>
                <strong class="book-title">{{ one.title }}</strong>
                @if (one.subtitle) { <span>{{ one.subtitle }}</span> }
                <span class="hint">{{ session.languageName(one.language) }}</span>
              </span>
            </div>
            @if (one.description) { <p class="lines">{{ one.description }}</p> }
            @let bad = broken(one);
            <p><strong>{{ count(one.exercises.length - bad) }}@if (bad) { y {{ bad }} por arreglar }@if (time(one); as time) { · {{ time }} }</strong></p>
            <ol class="exlist">
              @for (exercise of one.exercises; track $index) {
                <li>
                  <b class="num">{{ $index + 1 }}</b><span class="n"><app-icon [path]="kind(exercise.type).icon" /></span>
                  <div><strong>{{ exercise.title }}</strong><small>{{ kind(exercise.type).name }}</small>
                    @if (exercise.problem) { <span class="error">Hay que arreglarlo: {{ exercise.problem }}</span> }</div>
                </li>
              }
            </ol>
            @if (bad) { <p class="hint">Lo que hay que arreglar lo puedes corregir en tu fichero y volver a traerlo, o después, al editar la actividad. Mientras tanto no sale al hacerla.</p> }
            <button type="button" class="primary" [disabled]="busy()" (click)="create()">Crear la actividad</button>
          } @else if (!error()) {
            <p class="hint">Cuando traigas el JSON, verás aquí la actividad antes de crearla.</p>
          }
        </section>
      </div>
      }
    </div>
  `,
})
export class ActivityNewPage {
  protected readonly session = inject(Session);
  protected readonly quotas = injectQuotas();
  private readonly activities = inject(Activities);
  private readonly router = inject(Router);
  protected readonly kind = typeOf;
  protected readonly text = signal('');
  protected readonly reading = signal<ActivityReading | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private timer = 0;

  protected broken(one: ActivityReading) {
    return one.exercises.filter(({ problem }) => problem).length;
  }
  protected time({ exercises }: ActivityReading) {
    return about(exercises.reduce((sum, { seconds }) => sum + seconds, 0));
  }

  protected count(ready: number) {
    return ready === 1 ? '1 ejercicio listo ' : `${ready} ejercicios listos `;
  }

  /** Waits for the person to stop writing. */
  protected read(text: string) {
    this.text.set(text);
    this.reading.set(null);
    this.error.set('');
    clearTimeout(this.timer);
    if (!text.trim()) return;
    this.timer = window.setTimeout(async () => {
      try {
        const reading = await this.activities.read(text);
        if (this.text() === text) this.reading.set(reading);
      } catch (error) {
        if (this.text() === text) this.error.set(errorMessage(error));
      }
    }, 400);
  }

  protected async create() {
    this.busy.set(true);
    this.error.set('');
    try {
      const { id } = await this.activities.create(this.text());
      await this.router.navigate(['/actividades', id], { replaceUrl: true });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
