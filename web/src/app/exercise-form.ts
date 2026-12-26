// Turns an exercise into the fields of a form and back.
import type { ExerciseType } from './activities';

/** «list» has one thing in each line; «gaps», one line for each gap with its answers separated by « / ». */
export interface Field {
  key: string;
  label: string;
  hint?: string;
  kind?: 'text' | 'long' | 'list' | 'gaps' | 'check' | 'range';
  optional?: boolean;
  /** What is written is in the language of the activity. */
  foreign?: boolean;
}
interface Shape {
  /** The list of the exercise that can grow. */
  rows: 'items' | 'pairs' | 'groups' | 'turns';
  name: string;
  add: string;
  fields: Field[];
  top?: Field[];
}
export type Row = Record<string, string>;
export interface ExerciseForm {
  top: Row;
  rows: Row[];
}

const WHY: Field = { key: 'why', label: 'Explicación al corregir', kind: 'long', optional: true };
const OPTIONS: Field[] = [
  { key: 'options', label: 'Opciones', hint: 'una en cada línea', kind: 'list', foreign: true },
  { key: 'answer', label: 'La correcta', hint: 'igual que en las opciones', foreign: true },
];
export const COMMON: Field[] = [
  { key: 'title', label: 'Título' },
  { key: 'about', label: 'De qué se trata', kind: 'long' },
  { key: 'instruction', label: 'Qué hay que hacer', kind: 'long' },
];
export const SHAPES: Record<ExerciseType, Shape> = {
  huecos: {
    rows: 'items', name: 'Frase', add: 'Otra frase',
    fields: [
      { key: 'text', label: 'Texto', hint: 'con ___ en cada hueco', kind: 'long', foreign: true },
      { key: 'answers', label: 'Respuestas', hint: 'una línea por hueco; si valen varias, sepáralas con /', kind: 'gaps', foreign: true },
      WHY,
    ],
    top: [
      { key: 'bank', label: 'Lista de palabras', hint: 'una en cada línea; vacía, se escribe en los huecos', kind: 'list', optional: true, foreign: true },
      { key: 'extra', label: 'Palabras que sobran', hint: 'una en cada línea', kind: 'list', optional: true, foreign: true },
    ],
  },
  elegir: { rows: 'items', name: 'Pregunta', add: 'Otra pregunta', fields: [{ key: 'text', label: 'Texto', hint: 'con ___ si hay un hueco', kind: 'long', foreign: true }, ...OPTIONS, WHY] },
  unir: { rows: 'pairs', name: 'Pareja', add: 'Otra pareja', fields: [{ key: '0', label: 'Izquierda', foreign: true }, { key: '1', label: 'Derecha', foreign: true }] },
  ordenar: {
    rows: 'items', name: 'Frase', add: 'Otra frase',
    fields: [
      { key: 'hint', label: 'Pista', hint: 'por ejemplo, la traducción', optional: true },
      { key: 'answer', label: 'La frase en trozos', hint: 'uno en cada línea, en orden', kind: 'list', foreign: true },
      { key: 'end', label: 'Signo final', optional: true },
      { key: 'extra', label: 'Trozos que sobran', hint: 'uno en cada línea', kind: 'list', optional: true, foreign: true },
      WHY,
    ],
  },
  transformar: {
    rows: 'items', name: 'Frase', add: 'Otra frase',
    fields: [
      { key: 'from', label: 'Primera frase', kind: 'long', foreign: true },
      { key: 'key', label: 'Palabra obligatoria', foreign: true },
      { key: 'words', label: 'Número de palabras', hint: 'por ejemplo, 2-5', kind: 'range', optional: true },
      { key: 'text', label: 'Segunda frase', hint: 'con ___ en el hueco', kind: 'long', foreign: true },
      { key: 'answers', label: 'Respuestas que valen', hint: 'una en cada línea', kind: 'list', foreign: true },
      WHY,
    ],
  },
  corregir: {
    rows: 'items', name: 'Frase', add: 'Otra frase',
    fields: [
      { key: 'text', label: 'Frase con el error', kind: 'long', foreign: true },
      { key: 'wrong', label: 'Lo que está mal', hint: 'igual que en la frase', foreign: true },
      { key: 'answers', label: 'Cómo se dice', hint: 'si valen varias, una en cada línea', kind: 'list', foreign: true },
      WHY,
    ],
  },
  clasificar: {
    rows: 'groups', name: 'Grupo', add: 'Otro grupo',
    fields: [{ key: 'name', label: 'Nombre' }, { key: 'words', label: 'Palabras', hint: 'una en cada línea', kind: 'list', foreign: true }],
    top: [{ key: 'speak', label: 'Decir cada palabra al tocarla', kind: 'check' }],
  },
  dictado: { rows: 'items', name: 'Frase', add: 'Otra frase', fields: [{ key: 'text', label: 'Lo que se oye', kind: 'long', foreign: true }, WHY] },
  comprender: {
    rows: 'items', name: 'Pregunta', add: 'Otra pregunta',
    fields: [{ key: 'question', label: 'Pregunta', kind: 'long', foreign: true }, ...OPTIONS, WHY],
    top: [{ key: 'text', label: 'Texto', kind: 'long', foreign: true }, { key: 'listen', label: 'Se escucha, y no se ve hasta corregirlo', kind: 'check' }],
  },
  hablar: {
    rows: 'turns', name: 'Turno', add: 'Otra respuesta',
    fields: [
      { key: 'ask', label: 'Lo que se le pide', hint: 'en tu idioma' },
      { key: 'you', label: 'Una buena respuesta', foreign: true },
      { key: 'must', label: 'Palabras que tiene que decir', hint: 'una en cada línea', kind: 'list', optional: true, foreign: true },
    ],
  },
};
/** The other kind of turn of a conversation. */
const APP: Field[] = [{ key: 'app', label: 'Lo que dice la aplicación', foreign: true }];
/** «app» is there, even empty, only in the turns of the app. */
export const fieldsOf = (type: ExerciseType, row: Row) => (type === 'hablar' && 'app' in row ? APP : SHAPES[type].fields);

