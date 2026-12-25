import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminBook, AdminUser, Administration, Market, PhraseFilter, Session, errorMessage } from '../api';
import { Reports } from '../reports';

const TABS = [
  { id: 'usuarios', name: 'Usuarios' },
  { id: 'libros', name: 'Libros' },
  { id: 'denuncias', name: 'Denuncias' },
  { id: 'filtro', name: 'Filtro de frases' },
];

/** For administrators: the accounts, the books of the market and what has been reported. */
@Component({
  imports: [Reports, RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" routerLink="/cuenta">Volver a mi cuenta</a>
      <h1>Administración</h1>
      <nav class="tabs" aria-label="Partes de la administración">
        @for (option of tabs; track option.id) {
          <a class="button chip" [class.on]="current() === option.id" [attr.aria-current]="current() === option.id ? 'page' : null"
            routerLink="/admin" [queryParams]="{ ver: option.id === 'usuarios' ? null : option.id }">{{ option.name }}</a>
        }
      </nav>
      @if (current() === 'denuncias') {
        <app-reports />
      } @else if (current() === 'filtro') {
        <p>Las palabrotas y los insultos se bloquean siempre. Este segundo filtro pregunta además a un modelo si cada frase es apropiada, aunque no lleve ninguna mala palabra.</p>
        <p role="alert" class="error">{{ error() }}</p>
        @if (filter(); as state) {
          @if (state.provider) {
            <label class="inline">
              <input type="checkbox" [checked]="state.enabled" [disabled]="busy()" (change)="turn($any($event.target))" />
              <span>Revisar las frases con {{ state.provider }}</span>
            </label>
            <p class="hint">Al activarlo, las frases que se añaden o se corrigen se envían a ese proveedor, y la página de privacidad lo dice.</p>
          } @else {
            <p class="callout">Está desactivado. Para poder activarlo hay que configurar antes un proveedor en el servidor, con la variable MODERATION_PROVIDER.</p>
          }
        }
      } @else {
        <input #search type="search" maxlength="254" [value]="text()" (input)="find(search.value)"
          [attr.aria-label]="current() === 'libros' ? 'Buscar un libro' : 'Buscar una cuenta'"
          [placeholder]="current() === 'libros' ? 'Buscar por título, autor o correo' : 'Buscar por correo o nombre público'" />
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
                  </span>
                  <strong>{{ user.email }}</strong>
                  <span class="hint">{{ user.publicName ?? 'Sin nombre público' }} · {{ user.published === 1 ? '1 libro publicado' : user.published + ' libros publicados' }}</span>
                  @if (asking() === user.id) {
                    <p>Recibirá las denuncias, y podrá bloquear cuentas y ocultar libros.</p>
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
                        <a class="link" routerLink="/admin" [queryParams]="{ ver: 'libros', q: user.email }">Ver sus libros</a>
                      }
                    </div>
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
                    <a class="link" [routerLink]="['/market', book.marketId]">Ver el libro</a>
                    <a class="link" routerLink="/admin" [queryParams]="{ q: book.authorEmail }">Ver su cuenta</a>
                    <button type="button" [class.primary]="!book.removed" [disabled]="busy()" (click)="remove(book, !book.removed)">
                      {{ book.removed ? 'Volver a mostrar' : 'Ocultar del market' }}
                    </button>
                  </div>
                </div>
              </li>
            } @empty {
              @if (!busy()) { <li>No hay ningún libro así.</li> }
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
  protected readonly tabs = TABS.filter((tab) => tab.id !== 'filtro' || inject(Session).profile()?.superadmin);
  protected readonly current = computed(() => (this.tabs.some((tab) => tab.id === this.ver()) ? this.ver()! : 'usuarios'));
  protected readonly text = signal('');
  protected readonly users = signal<AdminUser[]>([]);
  protected readonly books = signal<AdminBook[]>([]);
  protected readonly filter = signal<PhraseFilter | null>(null);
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
    if (tab === 'denuncias') return;
    if (tab === 'filtro') {
      // An answer on its way for another tab no longer counts.
      this.asked++;
      this.busy.set(false);
      this.error.set('');
      try {
        this.filter.set(await this.admin.phraseFilter());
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
      if (tab === 'usuarios') {
        const found = await this.admin.users(this.text(), page);
        if (asked !== this.asked) return;
        this.users.update((users) => (next ? [...users, ...found.users] : found.users));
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

  protected change(user: AdminUser, changes: { admin?: boolean; blocked?: boolean }) {
    void this.act(() => this.admin.change(user.id, changes));
  }

  protected remove(book: AdminBook, remove: boolean) {
    void this.act(() => this.market.settle({ marketId: book.marketId }, remove));
  }
}
