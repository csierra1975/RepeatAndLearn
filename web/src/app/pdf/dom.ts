// Small helpers to build the pages. Everything written by a person goes in as text, never as HTML.

export type Child = Node | string | number | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const child of children) if (child !== null && child !== undefined && child !== false) element.append(typeof child === 'number' ? String(child) : child);
  return element;
}

export function svg(tag: string, attributes: Record<string, string | number> = {}, ...children: Node[]): SVGElement {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

export function image(src: string, className = '') {
  const element = h('img', className);
  element.src = src;
  element.alt = '';
  return element;
}

/** The phonetics, which only breaks between words. */
export const ipa = (value: string | undefined) =>
  h('span', 'ipa', ...(value ? `/${value.replace(/^\/|\/$/g, '')}/`.split(' ').flatMap((word, i) => [i ? ' ' : '', h('span', 'word', word)]) : []));
