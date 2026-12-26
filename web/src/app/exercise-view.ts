import { Component, computed, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Exercise, ExerciseMark, TYPES } from './activities';
import { ChoicePart, DictationPart, ExercisePart, FixPart, GapsPart, MatchPart, OrderPart, SortPart, TalkPart } from './exercise-parts';
import { ICONS, Icon } from './icon';
import { Session } from './api';

/** An exercise: what it is about, what has to be done and the component of its type. */
@Component({
  selector: 'app-exercise',
  imports: [ChoicePart, DictationPart, FixPart, GapsPart, Icon, MatchPart, OrderPart, RouterLink, SortPart, TalkPart],
  template: `
    @let one = content();
    <header>
      <span class="ico"><app-icon [path]="kind().icon" /></span>
      <div><small>{{ kind().name }}</small><h2 tabindex="-1" data-exercise-title>{{ one.title }}</h2></div>
    </header>
    <div class="body">
      <div class="about"><p>{{ one.about }}</p><p><strong>Qué hay que hacer:</strong> {{ one.instruction }}</p></div>
      @let marks = mark()?.items ?? null;
      @switch (one.type) {
        @case ('huecos') { <app-gaps-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('transformar') { <app-gaps-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('elegir') { <app-choice-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('comprender') { <app-choice-part [content]="one" [marks]="marks" [lang]="lang()" [clips]="clips()" /> }
        @case ('unir') { <app-match-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('ordenar') { <app-order-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('corregir') { <app-fix-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('clasificar') { <app-sort-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('dictado') { <app-dictation-part [content]="one" [marks]="marks" [lang]="lang()" /> }
        @case ('hablar') { <app-talk-part [content]="one" [marks]="marks" [lang]="lang()" /> }
      }
      @if (mark(); as result) {
        @let all = result.good === result.total;
        <div class="result" [class.mid]="!all && result.good" [class.no]="!result.good" role="status">
          <app-icon [path]="all ? icons.grade : result.good ? icons.hint : icons.cross" />
          <div>
            <strong>{{ all ? '¡Muy bien!' : result.good ? result.good + ' de ' + result.total + ' bien' : result.total === 1 ? 'Esta vez no' : 'Ninguna bien esta vez' }}</strong>
            @if (one.why) { <p>{{ one.why }}</p> }
            @if (one.grammar && guide() && session.grammar() === lang()) { <p><a class="link" [routerLink]="['/gramatica', one.grammar]">Ver en la guía: {{ guide() }}</a></p> }
          </div>
        </div>
      }
      <ng-content select="[after]" />
    </div>
    <ng-content select="footer" />
  `,
  host: { class: 'ex' },
})
export class ExerciseView {
  protected readonly session = inject(Session);
  protected readonly icons = ICONS;
  readonly content = input.required<Exercise>();
  readonly lang = input.required<string>();
  readonly mark = input<ExerciseMark | null>(null);
  readonly guide = input<string | null>(null);
  readonly clips = input(0);
  protected readonly kind = computed(() => TYPES[this.content().type]);
  readonly part = viewChild(ExercisePart);
}
