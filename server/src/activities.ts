// «Actividades»: sets of exercises that a person imports from a JSON file, changes and does.
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { clips, heardAs, mark } from './activity-marking.js';
import { activityListing } from './activity-market.js';
import { activityTime, exerciseTime } from './activity-time.js';
import {
  MAX_ACTIVITY_BYTES, MAX_EXERCISES, isObject, isType, parseActivity, parseExercises, readDetails, readExercise,
  type ActivityDetails, type Exercise, type Kept,
} from './activity-format.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { guides, type Target } from './grammar.js';
import { limiter } from './limits.js';
import type { PhraseFilter } from './phrase-filter.js';
import { needQuota, oneAtATime } from './quota.js';
import type { Recognizer } from './recognizer.js';
import { compare } from './scoring.js';
import type { Speech } from './speech.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const MAX_ACTIVITIES = 200;
/** Escaped inside another JSON, a file can take twice as much. */
const BODY_LIMIT = 2 * MAX_ACTIVITY_BYTES + 1024;
const MAX_VOICE_BYTES = 2 * 1024 * 1024;

type Row = ActivityDetails & { id: string; exercises: Kept[]; ready: string | null; copied: boolean };
type Unkept = { exercise: Exercise } | { problem: string; raw: Record<string, unknown> };
type OfExercise = { Params: { id: string; exercise: string } };

const contentBody = { body: { type: 'object', required: ['content'], additionalProperties: false, properties: { content: { type: 'string' } } } } as const;
const keep = (exercise: Unkept): Kept => ({ id: randomBytes(6).toString('hex'), ...exercise });
export const fileOf = (kept: Unkept) => ('exercise' in kept ? kept.exercise : kept.raw);

/** What lists show of an exercise, also when it is not right. */
function outline(kept: Unkept, index: number) {
  const data = fileOf(kept) as Record<string, unknown>;
  const title = typeof data['title'] === 'string' ? data['title'].trim().slice(0, 200) : '';
  return {
    type: isType(data['type']) ? data['type'] : null,
    title: title || `Ejercicio ${index + 1}`,
    problem: 'problem' in kept ? kept.problem : null,
    /** About how long it takes. */
    seconds: 'exercise' in kept ? exerciseTime(kept.exercise) : 0,
  };
}

// The ready-made ones: fixed content in server/content/activities, the same for everybody. A person adds a
// copy to their own and does with it what they like.
const folder = new URL('../content/activities/', import.meta.url);
const readyMade = new Map(
  readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .map((name) => [name.replace(/\.json$/, ''), parseActivity(readFileSync(new URL(name, folder), 'utf8'))] as const)
    .sort(([a, one], [b, other]) => one.details.level.localeCompare(other.details.level) || a.localeCompare(b)),
);
/** One exercise of each type, to show how they are written. */
export const exampleExercises = () => {
  const found = new Map<string, Exercise>();
  for (const { exercises } of readyMade.values()) {
    for (const kept of exercises) if ('exercise' in kept && !found.has(kept.exercise.type)) found.set(kept.exercise.type, kept.exercise);
  }
  return [...found.values()];
};
/** Their explanations are only in Spanish. */
const READY_LANGUAGE = 'es';

/** Every text of an exercise, to look for words that are not allowed. */
export function textsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(textsOf);
  return isObject(value) ? Object.entries(value).flatMap(([key, inside]) => [key, ...textsOf(inside)]) : [];
}

