import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldProblem } from '../src/app/missing-fields.ts';

const NONE = {
  valueMissing: false, customError: false, badInput: false, typeMismatch: false,
  tooShort: false, rangeUnderflow: false, rangeOverflow: false,
};

test('an empty field says what to write in it', () => {
  const empty = { ...NONE, valueMissing: true };
  assert.equal(fieldProblem({ validity: empty, type: 'text' }), 'Rellena este campo.');
  assert.equal(fieldProblem({ validity: empty, type: 'email' }), 'Escribe tu correo electrónico.');
  assert.equal(fieldProblem({ validity: empty, type: 'textarea', ask: 'Escribe la nota.' }), 'Escribe la nota.');
  assert.equal(fieldProblem({ validity: { ...NONE, customError: true }, type: 'text', ask: 'Escribe un nombre.' }), 'Escribe un nombre.');
});

test('a field that is filled in wrong says how it should be', () => {
  assert.match(fieldProblem({ validity: { ...NONE, typeMismatch: true }, type: 'email' }), /nombre@ejemplo\.com/);
  assert.equal(fieldProblem({ validity: { ...NONE, tooShort: true }, type: 'password', minLength: 12 }), 'Escribe al menos 12 caracteres.');
  assert.equal(fieldProblem({ validity: { ...NONE, rangeOverflow: true }, type: 'number', min: '1', max: '1000' }), 'Escribe un número entre 1 y 1000.');
});
