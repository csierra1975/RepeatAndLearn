// The JSON format of an activity: a set of exercises, each of one type, done in the order of the file.
// An activity with something wrong in one exercise is still read: that exercise says what to put right.
import { AppError } from './errors.js';
import { LANGUAGES } from './format.js';
import { guides, type Target } from './grammar.js';
import { stripInvisible, textProblem } from './text.js';

export const ACTIVITY_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export const COLORS = ['verde', 'azul', 'morado', 'rosa', 'naranja', 'grafito'] as const;
export type Color = (typeof COLORS)[number];

export const MAX_ACTIVITY_BYTES = 1024 * 1024;
export const MAX_EXERCISES = 60;
export const MAX_TITLE = 200;
export const MAX_DESCRIPTION = 1000;
const MAX_TEXT = 500;
const MAX_READING = 3000;
const MAX_ITEMS = 30;
/** A gap to fill in, inside a text. */
export const GAP = '___';

interface Common {
  title: string;
  /** What it is about. */
  about: string;
  /** What has to be done. */
  instruction: string;
  /** Said once the whole exercise is marked. */
  why?: string;
  /** A topic of the grammar guide. */
  grammar?: string;
}
type Why = { why?: string };
export type Exercise = Common &
  (
    | { type: 'huecos'; items: ({ text: string; answers: string[][] } & Why)[]; bank?: string[]; extra?: string[] }
    | { type: 'elegir'; items: ({ text: string; options: string[]; answer: string } & Why)[] }
    | { type: 'unir'; pairs: [string, string][] }
    | { type: 'ordenar'; items: ({ hint?: string; answer: string[]; end?: string; extra?: string[] } & Why)[] }
    | { type: 'transformar'; items: ({ from: string; key: string; words?: [number, number]; text: string; answers: string[] } & Why)[] }
    | { type: 'corregir'; items: ({ text: string; wrong: string; answers: string[] } & Why)[] }
    | { type: 'clasificar'; groups: Record<string, string[]>; speak?: boolean }
    | { type: 'dictado'; items: ({ text: string } & Why)[] }
    | { type: 'comprender'; text: string; listen?: boolean; items: ({ question: string; options: string[]; answer: string } & Why)[] }
    | { type: 'hablar'; turns: ({ app: string } | { you: string; ask: string; must?: string[] })[] }
  );
export type ExerciseType = Exercise['type'];

/** What each type says when the file does not explain it. */
const TYPES: Record<ExerciseType, { title: string; about: string; instruction: string }> = {
  huecos: { title: 'Completa los huecos', about: 'Practicas la palabra o la forma que pide cada frase.', instruction: 'Rellena cada hueco.' },
  elegir: { title: 'Elige la opción correcta', about: 'Practicas a distinguir formas que se parecen.', instruction: 'Lee cada frase y elige la opción correcta.' },
  unir: { title: 'Une las parejas', about: 'Practicas qué va con qué.', instruction: 'Toca un elemento de la izquierda y después su pareja de la derecha.' },
  ordenar: { title: 'Ordena la frase', about: 'Practicas el orden de las palabras.', instruction: 'Toca las palabras en orden para formar la frase.' },
  transformar: { title: 'Dilo de otra manera', about: 'Practicas cómo decir lo mismo con otra estructura.', instruction: 'Completa la segunda frase para que signifique lo mismo, con la palabra dada y sin cambiarla.' },
  corregir: { title: 'Corrige los errores', about: 'Practicas a encontrar errores y corregirlos.', instruction: 'Toca lo que está mal en cada frase y escríbelo bien.' },
  clasificar: { title: 'Clasifica las palabras', about: 'Practicas a agrupar palabras por lo que tienen en común.', instruction: 'Pon cada palabra en su grupo.' },
  dictado: { title: 'Dictado', about: 'Practicas el oído y la ortografía.', instruction: 'Escucha y escribe lo que oyes.' },
  comprender: { title: 'Comprende el texto', about: 'Practicas a buscar información en un texto.', instruction: 'Lee o escucha el texto y contesta.' },
  hablar: { title: 'Contesta en voz alta', about: 'Practicas una conversación corta.', instruction: 'Escucha lo que te dicen y contesta en voz alta.' },
};
export const isType = (value: unknown): value is ExerciseType => typeof value === 'string' && Object.hasOwn(TYPES, value);

