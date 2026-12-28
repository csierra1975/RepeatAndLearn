import assert from 'node:assert/strict';
import { test } from 'node:test';
import { about as said, fichaTime, phrasesIn, phrasesTime } from '../src/app/estimate.ts';

const about = (seconds: number) => said(seconds).replaceAll('\u00a0', ' ');

test('a hundred phrases take over half an hour, and it is said without false precision', () => {
  assert.equal(phrasesTime(100), 2000);
  assert.equal(about(phrasesTime(100)), '35 min aprox.');
  assert.equal(about(phrasesTime(25)), '8 min aprox.');
  assert.equal(about(phrasesTime(1)), '1 min aprox.');
  assert.equal(about(phrasesTime(178)), '1 h aprox.');
  assert.equal(about(phrasesTime(750)), '4 h 15 min aprox.');
  assert.equal(about(0), '');
});

test('a ficha takes from five to ten minutes', () => {
  assert.equal(about(fichaTime(12)), '5 min aprox.');
  assert.equal(about(fichaTime(24)), '10 min aprox.');
});

test('only the phrases that can be practised in the language count', () => {
  const book = { baseLanguage: 'es', phraseCount: 100, languages: { en: 40 } };
  assert.equal(phrasesIn(book, 'en'), 40);
  assert.equal(phrasesIn(book, 'fr'), 100);
  assert.equal(phrasesIn(book, 'es'), 100);
});
