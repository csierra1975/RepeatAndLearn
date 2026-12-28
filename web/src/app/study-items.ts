// What an aprendizaje has that can be planned in its study guide, and how long each thing takes.
import type { CourseDetail } from './api';
import { bookName } from './book-name';
import { bookTime, fichaTime, phrasesIn } from './estimate';
import type { TaskKind } from './study-plan';

export type Group = 'F' | 'S' | 'A' | 'K';
export interface Item {
  key: string;
  kind: TaskKind;
  id: string;
  group: Group;
  title: string;
  /** What the whole of it takes. */
  seconds: number;
  total: number;
  unit: string;
}

export const GROUPS: { id: Group; name: string; one: string }[] = [
  { id: 'F', name: 'Listas de frases', one: 'Lista de frases' },
  { id: 'S', name: 'Situaciones', one: 'Situación' },
  { id: 'A', name: 'Actividades', one: 'Actividad' },
  { id: 'K', name: 'Fichas', one: 'Ficha' },
];

export function planItems(course: CourseDetail, pauses: number): Item[] {
  const books = course.books.map((book): Item => ({
    key: `book ${book.id}`, kind: 'book', id: book.id, group: book.standard || book.asSituation ? 'S' : 'F', title: bookName(book),
    seconds: bookTime(book, course.language, pauses), total: phrasesIn(book, course.language), unit: 'frases',
  }));
  const activities = course.activities.map((one): Item => ({
    key: `activity ${one.id}`, kind: 'activity', id: one.id, group: 'A', title: one.title, seconds: one.seconds, total: one.total, unit: 'ejercicios',
  }));
  const cards = course.fichas.map((one): Item => ({
    key: `card ${one.id}`, kind: 'card', id: one.id, group: 'K', title: one.title, seconds: fichaTime(one.total), total: one.total, unit: 'palabras',
  }));
  return [...books, ...activities, ...cards];
}
