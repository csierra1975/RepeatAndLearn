import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Activities, ActivitySummary, ReadyActivity } from '../activities';
import { Book, Books, CourseDetail, Courses, Session, errorMessage } from '../api';
import { BookTranslate } from '../book-translate';
import { bookName, levelName } from '../book-name';
import { CardSummary, Cards } from '../cards-api';
import { Expression, Grammar, Target } from '../grammar-api';
import { KIND_NAMES, above } from '../levels';

type Part = 'bookIds' | 'activityIds' | 'cardIds' | 'items';

/** One thing that can be in the aprendizaje. */
interface Row {
  id: string;
  title: string;
  detail: string;
  /** None for the fichas, which have no level. */
  level: string | null;
  chosen: boolean;
  /** Adds it first to the person's own, and says with which id. */
  make?: () => Promise<string>;
  /** A list still in draft, to be opened and finished. */
  draft?: boolean;
  /** A list with nothing in the language of the aprendizaje. */
  untranslated?: Book;
}

const PARTS: Record<string, { name: string; key: Part; empty: string }> = {
  frases: { name: 'Frases', key: 'bookIds', empty: 'Todavía no tienes ninguna lista de frases. Créala en la biblioteca o añade una del market.' },
  situaciones: { name: 'Situaciones', key: 'bookIds', empty: 'No hay situaciones.' },
  actividades: { name: 'Actividades', key: 'activityIds', empty: 'No tienes actividades de este idioma. Créala en la biblioteca.' },
  fichas: { name: 'Fichas', key: 'cardIds', empty: 'No hay fichas.' },
  palabras: { name: 'Palabras y expresiones', key: 'items', empty: 'No hay expresiones de este idioma.' },
};

