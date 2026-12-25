import type { FastifyInstance } from 'fastify';
import type { Speech } from './speech.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { limiter } from './limits.js';
import { maxBooks } from './settings.js';
import { readPhraseFile, type TableFormat } from './files.js';
import { daySchema, localDay } from './practice.js';
import { markPhrases } from './notebook.js';
import type { PhraseFilter } from './phrase-filter.js';
import type { TranslationQueue } from './translations.js';
import type { Translator } from './translator.js';
import {
  DEFAULT_COLLECTION,
  LANGUAGES,
  LANGUAGE_PATTERN,
  LEVELS,
  MAX_FILE_BYTES,
  MAX_NAME_LENGTH,
  MAX_PHRASES,
  MAX_PHRASE_LENGTH,
  cleanText,
  parseBookFile,
  phraseKey,
  type BookFile,
  type Level,
  type Phrase,
} from './format.js';

interface Book {
  id: string;
  collection: string;
  title: string;
  level: Level;
  baseLanguage: string;
  phrasesPerPage: number;
  /** Still being written: it cannot be chosen for an aprendizaje. */
  closed: boolean;
  /** Languages it is translated into. */
  targets: string[];
  /** A ready-made book of situations, which nobody can change. */
  standard: boolean;
  /** Taken from the market: the person has it, but cannot change its phrases. */
  copied: boolean;
}

const BOOK_COLUMNS = `b.id, b.collection, b.title, b.level, b.base_language AS "baseLanguage", b.phrases_per_page AS "phrasesPerPage",
  b.closed, b.targets, b.owner_id IS NULL AS standard, b.copied`;
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const nameSchema = { type: 'string', maxLength: MAX_NAME_LENGTH } as const;
const levelSchema = { type: 'string', enum: LEVELS } as const;
const perPageSchema = { type: 'integer', minimum: 1, maximum: 1000 } as const;
const phrasesSchema = {
  type: 'array',
  maxItems: MAX_PHRASES,
  items: { type: 'string', maxLength: MAX_PHRASE_LENGTH },
} as const;

const targetsSchema = {
  type: 'array',
  maxItems: LANGUAGES.length,
  items: { type: 'string', pattern: LANGUAGE_PATTERN.source },
} as const;

/** Returns the book if the person can read it: their own, or one of the books of situations. */
export async function readableBook(db: Db | Tx, userId: string, bookId: string): Promise<Book> {
  if (UUID.test(bookId)) {
    const { rows } = await db.query(
      `SELECT ${BOOK_COLUMNS} FROM books b WHERE b.id = $1 AND (b.owner_id = $2 OR b.owner_id IS NULL)`,
      [bookId, userId],
    );
    if (rows[0]) return rows[0];
  }
  throw new AppError(404, 'No encontramos ese libro.');
}

/**
 * Returns the book only if the person can change it: it is theirs and does not come from the market,
 * unless `copies` says that does not matter. `lock` serialises writes to it.
 */
export async function ownBook(db: Db | Tx, userId: string, bookId: string, lock = false, copies = false): Promise<Book> {
  if (UUID.test(bookId)) {
    const { rows } = await db.query(
      `SELECT ${BOOK_COLUMNS} FROM books b WHERE b.id = $1 AND b.owner_id = $2 ${lock ? 'FOR UPDATE' : ''}`,
      [bookId, userId],
    );
    if (rows[0]?.copied && !copies) throw new AppError(403, 'Los libros del market no se pueden cambiar.');
    if (rows[0]) return rows[0];
    if ((await readableBook(db, userId, bookId)).standard) {
      throw new AppError(403, 'Los libros de situaciones no se pueden cambiar.');
    }
  }
  throw new AppError(404, 'No encontramos ese libro.');
}

/** Reuses the spelling of a collection the person already has, whatever case it is typed in. */
async function collectionName(db: Db | Tx, userId: string, name: string): Promise<string> {
  const clean = cleanText(name) || DEFAULT_COLLECTION;
  const { rows } = await db.query(
    'SELECT collection FROM books WHERE owner_id = $1 AND NOT copied AND lower(collection) = lower($2) LIMIT 1',
    [userId, clean],
  );
  return rows[0]?.collection ?? clean;
}

/** Whether there is room for one more book. */
export async function needRoom(tx: Tx, userId: string) {
  const { rows } = await tx.query('SELECT count(*)::int AS total FROM books WHERE owner_id = $1', [userId]);
  const max = await maxBooks(tx);
  if (rows[0].total >= max) {
    throw new AppError(400, `Ya tienes ${rows[0].total} libros y el máximo es ${max}. Borra alguno para añadir otro.`);
  }
}

type NewBook = Omit<Book, 'id' | 'closed' | 'targets' | 'standard' | 'copied'> & { closed?: boolean; targets?: string[] };

