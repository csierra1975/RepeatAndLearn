// «Grupos»: people who share lists of phrases, situations and activities without publishing them in the
// market. Nobody is in a group without accepting, and what is shared can be used while it is there: each
// person practises it with their own marks, and only whoever put it there can change it.
import type { FastifyInstance } from 'fastify';
import type { Kept } from './activity-format.js';
import { activityTime } from './activity-time.js';
import { transaction, type Db, type Tx } from './db.js';
import { AppError } from './errors.js';
import { LANGUAGES, cleanText } from './format.js';
import { limiter } from './limits.js';
import type { Mailer } from './mail.js';
import type { PhraseFilter } from './phrase-filter.js';
import { BOOK_SPOKEN } from './phrase-time.js';
import { oneAtATime } from './quota.js';
import { checkedText } from './text.js';

export const MAX_OWN_GROUPS = 20;
export const MAX_PEOPLE = 100;
export const MAX_ITEMS = 200;
/** The kinds, and what whoever joins is told the others will see. It never changes once the group is made. */
const KINDS = new Map([['normal', ''], ['teaching', 'Quien enseña verá tu progreso en lo compartido. '], ['ranking', 'El grupo verá tu puesto, tus puntos y tu tiempo en lo compartido. ']]);
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What is told of the exercises of an activity, instead of sending them: how many and about how long. */
const sizeOf = ({ exercises }: { exercises?: Kept[] | null }) =>
  exercises ? { exercises: exercises.length, seconds: activityTime(exercises) } : {};

/** How a person is called in a group: by their nick, never by their email. */
const NAME = (user: string) => `coalesce(${user}.public_name, 'Sin nick')`;
const PEOPLE = '(SELECT count(*)::int FROM group_members c WHERE c.group_id = g.id)';

type OfGroup = { Params: { id: string } };

const body = (properties: object, required: string[]) =>
  ({ body: { type: 'object', required, additionalProperties: false, properties } }) as const;
const emailBody = body({ email: { type: 'string', maxLength: 254 } }, ['email']);

