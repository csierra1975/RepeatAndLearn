// Turns speech into text with the Whisper service. Behind an interface so the provider can be replaced.
import { ServiceError } from './errors.js';
import { measure } from './monitor.js';

export interface Recognizer {
  transcribe(lang: string, wav: Buffer): Promise<string>;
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
