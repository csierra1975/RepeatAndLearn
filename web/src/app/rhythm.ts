// The speeds of the playback: the pauses there are around each phrase. Without Angular, so it can be tested alone.
import type { Rhythm, RhythmSettings } from './api';
import type { Timing } from './player';

/** Seconds to think, before what the phrase takes to say: what changes with the speed. */
export const RHYTHMS: { id: Rhythm; name: string; think?: number }[] = [
  { id: 'lento', name: 'Lento', think: 4 },
  { id: 'normal', name: 'Normal', think: 2.5 },
  { id: 'rapido', name: 'Rápido', think: 1.5 },
  { id: 'muy-rapido', name: 'Muy rápido', think: 1 },
  { id: 'ultrarrapido', name: 'Ultrarrápido', think: 0.5 },
  { id: 'personalizado', name: 'Personalizado' },
];
/** Before the answer and between phrases, at every speed. */
const CALM = 0.5;
const REST = 0.5;

export function timingOf(me: Pick<RhythmSettings, 'rhythm' | 'think'>): Timing {
  return { think: RHYTHMS.find((rhythm) => rhythm.id === me.rhythm)?.think ?? me.think, calm: CALM, rest: REST };
}

/** Seconds of silence for each phrase, besides what it takes to say it. */
export function pausesOf(me: Parameters<typeof timingOf>[0]) {
  const { think, calm, rest } = timingOf(me);
  return think + calm + rest;
}
