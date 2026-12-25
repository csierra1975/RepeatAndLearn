/** Where someone was practising, to go on from there. Kept on this device only. */
export interface LastPractice {
  bookId: string;
  title: string;
  mode: 'repetir' | 'oido';
  page: number;
  pages: number;
  course?: string;
}

const key = (userId: string) => `last-practice:${userId}`;

export function rememberPractice(userId: string, last: LastPractice) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(last));
  } catch {
    // Without storage there is nothing to go on from.
  }
}

export function lastPractice(userId: string): LastPractice | null {
  try {
    return JSON.parse(localStorage.getItem(key(userId)) ?? 'null') as LastPractice | null;
  } catch {
    return null;
  }
}

/** Forgets where someone was, once the book is no longer theirs to practise. */
export function forgetPractice(userId: string) {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    // Without storage there is nothing to forget.
  }
}

/**
 * What was kept, against the books and aprendizajes there are now: nothing if the book is gone, wherever
 * it was deleted, and without the aprendizaje if only that is gone.
 */
export function stillThere(last: LastPractice | null, books: { id: string }[], courses: { id: string }[]): LastPractice | null {
  if (!last || !books.some((book) => book.id === last.bookId)) return null;
  return courses.some((course) => course.id === last.course) ? last : { ...last, course: undefined };
}
