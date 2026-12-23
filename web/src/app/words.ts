import { Component, computed, input, output, signal } from '@angular/core';

export interface Picked {
  word: string;
  lang: string;
  /** Where it was pressed, to open the card next to it. */
  x: number;
  y: number;
}

const HOLD_MS = 450;
const WORD = /([\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*)/u;

/** A text whose words can be asked about: Ctrl (or ⌘) and click, or a long press on a touch screen. */
@Component({
  selector: 'app-words',
  template: `@for (part of parts(); track $index) {@if (part.word) {<span class="w" [class.held]="held() === $index"
    (click)="click($event, part.text)" (touchstart)="down($event, $index)" (touchmove)="move($event)"
    (touchend)="up($event, part.text)" (touchcancel)="cancel()" (contextmenu)="menu($event)">{{ part.text }}</span>} @else {<span>{{ part.text }}</span>}}`,
  host: { '[attr.lang]': 'lang()' },
})
export class Words {
  readonly text = input.required<string>();
  readonly lang = input.required<string>();
  readonly pick = output<Picked>();
  /** The text cut into words and what is between them. */
  protected readonly parts = computed(() =>
    this.text()
      .split(WORD)
      .map((text, index) => ({ text, word: index % 2 === 1 }))
      .filter((part) => part.text),
  );
  private timer = 0;
  private start = { x: 0, y: 0 };
  /** The word held long enough, which is asked about when the finger lifts. */
  protected readonly held = signal(-1);

  private emit(word: string, x: number, y: number) {
    this.pick.emit({ word, lang: this.lang(), x, y });
  }

  protected click(event: MouseEvent, word: string) {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    event.stopPropagation();
    this.emit(word, event.clientX, event.clientY);
  }

  protected down(event: TouchEvent, index: number) {
    this.cancel();
    this.start = { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY };
    this.timer = window.setTimeout(() => this.held.set(index), HOLD_MS);
  }

  protected cancel() {
    clearTimeout(this.timer);
    this.held.set(-1);
  }

  /** Scrolling is not holding. */
  protected move(event: TouchEvent) {
    const { clientX, clientY } = event.touches[0]!;
    if (Math.hypot(clientX - this.start.x, clientY - this.start.y) > 10) this.cancel();
  }

  protected up(event: TouchEvent, word: string) {
    const held = this.held() >= 0;
    this.cancel();
    if (!held) return;
    // No click follows: it would reach what is around the word, or close the card just opened.
    event.preventDefault();
    this.emit(word, this.start.x, this.start.y);
  }

  /** The browser's own menu would cover the card: on a phone when holding, on a Mac with Ctrl and click. */
  protected menu(event: MouseEvent) {
    if (event.ctrlKey || matchMedia('(pointer: coarse)').matches) event.preventDefault();
  }
}
