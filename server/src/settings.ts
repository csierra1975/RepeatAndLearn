// What the superadministrator changes from the app, kept in the database.
import type { Db, Tx } from './db.js';
import { AppError } from './errors.js';

/** Books an account can have until the superadministrator says otherwise. */
const MAX_BOOKS = 50;
/** Accounts the app admits until the superadministrator says otherwise. */
const MAX_USERS = 50;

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

/** How many accounts the app admits. The number is kept while there is no limit, to find it on limiting again. */
export async function userLimit(db: Db | Tx): Promise<{ limitUsers: boolean; maxUsers: number }> {
  const max = await readSetting(db, 'max-users');
  return { limitUsers: (await readSetting(db, 'users-limited')) !== false, maxUsers: typeof max === 'number' ? max : MAX_USERS };
}

export async function countUsers(db: Db | Tx): Promise<number> {
  const { rows } = await db.query('SELECT count(*)::int AS total FROM users');
  return rows[0].total;
}

export async function roomForUsers(db: Db | Tx): Promise<boolean> {
  const { limitUsers, maxUsers } = await userLimit(db);
  return !limitUsers || (await countUsers(db)) < maxUsers;
}

export async function needRoomForUsers(db: Db | Tx) {
  if (await roomForUsers(db)) return;
  throw new AppError(403, 'Ahora mismo no se admiten más usuarios. Si quieres que te añadamos, ponte en contacto con nosotros.');
}

/** Makes any other new account wait until this transaction ends, so that two cannot take the last place. */
export async function oneNewUserAtATime(tx: Tx) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('new-user'))");
}
