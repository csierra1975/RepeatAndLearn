import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Grade } from './api';

export interface BookProgress {
  id: string;
  pages: number;
  /** Pages gone through whole, listening or speaking. */
  done: number;
  mastered: number;
}
export interface CourseProgress {
  id: string;
  books: BookProgress[];
}
export interface EarMark {
  score: number;
  grade: Grade;
  words: { word: string; ok: boolean }[];
}
/** A phrase of a book with the ways of changing it, in the language pair being practised. */
export interface Varied {
  code: string;
  source: string;
  target: string;
  variants: { n: number; source: string; target: string }[];
}
/** A written dialogue of a book, in the language pair being practised. */
export interface Dialogue {
  id: string;
  title: string;
  roles: { a: string; b: string };
  lines: { who: 'a' | 'b'; source: string; target: string }[];
}
export interface EarSummary {
  total: number;
  heard: number;
  good: number;
  /** `n` says which variation, in «Variaciones». */
  hard: { code: string; n?: number; source: string; target: string }[];
}

@Injectable({ providedIn: 'root' })
export class Progress {
  private readonly http = inject(HttpClient);

  courses = () => firstValueFrom(this.http.get<CourseProgress[]>('/api/progress'));
  answer = (body: { bookId: string; code: string; courseId?: string; answer?: string; grade?: Grade }) =>
    firstValueFrom(this.http.post<EarMark>('/api/ear', body));
  variations = (bookId: string) => firstValueFrom(this.http.get<Varied[]>(`/api/books/${bookId}/variations`));
  vary = (body: { bookId: string; code: string; n: number; courseId?: string; answer?: string; grade?: Grade }) =>
    firstValueFrom(this.http.post<EarMark>('/api/variations', body));
  varied = (bookId: string, course?: string) =>
    firstValueFrom(this.http.get<EarSummary>(`/api/books/${bookId}/variations/summary`, { params: course ? { course } : {} }));
  conversations = (bookId: string) => firstValueFrom(this.http.get<Dialogue[]>(`/api/books/${bookId}/conversations`));
  converse = (body: { bookId: string; dialogue: string; line: number; courseId?: string; answer?: string; grade?: Grade }) =>
    firstValueFrom(this.http.post<EarMark>('/api/conversations', body));
  conversed = (bookId: string, course?: string) =>
    firstValueFrom(this.http.get<EarSummary>(`/api/books/${bookId}/conversations/summary`, { params: course ? { course } : {} }));
  ear = (bookId: string, course?: string) =>
    firstValueFrom(this.http.get<EarSummary>(`/api/books/${bookId}/ear`, { params: course ? { course } : {} }));
}

/** The four states of a book or an aprendizaje, each with its colour and its name. */
export const STATES = [
  { id: 'nuevo', name: 'Nuevo' },
  { id: 'marcha', name: 'En marcha' },
  { id: 'repasado', name: 'Repasado' },
  { id: 'superado', name: 'Superado' },
] as const;

/** What several books add up to. */
export function sum(books: BookProgress[]) {
  const total = (key: 'pages' | 'done' | 'mastered') => books.reduce((all, book) => all + book[key], 0);
  const pages = total('pages');
  const done = total('done');
  return {
    pages,
    done,
    mastered: total('mastered'),
    percent: pages ? Math.floor((100 * done) / pages) : 0,
    booksMastered: books.filter((book) => stateOf(book).id === 'superado').length,
  };
}

export function stateOf({ pages, done, mastered }: { pages: number; done: number; mastered: number }) {
  if (pages && mastered === pages) return STATES[3];
  if (pages && done === pages) return STATES[2];
  return done ? STATES[1] : STATES[0];
}
