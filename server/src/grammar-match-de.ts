// Which parts of the German guide a sentence has to do with, with patterns, like the English one.
import { germanForms } from './german.js';
import { germanExpressions, germanPrepositionVerbs, guides } from './grammar.js';

/** Whole words only. */
const re = (source: string, flags = 'iu') => new RegExp(String.raw`(?<![\p{L}])(?:${source})(?![\p{L}])`, flags);
const W = String.raw`\p{L}+`;
/** A past participle: «gemacht», «angekommen», «besucht», «studiert». */
const DONE = String.raw`(?:(?:ab|an|auf|aus|ein|mit|nach|vor|zu|zurück|um|teil|weg)?ge\p{L}{2,}(?:t|en)|(?:be|ver|er|emp|ent|zer)\p{L}{3,}(?:t|en)|\p{L}{3,}iert)`;
const HAVE = '(?:habe|hast|hat|haben|habt)';
const BE = '(?:bin|bist|ist|sind|seid)';
const HAD = '(?:hatte|hattest|hatten|hattet|war|warst|waren|wart)';
const WOULD = '(?:würde|würdest|würden|würdet|hätte|hättest|hätten|hättet|wäre|wärst|wären|wärt|könnte|könntest|könnten|könntet)';
const BECOME = '(?:werde|wirst|wird|werden|werdet)';
/** The rest of the same clause. */
const ON = String.raw`[^.?!,;]*`;