/** Whatever a file has, as text: it may be an exercise that is not right yet. */
function toText(value: unknown, kind: Field['kind']): string {
  if (value === undefined || value === null) return '';
  if (kind === 'check') return value === true ? 'on' : '';
  if (kind === 'range') return Array.isArray(value) ? value.join('-') : String(value);
  if (kind === 'gaps') return Array.isArray(value) ? value.map((ways) => (Array.isArray(ways) ? ways.join(' / ') : String(ways))).join('\n') : String(value);
  if (kind === 'list') return Array.isArray(value) ? value.flat().map(String).join('\n') : String(value);
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
function toValue(text: string, kind: Field['kind']): unknown {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  switch (kind) {
    case 'check':
      return text === 'on' ? true : undefined;
    case 'range':
      return text.trim() ? (text.match(/\d+/g) ?? [text]).map(Number) : undefined;
    case 'gaps':
      return lines.map((line) => line.split(' / ').map((way) => way.trim()).filter(Boolean));
    case 'list':
      return lines.length ? lines : undefined;
    default:
      return text.trim() || undefined;
  }
}
const asRecord = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {});

const topFields = (type: ExerciseType) => [...COMMON, ...(SHAPES[type].top ?? []), { ...WHY, label: 'Explicación al terminar' }];
export const emptyRow = (fields: Field[]): Row => Object.fromEntries(fields.map(({ key }) => [key, '']));
export const appRow = () => emptyRow(APP);

export function toForm(type: ExerciseType, content: object): ExerciseForm {
  const data = asRecord(content);
  const { rows, fields } = SHAPES[type];
  const found = data[rows];
  const list: unknown[] = rows === 'groups' ? Object.entries(asRecord(found)).map(([name, words]) => ({ name, words })) : Array.isArray(found) ? found : [];
  const row = (item: unknown): Row => {
    const from = asRecord(item);
    return Object.fromEntries((type === 'hablar' && 'app' in from ? APP : fields).map(({ key, kind }) => [key, toText(from[key], kind)]));
  };
  return { top: Object.fromEntries(topFields(type).map(({ key, kind }) => [key, toText(data[key], kind)])), rows: list.map(row) };
}

/** Two groups with the same name are one, with the words of both. */
function joined(groups: Record<string, unknown>[]) {
  const all = new Map<unknown, unknown[]>();
  for (const { name = '', words = [] } of groups) all.set(name, [...(all.get(name) ?? []), ...(words as unknown[])]);
  return Object.fromEntries(all);
}

/** `before` keeps what has no field, such as the topic of the grammar guide. */
export function fromForm(type: ExerciseType, form: ExerciseForm, before: object = {}): Record<string, unknown> {
  const { rows } = SHAPES[type];
  const read = (fields: Field[], row: Row) =>
    Object.fromEntries(fields.map(({ key, kind }) => [key, toValue(row[key] ?? '', kind)] as const).filter(([, value]) => value !== undefined));
  const list = form.rows.map((row) => read(fieldsOf(type, row), row));
  const top = read(topFields(type), form.top);
  const own = new Set([rows as string, ...topFields(type).map(({ key }) => key)]);
  return {
    type,
    ...Object.fromEntries(Object.entries(before).filter(([key]) => !own.has(key) && key !== 'type')),
    ...top,
    [rows]:
      rows === 'pairs' ? list.map((pair) => [pair['0'] ?? '', pair['1'] ?? ''])
      : rows === 'groups' ? joined(list)
      : list,
  };
}
