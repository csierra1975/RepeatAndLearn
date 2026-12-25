import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { stillThere, type LastPractice } from '../src/app/last-practice.ts';

const last: LastPractice = { bookId: 'libro', title: 'Libro 2', mode: 'repetir', page: 1, pages: 3, course: 'curso' };

describe('where the person was', () => {
  it('is kept while the book and the aprendizaje are there', () => {
    assert.deepEqual(stillThere(last, [{ id: 'otro' }, { id: 'libro' }], [{ id: 'curso' }]), last);
  });

  it('is nothing once the book is deleted', () => {
    assert.equal(stillThere(last, [{ id: 'otro' }], [{ id: 'curso' }]), null);
    assert.equal(stillThere(null, [{ id: 'libro' }], []), null);
  });

  it('goes on without an aprendizaje that was deleted', () => {
    assert.deepEqual(stillThere(last, [{ id: 'libro' }], []), { ...last, course: undefined });
  });
});