async function insertBook(tx: Tx, userId: string, book: NewBook): Promise<Book> {
  const targets = [...new Set(book.targets ?? [])].filter((lang) => lang !== book.baseLanguage);
  if (targets.some((lang) => !LANGUAGES.some((language) => language.code === lang))) {
    throw new AppError(400, 'Ese idioma todavía no está disponible.');
  }
  await needRoom(tx, userId);
  const { rows } = await tx.query(
    `INSERT INTO books AS b (owner_id, collection, title, level, base_language, phrases_per_page, closed, targets)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${BOOK_COLUMNS}`,
    [userId, await collectionName(tx, userId, book.collection), book.title, book.level, book.baseLanguage,
      book.phrasesPerPage, book.closed ?? true, targets],
  );
  return rows[0];
}

/** Which phrases would be added to a book, leaving out the ones already in it or repeated. */
async function newPhrases(db: Db | Tx, bookId: string | null, baseLanguage: string, phrases: Phrase[]) {
  const keys = new Set<string>();
  const codes = new Set<string>();
  let position = 0;
  if (bookId) {
    const { rows } = await db.query(
      `SELECT p.code, p.position, t.content FROM phrases p
       JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $2 WHERE p.book_id = $1`,
      [bookId, baseLanguage],
    );
    for (const row of rows) {
      keys.add(phraseKey(row.content));
      codes.add(row.code);
      position = Math.max(position, row.position);
    }
  }
  const existing = keys.size;
  const repeated: Phrase[] = [];
  const added = phrases.filter((phrase) => {
    const key = phraseKey(phrase.text[baseLanguage]!);
    if (keys.has(key)) {
      repeated.push(phrase);
      return false;
    }
    keys.add(key);
    return true;
  });
  return { added, repeated, duplicates: phrases.length - added.length, existing, codes, position };
}

/**
 * What a phrase already in the book gains from being written again: the languages it lacked, and
 * validated translations in place of machine ones. What a person wrote is never replaced.
 */
async function newTexts(db: Db | Tx, bookId: string, baseLanguage: string, repeated: Phrase[]) {
  if (!repeated.length) return [];
  const { rows } = await db.query(
    `SELECT p.id::text AS id, t.lang, t.content, t.automatic FROM phrases p
     JOIN phrase_texts t ON t.phrase_id = p.id WHERE p.book_id = $1`,
    [bookId],
  );
  const byKey = new Map(rows.filter((row) => row.lang === baseLanguage).map((row) => [phraseKey(row.content), row.id as string]));
  const validated = new Map(rows.map((row) => [`${row.id} ${row.lang}`, !row.automatic as boolean]));
  const found = new Map<string, { id: string; lang: string; content: string; automatic: boolean }>();
  for (const phrase of repeated) {
    const id = byKey.get(phraseKey(phrase.text[baseLanguage]!));
    if (!id) continue;
    for (const [lang, content] of Object.entries(phrase.text)) {
      const automatic = phrase.automatic?.includes(lang) ?? false;
      const before = validated.get(`${id} ${lang}`);
      if (lang === baseLanguage || before || (before === false && automatic)) continue;
      found.set(`${id} ${lang}`, { id, lang, content, automatic });
    }
  }
  return [...found.values()];
}

/** Appends phrases at the end of the book. They have already passed the filter. */
async function addPhrases(tx: Tx, book: Book, phrases: Phrase[]) {
  const found = await newPhrases(tx, book.id, book.baseLanguage, phrases);
  const { added, duplicates, codes } = found;
  const gained = await newTexts(tx, book.id, book.baseLanguage, found.repeated);
  await tx.query(
    `INSERT INTO phrase_texts (phrase_id, lang, content, automatic)
     SELECT r.id::bigint, r.lang, r.content, r.automatic
     FROM jsonb_to_recordset($1::jsonb) AS r(id text, lang text, content text, automatic boolean)
     ON CONFLICT (phrase_id, lang) DO UPDATE SET content = excluded.content, automatic = excluded.automatic`,
    [JSON.stringify(gained)],
  );
  if (found.existing + added.length > MAX_PHRASES) {
    throw new AppError(400, `Un libro admite como máximo ${MAX_PHRASES} frases.`);
  }
  // Ids from the file are kept when free; the rest get the next p0001, p0002...
  const taken = new Set([...codes, ...added.flatMap((phrase) => phrase.id ?? [])]);
  let next = 0;
  const freshCode = () => {
    let code: string;
    do code = `p${String(++next).padStart(4, '0')}`;
    while (taken.has(code));
    return code;
  };
  const used = new Set(codes);
  const rows = added.map((phrase, index) => {
    const code = phrase.id && !used.has(phrase.id) ? phrase.id : freshCode();
    used.add(code);
    return { code, position: found.position + index + 1, phrase };
  });
  const texts = rows.flatMap(({ code, phrase }) =>
    Object.entries(phrase.text).map(([lang, content]) => ({
      code,
      lang,
      content,
      automatic: phrase.automatic?.includes(lang) ?? false,
    })),
  );
  await tx.query(
    `INSERT INTO phrases (book_id, position, code)
     SELECT $1, r.position, r.code FROM jsonb_to_recordset($2::jsonb) AS r(position int, code text)`,
    [book.id, JSON.stringify(rows.map(({ code, position }) => ({ code, position })))],
  );
  await tx.query(
    `INSERT INTO phrase_texts (phrase_id, lang, content, automatic)
     SELECT p.id, r.lang, r.content, r.automatic
     FROM jsonb_to_recordset($2::jsonb) AS r(code text, lang text, content text, automatic boolean)
     JOIN phrases p ON p.book_id = $1 AND p.code = r.code`,
    [book.id, JSON.stringify(texts)],
  );
  return { added: added.length, duplicates, completed: gained.length };
}

