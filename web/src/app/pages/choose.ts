import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, Session, errorMessage } from '../api';
import { BookDelete } from '../book-delete';
import { BookMarket } from '../book-market';
import { bookName, levelName } from '../book-name';
import { ICONS, Icon } from '../icon';
import { LanguagePair } from '../language-pair';
import { Progress } from '../progress';

/** After choosing a book: what to do with it. Each way of practising has its own screen and statistics. */
@Component({
  imports: [BookDelete, BookMarket, Icon, LanguagePair, RouterLink],
  template: `
    <div class="page book-page">
      @if (session.course(); as course) {
        <a class="button go-back" [routerLink]="['/aprendizajes', course.id]">Volver a {{ course.title }}</a>
      } @else {
        <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: book()?.standard ? 'situaciones' : null }">Volver a los libros</a>
      }
      <p role="alert" class="error">{{ error() }}</p>
      @if (book(); as current) {
        <article class="book-card" aria-labelledby="book-name">
          <header>
            <span class="book-cover"><app-icon [path]="icons.book" /></span>
            <div>
              <h1 id="book-name">{{ current.standard ? current.title : name(current) }}</h1>
              <ul class="book-facts">
                <li class="count-fact">{{ current.phraseCount === 1 ? '1 frase' : current.phraseCount + ' frases' }}</li>
                <li>{{ current.standard ? 'Situación' : current.closed ? 'Nivel ' + levelName(current.level) : 'Borrador' }}</li>
                <li>{{ languages() }}</li>
                @if (current.author) { <li>De {{ current.author }}</li> }
              </ul>
            </div>
          </header>
          <section class="stack" aria-labelledby="do-title">
            <h2 id="do-title">¿Cómo quieres practicar?</h2>
            <app-language-pair (changed)="reload()" />
            <ul class="modes">
              @for (mode of modes(); track mode.name) {
                <li>
                  <a [routerLink]="mode.link" [queryParams]="query()">
                    <span class="mode-icon"><app-icon [path]="mode.icon" /></span>
                    <span class="mode-text"><strong>{{ mode.name }}</strong><span class="hint">{{ mode.what }}</span></span>
                    <app-icon [path]="icons.go" />
                  </a>
                </li>
              }
            </ul>
            @if (later().length) {
              <ul class="modes two">
                @for (mode of later(); track mode.name) {
                  <li class="later">
                    <app-icon [path]="mode.icon" />
                    <span class="mode-text"><strong>{{ mode.name }}</strong><span class="hint">Solo en situaciones</span></span>
                  </li>
                }
              </ul>
            }
          </section>
          <footer class="book-actions" role="group" aria-label="Este libro">
            <a class="button" [routerLink]="['/libros', current.id, 'estadisticas']" [queryParams]="query()"><app-icon [path]="icons.stats" />Estadísticas</a>
            @if (!current.standard && !current.copied) { <app-book-market [book]="current" [compact]="true" /> }
            <a class="button" [routerLink]="['/libros', current.id, 'editar']">
              @if (current.standard || current.copied) { <app-icon [path]="icons.translations" />Ver frases }
              @else { <app-icon [path]="icons.edit" /><span>Editar<span class="long"> frases</span></span> }
            </a>
            @if (current.copied && current.published) { <a class="button" [routerLink]="['/market', current.marketId]"><app-icon [path]="icons.market" />Reseñas</a> }
            @if (!current.standard) { <app-book-delete [book]="current" /> }
          </footer>
        </article>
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
  protected readonly levelName = levelName;
  protected readonly icons = ICONS;
  /** Its own language and the ones it is translated into: «Español e inglés». */
  protected readonly languages = computed(() => {
    const book = this.book();
    if (!book) return '';
    const names = [...new Set([book.baseLanguage, ...Object.keys(book.languages)])].map((code) => this.session.languageName(code).toLowerCase());
    const list = new Intl.ListFormat('es').format(names);
    return list.charAt(0).toUpperCase() + list.slice(1);
  });
  private readonly progress = inject(Progress);
  /** Only some books have variations and dialogues written. */
  protected readonly varied = signal(false);
  protected readonly spoken = signal(false);
  private readonly checked = signal(false);
  protected readonly modes = computed(() => {
    const learning = this.session.languageName(this.session.profile()!.learnLanguage).toLowerCase();
    const link = (...rest: string[]) => ['/libros', this.id(), ...rest];
    return [
      { name: 'Repetir', what: 'Oyes la frase, la dices tú y comparas.', icon: ICONS.voice, link: link() },
      { name: 'Oído', what: `La oyes en ${learning}, sin texto, y compruebas si la entiendes.`, icon: ICONS.listen, link: link('oido') },
      ...(this.varied()
        ? [{ name: 'Variaciones', what: 'Cambias una parte de la frase para construir otras.', icon: ICONS.random, link: link('variaciones') }]
        : []),
      ...(this.spoken()
        ? [{ name: 'Conversación', what: 'Un diálogo: la app dice un papel y tú el otro.', icon: ICONS.talk, link: link('conversacion') }]
        : []),
    ];
  });
  /** The ways this book does not have. */
  protected readonly later = computed(() =>
    !this.checked()
      ? []
      : [
          ...(this.varied() ? [] : [{ name: 'Variaciones', icon: ICONS.random }]),
          ...(this.spoken() ? [] : [{ name: 'Conversación', icon: ICONS.talk }]),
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