/** An exercise as it is kept. With a problem, it is as it came in the file and is left out until it is put right. */
export type Kept = { id: string } & ({ exercise: Exercise } | { problem: string; raw: Record<string, unknown> });

export interface ActivityDetails {
  title: string;
  subtitle: string;
  description: string;
  level: ActivityLevel;
  language: string;
  color: Color;
}

/** What is wrong with one exercise; it does not stop the rest from being read. */
class Problem extends Error {}
const wrong = (message: string): never => {
  throw new Problem(message);
};

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Line breaks stay in long texts; everywhere else, one space. */
const clean = (value: string) => stripInvisible(value).replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const cleanLine = (value: string) => clean(value).replace(/\n+/g, ' ');

function text(value: unknown, name: string, { max = MAX_TEXT, lines = false } = {}): string {
  const said = typeof value === 'number' ? String(value) : value;
  if (typeof said !== 'string' || !said.trim()) return wrong(`falta «${name}».`);
  const written = lines ? clean(said) : cleanLine(said);
  if (written.length > max) wrong(`«${name}» no puede pasar de ${max} caracteres.`);
  const problem = textProblem(written);
  if (problem) wrong(`en «${name}»: ${problem}`);
  return written;
}
const maybe = (value: unknown, name: string, options?: { max?: number; lines?: boolean }) =>
  value === undefined || value === null || value === '' ? undefined : text(value, name, options);

function list<T>(value: unknown, name: string, read: (item: unknown, index: number) => T, { min = 1, max = MAX_ITEMS } = {}): T[] {
  if (!Array.isArray(value)) return wrong(`falta la lista «${name}».`);
  if (value.length < min) wrong(min === 1 ? `la lista «${name}» está vacía.` : `«${name}» necesita al menos ${min}.`);
  if (value.length > max) wrong(`«${name}» no puede tener más de ${max}.`);
  return value.map(read);
}
const texts = (value: unknown, name: string, limits?: { min?: number; max?: number }) => list(value, name, (one) => text(one, name), limits);
const maybeTexts = (value: unknown, name: string) => (value === undefined || (Array.isArray(value) && !value.length) ? undefined : texts(value, name));

/** The elements of an exercise. What is wrong in one says which, when there are several. */
function items<T>(value: unknown, read: (item: Record<string, unknown>) => T, name = 'items', limits?: { min?: number; max?: number }): T[] {
  return list(
    value,
    name,
    (item, index) => {
      try {
        return read(isObject(item) ? item : wrong('no está bien escrito.'));
      } catch (error) {
        if (error instanceof Problem && (value as unknown[]).length > 1) wrong(`en el ${index + 1}, ${error.message}`);
        throw error;
      }
    },
    limits,
  );
}

export const gapsIn = (value: string) => value.split(GAP).length - 1;
const whyOf = (item: Record<string, unknown>) => {
  const why = maybe(item['why'], 'why');
  return why ? { why } : {};
};
/** «answers» where there is only one thing to answer: every text is another way of saying it. */
const ways = (value: unknown) => texts(Array.isArray(value) ? value.flat() : value, 'answers');

function repeated(values: string[]): string | undefined {
  const seen = new Set<string>();
  return values.find((value) => seen.size === seen.add(value.toLocaleLowerCase()).size);
}

function optionsOf(item: Record<string, unknown>) {
  const options = texts(item['options'], 'options', { min: 2, max: 8 });
  const again = repeated(options);
  if (again) wrong(`la opción «${again}» está repetida.`);
  const answer = text(item['answer'], 'answer');
  if (!options.includes(answer)) wrong(`la respuesta «${answer}» no está entre las opciones.`);
  return { options, answer };
}

