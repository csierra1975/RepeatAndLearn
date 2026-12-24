import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { LanguagePair } from '../language-pair';
import { Progress } from '../progress';

/** After choosing a book: what to do with it. Each way of practising has its own screen and statistics. */
@Component({
  imports: [LanguagePair, RouterLink],
  template: `
    <div class="page narrow-page">
      @if (session.course(); as course) {
        <a class="link back" [routerLink]="['/aprendizajes', course.id]">Volver a {{ course.title }}</a>
      } @else {
        <a class="link back" routerLink="/libros">Volver a los libros</a>
      }
      <p role="alert" class="error">{{ error() }}</p>
      @if (book(); as current) {
        <div>
          <h1>{{ current.standard ? current.title : name(current) }}</h1>
          <p class="hint">{{ current.phraseCount }} frases</p>
          <app-language-pair (changed)="reload()" />
        </div>
        <h2>¿Qué quieres hacer?</h2>
        <ul class="modes">
          <li>
            <a [routerLink]="['/libros', current.id]" [queryParams]="query()">
              <strong>Repetir</strong><span class="hint">Oyes la frase, la dices tú y comparas.</span>
            </a>
          </li>
          <li>
            <a [routerLink]="['/libros', current.id, 'oido']" [queryParams]="query()">
              <span class="row between"><strong>Oído</strong><span class="badge">nuevo</span></span>
              <span class="hint">La oyes en {{ session.languageName(session.profile()!.learnLanguage).toLowerCase() }}, sin texto, y compruebas si la entiendes.</span>
            </a>
          </li>
          @if (varied()) {
            <li>
              <a [routerLink]="['/libros', current.id, 'variaciones']" [queryParams]="query()">
                <span class="row between"><strong>Variaciones</strong><span class="badge">nuevo</span></span>
                <span class="hint">Cambias una parte de la frase para construir otras.</span>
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
        <div class="row between">
          <a class="link" [routerLink]="['/libros', current.id, 'estadisticas']" [queryParams]="query()">Ver estadísticas</a>
          <a class="link" [routerLink]="['/libros', current.id, 'editar']">{{ current.standard ? 'Ver todas las frases' : 'Ver o editar las frases' }}</a>
        </div>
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
  /** Only some books have variations written. */
  protected readonly varied = signal(false);
  protected readonly later = computed(() => [
    ...(this.varied() ? [] : [{ name: 'Variaciones', what: 'Cambias una parte de la frase. De momento, solo en el libro del restaurante.' }]),
    { name: 'Conversación', what: 'Un diálogo por papeles.' },
  ]);

  protected query() {
    return { aprendizaje: this.session.course()?.id };
  }

  protected reload() {
    // Which variations there are depends on the language being practised, once it has been saved.
    setTimeout(() => this.progress.variations(this.id()).then((list) => this.varied.set(list.length > 0), () => {}), 500);
  }

  ngOnInit() {
    void (async () => {
      try {
        if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
        else this.session.course.set(null);
        this.book.set(await this.books.get(this.id()));
        this.varied.set((await this.progress.variations(this.id())).length > 0);
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }
}
