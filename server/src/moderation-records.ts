// What has to be remembered when somebody deletes what was hidden or their blocked account, and who
// decided what. Emails are kept only as fingerprints.
import { createHash } from 'node:crypto';
import type { Db, Tx } from './db.js';
import { AppError } from './errors.js';
import { phraseKey } from './format.js';

const fingerprint = (text: string) => createHash('sha256').update(text).digest('hex');

export type Action =
  | 'block' | 'unblock' | 'admin-on' | 'admin-off'
  | 'book-hidden' | 'book-shown' | 'book-kept' | 'activity-hidden' | 'activity-shown' | 'activity-kept' | 'review-hidden' | 'review-shown' | 'review-kept'
  | 'filter-on' | 'filter-off' | 'assistants-on' | 'assistants-off' | 'max-books' | 'max-users' | 'new-account-days' | 'quotas' | 'user-quotas' | 'paces';

/** Adds a line to the history of the administration. */
export async function record(db: Db | Tx, actorId: string, action: Action, about: { userId?: string; detail?: string } = {}) {
  await db.query('INSERT INTO admin_actions (actor_id, action, user_id, detail) VALUES ($1, $2, $3, $4)', [
    actorId, action, about.userId ?? null, about.detail ?? '',
  ]);
}

/** Called before an account goes: a block stays with its email. */
export async function rememberBlock(db: Db | Tx, userId: string) {
  const { rows } = await db.query('SELECT email FROM users WHERE id = $1 AND blocked_at IS NOT NULL', [userId]);
  if (rows[0]) await db.query('INSERT INTO blocked_emails (email_hash) VALUES ($1) ON CONFLICT DO NOTHING', [fingerprint(rows[0].email)]);
}

/** Called when an account is made: blocks it again if that email was blocked. */
export async function restoreBlock(db: Db | Tx, userId: string, email: string) {
  const { rowCount } = await db.query('DELETE FROM blocked_emails WHERE email_hash = $1', [fingerprint(email)]);
  if (rowCount) await db.query('UPDATE users SET blocked_at = now() WHERE id = $1', [userId]);
}

const titleKey = (title: string) => fingerprint(phraseKey(title));
const phraseKeys = (content: { text: Record<string, string> }[], base: string) =>
  [...new Set(content.flatMap(({ text }) => (text[base] ? [fingerprint(phraseKey(text[base]))] : [])))];

/** Keeps enough of a hidden book to know it again, also after it has been deleted; or forgets it. */
export async function rememberHidden(tx: Tx, marketId: string, hidden: boolean) {
  await tx.query('DELETE FROM hidden_books WHERE market_id = $1', [marketId]);
  if (!hidden) return;
  const { rows } = await tx.query(
    `SELECT m.title, m.base_language AS base, m.content, u.email FROM market_books m JOIN users u ON u.id = m.author_id WHERE m.id = $1`,
    [marketId],
  );
  const book = rows[0];
  if (!book) return;
  await tx.query('INSERT INTO hidden_books (market_id, email_hash, title_hash, phrase_hashes) VALUES ($1, $2, $3, $4)', [
    marketId, fingerprint(book.email), titleKey(book.title), phraseKeys(book.content, book.base),
  ]);
}

/** JSON with its keys in order, so that the same exercise is always written the same. */
const stable = (value: unknown): string =>
  Array.isArray(value) ? `[${value.map(stable).join(',')}]`
    : value && typeof value === 'object'
      ? `{${Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, inside]) => `${JSON.stringify(key)}:${stable(inside)}`).join(',')}}`
      : JSON.stringify(value);

/** An activity seen as a book is, each exercise as a phrase, to know it again when it has been hidden. */
export const hiddenShape = (title: string, exercises: unknown[]) => ({
  title, baseLanguage: 'x', content: exercises.map((one) => ({ text: { x: stable(one) } })),
});

export async function rememberHiddenActivity(tx: Tx, marketId: string, hidden: boolean) {
  await tx.query('DELETE FROM hidden_books WHERE market_id = $1', [marketId]);
  if (!hidden) return;
  const { rows } = await tx.query(
    'SELECT m.content, u.email FROM market_activities m JOIN users u ON u.id = m.author_id WHERE m.id = $1',
    [marketId],
  );
  if (!rows[0]) return;
  const { title, exercises } = rows[0].content as { title: string; exercises: { exercise?: unknown; raw?: unknown }[] };
  const shape = hiddenShape(title, exercises.map((one) => one.exercise ?? one.raw));
  await tx.query('INSERT INTO hidden_books (market_id, email_hash, title_hash, phrase_hashes) VALUES ($1, $2, $3, $4)', [
    marketId, fingerprint(rows[0].email), titleKey(title), phraseKeys(shape.content, shape.baseLanguage),
  ]);
}

/** The same for a review: who wrote it cannot write another one after deleting the account. */
export async function rememberHiddenReview(tx: Tx, reviewId: string, hidden: boolean) {
  await tx.query('DELETE FROM hidden_reviews WHERE review_id = $1', [reviewId]);
  if (!hidden) return;
  await tx.query(
    `INSERT INTO hidden_reviews (review_id, market_id, email_hash)
     SELECT v.id, v.market_id, encode(sha256(convert_to(u.email, 'UTF8')), 'hex')
     FROM market_reviews v JOIN users u ON u.id = v.user_id WHERE v.id = $1`,
    [reviewId],
  );
}

export async function needNoHiddenReview(tx: Tx, userId: string, marketId: string) {
  // Whoever still has the hidden one can go on correcting it: it stays hidden.
  const { rows } = await tx.query(
    `SELECT 1 FROM hidden_reviews h JOIN users u ON u.id = $1 AND h.email_hash = encode(sha256(convert_to(u.email, 'UTF8')), 'hex')
     WHERE h.market_id = $2 AND NOT EXISTS (SELECT 1 FROM market_reviews WHERE market_id = $2 AND user_id = $1)`,
    [userId, marketId],
  );
  if (rows.length) throw new AppError(403, 'Tu reseña de estas frases está oculta: no se puede escribir otra.');
}

/** Refuses to publish again, as another book, what has been hidden: the same name or half of its phrases. */
export async function needNotHidden(
  tx: Tx,
  userId: string,
  book: { title: string; baseLanguage: string; content: { text: Record<string, string> }[] },
  refusal = 'Esa lista es como una tuya que está oculta mientras se revisa: no se puede publicar.',
) {
  const { rows } = await tx.query(
    `SELECT h.title_hash AS title, h.phrase_hashes AS phrases FROM hidden_books h
     JOIN users u ON u.id = $1 AND h.email_hash = encode(sha256(convert_to(u.email, 'UTF8')), 'hex')`,
    [userId],
  );
  const title = titleKey(book.title);
  const phrases = phraseKeys(book.content, book.baseLanguage);
  const same = rows.some((hidden: { title: string; phrases: string[] }) => {
    if (hidden.title === title) return true;
    const known = new Set(hidden.phrases);
    const shared = phrases.filter((phrase) => known.has(phrase)).length;
    // Adding other phrases, or taking some out, does not make it another book.
    return shared > 0 && shared >= Math.min(3, known.size) && (shared * 2 >= phrases.length || shared * 2 >= known.size);
  });
  if (same) throw new AppError(403, refusal);
}
