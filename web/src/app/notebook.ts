import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Phrase, localDay } from './api';

export interface Summary {
  favorites: number;
  words: number;
  wordsDue: number;
  notes: number;
  review: { failed: number; favorites: number; words: number };
  today: number;
  goal: number;
  streak: number;
}
/** A phrase shown outside its book. */
export interface SavedPhrase extends Phrase {
  code: string;
  bookId: string;
  bookTitle: string;
  bookNumber: number;
  page: number;
}
/** A favourite from somewhere else, such as the grammar guide. */
export interface SavedItem {
  item: string;
  text?: string;
  translation?: string;
  lang?: string;
  origin?: string;
}
export interface Notes {
  sections: { id: number; name: string; notes: { id: number; content: string }[] }[];
  phrases: SavedPhrase[];
  items: GrammarNote[];
}
export interface GrammarNote extends SavedItem {
  content: string;
}
export interface Word {
  id: number;
  word: string;
  lang: string;
  meaning: string;
  step: number;
  fresh: boolean;
  lapsed: boolean;
  due: boolean;
  phrase: string | null;
}
export interface Lookup {
  word: string;
  to: string;
  source: 'diccionario' | 'traductor';
  meanings: { part: string; translations: string[] }[];
}

export const sayUrl = (lang: string, text: string) => `/api/say?${new URLSearchParams({ lang, text })}`;

@Injectable({ providedIn: 'root' })
export class Notebook {
  private readonly http = inject(HttpClient);

  summary = () => firstValueFrom(this.http.get<Summary>('/api/notebook', { params: { day: localDay() } }));
  review = (only?: 'failed' | 'favorites') =>
    firstValueFrom(this.http.get<SavedPhrase[]>('/api/review', { params: { day: localDay(), ...(only && { only }) } }));
  practised = (count: number) => firstValueFrom(this.http.post('/api/activity', { count, day: localDay() }));
  favorites = () => firstValueFrom(this.http.get<{ phrases: SavedPhrase[]; items: SavedItem[] }>('/api/favorites'));
  setFavorite = (phraseId: string, favorite: boolean) =>
    firstValueFrom(
      favorite
        ? this.http.put(`/api/favorites/phrases/${phraseId}`, {})
        : this.http.delete(`/api/favorites/phrases/${phraseId}`),
    );
  setItem = (item: string, favorite: boolean) => {
    const url = `/api/favorites/items/${encodeURIComponent(item)}`;
    return firstValueFrom(favorite ? this.http.put(url, {}) : this.http.delete(url));
  };
  removeItem = (item: string) => firstValueFrom(this.http.delete(`/api/favorites/items/${encodeURIComponent(item)}`));
  setNote = (phraseId: string, content: string) =>
    firstValueFrom(this.http.put(`/api/notes/phrases/${phraseId}`, { content }));
  setItemNote = (item: string, content: string) =>
    firstValueFrom(this.http.put(`/api/notes/items/${encodeURIComponent(item)}`, { content }));
  notes = () => firstValueFrom(this.http.get<Notes>('/api/notes'));
  addSection = (name: string) => firstValueFrom(this.http.post('/api/note-sections', { name }));
  renameSection = (id: number, name: string) => firstValueFrom(this.http.patch(`/api/note-sections/${id}`, { name }));
  removeSection = (id: number) => firstValueFrom(this.http.delete(`/api/note-sections/${id}`));
  addNote = (sectionId: number, content: string) =>
    firstValueFrom(this.http.post(`/api/note-sections/${sectionId}/notes`, { content }));
  editNote = (id: number, content: string) => firstValueFrom(this.http.patch(`/api/notes/${id}`, { content }));
  removeNote = (id: number) => firstValueFrom(this.http.delete(`/api/notes/${id}`));
  lookup = (word: string, lang: string) => firstValueFrom(this.http.get<Lookup>('/api/lookup', { params: { word, lang } }));
  words = () => firstValueFrom(this.http.get<Word[]>('/api/words', { params: { day: localDay() } }));
  addWord = (word: string, lang: string, meaning: string, phraseId?: string) =>
    firstValueFrom(
      this.http.post('/api/words', { word, lang, meaning, ...(phraseId ? { phraseId: Number(phraseId) } : {}) }),
    );
  removeWord = (id: number) => firstValueFrom(this.http.delete(`/api/words/${id}`));
  answer = (id: number, knew: boolean) =>
    firstValueFrom(this.http.post(`/api/words/${id}/review`, { knew, day: localDay() }));
}
