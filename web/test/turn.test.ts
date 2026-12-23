import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { turnDetector } from '../src/app/turn.ts';

function run(pattern: [seconds: number, speaking: boolean][]) {
  const turn = turnDetector({ seconds: 4, answer: 2, silence: 0.8 });
  let time = 0;
  for (const [seconds, speaking] of pattern) {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      time += 0.1;
      const end = turn.push(0.1, speaking);
      if (end) return [end, Math.round(time * 10) / 10];
    }
  }
  return null;
}

describe('end of your turn', () => {
  it('ends when you stop speaking', () => assert.deepEqual(run([[0.5, false], [1.5, true], [3, false]]), ['silence', 2.8]));
  it('waits for you after a short start', () => assert.deepEqual(run([[0.5, true], [1.5, false], [0.5, true], [3, false]]), ['silence', 3.3]));
  it('ends on time if you say nothing', () => assert.deepEqual(run([[9, false]]), ['time', 4]));
  it('gives up to two more seconds if you are still speaking', () => assert.deepEqual(run([[2, false], [9, true]]), ['time', 6]));
});
