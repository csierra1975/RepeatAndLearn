// Which parts of the guide a sentence has to do with. It is done with patterns, without any
// model: it points to what is clearly there and will miss some things.
import { matchDutch } from './grammar-match-nl.js';
import { matchGerman } from './grammar-match-de.js';
import { matchFrench } from './grammar-match-fr.js';
import { guides, idioms, irregulars, phrasals, type Target } from './grammar.js';

const PARTICIPLE = String.raw`(?:\w+ed|been|done|gone|seen|taken|given|made|known|got|gotten|had|left|told|said|found|written|eaten|thought|bought|brought|built|cut|put|lost|met|paid|read|sent|spoken|broken|chosen|driven|fallen|forgotten|kept|held|heard|sold|taught|won|worn|felt|slept|stood|understood|become|come|run|begun)`;
const BE = String.raw`(?:am|is|are|was|were|be|been|being|'m|'re|'s)`;
const HAVE = String.raw`(?:have|has|had|'ve)`;
const ADV = String.raw`(?:(?:not|never|ever|just|already|also|always|still)\s+)?`;
const re = (source: string) => new RegExp(String.raw`(?<![\w'])(?:${source})(?![\w'])`, 'i');
const after = (first: string, then: string) => re(String.raw`(?:${first})(?:n't)?\s+${ADV}(?:${then})`);

/** From the most particular to the most general, which is also the order they are shown in. */
const RULES: [topic: string, pattern: RegExp][] = [
  ['cond-tercero', re(String.raw`if\b[^.?!]*\b(?:had|hadn't)\s+${ADV}${PARTICIPLE}\b[^.?!]*\b(?:would|could|might)(?:n't)?\s+(?:not\s+)?have|(?:would|could|might)(?:n't)?\s+(?:not\s+)?have\b[^.?!]*\bif\b[^.?!]*\b(?:had|hadn't)`)],
  ['condicional-invertido', re(String.raw`^(?:had|should|were)\s+(?:i|you|he|she|it|we|they)\b[^?]*,[^?]*|but for`)],
  ['cond-primero', re(String.raw`if\b[^.?!]*\b(?:will|won't|'ll)|(?:will|won't|'ll)\b[^.?!]*\bif`)],
  ['cond-segundo', re(String.raw`if\b[^.?!]*\b(?:were|had|did|could|\w+ed)\b[^.?!]*\b(?:would(?!(?:n't)? have)|'d)`)],
  ['modales-pasado', after('must|might|may|could|should|would|can\'t|couldn|shouldn|needn', String.raw`have\s+${PARTICIPLE}`)],
  ['wish', re(String.raw`(?:i|he|she|we|they) wish(?:es)?|if only`)],
  ['unreal-past', re(String.raw`it's (?:about |high )?time (?:i|you|he|she|we|they)|(?:'d|would) rather|as (?:if|though)`)],
  ['inversion', re(String.raw`^(?:never|rarely|seldom|not only|no sooner|hardly|only then)\s+(?:have|has|had|did|do|does|was|were|will|can|could)`)],
  ['enfasis', re(String.raw`it (?:is|was|'s) \w+ (?:who|that)|what (?:i|you|we|they) (?:need|want|like)s?\b[^?]*\b(?:is|was)`)],
  ['futuro-avanzado', after("will|'ll|won't", String.raw`(?:be\s+\w+ing|have\s+${PARTICIPLE})`)],
  ['perfect-continuous', after(HAVE, String.raw`been\s+\w+ing`)],
  ['causativo', re(String.raw`(?:have|has|had|get|gets|got|getting|having)\s+(?:my|your|his|her|our|their|the)\s+\w+\s+(?:\w+ed|cut|done|made|taken)`)],
  ['pasiva', after(BE, String.raw`${PARTICIPLE}(?:\s+by)?`)],
  ['used-to', re(String.raw`used to`)],
  ['going-to', re(String.raw`(?:am|is|are|was|were|'m|'re|'s)(?:n't)?\s+(?:not\s+)?going to|gonna`)],
  ['past-perfect', re(String.raw`(?:had|hadn't)\s+${ADV}${PARTICIPLE}`)],
  ['present-perfect', re(String.raw`(?<!(?:would|could|might|must|should|may|will|'ll|'d|n't)\s(?:not\s)?)(?:have|has|haven't|hasn't|'ve)\s+${ADV}(?!got\b)${PARTICIPLE}`)],
  ['past-continuous', after('was|were|wasn|weren', String.raw`(?!going to)\w{2,}ing`)],
  ['present-continuous', after("am|is|are|'m|'re|isn|aren", String.raw`(?!going to|thing\b|nothing\b|something\b|interesting\b|boring\b|amazing\b|morning\b|evening\b)\w{2,}ing`)],
  ['have-got', re(String.raw`(?:have|has|'ve|'s|haven't|hasn't)\s+got`)],
  ['there-is', re(String.raw`there(?:'s| is| are| was| were| will be|'re|'ll be)`)],
  ['question-tags', re(String.raw`,\s*(?:is|are|was|were|do|does|did|have|has|can|could|will|would|should)(?:n't)?\s+(?:i|you|he|she|it|we|they|there)\s*\?`)],
  ['can-could', re(String.raw`can|can't|cannot|could|couldn't`)],
  ['must-have-to', re(String.raw`must|mustn't|(?:have|has|had) to`)],
  ['should', re(String.raw`should(?!(?:n't)?(?: not)? have)|shouldn't(?! have)`)],
  ['may-might', re(String.raw`may|might(?! have)`)],
  ['will', re(String.raw`(?:will|won't|'ll)(?!\s+(?:be \w+ing|have \w+))`)],
  ['wh', re(String.raw`^(?:what|where|when|why|who|how|which|whose)\b[^.!]*\?`)],
  ['yes-no', re(String.raw`^(?:is|are|am|was|were|do|does|did|have|has|can|could|will|would|shall|should|may)\b[^.!]*\?`)],
  ['comparativos', re(String.raw`(?:more|less)\s+\w+\s+than|\w{3,}er than|as \w+ as`)],
  ['superlativos', re(String.raw`the (?:most|least) \w+|the (?:best|worst|biggest|oldest|tallest|smallest)`)],
  ['too-enough', re(String.raw`too \w+ to|\w+ enough to`)],
];
const MAX_TOPICS = 5;

