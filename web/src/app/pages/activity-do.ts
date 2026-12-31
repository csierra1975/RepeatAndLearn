import { track } from '../telemetry';
import { Component, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Activities, Activity, ActivityExercise, ExerciseMark, typeOf } from '../activities';
import { ActivityMedia } from '../activity-media';
import { errorMessage } from '../api';
import { ExerciseView } from '../exercise-view';
import { focusNext } from '../focus';
import { ICONS, Icon } from '../icon';

/** Doing an activity: its exercises one after another, each marked before the next, and how it went. */
@Component({
  imports: [ExerciseView, Icon, RouterLink],
  providers: [ActivityMedia],
  template: `
    <div class="page act" [attr.data-color]="activity()?.color">
      @if (activity(); as all) {
        <div class="act-head">
          <a class="button go-back" [routerLink]="['/actividades', all.id]" [queryParams]="{ aprendizaje: aprendizaje() }">{{ current() ? 'Salir' : 'Volver a la actividad' }}</a>
          <span class="lvl">{{ all.level }}</span>
        </div>
        @if (current(); as exercise) {
          <div class="act-head"><h1>{{ all.title }}</h1><span class="hint">{{ at() + 1 }} de {{ round().length }}</span></div>
          <div class="segs" aria-hidden="true">@for (one of round(); track $index) { <i [class.ok]="$index < at() || ($index === at() && mark())" [class.now]="$index === at() && !mark()"></i> }</div>
          @for (one of [exercise]; track one.id + ':' + turn()) {
            <app-exercise [content]="one.content" [lang]="all.language" [mark]="mark()" [guide]="one.guide" [clips]="one.clips.length">
              <div after class="stack">
                @if (repeating().length) {
                  <ul class="repeats" aria-label="Repetir en voz alta">
                    @for (line of repeating(); track $index) {
                      <li><span [lang]="all.language">@for (word of line.words; track $index) {<span [class.missed-word]="!word.ok">{{ word.word }}</span>{{ ' ' }}}</span>
                        <span class="score" [class]="line.score >= 80 ? 'bien' : line.score >= 60 ? 'casi' : 'repetir'">{{ line.score }}</span></li>
                    }
                  </ul>
                }
                @if (toRepeat() !== null) {
                  <p role="status">{{ media.state() === 'listening' ? 'Repite ahora:' : media.state() === 'thinking' ? 'Un momento…' : 'Escucha:' }} <strong [lang]="all.language">{{ one.clips[toRepeat()!] }}</strong></p>
                }
                @if (note()) { <p role="status" class="notice">{{ note() }}</p> }
                <p role="alert" class="error">{{ media.error() || error() }}</p>
              </div>
              <footer>
                @if (mark()) {
                  <button type="button" class="option" (click)="listen(one)"><app-icon [path]="icons.listen" />{{ media.playing() !== null && toRepeat() === null ? 'Parar' : 'Escuchar' }}</button>
                  <button type="button" class="option" (click)="repeat(one)"><app-icon [path]="icons.voice" />{{ toRepeat() !== null ? 'Parar' : 'Repetir en voz alta' }}</button>
                  <button type="button" class="primary" data-next (click)="next()">{{ at() + 1 < round().length ? 'Siguiente' : 'Ver el resultado' }}</button>
                } @else {
                  <button type="button" class="option" (click)="view()?.part()?.hint()"><app-icon [path]="icons.hint" />Pista</button>
                  @if (sayable()) {
                    <button type="button" class="option" [disabled]="media.state() === 'thinking'" (click)="say(one)"><app-icon [path]="icons.voice" />{{ media.state() === 'listening' ? 'Te escucho…' : media.state() ? 'Un momento…' : 'Decirlo' }}</button>
                  }
                  <button type="button" class="primary" [disabled]="busy()" (click)="check(one)">{{ sure() ? 'Comprobar así' : 'Comprobar' }}</button>
                }
              </footer>
            </app-exercise>
          }
        } @else if (able().length) {
          <section class="ex">
            <header class="total-head"><span class="percent">{{ percent() }} %</span>
              <div><h1 tabindex="-1" data-result>{{ left() ? 'Vas por aquí' : '¡Actividad terminada!' }}</h1><small>{{ good() }} de {{ total() }} respuestas bien</small></div></header>
            <div class="body">
              <h2>Cómo te ha ido</h2>
              <ol class="exlist results">
                @for (one of able(); track one.id) {
                  <li><span class="n"><app-icon [path]="kind(one.type).icon" /></span><div><strong>{{ one.title }}</strong><small>{{ kind(one.type).name }}</small></div>
                    @if (one.mark; as mark) { <span class="score" [class]="mark.good === mark.total ? 'bien' : mark.good ? 'casi' : 'repetir'">{{ mark.good }} de {{ mark.total }}</span> }</li>
                }
              </ol>
            </div>
            <footer>
              @if (failed().length) { <button type="button" class="option" (click)="start(failed())">Repetir solo los que tienen fallos</button> }
              @if (left()) { <button type="button" class="primary" (click)="start(missing())">Seguir con los que faltan</button> }
              @else { <a class="button primary" [routerLink]="['/actividades', all.id]" [queryParams]="{ aprendizaje: aprendizaje() }">Terminar</a> }
            </footer>
          </section>
        } @else {
          <p>Esta actividad no tiene ningún ejercicio listo. <a [routerLink]="['/actividades', all.id, 'editar']">Edítala</a> para arreglarlos.</p>
        }
      } @else { <p role="alert" class="error">{{ error() }}</p> }
    </div>
  `,
})
export class ActivityDoPage implements OnInit {
  private readonly activities = inject(Activities);
  protected readonly media = inject(ActivityMedia);
  protected readonly icons = ICONS;
  protected readonly kind = typeOf;
  readonly id = input.required<string>();
  /** The aprendizaje it is done in. Without one, or a group, it starts from the first exercise every time. */
  readonly aprendizaje = input<string>();
  protected readonly view = viewChild(ExerciseView);
  protected readonly activity = signal<Activity | null>(null);
  protected readonly able = computed(() => this.activity()?.exercises.filter(({ problem }) => !problem) ?? []);
  protected readonly missing = computed(() => this.able().filter(({ mark }) => !mark));
  protected readonly left = computed(() => this.missing().length);
  protected readonly failed = computed(() => this.able().filter(({ mark }) => mark && mark.good < mark.total));
  protected readonly good = computed(() => this.able().reduce((sum, { mark }) => sum + (mark?.good ?? 0), 0));
  protected readonly total = computed(() => this.able().reduce((sum, { mark }) => sum + (mark?.total ?? 0), 0));
  protected readonly percent = computed(() => (this.total() ? Math.round((100 * this.good()) / this.total()) : 0));
  /** The exercises of this round, and the one being done. */
  protected readonly round = signal<ActivityExercise[]>([]);
  protected readonly at = signal(0);
  protected readonly current = computed(() => this.round()[this.at()] ?? null);
  /** The round has every exercise, and not only those with mistakes. */
  private whole = false;
  /** Grows with each exercise shown, so that repeating one starts it clean. */
  protected readonly turn = signal(0);
  protected readonly mark = signal<ExerciseMark | null>(null);
  protected readonly error = signal('');
  protected readonly note = signal('');
  /** They have been told that something is not answered. */
  protected readonly sure = signal(false);
  protected readonly busy = signal(false);
  protected readonly toRepeat = signal<number | null>(null);
  protected readonly repeating = signal<{ score: number; words: { word: string; ok: boolean }[] }[]>([]);
  protected readonly sayable = computed(() => {
    const content = this.current()?.content;
    return !!content && ((content.type === 'huecos' && !content.bank) || ['elegir', 'ordenar', 'transformar'].includes(content.type));
  });