export function groupRoutes(app: FastifyInstance, db: Db, { mailer, appUrl, filter }: { mailer: Mailer; appUrl: string; filter: PhraseFilter }) {
  const invitations = limiter(30, 60, 'Has invitado a muchas personas seguidas. Espera un rato y vuelve a intentarlo.');

  async function needNick(userId: string) {
    const { rows } = await db.query('SELECT public_name FROM users WHERE id = $1', [userId]);
    if (!rows[0]?.public_name) throw new AppError(400, 'Antes pon tu nick, que es como te verán en el grupo.');
  }

  /** Whoever may not publish does not show things to others through a group either. */
  async function allowed(userId: string) {
    const { rows } = await db.query('SELECT blocked_at IS NOT NULL AS blocked FROM users WHERE id = $1', [userId]);
    if (rows[0]?.blocked) throw new AppError(403, 'Tu cuenta no puede compartir con otras personas.');
    await needNick(userId);
  }

  /** The group, only for who is in it. Anybody else is told it does not exist. */
  async function joined(userId: string, id: string, tx: Db | Tx = db, lock = '') {
    if (UUID.test(id)) {
      const { rows } = await tx.query(
        `SELECT g.id, g.name, g.kind, g.language, g.owner_id = $2 AS mine FROM groups g
         WHERE g.id = $1 AND EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = $2) ${lock}`,
        [id, userId],
      );
      if (rows[0]) return rows[0] as { id: string; name: string; kind: string; language: string; mine: boolean };
    }
    throw new AppError(404, 'No encontramos ese grupo.');
  }

  async function owned(userId: string, id: string, tx: Db | Tx = db, lock = '') {
    const group = await joined(userId, id, tx, lock);
    if (!group.mine) throw new AppError(403, 'Solo quien creó el grupo puede hacerlo.');
    return group;
  }

  /**
   * Makes a change and notes it for everybody else. Whoever makes it stays up to date only if they were: what
   * others did and they have not looked at yet is still news to them.
   */
  async function changing<T>(tx: Tx, groupId: string, by: string, work: () => Promise<T>): Promise<T> {
    const { rows: [before] } = await tx.query(
      `SELECT m.seen_at >= g.changed_at AS "upToDate" FROM group_members m JOIN groups g ON g.id = m.group_id
       WHERE m.group_id = $1 AND m.user_id = $2`,
      [groupId, by],
    );
    const done = await work();
    await tx.query('UPDATE groups SET changed_at = clock_timestamp() WHERE id = $1', [groupId]);
    // Who has just come in has nothing to catch up with.
    if (before?.upToDate ?? true) {
      await tx.query(
        'UPDATE group_members m SET seen_at = g.changed_at FROM groups g WHERE g.id = $1 AND m.group_id = g.id AND m.user_id = $2',
        [groupId, by],
      );
    }
    return done;
  }

  // What to warn about when the person comes in.
  app.get('/api/groups/news', async (request) => {
    const { rows: groups } = await db.query(
      `SELECT g.id, g.name FROM groups g JOIN group_members m ON m.group_id = g.id AND m.user_id = $1
       WHERE g.changed_at > m.seen_at ORDER BY g.changed_at DESC, g.id`,
      [request.userId],
    );
    const { rows: [invites] } = await db.query(
      'SELECT count(*)::int AS total FROM group_invites i JOIN users u ON u.email = i.email WHERE u.id = $1',
      [request.userId],
    );
    return { groups, invites: invites.total as number };
  });

  // «until» is the last change the page had when it was read: a later one is still to be seen.
  app.post<OfGroup & { Body: { until: string } }>(
    '/api/groups/:id/seen',
    { schema: body({ until: { type: 'string', pattern: '^\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d(\\.\\d{1,6})?[+-]\\d\\d(:\\d\\d)?$' } }, ['until']) },
    async (request, reply) => {
      const group = await joined(request.userId, request.params.id);
      await db.query(
        `UPDATE group_members m SET seen_at = greatest(m.seen_at, least($3::timestamptz, g.changed_at))
         FROM groups g WHERE g.id = $1 AND m.group_id = g.id AND m.user_id = $2`,
        [group.id, request.userId, request.body.until],
      );
      return reply.code(204).send();
    },
  );

  app.get('/api/groups', async (request) => {
    const { rows: groups } = await db.query(
      `SELECT g.id, g.name, g.kind, g.language, g.owner_id = $1 AS mine, ${PEOPLE} AS people, g.changed_at > m.seen_at AS changes,
         (SELECT count(*)::int FROM group_items i JOIN users a ON a.id = i.added_by
           WHERE i.group_id = g.id AND (a.blocked_at IS NULL OR a.id = $1)) AS items
       FROM groups g JOIN group_members m ON m.group_id = g.id AND m.user_id = $1
       ORDER BY m.joined_at DESC, g.id`,
      [request.userId],
    );
    const { rows: invites } = await db.query(
      `SELECT g.id, g.name, g.kind, ${NAME('o')} AS "from", ${PEOPLE} AS people
       FROM group_invites i JOIN users u ON u.email = i.email
       JOIN groups g ON g.id = i.group_id JOIN users o ON o.id = g.owner_id
       WHERE u.id = $1 ORDER BY i.invited_at DESC, g.id`,
      [request.userId],
    );
    return { groups, invites };
  });

  app.post<{ Body: { name: string; language: string; kind?: string } }>(
    '/api/groups',
    {
      schema: body(
        { name: { type: 'string', maxLength: 80 }, language: { type: 'string' }, kind: { type: 'string' } },
        ['name', 'language'],
      ),
    },
    async (request, reply) => {
      const { language, kind = 'normal' } = request.body;
      if (!KINDS.has(kind)) throw new AppError(400, 'No conocemos ese tipo de grupo.');
      if (!LANGUAGES.some(({ code }) => code === language)) throw new AppError(400, 'No conocemos ese idioma.');
      const name = checkedText(cleanText(request.body.name), { letter: true });
      if (!name) throw new AppError(400, 'Ponle un nombre al grupo.');
      await allowed(request.userId);
      await filter.checkText([language, 'es'], name);
      const id = await transaction(db, async (tx) => {
        await oneAtATime(tx, request.userId);
        const { rows: [count] } = await tx.query('SELECT count(*)::int AS total FROM groups WHERE owner_id = $1', [request.userId]);
        if (count.total >= MAX_OWN_GROUPS) throw new AppError(400, `Puedes crear ${MAX_OWN_GROUPS} grupos como mucho. Borra alguno para crear otro.`);
        const { rows } = await tx.query(
          'INSERT INTO groups (owner_id, name, kind, language) VALUES ($1, $2, $3, $4) RETURNING id',
          [request.userId, name, kind, language],
        );
        await tx.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [rows[0].id, request.userId]);
        return rows[0].id as string;
      });
      reply.code(201);
      return { id };
    },
  );

  app.get<OfGroup>('/api/groups/:id', async (request) => {
    const group = await joined(request.userId, request.params.id);
    // What is new is told against the last time this person looked; «seen» is asked for apart.
    const { rows: [looked] } = await db.query(
      `SELECT g.changed_at > m.seen_at AS changes, g.changed_at::text AS "changedAt" FROM group_members m JOIN groups g ON g.id = m.group_id
       WHERE m.group_id = $1 AND m.user_id = $2`,
      [group.id, request.userId],
    );
    const { rows: people } = await db.query(
      `SELECT u.id, ${NAME('u')} AS name, u.id = g.owner_id AS owner, u.id = $2 AS me,
         u.id <> $2 AND m.joined_at > (SELECT seen_at FROM group_members WHERE group_id = $1 AND user_id = $2) AS "isNew"
       FROM group_members m JOIN users u ON u.id = m.user_id JOIN groups g ON g.id = m.group_id
       WHERE m.group_id = $1 ORDER BY m.joined_at, u.id`,
      [group.id, request.userId],
    );
    // Only whoever invites sees the emails.
    const invited = group.mine
      ? (await db.query('SELECT email FROM group_invites WHERE group_id = $1 ORDER BY invited_at', [group.id])).rows.map((row) => row.email as string)
      : [];
    const { rows: items } = await db.query(
      `SELECT i.id::int AS id, i.book_id AS "bookId", i.activity_id AS "activityId", i.added_by = $2 AS mine,
         i.added_by <> $2 AND i.added_at > (SELECT seen_at FROM group_members WHERE group_id = $1 AND user_id = $2) AS "isNew",
         ${NAME('u')} AS "by", coalesce(a.title, b.title) AS title, b.collection,
         coalesce(a.level, b.level) AS level, coalesce(a.language, b.base_language) AS language,
         b.as_situation OR b.owner_id IS NULL AS situation, b.owner_id IS NULL AS standard,
         (SELECT count(*)::int FROM phrases p WHERE p.book_id = b.id) AS phrases,
         CASE WHEN b.id IS NOT NULL THEN ${BOOK_SPOKEN} END AS spoken, a.exercises,
         CASE WHEN b.owner_id IS NOT NULL THEN (
           SELECT count(*)::int + 1 FROM books o WHERE o.owner_id = b.owner_id AND o.copied = b.copied AND o.collection = b.collection
             AND (NOT o.closed, array_position(ARRAY['principiante', 'medio', 'avanzado'], o.level), o.created_at, o.id)
               < (NOT b.closed, array_position(ARRAY['principiante', 'medio', 'avanzado'], b.level), b.created_at, b.id)) END AS number
       FROM group_items i JOIN users u ON u.id = i.added_by
       LEFT JOIN books b ON b.id = i.book_id LEFT JOIN activities a ON a.id = i.activity_id
       WHERE i.group_id = $1 AND (u.blocked_at IS NULL OR u.id = $2) ORDER BY i.added_at DESC, i.id DESC`,
      [group.id, request.userId],
    );
    return { ...group, changes: looked.changes as boolean, changedAt: looked.changedAt as string, people, invited, items: items.map((item) => ({ ...item, ...sizeOf(item), removable: item.mine || group.mine })) };
  });

  app.delete<OfGroup>('/api/groups/:id', async (request, reply) => {
    const group = await owned(request.userId, request.params.id);
    await db.query('DELETE FROM groups WHERE id = $1', [group.id]);
    return reply.code(204).send();
  });

  // --- People ---

  // The answer is the same whether that email has an account or not.
  app.post<OfGroup & { Body: { email: string } }>('/api/groups/:id/invites', { schema: emailBody }, async (request, reply) => {
    const email = request.body.email.trim().toLowerCase();
    if (!EMAIL.test(email)) throw new AppError(400, 'El correo no es válido.');
    await owned(request.userId, request.params.id);
    await allowed(request.userId);
    const made = await transaction(db, async (tx) => {
      const group = await owned(request.userId, request.params.id, tx, 'FOR UPDATE');
      const { rows: [found] } = await tx.query(
        `SELECT EXISTS (SELECT 1 FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = $1 AND u.email = $2) AS member,
           EXISTS (SELECT 1 FROM group_invites WHERE group_id = $1 AND email = $2) AS invited,
           (SELECT count(*)::int FROM group_members WHERE group_id = $1) + (SELECT count(*)::int FROM group_invites WHERE group_id = $1) AS total`,
        [group.id, email],
      );
      if (found.member) throw new AppError(409, 'Esa persona ya está en el grupo.');
      if (found.invited) throw new AppError(409, 'Ya le has enviado una invitación.');
      if (found.total >= MAX_PEOPLE) throw new AppError(400, `Un grupo admite ${MAX_PEOPLE} personas como mucho.`);
      invitations.use(request.userId);
      await tx.query('INSERT INTO group_invites (group_id, email) VALUES ($1, $2)', [group.id, email]);
      return group;
    });
    // Only who has an account gets a message: the app does not write to anybody else.
    const { rows } = await db.query(
      `SELECT ${NAME('o')} AS "from" FROM users o WHERE o.id = $1 AND EXISTS (SELECT 1 FROM users WHERE email = $2)`,
      [request.userId, email],
    );
    if (rows[0]) {
      mailer
        .send(email, 'Te han invitado a un grupo de RepeatAndLearn',
          `${rows[0].from} te invita al grupo «${made.name}». Solo entras si aceptas. ${KINDS.get(made.kind)}Contesta en ${appUrl}/grupos\n\nSi no lo esperabas, no hace falta que hagas nada.`)
        .catch((error) => request.log.error(error, 'No se ha podido enviar el correo'));
    }
    return reply.code(204).send();
  });

  app.delete<OfGroup & { Body: { email: string } }>('/api/groups/:id/invites', { schema: emailBody }, async (request, reply) => {
    const group = await owned(request.userId, request.params.id);
    await db.query('DELETE FROM group_invites WHERE group_id = $1 AND email = $2', [group.id, request.body.email]);
    return reply.code(204).send();
  });

  /** Takes the invitation for this person's email, if there is one. */
  async function answered(tx: Db | Tx, userId: string, id: string) {
    const found = UUID.test(id) && (await tx.query(
      'DELETE FROM group_invites i USING users u WHERE i.group_id = $1 AND u.id = $2 AND i.email = u.email',
      [id, userId],
    )).rowCount;
    if (!found) throw new AppError(404, 'Esa invitación ya no está.');
  }

  app.post<OfGroup>('/api/groups/:id/accept', async (request, reply) => {
    // Whoever is in it sees their nick.
    await needNick(request.userId);
    await transaction(db, async (tx) => {
      await answered(tx, request.userId, request.params.id);
      await changing(tx, request.params.id, request.userId, () =>
        tx.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [request.params.id, request.userId]));
    });
    return reply.code(204).send();
  });

  app.post<OfGroup>('/api/groups/:id/decline', async (request, reply) => {
    await answered(db, request.userId, request.params.id);
    return reply.code(204).send();
  });

  // Leaving, or being taken out by whoever made the group. What that person put in it goes with them.
  app.delete<{ Params: { id: string; user: string } }>('/api/groups/:id/members/:user', async (request, reply) => {
    const { id, user } = request.params;
    await transaction(db, async (tx) => {
      const group = user === request.userId
        ? await joined(request.userId, id, tx, 'FOR UPDATE')
        : await owned(request.userId, id, tx, 'FOR UPDATE');
      if (user === request.userId && group.mine) throw new AppError(400, 'El grupo es tuyo: si ya no lo quieres, bórralo.');
      await changing(tx, group.id, request.userId, async () => {
        const found = UUID.test(user) && (await tx.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [group.id, user])).rowCount;
        if (!found) throw new AppError(404, 'Esa persona no está en el grupo.');
        await tx.query('DELETE FROM group_items WHERE group_id = $1 AND added_by = $2', [group.id, user]);
      });
    });
    return reply.code(204).send();
  });

  // --- What is shared ---

  /** What a person can put in a group: their finished lists, their situations and their activities. */
  const BOOKS = `FROM books b WHERE b.closed AND (b.owner_id = $1
    OR (b.owner_id IS NULL AND EXISTS (SELECT 1 FROM library_items l WHERE l.user_id = $1 AND l.kind = 'situation' AND l.item = b.id::text)))`;

  /** A group is for one language: a list has to have something written in it. `lang` is the parameter it comes in. */
  const written = (lang: string) => `(b.base_language = ${lang}
    OR EXISTS (SELECT 1 FROM phrases p JOIN phrase_texts t ON t.phrase_id = p.id WHERE p.book_id = b.id AND t.lang = ${lang}))`;

  app.get<OfGroup>('/api/groups/:id/available', async (request) => {
    const group = await joined(request.userId, request.params.id);
    const { rows: books } = await db.query(
      `SELECT b.id AS "bookId", b.title, b.collection, b.level, b.base_language AS language,
         b.as_situation OR b.owner_id IS NULL AS situation, b.owner_id IS NULL AS standard,
         (SELECT count(*)::int FROM phrases p WHERE p.book_id = b.id) AS phrases, ${BOOK_SPOKEN} AS spoken, b.number
       FROM (
         SELECT *, (row_number() OVER (
           PARTITION BY owner_id, copied, collection
           ORDER BY closed DESC, array_position(ARRAY['principiante', 'medio', 'avanzado'], level), created_at, id))::int AS number
         FROM books WHERE owner_id = $1 OR owner_id IS NULL
       ) b WHERE b.id IN (SELECT b.id ${BOOKS}) AND NOT EXISTS (SELECT 1 FROM group_items i WHERE i.group_id = $2 AND i.book_id = b.id)
         AND ${written('$3')}
       ORDER BY lower(b.title), b.collection, b.number`,
      [request.userId, group.id, group.language],
    );
    const { rows: activities } = await db.query(
      `SELECT a.id AS "activityId", a.title, a.level, a.language, a.exercises
       FROM activities a WHERE a.user_id = $1 AND a.language = $3
         AND NOT EXISTS (SELECT 1 FROM group_items i WHERE i.group_id = $2 AND i.activity_id = a.id)
       ORDER BY lower(a.title), a.id`,
      [request.userId, group.id, group.language],
    );
    return [...books, ...activities.map((one) => ({ ...one, ...sizeOf(one) }))];
  });

  app.post<OfGroup & { Body: { bookId?: string; activityId?: string } }>(
    '/api/groups/:id/items',
    { schema: body({ bookId: { type: 'string' }, activityId: { type: 'string' } }, []) },
    async (request, reply) => {
      const { bookId, activityId } = request.body;
      if ((bookId === undefined) === (activityId === undefined)) throw new AppError(400, 'Elige una cosa para compartir.');
      await joined(request.userId, request.params.id);
      await allowed(request.userId);
      await transaction(db, async (tx) => {
        const group = await joined(request.userId, request.params.id, tx, 'FOR UPDATE');
        const id = bookId ?? activityId!;
        const own = UUID.test(id) && (await tx.query(
          bookId ? `SELECT 1 ${BOOKS} AND b.id = $2` : 'SELECT 1 FROM activities WHERE user_id = $1 AND id = $2',
          [request.userId, id],
        )).rowCount;
        if (!own) throw new AppError(404, 'Solo puedes compartir lo que tienes en «Mías», y las listas, cuando estén listas para practicar.');
        const inLanguage = (await tx.query(
          bookId ? `SELECT 1 FROM books b WHERE b.id = $1 AND ${written('$2')}` : 'SELECT 1 FROM activities WHERE id = $1 AND language = $2',
          [id, group.language],
        )).rowCount;
        if (!inLanguage) throw new AppError(400, 'En este grupo solo se puede compartir lo que está en su idioma.');
        const { rows: [count] } = await tx.query('SELECT count(*)::int AS total FROM group_items WHERE group_id = $1', [group.id]);
        if (count.total >= MAX_ITEMS) throw new AppError(400, `En un grupo caben ${MAX_ITEMS} cosas como mucho.`);
        await changing(tx, group.id, request.userId, async () => {
          const added = await tx.query(
            'INSERT INTO group_items (group_id, book_id, activity_id, added_by) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
            [group.id, bookId ?? null, activityId ?? null, request.userId],
          );
          if (!added.rowCount) throw new AppError(409, 'Eso ya está en el grupo.');
        });
      });
      return reply.code(204).send();
    },
  );

  app.delete<{ Params: { id: string; item: number } }>(
    '/api/groups/:id/items/:item',
    { schema: { params: { type: 'object', properties: { item: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } } } } },
    async (request, reply) => {
      await transaction(db, async (tx) => {
        const group = await joined(request.userId, request.params.id, tx, 'FOR UPDATE');
        await changing(tx, group.id, request.userId, async () => {
          const { rowCount } = await tx.query(
            'DELETE FROM group_items WHERE group_id = $1 AND id = $2 AND (added_by = $3 OR $4)',
            [group.id, request.params.item, request.userId, group.mine],
          );
          if (!rowCount) throw new AppError(404, 'No puedes quitar eso del grupo.');
        });
      });
      return reply.code(204).send();
    },
  );
}
