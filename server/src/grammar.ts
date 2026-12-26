// The grammar guide: fixed content in server/content/grammar, the same for everybody.
import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { AppError } from './errors.js';
import { dutchVerbs } from './dutch.js';
import { frenchVerbs } from './french.js';
import { germanVerbs } from './german.js';
import type { Speech } from './speech.js';

export interface Topic {
  id: string;
  title: string;
  level: string;
  summary: string;
  when: string[];
  form: [label: string, value: string][];
  table?: { head: string[]; rows: string[][] };
  examples: [example: string, es: string][];
  mistakes: [wrong: string, right: string, why: string][];
  related: string[];
}
interface Block {
  id: string;
  name: string;
  summary: string;
  topics: Topic[];
}

const TYPES = { s: 'separable', i: 'inseparable', n: 'sin complemento' } as const;
/** The languages with a guide. */
export type Target = 'en' | 'fr' | 'de' | 'nl';
export type Lang = 'es' | Target;

// The same relative path from src (development, tests) and from dist.
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(`../content/${path}.json`, import.meta.url), 'utf8'));
const slug = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/[^a-z]+/g, '-');
/** In the Spanish texts, {braces} mark the words of the other language, so that they are read with its voice. */
const plain = (text: string) => text.replace(/[{}]/g, '');

/** The guide written in the language it teaches. */
interface Original {
  blocks: Record<string, string>;
  topics: Record<string, { title: string; summary: string; when: string[]; form: [string, string][]; why: string[]; table?: Topic['table'] }>;
}

/** What is read aloud: the pieces of a paragraph, each with the voice of its language. */
function spoken(text: string, lang: Lang, target: Target): [Lang, string][] {
  const parts = lang === 'es' ? text.split(/[{}]/).map((part, i): [Lang, string] => [i % 2 ? target : 'es', part]) : [[lang, text] as [Lang, string]];
  const plus = { es: ' más ', en: ' plus ', fr: ' plus ', de: ' plus ', nl: ' plus ' };
  return parts
    .map(([voice, part]): [Lang, string] => [
      voice,
      part
        .replace(/ *[·→]/g, ',')
        .replace(/\+/g, plus[voice])
        .replace(/[«»…()]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[\s.,:;/-]+/, '')
        .trim(),
    ])
    .filter(([, part]) => /[\p{L}\p{N}]/u.test(part));
}

const IRREGULAR: Record<Lang, string> = { es: 'Verbos irregulares', en: 'Irregular verbs', fr: 'Verbes irréguliers', de: 'Unregelmäßige Verben', nl: 'Onregelmatige werkwoorden' };

