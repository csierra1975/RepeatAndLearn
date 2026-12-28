import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { parseActivity, type Exercise } from '../src/activity-format.js';
import { activityTime, exerciseTime } from '../src/activity-time.js';

const folder = new URL('../content/activities/', import.meta.url);
const all = readdirSync(folder).map((name) => parseActivity(readFileSync(new URL(name, folder), 'utf8')).exercises);

test('an exercise takes a learner two or three minutes on average, and none is out of proportion', () => {
  const times = all.flat().map((one) => exerciseTime((one as { exercise: Exercise }).exercise) / 60);
  const average = times.reduce((sum, one) => sum + one, 0) / times.length;
  assert.ok(average >= 2 && average <= 3, `${average}`);
  assert.ok(Math.min(...times) >= 1 && Math.max(...times) <= 6, `${Math.min(...times)} ${Math.max(...times)}`);
});

test('what has to be put right takes nothing', () => {
  assert.equal(activityTime([{ problem: 'x' }]), 0);
});
