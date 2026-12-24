import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { front, side } from '../src/app/mouth.ts';
import { SYMBOLS, phonemes } from '../src/app/phonemes.ts';

describe('phonemes', () => {
  it('splits a transcription into sounds, keeping stress and words apart', () => {
    assert.deepEqual(phonemes('/bɪˈliːv ɪn/').map((p) => p.stress + p.symbol), ['b', 'ɪ', 'ˈl', 'iː', 'v', 'ɪ', 'n']);
    assert.deepEqual(phonemes('/ˌkæri ˈɒn/').map((p) => p.symbol), ['k', 'æ', 'r', 'iː', 'ɒ', 'n']);
    assert.equal(phonemes('/ˌɡəʊ əˈweɪ/').filter((p) => p.starts).length, 2);
  });

  it('has both drawings for every sound', () => {
    assert.equal(SYMBOLS.length, 44);
    for (const symbol of SYMBOLS) {
      for (const drawing of [side(symbol), side(symbol, true), front(symbol)]) {
        assert.ok(drawing.startsWith('<svg') && !/NaN|undefined/.test(drawing), symbol);
      }
    }
  });
});
