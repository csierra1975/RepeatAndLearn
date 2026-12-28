import assert from 'node:assert/strict';
import { test } from 'node:test';
import { about as said, fichaTime, bookTime, phrasesIn, phraseTime } from '../src/app/estimate.ts';

const about = (seconds: number) => said(seconds).replaceAll('\u00a0', ' ');

test('a phrase takes longer the more there is to say in it', () => {
  const round = (text: string) => Math.round(phraseTime(text));
  assert.equal(round('Me llamo Carlos.'), 6);
  assert.equal(round('Sí.'), 6);
  assert.equal(round('¿Puede traernos la cuenta, por favor?'), 10);
  assert.equal(round('Si hubiera sabido que venías, te habría preparado algo de cenar.'), 15);
});

test('it is said without false precision', () => {
  const minutes = [0, 0.2, 7.4, 33, 62, 107].map((one) => about(one * 60));
  assert.deepEqual(minutes, ['', '1 min aprox.', '7 min aprox.', '35 min aprox.', '1 h aprox.', '1 h 45 min aprox.']);
});

test('a ficha takes from five to ten minutes', () => {
  assert.equal(about(fichaTime(12)), '5 min aprox.');
  assert.equal(about(fichaTime(24)), '10 min aprox.');
});

test('only the phrases that can be practised in the language count', () => {
  const book = { baseLanguage: 'es', phraseCount: 100, seconds: 1000, languages: { en: 40 } };
  assert.equal(phrasesIn(book, 'en'), 40);
  assert.equal(phrasesIn(book, 'fr'), 100);
  assert.equal(phrasesIn(book, 'es'), 100);
  assert.equal(bookTime(book, 'en'), 400);
});
