// About how long practising a phrase takes to somebody who is learning, from how much there is to say in it:
// about 15 letters a second, the same in every language. It is heard, said and heard again, with the pauses
// in between: 6 seconds for «Me llamo Carlos» and some 12 for a long one with several clauses.
// web/src/app/estimate.ts does the same for the phrases it has at hand.

const PAUSES = 2.5;
const LETTERS_PER_SECOND = 15;
/** Even the shortest one takes this many seconds to say. */
const SHORTEST = 1;

/** The SQL that adds up the seconds of several phrases; `text` is the SQL of what one says. */
const adding = (text: string) =>
  `coalesce(round(sum(${PAUSES} + 3 * greatest(${SHORTEST}, length(${text}) / ${LETTERS_PER_SECOND}.0))), 0)::int`;

/** Of the phrases of the book `b`, in its own language. */
export const BOOK_SECONDS = `(SELECT ${adding('t.content')} FROM phrases p
  JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = b.base_language WHERE p.book_id = b.id)`;
/** Of those of the book of the market `m`. */
export const MARKET_SECONDS = `(SELECT ${adding("one->'text'->>m.base_language")} FROM jsonb_array_elements(m.content) one)`;
