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
    } else if (char === '"' && !field) quoted = true;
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

/**
 * Turns rows into phrases. A first row with language codes (es, en) names the columns; without it the
 * first column is the original language and the second, the one being learned.
 */
function phrasesFromRows(rows: string[][], baseLanguage: string, learnLanguage: string): Phrase[] {
  const codes = new Set(LANGUAGES.map((language) => language.code));
  const first = (rows[0] ?? []).map((cell) => cell.trim().toLowerCase());
  const hasHeader = first.includes(baseLanguage) && first.every((cell) => !cell || codes.has(cell));
  const columns = hasHeader ? first : [baseLanguage, learnLanguage];

  const phrases: Phrase[] = [];
  rows.slice(hasHeader ? 1 : 0).forEach((row, index) => {
    const text: Record<string, string> = {};
    columns.forEach((lang, column) => {
      const value = cleanText(row[column] ?? '');
      if (!lang || !value) return;
      if (value.length > MAX_PHRASE_LENGTH) {
        throw new AppError(400, `Fila ${index + 1}: supera los ${MAX_PHRASE_LENGTH} caracteres.`);
      }
      text[lang] = value;
    });
    if (text[baseLanguage]) phrases.push({ text });
  });
  if (phrases.length > MAX_PHRASES) throw new AppError(400, `El máximo es de ${MAX_PHRASES} frases por fichero.`);
  if (!phrases.length) throw new AppError(400, 'No se ha encontrado ninguna frase en el fichero.');
  return phrases;
}

export async function readPhraseFile(
  bytes: Buffer,
  format: TableFormat,
  baseLanguage: string,
  learnLanguage: string,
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
    rows = format === 'csv' ? parseCsv(text) : text.split(/\r?\n/).map((line) => [line]);
  }
  return phrasesFromRows(rows, baseLanguage, learnLanguage);
}
