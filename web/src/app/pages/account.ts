import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AccountTabs } from '../account-tabs';
import { Session, errorMessage } from '../api';
import { ConnectedAssistants } from '../assistants';
import { Look, MODES, THEMES } from '../look';
import { PDF_STYLES, PdfStyle } from '../pdf/styles';
import { loadTelemetry, setUsageOff, usageOff } from '../telemetry';

type Part = 'pdf' | 'look' | 'language' | 'name' | 'goal' | 'reminder' | 'password' | 'delete';

@Component({
  imports: [AccountTabs, ConnectedAssistants, RouterLink],
  styles: `
    .nick { font-size: 1.2rem; overflow-wrap: anywhere; }
    .pdf-choices { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 12px; }
    .pdf-choices button { display: flex; flex-direction: column; gap: 8px; height: auto; padding: 8px; }
    .pdf-choices img { width: 100%; height: auto; border: 1px solid var(--line); border-radius: 6px; }
    .pdf-choices [aria-pressed='true'] { box-shadow: 0 0 0 3px var(--brand); background: var(--soft); color: var(--ink); }
  `,
  template: `
    <div class="page">
      <a class="button go-back phone-only" routerLink="/">Volver al inicio</a>
      <div class="panel stack">
        <h1>Mi cuenta</h1>
        <app-account-tabs current="cuenta" />
      </div>
      @if (session.profile()?.blocked) {
        <p class="callout"><span>Tu cuenta está bloqueada para publicar mientras revisamos la situación. Puedes seguir usando tus frases. Si tienes dudas, <a routerLink="/contacto">escríbenos</a>.</span></p>
      }

      <section class="panel stack" aria-labelledby="profile-title">
        <h2 id="profile-title">Tu perfil</h2>
        <p>{{ session.profile()?.email }}</p>
        <p>Tu idioma: <strong>{{ session.languageName(session.profile()?.baseLanguage ?? '') }}</strong></p>
        <label class="inline">
          <span>Idioma que aprendes por defecto</span>
          <select aria-describedby="default-help" (change)="setDefaultLanguage($event)">
            @for (language of session.targets(); track language.code) {
              <option [value]="language.code" [selected]="session.profile()?.defaultLanguage === language.code">{{ language.name }}</option>
            }
          </select>
        </label>
        <p id="default-help" class="hint">La Biblioteca se abre en este idioma. Allí puedes cambiar a otro cuando quieras.</p>
        <p role="alert" class="error">{{ errorIn('language') }}</p>
        <label class="inline">
          <span>Objetivo diario en {{ session.languageName(session.profile()?.learnLanguage ?? '').toLowerCase() }} (frases y palabras)</span>
          <select (change)="setGoal($event)">
            @for (goal of goals; track goal) {
              <option [value]="goal" [selected]="session.profile()?.dailyGoal === goal">{{ goal }}</option>
            }
          </select>
        </label>
        <p role="alert" class="error">{{ errorIn('goal') }}</p>
        <label class="inline">
          <input type="checkbox" aria-describedby="reminder-help" [checked]="session.profile()?.guideReminder" (change)="setReminder($event)" />
          <span>Avisarme por correo de lo que me toca en la guía de estudio</span>
        </label>
        <p id="reminder-help" class="hint">Como mucho un correo al día, a partir de las 18:00, y solo si queda algo por hacer.</p>
        <p role="alert" class="error">{{ errorIn('reminder') }}</p>
      </section>

      @if (countsUse()) {
        <section class="panel stack" aria-labelledby="usage-title">
          <h2 id="usage-title">Estadísticas de uso</h2>
          <label class="inline">
            <input type="checkbox" aria-describedby="usage-help" [checked]="counted()" (change)="setCounted($event)" />
            <span>Contar lo que hago en la web para mejorarla</span>
          </label>
          <p id="usage-help" class="hint">Qué pantallas y funciones se usan, nunca lo que escribes ni quién eres. Se recuerda en este navegador. Más en <a routerLink="/privacidad">privacidad</a>.</p>
        </section>
      }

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

      <section id="estilo-pdf" class="panel stack" aria-labelledby="pdf-title">
        <h2 id="pdf-title">Estilo de los PDF</h2>
        <p class="hint">Se usa al exportar frases, gramática, fichas y actividades.</p>
        <div class="pdf-choices" role="group" aria-label="Estilo de los PDF">
          @for (style of pdfStyles; track style.id) {
            <button type="button" [attr.aria-pressed]="session.profile()?.pdfStyle === style.id" (click)="setPdfStyle(style.id)">
              <img [src]="'estilos-pdf/' + style.id + '.jpg'" alt="" width="240" height="339" loading="lazy" />
              <strong>{{ style.name }}</strong>
            </button>
          }
        </div>
        <p role="alert" class="error">{{ errorIn('pdf') }}</p>
      </section>

      <section #nickSection class="panel stack" aria-labelledby="nick-title">
        <h2 id="nick-title">Tu nick en el market</h2>
        <p>Es como te ven los demás junto a tus listas publicadas y tus reseñas. Tu correo no se enseña nunca.</p>
        @if (session.profile()?.publicName; as name) {
          @if (!editing()) {
            <div class="row between">
              <strong class="nick">{{ name }}</strong>
              <button type="button" [disabled]="session.profile()?.publicNameLocked" (click)="edit()">Editar</button>
            </div>
          }
        }
        @if (session.profile()?.publicNameLocked) {
          <p class="hint">Ya has publicado con este nick, así que no se puede cambiar.</p>
        } @else if (editing() || !session.profile()?.publicName) {
          <form class="stack" (submit)="check($event)">
            <label class="field">
              <span>Nick</span>
              <input name="name" minlength="2" maxlength="40" required data-ask="Escribe un nick." autocomplete="nickname"
                [value]="session.profile()?.publicName ?? ''" (input)="proposed.set('')" />
            </label>
            @if (!proposed()) {
              <div class="row">
                <button class="start" [disabled]="!!busy()">Comprobar si está libre</button>
                @if (editing()) { <button type="button" class="link" (click)="stopEditing()">Cancelar</button> }
              </div>
            }
          </form>
          @if (proposed()) {
            <div class="callout" role="status"><div class="stack">
              <p><strong>{{ proposed() }}</strong> está libre. Podrás cambiarlo mientras no hayas publicado nada. Después de publicar una lista o una reseña ya no se puede, aunque la despubliques o la borres.</p>
              <div class="row">
                <button type="button" class="primary" [disabled]="!!busy()" (click)="keep()">Guardar este nick</button>
                <button type="button" class="link" (click)="proposed.set('')">Elegir otro</button>
              </div>
</div></div>
          }
        } @else {
          <p class="hint">Puedes cambiarlo mientras no hayas publicado nada.</p>
        }
        <p role="status">{{ renamed() }}</p>
        @if (renamed() && back) { <a class="button start" [routerLink]="back">Volver a lo que estabas haciendo</a> }
        <p role="alert" class="error">{{ errorIn('name') }}</p>
      </section>

      <app-connected-assistants />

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
        <button class="primary" [disabled]="!!busy()">Cambiar la contraseña</button>
      </form>

      <form class="panel stack" (submit)="remove($event)" aria-labelledby="delete-title">
        <h2 id="delete-title">Borrar la cuenta</h2>
        <p>Se borran tu cuenta, todas tus listas de frases, también del market, y tus reseñas. Quien haya añadido una lista tuya conserva su copia. No se puede deshacer.</p>
        <label class="field">
          <span>Escribe tu contraseña para confirmarlo</span>
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <p role="alert" class="error">{{ errorIn('delete') }}</p>
        <button class="danger" [disabled]="!!busy()">Borrar mi cuenta</button>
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
  protected readonly pdfStyles = PDF_STYLES;
  protected readonly goals = [10, 20, 30, 50, 100];
  /** Only when the use is counted at all. */
  protected readonly countsUse = signal(false);
  protected readonly counted = signal(!usageOff());
  private readonly route = inject(ActivatedRoute).snapshot;
  /** Where the person was when asked for a nick, to go back once they have it. */
  protected readonly back: string = this.route.queryParamMap.get('volver') ?? '';
  private readonly nickSection = viewChild.required<ElementRef<HTMLElement>>('nickSection');
  protected readonly editing = signal(false);
  /** The part that is being saved. */
  protected readonly busy = signal<Part | ''>('');
  /** A nick found free, waiting for the person to accept it. */
  protected readonly proposed = signal('');

  protected setCounted(event: Event) {
    const counted = (event.target as HTMLInputElement).checked;
    setUsageOff(!counted);
    this.counted.set(counted);
  }

  constructor() {
    void loadTelemetry().then(({ usage }) => this.countsUse.set(usage));
    afterNextRender(() => {
      if (this.route.fragment === 'nick') this.nickSection().nativeElement.scrollIntoView();
    });
  }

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

  protected async setReminder(event: Event) {
    const box = event.target as HTMLInputElement;
    this.clear();
    try {
      await this.session.setGuideReminder(box.checked);
    } catch (error) {
      box.checked = !box.checked;
      this.fail('reminder', error);
    }
  }

  protected async setDefaultLanguage(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.clear();
    try {
      await this.session.setDefaultLanguage(select.value);
    } catch (error) {
      select.value = this.session.profile()!.defaultLanguage;
      this.fail('language', error);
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

  protected async setPdfStyle(style: PdfStyle) {
    this.clear();
    try {
      await this.session.setPdfStyle(style);
    } catch (error) {
      this.fail('pdf', error);
    }
  }

  private async submit(part: Part, event: Event, work: (data: FormData) => Promise<unknown>) {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(part);
    this.clear();
    this.changed.set('');
    try {
      await work(new FormData(event.target as HTMLFormElement));
    } catch (error) {
      this.fail(part, error);
    } finally {
      this.busy.set('');
    }
  }

  protected edit() {
    this.renamed.set('');
    this.editing.set(true);
  }

  protected stopEditing() {
    this.clear();
    this.proposed.set('');
    this.editing.set(false);
  }

  protected check(event: Event) {
    this.renamed.set('');
    void this.submit('name', event, async (data) => {
      this.proposed.set(await this.session.checkPublicName(String(data.get('name'))));
    });
  }

  protected async keep() {
    if (this.busy()) return;
    this.busy.set('name');
    this.clear();
    try {
      await this.session.setPublicName(this.proposed());
      this.renamed.set('Nick guardado.');
      this.editing.set(false);
    } catch (error) {
      this.fail('name', error);
    } finally {
      this.busy.set('');
    }
    this.proposed.set('');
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
