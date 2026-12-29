import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import pg from 'pg';
import { connect, createDb, DatabaseOutdated, MIGRATIONS, transaction } from '../src/db.js';
import { dataSql } from '../src/write-data.js';

test('makes the database from scratch, and the app opens only one with its schema', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_schema_test';
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  const count = async (db: pg.Pool, table: string) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  try {
    await server.query('DROP DATABASE IF EXISTS repeat_schema_test');
    await assert.rejects(connect(url.href), DatabaseOutdated);
    await server.query('CREATE DATABASE repeat_schema_test');
    await assert.rejects(connect(url.href), DatabaseOutdated);

    // Closing a pool does not wait for the server to let go of its connections, and `createDb` would cut them,
    // failing the test. Dropping without FORCE waits for them to leave.
    await server.query('DROP DATABASE repeat_schema_test');
    await (await createDb(url.href)).end();
    let db = await connect(url.href);
    // The data that comes with the app, as crear.sh loads it.
    const data = await readFile(new URL('../database/datos.sql', import.meta.url), 'utf8');
    assert.equal(data, await dataSql(), 'server/content/situations has changed: run npm run bd:escribir-datos');
    await db.query(data);
    assert.ok((await count(db, 'books')) >= 16);
    const { rows } = await db.query('SELECT 1 FROM phrases p WHERE NOT EXISTS (SELECT 1 FROM phrase_texts WHERE phrase_id = p.id)');
    assert.equal(rows.length, 0);
    await db.query('DROP TABLE migrations');
    await db.end();
    await assert.rejects(connect(url.href), DatabaseOutdated);

    // Closing a pool does not wait for the server to let go of its connections, and `createDb` would cut them,
    // failing the test. Dropping without FORCE waits for them to leave.
    await server.query('DROP DATABASE repeat_schema_test');
    await (await createDb(url.href)).end();
    db = await connect(url.href);
    assert.equal(await count(db, 'books'), 0);
    await db.end();
    await server.query('DROP DATABASE repeat_schema_test');
  } finally {
    await server.query('DROP DATABASE IF EXISTS repeat_schema_test WITH (FORCE)');
    await server.end();
  }
});

test('a database from before, with its migrations, ends up like a new one', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');
  const contents = async (db: pg.Client) => {
    const all = async (text: string) => (await db.query({ text, rowMode: 'array' })).rows.map((row) => row.join(' | ')).sort();
    return {
      columns: await all(`SELECT table_name, column_name, udt_name, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public'`),
      constraints: await all(`SELECT conrelid::regclass, conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace = 'public'::regnamespace`),
      indexes: await all(`SELECT indexdef FROM pg_indexes WHERE schemaname = 'public'`),
      functions: await all(`SELECT pg_get_functiondef(oid) FROM pg_proc WHERE pronamespace = 'public'::regnamespace`),
      books: await all('SELECT situation, collection, title, level, base_language, phrases_per_page FROM books'),
      phrases: await all('SELECT b.situation, p.position, p.code, t.lang, t.content FROM books b JOIN phrases p ON p.book_id = b.id JOIN phrase_texts t ON t.phrase_id = p.id'),
    };
  };
  const make = async (name: string, files: string[]) => {
    url.pathname = '/postgres';
    const server = new pg.Client({ connectionString: url.href });
    await server.connect();
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server.query(`CREATE DATABASE ${name}`);
    url.pathname = `/${name}`;
    // One connection, closed before the database is dropped: cutting a pool's that are still closing fails the test.
    const db = new pg.Client({ connectionString: url.href });
    await db.connect();
    try {
      for (const file of files) await db.query(await read(file));
      return await contents(db);
    } finally {
      await db.end();
      await server.query(`DROP DATABASE ${name}`);
      await server.end();
    }
  };
  const migrated = await make('repeat_migrated_test', [
    // As it was when migrations began: these two never change.
    './fixtures/first-database/esquema.sql',
    './fixtures/first-database/datos.sql',
    ...MIGRATIONS.map((name) => `../database/migraciones/${name}.sql`),
  ]);
  const fresh = await make('repeat_fresh_test', ['../database/esquema.sql', '../database/datos.sql']);
  assert.ok(fresh.columns.length > 200 && fresh.phrases.length > 3000);
  assert.deepEqual(migrated, fresh, 'A change of the database goes both in a migration and in esquema.sql or datos.sql');
});

test('deleting a book takes everything that points at it', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_links_test';
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  try {
    const db = await createDb(url.href);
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

test('goes on working when the database cuts its connections', async () => {
  const url = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  url.pathname = '/repeat_cut_test';
  await (await createDb(url.href)).end();
  const server = new pg.Client({ connectionString: new URL('/postgres', url).href });
  await server.connect();
  const db = await connect(url.href);
  // As when PostgreSQL restarts. An error nobody listens to would fail the test, as it ended the server.
  const cutAll = async () => {
    await server.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'repeat_cut_test'`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  };
  const answers = async () => assert.equal((await db.query('SELECT 1 AS one')).rows[0].one, 1);
  try {
    await answers();
    await cutAll(); // With the connection idle.
    await answers();

    const first = new Error('the first one');
    await assert.rejects(transaction(db, async () => {
      await cutAll(); // Between two queries of a transaction.
      throw first;
    }), first);
    await answers();
  } finally {
    await db.end();
    await server.query('DROP DATABASE IF EXISTS repeat_cut_test WITH (FORCE)');
    await server.end();
  }
});
