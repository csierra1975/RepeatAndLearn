// An aprendizaje from start to end, the other ways of practising and what is said about what has been done.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright';
import { situationsSql } from '../server/src/situations.js';
import { start } from './app.js';
import { allowMore, api, confirm, enter, gone, newList, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
let book = '';
let course = '';

before(async () => {
  app = await start('e2e_courses', 8);
  url = app.url;
  await app.db.query(await situationsSql(fileURLToPath(new URL('../server/content/situations', import.meta.url))));
  await allowMore(app);
  ana = app.page;
  await enter(app, ana, 'ana@example.com', 'Ana Lectora');
  book = await newList(app, ana, 'En el hotel', ['Tengo una reserva.', 'La llave no funciona.', '¿Hay desayuno?']);
  const exercises = [{ type: 'elegir', title: 'Señala', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] }];
  await api(app, ana, 'post', '/api/activities', { content: JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul', exercises }) });
  const card = (await api(app, ana, 'get', '/api/cards?from=es&to=en'))[0].id;
  await api(app, ana, 'put', `/api/library/cards/${card}`);
  await api(app, ana, 'put', `/api/library/situations/${(await api(app, ana, 'get', '/api/situations'))[0].id}`);
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana })));

/** What is asked of the server while something is done, which has to go well. */
async function saved(method: string, path: RegExp, work: () => Promise<unknown>) {
  const answer = ana.waitForResponse((response) => response.request().method() === method && path.test(new URL(response.url()).pathname));
  await work();
  assert.ok((await answer).ok(), `${method} ${path}`);
}
const contents = async () => api(app, ana, 'get', `/api/courses/${course}`);

