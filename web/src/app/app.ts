import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Session } from './api';
import { DevBar } from './dev-notices';
import { Footer } from './footer';
import { GroupNewsNotice } from './group-news';
import { ICONS, Icon } from './icon';
import { AppNav } from './nav';
import { NavigationTrouble } from './navigation-trouble';
import { StudyTime } from './study-time';
import { setPage, track } from './telemetry';
import { WordSearchWindow } from './word-search';

/**
 * Puts the focus on the title of the page just opened, so a screen reader says where one is. The title
 * can take a moment, while what it names is fetched. Whoever has already moved somewhere is left there.
 */
function focusTitle() {
  const content = document.getElementById('contenido');
  if (!content) return;
  const before = document.activeElement;
  const until = Date.now() + 3000;
  const look = () => {
    const now = document.activeElement;
    if (now !== before && now !== document.body) return;
    const title = content.querySelector<HTMLElement>('h1');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    } else if (Date.now() < until) setTimeout(look, 100);
  };
  setTimeout(look);
}

const PRACTICES: Record<string, string> = {
  '/libros/:id': 'repetir', '/libros/:id/oido': 'oido', '/libros/:id/variaciones': 'variaciones',
  '/libros/:id/conversacion': 'conversacion', '/cuaderno/practicar/:mezcla': 'cuaderno',
};

/** The page is counted by its template: addresses carry identifiers, and in administration even an email. */
function countPage(template: string, data: Record<string, unknown>) {
  setPage(template);
  track('pagina_vista');
  if (typeof data['way'] === 'string') track('guia_vista', { camino: data['way'] });
  const mode = PRACTICES[template];
  if (mode) track('practica_empezada', { modo: mode });
}

@Component({
  imports: [AppNav, DevBar, Footer, GroupNewsNotice, Icon, RouterOutlet, WordSearchWindow],
  selector: 'app-root',
  template: `
    <a class="skip" href="#contenido" (click)="skip($event)">Saltar al contenido</a>
    @if (session.profile() && nav()) {
      <app-nav />
      <app-dev-bar />
      <app-word-search />
    }
    @if (session.profile()) { <app-group-news [quiet]="!nav() || !footer()" /> }
    <!-- Always there, so what appears in it is read out. -->
    <div role="alert">
      @if (trouble.message(); as message) {
        <div class="group-news trouble">
          <span class="grow">{{ message }}</span>
          <button type="button" class="round" aria-label="Cerrar el aviso" (click)="trouble.message.set('')"><app-icon [path]="cross" /></button>
        </div>
      }
    </div>
    <main id="contenido" tabindex="-1"><router-outlet /></main>
    @if (footer()) { <app-footer /> }
  `,
})
export class App {
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  protected readonly trouble = inject(NavigationTrouble);
  protected readonly cross = ICONS.cross;
  /** Not while practising, where it would only distract, nor before there is a page above it. */
  protected readonly footer = signal(false);
  /** Not where there is only one thing to decide. */
  protected readonly nav = signal(false);
  private path = '';

  constructor() {
    const study = inject(StudyTime);
    study.start();
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.trouble.message.set('');
      let route = this.router.routerState.snapshot.root;
      const parts: string[] = [];
      while (route.firstChild) {
        route = route.firstChild;
        if (route.routeConfig?.path) parts.push(route.routeConfig.path);
      }
      this.footer.set(route.data['footer'] !== false);
      this.nav.set(route.data['nav'] !== false);
      // The footer is at the bottom, so another page would open already scrolled. Going back is left to the browser.
      const path = event.urlAfterRedirects.split(/[?#]/)[0]!;
      const back = this.router.currentNavigation()?.trigger === 'popstate';
      if (this.path && path !== this.path && !back) scrollTo(0, 0);
      if (this.path && path !== this.path) focusTitle();
      if (this.path && path !== this.path) void study.send();
      if (path !== this.path) countPage(`/${parts.join('/')}`, route.data);
      this.path = path;
    });
  }

  protected skip(event: Event) {
    event.preventDefault();
    document.getElementById('contenido')!.focus();
  }
}
