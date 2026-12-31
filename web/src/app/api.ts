import { reportError, track } from './telemetry';
import { codeIn } from './usage-rules';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import type { Target } from './grammar-api';
import { Look, applyLook } from './look';
import { pausesOf } from './rhythm';
import type { PdfStyle } from './pdf/styles';
import type { QuotaKind } from './quotas';

export type Level = 'principiante' | 'medio' | 'avanzado';
export const LEVELS: Level[] = ['principiante', 'medio', 'avanzado'];
export const PAGE_SIZES = [10, 25, 50];

export type Rhythm = 'lento' | 'normal' | 'rapido' | 'muy-rapido' | 'ultrarrapido' | 'personalizado';
export interface RhythmSettings {
  rhythm: Rhythm;
  /** Listen to the person and mark what they say. */
  correction: boolean;
  /** Seconds to think, in the custom rhythm. */
  think: number;
}
/** Seconds to think at each speed, and of the silences there are at every speed: before the answer and between phrases. */
export type Paces = Record<Exclude<Rhythm, 'personalizado'> | 'calm' | 'rest', number>;
export interface Profile extends RhythmSettings, Look {
  id: string;
  email: string;
  paces: Paces;
  /** The name others see in the market; null until the person gives one. */
  publicName: string | null;
  /** The look of the PDF documents they export. */
  pdfStyle: PdfStyle;
  /** Gets an email the day their study guide has something left. */
  guideReminder: boolean;
  /** The person has published with that nick, so it stays. */
  publicNameLocked: boolean;
  /** Can enter the administration. */
  admin: boolean;
  /** Also names administrators and sets up the app. */
  superadmin: boolean;
  /** Cannot publish while something of theirs is looked at. */
  blocked: boolean;
  /** The language the person speaks, the same for every aprendizaje. */
  baseLanguage: string;
  /** The language the Biblioteca opens in. */
  defaultLanguage: string;
  /** The direction being practised: the languages of the active aprendizaje, either way round. */
  speakLanguage: string;
  learnLanguage: string;
  learningId: string;
  /** Phrases and words to practise each day. */
  dailyGoal: number;
}
/** From the language spoken to the one being learned; it has its own notes, favourites and progress. */
export interface Learning {
  id: string;
  baseLanguage: string;
  targetLanguage: string;
}
/** What people call an aprendizaje: a title, the language to learn and the books chosen for it. */
export interface Course {
  id: string;
  title: string;
  level: Level;
  baseLanguage: string;
  language: string;
  bookIds: string[];
  activityIds: string[];
  cardIds: string[];
  /** Keys of the expressions of the grammar guide. */
  items: string[];
}
export interface CourseDetail extends Course {
  books: Book[];
  activities: { id: string; title: string; level: string; color: string; total: number; done: number; seconds: number }[];
  fichas: { id: string; title: string; total: number; learned: number }[];
  expressions: { key: string; kind: string; level: string; text: string; meaning: string; learned: boolean }[];
}
export interface StudyCard {
  key: string;
  kind: string;
  lang: string;
  text: string;
  level: string;
  meaning: string;
  example: string;
  /** The example in Spanish. */
  es: string;
  type?: string;
}
export interface Language {
  code: string;
  name: string;
}
export interface Book {
  id: string;
  collection: string;
  /** Position inside its collection, by level. */
  number: number;
  title: string;
  description: string;
  level: Level;
  baseLanguage: string;
  phrasesPerPage: number;
  phraseCount: number;
  /** Seconds it takes to say each of them once. */
  spoken: number;
  /** Phrases to review today. */
  due: number;
  languages: Record<string, number>;
  /** False while it is being written. */
  closed: boolean;
  /** Languages it is translated into. */
  targets: string[];
  /** Somebody else's, used through a group. */
  shared?: boolean;
  /** A situation the person made, or added from another person. */
  asSituation?: boolean;
  /** For a situation: whether the person has it in their Biblioteca. */
  added?: boolean;
  /** A ready-made book of situations. */
  standard: boolean;
  /** Taken from the market: its phrases cannot be changed. */
  copied: boolean;
  /** The book of the market it is a copy of, or that it is published as. */
  marketId: string | null;
  /** Who wrote a copy, while their book is still there. */
  author: string | null;
  published: boolean;
  /** Its author has published changes that have not been taken or turned down. */
  hasUpdate: boolean;
}
export interface Phrase {
  id: string;
  position: number;
  text: Record<string, string>;
  /** About how long it takes to say it. */
  seconds: number;
  automatic: string[];
  /** The phrase's own number, whatever book it is in. */
  phraseId: string;
  favorite: boolean;
  note: string;
  /** Set when phrases of several books are together; then `id` is `phraseId`. */
  bookId?: string;
  code?: string;
}
export interface PhrasePage {
  page: number;
  pages: number;
  total: number;
  phrases: Phrase[];
}
export interface Added {
  bookId: string;
  added: number;
}
export interface Entry {
  text: Record<string, string>;
  /** Languages whose text comes from the translator and has not been checked. */
  automatic: string[];
}
export interface TranslationStatus {
  status: 'running' | 'done' | 'error' | 'pending';
  done: number;
  total: number;
  message?: string;
}
export type Grade = 'bien' | 'casi' | 'repetir';
export interface VoiceResult {
  score: number;
  /** The mark for what was said, before the points taken off. */
  said: number;
  /** Points taken off for pausing and for having the translation in sight. */
  lost: { paused: number; peeked: number };
  grade: Grade;
  heard: string;
  words: { word: string; ok: boolean }[];
  alternative: boolean;
}
export interface RunSummary {
  score: number | null;
  good: number;
  total: number;
  completed: boolean;
  mastered: boolean;
  words: string[];
  retry: string[];
}
export type PageState = 'superada' | 'empezando' | 'bien' | 'cuesta';
/** What takes most points on a page. */
export type Tip = 'superada' | 'vuelven' | 'pocos' | 'palabras' | 'pausas' | 'ayudas';
export interface PhraseStats {
  id: string;
  source: string | null;
  target: string | null;
  /** The last five scores, the oldest first. */
  marks: number[];
  /** Keeps failing. */
  hard: boolean;
  missed: string[];
  /** The missed words are missed again and again, not only the last time. */
  often: boolean;
}
export interface PageStats {
  page: number;
  state: PageState;
  tip: Tip;
  attempts: { date: string; score: number; good: number; total: number }[];
  words: string[];
  phrases: PhraseStats[];
}
export interface Stats {
  total: number;
  /** Phrases whose last mark is good: now, a week ago and at the end of each day. */
  good: number;
  weekAgo: number | null;
  line: { day: string; good: number }[];
  pageCount: number;
  words: string[];
  next: { kind: 'review' | 'new'; page: number } | { kind: 'done'; page: null };
  /** Only pages with a complete attempt. */
  pages: PageStats[];
  /** Pages gone through with «Solo escuchar», and how many times. */
  listened: { page: number; times: number }[];
}

