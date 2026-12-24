import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Notebook, wordKey } from './notebook';
import { Tip } from './tip';

export interface Picked {
  word: string;
  lang: string;
  /** Where it was pressed, to open the card next to it. */
  x: number;
  y: number;
}

const HOLD_MS = 450;
const WORD = /([\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*)/u;

// While Ctrl (or ⌘) is down, the word under the pointer shows that a click picks it.
const picking = (event: KeyboardEvent | PointerEvent) =>
  document.documentElement.classList.toggle('picking', event.ctrlKey || event.metaKey);
for (const type of ['keydown', 'keyup', 'pointermove'] as const) addEventListener(type, picking, { passive: true });
addEventListener('blur', () => document.documentElement.classList.remove('picking'));

/**
 * A text whose words can be asked about: Ctrl (or ⌘) and click, or a long press on a touch screen.
 * The ones already in the vocabulary are underlined and lead to it.
 */
@Component({
  selector: 'app-words',
  imports: [Tip],
  template: `@for (part of parts(); track $index) {@if (part.saved; as saved) {<span class="w saved" role="link" tabindex="0"
    [tip]="'En tu vocabulario: ' + saved.meaning" [class.held]="held() === $index"
    (click)="click($event, part.text, saved.id)" (keydown.enter)="go($event, saved.id)" (touchstart)="down($event, $index)"
    (touchmove)="move($event)" (touchend)="up($event, part.text)" (touchcancel)="cancel()"
    (contextmenu)="menu($event, part.text)">{{ part.text }}</span>} @else if (part.word) {<span class="w" [class.held]="held() === $index"
    (click)="click($event, part.text)" (touchstart)="down($event, $index)" (touchmove)="move($event)"
    (touchend)="up($event, part.text)" (touchcancel)="cancel()"
    (contextmenu)="menu($event, part.text)">{{ part.text }}</span>} @else {<span>{{ part.text }}</span>}}`,
  host: { '[attr.lang]': 'lang()' },
})
export class Words {
  private readonly notebook = inject(Notebook);
  private readonly router = inject(Router);
  readonly text = input.required<string>();
  readonly lang = input.required<string>();
  readonly pick = output<Picked>();
  /** The text cut into words and what is between them. */
  protected readonly parts = computed(() => {
    const saved = this.notebook.saved();
    return this.text()
      .split(WORD)
      .map((text, index) => {
        const word = index % 2 === 1;
        return { text, word, saved: word ? saved.get(wordKey(this.lang(), text)) : undefined };
      })
      .filter((part) => part.text);
  });
  private timer = 0;
  private start = { x: 0, y: 0 };
  /** The word held long enough, which is asked about when the finger lifts. */
  protected readonly held = signal(-1);

  private emit(word: string, x: number, y: number) {
    this.pick.emit({ word, lang: this.lang(), x, y });
  }

  protected click(event: MouseEvent, word: string, savedId?: number) {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      this.emit(word, event.clientX, event.clientY);
    } else if (savedId !== undefined) {
      this.go(event, savedId);
    }
  }

  /** To the word in the vocabulary, not to whatever is around it. */
  protected go(event: Event, palabra: number) {
    event.preventDefault();
    event.stopPropagation();
    void this.router.navigate(['/cuaderno'], { queryParams: { tab: 'vocabulario', palabra } });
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

  /**
   * The browser's own menu would cover the card when holding on a phone. On a Mac, Ctrl and click
   * arrives here instead of as a click.
   */
  protected menu(event: MouseEvent, word: string) {
    if (matchMedia('(pointer: coarse)').matches) {
      event.preventDefault();
    } else if (event.ctrlKey) {
      event.preventDefault();
      event.stopPropagation();
      this.emit(word, event.clientX, event.clientY);
    }
  }
}
