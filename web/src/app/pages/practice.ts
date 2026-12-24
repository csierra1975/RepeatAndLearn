import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, Books, Courses, Grade, Phrase, PhrasePage, Rhythm, RunSummary, Session, TranslationStatus, VoiceResult, errorMessage } from '../api';
import { microphone } from '../mic';
import { browserClock, webAudioSound } from '../audio';
import { Player, PlayerState, Timing, Track } from '../player';
import { bookName, levelName } from '../book-name';
import { rememberPractice } from '../last-practice';
import { Notebook } from '../notebook';
import { Grammar, Match, Target } from '../grammar-api';
import { Tip } from '../tip';
import { WordCard } from '../word-card';
import { Words } from '../words';
import { Transcription, Transcriptions } from '../transcriptions';

const RHYTHMS: { id: Rhythm; name: string; timing?: Timing }[] = [
  { id: 'lento', name: 'Lento', timing: { think: 4, calm: 1, rest: 1.5 } },
  { id: 'normal', name: 'Normal', timing: { think: 2, calm: 0.8, rest: 1 } },
  { id: 'rapido', name: 'Rápido', timing: { think: 1.2, calm: 0.7, rest: 0.5 } },
  { id: 'muy-rapido', name: 'Muy rápido', timing: { think: 0.6, calm: 0.6, rest: 0.3 } },
  { id: 'ultrarrapido', name: 'Ultrarrápido', timing: { think: 0.2, calm: 0.5, rest: 0 } },
  { id: 'personalizado', name: 'Personalizado' },
];
function readFlag(key: string) {
  try {
    return localStorage.getItem(key) === 'yes';
  } catch {
    return false;
  }
}

const CUSTOM = [
  { key: 'think', label: 'Segundos para pensar', min: 0 },
  { key: 'calm', label: 'Segundos antes de la respuesta', min: 0.5 },
  { key: 'rest', label: 'Segundos entre frases', min: 0 },
] as const;

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17.5v.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
  stats: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  mode: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  listen: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z',
  voice: 'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  ordered: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  random: 'M3 7h4l10 10h4M3 17h4L17 7h4M18 4l3 3-3 3M18 14l3 3-3 3',
  review: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5',
  languages: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  translations: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  phonetics: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6',
  grade: 'M5 12l5 5L20 7',
};

interface Option {
  icon: string;
  name: string;
  hint: string;
  on: boolean;
  press: () => void;
}

/** Choices that go together: one of them, or as many as wanted. */
interface OptionGroup {
  key: 'voice' | 'order' | 'languages' | 'extras';
  title: string;
  how: string;
  icon: string;
  /** What is chosen now. */
  value: string;
  note?: string;
  options: Option[];
}

type Dialog =
  | { kind: 'help' }
  | { kind: 'options'; group: OptionGroup['key'] }
  | { kind: 'edit'; phrase: Phrase }
  | { kind: 'delete-phrase'; phrase: Phrase }
  | { kind: 'note'; phrase: Phrase }
  /** After one phrase alone: go on from the next one, or start again? */
  | { kind: 'resume'; next: number }
  | { kind: 'grammar'; text: string; match: Match };

@Component({
  imports: [NgTemplateOutlet, RouterLink, Tip, Transcription, WordCard, Words],
  templateUrl: './practice.html',
})
export class PracticePage implements OnInit {
  protected readonly session = inject(Session);
  private readonly grammar = inject(Grammar);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  private readonly notebook = inject(Notebook);
  private readonly dialogElement = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');