export type BookState = 'nuevo' | PageState;
export interface CourseStats {
  total: number;
  good: number;
  weekAgo: number | null;
  line: { day: string; good: number }[];
  /** The place in `books` of the one to go on with, and its page. */
  next: { book: number; page: number | null } | null;
  books: {
    id: string;
    title: string;
    number: number;
    standard: boolean;
    state: BookState;
    total: number;
    good: number;
    pageCount: number;
    pagesDone: number;
    pagesMastered: number;
    attempts: number;
    /** Pages gone through with «Solo escuchar». */
    listens: number;
    hardPages: number[];
    line: number[];
  }[];
}

/** Today in the person's time zone, as YYYY-MM-DD. */
export function localDay(date = new Date()): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export interface ImportFile {
  content: string;
  encoding: 'base64';
  format: 'json' | 'txt' | 'csv' | 'xlsx';
  baseLanguage: string;
  bookId?: string;
}
export interface BookDetails {
  collection: string;
  title: string;
  level: Level;
}
export interface Review {
  importId: string;
  describesBook: boolean;
  title: string;
  level: Level;
  baseLanguage: string;
  phrases: number;
  collection: string;
  translated: number;
}

/** Error whose message is written for the person using the app. */
export class ShownError extends Error {}

/** What to tell the person. Anything not written for them goes to the console, and they get `otherwise`. */
export function errorMessage(error: unknown, otherwise = 'Algo ha fallado. Inténtalo otra vez en un momento.'): string {
  if (error instanceof ShownError) return error.message;
  if (error instanceof HttpErrorResponse) {
    // Without an answer, the message inside is the browser's own, in English.
    if (error.status === 0) return 'No hemos podido conectar. Revisa tu conexión a internet e inténtalo otra vez.';
    if (error.error?.message) {
      const code = codeIn(error.error.message);
      // Already noted by the server, with its cause. Here only on which page it was seen.
      if (code) track('error_mostrado', { codigo: code });
      return error.error.message;
    }
  }
  console.error(error);
  if (!(error instanceof HttpErrorResponse)) reportError(error);
  return otherwise;
}

