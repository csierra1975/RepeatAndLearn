// The lists of phrases from start to end: writing, importing, correcting, translating, taking out and deleting.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { start } from './app.js';
import { allowMore, api, confirm, enter, gone, newList, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;

before(async () => {
  app = await start('e2e_lists', 6);
  url = app.url;
  await allowMore(app);
  ana = app.page;
  await enter(app, ana, 'ana@example.com', 'Ana Lectora');
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana })));

const file = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
const phrase = (text: string) => ana.locator('.entries > li', { hasText: text });

describe('a list that is filled from files', { concurrency: 1 }, () => {
  let bookId = '';

  it('is a draft, which says so on leaving it', async () => {
    await ana.goto(`${url}/libros/nuevo`);
    await press(ana, 'Crear y añadir frases');
    await see(ana, 'Ponle un nombre.');
    await ana.fill('[name=title]', 'De viaje');
    await press(ana, 'Crear y añadir frases');
    await ana.waitForURL('**/editar');
    bookId = ana.url().split('/').at(-2)!;
    await ana.getByRole('link', { name: 'Volver a la biblioteca' }).click();
    await ana.getByRole('heading', { name: 'La lista sigue en borrador' }).waitFor();
    await press(ana, 'Seguir en la lista');
    assert.match(ana.url(), /\/editar$/);
  });

  it('says why a file cannot be read', async () => {
    await ana.locator('input[type=file]').setInputFiles({ name: 'mal.json', mimeType: 'application/json', buffer: Buffer.from('{ esto no es') });
    await ana.locator('section[aria-labelledby=import-title] [role=alert]', { hasText: /\S/ }).waitFor();
  });

  it('takes a phrase written by hand, translated by the translator', async () => {
    const other = (await api(app, ana, 'post', '/api/books', { title: 'Una aparte', level: 'principiante', baseLanguage: 'es', phrasesPerPage: 25, phrases: ['Hola'] })).bookId;
    await ana.goto(`${url}/libros/${other}/editar`);
    await ana.fill('app-phrase-adder [name=source]', 'Buenas noches');
    await ana.locator('app-phrase-adder button.add-language').first().click();
    const language = ana.locator('app-phrase-adder select');
    if ((await language.inputValue()) !== 'en') await language.selectOption('en');
    await press(ana, 'Traducir');
    await ana.waitForFunction(() => document.querySelector<HTMLTextAreaElement>('app-phrase-adder textarea[lang]')?.value === 'en Buenas noches');
    await press(ana, 'Validar');
    await press(ana, 'Guardar la frase');
    await ana.locator('.entries strong', { hasText: 'Buenas noches' }).waitFor();
    await api(app, ana, 'delete', `/api/books/${other}`);
    await ana.goto(`${url}/libros/${bookId}/editar`);
  });

  it('takes the phrases of a CSV with their translations, and then those of a text', async () => {
    await ana.locator('input[type=file]').setInputFiles(file('viaje.csv', 'es;en\nUna habitación;A room\nDos noches;Two nights\n'));
    await see(ana, /Frases del fichero: 2\. Con traducción: 2\./);
    await press(ana, 'Importar');
    await see(ana, 'Frases añadidas: 2.');
    await ana.locator('input[type=file]').setInputFiles(file('mas.txt', 'La cuenta, por favor\n'));
    await see(ana, /Frases del fichero: 1\. Con traducción: 0\./);
    await press(ana, 'Importar');
    await see(ana, 'Frases añadidas: 1.');
    await ana.getByRole('heading', { name: '3 frases' }).waitFor();
    await press(ana, 'Listo para practicar');
    await confirm(ana, 'Sí, está listo');
    const later = ana.getByRole('button', { name: 'Ahora no' });
    await later.click();
  });

  it('lets what the translator wrote be validated', async () => {
    await ana.goto(`${url}/libros/${bookId}/editar`);
    const box = phrase('La cuenta, por favor').getByRole('checkbox', { name: 'validar' });
    await box.check();
    await box.waitFor({ state: 'detached' });
  });

  it('corrects a phrase and its translation', async () => {
    await phrase('Dos noches').getByRole('button', { name: 'Corregir' }).click();
    await ana.fill('.entries [name=source]', 'Tres noches');
    await ana.locator('.entries app-translation-field textarea').fill('Three nights');
    await ana.locator('.entries form').getByRole('button', { name: 'Guardar' }).click();
    await phrase('Tres noches').getByText('Three nights').waitFor();
    await ana.reload();
    await phrase('Tres noches').getByText('Three nights').waitFor();
    assert.equal(await ana.getByText('Dos noches').count(), 0);
  });

  it('translates all of it into another language', async () => {
    await ana.getByLabel('Traducir todas las frases a otro idioma').selectOption('fr');
    await ana.locator('dialog[open]').getByRole('button', { name: 'Traducir', exact: true }).click();
    await see(ana, /Listo, las frases están traducidas al francés/);
    await press(ana, 'Entendido');
    await phrase('Tres noches').getByText('fr Tres noches').waitFor();
  });

  it('changes its name and settings', async () => {
    await press(ana, 'Nombre y ajustes');
    await ana.fill('dialog[open] [name=title]', 'De hotel');
    await ana.fill('dialog[open] [name=description]', 'Para dormir fuera');
    await confirm(ana, 'Guardar');
    await ana.reload();
    await ana.getByRole('heading', { name: 'De hotel', level: 1 }).waitFor();
    await see(ana, 'Para dormir fuera');
  });

  it('is exported to be shared, and to PDF', async () => {
    const download = ana.waitForEvent('download');
    await ana.getByRole('link', { name: 'Exportar para compartir' }).click();
    const exported = await readFile(await (await download).path(), 'utf8');
    assert.match(exported, /Tres noches/);
    assert.match(exported, /Three nights/);

    await ana.goto(`${url}/libros/${bookId}/elegir`);
    await press(ana, 'Exportar PDF');
    await ana.locator('dialog[open] label.all input').check();
    await confirm(ana, 'Crear PDF').catch(() => {});
    await ana.waitForURL('**/pdf/frases/**');
    await see(ana, 'Tres noches');
    await ana.evaluate(() => void (window.print = () => (document.body.dataset['printed'] = 'yes')));
    await press(ana, 'Guardar como PDF');
    await ana.locator('body[data-printed=yes]').waitFor();
  });

  it('loses the phrase that is deleted', async () => {
    await ana.goto(`${url}/libros/${bookId}/editar`);
    await phrase('La cuenta, por favor').getByRole('button', { name: 'Borrar' }).click();
    await confirm(ana, 'Borrar');
    await gone(ana, 'La cuenta, por favor');
    await ana.reload();
    await ana.getByRole('heading', { name: '2 frases' }).waitFor();
  });

  it('is deleted, after asking', async () => {
    await ana.goto(`${url}/libros/${bookId}/elegir`);
    await press(ana, 'Borrar');
    await press(ana, 'Cancelar');
    await press(ana, 'Borrar');
    await ana.locator('dialog[open]').getByRole('button', { name: 'Borrar', exact: true }).click();
    await ana.waitForURL((where) => where.pathname === '/libros');
    await see(ana, /Crea tu primera lista/);
    assert.equal((await ana.request.get(`${url}/api/books/${bookId}`)).status(), 404);
    assert.deepEqual(app.errors, []);
  });
});

