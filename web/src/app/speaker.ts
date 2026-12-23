// Reads aloud the texts of the grammar guide.
import { DestroyRef, inject, signal } from '@angular/core';
import { webAudioSound } from './audio';

/** Call it while a component is being created. Starting a clip stops the one before. */
export function speaker() {
  const sound = webAudioSound();
  const error = signal('');
  let playing: AbortController | null = null;
  inject(DestroyRef).onDestroy(() => {
    playing?.abort();
    sound.close();
  });
  /** Says several clips one after another. */
  async function sayAll(urls: string[]) {
    playing?.abort();
    const current = (playing = new AbortController());
    error.set('');
    sound.unlock();
    try {
      for (const url of urls) {
        const clip = await sound.load(url);
        if (current.signal.aborted) return;
        await clip.play(current.signal);
      }
    } catch (problem) {
      if (!current.signal.aborted) error.set(problem instanceof Error ? problem.message : 'No se ha podido reproducir.');
    }
  }
  return { error, sayAll, say: (url: string) => sayAll([url]) };
}
