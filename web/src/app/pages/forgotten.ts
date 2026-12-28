import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <a class="button go-back" routerLink="/entrar">Volver</a>
      <h1>Recuperar la contraseña</h1>
      @if (sent()) {
        <p role="status">Si hay una cuenta con ese correo, te hemos enviado un enlace. Caduca en una hora.</p>
      } @else {
        <form class="stack" (submit)="send($event)">
          <label class="field">
            <span>Correo electrónico</span>
            <input name="email" type="email" maxlength="254" autocomplete="username" required />
          </label>
          <p role="alert" class="error">{{ error() }}</p>
          <button class="primary" [disabled]="busy()">Enviarme el enlace</button>
        </form>
      }
    </div>
  `,
})
export class ForgottenPage {
  private readonly session = inject(Session);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected async send(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    const email = String(new FormData(event.target as HTMLFormElement).get('email'));
    this.busy.set(true);
    try {
      await this.session.requestPasswordReset(email);
      this.sent.set(true);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
