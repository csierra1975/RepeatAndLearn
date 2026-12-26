import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bare, nearest, type CardWord } from '../src/app/card-words.ts';

const word = (key: string, tag: [number, number], at?: [number, number]) => ({ key, tag, at }) as CardWord;

describe('words of a ficha', () => {
  it('go without their article on the drawing', () => {
    assert.equal(bare('la nevera', 'es'), 'nevera');
    assert.equal(bare("l'œil", 'fr'), 'œil');
    assert.equal(bare('het raam', 'nl'), 'raam');
    assert.equal(bare('the', 'en'), 'the');
    assert.equal(bare('lámpara', 'es'), 'lámpara');
  });

  it('are found by what they mark, not by where their name is', () => {
    const words = [word('a', [0, 0], [100, 100]), word('b', [40, 40])];
    assert.equal(nearest(words, 90, 90)?.key, 'a');
    assert.equal(nearest(words, 10, 10)?.key, 'b');
    assert.equal(nearest([], 10, 10), undefined);
  });
});
