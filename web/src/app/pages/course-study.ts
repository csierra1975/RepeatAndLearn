import { track } from '../telemetry';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Courses, Session, StudyCard, errorMessage } from '../api';
import { focusNext } from '../focus';
import { KIND_NAMES } from '../levels';
import { speaker } from '../speaker';

/** The expressions of the day, one card at a time: what it means first, then how it is said. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" [routerLink]="['/aprendizajes', id()]">Volver al aprendizaje</a>
      <h1>Tarjetas de hoy</h1>
      <p role="alert" class="error">{{ error() || voice.error() }}</p>
      @if (cards(); as all) {
        @if (card(); as now) {
          <p class="hint">{{ at() + 1 }} de {{ all.length }} · {{ kinds[now.kind] }} · {{ now.level }}</p>
          <section class="flash" aria-live="polite">
            <p class="big">{{ now.meaning }}</p>
            @if (shown()) {
              <p class="answer" [lang]="now.lang">{{ now.text }}</p>
              <p><span [lang]="now.lang">{{ now.example }}</span><br />{{ now.es }}</p>
              <button type="button" (click)="listen(now)">▶ Escuchar</button>
              <div class="row center">
                <button type="button" data-next [disabled]="busy()" (click)="answer(false)">No la sabía</button>
                <button type="button" class="yes" [disabled]="busy()" (click)="answer(true)">La sabía</button>
              </div>
            } @else {
              <button type="button" class="yes" data-next (click)="show()">Ver la respuesta</button>
            }
          </section>
        } @else {
          <p>{{ all.length ? 'Has terminado las de hoy. Las que no sabías vuelven mañana.' : 'Hoy no te toca ninguna tarjeta.' }}</p>
          <a class="button primary start" data-next [routerLink]="['/aprendizajes', id()]">Volver al aprendizaje</a>
        }
      } @else if (!error()) {
        <p role="status">Cargando…</p>
      }
    </div>
  `,
})
export class CourseStudyPage implements OnInit {
  private readonly session = inject(Session);
  private readonly courses = inject(Courses);
  readonly id = input.required<string>();
  protected readonly kinds = KIND_NAMES;
  protected readonly voice = speaker();
  protected readonly cards = signal<StudyCard[] | null>(null);
  protected readonly at = signal(0);
  protected readonly card = computed(() => this.cards()?.[this.at()]);
  protected readonly shown = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  async ngOnInit() {
    try {
      // What is practised counts towards the language of the aprendizaje.
      await this.courses.enter(this.id());
      const { review, fresh } = await this.courses.study(this.id());
      this.cards.set([...review, ...fresh]);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected show() {
    this.shown.set(true);
    focusNext('[data-next]');
  }

  protected listen(card: StudyCard) {
    const url = `/api/grammar/expressions/${encodeURIComponent(card.key)}/audio`;
    void this.voice.sayAll([`${url}/0`, `${url}/2`], 0.5);
  }

  protected async answer(knew: boolean) {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.courses.answer(this.id(), this.card()!.key, knew);
      this.shown.set(false);
      this.at.update((at) => at + 1);
      if (!this.card()) track('repaso_terminado', { frases: this.cards()!.length });
      focusNext('[data-next]');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
