// Turns speech into text with the Whisper service. Behind an interface so the provider can be replaced.
import { AppError, ServiceError } from './errors.js';
import { measure } from './monitor.js';

export interface Recognizer {
  transcribe(lang: string, wav: Buffer): Promise<string>;
}

/** Recordings one person can have waiting at the same time. */
const MAX_WAITING = 3;

export type Hear = (userId: string, lang: string, wav: Buffer) => Promise<string>;

/** The recogniser does one recording at a time: each person only gets a few places in its queue, so nobody takes it over. */
export function sharedRecognizer(recognizer: Recognizer): Hear {
  const waiting = new Map<string, number>();
  return async (userId, lang, wav) => {
    const before = waiting.get(userId) ?? 0;
    if (before >= MAX_WAITING) throw new AppError(429, 'Todavía estamos corrigiendo tus frases anteriores. Espera un momento.');
    waiting.set(userId, before + 1);
    try {
      return await recognizer.transcribe(lang, wav);
    } finally {
      const left = waiting.get(userId)! - 1;
      if (left) waiting.set(userId, left);
      else waiting.delete(userId);
    }
  };
}

export function whisperRecognizer(url: string): Recognizer {
  return {
    async transcribe(lang, wav) {
      try {
        return await measure('corrección de voz', { lang, bytes: wav.length }, async () => {
          const response = await fetch(`${url}/transcribe?lang=${encodeURIComponent(lang)}`, {
            method: 'POST',
            body: new Uint8Array(wav),
            signal: AbortSignal.timeout(60_000),
          });
          if (!response.ok) throw new Error(`Whisper respondió ${response.status}`);
          return ((await response.json()) as { text: string }).text;
        });
      } catch (error) {
        throw new ServiceError('whisper', error, 'Puedes seguir con «Solo escuchar».');
      }
    },
  };
}
