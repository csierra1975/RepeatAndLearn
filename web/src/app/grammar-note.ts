import { Component, ElementRef, effect, input, viewChild } from '@angular/core';
import type { GrammarNotes } from './grammar-notes';
import { Tip } from './tip';

/** Opens the note on one topic or expression, to write it in the box that goes with it. */
@Component({
  selector: 'app-grammar-note-button',
  imports: [Tip],
  template: `
    @if (notes().all(); as all) {
      <button type="button" class="round note-button" [class.has-note]="all.has(item())" (click)="notes().edit(item(), true)"
        [attr.aria-label]="(all.has(item()) ? 'Editar la nota: ' : 'Añadir una nota: ') + name()"
        [attr.aria-expanded]="notes().editing().has(item())"
        [tip]="all.has(item()) ? 'Editar tu nota' : 'Añadir una nota'">
        <!-- A sheet with a pencil. -->
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
          <path d="M18.4 2.6a2 2 0 0 1 3 3L12.5 14.5l-4 1 1-4z" />
        </svg>
      </button>
    }
  `,
})
export class GrammarNoteButton {
  readonly item = input.required<string>();
  /** What the note is about, for those who do not see the page. */
  readonly name = input.required<string>();
  readonly notes = input.required<GrammarNotes>();
}

/** The note on one topic or expression: shown if there is one, and written in place. */
@Component({
  selector: 'app-grammar-note',
  template: `
    @if (notes().all(); as all) {
      @if (notes().editing().has(item())) {
        <form class="stack" (submit)="save($event)">
          <label class="field">
            <span>Tu nota (vacía, se borra)</span>
            <textarea #text name="note" rows="3" maxlength="2000" [value]="all.get(item()) ?? ''"></textarea>
          </label>
          <div class="row">
            <button type="button" (click)="notes().edit(item(), false)">Cancelar</button>
            <button class="primary">Guardar</button>
          </div>
        </form>
      } @else if (all.get(item()); as note) {
        <span class="phrase-note">{{ note }}</span>
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; }
    textarea { width: 100%; }
  `,
})
export class GrammarNoteBox {
  readonly item = input.required<string>();
  readonly notes = input.required<GrammarNotes>();
  private readonly text = viewChild<ElementRef<HTMLTextAreaElement>>('text');

  constructor() {
    effect(() => this.text()?.nativeElement.focus());
  }

  protected async save(event: Event) {
    event.preventDefault();
    const content = new FormData(event.target as HTMLFormElement).get('note') as string;
    if (await this.notes().save(this.item(), content)) this.notes().edit(this.item(), false);
  }
}
