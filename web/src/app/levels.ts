/** Lists of phrases are of one of three levels; activities and expressions, from A1 to C2: two of these to each. */
const BOOK = ['principiante', 'medio', 'avanzado'];
const FINE = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** 0 to 2 for either way of saying a level. */
export const levelRank = (level: string): number =>
  BOOK.includes(level) ? BOOK.indexOf(level) : Math.floor(Math.max(0, FINE.indexOf(level)) / 2);

/** Whether something of that level is above what the aprendizaje is for. */
export const above = (level: string, course: string): boolean => levelRank(level) > levelRank(course);

/** What each list of expressions of the guide is called, by the first half of its keys. */
export const KIND_NAMES: Record<string, string> = {
  phrasal: 'Phrasal verbs',
  idiom: 'Idioms',
  verbe: 'Verbos con preposición',
  expression: 'Expresiones',
  verb: 'Verbos con preposición',
  redewendung: 'Expresiones',
  werkwoord: 'Verbos con preposición',
  uitdrukking: 'Expresiones',
};
