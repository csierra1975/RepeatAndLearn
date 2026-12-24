import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../api';
import { Expression, Grammar, Sound, soundAudio } from '../grammar-api';
import { MouthDrawing } from '../mouth-drawing';
import { phonemes } from '../phonemes';
import { Sounds } from '../sounds';
import { speaker } from '../speaker';

type Grouped = Sound & { group: string };
const KINDS: Record<string, string> = { 'Vocales cortas': 'Vocal corta', 'Vocales largas': 'Vocal larga', Diptongos: 'Diptongo', Consonantes: 'Consonante' };

/** One sound: how the mouth goes, what it sounds like and words to try it with. */
@Component({
  imports: [RouterLink, MouthDrawing],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/gramatica" [queryParams]="{ ver: 'fonetica' }">Volver a Fonética</a>
      <p role="alert" class="error">{{ error() || voice.error() }}</p>

      @if (sound(); as sound) {
        <header class="row between">
          <div>
            <h1 class="big-ipa ipa">/{{ sound.symbol }}/</h1>
            <p class="hint">
              {{ kind() }}@if (sound.voiced !== undefined) { · {{ sound.voiced ? 'sonora' : 'sorda' }} } · como en <b lang="en">{{ sound.word }}</b>
            </p>
          </div>
          <div class="row">
            <button type="button" class="primary" (click)="voice.say(audio(sound.id))">▶ Sonido</button>
            <button type="button" (click)="voice.say(audio(sound.id, sound.word))">▶ {{ sound.word }}</button>
          </div>
        </header>
        <p>{{ sound.description }}</p>

        <div class="columns">
          <div class="wide stack">
            <section class="summary">
              <div class="mouths">
                <figure><app-mouth [symbol]="sound.symbol" /><figcaption>De lado</figcaption></figure>
                <figure><app-mouth [symbol]="sound.symbol" view="front" /><figcaption>De frente</figcaption></figure>
              </div>
              <ul class="key">
                <li><span class="contact"></span>Punto de contacto</li>
                <li><span class="sign air">←</span>Aire</li>
                <li><span class="sign">≈</span>{{ sound.voiced === false ? 'Sin ondas: la garganta no vibra' : 'Vibra la garganta' }}</li>
              </ul>
            </section>

            <h2>Cómo se pronuncia</h2>
            <ol class="numbered">
              @for (step of sound.steps; track step) {
                <li><span>{{ step }}</span></li>
              }
            </ol>
          </div>

          <div class="side stack">
            <h2>A qué suena</h2>
            <p>
              @for (piece of like(); track $index) {
                @if ($odd) { <b>{{ piece }}</b> } @else { <span>{{ piece }}</span> }
              }
            </p>
            <p class="notice">
              <b>Error típico.</b>&ngsp;
              @for (piece of mistake(); track $index) {
                @if ($odd) { <b>{{ piece }}</b> } @else { <span>{{ piece }}</span> }
              }
            </p>

            <h2>Palabras</h2>
            <ul class="entries">
              @for (word of sound.words; track word[0]) {
                <li>
                  <button type="button" class="round" [attr.aria-label]="'Escuchar ' + word[0]" (click)="voice.say(audio(sound.id, word[0]))">▶</button>
                  <div class="entry">
                    <span><strong lang="en">{{ word[0] }}</strong> &nbsp;<span class="ipa">{{ word[1] }}</span></span>
                    <span class="hint">{{ word[2] }}</span>
                  </div>
                </li>
              }
            </ul>

            @if (sound.pairs.length) {
              <h2>No las confundas</h2>
              @for (pair of sound.pairs; track $index) {
                <div class="pair-row">
                  @for (word of pair; track $index) {
                    <button type="button" lang="en" (click)="voice.say(audio(sound.id, word))">▶ {{ word }}</button>
                  }
                </div>
              }
            }
            @if (other(); as other) {
              <a class="link" [routerLink]="['/gramatica/fonetica', other.sound.id]">/{{ other.sound.symbol }}/ · {{ other.why }}</a>
            }

            @if (expressions().length) {
              <h2>Expresiones con este sonido</h2>
              <ul class="entries">
                @for (item of expressions(); track item.key) {
                  <li>
                    <button type="button" class="round" [attr.aria-label]="'Escuchar ' + item.text" (click)="say(item)">▶</button>
                    <div class="entry">
                      <strong lang="en">{{ item.text }}</strong>
                      <span class="ipa">{{ item.ipa }}</span>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class GrammarSoundPage {
  /** From the address. */
  readonly sonido = input.required<string>();
  private readonly all = signal(new Map<string, Grouped>());
  private readonly everyExpression = signal<Expression[]>([]);
  protected readonly error = signal('');
  protected readonly voice = speaker();
  protected readonly audio = soundAudio;

  protected readonly sound = computed(() => [...this.all().values()].find((sound) => sound.id === this.sonido()));
  protected readonly kind = computed(() => KINDS[this.sound()!.group]);
  /** The explanation marks what goes in bold as <b>…</b>: the odd pieces. */
  protected readonly like = computed(() => this.sound()!.like.split(/<\/?b>/));
  protected readonly mistake = computed(() => this.sound()!.mistake.split(/<\/?b>/));
  protected readonly other = computed(() => {
    const see = this.sound()?.see;
    const sound = see && this.all().get(see[0]);
    return sound ? { sound, why: see[1] } : null;
  });
  /** A few of the phrasal verbs and idioms that have the sound. */
  protected readonly expressions = computed(() => {
    const symbol = this.sound()?.symbol;
    return this.everyExpression()
      .filter((item) => item.ipa && phonemes(item.ipa).some((part) => part.symbol === symbol))
      .slice(0, 3);
  });

  constructor() {
    const failed = (error: unknown) => this.error.set(errorMessage(error));
    inject(Sounds).bySymbol().then((sounds) => {
      this.all.set(sounds);
      if (!this.sound()) this.error.set('No encontramos ese sonido.');
    }, failed);
    inject(Grammar).expressions('en').then((expressions) => this.everyExpression.set(expressions), failed);
    // Going to the sound next to it keeps the page, so it starts again at the top.
    effect(() => {
      this.sonido();
      window.scrollTo(0, 0);
    });
  }

  protected say(item: Expression) {
    void this.voice.say(`/api/grammar/expressions/${encodeURIComponent(item.key)}/audio/0`);
  }
}