/** Sends the person back to the login screen when the session has expired. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(Session);
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !request.url.startsWith('/api/auth/') && session.profile()) {
        session.profile.set(null);
        router.navigateByUrl('/entrar');
      }
      return throwError(() => error);
    }),
  );
};

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  readonly profile = signal<Profile | null>(null);
  readonly languages = signal<Language[]>([]);
  /** Grows when a change of languages has reached the server, so what depends on them is read again. */
  readonly pairSaved = signal(0);
  readonly learnings = signal<Learning[]>([]);
  /** The aprendizaje the person is inside, to find the way back to it. */
  readonly course = signal<Course | null>(null);
  readonly learning = computed(() => this.learnings().find((learning) => learning.id === this.profile()?.learningId) ?? null);
  /** The language of the grammar guide, for those who speak Spanish and learn English, French, German or Dutch. */
  readonly grammar = computed<Target | null>(() => {
    const learning = this.learning();
    const target = learning?.targetLanguage;
    return learning?.baseLanguage === 'es' && (target === 'en' || target === 'fr' || target === 'de' || target === 'nl') ? target : null;
  });

  constructor() {
    effect(() => {
      const profile = this.profile();
      if (profile) applyLook(profile);
    });
  }

  async load(): Promise<boolean> {
    if (!this.profile()) {
      try {
        this.profile.set(await firstValueFrom(this.http.get<Profile>('/api/me')));
      } catch {
        return false;
      }
    }
    await this.loadLanguages();
    if (!this.learning()) await this.loadLearnings();
    return true;
  }

  async loadLanguages() {
    if (!this.languages().length) {
      this.languages.set(await firstValueFrom(this.http.get<Language[]>('/api/languages')));
    }
  }

  private async loadLearnings() {
    this.learnings.set(await firstValueFrom(this.http.get<Learning[]>('/api/learnings')));
  }

  languageName(code: string): string {
    return this.languages().find((language) => language.code === code)?.name ?? code;
  }

  /** Returns, for who administers, the token to enter with once they have the code sent to their email. */
  signIn(email: string, password: string, remember: boolean) {
    return this.enter('login', { email, password, remember });
  }

  async signInWithCode(token: string, code: string) {
    await this.enter('login/code', { token, code });
  }

  /** Asks for an account: it is made when the link sent to that email is opened. */
  async register(email: string, password: string, options: { remember: boolean; baseLanguage: string; learnLanguage: string }) {
    await firstValueFrom(this.http.post('/api/auth/register', { email, password, ...options }));
  }

  /** Whether there is room for another account. If it cannot be known, the server will say it on asking for one. */
  async registerOpen() {
    try {
      return (await firstValueFrom(this.http.get<{ open: boolean }>('/api/auth/register'))).open;
    } catch {
      return true;
    }
  }

  /** Makes the account, with the token of the email and the password chosen on asking for it. */
  confirmAccount(token: string, password: string) {
    return this.enter('register/confirm', { token, password });
  }

  private async enter(way: 'login' | 'login/code' | 'register/confirm', body: object): Promise<string | null> {
    const answer = await firstValueFrom(this.http.post<Profile | { codeToken: string }>(`/api/auth/${way}`, body));
    if ('codeToken' in answer) return answer.codeToken;
    this.learnings.set([]);
    this.course.set(null);
    this.profile.set(answer);
    return null;
  }

  async signOut() {
    await firstValueFrom(this.http.post('/api/auth/logout', {}));
    this.profile.set(null);
  }

  /** Seconds of pause for each phrase at the speed the person practises. */
  readonly pauses = computed(() => pausesOf(this.profile()!));
  /** The same where each one goes at their own pace: those of the normal speed. */
  readonly ownPauses = computed(() => pausesOf({ ...this.profile()!, rhythm: 'normal' }));

  /** The language being learned, also while practising the other way round. */
  readonly studiedCode = computed(() => {
    const { speakLanguage, learnLanguage, baseLanguage } = this.profile()!;
    return learnLanguage === baseLanguage ? speakLanguage : learnLanguage;
  });
  readonly studied = computed(() => this.languageName(this.studiedCode()));

  /** The languages the person can learn: all but their own. */
  readonly targets = computed(() => this.languages().filter(({ code }) => code !== this.profile()?.baseLanguage));

  /** The language the Biblioteca is seen in: the one in the address, or the person's usual one. */
  libraryLanguage(idioma: string | undefined) {
    return this.targets().some(({ code }) => code === idioma) ? idioma! : this.profile()!.defaultLanguage;
  }

  /** The opposite: what goes in the address, which is nothing for the usual one. */
  libraryQuery(language: string) {
    return language === this.profile()?.defaultLanguage ? null : language;
  }

  async setDefaultLanguage(defaultLanguage: string) {
    this.profile.set(await firstValueFrom(this.http.patch<Profile>('/api/me', { defaultLanguage })));
  }

  /** Practises a language: its notebook and progress become the active ones, keeping the direction. */
  async practise(baseLanguage: string, language: string) {
    const { speakLanguage, learnLanguage } = this.profile()!;
    if ([speakLanguage, learnLanguage].includes(baseLanguage) && [speakLanguage, learnLanguage].includes(language)) {
      if (!this.learning()) await this.loadLearnings();
      return;
    }
    await this.setPair(baseLanguage, language);
  }

  /** Practises from one language to another. */
  async setPair(speakLanguage: string, learnLanguage: string) {
    this.profile.update((profile) => profile && { ...profile, speakLanguage, learnLanguage });
    this.profile.set(await firstValueFrom(this.http.patch<Profile>('/api/me', { speakLanguage, learnLanguage })));
    await this.loadLearnings();
    this.pairSaved.update((saved) => saved + 1);
  }

  async setLook(changes: Partial<Look>) {
    this.profile.update((profile) => profile && { ...profile, ...changes });
    await firstValueFrom(this.http.patch('/api/me', changes));
  }

  /** With the zone, so it arrives in the evening of the person. */
  async setGuideReminder(guideReminder: boolean) {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    this.profile.set(await firstValueFrom(this.http.patch<Profile>('/api/me', { guideReminder, timeZone })));
  }

  /** The nick as it would be kept, if it is free. */
  async checkPublicName(name: string) {
    return (await firstValueFrom(this.http.get<{ name: string }>('/api/me/nick', { params: { name } }))).name;
  }

  async setPublicName(publicName: string) {
    this.profile.set(await firstValueFrom(this.http.patch<Profile>('/api/me', { publicName })));
  }

  async setDailyGoal(dailyGoal: number) {
    this.profile.update((profile) => profile && { ...profile, dailyGoal });
    await firstValueFrom(this.http.patch('/api/me', { dailyGoal }));
  }

  async setPdfStyle(pdfStyle: PdfStyle) {
    await firstValueFrom(this.http.patch('/api/me', { pdfStyle }));
    this.profile.update((profile) => profile && { ...profile, pdfStyle });
  }

  async setRhythm(changes: Partial<RhythmSettings>) {
    this.profile.update((profile) => profile && { ...profile, ...changes });
    await firstValueFrom(this.http.patch('/api/me', changes));
  }

  requestPasswordReset(email: string) {
    return firstValueFrom(this.http.post('/api/auth/password-reset', { email }));
  }

  resetPassword(token: string, password: string) {
    return firstValueFrom(this.http.post('/api/auth/password-reset/confirm', { token, password }));
  }

  async changePassword(currentPassword: string, password: string) {
    await firstValueFrom(this.http.patch('/api/me', { currentPassword, password }));
  }

  async deleteAccount(password: string) {
    await firstValueFrom(this.http.delete('/api/me', { body: { password } }));
    this.profile.set(null);
  }
}

