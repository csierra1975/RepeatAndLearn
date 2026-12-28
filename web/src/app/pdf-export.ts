import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Session } from './api';
import { ICONS, Icon } from './icon';
import { exportLanguages } from './pdf/languages';

/** The button that exports a list of phrases. With more than one translation, it asks which ones first. */
@Component({
  selector: 'app-pdf-export',
  imports: [Icon, RouterLink],
  template: `
    @if (choice().translations.length > 1) {
      <button type="button" (click)="open()"><app-icon [path]="icons.download" />Exportar PDF</button>
    } @else {
      <a class="button" [routerLink]="['/pdf/frases', book().id]" [queryParams]="query()"><app-icon [path]="icons.download" />Exportar PDF</a>
    }

    <dialog #dialogElement closedby="any" aria-labelledby="pdf-languages-title">
      <div class="stack">
        <h2 id="pdf-languages-title">¿A qué idiomas?</h2>
        <p class="hint">Cada frase sale en {{ session.languageName(choice().from).toLowerCase() }} y, debajo una de otra, en los idiomas que marques.</p>
        <div>
          <label class="all">
            <input type="checkbox" [checked]="chosen().size === choice().translations.length"
              [indeterminate]="chosen().size > 0 && chosen().size < choice().translations.length" (change)="all($any($event.target).checked)" />
            Todos
          </label>
          @for (code of choice().translations; track code) {
            <label><input type="checkbox" [checked]="chosen().has(code)" (change)="toggle(code)" />{{ session.languageName(code) }}</label>
          }
        </div>
        <div class="row end">
          <button type="button" (click)="dialogElement.close()">Cancelar</button>
          <button type="button" class="primary" [disabled]="!chosen().size" (click)="create()">Crear PDF</button>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    :host { display: contents; }
    label { display: flex; align-items: center; gap: 12px; min-height: 48px; border-bottom: 1px solid var(--hairline); }
    label.all { font-weight: 700; }
    input { width: 22px; height: 22px; accent-color: var(--brand); }
  `,
})
export class PdfExport {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');
  readonly book = input.required<Book>();
  readonly query = input<Record<string, string | undefined>>({});
  protected readonly icons = ICONS;
  protected readonly choice = computed(() =>
    exportLanguages(this.book(), this.session.profile()!, this.session.languages().map(({ code }) => code)));
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());

  protected open() {
    this.chosen.set(new Set([this.choice().usual]));
    this.dialog().nativeElement.showModal();
  }

  protected toggle(code: string) {
    this.chosen.update((all) => {
      const next = new Set(all);
      if (!next.delete(code)) next.add(code);
      return next;
    });
  }

  protected all(checked: boolean) {
    this.chosen.set(new Set(checked ? this.choice().translations : []));
  }

  protected create() {
    const idiomas = this.choice().translations.filter((code) => this.chosen().has(code)).join(',');
    this.dialog().nativeElement.close();
    void this.router.navigate(['/pdf/frases', this.book().id], { queryParams: { ...this.query(), idiomas } });
  }
}
