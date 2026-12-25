// How many times something can be done in a while. Kept in memory: enough for a single server.
import { isIPv6 } from 'node:net';
import { AppError } from './errors.js';

/** Past this many people the ones whose time is over are forgotten. */
const TIDY_AT = 10_000;

/** Lets each key do something `max` times every `minutes`. */
export function limiter(max: number, minutes: number, message = 'Has hecho esto muchas veces seguidas. Espera un poco y vuelve a intentarlo.') {
  const used = new Map<string, { count: number; until: number }>();

  /** Counts one more, unless there are none left. */
  function take(key: string): boolean {
    const now = Date.now();
    if (used.size >= TIDY_AT) for (const [old, { until }] of used) if (until <= now) used.delete(old);
    const before = used.get(key);
    if (!before || before.until <= now) {
      used.set(key, { count: 1, until: now + minutes * 60_000 });
      return true;
    }
    if (before.count >= max) return false;
    before.count++;
    return true;
  }

  return {
    take,
    /** The same, telling the person when there are none left. */
    use(key: string) {
      if (!take(key)) throw new AppError(429, message);
    },
    /** What was counted turned out to be right, so it does not count. */
    giveBack(key: string) {
      const now = used.get(key);
      if (now) now.count--;
    },
    forget(key: string) {
      used.delete(key);
    },
  };
}

/** Who is calling. A home has a whole block of IPv6 addresses, so only the part they share counts. */
export function visitor(ip: string): string {
  if (!isIPv6(ip)) return ip;
  if (ip.toLowerCase().startsWith('::ffff:') && ip.includes('.')) return ip.slice(7);
  const [start = '', end] = ip.split('::');
  const groups = start.split(':').filter(Boolean);
  const last = end?.split(':').filter(Boolean) ?? [];
  while (groups.length + last.length < 8) groups.push('0');
  return [...groups, ...last].slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':');
}
