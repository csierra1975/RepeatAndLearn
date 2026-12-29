// Voice correction, saved results, statistics and the daily review.
import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { transaction, type Db } from './db.js';
import { AppError } from './errors.js';
import type { Recognizer } from './recognizer.js';
import { compare, gradeOf, type Grade } from './scoring.js';
import { bookStats } from './stats.js';
import type { Translator } from './translator.js';
import { logFailure } from './log.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const PENALTY = 10;
/** Days until a phrase comes back after each good answer. */
export const INTERVALS = [1, 3, 7, 14, 30];
/** The page of a book. The database keeps it as an integer, which has a limit. */
const pageSchema = { type: 'integer', minimum: 1, maximum: 100_000 } as const;
export const daySchema = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } as const;

/** The person's local date, accepted only if it is close to the server's. */
export function localDay(day: string | undefined): string {
  const today = new Date().toISOString().slice(0, 10);
  if (!day) return today;
  const apart = Math.abs(Date.parse(day) - Date.parse(today));
  if (!(apart <= 2 * 86400000)) throw new AppError(400, 'Parece que la fecha de tu ordenador o móvil no es correcta. Revísala y vuelve a intentarlo.');
  return day;
}

/** Turns a moment into the day it was in the person's time zone. */
export function dayFormat(zone: string): (date: Date) => string {
  try {
    const format = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
    return (date) => format.format(date);
  } catch {
    throw new AppError(400, 'Parece que la zona horaria de tu ordenador o móvil no es correcta. Revísala y vuelve a intentarlo.');
  }
}

/** Identifies which phrases a page had, so attempts on a page that changed are kept apart. */
export const signature = (ids: (string | number)[]) =>
  createHash('sha256').update(ids.join(',')).digest('hex').slice(0, 32);

/** The phrases on a page of practice: only those written in both languages are practised. */
async function pageIds(db: Db, bookId: string, page: number, perPage: number, speak: string, learn: string): Promise<number[]> {
  const { rows } = await db.query(
    `SELECT p.id FROM phrases p
     JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = $4
     JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $5
     WHERE p.book_id = $1 ORDER BY p.position LIMIT $2 OFFSET $3`,
    [bookId, perPage, (page - 1) * perPage, speak, learn],
  );
  return rows.map((row) => Number(row.id));
}

async function schedule(db: Db, userId: string, phraseId: number, speak: string, learn: string, day: string, score: number) {
  await transaction(db, async (tx) => {
    const { rows } = await tx.query(
      `SELECT step, due::text, graded::text FROM phrase_reviews
       WHERE user_id = $1 AND phrase_id = $2 AND speak = $3 AND learn = $4 FOR UPDATE`,
      [userId, phraseId, speak, learn],
    );
    const before = rows[0] as { step: number; due: string; graded: string } | undefined;
    // Only the first answer of the day counts, so repeating does not mark a phrase as learned.
    if (before && before.graded >= day) return;
    const grade = gradeOf(score);
    let step = before?.step ?? 0;
    let days = 1;
    if (grade === 'repetir') step = 0;
    else if (grade === 'bien' && before) {
      // Practising before it is due does not move it forward.
      if (before.due > day) return;
      step = Math.min(step + 1, INTERVALS.length - 1);
      days = INTERVALS[step]!;
    }
    await tx.query(
      `INSERT INTO phrase_reviews (user_id, phrase_id, speak, learn, step, due, graded)
       VALUES ($1, $2, $3, $4, $5, $6::date + $7::int, $6)
       ON CONFLICT (user_id, phrase_id, speak, learn)
       DO UPDATE SET step = excluded.step, due = excluded.due, graded = excluded.graded`,
      [userId, phraseId, speak, learn, step, day, days],
    );
  });
}

interface Run {
  id: string;
  /** Null when the phrases come from several books; then each one is named by its own id. */
  bookId: string | null;
  page: number | null;
  perPage: number;
  speak: string;
  learn: string;
  signature: string | null;
}

