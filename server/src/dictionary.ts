// What single words mean. Behind an interface, like the translator and the voice.

export interface Meaning {
  /** «verbo», «nombre»…, or empty when unknown. */
  part: string;
  translations: string[];
}

export interface Entry {
  /** The form found, which may be the base form of what was asked («went» → «go»). */
  word: string;
  meanings: Meaning[];
}

export interface Dictionary {
  /** Null when the word is not in the dictionary. */
  lookup(from: string, to: string, word: string): Promise<Entry | null>;
}

/** Without a dictionary every word is left to the translator. */
export const noDictionary: Dictionary = { lookup: async () => null };
