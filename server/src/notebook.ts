// «Mi cuaderno»: favourite phrases, notes, vocabulary, today's review and the daily goal.
import type { FastifyInstance } from 'fastify';
import { transaction, type Db } from './db.js';
import type { Dictionary } from './dictionary.js';
import { AppError } from './errors.js';
import { cleanText, LANGUAGE_PATTERN } from './format.js';
import { cleanNote } from './text.js';
import { limiter } from './limits.js';
import { daySchema, INTERVALS, localDay } from './practice.js';
import type { Speech } from './speech.js';
import type { Translator } from './translator.js';
import { ACTIVE } from './learnings.js';

const MAX_NOTE = 2000;
const MAX_SECTION = 80;
const MAX_WORD = 60;
const MAX_MEANING = 300;
const MAX_WORDS = 5000;
const MAX_SECTIONS = 50;
const MAX_NOTES = 2000;
/** How many of each kind go into today's review. */
const REVIEW = { failed: 12, favorites: 4, words: 8 };

/**
 * What a favourite that is not a phrase of a book (an expression of the grammar guide, say) looks
 * like. Returns null when the key is unknown.
 */
export type DescribeItem = (item: string) => { text: string; translation: string; lang: string; origin: string } | null;

const id = { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } as const;
const idParams = { type: 'object', properties: { id } } as const;
const lang = { type: 'string', pattern: LANGUAGE_PATTERN.source } as const;
const body = (properties: object, required: string[] = Object.keys(properties)) =>
  ({ type: 'object', required, additionalProperties: false, properties }) as const;
const itemParams = { type: 'object', properties: { item: { type: 'string', maxLength: 120 } } } as const;
const contentBody = body({ content: { type: 'string', maxLength: MAX_NOTE } });
const dayQuery = { type: 'object', properties: { day: daySchema } } as const;

/** The phrases of a person with everything needed to show them and play them outside their book. */
const PHRASES = `
  SELECT p.id::text AS "phraseId", p.code, p.book_id AS "bookId", b.title AS "bookTitle", b.number AS "bookNumber", b.copied OR coalesce(b.owner_id <> $1, false) AS "bookCopied", b.owner_id IS NULL AS "bookStandard",
    ((SELECT count(*) FROM phrases o WHERE o.book_id = p.book_id AND o.position < p.position)::int
      / b.phrases_per_page) + 1 AS page,
    (SELECT jsonb_object_agg(t.lang, t.content) FROM phrase_texts t WHERE t.phrase_id = p.id) AS text,
    coalesce((SELECT t.seconds FROM phrase_texts t WHERE t.phrase_id = p.id AND t.lang = b.base_language), 1) AS seconds,
    (SELECT coalesce(jsonb_agg(t.lang), '[]') FROM phrase_texts t WHERE t.phrase_id = p.id AND t.automatic) AS automatic,
    EXISTS (SELECT 1 FROM favorites f WHERE f.learning_id = ${ACTIVE} AND f.phrase_id = p.id) AS favorite,
    coalesce((SELECT n.content FROM phrase_notes n WHERE n.learning_id = ${ACTIVE} AND n.phrase_id = p.id), '') AS note
  FROM phrases p
  JOIN (
    SELECT *, (row_number() OVER (
      PARTITION BY copied, collection
      ORDER BY closed DESC, array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int AS number
    FROM books WHERE owner_id = $1
    UNION ALL
    SELECT *, (row_number() OVER (ORDER BY situation))::int FROM books WHERE owner_id IS NULL
    UNION ALL
    -- Those of other people in this person's groups.
    SELECT *, (row_number() OVER (
      PARTITION BY owner_id, copied, collection
      ORDER BY closed DESC, array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int
    FROM books WHERE owner_id <> $1 AND owner_id IN (
      SELECT o.owner_id FROM books o JOIN group_items i ON i.book_id = o.id
      JOIN group_members gm ON gm.group_id = i.group_id WHERE gm.user_id = $1)
  ) b ON b.id = p.book_id AND (b.owner_id = $1 OR b.owner_id IS NULL OR shared_book($1, b.id))`;

/** Leaves out what was kept about phrases the person can no longer use, such as those of a group they left. */
const STILL_THERE = `(phrase_id IS NULL OR EXISTS (SELECT 1 FROM phrases p JOIN books b ON b.id = p.book_id
  WHERE p.id = phrase_id AND (b.owner_id = $1 OR b.owner_id IS NULL OR shared_book($1, b.id))))`;

