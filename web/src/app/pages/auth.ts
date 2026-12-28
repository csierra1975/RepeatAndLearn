import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { FullNotice } from '../full-notice';

@Component({
  imports: [FullNotice, RouterLink],
  template: `
    <div class="page narrow">
      <span class="brand">RepeatAndLearn</span>
      @if (sentTo(); as email) {
        <h1>Mira tu correo</h1>
        <div role="status">
          <p>Hemos escrito a <strong>{{ email }}</strong>. Abre el enlace del correo antes de 24 horas para terminar de crear la cuenta.</p>
          <p class="hint">Si no lo ves en unos minutos, mira en el correo no deseado o comprueba que la dirección está bien.</p>
        </div>
        <button type="button" class="link back" (click)="sentTo.set('')">Volver</button>
      } @else if (codeToken()) {
        <h1>Escribe el código</h1>
        <p>Como administras, te hemos enviado un código de seis cifras por correo. Sirve durante 10 minutos.</p>
        <form (submit)="enterCode($event)" class="stack">
          <label class="field">
            <span>Código</span>
            <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required data-ask="Escribe el código del correo." />
          </label>
          <p role="alert" class="error">{{ error() }}</p>
          <button class="primary" [disabled]="busy()">Entrar</button>
        </form>
        <button type="button" class="link back" (click)="codeToken.set(''); error.set('')">Volver</button>
      } @else {
        <h1>{{ creating() ? 'Crear cuenta' : 'Entrar' }}</h1>
        @if (back !== '/') { <p class="callout">Entra en tu cuenta para conectar tu asistente.</p> }
        <p>Aprende idiomas repitiendo frases en voz alta, con gramática, un cuaderno para tus dudas y vocabulario, y estadísticas de tu progreso.</p>
        @if (creating() && full()) {
          <app-full-notice />
        } @else {
          <form (submit)="submit($event)" class="stack">
            <label class="field">
              <span>Correo electrónico</span>
              <input name="email" type="email" maxlength="254" autocomplete="username" autocapitalize="none" spellcheck="false" required />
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
                <select name="base" (change)="base.set($any($event.target).value)">
                  @for (language of session.languages(); track language.code) {
                    <option [value]="language.code" [selected]="language.code === base()">{{ language.name }}</option>
                  }
                </select>
              </label>
              <span class="hint">No se puede cambiar después.</span>
              <label class="field">
                <span>Idioma que quiero aprender</span>
                <select name="learn" (change)="learn.set($any($event.target).value)">
                  @for (language of targets(); track language.code) {
                    <option [value]="language.code" [selected]="language.code === learning()">{{ language.name }}</option>
                  }
                </select>
              </label>
              <span class="hint">Podrás cambiarlo en tu cuenta y aprender también otros.</span>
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
        }
        @if (!creating()) {
          <a class="link back" routerLink="/olvidada">He olvidado la contraseña</a>
        }
        <button type="button" class="link back" (click)="swap()">
          {{ creating() ? 'Ya tengo cuenta' : 'Crear una cuenta nueva' }}
        </button>
      }
    </div>
  `,
})
export class AuthPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  /** Only the page to connect an assistant sends people here to come back; any other address is not followed. */
  protected readonly back = (inject(ActivatedRoute).snapshot.queryParamMap.get('volver') ?? '').startsWith('/conectar?')
    ? inject(ActivatedRoute).snapshot.queryParamMap.get('volver')!
    : '/';
  protected readonly creating = signal(false);
  /** No more accounts are admitted. */
  protected readonly full = signal(false);
  protected readonly base = signal('es');
  protected readonly learn = signal('en');
  protected readonly targets = computed(() => this.session.languages().filter(({ code }) => code !== this.base()));
  /** The one chosen, unless it has become one's own. */
  protected readonly learning = computed(() => (this.learn() !== this.base() ? this.learn() : this.base() === 'en' ? 'es' : 'en'));
  /** Where the link to finish creating the account has been sent. */
  protected readonly sentTo = signal('');
  /** Set while the second step of who administers is pending. */
  protected readonly codeToken = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.session.registerOpen().then((open) => this.full.set(!open));
    this.session.loadLanguages().catch((error) => this.error.set(errorMessage(error)));
  }

  protected swap() {
    this.creating.update((value) => !value);
    this.error.set('');
  }

  protected async enterCode(event: Event) {
    event.preventDefault();
    const code = String(new FormData(event.target as HTMLFormElement).get('code'));
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.signInWithCode(this.codeToken(), code);
      await this.router.navigateByUrl(this.back);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async submit(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    this.busy.set(true);
    this.error.set('');
    try {
      const email = String(data.get('email')).trim();
      const password = String(data.get('password'));
      const remember = data.has('remember');
      if (this.creating()) {
        await this.session.register(email, password, { remember, baseLanguage: this.base(), learnLanguage: this.learning() });
        this.sentTo.set(email);
        return;
      }
      const token = await this.session.signIn(email, password, remember);
      if (token) this.codeToken.set(token);
      else await this.router.navigateByUrl(this.back);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
