import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { openDb } from '../src/db.js';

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
