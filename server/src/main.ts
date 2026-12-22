import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { openDb } from './db.js';

const db = await openDb(process.env['DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5432/repeat');
const app = await buildApp({
  db,
  logger: true,
  secureCookie: process.env['COOKIE_SECURE'] === 'true',
  webRoot: fileURLToPath(new URL('../../web/dist/web/browser', import.meta.url)),
});
await app.listen({ port: Number(process.env['PORT'] ?? 3000), host: process.env['HOST'] ?? '127.0.0.1' });
