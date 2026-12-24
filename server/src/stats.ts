// Statistics of one book for one language pair: what goes well, what does not, and what to practise next.
import { gradeOf } from './scoring.js';

/** How many marks or attempts back count as "lately". */
const RECENT = 5;
const LINE_DAYS = 90;
const DAY = 86400000;

export interface PhraseRow {
  id: number;
  code: string;
  source: string | null;
  target: string | null;
}
/** One phrase marked in one run, from the oldest to the most recent. */
export interface MarkRow {
  runId: string;
  phraseId: number;
  date: Date;
  /** Local day of the person, as YYYY-MM-DD. */
  day: string;
  score: number;
  missing: string[];
  paused: boolean;
  peeked: boolean;
}
/** One complete attempt at a page as it is now, from the oldest to the most recent. */
export interface AttemptRow {
  runId: string;
  page: number;
  date: Date;
  started: Date;
  score: number;
  good: number;
  total: number;
  pauses: number;
  mastered: boolean;
}

export type PageState = 'superada' | 'empezando' | 'bien' | 'cuesta';
export type Tip = 'superada' | 'vuelven' | 'pocos' | 'palabras' | 'pausas' | 'ayudas';

const isGood = (mark: { score: number }) => gradeOf(mark.score) === 'bien';

/** Counts missed words, joining "Milk," and "milk". Words keep their capital only if it is not just the start of a phrase. */
function missedWords(marks: MarkRow[], phrases: Map<number, PhraseRow>) {
  const found = new Map<string, { word: string; count: number }>();
  for (const mark of marks) {
    const first = phrases.get(mark.phraseId)?.target?.trim().split(/\s+/)[0];
    for (const written of mark.missing) {
      const word = written.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (!word) continue;
      const key = word.toLowerCase();
      const entry = found.get(key) ?? { word: key, count: 0 };
      if (written !== first) entry.word = word;
      entry.count++;
      found.set(key, entry);
    }
  }
  return [...found.values()].sort((a, b) => b.count - a.count || b.word.length - a.word.length);
}

/** Words worth practising: missed more than once, leaving out the very short ones. */
const wordsToPractise = (marks: MarkRow[], phrases: Map<number, PhraseRow>) =>
  missedWords(marks, phrases)
    .filter(({ word, count }) => count > 1 && word.length > 2)
    .slice(0, 4)
    .map(({ word }) => word);

function stateOf(attempts: AttemptRow[]): PageState {
  const last = attempts.at(-1)!;
  if (last.mastered) return 'superada';
  if (attempts.length < 3) return 'empezando';
  return isGood(last) ? 'bien' : 'cuesta';
}

/** The one thing that takes most points in the last attempts. */
function tipOf(attempts: AttemptRow[], marks: MarkRow[]): Tip {
  if (attempts.at(-1)!.mastered) return 'superada';
  if (attempts.length < 2) return 'pocos';
  const runs = new Set(attempts.slice(-RECENT).map((attempt) => attempt.runId));
  const lost = { palabras: 0, pausas: 0, ayudas: 0 };
  for (const mark of marks) {
    if (!runs.has(mark.runId)) continue;
    const pause = mark.paused ? 10 : 0;
    const help = mark.peeked ? 10 : 0;
    lost.pausas += pause;
    lost.ayudas += help;
    lost.palabras += Math.max(0, 100 - mark.score - pause - help);
  }
  // Nothing lost and still not mastered: the attempt was stopped between phrases.
  if (!lost.palabras && !lost.pausas && !lost.ayudas) return 'pausas';
  return (Object.keys(lost) as (keyof typeof lost)[]).reduce((most, key) => (lost[key] > lost[most] ? key : most));
}

