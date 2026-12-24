import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, Course, Courses, Session, errorMessage } from '../api';
import { CourseHelp } from '../course-help';
import { Help } from '../help';
import { bookName, levelName } from '../book-name';

/** The first screen: the aprendizajes, the person's books and the books of situations. */
@Component({
  imports: [CourseHelp, Help, RouterLink],
  template: `
    <div class="page">
      <header class="row between">
        <span class="brand">RepeatAndLearn</span>
        <div class="row">
          <a class="link" routerLink="/cuenta">Mi cuenta</a>
          <button type="button" class="link" (click)="signOut()">Salir</button>
        </div>
      </header>

      <p role="alert" class="error">{{ error() }}</p>

      <app-help name="inicio" heading="Qué puedes hacer en RepeatAndLearn">
        <p>Aquí aprendes un idioma <strong>repitiendo frases</strong>: oyes una en tu idioma, la dices en el que aprendes y la comparas con la respuesta. Y para acompañar la práctica:</p>
        <ul>
          <li><strong>Gramática:</strong> consulta las reglas que hay detrás de las frases (por ahora, solo de inglés).</li>
          <li><strong>Mi cuaderno:</strong> anota tus dudas y guarda vocabulario y frases favoritas.</li>
          <li><strong>Estadísticas:</strong> mira cómo progresas y qué frases se te resisten. Se llenan al practicar con «Corregir mi voz».</li>
        </ul>
      </app-help>

      @if (books(); as mine) {
        <section class="stack" aria-labelledby="courses-title">
          <div class="row between">
            <h1 id="courses-title">Mis aprendizajes</h1>
            <a class="button primary" routerLink="/aprendizajes/nuevo">Nuevo aprendizaje</a>
          </div>
          <app-course-help />
          <ul class="books">
            @for (course of courses(); track course.id) {
              <li class="course-card">
                <a class="book small-book" [class]="course.level" [routerLink]="['/aprendizajes', course.id]">
                  <span>{{ session.languageName(course.language) }} · nivel {{ levelName(course.level) }}</span>
                  <span class="book-title">{{ course.title }}</span>
                  <span>{{ course.bookIds.length === 1 ? '1 libro' : course.bookIds.length + ' libros' }}</span>
                </a>
                <a class="link" [routerLink]="['/aprendizajes', course.id, 'editar']"
                  [attr.aria-label]="'Editar ' + course.title">Editar</a>
              </li>
            }
          </ul>
          @if (!courses().length) {
            <p class="hint">Todavía no tienes ninguno. Puedes empezar uno con tus libros o con los de situaciones.</p>
          }
        </section>

        <section class="stack" aria-labelledby="books-title">
          <div class="row between">
            <h2 id="books-title">Mis libros</h2>
            <a class="button" routerLink="/libros/nuevo">Crear un libro</a>
          </div>
          @if (!mine.length) {
            <p class="hint">Crea tu primer libro con las frases que quieras aprender, una a una o desde un fichero.</p>
          }
          @for (group of collections(); track group.name) {
            @if (collections().length > 1) { <h3>{{ group.name }}</h3> }
            <ul class="books">
              @for (book of group.books; track book.id) {
                <li>
                  <a class="book" [class]="book.level" [routerLink]="['/libros', book.id, 'editar']">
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
            <p class="hint">Vienen preparados y no se pueden cambiar. Úsalos en tus aprendizajes.</p>
            <ul class="compact">
              @for (book of situations(); track book.id) {
                <li><a [routerLink]="['/libros', book.id, 'editar']"><strong>{{ book.title }}</strong> <span class="hint">{{ book.phraseCount }} frases</span></a></li>
              }
            </ul>
          </section>
        }
      }
    </div>

    <dialog #first aria-labelledby="first-title" closedby="any">
      <div class="stack">
        <h2 id="first-title">Ya tienes tu primer libro</h2>
        <p>Ya puedes crear tu primer aprendizaje con él.</p>
        <div class="row end">
          <button type="button" (click)="first.close()">Ahora no</button>
          <a class="button primary" routerLink="/aprendizajes/nuevo">Crear aprendizaje</a>
        </div>
      </div>
    </dialog>
  `,
})
export class LibraryPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('first');
  protected readonly books = signal<Book[] | null>(null);
  protected readonly situations = signal<Book[]>([]);
  protected readonly courses = signal<Course[]>([]);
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
    const firstBook = this.router.currentNavigation()?.extras.state?.['firstBook'] === true;
    Promise.all([books.list(), books.situations(), inject(Courses).list()]).then(
      ([mine, situations, courses]) => {
        this.books.set(mine);
        this.situations.set(situations);
        this.courses.set(courses);
        // Said once, right after closing the first book.
        if (firstBook && !courses.length) this.dialog().nativeElement.showModal();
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

  protected async signOut() {
    try {
      await this.session.signOut();
      await this.router.navigateByUrl('/entrar');
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
