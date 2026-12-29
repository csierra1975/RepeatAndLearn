// Errors and use of the web, both through our own server (see server/src/telemetry.ts). Until it says that
// there are keys for them, nothing is loaded and nothing is sent.
import type { UsageData } from './usage-rules';

/** Where the person turns the counting of their use off, in this browser. */
const OFF = 'usage-off';

interface Config {
  errors: { dsn: string; environment: string } | null;
  usage: boolean;
}

/** The template of the page open, such as /libros/:id. Never its address. */
let page = '/';
let config: Promise<Config> | null = null;
let errors: Promise<((error: unknown) => void) | null> | null = null;

export function setPage(template: string) {
  page = template;
}

export function loadTelemetry(): Promise<Config> {
  config ??= fetch('/api/telemetry')
    .then((response) => (response.ok ? (response.json() as Promise<Config>) : Promise.reject(response.status)))
    .catch(() => ({ errors: null, usage: false }));
  return config;
}

export function reportError(error: unknown) {
  if (typeof window === 'undefined') return;
  errors ??= loadTelemetry().then(async ({ errors: wanted }) => (wanted ? (await import('./sentry-web')).startSentry(wanted, () => page) : null));
  void errors.then((send) => send?.(error)).catch(() => {});
}

export function usageOff(): boolean {
  try {
    return localStorage.getItem(OFF) === '1';
  } catch {
    return false;
  }
}

export function setUsageOff(off: boolean) {
  try {
    if (off) localStorage.setItem(OFF, '1');
    else localStorage.removeItem(OFF);
  } catch {
    // Without storage it cannot be remembered.
  }
}

export function track(event: string, data?: UsageData) {
  if (typeof window === 'undefined' || usageOff()) return;
  const from = page;
  void loadTelemetry().then(({ usage }) => {
    if (!usage) return;
    const properties = Object.fromEntries(Object.entries(data ?? {}).filter(([, value]) => value !== undefined));
    fetch('/api/t/uso', {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event, page: from, properties }),
    }).catch(() => {});
  });
}
