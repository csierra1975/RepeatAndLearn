// How far each aprendizaje has got with each of its books, and the «Oído» mode: understanding a phrase
// that is heard without seeing it. Its marks are kept apart from those of repeating.
import type { FastifyInstance } from 'fastify';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { signature } from './practice.js';
import type { Speech } from './speech.js';
import type { Variations } from './variations.js';
import { compare, gradeOf, type Grade } from './scoring.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** What a person's own verdict is worth when nothing was written. */
export const VERDICT: Record<Grade, number> = { bien: 100, casi: 70, repetir: 0 };

/** Checks that a book and an aprendizaje are the person's before anything is kept or read about them. */
export function ownership(db: Db) {
  async function ownBook(userId: string, bookId: string) {
    if (UUID.test(bookId)) {
      const { rows } = await db.query('SELECT 1 FROM books WHERE id = $1 AND (owner_id = $2 OR owner_id IS NULL)', [bookId, userId]);
      if (rows.length) return bookId;
    }
    throw new AppError(404, 'No encontramos esa lista de frases.');
  }

  async function ownCourse(userId: string, courseId: string | undefined) {
    if (courseId === undefined) return null;
    if (UUID.test(courseId)) {
      const { rows } = await db.query('SELECT 1 FROM courses WHERE id = $1 AND user_id = $2', [courseId, userId]);
      if (rows.length) return courseId;
    }
    throw new AppError(404, 'No encontramos ese aprendizaje.');
  }

  return { ownBook, ownCourse };
}

