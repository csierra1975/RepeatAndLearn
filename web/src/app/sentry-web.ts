// Loaded only when there is somewhere to send errors to. No breadcrumbs, no sessions, no recordings: the
// error, where in the code, and the template of the page.
import { captureException, dedupeIntegration, init, linkedErrorsIntegration } from '@sentry/angular';

/** Emails and what is quoted can be in the message of an error. */
const scrub = (text: string) =>
  text.replace(/[^\s<>()"'=:,;]+@[^\s<>()"'=:,;]+/g, '[correo]').replace(/(["«])([^"»]*[^\w."»-][^"»]*)(["»])/g, '$1…$3').replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/g, '$1').slice(0, 500);

export function startSentry({ dsn, environment }: { dsn: string; environment: string }, page: () => string) {
  init({
    dsn,
    environment,
    // Through our own server: the browser talks to nobody else.
    tunnel: '/api/t/errores',
    defaultIntegrations: false,
    integrations: [dedupeIntegration(), linkedErrorsIntegration()],
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      delete event.user;
      delete event.extra;
      delete event.breadcrumbs;
      delete event.request;
      event.transaction = page();
      for (const value of event.exception?.values ?? []) if (value.value) value.value = scrub(value.value);
      if (event.message) event.message = scrub(event.message);
      return event;
    },
  });
  return (error: unknown) => void captureException(error);
}
