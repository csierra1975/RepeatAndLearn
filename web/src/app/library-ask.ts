import { Component, ElementRef, signal, viewChild } from '@angular/core';
import { errorMessage } from './api';

export interface Question {
  title: string;
  text?: string;
  yes: string;
  no?: string;
  danger?: boolean;
  go: () => Promise<unknown>;
}

/** Asks before something is added to the Biblioteca or taken out of it. */
@Component({
  selector: 'app-library-ask',
  template: `
    <dialog #dialog closedby="any" aria-labelledby="library-ask-title" (close)="question.set(null)">
      @if (question(); as one) {
        <div class="stack">
          <h2 id="library-ask-title">{{ one.title }}</h2>
          @if (one.text) { <p>{{ one.text }}</p> }
          <p role="alert" class="error">{{ error() }}</p>
          <div class="row end">
            <button type="button" (click)="dialog.close()">{{ one.no ?? 'No' }}</button>
            <button type="button" class="primary" [class.danger]="one.danger" [disabled]="busy()" (click)="yes(one)">{{ one.yes }}</button>
          </div>
        </div>
      }
    </dialog>
  `,
})
export class LibraryAsk {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly question = signal<Question | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  ask(question: Question) {
    this.error.set('');
    this.question.set(question);
    // The text is in the dialog once Angular has drawn it.
    setTimeout(() => this.dialog().nativeElement.showModal());
  }

  /** The same words every time something of the market is added. */
  add(name: string, go: () => Promise<unknown>) {
    this.ask({ title: `¿Quieres añadir «${name}»?`, text: 'Aparecerá en «Mías».', yes: 'Sí, añadir', go });
  }

  /** And every time something that came from the market is taken out. */
  remove(name: string, go: () => Promise<unknown>, text = 'Sale de «Mías» y de los aprendizajes en los que esté. Sigue en el market, y puedes volver a añadirlo.') {
    this.ask({ title: `¿Seguro que quieres quitar «${name}»?`, text, yes: 'Quitar', no: 'Cancelar', danger: true, go });
  }

  protected async yes(question: Question) {
    this.busy.set(true);
    this.error.set('');
    try {
      await question.go();
      this.dialog().nativeElement.close();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
