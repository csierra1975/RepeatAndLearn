import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { Activities, Activity, ActivityExercise, Exercise } from '../activities';
import { ActivityMedia } from '../activity-media';
import { errorMessage } from '../api';
import { COMMON, ExerciseForm, Field, Row, SHAPES, appRow, emptyRow, fieldsOf, fromForm, toForm } from '../exercise-form';
import { ExerciseView } from '../exercise-view';
import { ICONS, Icon } from '../icon';

/** Changes one exercise, in the fields of its type or in its JSON, seeing how it looks. */
@Component({
  imports: [ExerciseView, Icon, NgTemplateOutlet, RouterLink],
  providers: [ActivityMedia],
  template: `
    <div class="page act" [attr.data-color]="activity()?.color">
      <a class="button go-back" [routerLink]="['/actividades', id(), 'editar']">Volver a editar la actividad</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (activity(); as all) {
        <div class="row between"><h1>Editar el ejercicio {{ number() }}</h1>
          <button type="button" class="primary" [disabled]="busy()" (click)="save()">Guardar cambios</button></div>
        <div class="two">
          <section class="panel stack">
            @if (type()) {
              <div class="tabs" role="group" aria-label="Cómo editarlo">
                <button type="button" class="option small-option" [attr.aria-pressed]="!asJson()" (click)="showFields()">Campos</button>
                <button type="button" class="option small-option" [attr.aria-pressed]="asJson()" (click)="showJson()">JSON</button>
              </div>
            }
            @if (asJson()) {
              <label class="field"><span>El JSON de este ejercicio</span>
                <textarea class="code" rows="24" spellcheck="false" autocapitalize="off" [value]="json()" (input)="writeJson($any($event.target).value)"></textarea></label>
            } @else if (form(); as now) {
              @for (field of common; track field.key) { <ng-container *ngTemplateOutlet="one; context: { field, value: now.top[field.key], row: -1 }" /> }
              @for (field of shape().top ?? []; track field.key) { <ng-container *ngTemplateOutlet="one; context: { field, value: now.top[field.key], row: -1 }" /> }
              @for (row of now.rows; track $index; let i = $index) {
                <fieldset class="row-form">
                  <legend>{{ shape().name }} {{ i + 1 }}</legend>
                  @for (field of fields(row); track field.key) { <ng-container *ngTemplateOutlet="one; context: { field, value: row[field.key], row: i }" /> }
                  <button type="button" class="tool" [disabled]="now.rows.length === 1" [attr.aria-label]="'Quitar ' + shape().name.toLowerCase() + ' ' + (i + 1)" (click)="removeRow(i)"><app-icon [path]="icons.trash" /></button>
                </fieldset>
              }
              <div class="row">
                @if (type() === 'hablar') { <button type="button" class="option" (click)="addRow(true)"><app-icon [path]="icons.plus" />Otra frase de la aplicación</button> }
                <button type="button" class="option" (click)="addRow()"><app-icon [path]="icons.plus" />{{ shape().add }}</button>
              </div>
              <ng-container *ngTemplateOutlet="one; context: { field: why, value: now.top['why'], row: -1 }" />
            }
          </section>
          <section class="stack preview-side" aria-label="Vista previa">
            <h2>Así se verá</h2>
            @if (problem()) { <p class="error message" role="status">Todavía no está bien: {{ problem() }}</p> }
            @if (preview(); as content) {
              @for (one of [content]; track one) { <app-exercise [content]="one" [lang]="all.language" [clips]="0" /> }
            }
          </section>
        </div>
      }
    </div>

    <ng-template #one let-field="field" let-value="value" let-row="row">
      @let known = asField(field);
      @if (known.kind === 'check') {
        <label class="tick"><input type="checkbox" [checked]="value === 'on'" (change)="write(known, row, $any($event.target).checked ? 'on' : '')" /><span>{{ known.label }}</span></label>
      } @else {
        <label class="field"><span>{{ known.label }}@if (known.hint || known.optional) { <span class="hint">{{ known.hint ?? 'si quieres' }}</span> }</span>
          @if (known.kind === 'long' || known.kind === 'list' || known.kind === 'gaps') {
            <textarea [rows]="lines(value)" [lang]="known.foreign ? activity()!.language : 'es'" [value]="value" (input)="write(known, row, $any($event.target).value)"></textarea>
          } @else {
            <input type="text" [lang]="known.foreign ? activity()!.language : 'es'" [value]="value" (input)="write(known, row, $any($event.target).value)" />
          }
        </label>
      }
    </ng-template>

    <dialog #leaveDialog aria-labelledby="leave-title" (cancel)="answerLeave(false)">
      <div class="stack">
        <h2 id="leave-title">¿Salir sin guardar?</h2>
        <p>Se pierde lo que has cambiado en este ejercicio.</p>
        <div class="row end"><button type="button" (click)="answerLeave(true)">Salir sin guardar</button>
          <button type="button" class="primary" (click)="answerLeave(false)">Seguir editando</button></div>
      </div>
    </dialog>
  `,
})
export class ExerciseEditPage implements OnInit {
  private readonly activities = inject(Activities);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  readonly ejercicio = input.required<string>();
  protected readonly icons = ICONS;
  protected readonly common = COMMON;
  protected readonly why: Field = { key: 'why', label: 'Explicación al terminar', kind: 'long', optional: true };
  private readonly leaveDialog = viewChild.required<ElementRef<HTMLDialogElement>>('leaveDialog');
  protected readonly activity = signal<Activity | null>(null);
  private readonly exercise = signal<ActivityExercise | null>(null);
  protected readonly number = computed(() => (this.activity()?.exercises.findIndex(({ id }) => id === this.ejercicio()) ?? 0) + 1);
  /** What it says now, whichever way it is being changed; null while the JSON cannot be read. */
  private readonly content = signal<Record<string, unknown> | null>(null);
  /** The type it had, or the one written in the JSON when it is one of those there are. */
  protected readonly type = computed(() => {
    const type = this.content()?.['type'];
    return typeof type === 'string' && Object.hasOwn(SHAPES, type) ? (type as Exercise['type']) : null;
  });
  protected readonly shape = computed(() => SHAPES[this.type()!]);
  protected readonly form = signal<ExerciseForm | null>(null);
  protected readonly asJson = signal(false);
  protected readonly json = signal('');
  protected readonly preview = signal<Exercise | null>(null);
  protected readonly problem = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private changed = false;
  private timer = 0;
  private leaving?: (leave: boolean) => void;

