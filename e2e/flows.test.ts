// The main things a person does, one after another, as they do them: by pressing what is on screen.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { after, afterEach, before, describe, it } from 'node:test';
import { start } from './app.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
/** The API calls that change something, to see what the screens ask for. */
const calls: string[] = [];
const email = 'persona@example.com';
let password = 'una-clave-bien-larga';
let bookId = '';

before(async () => {
  app = await start();
  url = app.url;
  app.page.on('request', (request) => {
    const asked = new URL(request.url());
    if (asked.pathname.startsWith('/api/') && request.method() !== 'GET') calls.push(`${request.method()} ${asked.pathname}`);
  });
});
after(() => app?.stop());
afterEach(async (t) => {
  if ((t as unknown as { passed?: boolean }).passed !== false) return;
  await mkdir(new URL('./results', import.meta.url), { recursive: true });
  await app.page.screenshot({ path: `e2e/results/${t.name.replace(/\W+/g, '-')}.png`, fullPage: true });
});

const signIn = async () => {
  await app.page.fill('[name=email]', email);
  await app.page.fill('[name=password]', password);
  await app.page.click('button.primary');
  await app.page.waitForURL((where) => where.pathname === '/');
};
const lastRun = async () =>
  (await app.db.query('SELECT completed, mastered, pauses, good FROM practice_runs ORDER BY started_at DESC LIMIT 1')).rows[0];
const openPractice = async () => {
  await app.page.goto(`${url}/libros/${bookId}`);
  await app.page.waitForSelector('.phrases li');
};
/** The result of the page, once it says this. */
const result = (text: RegExp) => app.page.locator('.summary', { hasText: text }).waitFor({ timeout: 30_000 });

