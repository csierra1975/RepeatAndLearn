import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { cards } from '../src/cards.js';
import { openDb } from '../src/db.js';
import { inLibrary, startLibraries } from '../src/library.js';

test('creates the database when the server does not have it yet', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_missing_test';
  const admin = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await admin.connect();
  try {
    await admin.query('DROP DATABASE IF EXISTS repeat_missing_test');
    const db = await openDb(url.href);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM users')).rows[0].n, 0);
    await db.end();
  } finally {
    await admin.query('DROP DATABASE IF EXISTS repeat_missing_test');
    await admin.end();
  }
});

test('makes the only account there was the first superadministrator, and only that once', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_admin_test';
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  const admins = async (db: pg.Pool) => (await db.query('SELECT email FROM users WHERE superadmin')).rows.map((row) => row.email);
  try {
    for (const [accounts, expected] of [[['yo@example.com'], ['yo@example.com']], [['yo@example.com', 'otra@example.com'], []]]) {
      await server.query('DROP DATABASE IF EXISTS repeat_admin_test');
      let db = await openDb(url.href);
      // As it was before there were administrators.
      await db.query('ALTER TABLE users DROP COLUMN superadmin');
      for (const email of accounts!) await db.query("INSERT INTO users (email, password_hash) VALUES ($1, '-')", [email]);
      await db.end();
      db = await openDb(url.href);
      assert.deepEqual(await admins(db), expected);
      await db.query("INSERT INTO users (email, password_hash) VALUES ('despues@example.com', '-')");
      await db.end();
      db = await openDb(url.href);
      assert.deepEqual(await admins(db), expected);
      await db.end();
    }
  } finally {
    await server.query('DROP DATABASE IF EXISTS repeat_admin_test');
    await server.end();
  }
});

test('deleting a book takes everything that points at it', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_links_test';
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  try {
    await server.query('DROP DATABASE IF EXISTS repeat_links_test');
    const db = await openDb(url.href);
    // Every column named after a book, or after what hangs from one, and what happens to its row.
    const { rows } = await db.query(`
      SELECT c.table_name || '.' || c.column_name AS "column", k.confdeltype AS action
      FROM information_schema.columns c
      LEFT JOIN pg_constraint k ON k.contype = 'f' AND k.conrelid = format('%I.%I', c.table_schema, c.table_name)::regclass
        AND k.conkey = ARRAY[c.ordinal_position::smallint]
      WHERE c.table_schema = current_schema() AND c.column_name IN ('book_id', 'phrase_id', 'run_id', 'market_id', 'review_id')
      ORDER BY 1`);
    await db.end();
    assert.ok(rows.length > 10);
    assert.deepEqual(
      rows.filter((row) => row.action !== 'c'),
      [
        // The same for copies of an activity someone published.
        { column: 'activities.market_id', action: 'n' },
        // Other people's copies of a book of the market stay, without the original.
        { column: 'books.market_id', action: 'n' },
        // What was hidden by an administrator is remembered on purpose, so it is not published again.
        { column: 'hidden_books.market_id', action: null },
        { column: 'hidden_reviews.market_id', action: null },
        { column: 'hidden_reviews.review_id', action: null },
        // A word of the vocabulary stays, without the phrase it was found in.
        { column: 'words.phrase_id', action: 'n' },
      ],
    );
  } finally {
    await server.query('DROP DATABASE IF EXISTS repeat_links_test');
    await server.end();
  }
});

test('the first time, keeps in the Biblioteca the situations and fichas each person had used, and only then', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_library_test';
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  try {
    await server.query('DROP DATABASE IF EXISTS repeat_library_test');
    const db = await openDb(url.href);
    try {
      const one = async (text: string, values: unknown[] = []) => (await db.query(`${text} RETURNING id`, values)).rows[0].id as string;
      const user = await one(`INSERT INTO users (email, password_hash, base_language) VALUES ('a@b.es', 'x', 'es')`);
      const learning = await one(`INSERT INTO learnings (user_id, base_language, target_language) VALUES ($1, 'es', 'en')`, [user]);
      const course = await one(`INSERT INTO courses (user_id, learning_id, title) VALUES ($1, $2, 'Uno')`, [user, learning]);
      const situation = async (name: string) =>
        one(`INSERT INTO books (situation, collection, title, level, base_language, phrases_per_page) VALUES ($1, 'c', $1, 'medio', 'es', 25)`, [name]);
      const chosen = await situation('chosen');
      const listened = await situation('listened');
      await situation('untouched');
      await db.query('INSERT INTO course_books (course_id, book_id) VALUES ($1, $2)', [course, chosen]);
      await db.query(`INSERT INTO page_listens (user_id, book_id, page, signature, speak, learn) VALUES ($1, $2, 1, 's', 'es', 'en')`, [user, listened]);
      await db.query(`INSERT INTO course_cards (course_id, card) VALUES ($1, 'cocina')`, [course]);
      const other = cards.find((card) => card.id !== 'cocina')!;
      await db.query(`INSERT INTO card_words (learning_id, lang, word) VALUES ($1, 'en', $2)`, [learning, `${other.drawings.at(-1)!.id}:x`]);

      await startLibraries(db);
      assert.deepEqual([...(await inLibrary(db, user, 'situation'))].sort(), [chosen, listened].sort());
      assert.deepEqual([...(await inLibrary(db, user, 'card'))].sort(), ['cocina', other.id].sort());
      // What is taken out later stays out.
      await db.query('DELETE FROM library_items');
      await startLibraries(db);
      assert.equal((await inLibrary(db, user, 'card')).size, 0);
    } finally {
      await db.end();
    }
  } finally {
    await server.query('DROP DATABASE IF EXISTS repeat_library_test');
    await server.end();
  }
});

test('accounts from before open the Biblioteca in the first language they learned', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_language_test';
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  try {
    await server.query('DROP DATABASE IF EXISTS repeat_language_test');
    let db = await openDb(url.href);
    await db.query('ALTER TABLE users DROP COLUMN default_language');
    const { rows: [user] } = await db.query(
      `INSERT INTO users (email, password_hash, base_language, speak_language, learn_language) VALUES ('a@b.es', 'x', 'es', 'es', 'de') RETURNING id`);
    // Written the other way round, which is the same pair.
    await db.query(`INSERT INTO learnings (user_id, base_language, target_language) VALUES ($1, 'fr', 'es')`, [user.id]);
    await db.query(`INSERT INTO learnings (user_id, base_language, target_language) VALUES ($1, 'es', 'de')`, [user.id]);
    await db.end();
    db = await openDb(url.href);
    assert.equal((await db.query('SELECT default_language FROM users')).rows[0].default_language, 'fr');
    await db.end();
  } finally {
    await server.query('DROP DATABASE IF EXISTS repeat_language_test');
    await server.end();
  }
});
