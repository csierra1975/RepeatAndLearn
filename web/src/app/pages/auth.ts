import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <span class="brand">RepeatAndLearn</span>
      <h1>{{ creating() ? 'Crear cuenta' : 'Entrar' }}</h1>
      <form (submit)="submit($event)" class="stack">
        <label class="field">
          <span>Correo electrónico</span>
          <input name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required />
        </label>
        <label class="field">
          <span>Contraseña</span>
          <input name="password" type="password" required
            [attr.minlength]="creating() ? 12 : null"
            [autocomplete]="creating() ? 'new-password' : 'current-password'"
            [attr.aria-describedby]="creating() ? 'password-help' : null" />
        </label>
        @if (creating()) {
          <span id="password-help" class="hint">Al menos 12 caracteres.</span>
          <label class="field">
            <span>Hablo</span>
            <select name="speak">
              @for (language of session.languages(); track language.code) {
                <option [value]="language.code" [selected]="language.code === 'es'">{{ language.name }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>Quiero aprender</span>
            <select name="learn">
              @for (language of session.languages(); track language.code) {
                <option [value]="language.code" [selected]="language.code === 'en'">{{ language.name }}</option>
              }
            </select>
          </label>
        }
        <p role="alert" class="error">{{ error() }}</p>
        <button class="primary" [disabled]="busy()">{{ creating() ? 'Crear cuenta' : 'Entrar' }}</button>
      </form>
      @if (!creating()) {
        <a class="link back" routerLink="/olvidada">He olvidado la contraseña</a>
      }
      <button type="button" class="link back" (click)="swap()">
        {{ creating() ? 'Ya tengo cuenta' : 'Crear una cuenta nueva' }}
      </button>
    </div>
  `,
})
export class AuthPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.session.loadLanguages().catch((error) => this.error.set(errorMessage(error)));
  }

  protected swap() {
    this.creating.update((value) => !value);
    this.error.set('');
  }

  protected async submit(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.signIn(
        this.creating() ? 'register' : 'login',
        String(data.get('email')),
        String(data.get('password')),
        this.creating() ? { speakLanguage: String(data.get('speak')), learnLanguage: String(data.get('learn')) } : undefined,
      );
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
