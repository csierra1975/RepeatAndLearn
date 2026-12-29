import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Level } from './api';
import type { GroupKind, GroupProgress } from './ranking';

export * from './ranking';

/** The three kinds, as they are explained when one is created. */
export const GROUP_KINDS = [
  {
    id: 'normal', name: 'Normal', picture: 'normal', what: 'Para aprender en compañía',
    does: ['Compartes frases, situaciones y actividades', 'Pueden ser tuyas o del market', 'Cada persona las practica a su ritmo'],
    icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.5.7 4 2.5 4 5.6',
    warning: '',
  },
  {
    id: 'teaching', name: 'Teaching', picture: 'teaching', what: 'Para dar clase',
    does: ['Todo lo del grupo normal', 'Ves por dónde va cada persona', 'Ves qué ha estudiado y a qué ritmo'],
    icon: 'M2 9l10-5 10 5-10 5zM6 11.5V17c3 2.5 9 2.5 12 0v-5.5M22 9v6',
    warning: 'Quien enseña verá tu progreso',
  },
  {
    id: 'ranking', name: 'Ranking', picture: 'ranking', what: 'Para competir y animarse',
    does: ['Todo lo del grupo normal', 'Una clasificación que ve todo el grupo', 'Cada persona ve cómo van las demás'],
    icon: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v4M8 21h8M9 21c0-2 1-3 3-3s3 1 3 3',
    warning: 'El grupo verá tu puesto, tus puntos y tu tiempo',
  },
] as const;

export const kindOf = (id: GroupKind) => GROUP_KINDS.find((kind) => kind.id === id)!;

/** One drawing for each kind, the files of public/grupos. */
export const pictureOf = (kind: GroupKind) => `/grupos/${kindOf(kind).picture}.svg`;
export const peopleCount = (total: number) => (total === 1 ? '1 persona' : `${total} personas`);

export interface GroupSummary {
  id: string;
  name: string;
  kind: GroupKind;
  language: string;
  mine: boolean;
  people: number;
  items: number;
  /** Something has changed since the person last looked. */
  changes: boolean;
}

export interface GroupNews {
  groups: { id: string; name: string }[];
  invites: number;
}

export interface Invitation {
  id: string;
  name: string;
  kind: GroupKind;
  from: string;
  people: number;
}

/** Something that can be put in a group, or is in it: a list of phrases, a situation or an activity. */
export interface Shareable {
  bookId: string | null;
  activityId: string | null;
  title: string;
  collection: string | null;
  number: number | null;
  level: Level | string;
  language: string;
  situation: boolean | null;
  standard: boolean | null;
  phrases: number | null;
  exercises: number | null;
  /** About how long an activity takes. */
  seconds?: number;
  /** Seconds it takes to say once each phrase of a list. */
  spoken?: number | null;
}

export interface SharedItem extends Shareable {
  id: number;
  by: string;
  mine: boolean;
  removable: boolean;
  isNew: boolean;
}

export interface Group {
  id: string;
  name: string;
  kind: GroupKind;
  language: string;
  mine: boolean;
  changes: boolean;
  /** When it last changed, to say up to where it has been seen. */
  changedAt: string;
  people: { id: string; name: string; owner: boolean; me: boolean; isNew: boolean }[];
  invited: string[];
  items: SharedItem[];
}

@Injectable({ providedIn: 'root' })
export class Groups {
  private readonly http = inject(HttpClient);
  private readonly of = (id: string, ...rest: string[]) => ['/api/groups', ...[id, ...rest].map(encodeURIComponent)].join('/');

  list = () => firstValueFrom(this.http.get<{ groups: GroupSummary[]; invites: Invitation[] }>('/api/groups'));
  news = () => firstValueFrom(this.http.get<GroupNews>('/api/groups/news'));
  seen = (id: string, until: string) => firstValueFrom(this.http.post(this.of(id, 'seen'), { until }));
  get = (id: string) => firstValueFrom(this.http.get<Group>(this.of(id)));
  create = (group: { name: string; language: string; kind: GroupKind }) => firstValueFrom(this.http.post<{ id: string }>('/api/groups', group));
  progress = (id: string) => {
    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return firstValueFrom(this.http.get<GroupProgress>(this.of(id, 'progress'), { params: { day, zone: Intl.DateTimeFormat().resolvedOptions().timeZone } }));
  };
  remove = (id: string) => firstValueFrom(this.http.delete(this.of(id)));
  invite = (id: string, email: string) => firstValueFrom(this.http.post(this.of(id, 'invites'), { email }));
  uninvite = (id: string, email: string) => firstValueFrom(this.http.delete(this.of(id, 'invites'), { body: { email } }));
  accept = (id: string) => firstValueFrom(this.http.post(this.of(id, 'accept'), {}));
  decline = (id: string) => firstValueFrom(this.http.post(this.of(id, 'decline'), {}));
  removePerson = (id: string, user: string) => firstValueFrom(this.http.delete(this.of(id, 'members', user)));
  available = (id: string) => firstValueFrom(this.http.get<Shareable[]>(this.of(id, 'available')));
  share = (id: string, { bookId, activityId }: Shareable) =>
    firstValueFrom(this.http.post(this.of(id, 'items'), bookId ? { bookId } : { activityId }));
  unshare = (id: string, item: number) => firstValueFrom(this.http.delete(this.of(id, 'items', String(item))));
}
