import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryTabs } from '../library-tabs';
import { Session, errorMessage } from '../api';
import { CardSummary, Cards } from '../cards-api';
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
  imports: [LibraryTabs, RouterLink],
  template: `
    <div class="page">
      <h1>Biblioteca</h1>
      <app-library-tabs current="fichas" />
      <header>
        <p class="hint">Aprende palabras viendo dibujos, en {{ session.languageName(cards.to()).toLowerCase() }}. Elige una familia.</p>
      </header>
      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" placeholder="Buscar: cocina, rodilla, coche…" [value]="query()" (input)="query.set($any($event.target).value)" />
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
            <li>
              <a [routerLink]="['/fichas', card.id]">
                <img [src]="picture(card)" alt="" loading="lazy" width="340" height="221" />
                <span class="card-text">
                  <strong>{{ card.title }}</strong>
                  <span class="hint" [lang]="card.match ? null : cards.to()">{{ card.match || card.translation }}</span>
                  <span class="card-bar" aria-hidden="true"><span [style.width.%]="(card.learned / card.total) * 100"></span></span>
                  <small>{{ card.learned ? card.learned + ' de ' + card.total + ' aprendidas' : card.total + ' palabras' }}</small>
                </span>
              </a>
            </li>
          }
        </ul>
        @if (all.length && !found().length) {
          <p>No hay ninguna ficha con esa búsqueda.</p>
        }
      } @else if (!error()) {
        <p role="status">Cargando…</p>
      }
    </div>
  `,
})
export class CardsPage {
  protected readonly session = inject(Session);
  protected readonly cards = inject(Cards);
  protected readonly groups = GROUPS;
  protected readonly all = signal<CardSummary[] | null>(null);
  protected readonly error = signal('');
  protected readonly query = signal('');
  protected readonly group = signal<string | null>(null);

  /** The fichas with what is searched for in their name or in one of their words, which is then shown. */
  protected readonly found = computed(() => {
    const wanted = plain(this.query().trim());
    return (this.all() ?? [])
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
      this.session.pairSaved();
      untracked(() => this.cards.all().then((all) => this.all.set(all), (error) => this.error.set(errorMessage(error))));
    });
  }

  protected picture = ({ image, thumb }: CardSummary) => `fichas/${image}.svg#svgView(viewBox(${thumb.join(',')}))`;
}
