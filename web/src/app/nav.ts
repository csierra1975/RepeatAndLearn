import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Session } from './api';
import { sectionOf } from './section';

/** The ways into the parts of the application: at the bottom on phones, at the top elsewhere. */
@Component({
  selector: 'app-nav',
  imports: [RouterLink],
  template: `
    <nav class="tabbar" aria-label="Principal">
      @for (item of items; track item.path) {
        @if (item.path !== '/gramatica' || session.grammar()) {
          <a [routerLink]="item.path" [class.on]="section() === item.path" [class.wide-only]="item.path === '/cuenta'"
            [class.on-narrow]="item.path === '/' && section() === '/cuenta'"
            [attr.aria-current]="section() !== item.path ? null : url().split('?')[0] === item.path ? 'page' : 'true'">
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
  private readonly router = inject(Router);
  protected readonly url = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), map((event) => event.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  protected readonly section = computed(() => sectionOf(this.url()));
  protected readonly items = [
    { path: '/', name: 'Inicio', icon: 'M3 11l9-8 9 8v10H3z' },
    { path: '/libros', name: 'Libros', icon: 'M5 4h5v16H5zM10 4h4v16h-4zM15 5l4-1 3 15-4 1z' },
    { path: '/fichas', name: 'Fichas', icon: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9h.01' },
    { path: '/repaso', name: 'Repaso', icon: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5' },
    { path: '/cuaderno', name: 'Cuaderno', icon: 'M5 3h14v18H5zM9 8h6M9 12h6' },
    { path: '/gramatica', name: 'Gramática', icon: 'M4 5c3-2 6-1 8 1 2-2 5-3 8-1v14c-3-2-6-1-8 1-2-2-5-3-8-1zM12 6v14' },
    // Only with room: on phones the six parts already fill the bar, and the account is reached from Inicio.
    { path: '/cuenta', name: 'Mi cuenta', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
  ];
}
