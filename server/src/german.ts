// German verbs and words: the forms of a verb, and the base form a word could come from.
import { readFileSync } from 'node:fs';

export interface GermanVerb {
  infinitive: string;
  /** Third person of the present: «er fährt». */
  present: string;
  preterite: string;
  participle: string;
  auxiliary: string;
  subjunctive: string;
  meaning: string;
}

export const germanVerbs: GermanVerb[] = JSON.parse(
  readFileSync(new URL('../content/grammar-de/unregelmaessige-verben.json', import.meta.url), 'utf8'),
);
const irregular = new Map(germanVerbs.map((verb) => [verb.infinitive, verb]));

/** What can be stuck in front of a verb; the longest first, so that «zurück» is not read as «zu». */
export const PREFIXES = [
  'zusammen', 'zurück', 'herum', 'weiter', 'vorbei', 'statt', 'fern', 'fest', 'teil', 'weg', 'vor', 'aus', 'auf', 'ein', 'mit', 'nach',
  'her', 'hin', 'los', 'um', 'an', 'ab', 'zu', 'bei',
  // These never come off, and their participle has no «ge».
  'emp', 'ent', 'miss', 'ver', 'zer', 'be', 'er', 'ge',
];
const INSEPARABLE = new Set(['emp', 'ent', 'miss', 'ver', 'zer', 'be', 'er', 'ge']);

const PERSONS = ['e', 'st', 't', 'en', 'est', 'et'];
const PAST = ['', 'e', 'st', 'est', 'n', 'en', 't', 'et'];
const AUXILIARIES: Record<string, string[]> = {
  sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'war', 'warst', 'waren', 'wart', 'wäre', 'wärst', 'wären', 'sei', 'seien'],
  haben: ['hast', 'hat', 'habt', 'hatte', 'hattest', 'hatten', 'hattet', 'hätte', 'hättest', 'hätten', 'hättet'],
  werden: ['wirst', 'wird', 'werdet', 'wurde', 'wurdest', 'wurden', 'wurdet', 'würde', 'würdest', 'würden', 'würdet', 'worden'],
};

const stemOf = (infinitive: string) => infinitive.replace(/e?n$/, '');
/** A stem that ends like this needs an «e» before «t» and «st»: «arbeitet», «öffnet». */
const needsE = (stem: string) => /(?:[dt]|[^aeiouäöülrhmn][mn]|chn|ffn)$/.test(stem);

/** The simple forms and the participle of a verb that has no prefix. */
function formsOfBare(infinitive: string): { finite: string[]; participle: string } {
  const stem = stemOf(infinitive);
  const e = needsE(stem) ? 'e' : '';
  const present = [`${stem}e`, `${stem}${e}st`, `${stem}${e}t`, infinitive, stem];
  const known = irregular.get(infinitive);
  if (!known) {
    const past = `${stem}${e}te`;
    const studied = infinitive.endsWith('ieren');
    return {
      finite: [...present, past, `${past}st`, `${past}n`, `${past}t`],
      participle: `${studied ? '' : 'ge'}${stem}${e}t`,
    };
  }
  const third = known.present;
  // «er hält, du hältst», but «er läuft, du läufst» and «er liest, du liest».
  const second = stem.endsWith('t') ? `${third}st` : /[sßxz]t?$/.test(third) ? third.replace(/t?$/, 't') : third.replace(/t?$/, 'st');
  const imperative = third.endsWith('t') && third !== `${stem}${e}t` ? third.slice(0, -1) : stem;
  return {
    finite: [
      ...present, third, second, imperative,
      ...PAST.map((end) => known.preterite + end),
      ...PERSONS.map((end) => known.subjunctive.replace(/e$/, '') + end),
      known.subjunctive,
      ...(AUXILIARIES[infinitive] ?? []),
    ],
    participle: known.participle,
  };
}

/** The prefix of a verb and what is left, when what is left is still a verb. */
export function splitPrefix(infinitive: string): { prefix: string; bare: string; separable: boolean } {
  if (!irregular.has(infinitive)) {
    for (const prefix of PREFIXES) {
      const bare = infinitive.slice(prefix.length);
      if (!infinitive.startsWith(prefix) || bare.length < 3 || !/(?:en|eln|ern|tun)$/.test(bare)) continue;
      // «antworten» and «beten» only look as if they had one.
      if (['antworten', 'beten', 'betteln', 'erben', 'ernten', 'ändern', 'geben'].includes(infinitive)) continue;
      return { prefix, bare, separable: !INSEPARABLE.has(prefix) };
    }
  }
  return { prefix: '', bare: infinitive, separable: false };
}

