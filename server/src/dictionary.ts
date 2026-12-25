// What single words mean. Behind an interface, like the translator and the voice.
import { mkdir, open, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { frenchBaseForms, isPlainlyForm } from './french.js';
import { dutchBaseForms } from './dutch.js';
import { germanBaseForms } from './german.js';

export interface Meaning {
  /** «verbo», «nombre»…, or empty when unknown. */
  part: string;
  translations: string[];
}

export interface Entry {
  /** The form found, which may be the base form of what was asked («went» → «go»). */
  word: string;
  meanings: Meaning[];
}

export interface Dictionary {
  /** Null when the word is not in the dictionary. */
  lookup(from: string, to: string, word: string): Promise<Entry | null>;
}

/** Without a dictionary every word is left to the translator. */
export const noDictionary: Dictionary = { lookup: async () => null };

const PAIRS = ['es-en', 'en-es', 'es-de', 'de-es', 'en-de', 'de-en', 'es-fr', 'fr-es', 'en-fr', 'fr-en', 'de-fr', 'fr-de',
  'es-nl', 'nl-es', 'en-nl', 'nl-en', 'fr-nl', 'nl-fr', 'de-nl', 'nl-de'];
const PARTS: Record<string, string> = {
  Noun: 'nombre',
  Verb: 'verbo',
  Adjective: 'adjetivo',
  Adverb: 'adverbio',
  Pronoun: 'pronombre',
  Preposition: 'preposición',
  Conjunction: 'conjunción',
  Interjection: 'interjección',
  Article: 'artículo',
  Determiner: 'determinante',
  Numeral: 'número',
  Proper_noun: 'nombre propio',
};

/** Common English irregular forms; the dictionary only has base forms. */
const IRREGULAR = Object.fromEntries(
  `am:be is:be are:be was:be were:be been:be has:have had:have does:do did:do done:do went:go gone:go goes:go
   said:say made:make took:take taken:take came:come saw:see seen:see knew:know known:know got:get gotten:get
   gave:give given:give found:find thought:think told:tell became:become left:leave felt:feel brought:bring
   began:begin begun:begin kept:keep held:hold wrote:write written:write stood:stand heard:hear meant:mean
   met:meet ran:run paid:pay sat:sit spoke:speak spoken:speak led:lead grew:grow grown:grow lost:lose fell:fall
   fallen:fall sent:send built:build understood:understand drew:draw drawn:draw broke:break broken:break
   spent:spend rose:rise risen:rise drove:drive driven:drive bought:buy wore:wear worn:wear chose:choose
   chosen:choose ate:eat eaten:eat drank:drink drunk:drink slept:sleep swam:swim sang:sing sold:sell taught:teach
   caught:catch flew:fly flown:fly forgot:forget forgotten:forget slid:slide won:win lent:lend men:man
   women:woman children:child people:person feet:foot teeth:tooth mice:mouse better:good best:good worse:bad
   worst:bad`
    .split(/\s+/)
    .map((pair) => pair.split(':')),
) as Record<string, string>;

/** Base forms an English word could come from, the likeliest first. */
export function baseForms(word: string): string[] {
  const lower = word.toLowerCase().replace(/['’]s$/, '');
  const forms = IRREGULAR[lower] ? [IRREGULAR[lower]] : [];
  const cut = (ending: string, ...add: string[]) => {
    if (lower.length > ending.length + 1 && lower.endsWith(ending)) {
      const stem = lower.slice(0, -ending.length);
      forms.push(...add.map((more) => stem + more));
      // «stopped», «running»: the doubled consonant goes.
      if ((ending === 'ed' || ending === 'ing') && /([b-df-hj-np-tv-z])\1$/.test(stem)) forms.push(stem.slice(0, -1));
    }
  };
  cut('ies', 'y');
  cut('ied', 'y');
  cut('es', '', 'e');
  cut('s', '');
  cut('ed', '', 'e');
  cut('ing', '', 'e');
  return [...new Set(forms)];
}

interface Row {
  lexentry: string | null;
  trans_list: string;
  score: number;
  is_good: number;
}

/** What a WikDict database says about one spelling: its meanings by part of speech, the usual first. */
export function readEntry(db: DatabaseSync, word: string): (Entry & { good: boolean }) | null {
  const rows = db
    .prepare('SELECT lexentry, trans_list, score, is_good FROM translation WHERE written_rep = ? ORDER BY importance DESC')
    .all(word) as unknown as Row[];
  if (!rows.length) return null;
  const good = rows.some((row) => row.is_good);
  const parts = new Map<string, Map<string, { best: number; sum: number }>>();
  for (const row of rows) {
    if (good && !row.is_good) continue;
    const part = PARTS[row.lexentry?.match(/__([A-Za-z_]+?)__/)?.[1] ?? ''] ?? '';
    const found = parts.get(part) ?? new Map<string, { best: number; sum: number }>();
    // The first translations of each sense are the usual ones.
    for (const translation of row.trans_list.split(' | ').slice(0, 2)) {
      const before = found.get(translation) ?? { best: 0, sum: 0 };
      found.set(translation, { best: Math.max(before.best, row.score), sum: before.sum + row.score });
    }
    parts.set(part, found);
  }
  const meanings = [...parts]
    .map(([part, found]) => {
      // A translation is more usual the better its best sense is and the more senses share it.
      const ranked = [...found]
        .map(([translation, { best, sum }]) => ({ translation, weight: best + sum / 4 }))
        .sort((a, b) => b.weight - a.weight);
      // The word itself («go», the board game) only when there is nothing else.
      const other = ranked.filter(({ translation }) => translation.toLowerCase() !== word.toLowerCase());
      const usual = (other.length ? other : ranked).slice(0, 4);
      return { part, weight: usual[0]!.weight, translations: usual.map(({ translation }) => translation) };
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .map(({ part, translations }) => ({ part, translations }));
  return { word, meanings, good };
}

/**
 * WikDict (https://www.wikdict.com, data from Wiktionary, CC BY-SA). Each language pair is one SQLite
 * file, downloaded the first time it is needed; words are then looked up on this server.
 */
export function wikdictDictionary(dir: string, source = 'https://download.wikdict.com/dictionaries/sqlite/2'): Dictionary {
  const opened = new Map<string, Promise<DatabaseSync>>();

  async function load(pair: string): Promise<DatabaseSync> {
    const file = join(dir, `${pair}.sqlite3`);
    const header = async (path: string) => {
      const handle = await open(path);
      try {
        const { buffer } = await handle.read(Buffer.alloc(15), 0, 15, 0);
        return buffer.toString();
      } finally {
        await handle.close();
      }
    };
    if ((await header(file).catch(() => '')) !== 'SQLite format 3') {
      const response = await fetch(`${source}/${pair}.sqlite3`, { signal: AbortSignal.timeout(120_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      if (data.subarray(0, 15).toString() !== 'SQLite format 3') throw new Error('not a dictionary');
      await mkdir(dir, { recursive: true });
      await writeFile(`${file}.part`, data);
      await rename(`${file}.part`, file);
    }
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(file, { readOnly: true });
    // Without an index every word would read the whole table; the file itself is left as it came.
    db.exec('PRAGMA temp_store = MEMORY');
    db.exec('CREATE TEMP TABLE words AS SELECT lexentry, written_rep, trans_list, score, is_good, importance FROM main.translation');
    db.exec('CREATE INDEX temp.words_written ON words (written_rep)');
    db.exec('CREATE TEMP VIEW translation AS SELECT * FROM temp.words');
    return db;
  }

  return {
    async lookup(from, to, word) {
      const pair = `${from}-${to}`;
      if (!PAIRS.includes(pair)) return null;
      let ready = opened.get(pair);
      if (!ready) {
        ready = load(pair);
        ready.catch(() => opened.delete(pair));
        opened.set(pair, ready);
      }
      let db: DatabaseSync;
      try {
        db = await ready;
      } catch (error) {
        console.error(`[diccionario] ${pair}`, error);
        return null;
      }
      const lower = word.toLocaleLowerCase(from);
      const spellings = [word, lower, lower.charAt(0).toLocaleUpperCase(from) + lower.slice(1)];
      const forms = from === 'en' ? baseForms(word) : from === 'fr' ? frenchBaseForms(word) : from === 'de' ? germanBaseForms(word) : from === 'nl' ? dutchBaseForms(word) : [];
      const candidates = from === 'fr' && isPlainlyForm(word) ? [...forms, ...spellings] : [...spellings, ...forms];
      let weak: Entry | null = null;
      // A doubtful entry for the word as written («leaves») gives way to a good one for its base form.
      for (const spelling of new Set(candidates)) {
        const entry = readEntry(db, spelling);
        if (!entry) continue;
        const { good, ...found } = entry;
        if (good) return found;
        weak ??= found;
      }
      return weak;
    },
  };
}
