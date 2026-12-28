import assert from 'node:assert/strict';
import { test } from 'node:test';
import { about as said, fichaTime, phrasesIn, phrasesTime } from '../src/app/estimate.ts';

const about = (seconds: number) => said(seconds).replaceAll('\u00a0', ' ');

test('the phrases take longer the higher their level, and it is said without false precision', () => {
  assert.deepEqual((['principiante', 'medio', 'avanzado'] as const).map((level) => phrasesTime(100, level)), [1000, 1500, 1800]);
  assert.equal(about(phrasesTime(100, 'principiante')), '15 min aprox.');
  assert.equal(about(phrasesTime(25, 'principiante')), '4 min aprox.');
  assert.equal(about(phrasesTime(1, 'principiante')), '1 min aprox.');
  assert.equal(about(phrasesTime(200, 'avanzado')), '1 h aprox.');
  assert.equal(about(phrasesTime(750, 'principiante')), '2 h aprox.');
  assert.equal(about(phrasesTime(750, 'medio')), '3 h 15 min aprox.');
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
