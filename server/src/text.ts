// What may be written by hand or come in a file: the characters of the languages of the application, and no
// others. Nothing here is what protects the database or the pages: queries take parameters and Angular escapes.
import { AppError } from './errors.js';

export const MAX_UNBROKEN = 50;

// Characters that are not seen: zero width, direction marks, soft hyphen, controls that are not spaces.
// The null character is left, so that it is refused and not silently lost.
const INVISIBLE = /(?![\t\n\v\f\r\0])\p{Cc}|[\p{Cf}\u034F\uFE0E\uFE0F]/gu;
// In personal notes the joiners of emojis stay.
const INVISIBLE_IN_NOTES = /(?![\t\n\v\f\r\0])\p{Cc}|[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu;

const LETTERS = 'a-zA-ZÀ-ÖØ-öø-ɏẞ';
// With the phonetic symbols that pronunciation exercises show.
const ALLOWED = new RegExp(`^[${LETTERS}0-9ªº²³¹¼½¾\\u0300-\\u036F\\u0250-\\u02AFˈˌː\\s.,;:!?¿¡…'’‘‚´\`"“”„«»‹›()\\-‐‑–—_/%&+=°€$£@#*·•]$`, 'u');
const NICK = new RegExp(`^[${LETTERS}0-9 ._-]+$`, 'u');

export const stripInvisible = (value: string) => value.replace(INVISIBLE, '').normalize('NFC');

/** A personal note: emojis and any alphabet are welcome. */
export function cleanNote(value: string): string {
  const clean = value.replace(INVISIBLE_IN_NOTES, '').normalize('NFC').trim();
  // Half of a character: it cannot be kept.
  if (/\p{Cs}/u.test(clean)) throw new AppError(400, 'El texto lleva un carácter que no se puede guardar.');
  return clean;
}

const unusable = (character: string) =>
  /[\p{L}\p{N}\p{P}\p{S}]/u.test(character) ? `El carácter «${character}» no se puede usar.` : 'Hay un carácter que no se puede usar.';

/** What is wrong with a text already cleaned, or null. An empty one is for whoever asks for it to judge. */
export function textProblem(value: string, { letter = false } = {}): string | null {
  if (!value) return null;
  const strange = [...value].find((character) => !ALLOWED.test(character));
  if (strange !== undefined) return unusable(strange);
  if (/\p{M}{2,}/u.test(value)) return 'Hay una letra con demasiados acentos.';
  if (new RegExp(`\\S{${MAX_UNBROKEN + 1}}`, 'u').test(value)) return `Hay una palabra de más de ${MAX_UNBROKEN} caracteres sin espacios.`;
  if (letter && !/\p{L}/u.test(value)) return 'Tiene que llevar alguna letra.';
  return null;
}

export function checkedText(value: string, options?: { letter?: boolean }): string {
  const problem = textProblem(value, options);
  if (problem) throw new AppError(400, problem);
  return value;
}

export function nickProblem(value: string): string | null {
  const strange = [...value].find((character) => !NICK.test(character));
  if (strange !== undefined) return `${unusable(strange)} En el nick valen letras, números, espacios, puntos y guiones.`;
  return /\p{L}/u.test(value) ? null : 'El nick tiene que llevar alguna letra.';
}
