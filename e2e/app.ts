// The whole application in a real browser: the built web, the server and a real PostgreSQL. Only what needs
// other services is faked: voice, translator, speech recognition and the sending of emails.
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { buildApp } from '../server/src/app.js';
import { createDb } from '../server/src/db.js';

/** Whoever makes an account with it is superadministrator. */
export const ADMIN = 'jefa@example.com';
const FIRST_PORT = Number(process.env['E2E_PORT'] ?? 3999);

/** Half a second of silence. */
function silence() {
  const samples = 8000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  return wav;
}

/** The files of tests run at the same time: each one asks with its own name and number, and shares nothing. */
export async function start(name = 'e2e', number = 0) {
  const port = FIRST_PORT + number;
  const url = `http://127.0.0.1:${port}`;
  // Its own database, deleted and made again.
  const database = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  database.pathname += `_${name}`;
  const db = await createDb(database.href);
  const mails: { to: string; text: string }[] = [];
  /** What the recogniser will hear in the next recordings, in order. */
  const heard: string[] = [];
  const app = await buildApp({
    db,
    speech: { say: async () => silence(), phonemes: async (_lang, texts) => texts },
    translator: { supports: () => true, translate: async (_from, to, text) => `${to} ${text}` },
    recognizer: { transcribe: async () => heard.shift() ?? 'nothing at all' },
    mailer: { send: async (to, _subject, text) => void mails.push({ to, text }) },
    appUrl: url,
    admins: [ADMIN],
    situationsDir: fileURLToPath(new URL('../server/content/situations', import.meta.url)),
    webRoot: fileURLToPath(new URL('../web/dist/web/browser', import.meta.url)),
  });
  await app.listen({ port, host: '127.0.0.1' });
  // A made-up microphone that is allowed without asking.
  const browser: Browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  });
  const errors: string[] = [];
  /** A browser of its own, as if it were another person's. */
  const newPage = async () => {
    const context = await browser.newContext({ locale: 'es-ES', viewport: { width: 1280, height: 900 } });
    const page: Page = await context.newPage();
    page.setDefaultTimeout(15_000);
    page.on('pageerror', (error) => errors.push(error.message));
    return page;
  };
  /** The link of the last email sent to someone, once it arrives. */
  const linkFor = async (email: string) => {
    for (let i = 0; i < 500; i++) {
      const link = mails.findLast((mail) => mail.to === email)?.text.match(/https?:\/\/\S+/)?.[0];
      if (link) return link;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`No email for ${email}`);
  };
  return {
    url,
    db,
    mails,
    heard,
    page: await newPage(),
    errors,
    linkFor,
    newPage,
    async stop() {
      await browser.close();
      await app.close();
      await db.end();
    },
  };
}
