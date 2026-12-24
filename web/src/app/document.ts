import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** A page of text that anybody can read, with or without an account. */
@Component({
  selector: 'app-document',
  imports: [RouterLink],
  template: `
    <div class="page document">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <h1>{{ heading() }}</h1>
      <ng-content />
      @if (updated(); as date) { <p class="hint">Última actualización: {{ date }}.</p> }
    </div>
  `,
})
export class Document {
  readonly heading = input.required<string>();
  readonly updated = input<string>();
}
