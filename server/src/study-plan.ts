// The study guide of an aprendizaje or of a group: what is planned on each day. The web draws it and works out how long each
// bar takes; here it is only kept, whole, and checked against what the aprendizaje or the group has. In a group only whoever made it changes
// it, and each person has their own progress.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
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

/** Whose guide it is, for one person: what it has, as «kind item», in which language, and who may change it. */
interface Owner {
  column: 'course_id' | 'group_id';
  id: string;
  has: Set<string>;
  language: string;
  mine: boolean;
}

/** Reads the guides and what has been done of them, for the routes and for the reminder. */
export function guideReader(db: Db) {
  async function course(userId: string, id: string): Promise<Owner> {
    if (UUID.test(id)) {
      const { rows } = await db.query(
        `SELECT CASE WHEN l.base_language = u.base_language THEN l.target_language ELSE l.base_language END AS language,
           array(SELECT 'book ' || book_id FROM course_books WHERE course_id = c.id
             UNION ALL SELECT 'activity ' || activity_id FROM course_activities WHERE course_id = c.id
             UNION ALL SELECT 'card ' || card FROM course_cards WHERE course_id = c.id) AS items
         FROM courses c JOIN users u ON u.id = c.user_id JOIN learnings l ON l.id = c.learning_id WHERE c.id = $1 AND c.user_id = $2`,
        [id, userId],
      );
      if (rows[0]) return { column: 'course_id', id, has: new Set(rows[0].items as string[]), language: rows[0].language, mine: true };
    }
    throw new AppError(404, 'No encontramos ese aprendizaje.');
  }

  async function group(userId: string, id: string): Promise<Owner> {
    if (UUID.test(id)) {
      const { rows } = await db.query(
        `SELECT g.language, g.owner_id = $2 AS mine,
           array(SELECT CASE WHEN i.book_id IS NULL THEN 'activity ' || i.activity_id ELSE 'book ' || i.book_id END
             FROM group_items i JOIN users a ON a.id = i.added_by
             WHERE i.group_id = g.id AND (a.blocked_at IS NULL OR a.id = $2)) AS items
         FROM groups g JOIN group_members m ON m.group_id = g.id AND m.user_id = $2 WHERE g.id = $1`,
        [id, userId],
      );
      if (rows[0]) return { column: 'group_id', id, has: new Set(rows[0].items as string[]), language: rows[0].language, mine: rows[0].mine };
    }
    throw new AppError(404, 'No encontramos ese grupo.');
  }

  /** What was taken out of the aprendizaje or the group is left out of its guide. */
  async function read({ column, id, has }: Owner): Promise<Plan | null> {
    const { rows: plans } = await db.query(`SELECT id, starts::text, ends::text FROM study_plans WHERE ${column} = $1`, [id]);
    const plan = plans[0];
    if (!plan) return null;
    const { rows } = await db.query(
      `SELECT day::text, minute, kind, item, from_percent AS "from", to_percent AS "to"
       FROM study_tasks WHERE plan_id = $1 ORDER BY day, minute, id`,
      [plan.id],
    );
    return { starts: plan.starts, ends: plan.ends, tasks: (rows as Task[]).filter((task) => has.has(`${task.kind} ${task.item}`)) };
  }

  /** What a person has practised, from the day the guide starts, of what is planned in it. */
  async function worked(userId: string, language: string, plan: Plan, today: string, dayOf: (date: Date) => string) {
    const of = (kind: Task['kind']) => [...new Set(plan.tasks.filter((task) => task.kind === kind).map((task) => task.item))];
    // A list or a situation is done page by page, repeating it or only listening, in either direction: each page is
    // its share of it.
    const { rows: pages } = await db.query(
      `SELECT 'book' AS kind, b.id::text AS item, x.date,
         100.0 * least(b.phrases_per_page, n.total - (x.page - 1) * b.phrases_per_page) / n.total AS amount
       FROM (SELECT book_id, page, finished_at AS date FROM practice_runs WHERE user_id = $1 AND $3 IN (learn, speak) AND completed
             UNION ALL SELECT book_id, page, listened_at FROM page_listens WHERE user_id = $1 AND $3 IN (learn, speak)) x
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

  return { course, group, find: { courses: course, groups: group }, read, worked };
}

export function studyPlanRoutes(app: FastifyInstance, db: Db) {
  const { course, group, read, worked } = guideReader(db);

  const owned = (owner: Owner) => {
    if (!owner.mine) throw new AppError(403, 'Solo quien creó el grupo puede hacerlo.');
    return owner;
  };

  /** The guides of a person, for «Hoy te toca»: of their aprendizajes and of their groups. */
  app.get('/api/plans', async (request) => {
    const { rows } = await db.query(
      `SELECT 'courses' AS of, c.id, c.title, c.created_at AS made FROM courses c JOIN study_plans s ON s.course_id = c.id WHERE c.user_id = $1
       UNION ALL SELECT 'groups', g.id, g.name, g.created_at FROM groups g
         JOIN group_members m ON m.group_id = g.id AND m.user_id = $1 JOIN study_plans s ON s.group_id = g.id
       ORDER BY of, made`,
      [request.userId],
    );
    return { plans: rows.map(({ of, id, title }) => ({ of: of as 'courses' | 'groups', id: id as string, title: title as string })) };
  });

  type Find = typeof course;
  type Asked = FastifyRequest<{ Params: { id: string } }>;
  type Looked = FastifyRequest<{ Params: { id: string }; Querystring: { day?: string; zone?: string } }>;
  const progressSchema = {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { day: daySchema, zone: { type: 'string', maxLength: 60 } } } },
  } as const;
  const saveSchema = { bodyLimit: 1024 * 1024, schema: { body: planSchema } } as const;

  const show = (find: Find) => async (request: Asked) => ({ plan: await read(await find(request.userId, request.params.id)) });

  const progress = (find: Find) => async (request: Looked) => {
    const owner = await find(request.userId, request.params.id);
    const plan = await read(owner);
    if (!plan) return { progress: null };
    const today = localDay(request.query.day);
    const work = await worked(request.userId, owner.language, plan, today, dayFormat(request.query.zone ?? 'UTC'));
    return { progress: { today, starts: plan.starts, ends: plan.ends, tasks: track(plan.tasks, work, today) } };
  };

  const save = (find: Find) => async (request: FastifyRequest<{ Params: { id: string }; Body: Plan }>) => {
    const owner = owned(await find(request.userId, request.params.id));
    const { starts, ends, tasks } = request.body;
    if (owner.column === 'group_id' && !owner.has.size) throw new AppError(400, 'Un grupo sin nada compartido no puede tener guía. Comparte algo primero.');
    if (!real(starts) || !real(ends) || !tasks.every(({ day }) => real(day))) throw new AppError(400, 'Alguna fecha no existe.');
    if (ends < starts) throw new AppError(400, 'La fecha final no puede ser anterior a la de comienzo.');
    if ((Date.parse(ends) - Date.parse(starts)) / DAY >= MAX_DAYS) throw new AppError(400, 'Una guía puede durar dos años como mucho.');
    if (tasks.some(({ day }) => day < starts || day > ends)) throw new AppError(400, 'Hay barras fuera de las fechas de la guía.');
    if (tasks.some(({ from, to }) => from >= to)) throw new AppError(400, 'Cada barra tiene que hacer alguna parte.');
    if (!tasks.every(({ kind, item }) => owner.has.has(`${kind} ${item}`))) throw new AppError(400, 'Algo de la guía ya no está. Vuelve a abrirla.');
    await transaction(db, async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO study_plans (${owner.column}, starts, ends) VALUES ($1, $2, $3)
         ON CONFLICT (${owner.column}) DO UPDATE SET starts = excluded.starts, ends = excluded.ends RETURNING id`,
        [owner.id, starts, ends],
      );
      await tx.query('DELETE FROM study_tasks WHERE plan_id = $1', [rows[0].id]);
      await tx.query(
        `INSERT INTO study_tasks (plan_id, day, minute, kind, item, from_percent, to_percent)
         SELECT $1, t.day, t.minute, t.kind, t.item, t."from", t."to"
         FROM jsonb_to_recordset($2::jsonb) AS t(day date, minute int, kind text, item text, "from" int, "to" int)`,
        [rows[0].id, JSON.stringify(tasks)],
      );
    });
    return { plan: await read(owner) };
  };

  const remove = (find: Find) => async (request: Asked, reply: FastifyReply) => {
    const owner = owned(await find(request.userId, request.params.id));
    await db.query(`DELETE FROM study_plans WHERE ${owner.column} = $1`, [owner.id]);
    return reply.code(204).send();
  };

  app.get('/api/courses/:id/plan', show(course));
  app.get('/api/courses/:id/plan/progress', progressSchema, progress(course));
  app.put('/api/courses/:id/plan', saveSchema, save(course));
  app.delete('/api/courses/:id/plan', remove(course));
  app.get('/api/groups/:id/plan', show(group));
  app.get('/api/groups/:id/plan/progress', progressSchema, progress(group));
  app.put('/api/groups/:id/plan', saveSchema, save(group));
  app.delete('/api/groups/:id/plan', remove(group));
}
