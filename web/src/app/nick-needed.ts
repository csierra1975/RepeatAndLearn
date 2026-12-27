import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

/** What is said to whoever has no nick yet and is about to be in a group. */
@Component({
  selector: 'app-nick-needed',
  imports: [RouterLink],
  template: `
    <p class="callout"><span>En un grupo te ven por tu nick, nunca por tu correo.
      <a routerLink="/cuenta" fragment="nick" [queryParams]="{ volver: router.url }">Poner mi nick</a></span></p>
  `,
})
export class NickNeeded {
  protected readonly router = inject(Router);
}
