// What the browser needs to report errors and use, and the two doors through which it does: the browser only
// ever talks to this server, which passes on to Sentry and PostHog, in the European Union. Without the keys
// there is nothing behind the doors and nothing leaves.
import { createHmac, randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { limiter, visitor } from './limits.js';
import { logFailure } from './log.js';
import { USAGE_EVENTS, USAGE_PROPERTIES } from './usage-events.js';

export interface Telemetry {
  /** DSN of the Sentry project of the web. */
  webDsn: string | null;
  environment: string;
  /** Project key of PostHog. */
  posthogKey: string | null;
  posthogHost: string;
}

export function telemetryFrom(env: Record<string, string | undefined>): Telemetry {
  return {
    webDsn: env['SENTRY_DSN_WEB'] || null,
    environment: env['SENTRY_ENVIRONMENT'] || 'production',
    posthogKey: env['POSTHOG_KEY'] || null,
    posthogHost: env['POSTHOG_HOST'] || 'https://eu.i.posthog.com',
  };
}

export const noTelemetry = telemetryFrom({});

/** An error of the browser is a few KB. */
const MAX_ENVELOPE = 200 * 1024;
const SEND_MS = 5000;

/** Where Sentry receives what is sent with that DSN. */
function ingest(dsn: string): string {
  const { protocol, host, pathname } = new URL(dsn);
  return `${protocol}//${host}/api${pathname}/envelope/`;
}

/** Who visits, without saying who: it changes every day and cannot be undone. The address is not sent. */
function dailyVisitor() {
  let day = '';
  let salt = Buffer.alloc(0);
  return (ip: string, agent: string) => {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) [day, salt] = [today, randomBytes(32)];
    return createHmac('sha256', salt).update(`${ip}\n${agent}`).digest('hex').slice(0, 32);
  };
}

/** Only the template of a page, such as /libros/:id: never a real address, which can carry an email. */
const PAGE = /^\/[a-z0-9:/-]{0,60}$/;

export async function telemetryRoutes(app: FastifyInstance, telemetry: Telemetry) {
  const { webDsn, environment, posthogKey, posthogHost } = telemetry;
  app.get('/api/telemetry', { config: { public: true } }, async () => ({
    errors: webDsn ? { dsn: webDsn, environment } : null,
    usage: !!posthogKey,
  }));

  const visitorOf = dailyVisitor();
  const events = limiter(120, 1);
  app.post<{ Body: { event: string; page: string; properties?: Record<string, unknown> } }>(
    '/api/t/uso',
    {
      config: { public: true },
      logLevel: 'warn',
      bodyLimit: 2048,
      schema: {
        body: {
          type: 'object',
          required: ['event', 'page'],
          properties: { event: { type: 'string', enum: [...USAGE_EVENTS] }, page: { type: 'string', maxLength: 61 }, properties: { type: 'object', maxProperties: 8 } },
        },
      },
    },
    async (request, reply) => {
      reply.code(204);
      const ip = visitor(request.ip);
      if (!posthogKey || !events.take(ip)) return;
      const { event, page, properties = {} } = request.body;
      // A listed name with a short value without spaces: a phrase or an email does not fit.
      const kept = Object.entries(properties).filter(
        ([name, value]) =>
          USAGE_PROPERTIES.has(name) &&
          (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'string' && /^[\wáéíóúñ-]{1,30}$/i.test(value))),
      );
      const body = {
        api_key: posthogKey,
        batch: [
          {
            event,
            timestamp: new Date().toISOString(),
            distinct_id: visitorOf(ip, request.headers['user-agent'] ?? ''),
            properties: {
              ...Object.fromEntries(kept),
              ...(PAGE.test(page) && { page }),
              // No profile of the person and no place worked out from an address.
              $process_person_profile: false,
              $geoip_disable: true,
            },
          },
        ],
      };
      // Nobody waits for it.
      fetch(`${posthogHost}/batch/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(SEND_MS) })
        .then((response) => {
          if (!response.ok) throw new Error(`PostHog answered ${response.status}`);
        })
        .catch((error) => logFailure('No se ha podido enviar el uso a PostHog', error));
    },
  );

  // Apart, because this one receives text and not JSON.
  await app.register(async (app) => {
    app.removeAllContentTypeParsers();
    app.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: MAX_ENVELOPE }, (_request, body, done) => done(null, body));
    const errors = limiter(30, 1);
    app.post<{ Body: Buffer }>('/api/t/errores', { config: { public: true }, logLevel: 'warn', bodyLimit: MAX_ENVELOPE }, async (request, reply) => {
      reply.code(204);
      if (!webDsn || !errors.take(visitor(request.ip)) || !Buffer.isBuffer(request.body)) return;
      // Only for our own project: this must not be a way to send things anywhere else.
      let dsn: unknown;
      try {
        dsn = JSON.parse(request.body.subarray(0, request.body.indexOf('\n')).toString()).dsn;
      } catch {}
      if (dsn !== webDsn) return reply.code(400).send();
      fetch(ingest(webDsn), { method: 'POST', headers: { 'content-type': 'application/x-sentry-envelope' }, body: new Uint8Array(request.body), signal: AbortSignal.timeout(SEND_MS) })
        .catch((error) => logFailure('No se ha podido enviar un error de la web a Sentry', error));
    });
  });
}
