import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { Grammar, Irregular, plain } from '../grammar-api';
import { speaker } from '../speaker';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/gramatica">Volver a Gramática</a>
      <header>
        <h1>Verbos irregulares</h1>
        <p class="hint">{{ lang === 'fr' ? 'Presente, participio, imperfecto, futuro y subjuntivo' : 'Infinitivo, pasado y participio' }}</p>
      </header>
      <label class="field">
        <span class="unseen">Buscar</span>
        <input type="search" [placeholder]="lang === 'fr' ? 'Buscar: aller, vais, ir…' : 'Buscar: go, gone, ir…'" [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>
      <p role="alert" class="error">{{ error() || voice.error() }}</p>
      <ul class="entries">
        @for (verb of found(); track verb.id) {
          <li>
            <button type="button" class="round" [attr.aria-label]="'Escuchar ' + verb.title"
              (click)="voice.say('/api/grammar/irregular-verbs/' + verb.id + '/audio?lang=' + lang)">▶</button>
            <div class="entry">
              <strong [lang]="lang">{{ verb.title }}</strong>
              <span class="hint">{{ verb.meaning }}</span>
              @if (verb.lines.length) {
                <dl class="form">
                  @for (line of verb.lines; track line[0]) {
                    <div><dt>{{ line[0] }}</dt><dd [lang]="lang">{{ line[1] }}</dd></div>
                  }
                </dl>
              }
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
  protected readonly lang = inject(Session).grammar() ?? 'en';
  protected readonly query = signal('');
  protected readonly verbs = signal<Irregular[]>([]);
  protected readonly error = signal('');
  protected readonly voice = speaker();
  protected readonly found = computed(() => {
    const query = plain(this.query().trim());
    return this.verbs().filter((v) => plain(`${v.title} ${v.meaning} ${v.lines.flat().join(' ')}`).includes(query));
  });

  constructor() {
    inject(Grammar)
      .irregulars(this.lang)
      .then(
        (verbs) => this.verbs.set(verbs),
        (error) => this.error.set(errorMessage(error)),
      );
  }
}
