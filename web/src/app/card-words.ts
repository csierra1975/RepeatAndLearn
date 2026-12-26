export interface CardWord {
  key: string;
  text: string;
  meaning: string;
  example: string;
  exampleMeaning: string;
  /** Where its name goes; with `side`, in a column that starts there. */
  tag: [number, number];
  side?: 'L' | 'R';
  /** The point it marks, when the name is not on the thing itself. */
  at?: [number, number];
  learned: boolean;
}

const ARTICLES: Record<string, RegExp> = {
  es: /^(el|la|los|las) /i,
  fr: /^(le |la |les |l['’])/i,
  de: /^(der|die|das) /i,
  nl: /^(de|het) /i,
};
/** Without its article, which on the drawing only takes up room. */
export const bare = (text: string, lang: string) => (ARTICLES[lang] ? text.replace(ARTICLES[lang], '') : text);

/** The word whose mark is nearest to a point of the drawing. */
export function nearest(words: CardWord[], x: number, y: number): CardWord | undefined {
  const far = ({ at, tag }: CardWord) => Math.hypot((at ?? tag)[0] - x, (at ?? tag)[1] - y);
  return words.reduce<CardWord | undefined>((best, word) => (!best || far(word) < far(best) ? word : best), undefined);
}
