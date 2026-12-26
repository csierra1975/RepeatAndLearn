import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { openDb, type Db } from '../src/db.js';
import { CLEARED, KEPT, startAgain, whatGoes } from '../src/reset.js';
import { loadFirstSituations, loadSituations } from '../src/situations.js';

const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
url.pathname = '/repeat_reset_test';
const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
let db: Db;

before(async () => {
  await server.connect();
  await server.query('DROP DATABASE IF EXISTS repeat_reset_test');
  db = await openDb(url.href);
});
after(async () => {
  await db.end();
  await server.query('DROP DATABASE IF EXISTS repeat_reset_test');
  await server.end();
});

test('knows what to do with every table that hangs from a person', async () => {
  const { rows } = await db.query(
    `SELECT DISTINCT conrelid::regclass::text AS name FROM pg_constraint WHERE contype = 'f' AND confrelid = 'users'::regclass`,
  );
  assert.deepEqual(rows.map((row) => row.name).sort(), [...KEPT, ...CLEARED].sort(), 'Add the new table to KEPT or to CLEARED, in reset.ts');
});

test('empties the accounts and leaves them, and what comes with the app, as they were', async () => {
  const one = async (text: string, values: unknown[] = []) => (await db.query(`${text} RETURNING id`, values)).rows[0].id as string;
  const count = async (table: string) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n as number;
  const book = (owner: string | null, situation: string | null) =>
    one(`INSERT INTO books (owner_id, situation, collection, title, level, base_language, phrases_per_page) VALUES ($1, $2, 'c', 't', 'medio', 'es', 25)`, [owner, situation]);
  const phrase = async (bookId: string) => {
    const id = await one(`INSERT INTO phrases (book_id, position, code) VALUES ($1, 1, 'p1')`, [bookId]);
    await db.query(`INSERT INTO phrase_texts (phrase_id, lang, content) VALUES ($1, 'es', 'Hola')`, [id]);
    return id;
  };
  const situation = await book(null, 'en-el-bar');
  const ready = await phrase(situation);

  for (const [name, learn] of [['ana', 'en'], ['luis', 'de']] as const) {
    const user = await one(
      `INSERT INTO users (email, password_hash, base_language, learn_language, public_name, theme) VALUES ($1, 'x', 'es', $2, $3, 'pista')`,
      [`${name}@example.com`, learn, name],
    );
    await db.query(`INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)`, [name, user]);
    const learning = await one(`INSERT INTO learnings (user_id, base_language, target_language, daily_goal) VALUES ($1, 'es', $2, 99)`, [user, learn]);
    await one(`INSERT INTO learnings (user_id, base_language, target_language) VALUES ($1, 'es', 'fr')`, [user]);
    await db.query('UPDATE users SET learning_id = $2 WHERE id = $1', [user, learning]);
    const own = await book(user, null);
    const course = await one(`INSERT INTO courses (user_id, learning_id, title) VALUES ($1, $2, 'Uno')`, [user, learning]);
    // The same with a phrase of their own and with one of a situation, which stays.
    for (const [bookId, phraseId] of [[own, await phrase(own)], [situation, ready]]) {
      const run = await one(`INSERT INTO practice_runs (user_id, book_id, per_page, speak, learn, rhythm) VALUES ($1, $2, 25, 'es', 'en', 'normal')`, [user, bookId]);
      await db.query(`INSERT INTO phrase_results VALUES ($1, $2, 80, 'hola', '[]', false, false)`, [run, phraseId]);
      await db.query(`INSERT INTO page_listens (user_id, book_id, page, signature, speak, learn) VALUES ($1, $2, 1, 's', 'es', 'en')`, [user, bookId]);
      await db.query(`INSERT INTO ear_results (user_id, book_id, phrase_id, speak, learn, score) VALUES ($1, $2, $3, 'es', 'en', 80)`, [user, bookId, phraseId]);
      await db.query(`INSERT INTO conversation_results (user_id, book_id, dialogue, line, speak, learn, score) VALUES ($1, $2, 'd', 1, 'es', 'en', 80)`, [user, bookId]);
      await db.query(`INSERT INTO phrase_reviews VALUES ($1, $2, 'es', 'en', 1, now(), now())`, [user, phraseId]);
      await db.query(`INSERT INTO favorites (user_id, learning_id, phrase_id) VALUES ($1, $2, $3)`, [user, learning, phraseId]);
      await db.query(`INSERT INTO phrase_notes (user_id, learning_id, phrase_id, content) VALUES ($1, $2, $3, 'n')`, [user, learning, phraseId]);
      await db.query(`INSERT INTO words (user_id, learning_id, word, lang, meaning, phrase_id) VALUES ($1, $2, $3, 'en', 'm', $4)`, [user, learning, `w${phraseId}`, phraseId]);
      await db.query(`INSERT INTO course_books VALUES ($1, $2)`, [course, bookId]);
    }
    await db.query(`INSERT INTO grammar_notes (user_id, learning_id, item, content) VALUES ($1, $2, 'i', 'n')`, [user, learning]);
    const section = await one(`INSERT INTO note_sections (user_id, learning_id, name) VALUES ($1, $2, 's')`, [user, learning]);
    await db.query(`INSERT INTO notes (section_id, content) VALUES ($1, 'n')`, [section]);
    await db.query(`INSERT INTO practice_days VALUES ($1, $2, now(), 3)`, [user, learning]);
    await db.query(`INSERT INTO card_words (learning_id, lang, word) VALUES ($1, 'en', 'a:b')`, [learning]);
    await db.query(`INSERT INTO item_reviews VALUES ($1, 'i', 1, now(), now(), now(), false)`, [learning]);
    await db.query(`INSERT INTO imports (owner_id, payload) VALUES ($1, '{}')`, [user]);
    await db.query(`INSERT INTO library_items (user_id, kind, item) VALUES ($1, 'situation', $2), ($1, 'card', 'cocina')`, [user, situation]);
    const activity = await one(
      `INSERT INTO activities (user_id, title, subtitle, description, level, language, color, exercises) VALUES ($1, 't', '', '', 'A1', 'en', 'c', '[]')`,
      [user],
    );
    await db.query(`INSERT INTO activity_marks VALUES ($1, 'e', 1, 1)`, [activity]);
    await db.query(`INSERT INTO course_activities VALUES ($1, $2)`, [course, activity]);
    await db.query(`INSERT INTO course_cards VALUES ($1, 'cocina')`, [course]);
    await db.query(`INSERT INTO course_items (course_id, item) VALUES ($1, 'i')`, [course]);
    const shared = await one(`INSERT INTO market_activities (activity_id, author_id, base_language, language, content) VALUES ($1, $2, 'es', 'en', '{}')`, [activity, user]);
    await db.query(`INSERT INTO activity_reports (user_id, market_id, reason) VALUES ($1, $2, 'r')`, [user, shared]);
    const market = await one(
      `INSERT INTO market_books (book_id, author_id, title, description, kind, level, base_language, content, phrase_count, languages)
       VALUES ($1, $2, 't', '', 'personalizado', 'medio', 'es', '[]', 0, '{}')`,
      [own, user],
    );
    const review = await one(`INSERT INTO market_reviews (market_id, user_id, stars, version) VALUES ($1, $2, 5, 1)`, [market, user]);
    await db.query(`INSERT INTO market_reports (user_id, market_id, review_id, reason) VALUES ($1, $2, $3, 'r')`, [user, market, review]);
  }

  const goes = await whatGoes(db);
  assert.equal(goes.accounts, 2);
  assert.deepEqual(goes.things.filter(([, many]) => many === 0), []);
  const accounts = async () => (await db.query(`SELECT to_jsonb(u) - 'learning_id' AS account FROM users u ORDER BY email`)).rows;
  const before = await accounts();

  await startAgain(db);

  assert.deepEqual((await whatGoes(db)).things.filter(([, many]) => many > 0), []);
  assert.deepEqual(await accounts(), before);
  // Everything else is empty, whatever it hangs from, but for the situation and what an account has when it is made.
  const { rows } = await db.query(`SELECT table_name AS name FROM information_schema.tables WHERE table_schema = current_schema()`);
  const left: Record<string, number> = {};
  for (const { name } of rows) if (await count(name)) left[name] = await count(name);
  assert.deepEqual(left, { users: 2, sessions: 2, learnings: 2, books: 1, phrases: 1, phrase_texts: 1 });
  const { rows: pairs } = await db.query(
    `SELECT l.base_language AS base, l.target_language AS target, l.daily_goal AS goal FROM users u JOIN learnings l ON l.id = u.learning_id AND l.user_id = u.id ORDER BY u.email`,
  );
  assert.deepEqual(pairs, [{ base: 'es', target: 'en', goal: 30 }, { base: 'es', target: 'de', goal: 30 }]);

  // Doing it twice is the same as once.
  await startAgain(db);
  assert.equal(await count('learnings'), 2);
});

test('loads the situations by itself only when there are none', async () => {
  const dir = fileURLToPath(new URL('./fixtures/situations', import.meta.url));
  const titles = async () => (await db.query('SELECT title FROM books WHERE situation IS NOT NULL ORDER BY situation')).rows.map((row) => row.title);
  await db.query('DELETE FROM books');
  await loadFirstSituations(db, dir);
  const loaded = await titles();
  assert.ok(loaded.length > 0);
  await db.query(`UPDATE books SET title = 'antes'`);
  await loadFirstSituations(db, dir);
  assert.deepEqual(await titles(), loaded.map(() => 'antes'));
  // «npm run market» does bring them up to date.
  assert.equal(await loadSituations(db, dir), loaded.length);
  assert.deepEqual(await titles(), loaded);
});