function guideOf(target: Target, folder: string, names: string[], originalName: string) {
  const original = read<Original>(`${folder}/${originalName}`);
  const written = names.map((name) => read<Block>(`${folder}/${name}`));
  // A topic that is only a table has no `form`.
  for (const block of written) for (const topic of block.topics) topic.form ??= [];

  const blocks = written.map((block) => ({
    ...block,
    topics: block.topics.map((topic) => ({
      ...topic,
      when: topic.when.map(plain),
      form: topic.form.map(([label, value]): [string, string] => [plain(label), plain(value)]),
      mistakes: topic.mistakes.map(([wrong, right, why]): [string, string, string] => [wrong, right, plain(why)]),
    })),
  }));
  const topics = new Map<string, Topic & { block: string }>(blocks.flatMap((block) => block.topics.map((topic) => [topic.id, { ...topic, block: block.name }] as const)));

  /** The paragraphs of each topic that can be listened to, by language and key (`when-0`, `form-2`, `why-1`). */
  const speech = new Map(
    written.flatMap((block) =>
      block.topics.map((topic) => {
        const other = original.topics[topic.id]!;
        const paragraphs = (lang: Lang, when: string[], form: [string, string][], why: string[]) =>
          Object.fromEntries(
            [
              ...when.map((text, i) => [`when-${i}`, text] as const),
              ...form.map(([label, value], i) => [`form-${i}`, `${label}: ${value}`] as const),
              ...why.map((text, i) => [`why-${i}`, text] as const),
            ].map(([key, text]) => [key, spoken(text, lang, target)]),
          );
        const byLang: Partial<Record<Lang, Record<string, [Lang, string][]>>> = {
          es: paragraphs('es', topic.when, topic.form, topic.mistakes.map((m) => m[2])),
          [target]: paragraphs(target, other.when, other.form, other.why),
        };
        return [topic.id, byLang] as const;
      }),
    ),
  );

  /** One topic with its two languages side by side. */
  function view(id: string) {
    const topic = topics.get(id);
    if (!topic) return null;
    const other = original.topics[id]!;
    const blockId = blocks.find((block) => block.name === topic.block)!.id;
    const parts = (lang: Lang) => Object.fromEntries(Object.entries(speech.get(id)![lang]!).map(([key, list]) => [key, list.length]));
    return {
      id,
      lang: target,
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
      /** The same in the language being learned. */
      original: { ...other, block: original.blocks[blockId]!, parts: parts(target) },
      related: topic.related.map((other) => ({
        id: other,
        es: other === 'irregulares' ? IRREGULAR.es : topics.get(other)!.title,
        original: other === 'irregulares' ? IRREGULAR[target] : original.topics[other]!.title,
      })),
    };
  }
  return { blocks, topics, speech, view };
}

export const guides = {
  en: guideOf('en', 'grammar', [
    '1-base', '2-tiempos', '3-modales', '4-preguntas', '5-condicionales', '6-estructuras', '7-enlazar', '8-errores', '9-b2', '10-c1', '11-c2',
  ], 'english'),
  fr: guideOf('fr', 'grammar-fr', [
    '1-base', '2-tiempos', '3-modales', '4-preguntas', '5-pronombres', '6-condicion', '7-estructuras', '8-enlazar', '9-errores', '10-b2', '11-c1', '12-c2',
  ], 'francais'),
  de: guideOf('de', 'grammar-de', [
    '1-base', '2-tiempos', '3-casos', '4-modales', '5-preguntas', '6-orden', '7-condicional', '8-estructuras', '9-enlazar', '10-errores', '11-c1', '12-c2',
  ], 'deutsch'),
  nl: guideOf('nl', 'grammar-nl', [
    '1-base', '2-tiempos', '3-modales', '4-preguntas', '5-orden', '6-pronombres', '7-er', '8-estructuras', '9-enlazar', '10-errores', '11-c1', '12-c2',
  ], 'nederlands'),
};
/** The ids of the topics are different in each guide, so an id is enough to find one. */
const guideWith = (id: string) => Object.values(guides).find((guide) => guide.topics.has(id));

/** How each phrasal verb and idiom sounds, in the British accent of the English voice. */
const pronunciation = read<Record<string, string>>('grammar/pronunciation');

export const phrasals = read<[string, string, keyof typeof TYPES, string, string, string][]>('grammar/phrasal-verbs').map(
  ([text, level, type, meaning, example, es]) => ({ id: slug(text), text, level, type: TYPES[type] as string, meaning, example, es, ipa: pronunciation[text]! }),
);
export const irregulars = read<[string, string, string, string][]>('grammar/irregular-verbs').map(
  ([base, past, participle, meaning]) => ({ id: base, base, past, participle, meaning }),
);
export const idioms = read<[string, string, string, string, string][]>('grammar/idioms').map(([text, level, meaning, example, es]) => ({
  id: slug(text),
  text,
  level,
  meaning,
  example,
  es,
  ipa: pronunciation[text]!,
}));

