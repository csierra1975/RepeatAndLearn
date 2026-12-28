// About how long it takes to say a phrase, from how many letters it has: some 15 a second, taken as the same
// in every language. What practising it takes, with the pauses of the speed each person has chosen, is worked
// out by the web (web/src/app/estimate.ts).

const LETTERS_PER_SECOND = 15;
/** Even the shortest one takes this many seconds. */
const SHORTEST = 1;

/** The SQL that adds up the seconds of several phrases; `text` is the SQL of what one says. */
const adding = (text: string) => `coalesce(round(sum(greatest(${SHORTEST}, length(${text}) / ${LETTERS_PER_SECOND}.0)), 1), 0)::float`;

/** Of saying once each phrase of the book `b`, in its own language. */
export const BOOK_SPOKEN = `(SELECT ${adding('t.content')} FROM phrases p
  JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = b.base_language WHERE p.book_id = b.id)`;
/** Of those of the book of the market `m`. */
export const MARKET_SPOKEN = `(SELECT ${adding("one->'text'->>m.base_language")} FROM jsonb_array_elements(m.content) one)`;
