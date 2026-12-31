// What reaches Sentry and PostHog, with a stand-in for both: never a text, an email, an address nor a cookie.
// Uses the database of TEST_DATABASE_URL with «_telemetry» at the end, which it deletes and makes again.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { withoutMonitoring } from '../src/excel.js';
import { cleanName, keptAttributes, scrub } from '../src/privacy.js';

const SECRETS = ['la frase secreta', 'persona@example.com', 'busqueda@example.com', '203.0.113.7', 'contraseña secreta', 'cabecera-secreta', 'galleta-secreta', 'mi título secreto'];

describe('what is sent out', () => {
  const received: { path: string; body: string }[] = [];
  const collector = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      const raw = Buffer.concat(chunks);
      const body = request.headers['content-encoding'] === 'gzip' ? gunzipSync(raw) : raw;
      received.push({ path: request.url!, body: body.toString() });
      response.end('{}');
    });
  });
  let answers: { elsewhere: number; ours: number };

  before(async () => {
    await new Promise<void>((resolve) => collector.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(collector.address() as AddressInfo).port}`;
    const database = new URL(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
    database.pathname += '_telemetry';
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ['--import', 'tsx', '--import', './src/instrument.ts', 'test/fixtures/monitored-app.ts'],
      {
        cwd: fileURLToPath(new URL('..', import.meta.url)),
        env: {
          PATH: process.env['PATH'],
          DATABASE_URL: database.href,
          SENTRY_DSN: `http://clave@${host}/1`,
          SENTRY_DSN_WEB: `http://clave@${host}/2`,
          POSTHOG_KEY: 'phc_prueba',
          POSTHOG_HOST: `http://${host}`,
        },
      },
    );
    answers = JSON.parse(stdout.trim().split('\n').pop()!);
  }, { timeout: 60_000 });
  after(() => collector.close());

  it('sends the failures of the server with where they happened', () => {
    const server = received.filter(({ path }) => path.startsWith('/api/1/envelope')).map(({ body }) => body).join('\n');
    assert.match(server, /"route":"POST \/api\/auth\/login"/);
    assert.match(server, /"code":"[A-Z0-9]{6}"/);
  });

  it('carries no text, email, address, header nor cookie', () => {
    const all = received.map(({ body }) => body).join('\n');
    for (const secret of SECRETS) assert.ok(!all.includes(secret), secret);
  });

  it('counts the use without saying who, keeping only the listed data', () => {
    const { batch: [event] } = JSON.parse(received.find(({ path }) => path === '/batch/')!.body);
    assert.equal(event.event, 'lista_creada');
    assert.deepEqual(event.properties, { idioma_base: 'es', page: '/libros/nuevo', $process_person_profile: false, $geoip_disable: true });
    assert.match(event.distinct_id, /^[0-9a-f]{32}$/);
  });

  it('passes on the errors of the web only to its own project', () => {
    assert.deepEqual(answers, { elsewhere: 400, ours: 204 });
    assert.equal(received.filter(({ path }) => path.startsWith('/api/2/envelope')).length, 1);
  });

  it('cleans messages, names and data of the measures', () => {
    assert.equal(scrub('550 <ana@example.com> rejected by 10.0.0.1'), '550 <[correo]> rejected by [ip]');
    assert.equal(scrub('relation "users" does not exist'), 'relation "users" does not exist');
    assert.equal(scrub('invalid input syntax for type uuid: "hola"'), 'invalid input syntax for type uuid: "…"');
    assert.equal(cleanName('GET /api/books/12/phrases?order=review'), 'GET /api/books/:id/phrases');
    assert.deepEqual(keptAttributes({ 'http.route': '/a', 'client.address': '1', 'url.full': 'x', 'app.lang': 'es' }), { 'http.route': '/a', 'app.lang': 'es' });
  });

  it('does not load Sentry in the process that reads Excel files', () => {
    assert.deepEqual(withoutMonitoring(['--env-file-if-exists=../.env', '--import', './dist/instrument.js', '--import', 'tsx']), ['--import', 'tsx']);
  });
});
