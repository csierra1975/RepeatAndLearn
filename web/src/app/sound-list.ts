import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from './api';
import { Grammar, Sound, SoundGroup, plain, soundAudio } from './grammar-api';
import { MouthDrawing } from './mouth-drawing';
import { speaker } from './speaker';

const FILTERS: Record<string, (group: string, sound: Sound) => boolean> = {
  Todos: () => true,
  Difíciles: (_, sound) => sound.hard,
  Vocales: (group) => group.startsWith('Vocales'),
  Diptongos: (group) => group === 'Diptongos',
  Consonantes: (group) => group === 'Consonantes',
};

/** The tab of the sounds: every one of them, by group. */
@Component({
  selector: 'app-sound-list',
  imports: [RouterLink, MouthDrawing],
  template: `
    <div class="row" role="group" aria-label="Filtrar los sonidos">
      @for (name of filters; track name) {
        <button type="button" class="chip" [attr.aria-pressed]="filter() === name" (click)="filter.set(name)">{{ name }}</button>
      }
    </div>
    <p class="hint">Los 44 sonidos del inglés británico, el acento de la voz de la app. Toca uno para ver cómo se pronuncia.</p>
    <p role="alert" class="error">{{ error() || voice.error() }}</p>
    @for (group of found(); track group.name) {
      <section class="group">
        <h2>{{ group.name }} <small>{{ group.sounds.length }}</small></h2>
        <ul class="sound-cards">
          @for (sound of group.sounds; track sound.id) {
            <li>
              <button type="button" class="round" [attr.aria-label]="'Escuchar el sonido ' + sound.symbol" (click)="voice.say(audio(sound.id))">▶</button>
              <a [routerLink]="['/gramatica/fonetica', sound.id]">
                <span class="symbol ipa">{{ sound.symbol }}</span>
                <span class="about">
                  <b lang="en">{{ sound.word.slice(0, sound.word.indexOf(sound.mark)) }}<u>{{ sound.mark }}</u>{{ sound.word.slice(sound.word.indexOf(sound.mark) + sound.mark.length) }}</b>
                  <span class="hint">{{ sound.tip }}</span>
                  @if (sound.hard) { <span class="hard">Difícil</span> }
                </span>
                <app-mouth [symbol]="sound.symbol" view="small" />
              </a>
            </li>
          }
        </ul>
      </section>
    } @empty {
      @if (groups().length) { <p>No hay ningún sonido con esa búsqueda.</p> }
    }
  `,
  styles: `:host { display: contents; }`,
})
export class SoundList {
  readonly query = input('');
  protected readonly filters = Object.keys(FILTERS);
  protected readonly filter = signal('Todos');
  protected readonly groups = signal<SoundGroup[]>([]);
  protected readonly error = signal('');
  protected readonly voice = speaker();
  protected readonly audio = soundAudio;

  protected readonly found = computed(() => {
    // A sound can be written between bars, as in a dictionary.
    const query = plain(this.query().trim().replaceAll('/', ''));
    const wanted = FILTERS[this.filter()]!;
    return this.groups()
      .map((group) => ({
        name: group.name,
        sounds: group.sounds.filter(
          (sound) => wanted(group.name, sound) && plain(`${sound.symbol} ${sound.word} ${sound.tip} ${sound.words.map(([word]) => word).join(' ')}`).includes(query),
        ),
      }))
      .filter((group) => group.sounds.length);
  });

  constructor() {
    inject(Grammar).phonetics().then(
      (groups) => this.groups.set(groups),
      (error) => this.error.set(errorMessage(error)),
    );
  }
}