const READ: { [T in ExerciseType]: (data: Record<string, unknown>) => Omit<Extract<Exercise, { type: T }>, 'type' | keyof Common> } = {
  huecos(data) {
    const read = items(data['items'], (item) => {
      const sentence = text(item['text'], 'text', { max: MAX_READING, lines: true });
      const gaps = gapsIn(sentence);
      if (!gaps) wrong(`el texto no tiene ningún hueco: escribe ${GAP} donde vaya.`);
      const given = Array.isArray(item['answers']) ? item['answers'] : wrong('falta la lista «answers».');
      // With one gap, several texts are several ways of filling it.
      const perGap = gaps === 1 && given.every((one) => !Array.isArray(one)) ? [given] : given;
      const answers = list(perGap, 'answers', (one) => texts(Array.isArray(one) ? one : [one], 'answers'));
      if (answers.length !== gaps) wrong(`hay ${gaps} huecos y ${answers.length} respuestas.`);
      return { text: sentence, answers, ...whyOf(item) };
    });
    const bank = maybeTexts(data['bank'], 'bank');
    const extra = maybeTexts(data['extra'], 'extra');
    if (extra && !bank) wrong('«extra» son palabras que sobran en la lista, así que hace falta «bank».');
    if (!bank) return { items: read };
    // Each word of the list is used once.
    const left = [...bank, ...(extra ?? [])];
    for (const answers of read.flatMap((item) => item.answers)) {
      const at = left.findIndex((word) => answers.includes(word));
      if (at < 0) wrong(`la respuesta «${answers[0]}» no está en la lista «bank», o hace falta más veces.`);
      left.splice(at, 1);
    }
    return { items: read, bank, ...(extra && { extra }) };
  },
  elegir: (data) => ({ items: items(data['items'], (item) => ({ text: text(item['text'], 'text'), ...optionsOf(item), ...whyOf(item) })) }),
  unir(data) {
    const pairs = list(
      data['pairs'],
      'pairs',
      (pair): [string, string] => {
        if (!Array.isArray(pair) || pair.length !== 2) return wrong('cada pareja de «pairs» son dos textos.');
        return [text(pair[0], 'pairs'), text(pair[1], 'pairs')];
      },
      { min: 2, max: 12 },
    );
    const again = repeated(pairs.map(([left]) => left));
    if (again) wrong(`«${again}» está en dos parejas.`);
    return { pairs };
  },
  ordenar: (data) => ({
    items: items(data['items'], (item) => {
      const hint = maybe(item['hint'], 'hint');
      const end = maybe(item['end'], 'end', { max: 3 });
      const extra = maybeTexts(item['extra'], 'extra');
      return { ...(hint && { hint }), answer: texts(item['answer'], 'answer', { min: 2 }), ...(end && { end }), ...(extra && { extra }), ...whyOf(item) };
    }),
  }),
  transformar: (data) => ({
    items: items(data['items'], (item) => {
      const sentence = text(item['text'], 'text');
      if (gapsIn(sentence) !== 1) wrong(`el texto tiene que tener un hueco, ${GAP}, y solo uno.`);
      const key = text(item['key'], 'key', { max: 60 });
      const answers = ways(item['answers']);
      const limits = item['words'];
      let words: [number, number] | undefined;
      if (limits !== undefined && limits !== null) {
        const [least, most] = Array.isArray(limits) ? limits : [];
        if (![least, most].every((one) => Number.isInteger(one) && one > 0 && one <= 50) || least > most) wrong('«words» son dos números, el mínimo y el máximo de palabras.');
        words = [least, most];
      }
      for (const answer of answers) {
        if (!` ${plainText(answer)} `.includes(` ${plainText(key)} `)) wrong(`la respuesta «${answer}» no lleva la palabra «${key}».`);
        const count = countWords(answer);
        if (words && (count < words[0] || count > words[1])) wrong(`la respuesta «${answer}» tiene ${count} palabras, y «words» pide de ${words[0]} a ${words[1]}.`);
      }
      return { from: text(item['from'], 'from'), key, ...(words && { words }), text: sentence, answers, ...whyOf(item) };
    }),
  }),
  corregir: (data) => ({
    items: items(data['items'], (item) => {
      const sentence = text(item['text'], 'text');
      const mistake = text(item['wrong'], 'wrong');
      if (!sentence.includes(mistake)) wrong(`«${mistake}» no está en la frase.`);
      return { text: sentence, wrong: mistake, answers: ways(item['answers']), ...whyOf(item) };
    }),
  }),
  clasificar(data) {
    if (!isObject(data['groups'])) return wrong('falta «groups», con el nombre de cada grupo y sus palabras.');
    const groups = Object.entries(data['groups']).map(([name, words]) => [text(name, 'groups', { max: 60 }), texts(words, name)] as const);
    if (groups.length < 2 || groups.length > 6) wrong('«groups» tiene que tener entre 2 y 6 grupos.');
    const twice = repeated(groups.map(([name]) => name)) ?? repeated(groups.flatMap(([, words]) => words));
    if (twice) wrong(`«${twice}» está repetido.`);
    return { groups: Object.fromEntries(groups), ...(data['speak'] === true && { speak: true }) };
  },
  dictado: (data) => ({ items: items(data['items'], (item) => ({ text: text(item['text'], 'text'), ...whyOf(item) })) }),
  comprender: (data) => ({
    text: text(data['text'], 'text', { max: MAX_READING, lines: true }),
    ...(data['listen'] === true && { listen: true }),
    items: items(data['items'], (item) => ({ question: text(item['question'], 'question'), ...optionsOf(item), ...whyOf(item) })),
  }),
  hablar(data) {
    const turns = items(
      data['turns'],
      (turn) => {
        if (turn['app'] !== undefined) return { app: text(turn['app'], 'app') };
        const you = text(turn['you'], 'you');
        const must = maybeTexts(turn['must'], 'must');
        const lost = must?.find((word) => !` ${plainText(you)} `.includes(` ${plainText(word)} `));
        if (lost) wrong(`«${lost}», de «must», no está en la respuesta «${you}».`);
        return { you, ask: text(turn['ask'], 'ask'), ...(must && { must }) };
      },
      'turns',
    );
    if (!turns.some((turn) => 'you' in turn)) wrong('ningún turno tiene «you», lo que hay que contestar.');
    return { turns };
  },
};

