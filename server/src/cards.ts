// The fichas: families of words on a drawing. Fixed content in server/content/cards, the same for everybody.
import { readdirSync, readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { transaction, type Db } from './db.js';
import { AppError } from './errors.js';
import { ACTIVE } from './learnings.js';
import { inLibrary } from './library.js';
import type { Speech } from './speech.js';

type Lang = 'es' | 'en' | 'fr' | 'de' | 'nl';
type Texts = Record<Lang, string>;
interface Word {
  id: string;
  /** With its article, in the languages where it helps to learn it. */
  text: Texts;
  example: Texts;
  /** Where its name goes in the drawing, and the point it marks when it is not on the thing itself. */
  tag: [number, number];
  side?: 'L' | 'R';
  at?: [number, number];
}
export interface Card {
  id: string;
  group: string;
  title: Texts;
  /** The part of the first drawing that stands for the ficha in the list. */
  thumb: [number, number, number, number];
  drawings: { id: string; title?: string; box: [number, number, number, number]; words: Word[] }[];
}

const folder = new URL('../content/cards/', import.meta.url);
export const cards: Card[] = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8')));
const byId = new Map(cards.map((card) => [card.id, card]));
const wordsOf = (card: Card) => card.drawings.flatMap((drawing) => drawing.words.map((word) => ({ key: `${drawing.id}:${word.id}`, word })));

/** What a ficha is called in a language. */
export const cardTitle = (id: string, lang: string) => byId.get(id)?.title[lang as Lang] ?? 'Ficha';

function cardOf(id: string): Card {
  const card = byId.get(id);
  if (!card) throw new AppError(404, 'No encontramos esa ficha.');
  return card;
}

const lang = { type: 'string', enum: ['es', 'en', 'fr', 'de', 'nl'] } as const;
const pair = { querystring: { type: 'object', required: ['from', 'to'], properties: { from: lang, to: lang } } } as const;
interface Pair {
  Querystring: { from: Lang; to: Lang };
}

export function cardRoutes(app: FastifyInstance, db: Db, voice: Speech) {
  const learnedBy = async (userId: string, to: Lang) => {
    const { rows } = await db.query(`SELECT word FROM card_words WHERE learning_id = ${ACTIVE} AND lang = $2`, [userId, to]);
    return new Set(rows.map((row) => row.word as string));
  };

  /** The words pressed since the ficha was last completed, and how many times it has been. */
  const studiedBy = async (userId: string, card: string, to: Lang) => {
    const { rows } = await db.query(
      `SELECT array(SELECT word FROM card_seen WHERE user_id = $1 AND card = $2 AND lang = $3) AS seen,
         (SELECT count(*)::int FROM card_passes WHERE user_id = $1 AND card = $2 AND lang = $3) AS passes`,
      [userId, card, to],
    );
    return rows[0] as { seen: string[]; passes: number };
  };

  app.get<Pair>('/api/cards', { schema: pair }, async (request) => {
    const { from, to } = request.query;
    const learned = await learnedBy(request.userId, to);
    const added = await inLibrary(db, request.userId, 'card');
    return cards.map((card) => {
      const words = wordsOf(card);
      return {
        id: card.id,
        added: added.has(card.id),
        group: card.group,
        title: card.title[from],
        translation: card.title[to],
        image: card.drawings[0]!.id,
        box: card.drawings[0]!.box,
        thumb: card.thumb,
        parts: card.drawings.length > 1 ? card.drawings.map((drawing) => drawing.title) : [],
        total: words.length,
        learned: words.filter(({ key }) => learned.has(key)).length,
        // To be searched by any of its words.
        words: words.map(({ word }) => `${word.text[from]} · ${word.text[to]}`),
      };
    });
  });

  app.get<Pair & { Params: { id: string } }>('/api/cards/:id', { schema: pair }, async (request) => {
    const { from, to } = request.query;
    const card = cardOf(request.params.id);
    const learned = await learnedBy(request.userId, to);
    return {
      id: card.id,
      title: card.title[from],
      translation: card.title[to],
      ...(await studiedBy(request.userId, card.id, to)),
      drawings: card.drawings.map(({ id, title, box, words }) => ({
        id,
        title,
        box,
        words: words.map(({ id: word, text, example, tag, side, at }) => ({
          key: `${id}:${word}`,
          text: text[to],
          meaning: text[from],
          example: example[to],
          exampleMeaning: example[from],
          tag,
          side,
          at,
          learned: learned.has(`${id}:${word}`),
        })),
      })),
    };
  });

  // The word, or the sentence that shows how it is used.
  app.get<{ Params: { id: string }; Querystring: { word: string; lang: Lang; example?: boolean } }>(
    '/api/cards/:id/audio',
    { schema: { querystring: { type: 'object', required: ['word', 'lang'], properties: { word: { type: 'string', maxLength: 80 }, lang, example: { type: 'boolean' } } } } },
    async (request, reply) => {
      const { word: key, lang: spoken, example } = request.query;
      const found = wordsOf(cardOf(request.params.id)).find((item) => item.key === key)?.word;
      if (!found) throw new AppError(404, 'No encontramos esa palabra.');
      const audio = await voice.say(spoken, (example ? found.example : found.text)[spoken]);
      reply.type('audio/wav');
      return audio;
    },
  );

  // A word of the ficha has been pressed. With all of them it is completed, and starts over.
  app.post<{ Params: { id: string }; Body: { lang: Lang; word: string } }>(
    '/api/cards/:id/seen',
    {
      schema: {
        body: { type: 'object', required: ['lang', 'word'], additionalProperties: false, properties: { lang, word: { type: 'string', maxLength: 80 } } },
      },
    },
    async (request) => {
      const card = cardOf(request.params.id);
      const keys = wordsOf(card).map(({ key }) => key);
      const { lang: spoken, word } = request.body;
      if (!keys.includes(word)) throw new AppError(404, 'No encontramos esa palabra.');
      const of = [request.userId, card.id, spoken];
      await transaction(db, async (tx) => {
        await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [of.join(' ')]);
        await tx.query('INSERT INTO card_seen (user_id, card, lang, word) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [...of, word]);
        const { rows } = await tx.query(
          'SELECT count(*)::int AS n FROM card_seen WHERE user_id = $1 AND card = $2 AND lang = $3 AND word = ANY($4::text[])',
          [...of, keys],
        );
        if (rows[0].n < keys.length) return;
        await tx.query('DELETE FROM card_seen WHERE user_id = $1 AND card = $2 AND lang = $3', of);
        await tx.query('INSERT INTO card_passes (user_id, card, lang) VALUES ($1, $2, $3)', of);
      });
      return studiedBy(request.userId, card.id, spoken);
    },
  );

  // The words found at the first try in «Ponte a prueba».
  app.post<{ Params: { id: string }; Body: { lang: Lang; words: string[] } }>(
    '/api/cards/:id/learned',
    {
      schema: {
        body: {
          type: 'object',
          required: ['lang', 'words'],
          additionalProperties: false,
          properties: { lang, words: { type: 'array', minItems: 1, maxItems: 100, items: { type: 'string', maxLength: 80 } } },
        },
      },
    },
    async (request, reply) => {
      const known = new Set(wordsOf(cardOf(request.params.id)).map(({ key }) => key));
      const { lang: spoken, words } = request.body;
      if (!words.every((word) => known.has(word))) throw new AppError(404, 'No encontramos esa palabra.');
      await db.query(
        `INSERT INTO card_words (learning_id, lang, word) SELECT u.learning_id, $2, w FROM users u, unnest($3::text[]) w
         WHERE u.id = $1 AND u.learning_id IS NOT NULL ON CONFLICT DO NOTHING`,
        [request.userId, spoken, words],
      );
      reply.code(204);
    },
  );
}
