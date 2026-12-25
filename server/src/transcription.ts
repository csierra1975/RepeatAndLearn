// The phonetics of any sentence, such as the ones of a book.
import type { FastifyInstance } from 'fastify';
import { limiter } from './limits.js';
import type { Speech } from './speech.js';

/** The voice writes English with more symbols than the 44 sounds of the guide, so it is brought to them. */
function british(ipa: string): string {
  return ipa
    .replace(/[\u0329\u032f\u0361]/g, '')
    .replace(/ɹ/g, 'r')
    .replace(/ɛə/g, 'eə')
    .replace(/ɛ/g, 'e')
    .replace(/ᵻ/g, 'ɪ')
    .replace(/[ɐɚ]/g, 'ə')
    .replace(/iə/g, 'ɪə')
    .replace(/a(?![ɪʊ])/g, 'æ')
    .replace(/oː/g, 'ɔː')
    .replace(/[ɾʔ]/g, 't');
}

/**
 * The voice marks the stress just before the vowel (l'aɪk). Dictionaries, and the guide, put it before the
 * syllable (ˈlaɪk), so it goes back over the consonants that start it.
 */
const ONSET = /((?:[sʃ]?[pbtdkɡfθ][lrɹʁ]|s[ptkmnlw]|tʃ|dʒ|ts|[pbtdkɡfvθðszʃʒmnlrɹʁhɾçx])?[jw]?)([ˈˌ])/g;
/** The first consonants of a word all belong to its first syllable. */
const FIRST = /(^| )([pbtdkɡfvθðszʃʒmnlrɹʁhjwɾçx]+)([ˈˌ])/g;
const stressBySyllable = (ipa: string) => ipa.replace(FIRST, '$1$3$2').replace(ONSET, '$2$1');

export function transcription(lang: string, ipa: string): string {
  // Punctuation is kept by the voice for its pauses, and French links syllables with a hyphen.
  const clean = ipa.normalize('NFC').replace(/[.,;:!?¿¡"«»()…-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  // French has no stress of its own, and its dictionaries do not mark it.
  if (lang === 'fr') return `/${clean.replace(/[ˈˌ]/g, '')}/`;
  return `/${stressBySyllable(lang === 'en' ? british(clean) : clean)}/`;
}

/** Kept in memory: working it out again is quick. */
const KEPT = 5000;

export function transcriptionRoutes(app: FastifyInstance, voice: Speech) {
  const known = new Map<string, string>();
  const asked = limiter(60, 1);

  app.post<{ Body: { lang: string; texts: string[] } }>(
    '/api/transcriptions',
    {
      schema: {
        body: {
          type: 'object',
          required: ['lang', 'texts'],
          properties: {
            lang: { type: 'string', enum: ['es', 'en', 'fr', 'de', 'nl'] },
            texts: { type: 'array', maxItems: 100, items: { type: 'string', maxLength: 500 } },
          },
        },
      },
    },
    async (request) => {
      const { lang, texts } = request.body;
      const key = (text: string) => `${lang}\n${text}`;
      const found = new Map(texts.map((text) => [text, known.get(key(text))]));
      const missing = [...found].filter(([, ipa]) => ipa === undefined).map(([text]) => text);
      if (missing.length) {
        asked.use(request.userId);
        const said = await voice.phonemes(lang, missing);
        missing.forEach((text, i) => {
          const ipa = transcription(lang, said[i] ?? '');
          found.set(text, ipa);
          if (known.size >= KEPT) known.delete(known.keys().next().value!);
          known.set(key(text), ipa);
        });
      }
      return { ipa: texts.map((text) => found.get(text)) };
    },
  );
}
