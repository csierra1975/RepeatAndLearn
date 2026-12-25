import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { readExcel } from '../src/excel.js';
import { limiter, visitor } from '../src/limits.js';
import { checkWords } from '../src/restricted.js';
import { tidyAudios } from '../src/speech.js';

describe('limits', () => {
  it('counts for each key and starts again when the time is over', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: 0 });
    const { take, giveBack } = limiter(2, 1);
    assert.deepEqual([take('a'), take('a'), take('a'), take('b')], [true, true, false, true]);
    giveBack('a');
    assert.deepEqual([take('a'), take('a')], [true, false]);
    t.mock.timers.tick(60_000);
    assert.equal(take('a'), true);
  });

  it('takes the addresses of one home as one visitor', () => {
    assert.equal(visitor('203.0.113.7'), '203.0.113.7');
    assert.equal(visitor('::ffff:203.0.113.7'), '203.0.113.7');
    assert.equal(visitor('2001:db8:1:2:aaaa::1'), visitor('2001:db8:1:2::9'));
    assert.notEqual(visitor('2001:db8:1:2::1'), visitor('2001:db8:1:3::1'));
    assert.equal(visitor('::1'), '0:0:0:0');
  });

  it('deletes the audios heard longest ago when they take too much', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'audio-'));
    for (const day of [3, 1, 2, 4]) {
      await writeFile(join(dir, `${day}.wav`), Buffer.alloc(100));
      await utimes(join(dir, `${day}.wav`), day * 86400, day * 86400);
    }
    await tidyAudios(dir, 400);
    assert.equal((await readdir(dir)).length, 4);
    await tidyAudios(dir, 250);
    assert.deepEqual((await readdir(dir)).sort(), ['3.wav', '4.wav']);
    await rm(dir, { recursive: true });
  });

  it('lets others be attended to while a long file is looked at', async () => {
    const phrases = Array.from({ length: 1000 }, (_, i) => ({ text: { es: `${i}${' a b c d'.repeat(60)}` } }));
    let turns = 0;
    const count = setInterval(() => turns++, 1);
    await checkWords(phrases);
    clearInterval(count);
    assert.ok(turns >= 2, String(turns));
  });
});

/** An Excel file with those rows, as small as one made to do harm. */
function excel(rows: string): Buffer {
  const files = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`,
  };
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(text);
    const sizes = Buffer.alloc(26);
    sizes.writeUInt16LE(20, 0);
    sizes.writeUInt16LE(8, 4);
    sizes.writeUInt32LE(crc32(text), 10);
    sizes.writeUInt32LE(data.length, 14);
    sizes.writeUInt32LE(Buffer.byteLength(text), 18);
    sizes.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), sizes, Buffer.from(name), data);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(offset, 10);
    index.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), sizes, place, Buffer.from(name));
    offset += 30 + name.length + data.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(parts.length / 4, 8);
  end.writeUInt16LE(parts.length / 4, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}
const cell = (at: string, text: string) => `<c r="${at}" t="inlineStr"><is><t>${text}</t></is></c>`;

describe('Excel files', () => {
  it('are read when they are normal', async () => {
    assert.deepEqual(await readExcel(excel(`<row r="1">${cell('A1', 'es')}${cell('B1', 'en')}</row>`)), [['es', 'en']]);
    await assert.rejects(readExcel(Buffer.from('nada')), /No se ha podido leer/);
  });

  it('cannot take the memory of the server: by what they unpack to, or by a cell far away', async () => {
    const long = 'a'.repeat(400);
    const bomb = excel(Array.from({ length: 80_000 }, (_, i) => `<row r="${i + 1}">${cell(`A${i + 1}`, long)}</row>`).join(''));
    const far = excel(`<row r="1">${cell('A1', 'es')}</row><row r="200000">${cell('XFD200000', 'x')}</row>`);
    const wide = excel(`<row r="1">${cell('XFD1', 'x')}</row>`);
    const before = process.memoryUsage().rss;
    for (const file of [bomb, far, wide]) await assert.rejects(readExcel(file), /demasiado grande/);
    assert.ok(process.memoryUsage().rss - before < 600e6);
    // And it goes on reading the next ones.
    assert.equal((await readExcel(excel(`<row r="1">${cell('A1', 'Hola')}</row>`)))[0]![0], 'Hola');
  });
});