  ngOnInit() {
    void (async () => {
      try {
        const activity = await this.activities.get(this.id());
        const exercise = activity.exercises.find(({ id }) => id === this.ejercicio());
        if (!exercise) return this.error.set('No encontramos ese ejercicio.');
        this.exercise.set(exercise);
        this.content.set(exercise.content as unknown as Record<string, unknown>);
        if (this.type()) this.showFields();
        else this.showJson();
        this.problem.set(exercise.problem ?? '');
        if (!exercise.problem) this.preview.set(exercise.content);
        this.activity.set(activity);
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }

  /** Templates do not know the type of what they are given. */
  protected asField(field: Field) {
    return field;
  }
  protected fields(row: Row) {
    return fieldsOf(this.type()!, row);
  }
  protected lines(value: string) {
    return Math.min(12, Math.max(2, value.split('\n').length, Math.ceil(value.length / 45)));
  }

  protected showFields() {
    const content = this.content();
    if (!content || !this.type()) return;
    this.form.set(toForm(this.type()!, content));
    this.asJson.set(false);
  }
  protected showJson() {
    this.json.set(JSON.stringify(this.content(), null, 2));
    this.asJson.set(true);
  }

  protected write(field: Field, row: number, value: string) {
    this.form.update((form) => form && (row < 0
      ? { ...form, top: { ...form.top, [field.key]: value } }
      : { ...form, rows: form.rows.map((one, i) => (i === row ? { ...one, [field.key]: value } : one)) }));
    this.fromFields();
  }
  protected addRow(app = false) {
    this.form.update((form) => form && { ...form, rows: [...form.rows, app ? appRow() : emptyRow(this.shape().fields)] });
    this.fromFields();
  }
  protected removeRow(row: number) {
    this.form.update((form) => form && { ...form, rows: form.rows.filter((_, i) => i !== row) });
    this.fromFields();
  }
  private fromFields() {
    this.change(fromForm(this.type()!, this.form()!, this.content()!));
  }

  protected writeJson(text: string) {
    this.json.set(text);
    let content: unknown;
    try {
      content = JSON.parse(text);
    } catch {
      content = null;
    }
    if (typeof content === 'object' && content !== null && !Array.isArray(content)) return this.change(content as Record<string, unknown>);
    clearTimeout(this.timer);
    this.changed = true;
    this.content.set(null);
    this.problem.set('hay algo mal escrito en el JSON, como una coma o unas comillas que faltan.');
  }

  /** Once the person stops writing, sees whether it is right and how it looks. */
  private change(content: Record<string, unknown>) {
    this.changed = true;
    this.content.set(content);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(async () => {
      try {
        const answer = await this.activities.tryExercise(this.id(), content);
        if (this.content() !== content) return;
        this.problem.set(answer.problem ?? '');
        if (!answer.problem) this.preview.set((answer as { exercise: Exercise }).exercise);
      } catch (error) {
        if (this.content() === content) this.problem.set(errorMessage(error));
      }
    }, 500);
  }

  protected async save() {
    const content = this.content();
    this.error.set('');
    if (!content) return this.error.set(`Todavía no está bien: ${this.problem()}`);
    this.busy.set(true);
    try {
      await this.activities.saveExercise(this.id(), this.ejercicio(), content);
      this.changed = false;
      await this.router.navigate(['/actividades', this.id(), 'editar']);
    } catch (error) {
      this.error.set(errorMessage(error));
      window.scrollTo({ top: 0 });
    } finally {
      this.busy.set(false);
    }
  }

  /** Asked by the router. */
  canLeave(): boolean | Promise<boolean> {
    if (!this.changed) return true;
    this.leaveDialog().nativeElement.showModal();
    return new Promise((resolve) => (this.leaving = resolve));
  }
  protected answerLeave(leave: boolean) {
    this.leaveDialog().nativeElement.close();
    this.leaving?.(leave);
    this.leaving = undefined;
  }
}
