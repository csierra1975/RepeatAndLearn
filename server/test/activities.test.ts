import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { clips, heardAs, mark } from '../src/activity-marking.js';
import { parseActivity, parseExercises, readExercise, type Exercise } from '../src/activity-format.js';

const example = readFileSync(new URL('../../web/public/ejemplo-actividad.json', import.meta.url), 'utf8');
const read = (data: object, language = 'en') => {
  const result = readExercise(data as Record<string, unknown>, language);
  if ('problem' in result) throw new Error(result.problem);
  return result.exercise;
};
const problem = (data: object) => {
  const result = readExercise(data as Record<string, unknown>, 'en');
  return 'problem' in result ? result.problem : null;
};
const oks = (exercise: Exercise, answers: string[]) => mark(exercise, answers, 'en').map(({ ok }) => ok);

describe('activity files', () => {
  it('reads the example whole, with an exercise of every type', () => {
    const { details, exercises } = parseActivity(example);
    assert.equal(details.level, 'B1');
    assert.deepEqual(exercises.filter((one) => 'problem' in one), []);
    assert.equal(new Set(exercises.map((one) => 'exercise' in one && one.exercise.type)).size, 10);
  });

  it('marks every exercise of the example as right when the answers are', () => {
    for (const one of parseActivity(example).exercises) {
      if (!('exercise' in one)) continue;
      const { exercise } = one;
      const right = mark(exercise, [], 'en').map(({ answer }) => answer);
      const answers = exercise.type === 'corregir' ? clips(exercise) : right;
      assert.ok(oks(exercise, answers).every(Boolean), exercise.type);
      assert.ok(oks(exercise, []).every((ok) => !ok), exercise.type);
      assert.ok(clips(exercise).every((text) => text && !text.includes('___')), exercise.type);
    }
  });

  it('has ready-made activities with nothing to put right', () => {
    const folder = new URL('../content/activities/', import.meta.url);
    for (const name of readdirSync(folder)) {
      const { exercises } = parseActivity(readFileSync(new URL(name, folder), 'utf8'));
      assert.ok(exercises.length >= 5 && exercises.length <= 15, name);
      for (const one of exercises) {
        if ('problem' in one) assert.fail(`${name}: ${one.problem}`);
        const { exercise } = one;
        const right = mark(exercise, [], 'en').map(({ answer }) => answer);
        assert.ok(oks(exercise, exercise.type === 'corregir' ? clips(exercise) : right).every(Boolean), `${name}: ${exercise.title}`);
      }
    }
  });

  it('says what is wrong in one exercise and keeps the rest', () => {
    const file = { title: 'A', level: 'a1', exercises: [
      { type: 'dictado', items: [{ text: 'Hello.' }] },
      { type: 'elegir', items: [{ text: 'I ___ here.', options: ['am', 'is'], answer: 'are' }] },
      { type: 'bingo' },
    ] };
    const { details, exercises } = parseActivity(JSON.stringify(file));
    assert.equal(details.level, 'A1');
    assert.equal(details.color, 'verde');
    assert.ok('exercise' in exercises[0]! && exercises[0].exercise.instruction);
    assert.match((exercises[1] as { problem: string }).problem, /«are» no está entre las opciones/);
    assert.match((exercises[2] as { problem: string }).problem, /no existe el tipo «bingo»/);
  });

  it('refuses what is not an activity', () => {
    const refuses = (data: unknown, message: RegExp) => assert.throws(() => parseActivity(typeof data === 'string' ? data : JSON.stringify(data)), message);
    refuses('{', /No se ha podido leer/);
    refuses([], /no parece una actividad/);
    refuses({ formatVersion: 1, phrases: [] }, /no parece una actividad/);
    refuses({ title: 'A', exercises: [] }, /nivel/);
    refuses({ title: 'A', level: 'B1' }, /ningún ejercicio/);
    refuses({ title: 'A', level: 'B1', color: 'fucsia', exercises: [{}] }, /color/);
    refuses({ level: 'B1', exercises: [{}] }, /título/);
    refuses({ title: 'A', level: 'B1', language: 'xx', exercises: [{}] }, /idioma/);
    refuses({ title: 'A', level: 'B1', exercises: ['x'] }, /ejercicio 1/);
  });

  it('takes one exercise, a list or a whole activity to add', () => {
    const one = { type: 'dictado', items: [{ text: 'Hello.' }] };
    for (const data of [one, [one], { exercises: [one] }]) assert.equal(parseExercises(JSON.stringify(data), 'en').length, 1);
    assert.throws(() => parseExercises(JSON.stringify({ language: 'fr', exercises: [one] }), 'en'), /otro idioma/);
  });

  it('checks what each type needs', () => {
    assert.match(problem({ type: 'huecos', items: [{ text: 'No gap', answers: ['x'] }] })!, /ningún hueco/);
    assert.match(problem({ type: 'huecos', items: [{ text: '___ and ___', answers: ['x'] }] })!, /2 huecos y 1/);
    assert.match(problem({ type: 'huecos', bank: ['a'], items: [{ text: '___ ___', answers: ['a', 'a'] }] })!, /más veces/);
    assert.match(problem({ type: 'transformar', items: [{ from: 'a', key: 'LAST', text: 'The ___.', answers: ['first'] }] })!, /no lleva la palabra/);
    assert.match(problem({ type: 'transformar', items: [{ from: 'a', key: 'LAST', words: [2, 3], text: 'The ___.', answers: ['last'] }] })!, /tiene 1 palabras/);
    assert.match(problem({ type: 'corregir', items: [{ text: 'a b', wrong: 'c', answers: ['d'] }] })!, /no está en la frase/);
    assert.match(problem({ type: 'clasificar', groups: { a: ['x'], b: ['X'] } })!, /repetido/);
    assert.match(problem({ type: 'hablar', turns: [{ app: 'Hi' }] })!, /ningún turno/);
    assert.match(problem({ type: 'dictado', grammar: 'nada', items: [{ text: 'Hi' }] })!, /no tiene el tema/);
    assert.match(problem({ type: 'dictado', items: [{ text: 'Hi' }, {}] })!, /en el 2, falta «text»/);
    assert.equal(problem({ type: 'huecos', items: [{ text: 'I ___ it.', answers: ['like', 'love'] }] }), null);
  });
});

