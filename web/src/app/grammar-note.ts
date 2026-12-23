import { Component, input, signal } from '@angular/core';
import type { GrammarNotes } from './grammar-notes';

/** The note on one topic or expression: shown if there is one, and written in place. */
@Component({
  selector: 'app-grammar-note',
  template: `
    @if (notes().all(); as all) {
      @if (editing()) {
        <form class="stack" (submit)="save($event)">
          <label class="field">
            <span>Tu nota (vacía, se borra)</span>
            <textarea name="note" rows="3" maxlength="2000" [value]="all.get(item()) ?? ''"></textarea>
          </label>
          <div class="row">
            <button type="button" (click)="editing.set(false)">Cancelar</button>
            <button class="primary">Guardar</button>
          </div>
        </form>
      } @else {
        @if (all.get(item()); as note) { <span class="phrase-note">{{ note }}</span> }
        <button type="button" class="link note-link" (click)="editing.set(true)">
          {{ all.has(item()) ? 'Editar la nota' : 'Añadir una nota' }}
        </button>
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
    form { width: 100%; }
    textarea { width: 100%; }
    .note-link { font-size: 14px; }
  `,
})
export class GrammarNoteBox {
  readonly item = input.required<string>();
  readonly notes = input.required<GrammarNotes>();
  protected readonly editing = signal(false);

  protected async save(event: Event) {
    event.preventDefault();
    const content = new FormData(event.target as HTMLFormElement).get('note') as string;
    if (await this.notes().save(this.item(), content)) this.editing.set(false);
  }
}
