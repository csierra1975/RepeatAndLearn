import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Session } from './api';
import { Footer } from './footer';
import { AppNav } from './nav';

@Component({
  imports: [AppNav, Footer, RouterOutlet],
  selector: 'app-root',
  template: `
    @if (session.profile()) { <app-nav /> }
    <main><router-outlet /></main>
    @if (footer()) { <app-footer /> }
  `,
})
export class App {
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  /** Not while practising, where it would only distract, nor before there is a page above it. */
  protected readonly footer = signal(false);
  private path = '';

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      let route = this.router.routerState.snapshot.root;
      while (route.firstChild) route = route.firstChild;
      this.footer.set(route.data['footer'] !== false);
      // The footer is at the bottom, so another page would open already scrolled. Going back is left to the browser.
      const path = event.urlAfterRedirects.split(/[?#]/)[0]!;
      const back = this.router.currentNavigation()?.trigger === 'popstate';
      if (this.path && path !== this.path && !back) scrollTo(0, 0);
      this.path = path;
    });
  }
}
