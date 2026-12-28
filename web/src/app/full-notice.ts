import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** In place of the form to create an account when the app admits no more. */
@Component({
  selector: 'app-full-notice',
  imports: [RouterLink],
  template: `
    <p class="callout" role="status"><span>Ahora mismo no se admiten más usuarios. Si quieres que te añadamos, <a routerLink="/contacto">ponte en contacto con nosotros</a>.</span></p>
  `,
})
export class FullNotice {}
