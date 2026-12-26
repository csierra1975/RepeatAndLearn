import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { cards } from '../src/cards.js';

const root = new URL('../content/', import.meta.url);
const read = async (path: string) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const full = (texts: Record<string, string>) => ['es', 'en', 'fr', 'de', 'nl'].every((lang) => texts[lang]?.trim());

describe('variations and dialogues of the books of situations', () => {
  it('belong to phrases that exist and are written in the five languages', async () => {
    for (const file of await readdir(new URL('situations/', root))) {
      const codes = new Set((await read(`situations/${file}`)).phrases.map((phrase: { id: string }) => phrase.id));
      for (const [code, variants] of Object.entries<Record<string, string>[]>(await read(`variations/${file}`))) {
        assert.ok(codes.has(code) && variants.every(full), `${file} ${code}`);
      }
      for (const dialogue of await read(`conversations/${file}`)) {
        const texts = [dialogue.title, dialogue.roles.a, dialogue.roles.b, ...dialogue.lines];
        assert.ok(texts.every(full), `${file} ${dialogue.id}`);
      }
    }
  });
});

describe('fichas', () => {
  const drawings = cards.flatMap((card) => card.drawings);

  it('are the 40 families, each with its own names', () => {
    assert.equal(cards.length, 40);
    assert.equal(new Set(cards.map((card) => card.id)).size, 40);
    assert.equal(new Set(drawings.map((drawing) => drawing.id)).size, drawings.length);
    for (const { id, words } of drawings) assert.equal(new Set(words.map((word) => word.id)).size, words.length, id);
  });

  it('are written in the five languages, with every name inside a drawing that exists', async () => {
    for (const card of cards) assert.ok(full(card.title), card.id);
    for (const { id, box: [x, y, width, height], words } of drawings) {
      const svg = await readFile(new URL(`../../web/public/fichas/${id}.svg`, root), 'utf8');
      assert.ok(svg.includes(`viewBox="${x} ${y} ${width} ${height}"`), id);
      for (const word of words) {
        assert.ok(full(word.text) && full(word.example), `${id} ${word.id}`);
        for (const [left, top] of [word.tag, word.at ?? word.tag]) {
          assert.ok(left > x && left < x + width && top > y && top < y + height, `${id} ${word.id}`);
        }
      }
    }
  });
});
