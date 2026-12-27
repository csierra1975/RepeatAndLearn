import { Topic, TopicText } from '../grammar-api';
import { Pages } from './document';
import { Child, h } from './dom';
import { PdfStyle } from './styles';

/** The words between braces are in the language being learned, and stand out. */
const marked = (text: string): Child[] => text.split(/\{(.*?)\}/g).map((part, i) => (i % 2 ? h('span', 'pdf-em', part) : part));

/** A heading is never left alone at the foot of a page: it goes with what comes first under it. */
function section(doc: Pages, title: string, blocks: HTMLElement[]) {
  blocks.forEach((block, i) => doc.add(i ? block : h('div', '', h('h2', 'pdf-section', title), block)));
  if (blocks.length) doc.add(h('div', 'pdf-keep'));
}

const pairs = <T>(list: T[]) => list.flatMap((item, i) => (i % 2 ? [] : [list.slice(i, i + 2)]));

function topicPages(doc: Pages, topic: Topic, text: TopicText) {
  doc.open({ title: text.title, subtitle: text.summary, badge: topic.level }, topic.id);
  section(doc, 'Cuándo se usa', text.when.map((line) => h('p', 'pdf-bullet', ...marked(line))));
  section(doc, 'Cómo se forma', text.form.map(([name, how]) => h('div', 'pdf-form', h('span', '', ...marked(name)), h('span', '', ...marked(how)))));
  const table = text.table;
  if (table) {
    const row = (cells: string[], tag: 'th' | 'td') => h('tr', '', ...cells.map((cell) => h(tag, '', ...marked(cell))));
    doc.add(h('table', 'pdf-table', h('thead', '', row(table.head, 'th')), h('tbody', '', ...table.rows.map((cells) => row(cells, 'td')))));
  }
  section(doc, 'Ejemplos', pairs(topic.examples).map((two) =>
    h('div', 'pdf-pair', ...two.map(([said, meant]) => h('div', 'pdf-example', h('b', '', said), h('span', '', meant))))));
  section(doc, 'Errores típicos', topic.mistakes.map(([wrong, right], i) =>
    h('div', 'pdf-mistake', h('s', '', wrong), h('b', '', right), text.why[i] ? h('p', '', ...marked(text.why[i]!)) : null)));
  doc.notes();
}

/** One topic of the guide, or a whole block of them with its cover. */
export function grammarPages(root: HTMLElement, name: string, topics: Topic[], style: PdfStyle) {
  const doc = new Pages(root, style, name);
  if (topics.length > 1) {
    const [said, meant] = topics[0]!.examples[0] ?? ['', ''];
    doc.cover(
      { title: name, subtitle: `Gramática. ${topics.length} temas`, sample: said ? [said, meant] : undefined },
      topics.map((topic) => ({ label: topic.es.title, at: topic.id })),
    );
  }
  for (const topic of topics) topicPages(doc, topic, topic.es);
  doc.finish();
  return name;
}