/** What has been practised of a book, wherever it was: it counts in every aprendizaje of the language. */
export async function statsOf(
  db: Db,
  userId: string,
  book: { id: string; perPage: number },
  today: string,
  dayOf: (date: Date) => string,
) {
  const { rows: phrases } = await db.query(
    `SELECT p.id::int AS id, p.code, s.content AS source, t.content AS target FROM phrases p
     JOIN users u ON u.id = $2
     JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = u.speak_language
     JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = u.learn_language
     WHERE p.book_id = $1 ORDER BY p.position`,
    [book.id, userId],
  );
  const signatures: string[] = [];
  for (let start = 0; start < phrases.length; start += book.perPage) {
    signatures.push(signature(phrases.slice(start, start + book.perPage).map((row) => row.id)));
  }
  // Each direction of each pair of languages has its own.
  const pair = `JOIN users u ON u.id = r.user_id AND u.speak_language = r.speak AND u.learn_language = r.learn
                WHERE r.user_id = $1 AND r.book_id = $2`;
  const { rows: attempts } = await db.query(
    `SELECT r.id AS "runId", r.page, r.signature, r.finished_at AS date, r.started_at AS started,
       r.score, r.good, r.total, r.pauses, r.mastered
     FROM practice_runs r ${pair} AND r.completed ORDER BY r.started_at`,
    [userId, book.id],
  );
  const { rows: marks } = await db.query(
    `SELECT r.id AS "runId", x.phrase_id::int AS "phraseId", r.started_at AS date, x.score, x.missing, x.paused, x.peeked
     FROM practice_runs r JOIN phrase_results x ON x.run_id = r.id ${pair} ORDER BY r.started_at`,
    [userId, book.id],
  );
  const { rows: listens } = await db.query(`SELECT r.page, r.signature FROM page_listens r ${pair}`, [userId, book.id]);
  return bookStats({
    phrases,
    perPage: book.perPage,
    today,
    marks: marks.map((mark) => ({ ...mark, day: dayOf(mark.date) })),
    listens: listens.filter((listen) => signatures[listen.page - 1] === listen.signature).map((listen) => listen.page as number),
    // Attempts at a page that has changed since then are left out.
    attempts: attempts.filter((attempt) => signatures[attempt.page - 1] === attempt.signature),
  });
}

