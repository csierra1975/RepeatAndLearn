// Content written by hand for some books of situations: one JSON file per situation, in a directory.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function loadWritten<T>(dir: string): Promise<Map<string, T>> {
  const found = new Map<string, T>();
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return found;
    throw error;
  }
  for (const name of names.filter((file) => file.endsWith('.json'))) {
    found.set(name.replace(/\.json$/, ''), JSON.parse(await readFile(join(dir, name), 'utf8')) as T);
  }
  return found;
}
