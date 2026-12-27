import { Book, Phrase } from '../api';
import { bookName } from '../book-name';
import { Pages } from './document';
import { h, ipa } from './dom';

export interface PhraseSheet {
  book: Book;
  phrases: Phrase[];
  /** The language of the first column and that of the translation. */
  from: string;
  to: string;
  /** How each translation sounds, by its text. */
  sounds: Map<string, string>;
  languageName: (code: string) => string;
  style: ConstructorParameters<typeof Pages>[1];
}

/** A list of phrases: what is said in one language, in the other and how it sounds. */
export function phrasePages(root: HTMLElement, { book, phrases, from, to, sounds, languageName, style }: PhraseSheet) {
  const title = book.standard ? book.title : bookName(book);
  const doc = new Pages(root, style, title);
  // A short one, to open the cover with.
  const first = phrases.find((phrase) => [phrase.text[from], phrase.text[to]].every((text) => text && text.length <= 80));
  const names = `${languageName(from)} – ${languageName(to).toLowerCase()}`;
  doc.cover({
    title,
    subtitle: `${names}${sounds.size ? ', con fonética' : ''}. ${phrases.length === 1 ? '1 frase' : `${phrases.length} frases`}`,
    sample: first && [first.text[from]!, first.text[to]!],
  });
  doc.open({ title, subtitle: names });
  const widths = sounds.size ? ['11mm', '33%', '31%', 'auto'] : ['11mm', '47%', 'auto'];
  const table = () => {
    const columns = h('colgroup', '', ...widths.map((width) => Object.assign(h('col'), { style: `width: ${width}` })));
    const head = h('tr', '', h('th'), h('th', '', languageName(from)), h('th', '', languageName(to)), sounds.size ? h('th', '', 'Fonética') : null);
    return h('table', 'pdf-phrases', columns, h('thead', '', head), h('tbody'));
  };
  phrases.forEach((phrase, i) => {
    const translation = phrase.text[to];
    doc.row(table, h('tr', '', h('td', 'n', i + 1), h('td', '', phrase.text[from] ?? '—'), h('td', 'to', translation ?? '—'),
      sounds.size ? h('td', 'sound', ipa(translation && sounds.get(translation))) : null));
  });
  doc.notes();
  doc.finish();
  return title;
}
