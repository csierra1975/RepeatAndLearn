// Dutch verbs and words: the forms of a verb, and the base form a word could come from.
import { readFileSync } from 'node:fs';

export interface DutchVerb {
  infinitive: string;
  /** Third person of the present: «hij rijdt». */
  present: string;
  past: string;
  plural: string;
  participle: string;
  auxiliary: string;
  meaning: string;
}

export const dutchVerbs: DutchVerb[] = JSON.parse(
  readFileSync(new URL('../content/grammar-nl/onregelmatige-werkwoorden.json', import.meta.url), 'utf8'),
);
const irregular = new Map(dutchVerbs.map((verb) => [verb.infinitive, verb]));

/** Prefixes that come off the verb, the longest first. */
const SEPARABLE = ['tegen', 'terug', 'samen', 'bezig', 'deel', 'vast', 'door', 'over', 'voor', 'aan', 'bij', 'mee', 'toe', 'uit', 'weg', 'af', 'in', 'na', 'om', 'op'];
/** These never come off, and their participle has no «ge». */
const INSEPARABLE = ['ont', 'ver', 'her', 'be', 'ge', 'er'];
export const PREFIXES = [...SEPARABLE, ...INSEPARABLE];

/** Verbs in «-eren» stressed on that syllable, which write it long: «ik reageer», but «ik luister». */
const STRESSED = /(?:ieren|(?:reag|prob|reserv|park|repar|stud|annul|accept|control|waard|organis|inform)eren)$/;
/** Forms that the rules do not give. */
const EXTRA: Record<string, string[]> = {
  zijn: ['ben', 'bent', 'wees', 'wezen'], hebben: ['hebt'], kunnen: ['kan', 'kun', 'kunt'], mogen: ['mag'],
  zullen: ['zal', 'zult'], willen: ['wil', 'wilt'], houden: ['hou'], rijden: ['rij'],
};

/** The part of a verb before «-en», written as it is when nothing follows: «maken» gives «maak», «bellen» «bel». */
export function stemOf(infinitive: string): string {
  // «gaan», «slaan» and «staan» lose two letters; «zien» and «doen», one.
  if (/aan$/.test(infinitive)) return infinitive.slice(0, -2);
  if (/(?:ie|oe)n$/.test(infinitive)) return infinitive.slice(0, -1);
  let stem = infinitive.replace(/en$/, '');
  if (stem === infinitive) return infinitive.replace(/n$/, '');
  if (/([bdfgklmnprst])\1$/.test(stem)) stem = stem.slice(0, -1);
  // One consonant after one vowel: the vowel was long, and now that the syllable closes it is written twice.
  else if (/(?:^|[^aeiou])[aeou][bdfgklmnprstvz]$/.test(stem) && (STRESSED.test(infinitive) || !/(?:el|er|en|ig)$/.test(stem.slice(2)))) stem = stem.replace(/([aeou])(.)$/, '$1$1$2');
  return stem.replace(/v$/, 'f').replace(/z$/, 's');
}

/** The simple forms and the participle of a verb that has no prefix. */
function formsOfBare(infinitive: string): { finite: string[]; participle: string } {
  const stem = stemOf(infinitive);
  const third = stem.endsWith('t') ? stem : `${stem}t`;
  const known = irregular.get(infinitive);
  if (known) {
    return { finite: [...new Set([stem, third, known.present, infinitive, known.past, known.plural, ...(EXTRA[infinitive] ?? [])])], participle: known.participle };
  }
  // «'t kofschip»: after these sounds the past takes «t», after the others «d».
  const end = /(?:[tkfspx]|ch)en$/.test(infinitive) ? 't' : 'd';
  const past = `${stem}${end}e`;
  return {
    finite: [stem, third, infinitive, past, `${past}n`],
    participle: `ge${stem}${stem.endsWith(end) ? '' : end}`,
  };
}