/** Keeps the phrases that have a text in each of those languages; with none, all of them. */
const written = (languages: number) =>
  `NOT EXISTS (SELECT 1 FROM unnest($${languages}::text[]) AS wanted(lang)
     WHERE NOT EXISTS (SELECT 1 FROM phrase_texts w WHERE w.phrase_id = p.id AND w.lang = wanted.lang))`;

async function readPhrases(db: Db, book: Book, limit: number | null, offset = 0, random = false, languages: string[] = []) {
  const { rows } = await db.query(
    `SELECT p.code AS id, p.id AS key, p.position,
       jsonb_object_agg(t.lang, t.content) AS text,
       coalesce(jsonb_agg(t.lang ORDER BY t.lang) FILTER (WHERE t.automatic), '[]') AS automatic
     FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
     WHERE p.book_id = $1 AND ${written(4)}
     GROUP BY p.id ORDER BY ${random ? 'random()' : 'p.position'} LIMIT $2 OFFSET $3`,
    [book.id, limit, offset, languages],
  );
  return rows as { id: string; key: string; position: number; text: Record<string, string>; automatic: string[] }[];
}

/**
 * Books of a person, each numbered inside its collection (closed ones first, by level and then by
 * creation), or the books of situations, numbered as they come. With `bookId`, just that one.
 */
export async function listBooks(
  db: Db,
  userId: string,
  { bookId = null as string | null, day = localDay(undefined), standard = false } = {},
) {
  const { rows } = await db.query(
    `SELECT ${BOOK_COLUMNS}, b.number,
       m.id AS "marketId", CASE WHEN b.copied THEN a.public_name END AS author,
       coalesce(m.published AND NOT m.removed, false) AS published,
       coalesce(b.copied AND m.published AND NOT m.removed AND m.version > greatest(b.market_version, b.market_skipped), false) AS "hasUpdate",
       (SELECT count(*)::int FROM phrases p WHERE p.book_id = b.id) AS "phraseCount",
       (SELECT coalesce(jsonb_object_agg(x.lang, x.total), '{}') FROM (
          SELECT t.lang, count(*)::int AS total FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
          WHERE p.book_id = b.id GROUP BY t.lang) x) AS languages
     , (SELECT count(*)::int FROM phrases p
          JOIN phrase_reviews v ON v.phrase_id = p.id AND v.user_id = $1
          JOIN users u ON u.id = v.user_id AND u.speak_language = v.speak AND u.learn_language = v.learn
          WHERE p.book_id = b.id AND v.due <= $3::date) AS due
     FROM (
       SELECT *, (row_number() OVER (
         PARTITION BY copied, collection
         ORDER BY closed DESC, array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int AS number
       FROM books WHERE owner_id = $1
       UNION ALL
       SELECT *, (row_number() OVER (ORDER BY situation))::int FROM books WHERE owner_id IS NULL
     ) b
     LEFT JOIN market_books m ON m.id = b.market_id OR (m.book_id = b.id AND NOT b.copied)
     LEFT JOIN users a ON a.id = m.author_id
     WHERE CASE WHEN $2::uuid IS NULL THEN (b.owner_id IS NULL) = $4 ELSE b.id = $2 END
     ORDER BY lower(b.collection), b.number`,
    [userId, bookId, day, standard],
  );
  return rows;
}

interface ImportRequest {
  content: string;
  encoding?: 'base64';
  format?: 'json' | TableFormat;
  baseLanguage?: string;
  bookId?: string;
}

const asPhrases = (lines: string[], baseLanguage: string): Phrase[] =>
  lines
    .map(cleanText)
    .filter(Boolean)
    .map((line) => ({ text: { [baseLanguage]: line } }));

