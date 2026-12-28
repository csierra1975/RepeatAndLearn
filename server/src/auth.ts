import { createHash, randomBytes, randomInt } from 'node:crypto';
import argon2 from 'argon2';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Administrators } from './admin.js';
import { transaction, type Db } from './db.js';
import { dayFormat } from './practice.js';
import { checkPublicName, setPublicName } from './market.js';
import { needLanguages, useLanguages } from './learnings.js';
import { AppError } from './errors.js';
import { limiter, visitor } from './limits.js';
import { LANGUAGE_PATTERN } from './format.js';
import type { Mailer } from './mail.js';
import { needCanPublish } from './admin.js';
import { rememberBlock, restoreBlock } from './moderation-records.js';
import type { PhraseFilter } from './phrase-filter.js';
import { needRoomForUsers, oneNewUserAtATime, readPaces, roomForUsers } from './settings.js';

const COOKIE = 'session';
const SESSION_DAYS = 30;
const LOCK_MINUTES = 15;
const RESET_MINUTES = 60;
const CONFIRM_HOURS = 24;
const CODE_MINUTES = 10;
const THEMES = ['entrenador', 'cuaderno', 'pista'];
const MODES = ['dia', 'noche', 'auto'];
const PDF_STYLES = ['clasico', 'banda', 'dibujo', 'calle'];
const RHYTHMS = ['lento', 'normal', 'rapido', 'muy-rapido', 'ultrarrapido', 'personalizado'];

/** Carries a ticket. Of no use from outside: tickets are made and spent inside the server. */
export const TICKET_HEADER = 'x-acting-ticket';

/**
 * Lets the server call its own routes for a person who has no session there: what an assistant does goes
 * through the same checks as the web. Each ticket is a secret that lasts for one call.
 */
export function actingTickets() {
  const people = new Map<string, string>();
  return {
    issue(userId: string) {
      const ticket = randomBytes(32).toString('base64url');
      people.set(ticket, userId);
      return ticket;
    },
    redeem(ticket: string | string[] | undefined) {
      if (typeof ticket !== 'string') return undefined;
      const userId = people.get(ticket);
      people.delete(ticket);
      return userId;
    },
  };
}

export type ActingTickets = ReturnType<typeof actingTickets>;

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
    /** Whether this session stays open after closing the browser. */
    remember: boolean;
  }
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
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

const tokenAndPassword = {
  type: 'object',
  required: ['token', 'password'],
  additionalProperties: false,
  properties: { token: { type: 'string', maxLength: 100 }, password: { type: 'string', maxLength: 200 } },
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
  filter: PhraseFilter;
  tickets: ActingTickets;
}

