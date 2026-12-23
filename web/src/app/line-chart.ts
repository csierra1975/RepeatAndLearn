import { Component, DestroyRef, ElementRef, computed, inject, input, linkedSignal, signal } from '@angular/core';

export interface ChartPoint {
  /** Short text under the axis. */
  label: string;
  value: number;
  /** What is read below the chart when the point is chosen. */
  detail: string;
}

const LEFT = 36;
const RIGHT = 24;
const TOP = 34;
/** With more points than this, only the ends and the chosen one get a dot. */
const DOTS = 15;

/** One line over time. Hover, touch or the arrow keys choose a point; its text is read below. */
@Component({
  selector: 'app-line-chart',
  template: `
    @let view = chart();
    <svg class="line-chart" [attr.viewBox]="'0 0 ' + width() + ' ' + view.height" [attr.height]="view.height" tabindex="0"
      role="slider" aria-orientation="horizontal" aria-valuemin="1" [attr.aria-valuemax]="points().length"
      [attr.aria-valuenow]="chosen() + 1" [attr.aria-valuetext]="points()[chosen()].detail" [attr.aria-label]="name()"
      (pointermove)="point($event)" (pointerdown)="point($event)" (pointerleave)="leave($event)" (keydown)="key($event)">
      @for (line of view.grid; track line.value) {
        <path class="grid" [attr.d]="line.path" />
        <text [attr.x]="${LEFT - 8}" [attr.y]="line.y + 5" text-anchor="end">{{ line.value }}</text>
      }
      @if (view.goal; as goal) {
        <path class="goal" [attr.d]="goal.path" />
        <text x="${LEFT + 4}" [attr.y]="goal.y - 7">Bien: {{ this.goal() }}</text>
      }
      <path class="line" [attr.d]="view.line" />
      @for (dot of view.dots; track dot.index) {
        <circle [attr.cx]="dot.x" [attr.cy]="dot.y" [attr.r]="dot.index === chosen() ? 7 : 4.5" />
        @if (dot.named) {
          <text class="value" [attr.x]="dot.x" [attr.y]="dot.textY" text-anchor="middle">{{ dot.value }}</text>
        }
      }
      @for (tick of view.ticks; track tick.x) {
        <text [attr.x]="tick.x" [attr.y]="view.height - 8" [attr.text-anchor]="tick.anchor">{{ tick.label }}</text>
      }
    </svg>
    <p class="hint">{{ points()[chosen()].detail }}</p>
  `,
})
export class LineChart {
  readonly name = input.required<string>();
  readonly points = input.required<ChartPoint[]>();
  readonly max = input.required<number>();
  /** Dashed line that marks a good value. */
  readonly goal = input<number>();
  protected readonly width = signal(640);
  protected readonly chosen = linkedSignal(() => this.points().length - 1);

  protected readonly chart = computed(() => {
    const points = this.points();
    const max = this.max();
    const goal = this.goal();
    const width = this.width();
    const height = width < 480 ? 210 : 250;
    const bottom = height - 32;
    const end = points.length - 1;
    const x = (index: number) => this.x(index);
    const y = (value: number) => bottom - (value * (bottom - TOP)) / (max || 1);
    const across = (value: number) => `M${LEFT} ${y(value)}H${width - 4}`;
    const step = Math.ceil(points.length / (width < 480 ? 4 : 7));
    const named = [0, this.chosen(), end];
    return {
      height,
      grid: [...new Set([0, Math.round(max / 2), max])].map((value) => ({ value, y: y(value), path: across(value) })),
      goal: goal === undefined ? null : { y: y(goal), path: across(goal) },
      line: points.map((point, index) => `${index ? 'L' : 'M'}${x(index)} ${y(point.value)}`).join(''),
      dots: points.flatMap(({ value }, index) => {
        if (points.length > DOTS && !named.includes(index)) return [];
        // Just under the dashed line, the number goes below the dot so they do not touch.
        const under = goal !== undefined && value < goal && value > goal - 16;
        // The chosen value wins over the ones at the ends when they would overlap.
        const covered = index !== this.chosen() && Math.abs(x(index) - x(this.chosen())) < 30;
        return [{ index, value, x: x(index), y: y(value), textY: y(value) + (under ? 26 : -14), named: named.includes(index) && !covered }];
      }),
      ticks: points.flatMap(({ label }, index) =>
        (end - index) % step ? [] : [{ x: x(index), label, anchor: index === end ? 'end' : 'middle' }],
      ),
    };
  });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const observer = new ResizeObserver(([entry]) => {
      if (entry!.contentRect.width) this.width.set(Math.round(entry!.contentRect.width));
    });
    observer.observe(element);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private x(index: number) {
    const start = LEFT + 14;
    return start + (index * (this.width() - start - RIGHT)) / Math.max(1, this.points().length - 1);
  }

  protected point(event: PointerEvent) {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    const at = event.clientX - box.left;
    const share = (at - this.x(0)) / (this.x(this.points().length - 1) - this.x(0) || 1);
    this.choose(Math.round(share * (this.points().length - 1)));
  }

  /** A touch leaves its point chosen; the mouse goes back to the last one. */
  protected leave(event: PointerEvent) {
    if (event.pointerType === 'mouse') this.choose(this.points().length - 1);
  }

  protected key(event: KeyboardEvent) {
    const last = this.points().length - 1;
    const to = { ArrowLeft: this.chosen() - 1, ArrowRight: this.chosen() + 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    this.choose(to);
  }

  private choose(index: number) {
    this.chosen.set(Math.min(this.points().length - 1, Math.max(0, index)));
  }
}