/** A verb and its usual forms: give, gives, gave, given, giving. */
function forms(verb: string): string {
  const all = new Set([verb, `${verb}s`, `${verb}es`, `${verb}ed`, `${verb}d`, `${verb}ing`]);
  if (verb.endsWith('e')) all.add(`${verb.slice(0, -1)}ing`);
  if (verb.endsWith('y')) for (const end of ['ies', 'ied']) all.add(verb.slice(0, -1) + end);
  if (/[aeiou][bdglmnprt]$/.test(verb)) for (const end of ['ed', 'ing']) all.add(verb + verb.at(-1) + end);
  const irregular = irregulars.find((other) => other.base === verb);
  if (irregular) for (const form of `${irregular.past} / ${irregular.participle}`.split(' / ')) all.add(form);
  if (verb === 'be') for (const form of ['am', 'is', 'are', 'was', 'were', "'m", "'s", "'re"]) all.add(form);
  return `(?:${[...all].join('|')})`;
}

const phrasalPatterns = phrasals.map((phrasal) => {
  const [verb = '', ...particles] = phrasal.text.split(' ');
  // Only separable ones allow something in the middle: "turn the light off".
  const gap = phrasal.type === 'separable' ? String.raw`(?:\s+(?!to\b)[\w']+){0,3}?` : '';
  return { phrasal, pattern: re(String.raw`${forms(verb)}${gap}\s+${particles.join(String.raw`\s+`)}`) };
});

const idiomPatterns = idioms.map((idiom) => {
  const words = idiom.text
    .toLowerCase()
    .replace(/,/g, '')
    // "He's fed up with it": the verb to be takes too many shapes to ask for it.
    .replace(/^(?:it's|it|be) /, '')
    .split(' ')
    .map((word, i) => {
      if (/^(?:someone's|your|my)$/.test(word)) return String.raw`(?:my|your|his|her|our|their|\w+'s)`;
      if (word === 'yourself') return String.raw`(?:myself|yourself|himself|herself|ourselves|themselves)`;
      if (word === 'someone') return String.raw`[\w']+`;
      return i === 0 && !['a', 'the', 'in', 'on', 'once', 'so', 'no', 'for', 'fed', 'over', 'out', 'by', 'as', 'under', 'through', 'when', 'every', 'better'].includes(word) ? forms(word) : word;
    });
  // "take it with a pinch of salt": what goes in the place of "it" can be longer.
  const pattern = words.join(String.raw`,?\s+`).replace(String.raw`,?\s+it,?\s+with`, String.raw`(?:\s+[\w']+){1,3}?\s+with`);
  return { idiom, pattern: re(pattern) };
});

export function matchText(text: string, lang: Target = 'en') {
  if (lang === 'fr') return matchFrench(text);
  if (lang === 'de') return matchGerman(text);
  if (lang === 'nl') return matchDutch(text);
  const clean = text.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  const found = RULES.filter(([, pattern]) => pattern.test(clean)).map(([id]) => id);
  return {
    topics: found.slice(0, MAX_TOPICS).map((id) => {
      const { title, level } = guides.en.topics.get(id)!;
      return { id, title, level };
    }),
    expressions: [
      ...phrasalPatterns
        .filter(({ pattern }) => pattern.test(clean))
        .map(({ phrasal }) => ({ key: `phrasal:${phrasal.id}`, text: phrasal.text, meaning: phrasal.meaning })),
      ...idiomPatterns
        .filter(({ pattern }) => pattern.test(clean))
        .map(({ idiom }) => ({ key: `idiom:${idiom.id}`, text: idiom.text, meaning: idiom.meaning })),
    ],
  };
}
