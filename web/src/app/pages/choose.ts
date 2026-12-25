import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { BookDelete } from '../book-delete';
import { BookMarket } from '../book-market';
import { bookName } from '../book-name';
import { LanguagePair } from '../language-pair';
import { Progress } from '../progress';

/** After choosing a book: what to do with it. Each way of practising has its own screen and statistics. */
@Component({
  imports: [BookDelete, BookMarket, LanguagePair, RouterLink],
  template: `
    <div class="page narrow-page">
      @if (session.course(); as course) {
        <a class="button go-back" [routerLink]="['/aprendizajes', course.id]">Volver a {{ course.title }}</a>
      } @else {
        <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: book()?.standard ? 'situaciones' : null }">Volver a los libros</a>
      }
      <p role="alert" class="error">{{ error() }}</p>
      @if (book(); as current) {
        <div>
          <h1>{{ current.standard ? current.title : name(current) }}</h1>
          <p class="hint">{{ current.phraseCount === 1 ? '1 frase' : current.phraseCount + ' frases' }}@if (current.author) { · de {{ current.author }} }</p>
        </div>
        <section class="panel stack" aria-labelledby="do-title">
        <h2 id="do-title">¿Qué quieres hacer?</h2>
        <app-language-pair (changed)="reload()" />
        <ul class="modes">
          <li>
            <a [routerLink]="['/libros', current.id]" [queryParams]="query()">
              <strong>Repetir</strong><span class="hint">Oyes la frase, la dices tú y comparas.</span>
            </a>
          </li>
          <li>
            <a [routerLink]="['/libros', current.id, 'oido']" [queryParams]="query()">
              <strong>Oído</strong>
              <span class="hint">La oyes en {{ session.languageName(session.profile()!.learnLanguage).toLowerCase() }}, sin texto, y compruebas si la entiendes.</span>
            </a>
          </li>
          @if (varied()) {
            <li>
              <a [routerLink]="['/libros', current.id, 'variaciones']" [queryParams]="query()">
                <strong>Variaciones</strong>
                <span class="hint">Cambias una parte de la frase para construir otras.</span>
              </a>
            </li>
          }
          @if (spoken()) {
            <li>
              <a [routerLink]="['/libros', current.id, 'conversacion']" [queryParams]="query()">
                <strong>Conversación</strong>
                <span class="hint">Un diálogo: la app dice un papel y tú el otro.</span>
              </a>
            </li>
          }
          @for (mode of later(); track mode.name) {
            <li class="later">
              <span class="row between"><strong>{{ mode.name }}</strong><span class="badge">más adelante</span></span>
              <span class="hint">{{ mode.what }}</span>
            </li>
          }
        </ul>
        </section>
        <section class="panel stack" aria-labelledby="book-title">
          <h2 id="book-title">Este libro</h2>
          <div class="row book-actions">
            <a class="button" [routerLink]="['/libros', current.id, 'estadisticas']" [queryParams]="query()">Ver estadísticas</a>
            @if (!current.standard && !current.copied) { <app-book-market [book]="current" [compact]="true" /> }
            <a class="button" [routerLink]="['/libros', current.id, 'editar']">{{ current.standard || current.copied ? 'Ver todas las frases' : 'Ver o editar las frases' }}</a>
            @if (current.copied && current.published) { <a class="button" [routerLink]="['/market', current.marketId]">Valorar o ver reseñas</a> }
            @if (!current.standard) { <app-book-delete [book]="current" /> }
          </div>
        </section>
      }
    </div>
  `,
})
export class ChoosePage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  readonly id = input.required<string>();
  readonly aprendizaje = input<string>();
  protected readonly book = signal<Book | null>(null);
  protected readonly error = signal('');
  protected readonly name = bookName;
  private readonly progress = inject(Progress);
  /** Only some books have variations and dialogues written. */
  protected readonly varied = signal(false);
  protected readonly spoken = signal(false);
  private readonly checked = signal(false);
  protected readonly later = computed(() =>
    !this.checked()
      ? []
      : [
          ...(this.varied() ? [] : [{ name: 'Variaciones', what: 'Cambias una parte de la frase. Solo en los libros de situaciones.' }]),
          ...(this.spoken() ? [] : [{ name: 'Conversación', what: 'Un diálogo por papeles. Solo en los libros de situaciones.' }]),
        ],
  );

  private async look() {
    const [variations, dialogues] = await Promise.all([this.progress.variations(this.id()), this.progress.conversations(this.id())]);
    this.varied.set(variations.length > 0);
    this.spoken.set(dialogues.length > 0);
    this.checked.set(true);
  }

  protected query() {
    return { aprendizaje: this.session.course()?.id };
  }

  protected reload() {
    // What is written depends on the language being practised, once it has been saved.
    setTimeout(() => this.look().catch(() => {}), 500);
  }

  ngOnInit() {
    void (async () => {
      try {
        if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
        else this.session.course.set(null);
        this.book.set(await this.books.get(this.id()));
        await this.look();
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }
}
