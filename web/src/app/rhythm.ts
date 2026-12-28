// The speeds of the playback: the pauses there are around each phrase. Without Angular, so it can be tested alone.
import type { Rhythm, RhythmSettings } from './api';
import type { Timing } from './player';

export const RHYTHMS: { id: Rhythm; name: string; timing?: Timing }[] = [
  { id: 'lento', name: 'Lento', timing: { think: 4, calm: 1, rest: 1.5 } },
  { id: 'normal', name: 'Normal', timing: { think: 2, calm: 0.8, rest: 1 } },
  { id: 'rapido', name: 'Rápido', timing: { think: 1.2, calm: 0.7, rest: 0.5 } },
  { id: 'muy-rapido', name: 'Muy rápido', timing: { think: 0.6, calm: 0.6, rest: 0.3 } },
  { id: 'ultrarrapido', name: 'Ultrarrápido', timing: { think: 0.2, calm: 0.5, rest: 0 } },
  { id: 'personalizado', name: 'Personalizado' },
];

export function timingOf(me: Pick<RhythmSettings, 'rhythm'> & Timing): Timing {
  return RHYTHMS.find((rhythm) => rhythm.id === me.rhythm)?.timing ?? me;
}

/** Seconds of silence for each phrase, besides what it takes to say it. */
export function pausesOf(me: Parameters<typeof timingOf>[0]) {
  const { think, calm, rest } = timingOf(me);
  return think + calm + rest;
}