/** Adds to the phrases of a book whether they are favourites and the person's note on them. */
export async function markPhrases<T extends { key: string }>(db: Db, userId: string, phrases: T[]) {
  const keys = phrases.map((phrase) => phrase.key);
  const { rows: favorites } = await db.query(
    `SELECT phrase_id::text AS id FROM favorites WHERE learning_id = ${ACTIVE} AND phrase_id = ANY($2::bigint[])`,
    [userId, keys],
  );
  const { rows: notes } = await db.query(
    `SELECT phrase_id::text AS id, content FROM phrase_notes WHERE learning_id = ${ACTIVE} AND phrase_id = ANY($2::bigint[])`,
    [userId, keys],
  );
  const starred = new Set(favorites.map((row) => row.id));
  const written = new Map(notes.map((row) => [row.id, row.content as string]));
  return phrases.map(({ key, ...phrase }) => ({
    ...phrase,
    phraseId: String(key),
    favorite: starred.has(String(key)),
    note: written.get(String(key)) ?? '',
  }));
}

/** Days in a row with some practice; today does not break it while it has not been practised yet. */
export function streakOf(days: string[], today: string): number {
  const practised = new Set(days);
  const before = (day: string) => new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10);
  let day = practised.has(today) ? today : before(today);
  let streak = 0;
  for (; practised.has(day); day = before(day)) streak++;
  return streak;
}

export async function practised(db: Db, userId: string, day: string, count: number) {
  await db.query(
    `INSERT INTO practice_days (user_id, learning_id, day, count) SELECT id, learning_id, $2, $3 FROM users WHERE id = $1
     ON CONFLICT (learning_id, day) DO UPDATE SET count = practice_days.count + excluded.count`,
    [userId, day, count],
  );
}

export interface NotebookOptions {
  speech: Speech;
  translator: Translator;
  dictionary: Dictionary;
  describeItem?: DescribeItem;
}

/** A word already kept can always be saved again. */
export async function needWordRoom(db: Db, userId: string, lang: string, word: string) {
  const { rows } = await db.query(
    `SELECT (SELECT count(*)::int FROM words WHERE user_id = $1) AS total,
       EXISTS (SELECT 1 FROM words w JOIN users u ON u.learning_id = w.learning_id WHERE u.id = $1 AND w.lang = $2 AND lower(w.word) = lower($3)) AS kept`,
    [userId, lang, word],
  );
  if (rows[0].total >= MAX_WORDS && !rows[0].kept) {
    throw new AppError(400, `Puedes guardar ${MAX_WORDS} palabras como mucho. Borra alguna para guardar otra.`);
  }
}

