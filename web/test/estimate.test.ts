import assert from 'node:assert/strict';
import { test } from 'node:test';
import { about as said, fichaTime, bookTime, pageTime, phrasesIn, phraseTime } from '../src/app/estimate.ts';
import { pausesOf } from '../src/app/rhythm.ts';

const PACES = { lento: 4, normal: 2.5, rapido: 1.5, 'muy-rapido': 1, ultrarrapido: 0.5, calm: 0.5, rest: 0.5 };

const about = (seconds: number) => said(seconds).replaceAll('\u00a0', ' ');

test('a phrase takes longer the more there is to say in it', () => {
  const round = (text: string) => Math.round(phraseTime(text, 3.5));
  assert.equal(round('Me llamo Carlos.'), 7);
  assert.equal(round('Sí.'), 7);
  assert.equal(round('¿Puede traernos la cuenta, por favor?'), 11);
  assert.equal(round('Si hubiera sabido que venías, te habría preparado algo de cenar.'), 16);
});

test('and longer the slower the speed being practised', () => {
  // Heard, said and heard again, the time to think of the speed, and half a second twice.
  const one = (['lento', 'normal', 'rapido', 'muy-rapido', 'ultrarrapido', 'personalizado'] as const).map((rhythm) =>
    pageTime([{ seconds: 1.1 }], pausesOf({ rhythm, think: 3, paces: PACES })).toFixed(1));
  assert.deepEqual(one, ['8.3', '6.8', '5.8', '5.3', '4.8', '7.3']);
  // The superadministrator can change them, the silences too.
  assert.equal(pausesOf({ rhythm: 'normal', think: 3, paces: { ...PACES, normal: 5, calm: 1, rest: 2 } }), 8);
});

test('a page takes what its own phrases take', () => {
  assert.equal(pageTime([{ seconds: 1 }, { seconds: 3 }], 2), 16);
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
