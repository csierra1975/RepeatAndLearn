// Every screen, on a phone and on a computer: that it opens with something in it, fits, has no mistakes of
// accessibility that a program can find, and breaks nothing. And the ways of practising the other tests do not go through.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright';
import { situationsSql } from '../server/src/situations.js';
import { ADMIN, start } from './app.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
let ben: Page;
const password = 'una-clave-bien-larga';
/** What there is to open. */
const made = { book: '', activity: '', exercise: '', card: '', course: '', group: '', situation: '', listing: '', teaching: '', ranking: '' };

async function api(page: Page, method: 'get' | 'post' | 'put' | 'patch', path: string, data?: object) {
  const response = await page.request[method](`${url}${path}`, { data });
  assert.ok(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`);
  return response.status() === 204 ? null : response.json();
}

async function enter(page: Page, email: string, publicName: string) {
  await api(page, 'post', '/api/auth/register', { email, password });
  const token = new URL(await app.linkFor(email)).hash.slice(1);
  await api(page, 'post', '/api/auth/register/confirm', { token, password });
  await api(page, 'patch', '/api/me', { publicName });
}

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
const see = (page: Page, text: string | RegExp) => page.getByText(text).first().waitFor();

before(async () => {
  app = await start('e2e_screens', 2);
  url = app.url;
  await app.db.query(await situationsSql(fileURLToPath(new URL('../server/content/situations', import.meta.url))));
  ana = app.page;
  ben = await app.newPage();
  // Ana also administers, so the screens of the administration open too.
  await enter(ana, ADMIN, 'Ana Lectora');
  await enter(ben, 'ben@example.com', 'Ben Viajero');
  const phrases = Array.from({ length: 30 }, (_, i) => `Tengo ${i + 1} maletas`);
  made.book = (await api(ana, 'post', '/api/books', { title: 'En el hotel', level: 'principiante', baseLanguage: 'es', phrasesPerPage: 25, phrases })).bookId;
  const exercises = [{ type: 'elegir', title: 'Señala', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] }];
  const content = JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul', exercises });
  made.activity = (await api(ana, 'post', '/api/activities', { content })).id;
  made.exercise = (await api(ana, 'get', `/api/activities/${made.activity}`)).exercises[0].id;
  made.card = (await api(ana, 'get', '/api/cards?from=es&to=en'))[0].id;
  await api(ana, 'put', `/api/library/cards/${made.card}`);
  made.situation = (await api(ana, 'get', '/api/situations'))[0].id;
  await api(ana, 'put', `/api/library/situations/${made.situation}`);
  made.course = (await api(ana, 'post', '/api/courses', { title: 'Inglés para viajar', language: 'en', bookIds: [made.book, made.situation] })).id;
  await api(ana, 'patch', `/api/courses/${made.course}`, { activityIds: [made.activity], cardIds: [made.card] });
  await api(ana, 'put', `/api/books/${made.book}/market`, { title: 'En el hotel', description: 'Para llegar y dormir', kind: 'personalizado' });
  made.listing = (await app.db.query('SELECT id FROM market_books LIMIT 1')).rows[0].id;
  made.group = (await api(ana, 'post', '/api/groups', { name: 'Viaje de junio', language: 'en' })).id;
  await api(ana, 'post', `/api/groups/${made.group}/items`, { bookId: made.book });
  await api(ana, 'post', `/api/groups/${made.group}/invites`, { email: 'ben@example.com' });
  await api(ben, 'post', `/api/groups/${made.group}/accept`, {});
  for (const [kind, name] of [['teaching', 'Clase de tarde'], ['ranking', 'Liga de junio']] as const) {
    made[kind] = (await api(ana, 'post', '/api/groups', { name, language: 'en', kind })).id;
    await api(ana, 'post', `/api/groups/${made[kind]}/items`, { bookId: made.book });
    await api(ana, 'post', `/api/groups/${made[kind]}/items`, { activityId: made.activity });
    await api(ana, 'post', `/api/groups/${made[kind]}/invites`, { email: 'ben@example.com' });
    await api(ben, 'post', `/api/groups/${made[kind]}/accept`, {});
  }
  const day = new Date().toISOString().slice(0, 10);
  const plan = (kind: string, item: string) => ({ starts: day, ends: day, tasks: [{ day, minute: 600, kind, item, from: 0, to: 100 }] });
  await api(ana, 'put', `/api/courses/${made.course}/plan`, plan('card', made.card));
  await api(ana, 'put', `/api/groups/${made.group}/plan`, plan('book', made.book));
});
after(() => app?.stop());

const SCREENS = () => [
  '/', '/progreso', '/grupos', `/grupos/${made.group}`, `/grupos/${made.group}/guia`, `/grupos/${made.teaching}`, `/grupos/${made.ranking}`, '/repaso',
  '/libros', '/libros?ver=situaciones', '/libros?ver=actividades', '/fichas', '/libros?de=market', '/libros/nuevo',
  `/libros/${made.book}`, `/libros/${made.book}/elegir`, `/libros/${made.book}/editar`, `/libros/${made.book}/oido`,
  `/libros/${made.book}/estadisticas`, `/libros/${made.book}/oido/estadisticas`,
  `/libros/${made.situation}/variaciones`, `/libros/${made.situation}/variaciones/estadisticas`,
  `/libros/${made.situation}/conversacion`, `/libros/${made.situation}/conversacion/estadisticas`,
  '/aprendizajes/nuevo', `/aprendizajes/${made.course}`, `/aprendizajes/${made.course}/editar`, `/aprendizajes/${made.course}/estadisticas`,
  `/aprendizajes/${made.course}/anadir/frases`, `/aprendizajes/${made.course}/anadir/palabras`, `/aprendizajes/${made.course}/tarjetas`,
  `/aprendizajes/${made.course}/guia`, `/fichas/${made.card}`, `/actividades/${made.activity}`, `/actividades/${made.activity}/hacer`,
  `/actividades/${made.activity}/editar`, `/actividades/${made.activity}/ejercicios/${made.exercise}`, '/actividades/nueva',
  `/market/${made.listing}`, '/cuaderno', '/cuaderno?tab=notas', '/cuaderno?tab=vocabulario',
  '/gramatica', '/gramatica?ver=phrasal', '/gramatica?ver=fonetica', '/gramatica/inversion', '/gramatica/irregulares', '/gramatica/fonetica/i-corta',
  '/cuenta', '/admin', '/admin?ver=libros', '/admin?ver=denuncias', '/admin?ver=avisos', '/admin?ver=configuracion', '/admin?ver=historial',
  `/pdf/frases/${made.book}`, `/pdf/ficha/${made.card}`, `/pdf/actividad/${made.activity}`, '/pdf/gramatica/c1',
  '/aviso-legal', '/privacidad', '/cookies', '/condiciones', '/contacto', '/creditos',
  '/como-funciona', '/como-funciona/biblioteca', '/como-funciona/frases', '/como-funciona/aprendizaje', '/como-funciona/grupo',
];

/** Rules that are only good practice, or that the screens do not follow on purpose. */
const LEFT_OUT = {
  // The translation is hidden from the sight, and its button says so.
  'label-content-name-mismatch': { enabled: false },
};

describe('every screen', { concurrency: 2 }, () => {
  const sizes = [{ name: 'phone', width: 390, height: 844 }, { name: 'computer', width: 1366, height: 768 }];
  for (const { name, ...size } of sizes) {
    it(`opens, fits and is accessible on a ${name}`, async () => {
      const page = await app.newPage();
      await page.context().addCookies(await ana.context().cookies());
      await page.setViewportSize(size);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const axe = await readFile(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
      const wrong: string[] = [];
      for (const path of SCREENS()) {
        await page.goto(`${url}${path}`);
        await page.waitForLoadState('networkidle');
        const seen = await page.evaluate(() => ({
          address: location.pathname,
          heading: !!document.querySelector('h1, h2, .sheet, .pdf-bar'),
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          error: [...document.querySelectorAll('[role=alert]')].map((one) => one.textContent?.trim()).filter(Boolean).join(' '),
        }));
        if (seen.address !== path.split('?')[0]) wrong.push(`${path}: goes to ${seen.address}`);
        if (!seen.heading) wrong.push(`${path}: is empty`);
        if (seen.over > 0) wrong.push(`${path}: ${seen.over} px too wide`);
        if (seen.error) wrong.push(`${path}: says «${seen.error}»`);
        await page.evaluate(axe);
        const found = await page.evaluate(async (rules) => {
          const { axe } = window as unknown as { axe: { run(where: Document, options: object): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } };
          const { violations } = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], rules });
          return violations.map((one) => `${one.id} in ${one.nodes.slice(0, 3).map((node) => node.target.join(' ')).join(', ')}`);
        }, LEFT_OUT);
        wrong.push(...found.map((one) => `${path}: ${one}`));
      }
      await page.context().close();
      assert.deepEqual(wrong, []);
      assert.deepEqual(app.errors, []);
    });
  }
});

describe('the other ways of practising', { concurrency: 1 }, () => {
  it('writes what is heard', async () => {
    await ana.goto(`${url}/libros/${made.book}/oido`);
    await see(ana, 'Frase 1 de 25');
    await ana.fill('[name=answer]', 'en Tengo 1 maletas');
    await press(ana, 'Comprobar');
    await ana.locator('.ear .total', { hasText: '100' }).waitFor();
    await press(ana, 'Siguiente frase');
    await see(ana, 'Frase 2 de 25');
    await press(ana, 'No escribir: ver la respuesta');
    await press(ana, 'No');
    await see(ana, 'Frase 3 de 25');
  });

  it('says a phrase with a part changed', async () => {
    await ana.goto(`${url}/libros/${made.situation}/variaciones`);
    await see(ana, /Variación 1 de/);
    await ana.fill('[name=answer]', 'nothing like it');
    await press(ana, 'Comprobar');
    await press(ana, 'Lo que he escrito también vale');
    await see(ana, /Variación 2 de/);
  });

  it('takes a part in a conversation until the end', async () => {
    await ana.goto(`${url}/libros/${made.situation}/conversacion`);
    await ana.locator('.page button', { hasText: /^Soy / }).first().click();
    const end = ana.getByRole('heading', { name: 'Fin del diálogo' });
    const answer = ana.getByRole('button', { name: 'Ya la he dicho: ver la respuesta' });
    for (let turn = 0; turn < 20; turn++) {
      await end.or(answer).first().waitFor();
      if (await end.isVisible()) break;
      await answer.click();
      await press(ana, 'Sí');
    }
    await see(ana, /frases tuyas bien/);
  });

  it('follows the guide of a group from «Hoy te toca», and it is marked by itself', async () => {
    await ben.goto(url);
    const todays = ben.getByRole('region', { name: 'Hoy te toca' });
    await todays.getByRole('link', { name: /En el hotel/ }).click();
    await ben.waitForURL('**/elegir**');
    await ben.getByRole('link', { name: /^Repetir/ }).click();
    await ben.locator('.trainer select').selectOption('ultrarrapido');
    await ben.waitForLoadState('networkidle');
    // The second page has only five phrases.
    await ben.goto(`${url}/libros/${made.book}?pagina=2`);
    await ben.locator('.phrases li').first().waitFor();
    const counted = ben.waitForResponse((response) => response.url().endsWith('/api/listens'), { timeout: 40_000 });
    await ben.locator('button.play').click();
    assert.equal((await counted).status(), 204);
    const done = (await api(ben, 'get', `/api/groups/${made.group}/plan/progress`)).progress.tasks[0].done;
    assert.equal(done, 17);
    // Whoever did not make the group is told who can change its guide.
    await ben.goto(`${url}/grupos/${made.group}/guia`);
    await see(ben, 'La guía de un grupo la diseña quien lo creó.');
    assert.deepEqual(app.errors, []);
  });
});
