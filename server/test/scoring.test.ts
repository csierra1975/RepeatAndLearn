import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compare, gradeOf } from '../src/scoring.js';

describe('scoring', () => {
  it('gives equal marks to different spellings of the same words', () => {
    for (const [target, heard, lang] of [
      ["I'm eight.", 'I am 8', 'en'],
      ["It's very cold.", 'it is very cold', 'en'],
      ['My name is Ana.', 'my name is Anna', 'en'],
      ['¿Dónde está?', 'donde esta', 'es'],
      ["I don't know", 'I do not know', 'en'],
    ] as const) {
      assert.equal(compare(target, heard, lang).score, 100, `${target} / ${heard}`);
    }
  });

  it('points at the missing words and needs them in order', () => {
    const result = compare('My name is Ana.', 'My name are Ana', 'en');
    assert.equal(result.score, 75);
    assert.deepEqual(result.words.filter((w) => !w.ok).map((w) => w.word), ['is']);
    assert.ok(compare('is this yours', 'yours this is', 'en').score < 60);
    assert.equal(compare('Hello', '', 'en').score, 0);
    assert.deepEqual([gradeOf(80), gradeOf(60), gradeOf(59)], ['bien', 'casi', 'repetir']);
  });
});
