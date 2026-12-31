import { join } from 'node:path';
import { existsSync } from 'node:fs';
import cookie from '@fastify/cookie';
import staticFiles from '@fastify/static';
import Fastify from 'fastify';
import { activityRoutes } from './activities.js';
import { adminRoutes, administrators } from './admin.js';
import type { Moderator } from './moderation.js';
import { phraseFilter, phraseFilterRoutes } from './phrase-filter.js';
import { devNoticeRoutes } from './dev-notices.js';
import { groupProgressRoutes } from './group-progress.js';
import { groupRoutes } from './groups.js';
import { assistantRoutes } from './assistants.js';
import { actingTickets, authRoutes } from './auth.js';
import { bookRoutes } from './books.js';
import { noDictionary, type Dictionary } from './dictionary.js';
import { notebookRoutes, type DescribeItem } from './notebook.js';
import { grammarRoutes, grammarItem, type Target } from './grammar.js';
import { matchText } from './grammar-match.js';
import { activityMarketRoutes } from './activity-market.js';
import { courseRoutes } from './courses.js';
import { studyRoutes } from './study.js';
import { studyPlanRoutes } from './study-plan.js';
import { studyTimeRoutes } from './study-time.js';
import { marketRoutes } from './market.js';
import { libraryRoutes } from './library.js';
import { learningRoutes } from './learnings.js';
import { quotaRoutes } from './quota.js';
import { practiceRoutes } from './practice.js';
import { progressRoutes } from './progress.js';
import { cardRoutes } from './cards.js';
import { conversationRoutes, type Dialogue } from './conversations.js';
import type { BookVariations } from './variations.js';
import { loadWritten } from './written.js';
import { sharedRecognizer, type Recognizer } from './recognizer.js';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { logFailure, reportFailure, useLog } from './log.js';
import type { Mailer } from './mail.js';
import type { Speech } from './speech.js';
import { transcriptionRoutes } from './transcription.js';
import { wordSearchRoutes } from './word-search.js';
import { noTelemetry, telemetryRoutes, type Telemetry } from './telemetry.js';
import { translationQueue } from './translations.js';
import type { Translator } from './translator.js';

const CONTENT_POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** How long the database has to answer before the app is said not to be well. */
const HEALTH_MS = 3000;

declare module 'fastify' {
  interface FastifyContextConfig {
    public?: boolean;
  }
}

export interface AppOptions {
  db: Db;
  speech: Speech;
  translator: Translator;
  recognizer: Recognizer;
  mailer: Mailer;
  dictionary?: Dictionary;
  /** Favourites that are not phrases of a book. */
  describeItem?: DescribeItem;
  appUrl?: string;
  /** Folder with the ready-made books of situations. */
  situationsDir?: string;
  secureCookie?: boolean;
  /** Emails of accounts that are always administrators, besides those made in the app. */
  admins?: string[];
  /** Judges whether phrases are appropriate, once the superadministrator turns it on. */
  moderator?: Moderator | null;
  /** Behind a proxy such as Caddy: takes the visitor's address from it. */
  trustProxy?: boolean;
  /** Folder with the built Angular app; omitted while developing. */
  webRoot?: string;
  logger?: boolean;
  /** Where errors and use of the web are sent; nowhere without keys. */
  telemetry?: Telemetry;
}

