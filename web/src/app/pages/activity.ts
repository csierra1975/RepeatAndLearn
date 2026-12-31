import { Component, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Activities, Activity, ActivityListing, typeOf } from '../activities';
import { Session, errorMessage } from '../api';
import { about } from '../estimate';
import { ICONS, Icon } from '../icon';
import { LibraryAsk } from '../library-ask';

/** An activity: what it is about, its exercises in order and what can be done with it. */
@Component({
  imports: [Icon, LibraryAsk, RouterLink],
  template: `
    <div class="page act book-page" [attr.data-color]="activity()?.color">
      @if (aprendizaje()) { <a class="button go-back" [routerLink]="['/aprendizajes', aprendizaje()]">Volver al aprendizaje</a> }
      @else if (activity()?.sharedBy) { <a class="button go-back" routerLink="/grupos">Volver a grupos</a> }
      @else { <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: 'actividades', idioma: back() }">Volver a las actividades</a> }
      <p role="alert" class="error">{{ error() }}</p>
      @if (activity(); as one) {
        <article class="book-card" aria-labelledby="activity-name">
          <header>
            <span class="book-cover"><app-icon [path]="kind(one.exercises[0]!.type).icon" /></span>
            <div>
              <h1 id="activity-name">{{ one.title }}</h1>
              @if (one.subtitle) { <p class="subtitle">{{ one.subtitle }}</p> }
              <ul class="book-facts">
                <li>Nivel {{ one.level }}</li>
                <li>{{ able().length === 1 ? '1 ejercicio' : able().length + ' ejercicios' }}</li>
                @if (time(); as time) { <li>{{ time }}</li> }
                <li>{{ session.languageName(one.language) }}</li>
                @if (one.sharedBy) { <li>De {{ one.sharedBy }}, en un grupo</li> }
              </ul>
            </div>
          </header>
          <section class="stack">
            @if (one.description) { <p class="lines">{{ one.description }}</p> }
            @if (able().length) {
              @if (keeps() && done() && !left()) {
                <button type="button" class="primary tall" [disabled]="busy()" (click)="again()">Hacerla otra vez</button>
              } @else {
                <a class="button primary tall" [routerLink]="['/actividades', one.id, 'hacer']" [queryParams]="{ aprendizaje: aprendizaje() }">{{ keeps() && done() ? 'Seguir por el ejercicio ' + left() : 'Empezar' }}</a>
                @if (keeps() && done()) { <button type="button" class="start" [disabled]="busy()" (click)="again()">Empezar de nuevo</button> }
              }
            }
            @if (able().length < one.exercises.length) {
              <p class="notice">Hay ejercicios por arreglar. Hasta entonces no salen al hacer la actividad. <a [routerLink]="['/actividades', one.id, 'editar']">Arreglarlos</a></p>
            }
            <ol class="exlist">
              @for (exercise of one.exercises; track exercise.id) {
                <li>
                  <b class="num">{{ $index + 1 }}</b><span class="n"><app-icon [path]="kind(exercise.type).icon" /></span>
                  <div><strong>{{ exercise.title }}</strong><small>{{ kind(exercise.type).name }}@if (exercise.seconds) { · {{ about(exercise.seconds) }} }</small></div>
                  @if (exercise.problem) { <span class="score casi">Por arreglar</span> }
                  @else if (keeps() && exercise.mark; as mark) {
                    <span class="score" [class]="mark.good === mark.total ? 'bien' : mark.good ? 'casi' : 'repetir'">{{ mark.good }} de {{ mark.total }}</span>
                  }
                </li>
              }
            </ol>
          </section>
          @if (!one.fromMarket) {
            <section class="stack" aria-label="En el market">
              @if (one.listing?.removed) {
                <p class="notice">Está oculta en el market mientras se revisa.</p>
              } @else if (one.listing?.published) {
                <p><span class="badge good">Publicada en el market</span></p>
                <div class="row">
                  @if (one.listing?.changed) { <button type="button" class="primary" (click)="publish(one)">Publicar los cambios</button> }
                  <button type="button" (click)="unpublish(one)">Despublicar</button>
                </div>
              } @else {
                <button type="button" class="start" (click)="publish(one)"><app-icon [path]="icons.market" />Publicar en el market</button>
              }
            </section>
          }
          <footer class="book-actions" role="group" aria-label="Esta actividad">
            @if (!one.fromMarket) { <a class="button" [routerLink]="['/actividades', one.id, 'editar']"><app-icon [path]="icons.edit" />Editar</a> }
            @if (able().length && one.downloadable) { <a class="button" [routerLink]="['/pdf/actividad', one.id]" [queryParams]="{ aprendizaje: aprendizaje() }"><app-icon [path]="icons.download" />Exportar PDF</a> }
            @if (one.downloadable) { <a class="button" [href]="download()" download><app-icon [path]="icons.download" />Bajar JSON</a> }
            @if (!one.sharedBy) { <button type="button" class="danger" (click)="dialog.showModal()"><app-icon [path]="icons.trash" />{{ one.fromMarket ? 'Quitar' : 'Borrar' }}</button> }
          </footer>
        </article>

        <dialog #dialog closedby="any" aria-labelledby="delete-title">
          <div class="stack">
            <h2 id="delete-title">{{ one.fromMarket ? '¿Quitar esta actividad?' : '¿Borrar esta actividad?' }}</h2>
            @if (one.fromMarket) { <p>Sale de «Mías», con lo que has hecho en ella. Si sigue en el market, puedes volver a añadirla.</p> }
            @else { <p>Se borran sus ejercicios y lo que has hecho en ellos. No se puede deshacer.</p> }
            @if (one.listing?.published) { <p class="hint">Está en el market: desaparecerá de allí. Quien la haya añadido la conserva.</p> }
            <p role="alert" class="error">{{ problem() }}</p>
            <div class="row end">
              <button type="button" (click)="dialog.close()">Cancelar</button>
              <button type="button" class="primary danger" [disabled]="busy()" (click)="remove()">{{ one.fromMarket ? 'Quitar' : 'Borrar' }}</button>
            </div>
          </div>
        </dialog>
      }
      <app-library-ask />
    </div>
  `,
})
export class ActivityPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly activities = inject(Activities);
  private readonly router = inject(Router);
  private readonly ask = viewChild.required(LibraryAsk);
  readonly id = input.required<string>();
  /** The aprendizaje it was opened from. */
  readonly aprendizaje = input<string>();
  /** What has been done is shown, and gone on with, in an aprendizaje or a group. From the library it is not. */
  protected readonly keeps = computed(() => !!this.aprendizaje() || !!this.activity()?.sharedBy);
  protected readonly icons = ICONS;
  protected readonly kind = typeOf;
  protected readonly activity = signal<Activity | null>(null);
  protected readonly error = signal('');
  protected readonly problem = signal('');
  protected readonly busy = signal(false);
  protected readonly able = computed(() => this.activity()?.exercises.filter(({ problem }) => !problem) ?? []);
  protected readonly about = about;
  protected readonly time = computed(() => about(this.able().reduce((sum, { seconds }) => sum + seconds, 0)));
  /** The Biblioteca is opened again in the language of the activity, where it is. */
  protected readonly back = computed(() => this.session.libraryQuery(this.activity()?.language ?? this.session.profile()!.defaultLanguage));
  protected readonly done = computed(() => this.able().filter(({ mark }) => mark).length);
  /** The number of the first exercise without doing, as it is seen in the list; 0 when there is none. */
  protected readonly left = computed(() => (this.activity()?.exercises.findIndex(({ mark, problem }) => !mark && !problem) ?? -1) + 1);
  protected readonly download = computed(() => this.activities.exportUrl(this.id()));

  ngOnInit() {
    this.activities.get(this.id()).then((activity) => this.activity.set(activity), (error) => this.error.set(errorMessage(error)));
  }

  /** Asks before publishing; without a nick, which is how others see the person, there is that to do first. */
  protected publish({ title, listing }: Activity) {
    if (!this.session.profile()?.publicName) {
      this.ask().ask({
        title: 'Antes necesitas un nick',
        text: 'Es como te verán los demás en el market.',
        yes: 'Poner mi nick',
        no: 'Cancelar',
        go: () => this.router.navigate(['/cuenta'], { fragment: 'nick', queryParams: { volver: this.router.url } }),
      });
      return;
    }
    this.ask().ask({
      title: listing?.published ? '¿Publicar los cambios?' : `¿Seguro que quieres publicar «${title}»?`,
      text: listing?.published
        ? 'En el market se verá como está ahora. Quien ya la haya añadido conserva la que tenía.'
        : 'Aparecerá en el market con tu nick, y seguirás teniéndola en «Mías». No pongas datos personales.',
      yes: 'Sí, publicar',
      go: async () => this.changed((await this.activities.publish(this.id())).listing),
    });
  }

  protected unpublish({ title }: Activity) {
    this.ask().ask({
      title: `¿Despublicar «${title}»?`,
      text: 'Dejará de verse en el market. Quien ya la haya añadido la conserva.',
      yes: 'Despublicar',
      no: 'Cancelar',
      go: async () => this.changed((await this.activities.unpublish(this.id())).listing),
    });
  }

  private changed(listing: ActivityListing) {
    this.activity.update((activity) => activity && { ...activity, listing });
  }

  protected async again() {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.activities.restart(this.id());
      await this.router.navigate(['/actividades', this.id(), 'hacer'], { queryParams: { aprendizaje: this.aprendizaje() } });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove() {
    this.busy.set(true);
    this.problem.set('');
    try {
      await this.activities.remove(this.id());
      await this.router.navigate(['/libros'], { queryParams: { ver: 'actividades', idioma: this.back() } });
    } catch (error) {
      this.problem.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
