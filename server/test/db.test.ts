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
