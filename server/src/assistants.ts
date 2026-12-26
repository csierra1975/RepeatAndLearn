// AI assistants connected to an account (MCP). A program registers itself, the person accepts it in the web
// with their own session, and the program gets keys of its own: it never sees the password. This is OAuth 2.1
// as MCP asks for it: https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { hashToken, type ActingTickets } from './auth.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { cleanText } from './format.js';
import { limiter, visitor } from './limits.js';
import { mcpHandler } from './mcp.js';
import { assistantsAllowed } from './settings.js';

const CODE_MINUTES = 5;
const ACCESS_MINUTES = 60;
/** An assistant not used in this time has to be connected again. */
const REFRESH_DAYS = 60;
/** A key asked for again straight away is an answer that got lost, not somebody who has stolen it. */
const RETRY_SECONDS = 60;
/** Programs that nobody has connected are forgotten. */
const CLIENT_DAYS = 30;
const MAX_ASSISTANTS = 20;
const READ = 'leer';
const CREATE = 'crear';
const MAX_BODY = 3 * 1024 * 1024;

export interface AssistantOptions {
  /** Public address of the app. Never taken from the request. */
  appUrl: string;
  tickets: ActingTickets;
}

/** An error as OAuth programs expect it. */
class OAuthProblem extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const newToken = () => randomBytes(32).toString('base64url');
const isLoopback = ({ protocol, hostname }: URL) => protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname);

/** An address the person can be sent back to: a secure one, or a program on their own computer. */
function redirectAddress(value: unknown): URL | null {
  if (typeof value !== 'string' || value.length > 2000 || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.hash || url.username || url.password) return null;
  return url.protocol === 'https:' || isLoopback(url) ? url : null;
}

/** The same address as one that was registered. Programs on a computer use a different port each time. */
function registered(uris: string[], value: string) {
  if (uris.includes(value)) return true;
  const url = redirectAddress(value);
  if (!url || !isLoopback(url)) return false;
  return uris.some((uri) => {
    const known = new URL(uri);
    return isLoopback(known) && known.hostname === url.hostname && known.pathname === url.pathname && known.search === url.search;
  });
}

interface Asked {
  client_id: string;
  redirect_uri: string;
  response_type?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  scope?: string;
  state?: string;
  resource?: string;
}
const text = (maxLength: number) => ({ type: 'string', maxLength }) as const;
const askedProperties = {
  client_id: text(100),
  redirect_uri: text(2000),
  response_type: text(50),
  code_challenge: text(200),
  code_challenge_method: text(20),
  scope: text(500),
  state: text(4000),
  resource: text(500),
} as const;

