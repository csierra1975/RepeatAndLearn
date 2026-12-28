// The market: people publish their books and others take a copy of them, rate them and review them.
// What is published is a version of the book: its author goes on changing the book, and nobody sees it
// until the changes are published. Copies keep their own version until the person asks for the new one.
import type { FastifyInstance } from 'fastify';
import { needCanPublish, needOldEnough, type Administrators } from './admin.js';
import { UUID, listBooks, needRoom, ownBook } from './books.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { LANGUAGE_PATTERN, LEVELS, cleanText } from './format.js';
import { MARKET_SECONDS } from './phrase-time.js';
import { checkedText, nickProblem } from './text.js';
import { limiter } from './limits.js';
import type { Mailer } from './mail.js';
import { needNoHiddenReview, needNotHidden, record, rememberHidden, rememberHiddenActivity, rememberHiddenReview, type Action } from './moderation-records.js';
import type { PhraseFilter } from './phrase-filter.js';
import type { TranslationQueue } from './translations.js';

export const KINDS = ['personalizado', 'situacion'] as const;
const LIST_SIZE = 24;
const REVIEWS_SIZE = 10;
/** How many phrases of each kind of change are sent to be read; the numbers count them all. */
const SHOWN_CHANGES = 30;
/** The collection of the copies. They are numbered apart, so it never mixes with one of the person's. */
const COPIES = 'Market';
const DUPLICATE = '23505';

interface MarketPhrase {
  id: string;
  text: Record<string, string>;
  automatic: string[];
}

const isDuplicate = (error: unknown) => (error as { code?: string }).code === DUPLICATE;

/** The nick others see next to the books and reviews of a person, as it would be kept. The email is never shown. */
export function cleanPublicName(name: string) {
  const clean = cleanText(name);
  if (clean.length < 2 || clean.length > 40) throw new AppError(400, 'El nick debe tener entre 2 y 40 caracteres.');
  if (clean.includes('@')) throw new AppError(400, 'No pongas un correo como nick: lo verá todo el mundo.');
  const problem = nickProblem(clean);
  if (problem) throw new AppError(400, problem);
  if (/^repeat\s*and\s*learn$/i.test(clean)) throw new AppError(400, 'Ese nick no se puede usar. Elige otro.');
  return clean;
}

const nameTaken = () => new AppError(409, 'Ese nick ya lo usa otra persona. Elige otro.');
const nameLocked = () => new AppError(403, 'Ya has publicado con tu nick: no se puede cambiar.');

/** Whether the person could take this nick now; throws the reason when not. */
export async function checkPublicName(db: Db, userId: string, name: string) {
  const clean = cleanPublicName(name);
  const { rows } = await db.query(
    `SELECT public_name_locked AND public_name <> $2 AS locked,
            EXISTS (SELECT 1 FROM users o WHERE o.id <> u.id AND lower(o.public_name) = lower($2)) AS taken
     FROM users u WHERE id = $1`,
    [userId, clean],
  );
  if (rows[0].locked) throw nameLocked();
  if (rows[0].taken) throw nameTaken();
  return clean;
}

export async function setPublicName(db: Db | Tx, userId: string, name: string) {
  const clean = cleanPublicName(name);
  try {
    const { rowCount } = await db.query(
      'UPDATE users SET public_name = $2 WHERE id = $1 AND (NOT public_name_locked OR public_name = $2)',
      [userId, clean],
    );
    if (!rowCount) throw nameLocked();
  } catch (error) {
    if (isDuplicate(error)) throw nameTaken();
    throw error;
  }
}

/** Publishing needs a nick, and keeps it for good: unpublishing or deleting afterwards does not free it. */
export async function lockPublicName(tx: Tx, userId: string) {
  const { rowCount } = await tx.query('UPDATE users SET public_name_locked = true WHERE id = $1 AND public_name IS NOT NULL', [userId]);
  if (!rowCount) throw new AppError(400, 'Antes de publicar, pon tu nick en «Mi cuenta».');
}

function checkDetails({ title, description }: { title: string; description: string }) {
  const clean = { title: checkedText(cleanText(title), { letter: true }), description: checkedText(cleanText(description)) };
  if (!clean.title) throw new AppError(400, 'Ponle un nombre a la lista.');
  // Everybody has a «Libro 1»: it says nothing to others.
  if (/^(mi\s+)?libro\s*(n[.º°]*\s*)?\d*$/i.test(clean.title)) {
    throw new AppError(400, 'Ponle un nombre que diga de qué van las frases, no solo «Libro 1».');
  }
  if (!clean.description) throw new AppError(400, 'Cuenta en la descripción de qué van las frases.');
  return clean;
}

