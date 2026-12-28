// An aprendizaje as people see it: a title, a language to learn and what was chosen for it: lists of phrases
// and situations (both books), activities, fichas and expressions of the grammar guide. Several can share a
// language; «Mi cuaderno» and how well each expression is known belong to the language, not to each of them.
import type { FastifyInstance } from 'fastify';
import { listBooks } from './books.js';
import { inLibrary } from './library.js';
import { activityTime } from './activity-time.js';
import { cards } from './cards.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { needQuota } from './quota.js';
import { checkedText } from './text.js';
import { expressionOf } from './grammar.js';
import { LANGUAGES, LANGUAGE_PATTERN, LEVELS, MAX_NAME_LENGTH, cleanText, type Level } from './format.js';
import { dayFormat, daySchema, localDay, statsOf } from './practice.js';
import { courseStats } from './stats.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const titleSchema = { type: 'string', maxLength: MAX_NAME_LENGTH } as const;
const levelSchema = { type: 'string', enum: LEVELS } as const;
const bookIdsSchema = { type: 'array', maxItems: 500, items: { type: 'string', maxLength: 36 } } as const;
const cardIdsSchema = { type: 'array', maxItems: 200, items: { type: 'string', maxLength: 80 } } as const;
const itemsSchema = { type: 'array', maxItems: 2000, items: { type: 'string', maxLength: 120 } } as const;

interface Contents {
  bookIds?: string[];
  activityIds?: string[];
  cardIds?: string[];
  items?: string[];
}
const daySchemaQuery = { type: 'object', properties: { day: daySchema } } as const;

const MAX_COURSES = 50;

const COURSES = `
  SELECT c.id, c.title, c.level, u.base_language AS "baseLanguage",
    CASE WHEN l.base_language = u.base_language THEN l.target_language ELSE l.base_language END AS language,
    coalesce((SELECT jsonb_agg(cb.book_id) FROM course_books cb WHERE cb.course_id = c.id), '[]') AS "bookIds",
    coalesce((SELECT jsonb_agg(ca.activity_id) FROM course_activities ca WHERE ca.course_id = c.id), '[]') AS "activityIds",
    coalesce((SELECT jsonb_agg(cc.card ORDER BY cc.card) FROM course_cards cc WHERE cc.course_id = c.id), '[]') AS "cardIds",
    coalesce((SELECT jsonb_agg(ci.item ORDER BY ci.created_at, ci.item) FROM course_items ci WHERE ci.course_id = c.id), '[]') AS items
  FROM courses c JOIN users u ON u.id = c.user_id JOIN learnings l ON l.id = c.learning_id
  WHERE c.user_id = $1`;

function written(title: string) {
  const clean = cleanText(title);
  if (!clean) throw new AppError(400, 'Ponle un título al aprendizaje.');
  return checkedText(clean, { letter: true });
}

/** Books that can be chosen: what is in the person's Biblioteca, their closed lists and their situations. */
async function chooseBooks(tx: Tx, userId: string, courseId: string, bookIds: string[]) {
  const ids = [...new Set(bookIds)];
  await tx.query('DELETE FROM course_books WHERE course_id = $1', [courseId]);
  const result = await tx.query(
    `INSERT INTO course_books (course_id, book_id)
     SELECT $1, id FROM books b WHERE id = ANY($2::uuid[]) AND closed AND (owner_id = $3 OR (owner_id IS NULL
       AND EXISTS (SELECT 1 FROM library_items WHERE user_id = $3 AND kind = 'situation' AND item = b.id::text)))`,
    [courseId, ids.filter((id) => UUID.test(id)), userId],
  );
  if (result.rowCount !== ids.length) throw new AppError(400, 'Alguna de las listas de frases no se puede elegir.');
}

