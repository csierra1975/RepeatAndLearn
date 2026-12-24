// Which parts of the French guide a sentence has to do with, with patterns, like the English one.
import { verbForms } from './french.js';
import { frenchExpressions, guides, prepositionVerbs } from './grammar.js';

/** Whole words only; a pattern may also end in a space or an apostrophe. */
const re = (source: string) => new RegExp(String.raw`(?<![\p{L}])(?:${source})(?!(?<=\p{L})\p{L})`, 'iu');
const W = String.raw`\p{L}+`;
const INF = String.raw`(?!(?:votre|notre|autre|encore|quatre|libre|chambre|centre|entre|contre|hier|hiver|cher|premier|dernier|papier|soir|noir|mer|avenir|plaisir|titre)(?!\p{L}))\p{L}+(?:er|ir|re|oir)`;
const MOVED = '(?:all|arriv|entr|mont|rest|tomb|retourn|pass|rentr|n)é(?:e?s?)|(?:venu|devenu|revenu|descendu|parti|sorti)(?:e?s?)|mort(?:e?s?)';
const DONE = String.raw`(?:\p{L}*é(?:e?s?)|(?:eu|fait|dit|pris|appris|compris|mis|promis|vu|bu|lu|pu|su|voulu|dû|cru|reçu|connu|vécu|tenu|couru|écrit|ouvert|offert|découvert|conduit|perdu|vendu|rendu|attendu|entendu|répondu|fini|choisi|dormi|servi|senti|suivi|réussi|vomi|tordu|plu(?!s)|venu|devenu|descendu|parti|sorti|mort|éteint)(?:e?s?))`;
const HAVE = '(?:ai|as|a|avons|avez|ont)';
const BE = '(?:suis|es|est|sommes|êtes|sont)';
const ADV = String.raw`(?:(?:pas|déjà|bien|jamais|encore|toujours|rien|plus|beaucoup|trop|mal|tout)\s+)*`;
const HAD = '(?:avais|avait|avions|aviez|avaient)';
const WAS = '(?:étais|était|étions|étiez|étaient)';
const STEM = String.raw`(?:ser|aur|ir|fer|viendr|tiendr|pourr|voudr|devr|verr|enverr|saur|faudr|\p{L}{2,}er|\p{L}+[dt]r)`;
const WOULD = String.raw`(?:${STEM}|\p{L}{2,}ir)(?:ais|ait|ions|iez|aient)`;
const WILL = String.raw`(?:${STEM}(?:ai|as|a|ons|ez|ont)|\p{L}{2,}ir(?:ai|as|a|ont))`;
/** Words that end like an imperfect without being one. */
const NOT_PAST = '(?:jamais|mais|forfait|reconnais|français|anglais|portugais|irlandais|japonais|sais|connais|fais|vais|fait|satisfait|refait|parfait|lait|plait|trait|extrait|portrait|souhait|frais|désormais|mauvais|palais|relais|ait|aient|soient|paraissait)';
const PAST = String.raw`(?!${NOT_PAST}(?!\p{L}))(?!${WOULD}(?!\p{L}))\p{L}{2,}(?:ais|ait|aient)`;
const SUBJECT = '(?:je|tu|il|elle|on|nous|vous|ils|elles)';
const PRON = String.raw`(?:(?:me|te|se|le|la|les|lui|leur|nous|vous|y|en)\s+|[mtsl]'(?:en\s+|y\s+)?)*`;
const IF = String.raw`(?:si\s+(?=\p{L})|s'(?=ils?\s)(?!il (?:te|vous) pla))`;

