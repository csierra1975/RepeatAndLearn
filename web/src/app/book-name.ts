import { Book, Level } from './api';

/** How the levels are called on screen. */
export const levelName = (level: Level): string => (level === 'principiante' ? 'inicial' : level);

/** The name of a list of phrases. Those made when a name was not asked for keep their number. */
export function bookName(book: Pick<Book, 'number' | 'title'>): string {
  return book.title || `Libro ${book.number}`;
}