export function notebookRoutes(app: FastifyInstance, db: Db, { speech, translator, dictionary, describeItem }: NotebookOptions) {
  // Any text can be looked up or listened to, and both take work.
  const lookups = limiter(60, 1);
  const spoken = limiter(60, 1);

  async function user(userId: string) {
    const { rows } = await db.query(
      `SELECT u.speak_language AS speak, u.learn_language AS learn, l.daily_goal AS goal
       FROM users u JOIN learnings l ON l.id = u.learning_id WHERE u.id = $1`,
      [userId],
    );
    return rows[0] as { speak: string; learn: string; goal: number };
  }

  async function ownPhrase(userId: string, phraseId: number) {
    const { rows } = await db.query(
      'SELECT 1 FROM phrases p JOIN books b ON b.id = p.book_id WHERE p.id = $1 AND (b.owner_id = $2 OR b.owner_id IS NULL OR shared_book($2, b.id))',
      [phraseId, userId],
    );
    if (!rows.length) throw new AppError(404, 'No encontramos esa frase.');
  }

  const found = (rowCount: number | null, message: string) => {
    if (!rowCount) throw new AppError(404, message);
  };

  const written = (value: string, message = 'Escribe algo.') => {
    const clean = cleanNote(value);
    if (!clean) throw new AppError(400, message);
    return clean;
  };

  /** Phrases to repeat today (failed ones that are due, then some favourites) and words to go over. */
  async function todaysReview(userId: string, day: string) {
    const { rows: due } = await db.query(
      `${PHRASES}
       JOIN phrase_reviews v ON v.phrase_id = p.id AND v.user_id = $1 AND v.due <= $2::date
       JOIN users u ON u.id = v.user_id AND u.speak_language = v.speak AND u.learn_language = v.learn
       ORDER BY v.due, p.id LIMIT ${REVIEW.failed}`,
      [userId, day],
    );
    const { rows: favorites } = await db.query(
      `${PHRASES}
       WHERE EXISTS (SELECT 1 FROM favorites f WHERE f.learning_id = ${ACTIVE} AND f.phrase_id = p.id)
         AND NOT (p.id = ANY($2::bigint[]))
       -- A different handful every day, the same one all day.
       ORDER BY md5(p.id::text || $3) LIMIT ${REVIEW.favorites}`,
      [userId, due.map((phrase) => phrase.phraseId), day],
    );
    const { rows: words } = await db.query(
      `SELECT count(*)::int AS total FROM words
       WHERE learning_id = ${ACTIVE} AND (due IS NULL OR due <= $2::date)`,
      [userId, day],
    );
    return { due, favorites, words: Math.min(words[0].total as number, REVIEW.words) };
  }

  app.get<{ Querystring: { day?: string } }>('/api/notebook', { schema: { querystring: dayQuery } }, async (request) => {
    const day = localDay(request.query.day);
    const { goal } = await user(request.userId);
    const { rows } = await db.query(
      `SELECT
         (SELECT count(*)::int FROM favorites WHERE learning_id = ${ACTIVE} AND ${STILL_THERE}) AS favorites,
         (SELECT count(*)::int FROM words WHERE learning_id = ${ACTIVE}) AS words,
         (SELECT count(*)::int FROM words WHERE learning_id = ${ACTIVE} AND (due IS NULL OR due <= $2::date)) AS "wordsDue",
         (SELECT count(*)::int FROM notes n JOIN note_sections s ON s.id = n.section_id WHERE s.learning_id = ${ACTIVE})
           + (SELECT count(*)::int FROM grammar_notes WHERE learning_id = ${ACTIVE})
           + (SELECT count(*)::int FROM phrase_notes WHERE learning_id = ${ACTIVE} AND ${STILL_THERE}) AS notes`,
      [request.userId, day],
    );
    const { rows: days } = await db.query(
      `SELECT day::text AS day, count FROM practice_days WHERE learning_id = ${ACTIVE} ORDER BY day DESC LIMIT 1000`,
      [request.userId],
    );
    const review = await todaysReview(request.userId, day);
    return {
      ...rows[0],
      review: { failed: review.due.length, favorites: review.favorites.length, words: review.words },
      today: days.find((row) => row.day === day)?.count ?? 0,
      goal,
      streak: streakOf(days.map((row) => row.day as string), day),
    };
  });

  app.get<{ Querystring: { day?: string; only?: 'failed' | 'favorites' } }>(
    '/api/review',
    { schema: { querystring: { type: 'object', properties: { day: daySchema, only: { type: 'string', enum: ['failed', 'favorites'] } } } } },
    async (request) => {
    const { due, favorites } = await todaysReview(request.userId, localDay(request.query.day));
    const { only } = request.query;
    return only === 'failed' ? due : only === 'favorites' ? favorites : [...due, ...favorites];
    },
  );

  // What has been practised counts towards the daily goal.
  app.post<{ Body: { count: number; day?: string } }>(
    '/api/activity',
    { schema: { body: body({ count: { type: 'integer', minimum: 1, maximum: 100 }, day: daySchema }, ['count']) } },
    async (request, reply) => {
      await practised(db, request.userId, localDay(request.body.day), request.body.count);
      reply.code(204);
    },
  );

  app.get('/api/favorites', async (request) => {
    const { rows: phrases } = await db.query(
      `${PHRASES} JOIN favorites own ON own.phrase_id = p.id AND own.learning_id = ${ACTIVE} ORDER BY own.created_at DESC, p.id`,
      [request.userId],
    );
    const { rows: items } = await db.query(
      `SELECT item FROM favorites WHERE learning_id = ${ACTIVE} AND item IS NOT NULL ORDER BY created_at DESC`,
      [request.userId],
    );
    return { phrases, items: items.map(({ item }) => ({ item, ...describeItem?.(item) })) };
  });

  app.put<{ Params: { id: number } }>('/api/favorites/phrases/:id', { schema: { params: idParams } }, async (request, reply) => {
    await ownPhrase(request.userId, request.params.id);
    await db.query('INSERT INTO favorites (user_id, learning_id, phrase_id) SELECT id, learning_id, $2 FROM users WHERE id = $1 ON CONFLICT DO NOTHING', [
      request.userId,
      request.params.id,
    ]);
    reply.code(204);
  });

  app.delete<{ Params: { id: number } }>('/api/favorites/phrases/:id', { schema: { params: idParams } }, async (request, reply) => {
    await db.query(`DELETE FROM favorites WHERE learning_id = ${ACTIVE} AND phrase_id = $2`, [request.userId, request.params.id]);
    reply.code(204);
  });

  app.put<{ Params: { item: string } }>('/api/favorites/items/:item', { schema: { params: itemParams } }, async (request, reply) => {
    if (!describeItem?.(request.params.item)) throw new AppError(404, 'No encontramos lo que buscas.');
    await db.query('INSERT INTO favorites (user_id, learning_id, item) SELECT id, learning_id, $2 FROM users WHERE id = $1 ON CONFLICT DO NOTHING', [
      request.userId,
      request.params.item,
    ]);
    reply.code(204);
  });

  app.delete<{ Params: { item: string } }>('/api/favorites/items/:item', { schema: { params: itemParams } }, async (request, reply) => {
    await db.query(`DELETE FROM favorites WHERE learning_id = ${ACTIVE} AND item = $2`, [request.userId, request.params.item]);
    reply.code(204);
  });

  // The note on a phrase; writing nothing removes it.
  app.put<{ Params: { id: number }; Body: { content: string } }>(
    '/api/notes/phrases/:id',
    { schema: { params: idParams, body: contentBody } },
    async (request, reply) => {
      await ownPhrase(request.userId, request.params.id);
      const content = cleanNote(request.body.content);
      if (content) {
        await db.query(
          `INSERT INTO phrase_notes (user_id, learning_id, phrase_id, content)
           SELECT id, learning_id, $2, $3 FROM users WHERE id = $1
           ON CONFLICT (learning_id, phrase_id) DO UPDATE SET content = excluded.content, updated_at = now()`,
          [request.userId, request.params.id, content],
        );
      } else {
        await db.query(`DELETE FROM phrase_notes WHERE learning_id = ${ACTIVE} AND phrase_id = $2`, [request.userId, request.params.id]);
      }
      reply.code(204);
    },
  );

  app.get('/api/notes', async (request) => {
    const { rows: sections } = await db.query(
      `SELECT s.id::int AS id, s.name,
         coalesce((SELECT jsonb_agg(jsonb_build_object('id', n.id, 'content', n.content) ORDER BY n.id)
                   FROM notes n WHERE n.section_id = s.id), '[]') AS notes
       FROM note_sections s WHERE s.learning_id = ${ACTIVE} ORDER BY s.id`,
      [request.userId],
    );
    const { rows: phrases } = await db.query(
      `${PHRASES} JOIN phrase_notes own ON own.phrase_id = p.id AND own.learning_id = ${ACTIVE} ORDER BY own.updated_at DESC`,
      [request.userId],
    );
    const { rows: items } = await db.query(
      `SELECT item, content FROM grammar_notes WHERE learning_id = ${ACTIVE} ORDER BY updated_at DESC`,
      [request.userId],
    );
    return { sections, phrases, items: items.map((row) => ({ ...row, ...describeItem?.(row.item) })) };
  });

  // The note on a topic or expression of the grammar guide; writing nothing removes it.
  app.put<{ Params: { item: string }; Body: { content: string } }>(
    '/api/notes/items/:item',
    { schema: { params: itemParams, body: contentBody } },
    async (request, reply) => {
      const { item } = request.params;
      if (!describeItem?.(item)) throw new AppError(404, 'No encontramos lo que buscas.');
      const content = cleanNote(request.body.content);
      if (content) {
        await db.query(
          `INSERT INTO grammar_notes (user_id, learning_id, item, content)
           SELECT id, learning_id, $2, $3 FROM users WHERE id = $1
           ON CONFLICT (learning_id, item) DO UPDATE SET content = excluded.content, updated_at = now()`,
          [request.userId, item, content],
        );
      } else {
        await db.query(`DELETE FROM grammar_notes WHERE learning_id = ${ACTIVE} AND item = $2`, [request.userId, item]);
      }
      reply.code(204);
    },
  );

  const nameBody = body({ name: { type: 'string', maxLength: MAX_SECTION } });

  app.post<{ Body: { name: string } }>('/api/note-sections', { schema: { body: nameBody } }, async (request, reply) => {
    const { rows: had } = await db.query('SELECT count(*)::int AS total FROM note_sections WHERE user_id = $1', [request.userId]);
    if (had[0].total >= MAX_SECTIONS) throw new AppError(400, `Puedes tener ${MAX_SECTIONS} secciones como mucho. Borra alguna para crear otra.`);
    const { rows } = await db.query('INSERT INTO note_sections (user_id, learning_id, name) SELECT id, learning_id, $2 FROM users WHERE id = $1 RETURNING id::int AS id', [
      request.userId,
      written(request.body.name.replace(/\s+/g, ' '), 'Escribe el nombre de la sección.'),
    ]);
    reply.code(201);
    return rows[0];
  });

  app.patch<{ Params: { id: number }; Body: { name: string } }>(
    '/api/note-sections/:id',
    { schema: { params: idParams, body: nameBody } },
    async (request, reply) => {
      const name = written(request.body.name.replace(/\s+/g, ' '), 'Escribe el nombre de la sección.');
      const result = await db.query('UPDATE note_sections SET name = $3 WHERE id = $1 AND user_id = $2', [
        request.params.id,
        request.userId,
        name,
      ]);
      found(result.rowCount, 'No encontramos esa sección.');
      reply.code(204);
    },
  );

  app.delete<{ Params: { id: number } }>('/api/note-sections/:id', { schema: { params: idParams } }, async (request, reply) => {
    const result = await db.query('DELETE FROM note_sections WHERE id = $1 AND user_id = $2', [request.params.id, request.userId]);
    found(result.rowCount, 'No encontramos esa sección.');
    reply.code(204);
  });

  app.post<{ Params: { id: number }; Body: { content: string } }>(
    '/api/note-sections/:id/notes',
    { schema: { params: idParams, body: contentBody } },
    async (request, reply) => {
      const { rows: had } = await db.query(
        'SELECT count(*)::int AS total FROM notes n JOIN note_sections s ON s.id = n.section_id WHERE s.user_id = $1',
        [request.userId],
      );
      if (had[0].total >= MAX_NOTES) throw new AppError(400, `Puedes tener ${MAX_NOTES} notas como mucho. Borra alguna para añadir otra.`);
      const result = await db.query(
        `INSERT INTO notes (section_id, content) SELECT id, $3 FROM note_sections WHERE id = $1 AND user_id = $2
         RETURNING id::int AS id`,
        [request.params.id, request.userId, written(request.body.content)],
      );
      found(result.rowCount, 'No encontramos esa sección.');
      reply.code(201);
      return result.rows[0];
    },
  );

  const OWN_NOTE = 'id = $1 AND section_id IN (SELECT id FROM note_sections WHERE user_id = $2)';

  app.patch<{ Params: { id: number }; Body: { content: string } }>(
    '/api/notes/:id',
    { schema: { params: idParams, body: contentBody } },
    async (request, reply) => {
      const result = await db.query(`UPDATE notes SET content = $3 WHERE ${OWN_NOTE}`, [
        request.params.id,
        request.userId,
        written(request.body.content),
      ]);
      found(result.rowCount, 'No encontramos esa nota.');
      reply.code(204);
    },
  );

  app.delete<{ Params: { id: number } }>('/api/notes/:id', { schema: { params: idParams } }, async (request, reply) => {
    const result = await db.query(`DELETE FROM notes WHERE ${OWN_NOTE}`, [request.params.id, request.userId]);
    found(result.rowCount, 'No encontramos esa nota.');
    reply.code(204);
  });

  // What a word means, in the language the person speaks (or learns, for a word of their own).
  app.get<{ Querystring: { word: string; lang: string } }>(
    '/api/lookup',
    { schema: { querystring: body({ word: { type: 'string', maxLength: MAX_WORD }, lang }) } },
    async (request) => {
      lookups.use(request.userId);
      const word = written(cleanText(request.query.word));
      const from = request.query.lang;
      const me = await user(request.userId);
      const to = from === me.speak ? me.learn : me.speak;
      const entry = await dictionary.lookup(from, to, word);
      if (entry) return { ...entry, to, source: 'diccionario' };
      // Words the dictionary does not have are left to the translator, and said to be so.
      if (!translator.supports(from, to)) throw new AppError(404, 'No hemos encontrado qué significa esa palabra.');
      const translation = await translator.translate(from, to, word);
      return { word, meanings: [{ part: '', translations: [translation] }], to, source: 'traductor' };
    },
  );

  // The audio of a single word or short expression.
  app.get<{ Querystring: { text: string; lang: string } }>(
    '/api/say',
    { schema: { querystring: body({ text: { type: 'string', maxLength: MAX_WORD }, lang }) } },
    async (request, reply) => {
      spoken.use(request.userId);
      const audio = await speech.say(request.query.lang, written(cleanText(request.query.text)));
      reply.type('audio/wav');
      return audio;
    },
  );

  // Words saved in the active aprendizaje, with the phrase each one came from.
  app.get<{ Querystring: { day?: string } }>('/api/words', { schema: { querystring: dayQuery } }, async (request) => {
    const day = localDay(request.query.day);
    const { rows } = await db.query(
      `SELECT w.id::int AS id, w.word, w.lang, w.meaning, w.favorite, w.step, w.graded IS NULL AS fresh, w.lapsed,
         (w.due IS NULL OR w.due <= $2::date) AS due,
         (SELECT t.content FROM phrase_texts t WHERE t.phrase_id = w.phrase_id AND t.lang = w.lang) AS phrase
       FROM words w
       WHERE w.learning_id = ${ACTIVE} ORDER BY w.created_at DESC, w.id DESC`,
      [request.userId, day],
    );
    return rows;
  });

  app.post<{ Body: { word: string; lang: string; meaning: string; phraseId?: number } }>(
    '/api/words',
    {
      schema: {
        body: body(
          {
            word: { type: 'string', maxLength: MAX_WORD },
            lang,
            meaning: { type: 'string', maxLength: MAX_MEANING },
            phraseId: id,
          },
          ['word', 'lang', 'meaning'],
        ),
      },
    },
    async (request, reply) => {
      // Private, as the notes, and often taken from the dictionary as it comes: any character is kept.
      const word = written(cleanText(request.body.word), 'Escribe la palabra.');
      const meaning = written(cleanText(request.body.meaning), 'Escribe lo que significa.');
      const { phraseId } = request.body;
      if (phraseId) await ownPhrase(request.userId, phraseId);
      await needWordRoom(db, request.userId, request.body.lang, word);
      // Saving a word again only refreshes its meaning; what is already learned stays.
      await db.query(
        `INSERT INTO words (user_id, learning_id, word, lang, meaning, phrase_id)
         SELECT id, learning_id, $2, $3, $4, $5::bigint FROM users WHERE id = $1
         ON CONFLICT (learning_id, lang, lower(word)) DO UPDATE SET meaning = excluded.meaning`,
        [request.userId, word, request.body.lang, meaning, phraseId ?? null],
      );
      reply.code(204);
    },
  );

  app.delete<{ Params: { id: number } }>('/api/words/:id', { schema: { params: idParams } }, async (request, reply) => {
    const result = await db.query('DELETE FROM words WHERE id = $1 AND user_id = $2', [request.params.id, request.userId]);
    found(result.rowCount, 'No encontramos esa palabra.');
    reply.code(204);
  });

  // A card answered: known words come back later and later, the rest tomorrow.
  app.post<{ Params: { id: number }; Body: { knew: boolean; day?: string } }>(
    '/api/words/:id/review',
    { schema: { params: idParams, body: body({ knew: { type: 'boolean' }, day: daySchema }, ['knew']) } },
    async (request, reply) => {
      const day = localDay(request.body.day);
      await transaction(db, async (tx) => {
        const { rows } = await tx.query(
          'SELECT step, due::text, graded::text FROM words WHERE id = $1 AND user_id = $2 FOR UPDATE',
          [request.params.id, request.userId],
        );
        const before = rows[0] as { step: number; due: string | null; graded: string | null } | undefined;
        if (!before) throw new AppError(404, 'No encontramos esa palabra.');
        // As with phrases: only the first answer of the day counts.
        if (before.graded && before.graded >= day) return;
        const { knew } = request.body;
        // Knowing it before it is due does not move it forward.
        if (knew && before.due && before.due > day) return;
        const step = !knew || !before.graded ? 0 : Math.min(before.step + 1, INTERVALS.length - 1);
        await tx.query(
          'UPDATE words SET step = $2, due = $3::date + $4::int, graded = $3, lapsed = $5 WHERE id = $1',
          [request.params.id, step, day, knew ? INTERVALS[step] : 1, !knew],
        );
      });
      await practised(db, request.userId, day, 1);
      reply.code(204);
    },
  );
}
