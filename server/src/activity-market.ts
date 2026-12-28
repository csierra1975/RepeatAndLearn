// The activities people publish in the market. What others see and copy is what was published, not the
// activity its author goes on changing; a copy cannot be changed and stays when the original goes away.
import type { FastifyInstance } from 'fastify';
import { needCanPublish, needOldEnough } from './admin.js';
import { MAX_ACTIVITIES, fileOf, textsOf } from './activities.js';
import type { Kept } from './activity-format.js';
import { activityTime } from './activity-time.js';
import { UUID } from './books.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { cleanText } from './format.js';
import { limiter } from './limits.js';
import { oneAtATime } from './quota.js';
import { lockPublicName, type MarketOptions } from './market.js';
import { hiddenShape, needNotHidden } from './moderation-records.js';

const VISIBLE = 'm.published AND NOT m.removed';
const gone = () => new AppError(404, 'Esa actividad ya no está en el market.');
type OfOne = { Params: { id: string } };

/** What goes to the market of an activity. */
const CONTENT = `jsonb_build_object('title', a.title, 'subtitle', a.subtitle, 'description', a.description,
  'level', a.level, 'color', a.color, 'exercises', a.exercises::jsonb)`;

/** How one's own activity is in the market: null when it has never been published. */
export async function activityListing(db: Db | Tx, activityId: string) {
  const { rows } = await db.query(
    `SELECT m.published, m.removed, m.content <> ${CONTENT} AS changed
     FROM market_activities m JOIN activities a ON a.id = m.activity_id WHERE a.id = $1`,
    [activityId],
  );
  return (rows[0] ?? null) as { published: boolean; removed: boolean; changed: boolean } | null;
}

