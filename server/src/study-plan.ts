// The study guide of an aprendizaje: what is planned on each day. The web draws it and works out how long each
// bar takes; here it is only kept, whole, and checked against what the aprendizaje has.
import type { FastifyInstance } from 'fastify';
import { transaction, type Db } from './db.js';
import { AppError } from './errors.js';
import { dayFormat, daySchema, localDay } from './practice.js';
import { track, type Work } from './study-track.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** The hours of the calendar, in minutes since midnight. */
const FIRST_MINUTE = 8 * 60;
const LAST_MINUTE = 20 * 60;
const MAX_TASKS = 3000;
const MAX_DAYS = 2 * 366;
const DAY = 86_400_000;

interface Task {
  day: string;
  minute: number;
  kind: 'book' | 'activity' | 'card';
  item: string;
  from: number;
  to: number;
}
interface Plan {
  starts: string;
  ends: string;
  tasks: Task[];
}

const percent = { type: 'integer', minimum: 0, maximum: 100 } as const;
const planSchema = {
  type: 'object',
  required: ['starts', 'ends', 'tasks'],
  additionalProperties: false,
  properties: {
    starts: daySchema,
    ends: daySchema,
    tasks: {
      type: 'array',
      maxItems: MAX_TASKS,
      items: {
        type: 'object',
        required: ['day', 'minute', 'kind', 'item', 'from', 'to'],
        additionalProperties: false,
        properties: {
          day: daySchema,
          minute: { type: 'integer', minimum: FIRST_MINUTE, maximum: LAST_MINUTE - 1 },
          kind: { type: 'string', enum: ['book', 'activity', 'card'] },
          item: { type: 'string', maxLength: 80 },
          from: percent,
          to: percent,
        },
      },
    },
  },
} as const;

/** Whether it is a day of the calendar: «2027-02-30» is not. */
const real = (day: string) => new Date(`${day}T00:00:00Z`).toJSON()?.startsWith(day) === true;

