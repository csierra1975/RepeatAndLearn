import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

const TABS = [
  { id: 'frases', name: 'Frases', link: '/libros', ver: null },
  { id: 'situaciones', name: 'Situaciones', link: '/libros', ver: 'situaciones' },
  { id: 'actividades', name: 'Actividades', link: '/libros', ver: 'actividades' },
  { id: 'fichas', name: 'Fichas', link: '/fichas', ver: null },
];

/** The four kinds of things the library holds. */
@Component({
  selector: 'app-library-tabs',
  imports: [RouterLink],
  template: `
    <nav class="tabs library-tabs" aria-label="Partes de la biblioteca">
      @for (tab of tabs; track tab.id) {
        <a class="button chip" [class.on]="current() === tab.id" [attr.aria-current]="current() === tab.id ? 'page' : null"
          [routerLink]="tab.link" [queryParams]="{ ver: tab.ver }">{{ tab.name }}</a>
      }
    </nav>
  `,
  styles: `:host { display: contents; }
    .library-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
    .library-tabs a.chip { min-width: 0; padding: 0 2px; font-size: clamp(0.75rem, 3.4vw, 1rem); white-space: nowrap; }`,
})
export class LibraryTabs {
  readonly current = input.required<string>();
  protected readonly tabs = TABS;
}
