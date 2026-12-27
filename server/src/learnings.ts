// An aprendizaje: from the language a person speaks to the one they are learning. Books are shared by
// all of them; favourites, notes, vocabulary and progress belong to one.
import type { FastifyInstance } from 'fastify';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { LANGUAGES } from './format.js';

/** The active aprendizaje of the person whose id is the first parameter of a query. */
export const ACTIVE = '(SELECT learning_id FROM users WHERE id = $1)';

/** Refuses a pair of languages that cannot be practised. */
export function needLanguages(speak: string, learn: string) {
  const known = (code: string) => LANGUAGES.some((language) => language.code === code);
  if (!known(speak) || !known(learn)) throw new AppError(400, 'Ese idioma todavía no está disponible.');
  if (speak === learn) throw new AppError(400, 'Elige dos idiomas distintos.');
}

/**
 * Practises from `speak` to `learn`: in the aprendizaje that has those two languages, whichever way
 * round, or in a new one.
 */
export async function useLanguages(tx: Tx, userId: string, speak: string, learn: string) {
  needLanguages(speak, learn);
  await tx.query(
    'INSERT INTO learnings (user_id, base_language, target_language) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
    [userId, speak, learn],
  );
  await tx.query(
    `UPDATE users u SET speak_language = $2, learn_language = $3, learning_id = l.id FROM learnings l
     WHERE u.id = $1 AND l.user_id = u.id
       AND ((l.base_language = $2 AND l.target_language = $3) OR (l.base_language = $3 AND l.target_language = $2))`,
    [userId, speak, learn],
  );
}

export function learningRoutes(app: FastifyInstance, db: Db) {
  app.get('/api/learnings', async (request) => {
    const { rows } = await db.query(
      `SELECT id, base_language AS "baseLanguage", target_language AS "targetLanguage"
       FROM learnings WHERE user_id = $1 ORDER BY created_at, id`,
      [request.userId],
    );
    return rows;
  });

  // Removes an aprendizaje with everything written and practised in it. The books stay.
  app.delete<{ Params: { id: string } }>(
    '/api/learnings/:id',
    { schema: { params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } } } },
    async (request, reply) => {
      await transaction(db, async (tx) => {
        const { rows } = await tx.query(
          `SELECT l.base_language AS base, l.target_language AS target, u.learning_id = l.id AS active
           FROM learnings l JOIN users u ON u.id = l.user_id WHERE l.id = $1 AND l.user_id = $2 FOR UPDATE`,
          [request.params.id, request.userId],
        );
        const found = rows[0] as { base: string; target: string; active: boolean } | undefined;
        if (!found) throw new AppError(404, 'No encontramos ese aprendizaje.');
        if (found.active) throw new AppError(409, 'Cambia antes a otro aprendizaje.');
        // Results are kept by direction, so both directions of this pair go.
        for (const table of ['practice_runs', 'phrase_reviews', 'page_listens', 'ear_results', 'conversation_results']) {
          await tx.query(`DELETE FROM ${table} WHERE user_id = $1 AND speak IN ($2, $3) AND learn IN ($2, $3)`, [
            request.userId,
            found.base,
            found.target,
          ]);
        }
        // Time studied is kept by the language learnt.
        await tx.query('DELETE FROM study_time WHERE user_id = $1 AND lang = $2', [request.userId, found.target]);
        await tx.query('DELETE FROM learnings WHERE id = $1', [request.params.id]);
      });
      reply.code(204);
    },
  );
}
