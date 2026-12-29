// How the people of a group are doing with what is shared in it. A «teaching» group tells whoever made it where
// each person is, and each of the others only their own; a «ranking» one tells everybody the points and the time
// of everybody. A normal group tells nothing. Only what is shared in the group is looked at, never the rest of
// what a person studies.
import type { FastifyInstance } from 'fastify';
import type { Kept } from './activity-format.js';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { dayFormat, daySchema, localDay } from './practice.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

interface Shared {
  id: number;
  bookId: string | null;
  activityId: string | null;
  exercises: Kept[] | null;
  /** Of a list: the phrases it has in the language of the group, and its pages. */
  phrases: number;
  perPage: number | null;
}

/** Where one person is with one shared thing. */
interface Reached {
  id: number;
  percent: number;
  /** Pages of a list, or exercises of an activity. */
  done: number;
  total: number;
  /** The mean mark, from 0 to 100, when there is one. */
  score: number | null;
}

/** What has been studied: a point for each phrase practised and each exercise of an activity gone through. */
interface Amount {
  points: number;
  seconds: number;
}

/** The Monday of the week of a day. */
export function monday(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export function groupProgressRoutes(app: FastifyInstance, db: Db) {
  app.get<{ Params: { id: string }; Querystring: { day?: string; zone?: string } }>(
    '/api/groups/:id/progress',
    { schema: { querystring: { type: 'object', additionalProperties: false, properties: { day: daySchema, zone: { type: 'string', maxLength: 60 } } } } },
    async (request) => {
      const { id } = request.params;
      const me = request.userId;
      const found = UUID.test(id) && (await db.query(
        `SELECT g.kind, g.language, g.owner_id = $2 AS mine FROM groups g
         JOIN group_members m ON m.group_id = g.id AND m.user_id = $2 WHERE g.id = $1`,
        [id, me],
      )).rows[0] as { kind: string; language: string; mine: boolean } | undefined;
      if (!found) throw new AppError(404, 'No encontramos ese grupo.');
      const { kind, language, mine } = found;
      if (kind === 'normal') throw new AppError(404, 'En un grupo normal nadie ve cómo van las demás personas.');
      const zone = request.query.zone ?? 'UTC';
      dayFormat(zone); // Refuses a zone that does not exist.
      const week = monday(localDay(request.query.day));
      const teaching = kind === 'teaching';

      // Who is told about: whoever teaches sees the class, each of the class only themselves, and a ranking has
      // everybody. A blocked account is not shown to others.
      const { rows: people } = await db.query(
        `SELECT u.id, coalesce(u.public_name, 'Sin nick') AS name, u.id = $2 AS me, u.id = g.owner_id AS owner
         FROM group_members m JOIN users u ON u.id = m.user_id JOIN groups g ON g.id = m.group_id
         WHERE m.group_id = $1 AND (u.blocked_at IS NULL OR u.id = $2)
           AND (g.kind = 'ranking' OR (u.id <> g.owner_id AND (g.owner_id = $2 OR u.id = $2)))
         ORDER BY m.joined_at, u.id`,
        [id, me],
      );
      const users = people.map((person) => person.id as string);

      const { rows: items } = await db.query(
        `SELECT i.id::int AS id, i.book_id AS "bookId", i.activity_id AS "activityId", a.exercises, b.phrases_per_page AS "perPage",
           (SELECT count(*)::int FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $3 WHERE p.book_id = b.id) AS phrases
         FROM group_items i JOIN users o ON o.id = i.added_by
         LEFT JOIN books b ON b.id = i.book_id LEFT JOIN activities a ON a.id = i.activity_id
         WHERE i.group_id = $1 AND (o.blocked_at IS NULL OR o.id = $2) ORDER BY i.added_at DESC, i.id DESC`,
        [id, me, language],
      );
      const shared = items as Shared[];
      const books = shared.flatMap((item) => item.bookId ?? []);
      const activities = shared.flatMap((item) => item.activityId ?? []);
      const exercisesOf = new Map(shared.flatMap((item) =>
        item.activityId ? [[item.activityId, (item.exercises ?? []).filter((one) => 'exercise' in one).map((one) => one.id)] as const] : []));

      const amounts = new Map(users.map((user) => [user, { week: { points: 0, seconds: 0 }, all: { points: 0, seconds: 0 } }]));
      const add = (user: string, day: string, what: keyof Amount, much: number) => {
        const amount = amounts.get(user)!;
        amount.all[what] += much;
        if (day >= week) amount.week[what] += much;
      };

      // What counts in the amounts is what has been done since the person joined.
      const since = 'JOIN group_members m ON m.group_id = $1 AND m.user_id = x.user_id';
      const { rows: points } = await db.query(
        `SELECT x.user_id AS "user", (x.date AT TIME ZONE $5)::date::text AS day,
           greatest(0, least(b.phrases_per_page, n.total - (x.page - 1) * b.phrases_per_page))::int AS points
         FROM (SELECT user_id, book_id, page, finished_at AS date FROM practice_runs WHERE completed AND $4 IN (learn, speak)
               UNION ALL SELECT user_id, book_id, page, listened_at FROM page_listens WHERE $4 IN (learn, speak)) x
         ${since} JOIN books b ON b.id = x.book_id
         CROSS JOIN LATERAL (SELECT count(*)::int AS total FROM phrases p
           JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $4 WHERE p.book_id = b.id) n
         WHERE x.user_id = ANY($2::uuid[]) AND x.book_id = ANY($3::uuid[]) AND x.date >= m.joined_at
         UNION ALL
         -- «Oído» and «Variaciones»: each phrase, once a day.
         SELECT user_id, day, count(*)::int FROM (
           SELECT DISTINCT x.user_id, (x.answered_at AT TIME ZONE $5)::date::text AS day, x.phrase_id, x.variant
           FROM ear_results x ${since}
           WHERE x.user_id = ANY($2::uuid[]) AND x.book_id = ANY($3::uuid[]) AND $4 IN (x.learn, x.speak) AND x.answered_at >= m.joined_at
         ) heard GROUP BY user_id, day`,
        [id, users, books, language, zone],
      );
      for (const row of points) add(row.user, row.day, 'points', row.points);

      const { rows: passes } = await db.query(
        `SELECT x.user_id AS "user", x.activity_id AS activity, (x.done_at AT TIME ZONE $4)::date::text AS day
         FROM activity_passes x ${since}
         WHERE x.user_id = ANY($2::uuid[]) AND x.activity_id = ANY($3::uuid[]) AND x.done_at >= m.joined_at`,
        [id, users, activities, zone],
      );
      for (const row of passes) add(row.user, row.day, 'points', exercisesOf.get(row.activity)!.length);

      const lastDay = new Map<string, string>();
      const { rows: times } = await db.query(
        `SELECT x.user_id AS "user", x.day::text AS day, sum(x.seconds)::int AS seconds FROM study_time x ${since}
         WHERE x.user_id = ANY($2::uuid[]) AND x.item = ANY($3::text[]) AND x.day >= (m.joined_at AT TIME ZONE $4)::date
         GROUP BY x.user_id, x.day ORDER BY x.day`,
        [id, users, [...books, ...activities], zone],
      );
      for (const row of times) {
        add(row.user, row.day, 'seconds', row.seconds);
        lastDay.set(row.user, row.day);
      }

      const told = people.map(({ id: user, name, me: isMe, owner }) => ({
        id: user as string, name: name as string, me: isMe as boolean, owner: owner as boolean, ...amounts.get(user)!,
      }));
      if (!teaching) return { kind, mine, people: told };

      // Whoever teaches is also told where each one is with each thing, however long ago it was done.
      const { rows: pages } = await db.query(
        `SELECT x.user_id AS "user", x.book_id AS book, count(DISTINCT x.page)::int AS done
         FROM (SELECT user_id, book_id, page FROM practice_runs WHERE completed AND $3 IN (learn, speak)
               UNION ALL SELECT user_id, book_id, page FROM page_listens WHERE $3 IN (learn, speak)) x
         JOIN books b ON b.id = x.book_id
         WHERE x.user_id = ANY($1::uuid[]) AND x.book_id = ANY($2::uuid[])
           AND (x.page - 1) * b.phrases_per_page < (SELECT count(*) FROM phrases p
             JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $3 WHERE p.book_id = b.id)
         GROUP BY x.user_id, x.book_id`,
        [users, books, language],
      );
      const { rows: scores } = await db.query(
        `SELECT user_id AS "user", book_id AS book, round(avg(score))::int AS score FROM practice_runs
         WHERE user_id = ANY($1::uuid[]) AND book_id = ANY($2::uuid[]) AND score IS NOT NULL AND $3 IN (learn, speak)
         GROUP BY user_id, book_id`,
        [users, books, language],
      );
      const { rows: marks } = await db.query(
        'SELECT user_id AS "user", activity_id AS activity, exercise, good, total FROM activity_marks WHERE user_id = ANY($1::uuid[]) AND activity_id = ANY($2::uuid[])',
        [users, activities],
      );
      const { rows: whole } = await db.query(
        'SELECT DISTINCT user_id AS "user", activity_id AS activity FROM activity_passes WHERE user_id = ANY($1::uuid[]) AND activity_id = ANY($2::uuid[])',
        [users, activities],
      );
      const { rows: rhythms } = await db.query(
        `SELECT DISTINCT ON (x.user_id) x.user_id AS "user", x.rhythm FROM practice_runs x ${since}
         WHERE x.user_id = ANY($2::uuid[]) AND x.book_id = ANY($3::uuid[]) AND x.started_at >= m.joined_at
         ORDER BY x.user_id, x.started_at DESC`,
        [id, users, books],
      );

      const of = (user: string, thing: string) => `${user} ${thing}`;
      const pagesDone = new Map(pages.map((row) => [of(row.user, row.book), row.done as number]));
      const bookScore = new Map(scores.map((row) => [of(row.user, row.book), row.score as number]));
      const gone = new Set(whole.map((row) => of(row.user, row.activity)));
      const rhythm = new Map(rhythms.map((row) => [row.user as string, row.rhythm as string]));

      const reached = (user: string, item: Shared): Reached => {
        if (item.bookId) {
          const total = Math.ceil(item.phrases / item.perPage!);
          const done = pagesDone.get(of(user, item.bookId)) ?? 0;
          return { id: item.id, done, total, percent: total ? Math.round((100 * done) / total) : 0, score: bookScore.get(of(user, item.bookId)) ?? null };
        }
        const able = exercisesOf.get(item.activityId!)!;
        const own = marks.filter((mark) => mark.user === user && mark.activity === item.activityId && able.includes(mark.exercise));
        const asked = own.reduce((sum, mark) => sum + mark.total, 0);
        // Gone through whole once, it stays done, also after starting it again.
        const done = gone.has(of(user, item.activityId!)) ? able.length : own.length;
        return {
          id: item.id, done, total: able.length, percent: able.length ? Math.round((100 * done) / able.length) : 0,
          score: asked ? Math.round((100 * own.reduce((sum, mark) => sum + mark.good, 0)) / asked) : null,
        };
      };

      return {
        kind,
        mine,
        people: told.map((person) => ({
          ...person,
          lastDay: lastDay.get(person.id) ?? null,
          rhythm: rhythm.get(person.id) ?? null,
          items: shared.map((item) => reached(person.id, item)),
        })),
      };
    },
  );
}
