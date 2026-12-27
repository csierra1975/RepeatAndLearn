import { Activity, Exercise, GAP, Of } from '../activities';
import { Pages } from './document';
import { Child, h } from './dom';
import { PdfStyle } from './styles';

/** What to do on paper, where what the app says is about touching or listening. */
const INSTRUCTIONS: Partial<Record<Exercise['type'], string>> = {
  elegir: 'Lee cada frase y marca la opción correcta.',
  unir: 'Une con una línea cada elemento de la izquierda con su pareja.',
  ordenar: 'Escribe las palabras en orden para formar la frase. Puede que sobre alguna.',
  corregir: 'Subraya lo que está mal en cada frase y escríbela bien debajo.',
  clasificar: 'Escribe cada palabra en su grupo.',
  dictado: 'Escucha cada frase en la app, o pide que te la lean de las soluciones, y escríbela.',
  comprender: 'Lee el texto y contesta.',
  hablar: 'Lee lo que te dicen, contesta en voz alta y después escríbelo.',
};

const instruction = (exercise: Exercise) =>
  exercise.type === 'huecos' && exercise.bank ? 'Completa con las palabras del recuadro.' : (INSTRUCTIONS[exercise.type] ?? exercise.instruction);

const letter = (i: number) => (i < 26 ? 'abcdefghijklmnopqrstuvwxyz'[i]! : String(i + 1));
/** Out of order, the same every time: sorted by a number made from each text. */
function shuffled(list: string[]) {
  const key = (text: string) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)!) % 9973, 7);
  const out = [...list].sort((a, b) => key(a) - key(b));
  return out.length > 1 && out.every((text, i) => text === list[i]) ? [...out.slice(1), out[0]!] : out;
}

const line = () => h('span', 'pdf-line');
const gaps = (text: string): Child[] => text.split(GAP).flatMap((part, i) => (i ? [h('span', 'pdf-gap'), part] : [part]));
const bank = (words: string[]) => h('div', 'pdf-bank', ...words.map((word) => h('span', '', word)));
const options = (list: string[]) => h('div', 'pdf-options', ...list.map((option) => h('span', '', option)));
const numbered = <T>(list: T[], content: (item: T) => Child[]) =>
  list.map((item, i) => h('div', 'pdf-item', list.length > 1 ? h('i', '', letter(i)) : null, h('div', '', ...content(item))));

/** The blocks of one exercise, to be filled in by hand. */
function questions(exercise: Exercise): HTMLElement[] {
  switch (exercise.type) {
    case 'huecos': {
      const list = exercise.bank ? [bank(shuffled([...exercise.bank, ...(exercise.extra ?? [])]))] : [];
      return [...list, ...numbered(exercise.items, ({ text }) => gaps(text))];
    }
    case 'elegir':
      return numbered(exercise.items, ({ text, options: all }) => [h('div', '', ...gaps(text)), options(all)]);
    case 'unir': {
      const right = shuffled(exercise.pairs.map(([, second]) => second));
      return exercise.pairs.map(([first], i) => h('div', 'pdf-match', h('span', '', first), h('span', '', right[i])));
    }
    case 'ordenar':
      return numbered(exercise.items, ({ hint, answer, extra }) =>
        [hint ? h('div', '', hint) : null, bank(shuffled([...answer, ...(extra ?? [])])), line()]);
    case 'transformar':
      return numbered(exercise.items, ({ from, key, text }) =>
        [h('div', '', from, ' ', h('span', 'pdf-key', key)), h('div', '', ...gaps(text))]);
    case 'corregir':
      return numbered(exercise.items, ({ text }) => [text, line()]);
    case 'clasificar': {
      const groups = Object.entries(exercise.groups);
      const room = Math.max(...groups.map(([, words]) => words.length));
      return [
        bank(shuffled(groups.flatMap(([, words]) => words))),
        // Three groups to a row, and each row can go on to another page.
        ...[0, 3].filter((at) => at < groups.length).map((at) =>
          h('div', 'pdf-groups', ...groups.slice(at, at + 3).map(([name]) => h('div', '', h('h3', '', name), ...Array.from({ length: room }, line))))),
      ];
    }
    case 'dictado':
      return numbered(exercise.items, () => [line(), line()]);
    case 'comprender':
      return [
        // A paragraph to a block, so that a long text can go over two pages.
        ...exercise.text.split('\n').filter(Boolean).map((paragraph) => h('p', 'pdf-reading', paragraph)),
        ...numbered(exercise.items, ({ question, options: all }) => [h('div', '', question), options(all)]),
      ];
    case 'hablar':
      return exercise.turns.map((turn) =>
        turn.you === undefined ? h('div', 'pdf-turn', turn.app) : h('div', 'pdf-turn me', h('small', '', turn.ask), line()));
  }
}