export function activityMarketRoutes(app: FastifyInstance, db: Db, { admins, mailer, appUrl, filter }: MarketOptions) {
  // Each one is an email to every administrator.
  const reports = limiter(10, 24 * 60, 'Has enviado muchas denuncias hoy. Las miraremos; puedes enviar más mañana.');

  async function own(tx: Db | Tx, userId: string, id: string, lock = '') {
    if (UUID.test(id)) {
      const { rows } = await tx.query(
        `SELECT a.title, a.subtitle, a.description, a.level, a.language, a.color, a.exercises, a.ready, a.copied, u.base_language AS base
         FROM activities a JOIN users u ON u.id = a.user_id WHERE a.id = $1 AND a.user_id = $2 ${lock}`,
        [id, userId],
      );
      if (rows[0]) return rows[0];
    }
    throw new AppError(404, 'No encontramos esa actividad.');
  }

  // Publishes an activity, or what has changed in one already published.
  app.put<OfOne>('/api/activities/:id/market', async (request) => {
    const { id } = request.params;
    const activity = await own(db, request.userId, id);
    await needCanPublish(db, request.userId);
    const exercises = activity.exercises as Kept[];
    await filter.checkText(
      [activity.base, activity.language],
      ...[activity.title, activity.subtitle, activity.description].map(cleanText),
      ...exercises.map((one) => textsOf(fileOf(one)).join('\n')),
    );
    await transaction(db, async (tx) => {
      const now = await own(tx, request.userId, id, 'FOR UPDATE OF a');
      await needCanPublish(tx, request.userId);
      if (now.ready || now.copied) throw new AppError(403, 'Es del market: no la puedes publicar como tuya.');
      const current = now.exercises as Kept[];
      if (!current.length) throw new AppError(400, 'Añade algún ejercicio antes de publicarla.');
      if (current.some((one) => 'problem' in one)) throw new AppError(400, 'Antes de publicarla, arregla los ejercicios que están mal.');
      await lockPublicName(tx, request.userId);
      const { rows } = await tx.query('SELECT removed FROM market_activities WHERE activity_id = $1 FOR UPDATE', [id]);
      if (rows[0]?.removed) throw new AppError(403, 'Esta actividad está oculta en el market mientras se revisa: no se puede volver a publicar.');
      // Who administers need not wait.
      if (!rows[0] && !(await admins.isAdmin(request.userId))) await needOldEnough(tx, request.userId);
      await needNotHidden(tx, request.userId, hiddenShape(now.title, current.map(fileOf)),
        'Esa actividad es como una tuya que está oculta mientras se revisa: no se puede publicar.');
      await tx.query(
        `INSERT INTO market_activities (activity_id, author_id, base_language, language, content)
         SELECT a.id, a.user_id, $2, a.language, ${CONTENT} FROM activities a WHERE a.id = $1
         ON CONFLICT (activity_id) DO UPDATE SET content = excluded.content, base_language = excluded.base_language,
           published = true, updated_at = now()`,
        [id, now.base],
      );
    });
    return { listing: await activityListing(db, id) };
  });

  // Takes it out of the market. It is kept, and so are the copies others have.
  app.delete<OfOne>('/api/activities/:id/market', async (request) => {
    const { id } = request.params;
    await own(db, request.userId, id);
    await db.query('UPDATE market_activities SET published = false WHERE activity_id = $1', [id]);
    return { listing: await activityListing(db, id) };
  });

  // Those other people and one's own have published, for who speaks the same language.
  app.get('/api/market/activities', async (request) => {
    const { rows } = await db.query(
      `SELECT m.id, m.language, m.content, p.public_name AS author, m.author_id = $1 AS own,
         EXISTS (SELECT 1 FROM activities a WHERE a.user_id = $1 AND a.market_id = m.id) AS added
       FROM market_activities m JOIN users p ON p.id = m.author_id JOIN users u ON u.id = $1
       WHERE ${VISIBLE} AND m.base_language = u.base_language ORDER BY m.updated_at DESC, m.id LIMIT 200`,
      [request.userId],
    );
    return rows.map(({ content, ...shown }) => ({
      ...shown,
      title: content.title,
      subtitle: content.subtitle,
      level: content.level,
      color: content.color,
      types: [...new Set((content.exercises as Kept[]).map((one) => (fileOf(one) as { type?: string }).type).filter(Boolean))],
      exercises: content.exercises.length,
      seconds: activityTime(content.exercises),
    }));
  });

  app.post<OfOne>('/api/market/activities/:id/copy', async (request, reply) => {
    const { id } = request.params;
    if (!UUID.test(id)) throw gone();
    const copy = await transaction(db, async (tx) => {
      const { rows } = await tx.query(`SELECT author_id FROM market_activities m WHERE m.id = $1 AND ${VISIBLE} FOR SHARE`, [id]);
      if (!rows[0]) throw gone();
      if (rows[0].author_id === request.userId) throw new AppError(400, 'Esta actividad es tuya: ya la tienes.');
      await oneAtATime(tx, request.userId);
      const { rows: [count] } = await tx.query('SELECT count(*)::int AS total FROM activities WHERE user_id = $1', [request.userId]);
      if (count.total >= MAX_ACTIVITIES) throw new AppError(400, `Puedes tener ${MAX_ACTIVITIES} actividades como mucho. Borra alguna para añadir otra.`);
      const { rows: made } = await tx.query(
        `INSERT INTO activities (user_id, title, subtitle, description, level, language, color, exercises, copied, market_id)
         SELECT $1, content->>'title', coalesce(content->>'subtitle', ''), coalesce(content->>'description', ''), content->>'level',
           language, content->>'color', (content->'exercises')::json, true, id
         FROM market_activities WHERE id = $2 ON CONFLICT (user_id, market_id) DO NOTHING RETURNING id`,
        [request.userId, id],
      );
      if (!made[0]) throw new AppError(409, 'Ya tienes esta actividad.');
      return made[0].id as string;
    });
    return reply.code(201).send({ id: copy });
  });

  app.post<OfOne & { Body: { reason: string } }>(
    '/api/market/activities/:id/report',
    { schema: { body: { type: 'object', required: ['reason'], additionalProperties: false, properties: { reason: { type: 'string', maxLength: 500 } } } } },
    async (request, reply) => {
      const { id } = request.params;
      const { rows } = UUID.test(id)
        ? await db.query(
            `SELECT m.content->>'title' AS title, p.public_name AS author, p.email FROM market_activities m JOIN users p ON p.id = m.author_id
             WHERE m.id = $1 AND ${VISIBLE}`,
            [id],
          )
        : { rows: [] };
      if (!rows[0]) throw gone();
      const reason = cleanText(request.body.reason);
      if (!reason) throw new AppError(400, 'Cuéntanos qué pasa.');
      reports.use(request.userId);
      const { rows: saved } = await db.query(
        `INSERT INTO activity_reports (user_id, market_id, reason) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, market_id) DO UPDATE SET reason = excluded.reason, created_at = now() RETURNING xmax = 0 AS fresh`,
        [request.userId, id, reason],
      );
      // One email for each new report, not for writing it again. The person does not wait for it.
      if (saved[0].fresh) {
        const tell = async () => {
          const { rows: [who] } = await db.query('SELECT public_name AS name, email FROM users WHERE id = $1', [request.userId]);
          const text = [
            'Han denunciado una actividad del market.',
            `Actividad «${rows[0].title}», de ${rows[0].author} (${rows[0].email})`,
            `Motivo: ${reason}\nLo denuncia: ${who.name ? `${who.name} (${who.email})` : who.email}`,
            `Para retirarla o bloquear a quien la publicó, entra en la administración: ${appUrl}/admin?ver=denuncias`,
          ].join('\n\n');
          for (const email of await admins.emails()) {
            await mailer.send(email, 'Denuncia en el market de RepeatAndLearn', `${text}\n`).catch((error) => app.log.error(error));
          }
        };
        tell().catch((error) => request.log.error(error));
      }
      return reply.code(204).send();
    },
  );
}
