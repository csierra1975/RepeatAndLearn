import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../api';
import { Grammar, Irregular, plain } from '../grammar-api';
import { speaker } from '../speaker';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page">
      <a class="link back" routerLink="/gramatica">Volver a Gramática</a>
      <header>
        <h1>Verbos irregulares</h1>
        <p class="hint">Infinitivo, pasado y participio</p>
      </header>
      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" placeholder="Buscar: go, gone, ir…" [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>
      <p role="alert" class="error">{{ error() || voice.error() }}</p>
      <ul class="entries">
        @for (verb of found(); track verb.id) {
          <li>
            <button type="button" class="round" [attr.aria-label]="'Escuchar ' + verb.base"
              (click)="voice.say('/api/grammar/irregular-verbs/' + verb.id + '/audio')">▶</button>
            <div class="entry">
              <strong lang="en">{{ verb.base }} · {{ verb.past }} · {{ verb.participle }}</strong>
              <span class="hint">{{ verb.meaning }}</span>
            </div>
          </li>
        } @empty {
          @if (verbs().length) { <li>No hay ningún verbo con esa búsqueda.</li> }
        }
      </ul>
    </div>
  `,
})
export class GrammarVerbsPage {
  protected readonly query = signal('');
  protected readonly verbs = signal<Irregular[]>([]);
  protected readonly error = signal('');
  protected readonly voice = speaker();
  protected readonly found = computed(() => {
    const query = plain(this.query().trim());
    return this.verbs().filter((v) => plain(`${v.base} ${v.past} ${v.participle} ${v.meaning}`).includes(query));
  });

  constructor() {
    inject(Grammar)
      .irregulars()
      .then(
        (verbs) => this.verbs.set(verbs),
        (error) => this.error.set(errorMessage(error)),
      );
  }
}