/** From the most particular to the most general, which is also the order they are shown in. */
const RULES: [topic: string, pattern: RegExp][] = [
  ['fr-si-passe', re(String.raw`${IF}[^.?!]*(?:${HAD}|${WAS})\s+${ADV}${DONE}|(?:aur|ser)(?:ais|ait|ions|iez|aient)\s+${ADV}${DONE}`)],
  ['fr-si-imparfait', re(String.raw`${IF}[^.?!]*${PAST}[^.?!]*\s${PRON}${WOULD}|${WOULD}[^.?!]*\s${IF}[^.?!]*${PAST}`)],
  ['fr-futur-anterieur', re(String.raw`(?:aur|ser)(?:ai|as|a|ons|ez|ont)\s+${ADV}${DONE}`)],
  ['fr-plus-que-parfait', re(String.raw`${HAD}\s+${ADV}${DONE}|${WAS}\s+${ADV}(?:${MOVED})`)],
  ['fr-concession', re(String.raw`bien qu(?:e\s|')|même s(?:i\s|')|malgré|(?:ai|as|a|avons|avez|ont) beau|alors que|tandis que|en revanche`)],
  ['fr-si-present', re(String.raw`${IF}${SUBJECT}\s`)],
  ['fr-relatifs-composes', re(String.raw`(?:avec|pour|sur|dans|par|sans|chez)\s+(?:laquelle|lequel|lesquels|lesquelles)|auquel|auxquel(?:le)?s|duquel|desquel(?:le)?s`)],
  ['fr-mise-en-relief', re(String.raw`c'est\s+(?:moi|toi|lui|elle|nous|vous|eux|ici|là|à ${W})\s+qu(?:i|e\s|')|ce qu(?:i|e|')[^.?!]*,\s*c'est`)],
  ['fr-subjonctif', re(String.raw`(?:il (?:faut|faudrait|fallait)|(?:veux|veut|voulez|voulons|voudrais|voulais|aimerais)|pour|avant|sans|jusqu'à ce|possible|contente?s?|triste|peur|dommage) qu(?:e\s|')`)],
  ['fr-subjonctif-emplois', re(String.raw`(?:espère|espérons|crois pas|pense pas) qu(?:e\s|')`)],
  ['fr-faire-causatif', re(String.raw`(?:fais|fait|faire|faites|faisons|ferai)\s+${INF}`)],
  ['fr-passif', re(String.raw`(?:a|ont|avait|sera|ai|avons)\s+été\s+${DONE}|(?:est|sont|était)\s+(?!${MOVED})(?:compris|servi|inclus|annulé|fermé|éteint)(?:e?s?)`)],
  ['fr-gerondif', re(String.raw`en\s+(?!avant|enfant|courant)\p{L}+ant`)],
  ['fr-passe-recent', re(String.raw`(?:viens|vient|venons|venez|viennent|venais|venait|venions)\s+d(?:e\s+|')${PRON}${INF}`)],
  ['fr-futur-proche', re(String.raw`(?:(?:vais|vas|va|vont)|(?:nous|vous)\s+(?:n')?(?:allons|allez)|(?:allons-nous|allez-vous))\s+(?:pas\s+)?${PRON}${INF}`)],
  ['fr-discours-indirect', re(String.raw`(?:dit|dis|disent|demande|demandé|sais|savez-vous)\s+(?:qu(?:e\s|')|si\s|s'il|où|ce que)`)],
  ['fr-passe-compose-etre', re(String.raw`${BE}\s+${ADV}(?:${MOVED})|(?:me|se|nous nous|vous vous|te)\s+(?:suis|sommes|êtes)\s+${ADV}${W}|(?:t'es|s'est|se sont)\s+${ADV}${W}`)],
  ['fr-passe-compose-avoir', re(String.raw`${HAVE}(?:-(?:t-)?${SUBJECT})?\s+${ADV}${DONE}`)],
  ['fr-depuis', re(String.raw`depuis|pendant|il y a (?:environ )?(?:une?|deux|trois|dix|\d+|quelques) (?:demi-heure|ans?|jours?|heures?|mois|semaines?|minutes?)|(?:dans|en) (?:une?|deux|trois|cinq|dix) (?:ans?|jours?|heures?|minutes?|semaines?)`)],
  ['fr-falloir', re(String.raw`il (?:ne |n')?(?:me |te |nous |vous |lui )?(?:faut|fallait|faudra|faudrait)|faut-il`)],
  ['fr-politesse', re(String.raw`je voudrais|j'aimerais|(?:pourr(?:iez|ais)|auriez|pouvez)-(?:vous|je)`)],
  ['fr-conditionnel', re(WOULD)],
  ['fr-futur-simple', re(WILL)],
  ['fr-imparfait', re(PAST)],
  ['fr-reflechis', re(String.raw`je (?:ne )?m(?:e\s|')|tu (?:ne )?t(?:e\s|')|s'(?!ils?\s)|se\s+${W}|nous nous|vous vous|(?:asseyez|allongez|arrêtez)-vous|lève-toi`)],
  ['fr-err-avoir', re(String.raw`(?:ai|as|a|avons|avez|ont|avoir|avais|avait)(?:-(?:t-)?${SUBJECT})?\s+(?:pas |très |trop |un peu )?(?:faim|soif|froid|chaud|mal|peur|sommeil|besoin|envie|raison|tort)|il (?:fait|faisait) (?:très )?(?:froid|chaud|beau|un temps)`)],
  ['fr-il-y-a', re(String.raw`il (?:n')?y (?:a|avait|aura|en a)|y a-t-il`)],
  ['fr-negations', re(String.raw`(?:ne\s|n')[^.?!]*(?:jamais|rien|personne|plus|aucune?|pas encore)|^(?:personne|rien) n(?:e\s|')|(?:ne\s|n')\p{L}+(?:\s${W})? qu(?:e\s|')(?!est)`)],
  ['fr-negation', re(String.raw`(?:ne\s|n')[^.?!]*pas`)],
  ['fr-ordre-pronoms', re(String.raw`(?:me|te|(?:je|il|elle|on|ils|elles) (?:nous|vous)) l(?:e\s|a\s|es\s|')|(?:le|la|les) (?:lui|leur)|-(?:le|la|les)-(?:moi|lui|nous|leur)`)],
  ['fr-y', re(String.raw`(?:j'|n'|m'|t'|on |nous |vous |tu |-)y(?!\s+a(?!\p{L}|\s*l))`)],
  ['fr-en', re(String.raw`(?:j'|n'|m'|t'|s'|l'|d'|-)en|(?:tu|on|vous|nous|ils?|elles?) en (?:a|as|avez|avons|ont|veux|voulez|prends|prenez)`)],
  ['fr-coi', re(String.raw`(?<!-)${SUBJECT} (?:ne )?(?:lui|leur)\s|-(?:lui|leur)`)],
  ['fr-cod', re(String.raw`(?<!-)${SUBJECT} (?:ne )?l(?:e\s|a\s|es\s|')${W}|(?:peux|peut|pouvez|veux|vais|va|voudrais|dois|faut) l(?:e\s|a\s|es\s|')${INF}`)],
  ['fr-relatifs', re(String.raw`(?<=\p{L}\s)(?<!(?:à|de|avec|chez|pour|est-ce|qu'est-ce)\s)(?:qui|dont)`)],
  ['fr-quel', re(String.raw`quel(?:le)?s?|lequel|laquelle|lesquel(?:le)?s`)],
  ['fr-mots-interrogatifs', re(String.raw`(?:où|quand|comment|pourquoi|combien|qu'est-ce|(?:à|de|avec) qui)[^.!]*\?|^(?:qui|que)\s[^.!]*\?|[^.!]*quoi\s*\?`)],
  ['fr-questions', re(String.raw`est-ce qu(?:e\s|')[^.!]*\?|\p{L}+-(?:t-)?(?:je|tu|il|elle|on|nous|vous|ils|elles)[^.!]*\?`)],
  ['fr-comparatif', re(String.raw`(?:plus|moins|aussi) ${W} qu(?:e\s|')|(?:plus|moins|autant) d(?:e\s|')[^.?!]* qu(?:e\s|')|(?<!l[ea] )(?:meilleure?s?|mieux)`)],
  ['fr-superlatif', re(String.raw`l(?:e|a|es) (?:plus|moins) ${W}|l(?:e|a|es) (?:meilleur|pire)(?:e?s?)`)],
  ['fr-modaux', re('(?:peux|peut|pouvons|pouvez|peuvent|veux|veut|voulons|voulez|veulent|dois|doit|devons|devez|doivent|sais|sait|savez)')],
  ['fr-pays', re(String.raw`(?:en|au|aux) (?:France|Espagne|Angleterre|Italie|Allemagne|Belgique|Suisse|Portugal|Canada|Mexique|Maroc|Japon|États-Unis|Europe)|d'Espagne`)],
  ['fr-quantite', re(String.raw`(?:beaucoup|trop|assez|un peu|kilo|livre|grammes|bouteille|paquet|boîte|douzaine|verre|tranches?) d(?:e\s|')|quelques|plusieurs|chaque`)],
  ['fr-toniques', re(String.raw`(?:avec|pour|chez|sans|de|contre) (?:moi|toi|lui|elle|nous|vous|eux|elles)|(?:moi|toi) (?:aussi|non plus)|^(?:moi|toi),`)],
  ['fr-imperatif', re(String.raw`^(?:ne\s+(?:l[ea]s?\s+|vous\s+|nous\s+)?|n')?(?!chez|assez|nous|nez)\p{L}+(?:ez|ons)(?!-(?:vous|nous))|(?:asseyez|allongez|arrêtez)-vous|^\p{L}+-(?:moi|lui)|^ne (?:te )?${W} pas`)],
  ['fr-cest-il-est', re(String.raw`c'est (?:une?|le|la|les|mon|ma|notre|votre) |ce sont|(?:il|elle) est`)],
  ['fr-on', re(String.raw`on ${W}|\p{L}+-(?:t-)?on`)],
  ['fr-demonstratifs', re(String.raw`cet|cette|ces|ce (?!qu|n'|sont|sera|dont)\p{L}+|celui|celle|ceux|celles`)],
  ['fr-prep-lieu', re(String.raw`chez|en face d(?:e|u|es)|à côté d(?:e|u|es)|près d(?:e\s|'|u)|au bout d(?:e|u)|derrière|devant|entre`)],
  ['fr-connecteurs', re(String.raw`parce qu(?:e\s|')|donc|pourtant|d'abord|ensuite|puis(?!-)|enfin|à cause d|grâce à`)],
  ['fr-partitif', re(String.raw`^d(?:u|e la|e l'|es)\s*${W}|(?:avez-vous|vendez-vous|y a|voudrais|veux|manger|boire|prendre) d(?:u |e la |e l')`)],
];
const MAX_TOPICS = 5;

