import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Books, LEVELS, Level, Session, errorMessage } from '../api';
import { levelName } from '../book-name';

/** Starts a list of phrases: what it is called, what it is about and its level. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <a class="button go-back" routerLink="/libros">Volver a la biblioteca</a>
      <h1>Nueva lista de frases</h1>
      <form class="stack" novalidate (submit)="create($event)">
        <label class="field">
          <span>Nombre</span>
          <input name="title" maxlength="200" aria-required="true" [attr.aria-invalid]="lacksName() || null"
            [value]="title()" (input)="title.set($any($event.target).value)" />
          @if (lacksName()) { <span class="error">Ponle un nombre.</span> }
        </label>
        <label class="field">
          <span>Descripción (opcional)</span>
          <textarea name="description" rows="2" maxlength="500" placeholder="De qué van estas frases"></textarea>
        </label>
        <label class="inline">
          <span>Nivel</span>
          <select name="level">
            @for (option of levels; track option) { <option [value]="option">{{ levelName(option) }}</option> }
          </select>
        </label>
        <p class="hint">Las frases van en {{ session.languageName(base()).toLowerCase() }}. A cada una le añades los idiomas que quieras.</p>
        <p role="alert" class="error">{{ error() }}</p>
        <button class="primary" [disabled]="busy()">Crear y añadir frases</button>
      </form>
    </div>
  `,
})
export class NewBookPage {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  protected readonly base = computed(() => this.session.profile()!.baseLanguage);
  protected readonly levels: Level[] = LEVELS;
  protected readonly levelName = levelName;
  protected readonly title = signal('');
  private readonly tried = signal(false);
  protected readonly lacksName = computed(() => this.tried() && !this.title().trim());
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected async create(event: Event) {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    this.tried.set(true);
    if (this.lacksName()) {
      form.querySelector<HTMLElement>('[name=title]')?.focus();
      return;
    }
    const data = new FormData(form);
    this.busy.set(true);
    this.error.set('');
    try {
      const { bookId } = await this.books.draft({
        title: this.title(),
        description: String(data.get('description')),
        level: data.get('level') as Level,
        baseLanguage: this.base(),
      });
      await this.router.navigate(['/libros', bookId, 'editar']);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