/** From the most particular to the most general, which is also the order they are shown in. */
const RULES: [topic: string, pattern: RegExp][] = [
  ['de-si-pasado', re(String.raw`(?:hätte|hättest|hätten|wäre|wärst|wären)${ON}\s(?:${DONE})`)],
  ['de-si-irreal', re(String.raw`wenn${ON}\s${WOULD}`)],
  ['de-deseos', re(String.raw`(?:doch nur|nur doch|bloß|ich wünschte)`)],
  ['de-cortesia', re(String.raw`(?:könnten|würden|hätten) sie|ich hätte gern`)],
  ['de-doble-conector', re(String.raw`je ${W}er[^.?!]*desto|entweder[^.?!]*oder|sowohl[^.?!]*als|weder[^.?!]*noch|nicht nur[^.?!]*sondern`)],
  ['de-damit', re(String.raw`, damit`)],
  ['de-um-zu', re(String.raw`(?:um|ohne|anstatt|statt)\s[^.?!]*\szu\s${W}n|(?:um|ohne)\s[^.?!]*\p{L}+zu\p{L}+n`)],
  ['de-concesivas', re(String.raw`obwohl|trotz`)],
  ['de-preguntas-indirectas', re(String.raw`(?:wissen sie|weißt du|weiß nicht|sagen,?|frage|fragt)[^.?!]*,?\s(?:ob|wo|wann|wie|warum|wer|was)`)],
  ['de-temporales', re(String.raw`(?:bevor|nachdem|während)\s|^als\s|, als\s`)],
  ['de-si-presente', re(String.raw`wenn`)],
  ['de-dass', re(String.raw`dass`)],
  ['de-weil-denn', re(String.raw`weil|denn(?=\s(?:er|sie|es|ich|wir|du)\s)|deshalb`)],
  ['de-pasiva', re(String.raw`(?:wurde|wurden|worden)${ON}\s?${DONE}|${BECOME}\s[^.?!,]*(?:ge\p{L}+(?:t|en)|repariert)`)],
  ['de-futuro-perfecto', re(String.raw`${BECOME}${ON}\s${DONE}\s(?:haben|sein)`)],
  ['de-pluscuamperfecto', re(String.raw`(?:hatte|hatten|war|waren)${ON}\s${DONE}(?=\s*[.,!?]|$)`)],
  ['de-perfecto-sein', re(String.raw`${BE}${ON}\s(?:(?:an|auf|aus|ein|mit|zurück|um|weg)?ge(?:gangen|fahren|flogen|kommen|laufen|blieben|wesen|worden|fallen|stiegen)|(?:an|auf|ein)ge\p{L}+(?:t|en))`)],
  ['de-perfecto-haben', re(String.raw`${HAVE}${ON}\s${DONE}(?=\s*[.,!?]|$)`)],
  ['de-zu-infinitivo', re(String.raw`(?:zu\s${W}n|\p{L}+zu\p{L}+en)(?=\s*[.,!?]|$)`)],
  ['de-es-gibt', re(String.raw`(?:es gibt|gibt es|es gab)`)],
  ['de-lassen', re(String.raw`(?:lass|lasse|lässt|lassen|ließ)`)],
  ['de-gustar', re(String.raw`gern|gerne|lieber|gefällt|gefallen|mag|magst|mögen`)],
  ['de-moechten', re(String.raw`möchte|möchtest|möchten|möchtet`)],
  ['de-duerfen', re(String.raw`darf|darfst|dürfen|dürft|durfte`)],
  ['de-muessen', re(String.raw`muss|musst|müssen|müsst|musste|mussten`)],
  ['de-sollen', re(String.raw`soll|sollst|sollen|sollt|solltest|sollte`)],
  ['de-wollen', re(String.raw`will|willst|wollen|wollt|wollte|wollten`)],
  ['de-koennen', re(String.raw`kann|kannst|können|könnt|konnte|konnten|könnten|könntest`)],
  ['de-futuro', re(String.raw`${BECOME}${ON}\s${W}n(?=\s*[.!?]|$)`)],
  ['de-superlativo', re(String.raw`am ${W}sten|(?:der|die|das) (?:beste|nächste|größte|meiste|letzte)`)],
  ['de-comparativo', re(String.raw`(?:mehr|besser|lieber|weniger|${W}er) als|so ${W} wie|etwas ${W}eres`)],
  ['de-relativos', re(String.raw`, (?:der|die|das|den|dem|deren|dessen|denen)\s[^.?!]*`)],
  ['de-conectores-avanzados', re(String.raw`außerdem|trotzdem|dagegen|jedoch|daher`)],
  ['de-conectores', re(String.raw`aber|sondern|oder`)],
  ['de-reflexivos', re(String.raw`sich|(?:ich|wir) ${W} (?:mich|uns)|setzen sie sich`)],
  ['de-imperativo', re(String.raw`^\p{L}+en sie(?![^.!]*\?)|^(?:komm|warte|nimm|gib|sag|schau|lass|zeig|hilf)(?=[\s,!])`)],
  ['de-negacion-otros', re(String.raw`nie|nichts|niemand|nicht mehr|noch nicht`)],
  ['de-negacion-kein', re(String.raw`kein|keine|keinen|keinem|keiner`)],
  ['de-negacion-nicht', re(String.raw`nicht`)],
  ['de-preguntas-preposicion', re(String.raw`(?:worauf|womit|wovon|woran|wofür|worüber|(?:mit|auf|von|für|an) (?:wem|wen))[^.!]*\?`)],
  ['de-preguntas-w', re(String.raw`^(?:wer|wen|wem|was|wo|wohin|woher|wann|wie|warum)\s[^.!]*\?`)],
  ['de-preguntas-si-no', re(String.raw`^(?:ist|sind|bist|seid|habe|hast|hat|haben|gibt|kommt|kommst|kommen|kann|kannst|können|darf|möchten|möchtest|brauchen|brauchst|geht)\s[^.!]*\?`)],
  ['de-preposiciones-tiempo', re(String.raw`(?:um) (?:${W} uhr)|am (?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|abend|morgen|nachmittag)|im (?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|sommer|winter|herbst|frühling)|seit ${W}`)],
  ['de-numeros-hora', re(String.raw`wie spät|uhr|halb ${W}|viertel (?:nach|vor)`)],
  ['de-separables', re(String.raw`(?:ab|an|auf|aus|ein|mit|vor|zurück|um)(?=\s*[.!?]|$)`)],
  ['de-prep-lugar', re(String.raw`nach (?:hause|\p{Lu}\p{L}+)|zu hause|zum|zur|beim`)],
  ['de-prep-doble', re(String.raw`(?:an|auf|hinter|in|neben|über|unter|vor|zwischen) (?:den|dem|der|die|das)|ins|im|ans`)],
  ['de-prep-acusativo', re(String.raw`durch|für|gegen|ohne`)],
  ['de-prep-dativo', re(String.raw`aus|bei|mit|von|seit`)],
  ['de-verbos-dativo', re(String.raw`(?:helfen|hilfst|hilft|helfe|danke|dankt|passt|schmeckt|gehört|folgen|gratuliere)\s(?:sie\s)?(?:mir|dir|ihm|ihr|uns|euch|ihnen)`)],
  ['de-dativo', re(String.raw`mir|dir|ihm|ihnen|dem|einem|meinem|meiner`)],
  ['de-acusativo', re(String.raw`den|einen|mich|dich|ihn|meinen`)],
];
const MAX_TOPICS = 5;

