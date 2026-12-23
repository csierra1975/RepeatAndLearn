import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../api';
import { favoriteItems } from '../favorite-items';
import { Grammar, GuideLang, Topic } from '../grammar-api';
import { speaker } from '../speaker';
import { GrammarNoteBox } from '../grammar-note';
import { grammarNotes } from '../grammar-notes';

const KEY = 'grammar-lang';
const WORDS = {
  es: { examples: 'Ejemplos', mistakes: 'Errores típicos', related: 'Temas relacionados', save: '☆ Guardar tema', saved: '★ En favoritas' },
  en: { examples: 'Examples', mistakes: 'Typical mistakes', related: 'Related topics', save: '☆ Save topic', saved: '★ Saved' },
};

function storedLang(): GuideLang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

@Component({
  imports: [NgTemplateOutlet, RouterLink, GrammarNoteBox],
  template: `
    <div class="page">
      <a class="link back" routerLink="/gramatica">Volver a Gramática</a>
      <p role="alert" class="error">{{ error() || voice.error() || stars.error() || notes.error() }}</p>

      @if (topic(); as topic) {
        <header>
          <h1 [lang]="lang()">{{ topic[lang()].title }}</h1>
          <p class="hint">{{ topic[lang()].block }} · {{ topic.level }}</p>
          <div class="row">
            <div class="row" role="group" aria-label="Idioma de la explicación">
              <button type="button" class="chip" [attr.aria-pressed]="lang() === 'es'" (click)="choose('es')">Español</button>
              <button type="button" class="chip" [attr.aria-pressed]="lang() === 'en'" (click)="choose('en')">English</button>
            </div>
            @if (stars.starred(); as starred) {
              <button type="button" class="chip" [attr.aria-pressed]="starred.has('topic:' + topic.id)"
                (click)="stars.toggle('topic:' + topic.id)">
                {{ starred.has('topic:' + topic.id) ? words().saved : words().save }}
              </button>
            }
          </div>
        </header>

        <!-- The buttons of one paragraph: the other language, and listening to it. -->
        <ng-template #tools let-key>
          <span class="tools">
            <button type="button" class="round small" [attr.aria-pressed]="flipped().has(key)" (click)="flip(key)"
              [attr.aria-label]="shown(key) === 'es' ? 'Ver este párrafo en inglés' : 'Ver este párrafo en español'">
              {{ shown(key) === 'es' ? 'EN' : 'ES' }}
            </button>
            <button type="button" class="round small" aria-label="Escuchar este párrafo" (click)="listen(key)">▶</button>
          </span>
        </ng-template>

        <div class="columns">
          <div class="wide stack">
            <section class="summary stack">
              @for (line of topic.es.when; track $index) {
                <div class="para">
                  <p [lang]="shown('when-' + $index)">{{ topic[shown('when-' + $index)].when[$index] }}</p>
                  <ng-container *ngTemplateOutlet="tools; context: { $implicit: 'when-' + $index }" />
                </div>
              }
              @if (topic.es.form.length) {
                <dl class="form">
                  @for (row of topic.es.form; track $index) {
                    <div [lang]="shown('form-' + $index)">
                      <dt>{{ topic[shown('form-' + $index)].form[$index][0] }}</dt>
                      <dd>{{ topic[shown('form-' + $index)].form[$index][1] }}</dd>
                      <ng-container *ngTemplateOutlet="tools; context: { $implicit: 'form-' + $index }" />
                    </div>
                  }
                </dl>
              }
              @if (topic[lang()].table; as table) {
                <div class="table-box" [lang]="lang()">
                  <table>
                    <thead><tr>@for (cell of table.head; track $index) { <th scope="col">{{ cell }}</th> }</tr></thead>
                    <tbody>
                      @for (row of table.rows; track $index) {
                        <tr>@for (cell of row; track $index) { <td>{{ cell }}</td> }</tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>

            <h2>{{ words().examples }}</h2>
            <ul class="entries">
              @for (example of topic.examples; track $index) {
                <li>
                  <button type="button" class="round" [attr.aria-label]="'Escuchar: ' + example[0]"
                    (click)="voice.say(url(topic.id) + '/audio/' + $index)">▶</button>
                  <div class="entry">
                    <strong lang="en">{{ example[0] }}</strong>
                    <span class="hint" lang="es">{{ example[1] }}</span>
                  </div>
                </li>
              }
            </ul>

            <h2>{{ words().mistakes }}</h2>
            @for (mistake of topic.mistakes; track $index) {
              <div class="notice para">
                <p>
                  <s lang="en">{{ mistake[0] }}</s> → <strong lang="en">{{ mistake[1] }}</strong><br />
                  <span [lang]="shown('why-' + $index)">{{ topic[shown('why-' + $index)].why[$index] }}</span>
                </p>
                <ng-container *ngTemplateOutlet="tools; context: { $implicit: 'why-' + $index }" />
              </div>
            }
          </div>

          <aside class="side stack">
            <app-grammar-note [item]="'topic:' + topic.id" [notes]="notes" />
            <h2>{{ words().related }}</h2>
            <div class="row">
              @for (other of topic.related; track other.id) {
                <a class="button" [routerLink]="['/gramatica', other.id]">{{ other[lang()] }}</a>
              }
            </div>
          </aside>
        </div>
      }
    </div>
  `,
})
export class GrammarTopicPage {
  private readonly grammar = inject(Grammar);
  readonly tema = input.required<string>();
  protected readonly topic = signal<Topic | null>(null);
  protected readonly error = signal('');
  protected readonly voice = speaker();
  protected readonly stars = favoriteItems();
  protected readonly notes = grammarNotes();
  /** The language of the whole page, remembered on this device. */
  protected readonly lang = signal<GuideLang>(storedLang());
  /** Paragraphs shown in the other language. */
  protected readonly flipped = signal<ReadonlySet<string>>(new Set());
  protected readonly words = computed(() => WORDS[this.lang()]);

  constructor() {
    // The same component stays when moving to a related topic.
    effect(() => {
      const id = this.tema();
      untracked(() => {
        this.topic.set(null);
        this.error.set('');
        this.flipped.set(new Set());
        this.grammar.topic(id).then(
          (topic) => {
            if (id !== this.tema()) return;
            this.topic.set(topic);
            window.scrollTo(0, 0);
          },
          (error) => this.error.set(errorMessage(error)),
        );
      });
    });
  }

  protected url(id: string) {
    return `/api/grammar/topics/${id}`;
  }

  protected shown(key: string): GuideLang {
    const other = this.lang() === 'es' ? 'en' : 'es';
    return this.flipped().has(key) ? other : this.lang();
  }

  protected choose(lang: GuideLang) {
    this.lang.set(lang);
    this.flipped.set(new Set());
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // Without storage it is only forgotten on the next visit.
    }
  }

  protected flip(key: string) {
    this.flipped.update((all) => {
      const next = new Set(all);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  protected listen(key: string) {
    const topic = this.topic()!;
    const lang = this.shown(key);
    const count = topic[lang].parts[key] ?? 0;
    void this.voice.sayAll(Array.from({ length: count }, (_, n) => `${this.url(topic.id)}/speech/${lang}/${key}/${n}`));
  }
}
