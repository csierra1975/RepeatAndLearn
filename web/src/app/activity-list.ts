import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ACTIVITY_LEVELS, Activities, ActivitySummary, ReadyActivity, TYPES, typeOf } from './activities';
import { Session, errorMessage } from './api';
import { Icon } from './icon';

/** The person's activities and the ready-made ones they can add, of every level or of one. */
@Component({
  selector: 'app-activity-list',
  imports: [Icon, RouterLink],
  template: `
    <p role="alert" class="error">{{ error() }}</p>
    @if (list(); as all) {
      @if (!all.length) {
        <p class="callout">Una actividad es un conjunto de ejercicios: huecos, unir con líneas, dictados, contestar en voz alta… {{ ready().length ? 'Añade una de las que hemos preparado o crea la tuya con un fichero JSON.' : 'Crea la primera con un fichero JSON.' }}</p>
      }
      @if (levels().length > 1) {
        <div class="tabs" role="group" aria-label="Nivel">
          @for (one of levels(); track one) {
            <button type="button" class="option small-option" [attr.aria-pressed]="level() === one" (click)="level.set(one)">{{ one || 'Todos' }}</button>
          }
        </div>
      }
      @if (shown().length) {
        @if (ready().length) { <h2>Mis actividades</h2> }
        <ul class="books">
          @for (activity of shown(); track activity.id) {
            <li>
              <a class="activity-card" [attr.data-color]="activity.color" [routerLink]="['/actividades', activity.id]">
                <span class="cover"><app-icon [path]="types[activity.types[0] ?? 'huecos'].icon" /></span>
                <span class="activity-text">
                  <span class="badges"><span class="lvl">{{ activity.level }}</span>
                    @if (activity.problems) { <span class="badge warn">{{ activity.problems }} por arreglar</span> }</span>
                  <strong class="book-title">{{ activity.title }}</strong>
                  @if (activity.subtitle) { <span>{{ activity.subtitle }}</span> }
                  <span class="hint">{{ session.languageName(activity.language) }} · {{ state(activity) }}</span>
                </span>
              </a>
            </li>
          }
        </ul>
      }
      @if (shownReady().length) {
        <section class="stack" aria-labelledby="ready-title">
          <h2 id="ready-title">Preparadas por RepeatAndLearn</h2>
          <p class="hint">Añade las que quieras a las tuyas para hacerlas.</p>
          <ul class="books">
            @for (activity of shownReady(); track activity.name) {
              <li>
                <div class="activity-card" [attr.data-color]="activity.color">
                  <span class="cover"><app-icon [path]="kind(activity.exercises[0]!.type).icon" /></span>
                  <div class="activity-text">
                    <span class="badges"><span class="lvl">{{ activity.level }}</span></span>
                    <h3 class="book-title">{{ activity.title }}</h3>
                    <span>{{ activity.subtitle }}</span>
                    <span class="hint">{{ session.languageName(activity.language) }} · {{ activity.exercises.length }} ejercicios</span>
                    <button type="button" class="add-ready" [disabled]="busy()" [attr.aria-label]="'Añadir ' + activity.title" (click)="add(activity)">Añadir</button>
                  </div>
                </div>
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
  host: { class: 'stack' },
})
export class ActivityList {
  protected readonly session = inject(Session);
  private readonly activities = inject(Activities);
  private readonly router = inject(Router);
  protected readonly types = TYPES;
  protected readonly kind = typeOf;
  protected readonly ready = signal<ReadyActivity[]>([]);
  protected readonly busy = signal(false);
  protected readonly list = signal<ActivitySummary[] | null>(null);
  protected readonly error = signal('');
  protected readonly level = signal('');
  /** Only the levels there is something of. */
  protected readonly levels = computed(() => ['', ...ACTIVITY_LEVELS.filter((level) => [...(this.list() ?? []), ...this.ready()].some((one) => one.level === level))]);
  protected readonly shown = computed(() => this.list()?.filter((one) => !this.level() || one.level === this.level()) ?? []);

  protected readonly shownReady = computed(() => this.ready().filter((one) => !this.level() || one.level === this.level()));

  constructor() {
    Promise.all([this.activities.list(), this.activities.ready()]).then(
      ([list, ready]) => {
        this.ready.set(ready);
        this.list.set(list);
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  /** Adds a copy and opens it. */
  protected async add({ name }: ReadyActivity) {
    this.busy.set(true);
    this.error.set('');
    try {
      const { id } = await this.activities.addReady(name);
      await this.router.navigate(['/actividades', id]);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected state({ ready, done, good, total }: ActivitySummary) {
    const exercises = ready === 1 ? '1 ejercicio' : `${ready} ejercicios`;
    if (!done) return exercises;
    return done < ready ? `${done} de ${ready} hechos` : `${Math.round((100 * good) / total)} % bien`;
  }
}
