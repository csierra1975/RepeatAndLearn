// The theme and the day or night colours. The choice is saved with the account; this device also
// remembers it, so the page opens with the right colours before the account has loaded.

export type Theme = 'entrenador' | 'cuaderno' | 'pista';
export type Mode = 'dia' | 'noche' | 'auto';
export interface Look {
  theme: Theme;
  mode: Mode;
}

export const THEMES: { id: Theme; name: string }[] = [
  { id: 'entrenador', name: 'Entrenador' },
  { id: 'cuaderno', name: 'Cuaderno' },
  { id: 'pista', name: 'Pista' },
];
export const MODES: { id: Mode; name: string }[] = [
  { id: 'dia', name: 'Día' },
  { id: 'noche', name: 'Noche' },
  { id: 'auto', name: 'Como el dispositivo' },
];

const KEY = 'look';
const night = matchMedia('(prefers-color-scheme: dark)');
let current: Look = { theme: 'entrenador', mode: 'dia' };

function paint() {
  const root = document.documentElement;
  root.dataset['theme'] = current.theme;
  root.dataset['mode'] = current.mode === 'auto' ? (night.matches ? 'noche' : 'dia') : current.mode;
  // The browser bar takes the background colour.
  const background = getComputedStyle(root).getPropertyValue('--bg').trim();
  if (background) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}

export function applyLook({ theme, mode }: Look) {
  current = { theme, mode };
  paint();
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Without storage the colours arrive with the account.
  }
}

/** What this device used last, for the first paint and the pages without a session. */
export function restoreLook() {
  night.addEventListener('change', paint);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Look> | null;
    if (THEMES.some(({ id }) => id === saved?.theme) && MODES.some(({ id }) => id === saved?.mode)) {
      current = saved as Look;
    }
  } catch {
    // A broken value is ignored.
  }
  paint();
}