export interface Sound {
  id: string;
  symbol: string;
  /** What the voice is given to say the sound on its own: Piper takes phonemes between double brackets. */
  spoken: string;
  word: string;
  /** The letters of the word that make the sound. */
  mark: string;
  tip: string;
  hard: boolean;
  description: string;
  like: string;
  steps: string[];
  mistake: string;
  words: [word: string, ipa: string, meaning: string][];
  pairs: [string, string][];
  voiced?: boolean;
  see?: [symbol: string, why: string];
}
/** The 44 sounds of British English, by group. */
export const phonetics = read<{ name: string; sounds: Sound[] }[]>('phonetics');
const soundById = new Map(phonetics.flatMap((group) => group.sounds.map((sound) => [sound.id, sound])));

/** The French counterpart of phrasal verbs: verbs that ask for a preposition of their own. */
export const prepositionVerbs = read<[string, string, string, string, string, string][]>('grammar-fr/verbes-prepositions').map(
  ([text, level, preposition, meaning, example, es]) => ({ id: slug(text), text, level, type: `con ${preposition}`, meaning, example, es }),
);
export const frenchExpressions = read<[string, string, string, string, string][]>('grammar-fr/expressions').map(
  ([text, level, meaning, example, es]) => ({ id: slug(text), text, level, meaning, example, es }),
);

/** The German ones: verbs that ask for a preposition of their own, each with the case it takes. */
export const germanPrepositionVerbs = read<[string, string, string, string, string, string][]>('grammar-de/verben-mit-praepositionen').map(
  ([text, level, grammaticalCase, meaning, example, es]) => ({ id: slug(text), text, level, type: `con ${grammaticalCase === 'Dativ' ? 'dativo' : 'acusativo'}`, meaning, example, es }),
);
export const germanExpressions = read<[string, string, string, string, string][]>('grammar-de/redewendungen').map(
  ([text, level, meaning, example, es]) => ({ id: slug(text), text, level, meaning, example, es }),
);

/** The Dutch ones: verbs with a fixed preposition. */
export const dutchPrepositionVerbs = read<[string, string, string, string, string, string][]>('grammar-nl/werkwoorden-met-voorzetsels').map(
  ([text, level, preposition, meaning, example, es]) => ({ id: slug(text), text, level, type: `con ${preposition}`, meaning, example, es }),
);
export const dutchExpressions = read<[string, string, string, string, string][]>('grammar-nl/uitdrukkingen').map(
  ([text, level, meaning, example, es]) => ({ id: slug(text), text, level, meaning, example, es }),
);

export interface Expression {
  id: string;
  text: string;
  level: string;
  type?: string;
  meaning: string;
  example: string;
  es: string;
  ipa?: string;
}
/** The lists of expressions, by the first half of the key they are saved with ('phrasal:give-up'). */
const LISTS: Record<string, { lang: Target; origin: string; items: Expression[] }> = {
  phrasal: { lang: 'en', origin: 'Gramática · phrasal verbs', items: phrasals },
  idiom: { lang: 'en', origin: 'Gramática · idioms', items: idioms },
  verbe: { lang: 'fr', origin: 'Gramática · verbos con preposición', items: prepositionVerbs },
  expression: { lang: 'fr', origin: 'Gramática · expresiones', items: frenchExpressions },
  verb: { lang: 'de', origin: 'Gramática · verbos con preposición', items: germanPrepositionVerbs },
  redewendung: { lang: 'de', origin: 'Gramática · expresiones', items: germanExpressions },
  werkwoord: { lang: 'nl', origin: 'Gramática · verbos con preposición', items: dutchPrepositionVerbs },
  uitdrukking: { lang: 'nl', origin: 'Gramática · expresiones', items: dutchExpressions },
};
const expressionByKey = new Map<string, Expression & { lang: Target; origin: string }>(
  Object.entries(LISTS).flatMap(([kind, { lang, origin, items }]) => items.map((item) => [`${kind}:${item.id}`, { ...item, lang, origin }] as const)),
);

