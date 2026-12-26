// Starting again from scratch: the accounts stay, as if they had just been made, and everything people have
// made or practised goes. What comes with the app (situations, activities and fichas) is not touched.
import { transaction, type Db } from './db.js';

/** What hangs from a person and stays: how they enter, their assistants and the record of the administration. */
export const KEPT = ['sessions', 'password_resets', 'login_codes', 'assistants', 'assistant_codes', 'admin_actions'];

/**
 * What hangs from a person and goes, in the order it is deleted: books are the last, so that nothing is left
 * pointing at their phrases. The tables that hang from these ones go with them.
 */
export const CLEARED = [
  'practice_runs', 'page_listens', 'ear_results', 'conversation_results', 'phrase_reviews', 'practice_days',
  'favorites', 'phrase_notes', 'grammar_notes', 'note_sections', 'words',
  'courses', 'learnings', 'library_items', 'imports',
  'activity_reports', 'market_activities', 'activities',
  'market_reports', 'market_reviews', 'market_books', 'books',
];

/** How much there is of each thing that would be deleted, as it is told to who is about to do it. */
export async function whatGoes(db: Db): Promise<{ accounts: number; things: [name: string, count: number][] }> {
  const { rows } = await db.query(`SELECT
    (SELECT count(*) FROM users)::int AS accounts,
    (SELECT count(*) FROM courses)::int AS "Aprendizajes",
    (SELECT count(*) FROM books WHERE owner_id IS NOT NULL)::int AS "Listas de frases y situaciones propias o copiadas",
    (SELECT count(*) FROM phrases p JOIN books b ON b.id = p.book_id WHERE b.owner_id IS NOT NULL)::int AS "Frases de esas listas",
    (SELECT count(*) FROM activities)::int AS "Actividades",
    (SELECT count(*) FROM library_items WHERE kind = 'situation')::int AS "Situaciones añadidas a la Biblioteca",
    (SELECT count(*) FROM library_items WHERE kind = 'card')::int AS "Fichas añadidas a la Biblioteca",
    ((SELECT count(*) FROM market_books) + (SELECT count(*) FROM market_activities))::int AS "Listas y actividades publicadas por personas",
    (SELECT count(*) FROM market_reviews)::int AS "Reseñas",
    ((SELECT count(*) FROM practice_runs) + (SELECT count(*) FROM page_listens) + (SELECT count(*) FROM ear_results)
      + (SELECT count(*) FROM conversation_results))::int AS "Resultados de práctica",
    ((SELECT count(*) FROM phrase_reviews) + (SELECT count(*) FROM item_reviews))::int AS "Repasos pendientes o hechos",
    (SELECT count(*) FROM favorites)::int AS "Favoritas",
    ((SELECT count(*) FROM phrase_notes) + (SELECT count(*) FROM grammar_notes) + (SELECT count(*) FROM notes))::int AS "Notas",
    ((SELECT count(*) FROM words) + (SELECT count(*) FROM card_words))::int AS "Palabras del vocabulario y de las fichas"`);
  const { accounts, ...things } = rows[0] as Record<string, number>;
  return { accounts: accounts!, things: Object.entries(things) };
}

/** Deletes all of it, or nothing if something fails. */
export async function startAgain(db: Db) {
  await transaction(db, async (tx) => {
    // The books without an owner are the situations that come with the app.
    for (const table of CLEARED) await tx.query(`DELETE FROM ${table}${table === 'books' ? ' WHERE owner_id IS NOT NULL' : ''}`);
    // Nobody can use the app without a pair of languages: the one they had, empty, as in a new account.
    await tx.query('INSERT INTO learnings (user_id, base_language, target_language) SELECT id, speak_language, learn_language FROM users');
    await tx.query('UPDATE users u SET learning_id = l.id FROM learnings l WHERE l.user_id = u.id');
  });
}
