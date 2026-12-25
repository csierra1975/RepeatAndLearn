/** Focuses the first of these that is on the page, once it has been drawn. */
export function focusNext(selector: string) {
  setTimeout(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: false }), 50);
}
