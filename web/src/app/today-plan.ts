import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Courses, Session, errorMessage } from './api';
import { Groups } from './groups';
import { Item, groupItems, planItems } from './study-items';
import { STATES, TrackedTask, keyOf, minutesOf, toDate } from './study-plan';
import { PlanOf, StudyPlans } from './study-plan-api';

interface Guide {
  id: string;
  /** What the pages opened from it need to know. */
  query: Record<string, string>;
  title: string;
  percent: number | null;
  /** The day it starts, while it has not. */
  starts: string | null;
  /** Whether something of today is left that is done page by page. */
  pages: boolean;
  tasks: { task: TrackedTask; item: Item; minutes: number; link: string[] }[];
}

const DATE = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const PAGES = { book: '/libros', activity: '/actividades', card: '/fichas' };

/** «Hoy te toca»: what the study guides have for today and what is late but can still be done this week. */
@Component({
  selector: 'app-today-plan',
  imports: [RouterLink],
  styles: `
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    a.task { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 16px; text-align: left; }
    a.task span { display: flex; flex-direction: column; }
    a.task.done { opacity: 0.65; }
  `,
  template: `
    <p role="alert" class="error">{{ error() }}</p>
    @if (guides().length) {
      <section class="panel stack" aria-label="Hoy te toca">
        <h2>Hoy te toca</h2>
        @for (guide of guides(); track guide.id) {
          <div class="row between">
            @if (!course() && !group()) { <h3>{{ guide.title }}</h3> }
            @if (guide.percent !== null) { <span class="badge">{{ guide.percent }} % del plan a hoy</span> }
          </div>
          @if (guide.starts) {
            <p class="hint">La guía empieza el {{ guide.starts }}.</p>
          } @else {
            <ul>
              @for (one of guide.tasks; track $index) {
                <li>
                  <a class="button task" [class.done]="one.task.done >= one.task.to - one.task.from" [routerLink]="one.link" [queryParams]="guide.query">
                    <span><strong>{{ one.item.title }}</strong><small>del {{ one.task.from }} al {{ one.task.to }} % · {{ one.minutes }} min aprox.</small></span>
                    <span class="badge" [class.warn]="one.task.state === 'atrasada'">{{ states[one.task.state] }}</span>
                  </a>
                </li>
              } @empty {
                <li class="hint">Hoy no te toca nada de la guía.</li>
              }
            </ul>
            @if (guide.pages) { <p class="hint">Las listas y situaciones cuentan al hacer sus páginas enteras con «Repetir».</p> }
          }
        }
      </section>
    }
  `,
})
export class TodayPlan implements OnInit {
  /** Only the guide of this aprendizaje or of this group; all of them without either. */
  readonly course = input<string>();
  readonly group = input<string>();
  private readonly shared = inject(Groups);
  private readonly plans = inject(StudyPlans);
  private readonly courses = inject(Courses);
  private readonly session = inject(Session);
  protected readonly states = STATES;
  protected readonly guides = signal<Guide[]>([]);
  protected readonly error = signal('');

  async ngOnInit() {
    try {
      const only = this.course() ?? this.group();
      const all = (await this.plans.list()).filter((one) => !only || one.id === only);
      const guides = await Promise.all(all.map((one) => this.guide(one.of, one.id)));
      this.guides.set(guides.filter((guide) => guide !== null));
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  private async content(of: PlanOf, id: string) {
    if (of === 'groups') {
      const group = await this.shared.get(id);
      return { title: group.name, items: groupItems(group, this.session.pauses()), query: { idioma: group.language } as Record<string, string> };
    }
    const course = await this.courses.get(id);
    return { title: course.title, items: planItems(course, this.session.pauses()), query: { aprendizaje: id } as Record<string, string> };
  }

  private async guide(of: PlanOf, id: string): Promise<Guide | null> {
    const [content, progress] = await Promise.all([this.content(of, id), this.plans.progress(of, id)]);
    if (!progress) return null;
    const { today, starts, ends, tasks } = progress;
    const items = new Map(content.items.map((item) => [item.key, item]));
    const now = tasks.filter((task) => task.day === today || task.state === 'atrasada');
    // A guide that has ended says nothing more.
    if (today > ends && !now.length) return null;
    return {
      id,
      title: content.title,
      query: content.query,
      percent: toDate(tasks, today, (key) => items.get(key)?.seconds ?? 0),
      starts: today < starts ? DATE.format(new Date(`${starts}T00:00:00Z`)) : null,
      pages: now.some((task) => task.kind === 'book' && task.done < task.to - task.from),
      tasks: now.flatMap((task) => {
        const item = items.get(keyOf(task));
        if (!item) return [];
        const link = task.kind === 'book' ? [PAGES.book, item.id, 'elegir'] : [PAGES[task.kind], item.id];
        return [{ task, item, minutes: minutesOf(item.seconds, task), link }];
      }),
    };
  }
}
