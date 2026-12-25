import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';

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
