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
