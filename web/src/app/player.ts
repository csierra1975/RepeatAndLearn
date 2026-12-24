// The listen-and-repeat cycle of a list of phrases. No Angular here, so it can be tested on its own.

export interface Track {
  id: string;
  /** Audio addresses in the language heard and in the language being learned. */
  source: string;
  target: string;
}

export interface Clip {
  /** Seconds. */
  duration: number;
  /** Resolves when it has sounded to the end, rejects when aborted. */
  play(signal: AbortSignal): Promise<void>;
}

export interface Timing {
  think: number;
  calm: number;
  rest: number;
}

export interface Sound {
  load(url: string): Promise<Clip>;
}

export interface Hooks {
  /**
   * Takes over your turn, to listen to it. Returns null to just wait. Resolves true when it already
   * let the breath before the answer go by.
   */
  turn?(track: Track, seconds: number, answer: number, signal: AbortSignal): Promise<boolean> | null;
  /** A phrase has been gone through, up to its right answer. */
  practised?(track: Track): void;
  /** Waits for the person's own verdict once the answer has sounded. Returns null to go straight on. */
  rate?(track: Track, signal: AbortSignal): Promise<void> | null;
  /** The whole list has sounded to the end. */
  finished?(): void;
}

export interface Clock {
  now(): number;
  sleep(seconds: number, signal: AbortSignal): Promise<void>;
}

/** One phrase: listen, your turn, a short breath, the right answer, and a rest. */
export type Step = 'listen' | 'turn' | 'calm' | 'compare' | 'rest';
const STEPS: Step[] = ['listen', 'turn', 'calm', 'compare', 'rest'];
const PRELOAD = 3;

export interface PlayerState {
  playing: boolean;
  /** Track on screen, or -1 before starting. */
  index: number;
  step: Step | null;
  /** Length in seconds of the current step, to draw its progress. */
  length: number;
  single: boolean;
  /** Grows each time a step starts from its beginning, to restart its progress bar. */
  seq: number;
}

export class Player {
  private tracks: Track[] = [];
  private controller: AbortController | null = null;
  /** Where to continue the current run. */
  private cursor = { index: 0, step: 0, left: null as number | null };
  state: PlayerState = { playing: false, index: -1, step: null, length: 0, single: false, seq: 0 };

  constructor(
    private readonly sound: Sound,
    private readonly clock: Clock,
    /** Read before every step, so changes apply from the next one. */
    private readonly timing: () => Timing,
    private readonly changed: (state: PlayerState) => void,
    private readonly failed: (error: unknown) => void,
    private readonly hooks: Hooks = {},
  ) {}

  /** A new page, book or language: everything stops and starts over. */
  setTracks(tracks: Track[]) {
    this.tracks = tracks;
    this.reset();
  }

  reset() {
    this.abort();
    this.cursor = { index: 0, step: 0, left: null };
    this.update({ playing: false, index: -1, step: null, length: 0, single: false });
  }

  /** Main button: pauses, or plays the whole list from where it was. */
  togglePage() {
    if (this.state.playing) return this.pause();
    if (!this.tracks.length) return;
    // After a single row the person is asked where to go on (playFrom); without asking, from the top.
    if (this.state.single) return this.playFrom(0);
    this.start(false);
  }

  /** Plays the list from a given row. */
  playFrom(index: number) {
    if (!this.tracks.length) return;
    this.abort();
    this.cursor = { index: index < this.tracks.length ? index : 0, step: 0, left: null };
    this.start(false);
  }

  /** Play button of a row: that row only, with its turn. */
  toggleRow(index: number) {
    if (this.state.single && this.state.index === index && this.state.step) {
      return this.state.playing ? this.pause() : this.start(true);
    }
    this.abort();
    this.cursor = { index, step: 0, left: null };
    this.start(true);
  }

  /** Starts the phrase on screen again. */
  repeat() {
    if (!this.tracks.length) return;
    this.abort();
    this.cursor = { index: Math.max(this.state.index, 0), step: 0, left: null };
    this.start(this.state.single);
  }

  pause() {
    this.abort();
    this.update({ playing: false });
  }

  private abort() {
    this.controller?.abort();
    this.controller = null;
  }

  private update(changes: Partial<PlayerState>) {
    this.state = { ...this.state, ...changes };
    this.changed(this.state);
  }

  private start(single: boolean) {
    this.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.update({ playing: true, single, index: this.cursor.index });
    this.run(single, controller.signal).catch((error) => {
      if (controller.signal.aborted) return;
      this.pause();
      this.failed(error);
    });
  }

  private preload(index: number) {
    for (const track of this.tracks.slice(index, index + 1 + PRELOAD)) {
      // A failure here shows up again, and is reported, when the clip is needed.
      this.sound.load(track.source).catch(() => {});
      this.sound.load(track.target).catch(() => {});
    }
  }

  private async load(url: string, signal: AbortSignal): Promise<Clip> {
    let clip: Clip;
    try {
      clip = await this.sound.load(url);
    } catch {
      signal.throwIfAborted();
      clip = await this.sound.load(url); // one retry before stopping on this row
    }
    signal.throwIfAborted();
    return clip;
  }

  private async run(single: boolean, signal: AbortSignal) {
    while (this.cursor.index < this.tracks.length) {
      const { index } = this.cursor;
      const track = this.tracks[index]!;
      this.preload(index);
      while (this.cursor.step < STEPS.length) {
        const step = STEPS[this.cursor.step]!;
        if (step === 'listen' || step === 'compare') {
          const clip = await this.load(step === 'listen' ? track.source : track.target, signal);
          this.update({ index, step, length: clip.duration, seq: this.state.seq + 1 });
          await clip.play(signal); // after a pause, the phrase sounds again from the start
          if (step === 'compare') {
            signal.throwIfAborted();
            this.hooks.practised?.(track);
            // Paused while waiting, the answer sounds again and the question comes back.
            await this.hooks.rate?.(track, signal);
          }
        } else if (!(step === 'rest' && single)) {
          let seconds = this.cursor.left;
          if (seconds === null) {
            const timing = this.timing();
            // Your turn lasts the thinking time plus what the right answer takes to say.
            seconds =
              step === 'turn' ? timing.think + (await this.load(track.target, signal)).duration
              : step === 'calm' ? timing.calm
              : timing.rest;
            this.update({ index, step, length: seconds, seq: this.state.seq + 1 });
          } else {
            this.update({ index, step });
          }
          const from = this.clock.now();
          try {
            const answer = step === 'turn' ? (await this.load(track.target, signal)).duration : 0;
            const heard = step === 'turn' ? this.hooks.turn?.(track, seconds, answer, signal) : null;
            if (heard) {
              if (await heard) this.cursor.step++; // the silence that closed the turn was the breath
            } else await this.clock.sleep(seconds, signal);
          } catch (error) {
            // Paused: remember the time that was left, unless the run was replaced.
            if (this.controller === null) this.cursor.left = Math.max(0, seconds - (this.clock.now() - from));
            throw error;
          }
          this.cursor.left = null;
        }
        signal.throwIfAborted();
        this.cursor.step++;
      }
      if (single) break;
      this.cursor = { index: index + 1, step: 0, left: null };
    }
    // Finished: the next press of play starts from the top, or repeats the single row.
    this.controller = null;
    const index = this.state.index;
    this.cursor = { index: single ? index : 0, step: 0, left: null };
    this.update({ playing: false, step: null });
    if (!single) this.hooks.finished?.();
  }
}