/** Puts in the aprendizaje whatever is given of each kind, in place of what it had of it. */
async function choose(tx: Tx, userId: string, courseId: string, language: string, contents: Contents) {
  if (contents.bookIds) await chooseBooks(tx, userId, courseId, contents.bookIds);
  if (contents.activityIds) {
    const ids = [...new Set(contents.activityIds)];
    await tx.query('DELETE FROM course_activities WHERE course_id = $1', [courseId]);
    const result = await tx.query(
      `INSERT INTO course_activities (course_id, activity_id)
       SELECT $1, id FROM activities WHERE id = ANY($2::uuid[]) AND user_id = $3 AND language = $4`,
      [courseId, ids.filter((id) => UUID.test(id)), userId, language],
    );
    if (result.rowCount !== ids.length) throw new AppError(400, 'Alguna de las actividades no se puede elegir.');
  }
  if (contents.cardIds) {
    const ids = [...new Set(contents.cardIds)];
    const added = await inLibrary(tx, userId, 'card');
    if (!ids.every((id) => added.has(id))) throw new AppError(400, 'Antes hay que añadir esa ficha a tu Biblioteca.');
    await tx.query('DELETE FROM course_cards WHERE course_id = $1', [courseId]);
    await tx.query('INSERT INTO course_cards (course_id, card) SELECT $1, unnest($2::text[])', [courseId, ids]);
  }
  if (contents.items) {
    const items = [...new Set(contents.items)];
    if (!items.every((key) => expressionOf(key)?.lang === language)) throw new AppError(400, 'Alguna de las expresiones no es de este idioma.');
    // Those that stay keep their place.
    await tx.query('DELETE FROM course_items WHERE course_id = $1 AND NOT item = ANY($2::text[])', [courseId, items]);
    await tx.query('INSERT INTO course_items (course_id, item) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING', [courseId, items]);
  }
}