  readonly id = input('');
  /** «favoritas» or «repaso»: phrases of several books instead of one book. */
  readonly mezcla = input<string>();
  protected readonly mixed = computed(() => !!this.mezcla());
  /** Words left to go over after today's phrases. */
  protected readonly wordsLeft = signal(0);
  /** The statistics open the practice on a page, with only some of its phrases, or mixed. */
  readonly pagina = input<string>();
  /** In today's review, only the failed phrases or only the favourites. */
  readonly solo = input<'falladas' | 'favoritas'>();
  readonly frases = input<string>();
  readonly orden = input<string>();
  /** The aprendizaje the book was opened from. */
  readonly aprendizaje = input<string>();
  private readonly courses = inject(Courses);
  protected readonly levelName = levelName;
  protected readonly book = signal<Book | null>(null);
  protected readonly heading = computed(() =>
    this.mezcla() === 'repaso' ? 'Repaso de hoy' : this.mixed() ? 'Mis favoritas' : this.book() ? bookName(this.book()!) : '',
  );
  protected readonly data = signal<PhrasePage | null>(null);
  protected readonly shown = signal<ReadonlySet<string>>(new Set());
  /** The ones shown because their answer has sounded, not because someone asked to see them. */
  private readonly heard = new Set<string>();
  /** Phrases whose note is unfolded. */
  protected readonly notes = signal(new Set<string>());
  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly speak = computed(() => this.session.profile()!.speakLanguage);
  protected readonly learn = computed(() => this.session.profile()!.learnLanguage);
  protected readonly allShown = computed(() => {
    const phrases = this.data()?.phrases ?? [];
    return phrases.length > 0 && phrases.every((phrase) => this.shown().has(phrase.id));
  });
  protected readonly range = computed(() => {
    const data = this.data();
    if (this.mixed()) {
      const total = data?.phrases.length ?? 0;
      return total === 1 ? '1 frase' : total ? `${total} frases` : 'No hay ninguna frase';
    }
    if (this.order() === 'review') {
      const due = data?.phrases.length ?? 0;
      return due === 1 ? '1 frase para repasar hoy' : due ? `${due} frases para repasar hoy` : 'Hoy no te toca repasar ninguna frase';
    }
    if (!data?.phrases.length) {
      return this.book()?.phraseCount ? 'Todavía no hay frases traducidas a este idioma' : 'Este libro no tiene frases';
    }
    if (this.order() === 'random') return `${data.phrases.length} de ${data.total} frases, mezcladas`;
    const first = (data.page - 1) * this.book()!.phrasesPerPage + 1;
    return `Frases ${first} a ${first + data.phrases.length - 1} de ${data.total}`;
  });

  /** The language of the pair that a book may not have in every phrase. */
  protected readonly otherLanguage = computed(() =>
    this.learn() === this.book()?.baseLanguage ? this.speak() : this.learn(),
  );
  /** Some phrases of the book are left out for want of a translation. */
  protected readonly lacking = computed(() => {
    const book = this.book();
    return !!book && (book.languages[this.otherLanguage()] ?? 0) < book.phraseCount;
  });

