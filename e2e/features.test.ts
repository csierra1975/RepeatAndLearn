// What is shared between people (market and groups), the activities and the grammar guide, pressing what is on screen.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { start } from './app.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
let ben: Page;
const password = 'una-clave-bien-larga';

/** A call of the API with the session of a page, for what another test already does through the screens. */
async function api(page: Page, method: 'post' | 'patch' | 'delete', path: string, data?: object) {
  const response = await page.request[method](`${url}${path}`, { data });
  assert.ok(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`);
  return response.status() === 204 ? null : response.json();
}

/** An account with its nick, already inside. */
async function enter(page: Page, email: string, publicName: string) {
  await api(page, 'post', '/api/auth/register', { email, password });
  const token = new URL(await app.linkFor(email)).hash.slice(1);
  await api(page, 'post', '/api/auth/register/confirm', { token, password });
  await api(page, 'patch', '/api/me', { publicName });
}

/** A list of Ana's that is ready to practise. */
const newList = async (title: string, phrases: string[]) =>
  (await api(ana, 'post', '/api/books', { title, level: 'principiante', baseLanguage: 'es', phrasesPerPage: 25, phrases })).bookId as string;

const see = (page: Page, text: string | RegExp) => page.getByText(text).first().waitFor();
const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();

before(async () => {
  app = await start('e2e_features', 1);
  url = app.url;
  ana = app.page;
  ben = await app.newPage();
  await enter(ana, 'ana@example.com', 'Ana Lectora');
  await enter(ben, 'ben@example.com', 'Ben Viajero');
});
after(() => app?.stop());
afterEach(async (t) => {
  if ((t as unknown as { passed?: boolean }).passed !== false) return;
  await mkdir(new URL('./results', import.meta.url), { recursive: true });
  const name = t.name.replace(/\W+/g, '-');
  await ana.screenshot({ path: `e2e/results/${name}-ana.png`, fullPage: true });
  await ben.screenshot({ path: `e2e/results/${name}-ben.png`, fullPage: true });
});

describe('the market', { concurrency: 1 }, () => {
  let bookId = '';
  let listing = '';

  it('publishes a list, which another person finds by searching', async () => {
    bookId = await newList('En el hotel', ['Tengo una reserva.', 'La llave no funciona.']);
    await ana.goto(`${url}/libros/${bookId}/elegir`);
    await press(ana, 'Publicar');
    await ana.fill('dialog[open] [name=description]', 'Para llegar y dormir');
    await ana.locator('dialog[open] button.primary').click();
    await ana.getByRole('link', { name: 'Publicado: ver en el market' }).waitFor();

    await ben.goto(`${url}/libros?ver=market`);
    await ben.getByRole('searchbox', { name: 'Buscar' }).fill('nada parecido');
    await see(ben, 'No hay ninguna así. Prueba con otra búsqueda.');
    await ben.getByRole('searchbox', { name: 'Buscar' }).fill('hotel');
    await ben.locator('.market-card', { hasText: 'En el hotel' }).click();
    await ben.waitForURL('**/market/*');
    listing = new URL(ben.url()).pathname;
    await see(ben, 'De Ana Lectora');
    await see(ben, 'La llave no funciona.');
  });

  it('adds it to one’s own, and rates it for its author to see', async () => {
    await press(ben, 'Añadir a mis frases');
    await press(ben, 'Sí, añadir');
    await ben.getByRole('link', { name: 'Practicar' }).waitFor();
    await press(ben, 'Valorar');
    await ben.locator('dialog[open] .pick label').nth(3).click();
    await ben.fill('dialog[open] [name=comment]', 'Me ha venido muy bien');
    await ben.locator('dialog[open] button.primary').click();
    await see(ben, 'Me ha venido muy bien');

    await ana.goto(`${url}${listing}`);
    await see(ana, 'Es tu lista');
    await see(ana, 'Me ha venido muy bien');
    await see(ana, '1 valoración');
    await see(ana, 'Ben Viajero');
  });

  it('leaves the market, and who added it keeps it', async () => {
    await ana.goto(`${url}/libros/${bookId}/editar`);
    await press(ana, 'Despublicar');
    await ana.getByRole('button', { name: 'Publicar en el market' }).waitFor();
    await ben.goto(`${url}/libros?ver=market`);
    await see(ben, /Todavía no hay listas publicadas/);
    await ben.goto(`${url}/libros`);
    await see(ben, 'En el hotel');
  });
});

describe('a group', { concurrency: 1 }, () => {
  let group = '';

  it('is created, and whoever is invited joins it', async () => {
    await ana.goto(`${url}/grupos`);
    await press(ana, 'Crear grupo');
    await ana.locator('dialog[open]').getByRole('button', { name: /^Elegir/ }).first().click();
    await ana.fill('dialog[open] [name=name]', 'Viaje de junio');
    await ana.locator('dialog[open] button.primary').click();
    await ana.waitForURL('**/grupos/*');
    group = new URL(ana.url()).pathname;
    await ana.fill('[name=email]', 'ben@example.com');
    await press(ana, 'Invitar');
    await see(ana, 'sin contestar');

    await ben.goto(`${url}/grupos`);
    await see(ben, 'Ana Lectora te invita a «Viaje de junio»');
    await press(ben, 'Unirme');
    await ben.locator('.group-cards', { hasText: 'Viaje de junio' }).waitFor();
  });

  it('can be a ranking, where everybody sees everybody, or a class, seen by whoever teaches', async () => {
    for (const [kind, name] of [['Ranking', 'Liga'], ['Teaching', 'Clase']] as const) {
      await ana.goto(`${url}/grupos`);
      await press(ana, 'Crear grupo');
      await press(ana, `Elegir ${kind}`);
      await ana.fill('dialog[open] [name=name]', name);
      await ana.locator('dialog[open] button.primary').click();
      await ana.waitForURL('**/grupos/*');
      const path = new URL(ana.url()).pathname;
      await ana.fill('[name=email]', 'ben@example.com');
      await press(ana, 'Invitar');
      await see(ana, 'sin contestar');
      await ben.goto(`${url}/grupos`);
      await press(ben, 'Unirme');
      await ben.locator('.group-cards', { hasText: name }).waitFor();
      await ana.goto(`${url}${path}`);
      await ben.goto(`${url}${path}`);
      if (kind === 'Ranking') {
        for (const page of [ana, ben]) await page.locator('.standings li', { hasText: 'Ben Viajero' }).waitFor();
        await press(ben, 'Desde el principio');
        await ben.locator('.standings li', { hasText: 'Ana Lectora' }).waitFor();
      } else {
        await ana.locator('.pupils', { hasText: 'Ben Viajero' }).waitFor();
        await see(ben, 'Esto es lo que ve quien creó el grupo');
      }
      // Gone again, so the tests that follow find Ben in one group only.
      await api(ana, 'delete', `/api${path.replace('grupos', 'groups')}`);
    }
  });

  it('shares a list that the others can open', async () => {
    await newList('En el aeropuerto', ['¿Dónde está la puerta?']);
    await ana.goto(`${url}${group}`);
    await press(ana, 'Compartir algo');
    await press(ana, 'Compartir En el aeropuerto');
    await ana.locator('.books', { hasText: 'Lo compartes tú' }).waitFor();

    await ben.goto(`${url}${group}`);
    await see(ben, 'De Ana Lectora');
    await ben.locator('.progress-card', { hasText: 'En el aeropuerto' }).click();
    await ben.getByRole('link', { name: 'Ver frases' }).or(ben.getByRole('button', { name: 'Ver frases' })).click();
    await see(ben, '¿Dónde está la puerta?');
  });

  it('stops showing it to whoever is taken out', async () => {
    const shared = ben.url();
    await ana.goto(`${url}${group}`);
    await press(ana, 'Quitar a Ben Viajero');
    await ana.locator('dialog[open]').getByRole('button', { name: 'Quitar', exact: true }).click();
    await ana.getByRole('button', { name: 'Quitar a Ben Viajero' }).waitFor({ state: 'detached' });
    await ben.goto(`${url}/grupos`);
    await see(ben, /Todavía no estás en ningún grupo/);
    const refused = ben.waitForResponse((response) => response.url().includes('/api/books/') && response.status() === 404);
    await ben.goto(shared);
    await refused;
    assert.equal(await ben.getByText('¿Dónde está la puerta?').count(), 0);
  });
});

describe('an activity', { concurrency: 1 }, () => {
  const activity = {
    formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul',
    exercises: [
      { type: 'elegir', title: 'Señala', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] },
      { type: 'huecos', title: 'Rellena', instruction: 'Escribe.', items: [{ text: 'She ___ a dress.', answers: ['wants'] }] },
    ],
  };

  it('is made from a JSON, showing first what is in it', async () => {
    await ana.goto(`${url}/actividades/nueva`);
    await ana.fill('textarea.code', '{ esto no es');
    await ana.locator('.error.message').waitFor();
    await ana.fill('textarea.code', JSON.stringify(activity));
    await see(ana, '2 ejercicios listos');
    await press(ana, 'Crear la actividad');
    await ana.waitForURL((where) => /\/actividades\/(?!nueva)[^/]+$/.test(where.pathname));
  });

  it('is done, marking each answer, and says how it went', async () => {
    await ana.getByRole('link', { name: 'Empezar' }).click();
    await ana.locator('button.opt', { hasText: 'these' }).click();
    await press(ana, 'Comprobar');
    await see(ana, '¡Muy bien!');
    await press(ana, 'Siguiente');
    await ana.getByRole('textbox', { name: 'Hueco 1' }).fill('want');
    await press(ana, 'Comprobar');
    await see(ana, 'Esta vez no');
    assert.equal(await ana.locator('strong.fix').innerText(), 'wants');
    await press(ana, 'Ver el resultado');
    await see(ana, '1 de 2 respuestas bien');
    await press(ana, 'Repetir solo los que tienen fallos');
    await ana.getByRole('textbox', { name: 'Hueco 1' }).fill('wants');
    await press(ana, 'Comprobar');
    await press(ana, 'Ver el resultado');
    await see(ana, '2 de 2 respuestas bien');
  });

  it('is published, and another person adds it and does it', async () => {
    await ana.getByRole('link', { name: 'Terminar' }).click();
    await press(ana, 'Publicar en el market');
    await press(ana, 'Sí, publicar');
    await see(ana, 'Publicada en el market');

    await ben.goto(`${url}/libros?ver=actividades&de=market`);
    await ben.getByText('En la tienda').first().click();
    await ben.getByRole('button', { name: /Añadir/ }).first().click();
    const sure = ben.locator('dialog[open] button.primary');
    await sure.click();
    await ben.goto(`${url}/libros?ver=actividades`);
    await ben.getByText('En la tienda').first().click();
    await ben.getByRole('link', { name: 'Empezar' }).click();
    await ben.locator('button.opt', { hasText: 'this' }).last().click();
    await press(ben, 'Comprobar');
    await see(ben, 'Esta vez no');
  });
});

describe('the grammar guide', { concurrency: 1 }, () => {
  it('finds a topic by searching, and keeps it saved with its note', async () => {
    await ana.goto(`${url}/gramatica`);
    await ana.locator('.blocks li a').first().waitFor();
    await ana.getByRole('searchbox').fill('zzzz');
    await see(ana, 'No hay ningún tema con esa búsqueda.');
    await ana.getByRole('searchbox').fill('to be');
    await ana.locator('.blocks li a').first().click();
    await ana.waitForURL('**/gramatica/*');
    await ana.locator('h1').waitFor();
    const saved = ana.locator('button.chip[aria-pressed=true]', { hasText: 'En favoritas' });
    await ana.locator('button.chip[aria-pressed=false]', { hasText: 'Guardar tema' }).click();
    await saved.waitFor();
    await ana.locator('.note-button').first().click();
    await ana.fill('[name=note]', 'Repasar esto');
    await press(ana, 'Guardar');
    await ana.locator('.phrase-note', { hasText: 'Repasar esto' }).waitFor();
    await ana.reload();
    await saved.waitFor();
    await see(ana, 'Repasar esto');
  });

  it('searches the phrasal verbs and keeps the starred one', async () => {
    await ana.goto(`${url}/gramatica?ver=phrasal`);
    await ana.locator('.entries li').nth(1).waitFor();
    await ana.getByRole('searchbox').fill('give up');
    const entry = ana.locator('.entries li', { hasText: 'give up' }).first();
    await entry.locator('.star').click();
    await entry.locator('.star[aria-pressed=true]').waitFor();
    await ana.reload();
    await ana.locator('.entries li', { hasText: 'give up' }).first().locator('.star[aria-pressed=true]').waitFor();
    assert.deepEqual(app.errors, []);
  });
});

describe('the study guide', () => {
  it('is designed by dragging, stretching and repeating, and is kept', async () => {
    await app.db.query("UPDATE users SET max_lists = 10 WHERE email = 'ana@example.com'");
    const phrases = Array.from({ length: 120 }, (_, i) => `frase ${i}`);
    const book = await newList('En el aeropuerto', phrases);
    const course = (await api(ana, 'post', '/api/courses', { title: 'Inglés para viajar', language: 'en', bookIds: [book] })).id as string;
    await ana.setViewportSize({ width: 1600, height: 950 });
    await ana.goto(`${url}/aprendizajes/${course}`);
    await ana.getByRole('link', { name: 'Guía de estudio' }).click();
    const item = ana.locator('.product', { hasText: 'En el aeropuerto' }).first();
    await item.waitFor();
    // A new guide starts tomorrow, so which days of this week take a bar depends on the day. Next week takes them all.
    const monday = await ana.evaluate(() => {
      const day = new Date();
      day.setDate(day.getDate() + 7 - ((day.getDay() + 6) % 7));
      return new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    });
    await ana.getByLabel('Comienzo', { exact: true }).fill(monday);
    // While one page turns into the next, the pointer touches neither.
    await ana.waitForFunction(() => document.getAnimations().length === 0);
    const area = (await ana.locator('.area').boundingBox())!;
    const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      await ana.mouse.move(from.x, from.y);
      await ana.mouse.down();
      await ana.mouse.move(to.x, to.y, { steps: 8 });
      await ana.mouse.up();
    };
    const middle = async (selector: string) => {
      const box = (await ana.locator(selector).first().boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    // The second day of the week, at 10:00.
    const start = (await item.boundingBox())!;
    await drag({ x: start.x + 40, y: start.y + 20 }, { x: area.x + (area.width / 7) * 1.5, y: area.y + area.height / 6 });
    await ana.locator('.block').waitFor();
    assert.equal(await ana.getByLabel('Hora de comienzo').inputValue(), '10:00');
    await ana.getByLabel('Dedicar (%)').fill('50');
    await ana.getByLabel('Dedicar (%)').press('Tab');
    await see(ana, 'Queda por colocar del 50 al 100 %.');
    await press(ana, 'Colocarlo el día siguiente');
    await ana.waitForFunction(() => [...document.querySelectorAll('.two label')].some((one) => one.textContent?.includes('Empezar') && one.querySelector('input')?.value === '50'));
    assert.equal(await ana.locator('.block').count(), 2);
    // The one left moves to another time by dragging it, and is stretched from its edge.
    await ana.getByLabel('Hora de comienzo').fill('12:00');
    await ana.getByLabel('Hora de comienzo').press('Tab');
    const handle = await middle('.block.now .handle');
    await drag(handle, { x: handle.x, y: handle.y - 200 });
    await ana.waitForFunction(() => [...document.querySelectorAll('.two label')].some((one) => one.textContent?.includes('Dedicar') && Number(one.querySelector('input')?.value) < 50));
    const block = await middle('.block.now');
    await drag(block, { x: block.x, y: block.y + 100 });
    await ana.waitForFunction(() => document.querySelector<HTMLInputElement>('input[type=time]')?.value !== '12:00');
    await press(ana, 'Repetir al día siguiente');
    await see(ana, 'Repetición');
    await press(ana, 'Copiar a la semana siguiente');
    assert.equal(await ana.locator('.block').count(), 3);
    await press(ana, 'Guardar guía');
    await see(ana, 'Guardada');
    await ana.reload();
    await ana.locator('.block').first().waitFor();
    assert.equal(await ana.locator('.block').count(), 3);
    for (const view of ['Día', 'Mes', 'Año', 'Semana']) await press(ana, view);
    await ana.locator('.block').first().click();
    await mkdir(new URL('./results', import.meta.url), { recursive: true });
    await ana.screenshot({ path: 'e2e/results/guia.png' });
    await press(ana, 'Mes');
    await ana.screenshot({ path: 'e2e/results/guia-mes.png' });

    // With a bar for today, the home page says what there is to do.
    const today = await ana.evaluate(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    await ana.getByLabel('Comienzo', { exact: true }).fill(today);
    await press(ana, 'Semana');
    // The button puts it on the first day of the guide in sight, which is today.
    await press(ana, 'Poner En el aeropuerto en el calendario');
    await press(ana, 'Guardar guía');
    await see(ana, '0 % del plan a hoy');
    await ana.goto(`${url}/`);
    const todays = ana.getByRole('region', { name: 'Hoy te toca' });
    await todays.getByText('Para hoy').waitFor();
    await ana.screenshot({ path: 'e2e/results/hoy.png', fullPage: true });
    // Listening to every page does it.
    const { pages } = (await (await ana.request.get(`${url}/api/books/${book}/phrases?page=1`)).json()) as { pages: number };
    for (let page = 1; page <= pages; page++) await api(ana, 'post', '/api/listens', { bookId: book, page, courseId: course });
    await ana.reload();
    await todays.getByText('Hecha a tiempo').first().waitFor();
    await see(ana, '100 % del plan a hoy');
    await ana.goto(`${url}/aprendizajes/${course}/guia`);
    await ana.locator('.block').first().waitFor();
    await press(ana, 'Reorganizar');
    await see(ana, 'Hay cambios sin guardar');
    await ana.screenshot({ path: 'e2e/results/guia-reorganizada.png' });
    await press(ana, 'Guardar guía');
    await see(ana, 'Guardada');
    await ana.setViewportSize({ width: 1280, height: 900 });
    assert.deepEqual(app.errors, []);
  });

  it('is made for a group by whoever made it, and the others see what there is to do', async () => {
    const book = await newList('En el hotel', ['una habitación', 'dos noches']);
    const group = (await api(ana, 'post', '/api/groups', { name: 'Viajeros', language: 'en' })).id as string;
    await api(ana, 'post', `/api/groups/${group}/items`, { bookId: book });
    await api(ana, 'post', `/api/groups/${group}/invites`, { email: 'ben@example.com' });
    await api(ben, 'post', `/api/groups/${group}/accept`, {});
    await ana.setViewportSize({ width: 1600, height: 950 });
    await ana.goto(`${url}/grupos/${group}`);
    await ana.getByRole('link', { name: 'Guía de estudio' }).click();
    await ana.locator('.product', { hasText: 'En el hotel' }).first().waitFor();
    const today = await ana.evaluate(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    await ana.getByLabel('Comienzo', { exact: true }).fill(today);
    await press(ana, 'Poner En el hotel en el calendario');
    await press(ana, 'Guardar guía');
    await see(ana, 'Guardada');
    await ben.goto(`${url}/grupos/${group}`);
    const todays = ben.getByRole('region', { name: 'Hoy te toca' });
    await todays.getByText('Para hoy').waitFor();
    assert.equal(await ben.getByRole('link', { name: 'Guía de estudio' }).count(), 0);
    await ana.setViewportSize({ width: 1280, height: 900 });
    assert.deepEqual(app.errors, []);
  });

  it('turns the email reminder on and off in the account', async () => {
    await ana.goto(`${url}/cuenta`);
    const box = ana.getByRole('checkbox', { name: /Avisarme por correo/ });
    // Reloading before it is saved would show it as it was.
    const saved = ana.waitForResponse((response) => response.url().endsWith('/api/me') && response.request().method() === 'PATCH');
    await box.check();
    assert.equal((await saved).status(), 200);
    await ana.reload();
    await ana.waitForFunction(() => document.querySelector<HTMLInputElement>('input[aria-describedby=reminder-help]')?.checked === true);
    await ana.screenshot({ path: 'e2e/results/aviso.png' });
    await box.uncheck();
    assert.deepEqual(app.errors, []);
  });
});
