// What counts as studying, and how its time is counted. Without Angular, so it can be tested alone.

export type StudyKind =
  | 'hablar' | 'escuchar' | 'oido' | 'variaciones' | 'conversacion' | 'repaso' | 'cuaderno' | 'gramatica' | 'fichas' | 'tarjetas'
  | 'actividades';

export const STUDY_NAMES: Record<StudyKind, string> = {
  hablar: 'Hablar con corrección',
  escuchar: 'Repetir sin corrección',
  oido: 'Oído',
  variaciones: 'Variaciones',
  conversacion: 'Conversación',
  repaso: 'Repaso de hoy',
  cuaderno: 'Mi cuaderno',
  gramatica: 'Gramática',
  fichas: 'Fichas',
  tarjetas: 'Tarjetas de expresiones',
  actividades: 'Actividades',
};

export interface Studying {
  kind: StudyKind;
  /** The list of phrases or the activity, or '' when there is none. */
  item: string;
}

const ID = '([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})';
const BOOK = new RegExp(`^/libros/${ID}(?:/(oido|variaciones|conversacion))?$`);
const ACTIVITY = new RegExp(`^/actividades/${ID}/hacer$`);

/** What is being studied at an address; null where nothing is, as in the lists, the statistics or an editor. */
export function studyingAt(url: string, speaking: boolean): Studying | null {
  const path = url.split(/[?#]/)[0]!;
  const book = BOOK.exec(path);
  if (book) return { kind: (book[2] as StudyKind | undefined) ?? (speaking ? 'hablar' : 'escuchar'), item: book[1]! };
  const activity = ACTIVITY.exec(path);
  if (activity) return { kind: 'actividades', item: activity[1]! };
  const only = (kind: StudyKind) => ({ kind, item: '' });
  if (path === '/repaso' || path === '/cuaderno/practicar/repaso') return only('repaso');
  if (path === '/cuaderno' || path.startsWith('/cuaderno/')) return only('cuaderno');
  if (path === '/gramatica' || path.startsWith('/gramatica/')) return only('gramatica');
  if (path.startsWith('/fichas/')) return only('fichas');
  if (/^\/aprendizajes\/[^/]+\/tarjetas$/.test(path)) return only('tarjetas');
  return null;
}

/** Without a touch or a sound for this long, the person is taken to have left. */
export const IDLE_MS = 60_000;
export const TICK_SECONDS = 5;

export interface Counted extends Studying {
  day: string;
  seconds: number;
}

/** Adds up the time studied until it is sent. */
export class StudyClock {
  private lastSign = -Infinity;
  private readonly counted = new Map<string, Counted>();

  /** A touch, a key or a sound: the person is there. */
  sign(now: number) {
    this.lastSign = now;
  }

  /** Call it every TICK_SECONDS. */
  tick(now: number, studying: Studying | null, visible: boolean, day: string) {
    if (studying && visible && now - this.lastSign <= IDLE_MS) this.add({ ...studying, day, seconds: TICK_SECONDS });
  }

  add({ day, kind, item, seconds }: Counted) {
    const key = `${day} ${kind} ${item}`;
    this.counted.set(key, { day, kind, item, seconds: seconds + (this.counted.get(key)?.seconds ?? 0) });
  }

  /** What there is to send, forgetting it. */
  take(): Counted[] {
    const all = [...this.counted.values()];
    this.counted.clear();
    return all;
  }
}
