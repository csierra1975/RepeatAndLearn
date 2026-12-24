// Reads aloud the texts of the grammar guide.
import { DestroyRef, inject, signal } from '@angular/core';
import { errorMessage } from './api';
import { browserClock, webAudioSound } from './audio';

/** Call it while a component is being created. Starting a clip stops the one before. */
export function speaker() {
  const sound = webAudioSound();
  const error = signal('');
  let playing: AbortController | null = null;
  inject(DestroyRef).onDestroy(() => {
    playing?.abort();
    sound.close();
  });
  /** Says several clips one after another, with `pause` seconds of silence between them. */
  async function sayAll(urls: string[], pause = 0) {
    playing?.abort();
    const current = (playing = new AbortController());
    error.set('');
    sound.unlock();
    try {
      // All are asked for at once, so that loading does not make the pauses longer.
      const clips = urls.map((url) => sound.load(url));
      for (const [index, loading] of clips.entries()) {
        const clip = await loading;
        if (current.signal.aborted) return;
        if (index && pause) await browserClock.sleep(pause, current.signal);
        await clip.play(current.signal);
      }
    } catch (problem) {
      if (!current.signal.aborted) error.set(errorMessage(problem, 'No se ha podido reproducir. Inténtalo otra vez.'));
    }
  }
  return { error, sayAll, say: (url: string) => sayAll([url]) };
}
