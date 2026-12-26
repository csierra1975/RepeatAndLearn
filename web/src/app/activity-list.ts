import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ACTIVITY_LEVELS, Activities, ActivitySummary, ReadyActivity, TYPES, typeOf } from './activities';
import { Session, errorMessage } from './api';
import { Icon, ICONS } from './icon';
import { LibraryAsk } from './library-ask';

/** The person's activities, or those of the market to add, of every level or of one. */
@Component({
  selector: 'app-activity-list',
  imports: [Icon, LibraryAsk, RouterLink],
  template: `
    <p role="alert" class="error">{{ error() }}</p>
    @if (list(); as all) {
      @if (!market() && all.length && !here().length) {
        <p class="hint">No tienes actividades en {{ languageName() }}. Elige otro idioma o añade alguna desde Market.</p>
      }
      @if (!market() && !all.length) {
        <p class="callout">Una actividad es un conjunto de ejercicios: huecos, unir con líneas, dictados, contestar en voz alta… Todavía no tienes ninguna: añade alguna desde Market o crea la tuya con un fichero JSON.</p>
      }
      @if (market() && !here().length) { <p class="hint">Todavía no hay actividades en {{ languageName() }} en el market.</p> }
      @if (levels().length > 2) {
        <div class="tabs" role="group" aria-label="Nivel">
          @for (one of levels(); track one) {
            <button type="button" class="option small-option" [attr.aria-pressed]="chosen() === one" (click)="level.set(one)">{{ one || 'Todos' }}</button>
          }
        </div>
      }
      @if (market()) {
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
                  @if (activity.added) { <span class="in-library">✓ En «Mías»</span> }
                  @else { <button type="button" class="add-ready" [attr.aria-label]="'Añadir ' + activity.title" (click)="add(activity)">Añadir</button> }
                </div>
              </div>
            </li>
          }
        </ul>
      } @else {
        <ul class="books">
          @for (activity of shown(); track activity.id) {
            <li [class.takeable]="activity.fromMarket">
              <a class="activity-card" [attr.data-color]="activity.color" [routerLink]="['/actividades', activity.id]">
                <span class="cover"><app-icon [path]="types[activity.types[0] ?? 'huecos'].icon" /></span>
                <span class="activity-text">
                  <span class="badges"><span class="lvl">{{ activity.level }}</span>
                    @if (activity.fromMarket) { <span class="badge">del market</span> }
                    @if (activity.problems) { <span class="badge warn">{{ activity.problems }} por arreglar</span> }</span>
                  <strong class="book-title">{{ activity.title }}</strong>
                  @if (activity.subtitle) { <span>{{ activity.subtitle }}</span> }
                  <span class="hint">{{ session.languageName(activity.language) }} · {{ size(activity) }}</span>
                </span>
              </a>
              @if (activity.fromMarket) {
                <button type="button" class="take-out" [attr.aria-label]="'Quitar ' + activity.title" (click)="remove(activity)"><app-icon [path]="icons.trash" /></button>
              }
            </li>
          }
        </ul>
      }
    }
    <app-library-ask />
  `,
  host: { class: 'stack' },
})
export class ActivityList {
  readonly market = input(false);
  /** Only the activities in this language. */
  readonly language = input.required<string>();
  protected readonly languageName = computed(() => this.session.languageName(this.language()).toLowerCase());
  protected readonly session = inject(Session);
  private readonly activities = inject(Activities);
  private readonly ask = viewChild.required(LibraryAsk);
  protected readonly types = TYPES;
  protected readonly kind = typeOf;
  protected readonly icons = ICONS;
  protected readonly ready = signal<ReadyActivity[]>([]);
  protected readonly list = signal<ActivitySummary[] | null>(null);
  protected readonly error = signal('');
  protected readonly level = signal('');
  private readonly hereReady = computed(() => this.ready().filter((one) => one.language === this.language()));
  private readonly hereOwn = computed(() => this.list()?.filter((one) => one.language === this.language()) ?? []);
  protected readonly here = computed<{ level: string }[]>(() => (this.market() ? this.hereReady() : this.hereOwn()));
  /** Only the levels there is something of. */
  protected readonly levels = computed(() => ['', ...ACTIVITY_LEVELS.filter((level) => this.here().some((one) => one.level === level))]);
  /** The level chosen, unless there is nothing of it on this side. */
  protected readonly chosen = computed(() => (this.levels().includes(this.level()) ? this.level() : ''));
  protected readonly shown = computed(() => this.hereOwn().filter((one) => !this.chosen() || one.level === this.chosen()));
  protected readonly shownReady = computed(() => this.hereReady().filter((one) => !this.chosen() || one.level === this.chosen()));

  constructor() {
    this.load().catch((error) => this.error.set(errorMessage(error)));
  }

  private async load() {
    const [list, ready] = await Promise.all([this.activities.list(), this.activities.ready()]);
    this.ready.set(ready);
    this.list.set(list);
  }

  protected add({ name, title }: ReadyActivity) {
    this.ask().add(title, async () => {
      await this.activities.addReady(name);
      await this.load();
    });
  }

  protected remove({ id, title }: ActivitySummary) {
    this.ask().remove(title, async () => {
      await this.activities.remove(id);
      await this.load();
    }, 'Sale de «Mías» y de los aprendizajes en los que esté, con lo que has hecho en ella. Sigue en el market, y puedes volver a añadirla.');
  }

  protected size({ ready }: ActivitySummary) {
    return ready === 1 ? '1 ejercicio' : `${ready} ejercicios`;
  }
}
