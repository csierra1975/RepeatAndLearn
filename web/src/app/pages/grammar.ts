import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Course, Courses, Session, errorMessage } from '../api';
import { levelName } from '../book-name';
import { above } from '../levels';
import { favoriteItems } from '../favorite-items';
import { Expression, Grammar, GrammarBlock, Target, plain } from '../grammar-api';
import { grammarNotes } from '../grammar-notes';
import { Notebook } from '../notebook';
import { speaker } from '../speaker';
import { GrammarNoteBox, GrammarNoteButton } from '../grammar-note';
import { SoundList } from '../sound-list';
import { SoundPeek } from '../sound-peek';
import { Tip } from '../tip';
import { injectQuotas } from '../quotas';

/** Seconds of silence between an expression, its translation, the example and the translation of the example. */
const PAUSE = 0.5;
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** What changes from one guide to another. The tabs are the lists of expressions, by the start of their keys. */
const GUIDES: Record<Target, { title: string; tabs: Record<string, { name: string; search: string }>; search: string; verbs: string }> = {
  en: {
    title: 'Gramática inglesa',
    tabs: {
      phrasal: { name: 'Phrasal verbs', search: 'Buscar: give, rendirse…' },
      idiom: { name: 'Idioms', search: 'Buscar: piece of cake, pan comido…' },
    },
    search: 'Buscar: condicional, would, pasiva…',
    verbs: 'Las tres formas, con audio',
  },
  fr: {
    title: 'Gramática francesa',
    tabs: {
      verbe: { name: 'Verbos con preposición', search: 'Buscar: penser, soñar…' },
      expression: { name: 'Expresiones', search: 'Buscar: coup de main, pan comido…' },
    },
    search: 'Buscar: subjuntivo, être, partitivo…',
    verbs: 'Conjugación, con audio',
  },
  de: {
    title: 'Gramática alemana',
    tabs: {
      verb: { name: 'Verbos con preposición', search: 'Buscar: warten, soñar…' },
      redewendung: { name: 'Expresiones', search: 'Buscar: Daumen, avisar…' },
    },
    search: 'Buscar: dativo, weil, Perfekt…',
    verbs: 'Presente, pasado y participio, con audio',
  },
  nl: {
    title: 'Gramática neerlandesa',
    tabs: {
      werkwoord: { name: 'Verbos con preposición', search: 'Buscar: wachten, soñar…' },
      uitdrukking: { name: 'Expresiones', search: 'Buscar: duim, avisar…' },
    },
    search: 'Buscar: omdat, perfectum, er…',
    verbs: 'Presente, pasado y participio, con audio',
  },
};

