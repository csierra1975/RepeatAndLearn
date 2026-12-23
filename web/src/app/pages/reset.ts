import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';

/** Reached from the emailed link, which carries the token after "#". */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <h1>Contraseña nueva</h1>
      @if (done()) {
        <p role="status">Contraseña cambiada. Ya puedes entrar con ella.</p>
        <a class="button primary" routerLink="/entrar">Entrar</a>
      } @else {
        <form class="stack" (submit)="save($event)">
          <label class="field">
            <span>Contraseña nueva, al menos 12 caracteres</span>
            <input name="password" type="password" autocomplete="new-password" minlength="12" required />
          </label>
          <p role="alert" class="error">{{ error() }}</p>
          <button class="primary">Guardar</button>
        </form>
        <a class="link back" routerLink="/olvidada">Pedir otro enlace</a>
      }
    </div>
  `,
})
export class ResetPage {
  private readonly session = inject(Session);
  private readonly token = inject(ActivatedRoute).snapshot.fragment ?? '';
  protected readonly done = signal(false);
  protected readonly error = signal('');

  protected async save(event: Event) {
    event.preventDefault();
    const password = String(new FormData(event.target as HTMLFormElement).get('password'));
    try {
      await this.session.resetPassword(this.token, password);
      // Any open session of this account has been closed by the server.
      this.session.profile.set(null);
      this.done.set(true);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
