import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const TABLES = readFileSync(new URL('../migrations/tablas.sql', import.meta.url), 'utf8');
/** Which version of the tables this is, kept in the database when it is migrated. */
const VERSION = JSON.stringify(createHash('sha256').update(TABLES.replaceAll('\r\n', '\n')).digest('hex'));


export type Db = pg.Pool;
export type Tx = pg.PoolClient;

/**
 * PostgreSQL in Docker only creates its database the first time it starts with an empty volume. If that
 * start is cut short, or the volume comes from somewhere else, the database is never made, so make it here.
 */
async function createDatabaseIfMissing(connectionString: string): Promise<void> {
  const client = new pg.Client({ connectionString });
  try {
    await client.connect();
    await client.end();
    return;
  } catch (error) {
    if ((error as { code?: string }).code !== '3D000') throw error; // 3D000: the database does not exist
  }
  const url = new URL(connectionString);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const server = new pg.Client({ connectionString: url.href });
  await server.connect();
  try {
    await server.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}`);
  } catch (error) {
    if ((error as { code?: string }).code !== '42P04') throw error; // 42P04: somebody else just created it
  } finally {
    await server.end();
  }
}

/** Opens the database after migrating its tables. The app does not: see `connect`. */
export async function openDb(connectionString: string): Promise<Db> {
  await createDatabaseIfMissing(connectionString);
  const db = new pg.Pool({ connectionString });
  await db.query(TABLES);
  await db.query(`INSERT INTO settings (name, value) VALUES ('tables', $1) ON CONFLICT (name) DO UPDATE SET value = excluded.value`, [VERSION]);
  return db;
}

/** Its tables are not those this version of the app needs. */
export class TablesOutdated extends Error {}

/** Opens the database as it is, and refuses if its tables have not been migrated. */
export async function connect(connectionString: string): Promise<Db> {
  const db = new pg.Pool({ connectionString });
  try {
    const { rowCount } = await db.query(`SELECT 1 FROM settings WHERE name = 'tables' AND value = $1::jsonb`, [VERSION]);
    if (rowCount) return db;
  } catch (error) {
    // 3D000: the database does not exist; 42P01: nor does the table.
    if (!['3D000', '42P01'].includes((error as { code?: string }).code ?? '')) {
      await db.end();
      throw error;
    }
  }
  await db.end();
  throw new TablesOutdated();
}

export async function transaction<T>(db: Db, work: (tx: Tx) => Promise<T>): Promise<T> {
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    const result = await work(tx);
    await tx.query('COMMIT');
    return result;
  } catch (error) {
    await tx.query('ROLLBACK');
    throw error;
  } finally {
    tx.release();
  }
}
