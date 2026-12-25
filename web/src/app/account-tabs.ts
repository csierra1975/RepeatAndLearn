import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from './api';

export type AccountPart = 'cuenta' | 'admin' | 'configuracion';

/** The parts of «Mi cuenta» that a role gives. Whoever only has an account sees no tabs. */
@Component({
  selector: 'app-account-tabs',
  imports: [RouterLink],
  template: `
    @if (session.profile()?.admin) {
      <nav class="parts" aria-label="Partes de tu cuenta">
        <a routerLink="/cuenta" [attr.aria-current]="current() === 'cuenta' ? 'page' : null">Mis datos</a>
        <a routerLink="/admin" [attr.aria-current]="current() === 'admin' ? 'page' : null">Administración</a>
        @if (session.profile()?.superadmin) {
          <a routerLink="/admin" [queryParams]="{ ver: 'configuracion' }" [attr.aria-current]="current() === 'configuracion' ? 'page' : null">Configuración</a>
        }
      </nav>
    }
  `,
  styles: `:host:empty { display: none; }`,
})
export class AccountTabs {
  protected readonly session = inject(Session);
  readonly current = input.required<AccountPart>();
}