@Injectable({ providedIn: 'root' })
export class Books {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<Book[]>('/api/books', { params: { day: localDay() } }));
  get = (id: string) => firstValueFrom(this.http.get<Book>(`/api/books/${encodeURIComponent(id)}`));
  /** All the phrases, or with `practice` only those written in both languages being practised. */
  phrases = (id: string, page: number, practice = false) =>
    firstValueFrom(this.http.get<PhrasePage>(`/api/books/${id}/phrases`, { params: { page, practice } }));
  duePhrases = (id: string) =>
    firstValueFrom(
      this.http.get<PhrasePage>(`/api/books/${id}/phrases`, { params: { order: 'review', day: localDay(), practice: true } }),
    );
  startRun = (bookId: string | null, page: number | null, courseId?: string) =>
    firstValueFrom(this.http.post<{ runId: string }>('/api/runs', { bookId, page, courseId }));
  /** One's own verdict on a phrase, for when it comes back. */
  selfGrade = (phraseId: string, grade: Grade) =>
    firstValueFrom(this.http.post('/api/self-grade', { phraseId, grade, day: localDay() }));
  /** A whole page gone through with «Solo escuchar». */
  listened = (bookId: string, page: number, courseId?: string) =>
    firstValueFrom(this.http.post('/api/listens', { bookId, page, courseId }));
  sendVoice = (runId: string, phraseId: string, audio: Blob | null, penalties: { paused: boolean; peeked: boolean }) =>
    firstValueFrom(
      this.http.post<VoiceResult>(`/api/runs/${runId}/voice/${phraseId}`, audio, {
        params: { ...penalties, silent: !audio, day: localDay() },
        headers: audio ? { 'content-type': 'audio/wav' } : {},
      }),
    );
  finishRun = (runId: string, pauses: number) =>
    firstValueFrom(this.http.post<RunSummary>(`/api/runs/${runId}/finish`, { pauses }));
  /** Of a book within an aprendizaje; without one, of everything practised in it. */
  stats = (id: string, course?: string) =>
    firstValueFrom(
      this.http.get<Stats>(`/api/books/${id}/stats`, {
        params: { day: localDay(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(course && { course }) },
      }),
    );
  /** A mix of the whole book; without `limit`, all of it. */
  randomPhrases = (id: string, limit: number | null) =>
    firstValueFrom(
      this.http.get<PhrasePage>(`/api/books/${id}/phrases`, {
        params: limit ? { order: 'random', limit, practice: true } : { order: 'random', practice: true },
      }),
    );
  situations = () => firstValueFrom(this.http.get<Book[]>('/api/situations', { params: { day: localDay() } }));
  addSituation = (id: string) => firstValueFrom(this.http.put(`/api/library/situations/${id}`, {}));
  removeSituation = (id: string) => firstValueFrom(this.http.delete(`/api/library/situations/${id}`));
  /** An empty book, to fill phrase by phrase or from a file and close later. */
  draft = (book: { title: string; description: string; level: Level; baseLanguage: string; situation?: boolean }) =>
    firstValueFrom(this.http.post<Added>('/api/books', { ...book, draft: true }));
  addEntries = (id: string, entries: Entry[]) =>
    firstValueFrom(this.http.post<Added>(`/api/books/${id}/phrases`, { entries }));
  close = (id: string, level: Level) => firstValueFrom(this.http.post<Book>(`/api/books/${id}/close`, { level }));
  translateText = (from: string, to: string, text: string) =>
    firstValueFrom(this.http.post<{ text: string }>('/api/translate', { from, to, text }));
  validate = (id: string, phraseId: string, lang: string) =>
    firstValueFrom(this.http.post(`/api/books/${id}/phrases/${phraseId}/validate`, { lang }));
  update = (id: string, changes: Partial<Pick<Book, 'collection' | 'title' | 'description' | 'level' | 'phrasesPerPage'>>) =>
    firstValueFrom(this.http.patch<Book>(`/api/books/${id}`, changes));
  remove = (id: string) => firstValueFrom(this.http.delete(`/api/books/${id}`));
  setText = (id: string, phraseId: string, lang: string, text: string, automatic = false) =>
    firstValueFrom(this.http.patch(`/api/books/${id}/phrases/${phraseId}`, { lang, text, automatic }));
  removePhrase = (id: string, phraseId: string) =>
    firstValueFrom(this.http.delete(`/api/books/${id}/phrases/${phraseId}`));
  reviewImport = (file: ImportFile) => firstValueFrom(this.http.post<Review>('/api/imports', file));
  confirmImport = (importId: string, details?: BookDetails) =>
    firstValueFrom(this.http.post<Added>(`/api/imports/${importId}/confirm`, details ?? {}));
  translate = (id: string, lang: string) =>
    firstValueFrom(this.http.post<TranslationStatus>(`/api/books/${id}/languages`, { lang }));
  translation = (id: string, lang: string) =>
    firstValueFrom(this.http.get<TranslationStatus>(`/api/books/${id}/languages/${lang}`));
  /** The first phrases without translation in a language. */
  missing = (id: string, lang: string) =>
    firstValueFrom(this.http.get<string[]>(`/api/books/${id}/languages/${lang}/missing`));
}

