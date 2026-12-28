import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { localDay } from './api';
import type { Plan, Progress } from './study-plan';

@Injectable({ providedIn: 'root' })
export class StudyPlans {
  private readonly http = inject(HttpClient);
  private url = (course: string) => `/api/courses/${encodeURIComponent(course)}/plan`;

  get = async (course: string) => (await firstValueFrom(this.http.get<{ plan: Plan | null }>(this.url(course)))).plan;
  save = async (course: string, plan: Plan) => (await firstValueFrom(this.http.put<{ plan: Plan }>(this.url(course), plan))).plan;
  /** The aprendizajes that have a guide. */
  list = async () => (await firstValueFrom(this.http.get<{ courses: { id: string; title: string }[] }>('/api/plans'))).courses;
  progress = async (course: string) => {
    const params = { day: localDay(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    return (await firstValueFrom(this.http.get<{ progress: Progress | null }>(`${this.url(course)}/progress`, { params }))).progress;
  };
  remove = (course: string) => firstValueFrom(this.http.delete(this.url(course)));
}
