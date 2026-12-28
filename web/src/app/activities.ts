import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ICONS } from './icon';

export const ACTIVITY_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const COLORS = ['verde', 'azul', 'morado', 'rosa', 'naranja', 'grafito'];
/** A gap to fill in, inside a text. */
export const GAP = '___';

type Why = { why?: string };
interface Common {
  title: string;
  about: string;
  instruction: string;
  why?: string;
  grammar?: string;
}
export type Exercise = Common &
  (
    | { type: 'huecos'; items: ({ text: string; answers: string[][] } & Why)[]; bank?: string[]; extra?: string[] }
    | { type: 'elegir'; items: ({ text: string; options: string[]; answer: string } & Why)[] }
    | { type: 'unir'; pairs: [string, string][] }
    | { type: 'ordenar'; items: ({ hint?: string; answer: string[]; end?: string; extra?: string[] } & Why)[] }
    | { type: 'transformar'; items: ({ from: string; key: string; words?: [number, number]; text: string; answers: string[] } & Why)[] }
    | { type: 'corregir'; items: ({ text: string; wrong: string; answers: string[] } & Why)[] }
    | { type: 'clasificar'; groups: Record<string, string[]>; speak?: boolean }
    | { type: 'dictado'; items: ({ text: string } & Why)[] }
    | { type: 'comprender'; text: string; listen?: boolean; items: ({ question: string; options: string[]; answer: string } & Why)[] }
    | { type: 'hablar'; turns: Turn[] }
  );
export type Turn = { app: string; you?: undefined } | { app?: undefined; you: string; ask: string; must?: string[] };
export type ExerciseType = Exercise['type'];
export type Of<T extends ExerciseType> = Extract<Exercise, { type: T }>;

export const TYPES: Record<ExerciseType, { name: string; icon: string }> = {
  huecos: { name: 'Huecos', icon: ICONS.gaps },
  elegir: { name: 'Elegir', icon: ICONS.choose },
  unir: { name: 'Unir', icon: ICONS.match },
  ordenar: { name: 'Ordenar', icon: ICONS.order },
  transformar: { name: 'Transformar', icon: ICONS.transform },
  corregir: { name: 'Corregir', icon: ICONS.edit },
  clasificar: { name: 'Clasificar', icon: ICONS.sort },
  dictado: { name: 'Dictado', icon: ICONS.listen },
  comprender: { name: 'Comprender', icon: ICONS.book },
  hablar: { name: 'Hablar', icon: ICONS.voice },
};
/** Of an exercise whose type may not exist. */
export const typeOf = (type: ExerciseType | null) => (type ? TYPES[type] : { name: 'Sin tipo', icon: ICONS.help });

export interface Outline {
  type: ExerciseType | null;
  title: string;
  /** What has to be put right before it can be done. */
  problem: string | null;
  /** About how long it takes. */
  seconds: number;
}
export interface ActivityExercise extends Outline {
  id: string;
  /** As in the file; only sure to be an Exercise when there is no problem. */
  content: Exercise;
  /** The sentences that can be heard once it is done. */
  clips: string[];
  /** The title of its topic of the grammar guide. */
  guide: string | null;
  mark: { good: number; total: number } | null;
}
export interface ActivityDetails {
  title: string;
  subtitle: string;
  description: string;
  level: string;
  color: string;
}
export interface Activity extends ActivityDetails {
  id: string;
  /** A copy of one of the market: it cannot be changed. */
  fromMarket: boolean;
  /** One's own in the market; null when it has never been published. */
  listing: ActivityListing | null;
  downloadable: boolean;
  /** Who shares it in a group, when it is somebody else's. */
  sharedBy: string | null;
  language: string;
  exercises: ActivityExercise[];
}
export interface ActivityListing {
  published: boolean;
  /** Taken down while it is looked at. */
  removed: boolean;
  /** Changed since it was published. */
  changed: boolean;
}
/** One a person has published in the market. */
export interface SharedActivity {
  id: string;
  title: string;
  subtitle: string;
  level: string;
  language: string;
  color: string;
  types: ExerciseType[];
  exercises: number;
  /** About how long it takes. */
  seconds: number;
  author: string;
  own: boolean;
  added: boolean;
}
export interface ActivitySummary extends Omit<ActivityDetails, 'description'> {
  id: string;
  language: string;
  types: ExerciseType[];
  ready: number;
  /** A copy of one of the market: it cannot be changed. */
  fromMarket: boolean;
  /** Whether it is in the market now. */
  published: boolean;
  problems: number;
  /** About how long it takes. */
  seconds: number;
  done: number;
  good: number;
  total: number;
}
export type ActivityReading = ActivityDetails & { language: string; exercises: Outline[] };
/** One made by RepeatAndLearn, to add to one's own. */
export type ReadyActivity = ActivityReading & { name: string; added: boolean };

