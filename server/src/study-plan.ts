// The study guide of an aprendizaje: what is planned on each day. The web draws it and works out how long each
// bar takes; here it is only kept, whole, and checked against what the aprendizaje has.
import type { FastifyInstance } from 'fastify';
import { transaction, type Db } from './db.js';
import { AppError } from './errors.js';
import { daySchema } from './practice.js';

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
