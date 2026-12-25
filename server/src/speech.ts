// Turns phrases into audio with the Piper service. Behind an interface so the provider can be replaced.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AppError } from './errors.js';

export interface Speech {
  /** WAV audio of `text` spoken in `lang`. */
  say(lang: string, text: string): Promise<Buffer>;
  /** How each text sounds in `lang`, as the voice reads it, in the phonetic alphabet. */
  phonemes(lang: string, texts: string[]): Promise<string[]>;
}

/** The cause is only for the server's log; the person is told the rest. */
function failed(message: string, cause: unknown) {
  console.error('[piper]', cause);
  return new AppError(503, message);
}
const noAudio = (cause: unknown) => failed('Hay un problema y ahora no se puede escuchar el audio. Inténtalo más tarde.', cause);
const noPhonetics = (cause: unknown) => failed('Hay un problema y ahora no se puede mostrar la fonética.', cause);

/** Change it when the voices change, so that saved audios are made again. */
const VOICE_SET = 'piper-davefx-cori-thorsten-2';

/** Deletes the audios nobody has heard for longest until the rest fit in `maxBytes`. */
export async function tidyAudios(dir: string, maxBytes: number) {
  const files = [];
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.wav')) continue;
    const found = await stat(join(dir, name)).catch(() => null);
    if (found) files.push({ path: join(dir, name), size: found.size, heard: found.mtimeMs });
  }
  let total = files.reduce((sum, { size }) => sum + size, 0);
  if (total <= maxBytes) return;
  // Some more than needed, so it is not done again with the next audio.
  for (const { path, size } of files.sort((a, b) => a.heard - b.heard)) {
    if (total <= maxBytes * 0.9) return;
    await rm(path, { force: true });
    total -= size;
  }
}

/** New audios between one look at the space they take and the next. */
const TIDY_EVERY = 200;

export function piperSpeech(url: string, audioDir: string, maxBytes = 2 * 1024 ** 3): Speech {
  let made = 0;
  const inProgress = new Map<string, Promise<Buffer>>();

  async function synthesize(lang: string, text: string, file: string) {
    let response: Response;
    try {
      response = await fetch(`${url}/synthesize`, {
        method: 'POST',
        body: JSON.stringify({ lang, text }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      throw noAudio(error);
    }
    if (response.status === 404) throw new AppError(404, 'Todavía no hay voz para ese idioma.');
    if (!response.ok) throw noAudio(`/synthesize answered ${response.status}`);
    const audio = Buffer.from(await response.arrayBuffer());
    await mkdir(audioDir, { recursive: true });
    await writeFile(`${file}.part`, audio);
    await rename(`${file}.part`, file);
    if (made++ % TIDY_EVERY === 0) tidyAudios(audioDir, maxBytes).catch((error) => console.error('[piper]', error));
    return audio;
  }

  return {
    async phonemes(lang, texts) {
      let response: Response;
      try {
        response = await fetch(`${url}/phonemize`, { method: 'POST', body: JSON.stringify({ lang, texts }), signal: AbortSignal.timeout(30_000) });
      } catch (error) {
        throw noPhonetics(error);
      }
      // A voice container from before this existed does not know the address either.
      if (!response.ok) throw noPhonetics(`/phonemize answered ${response.status}: the "piper" container may need rebuilding`);
      return ((await response.json()) as { ipa: string[] }).ipa;
    },
    say(lang, text) {
      // Audio is shared by everyone with the same text, language and voice.
      const file = join(audioDir, `${createHash('sha256').update(`${VOICE_SET}\n${lang}\n${text}`).digest('hex')}.wav`);
      let audio = inProgress.get(file);
      if (!audio) {
        audio = readFile(file)
          .then(
            (saved) => {
              const now = new Date();
              utimes(file, now, now).catch(() => {}); // Heard today: among the last to be deleted.
              return saved;
            },
            () => synthesize(lang, text, file),
          )
          .finally(() => inProgress.delete(file));
        inProgress.set(file, audio);
      }
      return audio;
    },
  };
}