export interface Marked {
  ok: boolean;
  answer: string;
  words?: { word: string; ok: boolean }[];
}
export interface ExerciseMark {
  good: number;
  total: number;
  items: Marked[];
}
export interface Heard {
  heard: string;
  answer: string[] | null;
  repeated: { score: number; words: { word: string; ok: boolean }[] } | null;
}

@Injectable({ providedIn: 'root' })
export class Activities {
  private readonly http = inject(HttpClient);
  private readonly of = (id: string, ...rest: string[]) => ['/api/activities', id, ...rest].map((part, i) => (i ? encodeURIComponent(part) : part)).join('/');

  list = () => firstValueFrom(this.http.get<ActivitySummary[]>('/api/activities'));
  /** The ready-made ones: the market of activities. */
  ready = () => firstValueFrom(this.http.get<ReadyActivity[]>('/api/activities/ready'));
  addReady = (name: string) => firstValueFrom(this.http.post<{ id: string }>(this.of('ready', name), {}));
  publish = (id: string) => firstValueFrom(this.http.put<{ listing: ActivityListing }>(this.of(id, 'market'), {}));
  unpublish = (id: string) => firstValueFrom(this.http.delete<{ listing: ActivityListing }>(this.of(id, 'market')));
  /** Those people have published. */
  shared = () => firstValueFrom(this.http.get<SharedActivity[]>('/api/market/activities'));
  addShared = (id: string) => firstValueFrom(this.http.post<{ id: string }>(`/api/market/activities/${encodeURIComponent(id)}/copy`, {}));
  report = (id: string, reason: string) => firstValueFrom(this.http.post(`/api/market/activities/${encodeURIComponent(id)}/report`, { reason }));
  get = (id: string) => firstValueFrom(this.http.get<Activity>(this.of(id)));
  /** What is in a file, without keeping it. */
  read = (content: string) => firstValueFrom(this.http.post<ActivityReading>('/api/activities/read', { content }));
  create = (content: string) => firstValueFrom(this.http.post<{ id: string }>('/api/activities', { content }));
  update = (id: string, details: ActivityDetails) => firstValueFrom(this.http.put<Activity>(this.of(id), details));
  remove = (id: string) => firstValueFrom(this.http.delete(this.of(id)));
  restart = (id: string) => firstValueFrom(this.http.delete(this.of(id, 'marks')));
  exportUrl = (id: string) => this.of(id, 'export');

  add = (id: string, content: string) => firstValueFrom(this.http.post<Activity>(this.of(id, 'exercises'), { content }));
  order = (id: string, ids: string[]) => firstValueFrom(this.http.put<Activity>(this.of(id, 'order'), { ids }));
  removeExercise = (id: string, exercise: string) => firstValueFrom(this.http.delete<Activity>(this.of(id, 'exercises', exercise)));
  tryExercise = (id: string, content: object) =>
    firstValueFrom(this.http.post<{ exercise: Exercise; problem?: undefined } | { problem: string }>(this.of(id, 'try'), content));
  saveExercise = (id: string, exercise: string, content: object) =>
    firstValueFrom(this.http.put<Activity>(this.of(id, 'exercises', exercise), content));

  check = (id: string, exercise: string, answers: string[]) =>
    firstValueFrom(this.http.post<ExerciseMark>(this.of(id, 'exercises', exercise, 'check'), { answers }));
  audioUrl = (id: string, exercise: string, clip: number) => this.of(id, 'exercises', exercise, 'audio', String(clip));
  voice = (id: string, exercise: string, audio: Blob, what: { item: number } | { clip: number } | object = {}) =>
    firstValueFrom(
      this.http.post<Heard>(this.of(id, 'exercises', exercise, 'voice'), audio, { params: { ...what }, headers: { 'content-type': 'audio/wav' } }),
    );
}