/**
 * The forms of a verb as they can turn up in a sentence. A separable one gives its forms joined («ankommt»,
 * «angekommen», «anzukommen») in `joined`, and the ones that leave the prefix behind in `apart`.
 */
export function germanForms(infinitive: string): { joined: string[]; apart: string[]; prefix: string } {
  const { prefix, bare, separable } = splitPrefix(infinitive);
  const { finite, participle } = formsOfBare(bare);
  if (!prefix) return { joined: [...new Set([...finite, participle])], apart: [], prefix };
  if (!separable) {
    const done = participle.replace(/^ge/, '');
    return { joined: [...new Set([...finite, done, participle].map((form) => prefix + form))], apart: [], prefix };
  }
  return {
    joined: [...new Set([...finite.map((form) => prefix + form), prefix + participle, `${prefix}zu${bare}`])],
    apart: [...new Set(finite)],
    prefix,
  };
}

const COMMON = `abfahren abholen abschließen ankommen anfangen anrufen aufstehen aufmachen ausgehen aussteigen aussehen
  einkaufen einladen einschlafen einsteigen fernsehen mitbringen mitkommen mitnehmen umsteigen umziehen vorbereiten
  zurückgeben zurückkommen zumachen bekommen besuchen bestellen bezahlen empfehlen entscheiden erklären erzählen
  verstehen verpassen verkaufen vergessen verlieren versuchen arbeiten brauchen fragen kaufen kochen lernen machen
  sagen spielen suchen warten wohnen zahlen reservieren buchen öffnen mieten holen hören kosten leben lieben meinen
  reisen stellen legen setzen zeigen glauben danken lachen rechnen`;
const source = new Map<string, string>();
for (const infinitive of [...COMMON.split(/\s+/), ...irregular.keys()]) {
  for (const form of germanForms(infinitive).joined) if (!source.has(form) || irregular.has(infinitive)) source.set(form, infinitive);
}

const SMALL: Record<string, string> = {
  am: 'an', ans: 'an', im: 'in', ins: 'in', zum: 'zu', zur: 'zu', vom: 'von', beim: 'bei', den: 'der', dem: 'der', des: 'der',
  einen: 'ein', einem: 'ein', einer: 'ein', eines: 'ein', eine: 'ein', mich: 'ich', mir: 'ich', dich: 'du', dir: 'du',
  ihn: 'er', ihm: 'er',
};

/** Base forms a German word could come from, the likeliest first. */
export function germanBaseForms(word: string): string[] {
  const lower = word.toLocaleLowerCase('de');
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase('de') + text.slice(1);
  const isNoun = word !== lower;
  const forms: string[] = [];
  if (SMALL[lower]) forms.push(SMALL[lower]!);

  const verbs: string[] = [];
  const known = source.get(lower);
  if (known) verbs.push(known);
  // «angerufen», «mitgebracht»: the verb without the prefix, and the prefix back in front.
  for (const prefix of PREFIXES) {
    const rest = lower.slice(prefix.length);
    if (!lower.startsWith(prefix) || rest.length < 3) continue;
    const verb = source.get(rest.replace(/^zu(?=.+en$)/, ''));
    if (verb) verbs.push(prefix + verb);
  }
  const participle = lower.match(/^(.*?)ge(.+?)(t|en)$/);
  if (participle) verbs.push(`${participle[1]}${participle[2]}en`);
  const ending = lower.match(/^(.+?)(?:test|ten|tet|te|est|st|et|t|e)$/);
  if (ending) verbs.push(`${ending[1]}en`, `${ending[1]}n`);

  // Plurals and the endings of nouns and adjectives.
  const loose: string[] = [];
  for (const end of ['en', 'er', 'es', 'em', 'e', 'n', 's']) {
    if (lower.length < end.length + 3 || !lower.endsWith(end)) continue;
    const stem = lower.slice(0, -end.length);
    loose.push(stem);
    const plainVowel = stem.replace(/([äöü])([^äöü]*)$/, (_, vowel: string, rest: string) => ({ ä: 'a', ö: 'o', ü: 'u' })[vowel]! + rest);
    if (plainVowel !== stem) loose.push(plainVowel);
  }
  // «größer» is the comparative of «groß».
  const nouns = [lower, ...loose].map(capital);
  forms.push(...(isNoun ? [...nouns, ...verbs, ...loose] : [...verbs, lower, ...loose, ...nouns]));
  return [...new Set(forms)].filter((form) => form && form !== word);
}
