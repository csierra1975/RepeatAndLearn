// Notices to whoever develops the app: what fails, what could be better and what is missing.
// Only while it is in development. To take it away: this file and its line in app.ts, web/src/app/dev-notices.ts
// with what uses it, the line about it on the privacy page, its tests and a migration that drops «dev_notices».
import type { FastifyInstance } from 'fastify';
import type { Administrators } from './admin.js';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { limiter } from './limits.js';
import { stripInvisible } from './text.js';

const KINDS = ['bug', 'improvement', 'addition'];
const PAGE = 30;
const MIN = 5;
const MAX = 2000;

/** The description as it is kept: the lines the person wrote stay. */
const clean = (value: string) => stripInvisible(value).replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export function devNoticeRoutes(app: FastifyInstance, db: Db, { needAdmin }: Administrators) {
  const often = limiter(10, 10, 'Has enviado muchos avisos seguidos. Espera un poco y vuelve a intentarlo.');

  app.post<{ Body: { kind: string; description: string; page?: string } }>(
    '/api/dev-notices',
    {
      schema: {
        body: {
          type: 'object',
          required: ['kind', 'description'],
          additionalProperties: false,
          properties: {
            kind: { type: 'string', enum: KINDS },
            // Room for spaces that will be taken out; the real limit is checked after that.
            description: { type: 'string', maxLength: MAX * 2 },
            page: { type: 'string', maxLength: 200 },
          },
        },
      },
    },
    async (request, reply) => {
      const description = clean(request.body.description);
      if (description.length < MIN) throw new AppError(400, 'Explica un poco más qué pasa o qué quieres.');
      if (description.length > MAX) throw new AppError(400, `La descripción no puede pasar de ${MAX} caracteres.`);
      often.use(request.userId);
      // Only the path: what follows «?» or «#» can be something the person searched for.
      const page = stripInvisible(request.body.page ?? '').split(/[?#]/)[0]!;
      await db.query('INSERT INTO dev_notices (user_id, kind, description, page) VALUES ($1, $2, $3, $4)', [
        request.userId,
        request.body.kind,
        description,
        page,
      ]);
      reply.code(201);
      return {};
    },
  );

  app.get<{ Querystring: { page: number } }>(
    '/api/admin/dev-notices',
    { schema: { querystring: { type: 'object', properties: { page: { type: 'integer', minimum: 1, maximum: 10000, default: 1 } } } } },
    async (request) => {
      await needAdmin(request.userId);
      const { rows } = await db.query(
        `SELECT n.id::int AS id, n.kind, n.description, n.page, n.created_at AS at, u.email
         FROM dev_notices n JOIN users u ON u.id = n.user_id ORDER BY n.id DESC LIMIT $1 OFFSET $2`,
        [PAGE + 1, (request.query.page - 1) * PAGE],
      );
      return { notices: rows.slice(0, PAGE), more: rows.length > PAGE };
    },
  );
}
