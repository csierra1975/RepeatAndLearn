import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from './api';
import { CardWord } from './card-words';

type Box = [x: number, y: number, width: number, height: number];
export interface CardSummary {
  id: string;
  /** Whether the person has it in their Biblioteca. */
  added: boolean;
  group: string;
  title: string;
  translation: string;
  image: string;
  box: Box;
  /** The part of the drawing shown in the list. */
  thumb: Box;
  /** The names of its drawings, when there are several. */
  parts: string[];
  total: number;
  learned: number;
  words: string[];
}
export interface CardDrawing {
  id: string;
  title?: string;
  box: Box;
  words: CardWord[];
}
export interface CardContent {
  id: string;
  title: string;
  translation: string;
  drawings: CardDrawing[];
  /** The words pressed since it was last completed. */
  seen: string[];
  /** Times every word of it has been pressed. */
  passes: number;
}

/** The language of the meanings and the one of the words. */
export interface CardPair {
  from: string;
  to: string;
}

@Injectable({ providedIn: 'root' })
export class Cards {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  /** The languages being practised, in their direction. */
  readonly practised = (): CardPair => ({ from: this.session.profile()!.speakLanguage, to: this.session.profile()!.learnLanguage });
  /** Seen from the Biblioteca: always from one's own language. */
  readonly inLibrary = (to: string): CardPair => ({ from: this.session.profile()!.baseLanguage, to });

  all = (pair = this.practised()) => firstValueFrom(this.http.get<CardSummary[]>('/api/cards', { params: { ...pair } }));
  one = (id: string, pair: CardPair) => firstValueFrom(this.http.get<CardContent>(`/api/cards/${encodeURIComponent(id)}`, { params: { ...pair } }));
  add = (id: string) => firstValueFrom(this.http.put(`/api/library/cards/${encodeURIComponent(id)}`, {}));
  remove = (id: string) => firstValueFrom(this.http.delete(`/api/library/cards/${encodeURIComponent(id)}`));
  seen = (id: string, lang: string, word: string) =>
    firstValueFrom(this.http.post<Pick<CardContent, 'seen' | 'passes'>>(`/api/cards/${encodeURIComponent(id)}/seen`, { lang, word }));
  learned = (id: string, lang: string, words: string[]) =>
    firstValueFrom(this.http.post(`/api/cards/${encodeURIComponent(id)}/learned`, { lang, words }));
  audio = (id: string, lang: string, word: string, example = false) =>
    `/api/cards/${encodeURIComponent(id)}/audio?${new URLSearchParams({ word, lang, ...(example && { example: 'true' }) })}`;
}