@Component({
  imports: [RouterLink, GrammarNoteBox, GrammarNoteButton, SoundList, SoundPeek, Tip],
  template: `
    <div class="page">
      @if (session.course(); as course) {
        <a class="button go-back" [routerLink]="['/aprendizajes', course.id]">Volver a {{ course.title }}</a>
      }
      <section class="panel stack sheet">
      <header>
        <h1>{{ guide().title }}</h1>
        <p class="hint">Para consultar y repasar</p>
      </header>

      <nav class="tabs" aria-label="Partes de la gramática">
        <a class="button chip" routerLink="/gramatica" [class.on]="!open() && !sounds()" [attr.aria-current]="open() || sounds() ? null : 'page'">Guía</a>
        @for (tab of tabs(); track tab.kind) {
          <a class="button chip" routerLink="/gramatica" [queryParams]="{ ver: tab.kind }" [class.on]="ver() === tab.kind" [attr.aria-current]="ver() === tab.kind ? 'page' : null">{{ tab.name }}</a>
        }
        @if (lang === 'en') {
          <a class="button chip" routerLink="/gramatica" [queryParams]="{ ver: 'fonetica' }" [class.on]="sounds()" [attr.aria-current]="sounds() ? 'page' : null">Fonética</a>
        }
      </nav>

      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" maxlength="100" [placeholder]="sounds() ? 'Buscar: θ, th, think…' : (open()?.search ?? guide().search)"
          [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>

      <p role="alert" class="error">{{ error() || voice.error() || stars.error() || notes.error() }}</p>

      @if (sounds()) {
        <app-sound-list [query]="query()" />
      } @else if (open()) {
        <div class="row" role="group" aria-label="Filtrar por nivel">
          @for (option of options(); track option) {
            <button type="button" class="chip" [attr.aria-pressed]="level() === option" (click)="level.set(option)">
              {{ option ?? 'todos' }}
            </button>
          }
        </div>
        @if (savedExpressions()) {
          <button type="button" class="chip" [disabled]="adding()" (click)="review()">
            Repasar con tarjetas mis expresiones guardadas ({{ savedExpressions() }})
          </button>
        }
        @if (level() && expressions().length) {
          <button type="button" class="chip" [disabled]="adding()" (click)="addToCourse()">
            Añadir estas {{ expressions().length }} a un aprendizaje
          </button>
        }
        <p role="status">{{ added() }}</p>
        <ul class="entries">
          @for (item of expressions(); track item.key) {
            <li [class.open]="opened() === item.key">
              <button type="button" class="round" [attr.aria-label]="'Escuchar ' + item.text" (click)="listen(item)">▶</button>
              <div class="entry">
                <span><strong [lang]="lang">{{ item.text }}</strong> <span class="badge">{{ item.level }}</span></span>
                @if (item.ipa) {
                  <button type="button" class="link ipa" [attr.aria-expanded]="opened() === item.key"
                    [attr.aria-label]="item.ipa + ', sonidos de ' + item.text" (click)="opened.set(opened() === item.key ? null : item.key)">{{ item.ipa }}</button>
                }
                <span>{{ item.meaning }}@if (item.type) { · <span class="hint">{{ item.type }}</span> }</span>
                <span class="hint"><span [lang]="lang">{{ item.example }}</span> · {{ item.es }}</span>
                <app-grammar-note [item]="item.key" [notes]="notes" />
              </div>
              <!-- What can be done with an expression: one round button for each action. -->
              <div class="actions">
                <app-grammar-note-button [item]="item.key" [name]="item.text" [notes]="notes" />
                @if (stars.starred(); as starred) {
                  <button type="button" class="round star" [attr.aria-pressed]="starred.has(item.key)"
                    [attr.aria-label]="'Favorita: ' + item.text" (click)="stars.toggle(item.key)"
                    [tip]="starred.has(item.key) ? 'Quitar de favoritas' : 'Guardar en favoritas'">
                    {{ starred.has(item.key) ? '★' : '☆' }}
                  </button>
                }
              </div>
              @if (opened() === item.key) {
                <app-sound-peek [ipa]="item.ipa!" />
              }
            </li>
          } @empty {
            @if (all().length) { <li>No hay ninguno con esa búsqueda.</li> }
          }
        </ul>
      } @else {
        <div class="blocks">
          @for (block of found(); track block.id) {
            <section class="block">
              <div class="row between">
                <h2>{{ block.name }}</h2>
                <a class="link" style="padding: 0 14px" [routerLink]="['/pdf/gramatica', block.id]" [attr.aria-label]="'Exportar a PDF: ' + block.name">Exportar a PDF</a>
              </div>
              <ul>
                @for (topic of block.topics; track topic.id) {
                  <li>
                    <a [routerLink]="['/gramatica', topic.id]">
                      <span>{{ topic.title }}</span><span class="badge">{{ topic.level }}</span>
                    </a>
                  </li>
                }
              </ul>
            </section>
          } @empty {
            @if (blocks().length) { <p>No hay ningún tema con esa búsqueda.</p> }
          }
          @if (!query()) {
            <section class="block">
              <h2>Verbos irregulares</h2>
              <ul>
                <li><a routerLink="/gramatica/irregulares"><span>{{ guide().verbs }}</span><span class="badge">A1–B1</span></a></li>
              </ul>
            </section>
          }
        </div>
      }
      </section>
    </div>

    <dialog #chooser closedby="any" aria-labelledby="chooser-title">
      <div class="stack">
        <h2 id="chooser-title">¿A qué aprendizaje?</h2>
        @for (course of choices(); track course.id) {
          <button type="button" (click)="chooser.close(); putIn(course)">
            {{ course.title }} · {{ levelName(course.level) }}@if (higher(course)) { (es de un nivel más alto) }
          </button>
        } @empty {
          <p>No tienes ningún aprendizaje de este idioma.</p>
          @if (quotas.room('courses')) { <a class="button primary" routerLink="/aprendizajes/nuevo">Crear uno</a> }
          @if (quotas.full('courses'); as full) { <p class="callout">{{ full }}</p> }
        }
        <button type="button" (click)="chooser.close()">Cancelar</button>
      </div>
    </dialog>
  `,
})
export class GrammarPage {
  protected readonly quotas = injectQuotas();
  private readonly grammar = inject(Grammar);
  /** The kind of expressions to list, such as `phrasal`, instead of the guide. */
  readonly ver = input<string>();
  private readonly notebook = inject(Notebook);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  /** The page is only reached with a guide. */
  protected readonly lang: Target = this.session.grammar() ?? 'en';
  protected readonly guide = computed(() => GUIDES[this.lang]);
  protected readonly tabs = computed(() => Object.entries(this.guide().tabs).map(([kind, tab]) => ({ kind, ...tab })));
  protected readonly open = computed(() => this.tabs().find((tab) => tab.kind === this.ver()));
  /** The tab of the sounds, which only the English guide has. */
  protected readonly sounds = computed(() => this.lang === 'en' && this.ver() === 'fonetica');
  /** The expression whose sounds are shown one by one. */
  protected readonly opened = signal<string | null>(null);
  protected readonly stars = favoriteItems();
  protected readonly notes = grammarNotes();
  protected readonly query = signal('');
  protected readonly level = signal<string | null>(null);
  protected readonly blocks = signal<GrammarBlock[]>([]);
  private readonly everyExpression = signal<Expression[]>([]);
  protected readonly error = signal('');
  protected readonly adding = signal(false);
  protected readonly voice = speaker();
  private readonly courses = inject(Courses);
  private readonly chooser = viewChild.required<ElementRef<HTMLDialogElement>>('chooser');
  protected readonly choices = signal<Course[]>([]);
  protected readonly added = signal('');
  protected readonly levelName = levelName;

