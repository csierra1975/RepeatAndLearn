// About how long an exercise takes to somebody who is learning: reading each sentence, thinking, answering and
// looking at what was wrong. Not how fast it could be done by who knows the answers. An exercise of the usual
// size comes to two or three minutes.
import { GAP, countWords, type Exercise } from './activity-format.js';

/** Reading what has to be done and, at the end, the corrections. */
const AROUND = 30;
/** For each word of a text to understand, read slowly or heard twice. */
const READ_WORD = 0.6;

/** In seconds. */
export function exerciseTime(exercise: Exercise): number {
  switch (exercise.type) {
    case 'huecos':
      return AROUND + exercise.items.reduce((sum, { text }) => sum + 15 + 15 * (text.split(GAP).length - 1), 0);
    case 'elegir':
      return AROUND + 25 * exercise.items.length;
    case 'unir':
      return AROUND + 15 * exercise.pairs.length;
    case 'ordenar':
    case 'corregir':
    case 'dictado':
      return AROUND + 35 * exercise.items.length;
    case 'transformar':
      return AROUND + 45 * exercise.items.length;
    case 'clasificar':
      return AROUND + 10 * Object.values(exercise.groups).flat().length;
    case 'comprender':
      return AROUND + Math.round(READ_WORD * countWords(exercise.text)) + 25 * exercise.items.length;
    case 'hablar':
      return AROUND + exercise.turns.reduce((sum, turn) => sum + ('you' in turn ? 25 : 8), 0);
  }
}

/** Of a whole activity; an exercise with a problem is not done, so it takes nothing. */
export const activityTime = (exercises: ({ exercise: Exercise } | { problem: string })[]) =>
  exercises.reduce((sum, one) => sum + ('exercise' in one ? exerciseTime(one.exercise) : 0), 0);
