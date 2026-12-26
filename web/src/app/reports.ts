import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Market, Report, Session, errorMessage } from './api';

/** What people have reported in the market and what has been taken down. */
@Component({
  selector: 'app-reports',
  imports: [RouterLink],
  template: `
    <div class="stack">
      <p role="alert" class="error">{{ error() }}</p>
      @if (reports(); as list) {
        <ul class="entries">
          @for (report of list; track report.marketId + report.reviewId) {
            <li>
              <div class="stack grow">
                <span class="badges">
                  <span class="badge">{{ report.reviewId ? 'Reseña' : report.activity ? 'Actividad' : 'Lista' }}</span>
                  @if (report.removed) { <span class="badge warn">Oculto</span> }
                </span>
                <strong>{{ report.title }} · {{ report.author }}</strong>
                <a class="link start" routerLink="/admin" [queryParams]="{ q: report.authorEmail }">Ver la cuenta de {{ report.authorEmail }}</a>
                @if (report.text) { <p>{{ report.text }}</p> }
                @for (reason of report.reasons; track $index) { <p class="hint">Denuncia: {{ reason }}</p> }
                @if (report.own && !session.profile()?.superadmin) { <p class="hint">Es tuyo: lo tiene que decidir otra persona.</p> }
                <div class="row">
                  @if (!report.reviewId && !report.activity) { <a class="link" [routerLink]="['/market', report.marketId]">Ver la lista</a> }
                  @if (report.own && !session.profile()?.superadmin) {
                  } @else if (report.removed) {
                    <button type="button" (click)="settle(report, false)">Volver a mostrar</button>
                  } @else {
                    <button type="button" class="primary" (click)="settle(report, true)">Ocultar</button>
                    <button type="button" (click)="settle(report, false)">Dejarlo como está</button>
                  }
                </div>
              </div>
            </li>
          } @empty {
            <li>No hay nada denunciado.</li>
          }
        </ul>
      }
    </div>
  `,
})
export class Reports {
  private readonly market = inject(Market);
  protected readonly session = inject(Session);
  protected readonly reports = signal<Report[] | null>(null);
  protected readonly error = signal('');

  constructor() {
    void this.load();
  }

  private async load(work?: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work?.();
      this.reports.set(await this.market.reports());
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected settle(report: Report, remove: boolean) {
    void this.load(() => this.market.settle(report, remove));
  }
}
