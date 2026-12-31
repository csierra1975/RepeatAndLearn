import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { logFailure } from './log.js';

const folder = new URL('../database/', import.meta.url);
const SCHEMA = readFileSync(new URL('esquema.sql', folder), 'utf8');
/** The changes of the database since it was first made. The scripts of that folder run them, not the app. */
export const MIGRATIONS = readdirSync(new URL('migraciones/', folder)).filter((name) => name.endsWith('.sql')).map((name) => name.slice(0, -4)).sort();

export type Db = pg.Pool;
export type Tx = pg.PoolClient;

/** For the tests: the same as database/crear.sh, without the data. */
export async function createDb(connectionString: string): Promise<Db> {
  const url = new URL(connectionString);
  const name = pg.escapeIdentifier(decodeURIComponent(url.pathname.slice(1)));
  url.pathname = '/postgres';
  const server = new pg.Client({ connectionString: url.href });
  await server.connect();
  try {
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await server.query(`CREATE DATABASE ${name}`);
  } finally {
    await server.end();
  }
  const db = new pg.Pool({ connectionString });
  await db.query(SCHEMA);
  await db.query('INSERT INTO migrations (name) SELECT unnest($1::text[])', [MIGRATIONS]);
  return db;
}

/** The database is not the one this version of the app needs. Its message says what to run. */
export class DatabaseOutdated extends Error {}

/** A connection that is cut with nobody waiting for an answer ends the whole server unless somebody listens. */
const cut = (error: Error) => logFailure('[base de datos] conexión cortada', error);

/** Opens the database as it is, and refuses if it has not been made or lacks migrations. */
export async function connect(connectionString: string): Promise<Db> {
  const db = new pg.Pool({ connectionString });
  // The pool drops that connection by itself and opens another one when it is needed.
  db.on('error', cut);
  try {
    const { rows } = await db.query('SELECT name FROM migrations');
    const done = new Set(rows.map((row) => row.name));
    const missing = MIGRATIONS.filter((name) => !done.has(name));
    if (missing.length) throw new DatabaseOutdated(`A la base de datos le faltan migraciones (${missing.join(', ')}). Lánzalas con: npm run bd:migrar`);
    return db;
  } catch (error) {
    await db.end();
    // 3D000: the database does not exist; 42P01: nor does the table, so it is from before the migrations.
    if (!['3D000', '42P01'].includes((error as { code?: string }).code ?? '')) throw error;
    throw new DatabaseOutdated('La base de datos no existe o es de antes de las migraciones. Si tienes una copia de seguridad, restáurala: npm run restore -- backups/FICHERO. Si no, puedes empezar de cero, que borra todo lo que tenga: npm run bd:crear');
  }
}

export async function transaction<T>(db: Db, work: (tx: Tx) => Promise<T>): Promise<T> {
  const tx = await db.connect();
  // While it is lent, the pool does not listen to it.
  tx.on('error', cut);
  let broken = false;
  try {
    await tx.query('BEGIN');
    const result = await work(tx);
    await tx.query('COMMIT');
    return result;
  } catch (error) {
    // Without a connection there is nothing to undo, and what matters is the first error.
    await tx.query('ROLLBACK').catch(() => (broken = true));
    throw error;
  } finally {
    tx.off('error', cut);
    tx.release(broken);
  }
}
