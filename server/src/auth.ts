import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Administrators } from './admin.js';
import { transaction, type Db } from './db.js';
import { setPublicName } from './market.js';
import { useLanguages } from './learnings.js';
import { AppError } from './errors.js';
import { LANGUAGE_PATTERN } from './format.js';
import type { Mailer } from './mail.js';

const COOKIE = 'session';
const SESSION_DAYS = 30;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const RESET_MINUTES = 60;
const RESEND_MS = 60 * 1000;
const THEMES = ['entrenador', 'cuaderno', 'pista'];
const MODES = ['dia', 'noche', 'auto'];
const RHYTHMS = ['lento', 'normal', 'rapido', 'muy-rapido', 'ultrarrapido', 'personalizado'];

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
    /** Whether this session stays open after closing the browser. */
    remember: boolean;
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
    remember: { type: 'boolean' },
  },
} as const;

const registration = {
  ...credentials,
  properties: {
    ...credentials.properties,
    baseLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
    speakLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
    learnLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
  },
} as const;

function checkNewPassword(password: string) {
  if (password.length < 12) throw new AppError(400, 'La contraseña debe tener al menos 12 caracteres.');
}

export interface AuthOptions {
  secureCookie: boolean;
  mailer: Mailer;
  /** Public address of the app, used in emailed links. Never taken from the request. */
  appUrl: string;
  admins: Administrators;
}