  protected readonly steps = [
    { name: 'Escucha', tip: 'Suena la frase en el idioma de partida' },
    { name: 'Tu turno', tip: 'Una pausa para que digas la frase en el idioma que aprendes' },
    { name: 'Compara', tip: 'Suena la respuesta y se muestra escrita' },
  ];
  protected readonly rhythms = RHYTHMS;
  protected readonly custom = CUSTOM;
  protected readonly order = signal<'ordered' | 'random' | 'review'>('ordered');
  protected readonly random = computed(() => this.order() === 'random');
  protected readonly count = signal<number | null>(null);
  private readonly sound = webAudioSound();
  protected readonly playback = signal<PlayerState>({
    playing: false, index: -1, step: null, length: 0, single: false, seq: 0,
  });
  private readonly player = new Player(
    this.sound,
    browserClock,
    () => this.timing(),
    (state) => this.onPlayback(state),
    (error) => this.error.set(errorMessage(error, 'No se ha podido reproducir. Inténtalo otra vez.')),
    {
      turn: (track, seconds, answer, signal) =>
        this.session.profile()!.correction ? this.listenTurn(track.id, seconds, answer, signal) : null,
      rate: (track, signal) => (this.selfGrade() && !this.session.profile()!.correction ? this.askVerdict(track.id, signal) : null),
      finished: () => {
        void this.finishRun();
        this.finishListening();
      },
      practised: (track) => {
        this.showHeard(track.id);
        if (!this.session.profile()!.correction) this.listened.add(track.id);
        void this.notebook.practised(1).catch(() => {});
      },
    },
  );
  /** Asking «¿Te ha salido?» after each phrase. Off unless chosen, and remembered on this device. */
  protected readonly selfGrade = signal(readFlag('self-grade'));
  /** Answers the question on screen, when there is one. */
  protected readonly verdict = signal<((grade: Grade) => void) | null>(null);
  protected readonly transcriptions = inject(Transcriptions);
  protected readonly icons = ICONS;
  /** Every choice about how to practise, in the order they are shown. */
  protected readonly groups = computed<OptionGroup[]>(() => {
    const correction = this.session.profile()!.correction;
    const order = this.order();
    const due = this.book()?.due;
    const pair = [this.speak(), this.learn()];
    if (this.speak() !== this.session.profile()!.baseLanguage) pair.reverse();
    const [own, other] = pair as [string, string];
    const direction = (from: string, to: string): Option => ({
      icon: ICONS.languages,
      name: `${this.session.languageName(from)} → ${this.session.languageName(to)}`,
      hint: `Oyes la frase en ${this.session.languageName(from).toLowerCase()} y la dices en ${this.session.languageName(to).toLowerCase()}`,
      on: this.speak() === from,
      press: () => this.setDirection(from, to),
    });
    const one = (group: Omit<OptionGroup, 'how' | 'icon' | 'value'>, how = 'elige una'): OptionGroup => {
      const chosen = group.options.find((option) => option.on)!;
      return { ...group, how, icon: chosen.icon, value: chosen.name };
    };
    const extras: Option[] = [
      { icon: ICONS.translations, name: 'Traducciones', hint: 'Muestra el texto traducido de todas las frases', on: this.allShown(), press: () => this.toggleAll() },
      { icon: ICONS.phonetics, name: 'Fonética', hint: 'Escribe debajo de cada traducción cómo suena', on: this.transcriptions.show(), press: () => this.transcriptions.setShow(!this.transcriptions.show()) },
    ];
    if (!correction) {
      extras.push({ icon: ICONS.grade, name: 'Ponerme nota', hint: 'Tras cada frase, la práctica espera a que digas si te ha salido. Las que no, vuelven en el repaso', on: this.selfGrade(), press: () => this.toggleSelfGrade() });
    }
    const groups: OptionGroup[] = [
      one({
        key: 'voice',
        title: 'Tu voz',
        note: correction ? 'Tu voz se envía solo para pasarla a texto y no se guarda: quedan ese texto y tu nota.' : undefined,
        options: [
          { icon: ICONS.listen, name: 'Solo escuchar', hint: 'La pausa es para ti: no se graba ni se puntúa. Se cuentan las páginas que haces enteras y en orden', on: !correction, press: () => this.setCorrection(false) },
          { icon: ICONS.voice, name: 'Corregir mi voz', hint: 'Graba lo que dices en tu turno y le pone nota, para tus estadísticas', on: correction, press: () => this.setCorrection(true) },
        ],
      }),
    ];
    if (!this.mixed()) {
      groups.push(
        one({
          key: 'order',
          title: 'Qué frases',
          options: [
            { icon: ICONS.ordered, name: 'En orden', hint: 'Las frases del libro, página a página. La página entera cuenta como un intento en las estadísticas', on: order === 'ordered', press: () => this.setOrder('ordered') },
            { icon: ICONS.random, name: 'Al azar', hint: 'Frases de todo el libro, mezcladas. Puedes elegir cuántas. Cuentan para tu repaso, pero no como intento de una página', on: order === 'random', press: () => this.setOrder('random') },
            { icon: ICONS.review, name: 'Repaso de hoy' + (due ? ` (${due})` : ''), hint: 'Solo las que hoy te toca volver a decir. Las que salen mal vuelven mañana y las que salen bien, cada vez más tarde', on: order === 'review', press: () => this.setOrder('review') },
          ],
        }),
      );
    }
    groups.push(
      one({ key: 'languages', title: 'Idioma', options: [direction(own, other), direction(other, own)] }, 'elige uno'),
      {
        key: 'extras',
        title: 'Añadir',
        how: 'las que quieras',
        icon: ICONS.translations,
        value: extras.filter((option) => option.on).map((option) => option.name).join(', ') || 'Nada',
        options: extras,
      },
    );
    return groups;
  });
  private readonly mic = microphone();
  protected readonly results = signal<ReadonlyMap<string, VoiceResult | 'pending' | 'failed'>>(new Map());
  protected readonly summary = signal<RunSummary | null>(null);
  /** When repeating the phrases that are left, only these sound. */
  protected readonly only = signal<ReadonlySet<string> | null>(null);
  /** The voice session of what is on screen: one per page, order and language pair. */
  private run: { id: Promise<string>; pauses: number; uploads: Promise<unknown>[] } | null = null;
  /** Phrases paused or looked at before answering. */
  private readonly paused = new Set<string>();
  private readonly peeked = new Set<string>();
  /** Phrases gone through with «Solo escuchar» since the page was last counted. */
  private readonly listened = new Set<string>();
  /** Phrases that can be practised: they have a text in both languages. */
  private readonly tracks = computed<Track[]>(() => {
    const speak = this.speak();
    const learn = this.learn();
    const audio = (phrase: Phrase, lang: string) =>
      `/api/books/${phrase.bookId ?? this.id()}/phrases/${phrase.code ?? phrase.id}/audio/${lang}`;
    const only = this.only();
    return (this.data()?.phrases ?? [])
      .filter((phrase) => phrase.text[speak] && phrase.text[learn] && (!only || only.has(phrase.id)))
      .map((phrase) => ({
        id: phrase.id,
        source: audio(phrase, speak),
        target: audio(phrase, learn),
      }));
  });
  protected readonly playable = computed(() => new Set(this.tracks().map((track) => track.id)));
  protected readonly missing = computed(() => (this.data()?.phrases.length ?? 0) - this.tracks().length);
  /** The phrase shown in the trainer panel. */
  protected readonly current = computed(() => {
    const id = this.tracks()[Math.max(this.playback().index, 0)]?.id;
    return this.data()?.phrases.find((phrase) => phrase.id === id) ?? null;
  });
  private wakeLock: WakeLockSentinel | null = null;
  /** Progress of the machine translation of the languages being practised. */
  protected readonly translating = signal<{ lang: string; status: TranslationStatus } | null>(null);
  private readonly bookId = computed(() => this.book()?.id);
  private watch = 0;
  /** True while the page on screen lacks phrases that have been translated since it was loaded. */
  private stale = false;

