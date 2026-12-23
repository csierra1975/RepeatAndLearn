import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { favoriteItems } from '../favorite-items';
import { Grammar, GrammarBlock, Idiom, Phrasal, plain } from '../grammar-api';
import { grammarNotes } from '../grammar-notes';
import { Notebook } from '../notebook';
import { speaker } from '../speaker';
import { GrammarNoteBox } from '../grammar-note';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** A phrasal verb or an idiom, as the lists show it. */
interface Expression {
  key: string;
  text: string;
  level: string;
  meaning: string;
  type?: string;
  en: string;
  es: string;
  audio: string;
}

@Component({
  imports: [RouterLink, GrammarNoteBox],
  template: `
    <div class="page">
      @if (session.course(); as course) {
        <a class="link back" [routerLink]="['/aprendizajes', course.id]">Volver a {{ course.title }}</a>
      } @else {
        <a class="link back" routerLink="/">Volver al inicio</a>
      }
      <header>
        <h1>Gramática inglesa</h1>
        <p class="hint">Para consultar y repasar</p>
      </header>

      <nav class="row" aria-label="Partes de la gramática">
        <a class="button tab" routerLink="/gramatica" [attr.aria-current]="ver() ? null : 'page'">Guía</a>
        <a class="button tab" routerLink="/gramatica" [queryParams]="{ ver: 'phrasal' }" [attr.aria-current]="ver() === 'phrasal' ? 'page' : null">Phrasal verbs</a>
        <a class="button tab" routerLink="/gramatica" [queryParams]="{ ver: 'idiom' }" [attr.aria-current]="ver() === 'idiom' ? 'page' : null">Idioms</a>
      </nav>

      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" [placeholder]="ver() === 'idiom' ? 'Buscar: piece of cake, pan comido…' : ver() ? 'Buscar: give, rendirse…' : 'Buscar: condicional, would, pasiva…'"
          [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>

      <p role="alert" class="error">{{ error() || voice.error() || stars.error() || notes.error() }}</p>

      @if (ver()) {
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
        <ul class="entries">
          @for (item of expressions(); track item.key) {
            <li>
              <button type="button" class="round" [attr.aria-label]="'Escuchar ' + item.text" (click)="voice.say(item.audio)">▶</button>
              <div class="entry">
                <span><strong lang="en">{{ item.text }}</strong> <span class="badge">{{ item.level }}</span></span>
                <span>{{ item.meaning }}@if (item.type) { · <span class="hint">{{ item.type }}</span> }</span>
                <span class="hint"><span lang="en">{{ item.en }}</span> · {{ item.es }}</span>
                <app-grammar-note [item]="item.key" [notes]="notes" />
              </div>
              @if (stars.starred(); as starred) {
                <button type="button" class="round star" [attr.aria-pressed]="starred.has(item.key)"
                  [attr.aria-label]="'Favorita: ' + item.text" (click)="stars.toggle(item.key)">
                  {{ starred.has(item.key) ? '★' : '☆' }}
                </button>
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
              <h2>{{ block.name }}</h2>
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
                <li><a routerLink="/gramatica/irregulares"><span>Las tres formas, con audio</span><span class="badge">A1–B1</span></a></li>
              </ul>
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class GrammarPage {
  private readonly grammar = inject(Grammar);
  /** `phrasal` or `idiom` shows those lists instead of the guide. */
  readonly ver = input<string>();
  private readonly notebook = inject(Notebook);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  protected readonly stars = favoriteItems();
  protected readonly notes = grammarNotes();
  protected readonly query = signal('');
  protected readonly level = signal<string | null>(null);
  protected readonly blocks = signal<GrammarBlock[]>([]);
  protected readonly phrasals = signal<Phrasal[]>([]);
  protected readonly idioms = signal<Idiom[]>([]);
  protected readonly error = signal('');
  protected readonly adding = signal(false);
  protected readonly voice = speaker();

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
  private readonly everyExpression = computed<Expression[]>(() => [
    ...this.phrasals().map((item) => ({
      ...item,
      key: `phrasal:${item.id}`,
      text: item.verb,
      audio: `/api/grammar/phrasal-verbs/${item.id}/audio`,
    })),
    ...this.idioms().map((item) => ({ ...item, key: `idiom:${item.id}`, audio: `/api/grammar/idioms/${item.id}/audio` })),
  ]);
  /** The list of the tab that is open. */
  protected readonly all = computed(() => this.everyExpression().filter((item) => item.key.startsWith(`${this.ver()}:`)));
  protected readonly options = computed(() => [null, ...LEVELS.filter((level) => this.all().some((item) => item.level === level))]);
  protected readonly expressions = computed(() => {
    const query = plain(this.query().trim());
    // A level that the other list had and this one does not is not applied.
    const level = this.options().includes(this.level()) ? this.level() : null;
    return this.all()
      .filter((item) => !level || item.level === level)
      .filter((item) => plain(`${item.text} ${item.meaning} ${item.en} ${item.es}`).includes(query))
      .sort((a, b) => a.text.localeCompare(b.text, 'en'));
  });
  private readonly saved = computed(() => this.everyExpression().filter((item) => this.stars.starred()?.has(item.key)));
  protected readonly savedExpressions = computed(() => this.saved().length);

  constructor() {
    const failed = (error: unknown) => this.error.set(errorMessage(error));
    this.grammar.guide().then(({ blocks }) => this.blocks.set(blocks), failed);
    this.grammar.phrasals().then((phrasals) => this.phrasals.set(phrasals), failed);
    this.grammar.idioms().then((idioms) => this.idioms.set(idioms), failed);
  }

  /** The saved expressions become cards of the vocabulary, which already knows when each one is due. */
  protected async review() {
    this.adding.set(true);
    this.error.set('');
    try {
      const words = new Set((await this.notebook.words()).filter((w) => w.lang === 'en').map((w) => w.word.toLowerCase()));
      for (const item of this.saved()) {
        // Cards that are already there keep what the person wrote in them.
        if (!words.has(item.text.toLowerCase())) await this.notebook.addWord(item.text, 'en', item.meaning);
      }
      await this.router.navigate(['/cuaderno'], { queryParams: { tab: 'vocabulario', tarjetas: 1 } });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.adding.set(false);
    }
  }
}
