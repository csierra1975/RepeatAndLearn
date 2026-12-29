// Translates books in the background, one phrase at a time, taking turns between books.
import type { Db } from './db.js';
import { AppError } from './errors.js';
import { MAX_TRANSLATION_LENGTH, cleanText } from './format.js';
import { reportFailure } from './log.js';
import type { Translator } from './translator.js';

export interface TranslationStatus {
  status: 'running' | 'done' | 'error' | 'pending';
  done: number;
  total: number;
  message?: string;
}

interface Job {
  bookId: string;
  lang: string;
  from: string;
}

export function translationQueue(db: Db, translator: Translator) {
  const jobs = new Map<string, Job>();
  const errors = new Map<string, string>();
  let working: Promise<void> | null = null;
  let closed = false;
  let current = '';
  const key = (bookId: string, lang: string) => `${bookId} ${lang}`;

  /** Translates the next missing phrase of a job; false when there is nothing left. */
  async function step({ bookId, lang, from }: Job) {
    const { rows } = await db.query(
      `SELECT p.id, t.content FROM phrases p
       JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = $2
       WHERE p.book_id = $1
         AND NOT EXISTS (SELECT 1 FROM phrase_texts x WHERE x.phrase_id = p.id AND x.lang = $3)
       ORDER BY p.position LIMIT 1`,
      [bookId, from, lang],
    );
    if (!rows[0]) return false;
    const text = cleanText(await translator.translate(from, lang, rows[0].content)).slice(0, MAX_TRANSLATION_LENGTH);
    if (!text) throw new Error(`Empty translation of phrase ${rows[0].id} to ${lang}`);
    // Never overwrites what a person wrote meanwhile; the phrase may also have been deleted or changed.
    await db.query(
      `INSERT INTO phrase_texts (phrase_id, lang, content, automatic)
       SELECT phrase_id, $2, $3, true FROM phrase_texts WHERE phrase_id = $1 AND lang = $4 AND content = $5
       ON CONFLICT (phrase_id, lang) DO NOTHING`,
      [rows[0].id, lang, text, from, rows[0].content],
    );
    return true;
  }

  async function work() {
    while (jobs.size && !closed) {
      const [id, job] = jobs.entries().next().value!;
      jobs.delete(id);
      current = id;
      try {
        if (await step(job)) jobs.set(id, job);
      } catch (error) {
        const theirs = error instanceof AppError && error.statusCode < 500;
        errors.set(id, theirs ? error.message : reportFailure(error, { bookId: job.bookId, from: job.from, to: job.lang }).message);
      }
      current = '';
    }
    working = null;
  }

  return {
    supports: translator.supports,

    add(bookId: string, from: string, lang: string) {
      if (lang === from || !translator.supports(from, lang)) return;
      errors.delete(key(bookId, lang));
      jobs.set(key(bookId, lang), { bookId, from, lang });
      working ??= work();
    },

    async status(bookId: string, lang: string): Promise<TranslationStatus> {
      const { rows } = await db.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE EXISTS (
                  SELECT 1 FROM phrase_texts t WHERE t.phrase_id = p.id AND t.lang = $2))::int AS done
         FROM phrases p WHERE p.book_id = $1`,
        [bookId, lang],
      );
      const { done, total } = rows[0];
      if (done === total) return { status: 'done', done, total };
      const message = errors.get(key(bookId, lang));
      if (message) return { status: 'error', done, total, message };
      // While one of its phrases is being translated, a job is out of the queue.
      const id = key(bookId, lang);
      return { status: jobs.has(id) || current === id ? 'running' : 'pending', done, total };
    },

    async close() {
      closed = true;
      jobs.clear();
      await working;
    },
  };
}

export type TranslationQueue = ReturnType<typeof translationQueue>;
