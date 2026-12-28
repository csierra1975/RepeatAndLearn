// About how long each thing takes to somebody who is learning: with its pauses, its doubts and the time to
// think, not how fast it could be gone through. What activities take is worked out by the server, which has
// their exercises (server/src/activity-time.ts). Without Angular, so it can be tested alone.
import type { Level } from './api';
import type { Topic } from './grammar-api';
import { duration } from './study-period';

/** Hearing a phrase, trying to say it, hearing the answer, and stopping now and then: the higher the level, the longer they are. */
const PHRASE: Record<Level, number> = { principiante: 10, medio: 15, avanzado: 18 };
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

/** Phrases of several levels together count as the middle one. */
export const phrasesTime = (phrases: number, level: Level = 'medio') => phrases * PHRASE[level];
export const linesTime = (lines: number, level: Level) => phrasesTime(lines, level) * LINE;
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

/** «7 min aprox.», «35 min aprox.», «1 h 15 min aprox.»: rounder the longer it is. Nothing when there is nothing to do. */
export function about(seconds: number) {
  if (!seconds) return '';
  const minutes = seconds / 60;
  const step = minutes <= 10 ? 1 : minutes <= 60 ? 5 : 15;
  // Without a line break between a number and its unit.
  const said = duration(Math.max(1, Math.round(minutes / step) * step) * 60).replace(/(\d) /g, '$1\u00a0');
  return `${said} aprox.`;
}
