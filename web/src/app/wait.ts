import { Component, ElementRef, effect, input, viewChild } from '@angular/core';

/** Keeps the whole page blocked, saying what is being done, for as long as it has a text. */
@Component({
  selector: 'app-wait',
  template: `
    <dialog #element class="wait" closedby="none" aria-labelledby="busy-title" aria-busy="true" (cancel)="$event.preventDefault()">
      <div class="stack">
        <h2 id="busy-title" tabindex="-1" autofocus>{{ text() }}</h2>
        <progress aria-labelledby="busy-title"></progress>
        <p class="hint">Espera a que termine para seguir.</p>
      </div>
    </dialog>
  `,
  styles: `:host { display: contents; }`,
})
export class Wait {
  readonly text = input.required<string>();
  private readonly element = viewChild.required<ElementRef<HTMLDialogElement>>('element');

  constructor() {
    effect(() => {
      const element = this.element().nativeElement;
      if (!this.text()) element.close();
      else if (!element.open) element.showModal();
    });
  }
}