const answer = (title: Child[], why?: string) => h('div', '', h('strong', '', ...title), why ? h('p', '', why) : null);

function answers(exercise: Exercise): HTMLElement[] {
  const each = <T extends { why?: string }>(list: T[], say: (item: T) => Child[]) =>
    list.map((item, i) => answer([list.length > 1 ? `${letter(i)}) ` : '', ...say(item)], item.why));
  switch (exercise.type) {
    case 'huecos':
      return each((exercise as Of<'huecos'>).items, (item) => [item.answers.map((ways) => ways.join(' / ')).join(', ')]);
    case 'elegir':
    case 'comprender':
      return each((exercise as Of<'elegir'>).items, (item) => [item.answer]);
    case 'ordenar':
      return each(exercise.items, (item) => [item.answer.join(' ') + (item.end ?? '')]);
    case 'transformar':
      return each(exercise.items, (item) => [item.answers.join(' / ')]);
    case 'corregir':
      return each(exercise.items, (item) => [h('s', '', item.wrong), ` → ${item.answers.join(' / ')}`]);
    case 'dictado':
      return each(exercise.items, (item) => [item.text]);
    case 'unir':
      return exercise.pairs.map(([first, second]) => answer([`${first} → ${second}`]));
    case 'clasificar':
      return Object.entries(exercise.groups).map(([name, words]) => h('div', '', h('strong', '', `${name}: ${words.join(', ')}`)));
    case 'hablar':
      return exercise.turns.flatMap((turn) => (turn.you === undefined ? [] : [answer([turn.you])]));
  }
}

/** A worksheet: the exercises with room to write, and the solutions at the end. */
export function activityPages(root: HTMLElement, activity: Activity, languageName: string, style: PdfStyle) {
  const able = activity.exercises.filter(({ problem }) => !problem).map(({ content }) => content);
  const doc = new Pages(root, style, activity.title);
  doc.cover(
    { title: activity.title, subtitle: [activity.subtitle, `${languageName}, nivel ${activity.level}`].filter(Boolean).join('. ') },
    [...able.map(({ title }, i) => ({ label: title, at: `e${i}` })), { label: 'Soluciones', at: 'solutions' }],
  );
  doc.open({ title: activity.title, subtitle: activity.subtitle });
  able.forEach((exercise, i) => {
    const head = h('div', '',
      h('div', 'pdf-exercise', h('b', '', i + 1), h('h2', '', exercise.title)),
      h('p', 'pdf-muted', instruction(exercise)));
    const [first, ...rest] = questions(exercise);
    // The title of an exercise goes on the same page as its first question.
    if (first) head.append(first);
    doc.add(head, `e${i}`);
    rest.forEach((block) => doc.add(block));
  });
  doc.open({ title: 'Soluciones' }, 'solutions');
  able.forEach((exercise, i) => {
    const why = 'why' in exercise && exercise.why ? h('p', '', exercise.why) : null;
    const blocks = answers(exercise);
    blocks.forEach((block, j) => {
      const row = h('div', 'pdf-answer', h('i', '', j ? '' : i + 1), block);
      if (why && j === blocks.length - 1) block.append(why);
      doc.add(row);
    });
  });
  doc.finish();
  return activity.title;
}
