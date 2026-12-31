// Going on with what one was doing: at the end of a page, with an activity left half done in a group, with only
// the keyboard, and when a screen cannot be opened.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { start } from './app.js';
import { allowMore, api, enter, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
let ben: Page;

before(async () => {
  app = await start('e2e_going_on', 9);
  url = app.url;
  await allowMore(app);
  ana = app.page;
  ben = await app.newPage();
  await enter(app, ana, 'ana@example.com', 'Ana Lectora');
  await enter(app, ben, 'ben@example.com', 'Ben Viajero');
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana, ben })));

const focused = (page: Page, text: string | RegExp) =>
  page.waitForFunction(([source]) => new RegExp(source!).test(document.activeElement?.textContent?.trim() ?? ''), [typeof text === 'string' ? `^${text}$` : text.source]);

describe('going on', { concurrency: 1 }, () => {
  it('says that a page has ended and goes on to the next', async () => {
    const phrases = Array.from({ length: 11 }, (_, i) => `Tengo ${i + 1} maletas`);
    const book = (await api(app, ana, 'post', '/api/books', { title: 'Maletas', level: 'principiante', baseLanguage: 'es', phrasesPerPage: 10, phrases })).bookId;
    await api(app, ana, 'post', `/api/books/${book}/languages`, { lang: 'en' });
    await ana.goto(`${url}/libros/${book}?pagina=2`);
    await see(ana, 'Frases 11 a 11 de 11');
    await ana.locator('.trainer select').selectOption('ultrarrapido');
    await ana.waitForLoadState('networkidle');
    await press(ana, 'Reproducir la página');
    await see(ana, 'Has terminado la página 2 de 2');
    assert.equal(await ana.locator('.ended').getByRole('button', { name: 'Página siguiente' }).count(), 0, 'it is the last one');

    await ana.goto(`${url}/libros/${book}`);
    await see(ana, 'Frases 1 a 10 de 11');
    await press(ana, 'Reproducir la página');
    await ana.locator('.ended').waitFor({ timeout: 60_000 });
    await see(ana, 'Has terminado la página 1 de 2');
    await ana.locator('.ended').getByRole('button', { name: 'Página siguiente' }).click();
    await see(ana, 'Frases 11 a 11 de 11');
    await focused(ana, 'Reproducir la página');
    assert.equal(await ana.locator('.ended').count(), 0);
  });

  it('tells a screen reader the mark of what is said', async () => {
    await ana.waitForLoadState('networkidle');
    await press(ana, 'Corregir mi voz');
    await ana.waitForLoadState('networkidle');
    app.heard.push('banana');
    await press(ana, 'Reproducir la página');
    await ana.locator('.trainer > [role=status].unseen', { hasText: /Frase 1: 0 puntos, repetir\. Te ha faltado: / }).waitFor({ state: 'attached' });
  });

  it('keeps the keyboard in the cards of the notebook', async () => {
    for (const word of ['house', 'dog']) await api(app, ana, 'post', '/api/words', { word, lang: 'en', meaning: `${word} en español` });
    await ana.goto(`${url}/cuaderno?tab=vocabulario`);
    await ana.getByRole('button', { name: /tarjetas/i }).first().click();
    await focused(ana, 'Ver el significado');
    for (const next of ['Ver el significado', 'Cerrar']) {
      await ana.keyboard.press('Enter');
      await focused(ana, 'No me la sabía');
      await ana.keyboard.press('Enter');
      await focused(ana, next);
    }
  });

  it('keeps the keyboard in the test of a ficha', async () => {
    await ana.goto(`${url}/fichas/cuerpo`);
    await press(ana, 'Ponte a prueba');
    await ana.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Punto 1');
    await ana.keyboard.press('Enter');
    await focused(ana, 'Siguiente');
    await ana.keyboard.press('Enter');
    await ana.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Punto 1');
  });

  it('goes on with an activity of a group where it was left, or starts it again', async () => {
    const one = { type: 'elegir', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] };
    const content = JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul', exercises: [{ ...one, title: 'Primero' }, { ...one, title: 'Segundo' }] });
    const activity = (await api(app, ana, 'post', '/api/activities', { content })).id;
    const group = (await api(app, ana, 'post', '/api/groups', { name: 'Clase', language: 'en' })).id;
    await api(app, ana, 'post', `/api/groups/${group}/items`, { activityId: activity });
    await api(app, ana, 'post', `/api/groups/${group}/invites`, { email: 'ben@example.com' });
    await api(app, ben, 'post', `/api/groups/${group}/accept`, {});
    const { exercises } = await api(app, ben, 'get', `/api/activities/${activity}`);
    await api(app, ben, 'post', `/api/activities/${activity}/exercises/${exercises[0].id}/check`, { answers: ['these'] });

    await ben.goto(`${url}/actividades/${activity}`);
    await ben.getByRole('link', { name: 'Seguir por el ejercicio 2' }).click();
    await see(ben, '2 de 2');
    await ben.goBack();
    await press(ben, 'Empezar de nuevo');
    await see(ben, '1 de 2');
    // Outside a group or an aprendizaje it still starts from the beginning.
    await api(app, ana, 'post', `/api/activities/${activity}/exercises/${exercises[0].id}/check`, { answers: ['these'] });
    await ana.goto(`${url}/actividades/${activity}`);
    await ana.getByRole('link', { name: 'Empezar', exact: true }).waitFor();
  });

  it('loads the application again when a screen is no longer there, and says so without a connection', async () => {
    assert.equal((await ana.request.get(`${url}/chunk-de-antes.js`)).status(), 404);
    const page = ben;
    await page.goto(url);
    await page.evaluate(() => sessionStorage.clear());
    // As if there were a new version: the files of the old one are gone.
    let missing = true;
    await page.route(/\/chunk-.*\.js/, (route) => (missing ? route.fulfill({ status: 404, body: '' }) : route.continue()));
    page.on('framenavigated', () => (missing = false));
    await page.locator('app-nav').getByRole('link', { name: 'Gramática' }).first().click();
    await page.waitForURL('**/gramatica');
    await page.getByRole('heading', { level: 1 }).first().waitFor();
    await page.unroute(/\/chunk-.*\.js/);

    await page.context().setOffline(true);
    await page.locator('app-nav').getByRole('link', { name: 'Repaso' }).first().click();
    await see(page, 'No hemos podido abrir esa pantalla. Comprueba tu conexión');
    await page.context().setOffline(false);
    // Many browsers remember that a file failed until the page is loaded again, even if it was loaded just before.
    let remembered = true;
    await page.route(/\/chunk-.*\.js/, (route) => (remembered ? route.abort() : route.continue()));
    page.on('framenavigated', () => (remembered = false));
    await page.locator('app-nav').getByRole('link', { name: 'Repaso' }).first().click();
    await page.waitForURL('**/repaso');
    await page.getByRole('heading', { level: 1, name: 'Repaso de hoy' }).waitFor();
    await page.unroute(/\/chunk-.*\.js/);
    assert.equal(await page.getByText('No hemos podido abrir esa pantalla').count(), 0);
  });
});
