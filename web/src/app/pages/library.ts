import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, Course, Courses, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { CourseHelp } from '../course-help';
import { Help } from '../help';
import { ICONS, Icon } from '../icon';
import { LastPractice, forgetPractice, lastPractice, stillThere } from '../last-practice';
import { Notebook, Summary } from '../notebook';
import { CourseProgress, Progress, stateOf, sum } from '../progress';
import { Tip } from '../tip';
import { TodayReview } from '../today-review';

/** The first screen: go on where you were, today's review and the aprendizajes with how far they are. */
@Component({
  imports: [CourseHelp, Help, Icon, RouterLink, Tip, TodayReview],
  template: `
    <div class="page home">
      <header class="row between">
        <span class="brand">RepeatAndLearn</span>
        <div class="option-buttons">
          <a class="button option" routerLink="/cuenta" aria-label="Mi cuenta" tip="Mi cuenta"><app-icon [path]="icons.account" /><span class="long">Mi cuenta</span></a>
          <button type="button" class="option" (click)="signOut()" aria-label="Salir" tip="Cerrar la sesión"><app-icon [path]="icons.exit" /><span class="long">Salir</span></button>
        </div>
      </header>

      <p role="alert" class="error">{{ error() }}</p>

      @if (books(); as mine) {
        @if (!courses().length) {
          <app-help name="inicio" heading="Qué puedes hacer en RepeatAndLearn">
            <p>Aquí aprendes un idioma <strong>repitiendo frases</strong>: oyes una en tu idioma, la dices en el que aprendes y la comparas con la respuesta. Y para acompañar la práctica:</p>
            <ul>
              <li><strong>Oído:</strong> escucha una frase sin verla y comprueba si la entiendes.</li>
              <li><strong>Gramática:</strong> consulta las reglas de inglés, francés, alemán y neerlandés.</li>
              <li><strong>Mi cuaderno:</strong> anota tus dudas y guarda vocabulario y frases favoritas.</li>
              <li><strong>Estadísticas:</strong> mira cómo progresas y qué frases se te resisten.</li>
            </ul>
          </app-help>
        }

        @if (last(); as go) {
          <section class="today continue" aria-label="Continuar donde lo dejaste">
            <div>
              <p class="small">Continuar donde lo dejaste</p>
              <h2>{{ go.title }}</h2>
              <p>{{ go.mode === 'oido' ? 'Oído' : 'Repetir' }}@if (go.pages > 1) { · página {{ go.page }} de {{ go.pages }} }</p>
            </div>
            <a class="button" [routerLink]="go.mode === 'oido' ? ['/libros', go.bookId, 'oido'] : ['/libros', go.bookId]"
              [queryParams]="{ aprendizaje: go.course, pagina: go.page }">Continuar</a>
          </section>
        }

        @if (notebook(); as summary) {
          @if (courses().length) { <app-today-review [summary]="summary" /> }
        }

        <section class="panel stack" aria-labelledby="courses-title">
          <div class="row between">
            <h1 id="courses-title">Mis aprendizajes</h1>
            <a class="button primary" routerLink="/aprendizajes/nuevo">Nuevo aprendizaje</a>
          </div>
          @if (!courses().length) { <app-course-help /> }
          <ul class="books">
            @for (course of courses(); track course.id) {
              @let far = progressOf(course.id);
              <li class="course-card">
                <a class="progress-card" [class]="far.state.id" [routerLink]="['/aprendizajes', course.id]">
                  <span class="row between"><strong class="book-title">{{ course.title }}</strong><span class="badge">{{ far.state.name }}</span></span>
                  <span>{{ session.languageName(course.language) }} · {{ contents(course) }}</span>
                  @if (course.bookIds.length) {
                    <progress [value]="far.percent" max="100" [attr.aria-label]="far.percent + ' % de las frases hecho'"></progress>
                    <span>{{ far.percent }} % de las frases@if (far.booksMastered) { · {{ far.booksMastered }} de {{ course.bookIds.length }} superadas }</span>
                  }
                </a>
                <a class="button option edit-course" [routerLink]="['/aprendizajes', course.id, 'editar']" tip="Editar"
                  [attr.aria-label]="'Editar ' + course.title"><app-icon [path]="icons.edit" /></a>
              </li>
            }
          </ul>
          @if (!courses().length) {
            <p class="callout">Todavía no tienes ninguno. Crea uno y añádele frases, situaciones, actividades o fichas.</p>
          }
        </section>

        <section class="row between panel">
          <div>
            <h2>Biblioteca</h2>
            <p class="hint">{{ mine.length === 1 ? '1 lista de frases tuya' : mine.length + ' listas de frases tuyas' }} y {{ situations().length }} situaciones</p>
            @if (changed(mine); as total) { <p><span class="badge warn">{{ total === 1 ? '1 lista del market tiene cambios' : total + ' listas del market tienen cambios' }}</span></p> }
          </div>
          <a class="button" routerLink="/libros">Ver la biblioteca</a>
        </section>
      }
    </div>

    <dialog #first aria-labelledby="first-title" closedby="any">
      <div class="stack">
        <h2 id="first-title">Ya tienes tu primera lista de frases</h2>
        <p>Ya puedes crear tu primer aprendizaje con ella.</p>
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
  protected readonly icons = ICONS;
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('first');
  protected readonly books = signal<Book[] | null>(null);
  protected readonly situations = signal<Book[]>([]);
  protected readonly courses = signal<Course[]>([]);
  protected readonly notebook = signal<Summary | null>(null);
  private readonly progress = signal<CourseProgress[]>([]);
  protected readonly error = signal('');
  protected readonly last = signal<LastPractice | null>(null);
  private readonly far = computed(
    () =>
      new Map(
        this.progress().map(({ id, books }) => {
          const all = sum(books);
          return [id, { ...all, state: stateOf(all) }];
        }),
      ),
  );

  constructor() {
    this.session.course.set(null);
    const books = inject(Books);
    const firstBook = this.router.currentNavigation()?.extras.state?.['firstBook'] === true;
    Promise.all([books.list(), books.situations(), inject(Courses).list(), inject(Progress).courses(), inject(Notebook).summary()]).then(
      ([mine, situations, courses, progress, notebook]) => {
        this.last.set(this.whereLeft([...mine, ...situations], courses));
        this.books.set(mine);
        this.situations.set(situations);
        this.courses.set(courses);
        this.progress.set(progress);
        this.notebook.set(notebook);
        // Said once, right after closing the first book.
        if (firstBook && !courses.length) this.dialog().nativeElement.showModal();
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  /** Where the person was, unless that book has been deleted; with the name the book has now. */
  private whereLeft(books: Book[], courses: Course[]): LastPractice | null {
    const user = this.session.profile()!.id;
    const last = stillThere(lastPractice(user), books, courses);
    if (!last) {
      forgetPractice(user);
      return null;
    }
    return { ...last, title: bookName(books.find((book) => book.id === last.bookId)!) };
  }

  protected contents(course: Course) {
    const count = course.bookIds.length + course.activityIds.length + course.cardIds.length + (course.items.length ? 1 : 0);
    return count === 0 ? 'vacío' : count === 1 ? '1 cosa dentro' : `${count} cosas dentro`;
  }

  protected changed(books: Book[]) {
    return books.filter((book) => book.hasUpdate).length;
  }

  protected progressOf(id: string) {
    return this.far().get(id) ?? { ...sum([]), state: stateOf(sum([])) };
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
