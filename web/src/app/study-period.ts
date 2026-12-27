// The sums behind «Mi progreso». Days are written YYYY-MM-DD. Without Angular, so it can be tested alone.
import type { StudyKind } from './study-kind';

export interface StudyDay {
  day: string;
  /** 0 for a day studied before the time was counted. */
  seconds: number;
}
export interface StudyEntry {
  day: string;
  kind: StudyKind;
  item: string;
  seconds: number;
  title: string | null;
  number: number | null;
}
export interface StudyData {
  languages: string[];
  days: StudyDay[];
  entries: StudyEntry[];
  attempts: { day: string; item: string; attempts: number; score: number }[];
  practised: { day: string; count: number }[];
}
export type Period = 'semana' | 'mes' | 'ano';

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addDays = (day: string, count: number) => iso(Date.parse(day) + count * DAY);
/** 0 for Monday. */
export const weekday = (day: string) => (new Date(day).getUTCDay() + 6) % 7;

export function rangeOf(period: Period, day: string): { from: string; to: string } {
  const [year, month] = day.split('-').map(Number) as [number, number];
  if (period === 'semana') {
    const from = addDays(day, -weekday(day));
    return { from, to: addDays(from, 6) };
  }
  if (period === 'ano') return { from: `${year}-01-01`, to: `${year}-12-31` };
  return { from: iso(Date.UTC(year, month - 1, 1)), to: iso(Date.UTC(year, month, 0)) };
}

/** A day of the period before or after. */
export function shift(period: Period, day: string, step: 1 | -1): string {
  const { from, to } = rangeOf(period, day);
  return step < 0 ? addDays(from, -1) : addDays(to, 1);
}

export function daysOf({ from, to }: { from: string; to: string }): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Days in a row with something studied, now and at best. Today does not break it while nothing is done yet. */
export function streaks(studied: readonly string[], today: string) {
  const all = new Set(studied);
  let now = 0;
  for (let day = all.has(today) ? today : addDays(today, -1); all.has(day); day = addDays(day, -1)) now++;
  let best = 0;
  let run = 0;
  let before = '';
  for (const day of [...all].sort()) {
    run = before && addDays(before, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    before = day;
  }
  return { now, best };
}

export const minutes = (seconds: number) => (seconds ? Math.max(1, Math.round(seconds / 60)) : 0);

/** «25 min», «2 h 5 min». */
export function duration(seconds: number) {
  const all = minutes(seconds);
  const hours = Math.floor(all / 60);
  if (!hours) return `${all} min`;
  return all % 60 ? `${hours} h ${all % 60} min` : `${hours} h`;
}

/** The colour of a day: from 0, nothing, to 4, 45 minutes or more. */
export function level(seconds: number | undefined) {
  if (seconds === undefined) return 0;
  const all = seconds / 60;
  return all < 15 ? 1 : all < 30 ? 2 : all < 45 ? 3 : 4;
}

export interface Share {
  name: string;
  seconds: number;
  percent: number;
  /** Of the longest one, for the bar. */
  width: number;
}

/** Adds up by name, the longest first; with `most`, the rest go together. */
export function shares(entries: { name: string; seconds: number }[], most = Infinity, rest = 'Otros'): Share[] {
  const sums = new Map<string, number>();
  for (const { name, seconds } of entries) sums.set(name, (sums.get(name) ?? 0) + seconds);
  let list = [...sums].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds);
  if (list.length > most) {
    list = [...list.slice(0, most - 1), { name: rest, seconds: list.slice(most - 1).reduce((all, one) => all + one.seconds, 0) }];
  }
  const total = list.reduce((all, one) => all + one.seconds, 0);
  const longest = Math.max(...list.map((one) => one.seconds));
  return list.map((one) => ({ ...one, percent: Math.round((100 * one.seconds) / total), width: (100 * one.seconds) / longest }));
}

/** The top of the axis of a chart of minutes, in three equal steps. */
export function axisTop(most: number) {
  return [15, 30, 60, 90, 120, 180, 240, 360, 480, 600, 900].find((top) => top >= most) ?? Math.ceil(most / 300) * 300;
}
