import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Book, Books, errorMessage } from './api';
import { ICONS, Icon } from './icon';

/** The button that deletes a list, or takes a copy off one's books, once the person confirms it. */
@Component({
  selector: 'app-book-delete',
  imports: [Icon],
  template: `
    <button type="button" class="danger" (click)="open()"><app-icon [path]="icons.trash" />{{ book().copied ? 'Quitar' : 'Borrar' }}</button>

    <dialog #dialogElement closedby="any" aria-labelledby="delete-title">
      <div class="stack">
        <h2 id="delete-title">{{ book().copied ? '¿Quitar' : '¿Borrar' }} esta {{ book().asSituation ? 'situación' : 'lista' }}?</h2>
        <p>Se borran sus {{ book().phraseCount }} frases y tu progreso en ellas, también de tus aprendizajes. No se puede deshacer.</p>
        @if (book().copied) { <p class="hint">Mientras siga en el market, puedes volver a añadirla.</p> }
        @else if (book().published) { <p class="hint">Está en el market: desaparecerá de allí con sus reseñas. Quien la haya añadido la conserva. Si solo quieres que no se vea, despublícala.</p> }
        <p role="alert" class="error">{{ error() }}</p>
        <div class="row end">
          <button type="button" (click)="dialogElement.close()">Cancelar</button>
          <button type="button" class="primary danger" [disabled]="busy()" (click)="remove()">{{ book().copied ? 'Quitar' : 'Borrar' }}</button>
        </div>
      </div>
    </dialog>
  `,
  styles: `:host { display: contents; }`,
})
export class BookDelete {
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');
  readonly book = input.required<Book>();
  /** The book is gone, said before leaving the page. */
  readonly removed = output();
  protected readonly icons = ICONS;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected open() {
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  protected async remove() {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.books.remove(this.book().id);
      this.removed.emit();
      this.dialog().nativeElement.close();
      await this.router.navigateByUrl('/libros');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
