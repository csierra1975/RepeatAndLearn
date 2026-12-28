// What it takes to say all the phrases of a list, one after another. How long each one takes is worked out by
// phrase_seconds() of the database, which keeps it with the phrase. What practising them takes, with the pauses
// of the speed each person has chosen, is worked out by the web (web/src/app/estimate.ts).

/** Of the book `b`, in its own language: the others are taken to last the same. */
export const BOOK_SPOKEN = `(SELECT coalesce(round(sum(t.seconds)::numeric, 1), 0)::float FROM phrases p
  JOIN phrase_texts t ON t.phrase_id = p.id AND t.lang = b.base_language WHERE p.book_id = b.id)`;
/** Of the book of the market `m`, whose phrases are kept all together. */
export const MARKET_SPOKEN = `(SELECT coalesce(round(sum(phrase_seconds(one->'text'->>m.base_language))::numeric, 1), 0)::float
  FROM jsonb_array_elements(m.content) one)`;