export function courseRoutes(app: FastifyInstance, db: Db) {
  async function ownCourse(userId: string, id: string) {
    if (UUID.test(id)) {
      const { rows } = await db.query(`${COURSES} AND c.id = $2`, [userId, id]);
      if (rows[0]) {
        return rows[0] as {
          id: string; title: string; level: Level; baseLanguage: string; language: string;
          bookIds: string[]; activityIds: string[]; cardIds: string[]; items: string[];
        };
      }
    }
    throw new AppError(404, 'No encontramos ese aprendizaje.');
  }

  /** The person's own books first and then those of situations. */
  async function booksOf(userId: string, bookIds: string[], day: string) {
    const chosen = new Set(bookIds);
    const own = await listBooks(db, userId, { day });
    const standard = await listBooks(db, userId, { day, standard: true });
    return [...own, ...standard].filter((book) => chosen.has(book.id));
  }

  /** How far each thing chosen has got: exercises of an activity, words of a ficha, expressions known. */
  async function restOf(userId: string, course: { language: string; activityIds: string[]; cardIds: string[]; items: string[] }) {
    const { rows: activities } = await db.query(
      `SELECT a.id, a.title, a.level, a.color, a.exercises,
         (SELECT count(*)::int FROM activity_marks m WHERE m.activity_id = a.id AND m.user_id = a.user_id) AS done
       FROM activities a WHERE a.id = ANY($1::uuid[]) AND a.user_id = $2 ORDER BY a.level, a.title, a.id`,
      [course.activityIds, userId],
    );
    const { rows: me } = await db.query('SELECT base_language AS base FROM users WHERE id = $1', [userId]);
    const { rows: found } = await db.query(
      `SELECT word FROM card_words WHERE lang = $2
         AND learning_id = (SELECT id FROM learnings WHERE user_id = $1 AND $2 IN (base_language, target_language) AND $3 IN (base_language, target_language))`,
      [userId, course.language, me[0].base],
    );
    const known = new Set(found.map((row) => row.word as string));
    const fichas = cards
      .filter((card) => course.cardIds.includes(card.id))
      .map((card) => {
        const keys = card.drawings.flatMap((drawing) => drawing.words.map((word) => `${drawing.id}:${word.id}`));
        return {
          id: card.id,
          title: card.title[me[0].base as keyof typeof card.title],
          total: keys.length,
          learned: keys.filter((key) => known.has(key)).length,
        };
      });
    const { rows: reviews } = await db.query(
      `SELECT r.item FROM item_reviews r JOIN learnings l ON l.id = r.learning_id
       WHERE l.user_id = $1 AND NOT r.lapsed AND r.item = ANY($2::text[])`,
      [userId, course.items],
    );
    const learned = new Set(reviews.map((row) => row.item as string));
    const expressions = course.items.flatMap((key) => {
      const item = expressionOf(key);
      return item ? [{ key, kind: item.kind, level: item.level, text: item.text, meaning: item.meaning, learned: learned.has(key) }] : [];
    });
    return {
      activities: activities.map(({ exercises, ...activity }) => ({ ...activity, total: exercises.length, seconds: activityTime(exercises) })),
      fichas,
      expressions,
    };
  }

  app.get('/api/courses', async (request) => (await db.query(`${COURSES} ORDER BY c.created_at, c.id`, [request.userId])).rows);

  // One aprendizaje with its books, the person's own first and then those of situations.
  app.get<{ Params: { id: string }; Querystring: { day?: string } }>(
    '/api/courses/:id',
    { schema: { querystring: daySchemaQuery } },
    async (request) => {
      const course = await ownCourse(request.userId, request.params.id);
      const day = localDay(request.query.day);
      return { ...course, books: await booksOf(request.userId, course.bookIds, day), ...(await restOf(request.userId, course)) };
    },
  );

  app.get<{ Params: { id: string }; Querystring: { day?: string; zone?: string } }>(
    '/api/courses/:id/stats',
    { schema: { querystring: { type: 'object', properties: { day: daySchema, zone: { type: 'string', maxLength: 64 } } } } },
    async (request) => {
      const course = await ownCourse(request.userId, request.params.id);
      const day = localDay(request.query.day);
      const dayOf = dayFormat(request.query.zone ?? 'UTC');
      const books = await booksOf(request.userId, course.bookIds, day);
      const all = [];
      for (const { id, title, number, standard, copied, phrasesPerPage: perPage } of books) {
        all.push({ book: { id, title, number, standard, copied }, stats: await statsOf(db, request.userId, { id, perPage }, day, dayOf) });
      }
      return courseStats(all);
    },
  );

  app.post<{ Body: { title: string; level?: Level; language: string; bookIds?: string[] } }>(
    '/api/courses',
    {
      schema: {
        body: {
          type: 'object',
          required: ['title', 'language'],
          additionalProperties: false,
          properties: {
            title: titleSchema,
            level: levelSchema,
            language: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            bookIds: bookIdsSchema,
          },
        },
      },
    },
    async (request, reply) => {
      const title = written(request.body.title);
      const { language, bookIds = [], level = 'principiante' } = request.body;
      if (!LANGUAGES.some((known) => known.code === language)) throw new AppError(400, 'Ese idioma todavía no está disponible.');
      const id = await transaction(db, async (tx) => {
        await needQuota(tx, request.userId, 'courses');
        const { rows: me } = await tx.query('SELECT base_language AS base FROM users WHERE id = $1', [request.userId]);
        const base: string = me[0].base;
        const { rows: had } = await tx.query('SELECT count(*)::int AS total FROM courses WHERE user_id = $1', [request.userId]);
        if (had[0].total >= MAX_COURSES) throw new AppError(400, `Puedes tener ${MAX_COURSES} aprendizajes como mucho. Borra alguno para crear otro.`);
        if (language === base) throw new AppError(400, 'Elige un idioma distinto del tuyo.');
        await tx.query(
          'INSERT INTO learnings (user_id, base_language, target_language) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [request.userId, base, language],
        );
        const { rows } = await tx.query(
          `INSERT INTO courses (user_id, learning_id, title, level)
           SELECT user_id, id, $4, $5 FROM learnings WHERE user_id = $1
             AND ((base_language = $2 AND target_language = $3) OR (base_language = $3 AND target_language = $2))
           RETURNING id`,
          [request.userId, base, language, title, level],
        );
        await chooseBooks(tx, request.userId, rows[0].id, bookIds);
        return rows[0].id as string;
      });
      reply.code(201);
      return ownCourse(request.userId, id);
    },
  );

  app.patch<{ Params: { id: string }; Body: { title?: string; level?: Level } & Contents }>(
    '/api/courses/:id',
    {
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: { title: titleSchema, level: levelSchema, bookIds: bookIdsSchema, activityIds: bookIdsSchema, cardIds: cardIdsSchema, items: itemsSchema },
        },
      },
    },
    async (request) => {
      const course = await ownCourse(request.userId, request.params.id);
      const title = request.body.title === undefined ? null : written(request.body.title);
      await transaction(db, async (tx) => {
        await tx.query('UPDATE courses SET title = coalesce($2, title), level = coalesce($3, level) WHERE id = $1', [
          request.params.id,
          title,
          request.body.level ?? null,
        ]);
        await choose(tx, request.userId, request.params.id, course.language, request.body);
      });
      return ownCourse(request.userId, request.params.id);
    },
  );

  // The books and what has been practised stay, but its statistics are no longer shown anywhere.
  app.delete<{ Params: { id: string } }>('/api/courses/:id', async (request, reply) => {
    await ownCourse(request.userId, request.params.id);
    await db.query('DELETE FROM courses WHERE id = $1', [request.params.id]);
    reply.code(204);
  });
}
