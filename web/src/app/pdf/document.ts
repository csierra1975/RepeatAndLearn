// Lays the content out on A4 pages. Each block is added and measured: what does not fit goes on to another
// page, and a block taller than a whole page is made smaller. So no text is ever cut off.
import { h, image } from './dom';
import { PdfStyle } from './styles';

export interface Heading {
  title: string;
  subtitle?: string;
  badge?: string;
}
export interface Cover {
  title: string;
  subtitle: string;
  /** A sentence and what it means, to open the document with. */
  sample?: [string, string];
}
export interface Entry {
  label: string;
  /** Marks where it starts, to write its page. */
  at: string;
}

const fits = (box: HTMLElement) => box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1;

export class Pages {
  private body!: HTMLElement;
  private heading: Heading = { title: '' };
  private readonly starts = new Map<string, number>();
  private readonly links: [HTMLElement, string][] = [];
  private count = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly style: PdfStyle,
    private readonly running: string,
  ) {
    root.className = `pdf-doc pdf-${style}`;
    root.replaceChildren();
  }

  private sheet(className: string) {
    const sheet = h('section', `pdf-page ${className}`);
    this.root.append(sheet);
    this.count++;
    return sheet;
  }

  /** A new page under this heading. With `at`, the table of contents can say which one it is. */
  open(heading: Heading, at?: string) {
    this.heading = heading;
    const sheet = this.sheet('pdf-inside');
    const badge = heading.badge ? h('b', 'pdf-badge', heading.badge) : null;
    const header = h('header', heading.title.length > 60 ? 'pdf-head long' : 'pdf-head', badge, h('div', '', h('h1', '', heading.title), heading.subtitle ? h('p', '', heading.subtitle) : null));
    this.body = h('div', 'pdf-body');
    sheet.append(header, this.body, h('footer', 'pdf-foot', h('span', '', this.running), h('b', '', this.count)));
    if (at) this.starts.set(at, this.count);
    return this.body;
  }

  private more() {
    this.open({ ...this.heading, subtitle: undefined });
  }

  /** Where the next block added will be, to write it in the table of contents. */
  mark(at: string) {
    this.starts.set(at, this.count);
  }

  add(block: HTMLElement, at?: string) {
    this.body.append(block);
    if (!fits(this.body)) {
      block.remove();
      if (this.body.childElementCount) this.more();
      this.body.append(block);
      this.shrink(block, this.body);
    }
    if (at) this.mark(at);
  }

  /** Adds rows that go together to a table, which is begun again with its head on every page. */
  row(table: () => HTMLTableElement, ...group: HTMLTableRowElement[]) {
    let last = this.body.lastElementChild as HTMLElement | null;
    if (last?.tagName !== 'TABLE') this.body.append((last = table()));
    const rows = (last as HTMLTableElement).tBodies[0]!;
    rows.append(...group);
    if (fits(this.body)) return;
    for (const row of group) row.remove();
    const alone = !rows.childElementCount;
    if (alone) last!.remove();
    if (!alone || this.body.childElementCount) this.more();
    const next = table();
    this.body.append(next);
    next.tBodies[0]!.append(...group);
    this.shrink(next, this.body);
  }

  private shrink(block: HTMLElement, box: HTMLElement) {
    for (let size = 0.95; !fits(box) && size > 0.3; size -= 0.05) block.style.zoom = String(size);
  }

  /** Lines to write on, where at least three fit at the end of the page. */
  notes() {
    const lines = h('div', 'pdf-lines');
    const notes = h('div', 'pdf-notes', h('h3', '', 'Tus notas'), lines);
    this.body.append(notes);
    for (let i = 0; i < 24 && fits(this.body); i++) lines.append(h('i'));
    if (!fits(this.body)) lines.lastElementChild?.remove();
    if (lines.childElementCount < 3 || !fits(this.body)) notes.remove();
  }

  private contents(entries: Entry[]) {
    return entries.map(({ label, at }, i) => {
      const page = h('span');
      this.links.push([page, at]);
      return h('div', 'pdf-entry', h('i', '', i + 1), h('b', '', label), page);
    });
  }

  /** The first page, with the look of the chosen style. */
  cover({ title, subtitle, sample }: Cover, entries: Entry[] = []) {
    const sheet = this.sheet('pdf-cover');
    const brand = h('div', 'pdf-brand', h('i', '', '▶'), 'RepeatAndLearn');
    const titles = h('div', 'pdf-titles', h('h1', '', title), h('p', '', subtitle));
    const art = this.style === 'calle' ? image('fichas/calle.svg', 'pdf-art') : this.style === 'dibujo' ? image('fichas/cocina.svg', 'pdf-art') : null;
    const quote = sample && (this.style === 'clasico' || this.style === 'banda')
      ? h('div', 'pdf-sample', h('p', '', sample[0]), h('p', '', sample[1]))
      : null;
    const list = h('div', 'pdf-contents');
    const main = h('div', 'pdf-main');
    if (this.style === 'calle') main.append(titles, list, brand);
    else if (this.style === 'dibujo') main.append(brand, titles, art!);
    else main.append(brand, titles, ...(quote ? [quote] : []), list);
    sheet.append(...(this.style === 'calle' ? [art!] : []), main);

    // A short table of contents goes on the cover; a long one, on pages of its own.
    const rows = entries.length && this.style !== 'dibujo' && this.style !== 'clasico' ? this.contents(entries) : [];
    list.append(...rows);
    list.classList.toggle('two', rows.length > 8);
    const ownPage = entries.length > 1 && (!rows.length || !fits(main));
    if (ownPage) list.remove();
    const heading = titles.firstElementChild as HTMLElement;
    for (let size = 36; size > 14 && !fits(main); size -= 2) heading.style.fontSize = `${size}pt`;
    if (!fits(main)) quote?.remove();
    this.shrink(main.lastElementChild as HTMLElement, main);
    if (ownPage) {
      if (rows.length) this.links.splice(-rows.length);
      this.open({ title: 'Índice' });
      for (const row of this.contents(entries)) this.add(row);
    }
  }

  finish() {
    for (const [element, at] of this.links) element.textContent = String(this.starts.get(at) ?? '');
  }
}
