import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bookStats, courseStats, type AttemptRow, type MarkRow } from '../src/stats.js';

const phrases = ['Milk, please.', 'I need the milk', 'See you in Berlin', 'Good night'].map((target, index) => ({
  id: index + 1,
  code: `p000${index + 1}`,
  source: `frase ${index + 1}`,
  target,
}));
type Said = Partial<Pick<MarkRow, 'missing' | 'paused' | 'peeked'>> & { score: number };

/** Each run is a day of December and what was said of each phrase, by its number. */
function stats(runs: { day: number; page?: number; pauses?: number; said: Record<number, Said> }[], today = 20) {
  const marks: MarkRow[] = [];
  const attempts: AttemptRow[] = [];
  runs.forEach(({ day, page, pauses = 0, said }, index) => {
    const date = new Date(Date.UTC(2026, 11, day, 10, index));
    const runId = `r${index}`;
    const own = Object.entries(said).map(([id, mark]) => ({
      runId, phraseId: Number(id), date, day: date.toISOString().slice(0, 10), missing: [], paused: false, peeked: false, ...mark,
    }));
    marks.push(...own);
    if (!page) return;
    const good = own.filter((mark) => mark.score >= 80).length;
    const score = Math.round(own.reduce((sum, mark) => sum + mark.score, 0) / own.length);
    attempts.push({ runId, page, date, started: date, score, good, total: own.length, pauses, mastered: good === own.length && !pauses });
  });
  return bookStats({ phrases, perPage: 2, marks, attempts, today: `2026-12-${today}` });
}
const fine = { score: 100 };
const noMilk = { score: 50, missing: ['Milk,'] };

describe('book statistics', () => {
  it('starts empty and suggests the first page', () => {
    const empty = stats([]);
    assert.deepEqual([empty.good, empty.weekAgo, empty.line, empty.pages], [0, null, [], []]);
    assert.deepEqual(empty.next, { kind: 'new', page: 1 });
  });

  it('draws one point per day, also on the days without practice', () => {
    const { line, good, weekAgo } = stats([
      { day: 10, said: { 1: fine, 2: fine } },
      { day: 12, said: { 1: noMilk } },
      { day: 19, said: { 1: fine, 3: fine } },
    ]);
    assert.deepEqual(line.map((point) => point.good), [2, 2, 1, 1, 1, 1, 1, 1, 1, 3, 3]);
    assert.deepEqual([line[0]!.day, line.at(-1)!.day, good, weekAgo], ['2026-12-10', '2026-12-20', 3, 1]);
  });

  it('flags the phrases that fail twice and joins their missed words', () => {
    const { pages, words, next } = stats([
      { day: 1, page: 1, said: { 1: noMilk, 2: { score: 75, missing: ['milk'] } } },
      { day: 2, page: 1, said: { 1: noMilk, 2: fine } },
      { day: 3, page: 1, said: { 1: noMilk, 2: fine } },
    ]);
    const [page] = pages;
    assert.deepEqual([page!.state, page!.tip], ['cuesta', 'palabras']);
    assert.deepEqual(page!.phrases.map((phrase) => phrase.hard), [true, false]);
    assert.deepEqual([page!.phrases[0]!.missed, page!.phrases[0]!.often], [['milk'], true]);
    assert.deepEqual([page!.words, words], [['milk'], ['milk']]);
    assert.deepEqual(next, { kind: 'review', page: 1 });
  });

  it('forgets old failures: only the last five marks count', () => {
    const { pages } = stats([
      ...[1, 2].map((day) => ({ day, page: 1, said: { 1: noMilk, 2: fine } })),
      ...[3, 4, 5, 6, 7].map((day) => ({ day, page: 1, pauses: 1, said: { 1: fine, 2: fine } })),
    ]);
    assert.equal(pages[0]!.phrases[0]!.hard, false);
    assert.deepEqual(pages[0]!.phrases[0]!.marks, [100, 100, 100, 100, 100]);
    assert.deepEqual([pages[0]!.state, pages[0]!.tip], ['bien', 'pausas']);
  });

  it('says whether pauses or looking take most points', () => {
    const twice = (said: Said) => stats([1, 2].map((day) => ({ day, page: 1, pauses: 1, said: { 1: said, 2: fine } }))).pages[0]!.tip;
    assert.equal(twice({ score: 90, paused: true }), 'pausas');
    assert.equal(twice({ score: 90, peeked: true }), 'ayudas');
    assert.equal(twice({ score: 60, peeked: true }), 'palabras');
    assert.equal(stats([{ day: 1, page: 1, said: { 1: noMilk, 2: fine } }]).pages[0]!.tip, 'pocos');
  });

  it('clears a mastered page until its phrases fail again', () => {
    const before = [1, 2].map((day) => ({ day, page: 1, said: { 1: noMilk, 2: fine } }));
    const mastered = { day: 3, page: 1, said: { 1: fine, 2: fine } };
    const clean = stats([...before, mastered]);
    assert.deepEqual([clean.pages[0]!.state, clean.pages[0]!.tip, clean.pages[0]!.phrases[0]!.hard], ['superada', 'superada', false]);
    assert.deepEqual(clean.next, { kind: 'new', page: 2 });
    const again = stats([...before, mastered, ...[4, 5].map((day) => ({ day, said: { 1: noMilk } }))]);
    assert.deepEqual([again.pages[0]!.tip, again.pages[0]!.phrases[0]!.hard], ['vuelven', true]);
    assert.deepEqual(again.next, { kind: 'review', page: 1 });
  });

  it('keeps the capital of names and nouns', () => {
    const said = { 3: { score: 50, missing: ['See', 'Berlin'] }, 4: fine };
    const { pages } = stats([1, 2].map((day) => ({ day, page: 2, said })));
    assert.deepEqual(pages[0]!.words, ['Berlin', 'see']);
  });

  it('puts a page that keeps going badly before one just started', () => {
    const { next } = stats([
      ...[1, 2, 3].map((day) => ({ day, page: 2, said: { 3: { score: 60 }, 4: { score: 80 } } })),
      { day: 4, page: 1, said: { 1: noMilk, 2: noMilk } },
    ]);
    assert.deepEqual(next, { kind: 'review', page: 2 });
  });

  it('ends when every page is mastered', () => {
    const { next } = stats([
      { day: 1, page: 1, said: { 1: fine, 2: fine } },
      { day: 1, page: 2, said: { 3: fine, 4: fine } },
    ]);
    assert.equal(next.kind, 'done');
  });
});

