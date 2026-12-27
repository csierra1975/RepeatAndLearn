// Sound and time of the browser, as the player expects them.
import { ShownError } from './api';
import type { Clip, Clock, Sound } from './player';
import { studySign } from './study-signs';

const MAX_CACHED = 60;

export const browserClock: Clock = {
  now: () => performance.now() / 1000,
  sleep: (seconds, signal) =>
    new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const abort = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', abort);
        resolve();
      }, seconds * 1000);
      signal.addEventListener('abort', abort, { once: true });
    }),
};

/** Web Audio: after one press, clips can start at any time, also on phones. */
export function webAudioSound() {
  let context: AudioContext | null = null;
  const clips = new Map<string, Promise<Clip>>();
  const audio = () => (context ??= new AudioContext());

  async function fetchClip(url: string): Promise<Clip> {
    const response = await fetch(url);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      if (body?.message) throw new ShownError(body.message);
      throw new Error(`${url} answered ${response.status}`);
    }
    const buffer = await audio().decodeAudioData(await response.arrayBuffer());
    return {
      duration: buffer.duration,
      play: (signal) =>
        new Promise((resolve, reject) => {
          signal.throwIfAborted();
          const node = audio().createBufferSource();
          node.buffer = buffer;
          node.connect(audio().destination);
          const abort = () => {
            node.onended = null;
            node.stop();
            reject(signal.reason);
          };
          node.onended = () => {
            signal.removeEventListener('abort', abort);
            resolve();
          };
          signal.addEventListener('abort', abort, { once: true });
          node.start();
          studySign();
        }),
    };
  }

  const sound: Sound = {
    load(url) {
      let clip = clips.get(url);
      if (!clip) {
        clip = fetchClip(url);
        clip.catch(() => clips.delete(url));
        clips.set(url, clip);
        if (clips.size > MAX_CACHED) clips.delete(clips.keys().next().value!);
      }
      return clip;
    },
  };
  return {
    ...sound,
    unlock: () => void audio().resume(),
    /** Forgets loaded clips, because a corrected phrase keeps its address. */
    clear: () => clips.clear(),
    close: () => void context?.close(),
  };
}
