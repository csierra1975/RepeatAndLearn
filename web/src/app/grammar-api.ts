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
export type GuideLang = 'es' | 'en';
export interface TopicText {
  title: string;
  block: string;
  summary: string;
  when: string[];
  form: [string, string][];
  why: string[];
  table?: { head: string[]; rows: string[][] };
  /** How many audio pieces each paragraph has. */
  parts: Record<string, number>;
}
export interface Topic {
  id: string;
  level: string;
  examples: [string, string][];
  mistakes: [string, string][];
  es: TopicText;
  en: TopicText;
  related: { id: string; es: string; en: string }[];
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
export interface Idiom {
  id: string;
  text: string;
  level: string;
  meaning: string;
  en: string;
  es: string;
}
export interface Match {
  topics: { id: string; title: string; level: string }[];
  expressions: { key: string; text: string; meaning: string }[];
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
  idioms = () => firstValueFrom(this.http.get<Idiom[]>('/api/grammar/idioms'));
  match = (text: string) => firstValueFrom(this.http.get<Match>('/api/grammar/match', { params: { text } }));
  irregulars = () => firstValueFrom(this.http.get<Irregular[]>('/api/grammar/irregular-verbs'));
}

/** For searching: without capitals or accents. */
export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
