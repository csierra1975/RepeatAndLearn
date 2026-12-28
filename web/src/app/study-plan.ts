// The sums of the study guide: its calendar, how long each bar takes and where each one goes. Without Angular,
// so it can be tested alone.
import { addDays, rangeOf, weekday } from './study-period';

export type TaskKind = 'book' | 'activity' | 'card';
export interface PlanTask {
  day: string;
  /** Minutes since midnight. */
  minute: number;
  kind: TaskKind;
  item: string;
  /** The part that is done that day, in percent. */
  from: number;
  to: number;
}
export interface Plan {
  starts: string;
  ends: string;
  tasks: PlanTask[];
}
/** What has become of a task: done, still recoverable this week, lost, or to come. */
export type State = 'a-tiempo' | 'con-retraso' | 'no-hecha' | 'atrasada' | 'hoy' | 'pendiente';
export type TrackedTask = PlanTask & { done: number; state: State };
export interface Progress {
  today: string;
  starts: string;
  ends: string;
  tasks: TrackedTask[];
}
export const STATES: Record<State, string> = {
  'a-tiempo': 'Hecha a tiempo', 'con-retraso': 'Hecha con retraso', 'no-hecha': 'No hecha', atrasada: 'Atrasada', hoy: 'Para hoy', pendiente: 'Pendiente',
};
/** Tells a task apart from the others: it changes when the bar is moved or stretched. */
export const taskId = (task: PlanTask) => [task.day, task.minute, keyOf(task), task.from, task.to].join(' ');

/** How much of what was planned up to today is done, by time, in percent; null while nothing was due. */
export function toDate(tasks: TrackedTask[], today: string, seconds: (key: string) => number): number | null {
  let due = 0;
  let done = 0;
  for (const task of tasks) {
    if (task.day > today) continue;
    const whole = seconds(keyOf(task));
    due += whole * (task.to - task.from);
    done += whole * task.done;
  }
  return due ? Math.floor((done / due) * 100) : null;
}

export type View = 'dia' | 'semana' | 'mes' | 'ano';

export const FIRST_MINUTE = 8 * 60;
export const LAST_MINUTE = 20 * 60;
/** Bars start and are moved by quarters of an hour. */
export const STEP = 15;

export const keyOf = (task: Pick<PlanTask, 'kind' | 'item'>) => `${task.kind} ${task.item}`;

/** Minutes that part of something takes, when the whole of it takes `seconds`. */
export const minutesOf = (seconds: number, task: Pick<PlanTask, 'from' | 'to'>) =>
  Math.max(1, Math.round((seconds * (task.to - task.from)) / 100 / 60));

/** A time for a bar, inside the calendar and on a quarter of an hour. */
export const snap = (minute: number) =>
  Math.min(LAST_MINUTE - STEP, Math.max(FIRST_MINUTE, Math.round(minute / STEP) * STEP));

export const clock = (minute: number) => `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`;

/** «09:30» as minutes; null when it is not a time of the calendar. */
export function minuteOf(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[2]) < 60 && minute >= FIRST_MINUTE && minute < LAST_MINUTE ? minute : null;
}

/** The days a view shows around one of them. */
export function daysOf(view: View, day: string): string[] {
  const { from, to } = view === 'dia' ? { from: day, to: day } : rangeOf(view, day);
  const days: string[] = [];
  for (let next = from; next <= to; next = addDays(next, 1)) days.push(next);
  return days;
}

/** The day shown after going one view back or forth. */
export function moved(view: View, day: string, step: -1 | 1): string {
  if (view === 'dia') return addDays(day, step);
  if (view === 'semana') return addDays(day, 7 * step);
  const { from, to } = rangeOf(view, day);
  return step < 0 ? addDays(from, -1) : addDays(to, 1);
}

/** The first Monday-to-Sunday weeks of a new guide: eight of them from the day it starts. */
export const defaultEnd = (starts: string) => addDays(starts, 7 * 8 - 1 - weekday(starts));

