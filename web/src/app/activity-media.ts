import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Activities, Heard } from './activities';
import { ShownError, errorMessage } from './api';
import { microphone } from './mic';

/** The voice and the microphone of the exercise being done. Provided by each page that shows exercises. */
@Injectable()
export class ActivityMedia {
  private readonly activities = inject(Activities);
  private readonly mic = microphone();
  private readonly audio = new Audio();
  private current: AbortController | null = null;
  private at: { activity: string; exercise: string } | null = null;
  /** The sentence being heard. */
  readonly playing = signal<number | null>(null);
  readonly state = signal<'listening' | 'thinking' | null>(null);
  readonly error = signal('');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leave());
  }

  /** Whose sentences are heard; without one, as in a preview, nothing is. */
  open(activity: string, exercise: string) {
    this.stop();
    this.at = { activity, exercise };
    this.error.set('');
  }

  private leave() {
    this.stop();
    this.mic.close();
  }

  stop() {
    this.current?.abort();
    this.current = null;
    this.audio.pause();
    this.playing.set(null);
    this.state.set(null);
  }

  private begin() {
    this.stop();
    this.error.set('');
    return (this.current = new AbortController()).signal;
  }

  private sound(url: string, rate: number, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      const { audio } = this;
      const done = (end: () => void) => () => {
        audio.onended = audio.onerror = null;
        signal.removeEventListener('abort', stop);
        end();
      };
      const stop = done(() => reject(signal.reason));
      signal.addEventListener('abort', stop, { once: true });
      audio.onended = done(resolve);
      audio.onerror = done(() => reject(new ShownError('No hemos podido completar lo que has pedido. Inténtalo otra vez en un momento.')));
      audio.src = url;
      audio.playbackRate = rate;
      audio.play().catch((error) => {
        if (!signal.aborted && error.name !== 'NotSupportedError') done(() => reject(error))();
      });
    });
  }

  private async playEach(clips: number[], rate: number, signal: AbortSignal) {
    for (const clip of clips) {
      this.playing.set(clip);
      await this.sound(this.activities.audioUrl(this.at!.activity, this.at!.exercise, clip), rate, signal);
    }
    this.playing.set(null);
  }

  /** Says sentences one after another. True when it got to the end. */
  async play(clips: number[], rate = 1): Promise<boolean> {
    if (!this.at) return false;
    const signal = this.begin();
    return this.attempt(signal, async () => {
      await this.playEach(clips, rate, signal);
      return true;
    }, false);
  }

  /** Listens to the person and gives what was heard, or null when nothing was or they stopped it. */
  async listen(what: { item: number } | { clip: number } | object, words = 8): Promise<Heard | null> {
    if (!this.at) return null;
    const signal = this.begin();
    return this.attempt(signal, () => this.hear(what, words, signal), null);
  }

  /** Says a sentence and listens to the person repeating it. */
  async repeat(clip: number, text: string): Promise<Heard | null> {
    if (!this.at) return null;
    const signal = this.begin();
    return this.attempt(signal, async () => {
      await this.mic.open();
      await this.playEach([clip], 1, signal);
      return this.hear({ clip }, text.split(' ').length, signal);
    }, null);
  }

  private async hear(what: object, words: number, signal: AbortSignal): Promise<Heard | null> {
    await this.mic.open();
    signal.throwIfAborted();
    this.state.set('listening');
    const answer = Math.max(1, words * 0.35);
    const { audio } = await this.mic.listen({ seconds: answer * 2 + 5, answer, silence: 1.2 }, signal);
    if (!audio) throw new ShownError('No te hemos oído. Acércate al micrófono e inténtalo otra vez.');
    this.state.set('thinking');
    const { activity, exercise } = this.at!;
    const heard = await this.activities.voice(activity, exercise, audio, what);
    signal.throwIfAborted();
    if (!heard.heard) throw new ShownError('No te hemos entendido. Inténtalo otra vez.');
    this.state.set(null);
    return heard;
  }

  private async attempt<T>(signal: AbortSignal, work: () => Promise<T>, otherwise: T): Promise<T> {
    try {
      return await work();
    } catch (error) {
      // Stopped by the person, or by something newer that has its own state.
      if (signal.aborted) return otherwise;
      this.stop();
      const denied = error instanceof DOMException && ['NotAllowedError', 'NotFoundError'].includes(error.name);
      this.error.set(denied ? 'No podemos oírte. Comprueba que has dado permiso para usar el micrófono.' : errorMessage(error));
      return otherwise;
    }
  }
}