export function activityRoutes(app: FastifyInstance, db: Db, { speech, recognizer, filter }: { speech: Speech; recognizer: Recognizer; filter: PhraseFilter }) {
  const SELECT = 'SELECT id, title, subtitle, description, level, language, color, exercises, ready, copied FROM activities';

  const imports = limiter(30, 60, 'Has importado muchos ficheros seguidos. Espera un rato y vuelve a intentarlo.');

  async function own(userId: string, id: string, tx: Db | Tx = db, lock = ''): Promise<Row> {
    if (UUID.test(id)) {
      const { rows } = await tx.query(`${SELECT} WHERE id = $1 AND user_id = $2 ${lock}`, [id, userId]);
      if (rows[0]) return rows[0] as Row;
    }
    throw new AppError(404, 'No encontramos esa actividad.');
  }

  /** What comes from the market can be done and taken out of the Biblioteca, not changed. */
  function changeable({ ready, copied }: Row) {
    if (ready || copied) throw new AppError(403, 'Las actividades del market no se pueden cambiar.');
  }

  /** One's own, or one somebody has put in a group of theirs: that one can be done but nothing else. */
  async function usable(userId: string, id: string): Promise<Row & { sharedBy: string | null }> {
    if (UUID.test(id)) {
      const { rows } = await db.query(
        `SELECT a.id, a.title, a.subtitle, a.description, a.level, a.language, a.color, a.exercises, a.ready, a.copied,
           CASE WHEN a.user_id <> $2 THEN coalesce(u.public_name, 'Sin nick') END AS "sharedBy"
         FROM activities a JOIN users u ON u.id = a.user_id
         WHERE a.id = $1 AND (a.user_id = $2 OR shared_activity($2, a.id))`,
        [id, userId],
      );
      if (rows[0]) return rows[0];
    }
    throw new AppError(404, 'No encontramos esa actividad.');
  }

  function find(activity: Row, id: string) {
    const kept = activity.exercises.find((one) => one.id === id);
    if (!kept) throw new AppError(404, 'No encontramos ese ejercicio.');
    return kept;
  }
  /** An exercise that can be done. */
  async function ready(userId: string, params: OfExercise['Params']) {
    const activity = await usable(userId, params.id);
    const kept = find(activity, params.exercise);
    if ('problem' in kept) throw new AppError(400, 'Antes hay que arreglar este ejercicio.');
    return { activity, exercise: kept.exercise };
  }

  /** Changes the exercises, one change at a time so that none is lost. */
  const change = (userId: string, id: string, work: (activity: Row, tx: Tx) => Kept[] | Promise<Kept[]>) =>
    transaction(db, async (tx) => {
      const activity = await own(userId, id, tx, 'FOR UPDATE');
      changeable(activity);
      const exercises = await work(activity, tx);
      await tx.query('UPDATE activities SET exercises = $2 WHERE id = $1', [id, JSON.stringify(exercises)]);
    });

  const checkWords = (language: string, details: object | null, exercises: Unkept[]) =>
    filter.checkText([language, 'es'], ...(details ? [textsOf(Object.values(details)).join('\n')] : []), ...exercises.map((one) => textsOf(fileOf(one)).join('\n')));

  /** Keeps a new activity; `ready` is the ready-made one it is a copy of. */
  async function add(userId: string, details: ActivityDetails, exercises: Unkept[], ready: string | null = null): Promise<string> {
    const { title, subtitle, description, level, language, color } = details;
    return transaction(db, async (tx) => {
      // One of the ready-made ones is added from the market, not created.
      if (ready === null) await needQuota(tx, userId, 'activities');
      else await oneAtATime(tx, userId);
      const { rows: [count] } = await tx.query('SELECT count(*)::int AS total FROM activities WHERE user_id = $1', [userId]);
      if (count.total >= MAX_ACTIVITIES) throw new AppError(400, `Puedes tener ${MAX_ACTIVITIES} actividades como mucho. Borra alguna para crear otra.`);
      const { rows } = await tx.query(
        `INSERT INTO activities (user_id, title, subtitle, description, level, language, color, exercises, ready)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (user_id, ready) DO NOTHING RETURNING id`,
        [userId, title, subtitle, description, level, language, color, JSON.stringify(exercises.map(keep)), ready],
      );
      if (!rows[0]) throw new AppError(409, 'Ya tienes esta actividad.');
      return rows[0].id as string;
    });
  }

  async function view(activity: Row & { sharedBy?: string | null }, userId: string) {
    const { rows } = await db.query('SELECT exercise, good, total FROM activity_marks WHERE activity_id = $1 AND user_id = $2', [activity.id, userId]);
    const marks = new Map(rows.map(({ exercise, good, total }) => [exercise as string, { good: good as number, total: total as number }]));
    const { ready, copied, sharedBy = null, ...kept } = activity;
    return {
      ...kept,
      fromMarket: !!ready || copied || sharedBy !== null,
      sharedBy,
      // What another person wrote is theirs: it is not downloaded.
      downloadable: !copied && sharedBy === null,
      listing: sharedBy === null ? await activityListing(db, activity.id) : null,
      exercises: activity.exercises.map((kept, index) => ({
        id: kept.id,
        ...outline(kept, index),
        content: fileOf(kept),
        clips: 'exercise' in kept ? clips(kept.exercise) : [],
        guide: 'exercise' in kept && kept.exercise.grammar ? (guides[activity.language as Target]?.topics.get(kept.exercise.grammar)?.title ?? null) : null,
        mark: marks.get(kept.id) ?? null,
      })),
    };
  }

  app.get('/api/activities', async (request) => {
    const { rows } = await db.query(
      `SELECT a.id, a.title, a.subtitle, a.level, a.language, a.color, a.exercises, (a.ready IS NOT NULL OR a.copied) AS "fromMarket", a.copied,
         EXISTS (SELECT 1 FROM market_activities m WHERE m.activity_id = a.id AND m.published AND NOT m.removed) AS published,
         coalesce((SELECT jsonb_object_agg(m.exercise, jsonb_build_array(m.good, m.total)) FROM activity_marks m WHERE m.activity_id = a.id AND m.user_id = a.user_id), '{}') AS marks
       FROM activities a WHERE a.user_id = $1 ORDER BY a.created_at DESC, a.id`,
      [request.userId],
    );
    return rows.map(({ exercises, marks, ...activity }: Row & { marks: Record<string, [number, number]> }) => {
      const able = exercises.filter((one) => 'exercise' in one);
      const done = able.flatMap(({ id }) => (marks[id] ? [marks[id]] : []));
      return {
        ...activity,
        types: [...new Set(exercises.map((one, index) => outline(one, index).type).filter(Boolean))],
        ready: able.length,
        problems: exercises.length - able.length,
        seconds: activityTime(exercises),
        done: done.length,
        good: done.reduce((sum, [good]) => sum + good, 0),
        total: done.reduce((sum, [, total]) => sum + total, 0),
      };
    });
  });

  // Says what is in a file, without keeping anything.
  app.post<{ Body: { content: string } }>('/api/activities/read', { bodyLimit: BODY_LIMIT, schema: contentBody }, async (request) => {
    const { details, exercises } = parseActivity(request.body.content);
    return { ...details, exercises: exercises.map(outline) };
  });

  app.post<{ Body: { content: string } }>('/api/activities', { bodyLimit: BODY_LIMIT, schema: contentBody }, async (request, reply) => {
    const { details, exercises } = parseActivity(request.body.content);
    imports.use(request.userId);
    await checkWords(details.language, details, exercises);
    return reply.code(201).send({ id: await add(request.userId, details, exercises) });
  });

  // The ready-made ones, which are the market of activities; «added» is whether the person has it.
  app.get('/api/activities/ready', async (request) => {
    const { rows: [person] } = await db.query(
      `SELECT base_language AS base, ARRAY(SELECT ready FROM activities WHERE user_id = $1 AND ready IS NOT NULL) AS added
       FROM users WHERE id = $1`,
      [request.userId],
    );
    if (person.base !== READY_LANGUAGE) return [];
    return [...readyMade].map(([name, { details, exercises }]) => ({
      name, ...details, exercises: exercises.map(outline), added: person.added.includes(name),
    }));
  });

  app.post<{ Params: { name: string } }>('/api/activities/ready/:name', async (request, reply) => {
    const { name } = request.params;
    const found = readyMade.get(name);
    if (!found) throw new AppError(404, 'No encontramos esa actividad.');
    return reply.code(201).send({ id: await add(request.userId, found.details, found.exercises, name) });
  });

  app.get<{ Params: { id: string } }>('/api/activities/:id', async (request) => view(await usable(request.userId, request.params.id), request.userId));

  app.get<{ Params: { id: string } }>('/api/activities/:id/export', async (request, reply) => {
    const { id: _, ready: __, copied, exercises, ...details } = await own(request.userId, request.params.id);
    if (copied) throw new AppError(403, 'Las actividades que otros han publicado no se pueden bajar: son de quien las hizo.');
    const name = details.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'actividad';
    reply
      .header('content-disposition', `attachment; filename="actividad.json"; filename*=UTF-8''${encodeURIComponent(name)}.json`)
      .type('application/json; charset=utf-8');
    return JSON.stringify({ formatVersion: 1, kind: 'actividad', ...details, exercises: exercises.map(fileOf) }, null, 2);
  });

  app.put<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/api/activities/:id',
    { schema: { body: { type: 'object' } } },
    async (request) => {
      const activity = await own(request.userId, request.params.id);
      changeable(activity);
      const { language } = activity;
      const details = readDetails(request.body);
      await checkWords(language, details, []);
      await db.query('UPDATE activities SET title = $2, subtitle = $3, description = $4, level = $5, color = $6 WHERE id = $1', [
        request.params.id, details.title, details.subtitle, details.description, details.level, details.color,
      ]);
      return view(await own(request.userId, request.params.id), request.userId);
    },
  );

  app.delete<{ Params: { id: string } }>('/api/activities/:id', async (request, reply) => {
    await own(request.userId, request.params.id);
    await db.query('DELETE FROM activities WHERE id = $1', [request.params.id]);
    return reply.code(204).send();
  });

  // Starts it again.
  app.delete<{ Params: { id: string } }>('/api/activities/:id/marks', async (request, reply) => {
    await usable(request.userId, request.params.id);
    await db.query('DELETE FROM activity_marks WHERE activity_id = $1 AND user_id = $2', [request.params.id, request.userId]);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string }; Body: { content: string } }>('/api/activities/:id/exercises', { bodyLimit: BODY_LIMIT, schema: contentBody }, async (request) => {
    const { language } = await own(request.userId, request.params.id);
    const added = parseExercises(request.body.content, language);
    imports.use(request.userId);
    await checkWords(language, null, added);
    await change(request.userId, request.params.id, ({ exercises }) => {
      if (exercises.length + added.length > MAX_EXERCISES) throw new AppError(400, `Una actividad puede tener ${MAX_EXERCISES} ejercicios como mucho.`);
      return [...exercises, ...added.map(keep)];
    });
    return view(await own(request.userId, request.params.id), request.userId);
  });

  app.put<{ Params: { id: string }; Body: { ids: string[] } }>(
    '/api/activities/:id/order',
    {
      schema: {
        body: {
          type: 'object', required: ['ids'], additionalProperties: false,
          properties: { ids: { type: 'array', maxItems: MAX_EXERCISES, items: { type: 'string', maxLength: 64 } } },
        },
      },
    },
    async (request) => {
      const { ids } = request.body;
      await change(request.userId, request.params.id, ({ exercises }) => {
        const ordered = ids.map((id) => exercises.find((one) => one.id === id));
        if (new Set(ids).size !== exercises.length || ordered.length !== exercises.length || ordered.includes(undefined)) {
          throw new AppError(409, 'Los ejercicios han cambiado mientras tanto. Vuelve a abrir la actividad.');
        }
        return ordered as Kept[];
      });
      return view(await own(request.userId, request.params.id), request.userId);
    },
  );

  // Says whether an exercise being written is right, to show how it looks.
  app.post<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/api/activities/:id/try',
    { schema: { body: { type: 'object' } } },
    async (request) => readExercise(request.body, (await own(request.userId, request.params.id)).language),
  );

  app.put<OfExercise & { Body: Record<string, unknown> }>(
    '/api/activities/:id/exercises/:exercise',
    { schema: { body: { type: 'object' } } },
    async (request) => {
      const activity = await own(request.userId, request.params.id);
      find(activity, request.params.exercise);
      const read = readExercise(request.body, activity.language);
      if ('problem' in read) throw new AppError(400, `Todavía no está bien: ${read.problem}`);
      await checkWords(activity.language, null, [read]);
      await change(request.userId, request.params.id, async (current, tx) => {
        const before = find(current, request.params.exercise);
        // Its mark was for what it said before.
        if (JSON.stringify(fileOf(before)) !== JSON.stringify(read.exercise)) {
          await tx.query('DELETE FROM activity_marks WHERE activity_id = $1 AND exercise = $2', [current.id, before.id]);
        }
        return current.exercises.map((one) => (one.id === before.id ? { id: one.id, ...read } : one));
      });
      return view(await own(request.userId, request.params.id), request.userId);
    },
  );

  app.delete<OfExercise>('/api/activities/:id/exercises/:exercise', async (request) => {
    await change(request.userId, request.params.id, async (activity, tx) => {
      const gone = find(activity, request.params.exercise);
      if (activity.exercises.length === 1) throw new AppError(400, 'Es el único ejercicio. Si ya no quieres la actividad, bórrala entera.');
      await tx.query('DELETE FROM activity_marks WHERE activity_id = $1 AND exercise = $2', [activity.id, gone.id]);
      return activity.exercises.filter((one) => one !== gone);
    });
    return view(await own(request.userId, request.params.id), request.userId);
  });

  app.post<OfExercise & { Body: { answers: string[] } }>(
    '/api/activities/:id/exercises/:exercise/check',
    {
      schema: {
        body: {
          type: 'object', required: ['answers'], additionalProperties: false,
          properties: { answers: { type: 'array', maxItems: 1000, items: { type: 'string', maxLength: 1000 } } },
        },
      },
    },
    async (request) => {
      const { activity, exercise } = await ready(request.userId, request.params);
      const marked = mark(exercise, request.body.answers, activity.language);
      const good = marked.filter(({ ok }) => ok).length;
      const able = activity.exercises.flatMap((one) => ('exercise' in one ? [one.id] : []));
      await transaction(db, async (tx) => {
        // Two answers at once must not both miss that the last one is in.
        await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${request.userId} ${activity.id}`]);
        await tx.query(
          `INSERT INTO activity_marks (activity_id, exercise, good, total, user_id) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (activity_id, user_id, exercise) DO UPDATE SET good = excluded.good, total = excluded.total, counted = false`,
          [activity.id, request.params.exercise, good, marked.length, request.userId],
        );
        const { rows } = await tx.query(
          'SELECT count(*)::int AS n FROM activity_marks WHERE activity_id = $1 AND user_id = $2 AND NOT counted AND exercise = ANY($3::text[])',
          [activity.id, request.userId, able],
        );
        // Every exercise answered since the last time: it has been gone through once more.
        if (rows[0].n < able.length) return;
        await tx.query('INSERT INTO activity_passes (activity_id, user_id) VALUES ($1, $2)', [activity.id, request.userId]);
        await tx.query('UPDATE activity_marks SET counted = true WHERE activity_id = $1 AND user_id = $2', [activity.id, request.userId]);
      });
      return { good, total: marked.length, items: marked };
    },
  );

  app.get<{ Params: { id: string; exercise: string; clip: number } }>(
    '/api/activities/:id/exercises/:exercise/audio/:clip',
    { schema: { params: { type: 'object', properties: { clip: { type: 'integer', minimum: 0 } } } } },
    async (request, reply) => {
      const { activity, exercise } = await ready(request.userId, request.params);
      const text = clips(exercise)[request.params.clip];
      if (!text) throw new AppError(404, 'No encontramos esa frase.');
      const audio = await speech.say(activity.language, text);
      reply.type('audio/wav');
      return audio;
    },
  );

  // Passes a recording to text; nothing of it is kept. With «item» it is an answer to that part of the
  // exercise, and with «clip» a sentence repeated aloud, which gets a mark.
  app.post<OfExercise & { Querystring: { item?: number; clip?: number }; Body: Buffer }>(
    '/api/activities/:id/exercises/:exercise/voice',
    {
      bodyLimit: MAX_VOICE_BYTES,
      schema: { querystring: { type: 'object', properties: { item: { type: 'integer', minimum: 0 }, clip: { type: 'integer', minimum: 0 } } } },
    },
    async (request) => {
      if (!Buffer.isBuffer(request.body)) throw new AppError(400, 'No ha llegado ninguna grabación.');
      const { activity, exercise } = await ready(request.userId, request.params);
      const { item, clip } = request.query;
      const wanted = clip === undefined ? undefined : clips(exercise)[clip];
      const heard = (await recognizer.transcribe(activity.language, request.body)).trim().slice(0, 1000);
      return {
        heard,
        answer: item === undefined ? null : heardAs(exercise, item, heard, activity.language),
        repeated: wanted ? compare(wanted, heard, activity.language) : null,
      };
    },
  );
}