describe('marking exercises', () => {
  it('does not mind capitals, punctuation or contractions', () => {
    const gaps = read({ type: 'huecos', items: [{ text: 'I ___ it. We ___ go.', answers: ['have not seen', ['can', 'may']] }] });
    assert.deepEqual(oks(gaps, ["Haven’t seen ", 'may']), [true, true]);
    assert.deepEqual(oks(gaps, ['have seen', '']), [false, false]);
  });

  it('accepts a correction however much of the sentence was picked', () => {
    const fix = read({ type: 'corregir', items: [{ text: 'This is is wrong.', wrong: 'is is', answers: ['is'] }, { text: 'This is an is.', wrong: 'is', answers: ['was'] }] });
    assert.deepEqual(oks(fix, ['This is wrong.', 'This was an is.']), [true, true]);
  });

  it('counts the right groups and pairs', () => {
    assert.deepEqual(oks(read({ type: 'clasificar', groups: { a: ['x', 'y'], b: ['z'] } }), ['a', 'b', 'b']), [true, false, true]);
    // Two answers that read the same are worth the same.
    assert.deepEqual(oks(read({ type: 'unir', pairs: [['1', 'yes'], ['2', 'yes'], ['3', 'no']] }), ['yes', 'yes', 'yes']), [true, true, false]);
  });

  it('asks for the words that matter when speaking', () => {
    const talk = read({ type: 'hablar', turns: [{ app: 'Hi' }, { you: 'I booked a table for two.', ask: 'x', must: ['table', 'two'] }, { you: 'Thank you very much.', ask: 'x' }] });
    assert.deepEqual(oks(talk, ['For 2 people, a table please', 'Thank you']), [true, false]);
  });

  it('turns what is said aloud into answers', () => {
    const gaps = read({ type: 'huecos', items: [{ text: 'While we ___ (wait) for the bus, it ___ (start) to rain.', answers: ['were waiting', 'started'] }] });
    assert.deepEqual(heardAs(gaps, 0, 'While we were waiting for the bus, it started to rain.', 'en'), ['were waiting', 'started']);
    assert.equal(heardAs(gaps, 0, 'Something else.', 'en'), null);
    assert.deepEqual(heardAs(gaps, 0, 'While we, while we were waiting for the bus, it started to rain.', 'en'), ['were waiting', 'started']);
    // The same word again and again is not a reason to stop the server.
    const same = { ...gaps, items: [{ text: `a ${'___ a '.repeat(20)}___ b`, answers: [] }] } as typeof gaps;
    const begun = performance.now();
    assert.equal(heardAs(same, 0, 'a '.repeat(500), 'en'), null);
    assert.ok(performance.now() - begun < 1000);
    const start = read({ type: 'huecos', items: [{ text: '___ you like it ___?', answers: ['do', 'here'] }] });
    assert.deepEqual(heardAs(start, 0, 'Did you like it there?', 'en'), ['did', 'there']);
    const choose = read({ type: 'elegir', items: [{ text: 'I look forward ___ you.', options: ['to see', 'to seeing'], answer: 'to seeing' }] });
    assert.deepEqual(heardAs(choose, 0, 'I look forward to see you', 'en'), ['to see']);
    const order = read({ type: 'ordenar', items: [{ answer: ['Could', 'you', 'tell me'], end: '?', extra: ['tell'] }] });
    assert.deepEqual(heardAs(order, 0, 'Could you tell me?', 'en'), ['Could', 'you', 'tell me']);
  });
});