describe('statistics of an aprendizaje', () => {
  const bad = { score: 20 };
  const good = { score: 100 };
  const done = stats([{ day: 10, page: 1, said: { 1: good, 2: good } }, { day: 11, page: 2, said: { 3: good, 4: good } }]);
  const stuck = stats([14, 15, 16].map((day) => ({ day, page: 1, said: { 1: good, 2: bad } })));
  const half = stats([{ day: 18, page: 1, said: { 1: good, 2: good } }]);
  const none = stats([]);
  const course = (...books: ReturnType<typeof stats>[]) => courseStats(books.map((item, index) => ({ book: { id: `${index}` }, stats: item })));

  it('adds up its books, day by day', () => {
    const all = course(done, stuck, none);
    assert.deepEqual([all.good, all.total, all.weekAgo], [5, 12, 4]);
    assert.deepEqual(all.line.map(({ good }) => good), [2, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5]);
    assert.deepEqual(all.books.map(({ state, attempts, pagesDone }) => [state, attempts, pagesDone]), [
      ['superada', 2, 2], ['cuesta', 3, 1], ['nuevo', 0, 0],
    ]);
    assert.deepEqual(all.books[1]!.hardPages, [1]);
  });

  it('counts the pages only listened to without giving them a state', () => {
    const heard = bookStats({ phrases, perPage: 2, marks: [], attempts: [], today: '2026-12-20', listens: [2, 1, 2] });
    assert.deepEqual(heard.listened, [{ page: 1, times: 1 }, { page: 2, times: 2 }]);
    const [book] = course(heard).books;
    assert.deepEqual([book!.listens, book!.state, book!.attempts], [3, 'nuevo', 0]);
  });

  it('says which book to go on with', () => {
    assert.deepEqual(course(none, half, stuck).next, { book: 2, page: 1 });
    assert.deepEqual(course(none, half, done).next, { book: 1, page: 2 });
    assert.deepEqual(course(done, none).next, { book: 1, page: 1 });
    assert.equal(course(done).next, null);
    assert.deepEqual([course().next, course().line, course().weekAgo], [null, [], null]);
  });
});
