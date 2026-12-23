// The grammar guide: fixed content in server/content/grammar, the same for everybody.
import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { AppError } from './errors.js';
import type { Speech } from './speech.js';

export interface Topic {
  id: string;
  title: string;
  level: string;
  summary: string;
  when: string[];
  form: [label: string, value: string][];
  table?: { head: string[]; rows: string[][] };
  examples: [en: string, es: string][];
  mistakes: [wrong: string, right: string, why: string][];
  related: string[];
}
interface Block {
  id: string;
  name: string;
  summary: string;
  topics: Topic[];
}

const BLOCKS = ['1-base', '2-tiempos', '3-modales', '4-preguntas', '5-condicionales', '6-estructuras', '7-enlazar', '8-errores'];
const TYPES = { s: 'separable', i: 'inseparable', n: 'sin complemento' } as const;

// The same relative path from src (development, tests) and from dist.
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(`../content/grammar/${name}.json`, import.meta.url), 'utf8'));
const slug = (text: string) => text.replace(/[^a-z]+/g, '-');

export const blocks = BLOCKS.map((name) => read<Block>(name));
// A topic that is only a table has no `form`.
for (const block of blocks) for (const topic of block.topics) topic.form ??= [];
export const topics = new Map(blocks.flatMap((block) => block.topics.map((topic) => [topic.id, { ...topic, block: block.name }])));
export const phrasals = read<[string, string, keyof typeof TYPES, string, string, string][]>('phrasal-verbs').map(
  ([verb, level, type, meaning, en, es]) => ({ id: slug(verb), verb, level, type: TYPES[type], meaning, en, es }),
);
export const irregulars = read<[string, string, string, string][]>('irregular-verbs').map(
  ([base, past, participle, meaning]) => ({ id: base, base, past, participle, meaning }),
);
const phrasalById = new Map(phrasals.map((phrasal) => [phrasal.id, phrasal]));

/** What a saved key ('phrasal:give-up', 'topic:to-be') stands for, to show it among the favourites. */
export function grammarItem(key: string): { text: string; translation: string; lang: string; origin: string } | null {
  const [kind, id = ''] = key.split(':');
  if (kind === 'phrasal') {
    const phrasal = phrasalById.get(id);
    return phrasal ? { text: phrasal.verb, translation: phrasal.meaning, lang: 'en', origin: 'Gramática · phrasal verbs' } : null;
  }
  const topic = kind === 'topic' ? topics.get(id) : undefined;
  return topic ? { text: topic.title, translation: topic.summary, lang: 'es', origin: `Gramática · ${topic.block}` } : null;
}

export function grammarRoutes(app: FastifyInstance, speech: Speech) {
  // Only texts of the guide can be spoken, so nobody can make the server read anything else.
  const speak = async (text: string | undefined, reply: { type: (mime: string) => unknown }) => {
    if (!text) throw new AppError(404, 'Ese ejemplo no existe.');
    const audio = await speech.say('en', text);
    reply.type('audio/wav');
    return audio;
  };

  app.get('/api/grammar', async () => ({
    blocks: blocks.map(({ id, name, summary, topics }) => ({
      id,
      name,
      summary,
      topics: topics.map(({ id, title, level, summary, form, examples }) => ({
        id,
        title,
        level,
        summary,
        // What the search box looks into, besides the title.
        words: [...form.flat(), ...examples.map(([en]) => en)].join(' '),
      })),
    })),
  }));

  app.get<{ Params: { id: string } }>('/api/grammar/topics/:id', async (request) => {
    const topic = topics.get(request.params.id);
    if (!topic) throw new AppError(404, 'Ese tema no existe.');
    const related = topic.related.map((id) => ({ id, title: id === 'irregulares' ? 'Verbos irregulares' : topics.get(id)!.title }));
    return { ...topic, related };
  });

  app.get('/api/grammar/phrasal-verbs', async () => phrasals);
  app.get('/api/grammar/irregular-verbs', async () => irregulars);

  app.get<{ Params: { id: string; n: string } }>('/api/grammar/topics/:id/audio/:n', async (request, reply) =>
    speak(topics.get(request.params.id)?.examples[Number(request.params.n)]?.[0], reply),
  );
  app.get<{ Params: { id: string } }>('/api/grammar/phrasal-verbs/:id/audio', async (request, reply) => {
    const phrasal = phrasalById.get(request.params.id);
    return speak(phrasal && `${phrasal.verb}. ${phrasal.en}`, reply);
  });
  app.get<{ Params: { id: string } }>('/api/grammar/irregular-verbs/:id/audio', async (request, reply) => {
    const verb = irregulars.find(({ id }) => id === request.params.id);
    return speak(verb && `${verb.base}, ${verb.past.replace(' / ', ' or ')}, ${verb.participle.replace(' / ', ' or ')}.`, reply);
  });
}
