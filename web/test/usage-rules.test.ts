import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { answered, codeIn, refused } from '../src/app/usage-rules';

describe('what is counted of the use', () => {
  it('names the action, with no text of the person', () => {
    assert.deepEqual(answered('POST', '/api/books', { title: 'Secreto', baseLanguage: 'es' }, {}), { event: 'lista_creada', data: { idioma_base: 'es' } });
    assert.equal(answered('GET', '/api/books', null, []), null);
    assert.equal(answered('POST', '/api/auth/login', {}, { codeToken: 'x' }), null);
    assert.deepEqual(answered('POST', '/api/market/activities/7/copy', {}, {}), { event: 'market_copiado', data: { tipo: 'actividad' } });
    assert.deepEqual(answered('GET', '/api/dictionary?word=secreto', null, { meanings: [] }), { event: 'diccionario_usado', data: { encontrada: false } });
  });

  it('notes a maximum reached and the code of a failure', () => {
    assert.deepEqual(refused('POST', '/api/books', 403, 'Ya has llegado a tu máximo de 2 listas.', {}), { event: 'limite_alcanzado', data: { limite: 'books' } });
    assert.equal(refused('POST', '/api/books', 403, 'No puedes.', {}), null);
    assert.equal(codeIn('No hemos podido. (Código: AB23CD)'), 'AB23CD');
  });
});