export async function buildApp({ db, speech, translator, recognizer, mailer, dictionary = noDictionary, describeItem, appUrl = 'http://localhost:3000', situationsDir, admins = [], moderator = null, secureCookie = false, trustProxy = false, webRoot, logger = false, telemetry = noTelemetry }: AppOptions) {
  // What is searched for can be an email: the address is logged without it.
  const requestLog = {
    req: (request: { method: string; url: string; ip: string }) => ({ method: request.method, url: request.url.split('?')[0], remoteAddress: request.ip }),
  };
  const app = Fastify({ logger: logger && { serializers: requestLog }, trustProxy, ajv: { customOptions: { removeAdditional: false, coerceTypes: true } } });
  // What fails away from a request is written to the same log.
  useLog(logger ? app.log : null);
  // Only JSON is accepted, so a form on another site cannot post to the API.
  app.removeContentTypeParser('text/plain');

  app.setErrorHandler((error: Error & { statusCode?: number; validation?: unknown }, request, reply) => {
    // The one place that decides what is read when the failure is ours: never the cause, only a code to find it by.
    const fail = (status: number) =>
      reply.code(status).send(reportFailure(error, { route: `${request.method} ${request.routeOptions.url ?? request.url.split('?')[0]}` }, request.log));
    if (error instanceof AppError) return error.statusCode >= 500 ? fail(error.statusCode) : reply.code(error.statusCode).send({ message: error.message });
    // PostgreSQL does not keep the null character, in text or in JSON.
    const code = (error as { code?: string }).code;
    if (code === '22021' || code === '22P05') return reply.code(400).send({ message: 'El texto lleva un carácter que no se puede guardar.' });
    const status = error.statusCode ?? 500;
    if (status >= 500) return fail(500);
    request.log.info(error);
    const message = status === 413 ? 'El fichero es demasiado grande.' : 'No se ha podido hacer. Revisa lo que has puesto e inténtalo otra vez.';
    return reply.code(status).send({ message });
  });

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('x-frame-options', 'DENY');
    reply.header('referrer-policy', 'same-origin');
    // Everything comes from this server. Angular writes the styles of its components into the page.
    reply.header('content-security-policy', CONTENT_POLICY);
    // Only when served over HTTPS, which is also when the cookie asks for it.
    if (secureCookie) reply.header('strict-transport-security', 'max-age=31536000');
    if (request.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
  });

  await app.register(cookie);

  // For whoever watches the server: whether the app can do its work, which without the database it cannot.
  app.get('/api/health', { config: { public: true }, logLevel: 'warn' }, async (_request, reply) => {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_resolve, reject) => (timer = setTimeout(reject, HEALTH_MS, new Error('The database does not answer'))));
    try {
      await Promise.race([db.query('SELECT 1'), late]);
      return { status: 'ok' };
    } catch (error) {
      logFailure('La aplicación no está bien: la base de datos no responde', error);
      return reply.code(503).send({ status: 'error' });
    } finally {
      clearTimeout(timer);
    }
  });
  await telemetryRoutes(app, telemetry);
  const staff = administrators(db, admins);
  const filter = phraseFilter(db, moderator);
  const tickets = actingTickets();
  authRoutes(app, db, { secureCookie, mailer, appUrl, admins: staff, filter, tickets });
  adminRoutes(app, db, staff, admins);
  const translations = translationQueue(db, translator);
  phraseFilterRoutes(app, db, filter, staff);
  bookRoutes(app, db, speech, translations, translator, filter);
  const hear = sharedRecognizer(recognizer);
  practiceRoutes(app, db, hear, translator);
  // Written by hand beside the books of situations.
  const written = <T>(name: string) => (situationsDir ? loadWritten<T>(join(situationsDir, '..', name)) : Promise.resolve(new Map<string, T>()));
  progressRoutes(app, db, speech, await written<BookVariations>('variations'));
  conversationRoutes(app, db, speech, await written<Dialogue[]>('conversations'));
  notebookRoutes(app, db, { speech, translator, dictionary, describeItem: describeItem ?? grammarItem });
  grammarRoutes(app, speech);
  cardRoutes(app, db, speech);
  transcriptionRoutes(app, speech);
  wordSearchRoutes(app, db, { dictionary, translator });
  app.get<{ Querystring: { text: string; lang: Target } }>(
    '/api/grammar/match',
    { schema: { querystring: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 500 }, lang: { type: 'string', enum: ['en', 'fr', 'de', 'nl'], default: 'en' } } } } },
    async (request) => matchText(request.query.text, request.query.lang),
  );
  learningRoutes(app, db);
  courseRoutes(app, db);
  quotaRoutes(app, db);
  devNoticeRoutes(app, db, staff);
  groupRoutes(app, db, { mailer, appUrl, filter });
  groupProgressRoutes(app, db);
  libraryRoutes(app, db);
  studyRoutes(app, db);
  studyPlanRoutes(app, db);
  studyTimeRoutes(app, db);
  activityRoutes(app, db, { speech, hear, filter });
  marketRoutes(app, db, translations, { admins: staff, mailer, appUrl, filter });
  activityMarketRoutes(app, db, { admins: staff, mailer, appUrl, filter });
  await assistantRoutes(app, db, { appUrl, tickets });
  app.addHook('onClose', async () => {
    await translations.close();
  });

  if (webRoot && existsSync(webRoot)) {
    // The maps of the code are for Sentry, not for visitors.
    await app.register(staticFiles, { root: webRoot, allowedPath: (path) => !path.endsWith('.map') });
    app.setNotFoundHandler((request, reply) => {
      // A file that is not there, such as a part of the web from before an update, is not a page either.
      const file = /\.(js|css|map|json|webmanifest|txt|svg|png|jpe?g|webp|ico|woff2?)$/i.test(request.url.split('?')[0]!);
      // Programs look for things under «/.well-known/»: a page there would confuse them.
      if (request.method === 'GET' && !file && !/^\/(api|\.well-known)\//.test(request.url)) return reply.sendFile('index.html');
      return reply.code(404).send({ message: 'No encontramos lo que buscas.' });
    });
  }
  return app;
}
