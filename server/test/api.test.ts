// Runs against a real PostgreSQL. The database of TEST_DATABASE_URL is deleted and made again.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import writeXlsxFile from 'write-excel-file/node';
import { fileURLToPath } from 'node:url';
import { sendReminders } from '../src/reminders.js';
import { buildApp } from '../src/app.js';
import { createDb, type Db } from '../src/db.js';
import { situationsSql } from '../src/situations.js';

// The fake translator and recogniser can be made to fail, to answer something else or to take their time.
const translating = { down: false, say: null as string | null, hold: null as { text: string; asked: () => void; go: Promise<void> } | null };
const recognizing = { waiting: 0, go: null as Promise<void> | null };
let db: Db;
const mails: { to: string; text: string }[] = [];
let app: FastifyInstance;
// A fake second filter: it dislikes wishing death, and can be made to fail.
const moderation = { down: false, seen: [] as string[] };
const moderator = {
  name: 'Modelo de prueba',
  async flagged(texts: string[]) {
    if (moderation.down) throw new Error('down');
    moderation.seen.push(...texts);
    return texts.map((text) => text.includes('te mueras'));
  },
};

before(async () => {
  db = await createDb(process.env['TEST_DATABASE_URL'] ?? 'postgres://repeat:repeat@localhost:5440/repeat_test');
  // A fake voice: the real one needs Piper and its models.
  const speech = {
    say: async (lang: string, text: string) => Buffer.from(`${lang}:${text}`),
    phonemes: async (lang: string, texts: string[]) => texts.map((text) => `${lang} ${text}`),
  };
  // A fake translator too, only between Spanish, English and German.
  const translator = {
    supports: (from: string, to: string) => [from, to].every((lang) => ['es', 'en', 'de', 'fr'].includes(lang)),
    translate: async (_from: string, to: string, text: string) => {
      if (translating.down) throw new Error('down');
      if (translating.hold?.text === text) {
        translating.hold.asked();
        await translating.hold.go;
      }
      return translating.say ?? `${to}: ${text}`;
    },
  };
  // The fake recogniser "hears" the bytes that are sent as the recording.
  const recognizer = {
    transcribe: async (_lang: string, wav: Buffer) => {
      if (recognizing.go) {
        recognizing.waiting++;
        await recognizing.go;
      }
      return wav.toString();
    },
  };
  const mailer = { send: async (to: string, _subject: string, text: string) => void mails.push({ to, text }) };
  const situationsDir = fileURLToPath(new URL('./fixtures/situations', import.meta.url));
  // The other tests make more things than a new account may: the numbers have their own tests below.
  await db.query(`INSERT INTO settings (name, value) VALUES ('limit-lists', '1000'), ('limit-situations', '1000'), ('limit-activities', '200'), ('limit-courses', '50'), ('users-limited', 'false')`);
  await db.query(await situationsSql(situationsDir));
  app = await buildApp({ db, speech, translator, recognizer, mailer, appUrl: 'https://app.example', situationsDir, admins: ['market-admin@example.com'], moderator });
});
after(async () => {
  await app.close();
  await db.end();
});

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function call(method: Method, url: string, cookie?: string, payload?: object) {
  const response = await app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
  const isJson = String(response.headers['content-type']).includes('json');
  return { status: response.statusCode, body: isJson ? response.json() : undefined, response };
}

const password = 'una-clave-bien-larga';
let visitors = 0;
/** Asks for an account, each from a different place, and gives the token of the email. */
async function askAccount(body: object & { email: string }) {
  const before = mails.length;
  const response = await app.inject({
    method: 'POST', url: '/api/auth/register', payload: { password, ...body }, remoteAddress: `10.0.${++visitors >> 8}.${visitors & 255}`,
  });
  assert.equal(response.statusCode, 202);
  assert.equal(response.cookies.length, 0);
  // Taken out, so the tests that look at the emails see only theirs.
  const [mail] = mails.splice(before);
  return mail!.text.match(/https:\/\/app\.example\/confirmar#(\S+)/)?.[1] ?? '';
}
const confirmed = async (body: object & { email: string }) =>
  call('POST', '/api/auth/register/confirm', undefined, { token: await askAccount(body), password });

/** Enters as who administers does: with the password and the code sent by email. */
async function signInWithCode(email: string) {
  const { body } = await call('POST', '/api/auth/login', undefined, { email, password: 'una-clave-bien-larga' });
  const code = mails.at(-1)!.text.match(/\b\d{6}\b/)![0];
  const { response } = await call('POST', '/api/auth/login/code', undefined, { token: body.codeToken, code });
  return `session=${response.cookies.find((c) => c.name === 'session')!.value}`;
}

async function register(email: string) {
  const { status, response } = await confirmed({ email });
  assert.equal(status, 201);
  return `session=${response.cookies.find((c) => c.name === 'session')!.value}`;
}

/** Emails are sent after answering: waits for them, and a little more in case there are too many. */
async function mailsArrive(all: () => boolean) {
  for (let i = 0; i < 1000 && !all(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
  await new Promise((resolve) => setTimeout(resolve, 100));
}

async function translated(cookie: string, bookId: string, lang: string) {
  for (let i = 0; i < 2000; i++) {
    const { body } = await call('GET', `/api/books/${bookId}/languages/${lang}`, cookie);
    if (body.status === 'done') return body;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail('not translated');
}

const textsOf = async (cookie: string, bookId: string) =>
  (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body.phrases.map(
    (p: { text: Record<string, string> }) => p.text,
  );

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

  it('keeps the session after closing the browser only when asked, and forgets the expired ones', async () => {
    await register('recordar@example.com');
    const login = async (remember?: boolean) => {
      const { response } = await call('POST', '/api/auth/login', undefined, {
        email: 'recordar@example.com',
        password: 'una-clave-bien-larga',
        remember,
      });
      return response.cookies.find((c) => c.name === 'session')!;
    };
    const brief = await login();
    assert.equal(brief.maxAge, undefined);
    assert.equal(brief.expires, undefined);
    const again = await call('GET', '/api/me', `session=${brief.value}`);
    assert.equal(again.status, 200);
    assert.equal(again.response.cookies.length, 0);

    const kept = await login(true);
    assert.equal(kept.maxAge, 30 * 86400);
    const renewed = await call('GET', '/api/me', `session=${kept.value}`);
    assert.equal(renewed.response.cookies[0]!.maxAge, 30 * 86400);
    // Changing the password keeps the choice.
    const changed = await call('PATCH', '/api/me', `session=${kept.value}`, {
      currentPassword: 'una-clave-bien-larga',
      password: 'una-clave-bien-larga',
    });
    assert.equal(changed.response.cookies.at(-1)!.maxAge, 30 * 86400);

    await db.query("UPDATE sessions SET last_used_at = now() - interval '31 days' WHERE remember");
    await login();
    assert.equal((await db.query('SELECT 1 FROM sessions WHERE remember')).rowCount, 0);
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

describe('confirming the email', () => {
  const confirm = (token: string, password: string) => call('POST', '/api/auth/register/confirm', undefined, { token, password });
  const login = (email: string) => call('POST', '/api/auth/login', undefined, { email, password });

  it('makes the account only with the link and the password that was chosen', async () => {
    const email = 'confirmar@example.com';
    const token = await askAccount({ email, remember: true });
    assert.equal((await login(email)).status, 401);
    assert.equal((await db.query('SELECT 1 FROM users WHERE email = $1', [email])).rowCount, 0);
    assert.equal((await confirm('otro', password)).status, 400);
    assert.equal((await confirm(token, 'la-de-otra-persona')).status, 403);
    const made = await confirm(token, password);
    assert.equal(made.status, 201);
    assert.equal(made.body.email, email);
    assert.equal(made.response.cookies[0]!.maxAge, 30 * 86400);
    assert.equal((await confirm(token, password)).status, 400);
    assert.equal((await login(email)).status, 200);
  });

  it('answers the same when there is an account, and tells only its owner', async () => {
    await register('ya-estoy@example.com');
    assert.equal(await askAccount({ email: 'Ya-Estoy@example.com' }), '');
  });

  it('does not make a superadministrator of who cannot read the email', async () => {
    // Somebody else asks first; the owner asks too, and each link only goes with its own password.
    const email = 'dos@example.com';
    const other = await askAccount({ email, password: 'la-de-otra-persona' });
    const own = await askAccount({ email });
    assert.equal((await confirm(other, password)).status, 403);
    assert.equal((await confirm(own, password)).status, 201);
    assert.equal((await confirm(other, 'la-de-otra-persona')).status, 400);
  });

  it('forgets the links after a day', async () => {
    const token = await askAccount({ email: 'tarde@example.com' });
    await db.query("UPDATE registrations SET expires_at = now() - interval '1 minute' WHERE email = 'tarde@example.com'");
    assert.equal((await confirm(token, password)).status, 400);
    await register('otra-mas@example.com');
    assert.equal((await db.query("SELECT 1 FROM registrations WHERE email = 'tarde@example.com'")).rowCount, 0);
  });
});

describe('sessions and limits', () => {
  it('asks for a session in every route, however its address is written', async () => {
    const PUBLIC = ['/api/languages', '/api/phrase-filter', '/api/auth/register', '/api/auth/register/confirm', '/api/auth/login',
      '/api/auth/logout', '/api/auth/login/code', '/api/auth/password-reset', '/api/auth/password-reset/confirm', '/api/health',
      // Errors and use of the web, also from who has not signed in.
      '/api/telemetry', '/api/t/uso', '/api/t/errores'];
    const root = new URL('../src/', import.meta.url);
    const routes: [Method, string][] = [];
    for (const file of await readdir(root)) {
      const source = await readFile(new URL(file, root), 'utf8');
      const before = routes.length;
      for (const [, method, url] of source.matchAll(/\bapp\.(get|post|put|patch|delete)\b[\s\S]*?\(\s*'(\/api[^']*)'/g)) {
        routes.push([method!.toUpperCase() as Method, url!]);
      }
      // So that none is left out by being written in another way.
      assert.equal(routes.length - before, source.match(/\bapp\.(get|post|put|patch|delete)\b/g)?.length ?? 0, file);
    }
    assert.ok(routes.length > 100);
    for (const [method, url] of routes) {
      if (PUBLIC.includes(url)) continue;
      for (const written of [url, url.replace('/api', '/%61pi'), url.replace('/api', '/ap%69')]) {
        assert.equal((await call(method, written)).status, 401, `${method} ${written}`);
      }
    }
  });

  it('stops who tries many accounts from one place, but not the others', async () => {
    const login = (email: string, remoteAddress: string) =>
      app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'mala' }, remoteAddress }).then((r) => r.statusCode);
    for (let i = 0; i < 30; i++) assert.equal(await login(`nadie${i}@example.com`, '10.9.9.9'), 401);
    assert.equal(await login('nadie31@example.com', '10.9.9.9'), 429);
    assert.equal(await login('nadie31@example.com', '10.9.9.8'), 401);
  });

  it('stops who guesses the password from inside, and who asks for too many emails', async () => {
    const cookie = await register('dentro@example.com');
    const remove = (password: string) => call('DELETE', '/api/me', cookie, { password }).then((r) => r.status);
    for (let i = 0; i < 5; i++) assert.equal(await remove('mala'), 403);
    assert.equal(await remove(password), 429);

    const ask = (n: number) =>
      app.inject({ method: 'POST', url: '/api/auth/password-reset', payload: { email: `nadie${n}@example.com` }, remoteAddress: '10.9.9.7' });
    for (let i = 0; i < 20; i++) assert.equal((await ask(i)).statusCode, 204);
    assert.equal((await ask(20)).statusCode, 429);
  });

  it('limits the voice and the books of each account', async () => {
    const cookie = await register('mucho@example.com');
    const say = (n: number) => call('GET', `/api/say?lang=es&text=hola${n}`, cookie).then((r) => r.status);
    for (let i = 0; i < 60; i++) assert.equal(await say(i), 200);
    assert.equal(await say(60), 429);

    await db.query(
      `INSERT INTO books (owner_id, collection, level, base_language, phrases_per_page)
       SELECT id, 'Muchos', 'medio', 'es', 25 FROM users, generate_series(1, 50) WHERE email = 'mucho@example.com'`,
    );
    const full = await call('POST', '/api/books', cookie, newBook(['Hola']));
    assert.equal(full.status, 400);
    assert.match(full.body.message, /máximo es 50/);
  });
});

describe('the language of the Biblioteca', () => {
  it('is chosen with the account, can be changed and is apart from the one being practised', async () => {
    const asked = { email: 'idioma@example.com', baseLanguage: 'es', learnLanguage: 'de' };
    const { body, response } = await confirmed(asked);
    assert.equal(body.defaultLanguage, 'de');
    const cookie = `session=${response.cookies.find((c) => c.name === 'session')!.value}`;
    const { body: changed } = await call('PATCH', '/api/me', cookie, { defaultLanguage: 'fr' });
    assert.deepEqual([changed.defaultLanguage, changed.learnLanguage], ['fr', 'de']);
    assert.equal((await call('PATCH', '/api/me', cookie, { learnLanguage: 'en' })).body.defaultLanguage, 'fr');
    for (const wrong of ['es', 'xx']) assert.equal((await call('PATCH', '/api/me', cookie, { defaultLanguage: wrong })).status, 400);
    assert.equal((await call('GET', '/api/me', cookie)).body.defaultLanguage, 'fr');
  });
});

describe('forgotten password', () => {
  it('emails a link that works once and closes the sessions', async () => {
    const cookie = await register('olvido@example.com');
    const ask = (email: string) => call('POST', '/api/auth/password-reset', undefined, { email });
    assert.equal((await ask('nadie@example.com')).status, 204);
    assert.equal((await ask('Olvido@example.com')).status, 204);
    assert.equal((await ask('olvido@example.com')).status, 204); // too soon: no second mail
    for (let i = 0; i < 100 && !mails.length; i++) await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(mails.map((mail) => mail.to), ['olvido@example.com']);
    const token = mails[0]!.text.match(/https:\/\/app\.example\/restablecer#(\S+)/)![1]!;

    const confirm = (password: string) =>
      call('POST', '/api/auth/password-reset/confirm', undefined, { token, password });
    assert.equal((await confirm('corta')).status, 400);
    assert.equal((await confirm('mi-clave-recuperada')).status, 204);
    assert.equal((await confirm('otra-clave-distinta')).status, 400);
    assert.equal((await call('GET', '/api/me', cookie)).status, 401);
    const login = await call('POST', '/api/auth/login', undefined, {
      email: 'olvido@example.com',
      password: 'mi-clave-recuperada',
    });
    assert.equal(login.status, 200);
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

  it('splits phrases into pages and keeps repeated ones', async () => {
    const cookie = await register('pages@example.com');
    const lines = Array.from({ length: 27 }, (_, i) => `Frase ${i + 1}`);
    const created = (await call('POST', '/api/books', cookie, newBook([...lines, 'frase  1', '']))).body;
    assert.equal(created.added, 28);

    const second = (await call('GET', `/api/books/${created.bookId}/phrases?page=2`, cookie)).body;
    assert.equal(second.pages, 2);
    assert.deepEqual(second.phrases.map((p: { text: { es: string } }) => p.text.es), ['Frase 26', 'Frase 27', 'frase 1']);

    const more = (await call('POST', `/api/books/${created.bookId}/phrases`, cookie, { phrases: ['Frase 27', 'Nueva'] }))
      .body;
    assert.equal(more.added, 2);
  });

  it('corrects translations and original phrases, also into one the book has', async () => {
    const cookie = await register('edit@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola', 'Adiós']))).body;
    await translated(cookie, bookId, 'en');
    const url = `/api/books/${bookId}/phrases/p0001`;
    assert.equal((await call('PATCH', url, cookie, { lang: 'en', text: 'Hello' })).status, 204);
    assert.equal((await call('PATCH', url, cookie, { lang: 'es', text: 'adiós' })).status, 204);
    const page = (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body;
    assert.deepEqual(page.phrases[0].text, { es: 'adiós', en: 'Hello' });
  });

  it('refuses phrases with restricted words, however they arrive, and saves nothing', async () => {
    const cookie = await register('palabras@example.com');
    const { body: created } = await call('POST', '/api/books', cookie, { baseLanguage: 'es', phrases: ['Hola', 'Buenos días'] });
    const book = `/api/books/${created.bookId}`;
    const refused = async (method: Method, url: string, payload: object) => {
      const { status, body } = await call(method, url, cookie, payload);
      assert.equal(status, 400, url);
      assert.match(body.message, /no (es apropiada|son apropiadas) para el contenido/);
    };
    await refused('POST', '/api/books', { baseLanguage: 'es', phrases: ['Vete a la mierda'] });
    await refused('POST', `${book}/phrases`, { entries: [{ text: { es: 'Qué cabrones' } }] });
    await refused('POST', `${book}/phrases`, { entries: [{ text: { es: 'Vete', en: 'Fuck off' } }] });
    await refused('PATCH', `${book}/phrases/p0001`, { lang: 'es', text: 'Hola, puta' });
    await refused('PATCH', `${book}/phrases/p0001`, { lang: 'en', text: 'Hello, bitches' });
    await refused('POST', '/api/imports', { content: 'Buenas noches\nEres un gilipollas', format: 'txt', bookId: created.bookId });
    const { body: page } = await call('GET', `${book}/phrases`, cookie);
    assert.deepEqual(page.phrases.map((phrase: { text: { es: string } }) => phrase.text.es), ['Hola', 'Buenos días']);
    assert.equal((await call('GET', '/api/books', cookie)).body.length, 1);
  });

  it('asks the model about the phrases only once the superadministrator turns it on', async (t) => {
    const admin = await register('frases-admin@example.com');
    await db.query('UPDATE users SET superadmin = true WHERE email = $1', ['frases-admin@example.com']);
    const cookie = await register('frases@example.com');
    const { body: created } = await call('POST', '/api/books', cookie, { baseLanguage: 'es', phrases: ['Hola'] });
    const book = `/api/books/${created.bookId}`;
    const add = (text: string) => call('POST', `${book}/phrases`, cookie, { entries: [{ text: { es: text } }] });

    assert.equal((await add('Ojalá te mueras')).status, 200);
    assert.deepEqual(moderation.seen, []);
    // Nor is it for an administrator, who only looks after what people publish.
    await db.query('UPDATE users SET admin = true WHERE email = $1', ['frases@example.com']);
    assert.equal((await call('GET', '/api/admin/phrase-filter', cookie)).status, 404);
    assert.equal((await call('PUT', '/api/admin/phrase-filter', cookie, { enabled: true })).status, 404);
    await db.query('UPDATE users SET admin = false WHERE email = $1', ['frases@example.com']);
    assert.equal((await call('PUT', '/api/admin/phrase-filter', admin, { enabled: true })).status, 204);
    assert.equal((await call('GET', '/api/phrase-filter')).body.provider, 'Modelo de prueba');

    const refused = await add('Que te mueras ya');
    assert.equal(refused.status, 400);
    assert.match(refused.body.message, /^Esta frase no es apropiada/);
    assert.equal((await call('PATCH', `${book}/phrases/p0001`, cookie, { lang: 'es', text: 'Ojalá te mueras pronto' })).status, 400);
    const several = await call('POST', '/api/imports', cookie, { content: 'Adiós\nQue te mueras', format: 'txt', bookId: created.bookId });
    assert.match(several.body.message, /la 2\./);
    assert.equal((await add('Buenas tardes')).status, 200);

    // The service being down stops nobody.
    moderation.down = true;
    t.mock.method(console, 'error', () => {});
    assert.equal((await add('Que te mueras de risa')).status, 200);
    moderation.down = false;

    assert.equal((await call('PUT', '/api/admin/phrase-filter', admin, { enabled: false })).status, 204);
    assert.equal((await call('GET', '/api/phrase-filter')).body.provider, null);
    // Later tests count the administrators.
    await db.query('DELETE FROM users WHERE email = $1', ['frases-admin@example.com']);
  });

  it('gives the audio of a phrase only to its owner', async () => {
    const cookie = await register('audio@example.com');
    const other = await register('audio2@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola']))).body;
    const url = `/api/books/${bookId}/phrases/p0001/audio`;
    const audio = await call('GET', `${url}/es`, cookie);
    assert.equal(audio.response.headers['content-type'], 'audio/wav');
    assert.equal(audio.response.body, 'es:Hola');
    assert.equal((await call('GET', `${url}/de`, cookie)).status, 404);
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

  it('saves the theme and the day or night colours of each person', async () => {
    const cookie = await register('look@example.com');
    const before = (await call('GET', '/api/me', cookie)).body;
    assert.deepEqual([before.theme, before.mode], ['entrenador', 'dia']);
    const saved = (await call('PATCH', '/api/me', cookie, { theme: 'pista', mode: 'noche' })).body;
    assert.deepEqual([saved.theme, saved.mode], ['pista', 'noche']);
    assert.equal((await call('PATCH', '/api/me', cookie, { theme: 'rosa' })).status, 400);
    assert.equal((await call('PATCH', '/api/me', cookie, { mode: 'tarde' })).status, 400);
  });

  it('saves the look of the PDF documents of each person', async () => {
    const cookie = await register('pdf@example.com');
    assert.equal((await call('GET', '/api/me', cookie)).body.pdfStyle, 'clasico');
    assert.equal((await call('PATCH', '/api/me', cookie, { pdfStyle: 'calle' })).body.pdfStyle, 'calle');
    assert.equal((await call('PATCH', '/api/me', cookie, { pdfStyle: 'rosa' })).status, 400);
  });

  it('saves the rhythm of each person', async () => {
    const cookie = await register('rhythm@example.com');
    assert.equal((await call('GET', '/api/me', cookie)).body.rhythm, 'normal');
    const saved = await call('PATCH', '/api/me', cookie, { rhythm: 'personalizado', think: 3.5 });
    assert.deepEqual([saved.body.rhythm, saved.body.think], ['personalizado', 3.5]);
    assert.equal((await call('PATCH', '/api/me', cookie, { think: 21 })).status, 400);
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
        { text: { es: 'Tengo hambre.', en: "I'm hungry." } },
        { text: { es: 'tengo hambre.', en: "I'm hungry." } },
      ],
    });
    const importAndExport = async (source: string) => {
      const review = (await call('POST', '/api/imports', cookie, { content: source })).body;
      const { bookId } = (await call('POST', `/api/imports/${review.importId}/confirm`, cookie)).body;
      await translated(cookie, bookId, 'en');
      assert.equal((await call('POST', `/api/imports/${review.importId}/confirm`, cookie)).status, 404);
      return { review, file: (await call('GET', `/api/books/${bookId}/export`, cookie)).response.body };
    };
    const first = await importAndExport(content);
    assert.deepEqual([first.review.phrases, first.review.translated], [3, 3]);
    assert.deepEqual(JSON.parse(first.file).phrases.map((p: { id: string }) => p.id), ['p0002', 'p0001', 'p0003']);
    assert.equal((await importAndExport(first.file)).file, first.file);
  });

  it('explains why a file is rejected', async () => {
    const cookie = await register('bad@example.com');
    for (const content of ['no es json', '{"formatVersion":2}', '{"formatVersion":1,"title":"x","baseLanguage":"es","phrases":[{"text":{"en":"Hi"}}]}', '[{"es":"Sin traducción"}]']) {
      const result = await call('POST', '/api/imports', cookie, { content });
      assert.equal(result.status, 400);
      assert.ok(result.body.message.length > 10);
    }
  });
});

describe('translation and files', () => {
  it('translates new books, added phrases and new languages, keeping what people wrote', async () => {
    const cookie = await register('translate@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola']))).body;
    await translated(cookie, bookId, 'en');
    await call('PATCH', `/api/books/${bookId}/phrases/p0001`, cookie, { lang: 'en', text: 'Hi' });
    await call('POST', `/api/books/${bookId}/phrases`, cookie, { phrases: ['Adiós'] });
    await translated(cookie, bookId, 'en');
    assert.equal((await call('POST', `/api/books/${bookId}/languages`, cookie, { lang: 'de' })).status, 202);
    await translated(cookie, bookId, 'de');
    assert.deepEqual(await textsOf(cookie, bookId), [
      { es: 'Hola', en: 'Hi', de: 'de: Hola' },
      { es: 'Adiós', en: 'en: Adiós', de: 'de: Adiós' },
    ]);
    assert.equal((await call('POST', `/api/books/${bookId}/languages`, cookie, { lang: 'it' })).status, 400);

    // Correcting the original redoes the machine translations only.
    await call('PATCH', `/api/books/${bookId}/phrases/p0001`, cookie, { lang: 'es', text: 'Buenas' });
    await translated(cookie, bookId, 'de');
    assert.deepEqual((await textsOf(cookie, bookId))[0], { es: 'Buenas', en: 'Hi', de: 'de: Buenas' });
  });

  it('leaves a language written in some phrases only, and practises just those', async () => {
    const cookie = await register('partial@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, { baseLanguage: 'es', draft: true, title: 'Prueba', languages: ['en'] })).body;
    await call('POST', `/api/books/${bookId}/phrases`, cookie, {
      entries: [{ text: { es: 'Hola', en: 'Hi' } }, { text: { es: 'Adiós', en: 'Bye', fr: 'Salut' } }],
    });
    await call('POST', `/api/books/${bookId}/close`, cookie, { level: 'principiante' });
    await translated(cookie, bookId, 'en');
    const book = (await call('GET', `/api/books/${bookId}`, cookie)).body;
    assert.deepEqual([book.targets, book.languages.fr, book.phraseCount], [['en'], 1, 2]);
    const missing = (lang: string, who = cookie) => call('GET', `/api/books/${bookId}/languages/${lang}/missing`, who);
    assert.deepEqual([(await missing('fr')).body, (await missing('en')).body], [['Hola'], []]);
    assert.equal((await missing('fr', await register('partial-other@example.com'))).status, 404);

    await call('PATCH', '/api/me', cookie, { learnLanguage: 'fr' });
    const all = (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body;
    const practised = (await call('GET', `/api/books/${bookId}/phrases?practice=true`, cookie)).body;
    assert.deepEqual([all.total, practised.total, practised.phrases[0].text.es], [2, 1, 'Adiós']);
    const mixed = (await call('GET', `/api/books/${bookId}/phrases?practice=true&order=random`, cookie)).body;
    assert.equal(mixed.phrases.length, 1);

    // What is exported can be brought back, phrases without every translation included.
    await call('POST', `/api/books/${bookId}/phrases`, cookie, { phrases: ['Gracias'] });
    await translated(cookie, bookId, 'en');
    const file = (await call('GET', `/api/books/${bookId}/export`, cookie)).response.body;
    const review = await call('POST', '/api/imports', cookie, { content: file });
    assert.deepEqual([review.status, review.body.phrases], [200, 3]);

    // Asking for the rest makes it one of the languages of the book.
    assert.equal((await call('POST', `/api/books/${bookId}/languages`, cookie, { lang: 'fr' })).status, 202);
    await translated(cookie, bookId, 'fr');
    assert.deepEqual((await call('GET', `/api/books/${bookId}`, cookie)).body.targets, ['en', 'fr']);
  });

  async function importFile(cookie: string, format: string, bytes: Buffer, details?: object) {
    const review = await call('POST', '/api/imports', cookie, {
      content: bytes.toString('base64'),
      encoding: 'base64',
      format,
      baseLanguage: 'es',
    });
    assert.equal(review.status, 200, review.body?.message);
    const { bookId } = (await call('POST', `/api/imports/${review.body.importId}/confirm`, cookie, details)).body;
    await translated(cookie, bookId, 'en');
    return { review: review.body, bookId: bookId as string };
  }

  it('imports text and CSV files', async () => {
    const cookie = await register('csv@example.com');
    const txt = await importFile(cookie, 'txt', Buffer.from('La cuenta, por favor.\r\n\r\nHola\r\n'), {
      collection: 'Restauración',
      level: 'medio',
    });
    assert.equal(txt.review.phrases, 2);
    const book = (await call('GET', `/api/books/${txt.bookId}`, cookie)).body;
    assert.deepEqual([book.collection, book.level], ['Restauración', 'medio']);

    const cases: [string, object[]][] = [
      ['es,en\nHola,Hello\n"Sí, claro", "Yes, sure"\n', [{ es: 'Hola', en: 'Hello' }, { es: 'Sí, claro', en: 'Yes, sure' }]],
      ['es;en\nHola;Hello\nAdiós;\n', [{ es: 'Hola', en: 'Hello' }, { es: 'Adiós', en: 'en: Adiós' }]],
      ['La cuenta, por favor.\nHola\n', [{ es: 'La cuenta, por favor.', en: 'en: La cuenta, por favor.' }, { es: 'Hola', en: 'en: Hola' }]],
    ];
    for (const [csv, expected] of cases) {
      const { bookId } = await importFile(cookie, 'csv', Buffer.from(csv));
      assert.deepEqual(await textsOf(cookie, bookId), expected);
    }
    const latin = await importFile(cookie, 'csv', Buffer.from('es;en\n¿Qué tal?;How are you?', 'latin1'));
    assert.deepEqual(await textsOf(cookie, latin.bookId), [{ es: '¿Qué tal?', en: 'How are you?' }]);
  });

  it('reads one language per column, the base one first, named by a header', async () => {
    const cookie = await register('columns@example.com');
    const columns = Buffer.from('\nes;en;fr\nHola, amigo;Hello, friend;Salut\nAdiós;;Au revoir\n');
    const { review, bookId } = await importFile(cookie, 'txt', columns);
    assert.equal(review.translated, 2);
    const texts = await textsOf(cookie, bookId);
    assert.deepEqual(texts[0], { es: 'Hola, amigo', en: 'Hello, friend', fr: 'Salut' });
    assert.equal((texts[1] as Record<string, string>)['fr'], 'Au revoir');

    const excel = await writeXlsxFile([['es', 'fr'], ['Gracias', 'Merci']].map((row) => row.map((value) => ({ value })))).toBuffer();
    const sheet = await importFile(cookie, 'xlsx', excel);
    assert.equal(sheet.review.translated, 1);

    for (const [content, message] of [
      ['Hola;Hello\n', /Falta la cabecera/],
      ['en;es\nHello;Hola\n', /primera columna/],
      ['es,en\nHola, amigo,Hello\n', /más columnas/],
    ] as const) {
      const result = await call('POST', '/api/imports', cookie, { content, format: 'csv', baseLanguage: 'es' });
      assert.equal(result.status, 400);
      assert.match(result.body.message, message);
    }
  });

  it('turns an Excel file of 750 phrases into 30 pages in English', async () => {
    const cookie = await register('xlsx@example.com');
    const rows = Array.from({ length: 750 }, (_, i) => [{ value: `Frase número ${i + 1}` }]);
    const excel = await writeXlsxFile(rows).toBuffer();
    const { review, bookId } = await importFile(cookie, 'xlsx', excel);
    assert.equal(review.phrases, 750);
    const last = (await call('GET', `/api/books/${bookId}/phrases?page=30`, cookie)).body;
    assert.equal(last.pages, 30);
    assert.equal(last.phrases.at(-1).text.en, 'en: Frase número 750');
  });
});

