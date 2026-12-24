import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

const HOVER_MS = 350;
const HOLD_MS = 500;
const GAP = 8;

/** One bubble for the whole page, shown over everything else. */
let bubble: HTMLElement | null = null;
let owner: Tip | null = null;

/** Says what a control does: with the mouse over it, with the keyboard on it, or holding it on a touch screen. */
@Directive({
  selector: '[tip]',
  host: {
    '[attr.aria-description]': 'tip()',
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'hide()',
    '(pointerdown)': 'down($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'up($event)',
    '(pointercancel)': 'hide()',
    '(contextmenu)': 'menu($event)',
    '(focus)': 'focus()',
    '(blur)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
})
export class Tip {
  readonly tip = input.required<string>();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private timer = 0;
  private start = { x: 0, y: 0 };
  private touching = false;
  /** The press going on was held long enough to show the bubble. */
  private held = false;

  constructor() {
    // Before Angular's own listeners: a press that was held to read the bubble does not press the control.
    const swallow = (event: Event) => {
      if (!this.held) return;
      this.held = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    this.element.addEventListener('click', swallow, true);
    inject(DestroyRef).onDestroy(() => {
      this.element.removeEventListener('click', swallow, true);
      this.hide();
    });
  }

  protected enter(event: PointerEvent) {
    if (event.pointerType !== 'touch') this.wait(HOVER_MS);
  }

  protected down(event: PointerEvent) {
    this.hide();
    this.held = false;
    this.touching = event.pointerType === 'touch';
    if (!this.touching) return;
    // Holding a word asks what it means instead.
    if ((event.target as Element).closest('.w')) return;
    this.start = { x: event.clientX, y: event.clientY };
    this.wait(HOLD_MS);
  }

  /** Scrolling is not holding. */
  protected move(event: PointerEvent) {
    if (this.touching && Math.hypot(event.clientX - this.start.x, event.clientY - this.start.y) > 10) this.hide();
  }

  protected up(event: PointerEvent) {
    if (event.pointerType !== 'touch') return;
    this.touching = false;
    clearTimeout(this.timer);
    this.held = owner === this;
    // Left on screen a moment, to finish reading it.
    if (this.held) this.timer = window.setTimeout(() => {
        this.held = false;
        this.hide();
      }, 2500);
  }

  /** The browser's own menu would cover the bubble. */
  protected menu(event: Event) {
    if (this.touching) event.preventDefault();
  }

  protected focus() {
    if (this.element.matches(':focus-visible') && !this.touching) this.show();
  }

  private wait(ms: number) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.show(), ms);
  }

  private show() {
    clearTimeout(this.timer);
    if (!bubble) {
      bubble = document.createElement('div');
      bubble.className = 'tip';
      bubble.popover = 'manual';
      // Read from the control's own description instead.
      bubble.setAttribute('aria-hidden', 'true');
      document.body.append(bubble);
      addEventListener('scroll', () => owner?.hide(), { capture: true, passive: true });
    }
    owner = this;
    bubble.textContent = this.tip();
    bubble.showPopover();
    const at = this.element.getBoundingClientRect();
    const { width, height } = bubble.getBoundingClientRect();
    const left = at.left + at.width / 2 - width / 2;
    bubble.style.left = `${Math.max(GAP, Math.min(left, document.documentElement.clientWidth - width - GAP))}px`;
    bubble.style.top = `${at.top - height - GAP >= GAP ? at.top - height - GAP : at.bottom + GAP}px`;
  }

  protected hide() {
    clearTimeout(this.timer);
    if (owner !== this) return;
    owner = null;
    bubble?.hidePopover();
  }
}
