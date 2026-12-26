// Compares what was heard with the right phrase. It does not judge accent: only which words got through.

export interface Word {
  word: string;
  ok: boolean;
}

export type Grade = 'bien' | 'casi' | 'repetir';
export const gradeOf = (score: number): Grade => (score >= 80 ? 'bien' : score >= 60 ? 'casi' : 'repetir');

const CONTRACTIONS: [RegExp, string][] = [
  [/\bwon't\b/g, 'will not'],
  [/\bcan't\b|\bcannot\b/g, 'can not'],
  [/n't\b/g, ' not'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
  [/'d\b/g, ' would'],
  [/\b(it|that|what|where|who|how|he|she|there|here)'s\b/g, '$1 is'],
  [/\blet's\b/g, 'let us'],
];

/** English in lower case with every contraction written in full. */
export const withoutContractions = (text: string) => CONTRACTIONS.reduce((full, [pattern, words]) => full.replace(pattern, words), text);

const NUMBERS: Record<string, string> = {
  es: 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte',
  en: 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  fr: 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt',
  de: 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig',
  nl: 'nul een twee drie vier vijf zes zeven acht negen tien elf twaalf dertien veertien vijftien zestien zeventien achttien negentien twintig',
};
const plain = (text: string) =>
  text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');

const FRENCH_UNITS = NUMBERS['fr']!.split(' ').map((word) => plain(word).split('-'));
const FRENCH_TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre vingt', 'quatre vingt'];

/** A whole number as it is said in French, without the «s» of «cents» and «vingts». */
function frenchNumber(value: number): string[] {
  if (value >= 1000) {
    const thousands = Math.floor(value / 1000);
    return [...(thousands > 1 ? frenchNumber(thousands) : []), 'mille', ...(value % 1000 ? frenchNumber(value % 1000) : [])];
  }
  if (value >= 100) {
    const hundreds = Math.floor(value / 100);
    return [...(hundreds > 1 ? frenchNumber(hundreds) : []), 'cent', ...(value % 100 ? frenchNumber(value % 100) : [])];
  }
  if (value <= 20) return FRENCH_UNITS[value]!;
  const ten = Math.floor(value / 10);
  const rest = ten === 7 || ten === 9 ? value - (ten - 1) * 10 : value % 10;
  const joined = ten < 8 && (rest === 1 || rest === 11) ? ['et'] : [];
  return [...FRENCH_TENS[ten]!.split(' '), ...joined, ...(rest ? FRENCH_UNITS[rest]! : [])];
}

/** Other ways of writing what sounds the same, once accents are gone. */
const FRENCH_SAME: Record<string, string> = {
  vingts: 'vingt', cents: 'cent', h: 'heure', heures: 'heure', email: 'mail', courriel: 'mail', weekend: 'week end',
  m: 'monsieur', mme: 'madame', km: 'kilometre', kilometres: 'kilometre', kg: 'kilo', kilos: 'kilo', g: 'gramme',
  grammes: 'gramme', euros: 'euro', '1er': 'premier', '1re': 'premiere', '1ere': 'premiere',
};

/** Whisper writes «17», «9h30», «23,50 €» or «coeur» for what the phrase has in letters. */
function frenchPieces(word: string): string[] {
  const text = word
    .replace(/€/g, ' euro ')
    .replace(/%/g, ' pour cent ')
    .replace(/(\d+)\s*(?:h|:)\s*(\d\d)?(?!\p{L})/gu, (_, hours, minutes) => `${hours} heure ${minutes && Number(minutes) ? minutes : ''}`)
    // «perdu» and «perdue» differ in spelling only when the ending is mute: «trompé», «trompée», «trompés».
    .replace(/é(?:e|s|es)(?!\p{L})/gu, 'é');
  return (plain(text).match(/\d+(?:ere?|re)|\d+|\p{L}+/gu) ?? []).flatMap((piece) => {
    if (/^\d+$/.test(piece)) return Number(piece) < 1_000_000 ? frenchNumber(Number(piece)).map((said) => (said === 'un' ? '1' : said)) : piece;
    return (FRENCH_SAME[piece] ?? piece).split(' ');
  });
}

const GERMAN_UNITS = NUMBERS['de']!.split(' ');
const GERMAN_TENS = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

/** A whole number as German writes it, in one word: «vierundzwanzig», «zweihundertvierzehn». */
function germanNumber(value: number): string {
  if (value >= 1000) return `${value < 2000 ? '' : germanNumber(Math.floor(value / 1000))}tausend${value % 1000 ? germanNumber(value % 1000) : ''}`;
  if (value >= 100) return `${value < 200 ? '' : GERMAN_UNITS[Math.floor(value / 100)]}hundert${value % 100 ? germanNumber(value % 100) : ''}`;
  if (value <= 20) return GERMAN_UNITS[value]!;
  const unit = value % 10;
  return `${unit ? `${unit === 1 ? 'ein' : GERMAN_UNITS[unit]}und` : ''}${GERMAN_TENS[Math.floor(value / 10)]}`;
}

/** Other ways of writing what sounds the same, once accents are gone. */
const GERMAN_SAME: Record<string, string> = {
  ein: 'eins', euros: 'euro', km: 'kilometer', kg: 'kilo', kilogramm: 'kilo',
  g: 'gramm', dr: 'doktor', nr: 'nummer', str: 'strasse', okay: 'ok',
};
const germanPlain = (text: string) => plain(text).replace(/ß/g, 'ss');

/** Whisper writes «17», «10:30 Uhr» or «23,50 €» for what the phrase has in letters. */
function germanPieces(word: string): string[] {
  const text = word
    // «1.000» is one number.
    .replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, '')
    .replace(/€/g, ' euro ')
    .replace(/%/g, ' prozent ')
    // «10:30» and «10.30 Uhr»; «um 5 Uhr» is left as it is.
    .replace(/(\d{1,2})(?::|\.(?=\d\d))(\d\d)/g, (_, hours, minutes) => `${hours} ${Number(minutes) ? Number(minutes) : ''}`);
  return (text.match(/\d+|\p{L}+/gu) ?? []).map((piece) => {
    // The digit 1 stays as it is: it may stand for «eins», «ein», «eine»…
    if (piece === '1') return piece;
    const said = germanPlain(/^\d+$/.test(piece) && Number(piece) < 1_000_000 ? germanNumber(Number(piece)) : piece);
    // «hundert» and «einhundert» are the same number.
    return (GERMAN_SAME[said] ?? said).replace(/^eins?(?=hundert|tausend)/, '');
  });
}

const DUTCH_UNITS = NUMBERS['nl']!.split(' ');
const DUTCH_TENS = ['', '', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig', 'zeventig', 'tachtig', 'negentig'];

/** A whole number as Dutch writes it, without accents: «vierentwintig», «tweehonderdveertien». */
function dutchNumber(value: number): string {
  if (value >= 1000) return `${value < 2000 ? '' : dutchNumber(Math.floor(value / 1000))}duizend${value % 1000 ? dutchNumber(value % 1000) : ''}`;
  if (value >= 100) return `${value < 200 ? '' : DUTCH_UNITS[Math.floor(value / 100)]}honderd${value % 100 ? dutchNumber(value % 100) : ''}`;
  if (value <= 20) return DUTCH_UNITS[value]!;
  const unit = value % 10;
  return `${unit ? `${DUTCH_UNITS[unit]}en` : ''}${DUTCH_TENS[Math.floor(value / 10)]}`;
}

/** Other ways of writing what sounds the same, once accents are gone. */
const DUTCH_SAME: Record<string, string> = {
  euros: 'euro', km: 'kilometer', kg: 'kilo', kilogram: 'kilo', g: 'gram', dr: 'dokter', nr: 'nummer',
  okay: 'oke', ok: 'oke', mevr: 'mevrouw', dhr: 'meneer', mijnheer: 'meneer',
};

/** Whisper writes «17», «10.30 uur» or «€ 23,50» for what the phrase has in letters. */
function dutchPieces(word: string): string[] {
  const text = word
    .replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, '')
    .replace(/€/g, ' euro ')
    .replace(/%/g, ' procent ')
    .replace(/(\d{1,2})(?::|\.(?=\d\d))(\d\d)/g, (_, hours, minutes) => `${hours} ${Number(minutes) ? Number(minutes) : ''}`)
    // «'s avonds», «'n» and «'t» are written with what is left of a word.
    .replace(/(?<![\p{L}])'n(?![\p{L}])/gu, 'een')
    .replace(/(?<![\p{L}])'t(?![\p{L}])/gu, 'het');
  return (plain(text).match(/\d+|\p{L}+/gu) ?? []).map((piece) => {
    // The digit 1 stays as it is: it may stand for «een» or «één».
    if (piece === '1') return piece;
    const said = /^\d+$/.test(piece) && Number(piece) < 1_000_000 ? dutchNumber(Number(piece)) : piece;
    return (DUTCH_SAME[said] ?? said).replace(/^een(?=honderd|duizend)/, '');
  });
}

/** «half elf» is 10:30, «kwart over acht» 8:15: when the voice is written in digits, the phrase is too. */
function dutchClock(wanted: { piece: string; index: number; name: boolean }[], said: string[]) {
  for (let at = 0; at < wanted.length; at++) {
    const piece = wanted[at]!.piece;
    const before = piece === 'half';
    const quarter = piece === 'kwart' && ['over', 'voor'].includes(wanted[at + 1]?.piece ?? '');
    if (!before && !quarter) continue;
    const next = wanted[at + (before ? 1 : 2)];
    const hour = DUTCH_UNITS.findIndex((unit, i) => i > 0 && i <= 12 && unit === next?.piece);
    if (hour < 0 || !next) continue;
    const past = before ? false : wanted[at + 1]!.piece === 'over';
    const shown = past ? hour : hour === 1 ? 12 : hour - 1;
    const minutes = dutchNumber(before ? 30 : past ? 15 : 45);
    for (const value of [shown, shown + 12]) {
      const hours = dutchNumber(value % 24);
      if (!said.some((one, i) => one === hours && said[i + 1] === minutes)) continue;
      wanted.splice(at, before ? 2 : 3, { ...next, piece: hours }, { ...next, piece: minutes });
      break;
    }
  }
}

/** The comparable pieces of one written word: "I'm" gives "i" and "am", "8" and "eight" give "8". */
function pieces(word: string, lang: string): string[] {
  let text = word.toLocaleLowerCase('es').replace(/[’´`]/g, "'");
  if (lang === 'fr') return frenchPieces(text);
  if (lang === 'de') return germanPieces(text);
  if (lang === 'nl') return dutchPieces(text);
  if (lang === 'en') text = withoutContractions(text);
  const numbers = (NUMBERS[lang] ?? '').split(' ').map(plain);
  return (plain(text).match(/[\p{L}\p{N}]+/gu) ?? []).map((piece) => {
    const value = numbers.indexOf(piece);
    return value < 0 ? piece : String(value);
  });
}

/** «neuf heures et demie» and «9h30» are the same time: when one says the half in digits, so does the other. */
function halfHours(wanted: { piece: string }[], said: string[]) {
  for (const [name, minutes] of [['demie', 'trente'], ['quart', 'quinze']] as const) {
    const at = wanted.findIndex(({ piece }, i) => piece === name && wanted[i - 1]?.piece === 'et' && wanted[i - 2]?.piece === 'heure');
    const heard = said.findIndex((piece, i) => piece === minutes && said[i - 1] === 'heure');
    if (at < 0 || heard < 0) continue;
    wanted[at]!.piece = minutes;
    wanted.splice(at - 1, 1);
  }
}

/** «halb elf» is 10:30 and «Viertel nach acht» 8:15: when the voice is written in digits, the phrase is too. */
function germanClock(wanted: { piece: string; index: number; name: boolean }[], said: string[]) {
  const hours = (value: number) => germanPlain(germanNumber(value)).replace(/^eins?$/, 'eins');
  for (let at = 0; at < wanted.length; at++) {
    const piece = wanted[at]!.piece;
    const before = piece === 'halb';
    const quarter = piece === 'viertel' && ['nach', 'vor'].includes(wanted[at + 1]?.piece ?? '');
    if (!before && !quarter) continue;
    const next = wanted[at + (before ? 1 : 2)];
    const hour = GERMAN_UNITS.findIndex((unit, i) => i > 0 && i <= 12 && hours(i) === next?.piece);
    if (hour < 0 || !next) continue;
    const past = before ? false : wanted[at + 1]!.piece === 'nach';
    const shown = past ? hour : hour === 1 ? 12 : hour - 1;
    const minutes = hours(before ? 30 : past ? 15 : 45);
    for (const value of [shown, shown + 12]) {
      const heard = said.findIndex((one, i) => one === hours(value % 24) && said[i + 1] === minutes);
      if (heard < 0) continue;
      wanted.splice(at, before ? 2 : 3, { ...next, piece: hours(value % 24) }, { ...next, piece: minutes });
      break;
    }
  }
}

const collapse = (text: string) => text.replace(/(.)\1+/g, '$1');

export function compare(target: string, heard: string, lang: string): { score: number; words: Word[] } {
  const written = target.split(/\s+/).filter((word) => pieces(word, lang).length);
  const wanted = written.flatMap((word, index) =>
    // Capitalised words may be names, where "Ana" and "Anna" sound the same.
    pieces(word, lang).map((piece) => ({ piece, index, name: /^\p{Lu}/u.test(word) })),
  );
  // Dutch writes the sign first: «€ 24».
  const ordered = lang === 'nl' ? heard.replace(/€\s*(\d+(?:,\d\d)?)/g, '$1 €') : heard;
  // «23,50 €» is said with the euros in the middle.
  const spoken = ['fr', 'de', 'nl'].includes(lang) ? ordered.replace(/(\d+),(\d\d)\s*(?:€|euros?)/gi, '$1 euros $2') : ordered;
  const said = spoken.split(/\s+/).flatMap((word) => pieces(word, lang));
  if (lang === 'fr') halfHours(wanted, said);
  if (lang === 'de') germanClock(wanted, said);
  if (lang === 'nl') dutchClock(wanted, said);
  const same = (i: number, j: number) =>
    wanted[i]!.piece === said[j] ||
    // The digit 1 may stand for «un» or «une».
    ['1 un', '1 une', 'un 1', 'une 1', 'eins 1', 'eine 1', 'einen 1', 'einem 1', 'einer 1', 'eines 1', 'een 1'].includes(`${wanted[i]!.piece} ${said[j]}`) || (wanted[i]!.name && collapse(wanted[i]!.piece) === collapse(said[j]!));

  // Longest common subsequence: words must be there and in order.
  const table = Array.from({ length: wanted.length + 1 }, () => new Array<number>(said.length + 1).fill(0));
  for (let i = wanted.length - 1; i >= 0; i--) {
    for (let j = said.length - 1; j >= 0; j--) {
      table[i]![j] = same(i, j) ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }
  const found = new Set<number>();
  for (let i = 0, j = 0; i < wanted.length && j < said.length; ) {
    if (same(i, j)) {
      found.add(i);
      i++;
      j++;
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++;
    else j++;
  }
  const words = written.map((word, index) => ({
    word,
    ok: wanted.every((piece, i) => piece.index !== index || found.has(i)),
  }));
  return { score: wanted.length ? Math.round((100 * found.size) / wanted.length) : 0, words };
}
