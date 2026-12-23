import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, LEVELS, Level, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { LanguagePair } from '../language-pair';
import { Notebook, Summary } from '../notebook';

@Component({
  imports: [LanguagePair, RouterLink],
  template: `
    <div class="page">
      <header class="row between">
        <span class="brand">RepeatAndLearn</span>
        <div class="row">
          <app-language-pair />
          @if (session.hasGrammar()) { <a class="link" routerLink="/gramatica">Gramática</a> }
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
          @if (notebook(); as mine) {
            @if (mine.review.failed || mine.review.favorites || mine.review.words || mine.today) {
              <section class="today" aria-label="Repaso de hoy">
                <div>
                  <h2>Repaso de hoy</h2>
                  <p>{{ reviewText(mine) }}</p>
                  <progress [value]="mine.today" [max]="mine.goal">{{ mine.today }}</progress>
                  <p class="small">Objetivo diario: {{ mine.today }} de {{ mine.goal }}@if (mine.streak) { · racha de {{ mine.streak === 1 ? '1 día' : mine.streak + ' días' }} }</p>
                </div>
                @if (mine.review.failed || mine.review.favorites) {
                  <a class="button" routerLink="/cuaderno/practicar/repaso">Empezar el repaso</a>
                } @else if (mine.review.words) {
                  <a class="button" routerLink="/cuaderno" [queryParams]="{ tab: 'vocabulario', tarjetas: 1 }">Repasar las palabras</a>
                }
              </section>
            }
            <div class="row between">
              <h2>Mi cuaderno</h2>
              <a class="link" routerLink="/cuaderno">Abrir</a>
            </div>
            <div class="tiles">
              <a class="tile" routerLink="/cuaderno"><b>{{ mine.favorites }}</b><span>Favoritas</span><small>Frases que has marcado</small></a>
              <a class="tile" routerLink="/cuaderno" [queryParams]="{ tab: 'vocabulario' }"><b>{{ mine.words }}</b><span>Vocabulario</span><small>{{ mine.wordsDue === 1 ? '1 palabra' : mine.wordsDue + ' palabras' }} para repasar</small></a>
              <a class="tile" routerLink="/cuaderno" [queryParams]="{ tab: 'notas' }"><b>{{ mine.notes }}</b><span>Notas</span><small>Apuntes y cosas a recordar</small></a>
            </div>
          }
          <div class="row between">
            <h1>Mis libros</h1>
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
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly books = signal<Book[] | null>(null);
  protected readonly notebook = signal<Summary | null>(null);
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
    const notebook = inject(Notebook);
    const books = inject(Books);
    // Read again when the aprendizaje or the direction changes: the notebook and what is due depend on it.
    effect(() => {
      this.session.pairSaved();
      untracked(() => {
        const failed = (error: unknown) => this.error.set(errorMessage(error));
        notebook.summary().then((summary) => this.notebook.set(summary), failed);
        books.list().then((all) => this.books.set(all), failed);
      });
    });
  }

  protected reviewText({ review }: Summary) {
    const count = (total: number, one: string, many: string) => (total ? [`${total} ${total === 1 ? one : many}`] : []);
    const parts = [
      ...count(review.failed, 'frase que toca repasar', 'frases que toca repasar'),
      ...count(review.favorites, 'favorita', 'favoritas'),
      ...count(review.words, 'palabra', 'palabras'),
    ];
    return parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' y $1') : 'Hoy no te queda nada pendiente.';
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
