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
import { Book, Books, LEVELS, Level, PAGE_SIZES, Phrase, PhrasePage, Rhythm, Session, TranslationStatus, errorMessage } from '../api';
import { browserClock, webAudioSound } from '../audio';
import { Player, PlayerState, Timing, Track } from '../player';
import { bookName, orderWarning } from '../book-name';
import { LanguagePair } from '../language-pair';

const RHYTHMS: { id: Rhythm; name: string; timing?: Timing }[] = [
  { id: 'lento', name: 'Lento', timing: { think: 4, calm: 1, rest: 1.5 } },
  { id: 'normal', name: 'Normal', timing: { think: 2, calm: 0.8, rest: 1 } },
  { id: 'rapido', name: 'Rápido', timing: { think: 1.2, calm: 0.7, rest: 0.5 } },
  { id: 'muy-rapido', name: 'Muy rápido', timing: { think: 0.6, calm: 0.6, rest: 0.3 } },
  { id: 'ultrarrapido', name: 'Ultrarrápido', timing: { think: 0.2, calm: 0.5, rest: 0 } },
  { id: 'personalizado', name: 'Personalizado' },
];
const CUSTOM = [
  { key: 'think', label: 'Segundos para pensar', min: 0 },
  { key: 'calm', label: 'Segundos antes de la respuesta', min: 0.5 },
  { key: 'rest', label: 'Segundos entre frases', min: 0 },
] as const;

type Dialog =
  | { kind: 'edit'; phrase: Phrase }
  | { kind: 'delete-phrase'; phrase: Phrase }
  | { kind: 'delete-book' }
  | { kind: 'settings' };

@Component({
  imports: [LanguagePair, RouterLink],
  templateUrl: './practice.html',
})
export class PracticePage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly router = inject(Router);
  private readonly dialogElement = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');

  readonly id = input.required<string>();
  protected readonly levels = LEVELS;
  protected readonly sizes = PAGE_SIZES;
  protected readonly book = signal<Book | null>(null);
  private readonly allBooks = signal<Book[]>([]);
  protected readonly heading = computed(() => (this.book() ? bookName(this.book()!) : ''));
  protected readonly warning = signal('');
  protected readonly data = signal<PhrasePage | null>(null);
  protected readonly shown = signal<ReadonlySet<string>>(new Set());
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
    if (!data?.phrases.length) return 'Este libro no tiene frases';
    if (this.random()) return `${data.phrases.length} de ${data.total} frases, mezcladas`;
    const first = (data.page - 1) * this.book()!.phrasesPerPage + 1;
    return `Frases ${first} a ${first + data.phrases.length - 1} de ${data.total}`;
  });

  protected readonly rhythms = RHYTHMS;
  protected readonly custom = CUSTOM;
  protected readonly random = signal(false);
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
    (error) => this.error.set(error instanceof Error ? error.message : 'No se ha podido reproducir.'),
  );
  /** Phrases that can be practised: they have a text in both languages. */
  private readonly tracks = computed<Track[]>(() => {
    const speak = this.speak();
    const learn = this.learn();
    const base = `/api/books/${this.id()}/phrases`;
    return (this.data()?.phrases ?? [])
      .filter((phrase) => phrase.text[speak] && phrase.text[learn])
      .map((phrase) => ({
        id: phrase.id,
        source: `${base}/${phrase.id}/audio/${speak}`,
        target: `${base}/${phrase.id}/audio/${learn}`,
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
    // A new page, order, language or a correction stops the playback.
    effect(() => {
      const tracks = this.tracks();
      untracked(() => {
        this.sound.clear();
        this.player.setTracks(tracks);
      });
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
        if (lang === this.book()!.baseLanguage) continue;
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
          if (this.stale && this.missing() && !this.random() && !this.playback().playing) await this.refresh();
          status = await this.books.translation(id, lang);
        }
        if (watch !== this.watch) return;
        this.translating.set(null);
        if (this.missing() && !this.playback().playing) await this.refresh();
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
    if (state.playing !== before.playing) void this.keepAwake(state.playing);
    if (state.playing && state.index !== before.index && matchMedia('(min-width: 800px)').matches) {
      const id = this.tracks()[state.index]?.id;
      document.getElementById(`phrase-${id}`)?.scrollIntoView({ block: 'nearest' });
    }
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

  // Browsers only let audio start from a press, so every play handler unlocks it first.
  protected togglePage() {
    this.sound.unlock();
    this.error.set('');
    this.player.togglePage();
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
    void this.run(() => this.session.setRhythm({ rhythm: (event.target as HTMLSelectElement).value as Rhythm }));
  }

  protected setSeconds(key: 'think' | 'calm' | 'rest', event: Event) {
    const field = event.target as HTMLInputElement;
    if (field.value === '' || !field.checkValidity()) return;
    void this.run(() => this.session.setRhythm({ [key]: field.valueAsNumber }));
  }

  protected setOrder(random: boolean) {
    this.random.set(random);
    this.goTo(1);
  }

  protected setCount(event: Event) {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    this.count.set(Number.isInteger(value) && value > 0 ? value : null);
    this.goTo(1);
  }

  ngOnInit() {
    void this.run(() => this.load(1));
  }

  private async run(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  private async load(page: number) {
    const book = await this.books.get(this.id());
    this.book.set(book);
    this.data.set(
      this.random()
        ? await this.books.randomPhrases(book.id, this.count())
        : await this.books.phrases(book.id, page),
    );
  }

  protected goTo(page: number) {
    this.shown.set(new Set());
    void this.run(() => this.load(page));
  }

  protected reveal(id: string) {
    this.shown.update((shown) => {
      const next = new Set(shown);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected toggleAll() {
    this.shown.set(new Set(this.allShown() ? [] : this.data()!.phrases.map((phrase) => phrase.id)));
  }

  protected hideAll() {
    this.shown.set(new Set());
  }

  protected open(dialog: Dialog) {
    this.error.set('');
    this.warning.set('');
    this.dialog.set(dialog);
    if (dialog.kind === 'settings') void this.run(async () => this.allBooks.set(await this.books.list()));
    this.dialogElement().nativeElement.showModal();
  }

  /** Warns before saving when the new level or collection changes the numbering. */
  protected preview(event: Event) {
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const book = this.book()!;
    const collection = String(form.get('collection'));
    const level = form.get('level') as Level;
    const moved = level !== book.level || collection !== book.collection;
    const others = this.allBooks().filter((other) => other.id !== book.id);
    this.warning.set(moved ? orderWarning(others, collection, level) : '');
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
    const book = this.book()!;
    const page = this.data()!.page;
    await this.run(async () => {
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
        case 'delete-book':
          await this.books.remove(book.id);
          this.close();
          await this.router.navigateByUrl('/');
          return;
        case 'settings':
          await this.books.update(book.id, {
            collection: String(form.get('collection')),
            title: String(form.get('title')),
            level: form.get('level') as Level,
            phrasesPerPage: Number(form.get('phrasesPerPage')),
          });
          break;
      }
      this.close();
      if (this.random() && (dialog.kind === 'edit' || dialog.kind === 'delete-phrase')) {
        await this.updateInPlace(dialog.phrase.id, dialog.kind === 'edit' ? form : null);
      } else {
        await this.load(page);
      }
    });
  }
}
