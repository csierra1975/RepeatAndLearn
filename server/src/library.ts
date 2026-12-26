// What each person has taken into their Biblioteca from the market: situations and fichas. Lists of
// phrases and activities are their own rows, so they need nothing here.
import type { FastifyInstance } from 'fastify';
import { UUID } from './books.js';
import { cards } from './cards.js';
import { transaction, type Db } from './db.js';
import { AppError } from './errors.js';

export type Kind = 'situation' | 'card';

/** The situations (by the id of their book) or the fichas the person has in their Biblioteca. */
export async function inLibrary(db: Pick<Db, 'query'>, userId: string, kind: Kind) {
  const { rows } = await db.query('SELECT item FROM library_items WHERE user_id = $1 AND kind = $2', [userId, kind]);
  return new Set(rows.map((row) => row.item as string));
}

/**
 * Before there was a market for them everybody had every situation and ficha. The first time, each person
 * keeps in their Biblioteca those they had put in an aprendizaje or practised. Once only, so that what is
 * taken out later stays out.
 */
export async function startLibraries(db: Db) {
  await transaction(db, async (tx) => {
    const first = await tx.query(`INSERT INTO settings (name, value) VALUES ('librariesStarted', 'true') ON CONFLICT DO NOTHING`);
    if (!first.rowCount) return;
    await tx.query(
      `INSERT INTO library_items (user_id, kind, item)
       SELECT used.user_id, 'situation', b.id::text FROM (
         SELECT c.user_id, cb.book_id FROM course_books cb JOIN courses c ON c.id = cb.course_id
         UNION SELECT user_id, book_id FROM practice_runs
         UNION SELECT user_id, book_id FROM page_listens
         UNION SELECT user_id, book_id FROM ear_results
         UNION SELECT user_id, book_id FROM conversation_results
         UNION SELECT u.user_id, p.book_id FROM (
           SELECT user_id, phrase_id FROM phrase_reviews
           UNION SELECT user_id, phrase_id FROM favorites
           UNION SELECT user_id, phrase_id FROM phrase_notes
           UNION SELECT user_id, phrase_id FROM words
         ) u JOIN phrases p ON p.id = u.phrase_id
       ) used JOIN books b ON b.id = used.book_id AND b.owner_id IS NULL
       ON CONFLICT DO NOTHING`,
    );
    // The words learned are kept as «drawing:word»: the content says which ficha each drawing is of.
    const drawings = cards.flatMap((card) => card.drawings.map((drawing) => ({ drawing: drawing.id, card: card.id })));
    await tx.query(
      `INSERT INTO library_items (user_id, kind, item)
       SELECT c.user_id, 'card', cc.card FROM course_cards cc JOIN courses c ON c.id = cc.course_id
       UNION
       SELECT l.user_id, 'card', d.card FROM card_words w JOIN learnings l ON l.id = w.learning_id
         JOIN jsonb_to_recordset($1::jsonb) AS d(drawing text, card text) ON d.drawing = split_part(w.word, ':', 1)
       ON CONFLICT DO NOTHING`,
      [JSON.stringify(drawings)],
    );
  });
}

type OfOne = { Params: { id: string } };

export function libraryRoutes(app: FastifyInstance, db: Db) {
  const add = async (userId: string, kind: Kind, item: string) => {
    await db.query('INSERT INTO library_items (user_id, kind, item) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [userId, kind, item]);
  };

  /** Also takes it out of the person's aprendizajes. What was practised is kept. */
  const remove = (userId: string, kind: Kind, item: string) =>
    transaction(db, async (tx) => {
      await tx.query('DELETE FROM library_items WHERE user_id = $1 AND kind = $2 AND item = $3', [userId, kind, item]);
      const [table, column] = kind === 'card' ? ['course_cards', 'card'] : ['course_books', 'book_id::text'];
      await tx.query(`DELETE FROM ${table} WHERE ${column} = $2 AND course_id IN (SELECT id FROM courses WHERE user_id = $1)`, [userId, item]);
    });

  app.put<OfOne>('/api/library/situations/:id', async (request, reply) => {
    const { id } = request.params;
    const found = UUID.test(id) && (await db.query('SELECT 1 FROM books WHERE id = $1 AND owner_id IS NULL', [id])).rowCount;
    if (!found) throw new AppError(404, 'No encontramos esa situación.');
    await add(request.userId, 'situation', id);
    return reply.code(204).send();
  });

  app.put<OfOne>('/api/library/cards/:id', async (request, reply) => {
    const { id } = request.params;
    if (!cards.some((card) => card.id === id)) throw new AppError(404, 'No encontramos esa ficha.');
    await add(request.userId, 'card', id);
    return reply.code(204).send();
  });

  app.delete<OfOne>('/api/library/situations/:id', async (request, reply) => {
    await remove(request.userId, 'situation', request.params.id);
    return reply.code(204).send();
  });

  app.delete<OfOne>('/api/library/cards/:id', async (request, reply) => {
    await remove(request.userId, 'card', request.params.id);
    return reply.code(204).send();
  });
}