async function currentPhrases(db: Db | Tx, bookId: string): Promise<MarketPhrase[]> {
  // The number of the phrase, not its code: a code can be used again once its phrase is deleted.
  const { rows } = await db.query(
    `SELECT 'm' || p.id AS id, jsonb_object_agg(t.lang, t.content) AS text,
       coalesce(jsonb_agg(t.lang ORDER BY t.lang) FILTER (WHERE t.automatic), '[]') AS automatic
     FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
     WHERE p.book_id = $1 GROUP BY p.id ORDER BY p.position`,
    [bookId],
  );
  return rows;
}

/** The phrases of a copy, with the ids of the published ones they come from. */
async function copiedPhrases(db: Db | Tx, bookId: string): Promise<MarketPhrase[]> {
  const { rows } = await db.query(
    `SELECT p.code AS id, jsonb_object_agg(t.lang, t.content) AS text,
       coalesce(jsonb_agg(t.lang) FILTER (WHERE t.automatic), '[]') AS automatic
     FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id
     WHERE p.book_id = $1 GROUP BY p.id ORDER BY p.position`,
    [bookId],
  );
  return rows;
}

/** What goes from some phrases to others. Texts only the first ones have count when `strict` or written by a person. */
function compare(before: MarketPhrase[], after: MarketPhrase[], strict = false) {
  const old = new Map(before.map((phrase) => [phrase.id, phrase]));
  const kept = new Set(after.map((phrase) => phrase.id));
  const changed = after.flatMap((phrase) => {
    const was = old.get(phrase.id);
    if (!was) return [];
    const langs = [...new Set([...Object.keys(phrase.text), ...Object.keys(was.text)])].filter((lang) => {
      if (phrase.text[lang] === undefined) return strict || !was.automatic.includes(lang);
      return phrase.text[lang] !== was.text[lang] || (strict && phrase.automatic.includes(lang) !== was.automatic.includes(lang));
    });
    return langs.length
      ? [{ texts: langs.map((lang) => ({ lang, before: was.text[lang] ?? null, after: phrase.text[lang] ?? null })) }]
      : [];
  });
  return {
    added: after.filter((phrase) => !old.has(phrase.id)),
    changed,
    removed: before.filter((phrase) => !kept.has(phrase.id)),
  };
}

function countLanguages(phrases: MarketPhrase[]) {
  const languages: Record<string, number> = {};
  for (const { text } of phrases) for (const lang of Object.keys(text)) languages[lang] = (languages[lang] ?? 0) + 1;
  return languages;
}

/** Leaves the phrases of a copy as published. Each keeps its row, and so its progress, favourites and notes. */
async function writeCopy(tx: Tx, bookId: string, baseLanguage: string, phrases: MarketPhrase[]) {
  await tx.query('DELETE FROM phrases WHERE book_id = $1 AND NOT code = ANY($2::text[])', [bookId, phrases.map((phrase) => phrase.id)]);
  await tx.query(
    `INSERT INTO phrases (book_id, position, code)
     SELECT $1, r.position, r.code FROM jsonb_to_recordset($2::jsonb) AS r(position int, code text)
     ON CONFLICT (book_id, code) DO UPDATE SET position = excluded.position`,
    [bookId, JSON.stringify(phrases.map(({ id }, index) => ({ code: id, position: index + 1 })))],
  );
  const texts = JSON.stringify(
    phrases.flatMap(({ id, text, automatic }) =>
      Object.entries(text).map(([lang, content]) => ({ code: id, lang, content, automatic: automatic.includes(lang) })),
    ),
  );
  const incoming = `jsonb_to_recordset($2::jsonb) AS r(code text, lang text, content text, automatic boolean)
    JOIN phrases p ON p.book_id = $1 AND p.code = r.code`;
  // Translations made for the copy go with the original they were made from; the author's, when no longer there.
  await tx.query(
    `DELETE FROM phrase_texts m USING phrases q WHERE q.id = m.phrase_id AND q.book_id = $1
       AND NOT EXISTS (SELECT 1 FROM ${incoming} WHERE p.id = m.phrase_id AND r.lang = m.lang)
       AND (NOT m.automatic OR EXISTS (
         SELECT 1 FROM ${incoming} JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = r.lang
         WHERE p.id = m.phrase_id AND r.lang = $3 AND t.content <> r.content))`,
    [bookId, texts, baseLanguage],
  );
  await tx.query(
    `INSERT INTO phrase_texts (phrase_id, lang, content, automatic)
     SELECT p.id, r.lang, r.content, r.automatic FROM ${incoming}
     ON CONFLICT (phrase_id, lang) DO UPDATE SET content = excluded.content, automatic = excluded.automatic`,
    [bookId, texts],
  );
}

/** Languages the whole book is in, besides its own. */
const complete = (languages: Record<string, number>, total: number, base: string) =>
  Object.keys(languages).filter((lang) => lang !== base && languages[lang] === total);

