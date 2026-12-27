// Notices to whoever develops the app. Only while it is in development: see server/src/dev-notices.ts.
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { errorMessage } from './api';

const KINDS = [
  { id: 'bug', name: 'Fallo' },
  { id: 'improvement', name: 'Mejora' },
  { id: 'addition', name: 'Añadido' },
];

/** The strip above the header that says the app is in development, with the button to send a notice. */
@Component({
  selector: 'app-dev-bar',
  template: `
    <div class="dev-bar">
      <span class="badge warn">En desarrollo</span>
      <button type="button" (click)="open()">Enviar aviso</button>
    </div>

    <dialog #dialog aria-labelledby="dev-title">
      <form class="stack" (submit)="send($event)">
        <h2 id="dev-title">Aviso a desarrollo</h2>
        @if (sent()) {
          <p role="status">Enviado. Gracias.</p>
          <div class="row">
            <button type="button" class="primary" (click)="close()">Cerrar</button>
            <button type="button" (click)="again()">Enviar otro</button>
          </div>
        } @else {
          <div class="row" role="group" aria-label="Tipo de aviso">
            @for (option of kinds; track option.id) {
              <button type="button" class="chip" [attr.aria-pressed]="kind() === option.id" (click)="kind.set(option.id)">{{ option.name }}</button>
            }
          </div>
          <label class="field">
            <span>Descripción</span>
            <textarea name="description" rows="6" maxlength="2000" required [value]="text()" (input)="text.set($any($event.target).value)"
              placeholder="Explica qué falla o qué te gustaría"></textarea>
          </label>
          <p role="alert" class="error">{{ error() }}</p>
          <div class="row">
            <button class="primary" [disabled]="busy()">Enviar</button>
            <button type="button" (click)="close()">Cancelar</button>
          </div>
        }
      </form>
    </dialog>
  `,
  styles: `
    .dev-bar { display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding: 4px 16px; background: var(--card); border-bottom: 1px solid var(--line); }
  `,
})
export class DevBar {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly kinds = KINDS;
  protected readonly kind = signal('');
  /** Kept while the window is closed, so nothing written is lost. */
  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.close());
  }

  protected open() {
    this.sent.set(false);
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  protected close() {
    this.dialog()?.nativeElement.close();
  }

  protected again() {
    this.sent.set(false);
  }

  protected async send(event: Event) {
    event.preventDefault();
    if (!this.kind()) return this.error.set('Elige si es un fallo, una mejora o un añadido.');
    this.busy.set(true);
    this.error.set('');
    try {
      const page = this.router.url.split(/[?#]/)[0];
      await firstValueFrom(this.http.post('/api/dev-notices', { kind: this.kind(), description: this.text(), page }));
      this.text.set('');
      this.kind.set('');
      this.sent.set(true);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}

interface DevNotice {
  id: number;
  kind: string;
  description: string;
  page: string;
  at: string;
  email: string;
}

/** For administrators: the notices that have been sent, the newest first. */
@Component({
  selector: 'app-dev-notice-list',
  imports: [DatePipe],
  template: `
    <div class="stack">
      <p role="alert" class="error">{{ error() }}</p>
      <ul class="entries">
        @for (notice of notices(); track notice.id) {
          <li>
            <div class="stack grow">
              <span class="badges"><span class="badge">{{ name(notice.kind) }}</span></span>
              <p class="description">{{ notice.description }}</p>
              <span class="hint">{{ notice.at | date: 'd/M/yyyy, H:mm' }} · {{ notice.email }}@if (notice.page) { · en {{ notice.page }} }</span>
            </div>
          </li>
        } @empty {
          @if (!busy() && !error()) { <li>Todavía no hay ningún aviso.</li> }
        }
      </ul>
      @if (more()) { <button type="button" class="start" [disabled]="busy()" (click)="load()">Ver más</button> }
    </div>
  `,
  styles: `.description { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }`,
})
export class DevNoticeList {
  private readonly http = inject(HttpClient);
  protected readonly notices = signal<DevNotice[]>([]);
  protected readonly more = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private page = 0;

  constructor() {
    void this.load();
  }

  protected name(kind: string) {
    return KINDS.find((option) => option.id === kind)?.name ?? kind;
  }

  protected async load() {
    this.busy.set(true);
    this.error.set('');
    try {
      const found = await firstValueFrom(
        this.http.get<{ notices: DevNotice[]; more: boolean }>('/api/admin/dev-notices', { params: { page: this.page + 1 } }),
      );
      // One sent meanwhile moves the others down a place.
      this.notices.update((all) => [...all, ...found.notices.filter((notice) => !all.some((old) => old.id === notice.id))]);
      this.more.set(found.more);
      this.page++;
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
