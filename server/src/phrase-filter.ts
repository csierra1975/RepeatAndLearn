// What a phrase has to pass to be saved: first the lists of restricted words, then, if
// the superadministrator has turned it on, a model that judges the whole sentence. The switch is kept in the database.
import type { FastifyInstance } from 'fastify';
import type { Administrators } from './admin.js';
import type { Db } from './db.js';
import { AppError } from './errors.js';
import type { Phrase } from './format.js';
import type { Moderator } from './moderation.js';
import { checkWords, refuse, restrictedWord } from './restricted.js';
import { record } from './moderation-records.js';
import { readSetting, saveSetting } from './settings.js';
import { logFailure } from './log.js';

const SETTING = 'phrase-filter';
const BATCH = 32;

export function phraseFilter(db: Db, moderator: Moderator | null) {
  async function active() {
    if (!moderator) return false;
    return (await readSetting(db, SETTING)) === true;
  }

  return {
    provider: moderator?.name ?? null,
    active,
    async turn(on: boolean) {
      if (on && !moderator) throw new AppError(400, 'Antes hay que configurar un proveedor en el servidor (MODERATION_PROVIDER).');
      await saveSetting(db, SETTING, on);
    },
    /**
     * The same for what others read besides phrases: names, descriptions and reviews. `languages` are those
     * it is likely to be written in.
     */
    async checkText(languages: string[], ...texts: string[]) {
      const written = texts.filter(Boolean);
      const refused = (word?: string) =>
        new AppError(400, `Este texto no es apropiado para el contenido de la aplicación${word ? `, por «${word}»` : ''}. Cámbialo y vuelve a intentarlo.`);
      for (const text of written) {
        for (const lang of new Set(languages)) {
          const word = restrictedWord(lang, text);
          if (word) throw refused(word);
        }
      }
      if (!written.length || !(await active())) return;
      let flagged: boolean[] = [];
      try {
        flagged = await moderator!.flagged(written);
      } catch (error) {
        logFailure('Texts saved without being judged:', error);
      }
      if (flagged.some(Boolean)) throw refused();
    },
    /** Refuses the phrases that are not appropriate. Not to be called inside a transaction: it can take seconds. */
    async check(phrases: Phrase[]) {
      await checkWords(phrases);
      if (!phrases.length || !(await active())) return;
      const texts = phrases.flatMap(({ text }, index) => Object.values(text).map((content) => ({ content, index })));
      const bad = new Set<number>();
      try {
        for (let from = 0; from < texts.length; from += BATCH) {
          const batch = texts.slice(from, from + BATCH);
          const flagged = await moderator!.flagged(batch.map(({ content }) => content));
          batch.forEach(({ index }, at) => flagged[at] && bad.add(index));
        }
      } catch (error) {
        // The service is down or over its limit: nobody is stopped from writing because of it.
        logFailure('Phrases saved without being judged:', error);
      }
      refuse(phrases.length, [...bad].sort((a, b) => a - b).map((index) => ({ number: index + 1 })));
    },
  };
}

export type PhraseFilter = ReturnType<typeof phraseFilter>;

export function phraseFilterRoutes(app: FastifyInstance, db: Db, filter: PhraseFilter, { needSuperadmin }: Administrators) {
  // Public: the privacy page says who receives the phrases, only while they are sent.
  app.get('/api/phrase-filter', { config: { public: true } }, async () => ({
    provider: (await filter.active()) ? filter.provider : null,
  }));

  app.get('/api/admin/phrase-filter', async (request) => {
    await needSuperadmin(request.userId);
    return { provider: filter.provider, enabled: await filter.active() };
  });

  app.put<{ Body: { enabled: boolean } }>(
    '/api/admin/phrase-filter',
    { schema: { body: { type: 'object', required: ['enabled'], additionalProperties: false, properties: { enabled: { type: 'boolean' } } } } },
    async (request, reply) => {
      await needSuperadmin(request.userId);
      await filter.turn(request.body.enabled);
      await record(db, request.userId, request.body.enabled ? 'filter-on' : 'filter-off');
      reply.code(204);
    },
  );
}
