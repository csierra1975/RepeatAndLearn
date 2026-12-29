// The dictionary that can be opened from anywhere: a word typed in either language of an aprendizaje,
// what it means, where it appears in the person's phrases and whether it is in their vocabulary.
import type { FastifyInstance } from 'fastify';
import type { Db } from './db.js';
import type { Dictionary, Sense } from './dictionary.js';
import { AppError } from './errors.js';
import { needWordRoom } from './notebook.js';
import { cleanNote } from './text.js';
import { cleanText, LANGUAGE_PATTERN } from './format.js';
import { limiter } from './limits.js';
import type { Translator } from './translator.js';
import { logFailure } from './log.js';

const MAX_WORD = 60;
const MAX_MEANING = 300;
const EXAMPLES = 3;
const MOST_OTHERS = 5;
/** Explanations already translated, kept in memory. */
const KEPT = 2000;
const TRANSLATE_MS = 8000;

const lang = { type: 'string', pattern: LANGUAGE_PATTERN.source } as const;
const word = { type: 'string', maxLength: MAX_WORD } as const;
const body = (properties: object) => ({ type: 'object', required: Object.keys(properties), additionalProperties: false, properties }) as const;

export function wordSearchRoutes(app: FastifyInstance, db: Db, { dictionary, translator }: { dictionary: Dictionary; translator: Translator }) {
  const searches = limiter(60, 1);
  const explained = new Map<string, string>();

  /**
   * The person's own language and the aprendizaje the words of another one go to: the active one when it
   * is of that language.
   */
  async function learningOf(userId: string, other: string) {
    const { rows } = await db.query(
      `SELECT u.base_language AS own, l.id AS "learningId"
       FROM users u JOIN learnings l ON l.user_id = u.id
       WHERE u.id = $1 AND $2 <> u.base_language AND u.base_language IN (l.base_language, l.target_language)
         AND $2 IN (l.base_language, l.target_language)
       ORDER BY l.id = u.learning_id DESC LIMIT 1`,
      [userId, other],
    );
    if (!rows[0]) throw new AppError(404, 'No estás aprendiendo ese idioma.');
    return rows[0] as { own: string; learningId: string };
  }

  /** The words of the vocabulary among these, keyed as they were asked. «to book» counts as «book». */
  async function savedAmong(learningId: string, language: string, words: string[]) {
    const { rows } = await db.query(
      `SELECT asked, w.id::int AS id, w.word, w.meaning, w.favorite
       FROM unnest($3::text[]) AS asked
       JOIN words w ON w.learning_id = $1 AND w.lang = $2 AND lower(w.word) IN (lower(asked), 'to ' || lower(asked))`,
      [learningId, language, words],
    );
    return new Map(rows.map(({ asked, ...saved }) => [asked as string, saved as { id: number; word: string; meaning: string; favorite: boolean }]));
  }

  /** Phrases with the word, the person's own first and the short ones before the long. */
  async function examples(userId: string, language: string, translatedTo: string, asked: string) {
    const bare = asked.replace(/^to /i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const { rows } = await db.query(
      `SELECT b.id AS "bookId", p.code, coalesce(nullif(b.title, ''), b.collection) AS book, a.content AS text, o.content AS translation
       FROM phrase_texts a
       JOIN phrases p ON p.id = a.phrase_id
       JOIN books b ON b.id = p.book_id AND (b.owner_id = $1 OR b.owner_id IS NULL OR shared_book($1, b.id))
       JOIN phrase_texts o ON o.phrase_id = p.id AND o.lang = $3
       WHERE a.lang = $2 AND a.content ~* $4
       ORDER BY b.owner_id IS NULL, length(a.content), p.id LIMIT 30`,
      [userId, language, translatedTo, `(^|[^[:alnum:]])${bare}($|[^[:alnum:]])`],
    );
    const byText = new Map(rows.map((row) => [(row.text as string).toLowerCase(), row]));
    return [...byText.values()].slice(0, EXAMPLES);
  }

  /** What tells a meaning apart, in the person's language. As it is when it cannot be translated. */
  async function explain(from: string, to: string, explanation: string): Promise<string> {
    const text = explanation.replace(/^\d+\.\s*/, '').slice(0, 200);
    if (!text || !translator.supports(from, to)) return text;
    const key = `${from} ${to} ${text}`;
    const known = explained.get(key);
    if (known !== undefined) return known;
    let timer: NodeJS.Timeout | undefined;
    const translated = translator.translate(from, to, text).then((result) => {
      if (explained.size >= KEPT) explained.delete(explained.keys().next().value!);
      explained.set(key, result);
      return result;
    });
    // The first time a model has to be downloaded; the word is not made to wait for it.
    const late = new Promise<string>((resolve) => (timer = setTimeout(resolve, TRANSLATE_MS, text)));
    try {
      return await Promise.race([translated, late]);
    } catch (error) {
      logFailure('La explicación de una palabra se ha quedado sin traducir', error);
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  /** A word the dictionary does not have is left to the translator; null when it gives the word back. */
  async function guess(from: string, to: string, asked: string): Promise<string | null> {
    if (!translator.supports(from, to)) return null;
    try {
      const translation = await translator.translate(from, to, asked);
      return translation.toLowerCase() === asked.toLowerCase() ? null : translation;
    } catch (error) {
      logFailure('Una palabra se ha quedado sin traducir', error);
      return null;
    }
  }

  /** The words of the other language for one of your own, each with what it is used for. */
  function others(senses: Sense[], asked: string) {
    const found = new Map<string, { word: string; part: string; hint: string }>();
    // The first translation of every meaning goes before the second of any.
    for (let i = 0; i < 3; i++) {
      for (const { part, translations, explanation } of senses) {
        const other = translations[i];
        // The word itself («date» is in the Spanish dictionary too) says nothing.
        if (other && !found.has(other) && other.toLowerCase() !== asked.toLowerCase() && other.length <= MAX_WORD) found.set(other, { word: other, part, hint: explanation.replace(/^\d+\.\s*/, '').slice(0, 200) });
      }
    }
    return [...found.values()].slice(0, MOST_OTHERS);
  }

  app.get<{ Querystring: { word: string; lang: string } }>(
    '/api/dictionary',
    { schema: { querystring: body({ word, lang }) } },
    async (request) => {
      searches.use(request.userId);
      const asked = cleanText(request.query.word).normalize('NFC').trim();
      if (!asked) throw new AppError(400, 'Escribe una palabra.');
      const other = request.query.lang;
      const { own, learningId } = await learningOf(request.userId, other);

      // Nobody says which of the two languages the word is in, so it is looked up as both.
      const [forward, backward, meaning] = await Promise.all([
        dictionary.senses(other, own, asked),
        dictionary.senses(own, other, asked),
        dictionary.meaning(other, own, asked),
      ]);
      let entry = forward && { word: forward.word, source: 'diccionario', senses: forward.senses };
      // The dictionary of your language first, then what the other one translates as your word («date» for «cita»).
      const meant = backward ? others(backward.senses, asked) : [];
      for (const { word, part, explanation } of meaning) {
        if (meant.length >= MOST_OTHERS) break;
        if (word.toLowerCase() === asked.toLowerCase() || word.length > MAX_WORD || meant.some((item) => item.word === word)) continue;
        meant.push({ word, part, hint: await explain(other, own, explanation) });
      }
      let reverse = meant.length ? { items: meant, source: 'diccionario' } : null;
      if (!entry && !reverse) {
        const translated = await guess(other, own, asked);
        if (translated) entry = { word: asked, source: 'traductor', senses: [{ part: '', translations: [translated], explanation: '' }] };
        else {
          const said = await guess(own, other, asked);
          if (said) reverse = { items: [{ word: said.slice(0, MAX_WORD), part: '', hint: '' }], source: 'traductor' };
        }
      }

      const saved = await savedAmong(learningId, other, [asked, ...(entry ? [entry.word] : []), ...(reverse?.items.map((item) => item.word) ?? [])]);
      return {
        saved: saved.get(asked) ?? null,
        entry: entry && {
          ...entry,
          senses: await Promise.all(entry.senses.map(async (sense) => ({ ...sense, explanation: await explain(other, own, sense.explanation) }))),
          saved: saved.get(entry.word) ?? null,
          examples: await examples(request.userId, other, own, entry.word),
        },
        reverse: reverse && {
          source: reverse.source,
          items: reverse.items.map((item) => ({ ...item, saved: saved.get(item.word) ?? null })),
          examples: await examples(request.userId, own, other, asked),
        },
      };
    },
  );

  // The star: the word goes to the vocabulary of its language as a favourite, or stops being one.
  app.put<{ Body: { word: string; lang: string; meaning: string; favorite: boolean } }>(
    '/api/dictionary/words',
    { schema: { body: body({ word, lang, meaning: { type: 'string', maxLength: MAX_MEANING }, favorite: { type: 'boolean' } }) } },
    async (request) => {
      const text = cleanNote(cleanText(request.body.word));
      const meaning = cleanNote(cleanText(request.body.meaning));
      if (!text) throw new AppError(400, 'Escribe la palabra.');
      if (!meaning) throw new AppError(400, 'Escribe lo que significa.');
      const { learningId } = await learningOf(request.userId, request.body.lang);
      await needWordRoom(db, request.userId, request.body.lang, text);
      const { rows } = await db.query(
        `INSERT INTO words (user_id, learning_id, word, lang, meaning, favorite) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (learning_id, lang, lower(word)) DO UPDATE SET favorite = excluded.favorite
         RETURNING id::int AS id, word, meaning, favorite`,
        [request.userId, learningId, text, request.body.lang, meaning, request.body.favorite],
      );
      return rows[0];
    },
  );
}
