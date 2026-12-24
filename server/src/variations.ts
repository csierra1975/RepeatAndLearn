// «Variaciones»: a phrase of a book with one part changed, to build sentences instead of only recalling
// them. The content is written by hand, in server/content/variations, for some books of situations.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** By the situation of a book and the code of a phrase: its variations, each in several languages. */
export type Variations = Map<string, Record<string, Record<string, string>[]>>;

export async function loadVariations(dir: string): Promise<Variations> {
  const found: Variations = new Map();
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return found;
    throw error;
  }
  for (const name of names.filter((file) => file.endsWith('.json'))) {
    found.set(name.replace(/\.json$/, ''), JSON.parse(await readFile(join(dir, name), 'utf8')));
  }
  return found;
}
