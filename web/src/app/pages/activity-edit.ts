import { Component, ElementRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ACTIVITY_LEVELS, Activities, Activity, ActivityDetails, ActivityExercise, COLORS, typeOf } from '../activities';
import { errorMessage } from '../api';
import { about } from '../estimate';
import { ICONS, Icon } from '../icon';
import { JsonSource } from '../json-source';

/** Changes an activity: its details, the order of its exercises and which ones it has. */
@Component({
  imports: [Icon, JsonSource, RouterLink],
  template: `
    <div class="page act" [attr.data-color]="color()">
      <a class="button go-back" [routerLink]="['/actividades', id()]">Volver a la actividad</a>
      <h1>Editar la actividad</h1>
      <p role="alert" class="error">{{ error() }}</p>
      @if (activity(); as one) {
        <div class="two">
          <section class="panel">
            <form class="stack" (submit)="save($event)" (input)="saved.set(false)">
              <h2>Datos</h2>
              <label class="field"><span>Título</span><input name="title" type="text" required maxlength="200" data-ask="Escribe un título." [value]="one.title" /></label>
              <label class="field"><span>Subtítulo</span><input name="subtitle" type="text" maxlength="200" [value]="one.subtitle" /></label>
              <label class="field"><span>Descripción</span><textarea name="description" rows="4" maxlength="1000" [value]="one.description"></textarea></label>
              <div class="field"><span id="level-name">Nivel</span>
                <div class="tabs" role="group" aria-labelledby="level-name">
                  @for (option of levels; track option) { <button type="button" class="option small-option" [attr.aria-pressed]="level() === option" (click)="level.set(option); saved.set(false)">{{ option }}</button> }
                </div></div>
              <div class="field"><span id="color-name">Color</span>
                <div class="dots" role="group" aria-labelledby="color-name">
                  @for (option of colors; track option) { <button type="button" [attr.data-color]="option" [attr.aria-label]="option" [attr.aria-pressed]="color() === option" (click)="color.set(option); saved.set(false)"></button> }
                </div></div>
              <p role="alert" class="error">{{ problem() }}</p>
              <div class="row"><button class="primary" [disabled]="busy()">Guardar los datos</button><span role="status">{{ saved() ? 'Guardado' : '' }}</span></div>
            </form>
          </section>
          <section class="panel stack" aria-labelledby="exercises-title">
            <div><h2 id="exercises-title">Ejercicios</h2><p class="hint">En el orden en que salen. Lo que cambies aquí se guarda al momento.</p>
              @if (time(one); as time) { <p class="hint">Hacerlos todos: {{ time }}</p> }</div>
            <p role="alert" class="error">{{ listError() }}</p>
            <ol class="exlist editing">
              @for (exercise of one.exercises; track exercise.id; let first = $first; let last = $last) {
                <li>
                  <b class="num">{{ $index + 1 }}</b><span class="n"><app-icon [path]="kind(exercise.type).icon" /></span>
                  <div><strong>{{ exercise.title }}</strong><small>{{ kind(exercise.type).name }}@if (exercise.seconds) { · {{ about(exercise.seconds) }} }</small>
                    @if (exercise.problem) { <span class="error">Hay que arreglarlo: {{ exercise.problem }}</span> }</div>
                  <span class="tools">
                    <button type="button" class="tool" [disabled]="first || busy()" [attr.aria-label]="'Subir ' + exercise.title" (click)="move($index, -1)"><app-icon [path]="icons.up" /></button>
                    <button type="button" class="tool" [disabled]="last || busy()" [attr.aria-label]="'Bajar ' + exercise.title" (click)="move($index, 1)"><app-icon [path]="icons.down" /></button>
                    <a class="button tool" [routerLink]="['/actividades', one.id, 'ejercicios', exercise.id]" [attr.aria-label]="'Editar ' + exercise.title"><app-icon [path]="icons.edit" /></a>
                    <button type="button" class="tool" [disabled]="one.exercises.length === 1 || busy()" [attr.aria-label]="'Borrar ' + exercise.title" (click)="ask(exercise)"><app-icon [path]="icons.trash" /></button>
                  </span>
                </li>
              }
            </ol>
            <button type="button" class="option start" (click)="openAdd()"><app-icon [path]="icons.plus" />Añadir ejercicios desde un JSON</button>
          </section>
        </div>
      }
    </div>

    <dialog #removeDialog closedby="any" aria-labelledby="remove-title">
      <div class="stack">
        <h2 id="remove-title">¿Borrar este ejercicio?</h2>
        <p>«{{ removing()?.title }}» se quita de la actividad. No se puede deshacer.</p>
        <div class="row end"><button type="button" (click)="removeDialog.close()">Cancelar</button>
          <button type="button" class="primary danger" [disabled]="busy()" (click)="remove()">Borrar</button></div>
      </div>
    </dialog>
    <dialog #addDialog aria-labelledby="add-title">
      <div class="stack">
        <h2 id="add-title">Añadir ejercicios</h2>
        <p class="hint">Vale un ejercicio, una lista de ejercicios o una actividad entera. Se ponen al final.</p>
        <app-json-source [text]="text()" (changed)="text.set($event); addError.set('')" />
        <p role="alert" class="error">{{ addError() }}</p>
        <div class="row end"><button type="button" (click)="addDialog.close()">Cancelar</button>
          <button type="button" class="primary" [disabled]="busy() || !text().trim()" (click)="add()">Añadir</button></div>
      </div>
    </dialog>
  `,
})
export class ActivityEditPage implements OnInit {
  protected readonly about = about;
  protected readonly time = ({ exercises }: Activity) => about(exercises.reduce((sum, { seconds }) => sum + seconds, 0));
  private readonly activities = inject(Activities);
  readonly id = input.required<string>();
  protected readonly icons = ICONS;
  protected readonly kind = typeOf;
  protected readonly levels = ACTIVITY_LEVELS;
  protected readonly colors = COLORS;
  private readonly removeDialog = viewChild.required<ElementRef<HTMLDialogElement>>('removeDialog');
  private readonly addDialog = viewChild.required<ElementRef<HTMLDialogElement>>('addDialog');
  protected readonly activity = signal<Activity | null>(null);
  protected readonly level = signal('');
  protected readonly color = signal('');
  protected readonly error = signal('');
  protected readonly problem = signal('');
  protected readonly listError = signal('');
  protected readonly addError = signal('');
  protected readonly saved = signal(false);
  protected readonly busy = signal(false);
  protected readonly text = signal('');
  protected readonly removing = signal<ActivityExercise | null>(null);