function pageStats(page: number, phrases: PhraseRow[], attempts: AttemptRow[], marks: MarkRow[], byId: Map<number, PhraseRow>) {
  const last = attempts.at(-1)!;
  const ids = new Set(phrases.map((phrase) => phrase.id));
  const own = marks.filter((mark) => ids.has(mark.phraseId));
  const recent: MarkRow[] = [];
  const list = phrases.map((phrase) => {
    const latest = own.filter((mark) => mark.phraseId === phrase.id).slice(-RECENT);
    recent.push(...latest);
    // What failed before the page was mastered is already solved.
    const counted = last.mastered ? latest.filter((mark) => mark.date >= last.started) : latest;
    const missed = missedWords(latest, byId);
    const repeated = missed.filter(({ count }) => count > 1);
    const latestMissed = latest.filter((mark) => mark.missing.length).slice(-1);
    return {
      id: phrase.code,
      source: phrase.source,
      target: phrase.target,
      marks: latest.map((mark) => mark.score),
      hard: counted.filter((mark) => !isGood(mark)).length >= 2,
      /** Words not heard: again and again, or only the last time it failed. */
      missed: (repeated.length ? repeated : missedWords(latestMissed, byId)).slice(0, 2).map(({ word }) => word),
      often: repeated.length > 0,
    };
  });
  return {
    page,
    state: stateOf(attempts),
    // A mastered page can start failing again in a mixed practice or a review.
    tip: last.mastered && list.some((phrase) => phrase.hard) ? ('vuelven' as const) : tipOf(attempts, own),
    attempts: attempts.map(({ date, score, good, total }) => ({ date, score, good, total })),
    words: wordsToPractise(recent, byId),
    phrases: list,
  };
}

type PageStats = ReturnType<typeof pageStats>;

/** Where to go on: what goes worst, then what is not done yet, then what is not mastered. */
function nextStep(pages: PageStats[], pageCount: number) {
  const score = (page: PageStats) => page.attempts.at(-1)!.score;
  const hard = (page: PageStats) => page.phrases.filter((phrase) => phrase.hard).length;
  const review = (candidates: PageStats[]) => {
    const page = candidates.sort((a, b) => score(a) - score(b))[0];
    return page && { kind: 'review' as const, page: page.page };
  };
  const done = new Set(pages.map((page) => page.page));
  const pending = Array.from({ length: pageCount }, (_, index) => index + 1).find((page) => !done.has(page));
  return (
    review(pages.filter((page) => page.state === 'cuesta')) ??
    review(pages.filter((page) => !isGood({ score: score(page) }))) ??
    review(pages.filter((page) => hard(page))) ??
    (pending ? { kind: 'new' as const, page: pending } : undefined) ??
    review(pages.filter((page) => page.state !== 'superada')) ?? { kind: 'done' as const, page: null }
  );
}

/** Phrases whose last mark was good at the end of each day, up to today. */
function goodByDay(marks: MarkRow[], today: string) {
  const line: { day: string; good: number }[] = [];
  if (!marks.length) return line;
  const good = new Set<number>();
  const end = Math.max(Date.parse(today), Date.parse(marks.at(-1)!.day));
  let next = 0;
  for (let time = Date.parse(marks[0]!.day); time <= end; time += DAY) {
    const day = new Date(time).toISOString().slice(0, 10);
    for (; next < marks.length && marks[next]!.day <= day; next++) {
      if (isGood(marks[next]!)) good.add(marks[next]!.phraseId);
      else good.delete(marks[next]!.phraseId);
    }
    line.push({ day, good: good.size });
  }
  return line;
}

