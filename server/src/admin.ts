// Administration: who can publish, who else administers and which books stay in the market.
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import type { Db, Tx } from './db.js';
import { AppError } from './errors.js';
import { cleanText } from './format.js';
import type { Mailer } from './mail.js';
import { record } from './moderation-records.js';
import { HIGHEST, KINDS, KIND_NAMES, generalQuotas, settingName, type Kind, type Quotas } from './quota.js';
import { assistantsAllowed, countUsers, maxBooks, newAccountDays, PACE_NAMES, type Paces, readPaces, savePaces, saveSetting, userLimit } from './settings.js';

const PAGE = 30;

/** One number for each kind; with `orGeneral`, null stands for the general one. */
const quotasSchema = (orGeneral = false) => ({
  type: 'object',
  required: KIND_NAMES,
  additionalProperties: false,
  properties: Object.fromEntries(
    KIND_NAMES.map((kind) => [kind, { type: orGeneral ? ['integer', 'null'] : 'integer', minimum: 0, maximum: HIGHEST[kind] }]),
  ),
});

/** The numbers as they are written in the history. */
const quotasText = (quotas: Record<Kind, number | null>) =>
  KIND_NAMES.map((kind) => `${KINDS[kind].many} ${quotas[kind] ?? 'general'}`).join(', ');

/** The account's own numbers, null where it has the general one. */
const OWN_QUOTAS = `json_build_object(${KIND_NAMES.map((kind) => `'${kind}', u.${KINDS[kind].column}`).join(', ')})`;

/**
 * Who administers. An administrator, marked in the database, looks after what people publish. A
 * superadministrator also names administrators and sets up the app: it is marked in the database or has
 * its email in ADMIN_EMAILS, so there is always a way back in. Neither is made one from the screen.
 */
export function administrators(db: Db, configured: string[]) {
  async function roles(userId: string) {
    const { rows } = await db.query(
      `SELECT admin OR superadmin OR email = ANY($2::text[]) AS admin, superadmin OR email = ANY($2::text[]) AS superadmin
       FROM users WHERE id = $1`,
      [userId, configured],
    );
    return { admin: !!rows[0]?.admin, superadmin: !!rows[0]?.superadmin };
  }
  const isAdmin = async (userId: string) => (await roles(userId)).admin;
  // To whoever may not, what is only for them does not exist.
  const need = async (allowed: Promise<boolean>) => {
    if (!(await allowed)) throw new AppError(404, 'No encontramos lo que buscas.');
  };
  return {
    roles,
    isAdmin,
    needAdmin: (userId: string) => need(isAdmin(userId)),
    needSuperadmin: (userId: string) => need(roles(userId).then((found) => found.superadmin)),
    /**
     * Emails who administers about a report. What says who reports it never goes to who wrote what is reported:
     * when that is somebody who administers, the others get it, and with nobody else it goes without that.
     */
    async tellReport(
      mailer: Mailer,
      log: FastifyBaseLogger,
      { reporterId, writerId, reason, appUrl }: { reporterId: string; writerId: string; reason: string; appUrl: string },
      what: string[],
    ) {
      const { rows } = await db.query(
        'SELECT id, public_name AS name, email, admin OR superadmin AS admin FROM users WHERE admin OR superadmin OR id = ANY($1::uuid[])',
        [[reporterId, writerId]],
      );
      const find = (id: string) => rows.find((row) => row.id === id);
      const all = [...new Set([...configured, ...rows.filter((row) => row.admin).map((row) => row.email as string)])];
      const others = all.filter((email) => email !== find(writerId)?.email);
      const text = [
        ...what,
        `Motivo: ${reason}` + (others.length ? `\nLo denuncia: ${find(reporterId)?.name ?? 'una cuenta sin nick'}` : ''),
        `Para retirarlo o bloquear a quien lo publicó, entra en la administración: ${appUrl}/admin?ver=denuncias`,
      ].join('\n\n');
      for (const email of others.length ? others : all) {
        await mailer.send(email, 'Denuncia en el market de RepeatAndLearn', `${text}\n`).catch((error) => log.error(error));
      }
    },
  };
}

export type Administrators = ReturnType<typeof administrators>;

/** A blocked person goes on using the app, but nothing new of theirs is shown to others. */
export async function needCanPublish(db: Db | Tx, userId: string) {
  const { rows } = await db.query('SELECT blocked_at FROM users WHERE id = $1', [userId]);
  if (rows[0]?.blocked_at) {
    throw new AppError(403, 'Tu cuenta está bloqueada para publicar mientras revisamos la situación.');
  }
}

/** Before publishing or reviewing: an account that has just been made may have to wait. */
export async function needOldEnough(db: Db | Tx, userId: string) {
  const days = await newAccountDays(db);
  if (!days) return;
  const { rows } = await db.query('SELECT 1 FROM users WHERE id = $1 AND created_at > now() - make_interval(days => $2)', [userId, days]);
  if (rows.length) {
    throw new AppError(403, `Las cuentas nuevas pueden publicar y valorar cuando pasan ${days === 1 ? 'un día' : `${days} días`}.`);
  }
}

