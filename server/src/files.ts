// Reads text, CSV and Excel files into the single book format.
import { readSheet } from 'read-excel-file/node';
import { AppError } from './errors.js';
import { LANGUAGES, MAX_FILE_BYTES, MAX_PHRASES, MAX_PHRASE_LENGTH, cleanText, type Phrase } from './format.js';

export type TableFormat = 'txt' | 'csv' | 'xlsx';

/** Spreadsheets saved as CSV on Windows are often not UTF-8. */
function decode(bytes: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const unquoted = (line: string) => line.replace(/"(?:[^"]|"")*"/g, '""');

/** Which character separates the columns, or null when the file has a single column. */
function delimiter(lines: string[]): string | null {
  const bare = lines.map(unquoted);
  const header = bare[0]?.match(/^\s*[a-z]{2}\s*([;,\t])\s*[a-z]{2}\b/i);
  if (header) return header[1]!;
  if (bare.some((line) => line.includes(';'))) return ';';
  if (bare.some((line) => line.includes('\t'))) return '\t';
  // A comma followed by a space is punctuation ("La cuenta, por favor."), not a new column.
  return bare.some((line) => /,(?! )/.test(line)) ? ',' : null;
}

export function parseCsv(source: string): string[][] {
  const separator = delimiter(source.split(/\r?\n/).filter((line) => line.trim()).slice(0, 100));
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (source[i + 1] === '"') field += source[++i];
      else quoted = false;
    } else if (char === '"' && !field.trim()) {
      quoted = true;
      field = '';
    }
    else if (char === separator) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      rows.push([...row, field]);
      row = [];
      field = '';
    } else if (char !== '\r') field += char;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

const CODES = new Set(LANGUAGES.map((language) => language.code));

/** A first line such as «es;en;fr»: what makes a text file one with a column per language. */
function hasLanguageHeader(source: string): boolean {
  const first = source.split(/\r?\n/).find((line) => line.trim()) ?? '';
  const cells = first.split(/[;,\t]/).map((cell) => cell.trim().toLowerCase());
  return cells.length > 1 && cells.every((cell) => CODES.has(cell));
}

/**
 * Turns rows into phrases. The first column is always the base language. A file with translations
 * starts with a header of language codes (es, en, fr) that names the columns.
 */
function phrasesFromRows(rows: string[][], baseLanguage: string): Phrase[] {
  const filled = rows.map((row, index) => ({ row, number: index + 1 })).filter(({ row }) => row.some((cell) => cell.trim()));
  const first = (filled[0]?.row ?? []).map((cell) => cell.trim().toLowerCase());
  const named = first.filter(Boolean);
  const hasHeader = named.every((cell) => CODES.has(cell)) && (named.length > 1 || named[0] === baseLanguage);
  const example = [baseLanguage, ...['en', 'es', 'fr'].filter((code) => code !== baseLanguage).slice(0, 2)].join(';');
  if (hasHeader && first[0] !== baseLanguage) {
    throw new AppError(400, `La primera columna tiene que ser tu idioma (${baseLanguage}). Por ejemplo: ${example}`);
  }
  if (new Set(named).size < named.length && hasHeader) throw new AppError(400, 'La cabecera repite un idioma.');
  const columns = hasHeader ? first : [baseLanguage];

  const phrases: Phrase[] = [];
  for (const { row, number } of filled.slice(hasHeader ? 1 : 0)) {
    if (row.slice(columns.length).some((cell) => cell.trim())) {
      throw new AppError(
        400,
        hasHeader
          ? `Fila ${number}: tiene más columnas que la cabecera. Si un texto lleva comas, ponlo entre comillas.`
          : `Falta la cabecera: con traducciones, la primera fila dice el idioma de cada columna. Por ejemplo: ${example}`,
      );
    }
    const text: Record<string, string> = {};
    columns.forEach((lang, column) => {
      const value = cleanText(row[column] ?? '');
      if (!lang || !value) return;
      if (value.length > MAX_PHRASE_LENGTH) {
        throw new AppError(400, `Fila ${number}: supera los ${MAX_PHRASE_LENGTH} caracteres.`);
      }
      text[lang] = value;
    });
    if (text[baseLanguage]) phrases.push({ text });
  }
  if (phrases.length > MAX_PHRASES) throw new AppError(400, `El máximo es de ${MAX_PHRASES} frases por fichero.`);
  if (!phrases.length) throw new AppError(400, 'No se ha encontrado ninguna frase en el fichero.');
  return phrases;
}

export async function readPhraseFile(
  bytes: Buffer,
  format: TableFormat,
  baseLanguage: string,
): Promise<Phrase[]> {
  if (bytes.length > MAX_FILE_BYTES) throw new AppError(400, 'El fichero supera los 5 MB.');
  let rows: string[][];
  if (format === 'xlsx') {
    try {
      rows = (await readSheet(bytes)).map((row) => row.map((cell) => String(cell ?? '')));
    } catch {
      throw new AppError(400, 'No se ha podido leer el fichero Excel.');
    }
  } else {
    const text = decode(bytes).replace(/^\uFEFF/, '');
    // Without the header, every line of a text file is one phrase, commas and semicolons included.
    rows = format === 'csv' || hasLanguageHeader(text) ? parseCsv(text) : text.split(/\r?\n/).map((line) => [line]);
  }
  return phrasesFromRows(rows, baseLanguage);
}
