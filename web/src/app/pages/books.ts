import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActivityList } from '../activity-list';
import { Book, Books, Session, errorMessage } from '../api';
import { bookName, levelName } from '../book-name';
import { MarketList } from '../market-list';

const TABS = [
  { id: 'mios', name: 'Mis libros' },
  { id: 'actividades', name: 'Actividades' },
  { id: 'situaciones', name: 'Situaciones' },
  { id: 'market', name: 'Market' },
];

/** Every book: the person's own and those taken from the market, those of situations and the market. Also the activities. */
@Component({
  imports: [ActivityList, MarketList, RouterLink],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <section class="panel stack">
      <div class="row between">
        <h1>Libros</h1>
        @if (current() === 'actividades') { <a class="button primary" routerLink="/actividades/nueva">Crear una actividad</a> }
        @else { <a class="button primary" routerLink="/libros/nuevo">Crear un libro</a> }
      </div>
      <nav class="tabs" aria-label="Clases de libros y actividades">
        @for (option of tabs; track option.id) {
          <a class="button chip" [class.on]="current() === option.id" [attr.aria-current]="current() === option.id ? 'page' : null"
            routerLink="/libros" [queryParams]="{ ver: option.id === 'mios' ? null : option.id }">{{ option.name }}</a>
        }
      </nav>
      <p role="alert" class="error">{{ error() }}</p>
      @if (current() === 'market') {
        <app-market-list />
      } @else if (current() === 'actividades') {
        <app-activity-list />
      } @else if (current() === 'situaciones') {
        <ul class="books">
          @for (book of situations(); track book.id) {
            <li>
              <a class="progress-card" [routerLink]="['/libros', book.id, 'elegir']">
                <span class="badges"><span class="badge">situación</span></span>
                <strong class="book-title">{{ book.title }}</strong>
                <span>{{ book.phraseCount }} frases</span>
              </a>
            </li>
          }
        </ul>
      } @else if (books(); as mine) {
        @if (!mine.length) {
          <p class="hint">Crea tu primer libro con las frases que quieras aprender, una a una o desde un fichero, o añade uno del market.</p>
        }
        @if (own().length) {
          <section class="stack" aria-labelledby="own-title">
            <h2 id="own-title">Creados por mí</h2>
            @for (group of collections(); track group.name) {
              @if (collections().length > 1) { <h3>{{ group.name }}</h3> }
              <ul class="books">
                @for (book of group.books; track book.id) {
                  <li>
                    <a class="progress-card" [class.draft]="!book.closed" [routerLink]="['/libros', book.id, book.closed ? 'elegir' : 'editar']">
                      <span class="badges"><span class="badge">{{ book.closed ? levelName(book.level) : 'borrador' }}</span>
                        @if (book.published) { <span class="badge good">Publicado</span> }</span>
                      <strong class="book-title">{{ name(book) }}</strong>
                      <span>{{ summary(book) }}</span>
                    </a>
                  </li>
                }
              </ul>
            }
          </section>
        }
        @if (copies().length) {
          <section class="stack" aria-labelledby="copies-title">
            <h2 id="copies-title">Añadidos del market</h2>
            <ul class="books">
              @for (book of copies(); track book.id) {
                <li>
                  <a class="progress-card" [routerLink]="['/libros', book.id, book.hasUpdate ? 'editar' : 'elegir']">
                    <span class="badges"><span class="badge">{{ levelName(book.level) }}</span>
                      @if (book.hasUpdate) { <span class="badge warn">Hay cambios</span> }</span>
                    <strong class="book-title">{{ name(book) }}</strong>
                    <span>@if (book.author) { De {{ book.author }} · }{{ summary(book) }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      }
      </section>
    </div>
  `,
})
export class BooksPage {
  protected readonly session = inject(Session);
  /** Which tab, from the address. */
  readonly ver = input<string>();
  protected readonly tabs = TABS;
  protected readonly current = computed(() => (TABS.some((tab) => tab.id === this.ver()) ? this.ver()! : 'mios'));
  protected readonly books = signal<Book[] | null>(null);
  protected readonly situations = signal<Book[]>([]);
  protected readonly error = signal('');
  protected readonly name = bookName;
  protected readonly levelName = levelName;
  protected readonly own = computed(() => (this.books() ?? []).filter((book) => !book.copied));
  protected readonly copies = computed(() => (this.books() ?? []).filter((book) => book.copied));
  /** The server sends books ordered by collection and number, so grouping keeps that order. */
  protected readonly collections = computed(() => {
    const groups = new Map<string, Book[]>();
    for (const book of this.own()) groups.set(book.collection, [...(groups.get(book.collection) ?? []), book]);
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
