import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Books, Session, errorMessage } from '../api';

/** Starts a book: its name and the languages it will be translated into. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <a class="button go-back" routerLink="/libros">Volver a los libros</a>
      <h1>Crear un libro</h1>
      <form class="stack" (submit)="create($event)">
        <p>Las frases van en {{ session.languageName(base()).toLowerCase() }}. ¿A qué idiomas quieres traducirlas?</p>
        <div #languages class="row" role="group" aria-label="Idiomas a los que traducir" [class.unfilled]="lacksLanguage()"
          [attr.aria-describedby]="lacksLanguage() ? 'languages-missing' : null">
          @for (option of others(); track option.code) {
            <button type="button" class="chip" [attr.aria-pressed]="chosen().has(option.code)" (click)="toggle(option.code)">
              {{ option.name }}
            </button>
          }
        </div>
        @if (lacksLanguage()) { <p id="languages-missing" class="error">Elige al menos un idioma.</p> }
        <label class="field">
          <span>Nombre del libro (opcional; se numera solo)</span>
          <input name="title" maxlength="200" />
        </label>
        <label class="field">
          <span>Colección (opcional)</span>
          <input name="collection" maxlength="200" placeholder="General" />
        </label>
        <p role="alert" class="error">{{ error() }}</p>
        <button class="primary" [disabled]="busy()">Empezar a escribirlo</button>
      </form>
    </div>
  `,
})
export class NewBookPage {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  protected readonly base = computed(() => this.session.profile()!.baseLanguage);
  protected readonly others = computed(() => this.session.languages().filter((language) => language.code !== this.base()));
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  private readonly tried = signal(false);
  protected readonly lacksLanguage = computed(() => this.tried() && !this.chosen().size);
  private readonly languages = viewChild.required<ElementRef<HTMLElement>>('languages');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected toggle(code: string) {
    this.chosen.update((chosen) => {
      const next = new Set(chosen);
      if (!next.delete(code)) next.add(code);
      return next;
    });
  }

  protected async create(event: Event) {
    event.preventDefault();
    this.tried.set(true);
    if (this.lacksLanguage()) {
      this.languages().nativeElement.querySelector('button')?.focus();
      return;
    }
    const data = new FormData(event.target as HTMLFormElement);
    this.busy.set(true);
    this.error.set('');
    try {
      const { bookId } = await this.books.draft({
        title: String(data.get('title')),
        collection: String(data.get('collection')),
        baseLanguage: this.base(),
        languages: [...this.chosen()],
      });
      await this.router.navigate(['/libros', bookId, 'editar']);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
