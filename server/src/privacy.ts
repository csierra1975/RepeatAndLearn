// What leaves this server for Sentry goes through here: only what says what failed and where, never who it was
// nor what had been written. What is not listed is left out, so a new field does not slip through.

/** Emails, addresses and what is quoted can be in the message of an error. */
export function scrub(text: string): string {
  // These quote what was being read, which can be a phrase.
  const quotesInput = /invalid|not valid|unexpected|syntax/i.test(text);
  return text
    .replace(/[^\s<>()"'=:,;]+@[^\s<>()"'=:,;]+/g, '[correo]')
    .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '[ip]')
    .replace(/\b([0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}\b/gi, '[ip]')
    .replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/g, '$1')
    .replace(/(["«])([^"»]*)(["»])/g, (all, open, inside, close) => (quotesInput || /[^\w.-]/.test(inside) ? `${open}…${close}` : all))
    .slice(0, 500);
}

/** What a measure keeps. Database queries go with $1, $2…: the values are never in them. */
const ATTRIBUTES = /^(sentry\.(op|origin|source|sample_rate|segment\.(name|id)|release|environment|sdk\..*)|http\.(method|request\.method|route|status_code|response\.status_code)|db\.(system|system\.name|statement|query\.text|operation|operation\.name)|app\..+)$/;

export function keptAttributes<T>(data: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(data).filter(([name]) => ATTRIBUTES.test(name)));
}

/** The name of a measure: an address goes without what follows «?» and without what identifies something. */
export function cleanName(name: string): string {
  return scrub(name.replace(/[?#].*$/, ''))
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '/:id')
    .replace(/\/\d+(?=\/|$)/g, '/:id');
}
