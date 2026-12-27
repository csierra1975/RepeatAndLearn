import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IDLE_MS, StudyClock, studyingAt } from '../src/app/study-kind.ts';
import { axisTop, duration, rangeOf, shares, shift, streaks } from '../src/app/study-period.ts';

const id = '0f8fad5b-d9cb-469f-a165-70867728950e';

test('only the screens where something is studied count', () => {
  assert.deepEqual(studyingAt(`/libros/${id}?pagina=2`, true), { kind: 'hablar', item: id });
  assert.deepEqual(studyingAt(`/libros/${id}`, false), { kind: 'escuchar', item: id });
  assert.deepEqual(studyingAt(`/libros/${id}/oido`, true), { kind: 'oido', item: id });
  assert.deepEqual(studyingAt(`/actividades/${id}/hacer`, false), { kind: 'actividades', item: id });
  assert.deepEqual(studyingAt('/cuaderno/practicar/repaso', false), { kind: 'repaso', item: '' });
  assert.deepEqual(studyingAt('/gramatica/present-simple', false), { kind: 'gramatica', item: '' });
  for (const url of ['/', '/progreso', '/libros', '/libros/nuevo', `/libros/${id}/editar`, `/libros/${id}/estadisticas`, `/libros/${id}/oido/estadisticas`]) {
    assert.equal(studyingAt(url, true), null, url);
  }
});

test('time counts while the person is there and the screen in view', () => {
  const clock = new StudyClock();
  const where = { kind: 'gramatica' as const, item: '' };
  clock.tick(1000, where, true, '2026-12-27'); // Nothing touched yet.
  clock.sign(1000);
  clock.tick(2000, where, true, '2026-12-27');
  clock.tick(3000, where, false, '2026-12-27');
  clock.tick(3000, null, true, '2026-12-27');
  clock.tick(1000 + IDLE_MS, where, true, '2026-12-27');
  clock.tick(1001 + IDLE_MS, where, true, '2026-12-27');
  assert.deepEqual(clock.take(), [{ ...where, day: '2026-12-27', seconds: 10 }]);
  assert.deepEqual(clock.take(), []);
});

test('weeks, months, streaks and sums', () => {
  assert.deepEqual(rangeOf('semana', '2026-12-27'), { from: '2026-12-21', to: '2026-12-27' });
  assert.deepEqual(rangeOf('mes', '2028-02-10'), { from: '2028-02-01', to: '2028-02-29' });
  assert.equal(shift('mes', '2026-01-15', -1), '2025-12-31');
  assert.equal(shift('ano', '2026-01-15', 1), '2027-01-01');
  assert.deepEqual(streaks(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-26'], '2026-12-27'), { now: 1, best: 3 });
  assert.equal(duration(20), '1 min');
  assert.equal(duration(7200 + 300), '2 h 5 min');
  assert.deepEqual(shares([{ name: 'a', seconds: 30 }, { name: 'b', seconds: 60 }, { name: 'a', seconds: 10 }, { name: 'c', seconds: 5 }], 2), [
    { name: 'b', seconds: 60, percent: 57, width: 100 },
    { name: 'Otros', seconds: 45, percent: 43, width: 75 },
  ]);
  assert.equal(axisTop(57), 60);
});
