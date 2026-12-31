import { Injectable, signal } from '@angular/core';

/** How long after loading a page again it is not done once more, so it never goes round and round. */
const ONCE = 30_000;
const KEY = 'reloaded-at';

/**
 * Each screen is fetched the first time it is opened. That fails without a connection, and also when there is a
 * new version, whose files have other names: then the whole application is loaded again in the page asked for.
 * Many browsers also remember that a file failed, so once the connection is back only loading again opens it.
 */
@Injectable({ providedIn: 'root' })
export class NavigationTrouble {
  readonly message = signal('');

  async failed(url: string) {
    if ((await this.reachable()) && this.firstTime(url)) return location.assign(url);
    this.message.set('No hemos podido abrir esa pantalla. Comprueba tu conexión y vuelve a intentarlo.');
  }

  private async reachable() {
    try {
      return (await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(8000) })).ok;
    } catch {
      return false;
    }
  }

  private firstTime(url: string) {
    try {
      const [last, at] = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as [string?, number?];
      if (last === url && Date.now() - (at ?? 0) < ONCE) return false;
      sessionStorage.setItem(KEY, JSON.stringify([url, Date.now()]));
      return true;
    } catch {
      // Without somewhere to remember it, it could go on for ever.
      return false;
    }
  }
}
