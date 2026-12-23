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

const NUMBERS: Record<string, string> = {
  es: 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte',
  en: 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  fr: 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt',
  de: 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig',
};
const plain = (text: string) => text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

/** The comparable pieces of one written word: "I'm" gives "i" and "am", "8" and "eight" give "8". */
function pieces(word: string, lang: string): string[] {
  let text = word.toLocaleLowerCase('es').replace(/[’´`]/g, "'");
  if (lang === 'en') for (const [pattern, full] of CONTRACTIONS) text = text.replace(pattern, full);
  const numbers = (NUMBERS[lang] ?? '').split(' ').map(plain);
  return (plain(text).match(/[\p{L}\p{N}]+/gu) ?? []).map((piece) => {
    const value = numbers.indexOf(piece);
    return value < 0 ? piece : String(value);
  });
}

const collapse = (text: string) => text.replace(/(.)\1+/g, '$1');

export function compare(target: string, heard: string, lang: string): { score: number; words: Word[] } {
  const written = target.split(/\s+/).filter((word) => pieces(word, lang).length);
  const wanted = written.flatMap((word, index) =>
    // Capitalised words may be names, where "Ana" and "Anna" sound the same.
    pieces(word, lang).map((piece) => ({ piece, index, name: /^\p{Lu}/u.test(word) })),
  );
  const said = heard.split(/\s+/).flatMap((word) => pieces(word, lang));
  const same = (i: number, j: number) =>
    wanted[i]!.piece === said[j] || (wanted[i]!.name && collapse(wanted[i]!.piece) === collapse(said[j]!));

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