  ngOnInit() {
    void (async () => {
      try {
        this.activity.set(await this.activities.get(this.id()));
        // Goes on where it was left. With everything done, it shows how it went.
        if (!this.aprendizaje() && !this.activity()!.sharedBy) return this.start(this.able());
        if (!this.left()) return;
        this.start(this.able());
        this.whole = true;
        while (this.current()?.mark) this.at.update((at) => at + 1);
        this.show();
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }

  protected start(exercises: ActivityExercise[]) {
    this.round.set(exercises);
    this.whole = false;
    this.at.set(0);
    this.show();
  }

  private show() {
    this.mark.set(null);
    this.note.set('');
    this.error.set('');
    this.sure.set(false);
    this.toRepeat.set(null);
    this.repeating.set([]);
    this.turn.update((turn) => turn + 1);
    this.media.stop();
    const current = this.current();
    if (current) this.media.open(this.id(), current.id);
    window.scrollTo({ top: 0 });
    focusNext(current ? '[data-exercise-title]' : '[data-result]');
  }

  protected next() {
    // In a whole round, those already done are not asked again.
    let at = this.at() + 1;
    if (this.whole) while (this.round()[at]?.mark) at++;
    this.at.set(at);
    this.show();
  }

  protected async check(exercise: ActivityExercise) {
    const answers = this.view()?.part()?.answers();
    if (!answers || this.busy()) return;
    const missing = answers.filter((answer) => !answer.trim()).length;
    if (missing && !this.sure()) {
      this.sure.set(true);
      this.note.set(missing === 1 ? 'Te falta una respuesta. Si lo compruebas así, cuenta como fallo.' : `Te faltan ${missing} respuestas. Si lo compruebas así, cuentan como fallos.`);
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.media.stop();
    try {
      const mark = await this.activities.check(this.id(), exercise.id, answers);
      this.note.set('');
      this.mark.set(mark);
      const { good, total } = mark;
      this.activity.update((all) => all && { ...all, exercises: all.exercises.map((one) => (one.id === exercise.id ? { ...one, mark: { good, total } } : one)) });
      if (!this.left()) track('actividad_terminada', { nivel: this.activity()?.level });
      focusNext('[data-next]');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async say({ content }: ActivityExercise) {
    if (this.media.state()) return this.media.stop();
    const part = this.view()?.part();
    if (!part) return;
    const item = part.next();
    this.note.set('');
    const heard = await this.media.listen({ item }, 10);
    if (!heard) return;
    if (heard.answer) part.fill(item, heard.answer);
    else this.note.set(`Hemos oído «${heard.heard}», y no encaja. ${content.type === 'elegir' ? 'Di la opción o la frase entera' : 'Di la frase entera'}, o contesta sin hablar.`);
  }

  protected async listen({ clips }: ActivityExercise) {
    const playing = this.media.playing() !== null && this.toRepeat() === null;
    this.toRepeat.set(null);
    if (playing) return this.media.stop();
    await this.media.play([...clips.keys()]);
  }

  /** Each sentence is heard and then said, one after another. */
  protected async repeat({ id, clips }: ActivityExercise) {
    if (this.toRepeat() !== null) {
      this.toRepeat.set(null);
      return this.media.stop();
    }
    this.repeating.set([]);
    for (const [clip, text] of clips.entries()) {
      this.toRepeat.set(clip);
      const heard = await this.media.repeat(clip, text);
      // Stopped, failed or gone to another exercise.
      if (!heard?.repeated || this.current()?.id !== id || this.toRepeat() !== clip) break;
      this.repeating.update((all) => [...all, heard.repeated!]);
    }
    if (this.current()?.id === id) this.toRepeat.set(null);
  }
}
