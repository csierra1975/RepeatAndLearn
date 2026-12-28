// The speeds of the playback: the pauses there are around each phrase. Without Angular, so it can be tested alone.
import type { Profile, Rhythm } from './api';
import type { Timing } from './player';

/** What changes with the speed is the time to think. The seconds of each one are set by the superadministrator. */
export const RHYTHMS: { id: Rhythm; name: string }[] = [
  { id: 'lento', name: 'Lento' },
  { id: 'normal', name: 'Normal' },
  { id: 'rapido', name: 'Rápido' },
  { id: 'muy-rapido', name: 'Muy rápido' },
  { id: 'ultrarrapido', name: 'Ultrarrápido' },
  { id: 'personalizado', name: 'Personalizado' },
];

export function timingOf({ rhythm, think, paces }: Pick<Profile, 'rhythm' | 'think' | 'paces'>): Timing {
  return { think: rhythm === 'personalizado' ? think : paces[rhythm], calm: paces.calm, rest: paces.rest };
}

/** Seconds of silence for each phrase, besides what it takes to say it. */
export function pausesOf(me: Parameters<typeof timingOf>[0]) {
  const { think, calm, rest } = timingOf(me);
  return think + calm + rest;
}
