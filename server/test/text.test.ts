import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseBookFile, phraseProblem, cleanText } from '../src/format.js';
import { cleanPublicName } from '../src/market.js';
import { cleanNote, textProblem } from '../src/text.js';

describe('texts written by people', () => {
  it('takes what the five languages need', () => {
    for (const text of ["¿Cuánto cuesta? ¡25 €!", "L'eau, c'est très bon…", 'Straße „schön“ – 50 %', "Ik heet Zoë; 't is ijs.", 'Œuvre «garçon» (A1) & more: a/b = 1°']) {
      assert.equal(phraseProblem(text), null, text);
    }
    assert.equal(textProblem("'; DROP TABLE users; --"), null);
  });

  it('refuses other characters and says which', () => {
    assert.equal(textProblem('Hola 😀'), 'El carácter «😀» no se puede usar.');
    for (const text of ['<script>', '你好', 'Привет', 'a\0b', 'a\uD800', 'a\uE000', 'ho\u0301\u0302\u0308la']) assert.ok(textProblem(text), text);
  });

  it('removes what cannot be seen', () => {
    assert.equal(cleanText('\u202EHo\u200Bla\u0007\uFEFF'), 'Hola');
    assert.equal(cleanNote('Bien 👩\u200D🏫\u202E'), 'Bien 👩\u200D🏫');
    assert.throws(() => cleanNote('a\uD800'));
  });

  it('asks a phrase for letters, a length and words that are not endless', () => {
    assert.ok(phraseProblem('??? !!! ...'));
    assert.equal(phraseProblem('a '.repeat(150).trim()), null);
    assert.equal(phraseProblem('a '.repeat(151).trim()), 'Supera los 300 caracteres.');
    assert.equal(phraseProblem('a '.repeat(151).trim(), true), null);
    assert.ok(phraseProblem('a'.repeat(51)));
  });

  it('keeps nicks plain', () => {
    assert.equal(cleanPublicName('María_2.0'), 'María_2.0');
    for (const name of ['\u200B\u200B\u200B', '😀😀', 'Аna', '<b>x</b>', '123']) assert.throws(() => cleanPublicName(name), name);
  });

  it('says which phrase of a file is wrong', () => {
    assert.throws(() => parseBookFile(JSON.stringify([{ es: 'Hola', en: 'Hi' }, { es: 'Adiós 👋', en: 'Bye' }]), { translated: true }), /Frase 2: El carácter «👋»/);
  });
});
