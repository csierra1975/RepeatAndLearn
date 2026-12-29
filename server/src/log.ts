// The one log of the server. While it serves requests it is Fastify's; scripts and tests write to the console.
import type { FastifyBaseLogger } from 'fastify';
import { ServiceError, failureCode, failureMessage } from './errors.js';

let log: Pick<FastifyBaseLogger, 'error'> | null = null;

export function useLog(logger: typeof log) {
  log = logger;
}

/** Something failed and is only noted: nobody is waiting for the answer, or the app carries on without it. */
export function logFailure(message: string, error: unknown, context: object = {}) {
  if (log) log.error({ ...context, err: error }, message);
  else console.error(message, error);
}

/** Notes a failure of ours under a new code, and returns what to tell the person. */
export function reportFailure(error: unknown, context: object = {}, logger = log) {
  const code = failureCode();
  const service = error instanceof ServiceError ? error.service : undefined;
  const details = { code, ...(service && { service }), ...context };
  const title = `Fallo ${code}${service ? ` en ${service}` : ''}`;
  if (logger) logger.error({ ...details, err: error }, title);
  else console.error(title, details, error);
  return { code, message: failureMessage(code, error instanceof ServiceError ? error.hint : undefined) };
}
