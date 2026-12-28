import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountTabs } from '../account-tabs';
import { AdminAction, AdminBook, AdminUser, Administration, Market, OwnQuotas, Paces, PhraseFilter, Session, Settings, errorMessage } from '../api';
import { DevNoticeList } from '../dev-notices';
import { HIGHEST_QUOTA, QUOTA_KINDS, QuotaKind } from '../quotas';
import { Reports } from '../reports';
import { RHYTHMS } from '../rhythm';

const TABS = [
  { id: 'usuarios', name: 'Usuarios' },
  { id: 'libros', name: 'Frases' },
  { id: 'denuncias', name: 'Denuncias' },
  { id: 'avisos', name: 'Avisos' },
  { id: 'configuracion', name: 'Ajustes' },
  { id: 'historial', name: 'Historial' },
];
/** What only the superadministrator sees. */
const SUPERADMIN_TABS = ['historial', 'configuracion'];

const ACTIONS: Record<string, string> = {
  block: 'Bloqueó una cuenta',
  unblock: 'Desbloqueó una cuenta',
  'admin-on': 'Hizo administrador',
  'admin-off': 'Quitó el permiso de administrador',
  'book-hidden': 'Ocultó una lista',
  'book-shown': 'Volvió a mostrar una lista',
  'book-kept': 'Dejó una lista denunciada como estaba',
  'activity-hidden': 'Ocultó una actividad',
  'activity-shown': 'Volvió a mostrar una actividad',
  'activity-kept': 'Dejó una actividad denunciada como estaba',
  'review-hidden': 'Ocultó una reseña',
  'review-shown': 'Volvió a mostrar una reseña',
  'review-kept': 'Dejó una reseña denunciada como estaba',
  'filter-on': 'Activó el filtro de frases',
  'filter-off': 'Desactivó el filtro de frases',
  'assistants-on': 'Permitió conectar asistentes de IA',
  'assistants-off': 'Dejó de permitir los asistentes de IA',
  'max-books': 'Cambió el máximo de listas por persona',
  paces: 'Cambió las velocidades de la práctica',
  'new-account-days': 'Cambió los días de espera de las cuentas nuevas',
  'max-users': 'Cambió el máximo de usuarios',
  quotas: 'Cambió lo que puede crear cada persona',
  'user-quotas': 'Cambió lo que puede crear una cuenta',
};

