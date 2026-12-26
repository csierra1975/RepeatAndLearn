import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

const TABS = [
  { id: 'frases', name: 'Frases', link: '/libros', ver: null },
  { id: 'situaciones', name: 'Situaciones', link: '/libros', ver: 'situaciones' },
  { id: 'actividades', name: 'Actividades', link: '/libros', ver: 'actividades' },
  { id: 'fichas', name: 'Fichas', link: '/fichas', ver: null },
];

/** The top of the library: the four kinds of things it holds and whose they are. */
@Component({
  selector: 'app-library-tabs',
  imports: [RouterLink],
  template: `
    <div class="row between library-head">
      <h1>Biblioteca</h1>
      <nav class="tabs owners" aria-label="De quién son">
        @if (current() === 'frases') {
          <a class="button chip" [class.on]="!market()" [attr.aria-current]="market() ? null : 'page'" routerLink="/libros">Mías</a>
          <a class="button chip" [class.on]="market()" [attr.aria-current]="market() ? 'page' : null" routerLink="/libros"
            [queryParams]="{ ver: 'market' }">Market</a>
        } @else {
          <!-- Only lists of phrases have a market so far: here the choice does not change what is shown yet. -->
          <button type="button" class="chip" [class.on]="!other()" [attr.aria-pressed]="!other()" (click)="other.set(false)">Mías</button>
          <button type="button" class="chip" [class.on]="other()" [attr.aria-pressed]="other()" (click)="other.set(true)">Market</button>
        }
      </nav>
    </div>
    <nav class="tabs library-tabs" aria-label="Partes de la biblioteca">
      @for (tab of tabs; track tab.id) {
        <a class="button chip" [class.on]="current() === tab.id" [attr.aria-current]="current() === tab.id ? 'page' : null"
          [routerLink]="tab.link" [queryParams]="{ ver: tab.ver }">{{ tab.name }}</a>
      }
    </nav>
  `,
  styles: `:host { display: contents; }
    /* Also on phones, whose they are stays at the right of the title. */
    .library-head { flex-wrap: nowrap; gap: 8px; }
    .owners { flex: none; flex-wrap: nowrap; gap: 4px; }
    .owners .chip { flex: none; padding: 0 12px; font-size: 0.9375rem; }
    .library-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
    .library-tabs a.chip { min-width: 0; padding: 0 2px; font-size: clamp(0.7rem, 3.05vw, 1rem); white-space: nowrap; }`,
})
export class LibraryTabs {
  readonly current = input.required<string>();
  /** Whether the lists of the market are the ones shown. */
  readonly market = input(false);
  protected readonly other = signal(false);
  protected readonly tabs = TABS;
}
