import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { baseForms, wikdictDictionary } from '../src/dictionary.js';

describe('dictionary', () => {
  it('guesses the base form of an English word', () => {
    assert.equal(baseForms('went')[0], 'go');
    assert.ok(baseForms('stopped').includes('stop'));
    assert.ok(baseForms('leaves').includes('leave'));
    assert.ok(baseForms('cities').includes('city'));
  });

  it('groups meanings by part of speech and prefers a good base form to a doubtful entry', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dictionary-'));
    const db = new DatabaseSync(join(dir, 'en-es.sqlite3'));
    db.exec('CREATE TABLE translation (lexentry, written_rep, trans_list, score, is_good, importance)');
    const add = db.prepare('INSERT INTO translation VALUES (?, ?, ?, ?, ?, ?)');
    add.run('eng/leave__Verb__1', 'leave', 'salir | dejar | partir', 100, 1, 2);
    add.run('eng/leave__Noun__1', 'leave', 'permiso', 50, 1, 1);
    add.run(null, 'leaves', 'hojas', 1, 0, 0);
    db.close();
    const dictionary = wikdictDictionary(dir, 'http://127.0.0.1:9');
    assert.deepEqual(await dictionary.lookup('en', 'es', 'Leaves'), {
      word: 'leave',
      meanings: [
        { part: 'verbo', translations: ['salir', 'dejar'] },
        { part: 'nombre', translations: ['permiso'] },
      ],
    });
    assert.equal(await dictionary.lookup('en', 'es', 'xyz'), null);
    assert.equal(await dictionary.lookup('fr', 'es', 'chat'), null);
    await rm(dir, { recursive: true });
  });
});
