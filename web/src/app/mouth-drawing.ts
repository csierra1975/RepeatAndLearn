import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { front, side } from './mouth';

/** The mouth saying one sound: from the side, small or whole, or from the front. */
@Component({
  selector: 'app-mouth',
  template: '',
  host: { '[innerHTML]': 'drawing()' },
  styles: `:host { display: block; }`,
})
export class MouthDrawing {
  private readonly sanitizer = inject(DomSanitizer);
  readonly symbol = input.required<string>();
  readonly view = input<'side' | 'small' | 'front'>('side');
  // The markup comes whole from mouth.ts, and the sanitizer would take the drawing out of it.
  protected readonly drawing = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(this.view() === 'front' ? front(this.symbol()) : side(this.symbol(), this.view() === 'small')),
  );
}
