import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ACTIVITY_LEVELS, Activities, ActivitySummary, TYPES } from './activities';
import { Session, errorMessage } from './api';
import { Icon } from './icon';

/** The person's activities, of every level or of one. */
@Component({
  selector: 'app-activity-list',
  imports: [Icon, RouterLink],
  template: `
    <p role="alert" class="error">{{ error() }}</p>
    @if (list(); as all) {
      @if (!all.length) {
        <p class="callout">Una actividad es un conjunto de ejercicios: huecos, unir con líneas, dictados, contestar en voz alta… Crea la primera con un fichero JSON.</p>
      } @else {
        <div class="tabs" role="group" aria-label="Nivel">
          @for (one of levels(); track one) {
            <button type="button" class="option small-option" [attr.aria-pressed]="level() === one" (click)="level.set(one)">{{ one || 'Todos' }}</button>
          }
        </div>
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
    }
  `,
  host: { class: 'stack' },
})
export class ActivityList {
  protected readonly session = inject(Session);
  protected readonly types = TYPES;
  protected readonly list = signal<ActivitySummary[] | null>(null);
  protected readonly error = signal('');
  protected readonly level = signal('');
  /** Only the levels there is something of. */
  protected readonly levels = computed(() => ['', ...ACTIVITY_LEVELS.filter((level) => this.list()?.some((one) => one.level === level))]);
  protected readonly shown = computed(() => this.list()?.filter((one) => !this.level() || one.level === this.level()) ?? []);

  constructor() {
    inject(Activities).list().then((list) => this.list.set(list), (error) => this.error.set(errorMessage(error)));
  }

  protected state({ ready, done, good, total }: ActivitySummary) {
    const exercises = ready === 1 ? '1 ejercicio' : `${ready} ejercicios`;
    if (!done) return exercises;
    return done < ready ? `${done} de ${ready} hechos` : `${Math.round((100 * good) / total)} % bien`;
  }
}
