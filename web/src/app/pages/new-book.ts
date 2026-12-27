import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Books, LEVELS, Level, Session, errorMessage } from '../api';
import { levelName } from '../book-name';
import { injectQuotas } from '../quotas';

/** Starts a list of phrases: what it is called, what it is about and its level. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: situation() ? 'situaciones' : null }">Volver a la biblioteca</a>
      <h1>{{ situation() ? 'Nueva situación' : 'Nueva lista de frases' }}</h1>
      @if (quotas.full(situation() ? 'situations' : 'lists'); as full) { <p class="callout">{{ full }}</p> }
      @else if (quotas.room(situation() ? 'situations' : 'lists')) {
      <form class="stack" novalidate (submit)="create($event)">
        <label class="field">
          <span>Nombre</span>
          <input name="title" maxlength="200" aria-required="true" [attr.aria-invalid]="lacksName() || null"
            [value]="title()" (input)="title.set($any($event.target).value)" />
          @if (lacksName()) { <span class="error">Ponle un nombre.</span> }
        </label>
        <label class="field">
          <span>Descripción (opcional)</span>
          <textarea name="description" rows="2" maxlength="500" [placeholder]="situation() ? 'De qué va la situación' : 'De qué van estas frases'"></textarea>
        </label>
        <label class="inline">
          <span>Nivel</span>
          <select name="level">
            @for (option of levels; track option) { <option [value]="option">{{ levelName(option) }}</option> }
          </select>
        </label>
        @if (situation()) {
          <label class="inline">
            <span>Idioma de las frases</span>
            <select name="language">
              @for (option of session.languages(); track option.code) { <option [value]="option.code" [selected]="option.code === base()">{{ option.name }}</option> }
            </select>
          </label>
          <p class="hint">A cada frase le añades después los idiomas que quieras, a mano o con el traductor.</p>
        } @else {
          <p class="hint">Las frases van en {{ session.languageName(base()).toLowerCase() }}. A cada una le añades los idiomas que quieras.</p>
        }
        <p role="alert" class="error">{{ error() }}</p>
        <button class="primary" [disabled]="busy()">Crear y añadir frases</button>
      </form>
      }
    </div>
  `,
})
export class NewBookPage {
  protected readonly session = inject(Session);
  protected readonly quotas = injectQuotas();
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  /** «situacion» in the address to make a situation. */
  readonly tipo = input<string>();
  protected readonly situation = computed(() => this.tipo() === 'situacion');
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
        baseLanguage: String(data.get('language') ?? this.base()),
        ...(this.situation() && { situation: true }),
      });
      await this.router.navigate(['/libros', bookId, 'editar']);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