/** An expression by its key, with what it takes to put it on a card. Its kind is the first half of the key. */
export function expressionOf(key: string) {
  const found = expressionByKey.get(key);
  if (!found) return null;
  const { id: _, origin: __, ...expression } = found;
  return { key, kind: key.slice(0, key.indexOf(':')), ...expression };
}

/** What a saved key ('phrasal:give-up', 'topic:to-be') stands for, to show it among the favourites. */
export function grammarItem(key: string): { text: string; translation: string; lang: string; origin: string } | null {
  const expression = expressionByKey.get(key);
  if (expression) return { text: expression.text, translation: expression.meaning, lang: expression.lang, origin: expression.origin };
  const [kind, id = ''] = key.split(':');
  const topic = kind === 'topic' ? guideWith(id)?.topics.get(id) : undefined;
  return topic ? { text: topic.title, translation: topic.summary, lang: 'es', origin: `Gramática · ${topic.block}` } : null;
}

/** The irregular verbs of a language as the page lists them, each with what is read aloud. */
const verbLists: Record<Target, { id: string; title: string; lines: [string, string][]; meaning: string; spoken: string }[]> = {
  en: irregulars.map((verb) => ({
    id: verb.id,
    title: `${verb.base} · ${verb.past} · ${verb.participle}`,
    lines: [],
    meaning: verb.meaning,
    spoken: `${verb.base}, ${verb.past.replace(' / ', ' or ')}, ${verb.participle.replace(' / ', ' or ')}.`,
  })),
  fr: frenchVerbs.map((verb) => ({
    id: slug(verb.infinitive),
    title: verb.infinitive,
    lines: [
      ['Presente', verb.present],
      ['Participio', `${verb.participle} (con ${verb.auxiliary})`],
      ['Imperfecto', verb.imperfect],
      ['Futuro', verb.future],
      ['Subjuntivo', verb.subjunctive],
    ],
    meaning: verb.meaning,
    spoken: `${verb.infinitive}. ${verb.present.replaceAll(' ·', ',')}. ${verb.participle}.`,
  })),
  de: germanVerbs.map((verb) => ({
    id: slug(verb.infinitive),
    title: verb.infinitive,
    lines: [
      ['Presente', `er ${verb.present}`],
      ['Pretérito', `er ${verb.preterite}`],
      ['Participio', `${verb.participle} (con ${verb.auxiliary})`],
      ['Konjunktiv II', `er ${verb.subjunctive}`],
    ],
    meaning: verb.meaning,
    spoken: `${verb.infinitive}. er ${verb.present}, er ${verb.preterite}, ${verb.auxiliary === 'sein' ? 'er ist' : 'er hat'} ${verb.participle}.`,
  })),
  nl: dutchVerbs.map((verb) => ({
    id: slug(verb.infinitive),
    title: verb.infinitive,
    lines: [
      ['Presente', `hij ${verb.present}`],
      ['Imperfecto', `hij ${verb.past}, wij ${verb.plural}`],
      ['Participio', `${verb.participle} (con ${verb.auxiliary})`],
    ],
    meaning: verb.meaning,
    spoken: `${verb.infinitive}. hij ${verb.present}, hij ${verb.past}, wij ${verb.plural}, ${verb.auxiliary === 'zijn' ? 'hij is' : 'hij heeft'} ${verb.participle}.`,
  })),
};

const langQuery = { querystring: { type: 'object', properties: { lang: { type: 'string', enum: ['en', 'fr', 'de', 'nl'], default: 'en' } } } } as const;
type InLang = { Querystring: { lang: Target } };

