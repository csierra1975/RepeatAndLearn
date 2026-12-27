import { CardWord, bare } from '../card-words';
import { CardContent, CardDrawing } from '../cards-api';
import { Pages } from './document';
import { h, image, ipa, svg } from './dom';
import { PdfStyle } from './styles';

/** The widest a drawing can be, and the tallest, in millimetres. */
const WIDTH = 172;
const HEIGHT = 140;

function picture(drawing: CardDrawing, lang: string, numbers: boolean) {
  const [x, y, width, height] = drawing.box;
  const frame = h('div', 'pdf-picture');
  frame.style.width = `${Math.min(WIDTH, (HEIGHT * width) / height)}mm`;
  frame.style.aspectRatio = `${width} / ${height}`;
  const lines = svg('svg', { viewBox: drawing.box.join(' ') });
  for (const { tag, at } of drawing.words) {
    if (!at) continue;
    const d = `M${tag}L${at}`;
    lines.append(svg('path', { d, class: 'halo' }), svg('path', { d }), svg('circle', { cx: at[0], cy: at[1], r: 5 }));
  }
  frame.append(image(`fichas/${drawing.id}.svg#svgView(viewBox(${drawing.box.join(',')}))`), lines);
  drawing.words.forEach((word, i) => {
    const side = word.side === 'L' ? ' left' : word.side === 'R' ? ' right' : '';
    const mark = h('span', `pdf-mark${side}`, numbers ? i + 1 : bare(word.text, lang));
    mark.style.left = `${((word.tag[0] - x) / width) * 100}%`;
    mark.style.top = `${((word.tag[1] - y) / height) * 100}%`;
    frame.append(mark);
  });
  return frame;
}

/** No name is left partly outside its drawing. */
function keepInside(frame: HTMLElement) {
  const box = frame.getBoundingClientRect();
  for (const mark of frame.querySelectorAll<HTMLElement>('.pdf-mark')) {
    const own = mark.getBoundingClientRect();
    const over = Math.max(0, box.left - own.left) - Math.max(0, own.right - box.right);
    if (over) mark.style.marginLeft = `${(over / box.width) * 100}%`;
  }
}

const rows = (words: CardWord[], make: (word: CardWord, number: number) => HTMLElement) =>
  words.flatMap((_, i) => (i % 2 ? [] : [h('div', 'pdf-words', ...words.slice(i, i + 2).map((word, j) => make(word, i + j + 1)))]));

/** Each drawing with its names and what they mean, and then the same one with numbers, to write them. */
export function cardPages(root: HTMLElement, card: CardContent, lang: string, sounds: Map<string, string>, style: PdfStyle) {
  const doc = new Pages(root, style, card.title);
  for (const drawing of card.drawings) {
    const title = drawing.title && card.drawings.length > 1 ? `${card.title}: ${drawing.title.toLowerCase()}` : card.title;
    const count = `${drawing.words.length} palabras`;
    doc.open({ title, subtitle: `${card.translation}. ${count}` });
    const named = picture(drawing, lang, false);
    doc.add(named);
    keepInside(named);
    for (const row of rows(drawing.words, (word, number) =>
      h('div', 'pdf-word', h('i', '', number), h('span', '', h('b', '', word.text), ' ', ipa(sounds.get(word.text))), h('em', '', word.meaning)))) doc.add(row);
    doc.open({ title: 'Ponte a prueba', subtitle: `${title}. Tapa la página anterior y escribe el nombre de cada número.` });
    const blank = picture(drawing, lang, true);
    doc.add(blank);
    keepInside(blank);
    for (const row of rows(drawing.words, (_, number) => h('div', 'pdf-word', h('i', '', number)))) doc.add(row);
  }
  doc.finish();
  return card.title;
}
