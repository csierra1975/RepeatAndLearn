import type { FastifyInstance } from 'fastify';
import type { Speech } from './speech.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { readPhraseFile, type TableFormat } from './files.js';
import { daySchema, localDay } from './practice.js';
import { markPhrases } from './notebook.js';
import type { TranslationQueue } from './translations.js';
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
}

const BOOK_COLUMNS = `b.id, b.collection, b.title, b.level, b.base_language AS "baseLanguage", b.phrases_per_page AS "phrasesPerPage"`;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const nameSchema = { type: 'string', maxLength: MAX_NAME_LENGTH } as const;
const levelSchema = { type: 'string', enum: LEVELS } as const;
const perPageSchema = { type: 'integer', minimum: 1, maximum: 1000 } as const;
const phrasesSchema = {
  type: 'array',
  maxItems: MAX_PHRASES,
  items: { type: 'string', maxLength: MAX_PHRASE_LENGTH },
} as const;

/** Returns the book only if it belongs to the person asking; `lock` serialises writes to it. */
async function ownBook(db: Db | Tx, userId: string, bookId: string, lock = false): Promise<Book> {
  if (UUID.test(bookId)) {
    const { rows } = await db.query(
      `SELECT ${BOOK_COLUMNS} FROM books b WHERE b.id = $1 AND b.owner_id = $2 ${lock ? 'FOR UPDATE' : ''}`,
      [bookId, userId],
    );
    if (rows[0]) return rows[0];
  }
  throw new AppError(404, 'Ese libro no existe.');
}

/** Reuses the spelling of a collection the person already has, whatever case it is typed in. */
async function collectionName(db: Db | Tx, userId: string, name: string): Promise<string> {
  const clean = cleanText(name) || DEFAULT_COLLECTION;
  const { rows } = await db.query(
    'SELECT collection FROM books WHERE owner_id = $1 AND lower(collection) = lower($2) LIMIT 1',
    [userId, clean],
  );
  return rows[0]?.collection ?? clean;
}

