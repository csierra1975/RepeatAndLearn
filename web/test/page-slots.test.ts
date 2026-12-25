import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageSlots } from '../src/app/page-slots.ts';

const drawn = (page: number, pages: number) =>
  pageSlots(page, pages).map((slot) => ('page' in slot ? `${slot.page}` : `(${slot.from}-${slot.to})`)).join(' ');

test('a short book shows all its pages', () => {
  assert.equal(drawn(1, 2), '1 2');
  assert.equal(drawn(4, 7), '1 2 3 4 5 6 7');
});

test('a long book shows the first five, and then those around the current one', () => {
  assert.equal(drawn(1, 25), '1 2 3 4 5 (6-24) 25');
  assert.equal(drawn(4, 25), '1 2 3 4 5 (6-24) 25');
  assert.equal(drawn(5, 25), '1 (2-3) 4 5 6 (7-24) 25');
  assert.equal(drawn(21, 25), '1 (2-19) 20 21 22 (23-24) 25');
  assert.equal(drawn(22, 25), '1 (2-20) 21 22 23 24 25');
});

test('every page can be reached from any other, always with the same number of places', () => {
  for (let pages = 8; pages <= 30; pages++) {
    for (let page = 1; page <= pages; page++) {
      const slots = pageSlots(page, pages);
      assert.equal(slots.length, 7);
      const reached = slots.flatMap((slot) =>
        'page' in slot ? [slot.page] : Array.from({ length: slot.to - slot.from + 1 }, (_, index) => slot.from + index));
      assert.deepEqual(reached, Array.from({ length: pages }, (_, index) => index + 1), `${page} of ${pages}`);
    }
  }
});
