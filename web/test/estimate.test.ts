import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OWN_PACE, about as said, fichaTime, bookTime, phrasesIn, phraseTime } from '../src/app/estimate.ts';
import { pausesOf } from '../src/app/rhythm.ts';

const about = (seconds: number) => said(seconds).replaceAll('\u00a0', ' ');

test('a phrase takes longer the more there is to say in it', () => {
  const round = (text: string) => Math.round(phraseTime(text));
  assert.equal(round('Me llamo Carlos.'), 7);
  assert.equal(round('Sí.'), 7);
  assert.equal(round('¿Puede traernos la cuenta, por favor?'), 11);
  assert.equal(round('Si hubiera sabido que venías, te habría preparado algo de cenar.'), 17);
});

test('and longer the slower the speed being practised', () => {
  const mine = { think: 5, calm: 1, rest: 1 };
  const pauses = (['lento', 'normal', 'rapido', 'personalizado'] as const).map((rhythm) => pausesOf({ rhythm, ...mine }).toFixed(1));
  assert.deepEqual(pauses, ['6.5', '3.8', '2.4', '7.0']);
  assert.equal(pausesOf({ rhythm: 'normal', ...mine }), OWN_PACE);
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
  const book = { baseLanguage: 'es', phraseCount: 100, spoken: 200, languages: { en: 40 } };
  assert.equal(phrasesIn(book, 'en'), 40);
  assert.equal(phrasesIn(book, 'fr'), 100);
  assert.equal(phrasesIn(book, 'es'), 100);
  assert.equal(bookTime(book, 'en', 4), 400);
});