/** For administrators: the accounts, the books of the market and what has been reported. */
@Component({
  imports: [AccountTabs, DatePipe, DevNoticeList, Reports, RouterLink],
  template: `
    <div class="page">
      <a class="button go-back phone-only" routerLink="/">Volver al inicio</a>
      <div class="panel stack">
        <h1>Mi cuenta</h1>
        <app-account-tabs [current]="setup() ? 'configuracion' : 'admin'" />
      </div>
      <nav class="tabs" [attr.aria-label]="setup() ? 'Partes de la configuración' : 'Partes de la administración'">
        @for (option of shown(); track option.id) {
          <a class="button chip" [class.on]="current() === option.id" [attr.aria-current]="current() === option.id ? 'page' : null"
            routerLink="/admin" [queryParams]="{ ver: option.id === 'usuarios' ? null : option.id }">{{ option.name }}</a>
        }
      </nav>
      @if (current() === 'denuncias') {
        <app-reports />
      } @else if (current() === 'avisos') {
        <app-dev-notice-list />
      } @else if (current() === 'historial') {
        <p role="alert" class="error">{{ error() }}</p>
        <ul class="entries">
          @for (entry of history(); track entry.id) {
            <li>
              <div class="stack grow">
                <strong>{{ actions[entry.action] ?? entry.action }}{{ entry.detail ? ': ' + entry.detail : '' }}</strong>
                @if (entry.target) { <span>{{ entry.target }}</span> }
                <span class="hint">{{ entry.at | date: 'd/M/yyyy, H:mm' }} · {{ entry.actor ?? 'Cuenta borrada' }}</span>
              </div>
            </li>
          } @empty {
            @if (!busy()) { <li>Todavía no hay nada anotado.</li> }
          }
        </ul>
        @if (more()) { <button type="button" class="start" [disabled]="busy()" (click)="load(true)">Ver más</button> }
      } @else if (current() === 'configuracion') {
        <p role="alert" class="error">{{ error() }}</p>
        <section class="panel stack" aria-labelledby="books-title">
          <h2 id="books-title">Límites</h2>
          @if (settings(); as current) {
            <form class="stack" (submit)="saveSettings($event)">
              <fieldset class="stack">
                <legend>Usuarios de la aplicación</legend>
                <label class="inline">
                  <input type="checkbox" [checked]="limitUsers()" (change)="limitUsers.set($any($event.target).checked); saved.set(false)" />
                  <span>Limitar el número de usuarios</span>
                </label>
                @if (limitUsers()) {
                  <label class="field">
                    <span>Máximo de usuarios (hasta 4 cifras)</span>
                    <input name="users" class="figures" type="text" inputmode="numeric" autocomplete="off" required data-ask="Escribe un número entre 1 y 9999."
                      [value]="current.maxUsers" (input)="onlyFigures($any($event.target)); saved.set(false)" />
                  </label>
                }
                <p class="hint">Ahora hay {{ userCount() }} {{ userCount() === 1 ? 'usuario' : 'usuarios' }}. {{ limitUsers()
                  ? 'Al llegar al máximo no se pueden crear más cuentas y se pide que contacten con nosotros. Las que ya existen se conservan.'
                  : 'Sin límite, cualquiera puede crear una cuenta.' }}</p>
              </fieldset>
              <fieldset class="stack">
                <legend>Lo que puede crear cada persona</legend>
                @for (kind of kinds; track kind.id) {
                  <label class="field">
                    <span>{{ kind.name }}</span>
                    <input [name]="'quota-' + kind.id" type="number" inputmode="numeric" min="0" [max]="highest[kind.id]" required
                      [value]="current.quotas[kind.id]" (input)="saved.set(false)" />
                  </label>
                }
              </fieldset>
              <p class="hint">No cuenta lo que se añade del market. A una cuenta concreta le puedes poner otros números en «Usuarios».</p>
              <label class="field">
                <span>Máximo de listas de frases que puede tener una persona, contando las que añade del market</span>
                <input name="max" type="number" inputmode="numeric" min="1" max="1000" required [value]="current.maxBooks" (input)="saved.set(false)" />
              </label>
              <p class="hint">Si alguien ya tiene más, los conserva, pero no puede añadir otros.</p>
              <label class="field">
                <span>Días que debe tener una cuenta para publicar o valorar en el market</span>
                <input name="days" type="number" inputmode="numeric" min="0" max="90" required [value]="current.newAccountDays" (input)="saved.set(false)" />
              </label>
              <p class="hint">Con 0 no hay espera. Con uno o más días, crear otra cuenta para saltarse un bloqueo cuesta más.</p>
              <button class="primary start" [disabled]="busy()">Guardar</button>
              <p role="status">{{ saved() ? 'Guardado.' : '' }}</p>
            </form>
          }
        </section>
        <section class="panel stack" aria-labelledby="paces-title">
          <h2 id="paces-title">Velocidad al practicar</h2>
          @if (settings(); as current) {
            <form class="stack" (submit)="savePaces($event, current)">
              @for (group of paces; track group.name) {
                <fieldset class="stack">
                  <legend>{{ group.name }}</legend>
                  @for (pace of group.fields; track pace.id) {
                    <label class="field">
                      <span>{{ pace.name }}</span>
                      <input [name]="pace.id" type="number" inputmode="decimal" min="0" max="20" step="0.1" required
                        [value]="current.paces[pace.id]" (input)="savedPaces.set(false)" />
                    </label>
                  }
                </fieldset>
              }
              <p class="hint">Valen para todas las personas, al practicar y en el tiempo aproximado de cada lista. A quien tenga la app abierta le llegan la próxima vez que la abra. En «Personalizado», los segundos para pensar los elige cada persona.</p>
              <button class="primary start" [disabled]="busy()">Guardar</button>
              <p role="status">{{ savedPaces() ? 'Guardado.' : '' }}</p>
            </form>
          }
        </section>
        <section class="panel stack" aria-labelledby="assistants-title">
          <h2 id="assistants-title">Asistentes de IA</h2>
          <p>Cada persona puede conectar su propio asistente, como Claude, para que lea lo suyo y cree listas de frases, actividades, palabras y notas. No puede cambiar, borrar ni publicar nada.</p>
          @if (settings(); as current) {
            <label class="inline">
              <input type="checkbox" [checked]="current.assistants" [disabled]="busy()" (change)="allowAssistants($any($event.target), current)" />
              <span>Permitir que se conecten asistentes</span>
            </label>
            <p class="hint">Al quitarlo, los que ya están conectados dejan de funcionar hasta que lo vuelvas a permitir.</p>
          }
        </section>
        <section class="panel stack" aria-labelledby="filter-title">
        <h2 id="filter-title">Filtro de frases</h2>
        <p>Las palabrotas y los insultos se bloquean siempre. Este segundo filtro pregunta además a un modelo si cada frase es apropiada, aunque no lleve ninguna mala palabra.</p>
        @if (filter(); as state) {
          @if (state.provider) {
            <label class="inline">
              <input type="checkbox" [checked]="state.enabled" [disabled]="busy()" (change)="turn($any($event.target))" />
              <span>Revisar las frases con {{ state.provider }}</span>
            </label>
            <p class="hint">Al activarlo, las frases que se añaden o se corrigen, y lo que se publica en el market, se envían a ese proveedor, y la página de privacidad lo dice.</p>
          } @else {
            <p class="callout">Está desactivado. Para poder activarlo hay que configurar antes un proveedor en el servidor, con la variable MODERATION_PROVIDER.</p>
          }
        }
        </section>
      } @else {
        <input #search type="search" maxlength="254" [value]="text()" (input)="find(search.value)"
          [attr.aria-label]="current() === 'libros' ? 'Buscar una lista' : 'Buscar una cuenta'"
          [placeholder]="current() === 'libros' ? 'Buscar por título, autor o correo' : 'Buscar por correo o nick'" />
        <p role="alert" class="error">{{ error() }}</p>
        <ul class="entries">
          @if (current() === 'usuarios') {
            @for (user of users(); track user.id) {
              <li>
                <div class="stack grow">
                  <span class="badges">
                    @if (user.own) { <span class="badge">Tú</span> }
                    @if (user.superadmin) { <span class="badge good">Superadministrador</span> }
                    @else if (user.admin) { <span class="badge good">Administrador</span> }
                    @if (user.blocked) { <span class="badge warn">Bloqueado</span> }
                    @if (session.profile()?.superadmin && ownQuotas(user)) { <span class="badge">Límites propios</span> }
                  </span>
                  <strong>{{ user.email }}</strong>
                  <span class="hint">{{ user.publicName ?? 'Sin nick' }} · {{ user.published === 1 ? '1 lista publicada' : user.published + ' listas publicadas' }}</span>
                  @if (asking() === user.id) {
                    <p>Recibirá las denuncias, y podrá bloquear cuentas y ocultar listas.</p>
                    <div class="row">
                      <button type="button" class="primary" [disabled]="busy()" (click)="change(user, { admin: true })">Sí, hacer administrador</button>
                      <button type="button" (click)="asking.set('')">Cancelar</button>
                    </div>
                  } @else if (!user.own && !user.superadmin) {
                    <div class="row">
                      @if (!user.admin) {
                        <button type="button" [disabled]="busy()" (click)="change(user, { blocked: !user.blocked })">
                          {{ user.blocked ? 'Desbloquear' : 'Bloquear' }}
                        </button>
                        @if (session.profile()?.superadmin) {
                          <button type="button" class="link" (click)="asking.set(user.id)">Hacer administrador</button>
                        }
                      } @else if (session.profile()?.superadmin) {
                        <button type="button" [disabled]="busy()" (click)="change(user, { admin: false })">Quitar administrador</button>
                      }
                      @if (user.published) {
                        <a class="link" routerLink="/admin" [queryParams]="{ ver: 'libros', q: user.email }">Ver sus listas</a>
                      }
                    </div>
                  }
                  @if (session.profile()?.superadmin) {
                    @if (limiting() === user.id) {
                      <form class="stack" (submit)="saveQuotas($event, user)">
                        @for (kind of kinds; track kind.id) {
                          <label class="field">
                            <span>{{ kind.name }} (general: {{ general()?.[kind.id] }})</span>
                            <input [name]="kind.id" type="number" inputmode="numeric" min="0" [max]="highest[kind.id]"
                              [value]="user.quotas[kind.id] ?? ''" />
                          </label>
                        }
                        <p class="hint">Deja vacío lo que deba seguir el número general.</p>
                        <div class="row">
                          <button class="primary" [disabled]="busy()">Guardar límites</button>
                          <button type="button" (click)="limiting.set('')">Cancelar</button>
                        </div>
                      </form>
                    } @else {
                      <div class="row">
                        <button type="button" class="link" [attr.aria-label]="'Límites de ' + user.email" (click)="limiting.set(user.id)">Límites</button>
                      </div>
                    }
                  }
                </div>
              </li>
            } @empty {
              @if (!busy()) { <li>No hay ninguna cuenta así.</li> }
            }
          } @else {
            @for (book of books(); track book.marketId) {
              <li>
                <div class="stack grow">
                  <span class="badges">
                    @if (book.removed) { <span class="badge warn">Oculto</span> }
                    @else if (book.published) { <span class="badge good">Publicado</span> }
                    @else { <span class="badge">Despublicado por su autor</span> }
                  </span>
                  <strong>{{ book.title }} · {{ book.author }}</strong>
                  <p>{{ book.description }}</p>
                  <span class="hint">{{ book.phraseCount === 1 ? '1 frase' : book.phraseCount + ' frases' }} · {{ book.authorEmail }}</span>
                  <div class="row">
                    <a class="link" [routerLink]="['/market', book.marketId]">Ver la lista</a>
                    <a class="link" routerLink="/admin" [queryParams]="{ q: book.authorEmail }">Ver su cuenta</a>
                    @if (book.own && !session.profile()?.superadmin) {
                      <span class="hint">Es tuyo: lo tiene que decidir otra persona.</span>
                    } @else {
                      <button type="button" [class.primary]="!book.removed" [disabled]="busy()" (click)="remove(book, !book.removed)">
                        {{ book.removed ? 'Volver a mostrar' : 'Ocultar del market' }}
                      </button>
                    }
                  </div>
                </div>
              </li>
            } @empty {
              @if (!busy()) { <li>No hay ninguna lista así.</li> }
            }
          }
        </ul>
        @if (more()) { <button type="button" class="start" [disabled]="busy()" (click)="load(true)">Ver más</button> }
      }
    </div>
  `,
})
export class AdminPage {
  protected readonly session = inject(Session);
  private readonly admin = inject(Administration);
  private readonly market = inject(Market);
  /** The tab and the search, from the address. */
  readonly ver = input<string>();
  readonly q = input<string>();
  /** Setting up the app is only for the superadministrator. */
  protected readonly tabs = TABS.filter((tab) => !SUPERADMIN_TABS.includes(tab.id) || inject(Session).profile()?.superadmin);
  protected readonly current = computed(() => (this.tabs.some((tab) => tab.id === this.ver()) ? this.ver()! : 'usuarios'));
  /** The history and the settings hang from their own tab of «Mi cuenta». */
  protected readonly setup = computed(() => SUPERADMIN_TABS.includes(this.current()));
  protected readonly shown = computed(() => this.tabs.filter((tab) => SUPERADMIN_TABS.includes(tab.id) === this.setup()));
  protected readonly text = signal('');
  protected readonly users = signal<AdminUser[]>([]);
  protected readonly books = signal<AdminBook[]>([]);
  protected readonly filter = signal<PhraseFilter | null>(null);
  protected readonly history = signal<AdminAction[]>([]);
  protected readonly settings = signal<Settings | null>(null);
  protected readonly savedPaces = signal(false);
  protected readonly paces: { name: string; fields: { id: keyof Paces; name: string }[] }[] = [
    { name: 'Segundos para pensar', fields: RHYTHMS.flatMap(({ id, name }) => (id === 'personalizado' ? [] : [{ id, name }])) },
    { name: 'Segundos de silencio, a cualquier velocidad', fields: [{ id: 'calm', name: 'Antes de la respuesta' }, { id: 'rest', name: 'Entre una frase y la siguiente' }] },
  ];
  protected readonly userCount = signal(0);
  /** The box of the form, before it is saved. */
  protected readonly limitUsers = signal(true);
  protected readonly saved = signal(false);
  protected readonly actions = ACTIONS;
  protected readonly kinds = QUOTA_KINDS;
  protected readonly highest = HIGHEST_QUOTA;
  /** The general numbers, to say them beside the ones of an account. */
  protected readonly general = signal<Record<QuotaKind, number> | null>(null);
  /** The account whose numbers are being changed. */
  protected readonly limiting = signal('');
  protected readonly more = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** The account about to be made an administrator. */
  protected readonly asking = signal('');
  private page = 1;
  /** Only the answer to the last question is shown. */
  private asked = 0;

