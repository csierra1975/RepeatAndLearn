// Machine translation. Behind an interface so the provider can be replaced (DeepL is the planned upgrade).
import { ServiceError } from './errors.js';
import { measure } from './monitor.js';

export interface Translator {
  supports(from: string, to: string): boolean;
  translate(from: string, to: string, text: string): Promise<string>;
}

/** Language pairs with an Opus-MT model that has been converted to run here. */
export const OPUS_PAIRS = [
  'es-en', 'en-es', 'es-de', 'de-es', 'en-de', 'de-en',
  'es-fr', 'fr-es', 'en-fr', 'fr-en', 'de-fr', 'fr-de',
  'en-nl', 'nl-en', 'nl-fr',
];

/** The models a translation goes through: one, or two through English when the pair has none of its own. */
export function opusRoute(from: string, to: string): string[] | null {
  if (OPUS_PAIRS.includes(`${from}-${to}`)) return [`${from}-${to}`];
  const halves = [`${from}-en`, `en-${to}`];
  return from !== to && halves.every((pair) => OPUS_PAIRS.includes(pair)) ? halves : null;
}

type Pipeline = (text: string, options: object) => Promise<{ translation_text: string }[]>;

/** Opus-MT running on this server: free and private. Each pair is downloaded the first time (about 110 MB). */
export function opusTranslator(modelsDir: string): Translator {
  const pipelines = new Map<string, Promise<Pipeline>>();

  async function load(pair: string): Promise<Pipeline> {
    // Phrases are private: the model runtime must not send usage data.
    process.env['ORT_DISABLE_TELEMETRY'] ??= '1';
    const { env, pipeline } = await import('@huggingface/transformers');
    env.cacheDir = modelsDir;
    return (await pipeline('translation', `Xenova/opus-mt-${pair}`, { dtype: 'q8' })) as unknown as Pipeline;
  }

  async function run(pair: string, text: string): Promise<string> {
    let ready = pipelines.get(pair);
    if (!ready) {
      ready = load(pair);
      ready.catch(() => pipelines.delete(pair));
      pipelines.set(pair, ready);
    }
    try {
      // One phrase per call: batching pads the shorter ones and the model then adds rubbish.
      const [result] = await (await ready)(text, { max_new_tokens: 400 });
      return result!.translation_text.trim();
    } catch (error) {
      throw new ServiceError('traductor', new Error(`Translating ${pair} failed`, { cause: error }));
    }
  }

  return {
    supports: (from, to) => opusRoute(from, to) !== null,
    async translate(from, to, text) {
      let result = text;
      for (const pair of opusRoute(from, to) ?? [`${from}-${to}`]) {
        result = await measure('traducción', { pair, loaded: pipelines.has(pair), characters: result.length }, () => run(pair, result));
      }
      return result;
    },
  };
}