describe('what can also be exported to PDF', () => {
  it('has its pages for a ficha, an activity and the grammar', async () => {
    const card = (await api(app, ana, 'get', '/api/cards?from=es&to=en'))[0].id;
    const exercises = [{ type: 'elegir', title: 'Señala', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] }];
    const content = JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul', exercises });
    const activity = (await api(app, ana, 'post', '/api/activities', { content })).id;
    for (const [from, to] of [[`/fichas/${card}`, '**/pdf/ficha/**'], [`/actividades/${activity}`, '**/pdf/actividad/**'], ['/gramatica', '**/pdf/gramatica/**']] as const) {
      await ana.goto(`${url}${from}`);
      await ana.getByRole('link', { name: /Exportar (a )?PDF/ }).first().click();
      await ana.waitForURL(to);
      await ana.getByRole('button', { name: 'Guardar como PDF', disabled: false }).waitFor();
      await press(ana, 'Volver');
      await ana.waitForURL((where) => !where.pathname.startsWith('/pdf'));
    }
    const download = ana.waitForEvent('download');
    await ana.goto(`${url}/actividades/${activity}`);
    await ana.getByRole('link', { name: 'Bajar JSON' }).click();
    assert.match(await readFile(await (await download).path(), 'utf8'), /En la tienda/);
  });
});

describe('a situation of one’s own', () => {
  it('is created with its language, and listed among the situations', async () => {
    await ana.goto(`${url}/libros?ver=situaciones`);
    await ana.getByRole('link', { name: 'Crear una situación' }).click();
    await ana.fill('[name=title]', 'En el banco');
    await press(ana, 'Crear y añadir frases');
    await ana.waitForURL('**/editar');
    const id = ana.url().split('/').at(-2)!;
    await api(app, ana, 'post', `/api/books/${id}/phrases`, { phrases: ['Quiero abrir una cuenta.'] });
    await api(app, ana, 'post', `/api/books/${id}/close`, { level: 'principiante' });
    await ana.goto(`${url}/libros?ver=situaciones`);
    await ana.locator('.progress-card', { hasText: 'En el banco' }).click();
    await see(ana, 'Situación');
    assert.deepEqual(app.errors, []);
  });
});
