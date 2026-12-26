import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SHAPES, appRow, emptyRow, fieldsOf, fromForm, toForm } from '../src/app/exercise-form.ts';
import { shuffled } from '../src/app/shuffle.ts';

type Exercise = { type: keyof typeof SHAPES } & Record<string, unknown>;
const { exercises } = JSON.parse(readFileSync(new URL('../public/ejemplo-actividad.json', import.meta.url), 'utf8')) as { exercises: Exercise[] };

/** The answers as the server keeps them: a file may write them with or without a list. */
function listed(exercise: Exercise) {
  const items = (exercise['items'] as Record<string, unknown>[] | undefined)?.map((item) => {
    if (!('answers' in item)) return item;
    const answers = item['answers'] as unknown[];
    return { ...item, answers: exercise.type === 'huecos' ? answers.map((ways) => (Array.isArray(ways) ? ways : [ways])) : answers.flat() };
  });
  return items ? { ...exercise, items } : exercise;
}

test('the example has every type of exercise', () => {
  assert.deepEqual([...new Set(exercises.map(({ type }) => type))].sort(), Object.keys(SHAPES).sort());
});

test('an exercise is the same after going through the form', () => {
  for (const exercise of exercises) {
    assert.deepEqual(fromForm(exercise.type, toForm(exercise.type, exercise), exercise), listed(exercise), `${exercise.type}: ${exercise['title']}`);
  }
});

test('the form keeps what it has no field for', () => {
  const before = { type: 'dictado', title: 'Uno', grammar: 'present-simple', items: [{ text: 'Hello.' }] };
  assert.equal(fromForm('dictado', toForm('dictado', before), before)['grammar'], 'present-simple');
});

test('an exercise with mistakes can also be put in the form', () => {
  for (const broken of [{}, { items: 'nada' }, { items: [null, 3, { text: ['a'], answers: 'x' }] }, { groups: [1] }, { pairs: ['a'] }, { turns: [{}] }]) {
    for (const type of Object.keys(SHAPES) as Exercise['type'][]) assert.doesNotThrow(() => fromForm(type, toForm(type, broken), broken));
  }
});

test('a conversation has two kinds of turns', () => {
  const form = { top: {}, rows: [{ ...appRow(), app: 'Hi!' }, { ...emptyRow(SHAPES.hablar.fields), ask: 'Saluda.', you: 'Hello', must: 'hello' }] };
  assert.equal(fieldsOf('hablar', form.rows[0]!).length, 1);
  assert.deepEqual(fromForm('hablar', form)['turns'], [{ app: 'Hi!' }, { ask: 'Saluda.', you: 'Hello', must: ['hello'] }]);
});

test('what is shuffled has the same things in another order', () => {
  const list = ['a', 'b', 'c', 'd'];
  for (let i = 0; i < 50; i++) {
    const mixed = shuffled(list);
    assert.deepEqual([...mixed].sort(), list);
    assert.notDeepEqual(mixed, list);
  }
  assert.deepEqual(shuffled(['a']), ['a']);
});

test('no word is lost when two groups have the same name', () => {
  const form = { top: {}, rows: [{ name: 'uno', words: 'a' }, { name: 'uno', words: 'b\nc' }] };
  assert.deepEqual(fromForm('clasificar', form)['groups'], { uno: ['a', 'b', 'c'] });
});
