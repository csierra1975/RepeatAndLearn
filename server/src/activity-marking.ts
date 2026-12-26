// Marks what somebody answers in an exercise, and says which sentences of it can be heard.
import { countWords, GAP, plainText, type Exercise } from './activity-format.js';
import { compare, gradeOf, withoutContractions, type Word } from './scoring.js';

export interface Marked {
  ok: boolean;
  /** The right answer. */
  answer: string;
  /** What was heard or written, word by word, where it is compared that way. */
  words?: Word[];
}

/** The hint in brackets after a gap, such as «___ (arrive)», is not part of the sentence. */
const withoutHints = (text: string) => text.replace(new RegExp(`${GAP} ?\\([^)]*\\)`, 'g'), GAP);
const fill = (text: string, answers: string[]) => {
  let gap = 0;
  return withoutHints(text).replaceAll(GAP, () => answers[gap++] ?? '');
};
const sentenceOf = (item: { answer: string[]; end?: string }) => item.answer.join(' ') + (item.end ?? '');
/** Where a mistake is, not inside another word: «is» is not in «this». */
function correct(text: string, wrong: string, right: string) {
  const letter = /[\p{L}\p{N}]/u;
  for (let at = text.indexOf(wrong); at >= 0; at = text.indexOf(wrong, at + 1)) {
    if (!letter.test(text[at - 1] ?? ' ') && !letter.test(text[at + wrong.length] ?? ' ')) return text.slice(0, at) + right + text.slice(at + wrong.length);
  }
  return text.replace(wrong, () => right);
}

/**
 * Marks the answers, one text for each thing to answer: gaps, questions, sentences, pairs (the text on the
 * right), words to sort (their group) or turns to say.
 */
export function mark(exercise: Exercise, answers: string[], lang: string): Marked[] {
  const said = (index: number) => answers[index] ?? '';
  // «hasn't» and «has not» are the same answer.
  const plain = (text: string) => (lang === 'en' ? withoutContractions(plainText(text)) : plainText(text));
  const oneOf = (given: string, right: string[]) => !!plain(given) && right.some((one) => plain(one) === plain(given));
  switch (exercise.type) {
    case 'huecos':
      return exercise.items.flatMap((item) => item.answers).map((right, i) => ({ ok: oneOf(said(i), right), answer: right[0]! }));
    case 'elegir':
    case 'comprender':
      return exercise.items.map(({ answer }, i) => ({ ok: said(i) === answer, answer }));
    case 'unir':
      return exercise.pairs.map(([, answer], i) => ({ ok: said(i) === answer, answer }));
    case 'ordenar':
      return exercise.items.map((item, i) => ({ ok: plainText(said(i)) === plainText(item.answer.join(' ')), answer: sentenceOf(item) }));
    case 'transformar':
      return exercise.items.map(({ answers: right }, i) => ({ ok: oneOf(said(i), right), answer: right[0]! }));
    case 'corregir':
      // The whole sentence is compared, so it does not matter how much of it was picked to be changed.
      return exercise.items.map(({ text, wrong, answers: right }, i) => {
        const sentences = right.map((one) => correct(text, wrong, one));
        return { ok: oneOf(said(i), sentences), answer: right[0]! };
      });
    case 'clasificar':
      return Object.entries(exercise.groups).flatMap(([answer, words]) => words.map(() => answer)).map((answer, i) => ({ ok: said(i) === answer, answer }));
    case 'dictado':
      return exercise.items.map(({ text }, i) => {
        const { score, words } = compare(text, said(i), lang);
        // Many more words than there were is not right either.
        return { ok: score === 100 && countWords(said(i)) <= countWords(text) + 2, answer: text, words };
      });
    case 'hablar':
      return spoken(exercise.turns).map(({ you, must }, i) => {
        if (must) {
          // The words that matter may come in another order.
          const words = must.map((word) => ({ word, ok: compare(word, said(i), lang).score === 100 }));
          return { ok: words.every(({ ok }) => ok), answer: you, words };
        }
        const { score, words } = compare(you, said(i), lang);
        return { ok: gradeOf(score) === 'bien', answer: you, words };
      });
  }
}
type Turns = Extract<Exercise, { type: 'hablar' }>['turns'];
const spoken = (turns: Turns) => turns.flatMap((turn) => ('you' in turn ? [turn] : []));

