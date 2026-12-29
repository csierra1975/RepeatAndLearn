// What is told of how people are doing in a group, and the order of a classification. Without Angular, so it
// can be tested alone.
export type GroupKind = 'normal' | 'teaching' | 'ranking';

export type Period = 'week' | 'all';

/** What has been studied in what a group shares. */
export interface Amount {
  points: number;
  seconds: number;
}

export interface GroupPerson {
  id: string;
  name: string;
  me: boolean;
  owner: boolean;
  week: Amount;
  all: Amount;
  /** Only in a «teaching» group. */
  lastDay?: string | null;
  rhythm?: string | null;
  items?: { id: number; percent: number; done: number; total: number; score: number | null }[];
}

export interface GroupProgress {
  kind: GroupKind;
  mine: boolean;
  people: GroupPerson[];
}

/** By points and then by time, each with their place: those who are level share it. */
export function placed(people: GroupPerson[], period: Period) {
  const order = (a: GroupPerson, b: GroupPerson) => b[period].points - a[period].points || b[period].seconds - a[period].seconds;
  const sorted = [...people].sort((a, b) => order(a, b) || a.name.localeCompare(b.name));
  return sorted.map((person) => ({ person, place: sorted.findIndex((other) => order(other, person) === 0) + 1 }));
}
