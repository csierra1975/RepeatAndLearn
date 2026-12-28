import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { Book, Books, Courses, Grade, Session, errorMessage } from '../api';
import { bookName } from '../book-name';
import { focusNext } from '../focus';
import { Notebook } from '../notebook';
import { CommonOptions, PracticeTop } from '../practice-top';
import { Transcription } from '../transcriptions';
import { Dialogue, EarMark, Progress } from '../progress';
import { studySign } from '../study-signs';

/**
 * «Conversación»: the person takes one of the two roles of a written dialogue. The other role is said
 * by the app; on their turn they see what to say in their own language, say or write it and check.
 */
@Component({
  imports: [PracticeTop, Transcription],
  template: `
    <div class="page">
      <app-practice-top [book]="book()" mode="conversacion" [detail]="'Conversación'" [groups]="book() ? groups() : []" [error]="error()">
        <ol class="help-steps">
          <li>Eliges un diálogo y uno de sus dos papeles.</li>
          <li>El otro papel lo dice la aplicación.</li>
          <li>Cuando te toca, ves tu frase en {{ session.languageName(speak()).toLowerCase() }}: <strong>dila en {{ session.languageName(learn()).toLowerCase() }}</strong> o escríbela, y compruébala.</li>
        </ol>
        <p>Al terminar puedes repetirlo con el otro papel. No se graba nada.</p>
      </app-practice-top>
      @if (book()) {
        @if (dialogue(); as talk) {
          <div class="practice">
          <div class="list stack">
          <div class="row between">
            <h2>{{ talk.title }}</h2>
            <button type="button" (click)="leave()">Cambiar de diálogo</button>
          </div>
          <ol class="entries talk" aria-label="Diálogo">
            @for (line of said(); track $index) {
              <li>
                <div class="phrase">
                  <span class="hint">{{ line.who === role() ? 'Tú' : talk.roles[line.who] }}</span>
                  <span [lang]="learn()">{{ line.target }}</span>
                  <app-transcription [text]="line.target" [lang]="learn()" />
                  <span class="hint" [lang]="speak()">{{ line.source }}</span>
                </div>
                <button type="button" class="round" [attr.aria-label]="'Escuchar: ' + line.target" (click)="play($index)">▶</button>
              </li>
            }
          </ol>
          </div>
          @if (turn(); as mine) {
            <section class="trainer ear" aria-label="Tu turno" tabindex="-1">
              <p>Te toca. Di en {{ session.languageName(learn()).toLowerCase() }}:</p>
              <p class="big" [lang]="speak()">{{ mine.source }}</p>
              @if (!revealed()) {
                <form class="stack" (submit)="check($event)">
                  <label class="field">
                    <span>Escríbela</span>
                    <input name="answer" maxlength="1000" required data-ask="Escribe la frase, o pulsa «ver la respuesta»." autocomplete="off" autocapitalize="off" spellcheck="false" [lang]="learn()" />
                  </label>
                  <button class="play">Comprobar</button>
                </form>
                <button type="button" (click)="reveal()">Ya la he dicho: ver la respuesta</button>
              } @else {
                <p class="big" [lang]="learn()">{{ mine.target }}</p>
                <app-transcription [text]="mine.target" [lang]="learn()" />
                <button type="button" (click)="play(index())">▶ Escuchar la respuesta</button>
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
                  <button type="button" class="play" data-next (click)="next()">Seguir</button>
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
          } @else {
            <section class="list panel stack" role="status">
              <h2>Fin del diálogo</h2>
              <p>{{ good() }} de {{ turns() }} frases tuyas bien.</p>
              <button type="button" class="start" (click)="start(talk, role() === 'a' ? 'b' : 'a')">Repetirlo con el otro papel</button>
              <button type="button" (click)="leave()">Elegir otro diálogo</button>
            </section>
          }
          </div>
        } @else if (dialogues().length) {
          <p>Elige un diálogo y el papel que quieres hacer.</p>
          <ul class="modes">
            @for (talk of dialogues(); track talk.id) {
              <li class="panel stack">
                <strong>{{ talk.title }}</strong>
                <div class="row">
                  <button type="button" (click)="start(talk, 'a')">Soy {{ talk.roles.a.toLowerCase() }}</button>
                  <button type="button" (click)="start(talk, 'b')">Soy {{ talk.roles.b.toLowerCase() }}</button>
                </div>
              </li>
            }
          </ul>
        } @else if (loaded()) {
          <p>Esta situación no tiene diálogos en estos idiomas.</p>
        }
      }
    </div>
  `,
})
export class ConversationPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  private readonly progress = inject(Progress);
  private readonly notebook = inject(Notebook);
  readonly id = input.required<string>();
  readonly aprendizaje = input<string>();
  protected readonly verdicts = { bien: 'Bien', casi: 'Casi', repetir: 'Para repetir' };
  protected readonly book = signal<Book | null>(null);
  protected readonly dialogues = signal<Dialogue[]>([]);
  protected readonly loaded = signal(false);
  protected readonly dialogue = signal<Dialogue | null>(null);
  protected readonly role = signal<'a' | 'b'>('a');
  protected readonly index = signal(0);
  /** The lines already said, which stay in view. */
  protected readonly said = computed(() => this.dialogue()?.lines.slice(0, this.index()) ?? []);
  /** The line the person has to say now; null once the dialogue is over. */
  protected readonly turn = computed(() => this.dialogue()?.lines[this.index()] ?? null);
  protected readonly turns = computed(() => this.dialogue()?.lines.filter((line) => line.who === this.role()).length ?? 0);
  protected readonly speak = computed(() => this.session.profile()!.speakLanguage);
  protected readonly learn = computed(() => this.session.profile()!.learnLanguage);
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
  /** Lines of the other role waiting to be heard, one after the other. */
  private queue: number[] = [];
  private sending = false;

  constructor() {
    this.audio.onended = () => this.playQueued();
    inject(DestroyRef).onDestroy(() => this.hush());
  }

  ngOnInit() {
    void this.attempt(async () => {
      if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
      else this.session.course.set(null);
      this.book.set(await this.books.get(this.id()));
      await this.load();
    });
  }

  private async load() {
    this.leave();
    this.dialogues.set(await this.progress.conversations(this.id()));
    this.loaded.set(true);
  }

  private changeLanguages(speak: string, learn: string) {
    return this.attempt(async () => {
      await this.session.setPair(speak, learn);
      await this.load();
    });
  }

  protected start(dialogue: Dialogue, role: 'a' | 'b') {
    this.hush();
    this.dialogue.set(dialogue);
    this.role.set(role);
    this.good.set(0);
    this.index.set(0);
    this.advance();
  }

  protected leave() {
    this.hush();
    this.dialogue.set(null);
  }

  /** Says the lines of the other role until it is the person's turn or the end. */
  private advance() {
    this.revealed.set(false);
    this.mark.set(null);
    this.error.set('');
    const { lines } = this.dialogue()!;
    let at = this.index();
    while (at < lines.length && lines[at]!.who !== this.role()) this.queue.push(at++);
    this.index.set(at);
    focusNext('.trainer.ear, main section.panel button');
    if (this.audio.paused) this.playQueued();
  }

  private playQueued() {
    const line = this.queue.shift();
    if (line !== undefined) this.say(line);
  }

  private hush() {
    this.queue = [];
    this.audio.pause();
  }

  protected play(line: number) {
    this.queue = [];
    this.say(line);
  }

  private say(line: number) {
    studySign();
    this.audio.src = `/api/books/${this.id()}/conversations/${this.dialogue()!.id}/${line}/audio?lang=${this.learn()}`;
    this.audio.play().catch(() => this.error.set('No se ha podido reproducir. Pulsa ▶ junto a la frase.'));
  }

  protected reveal() {
    this.hush();
    this.revealed.set(true);
    focusNext('.trainer [data-next]');
  }

  protected check(event: Event) {
    event.preventDefault();
    const answer = String(new FormData(event.target as HTMLFormElement).get('answer')).trim();
    void this.send({ answer });
  }

  protected judge(grade: Grade) {
    void this.send({ grade }).then((sent) => sent && this.next());
  }

  private async send(what: { answer?: string; grade?: Grade }) {
    if (this.sending) return false;
    this.sending = true;
    let sent = false;
    await this.attempt(async () => {
      const result = await this.progress.converse({
        bookId: this.id(),
        dialogue: this.dialogue()!.id,
        line: this.index(),
        courseId: this.session.course()?.id,
        ...what,
      });
      sent = true;
      // A second verdict on the same line replaces the first, so it is not counted twice.
      const before = this.mark();
      if (result.grade === 'bien' && before?.grade !== 'bien') this.good.update((good) => good + 1);
      if (!before) void this.notebook.practised(1).catch(() => {});
      this.hush();
      this.mark.set(result);
      this.revealed.set(true);
      focusNext('.trainer [data-next]');
    });
    this.sending = false;
    return sent;
  }

  protected next() {
    this.hush();
    this.index.update((index) => index + 1);
    this.advance();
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