export type Kind = 'personalizado' | 'situacion';
export const KINDS: { id: Kind; name: string; what: string }[] = [
  { id: 'personalizado', name: 'Personalizado', what: 'Frases sueltas' },
  { id: 'situacion', name: 'Situación', what: 'Un tema o un lugar' },
];
export type MarketSort = 'valorados' | 'recientes' | 'usados';
export type ReviewSort = 'recientes' | 'mejores' | 'peores';
export interface MarketBook {
  id: string;
  title: string;
  description: string;
  kind: Kind;
  level: Level;
  baseLanguage: string;
  phraseCount: number;
  /** Seconds it takes to say each of them once. */
  spoken: number;
  languages: Record<string, number>;
  updatedAt: string;
  author: string;
  own: boolean;
  /** The person's copy, when they have one. */
  copyId: string | null;
  average: number | null;
  ratings: number;
}
export interface MarketDetail extends MarketBook {
  visible: boolean;
  removed: boolean;
  sample: Record<string, string>[];
  /** Phrases with a translation nobody has checked. */
  automatic: number;
  stars: { stars: number; total: number }[];
  review: { stars: number; comment: string; removed: boolean } | null;
}
export interface MarketReview {
  id: string;
  stars: number;
  comment: string;
  updatedAt: string;
  author: string;
  own: boolean;
  /** About a version older than the current one. */
  outdated: boolean;
}
export interface Listing {
  id: string;
  title: string;
  description: string;
  kind: Kind;
  published: boolean;
  removed: boolean;
  average: number | null;
  ratings: number;
  copies: number;
  /** Phrases changed since the published version. */
  changes: number;
  levelChanged: boolean;
}
export interface ListingDetails {
  title: string;
  description: string;
  kind: Kind;
}
export interface BookUpdate {
  version: number;
  author: string;
  counts: { added: number; changed: number; removed: number };
  added: Record<string, string>[];
  changed: { texts: { lang: string; before: string | null; after: string | null }[] }[];
  removed: Record<string, string>[];
}
export interface Report {
  marketId: string;
  reviewId: string | null;
  title: string;
  author: string;
  authorEmail: string;
  text: string;
  removed: boolean;
  reasons: string[];
  /** About the person looking. */
  own: boolean;
  /** It is an activity, not a list of phrases. */
  activity: boolean;
}

