import { Book, Phrase } from '../api';
import { bookName } from '../book-name';
import { Pages } from './document';
import { h, ipa } from './dom';

export interface PhraseSheet {
  book: Book;
  phrases: Phrase[];
  /** The language of the first column. */
  from: string;
  /** Those of the translations, one under another, and how each text sounds in them. */
  translations: { lang: string; sounds: Map<string, string> }[];
  languageName: (code: string) => string;
  style: ConstructorParameters<typeof Pages>[1];
}

// French leaves a space before these marks: they must not be left alone on the next line.
const together = (text: string) => text.replace(/ (?=[?!:;»])|(?<=«) /g, '\u00a0');

/** A list of phrases: what is said in one language, in the others and how it sounds. */
export function phrasePages(root: HTMLElement, { book, phrases, from, translations, languageName, style }: PhraseSheet) {
  const title = book.standard ? book.title : bookName(book);
  const doc = new Pages(root, style, title);
  const [to] = translations as [PhraseSheet['translations'][number]];
  const phonetics = translations.some(({ sounds }) => sounds.size);
  // A short one, to open the cover with.
  const first = phrases.find((phrase) => [phrase.text[from], phrase.text[to.lang]].every((text) => text && text.length <= 80));
  const names = `${languageName(from)} – ${translations.map(({ lang }) => languageName(lang).toLowerCase()).join(', ')}`;
  doc.cover({
    title,
    subtitle: `${names}${phonetics ? ', con fonética' : ''}. ${phrases.length === 1 ? '1 frase' : `${phrases.length} frases`}`,
    sample: first && [first.text[from]!, first.text[to.lang]!],
  });
  doc.open({ title, subtitle: names });
  const widths = phonetics ? ['11mm', '33%', '31%', 'auto'] : ['11mm', '47%', 'auto'];
  const table = () => {
    const columns = h('colgroup', '', ...widths.map((width) => Object.assign(h('col'), { style: `width: ${width}` })));
    const second = translations.length > 1 ? 'Traducción' : languageName(to.lang);
    const head = h('tr', '', h('th'), h('th', '', languageName(from)), h('th', '', second), phonetics ? h('th', '', 'Fonética') : null);
    return h('table', 'pdf-phrases', columns, h('thead', '', head), h('tbody'));
  };
  phrases.forEach((phrase, i) => {
    // The number and the phrase stand beside all its translations, which are never split between pages.
    const tall = (cell: HTMLTableCellElement) => Object.assign(cell, { rowSpan: translations.length });
    doc.row(table, ...translations.map(({ lang, sounds }, j) => {
      const translation = phrase.text[lang];
      return h('tr', j < translations.length - 1 ? 'joined' : '',
        j ? null : tall(h('td', 'n', i + 1)), j ? null : tall(h('td', '', phrase.text[from] ?? '—')),
        h('td', 'to', translation ? together(translation) : '—'),
        phonetics ? h('td', 'sound', ipa(translation && sounds.get(translation))) : null);
    }));
  });
  doc.notes();
  doc.finish();
  return title;
}
