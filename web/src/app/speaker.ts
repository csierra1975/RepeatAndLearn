// A button that says one text of the grammar guide.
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
  return {
    error,
    async say(url: string) {
      playing?.abort();
      const current = (playing = new AbortController());
      error.set('');
      sound.unlock();
      try {
        const clip = await sound.load(url);
        await clip.play(current.signal);
      } catch (problem) {
        if (!current.signal.aborted) error.set(problem instanceof Error ? problem.message : 'No se ha podido reproducir.');
      }
    },
  };
}
