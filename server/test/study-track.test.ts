import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sunday, track } from '../src/study-track.js';

// The 4th of January 2027 is a Monday.
const task = (day: string, from = 0, to = 100) => ({ day, minute: 600, kind: 'card', item: 'a', from, to });
const work = (day: string, amount = 100) => ({ day, kind: 'card', item: 'a', amount });
const states = (...args: Parameters<typeof track>) => track(...args).map((one) => one.state);

describe('tracking a study guide', () => {
  it('gives until Sunday to recover a task', () => {
    assert.equal(sunday('2027-01-04'), '2027-01-10');
    assert.equal(sunday('2027-01-10'), '2027-01-10');
    const tasks = [task('2027-01-04')];
    assert.deepEqual(states(tasks, [], '2027-01-04'), ['hoy']);
    assert.deepEqual(states(tasks, [], '2027-01-10'), ['atrasada']);
    assert.deepEqual(states(tasks, [], '2027-01-11'), ['no-hecha']);
    assert.deepEqual(states(tasks, [work('2027-01-10')], '2027-01-11'), ['con-retraso']);
    assert.deepEqual(states(tasks, [work('2027-01-11')], '2027-01-11'), ['no-hecha']);
  });

  it('covers the oldest first, counts what is done ahead and twice the same day', () => {
    const tasks = [task('2027-01-04'), task('2027-01-06'), task('2027-01-08')];
    assert.deepEqual(states(tasks, [work('2027-01-06')], '2027-01-06'), ['con-retraso', 'hoy', 'pendiente']);
    assert.deepEqual(states(tasks, [work('2027-01-06'), work('2027-01-06')], '2027-01-06'), ['con-retraso', 'a-tiempo', 'pendiente']);
    assert.deepEqual(states(tasks, [work('2027-01-04'), work('2027-01-04')], '2027-01-04'), ['a-tiempo', 'a-tiempo', 'pendiente']);
  });

  it('adds up the pages of a list, and a third covers a task of 34 %', () => {
    const [one, two] = track([task('2027-01-04', 0, 50), task('2027-01-05', 50, 100)], [work('2027-01-04', 100 / 3), work('2027-01-04', 100 / 3)], '2027-01-04');
    assert.deepEqual([one!.state, one!.done, two!.state, two!.done], ['a-tiempo', 50, 'pendiente', 17]);
    assert.deepEqual(states([task('2027-01-04', 0, 34)], [work('2027-01-04', 100 / 3)], '2027-01-04'), ['a-tiempo']);
  });
});