const VISIBLE = 'm.published AND NOT m.removed';
/** Without accents or capitals, to search. */
const plain = (sql: string) => `translate(lower(${sql}), 'áàâäéèêëíìîïóòôöúùûüñç', 'aaaaeeeeiiiioooouuuunc')`;

/** What is shown of a published book; $1 is the person looking. */
const LISTING = `
  SELECT m.id, m.title, m.description, m.kind, m.level, m.base_language AS "baseLanguage", m.phrase_count AS "phraseCount",
    ${MARKET_SECONDS} AS seconds, m.languages, m.updated_at AS "updatedAt", a.public_name AS author, m.author_id = $1 AS own, c.id AS "copyId",
    r.average, r.ratings
  FROM market_books m
  JOIN users a ON a.id = m.author_id
  LEFT JOIN books c ON c.market_id = m.id AND c.owner_id = $1
  CROSS JOIN LATERAL (
    SELECT round(avg(stars), 1)::float AS average, count(*)::int AS ratings, coalesce(sum(stars), 0) AS stars
    FROM market_reviews WHERE market_id = m.id AND NOT removed) r`;

const SORTS = {
  // A few votes weigh little: three more of 3.5 are counted, so a single five does not go first.
  valorados: '(r.stars + 10.5) / (r.ratings + 3) DESC, r.ratings DESC',
  recientes: 'm.updated_at DESC',
  usados: '(SELECT count(*) FROM books x WHERE x.market_id = m.id) DESC',
};
const REVIEW_SORTS = { recientes: 'v.updated_at DESC', mejores: 'v.stars DESC', peores: 'v.stars ASC' };

const idSchema = { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } } as const;
const detailsProperties = {
  title: { type: 'string', maxLength: 80 },
  description: { type: 'string', maxLength: 500 },
  kind: { type: 'string', enum: KINDS },
} as const;

export interface MarketOptions {
  /** Those who look after the market; reports are sent to them. */
  admins: Administrators;
  mailer: Mailer;
  /** Public address of the app, for the link in those emails. */
  appUrl: string;
  /** Judges what others will read. */
  filter: PhraseFilter;
}

