import assert from 'node:assert/strict';
import { it } from 'node:test';
import { placed, type GroupPerson } from '../src/app/ranking.js';

const person = (name: string, points: number, seconds: number): GroupPerson =>
  ({ id: name, name, me: false, owner: false, week: { points, seconds }, all: { points: 0, seconds: 0 } });

it('orders a classification by points and then time, sharing the place when level', () => {
  const people = [person('Eva', 3, 10), person('Ana', 3, 10), person('Bea', 0, 0), person('Leo', 3, 90)];
  assert.deepEqual(placed(people, 'week').map(({ person: { name }, place }) => [name, place]), [['Leo', 1], ['Ana', 2], ['Eva', 2], ['Bea', 4]]);
});
