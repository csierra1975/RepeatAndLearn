import { Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { Book, Books, Courses, Grade, Phrase, PhrasePage, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { focusNext } from '../focus';
import { rememberPractice } from '../last-practice';
import { Notebook } from '../notebook';
import { CommonOptions, PracticeTop } from '../practice-top';
import { Transcription } from '../transcriptions';
import { EarMark, Progress } from '../progress';

/**
 * «Oído»: a phrase is heard in the language being learned without seeing it. Write what you hear, or
 * say what it means to yourself and give your own verdict.
 */
@Component({
  imports: [PracticeTop, Transcription],
  template: `
    <div class="page">
      <app-practice-top [book]="book()" mode="oido" [detail]="detail()" [groups]="book() ? groups() : []" [error]="error()">
        <ol class="help-steps">
          <li>Oyes una frase en <strong>{{ session.languageName(learn()).toLowerCase() }}</strong>, sin verla. Puedes repetirla, también más despacio.</li>
          <li><strong>Escribe lo que has oído</strong>, o mira la respuesta y di si la habías entendido.</li>
          <li>Ves la frase escrita y su traducción, y pasas a la siguiente.</li>
        </ol>
        <p>Las que no entiendas cuentan en las estadísticas de Oído, aparte de los otros modos.</p>
      </app-practice-top>
      @if (book()) {
        @if (phrase(); as one) {
          <section class="trainer ear" aria-label="Oído">
            <span>Frase {{ index() + 1 }} de {{ phrases().length }}</span>
            <div class="row">
              <button type="button" class="play" (click)="play(1)">▶ Escuchar</button>
              <button type="button" (click)="play(0.75)">Más despacio</button>
            </div>
            @if (!revealed()) {
              <form class="stack" (submit)="check($event)">
                <label class="field">
                  <span>Escribe lo que oyes en {{ session.languageName(learn()).toLowerCase() }}</span>
                  <input #answer name="answer" autocomplete="off" autocapitalize="off" spellcheck="false" [lang]="learn()" />
                </label>
                <button class="play">Comprobar</button>
              </form>
              <button type="button" (click)="reveal()">No escribir: ver la respuesta</button>
            } @else {
              <p class="big" [lang]="learn()">{{ one.text[learn()] }}</p>
              <app-transcription [text]="one.text[learn()]!" [lang]="learn()" />
              <p [lang]="speak()">{{ one.text[speak()] }}</p>
              @if (mark(); as result) {
                <p class="words" [lang]="learn()">
                  @for (word of result.words; track $index) { <span [class.missed]="!word.ok">{{ word.word }}</span> }
                </p>
                @if (result.words.length && result.grade !== 'bien') { <p class="small">Las resaltadas son las que no has escrito.</p> }
                <p role="status">
                  @if (result.words.length) { <span class="total">{{ result.score }}</span>&ngsp; }
                  <strong>{{ verdicts[result.grade] }}</strong>
                </p>
                <button type="button" class="play" data-next (click)="next()">{{ index() + 1 < phrases().length ? 'Siguiente frase' : 'Terminar' }}</button>
              } @else {
                <p>¿La habías entendido?</p>
                <div class="row">
                  <button type="button" data-next (click)="judge('bien')">Sí</button>
                  <button type="button" (click)="judge('casi')">Casi</button>
                  <button type="button" (click)="judge('repetir')">No</button>
                </div>
              }
            }
          </section>
        } @else if (finished()) {
          <section class="panel stack" role="status">
            <h2>Has terminado</h2>
            <p>{{ good() }} de {{ phrases().length }} frases entendidas.</p>
            <div class="row">
              <button type="button" (click)="restart()">Otra vez</button>
              @if (!only() && data()!.page < data()!.pages) {
                <button type="button" class="primary" (click)="load(data()!.page + 1)">Página siguiente</button>
              }
            </div>
          </section>
        } @else if (data()) {
          <p>No hay frases con traducción a este idioma en esta página.</p>
        }
        @if (data(); as page) {
          @if (page.pages > 1 && !only()) {
            <nav class="row center" aria-label="Páginas">
              <button type="button" [disabled]="page.page === 1" (click)="load(page.page - 1)">Página anterior</button>
              <button type="button" [disabled]="page.page === page.pages" (click)="load(page.page + 1)">Página siguiente</button>
            </nav>
          }
        }
      }
    </div>
  `,
})
export class EarPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  private readonly progress = inject(Progress);
  private readonly notebook = inject(Notebook);
  private readonly answer = viewChild<ElementRef<HTMLInputElement>>('answer');
  readonly id = input.required<string>();
  readonly aprendizaje = input<string>();
  readonly pagina = input<string>();
  /** Codes of the only phrases to hear, chosen in the statistics. */
  readonly frases = input<string>();
  protected readonly verdicts = { bien: 'Bien entendida', casi: 'Casi', repetir: 'Para repetir' };
  protected readonly book = signal<Book | null>(null);
  protected readonly data = signal<PhrasePage | null>(null);
  protected readonly only = signal<ReadonlySet<string> | null>(null);
  protected readonly speak = computed(() => this.session.profile()!.speakLanguage);
  protected readonly learn = computed(() => this.session.profile()!.learnLanguage);
  protected readonly phrases = computed<Phrase[]>(() =>
    (this.data()?.phrases ?? []).filter((phrase) => phrase.text[this.speak()] && phrase.text[this.learn()]),
  );
  protected readonly index = signal(0);
  protected readonly phrase = computed(() => this.phrases()[this.index()] ?? null);
  protected readonly revealed = signal(false);
  protected readonly mark = signal<EarMark | null>(null);
  protected readonly good = signal(0);
  protected readonly finished = computed(() => this.phrases().length > 0 && this.index() >= this.phrases().length);
  protected readonly error = signal('');
  protected readonly detail = computed(() => {
    const page = this.data();
    return 'Oído' + (!page ? '' : this.only() ? ' · las que se te resisten' : ` · página ${page.page} de ${page.pages}`);
  });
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
      const page = Number(this.pagina());
      await this.load(Number.isInteger(page) && page > 0 ? page : 1);
    });
  }

  private changeLanguages(speak: string, learn: string) {
    this.restart();
    return this.attempt(() => this.session.setPair(speak, learn));
  }

  protected async load(page: number) {
    await this.attempt(async () => {
      const only = this.only();
      if (only) {
        // The hard ones can be anywhere in the book, so the whole of it is read.
        const all = await this.books.randomPhrases(this.id(), null);
        this.data.set({ ...all, page: 1, pages: 1, phrases: all.phrases.filter((phrase) => only.has(phrase.id)) });
      } else {
        const data = await this.books.phrases(this.id(), page, true);
        this.data.set(data);
        const book = this.book()!;
        rememberPractice(this.session.profile()!.email, {
          bookId: book.id,
          title: book.standard ? book.title : bookName(book),
          mode: 'oido',
          page: data.page,
          pages: data.pages,
          course: this.session.course()?.id,
        });
      }
      this.restart();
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

  protected play(rate: number) {
    const phrase = this.phrase()!;
    this.audio.src = `/api/books/${this.id()}/phrases/${phrase.code ?? phrase.id}/audio/${this.learn()}`;
    this.audio.defaultPlaybackRate = rate;
    this.audio.play().catch(() => this.error.set('No se ha podido reproducir. Inténtalo otra vez.'));
    this.answer()?.nativeElement.focus();
  }

  protected reveal() {
    this.revealed.set(true);
    focusNext('.trainer [data-next]');
  }

  protected check(event: Event) {
    event.preventDefault();
    const answer = String(new FormData(event.target as HTMLFormElement).get('answer') ?? '').trim();
    if (!answer) {
      this.error.set('Escribe lo que has oído, o pulsa «ver la respuesta».');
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
    const phrase = this.phrase()!;
    let sent = false;
    await this.attempt(async () => {
      const result = await this.progress.answer({
        bookId: this.id(),
        code: phrase.code ?? phrase.id,
        courseId: this.session.course()?.id,
        ...what,
      });
      sent = true;
      if (result.grade === 'bien') this.good.update((good) => good + 1);
      this.mark.set(result);
      this.revealed.set(true);
      focusNext('.trainer [data-next]');
      // Like the daily goal elsewhere, a failure here does not interrupt the practice.
      void this.notebook.practised(1).catch(() => {});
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
