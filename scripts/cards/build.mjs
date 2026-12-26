// Writes the fichas: the words for the server (server/content/cards) and the drawings for the browser
// (web/public/fichas), from the families in ./families. Run it after changing one: npm run cards
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';

const LANGS = ['es', 'en', 'fr', 'de', 'nl'];
const here = new URL('./', import.meta.url);
const content = new URL('../../server/content/cards/', here);
const drawings = new URL('../../web/public/fichas/', here);
const texts = (line, count, where) => {
  const parts = line.split('|').map((part) => part.trim());
  if (parts.length < count) throw new Error(`${where}: ${line}`);
  return parts;
};
const five = (parts) => Object.fromEntries(LANGS.map((lang, i) => [lang, parts[i]]));
const point = (text) => (text ? text.split(',').map(Number) : undefined);
const round = (list) => list.map((value) => Math.round(value * 10) / 10);

/**
 * The words of a drawing, two lines each: `id | es | en | fr | de | nl | tag | at` and the example in the
 * five languages. The tag is where the name goes, `x,y`, or `L,y` and `R,y` for the columns at the sides;
 * `at` is the point it marks, when the name is not on the thing itself.
 */
function words(text, tags, where) {
  const lines = text.trim().split('\n');
  const list = [];
  for (let i = 0; i < lines.length; i += 2) {
    const [id, ...rest] = texts(lines[i], 6, where);
    const [side, y] = (rest[5] ?? '').split(',');
    const tag = tags?.[id] ?? (side === 'L' ? [-246, +y] : side === 'R' ? [246, +y] : point(rest[5]));
    if (!tag || tag.some(Number.isNaN)) throw new Error(`${where}: ${id} has no place`);
    const at = point(rest[6]);
    list.push({ id, text: five(rest), example: five(texts(lines[i + 1], 5, where)), tag: round(tag), ...(side === 'L' || side === 'R' ? { side } : {}), ...(at ? { at } : {}) });
  }
  return list;
}

for (const dir of [content, drawings]) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
}
let total = 0;
for (const file of (await readdir(new URL('families/', here))).sort()) {
  for (const card of (await import(new URL(`families/${file}`, here))).default) {
    const number = String(++total).padStart(2, '0');
    const built = {
      id: card.id,
      group: card.group,
      title: five(texts(card.title, 5, card.id)),
      thumb: card.thumb,
      drawings: card.drawings.map(({ id = card.id, title, box = [0, 0, 800, 600], words: text, tags }) => ({
        id, ...(title ? { title } : {}), box, words: words(text, tags, `${card.id}/${id}`),
      })),
    };
    await writeFile(new URL(`${number}-${card.id}.json`, content), `${JSON.stringify(built, null, 1)}\n`);
    for (const { id = card.id, box = [0, 0, 800, 600], draw } of card.drawings) {
      const svg = draw();
      if (/NaN|undefined/.test(svg)) throw new Error(`${id}: something is missing in the drawing`);
      await writeFile(new URL(`${id}.svg`, drawings), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" font-family="Arial, Helvetica, sans-serif">${svg.replace(/\n\s*/g, '')}</svg>\n`);
    }
  }
}
console.log(`${total} fichas`);
