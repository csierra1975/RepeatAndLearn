import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Session } from './api';
import { GroupNews, Groups } from './groups';
import { Icon, ICONS } from './icon';

/**
 * On coming into the application, says which groups have changed and whether there are invitations. It is
 * asked once: later changes are seen on the cards of «Grupos».
 */
@Component({
  selector: 'app-group-news',
  imports: [Icon, RouterLink],
  template: `
    <!-- Always there, so what appears in it is read out. -->
    <div role="status">
      @if (shown(); as found) {
        <div class="group-news">
          <span class="grow">{{ text(found) }}</span>
          <a class="button primary" [routerLink]="found.groups.length === 1 && !found.invites ? ['/grupos', found.groups[0]!.id] : '/grupos'" (click)="news.set(null)">Ver</a>
          <button type="button" class="round" aria-label="Cerrar el aviso" (click)="news.set(null)"><app-icon [path]="icons.cross" /></button>
        </div>
      }
    </div>
  `,
})
export class GroupNewsNotice {
  private readonly session = inject(Session);
  private readonly api = inject(Groups);
  private readonly router = inject(Router);
  /** Not while practising or where there is only one thing to decide. */
  readonly quiet = input(false);
  protected readonly icons = ICONS;
  protected readonly news = signal<GroupNews | null>(null);
  private readonly url = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), map((event) => event.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  /** «Grupos» says it by itself. */
  private readonly inGroups = computed(() => this.url().startsWith('/grupos'));
  protected readonly shown = computed(() => (this.quiet() || this.inGroups() ? null : this.news()));
  private readonly user = computed(() => this.session.profile()?.id);

  /** Whether «Grupos» has been opened since it was asked: then there is nothing left to say. */
  private visited = false;

  constructor() {
    effect(() => {
      if (!this.user()) return;
      untracked(() => {
        this.visited = this.inGroups();
        this.news.set(null);
        this.api.news().then(
          (found) => {
            if (!this.visited && (found.groups.length || found.invites)) this.news.set(found);
          },
          // Without it there is nothing to warn about.
          () => {},
        );
      });
    });
    effect(() => {
      if (!this.inGroups()) return;
      untracked(() => {
        this.visited = true;
        this.news.set(null);
      });
    });
  }

  protected text({ groups, invites }: GroupNews) {
    const changes = !groups.length ? '' : groups.length === 1 ? `Hay novedades en «${groups[0]!.name}».` : `Hay novedades en ${groups.length} de tus grupos.`;
    const waiting = !invites ? '' : invites === 1 ? 'Tienes 1 invitación a un grupo.' : `Tienes ${invites} invitaciones a grupos.`;
    return [changes, waiting].filter(Boolean).join(' ');
  }
}
