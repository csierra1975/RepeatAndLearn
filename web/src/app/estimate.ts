// About how long each thing takes to somebody who is learning: with its pauses, its doubts and the time to
// think, not how fast it could be gone through. What lists of phrases and activities take is worked out by
// the server, which has all that is in them (phrase-time.ts and activity-time.ts of server/src). Without Angular, so it can be tested alone.
import type { Topic } from './grammar-api';
import { duration } from './study-period';

/** A phrase whose text is not at hand. */
const PHRASE = 9;
/** Of a phrase: half of the lines of a dialogue are only heard. */
const LINE = 0.75;
/** Hearing a word of a ficha, finding it in the drawing, its example, and its turn in the test. */
const WORD = 25;
/** Remembering an expression, turning its card over and marking it. */
const FLASHCARD = 20;
/** For each word of an explanation, read slowly. */
const READ_WORD = 0.6;
/** Hearing an example of the grammar, or seeing why a mistake is one. */
const EXAMPLE = 10;

/** Hearing a phrase, saying it and hearing the answer, with its pauses. As in server/src/phrase-time.ts. */
export const phraseTime = (text: string) => 2.5 + 3 * Math.max(1, text.length / 15);
export const phrasesTime = (phrases: number) => phrases * PHRASE;
export const linesTime = (lines: { source: string }[]) => lines.reduce((sum, { source }) => sum + phraseTime(source) * LINE, 0);
export const fichaTime = (words: number) => words * WORD;
export const flashcardsTime = (cards: number) => cards * FLASHCARD;

export function topicTime({ es, examples, mistakes }: Pick<Topic, 'es' | 'examples' | 'mistakes'>) {
  const texts = [es.when, es.form, es.why, es.table?.head ?? [], es.table?.rows ?? []].flat(2);
  return texts.join(' ').split(/\s+/).filter(Boolean).length * READ_WORD + (examples.length + mistakes.length) * EXAMPLE;
}

/** How many phrases of a list there are to practise in a language: those translated, or all while there are none. */
export function phrasesIn(book: { baseLanguage: string; phraseCount: number; languages: Record<string, number> }, language: string) {
  return (language !== book.baseLanguage && book.languages[language]) || book.phraseCount;
}

/** Of the phrases of a list there are to practise in a language. */
export const bookTime = (book: Parameters<typeof phrasesIn>[0] & { seconds: number }, language: string) =>
  book.phraseCount ? (book.seconds * phrasesIn(book, language)) / book.phraseCount : 0;

/** «7 min aprox.», «35 min aprox.», «1 h 15 min aprox.»: rounder the longer it is. Nothing when there is nothing to do. */
export function about(seconds: number) {
  if (!seconds) return '';
  const minutes = seconds / 60;
  const step = minutes <= 10 ? 1 : minutes <= 60 ? 5 : 15;
  // Without a line break between a number and its unit.
  const said = duration(Math.max(1, Math.round(minutes / step) * step) * 60).replace(/(\d) /g, '$1\u00a0');
  return `${said} aprox.`;
}
