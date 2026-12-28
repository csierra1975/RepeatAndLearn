// What has become of each task of a study guide. Only the database reads it, so it can be tested alone.

/** «a-tiempo» and «con-retraso» are done; «atrasada» can still be recovered this week, «no-hecha» no longer. */
export type State = 'a-tiempo' | 'con-retraso' | 'no-hecha' | 'atrasada' | 'hoy' | 'pendiente';
export interface Tracked {
  day: string;
  minute: number;
  kind: string;
  item: string;
  from: number;
  to: number;
  /** How much of the task has been done, in percent of the whole thing. */
  done: number;
  state: State;
}
/** Something practised on a day: how much of the whole thing, in percent. */
export interface Work {
  day: string;
  kind: string;
  item: string;
  amount: number;
}

/** A page of a list of three leaves 33.3 %: a task of 34 % is done with it. */
const MARGIN = 1;

/** The Sunday of the week of a day: a task can be recovered until then. */
export function sunday(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + ((7 - date.getUTCDay()) % 7));
  return date.toISOString().slice(0, 10);
}

/**
 * Each piece of work goes to the oldest task of the same thing that is still open that day, also one of the
 * days to come. What is left over goes to the next one, so going through something twice counts twice.
 * `tasks` come ordered by day and time.
 */
export function track(tasks: Omit<Tracked, 'done' | 'state'>[], work: Work[], today: string): Tracked[] {
  const all = tasks.map((task) => ({ ...task, done: 0, on: '' }));
  for (const piece of [...work].sort((a, b) => a.day.localeCompare(b.day))) {
    let left = piece.amount;
    for (const task of all) {
      if (left <= 0) break;
      if (task.kind !== piece.kind || task.item !== piece.item || task.on || piece.day > sunday(task.day)) continue;
      const size = task.to - task.from;
      const used = Math.min(left, size - task.done);
      task.done += used;
      left -= used;
      if (size - task.done < MARGIN) {
        task.done = size;
        task.on = piece.day;
      }
    }
  }
  return all.map(({ on, ...task }) => ({
    ...task,
    done: Math.round(task.done),
    state: on
      ? on <= task.day ? 'a-tiempo' : 'con-retraso'
      : task.day === today ? 'hoy' : task.day > today ? 'pendiente' : sunday(task.day) < today ? 'no-hecha' : 'atrasada',
  }));
}
