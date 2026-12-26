// The migration of the data: the accounts stay, as if they had just been made, and everything people have made
// or practised goes. What comes with the app (situations, activities and fichas) is not touched.
import { readFileSync } from 'node:fs';
import type { Db } from './db.js';

export const DATA = readFileSync(new URL('../migrations/datos.sql', import.meta.url), 'utf8');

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

/** Deletes all of it, or nothing if something fails: PostgreSQL runs the whole file as one transaction. */
export async function emptyAccounts(db: Db) {
  await db.query(DATA);
}