@Injectable({ providedIn: 'root' })
export class Market {
  private readonly http = inject(HttpClient);
  private readonly of = (id: string) => `/api/market/${encodeURIComponent(id)}`;

  list = (filters: { q: string; kind: string; level: string; language: string; sort: MarketSort; page: number }) =>
    firstValueFrom(
      this.http.get<{ books: MarketBook[]; total: number; page: number; pages: number }>('/api/market', {
        // An empty filter is not sent.
        params: Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')),
      }),
    );
  get = (id: string) => firstValueFrom(this.http.get<MarketDetail>(this.of(id)));
  reviews = (id: string, sort: ReviewSort, page: number) =>
    firstValueFrom(this.http.get<{ reviews: MarketReview[]; more: boolean }>(`${this.of(id)}/reviews`, { params: { sort, page } }));
  copy = (id: string) => firstValueFrom(this.http.post<{ bookId: string }>(`${this.of(id)}/copy`, {}));
  review = (id: string, review: { stars: number; comment: string }) =>
    firstValueFrom(this.http.put(`${this.of(id)}/review`, review));
  removeReview = (id: string) => firstValueFrom(this.http.delete(`${this.of(id)}/review`));
  report = (id: string, reason: string, reviewId?: string) =>
    firstValueFrom(this.http.post(`${this.of(id)}/report`, { reason, ...(reviewId && { reviewId }) }));

