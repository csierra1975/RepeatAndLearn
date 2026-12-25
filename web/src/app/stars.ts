import { Component, computed, input } from '@angular/core';

export const STAR = 'M12 3l2.7 5.7 6.2.8-4.6 4.3 1.2 6.2L12 17l-5.5 3 1.2-6.2L3.1 9.5l6.2-.8z';

/** «4,6», as it is written in Spanish. */
export const oneDecimal = (value: number) => value.toLocaleString('es', { maximumFractionDigits: 1 });

/** Five stars, filled up to the rounded mark. */
@Component({
  selector: 'app-stars',
  template: `
    <span class="stars" role="img" [attr.aria-label]="label()">
      @for (star of [1, 2, 3, 4, 5]; track star) {
        <svg viewBox="0 0 24 24" [class.full]="star <= filled()" aria-hidden="true"><path [attr.d]="path" /></svg>
      }
    </span>
  `,
})
export class Stars {
  readonly value = input.required<number>();
  protected readonly path = STAR;
  protected readonly filled = computed(() => Math.round(this.value()));
  protected readonly label = computed(() => `${oneDecimal(this.value())} de 5 estrellas`);
}