describe('voice correction, statistics and review', () => {
  const today = new Date().toISOString().slice(0, 10);
  const later = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  async function setup(email: string) {
    const cookie = await register(email);
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Uno', 'Dos']))).body;
    await translated(cookie, bookId, 'en');
    await call('PATCH', `/api/books/${bookId}/phrases/p0001`, cookie, { lang: 'en', text: 'What time is it?' });
    await call('PATCH', `/api/books/${bookId}/phrases/p0002`, cookie, { lang: 'en', text: 'I am hungry.' });
    const start = async (page: number | null) => (await call('POST', '/api/runs', cookie, { bookId, page })).body.runId;
    const say = async (runId: string, code: string, heard: string, query = '') => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/runs/${runId}/voice/${code}?day=${today}${query}`,
        headers: { cookie, 'content-type': 'audio/wav' },
        payload: Buffer.from(heard),
      });
      return { status: response.statusCode, ...response.json() };
    };
    const finish = async (runId: string, pauses = 0) =>
      (await call('POST', `/api/runs/${runId}/finish`, cookie, { pauses })).body;
    return { cookie, bookId, start, say, finish };
  }

  it('marks each phrase and takes points for pausing or looking', async () => {
    const { start, say } = await setup('voice@example.com');
    const run = await start(1);
    const first = await say(run, 'p0001', 'what time is');
    assert.deepEqual([first.score, first.grade], [75, 'casi']);
    assert.deepEqual(first.words.filter((w: { ok: boolean }) => !w.ok), [{ word: 'it?', ok: false }]);
    const both = await say(run, 'p0002', "I'm hungry", '&paused=true&peeked=true');
    assert.deepEqual([both.score, both.said, both.lost], [80, 100, { paused: 10, peeked: 10 }]);
    // Nothing is taken off for saying it well without help.
    const clean = await say(run, 'p0002', "I'm hungry");
    assert.deepEqual([clean.score, clean.said, clean.lost], [100, 100, { paused: 0, peeked: 0 }]);
    assert.equal((await say(run, 'p0002', 'x', '&silent=true')).score, 0);
  });

  it('saves page attempts, marks pages mastered and brings phrases back', async () => {
    const { cookie, bookId, start, say, finish } = await setup('progress@example.com');
    const partial = await start(1);
    await say(partial, 'p0001', 'what time is it');
    assert.equal((await finish(partial)).completed, false);

    const full = await start(1);
    await say(full, 'p0001', 'What time is it');
    await say(full, 'p0002', 'banana');
    const result = await finish(full);
    assert.deepEqual([result.completed, result.mastered, result.score, result.retry], [true, false, 50, ['p0002']]);
    assert.equal((await say(full, 'p0001', 'x')).status, 404);

    const perfect = await start(1);
    await say(perfect, 'p0001', 'what time is it');
    await say(perfect, 'p0002', 'I am hungry');
    assert.equal((await finish(perfect)).mastered, true);

    const stats = (await call('GET', `/api/books/${bookId}/stats?day=${today}&zone=Europe/Madrid`, cookie)).body;
    assert.deepEqual([stats.good, stats.total, stats.next.kind], [2, 2, 'done']);
    assert.equal(stats.pages[0].attempts.length, 2);
    assert.equal(stats.pages[0].state, 'superada');
    // The unfinished attempt also left a mark on the first phrase.
    assert.deepEqual(stats.pages[0].phrases.map((p: { marks: number[] }) => p.marks), [[100, 100, 100], [0, 100]]);
    assert.deepEqual(stats.pages[0].phrases[1].missed, ['hungry', 'am']);
    assert.equal((await call('GET', `/api/books/${bookId}/stats?zone=Marte`, cookie)).status, 400);

    // The other direction starts from zero.
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'en', learnLanguage: 'es' });
    const other = (await call('GET', `/api/books/${bookId}/stats`, cookie)).body;
    assert.deepEqual([other.good, other.line, other.pages], [0, [], []]);
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'en' });

    // Due tomorrow: nothing today.
    const due = async (day: string) =>
      (await call('GET', `/api/books/${bookId}/phrases?order=review&day=${day}`, cookie)).body.phrases.length;
    assert.equal(await due(today), 0);
    assert.equal(await due(later), 2);
    assert.equal((await call('GET', `/api/books?day=${later}`, cookie)).body[0].due, 2);
  });

  it('shares the statistics between the aprendizajes of a language, and keeps each language apart', async () => {
    const { cookie, bookId, start, say } = await setup('apart@example.com');
    const course = async (title: string) =>
      (await call('POST', '/api/courses', cookie, { title, language: 'en', bookIds: [bookId] })).body.id as string;
    const good = async (query = '') => (await call('GET', `/api/books/${bookId}/stats${query}`, cookie)).body.good;
    const travel = await course('Viajes');
    const work = await course('Trabajo');
    const { runId } = (await call('POST', '/api/runs', cookie, { bookId, page: 1, courseId: travel })).body;
    await say(runId, 'p0001', 'what time is it');
    assert.deepEqual([await good(`?course=${travel}`), await good(`?course=${work}`), await good()], [1, 1, 1]);

    // Going through a page with «Solo escuchar» is counted apart, and changes no mark.
    const listen = async (page: number, courseId: string) => (await call('POST', '/api/listens', cookie, { bookId, page, courseId })).status;
    assert.deepEqual([await listen(1, travel), await listen(1, travel), await listen(9, travel)], [204, 204, 404]);
    const listened = async (course: string) => (await call('GET', `/api/books/${bookId}/stats?course=${course}`, cookie)).body.listened;
    assert.deepEqual([await listened(travel), await listened(work), await good(`?course=${travel}`)], [[{ page: 1, times: 2 }], [{ page: 1, times: 2 }], 1]);

    // Practised without an aprendizaje it counts in all of them too.
    await say(await start(1), 'p0002', 'I am hungry');
    assert.deepEqual([await good(`?course=${travel}`), await good(`?course=${work}`)], [2, 2]);

    const whole = (await call('GET', `/api/courses/${travel}/stats?day=${today}`, cookie)).body;
    assert.deepEqual([whole.good, whole.total, whole.next, whole.books[0].id, whole.books[0].state], [2, 2, { book: 0, page: 1 }, bookId, 'empezando']);

    // Another language has its own.
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'fr' });
    assert.equal(await good(), 0);
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'en' });

    // Deleting one keeps what was practised.
    await call('DELETE', `/api/courses/${travel}`, cookie);
    assert.deepEqual([await good(`?course=${work}`), (await call('GET', `/api/books/${bookId}/stats?course=${travel}`, cookie)).status], [2, 404]);
    const other = await register('apart-other@example.com');
    const theirs = await call('POST', '/api/runs', other, { bookId: null, page: null, courseId: work });
    assert.equal(theirs.status, 404);
    assert.equal((await call('GET', `/api/courses/${work}/stats`, other)).status, 404);
  });

  it('keeps runs private', async () => {
    const { start, cookie, bookId } = await setup('private@example.com');
    const run = await start(null);
    const other = await register('intruder@example.com');
    assert.equal((await call('POST', `/api/runs/${run}/finish`, other, { pauses: 0 })).status, 404);
    assert.equal((await call('POST', '/api/runs', other, { bookId, page: 1 })).status, 404);
    assert.equal((await call('GET', `/api/books/${bookId}/stats`, other)).status, 404);
    assert.equal((await call('POST', `/api/runs/${run}/finish`, cookie, { pauses: 0 })).status, 200);
  });
});

describe('notebook', () => {
  const today = new Date().toISOString().slice(0, 10);

  async function withBook(email: string) {
    const cookie = await register(email);
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola', 'Adiós', 'Gracias'], 2))).body;
    await translated(cookie, bookId, 'en');
    const phrases = (await call('GET', `/api/books/${bookId}/phrases?page=2`, cookie)).body.phrases;
    return { cookie, bookId: bookId as string, phraseId: phrases[0].phraseId as string };
  }

  it('keeps favourites and notes on phrases, each person their own', async () => {
    const { cookie, bookId, phraseId } = await withBook('nb-favorites@example.com');
    const other = await register('nb-stranger@example.com');
    for (const [method, url, payload] of [
      ['PUT', `/api/favorites/phrases/${phraseId}`],
      ['PUT', `/api/notes/phrases/${phraseId}`, { content: 'x' }],
      ['POST', '/api/words', { word: 'bye', lang: 'en', meaning: 'adiós', phraseId: Number(phraseId) }],
    ] as [Method, string, object?][]) {
      assert.equal((await call(method, url, other, payload)).status, 404, `${method} ${url}`);
    }

    assert.equal((await call('PUT', `/api/favorites/phrases/${phraseId}`, cookie)).status, 204);
    assert.equal((await call('PUT', `/api/notes/phrases/${phraseId}`, cookie, { content: 'Ojo' })).status, 204);
    const { phrases } = (await call('GET', '/api/favorites', cookie)).body;
    assert.deepEqual(
      phrases.map((p: { phraseId: string; page: number; note: string }) => [p.phraseId, p.page, p.note]),
      [[phraseId, 2, 'Ojo']],
    );
    const page = (await call('GET', `/api/books/${bookId}/phrases?page=2`, cookie)).body.phrases[0];
    assert.deepEqual([page.favorite, page.note], [true, 'Ojo']);
    assert.equal((await call('GET', '/api/notes', cookie)).body.phrases.length, 1);

    await call('PUT', `/api/notes/phrases/${phraseId}`, cookie, { content: '  ' });
    await call('DELETE', `/api/favorites/phrases/${phraseId}`, cookie);
    assert.equal((await call('GET', '/api/notes', cookie)).body.phrases.length, 0);
    assert.equal((await call('GET', '/api/favorites', cookie)).body.phrases.length, 0);
  });

  it('keeps notes in sections', async () => {
    const cookie = await register('sections@example.com');
    const other = await register('sections-other@example.com');
    const { id } = (await call('POST', '/api/note-sections', cookie, { name: ' Gramática ' })).body;
    assert.equal((await call('POST', `/api/note-sections/${id}/notes`, other, { content: 'x' })).status, 404);
    const note = (await call('POST', `/api/note-sections/${id}/notes`, cookie, { content: 'some / any' })).body;
    assert.equal((await call('PATCH', `/api/notes/${note.id}`, other, { content: 'x' })).status, 404);
    await call('PATCH', `/api/notes/${note.id}`, cookie, { content: 'some y any' });
    assert.deepEqual((await call('GET', '/api/notes', cookie)).body.sections, [
      { id, name: 'Gramática', notes: [{ id: note.id, content: 'some y any' }] },
    ]);
    await call('DELETE', `/api/note-sections/${id}`, cookie);
    assert.deepEqual((await call('GET', '/api/notes', cookie)).body.sections, []);
  });

  it('saves words, brings them back with cards and counts the daily goal', async () => {
    const { cookie, phraseId } = await withBook('words@example.com');
    const add = (meaning: string) =>
      call('POST', '/api/words', cookie, { word: 'thanks', lang: 'en', meaning, phraseId: Number(phraseId) });
    assert.equal((await add('gracias')).status, 204);
    assert.equal((await add('gracias, gratitud')).status, 204);
    let words = (await call('GET', '/api/words', cookie)).body;
    assert.equal(words.length, 1);
    assert.deepEqual([words[0].meaning, words[0].due, words[0].fresh], ['gracias, gratitud', true, true]);

    await call('POST', `/api/words/${words[0].id}/review`, cookie, { knew: true, day: today });
    words = (await call('GET', '/api/words', cookie)).body;
    assert.deepEqual([words[0].due, words[0].fresh, words[0].step], [false, false, 0]);

    await call('POST', '/api/activity', cookie, { count: 3, day: today });
    const summary = (await call('GET', `/api/notebook?day=${today}`, cookie)).body;
    assert.deepEqual([summary.words, summary.today, summary.goal, summary.streak], [1, 4, 30, 1]);
    assert.equal((await call('PATCH', '/api/me', cookie, { dailyGoal: 50 })).body.dailyGoal, 50);
  });

  it('looks a word up in the dictionary, with examples, and stars it in the vocabulary of its language', async () => {
    const cookie = await register('dictionary@example.com');
    const before = (await call('GET', '/api/dictionary?word=zyzzyva&lang=en', cookie)).body;
    assert.equal(before.entry.source, 'traductor');
    assert.deepEqual(before.entry.senses[0].translations, ['es: zyzzyva']);
    assert.equal(before.entry.saved, null);
    assert.equal(before.reverse, null);

    const star = (favorite: boolean) =>
      call('PUT', '/api/dictionary/words', cookie, { word: 'zyzzyva', lang: 'en', meaning: 'gorgojo', favorite });
    assert.equal((await star(true)).body.favorite, true);
    const [word] = (await call('GET', '/api/words', cookie)).body;
    assert.equal(word.favorite, true);
    assert.equal((await call('GET', '/api/dictionary?word=Zyzzyva&lang=en', cookie)).body.saved.favorite, true);
    // Without the star it stays in the vocabulary.
    assert.equal((await star(false)).body.favorite, false);
    assert.equal((await call('GET', '/api/words', cookie)).body.length, 1);

    // Only the languages being learned.
    assert.equal((await call('GET', '/api/dictionary?word=hund&lang=de', cookie)).status, 404);
    assert.equal((await call('GET', '/api/dictionary?word=hola&lang=es', cookie)).status, 404);
    assert.equal((await call('GET', '/api/dictionary?word=hello&lang=en')).status, 401);
  });

  it('looks up a word the dictionary lacks with the translator', async () => {
    const cookie = await register('lookup@example.com');
    const { body } = await call('GET', '/api/lookup?word=book&lang=en', cookie);
    assert.deepEqual([body.source, body.to, body.meanings[0].translations[0]], ['traductor', 'es', 'es: book']);
  });

  it('practises favourites from several books with voice correction', async () => {
    const { cookie, phraseId } = await withBook('mixed@example.com');
    await call('PUT', `/api/favorites/phrases/${phraseId}`, cookie);
    assert.equal((await call('GET', `/api/review?day=${today}`, cookie)).body.length, 1);
    const { runId } = (await call('POST', '/api/runs', cookie, { bookId: null, page: null })).body;
    const heard = await app.inject({
      method: 'POST',
      url: `/api/runs/${runId}/voice/${phraseId}`,
      headers: { cookie, 'content-type': 'audio/wav' },
      payload: Buffer.from('mal'),
    });
    assert.equal(heard.statusCode, 200);
    const done = (await call('POST', `/api/runs/${runId}/finish`, cookie, { pauses: 0 })).body;
    assert.deepEqual([done.total, done.retry], [1, [phraseId]]);
  });
});

describe('transcriptions', () => {
  it('says how sentences sound, only to someone who is signed in', async () => {
    const body = { lang: 'fr', texts: ['un, deux!', 'trois'] };
    assert.equal((await call('POST', '/api/transcriptions', undefined, body)).status, 401);
    const cookie = await register('ipa@example.com');
    assert.deepEqual((await call('POST', '/api/transcriptions', cookie, body)).body.ipa, ['/fr un deux/', '/fr trois/']);
    assert.equal((await call('POST', '/api/transcriptions', cookie, { lang: 'xx', texts: [] })).status, 400);
  });
});

describe('grammar', () => {
  it('serves the guide only with a session and speaks only its own texts', async () => {
    assert.equal((await call('GET', '/api/grammar')).status, 401);
    const cookie = await register('grammar@example.com');
    const guide = await call('GET', '/api/grammar', cookie);
    assert.equal(guide.body.blocks.length, 11);
    const topic = await call('GET', '/api/grammar/topics/cond-primero', cookie);
    assert.equal(topic.body.es.block, 'Condicionales');
    assert.equal(topic.body.original.title, 'First conditional');
    assert.ok(topic.body.related.every((other: { es: string; original: string }) => other.es && other.original));
    assert.ok(!JSON.stringify(topic.body).includes('{if}'));
    const part = (path: string) => call('GET', `/api/grammar/topics/cond-primero/speech/${path}`, cookie);
    assert.equal((await part('es/form-0/0')).response.body, 'es:Forma:');
    assert.equal((await part('es/form-0/1')).response.body, 'en:if');
    assert.match((await part('en/when-0/0')).response.body, /^en:For a possible situation/);
    assert.equal((await part('fr/when-0/0')).status, 404);
    assert.equal((await part('es/constructor/0')).status, 404);
    assert.equal((await call('GET', '/api/grammar/expressions', cookie)).body.filter((item: { key: string }) => item.key.startsWith('phrasal:')).length, 150);

    const example = await call('GET', '/api/grammar/topics/cond-primero/audio/0', cookie);
    assert.equal(example.response.body, 'en:If it rains, I will stay at home.');
    const verb = await call('GET', '/api/grammar/irregular-verbs/learn/audio', cookie);
    assert.equal(verb.response.body, 'en:learn, learnt or learned, learnt or learned.');
    const heard = async (key: string) =>
      Promise.all([0, 1, 2, 3].map(async (n) => (await call('GET', `/api/grammar/expressions/${encodeURIComponent(key)}/audio/${n}`, cookie)).response.body));
    assert.deepEqual(await heard('idiom:a-piece-of-cake'), [
      'en:a piece of cake', 'es:pan comido', 'en:The exam was a piece of cake.', 'es:El examen fue pan comido.',
    ]);
    assert.equal((await heard('phrasal:put-on'))[1], 'es:ponerse ropa');
    const sounds = (await call('GET', '/api/grammar/phonetics', cookie)).body;
    assert.equal(sounds.flatMap((group: { sounds: unknown[] }) => group.sounds).length, 44);
    const said = async (query: string) => (await call('GET', `/api/grammar/phonetics/th-sorda/audio${query}`, cookie)).response;
    assert.equal((await said('')).body, 'en:[[θːː]]');
    assert.equal((await said('?word=sink')).body, 'en:sink');
    assert.equal((await said('?word=anything%20else')).statusCode, 404);
    const match = await call('GET', `/api/grammar/match?text=${encodeURIComponent('I gave up.')}`, cookie);
    assert.equal(match.body.expressions[0].key, 'phrasal:give-up');
    assert.equal((await call('PUT', '/api/notes/items/idiom%3Aby-heart', cookie, { content: 'repasar' })).status, 204);
    assert.equal((await call('PUT', '/api/notes/items/idiom%3Ano-such', cookie, { content: 'x' })).status, 404);
    const [note] = (await call('GET', '/api/notes', cookie)).body.items;
    assert.deepEqual([note.item, note.content, note.text], ['idiom:by-heart', 'repasar', 'by heart']);
    await call('PUT', '/api/notes/items/idiom%3Aby-heart', cookie, { content: '' });
    assert.deepEqual((await call('GET', '/api/notes', cookie)).body.items, []);
    assert.equal((await call('GET', '/api/grammar/expressions/phrasal%3Agive-up/audio/4', cookie)).status, 404);
    assert.equal((await call('GET', '/api/grammar/expressions/phrasal%3Ano-such/audio/0', cookie)).status, 404);
    assert.equal((await call('GET', '/api/grammar/topics/cond-primero/audio/99', cookie)).status, 404);
    assert.equal((await call('GET', '/api/grammar/topics/nope', cookie)).status, 404);
  });

  it('has a French guide next to the English one', async () => {
    const cookie = await register('grammaire@example.com');
    assert.equal((await call('GET', '/api/grammar?lang=fr', cookie)).body.blocks.length, 12);
    assert.equal((await call('GET', '/api/grammar?lang=it', cookie)).status, 400);
    assert.equal((await call('GET', '/api/grammar?lang=de', cookie)).body.blocks.length, 12);
    assert.match((await call('GET', '/api/grammar/irregular-verbs/gehen/audio?lang=de', cookie)).response.body, /^de:gehen\. er geht, er ging, er ist gegangen\./);
    assert.equal((await call('GET', '/api/grammar/expressions/verb%3Awarten-auf/audio/0', cookie)).response.body, 'de:warten auf');
    assert.equal((await call('GET', '/api/grammar?lang=nl', cookie)).body.blocks.length, 12);
    assert.match((await call('GET', '/api/grammar/irregular-verbs/gaan/audio?lang=nl', cookie)).response.body, /^nl:gaan\. hij gaat, hij ging, wij gingen, hij is gegaan\./);
    assert.equal((await call('GET', '/api/grammar/expressions/werkwoord%3Awachten-op/audio/0', cookie)).response.body, 'nl:wachten op');
    const dutch = (await call('GET', '/api/grammar/topics/nl-zijn', cookie)).body;
    assert.deepEqual([dutch.lang, dutch.es.title, dutch.original.title], ['nl', 'El verbo zijn', 'Het werkwoord „zijn”']);
    const topic = (await call('GET', '/api/grammar/topics/fr-etre', cookie)).body;
    assert.deepEqual([topic.lang, topic.es.title, topic.original.title], ['fr', 'El verbo être', 'Le verbe être']);
    const audio = async (path: string) => (await call('GET', `/api/grammar/${path}`, cookie)).response.body;
    assert.equal(await audio('topics/fr-etre/audio/0'), 'fr:Je suis espagnole.');
    assert.equal(await audio('topics/fr-etre/speech/es/form-2/1'), 'fr:été');
    assert.match(await audio('topics/fr-etre/speech/fr/when-0/0'), /^fr:On l'emploie/);
    assert.equal((await call('GET', '/api/grammar/topics/fr-etre/speech/en/when-0/0', cookie)).status, 404);
    assert.equal(await audio('expressions/verbe%3Apenser-a/audio/0'), 'fr:penser à');
    assert.equal(await audio('expressions/verbe%3Apenser-a/audio/2'), 'fr:Je pense à mes vacances.');
    assert.match(await audio('irregular-verbs/etre/audio?lang=fr'), /^fr:être\. je suis, tu es,/);
    const lists = (await call('GET', '/api/grammar/expressions?lang=fr', cookie)).body;
    assert.deepEqual([...new Set(lists.map((item: { key: string }) => item.key.split(':')[0]))], ['verbe', 'expression']);
    const match = await call('GET', `/api/grammar/match?lang=fr&text=${encodeURIComponent("J'ai besoin d'un médecin.")}`, cookie);
    assert.equal(match.body.expressions[0].key, 'verbe:avoir-besoin-de');
    assert.equal((await call('PUT', '/api/favorites/items/topic%3Afr-etre', cookie)).status, 204);
  });
});

describe('aprendizajes', () => {
  const today = new Date().toISOString().slice(0, 10);
  const pairs = async (cookie: string) =>
    (await call('GET', '/api/learnings', cookie)).body.map(
      (l: { baseLanguage: string; targetLanguage: string }) => `${l.baseLanguage}-${l.targetLanguage}`,
    );

  it('keeps favourites, notes, words and the daily goal apart, with the same books', async () => {
    const cookie = await register('learnings@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola']))).body;
    await translated(cookie, bookId, 'en');
    const [{ phraseId }] = (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body.phrases;
    await call('PUT', `/api/favorites/phrases/${phraseId}`, cookie);
    await call('PUT', `/api/notes/phrases/${phraseId}`, cookie, { content: 'del inglés' });
    await call('POST', '/api/note-sections', cookie, { name: 'Inglés' });
    await call('POST', '/api/words', cookie, { word: 'hello', lang: 'en', meaning: 'hola' });
    await call('POST', '/api/activity', cookie, { count: 2, day: today });
    await call('PATCH', '/api/me', cookie, { dailyGoal: 50 });

    const german = (await call('PATCH', '/api/me', cookie, { learnLanguage: 'de' })).body;
    assert.equal(german.dailyGoal, 30);
    assert.deepEqual(await pairs(cookie), ['es-en', 'es-de']);
    const empty = (await call('GET', `/api/notebook?day=${today}`, cookie)).body;
    assert.deepEqual([empty.favorites, empty.words, empty.notes, empty.today], [0, 0, 0, 0]);
    assert.deepEqual((await call('GET', '/api/notes', cookie)).body, { sections: [], phrases: [], items: [] });
    assert.deepEqual((await call('GET', '/api/words', cookie)).body, []);
    const [phrase] = (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body.phrases;
    assert.deepEqual([phrase.favorite, phrase.note], [false, '']);
    await call('PUT', `/api/notes/phrases/${phraseId}`, cookie, { content: 'del alemán' });

    // Practising the other way round stays in the same aprendizaje, with its notes.
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'en', learnLanguage: 'es' });
    assert.deepEqual(await pairs(cookie), ['es-en', 'es-de']);
    const back = (await call('GET', `/api/notebook?day=${today}`, cookie)).body;
    assert.deepEqual([back.favorites, back.words, back.notes, back.today, back.goal], [1, 1, 1, 2, 50]);
    assert.equal((await call('GET', '/api/notes', cookie)).body.phrases[0].note, 'del inglés');
  });

  it('deletes an aprendizaje that is not the active one, only its owner', async () => {
    const cookie = await register('learnings-delete@example.com');
    const other = await register('learnings-other@example.com');
    const [english] = (await call('GET', '/api/learnings', cookie)).body;
    assert.equal((await call('DELETE', `/api/learnings/${english.id}`, cookie)).status, 409);
    await call('PATCH', '/api/me', cookie, { learnLanguage: 'de' });
    assert.equal((await call('DELETE', `/api/learnings/${english.id}`, other)).status, 404);
    assert.equal((await call('DELETE', `/api/learnings/${english.id}`, cookie)).status, 204);
    assert.deepEqual(await pairs(cookie), ['es-de']);
  });

  it('starts with the languages chosen on registering and refuses impossible pairs', async () => {
    const response = await confirmed({
      email: 'learnings-new@example.com',
      speakLanguage: 'de',
      learnLanguage: 'es',
    });
    assert.equal(response.status, 201);
    assert.deepEqual([response.body.speakLanguage, response.body.learnLanguage], ['de', 'es']);
    const cookie = await register('learnings-bad@example.com');
    for (const learnLanguage of ['es', 'it']) {
      assert.equal((await call('PATCH', '/api/me', cookie, { learnLanguage })).status, 400, learnLanguage);
    }
  });
});

describe('drafts', () => {
  it('writes a book phrase by phrase and translates it only on closing', async () => {
    const cookie = await register('draft@example.com');
    const made = await call('POST', '/api/books', cookie, { baseLanguage: 'es', languages: ['fr', 'de'], draft: true, title: 'Mío' });
    assert.equal(made.status, 201);
    const url = `/api/books/${made.body.bookId}`;
    assert.equal((await call('POST', `${url}/close`, cookie, { level: 'medio' })).status, 400);

    const suggestion = await call('POST', '/api/translate', cookie, { from: 'es', to: 'fr', text: 'Hola' });
    assert.equal(suggestion.body.text, 'fr: Hola');
    await call('POST', `${url}/phrases`, cookie, {
      entries: [
        { text: { es: 'Hola', fr: 'Salut' } },
        { text: { es: 'Adiós', fr: 'fr: Adiós' }, automatic: ['fr'] },
      ],
    });
    assert.deepEqual((await textsOf(cookie, made.body.bookId)).map((t: object) => Object.keys(t).sort()), [['es', 'fr'], ['es', 'fr']]);
    assert.equal((await call('GET', url, cookie)).body.closed, false);

    const closed = await call('POST', `${url}/close`, cookie, { level: 'avanzado' });
    assert.deepEqual([closed.body.closed, closed.body.level], [true, 'avanzado']);
    await translated(cookie, made.body.bookId, 'de');
    const phrases = async () => (await call('GET', `${url}/phrases`, cookie)).body.phrases;
    assert.deepEqual((await phrases()).map((p: { automatic: string[] }) => p.automatic), [['de'], ['de', 'fr']]);
    // Only the languages chosen for the book.
    assert.equal((await phrases())[0].text.en, undefined);
    assert.equal((await call('POST', `${url}/phrases/p0002/validate`, cookie, { lang: 'fr' })).status, 204);
    assert.deepEqual((await phrases())[1].automatic, ['de']);
  });

  it('adds every phrase of each file after the ones in the draft, also the repeated ones', async () => {
    const cookie = await register('append@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, { baseLanguage: 'es', draft: true, title: 'Prueba' })).body;
    const importFile = async (phrases: object[]) => {
      const review = (await call('POST', '/api/imports', cookie, { content: JSON.stringify(phrases), bookId })).body;
      const { added } = (await call('POST', `/api/imports/${review.importId}/confirm`, cookie)).body;
      return [review.phrases, added];
    };
    const first = Array.from({ length: 250 }, (_, i) => ({ es: `Frase ${(i % 233) + 1}`, en: `Phrase ${i + 1}` }));
    assert.deepEqual(await importFile(first), [250, 250]);
    const second = [{ es: 'Frase 1', en: 'Another' }, { es: 'Nueva', en: 'New' }];
    assert.deepEqual(await importFile(second), [2, 2]);
    assert.deepEqual(await importFile(second), [2, 2]);

    const { closed, phraseCount } = (await call('GET', `/api/books/${bookId}`, cookie)).body;
    assert.deepEqual([closed, phraseCount], [false, 254]);
    const file = JSON.parse((await call('GET', `/api/books/${bookId}/export`, cookie)).response.body);
    assert.deepEqual(file.phrases.map((phrase: { text: object }) => phrase.text), [...first, ...second, ...second]);
  });
});

describe('books of situations', () => {
  it('are there for everybody, can be practised and cannot be changed', async () => {
    const cookie = await register('situations@example.com');
    const [book] = (await call('GET', '/api/situations', cookie)).body;
    assert.deepEqual([book.standard, book.number, book.title, book.phraseCount], [true, 1, 'En la prueba', 2]);
    assert.equal(book.spoken, 2.6, 'more letters, more time');
    const { phrases } = (await call('GET', `/api/books/${book.id}/phrases?page=1`, cookie)).body;
    assert.deepEqual(phrases.map((phrase: { seconds: number }) => phrase.seconds), [1.2, 1.4]);
    assert.deepEqual((await call('GET', '/api/books', cookie)).body, []);
    const url = `/api/books/${book.id}`;
    const [{ phraseId, text }] = (await call('GET', `${url}/phrases`, cookie)).body.phrases;
    assert.deepEqual(text, { es: 'Una mesa para dos.', en: 'A table for two.' });
    for (const [method, path, payload] of [
      ['PATCH', url, { title: 'Mío' }],
      ['DELETE', url, undefined],
      ['POST', `${url}/phrases`, { phrases: ['Otra'] }],
      ['PATCH', `${url}/phrases/p0001`, { lang: 'en', text: 'x' }],
      ['DELETE', `${url}/phrases/p0001`, undefined],
      ['POST', `${url}/phrases/p0001/validate`, { lang: 'en' }],
    ] as [Method, string, object?][]) {
      assert.equal((await call(method, path, cookie, payload)).status, 403, `${method} ${path}`);
    }
    assert.equal((await call('PUT', `/api/favorites/phrases/${phraseId}`, cookie)).status, 204);
    assert.equal((await call('GET', '/api/favorites', cookie)).body.phrases.length, 1);
    assert.equal((await call('POST', '/api/runs', cookie, { bookId: book.id, page: 1 })).status, 201);
    await call('POST', `${url}/languages`, cookie, { lang: 'fr' });
    await translated(cookie, book.id, 'fr');
    assert.deepEqual((await call('GET', `${url}/phrases`, cookie)).body.phrases[0].automatic, ['fr']);
  });
});

describe('aprendizajes with activities, fichas and expressions', () => {
  it('can start empty, holds only what is of its language and brings a few new cards a day', async () => {
    const cookie = await register('everything@example.com');
    const other = await register('everything-other@example.com');
    const made = await call('POST', '/api/courses', cookie, { title: 'Desde cero', language: 'en' });
    assert.equal(made.status, 201);
    const url = `/api/courses/${made.body.id}`;
    const patch = (body: object) => call('PATCH', url, cookie, body);

    const [ready] = (await call('GET', '/api/activities/ready', cookie)).body;
    const activity = (await call('POST', `/api/activities/ready/${ready.name}`, cookie)).body.id;
    const theirs = (await call('POST', `/api/activities/ready/${ready.name}`, other)).body.id;
    assert.equal((await patch({ activityIds: [theirs] })).status, 400);
    assert.equal((await patch({ cardIds: ['no-such-card'] })).status, 400);
    assert.equal((await patch({ items: ['expression:no-such'] })).status, 400);

    const cards = (await call('GET', '/api/cards?from=es&to=en', cookie)).body;
    // A ficha has to be in the Biblioteca first.
    assert.equal((await patch({ cardIds: [cards[0].id] })).status, 400);
    assert.equal((await call('PUT', `/api/library/cards/${cards[0].id}`, cookie)).status, 204);
    const list = (await call('GET', '/api/grammar/expressions?lang=en', cookie)).body;
    const keys = list.filter((item: { level: string }) => item.level === 'A1').map((item: { key: string }) => item.key);
    assert.ok(keys.length > 10);
    assert.equal((await patch({ activityIds: [activity], cardIds: [cards[0].id], items: keys })).status, 200);
    const full = (await call('GET', url, cookie)).body;
    assert.deepEqual([full.activities.length, full.fichas[0].learned, full.expressions.length], [1, 0, keys.length]);
    assert.ok(full.activities[0].total > 0 && full.activities[0].seconds > 0);
    assert.equal(full.activities[0].exercises, undefined, 'only what is shown is sent');

    const day = (ahead: number) => new Date(Date.now() + ahead * 86400000).toISOString().slice(0, 10);
    const study = () => call('GET', `${url}/study?day=${day(0)}`, cookie);
    const first = (await study()).body;
    assert.deepEqual([first.fresh.length, first.review.length], [10, 0]);
    const answer = (item: string, knew: boolean) => call('POST', `${url}/study`, cookie, { item, knew, day: day(0) });
    assert.equal((await answer(first.fresh[0].key, true)).status, 204);
    assert.equal((await answer(first.fresh[1].key, false)).status, 204);
    // Two of today's ten are done.
    assert.equal((await study()).body.fresh.length, 8);
    const next = (await call('GET', `${url}/study?day=${day(1)}`, cookie)).body;
    assert.deepEqual([next.review.length, next.fresh.length], [2, 10]);
    assert.equal((await call('GET', url, cookie)).body.expressions.filter((item: { learned: boolean }) => item.learned).length, 1);
    assert.equal((await call('GET', `${url}/study`, other)).status, 404);
    assert.equal((await call('GET', `${url}/stats`, cookie)).status, 200);
    await call('DELETE', `/api/activities/${activity}`, cookie);
    assert.equal((await call('GET', url, cookie)).body.activities.length, 0);
  });
});

describe('aprendizajes with books', () => {
  it('have a title, a language and chosen books, and share the notebook of the language', async () => {
    const cookie = await register('courses@example.com');
    const other = await register('courses-other@example.com');
    const [situation] = (await call('GET', '/api/situations', cookie)).body;
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola']))).body;
    const draft = (await call('POST', '/api/books', cookie, { baseLanguage: 'es', draft: true, title: 'Prueba' })).body.bookId;
    const create = (body: object, who = cookie) => call('POST', '/api/courses', who, body);

    // Situations come from the market: until added they are not there to choose.
    assert.equal(situation.added, false);
    assert.equal((await create({ title: 'x', language: 'en', bookIds: [situation.id] })).status, 400);
    assert.equal((await call('PUT', `/api/library/situations/${situation.id}`, cookie)).status, 204);
    assert.equal((await call('PUT', `/api/library/situations/${situation.id}`, cookie)).status, 204);
    assert.equal((await call('PUT', `/api/library/situations/${bookId}`, cookie)).status, 404);
    assert.equal((await call('PUT', '/api/library/cards/nada', cookie)).status, 404);

    assert.equal((await create({ title: 'x', language: 'es', bookIds: [bookId] })).status, 400);
    assert.equal((await create({ title: ' ', language: 'en', bookIds: [bookId] })).status, 400);
    assert.equal((await create({ title: 'x', language: 'en', bookIds: [draft] })).status, 400);
    assert.equal((await create({ title: 'x', language: 'en', bookIds: [bookId] }, other)).status, 400);

    const travel = (await create({ title: 'Viajes', language: 'en', bookIds: [bookId, situation.id] })).body;
    const work = (await create({ title: 'Trabajo', language: 'en', bookIds: [situation.id] })).body;
    await create({ title: 'Francés', language: 'fr', bookIds: [bookId] });
    assert.deepEqual(
      (await call('GET', '/api/courses', cookie)).body.map((c: { title: string; language: string }) => `${c.title} ${c.language}`),
      ['Viajes en', 'Trabajo en', 'Francés fr'],
    );
    // Two of English and one of French: two notebooks.
    assert.equal((await call('GET', '/api/learnings', cookie)).body.length, 2);
    const full = (await call('GET', `/api/courses/${travel.id}`, cookie)).body;
    assert.deepEqual(full.books.map((b: { standard: boolean }) => b.standard), [false, true]);
    assert.equal((await call('GET', `/api/courses/${travel.id}`, other)).status, 404);

    const changed = await call('PATCH', `/api/courses/${work.id}`, cookie, { title: 'Oficina', level: 'medio', bookIds: [bookId] });
    assert.deepEqual([changed.body.title, changed.body.level, changed.body.bookIds], ['Oficina', 'medio', [bookId]]);
    assert.equal(travel.level, 'principiante');
    assert.equal((await call('PATCH', `/api/courses/${work.id}`, cookie, { level: 'experto' })).status, 400);
    assert.deepEqual((await call('PATCH', `/api/courses/${work.id}`, cookie, { bookIds: [] })).body.bookIds, []);
    assert.equal((await call('DELETE', `/api/courses/${travel.id}`, other)).status, 404);
    assert.equal((await call('DELETE', `/api/courses/${travel.id}`, cookie)).status, 204);
    assert.equal((await call('GET', '/api/courses', cookie)).body.length, 2);

    // Taking it out of the Biblioteca also takes it out of the aprendizajes.
    const last = (await create({ title: 'Con situación', language: 'en', bookIds: [bookId, situation.id] })).body;
    assert.equal((await call('DELETE', `/api/library/situations/${situation.id}`, cookie)).status, 204);
    assert.deepEqual((await call('GET', `/api/courses/${last.id}`, cookie)).body.bookIds, [bookId]);
    assert.equal((await call('GET', '/api/situations', cookie)).body[0].added, false);
  });
});

describe('progress and «Oído»', () => {
  it('counts the pages gone through of each book and keeps the marks of «Oído» apart', async () => {
    const cookie = await register('progreso@b.es');
    const { bookId } = (
      await call('POST', '/api/books', cookie, newBook(Array.from({ length: 12 }, (_, i) => `Frase ${i}`), 10))
    ).body;
    await translated(cookie, bookId, 'en');
    const course = (await call('POST', '/api/courses', cookie, { title: 'Uno', language: 'en', bookIds: [bookId] })).body;
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'en' });

    const progress = async () => (await call('GET', '/api/progress', cookie)).body;
    assert.deepEqual(await progress(), [{ id: course.id, books: [{ id: bookId, pages: 2, done: 0, mastered: 0 }] }]);
    assert.equal((await call('POST', '/api/listens', cookie, { bookId, page: 1, courseId: course.id })).status, 204);
    assert.deepEqual((await progress())[0].books[0], { id: bookId, pages: 2, done: 1, mastered: 0 });

    const phrases = (await call('GET', `/api/books/${bookId}/phrases?practice=true`, cookie)).body.phrases;
    const code: string = phrases[0].code ?? phrases[0].id;
    const ear = (body: object) => call('POST', '/api/ear', cookie, { bookId, code, courseId: course.id, ...body });
    assert.equal((await ear({ answer: 'en frase 0' })).body.grade, 'bien');
    assert.equal((await ear({})).status, 400);
    assert.equal((await ear({ grade: 'repetir' })).body.score, 0);

    const summary = (await call('GET', `/api/books/${bookId}/ear?course=${course.id}`, cookie)).body;
    assert.deepEqual([summary.total, summary.heard, summary.good, summary.hard.length], [12, 1, 0, 1]);
    // The statistics of repeating know nothing of it.
    assert.equal((await call('GET', `/api/books/${bookId}/stats`, cookie)).body.pages.length, 0);

    const other = await register('otra-progreso@b.es');
    assert.equal((await call('GET', `/api/books/${bookId}/ear`, other)).status, 404);
    assert.deepEqual((await call('GET', '/api/progress', other)).body, []);
  });
});

describe('own verdict', () => {
  it('brings a phrase back without giving it a mark', async () => {
    const cookie = await register('propia@b.es');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola']))).body;
    await translated(cookie, bookId, 'en');
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'en' });
    const { phraseId } = (await call('GET', `/api/books/${bookId}/phrases?practice=true`, cookie)).body.phrases[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const grade = (who: string) => call('POST', '/api/self-grade', who, { phraseId, grade: 'repetir', day: yesterday });
    assert.equal((await grade(cookie)).status, 204);
    assert.deepEqual((await call('GET', '/api/review', cookie)).body.map((p: { phraseId: string }) => p.phraseId), [phraseId]);
    assert.equal((await call('GET', `/api/books/${bookId}/stats`, cookie)).body.line.length, 0);
    assert.equal((await grade(await register('otra-propia@b.es'))).status, 404);
  });
});

describe('variations', () => {
  it('gives the written variations of a book and keeps their marks apart from «Oído»', async () => {
    const cookie = await register('variaciones@b.es');
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'en' });
    const situation = (await call('GET', '/api/situations', cookie)).body.find((book: { title: string }) => book.title === 'En la prueba');
    const url = `/api/books/${situation.id}/variations`;
    const [first] = (await call('GET', url, cookie)).body;
    assert.deepEqual([first.code, first.variants[0].target], ['p0001', 'A table for four.']);

    const answer = await call('POST', '/api/variations', cookie, { bookId: situation.id, code: 'p0001', n: 0, answer: 'a table for four' });
    assert.equal(answer.body.grade, 'bien');
    assert.equal((await call('POST', '/api/variations', cookie, { bookId: situation.id, code: 'p0001', n: 5, grade: 'bien' })).status, 404);
    const summary = (await call('GET', `${url}/summary`, cookie)).body;
    assert.deepEqual([summary.total, summary.heard, summary.good], [1, 1, 1]);
    assert.equal((await call('GET', `/api/books/${situation.id}/ear`, cookie)).body.heard, 0);
    const audio = await call('GET', `${url}/p0001/0/audio/en`, cookie);
    assert.equal(audio.response.body, 'en:A table for four.');
  });
});

describe('conversations', () => {
  it('gives the written dialogues of a book and keeps the mark of each line', async () => {
    const cookie = await register('conversacion@b.es');
    await call('PATCH', '/api/me', cookie, { speakLanguage: 'es', learnLanguage: 'en' });
    const situation = (await call('GET', '/api/situations', cookie)).body.find((book: { title: string }) => book.title === 'En la prueba');
    const url = `/api/books/${situation.id}/conversations`;
    const [first] = (await call('GET', url, cookie)).body;
    assert.deepEqual([first.title, first.roles.a, first.lines[1].target], ['Saludo', 'Cliente', 'A table.']);

    const said = { bookId: situation.id, dialogue: 'saludo', line: 1 };
    assert.equal((await call('POST', '/api/conversations', cookie, { ...said, answer: 'a table' })).body.grade, 'bien');
    assert.equal((await call('POST', '/api/conversations', cookie, { ...said, line: 9, grade: 'bien' })).status, 404);
    const summary = (await call('GET', `${url}/summary`, cookie)).body;
    assert.deepEqual([summary.total, summary.heard, summary.good], [2, 1, 1]);
    assert.equal((await call('GET', `${url}/saludo/0/audio`, cookie)).response.body, 'en:Hello.');
  });
});

/** Gives the person their nick before publishing, as the app does; the answer only when it is refused. */
const nicked = async (cookie: string, publicName?: string) => {
  if (!publicName) return null;
  const done = await call('PATCH', '/api/me', cookie, { publicName });
  return done.status === 200 ? null : done;
};

describe('the market', () => {
  let ana: string;
  let ben: string;
  let cora: string;
  let bookId: string;
  let marketId: string;
  let copyId: string;

  const details = { title: 'En la peluquería', description: 'Pedir cita y explicar el corte.', kind: 'situacion' };
  const publish = async (cookie: string, id: string, { publicName, ...body }: { publicName?: string; title?: string } = {}) =>
    (await nicked(cookie, publicName)) ?? call('PUT', `/api/books/${id}/market`, cookie, { ...details, ...body });
  const sources = async (cookie: string, id: string) => (await textsOf(cookie, id)).map((text: Record<string, string>) => text['es']);
  const found = async (cookie: string, query = '') => (await call('GET', `/api/market${query}`, cookie)).body.books;

  it('lets the nick change until something is published with it, and never after', async () => {
    const cookie = await register('nick@example.com');
    const other = await register('nick-otro@example.com');
    const free = (name: string, who = cookie) => call('GET', `/api/me/nick?name=${encodeURIComponent(name)}`, who);
    const rename = (publicName: string, who = cookie) => call('PATCH', '/api/me', who, { publicName });
    assert.equal((await free('Primero')).body.name, 'Primero');
    assert.equal((await rename('Primero')).status, 200);
    assert.equal((await free('PRIMERO', other)).status, 409);
    assert.equal((await rename('primero', other)).status, 409);
    assert.equal((await rename('Segundo')).body.publicNameLocked, false);
    assert.equal((await free('Primero', other)).status, 200);

    const id = (await call('POST', '/api/books', cookie, newBook(['Una.', 'Dos.', 'Tres.']))).body.bookId;
    await translated(cookie, id, 'en');
    assert.equal((await publish(cookie, id, { title: 'En el mercado' })).status, 200);
    assert.equal((await call('GET', '/api/me', cookie)).body.publicNameLocked, true);
    assert.equal((await rename('Tercero')).status, 403);
    assert.equal((await free('Tercero')).status, 403);
    assert.equal((await rename('Segundo')).status, 200);
    await call('DELETE', `/api/books/${id}/market`, cookie);
    await call('DELETE', `/api/books/${id}`, cookie);
    assert.equal((await rename('Tercero')).status, 403);
  });

  it('needs a public name and a name that says something, and never shows the email', async () => {
    ana = await register('market-ana@example.com');
    ben = await register('market-ben@example.com');
    cora = await register('market-cora@example.com');
    bookId = (await call('POST', '/api/books', ana, newBook(['Solo las puntas.', 'Más corto.', '¿Cuánto es?']))).body.bookId;
    await translated(ana, bookId, 'en');
    assert.match((await publish(ana, bookId)).body.message, /pon tu nick/);
    assert.equal((await publish(ana, bookId, { publicName: 'market-ana@example.com' })).status, 400);
    assert.match((await publish(ana, bookId, { publicName: 'Ana', title: 'Libro 1' })).body.message, /Libro 1/);
    const done = await publish(ana, bookId, { publicName: 'Ana' });
    assert.equal(done.status, 200);
    assert.equal(done.body.listing.changes, 0);
    assert.equal((await call('PATCH', '/api/me', ben, { publicName: 'ANA' })).status, 409);

    const [book] = await found(ben, '?q=peluqueria');
    // Only the lists that have the language chosen in the Biblioteca.
    assert.equal((await found(ben, '?q=peluqueria&language=en')).length, 1);
    assert.equal((await found(ben, '?q=peluqueria&language=nl')).length, 0);
    assert.deepEqual([book.title, book.author, book.phraseCount, book.ratings, book.copyId], [details.title, 'Ana', 3, 0, null]);
    assert.equal(book.spoken, 3.1);
    assert.equal((await call('GET', `/api/books/${bookId}`, ana)).body.spoken, 3.1, 'the same as in the market');
    marketId = book.id;
    assert.doesNotMatch(JSON.stringify((await call('GET', `/api/market/${marketId}`, ben)).body), /market-ana@/);
    assert.equal((await found(ben, '?kind=personalizado')).length, 0);
    assert.equal((await found(ben, '?q=%25')).length, 0);
    // Publishing does not open the book itself to others.
    assert.equal((await call('GET', `/api/books/${bookId}`, ben)).status, 404);
  });

  it('gives others a copy they can practise but not change', async () => {
    assert.equal((await call('POST', `/api/market/${marketId}/copy`, ana)).status, 400);
    const made = await call('POST', `/api/market/${marketId}/copy`, ben);
    assert.equal(made.status, 201);
    copyId = made.body.bookId;
    assert.equal((await call('POST', `/api/market/${marketId}/copy`, ben)).status, 409);
    assert.deepEqual(await sources(ben, copyId), ['Solo las puntas.', 'Más corto.', '¿Cuánto es?']);
    const copy = (await call('GET', `/api/books/${copyId}`, ben)).body;
    assert.deepEqual([copy.copied, copy.author, copy.title, copy.hasUpdate, copy.standard], [true, 'Ana', details.title, false, false]);
    for (const [method, url, payload] of [
      ['POST', `/api/books/${copyId}/phrases`, { phrases: ['Otra'] }],
      ['PATCH', `/api/books/${copyId}`, { title: 'Mío' }],
      ['PUT', `/api/books/${copyId}/market`, details],
    ] as const) {
      assert.equal((await call(method, url, ben, payload)).status, 403);
    }
    assert.equal((await call('PATCH', `/api/books/${copyId}`, ben, { phrasesPerPage: 10 })).status, 200);
  });

  it('keeps changes to itself until they are published, then offers them to the copies', async () => {
    const before = (await call('GET', `/api/books/${copyId}/phrases`, ben)).body.phrases;
    assert.equal((await call('PUT', `/api/favorites/phrases/${before[1].phraseId}`, ben)).status, 204);

    const codes = (await call('GET', `/api/books/${bookId}/phrases`, ana)).body.phrases.map((p: { id: string }) => p.id);
    await call('DELETE', `/api/books/${bookId}/phrases/${codes[2]}`, ana);
    await call('PATCH', `/api/books/${bookId}/phrases/${codes[1]}`, ana, { lang: 'es', text: 'Más corto por los lados.' });
    await call('POST', `/api/books/${bookId}/phrases`, ana, { phrases: ['Cubre las canas.'] });
    await translated(ana, bookId, 'en');
    assert.equal((await call('GET', `/api/books/${bookId}/market`, ana)).body.listing.changes, 3);
    assert.equal((await call('GET', `/api/books/${copyId}/update`, ben)).body.update, null);

    assert.equal((await call('POST', `/api/books/${bookId}/market/changes`, ana)).body.listing.changes, 0);
    assert.equal((await call('GET', `/api/books/${copyId}`, ben)).body.hasUpdate, true);
    const { update } = (await call('GET', `/api/books/${copyId}/update`, ben)).body;
    assert.deepEqual(update.counts, { added: 1, changed: 1, removed: 1 });
    assert.equal(update.added[0].es, 'Cubre las canas.');

    // Leaving it as it is: not offered again.
    await call('POST', `/api/books/${copyId}/update`, ben, { version: update.version, accept: false });
    assert.equal((await call('GET', `/api/books/${copyId}`, ben)).body.hasUpdate, false);
    assert.equal((await sources(ben, copyId)).length, 3);
    // It can still be taken from the page of the book.
    const taken = await call('POST', `/api/books/${copyId}/update`, ben, { version: update.version, accept: true });
    assert.equal(taken.status, 200);
    assert.deepEqual(await sources(ben, copyId), ['Solo las puntas.', 'Más corto por los lados.', 'Cubre las canas.']);
    const after = (await call('GET', `/api/books/${copyId}/phrases`, ben)).body.phrases;
    assert.equal(after[1].phraseId, before[1].phraseId);
    assert.equal(after[1].favorite, true);
    assert.equal(after[1].text.en, 'en: Más corto por los lados.');
    assert.equal((await call('GET', `/api/books/${copyId}/update`, ben)).body.update, null);
  });

  it('takes one review from each person who has the book', async () => {
    const review = async (cookie: string, { publicName, ...body }: { publicName?: string; stars: number; comment?: string }) =>
      (await nicked(cookie, publicName)) ?? call('PUT', `/api/market/${marketId}/review`, cookie, body);
    assert.equal((await review(ana, { stars: 5 })).status, 403);
    assert.equal((await review(cora, { stars: 1 })).status, 403);
    assert.equal((await review(ben, { stars: 6, publicName: 'Ben' })).status, 400);
    assert.equal((await review(ben, { stars: 2, comment: 'Corto', publicName: 'Ben' })).status, 204);
    assert.equal((await review(ben, { stars: 4, comment: 'Muy útil' })).status, 204);
    const { body } = await call('GET', `/api/market/${marketId}`, cora);
    assert.deepEqual([body.average, body.ratings, body.stars[1]], [4, 1, { stars: 4, total: 1 }]);
    const listed = (await call('GET', `/api/market/${marketId}/reviews`, cora)).body.reviews;
    assert.deepEqual([listed[0].author, listed[0].comment, listed[0].outdated, listed[0].own], ['Ben', 'Muy útil', false, false]);
  });

  it('keeps copies and reviews when the book is unpublished', async () => {
    await call('DELETE', `/api/books/${bookId}/market`, ana);
    assert.equal((await found(cora)).length, 0);
    assert.equal((await call('GET', `/api/market/${marketId}`, cora)).status, 404);
    assert.equal((await call('POST', `/api/market/${marketId}/copy`, cora)).status, 404);
    assert.equal((await sources(ben, copyId)).length, 3);
    await publish(ana, bookId);
    assert.equal((await found(cora))[0].ratings, 1);
  });

  it('lets only who looks after the market take down what is reported', async () => {
    const reviewId = (await call('GET', `/api/market/${marketId}/reviews`, cora)).body.reviews[0].id;
    for (let i = 0; i < 2; i++) {
      assert.equal((await call('POST', `/api/market/${marketId}/report`, cora, { reason: 'Ofende' })).status, 204);
      assert.equal((await call('POST', `/api/market/${marketId}/report`, cora, { reason: 'Falso', reviewId })).status, 204);
    }
    // Who looks after the market gets one email for each, not one for each time it is sent.
    await mailsArrive(() => mails.filter((mail) => mail.to === 'market-admin@example.com').length >= 2);
    const sent = mails.filter((mail) => mail.to === 'market-admin@example.com');
    assert.equal(sent.length, 2);
    assert.match(sent[0]!.text, /Libro «En la peluquería», de Ana \(market-ana@example\.com\)[\s\S]*Motivo: Ofende[\s\S]*Lo denuncia: una cuenta sin nick[\s\S]*https:\/\/app\.example\/admin\?ver=denuncias/);
    assert.match(sent[1]!.text, /Reseña de Ben \(market-ben@example\.com\)[\s\S]*Muy útil[\s\S]*Motivo: Falso/);
    assert.equal((await call('GET', '/api/market-reports', cora)).status, 404);
    assert.equal((await call('POST', '/api/market-reports', cora, { marketId, remove: true })).status, 404);

    const boss = await register('market-admin@example.com');
    assert.equal((await call('GET', '/api/me', boss)).body.admin, true);
    const reports = (await call('GET', '/api/market-reports', boss)).body;
    assert.deepEqual(reports.map((r: { reasons: string[] }) => r.reasons), [['Ofende'], ['Falso']]);

    await call('POST', '/api/market-reports', boss, { marketId, reviewId, remove: true });
    assert.equal((await call('GET', `/api/market/${marketId}`, cora)).body.ratings, 0);
    await call('DELETE', `/api/market/${marketId}/review`, ben);
    assert.equal((await call('GET', `/api/market/${marketId}`, ben)).body.review.removed, true);
    await call('POST', '/api/market-reports', boss, { marketId, remove: true });
    assert.equal((await found(cora)).length, 0);
    assert.equal((await publish(ana, bookId)).status, 403);
    assert.equal((await sources(ben, copyId)).length, 3);
  });

  it('lets an administrator make others administrators and stop someone from publishing', async () => {
    const admin = await signInWithCode('market-admin@example.com');
    const account = async (email: string, as = admin) => (await call('GET', `/api/admin/users?q=${email}`, as)).body.users[0];
    const change = (id: string, body: object, as = admin) => call('PATCH', `/api/admin/users/${id}`, as, body);
    const anaId = (await account('market-ana@')).id;
    const benId = (await account('market-ben@')).id;
    const own = await account('market-admin@');
    assert.deepEqual([own.admin, own.superadmin, own.own], [true, true, true]);
    assert.equal((await call('GET', '/api/admin/users', cora)).status, 404);
    assert.equal((await call('GET', '/api/admin/books', cora)).status, 404);
    assert.equal((await change(anaId, { blocked: true }, cora)).status, 404);
    assert.equal((await change(own.id, { blocked: true })).status, 400);

    const otherId = (await call('POST', '/api/books', ana, newBook(['Hola.']))).body.bookId;
    await translated(ana, otherId, 'en');
    const other = { title: 'Saludar', description: 'Saludos.', kind: 'situacion' };
    assert.equal((await publish(ana, otherId, other)).status, 200);
    assert.equal((await change(anaId, { blocked: true })).status, 204);
    assert.equal((await call('GET', '/api/me', ana)).body.blocked, true);
    assert.equal((await call('GET', `/api/books/${otherId}/market`, ana)).body.blocked, true);
    assert.match((await publish(ana, otherId, other)).body.message, /bloqueada/);
    assert.equal((await call('POST', `/api/books/${otherId}/market/changes`, ana)).status, 403);
    // What was published stays until it is taken down, which is another decision.
    const listed = (await call('GET', '/api/admin/books?q=saludar', admin)).body.books;
    assert.deepEqual([listed[0].authorEmail, listed[0].published, listed[0].removed], ['market-ana@example.com', true, false]);
    assert.equal((await found(cora)).length, 1);
    assert.equal((await call('POST', '/api/market-reports', admin, { marketId: listed[0].marketId, remove: true })).status, 204);
    assert.equal((await found(cora)).length, 0);
    assert.equal((await call('GET', `/api/market/${listed[0].marketId}`, cora)).status, 404);

    // A blocked person cannot write reviews either.
    assert.equal((await change(benId, { blocked: true })).status, 204);
    const third = (await call('POST', '/api/books', cora, newBook(['Adiós.']))).body.bookId;
    await translated(cora, third, 'en');
    assert.equal((await publish(cora, third, { title: 'Despedirse', publicName: 'Cora' })).status, 200);
    const [despedida] = await found(ben);
    assert.equal((await call('POST', `/api/market/${despedida.id}/copy`, ben)).status, 201);
    assert.equal((await call('PUT', `/api/market/${despedida.id}/review`, ben, { stars: 1 })).status, 403);
    assert.equal((await change(benId, { blocked: false })).status, 204);
    assert.equal((await call('PUT', `/api/market/${despedida.id}/review`, ben, { stars: 5 })).status, 204);

    // Ben becomes an administrator: gets the reports too, and cannot be blocked while being one.
    assert.equal((await change(benId, { admin: true })).status, 204);
    ben = await signInWithCode('market-ben@example.com');
    assert.equal((await call('GET', '/api/me', ben)).body.admin, true);
    assert.equal((await change(benId, { blocked: true })).status, 400);
    // An administrator blocks and hides, but names nobody and leaves the superadministrator alone.
    assert.equal((await call('GET', '/api/me', ben)).body.superadmin, false);
    assert.equal((await change(anaId, { admin: true }, ben)).status, 404);
    assert.equal((await change(own.id, { admin: false }, ben)).status, 404);
    assert.equal((await change(own.id, { blocked: true }, ben)).status, 400);
    assert.equal((await change(anaId, { blocked: false }, ben)).status, 204);
    mails.length = 0;
    await call('POST', `/api/market/${despedida.id}/report`, ana, { reason: 'Prueba' });
    await mailsArrive(() => mails.length >= 2);
    assert.deepEqual(mails.map((mail) => mail.to).sort(), ['market-admin@example.com', 'market-ben@example.com']);
    assert.equal((await change(benId, { admin: false })).status, 204);
    assert.equal((await call('GET', '/api/admin/users', ben)).status, 404);
    await call('DELETE', `/api/books/${third}`, cora);
    await call('DELETE', `/api/books/${otherId}`, ana);
  });

  it('leaves the copy when the author deletes the book', async () => {
    await call('DELETE', `/api/books/${bookId}`, ana);
    const copy = (await call('GET', `/api/books/${copyId}`, ben)).body;
    assert.deepEqual([copy.copied, copy.author, copy.phraseCount], [true, null, 3]);
    assert.equal((await call('DELETE', `/api/books/${copyId}`, ben)).status, 204);
  });
});

describe('configuration and moderation', () => {
  const account = async (email: string) => (await call('GET', `/api/admin/users?q=${email}`, boss)).body.users[0];
  const publish = async (cookie: string, bookId: string, title: string, { publicName }: { publicName?: string } = {}) =>
    (await nicked(cookie, publicName)) ?? call('PUT', `/api/books/${bookId}/market`, cookie, { title, description: 'Frases de viaje', kind: 'personalizado' });
  const makeBook = async (cookie: string, phrases: string[]) => {
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(phrases))).body;
    await translated(cookie, bookId, 'en');
    return bookId as string;
  };
  const marketIdOf = async (cookie: string, bookId: string) => (await call('GET', `/api/books/${bookId}/market`, cookie)).body.listing.id;
  const PHRASES = ['Billete de ida', 'Billete de vuelta', 'Puerta de embarque', 'Equipaje de mano'];
  let boss: string;

  before(async () => {
    await db.query("DELETE FROM users WHERE email = 'market-admin@example.com'");
    await db.query("DELETE FROM settings WHERE name = 'phrase-filter'");
    boss = await register('market-admin@example.com');
  });

  it('lets only the superadministrator change how many books a person can have', async () => {
    const cookie = await register('tope@example.com');
    assert.equal((await call('GET', '/api/admin/settings', cookie)).status, 404);
    assert.equal((await call('PUT', '/api/admin/settings', cookie, { maxBooks: 9 })).status, 404);
    assert.equal((await call('GET', '/api/admin/settings', boss)).body.maxBooks, 50);
    assert.equal((await call('PUT', '/api/admin/settings', boss, { maxBooks: 0 })).status, 400);
    assert.equal((await call('PUT', '/api/admin/settings', boss, { maxBooks: 1 })).status, 204);
    assert.equal((await call('POST', '/api/books', cookie, newBook(['Uno']))).status, 201);
    const full = await call('POST', '/api/books', cookie, newBook(['Dos']));
    assert.equal(full.status, 400);
    assert.match(full.body.message, /máximo es 1/);
    assert.equal((await call('PUT', '/api/admin/settings', boss, { maxBooks: 50 })).status, 204);
    assert.equal((await call('POST', '/api/books', cookie, newBook(['Dos']))).status, 201);
  });

  it('lets only the superadministrator change the speeds of the practice, which everybody gets', async () => {
    const cookie = await register('ritmos@example.com');
    const usual = { lento: 4, normal: 2.5, rapido: 1.5, 'muy-rapido': 1, ultrarrapido: 0.5, calm: 0.5, rest: 0.5 };
    const paces = { ...usual, normal: 3.2, rest: 0 };
    const save = (values: object, who = boss) => call('PUT', '/api/admin/settings', who, { maxBooks: 50, paces: values });
    assert.deepEqual((await call('GET', '/api/me', cookie)).body.paces, usual);
    assert.equal((await save(paces, cookie)).status, 404);
    assert.equal((await save({ ...usual, normal: -1 })).status, 400);
    assert.equal((await save({ normal: 3 })).status, 400);
    assert.equal((await save(paces)).status, 204);
    assert.deepEqual((await call('GET', '/api/me', cookie)).body.paces, paces);
    assert.deepEqual((await call('GET', '/api/admin/settings', boss)).body.paces, paces);
    // What does not name them leaves them as they are.
    assert.equal((await call('PUT', '/api/admin/settings', boss, { maxBooks: 50 })).status, 204);
    assert.deepEqual((await call('GET', '/api/me', cookie)).body.paces, paces);
    assert.equal((await save(usual)).status, 204);
  });

  it('admits only so many users, until the superadministrator says otherwise', async () => {
    const save = (changes: object) => call('PUT', '/api/admin/settings', boss, { maxBooks: 50, ...changes });
    const open = async () => (await call('GET', '/api/auth/register')).body.open;
    const count = async () => (await db.query('SELECT count(*)::int AS total FROM users')).rows[0].total as number;
    try {
      await db.query("DELETE FROM settings WHERE name IN ('users-limited', 'max-users')");
      const first = (await call('GET', '/api/admin/settings', boss)).body;
      assert.deepEqual([first.limitUsers, first.maxUsers, first.userCount], [true, 50, await count()]);
      for (const maxUsers of [0, -1, 10000, 2.5, 'muchos']) assert.equal((await save({ maxUsers })).status, 400);

      // One place left, and two people with their email already sent.
      assert.equal((await save({ limitUsers: true, maxUsers: (await count()) + 1 })).status, 204);
      assert.equal(await open(), true);
      const tokens = [await askAccount({ email: 'plaza1@example.com' }), await askAccount({ email: 'plaza2@example.com' })];
      const confirm = (token: string) => call('POST', '/api/auth/register/confirm', undefined, { token, password });
      const answers = await Promise.all(tokens.map(confirm));
      assert.deepEqual(answers.map(({ status }) => status).sort(), [201, 403]);
      const late = answers.findIndex(({ status }) => status === 403);
      assert.match(answers[late]!.body.message, /no se admiten más usuarios.*contacto/);

      // Full: the same answer with an email that has an account and with one that has not, and no emails.
      assert.equal(await open(), false);
      const sent = mails.length;
      for (const email of ['plaza3@example.com', 'market-admin@example.com']) {
        const { status, body } = await call('POST', '/api/auth/register', undefined, { email, password });
        assert.equal(status, 403);
        assert.match(body.message, /no se admiten más usuarios/);
      }
      assert.equal(mails.length, sent);

      // Without a limit the number is kept, and the link that found no room works.
      const { maxUsers } = (await call('GET', '/api/admin/settings', boss)).body;
      assert.equal((await save({ limitUsers: false })).status, 204);
      assert.equal(await open(), true);
      assert.equal((await confirm(tokens[late]!)).status, 201);
      const after = (await call('GET', '/api/admin/settings', boss)).body;
      assert.deepEqual([after.limitUsers, after.maxUsers], [false, maxUsers]);
      const { actions } = (await call('GET', '/api/admin/history', boss)).body;
      assert.deepEqual(actions.slice(0, 2).map((entry: { action: string; detail: string }) => [entry.action, entry.detail]),
        [['max-users', 'sin límite'], ['max-users', String(maxUsers)]]);
    } finally {
      await db.query("INSERT INTO settings (name, value) VALUES ('users-limited', 'false') ON CONFLICT (name) DO UPDATE SET value = 'false'");
    }
  });

  it('judges what others read in the market, and the public name', async () => {
    const cookie = await register('textos@example.com');
    const bookId = await makeBook(cookie, ['Buenos días']);
    await nicked(cookie, 'Teo');
    for (const bad of [{ title: 'Para gilipollas' }, { description: 'Eres un gilipollas' }]) {
      const { status, body } = await call('PUT', `/api/books/${bookId}/market`, cookie,
        { title: 'Saludos', description: 'Para saludar', kind: 'personalizado', ...bad });
      assert.equal(status, 400, JSON.stringify(bad));
      assert.match(body.message, /no es apropiado/);
    }
    assert.equal((await call('GET', '/api/me/nick?name=Gilipollas', cookie)).status, 400);
    assert.equal((await call('PATCH', '/api/me', cookie, { publicName: 'Gilipollas' })).status, 400);
    assert.equal((await publish(cookie, bookId, 'Saludos', { publicName: 'Teo' })).status, 200);
    const other = await register('opina@example.com');
    const marketId = await marketIdOf(cookie, bookId);
    await call('POST', `/api/market/${marketId}/copy`, other);
    const review = async (comment: string) =>
      (await nicked(other, 'Uxue')) ?? call('PUT', `/api/market/${marketId}/review`, other, { stars: 1, comment });
    assert.equal((await review('Menudo gilipollas')).status, 400);
    assert.equal((await review('No me ha servido')).status, 204);
  });

  it('knows a hidden book again, also deleted and published as another one', async () => {
    const cookie = await register('esquiva@example.com');
    const bookId = await makeBook(cookie, PHRASES);
    assert.equal((await publish(cookie, bookId, 'En el aeropuerto', { publicName: 'Vera' })).status, 200);
    const marketId = await marketIdOf(cookie, bookId);
    await call('POST', '/api/market-reports', boss, { marketId, remove: true });
    await call('DELETE', `/api/books/${bookId}`, cookie);

    const again = await makeBook(cookie, PHRASES);
    assert.equal((await publish(cookie, again, 'Otro nombre')).status, 403);
    const same = await makeBook(cookie, ['Nada que ver']);
    assert.equal((await publish(cookie, same, 'En el aeropuerto')).status, 403);
    // Not after deleting the account either.
    await call('DELETE', '/api/me', cookie, { password });
    const back = await register('esquiva@example.com');
    const third = await makeBook(back, PHRASES);
    assert.equal((await publish(back, third, 'Vuelos', { publicName: 'Vera' })).status, 403);
    const fine = await makeBook(back, ['La cuenta, por favor', 'Una mesa para dos']);
    assert.equal((await publish(back, fine, 'En el restaurante', { publicName: 'Vera' })).status, 200);
    // Another person is not stopped.
    const stranger = await register('otra-persona@example.com');
    assert.equal((await publish(stranger, await makeBook(stranger, PHRASES), 'Mi aeropuerto', { publicName: 'Wen' })).status, 200);
    // Showing a hidden book again, while it is still there, forgets it.
    const shown = await marketIdOf(back, fine);
    await call('POST', '/api/market-reports', boss, { marketId: shown, remove: true });
    const copy = await makeBook(back, ['La cuenta, por favor', 'Una mesa para dos']);
    assert.equal((await publish(back, copy, 'Cenar fuera')).status, 403);
    await call('POST', '/api/market-reports', boss, { marketId: shown, remove: false });
    assert.equal((await publish(back, copy, 'Cenar fuera')).status, 200);
  });

  it('keeps a block after the account is deleted, and stops the name from changing', async () => {
    const cookie = await register('bloqueo@example.com');
    const { id } = await account('bloqueo@example.com');
    await call('PATCH', `/api/admin/users/${id}`, boss, { blocked: true });
    assert.equal((await call('PATCH', '/api/me', cookie, { publicName: 'Nuevo nombre' })).status, 403);
    await call('DELETE', '/api/me', cookie, { password });
    const back = await register('bloqueo@example.com');
    assert.equal((await call('GET', '/api/me', back)).body.blocked, true);
    await call('PATCH', `/api/admin/users/${(await account('bloqueo@example.com')).id}`, boss, { blocked: false });
    await call('DELETE', '/api/me', back, { password });
    assert.equal((await call('GET', '/api/me', await register('bloqueo@example.com'))).body.blocked, false);
  });

  it('does not let an administrator decide about their own, and notes what is decided', async () => {
    await register('juez@example.com');
    const { id } = await account('juez@example.com');
    await call('PATCH', `/api/admin/users/${id}`, boss, { admin: true });
    const cookie = await signInWithCode('juez@example.com');
    const bookId = await makeBook(cookie, ['Orden en la sala']);
    await publish(cookie, bookId, 'Juicios', { publicName: 'Xoel' });
    const marketId = await marketIdOf(cookie, bookId);
    const settle = (as: string, remove: boolean) => call('POST', '/api/market-reports', as, { marketId, remove });
    // Nor learns who has reported them: the others who administer get the email.
    const reporter = await register('denuncia-a-juez@example.com');
    await call('PATCH', '/api/me', reporter, { publicName: 'Quien denuncia' });
    mails.length = 0;
    assert.equal((await call('POST', `/api/market/${marketId}/report`, reporter, { reason: 'No va' })).status, 204);
    await mailsArrive(() => mails.length >= 1);
    assert.deepEqual(mails.map((mail) => mail.to), ['market-admin@example.com']);
    assert.match(mails[0]!.text, /Lo denuncia: Quien denuncia\n/);
    assert.doesNotMatch(mails[0]!.text, /denuncia-a-juez@example\.com/);
    assert.equal((await settle(boss, true)).status, 204);
    assert.equal((await settle(cookie, false)).status, 403);
    assert.equal((await call('GET', '/api/market-reports', cookie)).body.find((r: { marketId: string }) => r.marketId === marketId).own, true);
    assert.equal((await settle(boss, false)).status, 204);

    assert.equal((await call('GET', '/api/admin/history', cookie)).status, 404);
    const { actions } = (await call('GET', '/api/admin/history', boss)).body;
    assert.deepEqual(
      actions.slice(0, 3).map((a: { action: string; actor: string; target: string; detail: string }) => [a.action, a.actor, a.target, a.detail]),
      [
        ['book-shown', 'market-admin@example.com', 'juez@example.com', 'Juicios'],
        ['book-hidden', 'market-admin@example.com', 'juez@example.com', 'Juicios'],
        ['admin-on', 'market-admin@example.com', 'juez@example.com', ''],
      ],
    );
  });

  it('does not let a hidden review be written again from a new account with the same email', async () => {
    const author = await register('resenado@example.com');
    const bookId = await makeBook(author, ['Mapa del metro']);
    assert.equal((await publish(author, bookId, 'El metro', { publicName: 'Yago' })).status, 200);
    const marketId = await marketIdOf(author, bookId);
    const review = async (cookie: string) => {
      await call('POST', `/api/market/${marketId}/copy`, cookie);
      await nicked(cookie, 'Zoe');
      return call('PUT', `/api/market/${marketId}/review`, cookie, { stars: 1, comment: 'Mal' });
    };
    const cookie = await register('pesada@example.com');
    assert.equal((await review(cookie)).status, 204);
    const reviewId = String((await db.query('SELECT id FROM market_reviews WHERE market_id = $1', [marketId])).rows[0].id);
    await call('POST', '/api/market-reports', boss, { marketId, reviewId, remove: true });
    await call('DELETE', '/api/me', cookie, { password });
    assert.equal((await review(await register('pesada@example.com'))).status, 403);
  });

  it('can make new accounts wait before they publish or review', async () => {
    const cookie = await register('nueva@example.com');
    const bookId = await makeBook(cookie, ['Primer día']);
    assert.equal((await call('PUT', '/api/admin/settings', boss, { maxBooks: 50, newAccountDays: 2 })).status, 204);
    const soon = await publish(cookie, bookId, 'Estreno', { publicName: 'Abril' });
    assert.equal(soon.status, 403);
    assert.match(soon.body.message, /2 días/);
    await db.query("UPDATE users SET created_at = now() - interval '3 days' WHERE email = 'nueva@example.com'");
    assert.equal((await publish(cookie, bookId, 'Estreno', { publicName: 'Abril' })).status, 200);
    await call('PUT', '/api/admin/settings', boss, { maxBooks: 50, newAccountDays: 0 });
  });

  it('does not export a book copied from the market', async () => {
    const author = await register('autora-copia@example.com');
    const bookId = await makeBook(author, ['Solo para practicar']);
    await publish(author, bookId, 'Prestado', { publicName: 'Bruna' });
    const reader = await register('copiona@example.com');
    const copy = (await call('POST', `/api/market/${await marketIdOf(author, bookId)}/copy`, reader)).body.bookId;
    assert.equal((await call('GET', `/api/books/${copy}/export`, reader)).status, 403);
    assert.equal((await call('GET', `/api/books/${bookId}/export`, author)).status, 200);
  });

  it('refuses strange characters and too long phrases, and limits how much can be kept', async () => {
    const cookie = await register('escritos@example.com');
    const said = async (phrase: string) => (await call('POST', '/api/books', cookie, newBook([phrase]))).body.message;
    assert.equal(await said('Hola 😀'), 'Frase 1: El carácter «😀» no se puede usar.');
    assert.equal(await said('a '.repeat(151)), 'Frase 1: Supera los 300 caracteres.');
    assert.equal((await call('POST', '/api/books', cookie, newBook(['Hola \uD800']))).status, 400);
    await db.query(
      `INSERT INTO note_sections (user_id, learning_id, name) SELECT id, learning_id, 'x' FROM users, generate_series(1, 50) WHERE email = 'escritos@example.com'`,
    );
    assert.equal((await call('POST', '/api/note-sections', cookie, { name: 'Una más' })).status, 400);
  });

  it('says what is wrong with a null character', async () => {
    const cookie = await register('nulo@example.com');
    assert.equal((await call('POST', '/api/books', cookie, newBook(['a\u0000b']))).status, 400);
    assert.equal((await call('GET', '/api/admin/users?q=%00', boss)).status, 400);
  });

  it('asks who administers for a code sent to their email', async () => {
    const cookie = await register('segundo@example.com');
    await call('PATCH', `/api/admin/users/${(await account('segundo@example.com')).id}`, boss, { admin: true });
    // Being made administrator ends the sessions started with the password alone.
    assert.equal((await call('GET', '/api/me', cookie)).status, 401);
    const first = await call('POST', '/api/auth/login', undefined, { email: 'segundo@example.com', password });
    assert.equal(first.status, 200);
    assert.equal(first.response.cookies.length, 0);
    const code = mails.at(-1)!.text.match(/\b\d{6}\b/)![0];
    const enter = (value: string) => call('POST', '/api/auth/login/code', undefined, { token: first.body.codeToken, code: value });
    assert.equal((await enter(code === '000000' ? '111111' : '000000')).status, 401);
    const done = await enter(code);
    assert.equal(done.status, 200);
    assert.ok(done.response.cookies.some((c) => c.name === 'session'));
    // Once only.
    assert.equal((await enter(code)).status, 401);
  });

  it('asks the browser to load only from this server', async () => {
    const { response } = await call('GET', '/api/languages');
    assert.match(String(response.headers['content-security-policy']), /default-src 'self'/);
    // Without HTTPS, nothing is said about it.
    assert.equal(response.headers['strict-transport-security'], undefined);
  });
});

describe('fichas', () => {
  const pair = 'from=es&to=en';

  it('lists them in two languages, with their words to search by', async () => {
    assert.equal((await call('GET', `/api/cards?${pair}`)).status, 401);
    const cookie = await register('fichas@example.com');
    const { status, body } = await call('GET', `/api/cards?${pair}`, cookie);
    assert.equal(status, 200);
    const kitchen = body.find((card: { id: string }) => card.id === 'cocina');
    assert.equal(kitchen.translation, 'The kitchen');
    assert.equal(kitchen.learned, 0);
    assert.equal(kitchen.words.length, kitchen.total);
    assert.equal((await call('GET', '/api/cards?from=es&to=xx', cookie)).status, 400);
  });

  it('completes a ficha when every word of it has been pressed, and counts each time', async () => {
    const cookie = await register('pulsa@example.com');
    const { body: card } = await call('GET', `/api/cards/cocina?${pair}`, cookie);
    const keys: string[] = card.drawings.flatMap((drawing: { words: { key: string }[] }) => drawing.words.map((word) => word.key));
    const press = async (word: string) => (await call('POST', '/api/cards/cocina/seen', cookie, { lang: 'en', word })).body;
    assert.deepEqual([card.seen, card.passes], [[], 0]);
    await press(keys[0]!);
    assert.deepEqual(await press(keys[0]!), { seen: [keys[0]], passes: 0 });
    for (const key of keys.slice(1, -1)) await press(key);
    assert.deepEqual(await press(keys.at(-1)!), { seen: [], passes: 1 });
    for (const key of keys) await press(key);
    assert.equal((await call('GET', `/api/cards/cocina?${pair}`, cookie)).body.passes, 2);
    assert.equal((await call('POST', '/api/cards/cocina/seen', cookie, { lang: 'en', word: 'cocina:nada' })).status, 404);
  });

  it('says a word and its example, and keeps the ones that are learned by language', async () => {
    const cookie = await register('fichas2@example.com');
    const { body: card } = await call('GET', `/api/cards/cocina?${pair}`, cookie);
    const [word] = card.drawings[0].words;
    const audio = (extra = '') => call('GET', `/api/cards/cocina/audio?word=${encodeURIComponent(word.key)}&lang=en${extra}`, cookie);
    assert.equal((await audio()).response.body, `en:${word.text}`);
    assert.equal((await audio('&example=true')).response.body, `en:${word.example}`);
    assert.equal((await call('GET', '/api/cards/cocina/audio?word=cocina:nada&lang=en', cookie)).status, 404);

    const learn = (words: string[]) => call('POST', '/api/cards/cocina/learned', cookie, { lang: 'en', words });
    assert.equal((await learn([word.key])).status, 204);
    // Twice is the same as once.
    assert.equal((await learn([word.key])).status, 204);
    assert.equal((await learn(['cocina:nada'])).status, 404);
    const learned = async (to: string) =>
      (await call('GET', `/api/cards?from=es&to=${to}`, cookie)).body.find((item: { id: string }) => item.id === 'cocina').learned;
    assert.equal(await learned('en'), 1);
    assert.equal(await learned('fr'), 0);
    assert.equal((await call('GET', `/api/cards/nada?${pair}`, cookie)).status, 404);
  });
});

describe('study guide', () => {
  it('keeps what is planned for an aprendizaje, only with what it has', async () => {
    const cookie = await register('guia@example.com');
    const course = (await call('POST', '/api/courses', cookie, { title: 'Con guía', language: 'en' })).body.id;
    const card = (await call('GET', '/api/cards?from=es&to=en', cookie)).body[0].id;
    await call('PUT', `/api/library/cards/${card}`, cookie);
    assert.equal((await call('PATCH', `/api/courses/${course}`, cookie, { cardIds: [card] })).status, 200);
    const url = `/api/courses/${course}/plan`;
    assert.deepEqual((await call('GET', url, cookie)).body, { plan: null });

    const task = { day: '2027-01-04', minute: 600, kind: 'card', item: card, from: 0, to: 50 };
    const plan = { starts: '2027-01-04', ends: '2027-02-28', tasks: [task, { ...task, day: '2027-01-05', from: 50, to: 100 }] };
    const save = async (body: object) => (await call('PUT', url, cookie, body)).status;
    assert.equal(await save(plan), 200);
    assert.deepEqual((await call('GET', url, cookie)).body, { plan });
    for (const wrong of [
      { ...plan, ends: '2027-01-01' },
      { ...plan, ends: '2027-02-30' },
      { ...plan, ends: '2030-01-01' },
      { ...plan, tasks: [{ ...task, day: '2027-03-01' }] },
      { ...plan, tasks: [{ ...task, from: 50 }] },
      { ...plan, tasks: [{ ...task, minute: 1300 }] },
      { ...plan, tasks: [{ ...task, item: 'otra' }] },
    ]) assert.equal(await save(wrong), 400, JSON.stringify(wrong));

    const other = await register('sin-guia@example.com');
    assert.equal((await call('GET', url, other)).status, 404);
    assert.equal((await call('PUT', url, other, plan)).status, 404);
    assert.equal((await call('DELETE', url, other)).status, 404);

    // What is practised from the day it starts goes to its tasks.
    const today = new Date().toISOString().slice(0, 10);
    const now = { starts: today, ends: today, tasks: [{ ...task, day: today }, { ...task, day: today, from: 50, to: 100 }] };
    assert.equal(await save(now), 200);
    assert.deepEqual((await call('GET', '/api/plans', cookie)).body.plans, [{ of: 'courses', id: course, title: 'Con guía' }]);
    const states = async () =>
      (await call('GET', `${url}/progress?day=${today}`, cookie)).body.progress.tasks.map((one: { state: string }) => one.state);
    assert.deepEqual(await states(), ['hoy', 'hoy']);
    await db.query("INSERT INTO card_passes (user_id, card, lang) SELECT user_id, $2, 'en' FROM courses WHERE id = $1", [course, card]);
    assert.deepEqual(await states(), ['a-tiempo', 'a-tiempo']);
    assert.equal((await call('GET', `${url}/progress`, other)).status, 404);

    // A list counts page by page, listened or repeated.
    const [book] = (await call('GET', '/api/situations', cookie)).body;
    await call('PUT', `/api/library/situations/${book.id}`, cookie);
    assert.equal((await call('PATCH', `/api/courses/${course}`, cookie, { bookIds: [book.id] })).status, 200);
    assert.equal(await save({ starts: today, ends: today, tasks: [{ ...task, day: today, kind: 'book', item: book.id, to: 100 }] }), 200);
    await db.query(
      `INSERT INTO page_listens (user_id, book_id, page, signature, speak, learn) SELECT user_id, $2, 1, '', 'es', 'en' FROM courses WHERE id = $1`,
      [course, book.id],
    );
    const listened = async () => (await call('GET', `${url}/progress?day=${today}`, cookie)).body.progress.tasks[0].done;
    assert.ok((await listened()) > 0);
    // Also the other way round, hearing the language that is learnt and saying it in one's own.
    await db.query('DELETE FROM page_listens WHERE book_id = $1', [book.id]);
    assert.equal(await listened(), 0);
    await db.query(
      `INSERT INTO page_listens (user_id, book_id, page, signature, speak, learn) SELECT user_id, $2, 1, '', 'en', 'es' FROM courses WHERE id = $1`,
      [course, book.id],
    );
    assert.ok((await listened()) > 0);

    // What is taken out of the aprendizaje is no longer in its guide.
    await call('PATCH', `/api/courses/${course}`, cookie, { cardIds: [], bookIds: [] });
    assert.deepEqual((await call('GET', url, cookie)).body.plan.tasks, []);
    assert.equal((await call('DELETE', url, cookie)).status, 204);
    assert.deepEqual((await call('GET', url, cookie)).body, { plan: null });
  });

  it('is made in a group by whoever made it, and each person has their own progress', async () => {
    const owner = await register('guia-grupo@example.com');
    const member = await register('guia-miembro@example.com');
    for (const [cookie, publicName] of [[owner, 'Guía Dueña'], [member, 'Guía Miembro']] as const)
      assert.equal((await call('PATCH', '/api/me', cookie, { publicName })).status, 200);
    const group = (await call('POST', '/api/groups', owner, { name: 'Clase con guía', language: 'en' })).body.id;
    await call('POST', `/api/groups/${group}/invites`, owner, { email: 'guia-miembro@example.com' });
    assert.equal((await call('POST', `/api/groups/${group}/accept`, member)).status, 204);
    const url = `/api/groups/${group}/plan`;
    const today = new Date().toISOString().slice(0, 10);
    const empty = { starts: today, ends: today, tasks: [] };
    assert.equal((await call('PUT', url, owner, empty)).status, 400);

    const [book] = (await call('GET', '/api/situations', owner)).body;
    await call('PUT', `/api/library/situations/${book.id}`, owner);
    assert.equal((await call('POST', `/api/groups/${group}/items`, owner, { bookId: book.id })).status, 204);
    const plan = { ...empty, tasks: [{ day: today, minute: 600, kind: 'book', item: book.id, from: 0, to: 100 }] };
    assert.equal((await call('PUT', url, member, plan)).status, 403);
    assert.equal((await call('DELETE', url, member)).status, 403);
    assert.equal((await call('PUT', url, owner, plan)).status, 200);
    assert.deepEqual((await call('GET', url, member)).body, { plan });
    assert.deepEqual((await call('GET', '/api/plans', member)).body.plans, [{ of: 'groups', id: group, title: 'Clase con guía' }]);

    const done = async (cookie: string) => (await call('GET', `${url}/progress?day=${today}`, cookie)).body.progress.tasks[0].done;
    await db.query(
      `INSERT INTO page_listens (user_id, book_id, page, signature, speak, learn)
       SELECT id, $1, 1, '', 'es', 'en' FROM users WHERE email = 'guia-miembro@example.com'`,
      [book.id],
    );
    assert.deepEqual([(await done(member)) > 0, await done(owner)], [true, 0]);

    const other = await register('guia-fuera@example.com');
    assert.equal((await call('GET', url, other)).status, 404);
    assert.equal((await call('GET', `${url}/progress`, other)).status, 404);
  });

  it('reminds once a day, in the evening, who has asked for it and has something left', async () => {
    const email = 'guia-aviso@example.com';
    const cookie = await register(email);
    const course = (await call('POST', '/api/courses', cookie, { title: 'Con aviso', language: 'en' })).body.id;
    const card = (await call('GET', '/api/cards?from=es&to=en', cookie)).body[0];
    await call('PUT', `/api/library/cards/${card.id}`, cookie);
    await call('PATCH', `/api/courses/${course}`, cookie, { cardIds: [card.id] });
    const today = new Date().toISOString().slice(0, 10);
    const tasks = [{ day: today, minute: 600, kind: 'card', item: card.id, from: 0, to: 100 }];
    assert.equal((await call('PUT', `/api/courses/${course}/plan`, cookie, { starts: today, ends: today, tasks })).status, 200);

    const sent: { to: string; text: string }[] = [];
    const mailer = { send: async (to: string, _subject: string, text: string) => void sent.push({ to, text }) };
    const remind = (hour: string) => sendReminders(db, mailer, 'https://app.example', assert.fail, new Date(`${today}T${hour}:00:00Z`));
    const forget = () => db.query('UPDATE users SET guide_reminded = NULL WHERE email = $1', [email]);
    await remind('19');
    assert.equal(sent.length, 0, 'nobody gets it without asking');
    assert.equal((await call('PATCH', '/api/me', cookie, { timeZone: 'Marte/Olimpo' })).status, 400);
    assert.equal((await call('PATCH', '/api/me', cookie, { guideReminder: true, timeZone: 'UTC' })).body.guideReminder, true);
    await remind('17');
    assert.equal(sent.length, 0, 'not before the evening');
    await remind('18');
    await remind('20');
    assert.deepEqual(sent.map((mail) => mail.to), [email]);
    assert.ok(sent[0]!.text.includes(card.title) && sent[0]!.text.includes('https://app.example/cuenta'), sent[0]!.text);

    await forget();
    await db.query("INSERT INTO card_passes (user_id, card, lang) SELECT user_id, $2, 'en' FROM courses WHERE id = $1", [course, card.id]);
    await remind('19');
    assert.equal(sent.length, 1, 'nothing once it is done');
  });
});

describe('what is sent on purpose to break it', () => {
  const hostile = ["'; DROP TABLE users; --", "' OR '1'='1", '"><img src=x onerror=alert(1)>', '../../etc/passwd', '%', '\\', '\u0000', '__proto__', 'x'.repeat(100_000), '', '99999999999999999999', 2147483648, -1, 1e308, null, [], { a: 1 }];

  it('answers without failing, and touches nobody else', async () => {
    const cookie = await register('hostil@example.com');
    const bookId = (await call('POST', '/api/books', cookie, { title: 'Mía', level: 'principiante', baseLanguage: 'es', phrasesPerPage: 25, phrases: ['Hola'] })).body.bookId;
    const course = (await call('POST', '/api/courses', cookie, { title: 'Mío', language: 'en' })).body.id;
    const users = async () => (await db.query('SELECT count(*)::int AS total FROM users')).rows[0].total;
    const before = await users();
    const today = new Date().toISOString().slice(0, 10);
    const task = { day: today, minute: 600, kind: 'book', item: bookId, from: 0, to: 100 };
    const failed: string[] = [];
    const send = async (method: Method, url: string, body?: object) => {
      const { status } = await call(method, url, cookie, body);
      if (status >= 500) failed.push(`${method} ${url.slice(0, 80)} ${JSON.stringify(body)?.slice(0, 120)}: ${status}`);
    };
    for (const value of hostile) {
      const inUrl = encodeURIComponent(String(value).slice(0, 2000));
      for (const path of ['books', 'courses', 'groups', 'activities', 'market', 'cards']) await send('GET', `/api/${path}/${inUrl || '%20'}`);
      await send('GET', `/api/market?q=${inUrl}&page=${inUrl}`);
      await send('GET', `/api/dictionary?text=${inUrl}&from=es&to=en`);
      await send('GET', `/api/books/${bookId}/phrases?page=${inUrl}`);
      await send('GET', `/api/courses/${course}/plan/progress?day=${inUrl}&zone=${inUrl}`);
      await send('POST', '/api/runs', { bookId, page: value });
      await send('POST', '/api/runs', { bookId: value, page: 1 });
      await send('POST', '/api/listens', { bookId, page: value });
      await send('POST', '/api/groups', { name: value, language: 'en' });
      await send('POST', '/api/note-sections', { name: value });
      await send('POST', '/api/words', { word: value, lang: 'en', meaning: value });
      await send('POST', '/api/courses', { title: value, language: 'en' });
      await send('POST', '/api/activities', { content: value });
      await send('PATCH', '/api/me', { publicName: value });
      await send('PATCH', '/api/me', { timeZone: value });
      for (const key of Object.keys(task)) await send('PUT', `/api/courses/${course}/plan`, { starts: today, ends: today, tasks: [{ ...task, [key]: value }] });
      await send('PUT', `/api/courses/${course}/plan`, { starts: value as string, ends: today, tasks: [] });
    }
    assert.deepEqual(failed, []);
    assert.equal(await users(), before);
    assert.equal((await call('GET', `/api/books/${bookId}`, cookie)).body.title, 'Mía');
  });
});

describe('activities', () => {
  const file = (over: object = {}) => ({
    title: 'En el hotel', subtitle: 'Llegar y preguntar', level: 'A2',
    exercises: [
      { type: 'huecos', title: 'Llegar', items: [{ text: 'I ___ a room.', answers: ['booked'] }] },
      { type: 'elegir', title: 'Roto', items: [{ text: 'I ___ here.', options: ['am', 'is'], answer: 'are' }] },
      { type: 'clasificar', groups: { '/t/': ['booked'], '/d/': ['stayed'] } },
    ],
    ...over,
  });
  const send = (cookie: string, url: string, content: object) => call('POST', url, cookie, { content: JSON.stringify(content) });

  it('keeps each time every exercise of an activity has been answered', async () => {
    const cookie = await register('pasadas@example.com');
    const { body: { id } } = await send(cookie, '/api/activities', file());
    const at = `/api/activities/${id}`;
    // The second one has a problem, so it is not one to be done.
    const [first, , last] = (await call('GET', at, cookie)).body.exercises;
    const check = async (one: { id: string }) =>
      assert.equal((await call('POST', `${at}/exercises/${one.id}/check`, cookie, { answers: [] })).status, 200);
    const passes = async () => (await db.query('SELECT count(*)::int AS n FROM activity_passes WHERE activity_id = $1', [id])).rows[0].n;
    await check(first);
    await check(first);
    assert.equal(await passes(), 0);
    await check(last);
    assert.equal(await passes(), 1);
    // Another one needs all of them again, whether or not it is started over.
    await check(last);
    assert.equal(await passes(), 1);
    await check(first);
    assert.equal(await passes(), 2);
    await call('DELETE', `${at}/marks`, cookie);
    assert.equal(await passes(), 2);
  });

  it('imports, does, changes and exports an activity', async () => {
    const cookie = await register('activities@example.com');
    const seen = await send(cookie, '/api/activities/read', file());
    assert.deepEqual(seen.body.exercises.map((one: { problem: string | null }) => !one.problem), [true, false, true]);
    assert.deepEqual((await call('GET', '/api/activities', cookie)).body, []);

    const { status, body: { id } } = await send(cookie, '/api/activities', file());
    assert.equal(status, 201);
    const at = `/api/activities/${id}`;
    const activity = (await call('GET', at, cookie)).body;
    const [first, broken, last] = activity.exercises;
    assert.equal(first.title, 'Llegar');
    assert.deepEqual(first.clips, ['I booked a room.']);
    // The order of the groups is the one of the file.
    assert.deepEqual(Object.keys(last.content.groups), ['/t/', '/d/']);

    assert.equal((await call('POST', `${at}/exercises/${broken.id}/check`, cookie, { answers: [] })).status, 400);
    assert.deepEqual((await call('POST', `${at}/exercises/${first.id}/check`, cookie, { answers: ['Booked'] })).body, { good: 1, total: 1, items: [{ ok: true, answer: 'booked' }] });
    const [listed] = (await call('GET', '/api/activities', cookie)).body;
    assert.deepEqual([listed.ready, listed.problems, listed.done, listed.good, listed.total], [2, 1, 1, 1, 1]);
    // The one with a problem is not done, so it takes no time.
    assert.equal(broken.seconds, 0);
    assert.ok(first.seconds > 0);
    assert.equal(listed.seconds, first.seconds + last.seconds);
    assert.equal((await call('GET', `${at}/exercises/${first.id}/audio/0`, cookie)).response.body, 'en:I booked a room.');
    assert.equal((await call('GET', `${at}/exercises/${first.id}/audio/1`, cookie)).status, 404);

    const say = async (query: string, text: string) =>
      (await app.inject({ method: 'POST', url: `${at}/exercises/${first.id}/voice${query}`, headers: { cookie, 'content-type': 'audio/wav' }, payload: Buffer.from(text) })).json();
    assert.deepEqual((await say('?item=0', 'I booked a room')).answer, ['booked']);
    assert.equal((await say('?clip=0', 'I booked a room')).repeated.score, 100);

    // Putting an exercise right; one still wrong is not kept.
    const right = { ...broken.content, items: [{ text: 'I ___ here.', options: ['am', 'is'], answer: 'am' }] };
    assert.equal((await call('PUT', `${at}/exercises/${broken.id}`, cookie, { ...right, items: [] })).status, 400);
    assert.equal((await call('POST', `${at}/try`, cookie, { ...right, items: [] })).body.problem, 'la lista «items» está vacía.');
    assert.equal((await call('PUT', `${at}/exercises/${broken.id}`, cookie, right)).body.exercises[1].problem, null);
    // Changing one that was done takes its mark away.
    const changed = await call('PUT', `${at}/exercises/${first.id}`, cookie, { ...first.content, title: 'Otro' });
    assert.equal(changed.body.exercises[0].mark, null);

    const order = [last.id, first.id, broken.id];
    assert.deepEqual((await call('PUT', `${at}/order`, cookie, { ids: order })).body.exercises.map((one: { id: string }) => one.id), order);
    for (const ids of [[last.id], [last.id, last.id, first.id], [last.id, first.id, 'x']]) assert.equal((await call('PUT', `${at}/order`, cookie, { ids })).status, 409);
    assert.equal((await send(cookie, `${at}/exercises`, { type: 'dictado', items: [{ text: 'Hello.' }] })).body.exercises.length, 4);
    assert.equal((await call('DELETE', `${at}/exercises/${last.id}`, cookie)).body.exercises.length, 3);
    const details = await call('PUT', at, cookie, { title: 'Nuevo', subtitle: '', description: 'Dos\nlíneas', level: 'B1', color: 'rosa' });
    assert.deepEqual([details.body.title, details.body.description, details.body.level], ['Nuevo', 'Dos\nlíneas', 'B1']);
    assert.equal((await call('PUT', at, cookie, { title: ' ', level: 'B1' })).status, 400);

    // What is exported can be imported again.
    const exported = (await call('GET', `${at}/export`, cookie)).body;
    assert.equal(exported.exercises[0].title, 'Otro');
    assert.equal((await send(cookie, '/api/activities', exported)).status, 201);

    assert.equal((await call('DELETE', at, cookie)).status, 204);
    assert.equal((await call('GET', at, cookie)).status, 404);
  });

  it('adds a copy of a ready-made activity, once', async () => {
    const cookie = await register('activities-ready@example.com');
    const ready = (await call('GET', '/api/activities/ready', cookie)).body;
    const { name, title, exercises } = ready[0];
    assert.equal(exercises.filter((one: { problem: string | null }) => one.problem).length, 0);
    const { status, body: { id } } = await call('POST', `/api/activities/ready/${name}`, cookie, {});
    assert.equal(status, 201);
    const added = (await call('GET', `/api/activities/${id}`, cookie)).body;
    assert.deepEqual([added.title, added.exercises.length], [title, exercises.length]);
    const mine = async () => (await call('GET', '/api/activities/ready', cookie)).body.filter((one: { added: boolean }) => one.added).length;
    assert.equal(await mine(), 1);
    // What comes from the market cannot be changed.
    assert.equal((await call('GET', `/api/activities/${id}`, cookie)).body.fromMarket, true);
    assert.equal((await call('PUT', `/api/activities/${id}`, cookie, { title: 'Otra', level: 'A1' })).status, 403);
    assert.equal((await call('POST', `/api/activities/ready/${name}`, cookie, {})).status, 409);
    assert.equal((await call('POST', '/api/activities/ready/ninguna', cookie, {})).status, 404);
    // Once deleted it can be added again.
    await call('DELETE', `/api/activities/${id}`, cookie);
    assert.equal(await mine(), 0);
  });

  it('keeps the activities of each person apart and refuses words that are not allowed', async () => {
    const cookie = await register('activities-own@example.com');
    const other = await register('activities-other@example.com');
    const { body: { id } } = await send(cookie, '/api/activities', file());
    const { exercises: [first] } = (await call('GET', `/api/activities/${id}`, cookie)).body;
    const at = `/api/activities/${id}`;
    for (const [method, url, body] of [
      ['GET', at], ['GET', `${at}/export`], ['DELETE', at], ['DELETE', `${at}/marks`], ['PUT', at, { title: 'x', level: 'A1' }],
      ['PUT', `${at}/order`, { ids: [] }], ['POST', `${at}/try`, {}], ['POST', `${at}/exercises`, { content: '[]' }],
      ['PUT', `${at}/exercises/${first.id}`, {}], ['DELETE', `${at}/exercises/${first.id}`],
      ['POST', `${at}/exercises/${first.id}/check`, { answers: [] }], ['GET', `${at}/exercises/${first.id}/audio/0`],
    ] as [Method, string, object?][]) assert.equal((await call(method, url, other, body)).status, 404, `${method} ${url}`);
    assert.equal((await call('GET', at)).status, 401);
    const bad = await send(cookie, '/api/activities', file({ description: 'Eres gilipollas' }));
    assert.equal(bad.status, 400);
    assert.match(bad.body.message, /apropiado/);
  });
});

describe('activities in the market', () => {
  it('are published, added by others who cannot change them, unpublished, reported and hidden', async () => {
    const author = await register('actividad-autora@example.com');
    const other = await register('actividad-otra@example.com');
    const [ready] = (await call('GET', '/api/activities/ready', author)).body;
    const fromReady = (await call('POST', `/api/activities/ready/${ready.name}`, author)).body.id;
    const file = (await app.inject({ url: `/api/activities/${fromReady}/export`, headers: { cookie: author } })).body;
    const id = (await call('POST', '/api/activities', author, { content: file })).body.id;
    const url = `/api/activities/${id}/market`;
    const market = async (who = other) => (await call('GET', '/api/market/activities', who)).body;

    // What came from the market is not published again, and publishing needs a nick.
    assert.equal((await call('PUT', `/api/activities/${fromReady}/market`, author)).status, 403);
    assert.equal((await call('PUT', url, author)).status, 400);
    await call('PATCH', '/api/me', author, { publicName: 'Autora de actividades' });
    assert.equal((await call('PUT', url, other)).status, 404);
    assert.deepEqual((await call('PUT', url, author)).body.listing, { published: true, removed: false, changed: false });

    const [shown] = await market();
    assert.deepEqual([shown.author, shown.own, shown.added], ['Autora de actividades', false, false]);
    assert.equal((await call('POST', `/api/market/activities/${shown.id}/copy`, author)).status, 400);
    const copy = (await call('POST', `/api/market/activities/${shown.id}/copy`, other)).body.id;
    assert.equal((await call('POST', `/api/market/activities/${shown.id}/copy`, other)).status, 409);
    assert.equal((await market())[0].added, true);
    assert.equal((await call('GET', `/api/activities/${copy}`, other)).body.fromMarket, true);
    assert.equal((await call('GET', '/api/activities', other)).body[0].copied, true);
    assert.equal((await call('PUT', `/api/activities/${copy}`, other, { title: 'Mía', level: 'A1' })).status, 403);
    assert.equal((await call('GET', `/api/activities/${copy}/export`, other)).status, 403);
    assert.equal((await call('PUT', `/api/activities/${copy}/market`, other)).status, 403);

    // A change is not seen until it is published.
    await call('PUT', `/api/activities/${id}`, author, { title: 'Otro nombre', level: 'A2' });
    assert.equal((await call('GET', `/api/activities/${id}`, author)).body.listing.changed, true);
    assert.notEqual((await market())[0].title, 'Otro nombre');
    await call('PUT', url, author);
    assert.equal((await market())[0].title, 'Otro nombre');

    assert.equal((await call('DELETE', url, author)).body.listing.published, false);
    assert.equal((await market()).length, 0);
    assert.equal((await call('GET', `/api/activities/${copy}`, other)).status, 200);
    await call('PUT', url, author);
    assert.equal((await call('POST', `/api/market/activities/${shown.id}/report`, other, { reason: 'No va' })).status, 204);
    await call('DELETE', `/api/activities/${id}`, author);
    // The copy stays when the original goes away, and still cannot be changed.
    assert.equal((await call('GET', `/api/activities/${copy}`, other)).body.fromMarket, true);
  });
});

describe('situations people make', () => {
  it('are lists that go with the situations, also once published and added by others', async () => {
    const author = await register('situacion-autora@example.com');
    const other = await register('situacion-otra@example.com');
    const { bookId } = (await call('POST', '/api/books', author, {
      title: 'En el gimnasio', level: 'medio', baseLanguage: 'es', situation: true, draft: true,
      entries: [{ text: { es: '¿Está libre?', en: 'Is this free?' } }],
    })).body;
    await call('POST', `/api/books/${bookId}/close`, author, { level: 'medio' });
    assert.equal((await call('GET', `/api/books/${bookId}`, author)).body.asSituation, true);
    await call('PATCH', '/api/me', author, { publicName: 'Autora de situaciones' });
    // Whatever is asked, a situation is published as one.
    const published = await call('PUT', `/api/books/${bookId}/market`, author, { title: 'En el gimnasio', description: 'Para el gimnasio', kind: 'personalizado' });
    assert.equal(published.body.listing.kind, 'situacion');
    const [shown] = (await call('GET', '/api/market?kind=situacion&q=gimnasio', other)).body.books;
    const copy = (await call('POST', `/api/market/${shown.id}/copy`, other)).body.bookId;
    assert.equal((await call('GET', `/api/books/${copy}`, other)).body.asSituation, true);
    assert.equal((await call('POST', '/api/courses', other, { title: 'Gimnasio', language: 'en', bookIds: [copy] })).status, 201);
  });
});

describe('what each person can create', () => {
  const general = { lists: 2, situations: 2, activities: 2, courses: 2 };
  const own = { lists: null, situations: null, activities: null, courses: null };
  let boss: string;
  before(async () => {
    await db.query(`DELETE FROM settings WHERE name LIKE 'limit-%'`);
    await db.query("DELETE FROM users WHERE email = 'market-admin@example.com'");
    boss = await register('market-admin@example.com');
  });
  after(async () => {
    await db.query(`INSERT INTO settings (name, value) VALUES ('limit-lists', '1000'), ('limit-situations', '1000'), ('limit-activities', '200'), ('limit-courses', '50')
      ON CONFLICT (name) DO UPDATE SET value = excluded.value`);
  });

  const list = (cookie: string, situation = false) =>
    call('POST', '/api/books', cookie, { title: 'Lista', baseLanguage: 'es', draft: true, situation });
  const content = JSON.stringify({ title: 'A', level: 'a1', language: 'en', exercises: [
    { type: 'huecos', title: 'Uno', instruction: 'Completa', sentences: [{ text: 'I ___ here.', answers: ['am'] }] },
  ] });
  const activity = (cookie: string) => call('POST', '/api/activities', cookie, { content });
  const course = (cookie: string) => call('POST', '/api/courses', cookie, { title: 'Inglés', language: 'en' });
  const makers = { lists: (c: string) => list(c), situations: (c: string) => list(c, true), activities: activity, courses: course };

  it('is two of each until the superadministrator says otherwise, each counted apart', async () => {
    const cookie = await register('cupo@example.com');
    for (const [kind, make] of Object.entries(makers)) {
      assert.equal((await make(cookie)).status, 201, kind);
      assert.equal((await make(cookie)).status, 201, kind);
      const full = await make(cookie);
      assert.equal(full.status, 403, kind);
      assert.match(full.body.message, /máximo de 2 .*borra antes/);
    }
    assert.deepEqual((await call('GET', '/api/quotas', cookie)).body, {
      lists: { used: 2, max: 2 }, situations: { used: 2, max: 2 }, activities: { used: 2, max: 2 }, courses: { used: 2, max: 2 },
    });
    const [first] = (await call('GET', '/api/courses', cookie)).body;
    await call('DELETE', `/api/courses/${first.id}`, cookie);
    assert.equal((await course(cookie)).status, 201);
  });

  it('holds when many requests arrive at once', async () => {
    const cookie = await register('cupo-a-la-vez@example.com');
    for (const [kind, make] of Object.entries(makers)) {
      const answers = await Promise.all(Array.from({ length: 8 }, () => make(cookie)));
      assert.equal(answers.filter((one) => one.status === 201).length, 2, kind);
    }
  });

  it('can be changed for everybody and for one account, only by the superadministrator', async () => {
    const cookie = await register('cupo-propio@example.com');
    const other = await register('cupo-general@example.com');
    const { id } = (await call('GET', '/api/admin/users?q=cupo-propio@', boss)).body.users[0];
    assert.equal((await call('PUT', `/api/admin/users/${id}/quotas`, cookie, { ...own, lists: 100 })).status, 404);
    assert.equal((await call('PUT', `/api/admin/users/${id}/quotas`, boss, { ...own, lists: -1 })).status, 400);
    assert.equal((await call('PUT', `/api/admin/users/${id}/quotas`, boss, { ...own, lists: 3, courses: 0 })).status, 204);
    for (let i = 0; i < 3; i++) assert.equal((await list(cookie)).status, 201);
    assert.equal((await list(cookie)).status, 403);
    assert.match((await course(cookie)).body.message, /no puede crear aprendizajes/);
    assert.equal((await list(other)).status, 201);
    assert.equal((await list(other)).status, 201);
    assert.equal((await list(other)).status, 403);

    assert.equal((await call('PUT', '/api/admin/settings', boss, { maxBooks: 50, quotas: { ...general, lists: 5 } })).status, 204);
    assert.equal((await list(other)).status, 201);
    // Who has a number of their own keeps it.
    assert.equal((await list(cookie)).status, 403);
    const found = (await call('GET', '/api/admin/users?q=cupo-propio@', boss)).body;
    assert.deepEqual([found.users[0].quotas, found.general.lists], [{ ...own, lists: 3, courses: 0 }, 5]);
    // Lowering it takes nothing away.
    assert.equal((await call('PUT', `/api/admin/users/${id}/quotas`, boss, { ...own, lists: 1 })).status, 204);
    assert.equal((await call('GET', '/api/books', cookie)).body.length, 3);
    assert.deepEqual((await call('GET', '/api/quotas', cookie)).body.lists, { used: 3, max: 1 });
    await call('PUT', '/api/admin/settings', boss, { maxBooks: 50, quotas: general });
  });

  it('does not count what is added from the market', async () => {
    const cookie = await register('cupo-market@example.com');
    for (let i = 0; i < 2; i++) assert.equal((await activity(cookie)).status, 201);
    const [ready] = (await call('GET', '/api/activities/ready', cookie)).body;
    if (ready) assert.equal((await call('POST', `/api/activities/ready/${ready.name}`, cookie)).status, 201);
    assert.deepEqual((await call('GET', '/api/quotas', cookie)).body.activities, { used: 2, max: 2 });
  });
});

// Only while the app is in development: see src/dev-notices.ts.
describe('notices to development', () => {
  const send = (cookie: string | undefined, body: object) => call('POST', '/api/dev-notices', cookie, body);
  const notice = { kind: 'bug', description: 'El botón no hace nada' };

  it('keeps what a signed-in person sends and shows it only to administrators', async () => {
    assert.equal((await send(undefined, notice)).status, 401);
    const cookie = await register('avisos@example.com');
    assert.equal((await send(cookie, { ...notice, kind: 'otra' })).status, 400);
    assert.equal((await send(cookie, { kind: 'bug' })).status, 400);
    assert.equal((await send(cookie, { ...notice, description: '   a    ' })).status, 400);
    assert.equal((await send(cookie, { ...notice, description: 'a'.repeat(2001) })).status, 400);
    assert.equal((await send(cookie, { kind: 'addition', description: '  Más   temas\nde viajes ', page: '/libros?ver=algo' })).status, 201);
    assert.equal((await call('GET', '/api/admin/dev-notices', cookie)).status, 404);

    await db.query('UPDATE users SET admin = true WHERE email = $1', ['avisos@example.com']);
    const { notices, more } = (await call('GET', '/api/admin/dev-notices', cookie)).body;
    assert.equal(more, false);
    assert.deepEqual(
      notices.map(({ kind, description, page, email }: Record<string, string>) => ({ kind, description, page, email })),
      [{ kind: 'addition', description: 'Más temas\nde viajes', page: '/libros', email: 'avisos@example.com' }],
    );
    // Later tests count the administrators.
    await db.query('DELETE FROM users WHERE email = $1', ['avisos@example.com']);
  });

  it('does not let one person send them without end', async () => {
    const cookie = await register('avisos-muchos@example.com');
    for (let i = 0; i < 10; i++) assert.equal((await send(cookie, notice)).status, 201);
    assert.equal((await send(cookie, notice)).status, 429);
  });
});

describe('study time', () => {
  it('is added up by day and told with what else is known of it', async () => {
    const cookie = await register('tiempo@example.com');
    const other = await register('tiempo-otra@example.com');
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Hola.']))).body;
    const day = new Date().toISOString().slice(0, 10);
    const send = (entries: object[], as = cookie) => call('POST', '/api/study-time', as, { day, entries });
    const first = await send([{ kind: 'escuchar', item: bookId, seconds: 30 }]);
    assert.equal(first.status, 204);
    await send([{ kind: 'escuchar', item: bookId, seconds: 45 }, { kind: 'gramatica', item: '', seconds: 60 }]);
    assert.equal((await send([{ kind: 'dormir', item: '', seconds: 5 }])).status, 400);
    assert.equal((await send([{ kind: 'gramatica', item: '', seconds: 4000 }])).status, 400);
    assert.equal((await call('POST', '/api/study-time', cookie, { day: '2001-01-01', entries: [] })).status, 400);

    const read = async (as: string, query = '') =>
      (await call('GET', `/api/study-time?from=${day}&to=${day}&zone=Europe/Madrid${query}`, as)).body;
    const mine = await read(cookie);
    assert.equal(mine.days.at(-1).seconds, 135);
    assert.deepEqual(
      mine.entries.map((entry: { kind: string; seconds: number; title: string | null }) => [entry.kind, entry.seconds, entry.title]),
      [['escuchar', 75, 'El día a día'], ['gramatica', 60, null]],
    );
    assert.deepEqual(mine.languages, ['en']);
    assert.deepEqual((await read(cookie, '&lang=fr')).entries, []);
    // Removing an aprendizaje removes its time too.
    const { rows } = await db.query(
      `INSERT INTO learnings (user_id, base_language, target_language) SELECT id, 'es', 'fr' FROM users WHERE email = 'tiempo@example.com' RETURNING id, user_id`,
    );
    await db.query(`INSERT INTO study_time (user_id, day, lang, kind, seconds) VALUES ($1, $2, 'fr', 'gramatica', 9)`, [rows[0].user_id, day]);
    assert.equal((await read(cookie, '&lang=fr')).entries.length, 1);
    assert.equal((await call('DELETE', `/api/learnings/${rows[0].id}`, cookie)).status, 204);
    assert.deepEqual((await read(cookie, '&lang=fr')).entries, []);
    assert.equal((await read(cookie)).entries.length, 2);
    // Nobody else's time or titles.
    await send([{ kind: 'escuchar', item: bookId, seconds: 5 }], other);
    assert.equal((await read(other)).entries[0].title, null);
    assert.equal((await call('GET', `/api/study-time?from=${day}&to=${day}&zone=Nowhere/No`, cookie)).status, 400);
    assert.equal((await call('GET', `/api/study-time?from=${day}&to=${day}`)).status, 401);
  });
});

describe('groups', () => {
  it('are invited to by email, share without publishing and take away what leaves', async () => {
    const ana = await register('grupo-ana@example.com');
    const bea = await register('grupo-bea@example.com');
    const eva = await register('grupo-eva@example.com');
    assert.equal((await call('POST', '/api/groups', ana, { name: 'Viajar', language: 'en' })).status, 400, 'a nick first');
    for (const [cookie, publicName] of [[ana, 'Ana grupo'], [eva, 'Eva grupo']] as const) {
      assert.equal((await call('PATCH', '/api/me', cookie, { publicName })).status, 200);
    }
    const idOf = async (cookie: string) => (await call('GET', '/api/me', cookie)).body.id as string;

    assert.equal((await call('POST', '/api/groups', ana, { name: 'Clase', language: 'en', kind: 'otro' })).status, 400);
    const made = await call('POST', '/api/groups', ana, { name: 'Viajar', language: 'en' });
    assert.equal(made.status, 201);
    const at = `/api/groups/${made.body.id}`;
    // Who is not in it is not told it exists.
    assert.equal((await call('GET', at, bea)).status, 404);
    assert.equal((await call('POST', `${at}/invites`, bea, { email: 'grupo-eva@example.com' })).status, 404);

    const before = mails.length;
    assert.equal((await call('POST', `${at}/invites`, ana, { email: ' Grupo-Bea@example.com ' })).status, 204);
    assert.deepEqual(mails.slice(before).map((mail) => mail.to), ['grupo-bea@example.com']);
    // An email without an account is answered the same, and gets nothing.
    assert.equal((await call('POST', `${at}/invites`, ana, { email: 'nadie@example.com' })).status, 204);
    assert.equal(mails.length, before + 1);
    assert.equal((await call('POST', `${at}/invites`, ana, { email: 'nadie@example.com' })).status, 409);
    assert.equal((await call('GET', '/api/groups', bea)).body.invites[0].from, 'Ana grupo');
    // Not in until accepting, and nobody answers for another.
    assert.equal((await call('GET', at, bea)).status, 404);
    assert.equal((await call('POST', `${at}/accept`, eva)).status, 404);
    assert.equal((await call('POST', `${at}/accept`, bea)).status, 400, 'a nick first');
    await call('PATCH', '/api/me', bea, { publicName: 'Bea grupo' });
    assert.equal((await call('POST', `${at}/accept`, bea)).status, 204);
    assert.equal((await call('POST', `${at}/invites`, bea, { email: 'grupo-eva@example.com' })).status, 403);
    assert.deepEqual((await call('GET', at, bea)).body.invited, []);

    const { bookId } = (await call('POST', '/api/books', ana, newBook(['Una maleta.']))).body;
    const draft = (await call('POST', '/api/books', ana, { ...newBook(['Borrador.']), draft: true })).body.bookId;
    assert.equal((await call('GET', `/api/books/${bookId}`, bea)).status, 404);
    // Only one's own, and finished.
    assert.equal((await call('POST', `${at}/items`, bea, { bookId })).status, 404);
    assert.equal((await call('POST', `${at}/items`, ana, { bookId: draft })).status, 404);
    assert.equal((await call('POST', `${at}/items`, ana, { bookId })).status, 204);
    assert.equal((await call('POST', `${at}/items`, ana, { bookId })).status, 409);

    // Only its owner decides which languages it has.
    assert.equal((await call('POST', `/api/books/${bookId}/languages`, bea, { lang: 'fr' })).status, 403);
    assert.deepEqual(Object.keys((await call('GET', `/api/books/${bookId}`, ana)).body.languages).includes('fr'), false);

    // Bea can practise it, with marks and favourites of her own, and not change, export or share it on.
    const seen = (await call('GET', `/api/books/${bookId}`, bea)).body;
    assert.deepEqual([seen.shared, seen.copied, seen.author, seen.published], [true, true, 'Ana grupo', false]);
    const phrases = (await call('GET', `/api/books/${bookId}/phrases`, bea)).body.phrases;
    assert.equal(phrases.length, 1);
    assert.equal((await call('PUT', `/api/favorites/phrases/${phrases[0].phraseId}`, bea)).status, 204);
    assert.equal((await call('GET', '/api/notebook', bea)).body.favorites, 1);
    assert.equal((await call('GET', '/api/favorites', bea)).body.phrases.length, 1);
    assert.equal((await call('POST', '/api/runs', bea, { bookId, page: 1 })).status, 201);
    assert.equal((await call('POST', '/api/listens', bea, { bookId, page: 1 })).status, 204);
    assert.equal((await call('GET', `/api/books/${bookId}/export`, bea)).status, 403);
    assert.equal((await call('DELETE', `/api/books/${bookId}`, bea)).status, 404);
    assert.equal((await call('POST', `/api/books/${bookId}/phrases`, bea, { phrases: ['Otra.'] })).status, 404);
    assert.equal((await call('GET', '/api/books', bea)).body.length, 0);
    assert.equal((await call('GET', `/api/books/${bookId}`, eva)).status, 404);
    assert.equal((await call('GET', `/api/books/${draft}`, bea)).status, 404);

    const activity = (await call('POST', '/api/activities', bea, {
      content: JSON.stringify({
        formatVersion: 1, kind: 'actividad', title: 'Huecos', level: 'A1', language: 'en',
        exercises: [{ type: 'huecos', title: 'Uno', items: [{ text: 'I ___ here.', answers: ['am'] }] }],
      }),
    })).body.id;
    // A group is for one language: nothing of another one is offered or taken.
    const french = (await call('POST', '/api/activities', bea, {
      content: JSON.stringify({
        formatVersion: 1, kind: 'actividad', title: 'Trous', level: 'A1', language: 'fr',
        exercises: [{ type: 'huecos', title: 'Un', items: [{ text: 'Je ___ ici.', answers: ['suis'] }] }],
      }),
    })).body.id;
    const offered = (await call('GET', `${at}/available`, bea)).body;
    assert.deepEqual(offered.map((one: { activityId: string }) => one.activityId), [activity]);
    assert.ok(offered[0].exercises > 0 && offered[0].seconds > 0);
    assert.equal((await call('POST', `${at}/items`, bea, { activityId: french })).status, 400);
    assert.equal((await call('POST', `${at}/items`, bea, { activityId: activity })).status, 204);
    const shared = (await call('GET', `/api/activities/${activity}`, ana)).body;
    assert.deepEqual([shared.sharedBy, shared.fromMarket, shared.downloadable], ['Bea grupo', true, false]);
    const exercise = `/api/activities/${activity}/exercises/${shared.exercises[0].id}`;
    assert.equal((await call('POST', `${exercise}/check`, ana, { answers: ['am'] })).body.good, 1);
    // Each one sees their own marks.
    assert.equal((await call('GET', `/api/activities/${activity}`, bea)).body.exercises[0].mark, null);
    assert.equal((await call('DELETE', `/api/activities/${activity}`, ana)).status, 404);
    assert.equal((await call('GET', `/api/activities/${activity}/export`, ana)).status, 404);
    assert.equal((await call('GET', `/api/activities/${activity}`, eva)).status, 404);

    // What a blocked account shared stops being usable by the others.
    const block = (blocked: boolean) => db.query(`UPDATE users SET blocked_at = ${blocked ? 'now()' : 'NULL'} WHERE email = 'grupo-ana@example.com'`);
    await block(true);
    assert.equal((await call('GET', `/api/books/${bookId}`, bea)).status, 404);
    const { items: left } = (await call('GET', at, bea)).body;
    assert.equal(left.length, 1);
    assert.ok(left[0].seconds > 0);
    assert.equal((await call('GET', '/api/groups', bea)).body.groups[0].items, 1);
    assert.equal((await call('GET', `/api/books/${bookId}`, ana)).status, 200);
    await block(false);
    assert.equal((await call('GET', `/api/books/${bookId}`, bea)).status, 200);

    // Each one is told what has changed since they looked, and not of what they did themselves.
    const news = async (cookie: string) => (await call('GET', '/api/groups/news', cookie)).body;
    assert.deepEqual((await news(ana)).groups.map((group: { name: string }) => group.name), ['Viajar']);
    // Bea has shared since, but had not looked at what Ana shared: that is still news to Bea.
    assert.equal((await news(bea)).groups.length, 1);
    assert.equal((await call('GET', '/api/groups', ana)).body.groups[0].changes, true);
    const fresh = (await call('GET', at, ana)).body;
    assert.deepEqual(fresh.items.map((item: { isNew: boolean }) => item.isNew), [true, false]);
    const until = { until: fresh.changedAt as string };
    assert.equal((await call('POST', `${at}/seen`, eva, until)).status, 404);
    assert.equal((await call('POST', `${at}/seen`, ana, { until: 'ayer' })).status, 400);
    // What changes after the page was read is still to be seen, also after changing something oneself.
    await db.query('UPDATE groups SET changed_at = clock_timestamp() WHERE id = $1', [made.body.id]);
    assert.equal((await call('POST', `${at}/seen`, ana, until)).status, 204);
    assert.equal((await news(ana)).groups.length, 1);
    // In the group's language: a Spanish list can only be shared once translated, which happens behind.
    const { bookId: extra } = (await call('POST', '/api/books', ana, { ...newBook(['Something else.']), baseLanguage: 'en' })).body;
    assert.equal((await call('POST', `${at}/items`, ana, { bookId: extra })).status, 204);
    assert.equal((await news(ana)).groups.length, 1);
    const latest = (await call('GET', at, ana)).body.changedAt;
    assert.equal((await call('POST', `${at}/seen`, ana, { until: latest })).status, 204);
    assert.equal((await news(ana)).groups.length, 0);
    // Deleting what is shared is also a change for the others.
    assert.equal((await call('POST', `${at}/seen`, bea, { until: latest })).status, 204);
    assert.equal((await news(bea)).groups.length, 0);
    assert.equal((await call('DELETE', `/api/books/${extra}`, ana)).status, 204);
    assert.equal((await news(bea)).groups.length, 1);
    assert.equal((await call('POST', `${at}/seen`, ana, { until: (await call('GET', at, ana)).body.changedAt })).status, 204);
    assert.equal((await news(ana)).groups.length, 0);
    assert.equal((await call('GET', at, ana)).body.items[0].isNew, false);

    // Whoever made the group can take anything out; another person only their own.
    const items = (await call('GET', at, bea)).body.items;
    const list = items.find((item: { bookId: string | null }) => item.bookId === bookId);
    assert.equal(list.removable, false);
    assert.equal((await call('DELETE', `${at}/items/${list.id}`, bea)).status, 404);

    // Leaving takes away what one put in, and what one could use.
    assert.equal((await call('DELETE', `${at}/members/${await idOf(ana)}`, ana)).status, 400);
    assert.equal((await call('DELETE', `${at}/members/${await idOf(ana)}`, bea)).status, 403);
    assert.equal((await call('DELETE', `${at}/members/${await idOf(bea)}`, bea)).status, 204);
    assert.equal((await call('GET', `/api/books/${bookId}`, bea)).status, 404);
    assert.equal((await call('GET', `/api/books/${bookId}/phrases`, bea)).status, 404);
    assert.equal((await call('GET', '/api/notebook', bea)).body.favorites, 0);
    assert.deepEqual((await call('GET', '/api/favorites', bea)).body.phrases, []);
    assert.equal((await call('GET', `/api/activities/${activity}`, ana)).status, 404);
    assert.equal((await call('GET', `/api/activities/${activity}`, bea)).status, 200);
    assert.deepEqual((await call('GET', at, ana)).body.items.map((item: { bookId: string }) => item.bookId), [bookId]);

    assert.equal((await call('GET', '/api/groups', ana)).body.groups[0].changes, true, 'somebody left');
    assert.equal((await call('DELETE', at, ana)).status, 204);
    assert.deepEqual((await call('GET', '/api/groups', ana)).body, { groups: [], invites: [] });
    assert.equal((await call('GET', '/api/groups')).status, 401);
  });
});

describe('teaching and ranking groups', () => {
  interface Told {
    name: string;
    me: boolean;
    week: { points: number; seconds: number };
    all: { points: number; seconds: number };
    lastDay?: string;
    items?: { percent: number; done: number; total: number; score: number | null }[];
  }
  const today = new Date().toISOString().slice(0, 10);

  async function classOf(kind: string, tag: string) {
    const [owner, one, two] = await Promise.all(['jefa', 'uno', 'dos'].map((who) => register(`${tag}-${who}@example.com`)));
    for (const [cookie, publicName] of [[owner, `Jefa ${tag}`], [one, `Uno ${tag}`], [two, `Dos ${tag}`]] as const)
      assert.equal((await call('PATCH', '/api/me', cookie, { publicName })).status, 200);
    const made = await call('POST', '/api/groups', owner, { name: 'Clase', language: 'en', kind });
    assert.equal(made.status, 201);
    const group = made.body.id as string;
    const before = mails.length;
    for (const who of ['uno', 'dos']) await call('POST', `/api/groups/${group}/invites`, owner, { email: `${tag}-${who}@example.com` });
    await mailsArrive(() => mails.length >= before + 2);
    const sent = mails.splice(before);
    for (const cookie of [one, two]) assert.equal((await call('POST', `/api/groups/${group}/accept`, cookie)).status, 204);
    // Three phrases in pages of two, and an activity of one exercise.
    const bookId = (await call('POST', '/api/books', owner, newBook(['Uno', 'Dos', 'Tres'], 10))).body.bookId as string;
    await db.query('UPDATE books SET phrases_per_page = 2 WHERE id = $1', [bookId]);
    await db.query(
      `INSERT INTO phrase_texts (phrase_id, lang, content) SELECT id, 'en', 'x' || position FROM phrases WHERE book_id = $1
       ON CONFLICT DO NOTHING`, [bookId]);
    await db.query('UPDATE books SET closed = true WHERE id = $1', [bookId]);
    const shared = await call('POST', `/api/groups/${group}/items`, owner, { bookId });
    assert.equal(shared.status, 204, shared.body?.message);
    const listen = async (cookie: string, page: number) =>
      db.query(
        `INSERT INTO page_listens (user_id, book_id, page, signature, speak, learn) VALUES ($1, $2, $3, '', 'es', 'en')`,
        [(await call('GET', '/api/me', cookie)).body.id, bookId, page],
      );
    const studied = async (cookie: string, seconds: number) =>
      assert.equal((await call('POST', '/api/study-time', cookie, { day: today, entries: [{ kind: 'escuchar', item: bookId, seconds }] })).status, 204);
    const told = async (cookie: string) => (await call('GET', `/api/groups/${group}/progress?day=${today}`, cookie));
    return { owner, one, two, group, bookId, sent, listen, studied, told };
  }

  it('tells whoever teaches how each one is doing, and each one only their own', async () => {
    const { owner, one, two, group, sent, listen, studied, told } = await classOf('teaching', 'clase');
    assert.match(sent[0]!.text, /Quien enseña verá tu progreso/);
    await listen(one, 1);
    await studied(one, 120);
    const seen = (await told(owner)).body;
    assert.equal(seen.mine, true);
    assert.deepEqual(seen.people.map((person: Told) => person.name), ['Uno clase', 'Dos clase']);
    const [first, second] = seen.people as Told[];
    assert.deepEqual(first!.items!.map(({ percent, done, total }) => [percent, done, total]), [[50, 1, 2]]);
    assert.deepEqual([first!.week, first!.all, first!.lastDay], [{ points: 2, seconds: 120 }, { points: 2, seconds: 120 }, today]);
    assert.deepEqual([second!.items![0]!.percent, second!.all.points, second!.lastDay], [0, 0, null]);
    assert.deepEqual((await told(one)).body.people.map((person: Told) => person.name), ['Uno clase']);
    assert.deepEqual((await told(two)).body.people.map((person: Told) => person.name), ['Dos clase']);
    // Who leaves is no longer told about.
    const id = (await call('GET', '/api/me', two)).body.id;
    assert.equal((await call('DELETE', `/api/groups/${group}/members/${id}`, two)).status, 204);
    assert.equal((await told(two)).status, 404);
    assert.equal((await told(owner)).body.people.length, 1);
  });

  it('ranks everybody for everybody, with what is done in the group since they joined', async () => {
    const { owner, one, two, group, bookId, sent, listen, studied, told } = await classOf('ranking', 'liga');
    assert.match(sent[0]!.text, /El grupo verá tu puesto/);
    await listen(one, 1);
    await listen(one, 2);
    await studied(two, 60);
    // Done before joining, or in something that is not shared, gives nothing.
    await listen(two, 1);
    await db.query("UPDATE page_listens SET listened_at = now() - interval '30 days' WHERE user_id = $1", [(await call('GET', '/api/me', two)).body.id]);
    const other = (await call('POST', '/api/books', two, newBook(['Cuatro']))).body.bookId;
    await call('POST', '/api/study-time', two, { day: today, entries: [{ kind: 'escuchar', item: other, seconds: 900 }] });
    for (const cookie of [owner, one, two]) {
      const people = (await told(cookie)).body.people as Told[];
      assert.deepEqual(people.map(({ name, all }) => [name, all.points, all.seconds]), [['Jefa liga', 0, 0], ['Uno liga', 3, 0], ['Dos liga', 0, 60]]);
      assert.equal(people.filter((person) => person.me).length, 1);
      assert.ok(people.every((person) => !('items' in person) && !('lastDay' in person)));
    }
    // A blocked account is not shown to the others, and what is taken out stops counting.
    await db.query('UPDATE users SET blocked_at = now() WHERE email = $1', ['liga-dos@example.com']);
    assert.equal((await told(one)).body.people.length, 2);
    const item = (await call('GET', `/api/groups/${group}`, owner)).body.items.find((shared: { bookId: string }) => shared.bookId === bookId).id;
    assert.equal((await call('DELETE', `/api/groups/${group}/items/${item}`, owner)).status, 204);
    assert.ok((await told(one)).body.people.every((person: Told) => person.all.points === 0 && person.all.seconds === 0));
    assert.equal((await told(await register('liga-fuera@example.com'))).status, 404);
  });

  it('tells nothing in a normal group', async () => {
    const { owner, told } = await classOf('normal', 'normal-sin');
    assert.equal((await told(owner)).status, 404);
  });
});

/** A date some days from today, as the app is told it. */
const dayFrom = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

/** A list with two phrases whose English is known, and what is needed to practise it aloud. */
async function practiceSetup(email: string) {
  const cookie = await register(email);
  const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Uno', 'Dos']))).body;
  await translated(cookie, bookId, 'en');
  await call('PATCH', `/api/books/${bookId}/phrases/p0001`, cookie, { lang: 'en', text: 'What time is it?' });
  await call('PATCH', `/api/books/${bookId}/phrases/p0002`, cookie, { lang: 'en', text: 'I am hungry.' });
  const phrases = (await call('GET', `/api/books/${bookId}/phrases`, cookie)).body.phrases as { phraseId: string }[];
  const userId = (await call('GET', '/api/me', cookie)).body.id as string;
  const start = async () => (await call('POST', '/api/runs', cookie, { bookId, page: 1 })).body.runId as string;
  const say = async (runId: string, code: string, heard: string) => {
    const response = await app.inject({
      method: 'POST', url: `/api/runs/${runId}/voice/${code}`, headers: { cookie, 'content-type': 'audio/wav' }, payload: Buffer.from(heard),
    });
    return { status: response.statusCode, ...response.json() };
  };
  const finish = async (runId: string, pauses = 0) => (await call('POST', `/api/runs/${runId}/finish`, cookie, { pauses })).body;
  return { cookie, userId, bookId: bookId as string, ids: phrases.map((phrase) => phrase.phraseId), start, say, finish };
}

describe('when things come back to be reviewed', () => {
  /** Lets days go by for what is kept in a table. */
  const goBy = (table: string, where: string, value: string, days: number) =>
    db.query(`UPDATE ${table} SET due = due - $2::int, graded = graded - $2::int WHERE ${where} = $1`, [value, days]);
  const kept = async (table: string, where: string, value: string) =>
    Object.values((await db.query(`SELECT step, due::text FROM ${table} WHERE ${where} = $1`, [value])).rows[0]);

  it('takes longer each time a phrase is right, only when it is due, and starts over when it fails', async () => {
    const { cookie, userId, ids } = await practiceSetup('repaso-frases@example.com');
    const grade = (value: string) => call('POST', '/api/self-grade', cookie, { phraseId: ids[0], grade: value, day: dayFrom(0) });
    const now = () => kept('phrase_reviews', 'user_id', userId);
    const later = (days: number) => goBy('phrase_reviews', 'user_id', userId, days);

    await grade('bien');
    assert.deepEqual(await now(), [0, dayFrom(1)]);
    await later(1);
    await grade('bien');
    assert.deepEqual(await now(), [1, dayFrom(3)]);
    await grade('repetir'); // only the first answer of the day counts
    assert.deepEqual(await now(), [1, dayFrom(3)]);
    await later(1);
    await grade('bien'); // before it is due
    assert.deepEqual(await now(), [1, dayFrom(2)]);
    await later(2);
    await grade('bien');
    assert.deepEqual(await now(), [2, dayFrom(7)]);
    await later(7);
    await grade('casi');
    assert.deepEqual(await now(), [2, dayFrom(1)]);
    await later(1);
    await grade('repetir');
    assert.deepEqual(await now(), [0, dayFrom(1)]);
  });

  it('does the same with the words of the vocabulary, each person with their own', async () => {
    const cookie = await register('repaso-palabras@example.com');
    await call('POST', '/api/words', cookie, { word: 'thanks', lang: 'en', meaning: 'gracias' });
    const id = String((await call('GET', '/api/words', cookie)).body[0].id);
    const review = (knew: boolean, who = cookie) => call('POST', `/api/words/${id}/review`, who, { knew, day: dayFrom(0) });
    const now = () => kept('words', 'id', id);
    const later = (days: number) => goBy('words', 'id', id, days);

    assert.equal((await review(true, await register('repaso-ajeno@example.com'))).status, 404);
    await review(true);
    assert.deepEqual(await now(), [0, dayFrom(1)]);
    await later(1);
    await review(true);
    assert.deepEqual(await now(), [1, dayFrom(3)]);
    await review(false); // only the first answer of the day counts
    assert.deepEqual(await now(), [1, dayFrom(3)]);
    await later(1);
    await review(true);
    assert.deepEqual(await now(), [1, dayFrom(2)]);
    await later(2);
    await review(true);
    assert.deepEqual(await now(), [2, dayFrom(7)]);
    await later(7);
    await review(false);
    assert.deepEqual(await now(), [0, dayFrom(1)]);
  });

  it('does the same with the expressions of an aprendizaje', async () => {
    const cookie = await register('repaso-expresiones@example.com');
    const course = (await call('POST', '/api/courses', cookie, { title: 'Expresiones', language: 'en' })).body.id as string;
    const [{ key }] = (await call('GET', '/api/grammar/expressions?lang=en', cookie)).body;
    await call('PATCH', `/api/courses/${course}`, cookie, { items: [key] });
    const answer = () => call('POST', `/api/courses/${course}/study`, cookie, { item: key, knew: true, day: dayFrom(0) });
    const learning = (await db.query('SELECT learning_id FROM courses WHERE id = $1', [course])).rows[0].learning_id as string;
    await answer();
    assert.deepEqual(await kept('item_reviews', 'learning_id', learning), [0, dayFrom(1)]);
    await goBy('item_reviews', 'learning_id', learning, 1);
    await answer();
    assert.deepEqual(await kept('item_reviews', 'learning_id', learning), [1, dayFrom(3)]);
  });

  it('gives only the failed ones or only the favourites when asked', async () => {
    const { cookie, ids } = await practiceSetup('repaso-filtro@example.com');
    await call('POST', '/api/self-grade', cookie, { phraseId: ids[0], grade: 'repetir', day: dayFrom(-1) });
    await call('PUT', `/api/favorites/phrases/${ids[1]}`, cookie);
    const review = async (only: string) =>
      (await call('GET', `/api/review?day=${dayFrom(0)}${only}`, cookie)).body.map((p: { phraseId: string }) => p.phraseId);
    assert.deepEqual(await review(''), ids);
    assert.deepEqual(await review('&only=failed'), [ids[0]]);
    assert.deepEqual(await review('&only=favorites'), [ids[1]]);
  });
});

describe('rules of practising aloud', () => {
  it('accepts another way of saying it, and goes on without the translator', async () => {
    const { start, say } = await practiceSetup('otra-forma@example.com');
    const run = await start();
    translating.say = 'Dos';
    const other = await say(run, 'p0002', 'starving');
    translating.say = null;
    assert.deepEqual([other.score, other.alternative, other.words.every((w: { ok: boolean }) => w.ok)], [100, true, true]);
    translating.down = true;
    const without = await say(run, 'p0002', 'starving');
    translating.down = false;
    assert.deepEqual([without.status, without.score, without.alternative], [200, 0, false]);
  });

  it('corrects no more than three recordings of a person at once', async () => {
    const { cookie, start, say } = await practiceSetup('cola@example.com');
    const run = await start();
    let release = () => {};
    recognizing.go = new Promise<void>((resolve) => (release = resolve));
    recognizing.waiting = 0;
    const first = [1, 2, 3].map(() => say(run, 'p0001', 'what time is it'));
    for (let i = 0; i < 1000 && recognizing.waiting < 3; i++) await new Promise((resolve) => setTimeout(resolve, 10));
    const fourth = say(run, 'p0001', 'what time is it');
    const refused = await Promise.race([fourth, new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000))]);
    release();
    recognizing.go = null;
    assert.equal(refused?.status, 429);
    assert.deepEqual((await Promise.all(first)).map((r) => r.status), [200, 200, 200]);

    // The recordings of an activity wait in the same queue.
    const exercises = [{ type: 'elegir', title: 'Uno', items: [{ text: 'I ___ here.', options: ['am', 'is'], answer: 'am' }] }];
    const activity = (await call('POST', '/api/activities', cookie, { content: JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'Voz', level: 'A1', language: 'en', exercises }) })).body.id;
    const exercise = (await call('GET', `/api/activities/${activity}`, cookie)).body.exercises[0].id;
    const speak = () => app.inject({ method: 'POST', url: `/api/activities/${activity}/exercises/${exercise}/voice?item=0`, headers: { cookie, 'content-type': 'audio/wav' }, payload: Buffer.from('am') });
    recognizing.go = new Promise<void>((resolve) => (release = resolve));
    recognizing.waiting = 0;
    const spoken = [1, 2, 3].map(speak);
    for (let i = 0; i < 1000 && recognizing.waiting < 3; i++) await new Promise((resolve) => setTimeout(resolve, 10));
    const more = speak();
    const answer = await Promise.race([more, new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000))]);
    release();
    recognizing.go = null;
    assert.equal(answer?.statusCode, 429);
    assert.deepEqual((await Promise.all(spoken)).map((r) => r.statusCode), [200, 200, 200]);
  });

  it('masters a page only without pauses, and counts it in the aprendizaje', async () => {
    const { cookie, bookId, start, say, finish } = await practiceSetup('superada@example.com');
    const course = (await call('POST', '/api/courses', cookie, { title: 'Superar', language: 'en', bookIds: [bookId] })).body.id;
    const mastered = async () => (await call('GET', '/api/progress', cookie)).body.find((c: { id: string }) => c.id === course).books[0].mastered;
    const whole = async (pauses: number) => {
      const run = await start();
      await say(run, 'p0001', 'what time is it');
      await say(run, 'p0002', 'I am hungry');
      return finish(run, pauses);
    };
    const paused = await whole(1);
    assert.deepEqual([paused.completed, paused.mastered, await mastered()], [true, false, 0]);
    assert.equal((await whole(0)).mastered, true);
    assert.equal(await mastered(), 1);
  });

  it('does not count a page that has changed', async () => {
    const { cookie, bookId, start, say, finish } = await practiceSetup('pagina-cambia@example.com');
    const course = (await call('POST', '/api/courses', cookie, { title: 'Cambios', language: 'en', bookIds: [bookId] })).body.id;
    const done = async () => (await call('GET', '/api/progress', cookie)).body.find((c: { id: string }) => c.id === course).books[0].done;
    await call('POST', '/api/listens', cookie, { bookId, page: 1 });
    assert.equal(await done(), 1);
    const run = await start();
    await say(run, 'p0001', 'what time is it');
    await say(run, 'p0002', 'I am hungry');
    assert.equal((await call('DELETE', `/api/books/${bookId}/phrases/p0002`, cookie)).status, 204);
    assert.equal((await finish(run)).completed, false);
    assert.equal(await done(), 0);
    assert.equal((await call('DELETE', `/api/books/${bookId}/phrases/p0099`, cookie)).status, 404);
  });
});

describe('what must not be overwritten or outlive its time', () => {
  it('keeps what a person wrote while the machine was translating that phrase', async () => {
    const cookie = await register('a-la-vez@example.com');
    let asked = () => {};
    let release = () => {};
    const reached = new Promise<void>((resolve) => (asked = resolve));
    translating.hold = { text: 'Espera', asked, go: new Promise<void>((resolve) => (release = resolve)) };
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Espera']))).body;
    await reached;
    await call('PATCH', `/api/books/${bookId}/phrases/p0001`, cookie, { lang: 'en', text: 'Hold on' });
    release();
    translating.hold = null;
    await translated(cookie, bookId, 'en');
    // One more book goes through the queue, so the first one has been written by now.
    await translated(cookie, (await call('POST', '/api/books', cookie, newBook(['Luego']))).body.bookId, 'en');
    assert.equal((await textsOf(cookie, bookId))[0].en, 'Hold on');
  });

  it('says so when the translator fails', async (t) => {
    t.mock.method(console, 'error', () => {});
    const cookie = await register('sin-traductor@example.com');
    translating.down = true;
    const { bookId } = (await call('POST', '/api/books', cookie, newBook(['Nada']))).body;
    let status = '';
    for (let i = 0; i < 1000 && status !== 'error'; i++) {
      status = (await call('GET', `/api/books/${bookId}/languages/en`, cookie)).body.status;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    translating.down = false;
    assert.equal(status, 'error');
  });

  it('confirms an import only for who asked for it, and only for an hour', async () => {
    const cookie = await register('importa@example.com');
    const review = async () =>
      (await call('POST', '/api/imports', cookie, { content: '[{"es":"Hola","en":"Hi"}]' })).body.importId as string;
    const confirm = (id: string, who = cookie) => call('POST', `/api/imports/${id}/confirm`, who);
    const first = await review();
    assert.equal((await confirm(first, await register('importa-ajeno@example.com'))).status, 404);
    await db.query("UPDATE imports SET created_at = now() - interval '61 minutes' WHERE id = $1", [first]);
    assert.equal((await confirm(first)).status, 404);
  });

  it('refuses a link to change the password, or a code to enter, once their time is over', async () => {
    const email = 'caducado@example.com';
    await register(email);
    await call('POST', '/api/auth/password-reset', undefined, { email });
    await mailsArrive(() => mails.some((mail) => mail.to === email));
    const token = mails.findLast((mail) => mail.to === email)!.text.match(/restablecer#(\S+)/)![1];
    await db.query("UPDATE password_resets SET expires_at = now() - interval '1 minute'");
    assert.equal((await call('POST', '/api/auth/password-reset/confirm', undefined, { token, password })).status, 400);

    await db.query('UPDATE users SET admin = true WHERE email = $1', [email]);
    const before = mails.length;
    const { body } = await call('POST', '/api/auth/login', undefined, { email, password });
    await mailsArrive(() => mails.length > before);
    const code = mails.at(-1)!.text.match(/\b\d{6}\b/)![0];
    await db.query("UPDATE login_codes SET expires_at = now() - interval '1 minute'");
    assert.equal((await call('POST', '/api/auth/login/code', undefined, { token: body.codeToken, code })).status, 401);
    await db.query('DELETE FROM users WHERE email = $1', [email]);
  });
});

describe('when something of ours fails', () => {
  it('says so with a code, never the cause, which goes to the log with the same code', async (t) => {
    const logged = t.mock.method(console, 'error', () => {});
    // Fails inside a request with an error nobody foresaw.
    t.mock.method(db, 'query', async () => Promise.reject(new Error('relation "secreta" does not exist')));
    const { status, body } = await call('POST', '/api/auth/login', undefined, { email: 'nadie@example.com', password });
    assert.equal(status, 500);
    assert.match(body.message, /^No hemos podido completar lo que has pedido\. Inténtalo otra vez en un momento\. \(Código: [A-Z2-9]{6}\)$/);
    assert.equal(body.message.includes(body.code), true);
    assert.doesNotMatch(JSON.stringify(body), /secreta|relation/);
    assert.ok(logged.mock.calls.length <= 1);
  });

  it('tells whether the app is well, without asking for a session', async (t) => {
    assert.deepEqual((await call('GET', '/api/health')).body, { status: 'ok' });
    t.mock.method(console, 'error', () => {});
    t.mock.method(db, 'query', async () => Promise.reject(new Error('connection refused')));
    const down = await call('GET', '/api/health');
    assert.equal(down.status, 503);
    assert.deepEqual(down.body, { status: 'error' });
  });
});