  listing = (bookId: string) => firstValueFrom(this.http.get<{ listing: Listing | null; blocked: boolean }>(`/api/books/${bookId}/market`));
  publish = (bookId: string, details: ListingDetails) =>
    firstValueFrom(this.http.put<{ listing: Listing }>(`/api/books/${bookId}/market`, details));
  publishChanges = (bookId: string) =>
    firstValueFrom(this.http.post<{ listing: Listing }>(`/api/books/${bookId}/market/changes`, {}));
  unpublish = (bookId: string) => firstValueFrom(this.http.delete<{ listing: Listing }>(`/api/books/${bookId}/market`));
  update = (bookId: string) => firstValueFrom(this.http.get<{ update: BookUpdate | null }>(`/api/books/${bookId}/update`));
  answerUpdate = (bookId: string, version: number, accept: boolean) =>
    firstValueFrom(this.http.post<Book>(`/api/books/${bookId}/update`, { version, accept }));

  reports = () => firstValueFrom(this.http.get<Report[]>('/api/market-reports'));
  settle = ({ marketId, reviewId }: { marketId: string; reviewId?: string | null }, remove: boolean) =>
    firstValueFrom(this.http.post('/api/market-reports', { marketId, remove, ...(reviewId && { reviewId }) }));
}

/** An account's own numbers of what it can create; null where it has the general one. */
export type OwnQuotas = Record<QuotaKind, number | null>;
export interface AdminUser {
  quotas: OwnQuotas;
  id: string;
  email: string;
  publicName: string | null;
  createdAt: string;
  admin: boolean;
  superadmin: boolean;
  own: boolean;
  blocked: boolean;
  published: number;
}
export interface AdminBook {
  marketId: string;
  title: string;
  description: string;
  published: boolean;
  removed: boolean;
  phraseCount: number;
  author: string | null;
  authorEmail: string;
  own: boolean;
}