/** Long texts are said sentence by sentence. */
const sentences = (text: string) => (text.match(/[^.!?\n]+(?:[.!?]+(?=\s|$)|\n|$)|[^\s]+/g) ?? [text]).map((one) => one.trim()).filter((one) => /[\p{L}\p{N}]/u.test(one));

/** What can be heard of an exercise, with everything right. */
export function clips(exercise: Exercise): string[] {
  switch (exercise.type) {
    case 'huecos':
      return exercise.items.map(({ text, answers }) => fill(text, answers.map((right) => right[0]!))).flatMap((text) => (text.length > 300 ? sentences(text) : text));
    case 'elegir':
      return exercise.items.map(({ text, answer }) => (text.includes(GAP) ? fill(text, [answer]) : answer));
    case 'unir':
      return exercise.pairs.flat();
    case 'ordenar':
      return exercise.items.map(sentenceOf);
    case 'transformar':
      return exercise.items.map(({ text, answers }) => fill(text, answers));
    case 'corregir':
      return exercise.items.map(({ text, wrong, answers }) => correct(text, wrong, answers[0]!));
    case 'clasificar':
      return Object.values(exercise.groups).flat();
    case 'dictado':
      return exercise.items.map(({ text }) => text);
    case 'comprender':
      return sentences(exercise.text);
    case 'hablar':
      return exercise.turns.map((turn) => ('app' in turn ? turn.app : turn.you));
  }
}

/**
 * What was said aloud, as an answer to the exercise: the gaps of a sentence said whole, the option chosen
 * or the pieces in order. Null when it does not fit.
 */
export function heardAs(exercise: Exercise, item: number, heard: string, lang: string): string[] | null {
  const said = plainText(heard);
  if (!said) return null;
  if (exercise.type === 'huecos' || exercise.type === 'transformar') {
    const text = exercise.items[item]?.text;
    if (!text) return null;
    const parts = withoutHints(text).split(GAP).map((part) => plainText(part).split(' ').filter(Boolean));
    const escape = (words: string[]) => words.map((word) => word.replace(/[$()*+.?[\\\]^{|}/-]/g, '\\$&')).join(' ');
    // Two words on each side are enough to find a gap, and leave room for what was not heard well.
    const pattern = parts
      .map((words, i) => {
        if (i === 0) return words.length ? `(?:^|.* )${escape(words.slice(-2))} ` : '^';
        const last = i === parts.length - 1;
        if (!words.length) return last ? '$' : ' ';
        const middle = last || words.length <= 2 ? escape(last ? words.slice(0, 2) : words) : `${escape(words.slice(0, 2))}(?: .*)? ${escape(words.slice(words.length === 3 ? -1 : -2))}`;
        return last ? ` ${middle}(?: .*)?$` : ` ${middle} `;
      })
      .join('(.+?)');
    return new RegExp(pattern, 'u').exec(said)?.slice(1) ?? null;
  }
  if (exercise.type === 'elegir') {
    const question = exercise.items[item];
    if (!question) return null;
    const marks = question.options.map((option) => {
      const whole = question.text.includes(GAP) ? fill(question.text, [option]) : option;
      return { option, same: plainText(whole) === said || plainText(option) === said, score: compare(whole, heard, lang).score };
    });
    const exact = marks.find(({ same }) => same);
    if (exact) return [exact.option];
    marks.sort((a, b) => b.score - a.score);
    return marks[0]!.score >= 60 && marks[0]!.score > marks[1]!.score ? [marks[0]!.option] : null;
  }
  if (exercise.type === 'ordenar') {
    const wanted = exercise.items[item];
    if (!wanted) return null;
    let left = [...wanted.answer, ...(wanted.extra ?? [])];
    let rest = `${said} `;
    const order: string[] = [];
    while (rest.trim()) {
      const next = left.filter((piece) => rest.startsWith(`${plainText(piece)} `)).sort((a, b) => b.length - a.length)[0];
      if (!next) break;
      order.push(next);
      left = left.filter((_, i) => i !== left.indexOf(next));
      rest = rest.slice(plainText(next).length + 1);
    }
    return order.length > 1 ? order : null;
  }
  return null;
}
