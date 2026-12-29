// Excel files, which are ZIP files with XML inside: read apart from the server and with limits.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { AppError } from './errors.js';
import { logFailure } from './log.js';
import { measure } from './monitor.js';

/** A full book, 5000 phrases of 500 characters in four languages, is about 11 MB of XML. */
const MAX_UNPACKED_BYTES = 30 * 1024 * 1024;
const MAX_MEMORY_MB = 256;
const MAX_MS = 15_000;

export type ExcelAnswer = { rows: string[][] } | { error: 'unreadable' | 'too big' };

const unreadable = () => new AppError(400, 'No se ha podido leer el fichero Excel.');
const tooBig = () => new AppError(400, 'El fichero Excel es demasiado grande. Deja en la primera hoja solo las frases y vuelve a intentarlo.');

/** What the file takes up once unpacked, without unpacking it. The reader unpacks no more than this. */
function unpackedBytes(bytes: Buffer): number {
  let total = 0;
  try {
    unzipSync(bytes, {
      filter: ({ originalSize }) => {
        total += originalSize;
        return false;
      },
    });
  } catch {
    throw unreadable();
  }
  return total;
}

/** The options of the server, without those that load Sentry (and the value that follows «--import»). */
export function withoutMonitoring(options: string[]): string[] {
  const unwanted = (option = '') => /instrument\.(js|ts)$|^--env-file/.test(option);
  return options.filter((option, index) => !unwanted(option) && !(option === '--import' && unwanted(options[index + 1])));
}

function readApart(bytes: Buffer): Promise<string[][]> {
  // The same file, before and after being compiled.
  const file = fileURLToPath(new URL(`./excel-reader${import.meta.url.endsWith('.ts') ? '.ts' : '.js'}`, import.meta.url));
  // A process and not a thread: the limit of memory of a thread does not stop it in time.
  const reader = fork(file, {
    // Without Sentry, which would load itself and the .env of the server in there too.
    execArgv: [...withoutMonitoring(process.execArgv), `--max-old-space-size=${MAX_MEMORY_MB}`],
    env: {}, // It needs none of the passwords of the server.
    serialization: 'advanced',
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  return new Promise<string[][]>((resolve, reject) => {
    const timer = setTimeout(() => reject(tooBig()), MAX_MS);
    reader.once('message', (answer: ExcelAnswer) => {
      if ('rows' in answer) resolve(answer.rows);
      else reject(answer.error === 'too big' ? tooBig() : unreadable());
    });
    reader.once('error', (error) => {
      logFailure('[excel] no se ha podido leer un fichero', error);
      reject(unreadable());
    });
    // Node ends the process when it runs out of memory. After an answer this does nothing.
    reader.once('exit', (code, signal) => {
      clearTimeout(timer);
      reject(signal || code ? tooBig() : unreadable());
    });
    reader.send(bytes, (error) => error && reject(unreadable()));
  }).finally(() => void reader.kill('SIGKILL'));
}

/** One file at a time, so that several together do not take the memory of the server. */
let last: Promise<unknown> = Promise.resolve();

/** The cells of the first sheet. */
export async function readExcel(bytes: Buffer): Promise<string[][]> {
  if (unpackedBytes(bytes) > MAX_UNPACKED_BYTES) throw tooBig();
  const reading = last.then(() => measure('lectura de Excel', { bytes: bytes.length }, () => readApart(bytes)));
  last = reading.catch(() => {});
  return reading;
}
