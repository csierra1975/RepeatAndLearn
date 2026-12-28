import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Plan } from './study-plan';

@Injectable({ providedIn: 'root' })
export class StudyPlans {
  private readonly http = inject(HttpClient);
  private url = (course: string) => `/api/courses/${encodeURIComponent(course)}/plan`;

  get = async (course: string) => (await firstValueFrom(this.http.get<{ plan: Plan | null }>(this.url(course)))).plan;
  save = async (course: string, plan: Plan) => (await firstValueFrom(this.http.put<{ plan: Plan }>(this.url(course), plan))).plan;
  remove = (course: string) => firstValueFrom(this.http.delete(this.url(course)));
}
