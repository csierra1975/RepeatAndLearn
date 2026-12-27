// Time studied, for «Mi progreso». The browser counts it while the person is studying and sends it in small
// amounts; reading it adds what else is known of each day.
import type { FastifyInstance } from 'fastify';
import type { Db } from './db.js';
import { dayFormat, localDay } from './practice.js';

export const STUDY_KINDS = [
  'hablar', 'escuchar', 'oido', 'variaciones', 'conversacion', 'repaso', 'cuaderno', 'gramatica', 'fichas', 'tarjetas', 'actividades',
] as const;

const DAY = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', format: 'date' };
const UUID = '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';

interface Entry {
  kind: (typeof STUDY_KINDS)[number];
  item: string;
  seconds: number;
}

export function studyTimeRoutes(app: FastifyInstance, db: Db) {
  app.post<{ Body: { day: string; entries: Entry[] } }>(
    '/api/study-time',
    {
      schema: {
        body: {
          type: 'object',
          required: ['day', 'entries'],
          additionalProperties: false,
          properties: {
            day: DAY,
            entries: {
              type: 'array',
              maxItems: 50,
              items: {
                type: 'object',
                required: ['kind', 'item', 'seconds'],
                additionalProperties: false,
                properties: {
                  kind: { type: 'string', enum: [...STUDY_KINDS] },
                  item: { type: 'string', pattern: `^$|${UUID}` },
                  seconds: { type: 'integer', minimum: 1, maximum: 3600 },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const day = localDay(request.body.day);
      for (const { kind, item, seconds } of request.body.entries) {
        // It counts in the language of the activity, or in the one being practised.
        await db.query(
          `INSERT INTO study_time AS s (user_id, day, lang, kind, item, seconds)
           SELECT u.id, $2::date, coalesce(a.language, l.target_language, u.learn_language), $3::text, $4::text, $5::int
           FROM users u LEFT JOIN learnings l ON l.id = u.learning_id
           LEFT JOIN activities a ON $3::text = 'actividades' AND (a.user_id = u.id OR shared_activity(u.id, a.id)) AND a.id::text = $4::text
           WHERE u.id = $1
           ON CONFLICT (user_id, day, lang, kind, item) DO UPDATE SET seconds = least(86400, s.seconds + excluded.seconds)`,
          [request.userId, day, kind, item, seconds],
        );
      }
      reply.code(204);
    },
  );

  app.get<{ Querystring: { from: string; to: string; zone?: string; lang?: string } }>(
    '/api/study-time',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['from', 'to'],
          properties: { from: DAY, to: DAY, zone: { type: 'string', maxLength: 64 }, lang: { type: 'string', maxLength: 8 } },
        },
      },
    },
    async (request) => {
      const { from, to, lang = null, zone = 'UTC' } = request.query;
      dayFormat(zone); // Refuses a zone that does not exist.
      const user = request.userId;
      // Every day with something studied, ever: the streak and the record need them all. Days from before
      // the time was counted have none.
      const { rows: days } = await db.query(
        `SELECT day::text AS day, sum(seconds)::int AS seconds FROM (
           SELECT day, seconds FROM study_time WHERE user_id = $1 AND ($2::text IS NULL OR lang = $2)
           UNION ALL
           SELECT (at AT TIME ZONE $3)::date, 0 FROM (
             SELECT started_at AS at, speak, learn FROM practice_runs WHERE user_id = $1 AND finished_at IS NOT NULL
             UNION ALL SELECT listened_at, speak, learn FROM page_listens WHERE user_id = $1
             UNION ALL SELECT answered_at, speak, learn FROM ear_results WHERE user_id = $1
             UNION ALL SELECT answered_at, speak, learn FROM conversation_results WHERE user_id = $1
           ) done WHERE $2::text IS NULL OR $2 IN (speak, learn)
           UNION ALL
           SELECT p.day, 0 FROM practice_days p JOIN learnings l ON l.id = p.learning_id
           WHERE p.user_id = $1 AND ($2::text IS NULL OR l.target_language = $2)
         ) all_days GROUP BY 1 ORDER BY 1`,
        [user, lang, zone],
      );
      const { rows: entries } = await db.query(
        `SELECT s.day::text AS day, s.kind, s.item, sum(s.seconds)::int AS seconds, max(coalesce(b.title, a.title)) AS title,
           max(b.number) AS number
         FROM study_time s
         LEFT JOIN (
           SELECT id, title, (row_number() OVER (
             PARTITION BY copied, collection
             ORDER BY closed DESC, array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int AS number
           FROM books WHERE owner_id = $1
           UNION ALL SELECT id, title, (row_number() OVER (ORDER BY situation))::int FROM books WHERE owner_id IS NULL
           -- Those of a group keep the number their owner sees.
           UNION ALL SELECT id, title, number FROM (
             SELECT id, title, (row_number() OVER (
               PARTITION BY owner_id, copied, collection
               ORDER BY closed DESC, array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int AS number
             FROM books WHERE owner_id <> $1
           ) g WHERE shared_book($1, id)
         ) b ON s.kind <> 'actividades' AND b.id::text = s.item
         LEFT JOIN activities a ON s.kind = 'actividades' AND a.id::text = s.item AND (a.user_id = s.user_id OR shared_activity(s.user_id, a.id))
         WHERE s.user_id = $1 AND ($2::text IS NULL OR s.lang = $2) AND s.day BETWEEN $3 AND $4
         GROUP BY s.day, s.kind, s.item ORDER BY s.day, seconds DESC`,
        [user, lang, from, to],
      );
      const { rows: attempts } = await db.query(
        `SELECT (started_at AT TIME ZONE $3)::date::text AS day, coalesce(book_id::text, '') AS item,
           count(*)::int AS attempts, round(avg(score))::int AS score
         FROM practice_runs
         WHERE user_id = $1 AND finished_at IS NOT NULL AND score IS NOT NULL AND ($2::text IS NULL OR $2 IN (speak, learn))
           AND (started_at AT TIME ZONE $3)::date BETWEEN $4 AND $5
         GROUP BY 1, 2`,
        [user, lang, zone, from, to],
      );
      const { rows: practised } = await db.query(
        `SELECT p.day::text AS day, sum(p.count)::int AS count FROM practice_days p JOIN learnings l ON l.id = p.learning_id
         WHERE p.user_id = $1 AND ($2::text IS NULL OR l.target_language = $2) AND p.day BETWEEN $3 AND $4 GROUP BY 1`,
        [user, lang, from, to],
      );
      const { rows: languages } = await db.query(
        `SELECT lang FROM study_time WHERE user_id = $1
         UNION SELECT target_language FROM learnings WHERE user_id = $1 ORDER BY 1`,
        [user],
      );
      return { languages: languages.map((row) => row.lang as string), days, entries, attempts, practised };
    },
  );
}
