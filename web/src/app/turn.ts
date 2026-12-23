// Decides when your turn ends, from whether you are speaking. No browser here, so it can be tested.

export interface TurnLimits {
  /** Seconds the turn lasts if you say nothing. */
  seconds: number;
  /** Seconds the right answer takes to say. */
  answer: number;
  /** Seconds of silence that close the turn once you have spoken. */
  silence: number;
}

/** Extra time when the turn runs out and you are still speaking. */
const GRACE = 2;
/** Adding up small durations is not exact. */
const EPSILON = 1e-6;

export function turnDetector({ seconds, answer, silence }: TurnLimits) {
  let elapsed = 0;
  let spoken = 0;
  let quiet = 0;
  return {
    /** Returns why the turn ended, or null while it goes on. */
    push(duration: number, speaking: boolean): 'silence' | 'time' | null {
      elapsed += duration;
      const reached = (value: number, limit: number) => value >= limit - EPSILON;
      if (speaking) {
        spoken += duration;
        quiet = 0;
      } else quiet += duration;
      // Hesitating mid sentence does not cut you off: silence only counts after half the phrase.
      if (reached(spoken, answer / 2) && reached(quiet, silence)) return 'silence';
      if (reached(elapsed, seconds) && (reached(quiet, 0.3) || spoken === 0 || reached(elapsed, seconds + GRACE))) return 'time';
      return null;
    },
  };
}
