// The ready-made books of situations: fixed content in server/content/situations, the same for
// everybody, already validated. They go to the database as SQL, so they work like any other book.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { parseBookFile } from './format.js';

const PER_PAGE = 25;
const text = pg.escapeLiteral;

/** The SQL that puts the books of the folder in a new database. */
export async function situationsSql(dir: string) {
  const books: string[] = [];
  for (const name of (await readdir(dir)).filter((file) => file.endsWith('.json')).sort()) {
    const file = parseBookFile(await readFile(join(dir, name), 'utf8'));
    const phrases = file.phrases.map((phrase, index) => ({ code: phrase.id ?? `p${String(index + 1).padStart(4, '0')}`, text: phrase.text }));
    const values = [name.replace(/\.json$/, ''), file.collection, file.title ?? '', file.level, file.baseLanguage].map(text);
    books.push(`WITH book AS (
  INSERT INTO books (situation, collection, title, level, base_language, phrases_per_page)
  VALUES (${values.join(', ')}, ${PER_PAGE}) RETURNING id
), added AS (
  INSERT INTO phrases (book_id, position, code) SELECT book.id, p.position, p.code FROM book, (VALUES
    ${phrases.map(({ code }, index) => `(${index + 1}, ${text(code)})`).join(', ')}
  ) AS p (position, code) RETURNING id, code
)
INSERT INTO phrase_texts (phrase_id, lang, content) SELECT added.id, t.lang, t.content FROM added JOIN (VALUES
${phrases.flatMap(({ code, text: texts }) => Object.entries(texts).map(([lang, content]) => `  (${text(code)}, ${text(lang)}, ${text(content)})`)).join(',\n')}
) AS t (code, lang, content) USING (code);
`);
  }
  return books.join('\n');
}
