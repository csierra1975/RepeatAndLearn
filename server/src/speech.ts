// Turns phrases into audio with the Piper service. Behind an interface so the provider can be replaced.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AppError } from './errors.js';

export interface Speech {
  /** WAV audio of `text` spoken in `lang`. */
  say(lang: string, text: string): Promise<Buffer>;
  /** How each text sounds in `lang`, as the voice reads it, in the phonetic alphabet. */
  phonemes(lang: string, texts: string[]): Promise<string[]>;
}

const unavailable = () => new AppError(503, 'La voz no está disponible. ¿Está en marcha el contenedor "piper"?');

/** Change it when the voices change, so that saved audios are made again. */
const VOICE_SET = 'piper-davefx-cori-thorsten';

export function piperSpeech(url: string, audioDir: string): Speech {
  const inProgress = new Map<string, Promise<Buffer>>();

  async function synthesize(lang: string, text: string, file: string) {
    let response: Response;
    try {
      response = await fetch(`${url}/synthesize`, {
        method: 'POST',
        body: JSON.stringify({ lang, text }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw unavailable();
    }
    if (response.status === 404) throw new AppError(404, 'No hay voz para ese idioma.');
    if (!response.ok) throw unavailable();
    const audio = Buffer.from(await response.arrayBuffer());
    await mkdir(audioDir, { recursive: true });
    await writeFile(`${file}.part`, audio);
    await rename(`${file}.part`, file);
    return audio;
  }

  return {
    async phonemes(lang, texts) {
      let response: Response;
      try {
        response = await fetch(`${url}/phonemize`, { method: 'POST', body: JSON.stringify({ lang, texts }), signal: AbortSignal.timeout(30_000) });
      } catch {
        throw unavailable();
      }
      // A voice container from before this existed does not know the address either.
      if (!response.ok) throw new AppError(503, 'No se puede sacar la fonética. Hay que reconstruir el contenedor "piper".');
      return ((await response.json()) as { ipa: string[] }).ipa;
    },
    say(lang, text) {
      // Audio is shared by everyone with the same text, language and voice.
      const file = join(audioDir, `${createHash('sha256').update(`${VOICE_SET}\n${lang}\n${text}`).digest('hex')}.wav`);
      let audio = inProgress.get(file);
      if (!audio) {
        audio = readFile(file)
          .catch(() => synthesize(lang, text, file))
          .finally(() => inProgress.delete(file));
        inProgress.set(file, audio);
      }
      return audio;
    },
  };
}
