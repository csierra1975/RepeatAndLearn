// Turns speech into text with the Whisper service. Behind an interface so the provider can be replaced.
import { AppError } from './errors.js';

export interface Recognizer {
  transcribe(lang: string, wav: Buffer): Promise<string>;
}

export function whisperRecognizer(url: string): Recognizer {
  return {
    async transcribe(lang, wav) {
      try {
        const response = await fetch(`${url}/transcribe?lang=${encodeURIComponent(lang)}`, {
          method: 'POST',
          body: new Uint8Array(wav),
          signal: AbortSignal.timeout(60_000),
        });
        if (!response.ok) throw new Error(`Whisper respondió ${response.status}`);
        return ((await response.json()) as { text: string }).text;
      } catch (error) {
        console.error('[whisper]', error);
        throw new AppError(503, 'Hay un problema y ahora no se puede corregir tu voz. Puedes seguir con «Solo escuchar».');
      }
    },
  };
}
