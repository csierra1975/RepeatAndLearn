// Turns phrases into audio. Behind an interface so the voice provider can be replaced.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AppError } from './errors.js';
import { pythonWorker } from './python-worker.js';

export interface Speech {
  /** WAV audio of `text` spoken in `lang`. */
  say(lang: string, text: string): Promise<Buffer>;
  close(): void;
}

export const DEFAULT_VOICES: Record<string, string> = {
  es: 'es_ES-davefx-medium',
  en: 'en_GB-cori-medium',
  de: 'de_DE-thorsten-medium',
};

export interface PiperOptions {
  python: string;
  worker: string;
  voicesDir: string;
  audioDir: string;
  voices?: Record<string, string>;
}

const unavailable = () => new AppError(503, 'La voz no está disponible en el servidor. Revisa la instalación de Piper.');

export function piperSpeech({ python, worker, voicesDir, audioDir, voices = DEFAULT_VOICES }: PiperOptions): Speech {
  const process = pythonWorker(python, [worker, voicesDir], 'piper');
  const inProgress = new Map<string, Promise<Buffer>>();

  return {
    say(lang, text) {
      const voice = voices[lang];
      if (!voice) return Promise.reject(new AppError(404, 'No hay voz para ese idioma.'));
      // Audio is shared by everyone with the same text, language and voice.
      const file = join(audioDir, `${createHash('sha256').update(`${voice}\n${text}`).digest('hex')}.wav`);
      let audio = inProgress.get(file);
      if (!audio) {
        audio = (async () => {
          if (!existsSync(file)) {
            if (!existsSync(join(voicesDir, `${voice}.onnx`))) throw unavailable();
            await mkdir(audioDir, { recursive: true });
            await process.call({ voice, text, output: file }).catch(() => {
              throw unavailable();
            });
          }
          return readFile(file);
        })().finally(() => inProgress.delete(file));
        inProgress.set(file, audio);
      }
      return audio;
    },
    close() {
      process.close();
    },
  };
}
