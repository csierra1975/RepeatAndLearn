import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, LEVELS, Level, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { LanguagePair } from '../language-pair';

@Component({
  imports: [LanguagePair, RouterLink],
  template: `
    <div class="page">
      <header class="row between">
        <span class="brand">RepeatAndLearn</span>
        <div class="row">
          <app-language-pair />
          <a class="link" routerLink="/gramatica">Gramática</a>
          <a class="link" routerLink="/cuenta">Mi cuenta</a>
          <button type="button" class="link" (click)="signOut()">Salir</button>
        </div>
      </header>

      <p role="alert" class="error">{{ error() }}</p>

      @if (books(); as all) {
        @if (!all.length) {
          <h1 class="hero">Crea tu primer libro de frases</h1>
          <p class="lead">Escribe las frases que quieras aprender a decir, o impórtalas de un fichero JSON.
            Las repartimos en páginas de 25.</p>
          <a class="button primary start" routerLink="/libros/nuevo">Crear un libro</a>
        } @else {
          <div class="row between">
            <h1 class="hero">Elige un libro y empieza a repetir</h1>
            <div class="row">
              <a class="button" [routerLink]="['/libros', all[0].id]">Empezar por el primero</a>
              <a class="button primary" routerLink="/libros/nuevo">Crear un libro</a>
            </div>
          </div>
          <div class="row" role="group" aria-label="Filtrar por nivel">
            @for (option of filters; track option) {
              <button type="button" class="chip" [attr.aria-pressed]="level() === option" (click)="level.set(option)">
                {{ option ?? 'todos' }}
              </button>
            }
          </div>
          @for (group of collections(); track group.name) {
            <section class="stack" [attr.aria-label]="'Colección ' + group.name">
              <h2>{{ group.name }}</h2>
              <ul class="books">
                @for (book of group.books; track book.id) {
                  <li>
                    <a class="book" [class]="book.level" [routerLink]="['/libros', book.id]">
                      <span>{{ book.level }}</span>
                      <span class="book-title">{{ name(book) }}</span>
                      <span>{{ summary(book) }}
                        @if (book.due) { <br /><strong>{{ book.due }} para repasar hoy</strong> }
                      </span>
                    </a>
                  </li>
                }
              </ul>
            </section>
          } @empty {
            <p>No hay libros de este nivel.</p>
          }
        }
      }
    </div>
  `,
})
export class LibraryPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly books = signal<Book[] | null>(null);
  protected readonly level = signal<Level | null>(null);
  protected readonly error = signal('');
  protected readonly filters = [null, ...LEVELS];
  /** The server sends books ordered by collection and number, so grouping keeps that order. */
  protected readonly collections = computed(() => {
    const groups = new Map<string, Book[]>();
    for (const book of this.books() ?? []) {
      if (this.level() && book.level !== this.level()) continue;
      groups.set(book.collection, [...(groups.get(book.collection) ?? []), book]);
    }
    return [...groups].map(([name, books]) => ({ name, books }));
  });
  protected readonly name = bookName;

  constructor() {
    inject(Books)
      .list()
      .then(
        (books) => this.books.set(books),
        (error) => this.error.set(errorMessage(error)),
      );
  }

  protected summary(book: Book) {
    const pages = Math.max(1, Math.ceil(book.phraseCount / book.phrasesPerPage));
    const phrases = book.phraseCount === 1 ? '1 frase' : `${book.phraseCount} frases`;
    const languages = Object.keys(book.languages)
      .map((code) => this.session.languageName(code).toLowerCase())
      .join(', ');
    return `${phrases} · ${pages === 1 ? '1 página' : `${pages} páginas`}${languages ? ` · ${languages}` : ''}`;
  }

  protected async signOut() {
    try {
      await this.session.signOut();
      await this.router.navigateByUrl('/entrar');
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
