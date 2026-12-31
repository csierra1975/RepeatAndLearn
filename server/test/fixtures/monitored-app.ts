// The app with Sentry on, in its own process as when it runs (node --import instrument). Used by telemetry.test.ts.
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db.js';
import { telemetryFrom } from '../../src/telemetry.js';
import { flush } from '@sentry/node';

const db = await createDb(process.env['DATABASE_URL']!);
const down = async () => {
  // As a failure can come: quoting what it was working on, and who it was for.
  throw new Error('invalid input: "la frase secreta" de persona@example.com desde 203.0.113.7');
};
const app = await buildApp({
  db,
  speech: { say: down, phonemes: down },
  translator: { supports: () => false, translate: down },
  recognizer: { transcribe: down },
  mailer: { send: async () => {} },
  telemetry: telemetryFrom(process.env),
});
await app.listen({ port: 0, host: '127.0.0.1' });
const url = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
const post = (path: string, body: string, type = 'application/json') =>
  fetch(url + path, { method: 'POST', headers: { 'content-type': type, 'x-secreto': 'cabecera-secreta', cookie: 'session=galleta-secreta' }, body });

// A failure of ours, in a request that carries all that must not leave.
await post('/api/auth/login?correo=busqueda@example.com', JSON.stringify({ email: 'persona@example.com', password: 'contraseña secreta' }));
await db.query('DROP TABLE users CASCADE');
await post('/api/auth/login?correo=busqueda@example.com', JSON.stringify({ email: 'persona@example.com', password: 'contraseña secreta' }));
await post('/api/t/uso', JSON.stringify({ event: 'lista_creada', page: '/libros/nuevo', properties: { idioma_base: 'es', titulo: 'mi título secreto', tipo: 'persona@example.com' } }));
const dsn = process.env['SENTRY_DSN_WEB'];
const elsewhere = await post('/api/t/errores', `{"dsn":"http://otra@127.0.0.1:1/9"}\n{}`, 'text/plain');
const ours = await post('/api/t/errores', `${JSON.stringify({ dsn })}\n{"type":"event"}\n{"message":"de la web"}\n`, 'text/plain');
console.log(JSON.stringify({ elsewhere: elsewhere.status, ours: ours.status }));
await flush(3000);
await new Promise((resolve) => setTimeout(resolve, 500));
await app.close();
await db.end();