async function insertBook(tx: Tx, userId: string, book: Omit<Book, 'id'>): Promise<Book> {
  const { rows } = await tx.query(
    `INSERT INTO books AS b (owner_id, collection, title, level, base_language, phrases_per_page)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${BOOK_COLUMNS}`,
    [userId, await collectionName(tx, userId, book.collection), book.title, book.level, book.baseLanguage, book.phrasesPerPage],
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
  const added = phrases.filter((phrase) => {
    const key = phraseKey(phrase.text[baseLanguage]!);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
  return { added, duplicates: phrases.length - added.length, existing, codes, position };
}

/** Appends phrases at the end of the book. */
async function addPhrases(tx: Tx, book: Book, phrases: Phrase[]) {
  const found = await newPhrases(tx, book.id, book.baseLanguage, phrases);
  const { added, duplicates, codes } = found;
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
  return { added: added.length, duplicates };
}

async function readPhrases(db: Db, book: Book, limit: number | null, offset = 0, random = false) {
  const { rows } = await db.query(
    `SELECT p.code AS id, p.id AS key, p.position,
       jsonb_object_agg(t.lang, t.content) AS text,
       coalesce(jsonb_agg(t.lang ORDER BY t.lang) FILTER (WHERE t.automatic), '[]') AS automatic
     FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
     WHERE p.book_id = $1 GROUP BY p.id ORDER BY ${random ? 'random()' : 'p.position'} LIMIT $2 OFFSET $3`,
    [book.id, limit, offset],
  );
  return rows as { id: string; key: string; position: number; text: Record<string, string>; automatic: string[] }[];
}

/** Books of a person, each numbered inside its collection: by level first, then by creation. */
async function listBooks(db: Db, userId: string, bookId: string | null = null, day = localDay(undefined)) {
  const { rows } = await db.query(
    `SELECT ${BOOK_COLUMNS}, b.number,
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
         PARTITION BY collection
         ORDER BY array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int AS number
       FROM books WHERE owner_id = $1
     ) b
     WHERE $2::uuid IS NULL OR b.id = $2
     ORDER BY lower(b.collection), b.number`,
    [userId, bookId, day],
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

export function bookRoutes(app: FastifyInstance, db: Db, speech: Speech, translations: TranslationQueue) {
  async function userPair(userId: string) {
    const { rows } = await db.query('SELECT speak_language AS speak, learn_language AS learn FROM users WHERE id = $1', [
      userId,
    ]);
    return rows[0] as { speak: string; learn: string };
  }

  /** Translates what is missing, in the languages the book has and the ones the person practises. */
  async function translateMissing(userId: string, bookId: string) {
    const book = await ownBook(db, userId, bookId);
    const { rows } = await db.query(
      'SELECT DISTINCT t.lang FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id WHERE p.book_id = $1',
      [book.id],
    );
    const { speak, learn } = await userPair(userId);
    for (const lang of new Set([...rows.map((row) => row.lang as string), speak, learn])) {
      translations.add(book.id, book.baseLanguage, lang);
    }
  }

  // Public: the languages are chosen when the account is created.
  app.get('/api/languages', { config: { public: true } }, async () => LANGUAGES);

  app.get<{ Querystring: { day?: string } }>(
    '/api/books',
    { schema: { querystring: { type: 'object', properties: { day: daySchema } } } },
    async (request) => listBooks(db, request.userId, null, localDay(request.query.day)),
  );

  app.get<{ Params: { id: string } }>('/api/books/:id', async (request) => {
    await ownBook(db, request.userId, request.params.id);
    return (await listBooks(db, request.userId, request.params.id))[0];
  });

  app.post<{ Body: { collection?: string; title?: string; level: Level; baseLanguage: string; phrasesPerPage?: number; phrases: string[] } }>(
    '/api/books',
    {
      bodyLimit: MAX_FILE_BYTES,
      schema: {
        body: {
          type: 'object',
          required: ['level', 'baseLanguage', 'phrases'],
          additionalProperties: false,
          properties: {
            collection: nameSchema,
            title: nameSchema,
            level: levelSchema,
            baseLanguage: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            phrasesPerPage: perPageSchema,
            phrases: phrasesSchema,
          },
        },
      },
    },
    async (request, reply) => {
      const { level, baseLanguage, phrasesPerPage = 25 } = request.body;
      const title = cleanText(request.body.title ?? '');
      const collection = request.body.collection ?? '';
      const phrases = asPhrases(request.body.phrases, baseLanguage);
      if (!phrases.length) throw new AppError(400, 'Escribe al menos una frase.');
      const result = await transaction(db, async (tx) => {
        const book = await insertBook(tx, request.userId, { collection, title, level, baseLanguage, phrasesPerPage });
        return { bookId: book.id, ...(await addPhrases(tx, book, phrases)) };
      });
      await translateMissing(request.userId, result.bookId);
      reply.code(201);
      return result;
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
      await ownBook(db, request.userId, request.params.id);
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
      return (await listBooks(db, request.userId, request.params.id))[0];
    },
  );

  app.delete<{ Params: { id: string } }>('/api/books/:id', async (request, reply) => {
    await ownBook(db, request.userId, request.params.id);
    await db.query('DELETE FROM books WHERE id = $1', [request.params.id]);
    reply.code(204);
  });

  app.get<{ Params: { id: string }; Querystring: { page: number; order?: 'random' | 'review'; limit?: number; day?: string } }>(
    '/api/books/:id/phrases',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            order: { type: 'string', enum: ['random', 'review'] },
            day: daySchema,
            limit: { type: 'integer', minimum: 1, maximum: MAX_PHRASES },
          },
        },
      },
    },
    async (request) => {
      const book = await ownBook(db, request.userId, request.params.id);
      const { rows } = await db.query('SELECT count(*)::int AS total FROM phrases WHERE book_id = $1', [book.id]);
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
        const phrases = (await readPhrases(db, book, null)).filter((phrase) => ids.has(phrase.key));
        return { page: 1, pages: 1, total, phrases: await markPhrases(db, request.userId, phrases) };
      }
      // A random session mixes the whole book, without repeating, and is not paginated.
      if (request.query.order === 'random') {
        const phrases = await readPhrases(db, book, request.query.limit ?? null, 0, true);
        return { page: 1, pages: 1, total, phrases: await markPhrases(db, request.userId, phrases) };
      }
      const pages = Math.max(1, Math.ceil(total / book.phrasesPerPage));
      const page = Math.min(request.query.page, pages);
      const phrases = await readPhrases(db, book, book.phrasesPerPage, (page - 1) * book.phrasesPerPage);
      return { page, pages, total, phrases: await markPhrases(db, request.userId, phrases) };
    },
  );

  app.post<{ Params: { id: string }; Body: { phrases: string[] } }>(
    '/api/books/:id/phrases',
    {
      bodyLimit: MAX_FILE_BYTES,
      schema: {
        body: {
          type: 'object',
          required: ['phrases'],
          additionalProperties: false,
          properties: { phrases: phrasesSchema },
        },
      },
    },
    async (request) => {
      const result = await transaction(db, async (tx) => {
        const book = await ownBook(tx, request.userId, request.params.id, true);
        const phrases = asPhrases(request.body.phrases, book.baseLanguage);
        if (!phrases.length) throw new AppError(400, 'Escribe al menos una frase.');
        return { bookId: book.id, ...(await addPhrases(tx, book, phrases)) };
      });
      await translateMissing(request.userId, result.bookId);
      return result;
    },
  );

  // Writes or corrects one text of a phrase, in the original language or in a translation.
  app.patch<{ Params: { id: string; code: string }; Body: { lang: string; text: string } }>(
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
          },
        },
      },
    },
    async (request, reply) => {
      const { lang } = request.body;
      const text = cleanText(request.body.text);
      if (!text) throw new AppError(400, 'La frase no puede quedar vacía.');
      await transaction(db, async (tx) => {
        const book = await ownBook(tx, request.userId, request.params.id, true);
        const { rows } = await tx.query('SELECT id FROM phrases WHERE book_id = $1 AND code = $2', [
          book.id,
          request.params.code,
        ]);
        if (!rows[0]) throw new AppError(404, 'Esa frase no existe.');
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
          `INSERT INTO phrase_texts (phrase_id, lang, content) VALUES ($1, $2, $3)
           ON CONFLICT (phrase_id, lang) DO UPDATE SET content = excluded.content, automatic = false`,
          [rows[0].id, lang, text],
        );
      });
      if (lang === (await ownBook(db, request.userId, request.params.id)).baseLanguage) {
        await translateMissing(request.userId, request.params.id);
      }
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
      if (!result.rowCount) throw new AppError(404, 'Esa frase no existe.');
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
      const book = await ownBook(db, request.userId, request.params.id);
      const { lang } = request.body;
      if (lang !== book.baseLanguage && !translations.supports(book.baseLanguage, lang)) {
        throw new AppError(400, 'No hay traductor para ese idioma.');
      }
      translations.add(book.id, book.baseLanguage, lang);
      reply.code(202);
      return translations.status(book.id, lang);
    },
  );

  app.get<{ Params: { id: string; lang: string } }>('/api/books/:id/languages/:lang', async (request) => {
    const book = await ownBook(db, request.userId, request.params.id);
    return translations.status(book.id, request.params.lang);
  });

  app.get<{ Params: { id: string; code: string; lang: string } }>(
    '/api/books/:id/phrases/:code/audio/:lang',
    async (request, reply) => {
      const book = await ownBook(db, request.userId, request.params.id);
      const { rows } = await db.query(
        `SELECT t.content FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
         WHERE p.book_id = $1 AND p.code = $2 AND t.lang = $3`,
        [book.id, request.params.code, request.params.lang],
      );
      if (!rows[0]) throw new AppError(404, 'Esa frase no tiene texto en ese idioma.');
      const audio = await speech.say(request.params.lang, rows[0].content);
      reply.type('audio/wav');
      return audio;
    },
  );

  app.get<{ Params: { id: string } }>('/api/books/:id/export', async (request, reply) => {
    const book = await ownBook(db, request.userId, request.params.id);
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
      const { content, encoding, format = 'json', bookId } = request.body;
      const book = bookId ? await ownBook(db, request.userId, bookId) : null;
      const bytes = Buffer.from(content, encoding ?? 'utf8');
      let file: BookFile;
      if (format === 'json') {
        file = parseBookFile(bytes.toString('utf8'));
        if (book && book.baseLanguage !== file.baseLanguage) {
          throw new AppError(400, 'El idioma original del fichero no coincide con el del libro.');
        }
      } else {
        // These files only have phrases; the rest comes from the form when confirming.
        const { speak, learn } = await userPair(request.userId);
        const baseLanguage = book?.baseLanguage ?? request.body.baseLanguage ?? speak;
        const phrases = await readPhraseFile(bytes, format, baseLanguage, learn === baseLanguage ? speak : learn);
        file = {
          formatVersion: 1,
          collection: DEFAULT_COLLECTION,
          level: 'principiante',
          baseLanguage,
          phrasesPerPage: 25,
          phrases,
        };
      }
      const { added, duplicates } = await newPhrases(db, book?.id ?? null, file.baseLanguage, file.phrases);
      await db.query(`DELETE FROM imports WHERE owner_id = $1 OR created_at < now() - interval '1 hour'`, [
        request.userId,
      ]);
      const { rows } = await db.query('INSERT INTO imports (owner_id, payload) VALUES ($1, $2) RETURNING id', [
        request.userId,
        JSON.stringify({ file, bookId: book?.id ?? null }),
      ]);
      return {
        importId: rows[0].id as string,
        /** False when the file says nothing about the book, so the form decides. */
        describesBook: format === 'json',
        collection: await collectionName(db, request.userId, file.collection),
        title: file.title ?? '',
        level: file.level,
        baseLanguage: file.baseLanguage,
        phrases: added.length,
        translated: added.filter((phrase) => Object.keys(phrase.text).length > 1).length,
        duplicates,
      };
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
        if (!rows[0]) throw new AppError(404, 'La revisión ha caducado. Elige el fichero otra vez.');
        const { file, bookId } = rows[0].payload as { file: BookFile; bookId: string | null };
        const details = { ...file, ...request.body };
        const book = bookId
          ? await ownBook(tx, request.userId, bookId, true)
          : await insertBook(tx, request.userId, { ...details, title: cleanText(details.title ?? '') });
        return { bookId: book.id, ...(await addPhrases(tx, book, file.phrases)) };
      });
      await translateMissing(request.userId, result.bookId);
      return result;
    },
  );
}