export function authRoutes(app: FastifyInstance, db: Db, { secureCookie, mailer, appUrl, admins, filter, tickets }: AuthOptions) {
  const tooMany = `Demasiados intentos. Espera ${LOCK_MINUTES} minutos.`;
  const tooManyMails = 'Has pedido demasiados correos. Espera una hora y vuelve a intentarlo.';
  // Wrong passwords: for one account, for all those tried from one place, and once inside.
  const failures = limiter(5, LOCK_MINUTES, tooMany);
  const failuresFrom = limiter(30, LOCK_MINUTES, tooMany);
  const wrongPasswords = limiter(5, LOCK_MINUTES, tooMany);
  // Emails asked for: from one place, and to one address.
  const mailsFrom = limiter(20, 60, tooManyMails);
  const registrationsTo = limiter(5, 60, tooManyMails);
  const resetsTo = limiter(1, 1);
  // Codes of the second step: how many are sent, and how many tries one has.
  const codesTo = limiter(5, 60, tooManyMails);
  const codeTries = limiter(5, CODE_MINUTES, 'Demasiados intentos. Vuelve a entrar para recibir otro código.');
  /** Compared when there is no account, so the answer takes as long as when there is one. */
  const nobody = argon2.hash(randomBytes(32), { type: argon2.argon2id });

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
    await db.query('DELETE FROM registrations WHERE expires_at <= now()');
    await db.query('DELETE FROM login_codes WHERE expires_at <= now()');
    const token = randomBytes(32).toString('base64url');
    await db.query('INSERT INTO sessions (token_hash, user_id, remember) VALUES ($1, $2, $3)', [hashToken(token), userId, remember]);
    sendCookie(reply, token, remember);
  }

  async function profile(userId: string) {
    const { rows } = await db.query(
      `SELECT u.id, u.email, u.public_name AS "publicName", u.public_name_locked AS "publicNameLocked", u.base_language AS "baseLanguage", u.default_language AS "defaultLanguage", u.speak_language AS "speakLanguage", u.learn_language AS "learnLanguage",
              u.learning_id AS "learningId", l.daily_goal AS "dailyGoal", u.rhythm, u.correction, u.theme, u.mode, u.pdf_style AS "pdfStyle",
              u.blocked_at IS NOT NULL AS blocked, u.think_seconds AS think, u.guide_reminder AS "guideReminder"
       FROM users u JOIN learnings l ON l.id = u.learning_id WHERE u.id = $1`,
      [userId],
    );
    return { ...rows[0], paces: await readPaces(db), ...(await admins.roles(userId)) };
  }

  async function checkPassword(userId: string, password: string) {
    wrongPasswords.use(userId);
    const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!rows[0] || !(await argon2.verify(rows[0].password_hash, password))) {
      throw new AppError(403, 'La contraseña actual no es correcta.');
    }
    wrongPasswords.forget(userId);
  }

  app.decorateRequest('userId', '');
  app.decorateRequest('remember', false);

  // Every API route needs a session unless it is declared public. It is the route that counts, not the address
  // as it was written: «/%61pi/me» is also «/api/me».
  app.addHook('onRequest', async (request: FastifyRequest, reply) => {
    if (!request.routeOptions.url?.startsWith('/api/') || request.routeOptions.config.public) return;
    const acting = tickets.redeem(request.headers[TICKET_HEADER]);
    if (acting) {
      request.userId = acting;
      return;
    }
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

  // Not awaited where it is used: the answer must take as long whether or not the account exists.
  function sendMail(request: FastifyRequest, to: string, subject: string, text: string) {
    mailer.send(to, subject, text).catch((error) => request.log.error(error, 'No se ha podido enviar el correo'));
  }

  // Asked before showing the form, so nobody fills it in for nothing.
  app.get('/api/auth/register', { config: { public: true } }, async () => ({ open: await roomForUsers(db) }));

  // Always answers the same, so it cannot be used to find out who has an account.
  app.post<{ Body: { email: string; password: string; remember?: boolean; baseLanguage?: string; speakLanguage?: string; learnLanguage?: string } }>(
    '/api/auth/register',
    { config: { public: true }, schema: { body: registration } },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'El correo no es válido.');
      checkNewPassword(request.body.password);
      const speakLanguage = request.body.baseLanguage ?? request.body.speakLanguage ?? 'es';
      const learnLanguage = request.body.learnLanguage ?? (speakLanguage === 'en' ? 'es' : 'en');
      needLanguages(speakLanguage, learnLanguage);
      mailsFrom.use(visitor(request.ip));
      registrationsTo.use(email);
      // Before looking for the account, so this does not tell who has one either.
      await needRoomForUsers(db);
      const hash = await argon2.hash(request.body.password, { type: argon2.argon2id });
      reply.code(202);
      const { rows } = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
      if (rows[0]) {
        sendMail(request, email, 'Ya tienes una cuenta en RepeatAndLearn',
          `Alguien ha intentado crear una cuenta con este correo, pero ya tienes una.\n\nPara entrar: ${appUrl}/entrar\nSi has olvidado la contraseña: ${appUrl}/olvidada\n\nSi no has sido tú, no hagas nada.`);
        return { sent: true };
      }
      const token = randomBytes(32).toString('base64url');
      await db.query(
        `INSERT INTO registrations (token_hash, email, password_hash, speak_language, learn_language, remember, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, now() + make_interval(hours => $7))`,
        [hashToken(token), email, hash, speakLanguage, learnLanguage, request.body.remember ?? false, CONFIRM_HOURS],
      );
      sendMail(request, email, 'Confirma tu correo para entrar en RepeatAndLearn',
        `Para terminar de crear tu cuenta, abre este enlace antes de ${CONFIRM_HOURS} horas y escribe la contraseña que has elegido:\n\n${appUrl}/confirmar#${token}\n\nSi no has sido tú, no hagas nada: no se creará ninguna cuenta.`);
      return { sent: true };
    },
  );

  // The password is asked for again: whoever opens the link must also be who chose it. Otherwise, opening one
  // that somebody else asked for would give them an account with this email.
  app.post<{ Body: { token: string; password: string } }>(
    '/api/auth/register/confirm',
    { config: { public: true }, schema: { body: tokenAndPassword } },
    async (request, reply) => {
      const from = visitor(request.ip);
      const tokenHash = hashToken(request.body.token);
      const { rows } = await db.query(
        `SELECT email, password_hash AS hash, speak_language AS speak, learn_language AS learn, remember
         FROM registrations WHERE token_hash = $1 AND expires_at > now()`,
        [tokenHash],
      );
      const asked = rows[0];
      if (!asked) throw new AppError(400, 'El enlace ha caducado o ya se ha usado. Entra en tu cuenta o vuelve a crearla.');
      failuresFrom.use(from);
      failures.use(tokenHash);
      if (!(await argon2.verify(asked.hash, request.body.password))) {
        throw new AppError(403, 'Esa no es la contraseña que elegiste al crear la cuenta.');
      }
      failuresFrom.giveBack(from);
      failures.forget(tokenHash);
      const userId = await transaction(db, async (tx) => {
        // The last place may have gone since the email was sent. The link goes on working in case there is room later.
        await oneNewUserAtATime(tx);
        await needRoomForUsers(tx);
        const { rows: made } = await tx.query(
          'INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
          [asked.email, asked.hash],
        );
        if (!made[0]) throw new AppError(409, 'Ya existe una cuenta con ese correo.');
        await useLanguages(tx, made[0].id, asked.speak, asked.learn);
        await tx.query('UPDATE users SET base_language = $2, default_language = $3 WHERE id = $1', [made[0].id, asked.speak, asked.learn]);
        await tx.query('DELETE FROM registrations WHERE email = $1', [asked.email]);
        await restoreBlock(tx, made[0].id, asked.email);
        return made[0].id as string;
      });
      await startSession(reply, userId, asked.remember);
      reply.code(201);
      return profile(userId);
    },
  );

  app.post<{ Body: { email: string; password: string; remember?: boolean } }>(
    '/api/auth/login',
    { config: { public: true }, schema: { body: credentials } },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      const from = visitor(request.ip);
      const key = `${from} ${email}`;
      // Counted before verifying, so parallel attempts cannot skip the limit.
      failures.use(key);
      failuresFrom.use(from);
      const { rows } = await db.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
      const right = await argon2.verify(rows[0]?.password_hash ?? (await nobody), request.body.password);
      if (!rows[0] || !right) {
        throw new AppError(401, 'El correo o la contraseña no son correctos. Si acabas de crear la cuenta, abre antes el enlace que te hemos enviado.');
      }
      failures.forget(key);
      failuresFrom.giveBack(from);
      // Who administers can do more harm with a stolen password, so it is not enough.
      if (await admins.isAdmin(rows[0].id)) return askCode(request, rows[0].id, email, request.body.remember ?? false);
      await startSession(reply, rows[0].id, request.body.remember ?? false);
      return profile(rows[0].id);
    },
  );

  async function askCode(request: FastifyRequest, userId: string, email: string, remember: boolean) {
    codesTo.use(email);
    const token = randomBytes(32).toString('base64url');
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await db.query('DELETE FROM login_codes WHERE user_id = $1', [userId]);
    await db.query(
      `INSERT INTO login_codes (token_hash, user_id, code_hash, remember, expires_at)
       VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5))`,
      // Hashed with the token, which is not kept, so the six figures cannot be tried against the database.
      [hashToken(token), userId, hashToken(`${token} ${code}`), remember, CODE_MINUTES],
    );
    sendMail(request, email, 'Tu código para entrar en RepeatAndLearn',
      `Tu código es ${code}. Sirve durante ${CODE_MINUTES} minutos.\n\nSi no has sido tú, cambia tu contraseña: alguien la sabe.`);
    return { codeToken: token };
  }

  app.post<{ Body: { token: string; code: string } }>(
    '/api/auth/login/code',
    {
      config: { public: true },
      schema: {
        body: {
          type: 'object',
          required: ['token', 'code'],
          additionalProperties: false,
          properties: { token: { type: 'string', maxLength: 100 }, code: { type: 'string', maxLength: 20 } },
        },
      },
    },
    async (request, reply) => {
      const tokenHash = hashToken(request.body.token);
      codeTries.use(tokenHash);
      const right = hashToken(`${request.body.token} ${request.body.code.replace(/\s/g, '')}`);
      // Deleting and reading in one step means a code works only once.
      const { rows } = await db.query(
        'DELETE FROM login_codes WHERE token_hash = $1 AND code_hash = $2 AND expires_at > now() RETURNING user_id, remember',
        [tokenHash, right],
      );
      if (!rows[0]) throw new AppError(401, 'El código no es correcto o ha caducado.');
      codeTries.forget(tokenHash);
      await startSession(reply, rows[0].user_id, rows[0].remember);
      return profile(rows[0].user_id);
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
      mailsFrom.use(visitor(request.ip));
      reply.code(204);
      if (!resetsTo.take(email)) return;
      const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
      if (!rows[0]) return;
      const token = randomBytes(32).toString('base64url');
      await db.query('DELETE FROM password_resets WHERE user_id = $1 OR expires_at < now()', [rows[0].id]);
      await db.query(
        `INSERT INTO password_resets (token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + make_interval(mins => $3))`,
        [hashToken(token), rows[0].id, RESET_MINUTES],
      );
      // The token goes after "#", which browsers never send to a server, so it stays out of logs.
      sendMail(request, email, 'Cambia tu contraseña de RepeatAndLearn',
        `Para elegir una contraseña nueva, abre este enlace antes de una hora:\n\n${appUrl}/restablecer#${token}\n\nSi no lo has pedido, no hagas nada.`);
    },
  );

  app.post<{ Body: { token: string; password: string } }>(
    '/api/auth/password-reset/confirm',
    {
      config: { public: true },
      schema: { body: tokenAndPassword },
    },
    async (request, reply) => {
      checkNewPassword(request.body.password);
      // Deleting and reading in one step means a link works only once.
      const { rows } = await db.query(
        'DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id',
        [hashToken(request.body.token)],
      );
      if (!rows[0]) throw new AppError(400, 'El enlace ha caducado o ya se ha usado. Pide otro.');
      const hash = await argon2.hash(request.body.password, { type: argon2.argon2id });
      await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [rows[0].user_id, hash]);
      await db.query('DELETE FROM sessions WHERE user_id = $1', [rows[0].user_id]);
      // Whoever knew the old password could have connected an assistant of their own.
      await db.query('DELETE FROM assistants WHERE user_id = $1', [rows[0].user_id]);
      await db.query('DELETE FROM assistant_codes WHERE user_id = $1', [rows[0].user_id]);
      await db.query('DELETE FROM login_codes WHERE user_id = $1', [rows[0].user_id]);
      reply.code(204);
    },
  );

  app.post('/api/auth/logout', { config: { public: true } }, async (request, reply) => {
    const token = request.cookies[COOKIE];
    if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
    reply.clearCookie(COOKIE, cookieOptions).code(204);
  });

  app.get('/api/me', async (request) => profile(request.userId));

  // Asked before saving a nick, to say whether it is free while it can still be thought over.
  app.get<{ Querystring: { name: string } }>(
    '/api/me/nick',
    { schema: { querystring: { type: 'object', required: ['name'], properties: { name: { type: 'string', maxLength: 200 } } } } },
    async (request) => {
      await needCanPublish(db, request.userId);
      const { rows } = await db.query('SELECT base_language AS base FROM users WHERE id = $1', [request.userId]);
      await filter.checkText([rows[0].base], request.query.name);
      return { name: await checkPublicName(db, request.userId, request.query.name) };
    },
  );

  app.patch<{
    Body: {
      speakLanguage?: string;
      learnLanguage?: string;
      defaultLanguage?: string;
      rhythm?: string;
      correction?: boolean;
      theme?: string;
      mode?: string;
      pdfStyle?: string;
      dailyGoal?: number;
      think?: number;
      password?: string;
      currentPassword?: string;
      publicName?: string;
      guideReminder?: boolean;
      timeZone?: string;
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
            defaultLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            rhythm: { type: 'string', enum: RHYTHMS },
            correction: { type: 'boolean' },
            theme: { type: 'string', enum: THEMES },
            mode: { type: 'string', enum: MODES },
            pdfStyle: { type: 'string', enum: PDF_STYLES },
            dailyGoal: { type: 'integer', minimum: 5, maximum: 500 },
            think: { type: 'number', minimum: 0, maximum: 20 },
            password: { type: 'string', maxLength: 200 },
            currentPassword: { type: 'string', maxLength: 200 },
            publicName: { type: 'string', maxLength: 200 },
            guideReminder: { type: 'boolean' },
            timeZone: { type: 'string', maxLength: 60 },
          },
        },
      },
    },
    async (request, reply) => {
      const {
        speakLanguage, learnLanguage, defaultLanguage, rhythm, correction, theme, mode, pdfStyle, dailyGoal, think, password, currentPassword, publicName,
        guideReminder, timeZone,
      } = request.body;
      if (defaultLanguage !== undefined) {
        const { rows } = await db.query('SELECT base_language AS base FROM users WHERE id = $1', [request.userId]);
        needLanguages(rows[0].base, defaultLanguage);
      }
      // Refuses a zone that does not exist.
      if (timeZone !== undefined) dayFormat(timeZone);
      // Judged before anything is changed. A blocked person's name is not changed for another one.
      if (publicName !== undefined) {
        await needCanPublish(db, request.userId);
        const { rows } = await db.query('SELECT base_language AS base FROM users WHERE id = $1', [request.userId]);
        await filter.checkText([rows[0].base], publicName);
        // Also judged first, so a locked or taken nick leaves the rest of the request undone.
        await checkPublicName(db, request.userId, publicName);
      }
      if (password !== undefined) {
        checkNewPassword(password);
        await checkPassword(request.userId, currentPassword ?? '');
        const hash = await argon2.hash(password, { type: argon2.argon2id });
        await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [request.userId, hash]);
        await db.query('DELETE FROM sessions WHERE user_id = $1', [request.userId]);
        await db.query('DELETE FROM assistants WHERE user_id = $1', [request.userId]);
        await db.query('DELETE FROM assistant_codes WHERE user_id = $1', [request.userId]);
        await db.query('DELETE FROM password_resets WHERE user_id = $1', [request.userId]);
        await db.query('DELETE FROM login_codes WHERE user_id = $1', [request.userId]);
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
                          correction = coalesce($4, correction),
                          theme = coalesce($5, theme),
                          mode = coalesce($6, mode),
                          default_language = coalesce($7, default_language),
                          pdf_style = coalesce($8, pdf_style),
                          guide_reminder = coalesce($9, guide_reminder),
                          time_zone = coalesce($10, time_zone) WHERE id = $1`,
        [request.userId, rhythm, think, correction, theme, mode, defaultLanguage, pdfStyle, guideReminder, timeZone].map((value) => value ?? null),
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
      await rememberBlock(db, request.userId);
      await db.query('DELETE FROM users WHERE id = $1', [request.userId]);
      reply.clearCookie(COOKIE, cookieOptions).code(204);
    },
  );
}
