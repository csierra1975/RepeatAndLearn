import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { openDb } from './db.js';
import { whisperRecognizer } from './recognizer.js';
import { piperSpeech } from './speech.js';
import { opusTranslator } from './translator.js';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const python = process.env['PYTHON'] ?? fromHere('../tts/.venv/bin/python');
const speech = piperSpeech({
  python,
  worker: fromHere('../tts/worker.py'),
  voicesDir: process.env['VOICES_DIR'] ?? fromHere('../tts/voices'),
  audioDir: process.env['AUDIO_DIR'] ?? fromHere('../../data/audio'),
});

const db = await openDb(process.env['DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5432/repeat');
const app = await buildApp({
  db,
  speech,
  recognizer: whisperRecognizer(python, fromHere('../tts/transcribe.py'), process.env['WHISPER_DIR'] ?? fromHere('../tts/whisper')),
  translator: opusTranslator(process.env['MODELS_DIR'] ?? fromHere('../../data/models')),
  logger: true,
  secureCookie: process.env['COOKIE_SECURE'] === 'true',
  webRoot: fromHere('../../web/dist/web/browser'),
});
await app.listen({ port: Number(process.env['PORT'] ?? 3000), host: process.env['HOST'] ?? '127.0.0.1' });
