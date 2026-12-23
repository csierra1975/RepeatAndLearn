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

const BLOCKS = ['1-base', '2-tiempos', '3-modales', '4-preguntas', '5-condicionales', '6-estructuras', '7-enlazar', '8-errores', '9-b2', '10-c1', '11-c2'];
const TYPES = { s: 'separable', i: 'inseparable', n: 'sin complemento' } as const;
export type Lang = 'es' | 'en';

// The same relative path from src (development, tests) and from dist.
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(`../content/grammar/${name}.json`, import.meta.url), 'utf8'));
const slug = (text: string) => text.replace(/[^a-z]+/g, '-');
/** In the Spanish texts, {braces} mark the English words, so that they are read with the English voice. */
const plain = (text: string) => text.replace(/[{}]/g, '');

interface English {
  blocks: Record<string, string>;
  topics: Record<string, { title: string; summary: string; when: string[]; form: [string, string][]; why: string[]; table?: Topic['table'] }>;
}
const english = read<English>('english');
const written = BLOCKS.map((name) => read<Block>(name));
// A topic that is only a table has no `form`.
for (const block of written) for (const topic of block.topics) topic.form ??= [];

export const blocks = written.map((block) => ({
  ...block,
  topics: block.topics.map((topic) => ({
    ...topic,
    when: topic.when.map(plain),
    form: topic.form.map(([label, value]): [string, string] => [plain(label), plain(value)]),
    mistakes: topic.mistakes.map(([wrong, right, why]): [string, string, string] => [wrong, right, plain(why)]),
  })),
}));
export const topics = new Map(blocks.flatMap((block) => block.topics.map((topic) => [topic.id, { ...topic, block: block.name }])));

/** What is read aloud: the pieces of a paragraph, each with the voice of its language. */
function spoken(text: string, lang: Lang): [Lang, string][] {
  const parts = lang === 'es' ? text.split(/[{}]/).map((part, i): [Lang, string] => [i % 2 ? 'en' : 'es', part]) : [['en', text] as [Lang, string]];
  return parts
    .map(([voice, part]): [Lang, string] => [
      voice,
      part
        .replace(/ *[·→]/g, ',')
        .replace(/\+/g, voice === 'es' ? ' más ' : ' plus ')
        .replace(/[«»…()]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[\s.,:;/-]+/, '')
        .trim(),
    ])
    .filter(([, part]) => /[\p{L}\p{N}]/u.test(part));
}

/** The paragraphs of each topic that can be listened to, by language and key (`when-0`, `form-2`, `why-1`). */
export const speech = new Map(
  written.flatMap((block) =>
    block.topics.map((topic) => {
      const other = english.topics[topic.id]!;
      const paragraphs = (lang: Lang, when: string[], form: [string, string][], why: string[]) =>
        Object.fromEntries(
          [
            ...when.map((text, i) => [`when-${i}`, text] as const),
            ...form.map(([label, value], i) => [`form-${i}`, `${label}: ${value}`] as const),
            ...why.map((text, i) => [`why-${i}`, text] as const),
          ].map(([key, text]) => [key, spoken(text, lang)]),
        );
      return [
        topic.id,
        {
          es: paragraphs('es', topic.when, topic.form, topic.mistakes.map((m) => m[2])),
          en: paragraphs('en', other.when, other.form, other.why),
        },
      ] as const;
    }),
  ),
);

/** One topic with its two languages side by side. */
export function topicView(id: string) {
  const topic = topics.get(id);
  if (!topic) return null;
  const other = english.topics[id]!;
  const blockId = blocks.find((block) => block.name === topic.block)!.id;
  const parts = (lang: Lang) => Object.fromEntries(Object.entries(speech.get(id)![lang]).map(([key, list]) => [key, list.length]));
  return {
    id,
    level: topic.level,
    examples: topic.examples,
    mistakes: topic.mistakes.map(([wrong, right]) => [wrong, right]),
    es: {
      title: topic.title,
      block: topic.block,
      summary: topic.summary,
      when: topic.when,
      form: topic.form,
      why: topic.mistakes.map((m) => m[2]),
      table: topic.table,
      parts: parts('es'),
    },
    en: { ...other, block: english.blocks[blockId]!, parts: parts('en') },
    related: topic.related.map((other) => ({
      id: other,
      es: other === 'irregulares' ? 'Verbos irregulares' : topics.get(other)!.title,
      en: other === 'irregulares' ? 'Irregular verbs' : english.topics[other]!.title,
    })),
  };
}

export const phrasals = read<[string, string, keyof typeof TYPES, string, string, string][]>('phrasal-verbs').map(
  ([verb, level, type, meaning, en, es]) => ({ id: slug(verb), verb, level, type: TYPES[type], meaning, en, es }),
);
export const irregulars = read<[string, string, string, string][]>('irregular-verbs').map(
  ([base, past, participle, meaning]) => ({ id: base, base, past, participle, meaning }),
);
export const idioms = read<[string, string, string, string, string][]>('idioms').map(([text, level, meaning, en, es]) => ({
  id: slug(text.toLowerCase()),
  text,
  level,
  meaning,
  en,
  es,
}));
const idiomById = new Map(idioms.map((idiom) => [idiom.id, idiom]));
const phrasalById = new Map(phrasals.map((phrasal) => [phrasal.id, phrasal]));

/** What a saved key ('phrasal:give-up', 'topic:to-be') stands for, to show it among the favourites. */
export function grammarItem(key: string): { text: string; translation: string; lang: string; origin: string } | null {
  const [kind, id = ''] = key.split(':');
  if (kind === 'phrasal') {
    const phrasal = phrasalById.get(id);
    return phrasal ? { text: phrasal.verb, translation: phrasal.meaning, lang: 'en', origin: 'Gramática · phrasal verbs' } : null;
  }
  if (kind === 'idiom') {
    const idiom = idiomById.get(id);
    return idiom ? { text: idiom.text, translation: idiom.meaning, lang: 'en', origin: 'Gramática · idioms' } : null;
  }
  const topic = kind === 'topic' ? topics.get(id) : undefined;
  return topic ? { text: topic.title, translation: topic.summary, lang: 'es', origin: `Gramática · ${topic.block}` } : null;
}

export function grammarRoutes(app: FastifyInstance, voice: Speech) {
  // Only texts of the guide can be spoken, so nobody can make the server read anything else.
  const speak = async (text: string | undefined, reply: { type: (mime: string) => unknown }, lang: Lang = 'en') => {
    if (!text) throw new AppError(404, 'Ese ejemplo no existe.');
    const audio = await voice.say(lang, text);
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
    const topic = topicView(request.params.id);
    if (!topic) throw new AppError(404, 'Ese tema no existe.');
    return topic;
  });

  app.get<{ Params: { id: string; lang: string; key: string; n: string } }>(
    '/api/grammar/topics/:id/speech/:lang/:key/:n',
    async (request, reply) => {
      const { id, lang, key, n } = request.params;
      const paragraphs = lang === 'es' || lang === 'en' ? speech.get(id)?.[lang] : undefined;
      const part = paragraphs && Object.hasOwn(paragraphs, key) ? paragraphs[key]![Number(n)] : undefined;
      return speak(part?.[1], reply, part?.[0]);
    },
  );

  app.get('/api/grammar/phrasal-verbs', async () => phrasals);
  app.get('/api/grammar/idioms', async () => idioms);
  app.get<{ Params: { id: string } }>('/api/grammar/idioms/:id/audio', async (request, reply) => {
    const idiom = idiomById.get(request.params.id);
    return speak(idiom && `${idiom.text}. ${idiom.en}`, reply);
  });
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
