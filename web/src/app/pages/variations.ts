import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { Book, Books, Courses, Grade, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { focusNext } from '../focus';
import { Notebook } from '../notebook';
import { CommonOptions, PracticeTop } from '../practice-top';
import { Transcription } from '../transcriptions';
import { EarMark, Progress, Varied } from '../progress';

/**
 * «Variaciones»: from a phrase already seen, say or write another with one part changed. It is checked
 * against the written answer, or the person looks at it and gives their own verdict.
 */
@Component({
  imports: [PracticeTop, Transcription],
  template: `
    <div class="page">
      <app-practice-top [book]="book()" mode="variaciones" [detail]="'Variaciones'" [groups]="book() ? groups() : []" [error]="error()">
        <ol class="help-steps">
          <li>Ves una frase en {{ session.languageName(speak()).toLowerCase() }} y en {{ session.languageName(learn()).toLowerCase() }}.</li>
          <li>Te pedimos <strong>otra con una parte cambiada</strong>: dila en {{ session.languageName(learn()).toLowerCase() }} o escríbela.</li>
          <li>Compruebas la respuesta y pasas a la siguiente.</li>
        </ol>
        <p>Si la has dicho en voz alta, pulsa «Ya la he dicho» y pon tú la nota. No se graba nada.</p>
      </app-practice-top>
      @if (book()) {
        @if (item(); as one) {
          <div class="practice">
          <section class="list panel stack" aria-label="La frase de partida">
            <p class="hint">Partes de esta frase</p>
            <p [lang]="speak()">{{ one.phrase.source }}</p>
            <p [lang]="learn()"><strong>{{ one.phrase.target }}</strong></p>
            <app-transcription [text]="one.phrase.target" [lang]="learn()" />
            <button type="button" class="start" (click)="play(one.phrase.code)">▶ Escuchar</button>
          </section>
          <section class="trainer ear" aria-label="Variaciones">
            <span>Variación {{ index() + 1 }} de {{ items().length }}</span>
            <p>Ahora di en {{ session.languageName(learn()).toLowerCase() }}:</p>
            <p class="big" [lang]="speak()">{{ one.variant.source }}</p>
            @if (!revealed()) {
              <form class="stack" (submit)="check($event)">
                <label class="field">
                  <span>Escríbela</span>
                  <input name="answer" autocomplete="off" autocapitalize="off" spellcheck="false" [lang]="learn()" />
                </label>
                <button class="play">Comprobar</button>
              </form>
              <button type="button" (click)="reveal()">Ya la he dicho: ver la respuesta</button>
            } @else {
              <p class="big" [lang]="learn()">{{ one.variant.target }}</p>
              <app-transcription [text]="one.variant.target" [lang]="learn()" />
              <button type="button" (click)="play(one.phrase.code, one.variant.n)">▶ Escuchar la respuesta</button>
              @if (mark(); as result) {
                <p class="words" [lang]="learn()">
                  @for (word of result.words; track $index) { <span [class.missed]="!word.ok">{{ word.word }}</span> }
                </p>
                <p role="status">
                  @if (result.words.length) { <span class="total">{{ result.score }}</span>&ngsp; }
                  <strong>{{ verdicts[result.grade] }}</strong>
                </p>
                @if (result.words.length && result.grade !== 'bien') {
                  <button type="button" (click)="judge('bien')">Lo que he escrito también vale</button>
                }
                <button type="button" class="play" data-next (click)="next()">{{ index() + 1 < items().length ? 'Siguiente' : 'Terminar' }}</button>
              } @else {
                <p>¿Te había salido?</p>
                <div class="row">
                  <button type="button" data-next (click)="judge('bien')">Sí</button>
                  <button type="button" (click)="judge('casi')">Casi</button>
                  <button type="button" (click)="judge('repetir')">No</button>
                </div>
              }
            }
          </section>
          </div>
        } @else if (items().length) {
          <section class="panel stack" role="status">
            <h2>Has terminado</h2>
            <p>{{ good() }} de {{ items().length }} variaciones bien.</p>
            <button type="button" class="start" (click)="restart()">Otra vez</button>
          </section>
        } @else if (loaded()) {
          <p>Este libro no tiene variaciones en estos idiomas.</p>
        }
      }
    </div>
  `,
})
export class VariationsPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  private readonly progress = inject(Progress);
  private readonly notebook = inject(Notebook);
  readonly id = input.required<string>();
  readonly aprendizaje = input<string>();
  /** The only variations to practise, as «code:n», chosen in the statistics. */
  readonly frases = input<string>();
  protected readonly verdicts = { bien: 'Bien', casi: 'Casi', repetir: 'Para repetir' };
  protected readonly book = signal<Book | null>(null);
  private readonly phrases = signal<Varied[]>([]);
  protected readonly loaded = signal(false);
  private readonly only = signal<ReadonlySet<string> | null>(null);
  protected readonly items = computed(() =>
    this.phrases().flatMap((phrase) =>
      phrase.variants
        .filter((variant) => this.only()?.has(`${phrase.code}:${variant.n}`) ?? true)
        .map((variant) => ({ phrase, variant })),
    ),
  );
  protected readonly speak = computed(() => this.session.profile()!.speakLanguage);
  protected readonly learn = computed(() => this.session.profile()!.learnLanguage);
  protected readonly index = signal(0);
  protected readonly item = computed(() => this.items()[this.index()] ?? null);
  protected readonly revealed = signal(false);
  protected readonly mark = signal<EarMark | null>(null);
  protected readonly good = signal(0);
  protected readonly error = signal('');
  private readonly options = inject(CommonOptions);
  protected readonly groups = computed(() => [
    this.options.languages((speak, learn) => void this.changeLanguages(speak, learn)),
    this.options.extras(),
  ]);
  private readonly audio = new Audio();
  private sending = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.audio.pause());
  }

  ngOnInit() {
    if (this.frases()) this.only.set(new Set(this.frases()!.split(',')));
    void this.attempt(async () => {
      if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
      else this.session.course.set(null);
      this.book.set(await this.books.get(this.id()));
      await this.load();
    });
  }

  private async load() {
    this.phrases.set(await this.progress.variations(this.id()));
    this.loaded.set(true);
    this.restart();
  }

  private changeLanguages(speak: string, learn: string) {
    return this.attempt(async () => {
      await this.session.setPair(speak, learn);
      await this.load();
    });
  }

  protected restart() {
    this.audio.pause();
    this.index.set(0);
    this.good.set(0);
    this.clear();
  }

  private clear() {
    this.revealed.set(false);
    this.mark.set(null);
    this.error.set('');
  }

  /** The phrase it starts from, or with `n` one of its variations. */
  protected play(code: string, n?: number) {
    const path = n === undefined ? `phrases/${code}` : `variations/${code}/${n}`;
    this.audio.src = `/api/books/${this.id()}/${path}/audio/${this.learn()}`;
    this.audio.play().catch(() => this.error.set('No se ha podido reproducir. Inténtalo otra vez.'));
  }

  protected reveal() {
    this.revealed.set(true);
    focusNext('.trainer [data-next]');
  }

  protected check(event: Event) {
    event.preventDefault();
    const answer = String(new FormData(event.target as HTMLFormElement).get('answer') ?? '').trim();
    if (!answer) {
      this.error.set('Escribe la frase, o pulsa «ver la respuesta».');
      return;
    }
    void this.send({ answer });
  }

  protected judge(grade: Grade) {
    void this.send({ grade }).then((sent) => sent && this.next());
  }

  private async send(what: { answer?: string; grade?: Grade }) {
    if (this.sending) return false;
    this.sending = true;
    const { phrase, variant } = this.item()!;
    let sent = false;
    await this.attempt(async () => {
      const result = await this.progress.vary({
        bookId: this.id(),
        code: phrase.code,
        n: variant.n,
        courseId: this.session.course()?.id,
        ...what,
      });
      sent = true;
      if (result.grade === 'bien') this.good.update((good) => good + 1);
      // Changing one's mind about an answer already counted does not count it twice towards the day.
      if (!this.mark()) void this.notebook.practised(1).catch(() => {});
      this.mark.set(result);
      this.revealed.set(true);
      focusNext('.trainer [data-next]');
    });
    this.sending = false;
    return sent;
  }

  protected next() {
    this.audio.pause();
    this.clear();
    this.index.update((index) => index + 1);
    focusNext('.trainer input, main section.panel button');
  }

  private async attempt(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
