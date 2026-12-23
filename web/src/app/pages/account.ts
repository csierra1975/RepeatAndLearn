import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { Look, MODES, THEMES } from '../look';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <a class="link back" routerLink="/">Volver a los libros</a>
      <h1>Mi cuenta</h1>
      <p>{{ session.profile()?.email }}</p>

      <section class="stack" aria-labelledby="look-title">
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
      </section>

      <section class="stack" aria-labelledby="learnings-title">
        <h2 id="learnings-title">Mis aprendizajes</h2>
        @for (learning of session.learnings(); track learning.id) {
          <div class="row between">
            <span>{{ session.languageName(learning.baseLanguage) }} → {{ session.languageName(learning.targetLanguage) }}</span>
            @if (learning.id === session.profile()?.learningId) {
              <span class="hint">activo</span>
            } @else if (deleting() === learning.id) {
              <div class="row">
                <span>Se borran sus notas, favoritas, vocabulario y progreso.</span>
                <button type="button" (click)="deleting.set(null)">Cancelar</button>
                <button type="button" (click)="deleteLearning(learning.id)">Borrar</button>
              </div>
            } @else {
              <button type="button" class="link" (click)="deleting.set(learning.id)">Borrar</button>
            }
          </div>
        }
      </section>

      <label class="inline">
        <span>Objetivo diario de este aprendizaje (frases y palabras)</span>
        <select (change)="setGoal($event)">
          @for (goal of goals; track goal) {
            <option [value]="goal" [selected]="session.profile()?.dailyGoal === goal">{{ goal }}</option>
          }
        </select>
      </label>

      <form class="stack" (submit)="change($event)" aria-labelledby="password-title">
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
        <button class="primary">Cambiar la contraseña</button>
      </form>

      <form class="stack" (submit)="remove($event)" aria-labelledby="delete-title">
        <h2 id="delete-title">Borrar la cuenta</h2>
        <p>Se borran tu cuenta y todos tus libros. No se puede deshacer.</p>
        <label class="field">
          <span>Escribe tu contraseña para confirmarlo</span>
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <button>Borrar mi cuenta</button>
      </form>
      <p role="alert" class="error">{{ error() }}</p>
    </div>
  `,
})
export class AccountPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly changed = signal('');
  protected readonly error = signal('');
  protected readonly themes = THEMES;
  protected readonly modes = MODES;
  protected readonly goals = [10, 20, 30, 50, 100];
  protected readonly deleting = signal<string | null>(null);

  protected async deleteLearning(id: string) {
    this.error.set('');
    try {
      await this.session.deleteLearning(id);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected async setGoal(event: Event) {
    this.error.set('');
    try {
      await this.session.setDailyGoal(Number((event.target as HTMLSelectElement).value));
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected async setLook(changes: Partial<Look>) {
    this.error.set('');
    try {
      await this.session.setLook(changes);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  private async submit(event: Event, work: (data: FormData) => Promise<unknown>) {
    event.preventDefault();
    this.error.set('');
    this.changed.set('');
    try {
      await work(new FormData(event.target as HTMLFormElement));
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected change(event: Event) {
    const form = event.target as HTMLFormElement;
    void this.submit(event, async (data) => {
      await this.session.changePassword(String(data.get('current')), String(data.get('password')));
      form.reset();
      this.changed.set('Contraseña cambiada.');
    });
  }

  protected remove(event: Event) {
    void this.submit(event, async (data) => {
      await this.session.deleteAccount(String(data.get('password')));
      await this.router.navigateByUrl('/entrar');
    });
  }
}