export function bookStats(input: { phrases: PhraseRow[]; perPage: number; marks: MarkRow[]; attempts: AttemptRow[]; today: string; listens?: number[] }) {
  const { phrases, perPage, marks, attempts, today, listens = [] } = input;
  const byId = new Map(phrases.map((phrase) => [phrase.id, phrase]));
  const pageCount = Math.ceil(phrases.length / perPage);
  const pages: PageStats[] = [];
  for (let page = 1; page <= pageCount; page++) {
    const own = attempts.filter((attempt) => attempt.page === page);
    if (own.length) pages.push(pageStats(page, phrases.slice((page - 1) * perPage, page * perPage), own, marks, byId));
  }
  const line = goodByDay(marks, today);
  const latest = new Map<number, MarkRow[]>();
  for (const mark of marks) latest.set(mark.phraseId, [...(latest.get(mark.phraseId) ?? []).slice(1 - RECENT), mark]);
  return {
    total: phrases.length,
    good: line.at(-1)?.good ?? 0,
    /** Null when the person had not started a week ago. */
    weekAgo: line.at(-8)?.good ?? null,
    line: line.slice(-LINE_DAYS),
    pageCount,
    words: wordsToPractise([...latest.values()].flat(), byId),
    next: nextStep(pages, pageCount),
    pages,
    /** Times each page has been gone through with «Solo escuchar», by page; the others are left out. */
    listened: [...new Set(listens)].sort((a, b) => a - b).map((page) => ({ page, times: listens.filter((other) => other === page).length })),
  };
}

export type BookState = 'nuevo' | PageState;
type BookStats = ReturnType<typeof bookStats>;

function bookState({ line, pages, pageCount }: BookStats): BookState {
  if (!line.length) return 'nuevo';
  if (pages.length === pageCount && pages.every((page) => page.state === 'superada')) return 'superada';
  if (pages.some((page) => page.state === 'cuesta')) return 'cuesta';
  return pages.length && pages.every((page) => page.state !== 'empezando') ? 'bien' : 'empezando';
}

/** Statistics of an aprendizaje: what bookStats says of the pages of a book, said of its books. */
export function courseStats<Book extends object>(input: { book: Book; stats: BookStats }[]) {
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const all = input.map(({ book, stats }) => ({ book, stats, state: bookState(stats) }));
  const days = [...new Set(all.flatMap(({ stats }) => stats.line.map(({ day }) => day)))].sort();
  const goodOn = all.map(({ stats }) => new Map(stats.line.map(({ day, good }) => [day, good])));
  // A line has every day from its first one to today, so a day it lacks is from before starting that book.
  const line = days.map((day) => ({ day, good: sum(goodOn.map((book) => book.get(day) ?? 0)) }));
  const before = all.flatMap(({ stats }) => (stats.weekAgo === null ? [] : [stats.weekAgo]));

  // Where to go on: the book that goes worst, then the ones already started, then a new one.
  const share = ({ stats }: (typeof all)[number]) => stats.good / stats.total;
  const open = all.filter(({ stats, state }) => stats.total && state !== 'superada').sort((a, b) => share(a) - share(b));
  const chosen =
    open.find(({ state }) => state === 'cuesta') ??
    // Of the started ones, the closest to being finished.
    open.filter(({ state }) => state !== 'nuevo').at(-1) ??
    all.find(({ stats, state }) => stats.total && state === 'nuevo');

  return {
    total: sum(all.map(({ stats }) => stats.total)),
    good: sum(all.map(({ stats }) => stats.good)),
    weekAgo: before.length ? sum(before) : null,
    line: line.slice(-LINE_DAYS),
    /** The place of the book in the list, and the page of it. */
    next: chosen ? { book: all.indexOf(chosen), page: chosen.stats.next.page } : null,
    books: all.map(({ book, stats, state }) => ({
      ...book,
      state,
      total: stats.total,
      good: stats.good,
      pageCount: stats.pageCount,
      pagesDone: stats.pages.length,
      pagesMastered: stats.pages.filter((page) => page.state === 'superada').length,
      /** Complete attempts at its pages. */
      attempts: sum(stats.pages.map((page) => page.attempts.length)),
      listens: sum(stats.listened.map(({ times }) => times)),
      hardPages: stats.pages.filter((page) => page.state === 'cuesta').map(({ page }) => page),
      line: stats.line.map(({ good }) => good),
    })),
  };
}
