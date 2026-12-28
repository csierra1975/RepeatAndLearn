import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivityList } from '../activity-list';
import { Book, Books, Session, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';
import { about, phrasesIn, phrasesTime } from '../estimate';
import { Icon, ICONS } from '../icon';
import { LibraryAsk } from '../library-ask';
import { LibraryTabs } from '../library-tabs';
import { MarketList } from '../market-list';
import { QuotaKind, injectQuotas } from '../quotas';

/** `ver` of the address for each part shown here; the fichas have their own page. */
const TABS = ['mios', 'market', 'situaciones', 'actividades'];

/** The library: the person's lists of phrases and those of the market, the situations and the activities. */
@Component({
  imports: [ActivityList, Icon, LibraryAsk, LibraryTabs, MarketList, RouterLink],
  template: `
    <div class="page">
      <section class="panel stack">
      <app-library-tabs [current]="current() === 'mios' || current() === 'market' ? 'frases' : current()" [market]="market()" [language]="language()" />
      @if (!market()) {
        @if (current() === 'actividades' && quotas.room('activities')) { <a class="button primary start" routerLink="/actividades/nueva">Crear una actividad</a> }
        @else if (current() === 'mios' && quotas.room('lists')) { <a class="button primary start" routerLink="/libros/nuevo">Crear una lista de frases</a> }
        @else if (current() === 'situaciones' && quotas.room('situations')) { <a class="button primary start" routerLink="/libros/nuevo" [queryParams]="{ tipo: 'situacion' }" queryParamsHandling="merge">Crear una situación</a> }
        @if (quotas.full(kind()); as full) { <p class="callout">{{ full }}</p> }
      }
      <p role="alert" class="error">{{ error() }}</p>
      @if (current() === 'market') {
        <app-market-list kind="personalizado" [language]="language()" />
      } @else if (current() === 'actividades') {
        <app-activity-list [market]="market()" [language]="language()" />
      } @else if (current() === 'situaciones') {
        @if (situations(); as all) {
          @if (!market() && !shownSituations().length && !ownSituations().length && !untranslated().length) {
            <p class="hint">Todavía no tienes situaciones. Crea la tuya o añade las que quieras desde <a routerLink="/libros" [queryParams]="{ ver: 'situaciones', de: 'market' }" queryParamsHandling="merge">Market</a>.</p>
          }
          <ul class="books">
            @if (!market()) {
              @for (book of ownSituations(); track book.id) {
                <li>
                  <a class="progress-card" [class.draft]="!book.closed" [routerLink]="['/libros', book.id, book.closed && !book.hasUpdate ? 'elegir' : 'editar']" [queryParams]="{ idioma: language() }">
                    <span class="badges"><span class="badge">{{ book.closed ? levelName(book.level) : 'borrador' }}</span>
                      @if (book.copied) { <span class="badge">del market</span> }
                      @if (book.published && !book.copied) { <span class="badge good">Publicada</span> }
                      @if (book.hasUpdate) { <span class="badge warn">Hay cambios</span> }</span>
                    <strong class="book-title">{{ book.title }}</strong>
                    @if (book.description) { <span class="hint">{{ book.description }}</span> }
                    <span>{{ summary(book) }}</span>
                  </a>
                </li>
              }
            }
            @for (book of shownSituations(); track book.id) {
              <li [class.takeable]="!market()">
                @if (market()) {
                  <div class="progress-card">
                    <span class="badges"><span class="badge">{{ levelName(book.level) }}</span></span>
                    <strong class="book-title">{{ book.title }}</strong>
                    <span>{{ book.phraseCount }} frases · {{ time(book) }}</span>
                    @if (book.added) { <span class="in-library">✓ En «Mías»</span> }
                    @else { <button type="button" class="primary start" [attr.aria-label]="'Añadir ' + book.title" (click)="add(book)">Añadir</button> }
                  </div>
                } @else {
                  <a class="progress-card" [routerLink]="['/libros', book.id, 'elegir']" [queryParams]="{ idioma: language() }">
                    <span class="badges"><span class="badge">{{ levelName(book.level) }}</span> <span class="badge">del market</span></span>
                    <strong class="book-title">{{ book.title }}</strong>
                    <span>{{ book.phraseCount }} frases · {{ time(book) }}</span>
                  </a>
                  <button type="button" class="take-out" [attr.aria-label]="'Quitar ' + book.title" (click)="remove(book)"><app-icon [path]="icons.trash" /></button>
                }
              </li>
            }
          </ul>
          @if (market()) {
            <section class="stack" aria-labelledby="people-title">
              <h2 id="people-title">De otras personas</h2>
              <app-market-list kind="situacion" [language]="language()" />
            </section>
          }
        }
      } @else if (books(); as mine) {
        @if (!own().length && !copies().length && !untranslated().length) {
          <p class="hint">Crea tu primera lista con las frases que quieras aprender, una a una o desde un fichero, o añade una del market.</p>
        }
        @if (own().length) {
          <section class="stack" aria-labelledby="own-title">
            <h2 id="own-title">Creadas por mí</h2>
            @for (group of collections(); track group.name) {
              @if (collections().length > 1) { <h3>{{ group.name }}</h3> }
              <ul class="books">
                @for (book of group.books; track book.id) {
                  <li>
                    <a class="progress-card" [class.draft]="!book.closed" [routerLink]="['/libros', book.id, book.closed ? 'elegir' : 'editar']" [queryParams]="{ idioma: language() }">
                      <span class="badges"><span class="badge">{{ book.closed ? levelName(book.level) : 'borrador' }}</span>
                        @if (book.published) { <span class="badge good">Publicada</span> }</span>
                      <strong class="book-title">{{ name(book) }}</strong>
                      @if (book.description) { <span class="hint">{{ book.description }}</span> }
                      <span>{{ summary(book) }}</span>
                    </a>
                  </li>
                }
              </ul>
            }
          </section>
        }
        @if (copies().length) {
          <section class="stack" aria-labelledby="copies-title">
            <h2 id="copies-title">Añadidas del market</h2>
            <ul class="books">
              @for (book of copies(); track book.id) {
                <li>
                  <a class="progress-card" [routerLink]="['/libros', book.id, book.hasUpdate ? 'editar' : 'elegir']" [queryParams]="{ idioma: language() }">
                    <span class="badges"><span class="badge">{{ levelName(book.level) }}</span>
                      @if (book.hasUpdate) { <span class="badge warn">Hay cambios</span> }</span>
                    <strong class="book-title">{{ name(book) }}</strong>
                    <span>@if (book.author) { De {{ book.author }} · }{{ summary(book) }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      }
      @if (!market() && untranslated().length) {
        <button type="button" class="link" [attr.aria-expanded]="showAll()" (click)="showAll.set(!showAll())">
          {{ showAll() ? 'Ocultar' : 'Ver' }} las no traducidas al {{ session.languageName(language()).toLowerCase() }} ({{ untranslated().length }})
        </button>
      }
      </section>
      <app-library-ask />
    </div>
  `,
})
export class BooksPage {
  protected readonly session = inject(Session);
  protected readonly quotas = injectQuotas();
  /** Which tab, from the address. */
  readonly ver = input<string>();
  protected readonly current = computed(() => (TABS.includes(this.ver() ?? '') ? this.ver()! : 'mios'));
  /** What is created in the tab being shown. */
  protected readonly kind = computed<QuotaKind>(() => (this.current() === 'actividades' ? 'activities' : this.current() === 'situaciones' ? 'situations' : 'lists'));
  /** The language chosen, when it is not the person's usual one. */
  readonly idioma = input<string>();
  protected readonly language = computed(() => this.session.libraryLanguage(this.idioma()));
  /** «market» to see the market of situations or activities; phrases use `ver`. */
  readonly de = input<string>();
  protected readonly market = computed(() => this.current() === 'market' || (this.current() !== 'mios' && this.de() === 'market'));
  private readonly api = inject(Books);
  private readonly ask = viewChild.required(LibraryAsk);
  protected readonly icons = ICONS;
  protected readonly books = signal<Book[] | null>(null);
  protected readonly situations = signal<Book[] | null>(null);
  protected readonly shownSituations = computed(() => (this.situations() ?? []).filter((book) => this.market() || book.added));
  protected readonly error = signal('');
  protected readonly name = bookName;
  protected readonly levelName = levelName;
  /** Asked to see the lists that have nothing in the language chosen too, to open and translate them. */
  protected readonly showAll = signal(false);
  private readonly mine = computed(() => (this.books() ?? []).filter((book) => this.showAll() || this.inLanguage(book)));
  protected readonly own = computed(() => this.mine().filter((book) => !book.copied && !book.asSituation));
  protected readonly copies = computed(() => this.mine().filter((book) => book.copied && !book.asSituation));
  protected readonly ownSituations = computed(() => this.mine().filter((book) => book.asSituation));
  /** Those of this tab that are left out. */
  protected readonly untranslated = computed(() => {
    const current = this.current();
    if (current !== 'mios' && current !== 'situaciones') return [];
    return (this.books() ?? []).filter((book) => book.asSituation === (current === 'situaciones') && !this.inLanguage(book));
  });
  /** The server sends books ordered by collection and number, so grouping keeps that order. */
  protected readonly collections = computed(() => {
    const groups = new Map<string, Book[]>();
    for (const book of this.own()) groups.set(book.collection, [...(groups.get(book.collection) ?? []), book]);
    return [...groups].map(([name, books]) => ({ name, books }));
  });

  constructor() {
    this.session.course.set(null);
    Promise.all([this.api.list(), this.api.situations()]).then(
      ([mine, situations]) => {
        this.books.set(mine);
        this.situations.set(situations);
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  protected add(book: Book) {
    this.ask().add(book.title, async () => {
      await this.api.addSituation(book.id);
      this.mark(book, true);
    });
  }

  protected remove(book: Book) {
    this.ask().remove(book.title, async () => {
      await this.api.removeSituation(book.id);
      this.mark(book, false);
    });
  }

  private mark({ id }: Book, added: boolean) {
    this.situations.update((all) => all?.map((one) => (one.id === id ? { ...one, added } : one)) ?? null);
  }

  /** Whether something of it is written in the language chosen. One still empty is being made. */
  private inLanguage({ baseLanguage, languages, phraseCount }: Book) {
    const chosen = this.language();
    return !phraseCount || chosen === baseLanguage || !!languages[chosen];
  }

  protected time(book: Book) {
    return about(phrasesTime(phrasesIn(book, this.language()), book.level));
  }

  protected summary(book: Book) {
    const phrases = book.phraseCount === 1 ? '1 frase' : `${book.phraseCount} frases`;
    const languages = Object.keys(book.languages)
      .filter((code) => code !== book.baseLanguage)
      .map((code) => this.session.languageName(code).toLowerCase())
      .join(', ');
    const chosen = this.language();
    const lacks = book.phraseCount && chosen !== book.baseLanguage && !book.languages[chosen];
    return [phrases, this.time(book), languages, lacks && `sin traducir al ${this.session.languageName(chosen).toLowerCase()}`].filter(Boolean).join(' · ');
  }
}
