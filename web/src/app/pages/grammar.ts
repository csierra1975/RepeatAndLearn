import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { favoriteItems } from '../favorite-items';
import { Grammar, GrammarBlock, Phrasal, plain } from '../grammar-api';
import { speaker } from '../speaker';

const LEVELS = [null, 'A1', 'A2', 'B1'];

@Component({
  imports: [RouterLink],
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
        <a class="button tab" routerLink="/gramatica" [queryParams]="{ ver: 'phrasal' }" [attr.aria-current]="ver() ? 'page' : null">Phrasal verbs</a>
      </nav>

      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" [placeholder]="ver() ? 'Buscar: give, rendirse…' : 'Buscar: condicional, would, pasiva…'"
          [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>

      <p role="alert" class="error">{{ error() || voice.error() || stars.error() }}</p>

      @if (ver()) {
        <div class="row" role="group" aria-label="Filtrar por nivel">
          @for (option of levels; track option) {
            <button type="button" class="chip" [attr.aria-pressed]="level() === option" (click)="level.set(option)">
              {{ option ?? 'todos' }}
            </button>
          }
        </div>
        <ul class="entries">
          @for (item of verbs(); track item.id) {
            <li>
              <button type="button" class="round" [attr.aria-label]="'Escuchar ' + item.verb"
                (click)="voice.say('/api/grammar/phrasal-verbs/' + item.id + '/audio')">▶</button>
              <div class="entry">
                <span><strong lang="en">{{ item.verb }}</strong> <span class="badge">{{ item.level }}</span></span>
                <span>{{ item.meaning }} · <span class="hint">{{ item.type }}</span></span>
                <span class="hint"><span lang="en">{{ item.en }}</span> · {{ item.es }}</span>
              </div>
              @if (stars.starred(); as starred) {
                <button type="button" class="round star" [attr.aria-pressed]="starred.has('phrasal:' + item.id)"
                  [attr.aria-label]="'Favorita: ' + item.verb" (click)="stars.toggle('phrasal:' + item.id)">
                  {{ starred.has('phrasal:' + item.id) ? '★' : '☆' }}
                </button>
              }
            </li>
          } @empty {
            @if (phrasals().length) { <li>No hay ninguno con esa búsqueda.</li> }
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
  /** `phrasal` shows the phrasal verbs instead of the guide. */
  readonly ver = input<string>();
  protected readonly session = inject(Session);
  protected readonly stars = favoriteItems();
  protected readonly levels = LEVELS;
  protected readonly query = signal('');
  protected readonly level = signal<string | null>(null);
  protected readonly blocks = signal<GrammarBlock[]>([]);
  protected readonly phrasals = signal<Phrasal[]>([]);
  protected readonly error = signal('');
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
  protected readonly verbs = computed(() => {
    const query = plain(this.query().trim());
    return this.phrasals()
      .filter((item) => !this.level() || item.level === this.level())
      .filter((item) => plain(`${item.verb} ${item.meaning} ${item.en} ${item.es}`).includes(query))
      .sort((a, b) => a.verb.localeCompare(b.verb, 'en'));
  });

  constructor() {
    const failed = (error: unknown) => this.error.set(errorMessage(error));
    this.grammar.guide().then(({ blocks }) => this.blocks.set(blocks), failed);
    this.grammar.phrasals().then((phrasals) => this.phrasals.set(phrasals), failed);
  }
}
