import { Book, LEVELS, Level } from './api';

/** How the levels are called on screen. */
export const levelName = (level: Level): string => (level === 'principiante' ? 'inicial' : level);

export function bookName(book: Pick<Book, 'number' | 'title'> & { copied?: boolean; standard?: boolean }): string {
  // Books of situations and of the market keep their own name: only the person's own are numbered.
  if (book.copied || book.standard) return book.title;
  return book.title ? `Libro ${book.number} · ${book.title}` : `Libro ${book.number}`;
}

/**
 * Explains the renumbering when a book of `level` goes before books that are already in the collection.
 * `others` must not include the book being placed.
 */
export function orderWarning(others: Book[], collection: string, level: Level): string {
  const rank = (value: Level) => LEVELS.indexOf(value);
  const name = (collection.trim() || 'General').toLocaleLowerCase('es');
  const inside = others
    .filter((book) => book.collection.toLocaleLowerCase('es') === name)
    .sort((a, b) => a.number - b.number);
  const index = inside.findIndex((book) => rank(book.level) > rank(level));
  if (index < 0) return '';
  return `En esta colección ya hay un libro de nivel ${levelName(inside[index]!.level)}. Los libros se ordenan por nivel, así que este será el Libro ${index + 1} y los de nivel superior se renumeran.`;
}
