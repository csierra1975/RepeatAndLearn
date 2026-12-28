// The languages a list of phrases can be exported in.

interface Written {
  baseLanguage: string;
  languages: Record<string, number>;
}
interface Practised {
  baseLanguage: string;
  learnLanguage: string;
  speakLanguage: string;
}

/**
 * The language of the first column, the translations the book has, in the order of `known`, and the one
 * that is exported when none is chosen: the one being practised.
 */
export function exportLanguages(book: Written, me: Practised, known: string[]) {
  const written = new Set([book.baseLanguage, ...Object.keys(book.languages)]);
  const from = written.has(me.baseLanguage) ? me.baseLanguage : book.baseLanguage;
  const place = (code: string) => (known.indexOf(code) + 1 || known.length + 1);
  const translations = [...written].filter((code) => code !== from).sort((a, b) => place(a) - place(b));
  const usual = [me.learnLanguage, me.speakLanguage, ...translations].find((code) => translations.includes(code)) ?? me.learnLanguage;
  return { from, translations, usual };
}

/** The ones asked for in the address («en,fr») that the book has, or else the usual one. */
export function chosenLanguages(asked: string | undefined, { translations, usual }: ReturnType<typeof exportLanguages>) {
  const wanted = asked?.split(',') ?? [];
  const chosen = translations.filter((code) => wanted.includes(code));
  return chosen.length ? chosen : [usual];
}
