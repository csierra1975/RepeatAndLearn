// «Conversación»: a short dialogue between two roles. The app says the other person's lines and the
// learner says their own. The dialogues are written by hand, in server/content/conversations.
import type { FastifyInstance } from 'fastify';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { ownership, VERDICT } from './progress.js';
import type { Speech } from './speech.js';
import { compare, gradeOf, type Grade } from './scoring.js';

type Texts = Record<string, string>;
export interface Dialogue {
  id: string;
  title: Texts;
  roles: { a: Texts; b: Texts };
  lines: ({ who: 'a' | 'b' } & Texts)[];
}
/** By the situation of a book. */
export type Conversations = Map<string, Dialogue[]>;

export function conversationRoutes(app: FastifyInstance, db: Db, speech: Speech, conversations: Conversations) {
  const { ownBook, ownCourse } = ownership(db);

  /** The dialogues of a book that are written in both languages being practised. */
  async function dialoguesOf(userId: string, bookId: string) {
    const { rows } = await db.query(
      `SELECT b.situation, u.speak_language AS speak, u.learn_language AS learn
       FROM books b JOIN users u ON u.id = $2 WHERE b.id = $1`,
      [bookId, userId],
    );
    const { situation, speak, learn } = rows[0] as { situation: string; speak: string; learn: string };
    const list = (conversations.get(situation) ?? [])
      .filter((one) => one.lines.every((line) => line[speak] && line[learn]))
      .map((one) => ({
        id: one.id,
        title: one.title[speak] ?? one.id,
        roles: { a: one.roles.a[speak] ?? 'A', b: one.roles.b[speak] ?? 'B' },
        lines: one.lines.map((line) => ({ who: line.who, source: line[speak]!, target: line[learn]! })),
      }));
    return { speak, learn, list };
  }

  app.get<{ Params: { id: string } }>('/api/books/:id/conversations', async (request) => {
    const bookId = await ownBook(request.userId, request.params.id);
    return (await dialoguesOf(request.userId, bookId)).list;
  });

  app.get<{ Params: { id: string; dialogue: string; line: number } }>(
    '/api/books/:id/conversations/:dialogue/:line/audio',
    { schema: { params: { type: 'object', properties: { line: { type: 'integer', minimum: 0 } } } } },
    async (request, reply) => {
      const bookId = await ownBook(request.userId, request.params.id);
      const { learn, list } = await dialoguesOf(request.userId, bookId);
      const line = list.find((one) => one.id === request.params.dialogue)?.lines[request.params.line];
      if (!line) throw new AppError(404, 'No encontramos esa frase.');
      const audio = await speech.say(learn, line.target);
      reply.type('audio/wav');
      return audio;
    },
  );

  app.post<{ Body: { bookId: string; dialogue: string; line: number; courseId?: string; answer?: string; grade?: Grade } }>(
    '/api/conversations',
    {
      schema: {
        body: {
          type: 'object',
          required: ['bookId', 'dialogue', 'line'],
          additionalProperties: false,
          properties: {
            bookId: { type: 'string' },
            dialogue: { type: 'string', maxLength: 64 },
            line: { type: 'integer', minimum: 0 },
            courseId: { type: 'string' },
            answer: { type: 'string', maxLength: 1000 },
            grade: { type: 'string', enum: ['bien', 'casi', 'repetir'] },
          },
        },
      },
    },
    async (request) => {
      const { dialogue, line, answer, grade } = request.body;
      const bookId = await ownBook(request.userId, request.body.bookId);
      const course = await ownCourse(request.userId, request.body.courseId);
      const { speak, learn, list } = await dialoguesOf(request.userId, bookId);
      const said = list.find((one) => one.id === dialogue)?.lines[line];
      if (!said) throw new AppError(404, 'No encontramos esa frase.');
      const written = answer?.trim();
      if (!written && !grade) throw new AppError(400, 'Escribe la frase.');
      const compared = written ? compare(said.target, written, learn) : null;
      const score = compared ? compared.score : VERDICT[grade!];
      await db.query(
        `INSERT INTO conversation_results (user_id, book_id, course_id, dialogue, line, speak, learn, score)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [request.userId, bookId, course, dialogue, line, speak, learn, score],
      );
      return { score, grade: gradeOf(score), words: compared?.words ?? [] };
    },
  );

  // The last mark of each line practised, in the same shape as the summary of «Oído».
  app.get<{ Params: { id: string }; Querystring: { course?: string } }>(
    '/api/books/:id/conversations/summary',
    { schema: { querystring: { type: 'object', properties: { course: { type: 'string' } } } } },
    async (request) => {
      const bookId = await ownBook(request.userId, request.params.id);
      const course = await ownCourse(request.userId, request.query.course);
      const { speak, learn, list } = await dialoguesOf(request.userId, bookId);
      const { rows: marks } = await db.query(
        `SELECT DISTINCT ON (dialogue, line) dialogue, line, score FROM conversation_results
         WHERE user_id = $1 AND book_id = $2 AND speak = $3 AND learn = $4 AND ($5::uuid IS NULL OR course_id = $5)
         ORDER BY dialogue, line, id DESC`,
        [request.userId, bookId, speak, learn, course],
      );
      const last = new Map(marks.map((mark) => [`${mark.dialogue}:${mark.line}`, mark.score as number]));
      // Either role can be taken, so every line counts.
      const all = list.flatMap((one) =>
        one.lines.map(({ source, target }, n) => ({ code: one.id, n, source, target, score: last.get(`${one.id}:${n}`) })),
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
