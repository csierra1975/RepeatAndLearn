import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenLanguages, exportLanguages } from '../src/app/pdf/languages';

const me = { baseLanguage: 'es', learnLanguage: 'en', speakLanguage: 'es' };
const known = ['es', 'en', 'fr', 'de', 'nl'];

test('the translations of a book, in order, and the one being practised by default', () => {
  const choice = exportLanguages({ baseLanguage: 'es', languages: { de: 3, es: 3, en: 3, fr: 1 } }, me, known);
  assert.deepEqual(choice, { from: 'es', translations: ['en', 'fr', 'de'], usual: 'en' });
  assert.deepEqual(chosenLanguages(undefined, choice), ['en']);
  assert.deepEqual(chosenLanguages('de,fr,xx', choice), ['fr', 'de']);
  assert.deepEqual(chosenLanguages('xx', choice), ['en']);
});

test('a book without the language being practised exports the one it has', () => {
  assert.deepEqual(exportLanguages({ baseLanguage: 'es', languages: { es: 2, fr: 2 } }, me, known), { from: 'es', translations: ['fr'], usual: 'fr' });
});