export function practiceRoutes(app: FastifyInstance, db: Db, recognizer: Recognizer, translator: Translator) {
  app.addContentTypeParser('audio/wav', { parseAs: 'buffer' }, (_request, body, done) => done(null, body));
  /** Recordings of each person waiting for the recogniser, so nobody takes it over. */
  const pending = new Map<string, number>();

  async function ownRun(userId: string, runId: string): Promise<Run> {
    if (UUID.test(runId)) {
      const { rows } = await db.query(
        `SELECT id, book_id AS "bookId", page, per_page AS "perPage", speak, learn, signature
         FROM practice_runs WHERE id = $1 AND user_id = $2 AND finished_at IS NULL`,
        [runId, userId],
      );
      if (rows[0]) return rows[0];
    }
    throw new AppError(404, 'Esta práctica ya ha terminado. Empieza otra vez.');
  }

  async function ownedBook(userId: string, bookId: string) {
    if (UUID.test(bookId)) {
      const { rows } = await db.query(
        'SELECT id, phrases_per_page AS "perPage" FROM books WHERE id = $1 AND (owner_id = $2 OR owner_id IS NULL OR shared_book($2, id))',
        [bookId, userId],
      );
      if (rows[0]) return rows[0] as { id: string; perPage: number };
    }
    throw new AppError(404, 'No encontramos esa lista de frases.');
  }

  async function ownCourse(userId: string, courseId: string) {
    if (UUID.test(courseId)) {
      const { rows } = await db.query('SELECT id FROM courses WHERE id = $1 AND user_id = $2', [courseId, userId]);
      if (rows[0]) return rows[0].id as string;
    }
    throw new AppError(404, 'No encontramos ese aprendizaje.');
  }

  app.post<{ Body: { bookId: string | null; page: number | null; courseId?: string } }>(
    '/api/runs',
    {
      schema: {
        body: {
          type: 'object',
          required: ['bookId', 'page'],
          additionalProperties: false,
          // "null" goes first so that type coercion does not turn null into 0.
          properties: {
            bookId: { anyOf: [{ type: 'null' }, { type: 'string' }] },
            page: { anyOf: [{ type: 'null' }, pageSchema] },
            courseId: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const book = request.body.bookId === null ? null : await ownedBook(request.userId, request.body.bookId);
      const page = book ? request.body.page : null;
      const course = request.body.courseId === undefined ? null : await ownCourse(request.userId, request.body.courseId);
      const { rows: me } = await db.query('SELECT speak_language AS speak, learn_language AS learn FROM users WHERE id = $1', [
        request.userId,
      ]);
      const ids = book && page ? await pageIds(db, book.id, page, book.perPage, me[0].speak, me[0].learn) : null;
      const { rows } = await db.query(
        `INSERT INTO practice_runs (user_id, book_id, page, per_page, signature, course_id, speak, learn, rhythm)
         SELECT id, $2, $3, $4, $5, $6, speak_language, learn_language, rhythm FROM users WHERE id = $1 RETURNING id`,
        [request.userId, book?.id ?? null, page, book?.perPage ?? 0, ids && signature(ids), course],
      );
      reply.code(201);
      return { runId: rows[0].id as string };
    },
  );

  // The person's own verdict on a phrase said without the voice correction: it only decides when the
  // phrase comes back, and stays out of the marks and statistics.
  app.post<{ Body: { phraseId: string; grade: Grade; day?: string } }>(
    '/api/self-grade',
    {
      schema: {
        body: {
          type: 'object',
          required: ['phraseId', 'grade'],
          additionalProperties: false,
          properties: { phraseId: { type: 'string', pattern: '^\\d{1,15}$' }, grade: { type: 'string', enum: ['bien', 'casi', 'repetir'] }, day: daySchema },
        },
      },
    },
    async (request, reply) => {
      const { rows } = await db.query(
        `SELECT u.speak_language AS speak, u.learn_language AS learn FROM users u
         JOIN phrases p ON p.id = $2 JOIN books b ON b.id = p.book_id AND (b.owner_id = u.id OR b.owner_id IS NULL OR shared_book(u.id, b.id))
         WHERE u.id = $1`,
        [request.userId, request.body.phraseId],
      );
      if (!rows[0]) throw new AppError(404, 'No encontramos esa frase.');
      const score = { bien: 100, casi: 70, repetir: 0 }[request.body.grade];
      await schedule(db, request.userId, Number(request.body.phraseId), rows[0].speak, rows[0].learn, localDay(request.body.day), score);
      reply.code(204);
    },
  );

  // A whole page practised without the voice correction.
  app.post<{ Body: { bookId: string; page: number; courseId?: string } }>(
    '/api/listens',
    {
      schema: {
        body: {
          type: 'object',
          required: ['bookId', 'page'],
          additionalProperties: false,
          properties: { bookId: { type: 'string' }, page: pageSchema, courseId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const book = await ownedBook(request.userId, request.body.bookId);
      const course = request.body.courseId === undefined ? null : await ownCourse(request.userId, request.body.courseId);
      const { rows: me } = await db.query('SELECT speak_language AS speak, learn_language AS learn FROM users WHERE id = $1', [
        request.userId,
      ]);
      const { speak, learn } = me[0];
      const ids = await pageIds(db, book.id, request.body.page, book.perPage, speak, learn);
      if (!ids.length) throw new AppError(404, 'No encontramos esa página.');
      await db.query(
        `INSERT INTO page_listens (user_id, book_id, course_id, page, signature, speak, learn) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [request.userId, book.id, course, request.body.page, signature(ids), speak, learn],
      );
      reply.code(204);
    },
  );

  app.post<{
    Params: { id: string; code: string };
    Querystring: { paused?: boolean; peeked?: boolean; silent?: boolean; day?: string };
    Body: Buffer;
  }>(
    '/api/runs/:id/voice/:code',
    {
      bodyLimit: MAX_AUDIO_BYTES,
      schema: {
        querystring: {
          type: 'object',
          properties: {
            paused: { type: 'boolean' },
            peeked: { type: 'boolean' },
            silent: { type: 'boolean' },
            day: daySchema,
          },
        },
      },
    },
    async (request) => {
      const run = await ownRun(request.userId, request.params.id);
      const day = localDay(request.query.day);
      const { rows } = await db.query(
        `SELECT p.id, s.content AS source, t.content AS target FROM phrases p
         JOIN phrase_texts s ON s.phrase_id = p.id AND s.lang = $3
         JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $4
         JOIN books b ON b.id = p.book_id AND (b.owner_id = $5 OR b.owner_id IS NULL OR shared_book($5, b.id))
         WHERE CASE WHEN $1::uuid IS NULL THEN p.id::text = $2 ELSE p.book_id = $1 AND p.code = $2 END`,
        [run.bookId, request.params.code, run.speak, run.learn, request.userId],
      );
      const phrase = rows[0];
      if (!phrase) throw new AppError(404, 'No encontramos esa frase.');

      let heard = '';
      if (!request.query.silent) {
        if (!Buffer.isBuffer(request.body) || !request.body.length) throw new AppError(400, 'No nos ha llegado tu voz. Inténtalo otra vez.');
        const queued = pending.get(request.userId) ?? 0;
        if (queued >= 3) throw new AppError(429, 'Todavía estamos corrigiendo tus frases anteriores. Espera un momento.');
        pending.set(request.userId, queued + 1);
        try {
          heard = (await recognizer.transcribe(run.learn, request.body)).slice(0, 1000);
        } finally {
          const left = pending.get(request.userId)! - 1;
          if (left) pending.set(request.userId, left);
          else pending.delete(request.userId);
        }
      }

      let { score, words } = compare(phrase.target, heard, run.learn);
      // Another way of saying it: translate back what was heard and compare the meaning.
      let alternative = false;
      if (gradeOf(score) !== 'bien' && heard && translator.supports(run.learn, run.speak)) {
        try {
          const back = await translator.translate(run.learn, run.speak, heard);
          if (compare(phrase.source, back, run.speak).score >= 80) {
            alternative = true;
            score = 100;
            words = words.map(({ word }) => ({ word, ok: true }));
          }
        } catch (error) {
          // Without the translator the word score stands.
          logFailure('La voz se ha corregido sin traducir', error);
        }
      }
      const paused = request.query.paused ?? false;
      const peeked = request.query.peeked ?? false;
      // What was said, before taking points off, so the person can be told where the mark comes from.
      const said = score;
      const lost = { paused: paused ? PENALTY : 0, peeked: peeked ? PENALTY : 0 };
      score = Math.max(0, said - lost.paused - lost.peeked);
      const missing = words.filter((word) => !word.ok).map((word) => word.word);

      await db.query(
        `INSERT INTO phrase_results (run_id, phrase_id, score, heard, missing, paused, peeked)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (run_id, phrase_id) DO UPDATE SET score = excluded.score, heard = excluded.heard,
           missing = excluded.missing, paused = excluded.paused, peeked = excluded.peeked`,
        [run.id, phrase.id, score, heard, JSON.stringify(missing), paused, peeked],
      );
      await schedule(db, request.userId, phrase.id, run.speak, run.learn, day, score);
      return { score, said, lost, grade: gradeOf(score), heard, words, alternative };
    },
  );

  app.post<{ Params: { id: string }; Body: { pauses: number } }>(
    '/api/runs/:id/finish',
    {
      schema: {
        body: {
          type: 'object',
          required: ['pauses'],
          additionalProperties: false,
          properties: { pauses: { type: 'integer', minimum: 0, maximum: 10000 } },
        },
      },
    },
    async (request) => {
      const run = await ownRun(request.userId, request.params.id);
      const { rows } = await db.query(
        `SELECT CASE WHEN $2 THEN p.id::text ELSE p.code END AS id, r.phrase_id AS "phraseId", r.score, r.missing
         FROM phrase_results r JOIN phrases p ON p.id = r.phrase_id WHERE r.run_id = $1 ORDER BY p.position, p.id`,
        [run.id, run.bookId === null],
      );
      const total = rows.length;
      const good = rows.filter((row) => gradeOf(row.score) === 'bien').length;
      const score = total ? Math.round(rows.reduce((sum, row) => sum + row.score, 0) / total) : null;
      // It counts as an attempt at the page only when every phrase that was on it has a mark.
      let completed = false;
      if (run.bookId && run.page && total) {
        const ids = await pageIds(db, run.bookId, run.page, run.perPage, run.speak, run.learn);
        const graded = new Set(rows.map((row) => Number(row.phraseId)));
        completed = signature(ids) === run.signature && ids.every((id) => graded.has(id));
      }
      const mastered = completed && request.body.pauses === 0 && good === total;
      await db.query(
        `UPDATE practice_runs SET finished_at = now(), pauses = $2, score = $3, good = $4, total = $5,
           completed = $6, mastered = $7 WHERE id = $1`,
        [run.id, request.body.pauses, score, good, total, completed, mastered],
      );
      return {
        score,
        good,
        total,
        completed,
        mastered,
        words: [...new Set(rows.flatMap((row) => row.missing as string[]))],
        retry: rows.filter((row) => gradeOf(row.score) !== 'bien').map((row) => row.id as string),
      };
    },
  );

  app.get<{ Params: { id: string }; Querystring: { day?: string; zone?: string; course?: string } }>(
    '/api/books/:id/stats',
    {
      schema: {
        querystring: { type: 'object', properties: { day: daySchema, zone: { type: 'string', maxLength: 64 }, course: { type: 'string' } } },
      },
    },
    async (request) => {
      const book = await ownedBook(request.userId, request.params.id);
      if (request.query.course !== undefined) await ownCourse(request.userId, request.query.course);
      const today = localDay(request.query.day);
      const dayOf = dayFormat(request.query.zone ?? 'UTC');
      return statsOf(db, request.userId, book, today, dayOf);
    },
  );
}
