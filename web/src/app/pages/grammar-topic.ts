import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../api';
import { favoriteItems } from '../favorite-items';
import { Grammar, Topic } from '../grammar-api';
import { speaker } from '../speaker';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page">
      <a class="link back" routerLink="/gramatica">Volver a Gramática</a>
      <p role="alert" class="error">{{ error() || voice.error() || stars.error() }}</p>

      @if (topic(); as topic) {
        <header>
          <h1>{{ topic.title }}</h1>
          <p class="hint">{{ topic.block }} · {{ topic.level }}</p>
          @if (stars.starred(); as starred) {
            <button type="button" class="chip" [attr.aria-pressed]="starred.has('topic:' + topic.id)"
              (click)="stars.toggle('topic:' + topic.id)">
              {{ starred.has('topic:' + topic.id) ? '★ En favoritas' : '☆ Guardar tema' }}
            </button>
          }
        </header>
        <div class="columns">
          <div class="wide stack">
            <section class="summary stack">
              @for (line of topic.when; track line) { <p>{{ line }}</p> }
              @if (topic.form.length) {
                <dl class="form">
                  @for (row of topic.form; track row[0]) {
                    <div><dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd></div>
                  }
                </dl>
              }
              @if (topic.table; as table) {
                <div class="table-box">
                  <table>
                    <thead><tr>@for (cell of table.head; track cell) { <th scope="col">{{ cell }}</th> }</tr></thead>
                    <tbody>
                      @for (row of table.rows; track row[0]) {
                        <tr>@for (cell of row; track $index) { <td>{{ cell }}</td> }</tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>

            <h2>Ejemplos</h2>
            <ul class="entries">
              @for (example of topic.examples; track example[0]) {
                <li>
                  <button type="button" class="round" [attr.aria-label]="'Escuchar: ' + example[0]"
                    (click)="voice.say('/api/grammar/topics/' + topic.id + '/audio/' + $index)">▶</button>
                  <div class="entry">
                    <strong lang="en">{{ example[0] }}</strong>
                    <span class="hint">{{ example[1] }}</span>
                  </div>
                </li>
              }
            </ul>

            <h2>Errores típicos</h2>
            @for (mistake of topic.mistakes; track mistake[0]) {
              <p class="notice">
                <s lang="en">{{ mistake[0] }}</s> → <strong lang="en">{{ mistake[1] }}</strong><br />{{ mistake[2] }}
              </p>
            }
          </div>

          <aside class="side stack">
            <h2>Temas relacionados</h2>
            <div class="row">
              @for (other of topic.related; track other.id) {
                <a class="button" [routerLink]="['/gramatica', other.id]">{{ other.title }}</a>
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

  constructor() {
    // The same component stays when moving to a related topic.
    effect(() => {
      const id = this.tema();
      untracked(() => {
        this.topic.set(null);
        this.error.set('');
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
}
