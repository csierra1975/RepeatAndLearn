import { Component, computed, input, output } from '@angular/core';
import { pageSlots } from './page-slots';

/** The pages of a book, to go to any of them. The dots open the list of the pages that do not fit. */
@Component({
  selector: 'app-pagination',
  template: `
    <nav class="pagination" aria-label="Páginas">
      <button type="button" aria-label="Página anterior" [disabled]="page() === 1" (click)="go.emit(page() - 1)">Anterior</button>
      <div class="numbers">
        @for (slot of slots(); track $index) {
          @if ('page' in slot) {
            <button type="button" [attr.aria-label]="'Página ' + slot.page + ' de ' + pages()"
              [attr.aria-current]="slot.page === page() ? 'page' : null" (click)="pick(slot.page)">{{ slot.page }}</button>
          } @else {
            <select [attr.aria-label]="'Ir a otra página, de la ' + slot.from + ' a la ' + slot.to" (change)="choose($event)">
              <option value="" selected hidden>…</option>
              @for (number of between(slot.from, slot.to); track number) { <option [value]="number">Página {{ number }}</option> }
            </select>
          }
        }
      </div>
      <button type="button" aria-label="Página siguiente" [disabled]="page() === pages()" (click)="go.emit(page() + 1)">Siguiente</button>
    </nav>
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pages = input.required<number>();
  readonly go = output<number>();
  protected readonly slots = computed(() => pageSlots(this.page(), this.pages()));

  protected between(from: number, to: number) {
    return Array.from({ length: to - from + 1 }, (_, index) => from + index);
  }

  protected pick(page: number) {
    if (page !== this.page()) this.go.emit(page);
  }

  protected choose(event: Event) {
    const field = event.target as HTMLSelectElement;
    const page = Number(field.value);
    // The dots again, for the next time.
    field.value = '';
    if (page) this.go.emit(page);
  }
}