/** The prefix of a verb and what is left, when what is left is still a verb. */
export function splitPrefix(infinitive: string): { prefix: string; bare: string; separable: boolean } {
  if (!irregular.has(infinitive)) {
    for (const prefix of PREFIXES) {
      const bare = infinitive.slice(prefix.length);
      if (!infinitive.startsWith(prefix) || bare.length < 4 || !/(?:en|aan)$/.test(bare)) continue;
      // These only look as if they had one.
      if (['antwoorden', 'bellen', 'openen', 'oefenen', 'ergeren', 'erven', 'geven', 'genezen'].includes(infinitive)) continue;
      return { prefix, bare, separable: SEPARABLE.includes(prefix) };
    }
  }
  return { prefix: '', bare: infinitive, separable: false };
}

/**
 * The forms of a verb as they can turn up in a sentence. A separable one gives its forms joined («aankomt»,
 * «aangekomen») in `joined`, and the ones that leave the prefix behind in `apart`.
 */
export function dutchForms(infinitive: string): { joined: string[]; apart: string[]; prefix: string } {
  const { prefix, bare, separable } = splitPrefix(infinitive);
  const { finite, participle } = formsOfBare(bare);
  if (!prefix) return { joined: [...new Set([...finite, participle])], apart: [], prefix };
  if (!separable) {
    const done = participle.replace(/^ge/, '');
    return { joined: [...new Set([...finite, done, participle].map((form) => prefix + form))], apart: [], prefix };
  }
  return { joined: [...new Set([...finite.map((form) => prefix + form), prefix + participle])], apart: finite, prefix };
}

const COMMON = `aankomen aanbieden afhalen afrekenen afspreken bellen bestellen betalen bezoeken bedanken beantwoorden gebruiken
  herhalen huren inchecken instappen uitstappen overstappen invullen meenemen opbellen opstaan oppassen terugkomen
  uitgeven vertrekken vertellen verstaan verwachten voorstellen werken wonen maken leren kosten kennen noemen
  openen oefenen antwoorden wachten luisteren praten fietsen reizen leven spelen koken halen hopen rekenen
  zetten leggen stellen passen proberen reserveren boeken parkeren duren horen voelen tonen geloven danken`;
const source = new Map<string, string>();
for (const infinitive of [...COMMON.split(/\s+/), ...irregular.keys()]) {
  for (const form of dutchForms(infinitive).joined) if (!source.has(form) || irregular.has(infinitive)) source.set(form, infinitive);
}

const SMALL: Record<string, string> = { me: 'ik', mij: 'ik', je: 'jij', jou: 'jij', hem: 'hij', ons: 'wij', we: 'wij', ze: 'zij', hen: 'zij', hun: 'zij' };

/** Base forms a Dutch word could come from, the likeliest first. */
export function dutchBaseForms(word: string): string[] {
  const lower = word.toLocaleLowerCase('nl');
  const forms: string[] = [];
  if (SMALL[lower]) forms.push(SMALL[lower]!);

  const verbs: string[] = [];
  const known = source.get(lower);
  if (known) verbs.push(known);
  // «opgebeld», «meegenomen»: the verb without the prefix, and the prefix back in front.
  for (const prefix of PREFIXES) {
    const verb = lower.startsWith(prefix) ? source.get(lower.slice(prefix.length)) : undefined;
    if (verb) verbs.push(prefix + verb);
  }

  // Plurals, diminutives and the endings of adjectives.
  const loose: string[] = [];
  for (const end of ['etje', 'tje', 'pje', 'je', 'eren', 'en', "'s", 's', 'er', 'ste', 'st', 'e', 'de', 'te', 't', 'd']) {
    if (lower.length < end.length + 2 || !lower.endsWith(end)) continue;
    const stem = lower.slice(0, -end.length);
    loose.push(stem);
    // «bomen» is the plural of «boom», «bussen» of «bus», «brieven» of «brief», «huizen» of «huis».
    if (/[^aeiou][aeou][^aeiouwj]$/.test(stem)) loose.push(stem.replace(/([aeou])(.)$/, '$1$1$2'));
    if (/([bdfgklmnprst])\1$/.test(stem)) loose.push(stem.slice(0, -1));
    if (/[vz]$/.test(stem)) loose.push(stemOf(`${stem}en`));
    if (['t', 'd', 'te', 'de'].includes(end)) loose.push(`${stem}en`);
  }
  forms.push(...verbs, lower, ...loose);
  return [...new Set(forms)].filter((form) => form && form !== word);
}
