// Which parts of the Dutch guide a sentence has to do with, with patterns, like the English one.
import { dutchForms } from './dutch.js';
import { dutchExpressions, dutchPrepositionVerbs, guides } from './grammar.js';

/** Whole words only. */
const re = (source: string, flags = 'iu') => new RegExp(String.raw`(?<![\p{L}])(?:${source})(?![\p{L}])`, flags);
const W = String.raw`\p{L}+`;
/** A past participle: «gemaakt», «aangekomen», «besteld», «gereserveerd». */
const DONE = String.raw`(?:(?:aan|af|bij|door|in|mee|na|om|op|over|terug|toe|uit|voor|weg)?ge\p{L}{2,}(?:t|d|en|aan)|(?:be|ver|her|ont|er)\p{L}{2,}(?:t|d|en))`;
const HAVE = '(?:heb|hebt|heeft|hebben)';
const BE = '(?:ben|bent|is|zijn)';
const HAD = '(?:had|hadden|was|waren)';
const WOULD = '(?:zou|zouden)';
const BECOME = '(?:word|wordt|worden)';
const GO = '(?:ga|gaat|gaan)';
const WILL = '(?:zal|zult|zullen)';
/** The rest of the same clause. */
const ON = String.raw`[^.?!,;]*`;
const END = String.raw`(?=\s*[.,!?]|$)`;