export function bookRoutes(app: FastifyInstance, db: Db, speech: Speech, translations: TranslationQueue, translator: Translator, filter: PhraseFilter) {
  const suggestions = limiter(60, 1);
  const reviews = limiter(30, 60, 'Has importado muchos ficheros seguidos. Espera un rato y vuelve a intentarlo.');
  /** Who has a file being read, which takes memory: one each. */
  const importing = new Set<string>();

  async function userPair(userId: string) {
    const { rows } = await db.query('SELECT speak_language AS speak, learn_language AS learn FROM users WHERE id = $1', [
      userId,
    ]);
    return rows[0] as { speak: string; learn: string };
  }

  /**
   * Translates what is missing once a book is closed, into the languages the whole book is meant to be in.
   * A language written by hand in some phrases only is left as it is until the person asks for the rest.
   */
  async function translateMissing(userId: string, bookId: string) {
    const book = await ownBook(db, userId, bookId);
    if (!book.closed) return;
    let wanted = book.targets;
    // A book that names no languages keeps the ones being practised when it is first translated.
    if (!wanted.length) {
      const { speak, learn } = await userPair(userId);
      wanted = [speak, learn].filter((lang) => lang !== book.baseLanguage);
      await db.query(`UPDATE books SET targets = $2 WHERE id = $1 AND targets = '{}'`, [book.id, wanted]);
    }
    for (const lang of wanted) translations.add(book.id, book.baseLanguage, lang);
  }

  // Public: the languages are chosen when the account is created.
  app.get('/api/languages', { config: { public: true } }, async () => LANGUAGES);

  app.get<{ Querystring: { day?: string } }>(
    '/api/books',
    { schema: { querystring: { type: 'object', properties: { day: daySchema } } } },
    async (request) => listBooks(db, request.userId, { day: localDay(request.query.day) }),
  );

  app.get<{ Querystring: { day?: string } }>(
    '/api/situations',
    { schema: { querystring: { type: 'object', properties: { day: daySchema } } } },
    async (request) => listBooks(db, request.userId, { day: localDay(request.query.day), standard: true }),
  );

  app.get<{ Params: { id: string } }>('/api/books/:id', async (request) => {
    await readableBook(db, request.userId, request.params.id);
    return (await listBooks(db, request.userId, { bookId: request.params.id }))[0];
  });

  interface Entry {
    text: Record<string, string>;
    automatic?: string[];
  }
  const entriesSchema = {
    type: 'array',
    maxItems: MAX_PHRASES,
    items: {
      type: 'object',
      required: ['text'],
      additionalProperties: false,
      properties: {
        text: { type: 'object', additionalProperties: { type: 'string', maxLength: MAX_PHRASE_LENGTH } },
        automatic: targetsSchema,
      },
    },
  } as const;

  /** Phrases typed by hand, alone or with their translations. */
  function typed(baseLanguage: string, lines: string[] = [], entries: Entry[] = []): Phrase[] {
    const written = entries.map(({ text, automatic = [] }, index): Phrase => {
      const clean = Object.fromEntries(
        Object.entries(text).map(([lang, value]) => [lang, cleanText(value)] as const).filter(([, value]) => value),
      );
      if (Object.keys(clean).some((lang) => !LANGUAGE_PATTERN.test(lang))) throw new AppError(400, 'No conocemos ese idioma.');
      if (!clean[baseLanguage]) throw new AppError(400, `Frase ${index + 1}: escribe la frase original.`);
      return { text: clean, automatic: automatic.filter((lang) => lang !== baseLanguage && clean[lang]) };
    });
    return [...asPhrases(lines, baseLanguage), ...written];
  }

  app.post<{
    Body: {
      collection?: string;
      title?: string;
      level?: Level;
      baseLanguage: string;
      phrasesPerPage?: number;
      phrases?: string[];
      languages?: string[];
      draft?: boolean;
    };
  }>(
    '/api/books',
    {
      bodyLimit: MAX_FILE_BYTES,
      schema: {
        body: {
          type: 'object',
          required: ['baseLanguage'],
          additionalProperties: false,
          properties: {
            collection: nameSchema,
            title: nameSchema,
            level: levelSchema,
            baseLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            phrasesPerPage: perPageSchema,
            phrases: phrasesSchema,
            languages: targetsSchema,
            draft: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const { level = 'principiante', baseLanguage, phrasesPerPage = 25, draft = false } = request.body;
      const title = cleanText(request.body.title ?? '');
      const collection = request.body.collection ?? '';
      const phrases = typed(baseLanguage, request.body.phrases);
      // A draft can start empty and be filled phrase by phrase.
      if (!phrases.length && !draft) throw new AppError(400, 'Escribe al menos una frase.');
      await filter.check(phrases);
      const result = await transaction(db, async (tx) => {
        const book = await insertBook(tx, request.userId, {
          collection, title, level, baseLanguage, phrasesPerPage, closed: !draft, targets: request.body.languages,
        });
        return { bookId: book.id, ...(await addPhrases(tx, book, phrases)) };
      });
      await translateMissing(request.userId, result.bookId);
      reply.code(201);
      return result;
    },
  );

  // «¿Das por cerrado el libro?»: it gets its level and what is not translated yet is translated.
  app.post<{ Params: { id: string }; Body: { level: Level } }>(
    '/api/books/:id/close',
    {
      schema: {
        body: { type: 'object', required: ['level'], additionalProperties: false, properties: { level: levelSchema } },
      },
    },
    async (request) => {
      await transaction(db, async (tx) => {
        const book = await ownBook(tx, request.userId, request.params.id, true);
        const { rows } = await tx.query('SELECT 1 FROM phrases WHERE book_id = $1 LIMIT 1', [book.id]);
        if (!rows.length) throw new AppError(400, 'Añade alguna frase antes de marcar el libro como listo.');
        await tx.query('UPDATE books SET closed = true, level = $2 WHERE id = $1', [book.id, request.body.level]);
      });
      await translateMissing(request.userId, request.params.id);
      return (await listBooks(db, request.userId, { bookId: request.params.id }))[0];
    },
  );

  // The «Traducir» button: a suggestion for what is being typed, not saved.
  app.post<{ Body: { from: string; to: string; text: string } }>(
    '/api/translate',
    {
      schema: {
        body: {
          type: 'object',
          required: ['from', 'to', 'text'],
          additionalProperties: false,
          properties: {
            from: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            to: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            text: { type: 'string', maxLength: MAX_PHRASE_LENGTH },
          },
        },
      },
    },
    async (request) => {
      suggestions.use(request.userId);
      const { from, to } = request.body;
      const text = cleanText(request.body.text);
      if (!text) throw new AppError(400, 'Escribe primero la frase.');
      if (!translations.supports(from, to)) throw new AppError(400, 'Todavía no podemos traducir a ese idioma.');
      return { text: cleanText(await translator.translate(from, to, text)).slice(0, MAX_PHRASE_LENGTH) };
    },
  );

  // Ticking the check of a machine translation that is right.
  app.post<{ Params: { id: string; code: string }; Body: { lang: string } }>(
    '/api/books/:id/phrases/:code/validate',
    {
      schema: {
        body: {
          type: 'object',
          required: ['lang'],
          additionalProperties: false,
          properties: { lang: { type: 'string', pattern: LANGUAGE_PATTERN.source } },
        },
      },
    },
    async (request, reply) => {
      const book = await ownBook(db, request.userId, request.params.id);
      const result = await db.query(
        `UPDATE phrase_texts t SET automatic = false FROM phrases p
         WHERE p.id = t.phrase_id AND p.book_id = $1 AND p.code = $2 AND t.lang = $3`,
        [book.id, request.params.code, request.body.lang],
      );
      if (!result.rowCount) throw new AppError(404, 'No encontramos esa traducción.');
      reply.code(204);
    },
  );

  app.patch<{ Params: { id: string }; Body: { collection?: string; title?: string; level?: Level; phrasesPerPage?: number } }>(
    '/api/books/:id',
    {
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: { collection: nameSchema, title: nameSchema, level: levelSchema, phrasesPerPage: perPageSchema },
        },
      },
    },
    async (request) => {
      // A book of the market can be paged differently, but the rest is its author's.
      const { title: newTitle, collection: newCollection, level: newLevel } = request.body;
      const pagesOnly = newTitle === undefined && newCollection === undefined && newLevel === undefined;
      await ownBook(db, request.userId, request.params.id, false, pagesOnly);
      const title = request.body.title === undefined ? null : cleanText(request.body.title);
      const collection =
        request.body.collection === undefined
          ? null
          : await collectionName(db, request.userId, request.body.collection);
      await db.query(
        `UPDATE books SET title = coalesce($2, title), level = coalesce($3, level),
                          phrases_per_page = coalesce($4, phrases_per_page),
                          collection = coalesce($5, collection) WHERE id = $1`,
        [request.params.id, title, request.body.level ?? null, request.body.phrasesPerPage ?? null, collection],
      );
      return (await listBooks(db, request.userId, { bookId: request.params.id }))[0];
    },
  );

  app.delete<{ Params: { id: string } }>('/api/books/:id', async (request, reply) => {
    await ownBook(db, request.userId, request.params.id, false, true);
    await db.query('DELETE FROM books WHERE id = $1', [request.params.id]);
    reply.code(204);
  });

  app.get<{ Params: { id: string }; Querystring: { page: number; order?: 'random' | 'review'; limit?: number; day?: string; practice?: boolean } }>(
    '/api/books/:id/phrases',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            order: { type: 'string', enum: ['random', 'review'] },
            // To practise: only the phrases that have both languages of the pair.
            practice: { type: 'boolean' },
            day: daySchema,
            limit: { type: 'integer', minimum: 1, maximum: MAX_PHRASES },
          },
        },
      },
    },
    async (request) => {
      const book = await readableBook(db, request.userId, request.params.id);
      const pair = request.query.practice ? Object.values(await userPair(request.userId)) : [];
      const { rows } = await db.query(
        `SELECT count(*)::int AS total FROM phrases p WHERE p.book_id = $1 AND ${written(2)}`,
        [book.id, pair],
      );
      const total: number = rows[0].total;
      // Today's review: the phrases of this book that are due for the pair being practised.
      if (request.query.order === 'review') {
        const { rows: due } = await db.query(
          `SELECT v.phrase_id FROM phrase_reviews v JOIN phrases p ON p.id = v.phrase_id AND p.book_id = $2
           JOIN users u ON u.id = v.user_id AND u.speak_language = v.speak AND u.learn_language = v.learn
           WHERE v.user_id = $1 AND v.due <= $3::date`,
          [request.userId, book.id, localDay(request.query.day)],
        );
        const ids = new Set(due.map((row) => String(row.phrase_id)));
        const phrases = (await readPhrases(db, book, null, 0, false, pair)).filter((phrase) => ids.has(phrase.key));
        return { page: 1, pages: 1, total, phrases: await markPhrases(db, request.userId, phrases) };
      }
      // A random session mixes the whole book, without repeating, and is not paginated.
      if (request.query.order === 'random') {
        const phrases = await readPhrases(db, book, request.query.limit ?? null, 0, true, pair);
        return { page: 1, pages: 1, total, phrases: await markPhrases(db, request.userId, phrases) };
      }
      const pages = Math.max(1, Math.ceil(total / book.phrasesPerPage));
      const page = Math.min(request.query.page, pages);
      const phrases = await readPhrases(db, book, book.phrasesPerPage, (page - 1) * book.phrasesPerPage, false, pair);
      return { page, pages, total, phrases: await markPhrases(db, request.userId, phrases) };
    },
  );

  app.post<{ Params: { id: string }; Body: { phrases?: string[]; entries?: Entry[] } }>(
    '/api/books/:id/phrases',
    {
      bodyLimit: MAX_FILE_BYTES,
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: { phrases: phrasesSchema, entries: entriesSchema },
        },
      },
    },
    async (request) => {
      // Judged before the book is locked. Its original language never changes.
      const { baseLanguage } = await ownBook(db, request.userId, request.params.id);
      const phrases = typed(baseLanguage, request.body.phrases, request.body.entries);
      if (!phrases.length) throw new AppError(400, 'Escribe al menos una frase.');
      await filter.check(phrases);
      const result = await transaction(db, async (tx) => {
        const book = await ownBook(tx, request.userId, request.params.id, true);
        return { bookId: book.id, ...(await addPhrases(tx, book, phrases)) };
      });
      await translateMissing(request.userId, result.bookId);
      return result;
    },
  );

  // Writes or corrects one text of a phrase, in the original language or in a translation.
  app.patch<{ Params: { id: string; code: string }; Body: { lang: string; text: string; automatic?: boolean } }>(
    '/api/books/:id/phrases/:code',
    {
      schema: {
        body: {
          type: 'object',
          required: ['lang', 'text'],
          additionalProperties: false,
          properties: {
            lang: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            text: { type: 'string', maxLength: MAX_PHRASE_LENGTH },
            // A translator's suggestion saved as it came, not validated.
            automatic: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const { lang } = request.body;
      const text = cleanText(request.body.text);
      if (!text) throw new AppError(400, 'La frase no puede quedar vacía.');
      await ownBook(db, request.userId, request.params.id);
      await filter.check([{ text: { [lang]: text } }]);
      await transaction(db, async (tx) => {
        const book = await ownBook(tx, request.userId, request.params.id, true);
        const { rows } = await tx.query('SELECT id FROM phrases WHERE book_id = $1 AND code = $2', [
          book.id,
          request.params.code,
        ]);
        if (!rows[0]) throw new AppError(404, 'No encontramos esa frase.');
        if (lang === book.baseLanguage) {
          const others = await tx.query(
            `SELECT t.content FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $2
             WHERE p.book_id = $1 AND p.id <> $3`,
            [book.id, lang, rows[0].id],
          );
          if (others.rows.some((row) => phraseKey(row.content) === phraseKey(text))) {
            throw new AppError(409, 'Esa frase ya está en el libro.');
          }
          // Machine translations of the old text are made again.
          await tx.query(
            `DELETE FROM phrase_texts WHERE phrase_id = $1 AND automatic AND EXISTS (
               SELECT 1 FROM phrase_texts WHERE phrase_id = $1 AND lang = $2 AND content <> $3)`,
            [rows[0].id, lang, text],
          );
        }
        await tx.query(
          `INSERT INTO phrase_texts (phrase_id, lang, content, automatic) VALUES ($1, $2, $3, $4)
           ON CONFLICT (phrase_id, lang) DO UPDATE SET content = excluded.content, automatic = excluded.automatic`,
          [rows[0].id, lang, text, lang !== book.baseLanguage && (request.body.automatic ?? false)],
        );
      });
      // A changed original, or a language new to the book, leaves translations to make.
      await translateMissing(request.userId, request.params.id);
      reply.code(204);
    },
  );

  app.delete<{ Params: { id: string; code: string } }>('/api/books/:id/phrases/:code', async (request, reply) => {
    await transaction(db, async (tx) => {
      const book = await ownBook(tx, request.userId, request.params.id, true);
      const result = await tx.query('DELETE FROM phrases WHERE book_id = $1 AND code = $2', [
        book.id,
        request.params.code,
      ]);
      if (!result.rowCount) throw new AppError(404, 'No encontramos esa frase.');
    });
    reply.code(204);
  });

  // Asks for a book in another language; it is translated from the original in the background.
  app.post<{ Params: { id: string }; Body: { lang: string } }>(
    '/api/books/:id/languages',
    {
      schema: {
        body: {
          type: 'object',
          required: ['lang'],
          additionalProperties: false,
          properties: { lang: { type: 'string', pattern: LANGUAGE_PATTERN.source } },
        },
      },
    },
    async (request, reply) => {
      const book = await readableBook(db, request.userId, request.params.id);
      const { lang } = request.body;
      if (lang !== book.baseLanguage && !translations.supports(book.baseLanguage, lang)) {
        throw new AppError(400, 'Todavía no podemos traducir a ese idioma.');
      }
      if (!book.standard && lang !== book.baseLanguage) {
        await db.query('UPDATE books SET targets = targets || $2::text WHERE id = $1 AND NOT $2 = ANY(targets)', [book.id, lang]);
      }
      translations.add(book.id, book.baseLanguage, lang);
      reply.code(202);
      return translations.status(book.id, lang);
    },
  );

  app.get<{ Params: { id: string; lang: string } }>('/api/books/:id/languages/:lang', async (request) => {
    const book = await readableBook(db, request.userId, request.params.id);
    return translations.status(book.id, request.params.lang);
  });

  app.get<{ Params: { id: string; code: string; lang: string } }>(
    '/api/books/:id/phrases/:code/audio/:lang',
    async (request, reply) => {
      const book = await readableBook(db, request.userId, request.params.id);
      const { rows } = await db.query(
        `SELECT t.content FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
         WHERE p.book_id = $1 AND p.code = $2 AND t.lang = $3`,
        [book.id, request.params.code, request.params.lang],
      );
      if (!rows[0]) throw new AppError(404, 'Esa frase todavía no está traducida a ese idioma.');
      const audio = await speech.say(request.params.lang, rows[0].content);
      reply.type('audio/wav');
      return audio;
    },
  );

  app.get<{ Params: { id: string } }>('/api/books/:id/export', async (request, reply) => {
    const book = await readableBook(db, request.userId, request.params.id);
    if (book.copied) throw new AppError(403, 'Un libro del market no se puede exportar: es de quien lo publicó.');
    const phrases = await readPhrases(db, book, null);
    const file: BookFile = {
      formatVersion: 1,
      collection: book.collection,
      ...(book.title ? { title: book.title } : {}),
      level: book.level,
      baseLanguage: book.baseLanguage,
      phrasesPerPage: book.phrasesPerPage,
      phrases: phrases.map(({ id, text, automatic }) => {
        const langs = Object.keys(text).sort((a, b) =>
          a === book.baseLanguage ? -1 : b === book.baseLanguage ? 1 : a.localeCompare(b),
        );
        return {
          id,
          text: Object.fromEntries(langs.map((lang) => [lang, text[lang]!])),
          ...(automatic.length ? { automatic } : {}),
        };
      }),
    };
    const name = (book.title || `${book.collection} ${book.level}`).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'libro';
    reply
      .header('content-disposition', `attachment; filename="libro.json"; filename*=UTF-8''${encodeURIComponent(name)}.json`)
      .type('application/json; charset=utf-8');
    return JSON.stringify(file, null, 2);
  });

  /** Reads the file and keeps it for an hour, until it is confirmed. */
  async function reviewFile(userId: string, sent: ImportRequest) {
    const { content, encoding, format = 'json', bookId, baseLanguage: requested } = sent;
    const book = bookId ? await ownBook(db, userId, bookId) : null;
    const bytes = Buffer.from(content, encoding ?? 'utf8');
    let file: BookFile;
    if (format === 'json') {
      const { speak } = await userPair(userId);
      file = parseBookFile(bytes.toString('utf8'), {
        baseLanguage: book?.baseLanguage ?? requested ?? speak,
        translated: true,
      });
      if (book && book.baseLanguage !== file.baseLanguage) {
        throw new AppError(400, 'El idioma original del fichero no es el mismo que el del libro.');
      }
    } else {
      // These files only have phrases; the rest comes from the form when confirming.
      const baseLanguage = book?.baseLanguage ?? requested ?? (await userPair(userId)).speak;
      const phrases = await readPhraseFile(bytes, format, baseLanguage);
      file = {
        formatVersion: 1,
        collection: DEFAULT_COLLECTION,
        level: 'principiante',
        baseLanguage,
        phrasesPerPage: 25,
        phrases,
      };
    }
    await filter.check(file.phrases);
    const { added, repeated, duplicates } = await newPhrases(db, book?.id ?? null, file.baseLanguage, file.phrases);
    const gained = book ? await newTexts(db, book.id, file.baseLanguage, repeated) : [];
    await db.query(`DELETE FROM imports WHERE owner_id = $1 OR created_at < now() - interval '1 hour'`, [
      userId,
    ]);
    const { rows } = await db.query('INSERT INTO imports (owner_id, payload) VALUES ($1, $2) RETURNING id', [
      userId,
      JSON.stringify({ file, bookId: book?.id ?? null }),
    ]);
    return {
      importId: rows[0].id as string,
      /** False when the file says nothing about the book, so the form decides. */
      describesBook: format === 'json',
      collection: await collectionName(db, userId, file.collection),
      title: file.title ?? '',
      level: file.level,
      baseLanguage: file.baseLanguage,
      phrases: added.length,
      translated: added.filter((phrase) => Object.keys(phrase.text).length > 1).length,
      duplicates,
      /** Translations that phrases already in the book would gain. */
      completed: gained.length,
    };
  }

  // Import happens in two steps: review the file (nothing saved to the library), then confirm.
  app.post<{ Body: ImportRequest }>(
    '/api/imports',
    {
      // The file travels as text or base64 inside JSON, so the request can be bigger than the file.
      bodyLimit: MAX_FILE_BYTES * 2,
      schema: {
        body: {
          type: 'object',
          required: ['content'],
          additionalProperties: false,
          properties: {
            content: { type: 'string' },
            encoding: { type: 'string', enum: ['base64'] },
            format: { type: 'string', enum: ['json', 'txt', 'csv', 'xlsx'] },
            baseLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            bookId: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      if (importing.has(request.userId)) throw new AppError(429, 'Todavía estamos leyendo tu fichero anterior. Espera un momento.');
      reviews.use(request.userId);
      importing.add(request.userId);
      try {
        return await reviewFile(request.userId, request.body);
      } finally {
        importing.delete(request.userId);
      }
    },
  );

  app.post<{ Params: { importId: string }; Body: { collection?: string; title?: string; level?: Level } | undefined }>(
    '/api/imports/:importId/confirm',
    {
      schema: {
        body: {
          type: ['object', 'null'],
          additionalProperties: false,
          properties: { collection: nameSchema, title: nameSchema, level: levelSchema },
        },
      },
    },
    async (request) => {
      const result = await transaction(db, async (tx) => {
        const { importId } = request.params;
        const { rows } = UUID.test(importId)
          ? await tx.query(
              `DELETE FROM imports WHERE id = $1 AND owner_id = $2 AND created_at > now() - interval '1 hour'
               RETURNING payload`,
              [importId, request.userId],
            )
          : { rows: [] };
        if (!rows[0]) throw new AppError(404, 'Ha pasado demasiado tiempo. Elige el fichero otra vez.');
        const { file, bookId } = rows[0].payload as { file: BookFile; bookId: string | null };
        const details = { ...file, ...request.body };
        const book = bookId
          ? await ownBook(tx, request.userId, bookId, true)
          : await insertBook(tx, request.userId, { ...details, title: cleanText(details.title ?? '') });
        // A shared book brought into a new, empty one keeps its name.
        if (bookId && file.title) {
          await tx.query(
            `UPDATE books SET title = $2 WHERE id = $1 AND title = ''
               AND NOT EXISTS (SELECT 1 FROM phrases WHERE book_id = $1)`,
            [book.id, file.title],
          );
        }
        return { bookId: book.id, ...(await addPhrases(tx, book, file.phrases)) };
      });
      await translateMissing(request.userId, result.bookId);
      return result;
    },
  );
}
