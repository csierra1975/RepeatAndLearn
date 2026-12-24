import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Session, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';

/** Every book: the person's own, by collection, and those of situations. Choosing one leads to practising it. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (books(); as mine) {
        <section class="stack" aria-labelledby="books-title">
          <div class="row between">
            <h1 id="books-title">Mis libros</h1>
            <a class="button primary" routerLink="/libros/nuevo">Crear un libro</a>
          </div>
          @if (!mine.length) {
            <p class="hint">Crea tu primer libro con las frases que quieras aprender, una a una o desde un fichero.</p>
          }
          @for (group of collections(); track group.name) {
            @if (collections().length > 1) { <h3>{{ group.name }}</h3> }
            <ul class="books">
              @for (book of group.books; track book.id) {
                <li>
                  <a class="book small-book" [class]="book.level" [routerLink]="['/libros', book.id, book.closed ? 'elegir' : 'editar']">
                    <span>{{ book.closed ? levelName(book.level) : 'sin cerrar' }}</span>
                    <span class="book-title">{{ name(book) }}</span>
                    <span>{{ summary(book) }}</span>
                  </a>
                </li>
              }
            </ul>
          }
        </section>

        @if (situations().length) {
          <section class="stack" aria-labelledby="situations-title">
            <h2 id="situations-title">Libros de situaciones</h2>
            <ul class="compact">
              @for (book of situations(); track book.id) {
                <li><a [routerLink]="['/libros', book.id, 'elegir']"><strong>{{ book.title }}</strong> <span class="hint">{{ book.phraseCount }} frases</span></a></li>
              }
            </ul>
          </section>
        }
      }
    </div>
  `,
})
export class BooksPage {
  protected readonly session = inject(Session);
  protected readonly books = signal<Book[] | null>(null);
  protected readonly situations = signal<Book[]>([]);
  protected readonly error = signal('');
  protected readonly name = bookName;
  protected readonly levelName = levelName;
  /** The server sends books ordered by collection and number, so grouping keeps that order. */
  protected readonly collections = computed(() => {
    const groups = new Map<string, Book[]>();
    for (const book of this.books() ?? []) groups.set(book.collection, [...(groups.get(book.collection) ?? []), book]);
    return [...groups].map(([name, books]) => ({ name, books }));
  });

  constructor() {
    this.session.course.set(null);
    const books = inject(Books);
    Promise.all([books.list(), books.situations()]).then(
      ([mine, situations]) => {
        this.books.set(mine);
        this.situations.set(situations);
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  protected summary(book: Book) {
    const phrases = book.phraseCount === 1 ? '1 frase' : `${book.phraseCount} frases`;
    const languages = Object.keys(book.languages)
      .filter((code) => code !== book.baseLanguage)
      .map((code) => this.session.languageName(code).toLowerCase())
      .join(', ');
    return languages ? `${phrases} · ${languages}` : phrases;
  }
}