/** Puts things in an aprendizaje and takes them out, warning of those above its level. */
@Component({
  imports: [BookTranslate, RouterLink],
  template: `
    <div class="page narrow-page">
      @if (course(); as current) {
        <a class="button go-back" [routerLink]="['/aprendizajes', current.id]">Volver a {{ current.title }}</a>
        <h1>{{ part().name }}</h1>
        <p class="hint">Este aprendizaje es de nivel {{ levelName(current.level) }}.</p>
      }
      <p role="alert" class="error">{{ error() }}</p>

      @if (tipo() === 'palabras') {
        @if (levels().length) {
          <div class="row" role="group" aria-label="Nivel">
            @for (option of levels(); track option) {
              <button type="button" class="chip" [attr.aria-pressed]="level() === option" (click)="choose(option)">{{ option }}</button>
            }
          </div>
        }
        @for (pack of packs(); track pack.kind) {
          <section class="stack panel" [attr.aria-label]="pack.name">
            <div class="row between">
              <div><h2>{{ pack.name }}</h2><p class="hint">{{ pack.items.length }} de {{ level() }} · {{ pack.added }} en el aprendizaje</p></div>
              @if (pack.added === pack.items.length) {
                <button type="button" [disabled]="busy()" (click)="takeOut(pack.items)">Quitar</button>
              } @else {
                <button type="button" class="primary" [disabled]="busy()" (click)="addPack(pack.items)">Añadir los {{ pack.items.length - pack.added }}</button>
              }
            </div>
            <details [open]="opened() === pack.kind" (toggle)="toggled(pack.kind, pack.items, $event)">
              <summary>Ver y elegir uno a uno</summary>
              @if (opened() === pack.kind) {
                <div class="stack">
                  <p class="hint">Desmarca los que ya sepas.</p>
                  <div class="choices">
                    @for (item of pack.items; track item.key) {
                      <label class="choice">
                        <input type="checkbox" [checked]="marked().has(item.key)" (change)="mark(item.key)" />
                        <span><strong>{{ item.text }}</strong><span class="hint">{{ item.meaning }}</span></span>
                      </label>
                    }
                  </div>
                  <button type="button" class="primary start" [disabled]="busy()" (click)="saveMarked(pack.items)">
                    Guardar {{ markedIn(pack.items) }} en el aprendizaje
                  </button>
                </div>
              }
            </details>
          </section>
        }
        @if (course() && !levels().length && !busy()) { <p class="hint">{{ part().empty }}</p> }
      } @else {
        <ul class="entries">
          @for (row of rows(); track row.id) {
            <li>
              <div class="grow">
                <strong>{{ row.title }}</strong>
                <div class="hint">{{ row.detail }}</div>
              </div>
              @if (row.draft) {
                <a class="link" [routerLink]="['/libros', row.id, 'editar']">Terminar</a>
              } @else if (row.untranslated && !row.chosen) {
                <button type="button" [disabled]="busy()" (click)="translate.start(course()!.language)">Traducir</button>
                <app-book-translate #translate [book]="row.untranslated" (ended)="load()" />
              } @else {
                <button type="button" [class.primary]="!row.chosen" [disabled]="busy()"
                  [attr.aria-label]="(row.chosen ? 'Quitar ' : 'Añadir ') + row.title" (click)="toggle(row)">{{ row.chosen ? 'Quitar' : 'Añadir' }}</button>
              }
            </li>
          } @empty {
            @if (course() && !busy()) { <li class="hint">{{ part().empty }}</li> }
          }
        </ul>
      }
    </div>

    <dialog #warning closedby="any" aria-labelledby="warning-title" (close)="waiting.set(null)">
      @if (waiting(); as now) {
        <div class="stack">
          <h2 id="warning-title">Tiene un nivel más alto</h2>
          <p>{{ now.what }} de nivel {{ now.level }} y tu aprendizaje es {{ levelName(course()!.level) }}. ¿Quieres continuar?</p>
          <div class="row end">
            <button type="button" (click)="warning.close()">Cancelar</button>
            <button type="button" class="primary" (click)="warning.close(); now.go()">Sí, añadir</button>
          </div>
        </div>
      }
    </dialog>
  `,
})
export class CourseAddPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly courses = inject(Courses);
  private readonly books = inject(Books);
  private readonly activities = inject(Activities);
  private readonly cards = inject(Cards);
  private readonly grammar = inject(Grammar);
  private readonly warning = viewChild.required<ElementRef<HTMLDialogElement>>('warning');
  readonly id = input.required<string>();
  readonly tipo = input.required<string>();
  /** The level of the expressions shown first. */
  readonly nivel = input<string>();
  protected readonly levelName = levelName;
  protected readonly part = computed(() => PARTS[this.tipo()] ?? PARTS['frases']!);
  protected readonly course = signal<CourseDetail | null>(null);
  protected readonly busy = signal(true);
  protected readonly error = signal('');
  protected readonly waiting = signal<{ what: string; level: string; go: () => void } | null>(null);

  private readonly lists = signal<Book[]>([]);
  private readonly own = signal<ActivitySummary[]>([]);
  private readonly ready = signal<ReadyActivity[]>([]);
  private readonly fichas = signal<CardSummary[]>([]);
  private readonly expressions = signal<Expression[]>([]);
  protected readonly level = signal('');
  protected readonly opened = signal('');
  protected readonly marked = signal<ReadonlySet<string>>(new Set());

  protected readonly levels = computed(() => [...new Set(this.expressions().map((item) => item.level))].sort());
  protected readonly packs = computed(() => {
    const chosen = new Set(this.course()?.items);
    const kinds = new Map<string, Expression[]>();
    for (const item of this.expressions()) {
      if (item.level !== this.level()) continue;
      const kind = item.key.slice(0, item.key.indexOf(':'));
      kinds.set(kind, [...(kinds.get(kind) ?? []), item]);
    }
    return [...kinds].map(([kind, items]) => ({
      kind,
      name: KIND_NAMES[kind] ?? kind,
      items,
      added: items.filter((item) => chosen.has(item.key)).length,
    }));
  });

  protected readonly rows = computed<Row[]>(() => {
    const course = this.course();
    if (!course) return [];
    const books = new Set(course.bookIds);
    switch (this.tipo()) {
      case 'actividades': {
        const chosen = new Set(course.activityIds);
        return [
          ...this.own()
            .filter((activity) => activity.language === course.language)
            .map((activity) => ({
              id: activity.id, title: activity.title, level: activity.level, chosen: chosen.has(activity.id),
              detail: `${activity.level} · ${activity.ready} ejercicios`,
            })),
          ...this.ready()
            .filter((activity) => activity.language === course.language)
            .map((activity) => ({
              id: activity.name, title: activity.title, level: activity.level, chosen: false,
              detail: `${activity.level} · ${activity.exercises.length} ejercicios · de RepeatAndLearn`,
              make: async () => (await this.activities.addReady(activity.name)).id,
            })),
        ];
      }
      case 'fichas': {
        const chosen = new Set(course.cardIds);
        return this.fichas().map((card) => ({
          id: card.id, title: card.title, level: null, chosen: chosen.has(card.id), detail: `${card.total} palabras`,
        }));
      }
      default:
        return this.lists().map((book) => {
          const lang = course.language;
          const written = lang === book.baseLanguage ? book.phraseCount : (book.languages[lang] ?? 0);
          const partly = written < book.phraseCount ? ` · ${written} en ${this.session.languageName(lang).toLowerCase()}` : '';
          return {
            id: book.id, title: bookName(book), level: book.level, chosen: books.has(book.id),
            detail: `${book.closed ? levelName(book.level) : 'borrador'} · ${book.phraseCount} frases${book.standard ? '' : partly}`,
            draft: !book.closed,
            untranslated: book.closed && !book.standard && !written ? book : undefined,
          };
        });
    }
  });

  ngOnInit() {
    void this.load();
  }

  protected async load() {
    await this.run(async () => {
      const course = await this.courses.get(this.id());
      await this.session.practise(course.baseLanguage, course.language);
      this.session.course.set(course);
      this.course.set(course);
      switch (this.tipo()) {
        case 'actividades': {
          const [own, ready] = await Promise.all([this.activities.list(), this.activities.ready()]);
          this.own.set(own);
          this.ready.set(ready);
          break;
        }
        case 'fichas':
          this.fichas.set(await this.cards.all());
          break;
        case 'palabras': {
          const lang = this.session.grammar();
          this.expressions.set(lang ? await this.grammar.expressions(lang as Target) : []);
          const levels = this.levels();
          const wanted = this.nivel() ?? levels.find((level) => !above(level, course.level));
          this.level.set(wanted && levels.includes(wanted) ? wanted : (levels[0] ?? ''));
          break;
        }
        case 'situaciones':
          this.lists.set(await this.books.situations());
          break;
        default:
          this.lists.set(await this.books.list());
      }
    });
  }

  /** Does it, after asking when it is above the level of the aprendizaje. */
  private warn(level: string | null, what: string, go: () => void) {
    if (!level || !above(level, this.course()!.level)) return go();
    this.waiting.set({ what, level: ['principiante', 'medio', 'avanzado'].includes(level) ? levelName(level as never) : level, go });
    // The text is in the dialog once Angular has drawn it.
    setTimeout(() => this.warning().nativeElement.showModal());
  }

  protected toggle(row: Row) {
    const key = this.part().key;
    const save = () =>
      void this.run(async () => {
        const id = !row.chosen && row.make ? await row.make() : row.id;
        const before = this.course()![key];
        await this.put(key, row.chosen ? before.filter((one) => one !== id) : [...before, id]);
        if (row.make) this.ready.update((ready) => ready.filter((activity) => activity.name !== row.id));
        if (row.make) this.own.set(await this.activities.list());
      });
    if (row.chosen) save();
    else this.warn(row.level, `«${row.title}» es`, save);
  }

  protected choose(level: string) {
    this.level.set(level);
    this.opened.set('');
  }

  protected addPack(items: Expression[]) {
    this.warn(this.level(), 'Estas expresiones son', () =>
      void this.run(() => this.put('items', [...new Set([...this.course()!.items, ...items.map((item) => item.key)])])),
    );
  }

  protected takeOut(items: Expression[]) {
    const gone = new Set(items.map((item) => item.key));
    void this.run(() => this.put('items', this.course()!.items.filter((key) => !gone.has(key))));
    this.opened.set('');
  }

  /** Opening a list marks what is in the aprendizaje, or all of it when there is nothing of it yet. */
  protected toggled(kind: string, items: Expression[], event: Event) {
    const open = (event.target as HTMLDetailsElement).open;
    if (!open) {
      if (this.opened() === kind) this.opened.set('');
      return;
    }
    if (this.opened() === kind) return;
    const chosen = new Set(this.course()!.items);
    const inside = items.filter((item) => chosen.has(item.key));
    this.marked.set(new Set((inside.length ? inside : items).map((item) => item.key)));
    this.opened.set(kind);
  }

  protected mark(key: string) {
    this.marked.update((marked) => {
      const next = new Set(marked);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  protected markedIn(items: Expression[]) {
    return items.filter((item) => this.marked().has(item.key)).length;
  }

  protected saveMarked(items: Expression[]) {
    const marked = this.marked();
    const all = new Set(items.map((item) => item.key));
    const next = [...this.course()!.items.filter((key) => !all.has(key)), ...items.filter((item) => marked.has(item.key)).map((item) => item.key)];
    const save = () => void this.run(async () => {
      await this.put('items', next);
      this.opened.set('');
    });
    if (this.markedIn(items)) this.warn(this.level(), 'Estas expresiones son', save);
    else save();
  }

  private async put(key: Part, ids: string[]) {
    await this.courses.update(this.id(), { [key]: ids });
    this.course.update((course) => course && { ...course, [key]: ids });
  }

  private async run(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