export async function assistantRoutes(app: FastifyInstance, db: Db, { appUrl, tickets }: AssistantOptions) {
  const issuer = appUrl.replace(/\/+$/, '');
  const resource = `${issuer}/mcp`;
  const metadataUrl = `${issuer}/.well-known/oauth-protected-resource/mcp`;
  // Many people share the address their assistant's company calls from.
  const registrations = limiter(100, 60);
  const calls = limiter(120, 1, 'El asistente ha hecho muchas peticiones seguidas. Espera un minuto.');
  const handle = mcpHandler(app, { appUrl: issuer, tickets });

  /** While assistants are off, none of this exists. */
  async function needAllowed() {
    if (!(await assistantsAllowed(db))) throw new AppError(404, 'Conectar asistentes no está activado.');
  }

  // --- What the person sees in the web ---

  /** Checks what the program asks for. Until its address is known to be its own, nobody is sent anywhere. */
  async function check(asked: Asked) {
    const { rows } = await db.query('SELECT id, name, redirect_uris AS uris FROM assistant_clients WHERE id = $1', [asked.client_id]);
    if (!rows[0] || !registered(rows[0].uris, asked.redirect_uri)) {
      throw new AppError(400, 'Este enlace no es válido. Vuelve a empezar la conexión desde tu asistente.');
    }
    const back = new URL(asked.redirect_uri);
    const right =
      asked.response_type === 'code' &&
      asked.code_challenge_method === 'S256' &&
      /^[\w-]{43}$/.test(asked.code_challenge ?? '') &&
      (asked.resource === undefined || asked.resource.replace(/\/+$/, '') === resource);
    if (!right) throw new AppError(400, 'Tu asistente no ha pedido la conexión como hace falta. Vuelve a empezar desde él.');
    const scopes = asked.scope?.split(' ') ?? [];
    return { name: rows[0].name as string, back, create: !asked.scope || scopes.includes(CREATE) || !scopes.includes(READ) };
  }

  app.get<{ Querystring: Asked }>(
    '/api/assistants/request',
    { schema: { querystring: { type: 'object', required: ['client_id', 'redirect_uri'], properties: askedProperties } } },
    async (request) => {
      await needAllowed();
      const { name, back, create } = await check(request.query);
      return { name, host: back.hostname, local: isLoopback(back), create };
    },
  );

  app.post<{ Body: Asked & { allow: boolean; create?: boolean } }>(
    '/api/assistants/request',
    {
      schema: {
        body: {
          type: 'object',
          required: ['client_id', 'redirect_uri', 'allow'],
          properties: { ...askedProperties, allow: { type: 'boolean' }, create: { type: 'boolean' } },
        },
      },
    },
    async (request) => {
      await needAllowed();
      const { allow, create = false, ...asked } = request.body;
      const { back, create: offered } = await check(asked);
      if (allow) {
        // Those whose keys have run out are no longer connected.
        await db.query(
          'DELETE FROM assistants a WHERE user_id = $1 AND NOT EXISTS (SELECT 1 FROM assistant_tokens t WHERE t.assistant_id = a.id AND t.expires_at > now())',
          [request.userId],
        );
        const { rows } = await db.query('SELECT count(*)::int AS total FROM assistants WHERE user_id = $1', [request.userId]);
        if (rows[0].total >= MAX_ASSISTANTS) {
          throw new AppError(400, `Puedes tener ${MAX_ASSISTANTS} asistentes conectados como mucho. Desconecta alguno en «Mi cuenta».`);
        }
        const code = newToken();
        await db.query('DELETE FROM assistant_codes WHERE expires_at <= now()');
        await db.query(
          `INSERT INTO assistant_codes (code_hash, client_id, user_id, redirect_uri, challenge, can_create, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, now() + make_interval(mins => $7))`,
          [hashToken(code), asked.client_id, request.userId, asked.redirect_uri, asked.code_challenge, create && offered, CODE_MINUTES],
        );
        back.searchParams.set('code', code);
      } else {
        back.searchParams.set('error', 'access_denied');
      }
      if (asked.state !== undefined) back.searchParams.set('state', asked.state);
      back.searchParams.set('iss', issuer);
      return { to: back.href };
    },
  );

  app.get('/api/assistants', async (request) => {
    const { rows } = await db.query(
      `SELECT a.id, c.name, a.can_create AS create, a.created_at AS "createdAt", a.last_used_at AS "lastUsedAt"
       FROM assistants a JOIN assistant_clients c ON c.id = a.client_id
       WHERE a.user_id = $1 AND EXISTS (SELECT 1 FROM assistant_tokens t WHERE t.assistant_id = a.id AND t.expires_at > now())
       ORDER BY a.created_at DESC`,
      [request.userId],
    );
    return { allowed: await assistantsAllowed(db), address: resource, assistants: rows };
  });

  app.delete<{ Params: { id: string } }>(
    '/api/assistants/:id',
    { schema: { params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } } } },
    async (request, reply) => {
      await db.query('DELETE FROM assistants WHERE id = $1 AND user_id = $2', [request.params.id, request.userId]);
      reply.code(204);
    },
  );

  // --- What the programs talk to ---

  async function giveKeys(tx: Tx, assistant: { id: string; create: boolean }) {
    const access = newToken();
    const refresh = newToken();
    await tx.query(
      `INSERT INTO assistant_tokens (token_hash, assistant_id, refresh, expires_at)
       VALUES ($1, $3, false, now() + make_interval(mins => $4)), ($2, $3, true, now() + make_interval(days => $5))`,
      [hashToken(access), hashToken(refresh), assistant.id, ACCESS_MINUTES, REFRESH_DAYS],
    );
    return {
      access_token: access,
      token_type: 'Bearer',
      expires_in: ACCESS_MINUTES * 60,
      refresh_token: refresh,
      scope: assistant.create ? `${READ} ${CREATE}` : READ,
    };
  }

  /** The first keys, for a code that the person has just accepted. */
  async function fromCode(form: URLSearchParams) {
    const refused = new OAuthProblem('invalid_grant', 'The code is wrong, has expired or has been used.');
    // Deleting and reading in one step means a code works only once, whatever comes with it.
    const { rows } = await db.query(
      `DELETE FROM assistant_codes WHERE code_hash = $1 AND expires_at > now()
       RETURNING client_id AS client, user_id AS user, redirect_uri AS uri, challenge, can_create AS create`,
      [hashToken(form.get('code') ?? '')],
    );
    const code = rows[0];
    if (!code || code.client !== form.get('client_id') || code.uri !== form.get('redirect_uri')) throw refused;
    const proof = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
    if (proof.length !== code.challenge.length || !timingSafeEqual(Buffer.from(proof), Buffer.from(code.challenge))) throw refused;
    return transaction(db, async (tx) => {
      // The same program connected again takes the place of the connection it had.
      await tx.query('DELETE FROM assistants WHERE user_id = $1 AND client_id = $2', [code.user, code.client]);
      const { rows: made } = await tx.query(
        'INSERT INTO assistants (user_id, client_id, can_create) VALUES ($1, $2, $3) RETURNING id, can_create AS create',
        [code.user, code.client, code.create],
      );
      return giveKeys(tx, made[0]);
    });
  }

  /** The next keys. Each one to ask with works once: used again later, somebody else has it, and all of them go. */
  async function fromRefresh(form: URLSearchParams) {
    const answer = await transaction(db, async (tx) => {
      const { rows } = await tx.query(
        `SELECT a.id, a.can_create AS create, t.used_at < now() - make_interval(secs => $3) AS stolen
         FROM assistant_tokens t JOIN assistants a ON a.id = t.assistant_id
         WHERE t.token_hash = $1 AND t.refresh AND t.expires_at > now() AND a.client_id = $2 FOR UPDATE OF t`,
        [hashToken(form.get('refresh_token') ?? ''), form.get('client_id') ?? '', RETRY_SECONDS],
      );
      if (!rows[0]) return null;
      if (rows[0].stolen) {
        await tx.query('DELETE FROM assistants WHERE id = $1', [rows[0].id]);
        return null;
      }
      await tx.query('UPDATE assistant_tokens SET used_at = coalesce(used_at, now()) WHERE token_hash = $1', [
        hashToken(form.get('refresh_token')!),
      ]);
      await tx.query('DELETE FROM assistant_tokens WHERE assistant_id = $1 AND expires_at <= now()', [rows[0].id]);
      return giveKeys(tx, rows[0]);
    });
    if (!answer) throw new OAuthProblem('invalid_grant', 'Connect the assistant again.');
    return answer;
  }

  /** Whose key this is, noting that it has been used. */
  async function keyOf(request: FastifyRequest) {
    const token = request.headers.authorization?.match(/^Bearer ([\w-]{1,200})$/i)?.[1];
    if (!token) return null;
    const { rows } = await db.query(
      `UPDATE assistants a SET last_used_at = now() FROM assistant_tokens t
       WHERE t.token_hash = $1 AND NOT t.refresh AND t.expires_at > now() AND a.id = t.assistant_id
       RETURNING a.user_id AS "userId", a.can_create AS create`,
      [hashToken(token)],
    );
    return (rows[0] as { userId: string; create: boolean } | undefined) ?? null;
  }

  await app.register(async (programs) => {
    programs.addHook('onRequest', async (_request, reply) => {
      reply.header('cache-control', 'no-store');
      await needAllowed();
    });

    const protectedResource = {
      resource,
      authorization_servers: [issuer],
      scopes_supported: [READ, CREATE],
      bearer_methods_supported: ['header'],
      resource_name: 'RepeatAndLearn',
    };
    programs.get('/.well-known/oauth-protected-resource', async () => protectedResource);
    programs.get('/.well-known/oauth-protected-resource/mcp', async () => protectedResource);
    programs.get('/.well-known/oauth-authorization-server', async () => ({
      issuer,
      authorization_endpoint: `${issuer}/conectar`,
      token_endpoint: `${issuer}/oauth/token`,
      registration_endpoint: `${issuer}/oauth/register`,
      scopes_supported: [READ, CREATE],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'],
      code_challenge_methods_supported: ['S256'],
      authorization_response_iss_parameter_supported: true,
    }));

    await programs.register(async (oauth) => {
      // Only here: the rest of the app takes nothing that a form on another page could send.
      oauth.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 20_000 }, (_request, body, done) =>
        done(null, new URLSearchParams(body as string)),
      );
      oauth.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
        if (error instanceof OAuthProblem) return reply.code(400).send({ error: error.code, error_description: error.message });
        const status = error.statusCode ?? 500;
        if (status >= 500) request.log.error(error);
        const code = status === 429 ? 'temporarily_unavailable' : status >= 500 ? 'server_error' : 'invalid_request';
        return reply.code(status).send({ error: code });
      });

      oauth.post<{ Body: { redirect_uris?: unknown; client_name?: unknown } }>('/oauth/register', { bodyLimit: 20_000 }, async (request, reply) => {
        registrations.use(visitor(request.ip));
        const { redirect_uris: uris, client_name: said } = request.body ?? {};
        if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(redirectAddress)) {
          throw new OAuthProblem('invalid_redirect_uri', 'Use https addresses, or http ones on localhost.');
        }
        const name = (typeof said === 'string' ? cleanText(said).slice(0, 60) : '') || 'Asistente sin nombre';
        await db.query(
          `DELETE FROM assistant_clients c WHERE created_at < now() - make_interval(days => $1)
             AND NOT EXISTS (SELECT 1 FROM assistants a JOIN assistant_tokens t ON t.assistant_id = a.id
                             WHERE a.client_id = c.id AND t.expires_at > now())`,
          [CLIENT_DAYS],
        );
        const id = randomBytes(16).toString('base64url');
        await db.query('INSERT INTO assistant_clients (id, name, redirect_uris) VALUES ($1, $2, $3)', [id, name, uris]);
        return reply.code(201).send({
          client_id: id,
          client_id_issued_at: Math.floor(Date.now() / 1000),
          client_name: name,
          redirect_uris: uris,
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
          scope: `${READ} ${CREATE}`,
        });
      });

      oauth.post('/oauth/token', async (request) => {
        if (!(request.body instanceof URLSearchParams)) throw new OAuthProblem('invalid_request', 'Send the data as a form.');
        const form = request.body;
        if (form.get('grant_type') === 'authorization_code') return fromCode(form);
        if (form.get('grant_type') === 'refresh_token') return fromRefresh(form);
        throw new OAuthProblem('unsupported_grant_type', 'Use authorization_code or refresh_token.');
      });
    });

    const serve = async (request: FastifyRequest, reply: FastifyReply) => {
      const key = await keyOf(request);
      if (!key) {
        const problem = request.headers.authorization ? 'error="invalid_token", ' : '';
        return reply
          .code(401)
          .header('www-authenticate', `Bearer ${problem}resource_metadata="${metadataUrl}", scope="${READ} ${CREATE}"`)
          .send({ error: 'invalid_token' });
      }
      calls.use(key.userId);
      return reply.send(await handle(request, key));
    };
    programs.route({ method: ['GET', 'POST', 'DELETE'], url: '/mcp', bodyLimit: MAX_BODY, handler: serve });
  });
}