  constructor() {
    this.session.course.set(null);
    effect(() => {
      this.current();
      const q = this.q() ?? '';
      untracked(() => {
        this.text.set(q);
        this.asking.set('');
        this.limiting.set('');
        void this.load();
      });
    });
  }

  protected find(text: string) {
    this.text.set(text);
    void this.load();
  }

  protected async load(next = false) {
    const tab = this.current();
    if (tab === 'denuncias' || tab === 'avisos') return;
    if (tab === 'configuracion') {
      // An answer on its way for another tab no longer counts.
      this.asked++;
      this.busy.set(false);
      this.error.set('');
      this.saved.set(false);
      this.savedPaces.set(false);
      try {
        const [filter, { userCount, ...settings }] = await Promise.all([this.admin.phraseFilter(), this.admin.settings()]);
        this.filter.set(filter);
        this.settings.set(settings);
        this.userCount.set(userCount);
        this.limitUsers.set(settings.limitUsers);
      } catch (error) {
        this.error.set(errorMessage(error));
      }
      return;
    }
    const asked = ++this.asked;
    const page = next ? this.page + 1 : 1;
    this.busy.set(true);
    this.error.set('');
    try {
      if (tab === 'historial') {
        const found = await this.admin.history(page);
        if (asked !== this.asked) return;
        this.history.update((history) => (next ? [...history, ...found.actions] : found.actions));
        this.more.set(found.more);
      } else if (tab === 'usuarios') {
        const found = await this.admin.users(this.text(), page);
        if (asked !== this.asked) return;
        this.users.update((users) => (next ? [...users, ...found.users] : found.users));
        this.general.set(found.general);
        this.more.set(found.more);
      } else {
        const found = await this.admin.books(this.text(), page);
        if (asked !== this.asked) return;
        this.books.update((books) => (next ? [...books, ...found.books] : found.books));
        this.more.set(found.more);
      }
      this.page = page;
    } catch (error) {
      if (asked === this.asked) this.error.set(errorMessage(error));
    } finally {
      if (asked === this.asked) this.busy.set(false);
    }
  }