describe('the main flows', { concurrency: 1 }, () => {
  it('makes an account with the link of the email', async () => {
    const { page } = app;
    await page.goto(url);
    await page.waitForURL('**/entrar');
    await page.getByRole('button', { name: 'Crear una cuenta nueva' }).click();
    await page.fill('[name=email]', email);
    await page.fill('[name=password]', password);
    await page.check('[name=age]');
    await page.click('button.primary');
    await page.getByText('Mira tu correo').waitFor();
    await page.goto(await app.linkFor(email));
    await page.fill('[name=password]', password);
    await page.click('button.primary');
    await page.waitForURL((where) => where.pathname === '/');
  });

  it('shows the ways of using the application until they are closed, each with its steps', async () => {
    const { page } = app;
    const help = page.locator('app-help', { hasText: '¿Qué puedes hacer?' });
    await help.getByRole('link', { name: 'Crear un aprendizaje' }).click();
    await page.waitForURL('**/como-funciona/aprendizaje');
    await page.getByRole('heading', { name: 'Añade cosas' }).waitFor();
    await page.locator('a.guide-go').click();
    await page.waitForURL('**/aprendizajes/nuevo');
    for (const [way, address] of [['Practicar ya', '/libros'], ['Usar tus propias frases', '/libros/nuevo'], ['Aprender en grupo', '/grupos']] as const) {
      await page.goto(`${url}/como-funciona`);
      await page.getByRole('link', { name: way }).click();
      await page.getByRole('heading', { name: way, level: 1 }).waitFor();
      await page.locator('a.guide-go').click();
      await page.waitForURL((where) => where.pathname === address);
    }
    await page.goto(url);
    await help.getByRole('button', { name: 'Entendido' }).click();
    await page.reload();
    await help.waitFor();
    assert.equal(await help.locator('.guide-map').isVisible(), false);
  });

  it('writes a list of phrases and leaves it ready to practise', async () => {
    const { page } = app;
    await page.goto(`${url}/libros/nuevo`);
    await page.fill('[name=title]', 'Viajes');
    await page.getByRole('button', { name: 'Crear y añadir frases' }).click();
    await page.waitForURL('**/editar');
    bookId = page.url().split('/').at(-2)!;
    for (const [es, en] of [['Buenos días', 'Good morning'], ['Tengo hambre', 'I am hungry']]) {
      await page.fill('[name=source]', es!);
      await page.locator('button.add-language').first().click();
      const language = page.locator('app-phrase-adder select');
      if ((await language.inputValue()) !== 'en') await language.selectOption('en');
      await page.fill('app-phrase-adder textarea[lang]', en!);
      await page.getByRole('button', { name: 'Validar' }).click();
      await page.getByRole('button', { name: 'Guardar la frase' }).click();
      await page.getByText(es!).waitFor();
      await page.waitForFunction(() => (document.querySelector('[name=source]') as HTMLTextAreaElement).value === '');
    }
    await page.getByRole('button', { name: 'Listo para practicar' }).click();
    await page.locator('dialog[open] button.primary').click();
    // The first list offers to make an aprendizaje.
    await page.getByRole('button', { name: 'Ahora no' }).click();
  });

  it('hides the translations and counts a page only listened to', async () => {
    const { page } = app;
    await openPractice();
    assert.equal(await page.locator('.phrases .veil').count(), 2);
    await page.locator('.trainer select').selectOption('ultrarrapido');
    await page.waitForLoadState('networkidle');
    const counted = page.waitForResponse((response) => response.url().endsWith('/api/listens'), { timeout: 30_000 });
    await page.locator('button.play').click();
    assert.equal((await counted).status(), 204);
    assert.equal(await page.locator('.phrases .veil').count(), 0);
  });

  it('marks what is said', async () => {
    const { page } = app;
    await openPractice();
    await page.getByRole('button', { name: 'Corregir mi voz' }).click();
    await page.waitForLoadState('networkidle');
    app.heard.push('good morning', 'banana');
    await page.locator('button.play').click();
    await result(/1 de 2 frases bien/);
    assert.deepEqual(await page.locator('.phrases .score').allInnerTexts(), ['100', '0']);
  });

  it('plays the phrases that are left by itself, and only those', async () => {
    const { page } = app;
    calls.length = 0;
    app.heard.push('I am hungry');
    await page.getByRole('button', { name: /Repetir las que faltan/ }).click();
    await result(/1 de 1 frases bien/);
    assert.equal(calls.filter((call) => call.includes('/voice/')).length, 1);
  });

  it('counts a pause made before saying anything, and takes points for it and for looking', async () => {
    const { page } = app;
    await openPractice();
    app.heard.push('good morning', 'I am hungry');
    await page.locator('.phrases button.translation').first().click();
    // The same button plays and pauses.
    await page.locator('button.play').click();
    await page.locator('button.play', { hasText: 'Pausa' }).click();
    await page.locator('button.play').click();
    await result(/2 de 2 frases bien/);
    assert.deepEqual(await page.locator('.phrases .score').allInnerTexts(), ['80', '100']);
    assert.deepEqual(await lastRun(), { completed: true, mastered: false, pauses: 1, good: 2 });
  });

  it('keeps a favourite and a note after reloading', async () => {
    const { page } = app;
    await openPractice();
    await page.locator('.phrases .star').first().click();
    await page.locator('.phrases .note-button').first().click();
    await page.fill('[name=note]', 'Ojo');
    await page.locator('dialog[open] button.primary').click();
    await page.locator('.phrases .has-note').waitFor();
    await page.reload();
    await page.locator('.phrases .star[aria-pressed=true]').waitFor();
    await page.locator('.phrases .has-note').waitFor();
  });

  it('asks to enter again when the session is over, and lets the password be changed by email', async () => {
    const { page } = app;
    await app.db.query('DELETE FROM sessions');
    await page.goto(`${url}/libros/${bookId}`);
    await page.waitForURL('**/entrar');
    await page.getByRole('link', { name: 'He olvidado la contraseña' }).click();
    // Both screens have a box for the email: it has to be the one of the new screen.
    await page.waitForURL('**/olvidada');
    await page.fill('[name=email]', email);
    app.mails.length = 0;
    await page.locator('button.primary').click();
    await page.goto(await app.linkFor(email));
    password = 'otra-clave-bien-larga';
    await page.fill('[type=password]', password);
    await page.locator('button.primary').click();
    await page.getByRole('link', { name: 'Entrar', exact: true }).click();
    await page.waitForURL('**/entrar');
    await signIn();
    await page.goto(`${url}/libros`);
    await page.getByText('Viajes').first().waitFor();
    assert.deepEqual(app.errors, []);
  });
});
