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
