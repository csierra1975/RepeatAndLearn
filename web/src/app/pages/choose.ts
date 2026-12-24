import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { LanguagePair } from '../language-pair';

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
          <app-language-pair />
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
          @for (mode of later; track mode.name) {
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
  protected readonly later = [
    { name: 'Variaciones', what: 'Cambias una parte de la frase.' },
    { name: 'Conversación', what: 'Un diálogo por papeles.' },
  ];

  protected query() {
    return { aprendizaje: this.session.course()?.id };
  }

  ngOnInit() {
    void (async () => {
      try {
        if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
        else this.session.course.set(null);
        this.book.set(await this.books.get(this.id()));
      } catch (error) {
        this.error.set(errorMessage(error));
      }
    })();
  }
}