const listQuery = {
  type: 'object',
  properties: { q: { type: 'string', maxLength: 254 }, page: { type: 'integer', minimum: 1, maximum: 10000, default: 1 } },
} as const;

/** A search as a LIKE pattern, where what the person writes is only text. */
const pattern = (q = '') => `%${cleanText(q).toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;

export function adminRoutes(app: FastifyInstance, db: Db, { roles, needAdmin, needSuperadmin }: Administrators, configured: string[]) {
  type List = { Querystring: { q?: string; page: number } };

  app.get<List>('/api/admin/users', { schema: { querystring: listQuery } }, async (request) => {
    await needAdmin(request.userId);
    const { rows } = await db.query(
      `SELECT u.id, u.email, u.public_name AS "publicName", u.created_at AS "createdAt",
         u.admin OR u.superadmin OR u.email = ANY($1::text[]) AS admin,
         u.superadmin OR u.email = ANY($1::text[]) AS superadmin, u.id = $2 AS own,
         u.blocked_at IS NOT NULL AS blocked, ${OWN_QUOTAS} AS quotas,
         (SELECT count(*)::int FROM market_books m WHERE m.author_id = u.id AND m.published AND NOT m.removed) AS published
       FROM users u WHERE u.email LIKE $3 OR lower(u.public_name) LIKE $3
       ORDER BY u.blocked_at DESC NULLS LAST, superadmin DESC, admin DESC, u.email LIMIT $4 OFFSET $5`,
      [configured, request.userId, pattern(request.query.q), PAGE + 1, (request.query.page - 1) * PAGE],
    );
    return { users: rows.slice(0, PAGE), more: rows.length > PAGE, general: await generalQuotas(db) };
  });

  // What one account can create, for any of them, their own too: only the superadministrator.
  app.put<{ Params: { id: string }; Body: Record<Kind, number | null> }>(
    '/api/admin/users/:id/quotas',
    { schema: { params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } }, body: quotasSchema(true) } },
    async (request, reply) => {
      await needSuperadmin(request.userId);
      const { id } = request.params;
      const { rows } = await db.query(`SELECT ${OWN_QUOTAS} AS quotas FROM users u WHERE u.id = $1`, [id]);
      if (!rows[0]) throw new AppError(404, 'Esa cuenta ya no está.');
      const before = rows[0].quotas as Record<Kind, number | null>;
      const quotas = request.body;
      if (KIND_NAMES.some((kind) => quotas[kind] !== before[kind])) {
        await db.query(
          `UPDATE users SET ${KIND_NAMES.map((kind, i) => `${KINDS[kind].column} = $${i + 2}`).join(', ')} WHERE id = $1`,
          [id, ...KIND_NAMES.map((kind) => quotas[kind])],
        );
        await record(db, request.userId, 'user-quotas', { userId: id, detail: quotasText(quotas) });
      }
      reply.code(204);
    },
  );

  app.patch<{ Params: { id: string }; Body: { admin?: boolean; blocked?: boolean } }>(
    '/api/admin/users/:id',
    {
      schema: {
        params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } },
        body: {
          type: 'object',
          minProperties: 1,
          additionalProperties: false,
          properties: { admin: { type: 'boolean' }, blocked: { type: 'boolean' } },
        },
      },
    },
    async (request, reply) => {
      await needAdmin(request.userId);
      const { id } = request.params;
      const { admin, blocked } = request.body;
      if (admin !== undefined) await needSuperadmin(request.userId);
      // So nobody locks themselves out.
      if (id === request.userId) throw new AppError(400, 'No puedes cambiar tus propios permisos.');
      const { rows } = await db.query('SELECT blocked_at IS NOT NULL AS blocked FROM users WHERE id = $1', [id]);
      if (!rows[0]) throw new AppError(404, 'Esa cuenta ya no está.');
      const target = await roles(id);
      if (target.superadmin) throw new AppError(400, 'A un superadministrador no se le puede cambiar desde aquí.');
      if (blocked && (admin ?? target.admin)) {
        throw new AppError(400, 'A un administrador no se le puede bloquear.');
      }
      // Who becomes an administrator stops being blocked.
      await db.query(
        `UPDATE users SET admin = coalesce($2, admin),
           blocked_at = CASE WHEN $2 OR $3 = false THEN NULL WHEN $3 THEN coalesce(blocked_at, now()) ELSE blocked_at END
         WHERE id = $1`,
        [id, admin ?? null, blocked ?? null],
      );
      // Their open sessions were started without the second step.
      if (admin && !target.admin) await db.query('DELETE FROM sessions WHERE user_id = $1', [id]);
      if (admin !== undefined && admin !== target.admin) await record(db, request.userId, admin ? 'admin-on' : 'admin-off', { userId: id });
      if (blocked !== undefined && blocked !== rows[0].blocked) await record(db, request.userId, blocked ? 'block' : 'unblock', { userId: id });
      reply.code(204);
    },
  );

  // How the app is set up, besides the filter of the phrases.
  app.get('/api/admin/settings', async (request) => {
    await needSuperadmin(request.userId);
    return {
      ...(await userLimit(db)),
      userCount: await countUsers(db),
      quotas: await generalQuotas(db),
      maxBooks: await maxBooks(db),
      newAccountDays: await newAccountDays(db),
      assistants: await assistantsAllowed(db),
      paces: await readPaces(db),
    };
  });

  app.put<{ Body: { limitUsers?: boolean; maxUsers?: number; maxBooks: number; quotas?: Quotas; newAccountDays?: number; assistants?: boolean; paces?: Paces } }>(
    '/api/admin/settings',
    {
      schema: {
        body: {
          type: 'object',
          required: ['maxBooks'],
          additionalProperties: false,
          properties: {
            limitUsers: { type: 'boolean' },
            maxUsers: { type: 'integer', minimum: 1, maximum: 9999 },
            maxBooks: { type: 'integer', minimum: 1, maximum: 1000 },
            quotas: quotasSchema(),
            newAccountDays: { type: 'integer', minimum: 0, maximum: 90 },
            assistants: { type: 'boolean' },
            paces: {
              type: 'object',
              required: PACE_NAMES,
              additionalProperties: false,
              properties: Object.fromEntries(PACE_NAMES.map((name) => [name, { type: 'number', minimum: 0, maximum: 20 }])),
            },
          },
        },
      },
    },
    async (request, reply) => {
      await needSuperadmin(request.userId);
      const before = await userLimit(db);
      const { limitUsers = before.limitUsers, maxUsers = before.maxUsers } = request.body;
      if (limitUsers !== before.limitUsers || maxUsers !== before.maxUsers) {
        await saveSetting(db, 'users-limited', limitUsers);
        await saveSetting(db, 'max-users', maxUsers);
        await record(db, request.userId, 'max-users', { detail: limitUsers ? String(maxUsers) : 'sin límite' });
      }
      const value = request.body.maxBooks;
      if (value !== (await maxBooks(db))) {
        await saveSetting(db, 'max-books', value);
        await record(db, request.userId, 'max-books', { detail: String(value) });
      }
      const { quotas } = request.body;
      const current = await generalQuotas(db);
      if (quotas && KIND_NAMES.some((kind) => quotas[kind] !== current[kind])) {
        for (const kind of KIND_NAMES) await saveSetting(db, settingName(kind), quotas[kind]);
        await record(db, request.userId, 'quotas', { detail: quotasText(quotas) });
      }
      const days = request.body.newAccountDays;
      if (days !== undefined && days !== (await newAccountDays(db))) {
        await saveSetting(db, 'new-account-days', days);
        await record(db, request.userId, 'new-account-days', { detail: String(days) });
      }
      const { assistants } = request.body;
      if (assistants !== undefined && assistants !== (await assistantsAllowed(db))) {
        await saveSetting(db, 'assistants', assistants);
        await record(db, request.userId, assistants ? 'assistants-on' : 'assistants-off');
      }
      const { paces } = request.body;
      const now = await readPaces(db);
      if (paces && PACE_NAMES.some((name) => paces[name] !== now[name])) {
        await savePaces(db, paces);
        await record(db, request.userId, 'paces', { detail: PACE_NAMES.map((name) => String(paces[name]).replace('.', ',')).join(' · ') });
      }
      reply.code(204);
    },
  );

  app.get<{ Querystring: { page: number } }>('/api/admin/history', { schema: { querystring: listQuery } }, async (request) => {
    await needSuperadmin(request.userId);
    const { rows } = await db.query(
      `SELECT h.id::int AS id, h.action, h.detail, h.created_at AS at, a.email AS actor, u.email AS target
       FROM admin_actions h LEFT JOIN users a ON a.id = h.actor_id LEFT JOIN users u ON u.id = h.user_id
       ORDER BY h.id DESC LIMIT $1 OFFSET $2`,
      [PAGE + 1, (request.query.page - 1) * PAGE],
    );
    return { actions: rows.slice(0, PAGE), more: rows.length > PAGE };
  });

  // Every book that has been published, also those its author or an administrator has taken out.
  app.get<List>('/api/admin/books', { schema: { querystring: listQuery } }, async (request) => {
    await needAdmin(request.userId);
    const { rows } = await db.query(
      `SELECT m.id AS "marketId", m.title, m.description, m.published, m.removed, m.phrase_count AS "phraseCount",
         u.public_name AS author, u.email AS "authorEmail", m.author_id = $4 AS own
       FROM market_books m JOIN users u ON u.id = m.author_id
       WHERE lower(m.title) LIKE $1 OR lower(u.public_name) LIKE $1 OR u.email LIKE $1
       ORDER BY m.updated_at DESC, m.id LIMIT $2 OFFSET $3`,
      [pattern(request.query.q), PAGE + 1, (request.query.page - 1) * PAGE, request.userId],
    );
    return { books: rows.slice(0, PAGE), more: rows.length > PAGE };
  });
}
