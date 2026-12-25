import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AccountTabs } from '../account-tabs';
import { Session, errorMessage } from '../api';
import { Look, MODES, THEMES } from '../look';

type Part = 'look' | 'name' | 'goal' | 'password' | 'delete';

@Component({
  imports: [AccountTabs, RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <h1>Mi cuenta</h1>
      <app-account-tabs current="cuenta" />
      @if (session.profile()?.blocked) {
        <p class="callout">Tu cuenta está bloqueada para publicar mientras revisamos la situación. Puedes seguir usando tus libros. Si tienes dudas, <a routerLink="/contacto">escríbenos</a>.</p>
      }

      <section class="panel stack" aria-labelledby="profile-title">
        <h2 id="profile-title">Tu perfil</h2>
        <p>{{ session.profile()?.email }}</p>
        <p>Tu idioma: <strong>{{ session.languageName(session.profile()?.baseLanguage ?? '') }}</strong></p>
        <label class="inline">
          <span>Objetivo diario en {{ session.languageName(session.profile()?.learnLanguage ?? '').toLowerCase() }} (frases y palabras)</span>
          <select (change)="setGoal($event)">
            @for (goal of goals; track goal) {
              <option [value]="goal" [selected]="session.profile()?.dailyGoal === goal">{{ goal }}</option>
            }
          </select>
        </label>
        <p role="alert" class="error">{{ errorIn('goal') }}</p>
      </section>

      <section class="panel stack" aria-labelledby="look-title">
        <h2 id="look-title">Aspecto</h2>
        <div class="row" role="group" aria-label="Tema">
          @for (theme of themes; track theme.id) {
            <button type="button" class="chip" [attr.aria-pressed]="session.profile()?.theme === theme.id"
              (click)="setLook({ theme: theme.id })">{{ theme.name }}</button>
          }
        </div>
        <div class="row" role="group" aria-label="Color de día o de noche">
          @for (mode of modes; track mode.id) {
            <button type="button" class="chip" [attr.aria-pressed]="session.profile()?.mode === mode.id"
              (click)="setLook({ mode: mode.id })">{{ mode.name }}</button>
          }
        </div>
        <p role="alert" class="error">{{ errorIn('look') }}</p>
      </section>

      <form class="panel stack" (submit)="rename($event)" aria-labelledby="name-title">
        <h2 id="name-title">Tu nombre en el market</h2>
        <label class="field">
          <span>Lo ven los demás junto a tus libros publicados y tus reseñas. Tu correo no se enseña nunca.</span>
          <input name="name" minlength="2" maxlength="40" required autocomplete="nickname" [value]="session.profile()?.publicName ?? ''" />
        </label>
        <p role="status">{{ renamed() }}</p>
        <p role="alert" class="error">{{ errorIn('name') }}</p>
        <button class="start">Guardar el nombre</button>
      </form>

      <form class="panel stack" (submit)="change($event)" aria-labelledby="password-title">
        <h2 id="password-title">Cambiar la contraseña</h2>
        <input type="email" autocomplete="username" [value]="session.profile()?.email" hidden />
        <label class="field">
          <span>Contraseña actual</span>
          <input name="current" type="password" autocomplete="current-password" required />
        </label>
        <label class="field">
          <span>Contraseña nueva, al menos 12 caracteres</span>
          <input name="password" type="password" autocomplete="new-password" minlength="12" required />
        </label>
        <p role="status">{{ changed() }}</p>
        <p role="alert" class="error">{{ errorIn('password') }}</p>
        <button class="primary">Cambiar la contraseña</button>
      </form>

      <form class="panel stack" (submit)="remove($event)" aria-labelledby="delete-title">
        <h2 id="delete-title">Borrar la cuenta</h2>
        <p>Se borran tu cuenta, todos tus libros, también del market, y tus reseñas. Quien haya añadido un libro tuyo conserva su copia. No se puede deshacer.</p>
        <label class="field">
          <span>Escribe tu contraseña para confirmarlo</span>
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <p role="alert" class="error">{{ errorIn('delete') }}</p>
        <button class="danger">Borrar mi cuenta</button>
      </form>
    </div>
  `,
})
export class AccountPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly changed = signal('');
  protected readonly renamed = signal('');
  private readonly problem = signal({ at: '', text: '' });
  protected readonly themes = THEMES;
  protected readonly modes = MODES;
  protected readonly goals = [10, 20, 30, 50, 100];

  protected errorIn(part: Part) {
    return this.problem().at === part ? this.problem().text : '';
  }

  private fail(at: Part, error: unknown) {
    this.problem.set({ at, text: errorMessage(error) });
  }

  private clear() {
    this.problem.set({ at: '', text: '' });
  }

  protected async setGoal(event: Event) {
    this.clear();
    try {
      await this.session.setDailyGoal(Number((event.target as HTMLSelectElement).value));
    } catch (error) {
      this.fail('goal', error);
    }
  }

  protected async setLook(changes: Partial<Look>) {
    this.clear();
    try {
      await this.session.setLook(changes);
    } catch (error) {
      this.fail('look', error);
    }
  }

  private async submit(part: Part, event: Event, work: (data: FormData) => Promise<unknown>) {
    event.preventDefault();
    this.clear();
    this.changed.set('');
    try {
      await work(new FormData(event.target as HTMLFormElement));
    } catch (error) {
      this.fail(part, error);
    }
  }

  protected rename(event: Event) {
    this.renamed.set('');
    void this.submit('name', event, async (data) => {
      await this.session.setPublicName(String(data.get('name')));
      this.renamed.set('Nombre guardado.');
    });
  }

  protected change(event: Event) {
    const form = event.target as HTMLFormElement;
    void this.submit('password', event, async (data) => {
      await this.session.changePassword(String(data.get('current')), String(data.get('password')));
      form.reset();
      this.changed.set('Contraseña cambiada.');
    });
  }

  protected remove(event: Event) {
    void this.submit('delete', event, async (data) => {
      await this.session.deleteAccount(String(data.get('password')));
      await this.router.navigateByUrl('/entrar');
    });
  }
}
