// Loaded before the app (node --import), so Sentry can follow requests, queries and calls to the voice services.
// Without SENTRY_DSN in the environment it does nothing at all.
import { useSentry } from './monitor.js';
import { cleanName, keptAttributes, scrub } from './privacy.js';

const dsn = process.env['SENTRY_DSN'];
if (dsn) {
  const Sentry = await import('@sentry/node');
  const voices = [process.env['PIPER_URL'] || 'http://127.0.0.1:8102', process.env['WHISPER_URL'] || 'http://127.0.0.1:8101'];
  Sentry.init({
    dsn,
    environment: process.env['SENTRY_ENVIRONMENT'] || 'production',
    // Not the files of the web, which would use up the free plan, nor what only watches the server or reports on it.
    tracesSampler: ({ name, inheritOrSampleWith }) =>
      /^(GET|HEAD) (?!\/api\/)|\/api\/(health|telemetry|t\/)/.test(name) ? 0 : inheritOrSampleWith(Number(process.env['SENTRY_TRACES_SAMPLE_RATE'] || '1')),
    // Everything about the person or what they wrote, closed.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
      hostName: false,
      queues: false,
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      graphQL: { document: false, variables: false },
    },
    // The trace is continued only by our own services: not by WikDict nor by the provider of the filter.
    tracePropagationTargets: voices,
    // The log and the console can carry anything.
    // Fastify's would send each failure a second time, without its code: the app sends them itself.
    integrations: (all) => [
      ...all.filter(({ name }) => !['Console', 'Pino', 'Modules', 'Fastify'].includes(name)),
      Sentry.fastifyIntegration({ shouldHandleError: () => false, instrumentHooks: false }),
    ],
    beforeBreadcrumb: () => null,
    traceLifecycle: 'static',
    beforeSend: (event) => clean(event),
    beforeSendTransaction: (event) => clean(event),
  });
  useSentry(Sentry);
}

/** The last gate: whatever the settings above let through, only this leaves. */
function clean<T extends import('@sentry/node').Event>(event: T): T {
  delete event.user;
  delete event.extra;
  delete event.breadcrumbs;
  delete event.server_name;
  delete event.modules;
  if (event.request) event.request = { method: event.request.method };
  if (event.transaction) event.transaction = cleanName(event.transaction);
  if (event.message) event.message = scrub(event.message);
  for (const value of event.exception?.values ?? []) if (value.value) value.value = scrub(value.value);
  const trace = event.contexts?.['trace'];
  if (trace?.data) trace.data = keptAttributes(trace.data);
  for (const span of event.spans ?? []) {
    span.data = keptAttributes(span.data);
    if (span.description && !span.data['db.query.text'] && !span.data['db.statement']) span.description = cleanName(span.description);
  }
  return event;
}
