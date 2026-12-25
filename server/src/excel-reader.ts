// Reads one Excel file in a process of its own. A small file can ask for a huge table, so the process has
// its own limit of memory and time, set in excel.ts, and the server goes on whatever happens here.
import { readSheet } from 'read-excel-file/universal-single-thread';
import type { ExcelAnswer } from './excel.js';

/** Far more than the languages there are. */
const MAX_COLUMNS = 50;
const MAX_ROWS = 50_000;

async function read(bytes: Uint8Array): Promise<ExcelAnswer> {
  let sheet;
  try {
    sheet = await readSheet(new Uint8Array(bytes).buffer);
  } catch {
    return { error: 'unreadable' };
  }
  if (sheet.length > MAX_ROWS || (sheet[0]?.length ?? 0) > MAX_COLUMNS) return { error: 'too big' };
  return { rows: sheet.map((row) => row.map((cell) => String(cell ?? ''))) };
}

process.once('message', async (bytes: Uint8Array) => {
  process.send!(await read(bytes), () => process.disconnect());
});