  ngOnInit() {
    this.activities.get(this.id()).then(
      (activity) => {
        this.activity.set(activity);
        this.level.set(activity.level);
        this.color.set(activity.color);
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  /** Does something with the server, one thing at a time. */
  private async attempt(where: { set(message: string): void }, work: () => Promise<Activity>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    where.set('');
    try {
      const { exercises, ...details } = await work();
      // What is being written in the form stays as it is.
      this.activity.update((now) => now && { ...now, ...(where === this.problem ? details : {}), exercises });
      return true;
    } catch (error) {
      where.set(errorMessage(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async save(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const details: ActivityDetails = {
      title: String(data.get('title')), subtitle: String(data.get('subtitle')), description: String(data.get('description')),
      level: this.level(), color: this.color(),
    };
    this.saved.set(await this.attempt(this.problem, () => this.activities.update(this.id(), details)));
  }

  protected move(index: number, by: number) {
    const ids = this.activity()!.exercises.map(({ id }) => id);
    [ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!];
    void this.attempt(this.listError, () => this.activities.order(this.id(), ids));
  }

  protected ask(exercise: ActivityExercise) {
    this.removing.set(exercise);
    this.removeDialog().nativeElement.showModal();
  }
  protected async remove() {
    await this.attempt(this.listError, () => this.activities.removeExercise(this.id(), this.removing()!.id));
    this.removeDialog().nativeElement.close();
  }

  protected openAdd() {
    this.text.set('');
    this.addError.set('');
    this.addDialog().nativeElement.showModal();
  }
  protected async add() {
    if (await this.attempt(this.addError, () => this.activities.add(this.id(), this.text()))) this.addDialog().nativeElement.close();
  }
}