  private async act(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await work();
      this.asking.set('');
      await this.load();
    } catch (error) {
      this.error.set(errorMessage(error));
      this.busy.set(false);
    }
  }

  protected turn(box: HTMLInputElement) {
    const on = box.checked;
    void this.act(async () => {
      try {
        await this.admin.turnPhraseFilter(on);
      } catch (error) {
        box.checked = !on;
        throw error;
      }
    });
  }

  protected allowAssistants(box: HTMLInputElement, current: Settings) {
    const assistants = box.checked;
    void this.act(async () => {
      try {
        await this.admin.saveSettings({ ...current, assistants });
      } catch (error) {
        box.checked = !assistants;
        throw error;
      }
    });
  }

  /** Leaves in the field up to four figures, whatever is typed or pasted. */
  protected onlyFigures(field: HTMLInputElement) {
    const figures = field.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 4);
    if (figures !== field.value) field.value = figures;
  }

  protected async saveSettings(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const quotas = Object.fromEntries(QUOTA_KINDS.map(({ id }) => [id, Number(data.get(`quota-${id}`))])) as Settings['quotas'];
    const current = this.settings()!;
    const limitUsers = this.limitUsers();
    const settings: Settings = {
      limitUsers,
      // Without a limit there is no field, and the number stays as it was.
      maxUsers: limitUsers ? Number(data.get('users')) : current.maxUsers,
      quotas,
      maxBooks: Number(data.get('max')),
      newAccountDays: Number(data.get('days')),
      assistants: current.assistants,
      paces: current.paces,
    };
    this.busy.set(true);
    this.error.set('');
    try {
      await this.admin.saveSettings(settings);
      this.settings.set(settings);
      this.saved.set(true);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async savePaces(event: Event, current: Settings) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const paces = Object.fromEntries(this.paces.flatMap(({ fields }) => fields).map(({ id }) => [id, Number(data.get(id))])) as Paces;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.admin.saveSettings({ ...current, paces });
      this.settings.set({ ...current, paces });
      this.session.profile.update((profile) => profile && { ...profile, paces });
      this.savedPaces.set(true);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected ownQuotas(user: AdminUser) {
    return Object.values(user.quotas).some((value) => value !== null);
  }

  protected saveQuotas(event: Event, user: AdminUser) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const quotas = Object.fromEntries(
      QUOTA_KINDS.map(({ id }) => [id, data.get(id) === '' ? null : Number(data.get(id))]),
    ) as OwnQuotas;
    void this.act(async () => {
      await this.admin.setQuotas(user.id, quotas);
      this.limiting.set('');
    });
  }

  protected change(user: AdminUser, changes: { admin?: boolean; blocked?: boolean }) {
    void this.act(() => this.admin.change(user.id, changes));
  }

  protected remove(book: AdminBook, remove: boolean) {
    void this.act(() => this.market.settle({ marketId: book.marketId }, remove));
  }
}
