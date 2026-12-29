import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { connect, DatabaseOutdated } from './db.js';
import { logFailure } from './log.js';
import { periodic } from './monitor.js';
import { telemetryFrom } from './telemetry.js';
import { wikdictDictionary } from './dictionary.js';
import { smtpMailer } from './mail.js';
import { moderatorFrom } from './moderation.js';
import { whisperRecognizer } from './recognizer.js';
import { sendReminders } from './reminders.js';
import { piperSpeech } from './speech.js';
import { opusTranslator } from './translator.js';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const env = (name: string, byDefault: string) => process.env[name] || byDefault;

const port = Number(env('PORT', '3000'));
const db = await connect(env('DATABASE_URL', 'postgres://repeat:repeat@localhost:5440/repeat')).catch((error) => {
  if (!(error instanceof DatabaseOutdated)) throw error;
  console.error(error.message);
  process.exit(1);
});
const mailer = smtpMailer(env('SMTP_URL', 'smtp://127.0.0.1:1125'), env('MAIL_FROM', 'RepeatAndLearn <no-reply@localhost>'));
const appUrl = env('APP_URL', `http://localhost:${port}`);
const app = await buildApp({
  db,
  speech: piperSpeech(env('PIPER_URL', 'http://127.0.0.1:8102'), env('AUDIO_DIR', fromHere('../../data/audio')), Number(env('AUDIO_MAX_MB', '2048')) * 1024 ** 2),
  recognizer: whisperRecognizer(env('WHISPER_URL', 'http://127.0.0.1:8101')),
  translator: opusTranslator(env('MODELS_DIR', fromHere('../../data/models'))),
  dictionary: wikdictDictionary(env('DICTIONARY_DIR', fromHere('../../data/dictionaries'))),
  mailer,
  appUrl,
  logger: true,
  moderator: moderatorFrom(process.env),
  telemetry: telemetryFrom(process.env),
  situationsDir: fromHere('../content/situations'),
  admins: env('ADMIN_EMAILS', '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean),
  secureCookie: process.env['COOKIE_SECURE'] === 'true',
  trustProxy: process.env['TRUST_PROXY'] === 'true',
  webRoot: fromHere('../../web/dist/web/browser'),
});
await app.listen({ port, host: env('HOST', '127.0.0.1') });

// Looked at every quarter of an hour: each person gets theirs from the evening of their own day.
const remind = () => {
  const failed = (error: unknown) => logFailure('No se ha podido enviar un recordatorio', error);
  periodic('recordatorios', 15, () => sendReminders(db, mailer, appUrl, failed)).catch(failed);
};
remind();
setInterval(remind, 15 * 60 * 1000).unref();