export function grammarRoutes(app: FastifyInstance, voice: Speech) {
  // Only texts of the guide can be spoken, so nobody can make the server read anything else.
  const speak = async (text: string | undefined, reply: { type: (mime: string) => unknown }, lang: Lang = 'en') => {
    if (!text) throw new AppError(404, 'No encontramos ese ejemplo.');
    const audio = await voice.say(lang, text);
    reply.type('audio/wav');
    return audio;
  };

  app.get<InLang>('/api/grammar', { schema: langQuery }, async (request) => ({
    blocks: guides[request.query.lang].blocks.map(({ id, name, summary, topics }) => ({
      id,
      name,
      summary,
      topics: topics.map(({ id, title, level, summary, form, examples }) => ({
        id,
        title,
        level,
        summary,
        // What the search box looks into, besides the title.
        words: [...form.flat(), ...examples.map(([example]) => example)].join(' '),
      })),
    })),
  }));

  app.get<{ Params: { id: string } }>('/api/grammar/topics/:id', async (request) => {
    const topic = guideWith(request.params.id)?.view(request.params.id);
    if (!topic) throw new AppError(404, 'No encontramos ese tema.');
    return topic;
  });

  app.get<{ Params: { id: string; lang: string; key: string; n: string } }>(
    '/api/grammar/topics/:id/speech/:lang/:key/:n',
    async (request, reply) => {
      const { id, lang, key, n } = request.params;
      const langs = guideWith(id)?.speech.get(id);
      const paragraphs = langs && Object.hasOwn(langs, lang) ? langs[lang as Lang] : undefined;
      const part = paragraphs && Object.hasOwn(paragraphs, key) ? paragraphs[key]![Number(n)] : undefined;
      return speak(part?.[1], reply, part?.[0]);
    },
  );

  app.get<{ Params: { id: string; n: string } }>('/api/grammar/topics/:id/audio/:n', async (request, reply) => {
    const { id, n } = request.params;
    const topic = guideWith(id)?.view(id);
    return speak(topic?.examples[Number(n)]?.[0], reply, topic?.lang);
  });

  // Every list of expressions of a language, each expression with the key it is saved with.
  app.get<InLang>('/api/grammar/expressions', { schema: langQuery }, async (request) =>
    Object.entries(LISTS)
      .filter(([, list]) => list.lang === request.query.lang)
      .flatMap(([kind, list]) => list.items.map(({ id, ...item }) => ({ key: `${kind}:${id}`, ...item }))),
  );
  // What is heard of an expression, piece by piece: it, its meaning, the example and the translation of the example.
  app.get<{ Params: { key: string; n: string } }>('/api/grammar/expressions/:key/audio/:n', async (request, reply) => {
    const item = expressionByKey.get(request.params.key);
    const parts: [Lang, string][] = item
      ? [[item.lang, item.text], ['es', item.meaning.replace(/[()]/g, '')], [item.lang, item.example], ['es', item.es]]
      : [];
    const part = parts[Number(request.params.n)];
    return speak(part?.[1], reply, part?.[0]);
  });

  app.get('/api/grammar/phonetics', async () => phonetics.map(({ name, sounds }) => ({ name, sounds: sounds.map(({ spoken: _, ...sound }) => sound) })));
  // The sound on its own, or one of the words that its page shows.
  app.get<{ Params: { id: string }; Querystring: { word?: string } }>('/api/grammar/phonetics/:id/audio', async (request, reply) => {
    const sound = soundById.get(request.params.id);
    const { word } = request.query;
    if (word === undefined) return speak(sound?.spoken, reply);
    const shown = sound ? [sound.word, ...sound.words.map(([text]) => text), ...sound.pairs.flat()] : [];
    return speak(shown.includes(word) ? word : undefined, reply);
  });

  app.get<InLang>('/api/grammar/irregular-verbs', { schema: langQuery }, async (request) =>
    verbLists[request.query.lang].map(({ spoken: _, ...verb }) => verb),
  );
  app.get<InLang & { Params: { id: string } }>('/api/grammar/irregular-verbs/:id/audio', { schema: langQuery }, async (request, reply) =>
    speak(verbLists[request.query.lang].find(({ id }) => id === request.params.id)?.spoken, reply, request.query.lang),
  );
}
