// How many things each person can create: the lists of phrases, situations, activities and aprendizajes they
// make themselves. The superadministrator sets the general numbers and can change them for one account.
// What is added from the market is not created and does not count here.
import type { FastifyInstance } from 'fastify';
import type { Db, Tx } from './db.js';
import { AppError } from './errors.js';
import { readSetting } from './settings.js';

/** For each kind: where an account keeps its own number, what it counts and what it is called. */
export const KINDS = {
  lists: { column: 'max_lists', count: 'books WHERE owner_id = $1 AND NOT copied AND NOT as_situation', one: 'lista de frases', many: 'listas de frases', feminine: true },
  situations: { column: 'max_situations', count: 'books WHERE owner_id = $1 AND NOT copied AND as_situation', one: 'situación', many: 'situaciones', feminine: true },
  activities: { column: 'max_activities', count: 'activities WHERE user_id = $1 AND ready IS NULL AND NOT copied', one: 'actividad', many: 'actividades', feminine: true },
  courses: { column: 'max_courses', count: 'courses WHERE user_id = $1', one: 'aprendizaje', many: 'aprendizajes', feminine: false },
} as const;

export type Kind = keyof typeof KINDS;
export const KIND_NAMES = Object.keys(KINDS) as Kind[];

/** What each person can create of each kind until the superadministrator says otherwise. */
const DEFAULT_MAX = 2;
/** The highest number that can be set for each kind: past the app's own top numbers it would mean nothing. */
export const HIGHEST: Record<Kind, number> = { lists: 1000, situations: 1000, activities: 200, courses: 50 };

export type Quotas = Record<Kind, number>;

const setting = (kind: Kind) => `limit-${kind}`;
export const settingName = setting;

/** The general numbers. */
export async function generalQuotas(db: Db | Tx): Promise<Quotas> {
  // One after another: a transaction has a single connection.
  const found: [Kind, number][] = [];
  for (const kind of KIND_NAMES) {
    const value = await readSetting(db, setting(kind));
    found.push([kind, typeof value === 'number' ? value : DEFAULT_MAX]);
  }
  return Object.fromEntries(found) as Quotas;
}

async function count(db: Db | Tx, userId: string, kind: Kind): Promise<number> {
  const { rows } = await db.query(`SELECT count(*)::int AS total FROM ${KINDS[kind].count}`, [userId]);
  return rows[0].total;
}

async function maximum(db: Db | Tx, userId: string, kind: Kind): Promise<number> {
  const { rows } = await db.query(`SELECT ${KINDS[kind].column} AS own FROM users WHERE id = $1`, [userId]);
  return rows[0]?.own ?? (await generalQuotas(db))[kind];
}

/**
 * Makes anything else being added for this person wait until this transaction ends, so that several requests
 * sent at once cannot all find room for one more.
 */
export async function oneAtATime(tx: Tx, userId: string) {
  await tx.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
}

/** Refuses to create one more when the person has all they can. In the transaction that creates it. */
export async function needQuota(tx: Tx, userId: string, kind: Kind) {
  await oneAtATime(tx, userId);
  const max = await maximum(tx, userId, kind);
  if ((await count(tx, userId, kind)) < max) return;
  const { one, many, feminine } = KINDS[kind];
  if (!max) throw new AppError(403, `Por ahora tu cuenta no puede crear ${many}.`);
  throw new AppError(
    403,
    `Ya has llegado a tu máximo de ${max === 1 ? `1 ${one}` : `${max} ${many}`}. Para crear ${feminine ? 'otra' : 'otro'}, borra antes ${feminine ? 'alguna' : 'alguno'} de ${feminine ? 'las' : 'los'} que tienes.`,
  );
}

export function quotaRoutes(app: FastifyInstance, db: Db) {
  // What the person has created and can create, so the screens only offer what there is room for.
  app.get('/api/quotas', async (request) => {
    const found = await Promise.all(
      KIND_NAMES.map(async (kind) => [kind, { used: await count(db, request.userId, kind), max: await maximum(db, request.userId, kind) }] as const),
    );
    return Object.fromEntries(found);
  });
}
