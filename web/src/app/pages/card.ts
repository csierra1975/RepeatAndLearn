import { track } from '../telemetry';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { CardPicture } from '../card-picture';
import { CardWord } from '../card-words';
import { CardContent, Cards } from '../cards-api';
import { about, fichaTime } from '../estimate';
import { focusNext } from '../focus';
import { ICONS, Icon } from '../icon';
import { Notebook, wordKey } from '../notebook';
import { speaker } from '../speaker';
import { Transcriptions } from '../transcriptions';

/** How many words are asked for in each test. */
const ROUND = 10;

/** Where to go on from with the keyboard in a test. */
const FIRST_POINT = '.card-test .picture button';

function shuffled<T>(list: T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

interface Test {
  words: CardWord[];
  index: number;
  /** What was pressed for the current word. */
  answer: CardWord | null;
  failed: CardWord[];
}

/** One ficha: its drawing with the names of things, what each one means and a test of finding them. */
@Component({
  imports: [RouterLink, CardPicture, Icon],
  template: `
    <div class="page">
      @if (aprendizaje()) { <a class="button go-back" [routerLink]="['/aprendizajes', aprendizaje()]">Volver al aprendizaje</a> }
      @else { <a class="button go-back" routerLink="/fichas" [queryParams]="{ idioma: session.libraryQuery(pair().to) }">Volver a Fichas</a> }
      <p role="alert" class="error">{{ error() || voice.error() }}</p>

      @if (card(); as card) {
        @let drawing = shown()!;
        <header class="row between">
          <div>
            <h1>{{ card.title }}</h1>
            <p class="hint"><span [lang]="pair().to">{{ card.translation }}</span> · {{ drawing.words.length }} palabras · {{ time(drawing.words.length) }}</p>
            <p class="hint" role="status">{{ studied() }}</p>
          </div>
          <div class="row card-actions">
            @if (test()) {
              <button type="button" (click)="test.set(null)">Dejar la prueba</button>
            } @else {
              <button type="button" [attr.aria-pressed]="hidden()" (click)="hidden.set(!hidden())"><app-icon [path]="eye" />{{ narrow() ? (hidden() ? 'Ver' : 'Ocultar') : hidden() ? 'Ver nombres' : 'Ocultar nombres' }}</button>
              <button type="button" class="primary" (click)="start(drawing.words)">Ponte a prueba</button>
              <a class="button" [routerLink]="['/pdf/ficha', id()]" [queryParams]="{ idioma: idioma(), aprendizaje: aprendizaje() }"><app-icon [path]="icons.download" />Exportar PDF</a>
            }
          </div>
        </header>

        @if (card.drawings.length > 1 && !test()) {
          <div class="card-groups" role="group" aria-label="Qué se ve">
            @for (option of card.drawings; track option.id) {
              <button type="button" class="chip" [attr.aria-pressed]="option === drawing" (click)="show(option.id)">{{ option.title }}</button>
            }
          </div>
        }

        @if (test(); as test) {
          @if (test.words[test.index]; as wanted) {
            <div class="card-test">
              <section class="card-ask">
                <div class="row between"><span>{{ test.index + 1 }} de {{ test.words.length }}</span><span>{{ right(test) }} {{ right(test) === 1 ? 'acierto' : 'aciertos' }}</span></div>
                <span class="card-bar" aria-hidden="true"><span [style.width.%]="((test.index + 1) / test.words.length) * 100"></span></span>
                <p>Toca en el dibujo:</p>
                <div class="card-wanted">
                  <button type="button" class="round" aria-label="Escuchar la palabra" (click)="say(wanted)">▶</button>
                  <strong [lang]="pair().to">{{ wanted.text }}</strong>
                </div>
              </section>
              <app-card-picture [drawing]="drawing" [lang]="pair().to" [name]="card.title" marks="points" [states]="marked()" (choose)="answer($event)" />
              <div role="status">
                @if (test.answer; as answer) {
                  @if (answer === wanted) {
                    <p class="card-result good"><b>¡Muy bien!</b> <b [lang]="pair().to">{{ wanted.text }}</b> es «{{ wanted.meaning }}».</p>
                  } @else {
                    <p class="card-result"><b>Casi.</b> Has tocado <b [lang]="pair().to">{{ answer.text }}</b> ({{ answer.meaning }}). <b [lang]="pair().to">{{ wanted.text }}</b> es «{{ wanted.meaning }}», en verde en el dibujo.</p>
                  }
                }
              </div>
              @if (test.answer) {
                <button type="button" class="primary" data-next (click)="next()">{{ test.index + 1 === test.words.length ? 'Ver el resultado' : 'Siguiente' }}</button>
              }
            </div>
          } @else {
            <section class="summary stack">
              <h2 tabindex="-1" data-result>{{ test.failed.length ? 'Has encontrado ' + right(test) + ' de ' + test.words.length : '¡Las has encontrado todas!' }}</h2>
              @if (test.failed.length) {
                <p>Repasa estas:</p>
                <ul class="card-words">
                  @for (word of test.failed; track word.key) {
                    <li><button type="button" (click)="say(word)"><span class="round" aria-hidden="true">▶</span><span><strong [lang]="pair().to">{{ word.text }}</strong><span class="hint">{{ word.meaning }}</span></span></button></li>
                  }
                </ul>
              }
              <div class="row">
                @if (test.failed.length) {
                  <button type="button" class="primary" (click)="start(test.failed)">Repetir las falladas</button>
                }
                <button type="button" [class.primary]="!test.failed.length" (click)="start(drawing.words)">Otra prueba</button>
                <button type="button" (click)="this.test.set(null)">Volver al dibujo</button>
              </div>
            </section>
          }
        } @else {
          <div class="card-view" [class.tall]="drawing.box[3] > drawing.box[2]">
            <app-card-picture [drawing]="drawing" [lang]="pair().to" [name]="card.title" [marks]="hidden() || narrow() ? 'numbers' : 'names'" [chosen]="chosen()?.key ?? null" (choose)="pick($event)" />
            <div class="card-side">
              @if (chosen(); as word) {
                @let kept = saved(word);
                <section class="card-chosen" aria-live="polite">
                  <button type="button" class="round" aria-label="Escuchar la palabra" (click)="say(word)">▶</button>
                  <div>
                    <strong [lang]="pair().to">{{ word.text }}</strong>
                    @if (transcriptions.of(pair().to, word.text); as ipa) { <span class="ipa">{{ ipa }}</span> }
                    <p>{{ word.meaning }}</p>
                    <p><button type="button" class="card-example" [lang]="pair().to" (click)="say(word, true)">▶ {{ word.example }}</button>
                      <span class="hint">{{ word.exampleMeaning }}</span></p>
                  </div>
                  <button type="button" class="round star" [attr.aria-pressed]="!!kept" [disabled]="saving()" (click)="toggle(word)"
                    [attr.aria-label]="kept ? 'Quitar del vocabulario' : 'Guardar en el vocabulario'">{{ kept ? '★' : '☆' }}</button>
                </section>
              }
              <ul class="card-words">
                @for (word of drawing.words; track word.key; let i = $index) {
                  <li [class.now]="word === chosen()">
                    <button type="button" (click)="pick(word)">
                      <span class="number">{{ i + 1 }}</span><span class="round" aria-hidden="true">▶</span>
                      <span>
                        <strong [lang]="pair().to"><span [class.veil]="hidden() && word !== chosen()" [attr.aria-hidden]="hidden() && word !== chosen()">{{ word.text }}</span></strong>
                        <span class="hint">{{ word.meaning }}</span>
                      </span>
                      @if (aprendizaje() && word.learned) { <span class="learned" title="Aprendida"><span aria-hidden="true">✓</span><span class="unseen">Aprendida</span></span> }
                    </button>
                  </li>
                }
              </ul>
            </div>
          </div>
        }
      } @else if (!error()) {
        <p role="status">Cargando…</p>
      }
    </div>
  `,
})
export class CardPage {
  protected readonly time = (words: number) => about(fichaTime(words));
  /** From the address: the ficha, and which of its drawings. */
  readonly id = input.required<string>();
  /** The aprendizaje it was opened from, which is where the words learnt are shown. */
  readonly aprendizaje = input<string>();
  protected readonly session = inject(Session);
  /** The language chosen in the Biblioteca, when it was opened from there. */
  readonly idioma = input<string>();
  private readonly cards = inject(Cards);
  protected readonly pair = computed(() =>
    this.aprendizaje() || !this.idioma() ? this.cards.practised() : this.cards.inLibrary(this.session.libraryLanguage(this.idioma())),
  );
  protected readonly transcriptions = inject(Transcriptions);
  protected readonly voice = speaker();
  private readonly notebook = inject(Notebook);
  protected readonly eye = ICONS.translations;
  protected readonly icons = ICONS;
  protected readonly card = signal<CardContent | null>(null);
  protected readonly error = signal('');
  /** How much of the ficha has been pressed, which is what completes it. */
  protected readonly studied = computed(() => {
    const card = this.card();
    if (!card) return '';
    const total = card.drawings.reduce((sum, drawing) => sum + drawing.words.length, 0);
    const times = card.passes === 1 ? '1 vez' : `${card.passes} veces`;
    if (!card.seen.length) return card.passes ? `Ficha completada ${times}` : `Pulsa las ${total} palabras para completar la ficha`;
    return `Palabras pulsadas: ${card.seen.length} de ${total}` + (card.passes ? ` · completada ${times}` : '');
  });
  private readonly part = signal('');
  protected readonly shown = computed(() => {
    const drawings = this.card()?.drawings;
    return drawings?.find((drawing) => drawing.id === this.part()) ?? drawings?.[0];
  });
  protected readonly chosen = signal<CardWord | null>(null);
  protected readonly hidden = signal(false);
  protected readonly saving = signal(false);
  protected readonly test = signal<Test | null>(null);
  /** On a phone the names do not fit on the drawing. */
  private readonly small = matchMedia('(max-width: 700px)');
  protected readonly narrow = signal(this.small.matches);
  protected readonly marked = computed(() => {
    const test = this.test();
    if (!test?.answer) return {};
    return { [test.answer.key]: 'bad' as const, [test.words[test.index]!.key]: 'good' as const };
  });

  constructor() {
    effect((stop) => {
      const change = () => this.narrow.set(this.small.matches);
      this.small.addEventListener('change', change);
      stop(() => this.small.removeEventListener('change', change));
    });
    effect(() => {
      const id = this.id();
      this.session.pairSaved();
      untracked(() => void this.open(id));
    });
  }

  /** What is saved goes to the notebook of the language seen, so it is made the active one before. */
  private async open(id: string) {
    const saved = this.session.pairSaved();
    try {
      if (this.idioma() && !this.aprendizaje()) await this.session.practise(this.pair().from, this.pair().to);
    } catch (error) {
      this.error.set(errorMessage(error));
      return;
    }
    // A change of languages opens it again by itself.
    if (saved === this.session.pairSaved()) await this.read(id);
  }

  private async read(id: string) {
    try {
      const card = await this.cards.one(id, this.pair());
      if (id !== this.id()) return;
      this.test.set(null);
      this.card.set(card);
      this.show(this.shown()!.id);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected show(part: string) {
    this.part.set(part);
    this.choose(this.shown()!.words[0]!);
  }

  private choose(word: CardWord) {
    this.chosen.set(word);
    this.transcriptions.ask(this.pair().to, word.text);
  }

  protected pick(word: CardWord) {
    this.choose(word);
    this.say(word);
    this.press(word);
  }

  private press(word: CardWord) {
    const id = this.id();
    this.cards.seen(id, this.pair().to, word.key).then(
      (studied) => {
        const card = this.card();
        if (card?.id !== id) return;
        if (studied.passes > card.passes) track('ficha_completada', { familia: card.id });
        this.card.set({ ...card, ...studied });
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  protected say(word: CardWord, example = false) {
    void this.voice.say(this.cards.audio(this.id(), this.pair().to, word.key, example));
  }

  protected saved = (word: CardWord) => this.notebook.saved().get(wordKey(this.pair().to, word.text));

  protected async toggle(word: CardWord) {
    this.error.set('');
    this.saving.set(true);
    try {
      const kept = this.saved(word);
      await (kept ? this.notebook.removeWord(kept.id) : this.notebook.addWord(word.text, this.pair().to, word.meaning));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected start(words: CardWord[]) {
    const test = { words: shuffled(words).slice(0, ROUND), index: 0, answer: null, failed: [] };
    this.test.set(test);
    this.say(test.words[0]!);
    focusNext(FIRST_POINT);
  }

  protected right = ({ index, answer, failed }: Test) => index + (answer ? 1 : 0) - failed.length;

  protected answer(answer: CardWord) {
    const test = this.test()!;
    if (test.answer) return;
    const wanted = test.words[test.index]!;
    this.test.set({ ...test, answer, failed: answer === wanted ? test.failed : [...test.failed, wanted] });
    this.say(wanted);
    focusNext('.card-test [data-next]');
    if (answer === wanted) this.press(wanted);
    if (answer !== wanted || wanted.learned) return;
    this.cards.learned(this.id(), this.pair().to, [wanted.key]).then(
      () => (wanted.learned = true),
      (error) => this.error.set(errorMessage(error)),
    );
  }

  protected next() {
    const test = this.test()!;
    this.test.set({ ...test, index: test.index + 1, answer: null });
    const word = test.words[test.index + 1];
    if (word) this.say(word);
    focusNext(word ? FIRST_POINT : '[data-result]');
  }
}
