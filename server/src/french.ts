// French verbs and words: every form of a verb, and the base form a word could come from.
import { readFileSync } from 'node:fs';

export interface FrenchVerb {
  infinitive: string;
  present: string;
  participle: string;
  auxiliary: string;
  imperfect: string;
  future: string;
  subjunctive: string;
  meaning: string;
}

export const frenchVerbs: FrenchVerb[] = JSON.parse(
  readFileSync(new URL('../content/grammar-fr/verbes-irreguliers.json', import.meta.url), 'utf8'),
);

const IMPERFECT = ['ais', 'ait', 'ions', 'iez', 'aient'];
const FUTURE = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
const withEnds = (stem: string, ends: string[]) => ends.map((end) => stem + end);
const agreed = (participle: string) => {
  const base = participle.replace('û', 'u');
  return [participle, ...withEnds(base, base.endsWith('s') ? ['e', 'es'] : ['e', 's', 'es'])];
};
/** «que je fasse» → «fasse», «j'irai» → «irai», «nous nous asseyons» → «asseyons». */
const bare = (text: string) => text.replace(/^(?:que )?(?:j'|(?:je|tu|il|nous|vous|ils) )(?:[mts]'|nous |vous )?/, '');

function formsOfVerb(verb: FrenchVerb): string[] {
  const infinitive = verb.infinitive.replace(/^s'/, '');
  const present = verb.present.split(' · ').map(bare);
  const imperfect = bare(verb.imperfect).slice(0, -3);
  const future = bare(verb.future).slice(0, -2);
  const subjunctive = bare(verb.subjunctive);
  return [
    infinitive,
    ...present,
    ...agreed(verb.participle),
    ...withEnds(imperfect, [...IMPERFECT, 'ant']),
    ...withEnds(future, [...FUTURE, ...IMPERFECT]),
    subjunctive,
    ...(subjunctive.endsWith('e') ? [`${subjunctive}s`, `${subjunctive}nt`] : []),
  ];
}

const EXTRA: Record<string, string[]> = {
  être: ['soit', 'soyons', 'soyez', 'soient'],
  avoir: ['ayons', 'ayez', 'ait', 'ayant'],
  savoir: ['sachant', 'sachons', 'sachez'],
  vouloir: ['veuillez'],
  pouvoir: ['puis'],
};
const irregular = new Map(
  frenchVerbs.map((verb) => {
    const infinitive = verb.infinitive.replace(/^s'/, '');
    return [infinitive, [...formsOfVerb(verb), ...(EXTRA[infinitive] ?? [])]] as const;
  }),
);
irregular.set('falloir', ['falloir', 'faut', 'fallait', 'faudra', 'faudrait', 'fallu', 'faille']);

/** The verb of the list this one is conjugated like: «revenir» like «venir», «plaindre» like «craindre». */
function model(infinitive: string): [string, string] | null {
  let best: [string, string] | null = null;
  let most = 0;
  for (const known of irregular.keys()) {
    if (known === 'naître') continue;
    let shared = 0;
    while (shared < Math.min(known.length, infinitive.length) && known.at(-1 - shared) === infinitive.at(-1 - shared)) shared++;
    // «attendre» and «vendre» are regular, whatever «prendre» does.
    if (infinitive.endsWith('endre') && shared < known.length) continue;
    if ((shared === known.length || (shared >= 5 && !known.endsWith('er'))) && shared > most) {
      most = shared;
      best = [known, known.slice(0, known.length - shared)];
    }
  }
  return best;
}

/** Every simple form of a verb, for looking it up in a sentence. */
export function verbForms(infinitive: string): string[] {
  const like = irregular.has(infinitive) ? ([infinitive, ''] as const) : model(infinitive);
  if (like) {
    const [known, start] = like;
    const own = infinitive.slice(0, infinitive.length - known.length + start.length);
    return [...new Set(irregular.get(known)!.filter((form) => form.startsWith(start)).map((form) => own + form.slice(start.length)))];
  }
  const stem = infinitive.slice(0, -2);
  if (infinitive.endsWith('er')) {
    // Before «a» and «o»: «mangeons», «commençons».
    const soft = stem.endsWith('g') ? `${stem}e` : stem.endsWith('c') ? `${stem.slice(0, -1)}ç` : stem;
    // Before a silent «e»: «préfère», «lève», «essaie».
    const silent = /[éè][^aeiouy]+$/.test(stem) || /[^aeiou]e[^aeiouylt]$/.test(stem)
      ? stem.replace(/[ée]([^aeiouyé]+)$/, 'è$1')
      : stem.replace(/([aou])y$/, '$1i');
    return [...new Set([
      infinitive,
      ...withEnds(stem, ['e', 'es', 'ent', 'ez', 'ions', 'iez', 'é', 'ée', 'és', 'ées']),
      ...withEnds(silent, ['e', 'es', 'ent']),
      ...withEnds(soft, ['ons', 'ais', 'ait', 'aient', 'ant']),
      ...withEnds(`${stem}er`, [...FUTURE, ...IMPERFECT]),
      ...withEnds(`${silent}er`, [...FUTURE, ...IMPERFECT]),
    ])];
  }
  if (infinitive.endsWith('ir')) {
    return [
      infinitive,
      ...withEnds(stem, ['is', 'it', 'issons', 'issez', 'issent', 'isse', 'isses', 'i', 'ie', 'ies', 'issant']),
      ...withEnds(`${stem}iss`, IMPERFECT),
      ...withEnds(infinitive, [...FUTURE, ...IMPERFECT]),
    ];
  }
  if (!infinitive.endsWith('re')) return [infinitive];
  return [
    infinitive,
    stem,
    ...withEnds(stem, ['s', 'ons', 'ez', 'ent', 'e', 'es', 'u', 'ue', 'us', 'ues', 'ant', ...IMPERFECT]),
    ...withEnds(infinitive.slice(0, -1), [...FUTURE, ...IMPERFECT]),
  ];
}

/** Little words whose base form no rule finds. */
const SMALL: Record<string, string> = {
  mes: 'mon', ma: 'mon', tes: 'ton', ta: 'ton', ses: 'son', sa: 'son', nos: 'notre', vos: 'votre', leurs: 'leur',
  cet: 'ce', cette: 'ce', ces: 'ce', au: 'à', aux: 'à', des: 'de', tous: 'tout', toutes: 'tout', "jusqu'à": 'jusque',
};

const COMMON = `revenir souvenir obtenir maintenir prévenir promettre remettre reconnaître disparaître paraître décrire
  inscrire traduire produire réduire couvrir souffrir ressentir mentir repartir endormir sourire survivre poursuivre plaindre
  joindre rejoindre atteindre rappeler apercevoir reprendre surprendre revoir relire refaire parcourir rendre perdre
  attendre entendre descendre répondre vendre`;
const source = new Map<string, string>();
for (const infinitive of [...irregular.keys(), ...COMMON.split(/\s+/)]) {
  for (const form of verbForms(infinitive)) if (!source.has(form)) source.set(form, infinitive);
}

const ELISION = /^(?:[ldjmtsnc]|qu|jusqu|lorsqu|puisqu|quoiqu)'/;
const PRONOUN = /(?:-t)?-(?:je|tu|il|elle|on|nous|vous|ils|elles|moi|toi|le|la|les|lui|leur|y|en|ce|ci|là)$/;
/** «est» is also the east and «as» the ace, but hardly ever in a sentence. */
const SURELY = new Set(['a', 'ai', 'as', 'es', 'est', 'ont', 'sont', 'suis', 'va', 'vas', 'vais', 'faut', 'mes', 'tes', 'ses', 'nos', 'vos', 'tous']);

/** What a French word is without what is stuck to it: «l'addition» → «addition», «pouvez-vous» → «pouvez». */
const loose = (word: string) => word.replace(ELISION, '').replace(PRONOUN, '');

/** True when the word is better explained by its base form than as it is written. */
export const isPlainlyForm = (word: string) => SURELY.has(loose(word.toLowerCase().replace(/’/g, "'")));

/** Base forms a French word could come from, the likeliest first. */
export function frenchBaseForms(word: string): string[] {
  const lower = word.toLowerCase().replace(/’/g, "'");
  const alone = loose(lower);
  const forms: string[] = [];
  if (SMALL[lower] ?? SMALL[alone]) forms.push((SMALL[lower] ?? SMALL[alone])!);
  const verb = source.get(alone);
  if (verb) forms.push(verb);
  forms.push(alone);

  const singular = [alone];
  if (/[^s]s$/.test(alone)) singular.unshift(alone.slice(0, -1));
  if (alone.length > 4 && alone.endsWith('aux')) singular.unshift(`${alone.slice(0, -3)}al`);
  if (/(?:eau|eu|ou)x$/.test(alone)) singular.unshift(alone.slice(0, -1));
  forms.push(...singular);
  const cut = (endings: string[], ...add: string[]) => {
    for (const ending of endings) {
      if (alone.length < ending.length + 2 || !alone.endsWith(ending)) continue;
      const stem = alone.slice(0, -ending.length);
      forms.push(...add.map((more) => stem + more));
      // «mangeons», «commençons», «achète», «préfère», «essaie».
      if (stem.endsWith('ge')) forms.push(`${stem.slice(0, -1)}er`);
      if (stem.endsWith('ç')) forms.push(`${stem.slice(0, -1)}cer`);
      if (/è[^aeiou]+$/.test(stem)) forms.push(`${stem.replace(/è([^è]+)$/, 'e$1')}er`, `${stem.replace(/è([^è]+)$/, 'é$1')}er`);
      if (/[aou]i$/.test(stem)) forms.push(`${stem.slice(0, -1)}yer`);
    }
  };
  // The longest endings first, so that «parlerons» is not read as «parler» + «ons».
  const later = [...IMPERFECT, ...FUTURE];
  cut(later.map((end) => `er${end}`), 'er');
  cut(later.map((end) => `ir${end}`), 'ir');
  cut(['issons', 'issez', 'issent', 'issais', 'issait', 'issaient', 'issant'], 'ir');
  cut(['ées', 'ée', 'és', 'é', 'aient', 'ais', 'ait', 'ions', 'iez', 'ons', 'ez', 'ent', 'ant', 'es', 'e'], 'er');
  cut(['ies', 'ie', 'is', 'it', 'i'], 'ir');
  cut(['ues', 'ue', 'us', 'u', 'ons', 'ez', 'ent', 'ais', 'ait', 's'], 're');
  // After the verbs: «regarde» is «regarder» before «regard», and «petite» has no verb to be taken for.
  for (const one of singular) {
    if (!one.endsWith('e') || one.length < 4) continue;
    for (const [ending, masculine] of [
      ['ière', 'ier'], ['ère', 'er'], ['euse', 'eux'], ['euse', 'eur'], ['trice', 'teur'], ['ive', 'if'], ['elle', 'el'],
      ['enne', 'en'], ['onne', 'on'], ['ette', 'et'], ['esse', ''], ['che', 'c'], ['e', ''],
    ] as const) {
      if (one.endsWith(ending)) forms.push(one.slice(0, one.length - ending.length) + masculine);
    }
  }
  return [...new Set(forms)].filter((form) => form && form !== lower);
}
