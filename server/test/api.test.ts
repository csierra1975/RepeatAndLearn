// Runs against a real PostgreSQL. TEST_DATABASE_URL must point to a disposable database.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { openDb, type Db } from '../src/db.js';

let db: Db;
let app: FastifyInstance;

before(async () => {
  db = await openDb(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5432/repeat_test');
  await db.query('DELETE FROM users');
  // A fake voice: the real one needs Piper and its models.
  const speech = { say: async (lang: string, text: string) => Buffer.from(`${lang}:${text}`), close: () => {} };
  app = await buildApp({ db, speech });
});
after(async () => {
  await app.close();
  await db.end();
});

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function call(method: Method, url: string, cookie?: string, payload?: object) {
  const response = await app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
  const isJson = String(response.headers['content-type']).includes('json');
  return { status: response.statusCode, body: isJson ? response.json() : undefined, response };
}

async function register(email: string) {
  const { status, response } = await call('POST', '/api/auth/register', undefined, {
    email,
    password: 'una-clave-bien-larga',
  });
  assert.equal(status, 201);
  return `session=${response.cookies.find((c) => c.name === 'session')!.value}`;
}

const newBook = (phrases: string[], phrasesPerPage = 25) => ({
  title: 'El día a día',
  level: 'principiante',
  baseLanguage: 'es',
  phrasesPerPage,
  phrases,
});

describe('accounts', () => {
  it('requires a long password and a session', async () => {
    const short = await call('POST', '/api/auth/register', undefined, { email: 'a@b.es', password: 'corta' });
    assert.equal(short.status, 400);
    assert.equal((await call('GET', '/api/books')).status, 401);
  });

  it('logs in, logs out and blocks after repeated failures', async () => {
    const cookie = await register('login@example.com');
    assert.equal((await call('GET', '/api/me', cookie)).body.email, 'login@example.com');
    await call('POST', '/api/auth/logout', cookie);
    assert.equal((await call('GET', '/api/me', cookie)).status, 401);

    const login = (password: string) =>
      call('POST', '/api/auth/login', undefined, { email: 'LOGIN@example.com', password });
    assert.equal((await login('una-clave-bien-larga')).status, 200);
    for (let i = 0; i < 5; i++) assert.equal((await login('mala')).status, 401);
    assert.equal((await login('una-clave-bien-larga')).status, 429);
  });

  it('changing the password closes other sessions, and deleting removes everything', async () => {
    const cookie = await register('change@example.com');
    const changed = await call('PATCH', '/api/me', cookie, {
      currentPassword: 'una-clave-bien-larga',
      password: 'otra-clave-bien-larga',
    });
    assert.equal(changed.status, 200);
    assert.equal((await call('GET', '/api/me', cookie)).status, 401);

    const fresh = `session=${changed.response.cookies.at(-1)!.value}`;
    await call('POST', '/api/books', fresh, newBook(['Hola']));
    assert.equal((await call('DELETE', '/api/me', fresh, { password: 'mala' })).status, 403);
    assert.equal((await call('DELETE', '/api/me', fresh, { password: 'otra-clave-bien-larga' })).status, 204);
    assert.equal((await call('GET', '/api/me', fresh)).status, 401);
  });
});

describe('books', () => {
  it('keeps each person to their own books', async () => {
    const ana = await register('ana@example.com');
    const luis = await register('luis@example.com');
    const { bookId } = (await call('POST', '/api/books', ana, newBook(['Hola']))).body;

    assert.equal((await call('GET', '/api/books', ana)).body.length, 1);
    assert.deepEqual((await call('GET', '/api/books', luis)).body, []);
    for (const [method, url, payload] of [
      ['GET', `/api/books/${bookId}`],
      ['GET', `/api/books/${bookId}/phrases`],
      ['GET', `/api/books/${bookId}/export`],
      ['PATCH', `/api/books/${bookId}`, { title: 'Mío' }],
      ['POST', `/api/books/${bookId}/phrases`, { phrases: ['Adiós'] }],
      ['PATCH', `/api/books/${bookId}/phrases/p0001`, { lang: 'en', text: 'Hi' }],
      ['DELETE', `/api/books/${bookId}/phrases/p0001`],
      ['DELETE', `/api/books/${bookId}`],
      ['POST', '/api/imports', { content: '{"formatVersion":1,"title":"x","baseLanguage":"es","phrases":[]}', bookId }],
    ] as [Method, string, object?][]) {
      assert.equal((await call(method, url, luis, payload)).status, 404, `${method} ${url}`);
    }
  });

  it('numbers the books of a collection by level, renumbering when needed', async () => {
    const cookie = await register('collections@example.com');
    const create = async (collection: string, level: string, title = '') =>
      (await call('POST', '/api/books', cookie, { ...newBook(['Hola']), collection, level, title })).body.bookId as string;
    const list = async () =>
      (await call('GET', '/api/books', cookie)).body.map(
        (b: { collection: string; number: number; title: string }) => `${b.collection} ${b.number} ${b.title}`,
      );

    await create('Restauración', 'avanzado', 'A');
    await create('restauración', 'medio', 'M1');
    await create('', 'medio', 'G');
    assert.deepEqual(await list(), ['General 1 G', 'Restauración 1 M1', 'Restauración 2 A']);

    const second = await create('Restauración', 'medio', 'M2');
    assert.deepEqual(await list(), ['General 1 G', 'Restauración 1 M1', 'Restauración 2 M2', 'Restauración 3 A']);

    await call('PATCH', `/api/books/${second}`, cookie, { collection: 'general', level: 'principiante' });
    assert.deepEqual(await list(), ['General 1 M2', 'General 2 G', 'Restauración 1 M1', 'Restauración 2 A']);
  });

  it('splits phrases into pages and leaves out repeated ones', async () => {
    const cookie = await register('pages@example.com');
    const lines = Array.from({ length: 27 }, (_, i) => `Frase ${i + 1}`);
    const created = (await call('POST', '/api/books', cookie, newBook([...lines, 'frase  1', '']))).body;
    assert.equal(created.added, 27);
    assert.equal(created.duplicates, 1);

    const second = (await call('GET', `/api/books/${created.bookId}/phrases?page=2`, cookie)).body;
    assert.equal(second.pages, 2);
    assert.deepEqual(second.phrases.map((p: { text: { es: string } }) => p.text.es), ['Frase 26', 'Frase 27']);

    const more = (await call('POST', `/api/books/${created.bookId}/phrases`, cookie, { phrases: ['Frase 27', 'Nueva'] }))
      .body;
    assert.deepEqual([more.added, more.duplicates], [1, 1]);
  });

  it('corrects translations and refuses to repeat an original phrase', async () => {
    const cookie = await register('edit@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola', 'Adiós']))).body;
    const url = `/api/books/${bookId}/phrases/p0001`;
    assert.equal((await call('PATCH', url, cookie, { lang: 'en', text: 'Hello' })).status, 204);
    assert.equal((await call('PATCH', url, cookie, { lang: 'es', text: 'adiós' })).status, 409);
    const page = (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body;
    assert.deepEqual(page.phrases[0].text, { es: 'Hola', en: 'Hello' });
  });

  it('gives the audio of a phrase only to its owner', async () => {
    const cookie = await register('audio@example.com');
    const other = await register('audio2@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola']))).body;
    const url = `/api/books/${bookId}/phrases/p0001/audio`;
    const audio = await call('GET', `${url}/es`, cookie);
    assert.equal(audio.response.headers['content-type'], 'audio/wav');
    assert.equal(audio.response.body, 'es:Hola');
    assert.equal((await call('GET', `${url}/en`, cookie)).status, 404);
    assert.equal((await call('GET', `${url}/es`, other)).status, 404);
  });

  it('mixes a random session without repeating phrases', async () => {
    const cookie = await register('random@example.com');
    const lines = Array.from({ length: 40 }, (_, i) => `Frase ${i + 1}`);
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(lines, 10))).body;
    const get = async (query: string) =>
      (await call('GET', `/api/books/${bookId}/phrases?order=random${query}`, cookie)).body.phrases.map(
        (p: { id: string }) => p.id,
      );
    assert.equal(new Set(await get('')).size, 40);
    assert.equal(new Set(await get('&limit=15')).size, 15);
    assert.equal((await get('&limit=500')).length, 40);
  });

  it('saves the rhythm of each person', async () => {
    const cookie = await register('rhythm@example.com');
    assert.equal((await call('GET', '/api/me', cookie)).body.rhythm, 'normal');
    const saved = await call('PATCH', '/api/me', cookie, { rhythm: 'personalizado', think: 3.5, calm: 0.5, rest: 0 });
    assert.deepEqual([saved.body.think, saved.body.calm, saved.body.rest], [3.5, 0.5, 0]);
    assert.equal((await call('PATCH', '/api/me', cookie, { calm: 0.1 })).status, 400);
  });

  it('exports a book that imports back identical', async () => {
    const cookie = await register('json@example.com');
    const content = JSON.stringify({
      formatVersion: 1,
      collection: 'Arte',
      title: 'Viajes',
      level: 'medio',
      baseLanguage: 'es',
      phrasesPerPage: 10,
      phrases: [
        { id: 'p0002', text: { es: '¿Qué hora es?', en: 'What time is it?', de: 'Wie spät ist es?' }, automatic: ['de'] },
        { text: { es: 'Tengo hambre.' } },
        { text: { es: 'tengo hambre.' } },
      ],
    });
    const importAndExport = async (source: string) => {
      const review = (await call('POST', '/api/imports', cookie, { content: source })).body;
      const { bookId } = (await call('POST', `/api/imports/${review.importId}/confirm`, cookie)).body;
      assert.equal((await call('POST', `/api/imports/${review.importId}/confirm`, cookie)).status, 404);
      return { review, file: (await call('GET', `/api/books/${bookId}/export`, cookie)).response.body };
    };
    const first = await importAndExport(content);
    assert.deepEqual([first.review.phrases, first.review.translated, first.review.duplicates], [2, 1, 1]);
    assert.deepEqual(JSON.parse(first.file).phrases.map((p: { id: string }) => p.id), ['p0002', 'p0001']);
    assert.equal((await importAndExport(first.file)).file, first.file);
  });

  it('explains why a file is rejected', async () => {
    const cookie = await register('bad@example.com');
    for (const content of ['no es json', '{"formatVersion":2}', '{"formatVersion":1,"title":"x","baseLanguage":"es","phrases":[{"text":{"en":"Hi"}}]}']) {
      const result = await call('POST', '/api/imports', cookie, { content });
      assert.equal(result.status, 400);
      assert.ok(result.body.message.length > 10);
    }
  });
});
