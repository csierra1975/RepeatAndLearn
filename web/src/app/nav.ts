import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Session } from './api';

/** The ways into the parts of the application: at the bottom on phones, at the top elsewhere. */
@Component({
  selector: 'app-nav',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="tabbar" aria-label="Principal">
      @for (item of items; track item.path) {
        @if (item.path !== '/gramatica' || session.grammar()) {
          <a [routerLink]="item.path" routerLinkActive="on" ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: item.path === '/' }">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
            {{ item.name }}
          </a>
        }
      }
    </nav>
  `,
})
export class AppNav {
  protected readonly session = inject(Session);
  protected readonly items = [
    { path: '/', name: 'Inicio', icon: 'M3 11l9-8 9 8v10H3z' },
    { path: '/libros', name: 'Libros', icon: 'M5 4h5v16H5zM10 4h4v16h-4zM15 5l4-1 3 15-4 1z' },
    { path: '/repaso', name: 'Repaso', icon: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5' },
    { path: '/cuaderno', name: 'Cuaderno', icon: 'M5 3h14v18H5zM9 8h6M9 12h6' },
    { path: '/gramatica', name: 'Gramática', icon: 'M4 5c3-2 6-1 8 1 2-2 5-3 8-1v14c-3-2-6-1-8 1-2-2-5-3-8-1zM12 6v14' },
  ];
}