describe('an aprendizaje', { concurrency: 1 }, () => {
  it('is created, saying what is missing', async () => {
    await ana.goto(`${url}/aprendizajes/nuevo`);
    await press(ana, 'Crear el aprendizaje');
    await see(ana, 'Escribe un título.');
    await press(ana, 'Inglés');
    await ana.fill('[name=title]', 'Para viajar');
    await press(ana, 'Crear el aprendizaje');
    await ana.waitForURL((where) => /\/aprendizajes\/(?!nuevo)[^/]+$/.test(where.pathname));
    course = ana.url().split('/').at(-1)!;
  });

  it('changes its name and level', async () => {
    await ana.getByRole('link', { name: 'Cambiar el título o el nivel' }).click();
    // The form is filled in when what there was arrives.
    await ana.waitForFunction(() => document.querySelector<HTMLInputElement>('[name=title]')?.value === 'Para viajar');
    await ana.fill('[name=title]', 'Para el viaje');
    await ana.locator('[name=level]').selectOption({ index: 1 });
    await press(ana, 'Guardar');
    await ana.getByRole('heading', { name: 'Para el viaje', level: 1 }).waitFor();
  });

  it('takes lists, situations, activities and fichas of the library', async () => {
    for (const [link, name] of [['Añadir frases', 'En el hotel'], ['Añadir actividades', 'En la tienda'], ['Añadir fichas', ''], ['Añadir situaciones', '']] as const) {
      await ana.goto(`${url}/aprendizajes/${course}`);
      await ana.getByRole('link', { name: link }).click();
      const add = ana.getByRole('button', { name: new RegExp(`^Añadir ${name}`) }).first();
      await saved('PATCH', /\/api\/courses\//, async () => {
        await add.click();
        const warning = ana.locator('dialog[open]');
        if (await warning.waitFor({ timeout: 1000 }).then(() => true, () => false)) await press(ana, 'Sí, añadir');
      });
    }
    const now = await contents();
    assert.deepEqual([now.books.length, now.activities.length, now.fichas.length], [2, 1, 1]);
  });

  it('takes words and expressions, all of a level or one by one', async () => {
    await ana.goto(`${url}/aprendizajes/${course}/anadir/palabras`);
    const pack = ana.locator('section.panel').first();
    await saved('PATCH', /\/api\/courses\//, () => pack.getByRole('button', { name: /^Añadir los/ }).click());
    await pack.getByRole('button', { name: 'Quitar' }).waitFor();
    await saved('PATCH', /\/api\/courses\//, () => pack.getByRole('button', { name: 'Quitar' }).click());
    await pack.getByRole('button', { name: /^Añadir los/ }).waitFor();
    await pack.getByText('Ver y elegir uno a uno').click();
    // They come all marked: the ones already known are taken off.
    await pack.locator('.choice input').first().uncheck();
    await saved('PATCH', /\/api\/courses\//, () => pack.getByRole('button', { name: /^Guardar/ }).click());
    assert.ok((await contents()).expressions.length >= 1);
  });

  it('gives the cards of the day, and remembers what was known', async () => {
    await ana.goto(`${url}/aprendizajes/${course}`);
    await ana.getByRole('link', { name: 'Practicar con tarjetas' }).click();
    for (const answer of ['La sabía', 'No la sabía']) {
      await press(ana, 'Ver la respuesta');
      await press(ana, 'Escuchar').catch(() => ana.getByRole('button', { name: /Escuchar/ }).click());
      await saved('POST', /\/study$/, () => press(ana, answer));
    }
  });

  it('shows its statistics, also of a list practised inside it', async () => {
    await ana.goto(`${url}/libros/${book}?aprendizaje=${course}`);
    await press(ana, 'Corregir mi voz');
    await ana.waitForLoadState('networkidle');
    app.heard.push('en Tengo una reserva.', 'banana', 'banana');
    await ana.locator('button.play').click();
    await ana.locator('.summary', { hasText: '1 de 3 frases bien' }).waitFor({ timeout: 30_000 });
    await ana.getByRole('link', { name: 'Ver estadísticas' }).click();
    await ana.waitForURL('**/estadisticas**');
    await see(ana, 'de 3 frases ya te salen bien');
    await ana.goto(`${url}/aprendizajes/${course}/estadisticas`);
    await ana.locator('h1').waitFor();
    await see(ana, 'En el hotel');
  });

  it('deletes its study guide', async () => {
    const day = new Date().toISOString().slice(0, 10);
    await api(app, ana, 'put', `/api/courses/${course}/plan`, { starts: day, ends: day, tasks: [{ day, minute: 600, kind: 'book', item: book, from: 0, to: 100 }] });
    await ana.setViewportSize({ width: 1600, height: 950 });
    await ana.goto(`${url}/aprendizajes/${course}/guia`);
    await ana.locator('.block').waitFor();
    await press(ana, 'Borrar la guía');
    await confirm(ana, 'Borrar la guía');
    await ana.locator('.block').waitFor({ state: 'detached' });
    assert.equal((await app.db.query('SELECT 1 FROM study_plans WHERE course_id = $1', [course])).rowCount, 0);
    await ana.setViewportSize({ width: 1280, height: 900 });
  });

  it('lets everything be taken out, asking first', async () => {
    await ana.goto(`${url}/aprendizajes/${course}`);
    for (const region of ['Frases', 'Actividades', 'Fichas', 'Palabras y expresiones']) {
      const bins = ana.getByRole('region', { name: region, exact: true }).locator('button.bin');
      await bins.first().waitFor();
      const before = await bins.count();
      assert.ok(before > 0, region);
      await bins.first().click();
      await saved('PATCH', /\/api\/courses\//, () => confirm(ana, 'Quitar'));
      await ana.waitForFunction(
        ([label, total]) => document.querySelectorAll(`section[aria-label="${label}"] button.bin`).length === Number(total),
        [region, String(before - 1)],
      );
    }
    const now = await contents();
    assert.deepEqual([now.activities.length, now.fichas.length], [0, 0]);
  });

  it('is deleted, and what it had is kept', async () => {
    await press(ana, 'Borrar el aprendizaje');
    await ana.locator('dialog[open]').getByRole('button', { name: 'Borrar el aprendizaje' }).click();
    await ana.waitForURL((where) => where.pathname === '/');
    await gone(ana, 'Para el viaje');
    assert.equal((await ana.request.get(`${url}/api/courses/${course}`)).status(), 404);
    await ana.goto(`${url}/libros`);
    await see(ana, 'En el hotel');
    assert.deepEqual(app.errors, []);
  });
});

describe('the other ways of practising a list', { concurrency: 1 }, () => {
  const open = async () => {
    await ana.goto(`${url}/libros/${book}`);
    await ana.locator('.phrases li').nth(2).waitFor();
  };
  const fast = async () => {
    await ana.locator('.trainer select').selectOption('ultrarrapido');
    await ana.waitForLoadState('networkidle');
  };
  const listening = async () => {
    if (await ana.getByRole('button', { name: 'Solo escuchar' }).first().getAttribute('aria-pressed') !== 'true') await press(ana, 'Solo escuchar');
  };

  it('mixes some phrases at random', async () => {
    await open();
    await listening();
    await press(ana, 'Al azar');
    await ana.getByRole('spinbutton', { name: 'Cuántas frases' }).first().fill('2');
    await ana.getByRole('spinbutton', { name: 'Cuántas frases' }).first().press('Tab');
    await see(ana, '2 de 3 frases, mezcladas');
    await press(ana, 'Mezclar otra vez');
    await press(ana, 'En orden');
    await ana.locator('.phrases li').nth(2).waitFor();
  });

  it('brings only the ones that are due today', async () => {
    await press(ana, /^Repaso de hoy/);
    await ana.locator('.phrases li').first().waitFor().catch(() => {});
    await press(ana, 'En orden');
    await ana.locator('.phrases li').nth(2).waitFor();
  });

  it('asks whether each one came out, and keeps what is answered', async () => {
    await open();
    await listening();
    await press(ana, 'Ponerme nota');
    await fast();
    await ana.locator('button.play').first().click();
    for (const answer of ['Sí', 'Casi', 'No']) {
      await ana.getByRole('group', { name: '¿Te ha salido?' }).waitFor({ timeout: 30_000 });
      await saved('POST', /\/api\/self-grade$/, () => press(ana, answer));
    }
    await press(ana, 'Ponerme nota');
  });

  it('takes the seconds to think that each one chooses, and says the phrase again', async () => {
    await open();
    await saved('PATCH', /\/api\/me$/, () => ana.locator('.trainer select').selectOption('personalizado'));
    await saved('PATCH', /\/api\/me$/, async () => {
      await ana.getByRole('spinbutton', { name: 'Segundos para pensar' }).fill('1.5');
      await ana.getByRole('spinbutton', { name: 'Segundos para pensar' }).press('Tab');
    });
    await press(ana, 'Repetir frase');
    await ana.reload();
    assert.equal(await ana.getByRole('spinbutton', { name: 'Segundos para pensar' }).inputValue(), '1.5');
    await fast();
  });

  it('corrects and deletes a phrase without leaving, and looks its words up', async () => {
    await open();
    const row = (text: string) => ana.locator('.phrases > li', { hasText: text });
    const menu = async (text: string, option: string) => {
      await row(text).locator('summary').click();
      await row(text).getByRole('button', { name: option }).click();
    };
    await menu('Tengo una reserva.', 'Significado de las palabras');
    await ana.locator('dialog[open] button', { hasText: 'reserva' }).first().click();
    const card = ana.locator('dialog.word-card[open]');
    await card.getByRole('heading', { name: 'reserva' }).waitFor();
    await card.getByRole('button', { name: 'Cerrar' }).click();
    await ana.locator('dialog[open]').getByRole('button', { name: 'Cerrar' }).click().catch(() => {});

    await menu('Tengo una reserva.', 'Ver en la gramática');
    await ana.getByRole('heading', { name: 'En la gramática' }).waitFor();
    await ana.locator('dialog[open]').getByRole('button', { name: 'Cerrar' }).click();

    await menu('Tengo una reserva.', 'Corregir');
    await ana.fill('dialog[open] textarea[name=es]', 'Tengo dos reservas.');
    await confirm(ana, 'Guardar');
    await row('Tengo dos reservas.').waitFor();
    await menu('¿Hay desayuno?', 'Borrar');
    await confirm(ana, 'Borrar');
    await gone(ana, '¿Hay desayuno?');
    await ana.reload();
    await row('Tengo dos reservas.').waitFor();
    assert.equal(await ana.locator('.phrases > li').count(), 2);
  });

  it('goes through «Oído», Variaciones and the statistics of each way', async () => {
    const situation = (await api(app, ana, 'get', '/api/situations'))[0].id;
    const course = (await api(app, ana, 'post', '/api/courses', { title: 'Inglés', language: 'en', bookIds: [book, situation] })).id;
    await ana.goto(`${url}/libros/${book}/oido?aprendizaje=${course}`);
    await ana.fill('[name=answer]', 'nothing');
    await saved('POST', /\/api\/ear$/, () => press(ana, 'Comprobar'));
    for (const path of [`/libros/${book}/oido/estadisticas`, `/libros/${situation}/variaciones/estadisticas`, `/libros/${situation}/conversacion/estadisticas`, '/progreso']) {
      await ana.goto(`${url}${path}?aprendizaje=${course}`);
      await ana.locator('h1').first().waitFor();
    }
  });

  it('shows the time studied, by week, month and year', async () => {
    const day = await ana.evaluate(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    await api(app, ana, 'post', '/api/study-time', { day, entries: [{ kind: 'hablar', item: book, seconds: 1200 }] });
    await ana.goto(`${url}/progreso`);
    await see(ana, /20 min/);
    for (const period of await ana.getByRole('group', { name: 'Cuánto tiempo se ve' }).getByRole('button').all()) {
      const name = (await period.innerText()).trim();
      await period.click();
      await ana.getByRole('button', { name, exact: true, pressed: true }).waitFor();
    }
    await press(ana, 'Antes');
    await press(ana, 'Después');
    assert.deepEqual(app.errors, []);
  });
});

describe('a situation of the library', () => {
  it('is taken out of one’s own', async () => {
    await ana.goto(`${url}/libros?ver=situaciones`);
    const out = ana.locator('button.take-out').first();
    const name = (await out.getAttribute('aria-label'))!;
    await out.click();
    await saved('DELETE', /\/api\/library\/situations\//, () => confirm(ana, 'Quitar'));
    await ana.getByRole('button', { name, exact: true }).waitFor({ state: 'detached' });
  });
});