/** From the most particular to the most general, which is also the order they are shown in. */
const RULES: [topic: string, pattern: RegExp][] = [
  ['nl-si-pasado', re(String.raw`als${ON}\s(?:had|hadden|was|waren)${ON}|(?:had|hadden|was|waren)${ON}${DONE}[^.?!]*,\s*dan`)],
  ['nl-si-irreal', re(String.raw`als${ON}\s(?:zou|zouden|was|had|kon)|${WOULD}${ON}\sals`)],
  ['nl-cortesia', re(String.raw`(?:zou|kunt|kun|wilt|wil) (?:u|je) (?:mij|me|misschien)|mag ik|ik zou graag|zou ik`)],
  ['nl-om-te', re(String.raw`om\s[^.?!]*te\s${W}`)],
  ['nl-doble-conector', re(String.raw`niet alleen[^.?!]*maar ook|zowel[^.?!]*als|noch[^.?!]*noch|hoe ${W}[^.?!]*hoe|óf[^.?!]*óf|of[^.?!,]*of`)],
  ['nl-concesivas', re(String.raw`hoewel|ondanks|ofschoon`)],
  ['nl-preguntas-indirectas', re(String.raw`(?:weet u|weet je|weet niet|zeggen|vraag)[^.?!]*\s(?:of|waar|wanneer|hoe|waarom|wie|wat)`)],
  ['nl-temporales', re(String.raw`(?:voordat|nadat|terwijl|totdat|zodra|sinds)\s|^toen\s|, toen\s`)],
  ['nl-si-presente', re(String.raw`als(?=\s(?:ik|je|jij|u|hij|ze|zij|we|wij|het|er|de)\s)`)],
  ['nl-dat', re(String.raw`(?:denk|hoop|weet|zegt|vind|geloof|jammer)${ON}\sdat`)],
  ['nl-omdat-want', re(String.raw`omdat|want|daarom|doordat`)],
  ['nl-pasiva', re(String.raw`${BECOME}${ON}\s${DONE}|(?:werd|werden)${ON}\s?${DONE}`)],
  ['nl-condicional', re(String.raw`${WOULD}`)],
  ['nl-pluscuamperfecto', re(String.raw`${HAD}${ON}\s${DONE}${END}`)],
  ['nl-perfecto-zijn', re(String.raw`${BE}${ON}\s(?:(?:aan|af|in|op|uit|terug|over|weg)?ge(?:gaan|komen|weest|worden|vallen|bleven|vlogen|reden|lopen|stapt|stegen|storven)|aan\p{L}*ge\p{L}+)`)],
  ['nl-perfecto-hebben', re(String.raw`${HAVE}${ON}\s${DONE}${END}`)],
  ['nl-futuro', re(String.raw`(?:${GO}|${WILL})${ON}\s${W}(?:en|aan|ien)${END}`)],
  ['nl-gerundio', re(String.raw`aan het ${W}`)],
  ['nl-er-hay', re(String.raw`er (?:is|zijn|was|waren|staat|staan|ligt|liggen)|(?:is|zijn|was) er`)],
  ['nl-laten', re(String.raw`laat|laten|liet|lieten`)],
  ['nl-gustar', re(String.raw`graag|liever|leuk|lekker|houd? van|hou van`)],
  ['nl-mogen', re(String.raw`mag|mogen|mocht`)],
  ['nl-moeten', re(String.raw`moet|moeten|moest|moesten|hoef|hoeft|hoeven`)],
  ['nl-willen', re(String.raw`wil|wilt|willen|wilde|wilden`)],
  ['nl-kunnen', re(String.raw`kan|kunt|kun|kunnen|kon|konden`)],
  ['nl-superlativo', re(String.raw`het ${W}st|(?:de|het) (?:beste|dichtstbijzijnde|volgende|meeste|laatste|${W}ste)`)],
  ['nl-comparativo', re(String.raw`(?:meer|beter|liever|minder|${W}er) dan|net zo ${W} als|even ${W} als|iets ${W}ers`)],
  ['nl-relativos', re(String.raw`, (?:die|dat|wie|waar)\s[^.?!]*|(?:de|het|een) ${W},? die`)],
  ['nl-conectores-avanzados', re(String.raw`bovendien|toch|echter|daarentegen|dus|trouwens`)],
  ['nl-conectores', re(String.raw`maar|of|en`)],
  ['nl-reflexivos', re(String.raw`zich|(?:ik|we|wij) ${W} (?:me|ons)`)],
  ['nl-imperativo', re(String.raw`^(?:kom|wacht|neem|geef|zeg|kijk|laat|help|ga|doe|bel|let)(?=[\s,!])|^${W} u maar`)],
  ['nl-negacion-otros', re(String.raw`nooit|niets|niks|niemand|niet meer|nog niet|nergens`)],
  ['nl-negacion-geen', re(String.raw`geen`)],
  ['nl-negacion-niet', re(String.raw`niet`)],
  ['nl-preguntas-preposicion', re(String.raw`(?:waarop|waarmee|waarvan|waarvoor|waarover|waaraan|(?:met|op|van|voor|aan) wie|waar${ON}\s(?:op|mee|van|voor|over|aan|heen|vandaan))[^.!]*\?`)],
  ['nl-preguntas-w', re(String.raw`^(?:wie|wat|waar|wanneer|hoe|waarom|welke|welk|hoeveel)\s[^.!]*\?`)],
  ['nl-preguntas-si-no', re(String.raw`^(?:is|zijn|ben|bent|heb|hebt|heeft|hebben|kan|kunt|kun|mag|wil|wilt|moet|komt|kom|gaat|ga|zit|spreekt|spreek|zullen|zal|staat)\s[^.!]*\?`)],
  ['nl-preposiciones-tiempo', re(String.raw`om (?:${W} uur)|op (?:maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)|in (?:januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|de zomer|de winter)|sinds ${W}|over ${W} (?:minuten|uur|dagen|weken)|geleden`)],
  ['nl-numeros-hora', re(String.raw`hoe laat|uur|half ${W}|kwart (?:over|voor)`)],
  ['nl-separables', re(String.raw`(?:aan|af|in|mee|op|uit|terug)(?=\s*[.!?]|$)`)],
  ['nl-er-cantidad', re(String.raw`er ${ON}(?:twee|drie|vier|vijf|veel|een)${END}`)],
  ['nl-prep-lugar', re(String.raw`naar (?:huis|\p{Lu}\p{L}+)|thuis|naar (?:de|het)|bij (?:de|het)`)],
  ['nl-diminutivo', re(String.raw`${W}(?:tje|pje|etje|kje)s?`)],
  ['nl-demostrativos', re(String.raw`deze|dit|die|dat`)],
  ['nl-posesivos', re(String.raw`mijn|jouw|uw|onze|hun|haar|zijn (?=\p{Ll}+[.,?!])`)],
];
const MAX_TOPICS = 5;

