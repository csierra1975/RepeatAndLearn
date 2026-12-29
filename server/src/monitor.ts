// The door to Sentry for the rest of the server. Without SENTRY_DSN nothing is loaded and all of this does
// nothing: see instrument.ts.
import type * as SentryNode from '@sentry/node';

let sentry: typeof SentryNode | null = null;

export function useSentry(loaded: typeof sentry) {
  sentry = loaded;
}

export type Tags = Record<string, string | number | boolean>;

/** The same failure without a code, such as the database being down at every health check, is sent once a minute. */
const lastSent = new Map<string, number>();

export function captureFailure(error: unknown, tags: Tags = {}) {
  if (!sentry) return;
  if (!('code' in tags)) {
    const key = `${String(tags['what'])} ${error instanceof Error ? error.name : ''}`;
    if (Date.now() - (lastSent.get(key) ?? 0) < 60_000) return;
    lastSent.set(key, Date.now());
  }
  sentry.captureException(error, { tags });
}

/** Times a piece of work. Its data is numbers and languages: never text written by a person. */
export function measure<T>(name: string, data: Tags, work: (note: (more: Tags) => void) => Promise<T>): Promise<T> {
  if (!sentry) return work(() => {});
  const named = (values: Tags) => Object.fromEntries(Object.entries(values).map(([key, value]) => [`app.${key}`, value]));
  return sentry.startSpan({ name, op: 'function', attributes: named(data) }, (span) => work((more) => span.setAttributes(named(more))));
}

/** A task done every few minutes: Sentry tells when it stops being done. */
export function periodic<T>(name: string, everyMinutes: number, work: () => Promise<T>): Promise<T> {
  if (!sentry) return work();
  return sentry.withMonitor(name, work, { schedule: { type: 'interval', value: everyMinutes, unit: 'minute' }, checkinMargin: 5, maxRuntime: 10 });
}
