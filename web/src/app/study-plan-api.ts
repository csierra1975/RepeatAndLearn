import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { localDay } from './api';
import type { Plan, Progress } from './study-plan';

/** Whose guide it is: of an aprendizaje or of a group, as the API calls them. */
export type PlanOf = 'courses' | 'groups';

@Injectable({ providedIn: 'root' })
export class StudyPlans {
  private readonly http = inject(HttpClient);
  private url = (of: PlanOf, id: string) => `/api/${of}/${encodeURIComponent(id)}/plan`;

  /** The guides of the person. */
  list = async () => (await firstValueFrom(this.http.get<{ plans: { of: PlanOf; id: string; title: string }[] }>('/api/plans'))).plans;
  get = async (of: PlanOf, id: string) => (await firstValueFrom(this.http.get<{ plan: Plan | null }>(this.url(of, id)))).plan;
  progress = async (of: PlanOf, id: string) => {
    const params = { day: localDay(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    return (await firstValueFrom(this.http.get<{ progress: Progress | null }>(`${this.url(of, id)}/progress`, { params }))).progress;
  };
  save = async (of: PlanOf, id: string, plan: Plan) => (await firstValueFrom(this.http.put<{ plan: Plan }>(this.url(of, id), plan))).plan;
  remove = (of: PlanOf, id: string) => firstValueFrom(this.http.delete(this.url(of, id)));
}
