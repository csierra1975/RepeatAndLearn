import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEVELS, Market, MarketBook, MarketSort, Session, errorMessage } from './api';
import { levelName } from './book-name';
import { about, phrasesIn, phrasesTime } from './estimate';
import { Stars, oneDecimal } from './stars';

/** The books other people have published, to search and choose. */
@Component({
  selector: 'app-market-list',
  imports: [RouterLink, Stars],
  template: `
    <div class="stack">
      @if (kind() === 'personalizado') {
      <p class="hint">Listas de frases que han publicado otras personas. Añade las que te gusten a las tuyas.</p>
      }
      <div class="filters" role="search">
        <input type="search" maxlength="100" placeholder="Buscar por nombre o descripción" aria-label="Buscar"
          (input)="search($any($event.target).value)" />
        <select aria-label="Nivel" (change)="filter('level', $any($event.target).value)">
          <option value="">Todos los niveles</option>
          @for (level of levels; track level) { <option [value]="level">{{ levelName(level) }}</option> }
        </select>
        <select aria-label="Orden" (change)="filter('sort', $any($event.target).value)">
          <option value="valorados">Mejor valorados</option>
          <option value="recientes">Más recientes</option>
          <option value="usados">Más añadidos</option>
        </select>
      </div>
      <p role="alert" class="error">{{ error() }}</p>
      @if (books(); as list) {
        <ul class="books">
          @for (book of list; track book.id) {
            <li>
              <a class="market-card" [routerLink]="['/market', book.id]" [queryParams]="{ idioma: session.libraryQuery(language()) }">
                <span class="badges"><span class="badge">{{ levelName(book.level) }}</span></span>
                <strong class="book-title">{{ book.title }}</strong>
                <span>{{ book.description }}</span>
                <span class="hint">De {{ book.author }} · {{ book.phraseCount === 1 ? '1 frase' : book.phraseCount + ' frases' }} · {{ time(book) }}{{ languages(book) }}</span>
                <span class="row between market-foot">
                  @if (book.ratings) {
                    <span class="rating"><app-stars [value]="book.average!" /><strong>{{ mark(book.average!) }}</strong><span class="hint">({{ book.ratings }})</span></span>
                  } @else {
                    <span class="hint">Sin valorar todavía</span>
                  }
                  @if (book.own) { <span class="badge">Es tuyo</span> } @else if (book.copyId) { <span class="badge good">Ya lo tienes</span> }
                </span>
              </a>
            </li>
          }
        </ul>
        @if (!list.length) {
          <p class="callout">{{ filtered() ? 'No hay ninguna así. Prueba con otra búsqueda.' : kind() === 'situacion' ? 'Todavía nadie ha publicado una situación en ' + session.languageName(language()).toLowerCase() + '.' : 'Todavía no hay listas publicadas en ' + session.languageName(language()).toLowerCase() + '. Puedes publicar una de las tuyas desde su página.' }}</p>
        }
        @if (more()) { <button type="button" class="start" [disabled]="busy()" (click)="load(true)">Ver más</button> }
      }
    </div>
  `,
})
export class MarketList {
  protected readonly time = (book: MarketBook) => about(phrasesTime(phrasesIn(book, this.language()), book.level));
  /** Lists of phrases, or situations people made. */
  readonly kind = input.required<'personalizado' | 'situacion'>();
  protected readonly session = inject(Session);
  /** Only the lists that have this language. */
  readonly language = input.required<string>();
  private readonly market = inject(Market);
  protected readonly levels = LEVELS;
  protected readonly levelName = levelName;
  protected readonly mark = oneDecimal;
  protected readonly books = signal<MarketBook[] | null>(null);
  protected readonly more = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private filters = { q: '', level: '', sort: 'valorados' as MarketSort };
  private page = 1;
  /** Only the answer to the last question is shown. */
  private asked = 0;
  private typing?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.typing));
    effect(() => {
      this.language();
      this.kind();
      untracked(() => void this.load());
    });
  }

  protected search(q: string) {
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.filter('q', q), 300);
  }

  protected filter(name: 'q' | 'level' | 'sort', value: string) {
    this.filters = { ...this.filters, [name]: value };
    void this.load();
  }

  protected filtered() {
    return !!(this.filters.q || this.filters.level);
  }

  protected async load(next = false) {
    const asked = ++this.asked;
    const page = next ? this.page + 1 : 1;
    this.busy.set(true);
    this.error.set('');
    try {
      const found = await this.market.list({ ...this.filters, kind: this.kind(), language: this.language(), page });
      if (asked !== this.asked) return;
      this.page = page;
      this.books.update((books) => (next ? [...(books ?? []), ...found.books] : found.books));
      this.more.set(found.page < found.pages);
    } catch (error) {
      if (asked === this.asked) this.error.set(errorMessage(error));
    } finally {
      if (asked === this.asked) this.busy.set(false);
    }
  }


  protected languages(book: MarketBook) {
    const names = Object.keys(book.languages)
      .filter((code) => code !== this.session.profile()?.baseLanguage)
      .map((code) => this.session.languageName(code).toLowerCase());
    return names.length ? ` · ${names.join(', ')}` : '';
  }
}