const REFLEXIVE = /^(?:se |s')/;
const REST: Record<string, string> = {
  à: String.raw`(?:à|au|aux)`,
  de: String.raw`(?:de|du|des|d(?='))`,
};
const alternatives = (infinitive: string) => `(?:${verbForms(infinitive).join('|')})`;

const verbPatterns = prepositionVerbs.map((verb) => {
  const words = verb.text.replace(REFLEXIVE, '').split(' ');
  const preposition = words.pop()!;
  const [infinitive = '', ...middle] = words;
  const start = REFLEXIVE.test(verb.text) ? String.raw`(?:me|te|se|nous|vous)\s+(?:${BE}\s+)?|[mts]'(?:${BE}\s+)?` : '';
  const rest = middle.join(String.raw`\s+`);
  const body = `${alternatives(infinitive)}${String.raw`(?:-(?:t-)?\p{L}+)?(?:\s+(?:pas|jamais|bien|toujours|plus|un peu|déjà))?`}${rest ? String.raw`\s+${rest}` : ''}`;
  const patterns = [String.raw`${start ? `(?:${start})` : ''}${body}\s+${REST[preposition] ?? preposition}`];
  // «j'en ai besoin», «j'y pense»: the pronoun stands for the preposition and what follows it.
  if (preposition === 'de') patterns.push(String.raw`en\s+${body}`);
  if (preposition === 'à' && !start) patterns.push(String.raw`y\s+${body}`);
  // «tu me manques»: the person missed is the subject.
  if (verb.text === 'manquer à') patterns.push(String.raw`(?:me|te|lui|nous|vous|leur)\s+${body}|m'a manqué`);
  return { verb, pattern: re(patterns.join('|')) };
});

const VERBS = ['avoir', 'être'];
const expressionPatterns = frenchExpressions.map((expression) => {
  const words = expression.text.replace(/^ne pas /, '').replace(REFLEXIVE, '').split(' ');
  const pattern = words.map((word, i) => {
    if (i === 0 && (/(?:er|ir|re)$/.test(word)) || VERBS.includes(word)) return String.raw`${alternatives(word)}(?:\s+(?:pas|toujours|jamais))?`;
    if (/^(?:son|sa)$/.test(word)) return '(?:mon|ton|son|ma|ta|sa|notre|votre|leur)';
    if (word === 'ses') return '(?:mes|tes|ses|nos|vos|leurs)';
    return word;
  });
  // «Comment ça marche ?» asks how it works.
  if (expression.text === 'ça marche') pattern[0] = '(?<!comment )ça';
  return { expression, pattern: re(pattern.join(String.raw`\s+`)) };
});

export function matchFrench(text: string) {
  const clean = text.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  const found = RULES.filter(([, pattern]) => pattern.test(clean)).map(([id]) => id);
  return {
    topics: found.slice(0, MAX_TOPICS).map((id) => {
      const { title, level } = guides.fr.topics.get(id)!;
      return { id, title, level };
    }),
    expressions: [
      ...verbPatterns
        .filter(({ pattern }) => pattern.test(clean))
        .map(({ verb }) => ({ key: `verbe:${verb.id}`, text: verb.text, meaning: verb.meaning })),
      ...expressionPatterns
        .filter(({ pattern }) => pattern.test(clean))
        .map(({ expression }) => ({ key: `expression:${expression.id}`, text: expression.text, meaning: expression.meaning })),
    ],
  };
}