export interface Settings {
  /** Whether the app admits only so many accounts. */
  limitUsers: boolean;
  maxUsers: number;
  /** What each person can create of each kind. */
  quotas: Record<QuotaKind, number>;
  maxBooks: number;
  /** Days an account must have before it publishes or reviews. */
  newAccountDays: number;
  /** Whether people can connect AI assistants. */
  assistants: boolean;
  paces: Paces;
}

/** A line of the history of the administration. */
export interface AdminAction {
  id: number;
  action: string;
  detail: string;
  at: string;
  /** Null when that account has been deleted. */
  actor: string | null;
  target: string | null;
}

export interface PhraseFilter {
  /** Who would receive the phrases; null while the server has none configured. */
  provider: string | null;
  enabled: boolean;
}

@Injectable({ providedIn: 'root' })
export class Administration {
  private readonly http = inject(HttpClient);

  users = (q: string, page: number) =>
    firstValueFrom(this.http.get<{ users: AdminUser[]; more: boolean; general: Record<QuotaKind, number> }>('/api/admin/users', { params: { q, page } }));
  change = (id: string, changes: { admin?: boolean; blocked?: boolean }) =>
    firstValueFrom(this.http.patch(`/api/admin/users/${id}`, changes));
  setQuotas = (id: string, quotas: OwnQuotas) => firstValueFrom(this.http.put(`/api/admin/users/${id}/quotas`, quotas));
  phraseFilter = () => firstValueFrom(this.http.get<PhraseFilter>('/api/admin/phrase-filter'));
  turnPhraseFilter = (enabled: boolean) => firstValueFrom(this.http.put('/api/admin/phrase-filter', { enabled }));
  settings = () => firstValueFrom(this.http.get<Settings & { userCount: number }>('/api/admin/settings'));
  saveSettings = (settings: Settings) => firstValueFrom(this.http.put('/api/admin/settings', settings));
  history = (page: number) =>
    firstValueFrom(this.http.get<{ actions: AdminAction[]; more: boolean }>('/api/admin/history', { params: { page } }));
  books = (q: string, page: number) =>
    firstValueFrom(this.http.get<{ books: AdminBook[]; more: boolean }>('/api/admin/books', { params: { q, page } }));
}

@Injectable({ providedIn: 'root' })
export class Courses {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  stats = (id: string) =>
    firstValueFrom(
      this.http.get<CourseStats>(`/api/courses/${encodeURIComponent(id)}/stats`, {
        params: { day: localDay(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      }),
    );
  /** Goes into the aprendizaje of an address, unless already inside. */
  async enter(id: string | undefined) {
    if (!id || this.session.course()?.id === id) return;
    const course = await this.get(id);
    await this.session.practise(course.baseLanguage, course.language);
    this.session.course.set(course);
  }

  list = () => firstValueFrom(this.http.get<Course[]>('/api/courses'));
  get = (id: string) =>
    firstValueFrom(
      this.http.get<CourseDetail>(`/api/courses/${encodeURIComponent(id)}`, { params: { day: localDay() } }),
    );
  create = (course: { title: string; level: Level; language: string }) =>
    firstValueFrom(this.http.post<Course>('/api/courses', course));
  update = (id: string, changes: Partial<Pick<Course, 'title' | 'level' | 'bookIds' | 'activityIds' | 'cardIds' | 'items'>>) =>
    firstValueFrom(this.http.patch<Course>(`/api/courses/${id}`, changes));
  remove = (id: string) => firstValueFrom(this.http.delete(`/api/courses/${id}`));
  /** The cards of today: what is due to be repeated and a few new ones. */
  study = (id: string) =>
    firstValueFrom(
      this.http.get<{ review: StudyCard[]; fresh: StudyCard[] }>(`/api/courses/${encodeURIComponent(id)}/study`, { params: { day: localDay() } }),
    );
  answer = (id: string, item: string, knew: boolean) =>
    firstValueFrom(this.http.post(`/api/courses/${encodeURIComponent(id)}/study`, { item, knew, day: localDay() }));
}
