import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <span class="brand">RepeatAndLearn</span>
      <h1>{{ creating() ? 'Crear cuenta' : 'Entrar' }}</h1>
      <p>Aprende idiomas repitiendo frases en voz alta, con gramática, un cuaderno para tus dudas y vocabulario, y estadísticas de tu progreso.</p>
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
            <span>Mi idioma (el que ya hablas)</span>
            <select name="base">
              @for (language of session.languages(); track language.code) {
                <option [value]="language.code" [selected]="language.code === 'es'">{{ language.name }}</option>
              }
            </select>
          </label>
          <span class="hint">No se puede cambiar después.</span>
        }
        <label class="tick">
          <input name="remember" type="checkbox" />
          <span>Mantener la sesión abierta (usa una <a routerLink="/cookies" target="_blank">cookie</a> durante 30 días)</span>
        </label>
        @if (creating()) {
          <label class="tick">
            <input name="age" type="checkbox" required />
            <span>Tengo 14 años o más</span>
          </label>
          <p class="hint">Al crear la cuenta aceptas las <a routerLink="/condiciones" target="_blank">condiciones de uso</a>. En <a routerLink="/privacidad" target="_blank">privacidad</a> te contamos qué datos guardamos.</p>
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
        { remember: data.has('remember'), ...(this.creating() && { baseLanguage: String(data.get('base')) }) },
      );
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
