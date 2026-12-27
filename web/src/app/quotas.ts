// How many things the person can create. The screens only offer to create what there is room for; the
// server checks it again, whatever the screen shows.
import { HttpClient } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type QuotaKind = 'lists' | 'situations' | 'activities' | 'courses';
type Quotas = Record<QuotaKind, { used: number; max: number }>;

export const QUOTA_KINDS: { id: QuotaKind; name: string }[] = [
  { id: 'lists', name: 'Listas de frases' },
  { id: 'situations', name: 'Situaciones' },
  { id: 'activities', name: 'Actividades' },
  { id: 'courses', name: 'Aprendizajes' },
];

/** The highest number that can be set for each kind, as the server has it. */
export const HIGHEST_QUOTA: Record<QuotaKind, number> = { lists: 1000, situations: 1000, activities: 200, courses: 50 };

const WORDS: Record<QuotaKind, { many: string; feminine: boolean }> = {
  lists: { many: 'listas de frases', feminine: true },
  situations: { many: 'situaciones', feminine: true },
  activities: { many: 'actividades', feminine: true },
  courses: { many: 'aprendizajes', feminine: false },
};

function fullMessage(kind: QuotaKind, max: number): string {
  const { many, feminine } = WORDS[kind];
  if (!max) return `Por ahora tu cuenta no puede crear ${many}.`;
  return `Ya has creado el máximo de ${many} (${max}). Si quieres crear ${feminine ? 'otra' : 'otro'}, borra antes ${feminine ? 'alguna' : 'alguno'} de ${feminine ? 'las' : 'los'} que tienes.`;
}

/** To call where a component is created. */
export function injectQuotas() {
  // Undefined while they are on their way; null if they could not be asked for.
  const found = signal<Quotas | null | undefined>(undefined);
  firstValueFrom(inject(HttpClient).get<Quotas>('/api/quotas')).then(
    (quotas) => found.set(quotas),
    () => found.set(null),
  );
  return {
    /** Whether to offer to create one. Not knowing, it is offered and the server answers. */
    room(kind: QuotaKind): boolean {
      const all = found();
      return all === null || (!!all && all[kind].used < all[kind].max);
    },
    /** What to say when there is no room; empty when there is. */
    full(kind: QuotaKind): string {
      const one = found()?.[kind];
      return one && one.used >= one.max ? fullMessage(kind, one.max) : '';
    },
  };
}
