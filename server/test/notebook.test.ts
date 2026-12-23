import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { streakOf } from '../src/notebook.js';

describe('streak', () => {
  it('counts days in a row, and today does not break it before practising', () => {
    assert.equal(streakOf([], '2026-03-01'), 0);
    assert.equal(streakOf(['2026-03-01', '2026-02-28', '2026-02-27', '2026-02-25'], '2026-03-01'), 3);
    assert.equal(streakOf(['2026-02-28', '2026-02-27'], '2026-03-01'), 2);
    assert.equal(streakOf(['2026-02-27'], '2026-03-01'), 0);
  });
});
