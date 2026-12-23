import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { grammarItem, irregulars, phrasals, speech, topicView, topics } from '../src/grammar.js';

describe('grammar content', () => {
  it('has complete topics whose related links exist', () => {
    for (const topic of topics.values()) {
      assert.ok(topic.title && topic.level && topic.summary && topic.when.length, topic.id);
      assert.ok(topic.examples.length && topic.examples.every((e) => e.length === 2), topic.id);
      assert.ok(topic.mistakes.every((m) => m.length === 3), topic.id);
      assert.ok(topic.form?.length || topic.table, topic.id);
      for (const id of topic.related) assert.ok(id === 'irregulares' || topics.has(id), `${topic.id} -> ${id}`);
    }
  });

  it('has 150 different phrasal verbs and irregular verbs', () => {
    assert.equal(phrasals.length, 150);
    assert.equal(new Set(phrasals.map((p) => p.id)).size, 150);
    assert.ok(phrasals.every((p) => p.type && p.meaning && p.en && p.es));
    assert.equal(new Set(irregulars.map((v) => v.id)).size, irregulars.length);
  });

  it('has every topic in English too, paragraph by paragraph', () => {
    for (const id of topics.keys()) {
      const view = topicView(id)!;
      for (const part of ['when', 'form', 'why'] as const) assert.equal(view.en[part].length, view.es[part].length, `${id} ${part}`);
      assert.equal(Boolean(view.en.table), Boolean(view.es.table), id);
      for (const lang of ['es', 'en'] as const) assert.ok(Object.values(speech.get(id)![lang]).every((list) => list.length), `${id} ${lang}`);
    }
  });

  it('resolves saved keys', () => {
    assert.equal(grammarItem('phrasal:give-up')?.text, 'give up');
    assert.equal(grammarItem('topic:to-be')?.text, 'El verbo to be');
    assert.equal(grammarItem('phrasal:no-such'), null);
    assert.equal(grammarItem('other:give-up'), null);
  });
});
