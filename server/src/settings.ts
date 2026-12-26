// What the superadministrator changes from the app, kept in the database.
import type { Db, Tx } from './db.js';

/** Books an account can have until the superadministrator says otherwise. */
const MAX_BOOKS = 50;

export async function readSetting(db: Db | Tx, name: string): Promise<unknown> {
  const { rows } = await db.query('SELECT value FROM settings WHERE name = $1', [name]);
  return rows[0]?.value;
}

export async function saveSetting(db: Db | Tx, name: string, value: boolean | number) {
  await db.query(
    `INSERT INTO settings (name, value) VALUES ($1, $2::jsonb)
     ON CONFLICT (name) DO UPDATE SET value = excluded.value`,
    [name, JSON.stringify(value)],
  );
}

/** Days an account must have before it publishes or reviews, so opening another one is not for free. */
export async function newAccountDays(db: Db | Tx): Promise<number> {
  const value = await readSetting(db, 'new-account-days');
  return typeof value === 'number' ? value : 0;
}

/** Whether people can connect AI assistants. Off until the superadministrator turns it on. */
export async function assistantsAllowed(db: Db | Tx): Promise<boolean> {
  return (await readSetting(db, 'assistants')) === true;
}

export async function maxBooks(db: Db | Tx): Promise<number> {
  const value = await readSetting(db, 'max-books');
  return typeof value === 'number' ? value : MAX_BOOKS;
}
