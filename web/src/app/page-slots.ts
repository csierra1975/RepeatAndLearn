/** What goes in each place of the pagination: a page, or the first and the last of the pages left out. */
export type PageSlot = { page: number } | { from: number; to: number };

/** The most places there are. The count does not change from page to page, so the buttons stay where they are. */
const SLOTS = 7;

/** The first and the last page always, and those around the current one. */
export function pageSlots(page: number, pages: number): PageSlot[] {
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => ({ page: from + index }));
  if (pages <= SLOTS) return range(1, pages);
  if (page <= 4) return [...range(1, 5), { from: 6, to: pages - 1 }, { page: pages }];
  if (page >= pages - 3) return [{ page: 1 }, { from: 2, to: pages - 5 }, ...range(pages - 4, pages)];
  return [{ page: 1 }, { from: 2, to: page - 2 }, ...range(page - 1, page + 1), { from: page + 2, to: pages - 1 }, { page: pages }];
}
