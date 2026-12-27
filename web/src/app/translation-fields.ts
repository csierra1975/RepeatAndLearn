import { Component, inject, input, model, signal } from '@angular/core';
import { Books, Session, errorMessage } from './api';
import { LengthLimit, MAX_TRANSLATION } from './length-limit';

export interface Draft {
  text: string;
  /** Put there by the translator and not touched since. */
  automatic: boolean;
}

/**
 * One translation: typed by hand, and then it counts as validated, or asked to the translator.
 * The translator is off while there is something written; clearing it turns it on again.
 */
@Component({
  selector: 'app-translation-field',
  imports: [LengthLimit],
  template: `
    <label class="field">
      <span>{{ session.languageName(lang()) }}
        @if (draft().text && draft().automatic) { <span class="badge">sin validar</span> }</span>
      <textarea rows="2" [appLimit]="max" [lang]="lang()" [value]="draft().text" (input)="write($any($event.target).value)"></textarea>
    </label>
    <div class="row">
      <button type="button" (click)="translate()" [disabled]="busy() || !!draft().text || !source().trim()">
        {{ busy() ? 'Traduciendo…' : 'Traducir' }}
      </button>
      @if (draft().text) { <button type="button" class="link" (click)="clear()">Borrar lo escrito</button> }
    </div>
    @if (error()) { <span role="alert" class="error">{{ error() }}</span> }
  `,
  host: { class: 'stack' },
})
export class TranslationField {
  protected readonly max = MAX_TRANSLATION;
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  readonly from = input.required<string>();
  readonly lang = input.required<string>();
  readonly source = input.required<string>();
  readonly draft = model.required<Draft>();
  /** The translator is working: what it brings would be lost if the phrase were saved now. */
  readonly busy = signal(false);
  protected readonly error = signal('');

  protected write(text: string) {
    this.draft.set({ text, automatic: false });
  }

  protected clear() {
    this.draft.set({ text: '', automatic: false });
  }

  protected async translate() {
    this.busy.set(true);
    this.error.set('');
    try {
      const { text } = await this.books.translateText(this.from(), this.lang(), this.source());
      // Something may have been typed while the translator worked.
      if (!this.draft().text) this.draft.set({ text, automatic: true });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
