// «Variaciones»: a phrase of a book with one part changed, to build sentences instead of only recalling
// them. The content is written by hand, in server/content/variations, for some books of situations.
/** By the situation of a book and the code of a phrase: its variations, each in several languages. */
export type BookVariations = Record<string, Record<string, string>[]>;
export type Variations = Map<string, BookVariations>;
