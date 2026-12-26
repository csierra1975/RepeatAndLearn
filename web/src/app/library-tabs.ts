import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session } from './api';

const TABS = [
  { id: 'frases', name: 'Frases' },
  { id: 'situaciones', name: 'Situaciones' },
  { id: 'actividades', name: 'Actividades' },
  { id: 'fichas', name: 'Fichas' },
];

/** The address of a part of the library, of the person or of the market. The language chosen stays in it. */
function address(part: string, market: boolean) {
  if (part === 'fichas') return { link: '/fichas', query: { ver: null, de: market ? 'market' : null } };
  if (part === 'frases') return { link: '/libros', query: { ver: market ? 'market' : null, de: null } };
  return { link: '/libros', query: { ver: part, de: market ? 'market' : null } };
}

/** The top of the library: the four kinds of things it holds, whose they are and in which language. */
@Component({
  selector: 'app-library-tabs',
  imports: [RouterLink],
  template: `
    <div class="row between library-head">
      <h1>Biblioteca</h1>
      <nav class="tabs owners" aria-label="De quién son">
        @for (owner of owners(); track owner.name) {
          <a class="button chip" [class.on]="owner.on" [attr.aria-current]="owner.on ? 'page' : null" [routerLink]="owner.link"
            [queryParams]="owner.query" queryParamsHandling="merge">{{ owner.name }}</a>
        }
      </nav>
    </div>
    <nav class="tabs library-tabs" aria-label="Partes de la biblioteca">
      @for (tab of tabs(); track tab.id) {
        <a class="button chip" [class.on]="current() === tab.id" [attr.aria-current]="current() === tab.id ? 'page' : null"
          [routerLink]="tab.link" [queryParams]="tab.query" queryParamsHandling="merge">{{ tab.name }}</a>
      }
    </nav>
    <label class="inline start">
      <span>Idioma</span>
      <select (change)="choose($any($event.target).value)">
        @for (option of session.targets(); track option.code) {
          <option [value]="option.code" [selected]="option.code === language()">{{ option.name }}</option>
        }
      </select>
    </label>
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
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  readonly current = input.required<string>();
  /** The language things are shown in. */
  readonly language = input.required<string>();
  /** Whether what is shown is the market. */
  readonly market = input(false);
  protected readonly owners = computed(() =>
    [{ name: 'Mías', market: false }, { name: 'Market', market: true }].map((owner) => ({
      name: owner.name, on: owner.market === this.market(), ...address(this.current(), owner.market),
    })),
  );
  protected readonly tabs = computed(() => TABS.map((tab) => ({ ...tab, ...address(tab.id, this.market()) })));

  protected choose(language: string) {
    void this.router.navigate([], { queryParams: { idioma: this.session.libraryQuery(language) }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
