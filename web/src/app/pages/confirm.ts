import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { FullNotice } from '../full-notice';

/** Reached from the email sent on creating an account, whose link carries the token after "#". */
@Component({
  imports: [FullNotice, RouterLink],
  template: `
    <div class="page narrow">
      <h1>Confirma tu cuenta</h1>
      @if (full()) {
        <app-full-notice />
      } @else {
        <p>Escribe la contraseña que elegiste al crear la cuenta y ya podrás empezar.</p>
        <form class="stack" (submit)="confirm($event)">
          <label class="field">
            <span>Contraseña</span>
            <input name="password" type="password" autocomplete="current-password" required />
          </label>
          <p role="alert" class="error">{{ error() }}</p>
          <button class="primary" [disabled]="busy()">Confirmar y entrar</button>
        </form>
      }
      <a class="link back" routerLink="/entrar">Volver a entrar o crear la cuenta</a>
    </div>
  `,
})
export class ConfirmPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly token = inject(ActivatedRoute).snapshot.fragment ?? '';
  /** No more accounts are admitted. */
  protected readonly full = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.session.registerOpen().then((open) => this.full.set(!open));
  }

  protected async confirm(event: Event) {
    event.preventDefault();
    const password = String(new FormData(event.target as HTMLFormElement).get('password'));
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.confirmAccount(this.token, password);
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
