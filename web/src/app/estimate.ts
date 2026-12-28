// About how long each thing takes to somebody who is learning: with its pauses, its doubts and the time to
// think, not how fast it could be gone through. What it takes to say the phrases of a list, and what
// activities take, is worked out by the server, which has all that is in them (phrase-time.ts and
// activity-time.ts of server/src). Without Angular, so it can be tested alone.
import type { Topic } from './grammar-api';
import { duration } from './study-period';

/** Seconds it takes to say a phrase whose text is not at hand. */
const PHRASE = 1.7;
/** A phrase is heard, said and its answer heard. */
const TIMES = 3;
/** Seconds of pause for each phrase where each one goes at their own pace: those of the normal speed. */
export const OWN_PACE = 3.5;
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

/** A phrase at one's own pace. What it takes to say it is as in phrase_seconds() of the database. */
export const phraseTime = (text: string) => TIMES * Math.max(1, text.length / 15) + OWN_PACE;
/** These phrases, with `pauses` seconds for each one. */
export const pageTime = (phrases: { seconds: number }[], pauses: number) =>
  phrases.reduce((sum, { seconds }) => sum + TIMES * seconds + pauses, 0);
/** Phrases whose text is not at hand, with `pauses` seconds for each one. */
export const phrasesTime = (phrases: number, pauses: number) => phrases * (TIMES * PHRASE + pauses);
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

/** Of the phrases of a list there are to practise in a language, with `pauses` seconds for each one. */
export function bookTime(book: Parameters<typeof phrasesIn>[0] & { spoken: number }, language: string, pauses: number) {
  return book.phraseCount ? phrasesIn(book, language) * ((TIMES * book.spoken) / book.phraseCount + pauses) : 0;
}

/** «7 min aprox.», «35 min aprox.», «1 h 15 min aprox.»: rounder the longer it is. Nothing when there is nothing to do. */
export function about(seconds: number) {
  if (!seconds) return '';
  const minutes = seconds / 60;
  const step = minutes <= 10 ? 1 : minutes <= 60 ? 5 : 15;
  // Without a line break between a number and its unit.
  const said = duration(Math.max(1, Math.round(minutes / step) * step) * 60).replace(/(\d) /g, '$1\u00a0');
  return `${said} aprox.`;
}
