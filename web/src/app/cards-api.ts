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
}

@Injectable({ providedIn: 'root' })
export class Cards {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  readonly from = () => this.session.profile()!.speakLanguage;
  readonly to = () => this.session.profile()!.learnLanguage;

  all = () => firstValueFrom(this.http.get<CardSummary[]>('/api/cards', { params: this.pair() }));
  one = (id: string) => firstValueFrom(this.http.get<CardContent>(`/api/cards/${encodeURIComponent(id)}`, { params: this.pair() }));
  add = (id: string) => firstValueFrom(this.http.put(`/api/library/cards/${encodeURIComponent(id)}`, {}));
  remove = (id: string) => firstValueFrom(this.http.delete(`/api/library/cards/${encodeURIComponent(id)}`));
  learned = (id: string, words: string[]) =>
    firstValueFrom(this.http.post(`/api/cards/${encodeURIComponent(id)}/learned`, { lang: this.to(), words }));
  audio = (id: string, word: string, example = false) =>
    `/api/cards/${encodeURIComponent(id)}/audio?${new URLSearchParams({ word, lang: this.to(), ...(example && { example: 'true' }) })}`;

  private pair = () => ({ from: this.from(), to: this.to() });
}
