// Turns phrases into audio. Behind an interface so the voice provider can be replaced.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { AppError } from './errors.js';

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
  let child: ChildProcessWithoutNullStreams | null = null;
  let lastId = 0;
  const waiting = new Map<number, (error?: string) => void>();
  const inProgress = new Map<string, Promise<Buffer>>();

  function start() {
    const process = spawn(python, [worker, voicesDir]);
    const fail = (reason: string) => {
      if (child === process) child = null;
      for (const done of waiting.values()) done(reason);
      waiting.clear();
    };
    process.on('error', (error) => fail(error.message));
    process.on('exit', (code) => fail(`Piper ha terminado con código ${code}`));
    process.stdin.on('error', (error) => fail(error.message));
    process.stderr.on('data', (data) => console.error(`[piper] ${String(data).trimEnd()}`));
    createInterface({ input: process.stdout }).on('line', (line) => {
      try {
        const reply = JSON.parse(line) as { id: number; error?: string };
        waiting.get(reply.id)?.(reply.error);
        waiting.delete(reply.id);
      } catch {
        console.error(`[piper] ${line}`);
      }
    });
    return process;
  }

  function synthesize(voice: string, text: string, output: string) {
    child ??= start();
    const id = ++lastId;
    return new Promise<void>((resolve, reject) => {
      waiting.set(id, (error) => {
        if (!error) return resolve();
        console.error(`[piper] ${error}`);
        reject(unavailable());
      });
      child!.stdin.write(`${JSON.stringify({ id, voice, text, output })}\n`);
    });
  }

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
            await synthesize(voice, text, file);
          }
          return readFile(file);
        })().finally(() => inProgress.delete(file));
        inProgress.set(file, audio);
      }
      return audio;
    },
    close() {
      child?.kill();
      child = null;
    },
  };
}