export function studyPlanRoutes(app: FastifyInstance, db: Db) {
  /** What the aprendizaje has, as «kind item»: only that can be planned. */
  async function contents(userId: string, courseId: string) {
    if (UUID.test(courseId)) {
      const { rows } = await db.query(
        `SELECT array(SELECT 'book ' || book_id FROM course_books WHERE course_id = c.id
             UNION ALL SELECT 'activity ' || activity_id FROM course_activities WHERE course_id = c.id
             UNION ALL SELECT 'card ' || card FROM course_cards WHERE course_id = c.id) AS items
         FROM courses c WHERE c.id = $1 AND c.user_id = $2`,
        [courseId, userId],
      );
      if (rows[0]) return new Set(rows[0].items as string[]);
    }
    throw new AppError(404, 'No encontramos ese aprendizaje.');
  }

  /** What was taken out of the aprendizaje is left out of its guide. */
  async function read(courseId: string, has: Set<string>): Promise<Plan | null> {
    const { rows: plans } = await db.query('SELECT id, starts::text, ends::text FROM study_plans WHERE course_id = $1', [courseId]);
    const plan = plans[0];
    if (!plan) return null;
    const { rows } = await db.query(
      `SELECT day::text, minute, kind, item, from_percent AS "from", to_percent AS "to"
       FROM study_tasks WHERE plan_id = $1 ORDER BY day, minute, id`,
      [plan.id],
    );
    return { starts: plan.starts, ends: plan.ends, tasks: (rows as Task[]).filter((task) => has.has(`${task.kind} ${task.item}`)) };
  }

  /** What has been practised, from the day the guide starts, of what an aprendizaje has. */
  async function worked(userId: string, courseId: string, plan: Plan, today: string, dayOf: (date: Date) => string) {
    const { rows: course } = await db.query(
      `SELECT CASE WHEN l.base_language = u.base_language THEN l.target_language ELSE l.base_language END AS language
       FROM courses c JOIN users u ON u.id = c.user_id JOIN learnings l ON l.id = c.learning_id WHERE c.id = $1`,
      [courseId],
    );
    const language = course[0].language as string;
    const of = (kind: Task['kind']) => [...new Set(plan.tasks.filter((task) => task.kind === kind).map((task) => task.item))];
    // A list or a situation is done page by page, repeating it or only listening: each page is its share of it.
    const { rows: pages } = await db.query(
      `SELECT 'book' AS kind, b.id::text AS item, x.date,
         100.0 * least(b.phrases_per_page, n.total - (x.page - 1) * b.phrases_per_page) / n.total AS amount
       FROM (SELECT book_id, page, finished_at AS date FROM practice_runs WHERE user_id = $1 AND learn = $3 AND completed
             UNION ALL SELECT book_id, page, listened_at FROM page_listens WHERE user_id = $1 AND learn = $3) x
       JOIN books b ON b.id = x.book_id
       CROSS JOIN LATERAL (SELECT count(*)::int AS total FROM phrases p
         JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $3 WHERE p.book_id = b.id) n
       WHERE b.id = ANY($2::uuid[]) AND n.total > (x.page - 1) * b.phrases_per_page`,
      [userId, of('book'), language],
    );
    const { rows: passes } = await db.query(
      `SELECT 'activity' AS kind, activity_id::text AS item, done_at AS date, 100 AS amount
       FROM activity_passes WHERE user_id = $1 AND activity_id = ANY($2::uuid[])
       UNION ALL SELECT 'card', card, done_at, 100 FROM card_passes WHERE user_id = $1 AND lang = $3 AND card = ANY($4::text[])`,
      [userId, of('activity'), language, of('card')],
    );
    return [...pages, ...passes]
      .map((row): Work => ({ kind: row.kind, item: row.item, amount: Number(row.amount), day: dayOf(row.date) }))
      .filter((work) => work.day >= plan.starts && work.day <= today);
  }

  /** The aprendizajes that have a guide, for «Hoy te toca». */
  app.get('/api/plans', async (request) => {
    const { rows } = await db.query(
      `SELECT c.id, c.title FROM courses c JOIN study_plans s ON s.course_id = c.id WHERE c.user_id = $1 ORDER BY c.created_at`,
      [request.userId],
    );
    return { courses: rows as { id: string; title: string }[] };
  });

  app.get<{ Params: { id: string }; Querystring: { day?: string; zone?: string } }>(
    '/api/courses/:id/plan/progress',
    { schema: { querystring: { type: 'object', additionalProperties: false, properties: { day: daySchema, zone: { type: 'string', maxLength: 60 } } } } },
    async (request) => {
      const plan = await read(request.params.id, await contents(request.userId, request.params.id));
      if (!plan) return { progress: null };
      const today = localDay(request.query.day);
      const work = await worked(request.userId, request.params.id, plan, today, dayFormat(request.query.zone ?? 'UTC'));
      return { progress: { today, starts: plan.starts, ends: plan.ends, tasks: track(plan.tasks, work, today) } };
    },
  );

  app.get<{ Params: { id: string } }>('/api/courses/:id/plan', async (request) => ({
    plan: await read(request.params.id, await contents(request.userId, request.params.id)),
  }));

  app.put<{ Params: { id: string }; Body: Plan }>('/api/courses/:id/plan', { bodyLimit: 1024 * 1024, schema: { body: planSchema } }, async (request) => {
    const has = await contents(request.userId, request.params.id);
    const { starts, ends, tasks } = request.body;
    if (!real(starts) || !real(ends) || !tasks.every(({ day }) => real(day))) throw new AppError(400, 'Alguna fecha no existe.');
    if (ends < starts) throw new AppError(400, 'La fecha final no puede ser anterior a la de comienzo.');
    if ((Date.parse(ends) - Date.parse(starts)) / DAY >= MAX_DAYS) throw new AppError(400, 'Una guía puede durar dos años como mucho.');
    if (tasks.some(({ day }) => day < starts || day > ends)) throw new AppError(400, 'Hay barras fuera de las fechas de la guía.');
    if (tasks.some(({ from, to }) => from >= to)) throw new AppError(400, 'Cada barra tiene que hacer alguna parte.');
    if (!tasks.every(({ kind, item }) => has.has(`${kind} ${item}`))) throw new AppError(400, 'Algo de la guía ya no está en el aprendizaje. Vuelve a abrirla.');
    await transaction(db, async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO study_plans (course_id, starts, ends) VALUES ($1, $2, $3)
         ON CONFLICT (course_id) DO UPDATE SET starts = excluded.starts, ends = excluded.ends RETURNING id`,
        [request.params.id, starts, ends],
      );
      await tx.query('DELETE FROM study_tasks WHERE plan_id = $1', [rows[0].id]);
      await tx.query(
        `INSERT INTO study_tasks (plan_id, day, minute, kind, item, from_percent, to_percent)
         SELECT $1, t.day, t.minute, t.kind, t.item, t."from", t."to"
         FROM jsonb_to_recordset($2::jsonb) AS t(day date, minute int, kind text, item text, "from" int, "to" int)`,
        [rows[0].id, JSON.stringify(tasks)],
      );
    });
    return { plan: await read(request.params.id, has) };
  });

  app.delete<{ Params: { id: string } }>('/api/courses/:id/plan', async (request, reply) => {
    await contents(request.userId, request.params.id);
    await db.query('DELETE FROM study_plans WHERE course_id = $1', [request.params.id]);
    return reply.code(204).send();
  });
}