export function progressRoutes(app: FastifyInstance, db: Db, speech: Speech, variations: Variations) {
  const { ownBook, ownCourse } = ownership(db);

  // Pages of each book of each aprendizaje: how many there are, how many have been gone through whole
  // (listening or speaking, in either direction) and how many are mastered in their last attempt.
  app.get('/api/progress', async (request) => {
    const { rows: books } = await db.query(
      `SELECT c.id AS course, b.id AS book, b.phrases_per_page AS "perPage",
         least(l.base_language, l.target_language) AS one, greatest(l.base_language, l.target_language) AS other,
         array(SELECT p.id FROM phrases p
           JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = l.base_language
           JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = l.target_language
           WHERE p.book_id = b.id ORDER BY p.position) AS phrases
       FROM courses c JOIN learnings l ON l.id = c.learning_id
       JOIN course_books cb ON cb.course_id = c.id JOIN books b ON b.id = cb.book_id
       WHERE c.user_id = $1`,
      [request.userId],
    );
    const { rows: done } = await db.query(
      `SELECT book_id AS book, course_id AS course, page, signature, speak, learn, mastered, started_at AS at
         FROM practice_runs WHERE user_id = $1 AND completed
       UNION ALL
       SELECT book_id, course_id, page, signature, speak, learn, NULL, listened_at FROM page_listens WHERE user_id = $1
       ORDER BY at`,
      [request.userId],
    );
    const courses = new Map<string, { id: string; pages: number; done: number; mastered: number }[]>();
    for (const { course, book, perPage, one, other, phrases } of books) {
      const signatures: string[] = [];
      for (let start = 0; start < phrases.length; start += perPage) signatures.push(signature(phrases.slice(start, start + perPage)));
      const gone = new Set<number>();
      const mastered = new Map<number, boolean>();
      for (const row of done) {
        // Runs from before there were aprendizajes count in all of them.
        if (row.book !== book || (row.course && row.course !== course)) continue;
        if ([row.speak, row.learn].sort().join() !== [one, other].sort().join()) continue;
        if (signatures[row.page - 1] !== row.signature) continue;
        gone.add(row.page);
        // Listening says nothing about mastering.
        if (row.mastered !== null) mastered.set(row.page, row.mastered);
      }
      const list = courses.get(course) ?? [];
      list.push({ id: book, pages: signatures.length, done: gone.size, mastered: [...mastered.values()].filter(Boolean).length });
      courses.set(course, list);
    }
    return [...courses].map(([id, list]) => ({ id, books: list }));
  });

  app.post<{ Body: { bookId: string; code: string; courseId?: string; answer?: string; grade?: Grade } }>(
    '/api/ear',
    {
      schema: {
        body: {
          type: 'object',
          required: ['bookId', 'code'],
          additionalProperties: false,
          properties: {
            bookId: { type: 'string' },
            code: { type: 'string', maxLength: 64 },
            courseId: { type: 'string' },
            answer: { type: 'string', maxLength: 1000 },
            grade: { type: 'string', enum: ['bien', 'casi', 'repetir'] },
          },
        },
      },
    },
    async (request) => {
      const { code, answer, grade } = request.body;
      const bookId = await ownBook(request.userId, request.body.bookId);
      const course = await ownCourse(request.userId, request.body.courseId);
      const { rows } = await db.query(
        `SELECT p.id, t.content AS target, u.speak_language AS speak, u.learn_language AS learn
         FROM phrases p JOIN users u ON u.id = $3
         JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = u.learn_language
         WHERE p.book_id = $1 AND p.code = $2`,
        [bookId, code, request.userId],
      );
      const phrase = rows[0];
      if (!phrase) throw new AppError(404, 'No encontramos esa frase.');
      const written = answer?.trim();
      if (!written && !grade) throw new AppError(400, 'Escribe lo que has oído.');
      const compared = written ? compare(phrase.target, written, phrase.learn) : null;
      const score = compared ? compared.score : VERDICT[grade!];
      await db.query(
        `INSERT INTO ear_results (user_id, book_id, course_id, phrase_id, speak, learn, score)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [request.userId, bookId, course, phrase.id, phrase.speak, phrase.learn, score],
      );
      return { score, grade: gradeOf(score), words: compared?.words ?? [] };
    },
  );

  // The last mark of each phrase of a book in «Oído», for the language pair being practised.
  app.get<{ Params: { id: string }; Querystring: { course?: string } }>(
    '/api/books/:id/ear',
    { schema: { querystring: { type: 'object', properties: { course: { type: 'string' } } } } },
    async (request) => {
      const bookId = await ownBook(request.userId, request.params.id);
      const course = await ownCourse(request.userId, request.query.course);
      const { rows: total } = await db.query(
        `SELECT count(*)::int AS total FROM phrases p JOIN users u ON u.id = $2
         JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = u.speak_language
         JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = u.learn_language
         WHERE p.book_id = $1`,
        [bookId, request.userId],
      );
      const { rows: marks } = await db.query(
        `SELECT DISTINCT ON (p.position, p.id) p.code, t.content AS target, s.content AS source, e.score
         FROM ear_results e JOIN users u ON u.id = e.user_id AND u.speak_language = e.speak AND u.learn_language = e.learn
         JOIN phrases p ON p.id = e.phrase_id
         JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = e.speak
         JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = e.learn
         WHERE e.user_id = $1 AND e.book_id = $2 AND e.variant IS NULL AND ($3::uuid IS NULL OR e.course_id = $3)
         ORDER BY p.position, p.id, e.id DESC`,
        [request.userId, bookId, course],
      );
      return {
        total: total[0].total as number,
        heard: marks.length,
        good: marks.filter((mark) => gradeOf(mark.score) === 'bien').length,
        hard: marks
          .filter((mark) => gradeOf(mark.score) !== 'bien')
          .map(({ code, source, target }) => ({ code, source, target })),
      };
    },
  );

  /** The variations of a book in the language pair being practised. */
  async function variationsOf(userId: string, bookId: string) {
    const { rows } = await db.query(
      `SELECT b.situation, u.speak_language AS speak, u.learn_language AS learn, p.id::int AS "phraseId", p.code,
         s.content AS source, t.content AS target
       FROM books b JOIN users u ON u.id = $2 JOIN phrases p ON p.book_id = b.id
       JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = u.speak_language
       JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = u.learn_language
       WHERE b.id = $1 ORDER BY p.position`,
      [bookId, userId],
    );
    return rows.flatMap((row) => {
      const written = variations.get(row.situation)?.[row.code] ?? [];
      const variants = written.flatMap((texts, n) => {
        const source = texts[row.speak];
        const target = texts[row.learn];
        return source && target ? [{ n, source, target }] : [];
      });
      return variants.length
        ? [{ phraseId: row.phraseId as number, code: row.code as string, source: row.source as string, target: row.target as string, speak: row.speak as string, learn: row.learn as string, variants }]
        : [];
    });
  }

  app.get<{ Params: { id: string } }>('/api/books/:id/variations', async (request) => {
    const bookId = await ownBook(request.userId, request.params.id);
    return (await variationsOf(request.userId, bookId)).map(({ code, source, target, variants }) => ({ code, source, target, variants }));
  });

  app.get<{ Params: { id: string; code: string; n: number; lang: string } }>(
    '/api/books/:id/variations/:code/:n/audio/:lang',
    { schema: { params: { type: 'object', properties: { n: { type: 'integer', minimum: 0 } } } } },
    async (request, reply) => {
      const bookId = await ownBook(request.userId, request.params.id);
      const { code, n, lang } = request.params;
      const phrase = (await variationsOf(request.userId, bookId)).find((one) => one.code === code);
      const variant = phrase?.variants.find((one) => one.n === n);
      const text = lang === phrase?.learn ? variant?.target : lang === phrase?.speak ? variant?.source : undefined;
      if (!text) throw new AppError(404, 'No encontramos esa frase.');
      const audio = await speech.say(lang, text);
      reply.type('audio/wav');
      return audio;
    },
  );

  app.post<{ Body: { bookId: string; code: string; n: number; courseId?: string; answer?: string; grade?: Grade } }>(
    '/api/variations',
    {
      schema: {
        body: {
          type: 'object',
          required: ['bookId', 'code', 'n'],
          additionalProperties: false,
          properties: {
            bookId: { type: 'string' },
            code: { type: 'string', maxLength: 64 },
            n: { type: 'integer', minimum: 0 },
            courseId: { type: 'string' },
            answer: { type: 'string', maxLength: 1000 },
            grade: { type: 'string', enum: ['bien', 'casi', 'repetir'] },
          },
        },
      },
    },
    async (request) => {
      const { code, n, answer, grade } = request.body;
      const bookId = await ownBook(request.userId, request.body.bookId);
      const course = await ownCourse(request.userId, request.body.courseId);
      const phrase = (await variationsOf(request.userId, bookId)).find((one) => one.code === code);
      const variant = phrase?.variants.find((one) => one.n === n);
      if (!phrase || !variant) throw new AppError(404, 'No encontramos esa frase.');
      const written = answer?.trim();
      if (!written && !grade) throw new AppError(400, 'Escribe la frase.');
      const compared = written ? compare(variant.target, written, phrase.learn) : null;
      const score = compared ? compared.score : VERDICT[grade!];
      await db.query(
        `INSERT INTO ear_results (user_id, book_id, course_id, phrase_id, variant, speak, learn, score)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [request.userId, bookId, course, phrase.phraseId, n, phrase.speak, phrase.learn, score],
      );
      return { score, grade: gradeOf(score), words: compared?.words ?? [] };
    },
  );

  // The last mark of each variation, in the same shape as the summary of «Oído».
  app.get<{ Params: { id: string }; Querystring: { course?: string } }>(
    '/api/books/:id/variations/summary',
    { schema: { querystring: { type: 'object', properties: { course: { type: 'string' } } } } },
    async (request) => {
      const bookId = await ownBook(request.userId, request.params.id);
      const course = await ownCourse(request.userId, request.query.course);
      const phrases = await variationsOf(request.userId, bookId);
      const { rows: marks } = await db.query(
        `SELECT DISTINCT ON (e.phrase_id, e.variant) e.phrase_id::int AS "phraseId", e.variant AS n, e.score
         FROM ear_results e JOIN users u ON u.id = e.user_id AND u.speak_language = e.speak AND u.learn_language = e.learn
         WHERE e.user_id = $1 AND e.book_id = $2 AND e.variant IS NOT NULL AND ($3::uuid IS NULL OR e.course_id = $3)
         ORDER BY e.phrase_id, e.variant, e.id DESC`,
        [request.userId, bookId, course],
      );
      const last = new Map(marks.map((mark) => [`${mark.phraseId}:${mark.n}`, mark.score as number]));
      const all = phrases.flatMap((phrase) =>
        phrase.variants.map((variant) => ({
          code: phrase.code,
          n: variant.n,
          source: variant.source,
          target: variant.target,
          score: last.get(`${phrase.phraseId}:${variant.n}`),
        })),
      );
      const tried = all.filter((one) => one.score !== undefined);
      return {
        total: all.length,
        heard: tried.length,
        good: tried.filter((one) => gradeOf(one.score!) === 'bien').length,
        hard: tried.filter((one) => gradeOf(one.score!) !== 'bien').map(({ code, n, source, target }) => ({ code, n, source, target })),
      };
    },
  );
}