const REFLEXIVE = '(?:mich|dich|sich|uns|euch|mir|dir)';
const alternatives = (forms: string[]) => `(?:${forms.join('|')})`;
/** Where the words of a sentence can be, between two parts of an expression. */
const GAP = String.raw`(?:\s+[^\s.?!;]+){0,5}?`;

/**
 * A verb with what goes with it, in either order: «ich warte auf den Bus», «auf den ich warte». A separable
 * verb may also leave its prefix at the end of the clause.
 */
function verbWith(infinitive: string, rest: string): string {
  const { joined, apart, prefix } = germanForms(infinitive);
  const verb = alternatives(joined);
  const order = [
    String.raw`${verb}${GAP}\s+${rest}`,
    String.raw`${rest}${GAP}\s+${verb}`,
  ];
  if (prefix && apart.length) order.push(String.raw`${alternatives(apart)}${GAP}\s+${rest}${GAP}\s+${prefix}`);
  return order.join('|');
}

const CONTRACTED: Record<string, string> = {
  an: '(?:an|am|ans)', in: '(?:in|im|ins)', zu: '(?:zu|zum|zur)', von: '(?:von|vom)', bei: '(?:bei|beim)', auf: '(?:auf|aufs)',
  über: '(?:über|übers|darüber|worüber)', für: '(?:für|fürs|dafür|wofür)', mit: '(?:mit|damit|womit)', um: '(?:um|ums|darum|worum)',
};

const verbPatterns = germanPrepositionVerbs.map((verb) => {
  const words = verb.text.split(' ');
  const reflexive = words[0] === 'sich';
  if (reflexive) words.shift();
  const preposition = words.pop()!;
  const prepositions = CONTRACTED[preposition] ?? `(?:${preposition}|da(?:r)?${preposition}|wo(?:r)?${preposition})`;
  // «es geht um», «Angst haben vor», «zufrieden sein mit»: the verb is the last word before the preposition.
  if (words[0] === 'es') words.shift();
  const infinitive = words.pop()!;
  const extra = words.join(' ');
  const rest = extra ? String.raw`(?:${extra}${GAP}\s+)?${prepositions}` : prepositions;
  const body = verbWith(infinitive, rest);
  // What else the sentence must have, wherever it is.
  const needed = [...(extra ? [re(extra)] : []), ...(reflexive ? [re(REFLEXIVE)] : []), re(body)];
  return { verb, needed };
});

const expressionPatterns = germanExpressions.map((expression) => {
  const words = expression.text.replace(/^(?:sich|jemandem|jemanden) /, '').split(' ');
  const last = words.at(-1)!;
  // A verb at the end of the expression moves to the front in a sentence: «ich drücke dir die Daumen».
  const verbal = words.length > 1 && /^\p{Ll}+(?:en|ln)$/u.test(last) && !['ganzen', 'jeden', 'keinen'].includes(last);
  if (!verbal) return { expression, pattern: re(words.join(String.raw`[,!]?\s+`)) };
  const rest = words.slice(0, -1).join(GAP + String.raw`\s+`);
  return { expression, pattern: re(verbWith(last, rest)) };
});

export function matchGerman(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const found = RULES.filter(([, pattern]) => pattern.test(clean)).map(([id]) => id);
  return {
    topics: found.slice(0, MAX_TOPICS).map((id) => {
      const { title, level } = guides.de.topics.get(id)!;
      return { id, title, level };
    }),
    expressions: [
      ...verbPatterns
        .filter(({ needed }) => needed.every((pattern) => pattern.test(clean)))
        .map(({ verb }) => ({ key: `verb:${verb.id}`, text: verb.text, meaning: verb.meaning })),
      ...expressionPatterns
        .filter(({ pattern }) => pattern.test(clean))
        .map(({ expression }) => ({ key: `redewendung:${expression.id}`, text: expression.text, meaning: expression.meaning })),
    ],
  };
}
