// The reminder of the study guide: one email a day at most, only to who has turned it on, from the evening of a
// day that has something not done yet.
import { cardTitle } from './cards.js';
import type { Db } from './db.js';
import type { Mailer } from './mail.js';
import { dayFormat } from './practice.js';
import { guideReader } from './study-plan.js';
import { track, type Tracked } from './study-track.js';

/** The hour of the person from which it is sent: there is still time to do it. */
const HOUR = 18;

const hourIn = (zone: string, now: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(now));

export async function sendReminders(db: Db, mailer: Mailer, appUrl: string, failed: (error: unknown) => void, now = new Date()) {
  const { find, read, worked } = guideReader(db);

  async function title(task: Tracked, lang: string) {
    if (task.kind === 'card') return cardTitle(task.item, lang);
    const table = task.kind === 'book' ? 'books' : 'activities';
    const { rows } = await db.query(`SELECT title FROM ${table} WHERE id = $1`, [task.item]);
    return (rows[0]?.title as string) || 'Lista de frases';
  }

  /** What is left for today in each guide of a person, one paragraph for each. */
  async function left(userId: string, lang: string, today: string, dayOf: (date: Date) => string) {
    const { rows: guides } = await db.query(
      `SELECT 'courses' AS of, c.id, c.title FROM courses c JOIN study_plans s ON s.course_id = c.id WHERE c.user_id = $1
       UNION ALL SELECT 'groups', g.id, g.name FROM groups g
         JOIN group_members m ON m.group_id = g.id AND m.user_id = $1 JOIN study_plans s ON s.group_id = g.id`,
      [userId],
    );
    const paragraphs: string[] = [];
    for (const guide of guides) {
      const owner = await find[guide.of as keyof typeof find](userId, guide.id);
      const plan = await read(owner);
      if (!plan?.tasks.some((task) => task.day === today)) continue;
      const tasks = track(plan.tasks, await worked(userId, owner.language, plan, today, dayOf), today).filter((task) => task.state === 'hoy');
      if (!tasks.length) continue;
      const lines = await Promise.all(tasks.map(async (task) => `- ${await title(task, lang)} (del ${task.from} al ${task.to} %)`));
      paragraphs.push([guide.title, ...lines].join('\n'));
    }
    return paragraphs;
  }

  const { rows: people } = await db.query(
    `SELECT id, email, coalesce(base_language, 'es') AS lang, coalesce(time_zone, 'Europe/Madrid') AS zone, guide_reminded::text AS last
     FROM users WHERE guide_reminder`,
  );
  for (const person of people) {
    try {
      const dayOf = dayFormat(person.zone);
      const today = dayOf(now);
      if (person.last === today || hourIn(person.zone, now) < HOUR) continue;
      const paragraphs = await left(person.id, person.lang, today, dayOf);
      if (!paragraphs.length) continue;
      // Noted before sending, so it never goes twice.
      const { rowCount } = await db.query(
        'UPDATE users SET guide_reminded = $2 WHERE id = $1 AND guide_reminder AND guide_reminded IS DISTINCT FROM $2',
        [person.id, today],
      );
      if (!rowCount) continue;
      await mailer.send(person.email, 'Hoy te toca estudiar',
        `Hoy te queda esto de tu guía de estudio:\n\n${paragraphs.join('\n\n')}\n\nEmpieza en ${appUrl}/\n\nPara no recibir más estos avisos, apágalos en ${appUrl}/cuenta`);
    } catch (error) {
      // What fails for one person does not leave the others without theirs.
      failed(error);
    }
  }
}
