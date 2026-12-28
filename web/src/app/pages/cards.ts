import { Component, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, ICONS } from '../icon';
import { LibraryAsk } from '../library-ask';
import { LibraryTabs } from '../library-tabs';
import { Session, errorMessage } from '../api';
import { CardSummary, Cards } from '../cards-api';
import { about, fichaTime } from '../estimate';
import { plain } from '../grammar-api';

const GROUPS = [
  { id: 'yo', name: 'Yo y los demás' },
  { id: 'casa', name: 'En casa' },
  { id: 'cole', name: 'El cole' },
  { id: 'comida', name: 'La comida' },
  { id: 'calle', name: 'En la calle' },
  { id: 'naturaleza', name: 'Naturaleza' },
  { id: 'ocio', name: 'Tiempo libre' },
];

/** Every ficha, as a small card with its drawing. */
@Component({
  imports: [Icon, LibraryAsk, LibraryTabs, RouterLink],
  template: `
    <div class="page">
      <section class="panel stack">
      <app-library-tabs current="fichas" [market]="market()" [language]="language()" />
      <header>
        <p class="hint">Aprende palabras viendo dibujos, en {{ session.languageName(language()).toLowerCase() }}. Elige una familia.</p>
      </header>
      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" maxlength="100" placeholder="Buscar: cocina, rodilla, coche…" [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>
      <div class="card-groups" role="group" aria-label="Filtrar por tema">
        <button type="button" class="chip" [attr.aria-pressed]="!group()" (click)="group.set(null)">Todas</button>
        @for (option of groups; track option.id) {
          <button type="button" class="chip" [attr.aria-pressed]="group() === option.id" (click)="group.set(option.id)">{{ option.name }}</button>
        }
      </div>
      <p role="alert" class="error">{{ error() }}</p>

      @if (all(); as all) {
        <ul class="cards">
          @for (card of found(); track card.id) {
            <li [class.takeable]="!market()">
              @if (market()) {
                <div class="offer-card">
                  <img [src]="picture(card)" alt="" loading="lazy" width="340" height="221" />
                  <span class="card-text">
                    <strong>{{ card.title }}</strong>
                    <span class="hint" [lang]="card.match ? null : language()">{{ card.match || card.translation }}</span>
                    <small>{{ card.total }} palabras · {{ time(card) }}</small>
                    @if (card.added) { <span class="in-library">✓ En «Mías»</span> }
                    @else { <button type="button" class="primary" [attr.aria-label]="'Añadir ' + card.title" (click)="add(card)">Añadir</button> }
                  </span>
                </div>
              } @else {
                <a [routerLink]="['/fichas', card.id]" [queryParams]="{ idioma: language() }">
                  <img [src]="picture(card)" alt="" loading="lazy" width="340" height="221" />
                  <span class="card-text">
                    <strong>{{ card.title }}</strong>
                    <span class="hint" [lang]="card.match ? null : language()">{{ card.match || card.translation }}</span>
                    <small>{{ card.total }} palabras · {{ time(card) }} · del market</small>
                  </span>
                </a>
                <button type="button" class="take-out" [attr.aria-label]="'Quitar ' + card.title" (click)="remove(card)"><app-icon [path]="icons.trash" /></button>
              }
            </li>
          }
        </ul>
        @if (!market() && !mine()) {
          <p class="hint">Todavía no tienes fichas. Añade las que quieras desde <a routerLink="/fichas" [queryParams]="{ de: 'market' }" queryParamsHandling="merge">Market</a>.</p>
        } @else if (!found().length) {
          <p>No hay ninguna ficha con esa búsqueda.</p>
        }
      } @else if (!error()) {
        <p role="status">Cargando…</p>
      }
      </section>
      <app-library-ask />
    </div>
  `,
})
export class CardsPage {
  protected readonly session = inject(Session);
  private readonly cards = inject(Cards);
  /** «market» to see all of them, to add. */
  readonly de = input<string>();
  protected readonly market = computed(() => this.de() === 'market');
  /** The language chosen, when it is not the person's usual one. */
  readonly idioma = input<string>();
  protected readonly language = computed(() => this.session.libraryLanguage(this.idioma()));
  private readonly ask = viewChild.required(LibraryAsk);
  protected readonly icons = ICONS;
  protected readonly mine = computed(() => (this.all() ?? []).filter((card) => card.added).length);
  protected readonly groups = GROUPS;
  protected readonly all = signal<CardSummary[] | null>(null);
  protected readonly error = signal('');
  protected readonly query = signal('');
  protected readonly group = signal<string | null>(null);

  /** The fichas with what is searched for in their name or in one of their words, which is then shown. */
  protected readonly found = computed(() => {
    const wanted = plain(this.query().trim());
    return (this.all() ?? [])
      .filter((card) => this.market() || card.added)
      .filter((card) => !this.group() || card.group === this.group())
      .map((card) => {
        const named = plain(`${card.title} ${card.translation}`).includes(wanted);
        const word = named ? undefined : card.words.find((text) => plain(text).includes(wanted));
        return { ...card, named, match: word ? `Tiene «${word}»` : '' };
      })
      .filter((card) => card.named || card.match);
  });

  constructor() {
    effect(() => {
      const language = this.language();
      untracked(() => {
        this.error.set('');
        this.cards.all(this.cards.inLibrary(language)).then(
          // Another language may have been chosen meanwhile.
          (all) => language === this.language() && this.all.set(all),
          (error) => this.error.set(errorMessage(error)),
        );
      });
    });
  }

  protected add(card: CardSummary) {
    this.ask().add(card.title, async () => {
      await this.cards.add(card.id);
      this.mark(card.id, true);
    });
  }

  protected remove(card: CardSummary) {
    this.ask().remove(card.title, async () => {
      await this.cards.remove(card.id);
      this.mark(card.id, false);
    });
  }

  private mark(id: string, added: boolean) {
    this.all.update((all) => all?.map((one) => (one.id === id ? { ...one, added } : one)) ?? null);
  }

  protected time = ({ total }: CardSummary) => about(fichaTime(total));
  protected picture = ({ image, thumb }: CardSummary) => `fichas/${image}.svg#svgView(viewBox(${thumb.join(',')}))`;
}
