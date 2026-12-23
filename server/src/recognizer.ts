// Turns speech into text. Behind an interface so the provider can be replaced.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AppError } from './errors.js';
import { pythonWorker } from './python-worker.js';

export interface Recognizer {
  transcribe(lang: string, wav: Buffer): Promise<string>;
  close(): void;
}

export function whisperRecognizer(python: string, script: string, modelDir: string): Recognizer {
  const worker = pythonWorker(python, [script, modelDir], 'whisper');
  const unavailable = () => new AppError(503, 'La corrección de voz no está disponible en el servidor.');
  return {
    async transcribe(lang, wav) {
      if (!existsSync(join(modelDir, 'model.bin'))) throw unavailable();
      try {
        const reply = await worker.call({ lang, audio: wav.toString('base64') });
        return String(reply['text'] ?? '');
      } catch {
        throw unavailable();
      }
    },
    close: () => worker.close(),
  };
}
