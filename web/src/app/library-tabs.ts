import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

const TABS = [
  { id: 'frases', name: 'Frases' },
  { id: 'situaciones', name: 'Situaciones' },
  { id: 'actividades', name: 'Actividades' },
  { id: 'fichas', name: 'Fichas' },
];

/** The address of a part of the library, of the person or of the market. */
function address(part: string, market: boolean) {
  if (part === 'fichas') return { link: '/fichas', query: { de: market ? 'market' : null } };
  if (part === 'frases') return { link: '/libros', query: { ver: market ? 'market' : null, de: null } };
  return { link: '/libros', query: { ver: part, de: market ? 'market' : null } };
}

/** The top of the library: the four kinds of things it holds and whose they are. */
@Component({
  selector: 'app-library-tabs',
  imports: [RouterLink],
  template: `
    <div class="row between library-head">
      <h1>Biblioteca</h1>
      <nav class="tabs owners" aria-label="De quién son">
        @for (owner of owners(); track owner.name) {
          <a class="button chip" [class.on]="owner.on" [attr.aria-current]="owner.on ? 'page' : null" [routerLink]="owner.link"
            [queryParams]="owner.query">{{ owner.name }}</a>
        }
      </nav>
    </div>
    <nav class="tabs library-tabs" aria-label="Partes de la biblioteca">
      @for (tab of tabs(); track tab.id) {
        <a class="button chip" [class.on]="current() === tab.id" [attr.aria-current]="current() === tab.id ? 'page' : null"
          [routerLink]="tab.link" [queryParams]="tab.query">{{ tab.name }}</a>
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
  /** Whether what is shown is the market. */
  readonly market = input(false);
  protected readonly owners = computed(() =>
    [{ name: 'Mías', market: false }, { name: 'Market', market: true }].map((owner) => ({
      name: owner.name, on: owner.market === this.market(), ...address(this.current(), owner.market),
    })),
  );
  protected readonly tabs = computed(() => TABS.map((tab) => ({ ...tab, ...address(tab.id, this.market()) })));
}