  constructor() {
    // Favourites, notes and what is due belong to the aprendizaje, so another one reads them again.
    let saved = this.session.pairSaved();
    effect(() => {
      const now = this.session.pairSaved();
      if (now === saved) return;
      saved = now;
      untracked(() => void this.attempt(() => this.load(this.data()?.page ?? 1)));
    });
    // A new page, order, language or a correction stops the playback.
    effect(() => {
      const tracks = this.tracks();
      untracked(() => {
        this.sound.clear();
        this.player.setTracks(tracks);
        this.mic.close();
      });
    });
    // Results belong to one page, order and language pair.
    effect(() => {
      this.speak();
      this.learn();
      untracked(() => this.newSession());
    });
    // Practising a language the book does not have yet translates it.
    effect(() => {
      const id = this.bookId();
      const langs = [this.speak(), this.learn()];
      untracked(() => {
        if (id) void this.translate(id, langs);
      });
    });
    const keepAwake = () => void this.keepAwake(this.playback().playing);
    document.addEventListener('visibilitychange', keepAwake);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', keepAwake);
      this.watch++;
      this.player.reset();
      this.sound.close();
      this.mic.close();
    });
    const state = this.router.currentNavigation()?.extras.state;
    if (state?.['added'] !== undefined) {
      this.notice.set(`Frases añadidas: ${state['added']}. Repetidas, que no se han añadido: ${state['duplicates']}.`);
    }
  }

  private async translate(id: string, langs: string[]) {
    const watch = ++this.watch;
    this.translating.set(null);
    try {
      for (const lang of langs) {
        const book = this.book()!;
        // In a book of one's own, only the languages meant for all of it are completed by themselves.
        if (lang === book.baseLanguage || (!book.standard && !book.targets.includes(lang))) continue;
        let status = await this.books.translation(id, lang);
        if (status.status === 'done') continue;
        status = await this.books.translate(id, lang);
        let done = -1;
        while (watch === this.watch && status.status !== 'done') {
          this.translating.set({ lang, status });
          if (status.status === 'error') return;
          if (status.status === 'pending') status = await this.books.translate(id, lang);
          await new Promise((resolve) => setTimeout(resolve, 1500));
          this.stale ||= status.done > done;
          done = status.done;
          // Show new translations, but never under someone who is practising.
          if (this.stale && this.lacking() && this.order() === 'ordered' && !this.playback().playing) await this.refresh();
          status = await this.books.translation(id, lang);
        }
        if (watch !== this.watch) return;
        this.translating.set(null);
        if (!this.playback().playing) await this.refresh();
      }
    } catch (error) {
      if (watch === this.watch) this.error.set(errorMessage(error));
    }
  }

  private async refresh() {
    this.stale = false;
    await this.load(this.data()?.page ?? 1);
  }

  protected retry() {
    void this.translate(this.book()!.id, [this.speak(), this.learn()]);
  }

  private timing(): Timing {
    const me = this.session.profile()!;
    return RHYTHMS.find((rhythm) => rhythm.id === me.rhythm)?.timing ?? me;
  }

  private onPlayback(state: PlayerState) {
    const before = this.playback();
    this.playback.set(state);
    if (state.step === 'listen' && state.seq !== before.seq) this.hideHeard(state);
    if (state.playing !== before.playing) {
      void this.keepAwake(state.playing);
      // The microphone is only open while a page is being practised.
      if (!state.playing) this.mic.close();
    }
    if (state.playing && state.index !== before.index && matchMedia('(min-width: 800px)').matches) {
      const id = this.tracks()[state.index]?.id;
      document.getElementById(`phrase-${id}`)?.scrollIntoView({ block: 'nearest' });
    }
  }

  /** Once the answer has sounded there is no point in hiding its text. */
  private showHeard(id: string) {
    if (this.shown().has(id)) return;
    this.heard.add(id);
    this.shown.update((shown) => new Set(shown).add(id));
  }

  /** Practising a phrase again hides its answer again, and those still to come, unless someone asked to see them. */
  private hideHeard({ index, single }: PlayerState) {
    const again = this.tracks()
      .slice(index, single ? index + 1 : undefined)
      .filter((track) => this.heard.delete(track.id));
    if (!again.length) return;
    this.shown.update((shown) => {
      const next = new Set(shown);
      for (const { id } of again) next.delete(id);
      return next;
    });
  }

  private setShown(ids: string[]) {
    this.heard.clear();
    this.shown.set(new Set(ids));
  }

  /** Keeps the screen on while a page sounds; phones stop the audio when it goes off. */
  private async keepAwake(on: boolean) {
    try {
      if (on && (!this.wakeLock || this.wakeLock.released)) {
        this.wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
        if (!this.playback().playing) await this.wakeLock?.release();
      } else if (!on) {
        await this.wakeLock?.release();
        this.wakeLock = null;
      }
    } catch {
      // Not supported or refused: practice works the same.
    }
  }

  private newSession() {
    this.run = null;
    this.results.set(new Map());
    this.summary.set(null);
    this.paused.clear();
    this.peeked.clear();
    this.listened.clear();
  }

  private setResult(id: string, result: VoiceResult | 'pending' | 'failed') {
    this.results.update((results) => new Map(results).set(id, result));
  }

  protected result(id: string): VoiceResult | null {
    const result = this.results().get(id);
    return typeof result === 'object' ? result : null;
  }

  /** Records your turn and sends it to be marked, without holding up the answer. */
  private async listenTurn(phraseId: string, seconds: number, answer: number, signal: AbortSignal) {
    if (this.shown().has(phraseId)) this.peeked.add(phraseId);
    const silence = Math.min(1, Math.max(0.5, this.timing().calm));
    let recording;
    try {
      recording = await this.mic.listen({ seconds, answer, silence }, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      // Without a microphone the practice goes on, and the phrase gets no mark.
      this.mic.close();
      this.error.set('No podemos oírte. Comprueba que has dado permiso para usar el micrófono.');
      await browserClock.sleep(seconds, signal);
      return false;
    }
    this.run ??= {
      id: this.books
        .startRun(
          this.mixed() ? null : this.id(),
          !this.mixed() && this.order() === 'ordered' ? this.data()!.page : null,
          this.session.course()?.id,
        )
        .then((run) => run.runId),
      pauses: 0,
      uploads: [],
    };
    const run = this.run;
    const penalties = { paused: this.paused.delete(phraseId), peeked: this.peeked.delete(phraseId) };
    this.setResult(phraseId, 'pending');
    run.uploads.push(
      run.id
        .then((id) => this.books.sendVoice(id, phraseId, recording.audio, penalties))
        .then(
          (result) => this.run === run && this.setResult(phraseId, result),
          (error) => {
            if (this.run !== run) return;
            this.setResult(phraseId, 'failed');
            this.error.set(errorMessage(error));
          },
        ),
    );
    return recording.endedBySilence;
  }

  private async finishRun() {
    const run = this.run;
    if (!run) return;
    await Promise.all(run.uploads);
    if (this.run !== run) return;
    this.run = null;
    await this.attempt(async () => this.summary.set(await this.books.finishRun(await run.id, run.pauses)));
  }

  /** Counts a page gone through whole, in order and without the voice correction. */
  private finishListening() {
    const page = this.data()!.page;
    if (this.mixed() || this.order() !== 'ordered' || this.only()) return;
    if (!this.tracks().every((track) => this.listened.has(track.id))) return;
    this.listened.clear();
    // Like the daily goal, a failure here does not interrupt the practice.
    this.books.listened(this.id(), page, this.session.course()?.id).catch(() => {});
  }

  private askVerdict(trackId: string, signal: AbortSignal) {
    const phrase = this.data()!.phrases.find((one) => one.id === trackId)!;
    return new Promise<void>((resolve, reject) => {
      const stop = () => {
        this.verdict.set(null);
        reject(signal.reason);
      };
      signal.addEventListener('abort', stop, { once: true });
      this.verdict.set((grade) => {
        signal.removeEventListener('abort', stop);
        this.verdict.set(null);
        // A press is also what lets a phone go on making sound.
        this.sound.unlock();
        this.books.selfGrade(phrase.phraseId, grade).catch((error) => this.error.set(errorMessage(error)));
        resolve();
      });
    });
  }

  protected toggleSelfGrade() {
    const on = !this.selfGrade();
    this.player.pause();
    this.selfGrade.set(on);
    try {
      localStorage.setItem('self-grade', on ? 'yes' : 'no');
    } catch {
      // Without storage it is asked for each time.
    }
  }

  protected repeatMissing(ids: string[]) {
    this.newSession();
    this.only.set(new Set(ids));
    this.sound.unlock();
    // The effect that follows the tracks has not run yet, so set them before playing.
    this.player.setTracks(this.tracks());
    this.player.togglePage();
  }

  protected setCorrection(correction: boolean) {
    this.player.pause();
    void this.attempt(() => this.session.setRhythm({ correction }));
    // Ask for the microphone now, from the press, so it does not interrupt the first turn.
    if (correction) this.mic.open().then(() => this.mic.close(), () => this.error.set('No podemos oírte. Comprueba que has dado permiso para usar el micrófono.'));
  }

  // Browsers only let audio start from a press, so every play handler unlocks it first.
  protected togglePage() {
    this.sound.unlock();
    this.error.set('');
    const state = this.playback();
    const id = this.current()?.id;
    if (state.playing && id && this.session.profile()!.correction) {
      if (state.step === 'listen' || state.step === 'turn') this.paused.add(id);
      if (this.run) this.run.pauses++;
    }
    if (!state.playing) this.summary.set(null);
    if (state.single && state.index >= 0) {
      this.player.pause();
      const next = state.index + 1;
      if (next < this.tracks().length) return this.open({ kind: 'resume', next });
      return this.player.playFrom(0);
    }
    this.player.togglePage();
  }

  protected resume(from: number) {
    this.close();
    this.sound.unlock();
    this.summary.set(null);
    this.player.playFrom(from);
  }

  /** The number on screen of a track, counting the phrases that do not sound. */
  protected numberOf(track: number): number {
    const id = this.tracks()[track]?.id;
    return this.data()!.phrases.findIndex((phrase) => phrase.id === id) + 1;
  }

  protected toggleRow(phraseId: string) {
    this.sound.unlock();
    this.error.set('');
    this.player.toggleRow(this.tracks().findIndex((track) => track.id === phraseId));
  }

  protected repeat() {
    this.sound.unlock();
    this.error.set('');
    this.player.repeat();
  }

  protected isSounding(phraseId: string) {
    return this.playback().playing && this.current()?.id === phraseId;
  }

  protected setRhythm(event: Event) {
    void this.attempt(() => this.session.setRhythm({ rhythm: (event.target as HTMLSelectElement).value as Rhythm }));
  }

  protected setSeconds(key: 'think' | 'calm' | 'rest', event: Event) {
    const field = event.target as HTMLInputElement;
    if (field.value === '' || !field.checkValidity()) return;
    void this.attempt(() => this.session.setRhythm({ [key]: field.valueAsNumber }));
  }

  protected setOrder(order: 'ordered' | 'random' | 'review') {
    this.order.set(order);
    this.goTo(1);
  }

  protected setCount(event: Event) {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    this.count.set(Number.isInteger(value) && value > 0 ? value : null);
    this.goTo(1);
  }

  ngOnInit() {
    if (this.orden() === 'azar') this.order.set('random');
    if (this.frases()) this.only.set(new Set(this.frases()!.split(',')));
    const page = Number(this.pagina());
    void this.attempt(async () => {
      await this.courses.enter(this.aprendizaje());
      await this.load(Number.isInteger(page) && page > 0 ? page : 1);
    });
  }

  private async attempt(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  /** The text to show when a phrase has none in the language spoken. */
  protected original(phrase: Phrase): string {
    return phrase.text[this.book()?.baseLanguage ?? ''] ?? Object.values(phrase.text)[0] ?? '';
  }

  protected async toggleFavorite(phrase: Phrase) {
    const favorite = !phrase.favorite;
    await this.attempt(async () => {
      await this.notebook.setFavorite(phrase.phraseId, favorite);
      this.change(phrase.id, { favorite });
    });
  }

  private change(id: string, changes: Partial<Phrase>) {
    this.data.update(
      (data) => data && { ...data, phrases: data.phrases.map((phrase) => (phrase.id === id ? { ...phrase, ...changes } : phrase)) },
    );
  }

  private async load(page: number) {
    if (this.mixed()) {
      const review = this.mezcla() === 'repaso';
      const only = this.solo() === 'falladas' ? 'failed' : this.solo() === 'favoritas' ? 'favorites' : undefined;
      const phrases = review ? await this.notebook.review(only) : (await this.notebook.favorites()).phrases;
      this.data.set({ page: 1, pages: 1, total: phrases.length, phrases: phrases.map((phrase) => ({ ...phrase, id: phrase.phraseId })) });
      if (review) this.wordsLeft.set((await this.notebook.summary()).review.words);
      return;
    }
    const book = await this.books.get(this.id());
    this.book.set(book);
    this.data.set(
      this.order() === 'random'
        ? await this.books.randomPhrases(book.id, this.count())
        : this.order() === 'review'
          ? await this.books.duePhrases(book.id)
          : await this.books.phrases(book.id, page, true),
    );
    if (this.order() === 'ordered') {
      const data = this.data()!;
      rememberPractice(this.session.profile()!.email, {
        bookId: book.id,
        title: book.standard ? book.title : bookName(book),
        mode: 'repetir',
        page: data.page,
        pages: data.pages,
        course: this.session.course()?.id,
      });
    }
  }

  protected goTo(page: number) {
    this.setShown([]);
    this.only.set(null);
    this.newSession();
    void this.attempt(() => this.load(page));
  }

  protected reveal(id: string) {
    const step = this.playback().step;
    if (!this.shown().has(id) && this.current()?.id === id && (step === 'listen' || step === 'turn')) this.peeked.add(id);
    this.heard.delete(id);
    this.shown.update((shown) => {
      const next = new Set(shown);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected toggleAll() {
    this.setShown(this.allShown() ? [] : this.data()!.phrases.map((phrase) => phrase.id));
  }

  protected setDirection(speak: string, learn: string) {
    if (this.speak() === speak) return;
    this.setShown([]);
    void this.attempt(() => this.session.setPair(speak, learn));
  }

  /** On phones the choices are in a dialog, which closes unless there may be more to choose in it. */
  protected choose(group: OptionGroup, option: Option) {
    if (group.key !== 'extras' && option.name !== 'Al azar') this.close();
    option.press();
  }

  /** What the guide has about a phrase in its language. */
  protected async lookInGrammar(phrase: Phrase, target: Target) {
    const text = phrase.text[target]!;
    await this.attempt(async () => this.open({ kind: 'grammar', text, match: await this.grammar.match(text, target) }));
  }

  protected pressNote(phrase: Phrase) {
    if (!phrase.note) return this.open({ kind: 'note', phrase });
    this.notes.update((open) => {
      const next = new Set(open);
      if (!next.delete(phrase.id)) next.add(phrase.id);
      return next;
    });
  }

  protected open(dialog: Dialog) {
    this.error.set('');
    this.dialog.set(dialog);
    this.dialogElement().nativeElement.showModal();
  }

  /** The row menu closes when something in it is chosen or the focus leaves it. */
  protected closeMenu(event: Event, chosen = false) {
    const menu = (event.currentTarget as HTMLElement).closest('details')!;
    const next = (event as FocusEvent).relatedTarget as Node | null;
    if (chosen || !next || !menu.contains(next)) menu.open = false;
  }

  protected close() {
    this.dialogElement().nativeElement.close();
  }

  /** Changes one phrase of a random session without mixing it again. */
  private async updateInPlace(phraseId: string, edit: FormData | null) {
    this.book.set(await this.books.get(this.id()));
    this.data.update((data) => {
      if (!data) return data;
      if (!edit) {
        return { ...data, total: data.total - 1, phrases: data.phrases.filter((phrase) => phrase.id !== phraseId) };
      }
      const changes = Object.fromEntries(
        [this.speak(), this.learn()].flatMap((lang) => {
          const text = String(edit.get(lang) ?? '').trim();
          return text ? [[lang, text]] : [];
        }),
      );
      const phrases = data.phrases.map((phrase) =>
        phrase.id === phraseId
          ? {
              ...phrase,
              text: { ...phrase.text, ...changes },
              automatic: phrase.automatic.filter((lang) => !changes[lang] || changes[lang] === phrase.text[lang]),
            }
          : phrase,
      );
      return { ...data, phrases };
    });
  }

  protected async submit(event: Event) {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    const dialog = this.dialog()!;
    if (dialog.kind === 'note') {
      const note = String(form.get('note') ?? '').trim();
      await this.attempt(async () => {
        await this.notebook.setNote(dialog.phrase.phraseId, note);
        this.change(dialog.phrase.id, { note });
        this.close();
      });
      return;
    }
    // Enter in the number of phrases, which has already been taken.
    if (dialog.kind === 'options' || dialog.kind === 'help') return this.close();
    const book = this.book()!;
    const page = this.data()!.page;
    await this.attempt(async () => {
      switch (dialog.kind) {
        case 'edit':
          // Only the texts that changed are sent, so untouched machine translations stay marked.
          for (const lang of [this.speak(), this.learn()]) {
            const text = String(form.get(lang) ?? '').trim();
            if (text && text !== dialog.phrase.text[lang]) await this.books.setText(book.id, dialog.phrase.id, lang, text);
          }
          break;
        case 'delete-phrase':
          await this.books.removePhrase(book.id, dialog.phrase.id);
          break;
      }
      this.close();
      if (this.order() !== 'ordered' && (dialog.kind === 'edit' || dialog.kind === 'delete-phrase')) {
        await this.updateInPlace(dialog.phrase.id, dialog.kind === 'edit' ? form : null);
      } else {
        await this.load(page);
      }
    });
  }
}
