// An aprendizaje as people see it: a title, a language to learn and the books chosen for it. Several
// can share a language; «Mi cuaderno» belongs to the language, not to each of them.
import type { FastifyInstance } from 'fastify';
import { listBooks } from './books.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { LANGUAGES, LANGUAGE_PATTERN, LEVELS, MAX_NAME_LENGTH, cleanText, type Level } from './format.js';
import { dayFormat, daySchema, localDay, statsOf } from './practice.js';
import { courseStats } from './stats.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const titleSchema = { type: 'string', maxLength: MAX_NAME_LENGTH } as const;
const levelSchema = { type: 'string', enum: LEVELS } as const;
const bookIdsSchema = { type: 'array', maxItems: 500, items: { type: 'string', maxLength: 36 } } as const;
const daySchemaQuery = { type: 'object', properties: { day: daySchema } } as const;

const COURSES = `
  SELECT c.id, c.title, c.level, u.base_language AS "baseLanguage",
    CASE WHEN l.base_language = u.base_language THEN l.target_language ELSE l.base_language END AS language,
    coalesce((SELECT jsonb_agg(cb.book_id) FROM course_books cb WHERE cb.course_id = c.id), '[]') AS "bookIds"
  FROM courses c JOIN users u ON u.id = c.user_id JOIN learnings l ON l.id = c.learning_id
  WHERE c.user_id = $1`;

function written(title: string) {
  const clean = cleanText(title);
  if (!clean) throw new AppError(400, 'Ponle un título al aprendizaje.');
  return clean;
}

/** Books that can be chosen: the person's closed ones and the books of situations. */
async function chooseBooks(tx: Tx, userId: string, courseId: string, bookIds: string[]) {
  const ids = [...new Set(bookIds)];
  if (!ids.length) throw new AppError(400, 'Elige al menos un libro.');
  await tx.query('DELETE FROM course_books WHERE course_id = $1', [courseId]);
  const result = await tx.query(
    `INSERT INTO course_books (course_id, book_id)
     SELECT $1, id FROM books WHERE id = ANY($2::uuid[]) AND closed AND (owner_id = $3 OR owner_id IS NULL)`,
    [courseId, ids.filter((id) => UUID.test(id)), userId],
  );
  if (result.rowCount !== ids.length) throw new AppError(400, 'Alguno de los libros no se puede elegir.');
}

export function courseRoutes(app: FastifyInstance, db: Db) {
  async function ownCourse(userId: string, id: string) {
    if (UUID.test(id)) {
      const { rows } = await db.query(`${COURSES} AND c.id = $2`, [userId, id]);
      if (rows[0]) return rows[0] as { id: string; title: string; baseLanguage: string; language: string; bookIds: string[] };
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

  app.get('/api/courses', async (request) => (await db.query(`${COURSES} ORDER BY c.created_at, c.id`, [request.userId])).rows);

  // One aprendizaje with its books, the person's own first and then those of situations.
  app.get<{ Params: { id: string }; Querystring: { day?: string } }>(
    '/api/courses/:id',
    { schema: { querystring: daySchemaQuery } },
    async (request) => {
      const course = await ownCourse(request.userId, request.params.id);
      const day = localDay(request.query.day);
      return { ...course, books: await booksOf(request.userId, course.bookIds, day) };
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
        all.push({ book: { id, title, number, standard, copied }, stats: await statsOf(db, request.userId, { id, perPage }, course.id, day, dayOf) });
      }
      return courseStats(all);
    },
  );

  app.post<{ Body: { title: string; level?: Level; language: string; bookIds: string[] } }>(
    '/api/courses',
    {
      schema: {
        body: {
          type: 'object',
          required: ['title', 'language', 'bookIds'],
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
      const { language, bookIds, level = 'principiante' } = request.body;
      if (!LANGUAGES.some((known) => known.code === language)) throw new AppError(400, 'Ese idioma todavía no está disponible.');
      const id = await transaction(db, async (tx) => {
        const { rows: me } = await tx.query('SELECT base_language AS base FROM users WHERE id = $1', [request.userId]);
        const base: string = me[0].base;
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

  app.patch<{ Params: { id: string }; Body: { title?: string; level?: Level; bookIds?: string[] } }>(
    '/api/courses/:id',
    {
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: { title: titleSchema, level: levelSchema, bookIds: bookIdsSchema },
        },
      },
    },
    async (request) => {
      await ownCourse(request.userId, request.params.id);
      const title = request.body.title === undefined ? null : written(request.body.title);
      await transaction(db, async (tx) => {
        await tx.query('UPDATE courses SET title = coalesce($2, title), level = coalesce($3, level) WHERE id = $1', [
          request.params.id,
          title,
          request.body.level ?? null,
        ]);
        if (request.body.bookIds) await chooseBooks(tx, request.userId, request.params.id, request.body.bookIds);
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