/** The first part of something that no bar does yet; null when all of it is planned. */
export function missing(tasks: PlanTask[], key: string): { from: number; to: number } | null {
  const done = tasks.filter((task) => keyOf(task) === key).sort((a, b) => a.from - b.from);
  let end = 0;
  for (const task of done) {
    if (task.from > end) return { from: end, to: task.from };
    end = Math.max(end, task.to);
  }
  return end < 100 ? { from: end, to: 100 } : null;
}

/** How much of something is planned at least once, in percent. */
export function planned(tasks: PlanTask[], key: string): number {
  let total = 0;
  let end = 0;
  for (const task of tasks.filter((one) => keyOf(one) === key).sort((a, b) => a.from - b.from)) {
    total += Math.max(0, task.to - Math.max(end, task.from));
    end = Math.max(end, task.to);
  }
  return total;
}

const before = (a: PlanTask, b: PlanTask) => a.day.localeCompare(b.day) || a.minute - b.minute;

/** The bars that do again something an earlier one has already done. */
export function repetitions(tasks: PlanTask[]): Set<PlanTask> {
  const again = new Set<PlanTask>();
  const done = new Map<string, PlanTask[]>();
  for (const task of [...tasks].sort(before)) {
    const earlier = done.get(keyOf(task)) ?? [];
    if (earlier.some((one) => one.from < task.to && task.from < one.to)) again.add(task);
    done.set(keyOf(task), [...earlier, task]);
  }
  return again;
}

/** Bars of one day that overlap are put side by side: the lane of each one and how many its group has. */
export function lanes<T>(bars: T[], span: (bar: T) => { start: number; end: number }): Map<T, { lane: number; of: number }> {
  const result = new Map<T, { lane: number; of: number }>();
  let group: T[] = [];
  let ends: number[] = [];
  let groupEnd = 0;
  const close = () => {
    for (const bar of group) result.get(bar)!.of = ends.length;
    group = [];
    ends = [];
  };
  for (const bar of [...bars].sort((a, b) => span(a).start - span(b).start)) {
    const { start, end } = span(bar);
    if (start >= groupEnd) close();
    let lane = ends.findIndex((free) => free <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = end;
    groupEnd = Math.max(group.length ? groupEnd : 0, end);
    group.push(bar);
    result.set(bar, { lane, of: 1 });
  }
  close();
  return result;
}

/**
 * Shares what is not done among the days left until the end, in the same order and on the days of the week
 * already used. `done` says how much of each task is done; what is done stays where it was.
 */
export function reorganized<T extends PlanTask>(
  tasks: T[], done: (task: T) => number, from: string, ends: string, seconds: (key: string) => number,
): { tasks: T[]; moved: number; most: number; before: number } | null {
  const load = (list: PlanTask[]) => {
    const days = new Map<string, number>();
    for (const task of list) days.set(task.day, (days.get(task.day) ?? 0) + minutesOf(seconds(keyOf(task)), task));
    return Math.max(0, ...days.values());
  };
  const kept: T[] = [];
  const open: T[] = [];
  for (const task of [...tasks].sort(before)) {
    const part = Math.min(done(task), task.to - task.from);
    if (part >= task.to - task.from) kept.push(task);
    else if (part > 0) {
      kept.push({ ...task, to: task.from + part });
      open.push({ ...task, from: task.from + part });
    } else open.push(task);
  }
  const used = new Set(tasks.map((task) => weekday(task.day)));
  const all: string[] = [];
  for (let day = from; day <= ends; day = addDays(day, 1)) all.push(day);
  const usual = all.filter((day) => used.has(weekday(day)));
  const days = usual.length ? usual : all;
  if (!days.length) return null;

  const sizes = open.map((task) => minutesOf(seconds(keyOf(task)), task));
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const free = new Map<string, number>();
  let gone = 0;
  const placed = open.map((task, index) => {
    const day = days[Math.min(days.length - 1, Math.floor(((gone + sizes[index]! / 2) / total) * days.length))]!;
    gone += sizes[index]!;
    const minute = snap(Math.max(task.minute, free.get(day) ?? 0));
    free.set(day, Math.ceil((minute + sizes[index]!) / STEP) * STEP);
    return { ...task, day, minute };
  });
  return { tasks: [...kept, ...placed], moved: placed.length, most: load(placed), before: load(tasks) };
}