export function marketRoutes(app: FastifyInstance, db: Db, translations: TranslationQueue, { admins, mailer, appUrl, filter }: MarketOptions) {
  const { isAdmin, needAdmin } = admins;
  // Each one is an email to every administrator.
  const reports = limiter(10, 24 * 60, 'Has enviado muchas denuncias hoy. Las miraremos; puedes enviar más mañana.');

  /** A book of the market the person can see: what is not published, only its author and who looks after the market. */
  async function listing(userId: string, id: string) {
    const { rows } = await db.query(
      `SELECT m.*, m.published AND NOT m.removed AS visible FROM market_books m WHERE m.id = $1`,
      [id],
    );
    const found = rows[0];
    if (!found || (!found.visible && found.author_id !== userId && !(await isAdmin(userId)))) {
      throw new AppError(404, 'Esas frases ya no están en el market.');
    }
    return found;
  }

  app.get<{ Querystring: { q?: string; kind?: string; level?: string; language?: string; sort: keyof typeof SORTS; page: number } }>(
    '/api/market',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', maxLength: 100 },
            kind: { type: 'string', enum: KINDS },
            level: { type: 'string', enum: LEVELS },
            language: { type: 'string', pattern: LANGUAGE_PATTERN.source },
            sort: { type: 'string', enum: Object.keys(SORTS), default: 'valorados' },
            page: { type: 'integer', minimum: 1, maximum: 1000, default: 1 },
          },
        },
      },
    },
    async (request) => {
      const { q = '', kind = null, level = null, language = null, sort, page } = request.query;
      const search = `%${cleanText(q).replace(/[\\%_]/g, '\\$&')}%`;
      // Only books that have the person's own language: without it they could not practise them.
      const where = `${VISIBLE} AND m.languages ? (SELECT base_language FROM users WHERE id = $1)
        AND ($2::text IS NULL OR m.kind = $2) AND ($3::text IS NULL OR m.level = $3)
        AND ($5::text IS NULL OR m.languages ? $5)
        AND ${plain("m.title || ' ' || m.description || ' ' || a.public_name")} LIKE ${plain('$4')}`;
      const values = [request.userId, kind, level, search, language];
      const { rows } = await db.query(
        `${LISTING} WHERE ${where} ORDER BY ${SORTS[sort]}, m.created_at DESC, m.id LIMIT $6 OFFSET $7`,
        [...values, LIST_SIZE, (page - 1) * LIST_SIZE],
      );
      const { rows: count } = await db.query(
        `SELECT count(*)::int AS total FROM market_books m JOIN users a ON a.id = m.author_id WHERE ${where}`,
        values,
      );
      return { books: rows, total: count[0].total, page, pages: Math.max(1, Math.ceil(count[0].total / LIST_SIZE)) };
    },
  );

  app.get<{ Params: { id: string } }>('/api/market/:id', { schema: { params: idSchema } }, async (request) => {
    const found = await listing(request.userId, request.params.id);
    const { rows } = await db.query(`${LISTING} WHERE m.id = $2`, [request.userId, found.id]);
    const { rows: stars } = await db.query(
      'SELECT stars, count(*)::int AS total FROM market_reviews WHERE market_id = $1 AND NOT removed GROUP BY stars',
      [found.id],
    );
    const { rows: mine } = await db.query('SELECT stars, comment, removed FROM market_reviews WHERE market_id = $1 AND user_id = $2', [
      found.id,
      request.userId,
    ]);
    const content = found.content as MarketPhrase[];
    return {
      ...rows[0],
      visible: found.visible,
      removed: found.removed,
      sample: content.slice(0, 5).map((phrase) => phrase.text),
      automatic: content.filter((phrase) => phrase.automatic.length).length,
      stars: [5, 4, 3, 2, 1].map((value) => ({ stars: value, total: stars.find((row) => row.stars === value)?.total ?? 0 })),
      review: mine[0] ?? null,
    };
  });

  app.get<{ Params: { id: string }; Querystring: { sort: keyof typeof REVIEW_SORTS; page: number } }>(
    '/api/market/:id/reviews',
    {
      schema: {
        params: idSchema,
        querystring: {
          type: 'object',
          properties: {
            sort: { type: 'string', enum: Object.keys(REVIEW_SORTS), default: 'recientes' },
            page: { type: 'integer', minimum: 1, maximum: 10000, default: 1 },
          },
        },
      },
    },
    async (request) => {
      const found = await listing(request.userId, request.params.id);
      const { sort, page } = request.query;
      const { rows } = await db.query(
        `SELECT v.id::text AS id, v.stars, v.comment, v.updated_at AS "updatedAt", u.public_name AS author, v.user_id = $1 AS own,
           v.version < $3 AS outdated
         FROM market_reviews v JOIN users u ON u.id = v.user_id WHERE v.market_id = $2 AND NOT v.removed
         ORDER BY ${REVIEW_SORTS[sort]}, v.updated_at DESC, v.id DESC LIMIT $4 OFFSET $5`,
        [request.userId, found.id, found.version, REVIEWS_SIZE + 1, (page - 1) * REVIEWS_SIZE],
      );
      return { reviews: rows.slice(0, REVIEWS_SIZE), more: rows.length > REVIEWS_SIZE };
    },
  );

  // --- The author's side ---

  /** The published version of one's own book, and how many phrases have changed since. */
  async function ownListing(userId: string, bookId: string) {
    const book = await ownBook(db, userId, bookId);
    const { rows } = await db.query(
      `SELECT m.id, m.title, m.description, m.kind, m.level, m.published, m.removed, m.content,
         round(avg(v.stars), 1)::float AS average, count(v.id)::int AS ratings,
         (SELECT count(*)::int FROM books c WHERE c.market_id = m.id) AS copies
       FROM market_books m LEFT JOIN market_reviews v ON v.market_id = m.id AND NOT v.removed
       WHERE m.book_id = $1 GROUP BY m.id`,
      [book.id],
    );
    const { rows: user } = await db.query('SELECT blocked_at IS NOT NULL AS blocked FROM users WHERE id = $1', [userId]);
    const { blocked } = user[0];
    if (!rows[0]) return { listing: null, blocked };
    const { content, ...shown } = rows[0];
    const { added, changed, removed } = compare(content, await currentPhrases(db, book.id), true);
    const changes = added.length + changed.length + removed.length;
    return { listing: { ...shown, changes, levelChanged: shown.level !== book.level }, blocked };
  }

  /** The name, description or review a person writes, and their public name if it comes with it. */
  async function checkTexts(userId: string, bookLanguage: string, ...texts: (string | undefined)[]) {
    const { rows } = await db.query('SELECT base_language AS base FROM users WHERE id = $1', [userId]);
    await filter.checkText([rows[0].base, bookLanguage], ...texts.map((text) => cleanText(text ?? '')));
  }

  /** Puts in the market the book as it is now. Reviews stay, also after it has been unpublished. */
  async function publishContent(
    tx: Tx, userId: string, marketId: string, book: { id: string; level: string; baseLanguage: string }, title?: string,
  ) {
    const { rows } = await tx.query('SELECT title, content, level FROM market_books WHERE id = $1 FOR UPDATE', [marketId]);
    const phrases = await currentPhrases(tx, book.id);
    checkPhrases(phrases);
    await needNotHidden(tx, userId, { title: title ?? rows[0].title, baseLanguage: book.baseLanguage, content: phrases });
    const { added, changed, removed } = compare(rows[0].content, phrases, true);
    if (!added.length && !changed.length && !removed.length && rows[0].level === book.level) return;
    await tx.query(
      `UPDATE market_books SET content = $2, level = $3, phrase_count = $4, languages = $5, version = version + 1, updated_at = now()
       WHERE id = $1`,
      [marketId, JSON.stringify(phrases), book.level, phrases.length, countLanguages(phrases)],
    );
  }

  function checkPhrases(phrases: MarketPhrase[]) {
    if (!phrases.some((phrase) => Object.keys(phrase.text).length > 1)) {
      throw new AppError(400, 'Traduce alguna frase antes de publicar la lista.');
    }
  }

  app.get<{ Params: { id: string } }>('/api/books/:id/market', async (request) => ownListing(request.userId, request.params.id));

  // Publishes a book, or changes how one already published is presented. New phrases go with «changes».
  app.put<{ Params: { id: string }; Body: { title: string; description: string; kind: string } }>(
    '/api/books/:id/market',
    {
      schema: {
        body: { type: 'object', required: ['title', 'description', 'kind'], additionalProperties: false, properties: detailsProperties },
      },
    },
    async (request) => {
      const { title, description } = checkDetails(request.body);
      const own = await ownBook(db, request.userId, request.params.id);
      const kind = own.asSituation ? 'situacion' : request.body.kind;
      await needCanPublish(db, request.userId);
      await checkTexts(request.userId, own.baseLanguage, title, description);
      await transaction(db, async (tx) => {
        const book = await ownBook(tx, request.userId, request.params.id, true);
        await needCanPublish(tx, request.userId);
        if (!book.closed) throw new AppError(400, 'Márcala como preparada antes de publicarla.');
        await lockPublicName(tx, request.userId);
        const { rows: same } = await tx.query(
          `SELECT 1 FROM market_books m WHERE author_id = $1 AND book_id <> $2 AND ${VISIBLE} AND lower(title) = lower($3)`,
          [request.userId, book.id, title],
        );
        if (same.length) throw new AppError(409, 'Ya tienes otra lista publicada con ese nombre.');
        const { rows } = await tx.query('SELECT id, published, removed FROM market_books WHERE book_id = $1 FOR UPDATE', [book.id]);
        const before = rows[0];
        if (before?.removed) throw new AppError(403, 'Esta lista está oculta en el market mientras se revisa: no se puede volver a publicar.');
        if (before) {
          if (!before.published) await publishContent(tx, request.userId, before.id, book, title);
          else await needNotHidden(tx, request.userId, { title, baseLanguage: book.baseLanguage, content: [] });
          await tx.query('UPDATE market_books SET title = $2, description = $3, kind = $4, published = true WHERE id = $1', [
            before.id, title, description, kind,
          ]);
          return;
        }
        // Who administers need not wait.
        if (!(await isAdmin(request.userId))) await needOldEnough(tx, request.userId);
        const phrases = await currentPhrases(tx, book.id);
        checkPhrases(phrases);
        await needNotHidden(tx, request.userId, { title, baseLanguage: book.baseLanguage, content: phrases });
        await tx.query(
          `INSERT INTO market_books (book_id, author_id, title, description, kind, level, base_language, content, phrase_count, languages)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [book.id, request.userId, title, description, kind, book.level, book.baseLanguage, JSON.stringify(phrases), phrases.length,
            countLanguages(phrases)],
        );
      });
      return ownListing(request.userId, request.params.id);
    },
  );

  async function published(tx: Tx, userId: string, bookId: string) {
    const book = await ownBook(tx, userId, bookId, true);
    const { rows } = await tx.query(`SELECT m.id FROM market_books m WHERE m.book_id = $1 AND ${VISIBLE}`, [book.id]);
    if (!rows[0]) throw new AppError(404, 'Esta lista no está publicada.');
    return { book, marketId: rows[0].id as string };
  }

  app.post<{ Params: { id: string } }>('/api/books/:id/market/changes', async (request) => {
    await transaction(db, async (tx) => {
      await needCanPublish(tx, request.userId);
      const { book, marketId } = await published(tx, request.userId, request.params.id);
      await publishContent(tx, request.userId, marketId, book);
    });
    return ownListing(request.userId, request.params.id);
  });

  app.delete<{ Params: { id: string } }>('/api/books/:id/market', async (request) => {
    await transaction(db, async (tx) => {
      const { marketId } = await published(tx, request.userId, request.params.id);
      await tx.query('UPDATE market_books SET published = false WHERE id = $1', [marketId]);
    });
    return ownListing(request.userId, request.params.id);
  });

  // --- The copies ---

  app.post<{ Params: { id: string } }>('/api/market/:id/copy', { schema: { params: idSchema } }, async (request, reply) => {
    const bookId = await transaction(db, async (tx) => {
      const { rows } = await tx.query(`SELECT * FROM market_books m WHERE m.id = $1 AND ${VISIBLE} FOR SHARE`, [request.params.id]);
      const market = rows[0];
      if (!market) throw new AppError(404, 'Esas frases ya no están en el market.');
      if (market.author_id === request.userId) throw new AppError(400, 'Estas frases son tuyas: ya las tienes en tu biblioteca.');
      await needRoom(tx, request.userId);
      const { rows: made } = await tx.query(
        `INSERT INTO books (owner_id, collection, title, level, base_language, phrases_per_page, targets, copied, market_id, market_version, as_situation)
         VALUES ($1, $2, $3, $4, $5, 25, $6, true, $7, $8, $9) ON CONFLICT (market_id, owner_id) DO NOTHING RETURNING id`,
        [request.userId, COPIES, market.title, market.level, market.base_language,
          complete(market.languages, market.phrase_count, market.base_language), market.id, market.version, market.kind === 'situacion'],
      );
      if (!made[0]) throw new AppError(409, 'Ya tienes estas frases.');
      await writeCopy(tx, made[0].id, market.base_language, market.content);
      return made[0].id as string;
    });
    reply.code(201);
    return { bookId };
  });

  /** A copy with the published version it comes from. */
  async function copyOf(db: Db | Tx, userId: string, bookId: string, lock = false) {
    const book = await ownBook(db, userId, bookId, lock, true);
    const { rows } = await db.query(
      `SELECT m.*, b.market_version AS mine FROM books b JOIN market_books m ON m.id = b.market_id AND ${VISIBLE}
       WHERE b.id = $1 AND b.copied AND m.version > b.market_version`,
      [book.id],
    );
    return { book, market: rows[0] };
  }

  // What changes if the copy is updated; null when it is up to date.
  app.get<{ Params: { id: string } }>('/api/books/:id/update', async (request) => {
    const { book, market } = await copyOf(db, request.userId, request.params.id);
    if (!market) return { update: null };
    const { added, changed, removed } = compare(await copiedPhrases(db, book.id), market.content);
    return {
      update: {
        version: market.version,
        author: (await db.query('SELECT public_name AS name FROM users WHERE id = $1', [market.author_id])).rows[0].name,
        counts: { added: added.length, changed: changed.length, removed: removed.length },
        added: added.slice(0, SHOWN_CHANGES).map((phrase) => phrase.text),
        changed: changed.slice(0, SHOWN_CHANGES),
        removed: removed.slice(0, SHOWN_CHANGES).map((phrase) => phrase.text),
      },
    };
  });

  const versionBody = {
    type: 'object',
    required: ['version', 'accept'],
    additionalProperties: false,
    properties: { version: { type: 'integer' }, accept: { type: 'boolean' } },
  } as const;

  // Takes the changes the person has seen, or leaves the copy as it is until there are others.
  app.post<{ Params: { id: string }; Body: { version: number; accept: boolean } }>(
    '/api/books/:id/update',
    { schema: { body: versionBody } },
    async (request) => {
      const { version, accept } = request.body;
      const id = request.params.id;
      await transaction(db, async (tx) => {
        const { book, market } = await copyOf(tx, request.userId, id, true);
        if (!market) return;
        if (market.version !== version) throw new AppError(409, 'El autor ha vuelto a cambiar las frases. Mira los cambios nuevos.');
        if (!accept) {
          await tx.query('UPDATE books SET market_skipped = $2 WHERE id = $1', [book.id, version]);
          return;
        }
        await writeCopy(tx, book.id, book.baseLanguage, market.content);
        await tx.query('UPDATE books SET market_version = $2, title = $3, level = $4 WHERE id = $1', [book.id, version, market.title, market.level]);
      });
      // Languages the person asked for and the author does not have: the new phrases lack them.
      if (accept) {
        const book = await ownBook(db, request.userId, id, false, true);
        for (const lang of book.targets) translations.add(book.id, book.baseLanguage, lang);
      }
      return (await listBooks(db, request.userId, { bookId: id }))[0];
    },
  );

  // --- Reviews ---

  app.put<{ Params: { id: string }; Body: { stars: number; comment?: string } }>(
    '/api/market/:id/review',
    {
      schema: {
        params: idSchema,
        body: {
          type: 'object',
          required: ['stars'],
          additionalProperties: false,
          properties: {
            stars: { type: 'integer', minimum: 1, maximum: 5 },
            comment: { type: 'string', maxLength: 1000 },
          },
        },
      },
    },
    async (request, reply) => {
      const found = await listing(request.userId, request.params.id);
      if (found.author_id === request.userId) throw new AppError(403, 'No puedes valorar tus propias frases.');
      await needCanPublish(db, request.userId);
      await checkTexts(request.userId, found.base_language, request.body.comment);
      await transaction(db, async (tx) => {
        const { rows } = await tx.query(
          `SELECT coalesce((SELECT market_version FROM books WHERE market_id = $1 AND owner_id = $2),
                           (SELECT version FROM market_reviews WHERE market_id = $1 AND user_id = $2)) AS version`,
          [found.id, request.userId],
        );
        if (!rows[0].version) throw new AppError(403, 'Añade las frases a las tuyas antes de valorarlas.');
        await needCanPublish(tx, request.userId);
        await needNoHiddenReview(tx, request.userId, found.id);
        if (!(await isAdmin(request.userId))) await needOldEnough(tx, request.userId);
        await lockPublicName(tx, request.userId);
        await tx.query(
          `INSERT INTO market_reviews (market_id, user_id, stars, comment, version) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (market_id, user_id) DO UPDATE SET stars = excluded.stars, comment = excluded.comment,
             version = excluded.version, updated_at = now()`,
          [found.id, request.userId, request.body.stars, checkedText(cleanText(request.body.comment ?? '')), rows[0].version],
        );
      });
      reply.code(204);
    },
  );

  app.delete<{ Params: { id: string } }>('/api/market/:id/review', { schema: { params: idSchema } }, async (request, reply) => {
    // One that was taken down stays, so it cannot be written again.
    await db.query('DELETE FROM market_reviews WHERE market_id = $1 AND user_id = $2 AND NOT removed', [request.params.id, request.userId]);
    reply.code(204);
  });

  // --- Reports ---

  app.post<{ Params: { id: string }; Body: { reason: string; reviewId?: string } }>(
    '/api/market/:id/report',
    {
      schema: {
        params: idSchema,
        body: {
          type: 'object',
          required: ['reason'],
          additionalProperties: false,
          properties: { reason: { type: 'string', maxLength: 500 }, reviewId: { type: 'string', pattern: '^\\d{1,18}$' } },
        },
      },
    },
    async (request, reply) => {
      const found = await listing(request.userId, request.params.id);
      const reason = cleanText(request.body.reason);
      if (!reason) throw new AppError(400, 'Cuéntanos qué pasa.');
      const { reviewId = null } = request.body;
      if (reviewId) {
        const { rows } = await db.query('SELECT 1 FROM market_reviews WHERE id = $1 AND market_id = $2', [reviewId, found.id]);
        if (!rows.length) throw new AppError(404, 'Esa reseña ya no está.');
      }
      reports.use(request.userId);
      const { rows: saved } = await db.query(
        `INSERT INTO market_reports (user_id, market_id, review_id, reason) VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, market_id, coalesce(review_id, 0)) DO UPDATE SET reason = excluded.reason, created_at = now()
         RETURNING xmax = 0 AS fresh`,
        [request.userId, found.id, reviewId, reason],
      );
      // One email for each new report, not for writing it again. The person does not wait for it.
      if (saved[0].fresh) {
        tellAdmins(request.userId, found, reviewId, reason).catch((error) => request.log.error(error));
      }
      reply.code(204);
    },
  );

  /** The email of a report: what was reported, who wrote it, who reports it and why. */
  async function tellAdmins(reporterId: string, book: { id: string; title: string; description: string; author_id: string }, reviewId: string | null, reason: string) {
    const person = async (id: string) => {
      const { rows } = await db.query('SELECT public_name AS name, email FROM users WHERE id = $1', [id]);
      return rows[0]?.name ? `${rows[0].name} (${rows[0].email})` : (rows[0]?.email as string);
    };
    let reported = `Libro «${book.title}», de ${await person(book.author_id)}\nDescripción: ${book.description}`;
    if (reviewId) {
      const { rows } = await db.query('SELECT user_id, stars, comment FROM market_reviews WHERE id = $1', [reviewId]);
      reported = `Reseña de ${await person(rows[0].user_id)} en el libro «${book.title}»\n` +
        `Estrellas: ${rows[0].stars}\nReseña: ${rows[0].comment || '(sin texto)'}`;
    }
    const text = [
      `Han denunciado ${reviewId ? 'una reseña' : 'un libro'} del market.`,
      reported,
      `Motivo: ${reason}\nLo denuncia: ${await person(reporterId)}`,
      `Para retirarlo o bloquear a quien lo publicó, entra en la administración: ${appUrl}/admin?ver=denuncias`,
    ].join('\n\n');
    for (const email of await admins.emails()) {
      await mailer.send(email, 'Denuncia en el market de RepeatAndLearn', `${text}\n`).catch((error) => app.log.error(error));
    }
  }

  // What is reported and what has been taken down, a book or a review in each line.
  app.get('/api/market-reports', async (request) => {
    await needAdmin(request.userId);
    const { rows } = await db.query(
      `SELECT m.id AS "marketId", NULL AS "reviewId", m.title, a.public_name AS author, a.email AS "authorEmail", m.description AS text, m.removed, m.author_id = $1 AS own,
         (SELECT coalesce(jsonb_agg(r.reason ORDER BY r.created_at), '[]') FROM market_reports r WHERE r.market_id = m.id AND r.review_id IS NULL) AS reasons, false AS activity
       FROM market_books m JOIN users a ON a.id = m.author_id
       WHERE m.removed OR EXISTS (SELECT 1 FROM market_reports r WHERE r.market_id = m.id AND r.review_id IS NULL)
       UNION ALL
       SELECT m.id, NULL, m.content->>'title', u.public_name, u.email, coalesce(m.content->>'description', ''), m.removed, m.author_id = $1,
         (SELECT coalesce(jsonb_agg(r.reason ORDER BY r.created_at), '[]') FROM activity_reports r WHERE r.market_id = m.id), true
       FROM market_activities m JOIN users u ON u.id = m.author_id
       WHERE m.removed OR EXISTS (SELECT 1 FROM activity_reports r WHERE r.market_id = m.id)
       UNION ALL
       SELECT m.id, v.id::text, m.title, u.public_name, u.email, v.comment, v.removed, v.user_id = $1,
         (SELECT coalesce(jsonb_agg(r.reason ORDER BY r.created_at), '[]') FROM market_reports r WHERE r.review_id = v.id), false
       FROM market_reviews v JOIN market_books m ON m.id = v.market_id JOIN users u ON u.id = v.user_id
       WHERE v.removed OR EXISTS (SELECT 1 FROM market_reports r WHERE r.review_id = v.id)
       ORDER BY removed, title`,
      [request.userId],
    );
    return rows;
  });

  // Takes a book or a review down, or leaves it (again) for everybody. Either way its reports are settled.
  app.post<{ Body: { marketId: string; reviewId?: string | null; remove: boolean } }>(
    '/api/market-reports',
    {
      schema: {
        body: {
          type: 'object',
          required: ['marketId', 'remove'],
          additionalProperties: false,
          properties: {
            marketId: { type: 'string', format: 'uuid' },
            reviewId: { type: 'string', pattern: '^\\d{1,18}$' },
            remove: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      await needAdmin(request.userId);
      const { marketId, reviewId, remove } = request.body;
      const { superadmin } = await admins.roles(request.userId);
      await transaction(db, async (tx) => {
        const { rows } = reviewId
          ? await tx.query(
              `SELECT v.user_id AS owner, v.removed, m.title FROM market_reviews v JOIN market_books m ON m.id = v.market_id
               WHERE v.id = $1 AND v.market_id = $2 FOR UPDATE OF v`,
              [reviewId, marketId],
            )
          : await tx.query('SELECT author_id AS owner, removed, title FROM market_books WHERE id = $1 FOR UPDATE', [marketId]);
        const target = rows[0];
        if (!target) {
          if (!reviewId) await settleActivity(tx, request.userId, superadmin, marketId, remove);
          return;
        }
        // Nobody decides about their own, except who has nobody above.
        if (target.owner === request.userId && !superadmin) throw new AppError(403, 'Es tuyo: lo tiene que decidir otra persona que administre.');
        if (reviewId) {
          await tx.query('UPDATE market_reviews SET removed = $2 WHERE id = $1', [reviewId, remove]);
          await rememberHiddenReview(tx, reviewId, remove);
        }
        else {
          await tx.query('UPDATE market_books SET removed = $2 WHERE id = $1', [marketId, remove]);
          await rememberHidden(tx, marketId, remove);
        }
        const done = remove ? 'hidden' : target.removed ? 'shown' : 'kept';
        await record(tx, request.userId, `${reviewId ? 'review' : 'book'}-${done}` as Action, { userId: target.owner, detail: target.title });
        await tx.query('DELETE FROM market_reports WHERE market_id = $1 AND review_id IS NOT DISTINCT FROM $2::bigint', [marketId, reviewId ?? null]);
      });
      reply.code(204);
    },
  );
}

/** The same decision about an activity of the market. */
async function settleActivity(tx: Tx, adminId: string, superadmin: boolean, marketId: string, remove: boolean) {
  const { rows } = await tx.query(
    `SELECT author_id AS owner, removed, content->>'title' AS title FROM market_activities WHERE id = $1 FOR UPDATE`,
    [marketId],
  );
  const target = rows[0];
  if (!target) return;
  if (target.owner === adminId && !superadmin) throw new AppError(403, 'Es tuyo: lo tiene que decidir otra persona que administre.');
  await tx.query('UPDATE market_activities SET removed = $2 WHERE id = $1', [marketId, remove]);
  await rememberHiddenActivity(tx, marketId, remove);
  const done = remove ? 'hidden' : target.removed ? 'shown' : 'kept';
  await record(tx, adminId, `activity-${done}`, { userId: target.owner, detail: target.title });
  await tx.query('DELETE FROM activity_reports WHERE market_id = $1', [marketId]);
}
