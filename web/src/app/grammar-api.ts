import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface TopicCard {
  id: string;
  title: string;
  level: string;
  summary: string;
  words: string;
}
export interface GrammarBlock {
  id: string;
  name: string;
  summary: string;
  topics: TopicCard[];
}
export interface Topic {
  id: string;
  title: string;
  block: string;
  level: string;
  summary: string;
  when: string[];
  form: [string, string][];
  table?: { head: string[]; rows: string[][] };
  examples: [string, string][];
  mistakes: [string, string, string][];
  related: { id: string; title: string }[];
}
export interface Phrasal {
  id: string;
  verb: string;
  level: string;
  type: string;
  meaning: string;
  en: string;
  es: string;
}
export interface Irregular {
  id: string;
  base: string;
  past: string;
  participle: string;
  meaning: string;
}

@Injectable({ providedIn: 'root' })
export class Grammar {
  private readonly http = inject(HttpClient);

  guide = () => firstValueFrom(this.http.get<{ blocks: GrammarBlock[] }>('/api/grammar'));
  topic = (id: string) => firstValueFrom(this.http.get<Topic>(`/api/grammar/topics/${encodeURIComponent(id)}`));
  phrasals = () => firstValueFrom(this.http.get<Phrasal[]>('/api/grammar/phrasal-verbs'));
  irregulars = () => firstValueFrom(this.http.get<Irregular[]>('/api/grammar/irregular-verbs'));
}

/** For searching: without capitals or accents. */
export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
