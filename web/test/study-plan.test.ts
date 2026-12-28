import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { daysOf, defaultEnd, lanes, minuteOf, minutesOf, missing, moved, planned, reorganized, repetitions, snap, toDate, type PlanTask } from '../src/app/study-plan.js';

const task = (day: string, from = 0, to = 100, minute = 600): PlanTask => ({ day, minute, kind: 'book', item: 'a', from, to });

describe('study guide', () => {
  it('works out how long a part takes and keeps bars inside the calendar', () => {
    assert.equal(minutesOf(3600, { from: 0, to: 50 }), 30);
    assert.equal(minutesOf(10, { from: 0, to: 10 }), 1);
    assert.deepEqual([snap(100), snap(607), snap(5000)], [480, 600, 1185]);
    assert.deepEqual([minuteOf('09:30'), minuteOf('7:00'), minuteOf('20:00'), minuteOf('10:75')], [570, null, null, null]);
  });

  it('shows the days of each view and goes from one to the next', () => {
    assert.deepEqual(daysOf('semana', '2027-01-06').slice(0, 2), ['2027-01-04', '2027-01-05']);
    assert.equal(daysOf('mes', '2027-02-10').length, 28);
    assert.equal(daysOf('ano', '2027-02-10').length, 365);
    assert.equal(moved('mes', '2027-01-31', 1), '2027-02-01');
    assert.equal(moved('semana', '2027-01-06', -1), '2026-12-30');
    // Eight weeks that end on a Sunday.
    assert.equal(defaultEnd('2027-01-05'), '2027-02-28');
  });

  it('says what is left to plan and which bars do something again', () => {
    const first = task('2027-01-04', 0, 50);
    const second = task('2027-01-05', 50, 100);
    const again = task('2027-01-07');
    assert.deepEqual(missing([first], 'book a'), { from: 50, to: 100 });
    assert.deepEqual(missing([second], 'book a'), { from: 0, to: 50 });
    assert.equal(missing([first, second], 'book a'), null);
    assert.equal(planned([first, again], 'book a'), 100);
    assert.deepEqual([...repetitions([again, second, first])], [again]);
  });

  it('puts overlapping bars side by side', () => {
    const bars = [{ start: 0, end: 60 }, { start: 30, end: 90 }, { start: 60, end: 80 }, { start: 100, end: 120 }];
    const placed = lanes(bars, (bar) => bar);
    assert.deepEqual(bars.map((bar) => placed.get(bar)), [{ lane: 0, of: 2 }, { lane: 1, of: 2 }, { lane: 0, of: 2 }, { lane: 0, of: 1 }]);
  });
});

describe('how the guide goes', () => {
  const task = (day: string, more: Partial<PlanTask> = {}): PlanTask => ({ day, minute: 600, kind: 'card', item: 'a', from: 0, to: 100, ...more });
  const seconds = () => 600;

  it('gives the part done of what was planned up to today', () => {
    const tracked = [
      { ...task('2027-01-04'), done: 100, state: 'a-tiempo' as const },
      { ...task('2027-01-05'), done: 0, state: 'hoy' as const },
      { ...task('2027-01-06'), done: 100, state: 'a-tiempo' as const },
    ];
    assert.equal(toDate(tracked, '2027-01-05', seconds), 50);
    assert.equal(toDate(tracked, '2027-01-03', seconds), null);
  });

  it('shares what is not done among the days left, keeping what is', () => {
    const tasks = [task('2027-01-04'), task('2027-01-11'), task('2027-01-18')];
    const result = reorganized(tasks, (one) => (one.day === '2027-01-04' ? 40 : 0), '2027-01-11', '2027-01-25', seconds)!;
    assert.deepEqual(result.tasks.map((one) => [one.day, one.from, one.to]), [
      ['2027-01-04', 0, 40], ['2027-01-11', 40, 100], ['2027-01-18', 0, 100], ['2027-01-25', 0, 100],
    ]);
    assert.equal(result.moved, 3);
    // With less room than before it says how long the days become.
    const tight = reorganized(tasks, () => 0, '2027-01-11', '2027-01-11', seconds)!;
    assert.deepEqual([tight.before, tight.most], [10, 30]);
    assert.equal(reorganized(tasks, () => 0, '2027-02-01', '2027-01-25', seconds), null);
  });
});
