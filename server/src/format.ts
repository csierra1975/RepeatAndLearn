// The single JSON format used to import and export books.
import { AppError } from './errors.js';
import { stripInvisible, textProblem } from './text.js';

export const LEVELS = ['principiante', 'medio', 'avanzado'] as const;
export type Level = (typeof LEVELS)[number];

export const LANGUAGES = [
  { code: 'es', name: 'Español' },
  { code: 'en', name: 'Inglés' },
  { code: 'fr', name: 'Francés' },
  { code: 'de', name: 'Alemán' },
  { code: 'nl', name: 'Neerlandés' },
];

export const DEFAULT_COLLECTION = 'General';
export const MAX_NAME_LENGTH = 200;
export const MAX_PHRASES = 5000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_PHRASE_LENGTH = 300;
/** The same sentence is often longer in another language. */
export const MAX_TRANSLATION_LENGTH = 400;
/** How much of a text is read before saying it is too long. */
export const MAX_SENT_LENGTH = 2000;
export const LANGUAGE_PATTERN = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const CODE_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;

export interface Phrase {
  id?: string;
  text: Record<string, string>;
  automatic?: string[];
}

export interface BookFile {
  formatVersion: 1;
  collection: string;
  title?: string;
  level: Level;
  baseLanguage: string;
  phrasesPerPage: number;
  phrases: Phrase[];
}

export function cleanText(value: string): string {
  return stripInvisible(value).replace(/\s+/g, ' ').trim();
}

/** What is wrong with a phrase or one of its translations, already cleaned, or null. */
export function phraseProblem(value: string, translation = false): string | null {
  const max = translation ? MAX_TRANSLATION_LENGTH : MAX_PHRASE_LENGTH;
  return value.length > max ? `Supera los ${max} caracteres.` : textProblem(value, { letter: true });
}

/** Two phrases are the same phrase when their original text only differs in case or spacing. */
export function phraseKey(text: string): string {
  return cleanText(text).toLocaleLowerCase('es');
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(message: string): never {
  throw new AppError(400, message);
}

/**
 * A JSON file is either the format above or just a list of phrases, each with its texts by language:
 * [{ "es": "Hola", "en": "Hello" }]. `translated` asks for at least one translation in every phrase.
 */
export function parseBookFile(source: string, { baseLanguage: assumed = 'es', translated = false } = {}): BookFile {
  if (Buffer.byteLength(source) > MAX_FILE_BYTES) invalid('El fichero supera los 5 MB.');
  let data: unknown;
  try {
    data = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch {
    invalid('No se ha podido leer el fichero: hay algo mal escrito. Compáralo con el ejemplo.');
  }
  // A list written by hand must bring translations; an exported book may have phrases still without them.
  const isList = Array.isArray(data);
  if (Array.isArray(data)) {
    data = {
      formatVersion: 1,
      baseLanguage: assumed,
      phrases: data.map((item) => (isObject(item) && !isObject(item['text']) ? { text: item } : item)),
    };
  }
  if (!isObject(data)) invalid('Este fichero no parece una lista de frases. Compáralo con el ejemplo.');
  if (data['formatVersion'] !== 1) invalid('Este fichero no parece una lista de frases. Compáralo con el ejemplo.');

  const name = (key: string, label: string) => {
    const value = data[key] ?? '';
    if (typeof value !== 'string' || cleanText(value).length > MAX_NAME_LENGTH) {
      invalid(`${label} no puede pasar de ${MAX_NAME_LENGTH} caracteres.`);
    }
    const clean = cleanText(value);
    const problem = textProblem(clean, { letter: true });
    if (problem) invalid(`${label}: ${problem}`);
    return clean;
  };
  const collection = name('collection', 'El nombre de la colección') || DEFAULT_COLLECTION;
  const title = name('title', 'El título');

  // «inicial» is what the first level is called on screen.
  const level = (data['level'] === 'inicial' ? 'principiante' : (data['level'] ?? 'principiante')) as Level;
  if (!LEVELS.includes(level)) invalid('El nivel debe ser principiante, medio o avanzado.');

  const baseLanguage = data['baseLanguage'];
  if (typeof baseLanguage !== 'string' || !LANGUAGE_PATTERN.test(baseLanguage)) {
    invalid('El fichero no dice cuál es el idioma original de las frases.');
  }

  const perPage = data['phrasesPerPage'] ?? 25;
  if (typeof perPage !== 'number' || !Number.isInteger(perPage) || perPage < 1 || perPage > 1000) {
    invalid('Las frases por página tienen que ser un número entre 1 y 1000.');
  }

  const list = data['phrases'];
  if (!Array.isArray(list)) invalid('No se ha encontrado ninguna frase en el fichero.');
  if (list.length > MAX_PHRASES) invalid(`El máximo es de ${MAX_PHRASES} frases por fichero.`);

  const phrases = list.map((item, index): Phrase => {
    const where = `Frase ${index + 1}`;
    if (!isObject(item) || !isObject(item['text'])) invalid(`${where}: falta el texto.`);
    const text: Record<string, string> = {};
    for (const [lang, value] of Object.entries(item['text'] as Record<string, unknown>)) {
      if (!LANGUAGE_PATTERN.test(lang)) invalid(`${where}: no conocemos el idioma «${lang}».`);
      if (typeof value !== 'string') invalid(`${where}: el texto en «${lang}» no está bien escrito.`);
      const clean = cleanText(value);
      const problem = phraseProblem(clean, lang !== baseLanguage);
      if (problem) invalid(`${where}: ${problem}`);
      if (clean) text[lang] = clean;
    }
    if (!text[baseLanguage]) invalid(`${where}: falta el texto en el idioma original (${baseLanguage}).`);

    if (translated && isList && Object.keys(text).length < 2) invalid(`${where}: falta al menos una traducción.`);

    const id = item['id'];
    if (id !== undefined && (typeof id !== 'string' || !CODE_PATTERN.test(id))) {
      invalid(`${where}: su identificador no está bien escrito.`);
    }
    const automatic = Array.isArray(item['automatic'])
      ? item['automatic'].filter((lang): lang is string => typeof lang === 'string' && lang !== baseLanguage && Object.hasOwn(text, lang))
      : [];
    return { id: id as string | undefined, text, automatic };
  });

  return { formatVersion: 1, collection, ...(title ? { title } : {}), level, baseLanguage, phrasesPerPage: perPage, phrases };
}