  protected readonly found = computed(() => {
    const query = plain(this.query().trim());
    return this.blocks()
      .map((block) => ({
        ...block,
        topics: block.topics.filter((topic) =>
          plain(`${block.name} ${topic.title} ${topic.summary} ${topic.words}`).includes(query),
        ),
      }))
      .filter((block) => block.topics.length);
  });
  /** The list of the tab that is open. */
  protected readonly all = computed(() => this.everyExpression().filter((item) => item.key.startsWith(`${this.ver()}:`)));
  protected readonly options = computed(() => [null, ...LEVELS.filter((level) => this.all().some((item) => item.level === level))]);
  protected readonly expressions = computed(() => {
    const query = plain(this.query().trim());
    // A level that the other list had and this one does not is not applied.
    const level = this.options().includes(this.level()) ? this.level() : null;
    return this.all()
      .filter((item) => !level || item.level === level)
      .filter((item) => plain(`${item.text} ${item.meaning} ${item.example} ${item.es}`).includes(query))
      .sort((a, b) => a.text.localeCompare(b.text, this.lang));
  });
  private readonly saved = computed(() => this.everyExpression().filter((item) => this.stars.starred()?.has(item.key)));
  protected readonly savedExpressions = computed(() => this.saved().length);

  constructor() {
    const failed = (error: unknown) => this.error.set(errorMessage(error));
    this.grammar.guide(this.lang).then(({ blocks }) => this.blocks.set(blocks), failed);
    this.grammar.expressions(this.lang).then((expressions) => this.everyExpression.set(expressions), failed);
  }

  protected higher(course: Course) {
    return above(this.level()!, course.level);
  }

  /** Asks to which aprendizaje, unless there is no doubt: the one this was opened from, at its level. */
  protected async addToCourse() {
    this.added.set('');
    this.error.set('');
    try {
      const all = (await this.courses.list()).filter((course) => course.language === this.lang);
      const inside = all.find((course) => course.id === this.session.course()?.id);
      if (inside && !this.higher(inside)) return void (await this.putIn(inside));
      this.choices.set(inside ? [inside] : all);
      this.chooser().nativeElement.showModal();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected async putIn(course: Course) {
    this.adding.set(true);
    try {
      const keys = this.expressions().map((item) => item.key);
      await this.courses.update(course.id, { items: [...new Set([...course.items, ...keys])] });
      this.added.set(`Añadidas a «${course.title}».`);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.adding.set(false);
    }
  }

  /** The expression, its translation, the example and the translation of the example. */
  protected listen(item: Expression) {
    const url = `/api/grammar/expressions/${encodeURIComponent(item.key)}/audio`;
    void this.voice.sayAll([0, 1, 2, 3].map((n) => `${url}/${n}`), PAUSE);
  }

  /** The saved expressions become cards of the vocabulary, which already knows when each one is due. */
  protected async review() {
    this.adding.set(true);
    this.error.set('');
    try {
      const words = new Set((await this.notebook.words()).filter((w) => w.lang === this.lang).map((w) => w.word.toLowerCase()));
      for (const item of this.saved()) {
        // Cards that are already there keep what the person wrote in them.
        if (!words.has(item.text.toLowerCase())) await this.notebook.addWord(item.text, this.lang, item.meaning);
      }
      await this.router.navigate(['/cuaderno'], { queryParams: { tab: 'vocabulario', tarjetas: 1 } });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.adding.set(false);
    }
  }
}
