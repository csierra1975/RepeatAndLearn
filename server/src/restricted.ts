// Finds words that cannot appear in a phrase, also when they are disguised: «PUTA», «p.u.t.a», «m1erda», «f*ck».
import { setImmediate } from 'node:timers/promises';
import { AppError } from './errors.js';
import type { Phrase } from './format.js';
import { ALLOWED, RESTRICTED, variants } from './restricted-words.js';

/** Signs that are written in place of a letter. */
const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i', '€': 'e' };
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\ufeff]/g;
/** Letters one by one: «p u t a», «f.u.c.k». */
const SPELLED = /(?<![\p{L}\p{N}])\p{L}(?:[\s.,_\-*/|]{1,3}\p{L}(?![\p{L}\p{N}])){2,}/gu;
const TOKEN = /[\p{L}\p{N}@$€*!]+/gu;
/** How many words in a row the longest entry has. */
const LONGEST = 5;

/** Lower case and without accents, but keeping the ñ: «coño» is not «cono». */
const plain = (text: string) =>
  text.normalize('NFKD').toLowerCase().replace(/n\u0303/g, 'ñ').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').normalize('NFC');

interface Matcher {
  exact: Set<string>;
  /** What the words with an asterisk have in common, to recognise them with letters hidden. */
  stems: string[];
  pattern: RegExp | null;
}

const asPattern = (words: string[]) =>
  words.length ? new RegExp(words.map((word) => `^${word.replaceAll('*', '.*')}$`).join('|'), 'u') : null;
const ALLOWED_PATTERN = asPattern(ALLOWED);

function matcher(lists: [lang: string, words: string[]][]): Matcher {
  const exact = new Set<string>();
  const patterns: string[] = [];
  for (const [lang, words] of lists) {
    for (const word of words) {
      if (word.includes('*')) patterns.push(word);
      else for (const form of [word, ...(word.includes(' ') ? [] : variants(lang, word))]) exact.add(form);
    }
  }
  return { exact, stems: patterns.map((word) => word.replaceAll('*', '')), pattern: asPattern(patterns) };
}

const everywhere = Object.entries(RESTRICTED).map(([lang, { everywhere }]): [string, string[]] => [lang, everywhere]);
const unknown = matcher(everywhere);
const matchers = new Map(
  Object.entries(RESTRICTED).map(([lang, { own }]) => [lang, matcher([...everywhere, [lang, own]])]),
);

/** The ways a written word can be read: as it is, with its signs as letters, and without letters drawn out. */
function readings(word: string): Set<string> {
  const letters = word.replace(/[013457@$€!]/g, (sign) => LOOKALIKES[sign]!);
  const found = new Set([word.replace(/[^\p{L}\p{N}]/gu, '')]);
  // Signs at the end are usually punctuation: «¡Hola!», «50€».
  for (const text of /\p{L}/u.test(word) ? [letters, word.replace(/[!*€$]+$/, '').replace(/[013457@$€!]/g, (sign) => LOOKALIKES[sign]!)] : []) {
    found.add(text);
    found.add(text.replace(/(.)\1{2,}/gu, '$1'));
    found.add(text.replace(/(.)\1{2,}/gu, '$1$1'));
  }
  return found;
}

function isRestricted({ exact, stems, pattern }: Matcher, word: string): boolean {
  for (const reading of readings(word)) {
    if (exact.has(reading) || pattern?.test(reading)) return true;
    // «f*ck»: each asterisk between letters stands for one of them.
    if (/^\p{L}+\*[\p{L}*]*\p{L}$/u.test(reading)) {
      const fits = (written: string, form: string) =>
        written.length === form.length && [...written].every((letter, index) => letter === '*' || letter === form[index]);
      for (const form of exact) if (fits(reading, form)) return true;
      if (stems.some((stem) => fits(reading.slice(0, stem.length), stem))) return true;
    }
  }
  return false;
}

/** The first restricted word of a text, as it was written, or null. */
export function restrictedWord(lang: string, text: string): string | null {
  const words = matchers.get(lang.slice(0, 2)) ?? unknown;
  const clean = text.replace(INVISIBLE, '');
  const tokens = [...clean.matchAll(TOKEN)].map(([written]) => ({ written, word: plain(written) }));
  const allowed = new Set<number>();
  const said = tokens.map(({ word }) => word.replace(/[^\p{L}\p{N}]/gu, ''));
  const runs = function* () {
    for (let start = 0; start < said.length; start++) {
      for (let length = 1; length <= LONGEST && start + length <= said.length; length++) {
        yield { start, length, words: said.slice(start, start + length).join(' ') };
      }
    }
  };
  for (const run of runs()) {
    if (ALLOWED_PATTERN?.test(run.words)) for (let i = 0; i < run.length; i++) allowed.add(run.start + i);
  }
  const single = tokens.find(({ word }, index) => !allowed.has(index) && isRestricted(words, word));
  if (single) return single.written.replace(/^!+|!+$/g, '');
  for (const run of runs()) {
    if (run.length > 1 && words.exact.has(run.words)) return tokens.slice(run.start, run.start + run.length).map(({ written }) => written).join(' ');
  }
  for (const [spelled] of clean.matchAll(SPELLED)) {
    if (isRestricted(words, plain(spelled).replace(/[^\p{L}]/gu, ''))) return spelled;
  }
  return null;
}

/** How long the words are looked at before letting the server attend to somebody else. */
const TURN_MS = 20;

/** Refuses the phrases that have a restricted word in any of their languages. */
export async function checkWords(phrases: Phrase[]) {
  const found: { number: number; word: string }[] = [];
  let since = performance.now();
  for (const [index, { text }] of phrases.entries()) {
    for (const [lang, content] of Object.entries(text)) {
      if (performance.now() - since > TURN_MS) {
        await setImmediate();
        since = performance.now();
      }
      const word = restrictedWord(lang, content);
      if (word) {
        found.push({ number: index + 1, word });
        break;
      }
    }
  }
  refuse(phrases.length, found);
}

/** Tells which of the phrases that were sent cannot be saved, and the word when it is for one. */
export function refuse(total: number, found: { number: number; word?: string }[]) {
  if (!found.length) return;
  const why = (word?: string, before = '') => (word ? `${before}«${word}»` : '');
  if (total === 1) {
    throw new AppError(400, `Esta frase no es apropiada para el contenido de la aplicación${why(found[0]!.word, ', por ')}. Cámbiala y vuelve a intentarlo.`);
  }
  const shown = found.slice(0, 5).map(({ number, word }) => `la ${number}${word ? ` (${why(word)})` : ''}`).join(', ');
  const rest = found.length > 5 ? ` y ${found.length - 5} más` : '';
  throw new AppError(400, `Hay frases que no son apropiadas para el contenido de la aplicación: ${shown}${rest}. Cámbialas y vuelve a intentarlo.`);
}