/** To compare what is written: without capitals, punctuation or curly apostrophes. */
export const plainText = (value: string) =>
  value.normalize('NFC').toLocaleLowerCase().replace(/[’‘´`]/g, "'").replace(/[^\p{L}\p{M}\p{N}'/%€$£+-]+/gu, ' ').replace(/(?<![\p{L}\p{N}])['-]+|['-]+(?![\p{L}\p{N}])/gu, ' ').replace(/\s+/g, ' ').trim();
export const countWords = (value: string) => plainText(value).split(' ').filter(Boolean).length;

/** One exercise, or what is wrong with it. */
export function readExercise(data: Record<string, unknown>, language: string): { exercise: Exercise } | { problem: string } {
  try {
    const type = data['type'];
    if (!isType(type)) {
      return { problem: type ? `no existe el tipo «${String(type).slice(0, 40)}». Los que hay son: ${Object.keys(TYPES).join(', ')}.` : 'falta «type», el tipo de ejercicio.' };
    }
    const own = TYPES[type];
    const why = maybe(data['why'], 'why');
    const grammar = maybe(data['grammar'], 'grammar');
    if (grammar && !guides[language as Target]?.topics.has(grammar)) wrong(`la guía de gramática no tiene el tema «${grammar}».`);
    const exercise = {
      type,
      title: maybe(data['title'], 'title', { max: MAX_TITLE }) ?? own.title,
      about: maybe(data['about'], 'about') ?? own.about,
      instruction: maybe(data['instruction'], 'instruction') ?? own.instruction,
      ...READ[type](data),
      ...(why && { why }),
      ...(grammar && { grammar }),
    } as Exercise;
    return { exercise };
  } catch (error) {
    if (error instanceof Problem) return { problem: error.message };
    throw error;
  }
}

const invalid = (message: string): never => {
  throw new AppError(400, message);
};

function readJson(source: string): unknown {
  if (Buffer.byteLength(source) > MAX_ACTIVITY_BYTES) invalid('El fichero supera 1 MB.');
  try {
    return JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch {
    return invalid('No se ha podido leer el JSON: hay algo mal escrito, como una coma o unas comillas que faltan. Compáralo con el ejemplo.');
  }
}

/** The details of an activity, from a file or from its form. */
export function readDetails(data: Record<string, unknown>): Omit<ActivityDetails, 'language'> {
  const name = (key: string, label: string, max: number) => {
    const value = data[key] ?? '';
    if (typeof value !== 'string' || clean(value).length > max) return invalid(`${label} no puede pasar de ${max} caracteres.`);
    const written = key === 'description' ? clean(value) : cleanLine(value);
    const problem = textProblem(written, { letter: key === 'title' });
    if (problem) return invalid(`${label}: ${problem}`);
    return written;
  };
  const title = name('title', 'El título', MAX_TITLE) || invalid('La actividad no tiene título. Ponlo en «title».');
  const level = String(data['level'] ?? '').toUpperCase() as ActivityLevel;
  if (!ACTIVITY_LEVELS.includes(level)) invalid('Falta el nivel de la actividad. Pon en «level» uno de estos: A1, A2, B1, B2, C1 o C2.');
  const color = (data['color'] ?? 'verde') as Color;
  if (!COLORS.includes(color)) invalid(`El color de la actividad tiene que ser uno de estos: ${COLORS.join(', ')}.`);
  return { title, subtitle: name('subtitle', 'El subtítulo', MAX_TITLE), description: name('description', 'La descripción', MAX_DESCRIPTION), level, color };
}

function readList(value: unknown, language: string): (Kept extends infer K ? (K extends unknown ? Omit<K, 'id'> : never) : never)[] {
  if (!Array.isArray(value) || !value.length) return invalid('No se ha encontrado ningún ejercicio. Van en la lista «exercises».');
  if (value.length > MAX_EXERCISES) invalid(`Una actividad puede tener ${MAX_EXERCISES} ejercicios como mucho.`);
  return value.map((item, index) => {
    if (!isObject(item)) return invalid(`El ejercicio ${index + 1} no está bien escrito. Compáralo con el ejemplo.`);
    const read = readExercise(item, language);
    return 'exercise' in read ? read : { ...read, raw: item };
  });
}

export function parseActivity(source: string) {
  const data = readJson(source);
  if (!isObject(data) || (data['kind'] !== undefined && data['kind'] !== 'actividad') || data['phrases'] !== undefined) return invalid('Este fichero no parece una actividad. Compáralo con el ejemplo.');
  if (data['formatVersion'] !== undefined && data['formatVersion'] !== 1) invalid('Este fichero es de una versión que no conocemos. Compáralo con el ejemplo.');
  const language = data['language'] ?? 'en';
  if (!LANGUAGES.some(({ code }) => code === language)) invalid(`El idioma de la actividad, en «language», tiene que ser uno de estos: ${LANGUAGES.map(({ code }) => code).join(', ')}.`);
  return { details: { ...readDetails(data), language: language as string }, exercises: readList(data['exercises'], language as string) };
}

/** Exercises to add to an activity: a whole activity, a list of them or just one. */
export function parseExercises(source: string, language: string) {
  const data = readJson(source);
  if (Array.isArray(data)) return readList(data, language);
  if (isObject(data) && data['exercises'] !== undefined) {
    if (data['language'] !== undefined && data['language'] !== language) invalid('Esos ejercicios son de otro idioma.');
    return readList(data['exercises'], language);
  }
  return readList(isObject(data) && data['type'] !== undefined ? [data] : undefined, language);
}
