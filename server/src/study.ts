// The expressions of an aprendizaje, practised with cards: what is due to be repeated and a few new ones a
// day, so that adding a whole level is not a pile to get through at once.
import type { FastifyInstance } from 'fastify';
import { transaction, type Db } from './db.js';
import { AppError } from './errors.js';
import { expressionOf } from './grammar.js';
import { practised } from './notebook.js';
import { daySchema, INTERVALS, localDay } from './practice.js';

export const NEW_A_DAY = 10;
const MAX_REVIEWS = 30;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function studyRoutes(app: FastifyInstance, db: Db) {
  /** The aprendizaje, its expressions in the order they were added, and the language they are known in. */
  async function ownStudy(userId: string, courseId: string) {
    if (UUID.test(courseId)) {
      const { rows } = await db.query(
        `SELECT c.learning_id AS learning,
           coalesce((SELECT jsonb_agg(item ORDER BY created_at, item) FROM course_items WHERE course_id = c.id), '[]') AS items
         FROM courses c WHERE c.id = $1 AND c.user_id = $2`,
        [courseId, userId],
      );
      if (rows[0]) return rows[0] as { learning: string; items: string[] };
    }
    throw new AppError(404, 'No encontramos ese aprendizaje.');
  }

  app.get<{ Params: { id: string }; Querystring: { day?: string } }>(
    '/api/courses/:id/study',
    { schema: { querystring: { type: 'object', properties: { day: daySchema } } } },
    async (request) => {
      const { learning, items } = await ownStudy(request.userId, request.params.id);
      const day = localDay(request.query.day);
      const { rows } = await db.query(
        'SELECT item, due::text, first::text FROM item_reviews WHERE learning_id = $1',
        [learning],
      );
      const reviews = new Map(rows.map((row) => [row.item as string, row as { due: string; first: string }]));
      const due = items.filter((key) => (reviews.get(key)?.due ?? '9999') <= day).slice(0, MAX_REVIEWS);
      // Those already started today count towards the new ones of the day.
      const startedToday = rows.filter((row) => row.first === day).length;
      const fresh = items.filter((key) => !reviews.has(key)).slice(0, Math.max(0, NEW_A_DAY - startedToday));
      const cards = (keys: string[]) => keys.flatMap((key) => expressionOf(key) ?? []);
      return { review: cards(due), fresh: cards(fresh) };
    },
  );

  app.post<{ Params: { id: string }; Body: { item: string; knew: boolean; day?: string } }>(
    '/api/courses/:id/study',
    {
      schema: {
        body: {
          type: 'object', required: ['item', 'knew'], additionalProperties: false,
          properties: { item: { type: 'string', maxLength: 120 }, knew: { type: 'boolean' }, day: daySchema },
        },
      },
    },
    async (request, reply) => {
      const { learning, items } = await ownStudy(request.userId, request.params.id);
      const { item, knew } = request.body;
      if (!items.includes(item)) throw new AppError(404, 'No está en este aprendizaje.');
      const day = localDay(request.body.day);
      await transaction(db, async (tx) => {
        const { rows } = await tx.query(
          'SELECT step, due::text, graded::text FROM item_reviews WHERE learning_id = $1 AND item = $2 FOR UPDATE',
          [learning, item],
        );
        const before = rows[0] as { step: number; due: string; graded: string } | undefined;
        // As with words: only the first answer of the day counts, and knowing it early does not move it on.
        if (before && (before.graded >= day || (knew && before.due > day))) return;
        const step = !knew || !before ? 0 : Math.min(before.step + 1, INTERVALS.length - 1);
        await tx.query(
          `INSERT INTO item_reviews (learning_id, item, step, due, graded, first, lapsed)
           VALUES ($1, $2, $3, $4::date + $5::int, $4, $4, $6)
           ON CONFLICT (learning_id, item) DO UPDATE SET step = excluded.step, due = excluded.due, graded = excluded.graded,
             lapsed = excluded.lapsed`,
          [learning, item, step, day, knew ? INTERVALS[step] : 1, !knew],
        );
      });
      await practised(db, request.userId, day, 1);
      reply.code(204);
    },
  );
}