const REFLEXIVE = '(?:me|je|zich|ons)';
const alternatives = (forms: string[]) => `(?:${forms.join('|')})`;
/** Where the words of a sentence can be, between two parts of an expression. */
const GAP = String.raw`(?:\s+[^\s.?!;]+){0,5}?`;

/**
 * A verb with what goes with it, in either order: «ik wacht op de bus», «op de bus wachten». A separable verb
 * may also leave its prefix at the end of the clause.
 */
function verbWith(infinitive: string, rest: string): string {
  const { joined, apart, prefix } = dutchForms(infinitive);
  // «je kunt», but «kun je».
  const verb = alternatives([...joined, ...(infinitive === 'kunnen' ? ['kun'] : [])]);
  const order = [String.raw`${verb}${GAP}\s+${rest}`, String.raw`${rest}${GAP}\s+${verb}`];
  // «om de knoop door te hakken»
  if (prefix && apart.length) {
    order.push(String.raw`${alternatives(apart)}${GAP}\s+${rest}${GAP}\s+${prefix}`);
    // «ze nemen deel aan de cursus»
    order.push(String.raw`${alternatives(apart)}${GAP}\s+${prefix}${GAP}\s+${rest}`);
    order.push(String.raw`${rest}${GAP}\s+${prefix}\s+te\s+${infinitive.slice(prefix.length)}`);
  }
  return order.join('|');
}

const verbPatterns = dutchPrepositionVerbs.map((verb) => {
  const words = verb.text.split(' ');
  const reflexive = words[0] === 'zich';
  if (reflexive) words.shift();
  const preposition = words.pop()!;
  // «wacht erop», «daar denk ik aan», «waarop»
  const prepositions = `(?:${preposition}|(?:er|daar|hier|waar)${preposition === 'met' ? 'mee' : preposition})`;
  // «bang zijn voor», «zin hebben in», «zich zorgen maken over»: the verb is the last word before the preposition.
  const infinitive = words.pop()!;
  const extra = words.join(' ');
  const rest = extra ? String.raw`(?:${extra}${GAP}\s+)?${prepositions}` : prepositions;
  const needed = [...(extra ? [re(extra)] : []), ...(reflexive ? [re(REFLEXIVE)] : []), re(verbWith(infinitive, rest))];
  return { verb, needed };
});

const expressionPatterns = dutchExpressions.map((expression) => {
  const words = expression.text.split(' ');
  const last = words.at(-1)!;
  // A verb at the end of the expression moves to the front in a sentence: «hij hakt de knoop door».
  const verbal = words.length > 1 && /^\p{Ll}+(?:en|aan|ijn)$/u.test(last) && !['ziens', 'elfendertigst', 'genoeg'].includes(last);
  const whole = words.join(String.raw`[,!]?\s+`);
  // «last hebben van»: the verb is before the preposition.
  if (words.at(-2) === 'hebben') {
    return { expression, pattern: re(String.raw`(?:${verbWith('hebben', words.slice(0, -2).join(' '))})${GAP}\s+${last}`) };
  }
  if (!verbal) return { expression, pattern: re(whole) };
  const rest = words.slice(0, -1).filter((word) => !['iets', 'iemand', 'ergens'].includes(word)).join(GAP + String.raw`\s+`);
  return { expression, pattern: re(`${whole}|${verbWith(last, rest)}`) };
});

export function matchDutch(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const found = RULES.filter(([, pattern]) => pattern.test(clean)).map(([id]) => id);
  return {
    topics: found.slice(0, MAX_TOPICS).map((id) => {
      const { title, level } = guides.nl.topics.get(id)!;
      return { id, title, level };
    }),
    expressions: [
      ...verbPatterns
        .filter(({ needed }) => needed.every((pattern) => pattern.test(clean)))
        .map(({ verb }) => ({ key: `werkwoord:${verb.id}`, text: verb.text, meaning: verb.meaning })),
      ...expressionPatterns
        .filter(({ pattern }) => pattern.test(clean))
        .map(({ expression }) => ({ key: `uitdrukking:${expression.id}`, text: expression.text, meaning: expression.meaning })),
    ],
  };
}
