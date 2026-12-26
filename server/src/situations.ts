// The ready-made books of situations: fixed content in server/content/situations, the same for
// everybody, already validated. They are copied into the database so they work like any other book.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { transaction, type Db } from './db.js';
import { parseBookFile } from './format.js';

const PER_PAGE = 25;

/** For a new database, which has none yet. After that they only change with «npm run market». */
export async function loadFirstSituations(db: Db, dir: string) {
  const { rowCount } = await db.query('SELECT 1 FROM books WHERE situation IS NOT NULL LIMIT 1');
  if (!rowCount) await loadSituations(db, dir);
}

/** Adds the books of the folder and brings the ones already there up to date. Says how many there are. */
export async function loadSituations(db: Db, dir: string) {
  const names = (await readdir(dir)).filter((file) => file.endsWith('.json')).sort();
  for (const name of names) {
    const file = parseBookFile(await readFile(join(dir, name), 'utf8'));
    await transaction(db, async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO books (situation, collection, title, level, base_language, phrases_per_page)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (situation) DO UPDATE SET collection = excluded.collection, title = excluded.title,
           level = excluded.level, phrases_per_page = excluded.phrases_per_page
         RETURNING id`,
        [name.replace(/\.json$/, ''), file.collection, file.title ?? '', file.level, file.baseLanguage, PER_PAGE],
      );
      const bookId = rows[0].id;
      // Phrases keep their row, so favourites and notes on them survive a new version of the content.
      const phrases = file.phrases.map((phrase, index) => ({
        code: phrase.id ?? `p${String(index + 1).padStart(4, '0')}`,
        position: index + 1,
        text: phrase.text,
      }));
      const texts = phrases.flatMap(({ code, text }) => Object.entries(text).map(([lang, content]) => ({ code, lang, content })));
      await tx.query('DELETE FROM phrases WHERE book_id = $1 AND NOT code = ANY($2::text[])', [bookId, phrases.map((p) => p.code)]);
      await tx.query(
        `INSERT INTO phrases (book_id, position, code)
         SELECT $1, r.position, r.code FROM jsonb_to_recordset($2::jsonb) AS r(position int, code text)
         ON CONFLICT (book_id, code) DO UPDATE SET position = excluded.position`,
        [bookId, JSON.stringify(phrases.map(({ code, position }) => ({ code, position })))],
      );
      const incoming = `jsonb_to_recordset($2::jsonb) AS r(code text, lang text, content text)
        JOIN phrases p ON p.book_id = $1 AND p.code = r.code`;
      // Machine translations of a phrase whose original has changed are made again when needed.
      await tx.query(
        `DELETE FROM phrase_texts m WHERE m.automatic AND m.phrase_id IN (
           SELECT t.phrase_id FROM ${incoming}
           JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = r.lang
           WHERE r.lang = $3 AND t.content <> r.content)`,
        [bookId, JSON.stringify(texts), file.baseLanguage],
      );
      await tx.query(
        `INSERT INTO phrase_texts (phrase_id, lang, content)
         SELECT p.id, r.lang, r.content FROM ${incoming}
         ON CONFLICT (phrase_id, lang) DO UPDATE SET content = excluded.content, automatic = false`,
        [bookId, JSON.stringify(texts)],
      );
    });
  }
  return names.length;
}
