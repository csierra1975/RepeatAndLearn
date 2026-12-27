import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Session } from './api';
import { ICONS, Icon } from './icon';
import { sectionOf } from './section';
import { WordSearch } from './word-search';

/** The ways into the parts of the application: at the bottom on phones, at the top elsewhere. */
@Component({
  selector: 'app-nav',
  imports: [Icon, RouterLink],
  template: `
    <div class="topbar">
      <span class="brand">RepeatAndLearn</span>
      <button type="button" class="dic-open" (click)="words.open()"><app-icon [path]="icons.dictionary" />Diccionario</button>
    </div>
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
      <button type="button" class="dic-open wide-only" (click)="words.open()"><app-icon [path]="icons.dictionary" />Diccionario</button>
    </nav>
  `,
})
export class AppNav {
  protected readonly session = inject(Session);
  protected readonly words = inject(WordSearch);
  protected readonly icons = ICONS;
  private readonly router = inject(Router);
  protected readonly url = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), map((event) => event.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  protected readonly section = computed(() => sectionOf(this.url()));
  protected readonly items = [
    { path: '/', name: 'Inicio', icon: 'M3 11l9-8 9 8v10H3z' },
    { path: '/libros', name: 'Biblioteca', icon: 'M5 4h5v16H5zM10 4h4v16h-4zM15 5l4-1 3 15-4 1z' },
    { path: '/grupos', name: 'Grupos', icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.5.7 4 2.5 4 5.6' },
    { path: '/repaso', name: 'Repaso', icon: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5' },
    { path: '/cuaderno', name: 'Cuaderno', icon: 'M5 3h14v18H5zM9 8h6M9 12h6' },
    { path: '/gramatica', name: 'Gramática', icon: 'M4 5c3-2 6-1 8 1 2-2 5-3 8-1v14c-3-2-6-1-8 1-2-2-5-3-8-1zM12 6v14' },
    // Only with room: on phones the other parts already fill the bar, and the account is reached from Inicio.
    { path: '/cuenta', name: 'Mi cuenta', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
  ];
}