export function authRoutes(app: FastifyInstance, db: Db, { secureCookie, mailer, appUrl, admins }: AuthOptions) {
  const lastReset = new Map<string, number>();
  // Failed attempts per email and address, kept in memory: enough for a single server.
  const failures = new Map<string, { count: number; until: number }>();

  const cookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: secureCookie,
  };

  /** Without «remember» the cookie has no date, so the browser drops it when it closes. */
  function sendCookie(reply: FastifyReply, token: string, remember: boolean) {
    reply.setCookie(COOKIE, token, remember ? { ...cookieOptions, maxAge: SESSION_DAYS * 86400 } : cookieOptions);
  }

  async function startSession(reply: FastifyReply, userId: string, remember: boolean) {
    // Sessions and links nobody can use any more are not kept.
    await db.query('DELETE FROM sessions WHERE last_used_at <= now() - make_interval(days => $1)', [SESSION_DAYS]);
    await db.query('DELETE FROM password_resets WHERE expires_at <= now()');
    const token = randomBytes(32).toString('base64url');
    await db.query('INSERT INTO sessions (token_hash, user_id, remember) VALUES ($1, $2, $3)', [hashToken(token), userId, remember]);
    sendCookie(reply, token, remember);
  }

  async function profile(userId: string) {
    const { rows } = await db.query(
      `SELECT u.email, u.public_name AS "publicName", u.base_language AS "baseLanguage", u.speak_language AS "speakLanguage", u.learn_language AS "learnLanguage",
              u.learning_id AS "learningId", l.daily_goal AS "dailyGoal", u.rhythm, u.correction, u.theme, u.mode,
              u.blocked_at IS NOT NULL AS blocked, u.think_seconds AS think, u.calm_seconds AS calm, u.rest_seconds AS rest
       FROM users u JOIN learnings l ON l.id = u.learning_id WHERE u.id = $1`,
      [userId],
    );
    return { ...rows[0], admin: await admins.isAdmin(userId) };
  }

  async function checkPassword(userId: string, password: string) {
    const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!rows[0] || !(await argon2.verify(rows[0].password_hash, password))) {
      throw new AppError(403, 'La contraseña actual no es correcta.');
    }
  }

  app.decorateRequest('userId', '');
  app.decorateRequest('remember', false);

  // Every API route needs a session unless it is declared public.
  app.addHook('onRequest', async (request: FastifyRequest, reply) => {
    if (!request.url.startsWith('/api/') || request.routeOptions.config.public) return;
    const token = request.cookies[COOKIE];
    if (token) {
      const { rows } = await db.query(
        `UPDATE sessions SET last_used_at = now()
         WHERE token_hash = $1 AND last_used_at > now() - make_interval(days => $2)
         RETURNING user_id, remember`,
        [hashToken(token), SESSION_DAYS],
      );
      if (rows[0]) {
        request.userId = rows[0].user_id;
        request.remember = rows[0].remember;
        if (request.remember) sendCookie(reply, token, true); // another 30 days from today
        return;
      }
    }
    throw new AppError(401, 'Entra en tu cuenta para continuar.');
  });

  app.post<{ Body: { email: string; password: string; remember?: boolean; baseLanguage?: string; speakLanguage?: string; learnLanguage?: string } }>(
    '/api/auth/register',
    { config: { public: true }, schema: { body: registration } },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'El correo no es válido.');
      checkNewPassword(request.body.password);
      const hash = await argon2.hash(request.body.password, { type: argon2.argon2id });
      const speakLanguage = request.body.baseLanguage ?? request.body.speakLanguage ?? 'es';
      const learnLanguage = request.body.learnLanguage ?? (speakLanguage === 'en' ? 'es' : 'en');
      const userId = await transaction(db, async (tx) => {
        const { rows } = await tx.query(
          'INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
          [email, hash],
        );
        if (!rows[0]) throw new AppError(409, 'Ya existe una cuenta con ese correo.');
        await useLanguages(tx, rows[0].id, speakLanguage, learnLanguage);
        await tx.query('UPDATE users SET base_language = $2 WHERE id = $1', [rows[0].id, speakLanguage]);
        return rows[0].id as string;
      });
      await startSession(reply, userId, request.body.remember ?? false);
      reply.code(201);
      return profile(userId);
    },
  );

  app.post<{ Body: { email: string; password: string; remember?: boolean } }>(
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
      await startSession(reply, rows[0].id, request.body.remember ?? false);
      return profile(rows[0].id);
    },
  );

  // Always answers the same, so it cannot be used to find out who has an account.
  app.post<{ Body: { email: string } }>(
    '/api/auth/password-reset',
    {
      config: { public: true },
      schema: {
        body: {
          type: 'object',
          required: ['email'],
          additionalProperties: false,
          properties: { email: { type: 'string', maxLength: 254 } },
        },
      },
    },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      reply.code(204);
      if ((lastReset.get(email) ?? 0) > Date.now() - RESEND_MS) return;
      lastReset.set(email, Date.now());
      const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
      if (!rows[0]) return;
      const token = randomBytes(32).toString('base64url');
      await db.query('DELETE FROM password_resets WHERE user_id = $1 OR expires_at < now()', [rows[0].id]);
      await db.query(
        `INSERT INTO password_resets (token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + make_interval(mins => $3))`,
        [hashToken(token), rows[0].id, RESET_MINUTES],
      );
      // Not awaited: the answer must take as long whether or not the account exists.
      // The token goes after "#", which browsers never send to a server, so it stays out of logs.
      mailer
        .send(
          email,
          'Cambia tu contraseña de RepeatAndLearn',
          `Para elegir una contraseña nueva, abre este enlace antes de una hora:\n\n${appUrl}/restablecer#${token}\n\nSi no lo has pedido, no hagas nada.`,
        )
        .catch((error) => request.log.error(error, 'No se ha podido enviar el correo'));
    },
  );

  app.post<{ Body: { token: string; password: string } }>(
    '/api/auth/password-reset/confirm',
    {
      config: { public: true },
      schema: {
        body: {
          type: 'object',
          required: ['token', 'password'],
          additionalProperties: false,
          properties: { token: { type: 'string', maxLength: 100 }, password: { type: 'string', maxLength: 200 } },
        },
      },
    },
    async (request, reply) => {
      checkNewPassword(request.body.password);
      const hash = await argon2.hash(request.body.password, { type: argon2.argon2id });
      // Deleting and reading in one step means a link works only once.
      const { rows } = await db.query(
        'DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id',
        [hashToken(request.body.token)],
      );
      if (!rows[0]) throw new AppError(400, 'El enlace ha caducado o ya se ha usado. Pide otro.');
      await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [rows[0].user_id, hash]);
      await db.query('DELETE FROM sessions WHERE user_id = $1', [rows[0].user_id]);
      reply.code(204);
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
      theme?: string;
      mode?: string;
      dailyGoal?: number;
      think?: number;
      calm?: number;
      rest?: number;
      password?: string;
      currentPassword?: string;
      publicName?: string;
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
            theme: { type: 'string', enum: THEMES },
            mode: { type: 'string', enum: MODES },
            dailyGoal: { type: 'integer', minimum: 5, maximum: 500 },
            think: { type: 'number', minimum: 0, maximum: 20 },
            calm: { type: 'number', minimum: 0.5, maximum: 20 },
            rest: { type: 'number', minimum: 0, maximum: 20 },
            password: { type: 'string', maxLength: 200 },
            currentPassword: { type: 'string', maxLength: 200 },
            publicName: { type: 'string', maxLength: 200 },
          },
        },
      },
    },
    async (request, reply) => {
      const { speakLanguage, learnLanguage, rhythm, correction, theme, mode, dailyGoal, think, calm, rest, password, currentPassword, publicName } =
        request.body;
      if (password !== undefined) {
        checkNewPassword(password);
        await checkPassword(request.userId, currentPassword ?? '');
        const hash = await argon2.hash(password, { type: argon2.argon2id });
        await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [request.userId, hash]);
        await db.query('DELETE FROM sessions WHERE user_id = $1', [request.userId]);
        await db.query('DELETE FROM password_resets WHERE user_id = $1', [request.userId]);
        await startSession(reply, request.userId, request.remember);
      }
      // Another pair of languages is another aprendizaje; the same pair the other way round is not.
      if (speakLanguage !== undefined || learnLanguage !== undefined) {
        await transaction(db, async (tx) => {
          const { rows } = await tx.query(
            'SELECT speak_language AS speak, learn_language AS learn FROM users WHERE id = $1 FOR UPDATE',
            [request.userId],
          );
          await useLanguages(tx, request.userId, speakLanguage ?? rows[0].speak, learnLanguage ?? rows[0].learn);
        });
      }
      if (publicName !== undefined) await setPublicName(db, request.userId, publicName);
      if (dailyGoal !== undefined) {
        await db.query('UPDATE learnings SET daily_goal = $2 WHERE id = (SELECT learning_id FROM users WHERE id = $1)', [
          request.userId,
          dailyGoal,
        ]);
      }
      await db.query(
        `UPDATE users SET rhythm = coalesce($2, rhythm),
                          think_seconds = coalesce($3, think_seconds),
                          calm_seconds = coalesce($4, calm_seconds),
                          rest_seconds = coalesce($5, rest_seconds),
                          correction = coalesce($6, correction),
                          theme = coalesce($7, theme),
                          mode = coalesce($8, mode) WHERE id = $1`,
        [request.userId, rhythm, think, calm, rest, correction, theme, mode].map((value) => value ?? null),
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
