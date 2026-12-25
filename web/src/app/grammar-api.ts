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
/** A language with a guide. */
export type Target = 'en' | 'fr' | 'de' | 'nl';
/** What the guide is read in: Spanish, or the language being learned. */
export type GuideText = 'es' | 'original';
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
  lang: Target;
  level: string;
  examples: [string, string][];
  mistakes: [string, string][];
  es: TopicText;
  original: TopicText;
  related: { id: string; es: string; original: string }[];
}
/** A phrasal verb, an idiom, a verb with its preposition… `key` is what it is saved with ('phrasal:give-up'). */
export interface Expression {
  key: string;
  text: string;
  level: string;
  type?: string;
  meaning: string;
  example: string;
  es: string;
  /** How it sounds; only the English ones have it. */
  ipa?: string;
}
export interface Sound {
  id: string;
  symbol: string;
  word: string;
  /** The letters of the word that make the sound. */
  mark: string;
  tip: string;
  hard: boolean;
  description: string;
  like: string;
  steps: string[];
  mistake: string;
  words: [string, string, string][];
  pairs: [string, string][];
  voiced?: boolean;
  see?: [string, string];
}
export interface SoundGroup {
  name: string;
  sounds: Sound[];
}
export interface Match {
  topics: { id: string; title: string; level: string }[];
  expressions: { key: string; text: string; meaning: string }[];
}
export interface Irregular {
  id: string;
  title: string;
  /** Tenses with their forms; English verbs have all of theirs in the title. */
  lines: [string, string][];
  meaning: string;
}

@Injectable({ providedIn: 'root' })
export class Grammar {
  private readonly http = inject(HttpClient);

  guide = (lang: Target) => this.get<{ blocks: GrammarBlock[] }>('', { lang });
  topic = (id: string) => this.get<Topic>(`/topics/${encodeURIComponent(id)}`);
  expressions = (lang: Target) => this.get<Expression[]>('/expressions', { lang });
  match = (text: string, lang: Target) => this.get<Match>('/match', { text, lang });
  irregulars = (lang: Target) => this.get<Irregular[]>('/irregular-verbs', { lang });

  phonetics = () => this.get<SoundGroup[]>('/phonetics');

  private get<T>(path: string, params: Record<string, string> = {}) {
    return firstValueFrom(this.http.get<T>(`/api/grammar${path}`, { params }));
  }
}

/** For searching: without capitals or accents. */
export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** The audio of a sound on its own, or of one of the words of its page. */
export const soundAudio = (id: string, word?: string) =>
  `/api/grammar/phonetics/${encodeURIComponent(id)}/audio${word === undefined ? '' : `?word=${encodeURIComponent(word)}`}`;
