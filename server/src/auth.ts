import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { LANGUAGE_PATTERN } from './format.js';

const COOKIE = 'session';
const SESSION_DAYS = 30;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const RHYTHMS = ['lento', 'normal', 'rapido', 'muy-rapido', 'ultrarrapido', 'personalizado'];

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
  }
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const normalizeEmail = (email: string) => email.trim().toLowerCase();

const credentials = {
  type: 'object',
  required: ['email', 'password'],
  additionalProperties: false,
  properties: {
    email: { type: 'string', maxLength: 254 },
    password: { type: 'string', maxLength: 200 },
  },
} as const;

function checkNewPassword(password: string) {
  if (password.length < 12) throw new AppError(400, 'La contraseña debe tener al menos 12 caracteres.');
}

export function authRoutes(app: FastifyInstance, db: Db, secureCookie: boolean) {
  // Failed attempts per email and address, kept in memory: enough for a single server.
  const failures = new Map<string, { count: number; until: number }>();

  const cookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: secureCookie,
  };

  async function startSession(reply: FastifyReply, userId: string) {
    const token = randomBytes(32).toString('base64url');
    await db.query('INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)', [hashToken(token), userId]);
    reply.setCookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 86400 });
  }

  async function profile(userId: string) {
    const { rows } = await db.query(
      `SELECT email, speak_language AS "speakLanguage", learn_language AS "learnLanguage", rhythm, correction,
              think_seconds AS think, calm_seconds AS calm, rest_seconds AS rest
       FROM users WHERE id = $1`,
      [userId],
    );
    return rows[0];
  }

  async function checkPassword(userId: string, password: string) {
    const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!rows[0] || !(await argon2.verify(rows[0].password_hash, password))) {
      throw new AppError(403, 'La contraseña actual no es correcta.');
    }
  }

  app.decorateRequest('userId', '');

  // Every API route needs a session unless it is declared public.
  app.addHook('onRequest', async (request: FastifyRequest, reply) => {
    if (!request.url.startsWith('/api/') || request.routeOptions.config.public) return;
    const token = request.cookies[COOKIE];
    if (token) {
      const { rows } = await db.query(
        `UPDATE sessions SET last_used_at = now()
         WHERE token_hash = $1 AND last_used_at > now() - make_interval(days => $2)
         RETURNING user_id`,
        [hashToken(token), SESSION_DAYS],
      );
      if (rows[0]) {
        request.userId = rows[0].user_id;
        reply.setCookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 86400 });
        return;
      }
    }
    throw new AppError(401, 'Entra en tu cuenta para continuar.');
  });

  app.post<{ Body: { email: string; password: string } }>(
    '/api/auth/register',
    { config: { public: true }, schema: { body: credentials } },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'El correo no es válido.');
      checkNewPassword(request.body.password);
      const hash = await argon2.hash(request.body.password, { type: argon2.argon2id });
      const { rows } = await db.query(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
        [email, hash],
      );
      if (!rows[0]) throw new AppError(409, 'Ya existe una cuenta con ese correo.');
      await startSession(reply, rows[0].id);
      reply.code(201);
      return profile(rows[0].id);
    },
  );

  app.post<{ Body: { email: string; password: string } }>(
    '/api/auth/login',
    { config: { public: true }, schema: { body: credentials } },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      const key = `${request.ip} ${email}`;
      const now = Date.now();
      let attempt = failures.get(key);
      if (attempt && attempt.until <= now) attempt = undefined;
      if (attempt && attempt.count >= MAX_FAILURES) {
        throw new AppError(429, 'Demasiados intentos. Espera 15 minutos.');
      }
      // Count before verifying, so parallel attempts cannot skip the limit.
      failures.set(key, { count: (attempt?.count ?? 0) + 1, until: now + LOCK_MS });
      const { rows } = await db.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
      if (!rows[0] || !(await argon2.verify(rows[0].password_hash, request.body.password))) {
        throw new AppError(401, 'El correo o la contraseña no son correctos.');
      }
      failures.delete(key);
      await startSession(reply, rows[0].id);
      return profile(rows[0].id);
    },
  );

  app.post('/api/auth/logout', { config: { public: true } }, async (request, reply) => {
    const token = request.cookies[COOKIE];
    if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
    reply.clearCookie(COOKIE, cookieOptions).code(204);
  });

  app.get('/api/me', async (request) => profile(request.userId));

  app.patch<{
    Body: {
      speakLanguage?: string;
      learnLanguage?: string;
      rhythm?: string;
      correction?: boolean;
      think?: number;
      calm?: number;
      rest?: number;
      password?: string;
      currentPassword?: string;
    };
  }>(
    '/api/me',
    {
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            speakLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            learnLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            rhythm: { type: 'string', enum: RHYTHMS },
            correction: { type: 'boolean' },
            think: { type: 'number', minimum: 0, maximum: 20 },
            calm: { type: 'number', minimum: 0.5, maximum: 20 },
            rest: { type: 'number', minimum: 0, maximum: 20 },
            password: { type: 'string', maxLength: 200 },
            currentPassword: { type: 'string', maxLength: 200 },
          },
        },
      },
    },
    async (request, reply) => {
      const { speakLanguage, learnLanguage, rhythm, correction, think, calm, rest, password, currentPassword } =
        request.body;
      if (password !== undefined) {
        checkNewPassword(password);
        await checkPassword(request.userId, currentPassword ?? '');
        const hash = await argon2.hash(password, { type: argon2.argon2id });
        await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [request.userId, hash]);
        await db.query('DELETE FROM sessions WHERE user_id = $1', [request.userId]);
        await startSession(reply, request.userId);
      }
      await db.query(
        `UPDATE users SET speak_language = coalesce($2, speak_language),
                          learn_language = coalesce($3, learn_language),
                          rhythm = coalesce($4, rhythm),
                          think_seconds = coalesce($5, think_seconds),
                          calm_seconds = coalesce($6, calm_seconds),
                          rest_seconds = coalesce($7, rest_seconds),
                          correction = coalesce($8, correction) WHERE id = $1`,
        [request.userId, speakLanguage, learnLanguage, rhythm, think, calm, rest, correction].map((value) => value ?? null),
      );
      return profile(request.userId);
    },
  );

  app.delete<{ Body: { password: string } }>(
    '/api/me',
    {
      schema: {
        body: {
          type: 'object',
          required: ['password'],
          additionalProperties: false,
          properties: { password: { type: 'string', maxLength: 200 } },
        },
      },
    },
    async (request, reply) => {
      await checkPassword(request.userId, request.body.password);
      await db.query('DELETE FROM users WHERE id = $1', [request.userId]);
      reply.clearCookie(COOKIE, cookieOptions).code(204);
    },
  );
}
