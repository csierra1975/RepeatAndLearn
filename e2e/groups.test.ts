// What ends or is undone between people: groups, and the lists and activities of the market once they change.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { start } from './app.js';
import { allowMore, api, confirm, enter, gone, newList, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
let ben: Page;

before(async () => {
  app = await start('e2e_groups', 3);
  url = app.url;
  await allowMore(app);
  ana = app.page;
  ben = await app.newPage();
  await enter(app, ana, 'ana@example.com', 'Ana Lectora');
  await enter(app, ben, 'ben@example.com', 'Ben Viajero');
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana, ben })));

describe('a group that changes', { concurrency: 1 }, () => {
  let group = '';
  const invite = async () => {
    await ana.fill('[name=email]', 'ben@example.com');
    await press(ana, 'Invitar');
    await see(ana, 'sin contestar');
  };

  it('takes an invitation back before it is answered', async () => {
    group = (await api(app, ana, 'post', '/api/groups', { name: 'Viaje de junio', language: 'en' })).id;
    await ana.goto(`${url}/grupos/${group}`);
    await invite();
    await ben.goto(`${url}/grupos`);
    await see(ben, 'Ana Lectora te invita a «Viaje de junio»');
    await press(ana, 'Anular la invitación a ben@example.com');
    await gone(ana, 'sin contestar');
    await ben.reload();
    await see(ben, /Todavía no estás en ningún grupo/);
    assert.equal(await ben.getByText('te invita a').count(), 0);
  });

  it('can be refused, and whoever invited sees it', async () => {
    await invite();
    await ben.goto(`${url}/grupos`);
    await press(ben, 'Rechazar');
    await gone(ben, /te invita a/);
    await see(ben, /Todavía no estás en ningún grupo/);
    await ana.reload();
    await see(ana, 'Ana Lectora');
    assert.equal(await ana.getByText('sin contestar').count(), 0);
    assert.equal(await ana.getByText('Ben Viajero').count(), 0);
  });

  it('lets one of several invitations be chosen', async () => {
    const other = (await api(app, ana, 'post', '/api/groups', { name: 'Liga', language: 'en', kind: 'ranking' })).id;
    await api(app, ana, 'post', `/api/groups/${group}/invites`, { email: 'ben@example.com' });
    await api(app, ana, 'post', `/api/groups/${other}/invites`, { email: 'ben@example.com' });
    await ben.goto(`${url}/grupos`);
    await see(ben, 'Tienes 2 invitaciones');
    await press(ben, 'Ver');
    const dialog = ben.locator('dialog[open]');
    await dialog.locator('li', { hasText: 'Liga' }).getByRole('button', { name: 'Rechazar' }).click();
    await dialog.locator('li', { hasText: 'Liga' }).waitFor({ state: 'detached' });
    const { groups, invites } = await api(app, ben, 'get', '/api/groups');
    assert.deepEqual([groups.length, invites.map((one: { name: string }) => one.name)], [0, ['Viaje de junio']]);
    await api(app, ben, 'post', `/api/groups/${group}/accept`, {});
  });

  it('stops sharing a list', async () => {
    const book = await newList(app, ana, 'En el hotel', ['Tengo una reserva.']);
    await api(app, ana, 'post', `/api/groups/${group}/items`, { bookId: book });
    await ben.goto(`${url}/grupos/${group}`);
    await see(ben, 'En el hotel');
    await ana.goto(`${url}/grupos/${group}`);
    await press(ana, 'Quitar del grupo En el hotel');
    await confirm(ana, 'Quitar');
    await see(ana, /Todavía no hay nada/);
    await ben.reload();
    await see(ben, /Todavía no hay nada/);
    assert.equal((await ben.request.get(`${url}/api/books/${book}`)).status(), 404);
    // It was taken out of the group only.
    await ana.goto(`${url}/libros`);
    await see(ana, 'En el hotel');
  });

  it('deletes its study guide, and nobody has anything to do', async () => {
    const book = await newList(app, ana, 'En el aeropuerto', ['¿Dónde está la puerta?']);
    await api(app, ana, 'post', `/api/groups/${group}/items`, { bookId: book });
    const day = new Date().toISOString().slice(0, 10);
    await api(app, ana, 'put', `/api/groups/${group}/plan`, { starts: day, ends: day, tasks: [{ day, minute: 600, kind: 'book', item: book, from: 0, to: 100 }] });
    await ben.goto(`${url}/grupos/${group}`);
    await ben.getByRole('region', { name: 'Hoy te toca' }).waitFor();
    await ana.setViewportSize({ width: 1600, height: 950 });
    await ana.goto(`${url}/grupos/${group}/guia`);
    await ana.locator('.block').waitFor();
    await press(ana, 'Borrar la guía');
    await confirm(ana, 'Borrar la guía');
    await ana.locator('.block').waitFor({ state: 'detached' });
    await ana.setViewportSize({ width: 1280, height: 900 });
    await ben.reload();
    await see(ben, 'En el aeropuerto');
    assert.equal(await ben.getByRole('region', { name: 'Hoy te toca' }).count(), 0);
    assert.equal((await app.db.query('SELECT 1 FROM study_plans WHERE group_id = $1', [group])).rowCount, 0);
  });

  it('is left by whoever wants', async () => {
    await ben.goto(`${url}/grupos/${group}`);
    await press(ben, 'Salir del grupo');
    await ben.locator('dialog[open]').getByRole('button', { name: 'Salir', exact: true }).click();
    await ben.waitForURL('**/grupos');
    await see(ben, /Todavía no estás en ningún grupo/);
    await ana.goto(`${url}/grupos/${group}`);
    await see(ana, 'Ana Lectora');
    assert.equal(await ana.getByText('Ben Viajero').count(), 0);
  });

  it('is deleted by whoever made it, for everybody', async () => {
    await api(app, ana, 'post', `/api/groups/${group}/invites`, { email: 'ben@example.com' });
    await api(app, ben, 'post', `/api/groups/${group}/accept`, {});
    await ana.reload();
    await press(ana, 'Borrar grupo');
    await ana.locator('dialog[open]').getByRole('button', { name: 'Borrar', exact: true }).click();
    await ana.waitForURL('**/grupos');
    await see(ana, 'Liga');
    assert.equal(await ana.getByText('Viaje de junio').count(), 0);
    await ben.goto(`${url}/grupos`);
    await see(ben, /Todavía no estás en ningún grupo/);
    // What was shared is still whose it was.
    await ana.goto(`${url}/libros`);
    await see(ana, 'En el aeropuerto');
  });
});

describe('what is published and changes', { concurrency: 1 }, () => {
  let book = '';
  let copy = '';
  let listing = '';
  const correct = async (from: string, to: string) => {
    await ana.goto(`${url}/libros/${book}/editar`);
    await ana.locator('.entries li', { hasText: from }).getByRole('button', { name: 'Corregir' }).click();
    await ana.fill('.entries [name=source]', to);
    await ana.locator('.entries form').getByRole('button', { name: 'Guardar' }).click();
    await ana.locator('.entries strong', { hasText: to }).waitFor();
    await press(ana, 'Publicar los cambios');
    await ana.getByRole('button', { name: 'Publicar los cambios' }).waitFor({ state: 'detached' });
  };

  before(async () => {
    book = await newList(app, ana, 'En la estación', ['Un billete, por favor.', '¿A qué hora sale?']);
    await api(app, ana, 'put', `/api/books/${book}/market`, { title: 'En la estación', description: 'Para coger el tren', kind: 'personalizado' });
    listing = (await app.db.query("SELECT id FROM market_books WHERE title = 'En la estación'")).rows[0].id;
    copy = (await api(app, ben, 'post', `/api/market/${listing}/copy`)).bookId;
  });

  it('offers the changes to whoever added the list, who takes them', async () => {
    await correct('Un billete, por favor.', 'Dos billetes, por favor.');
    await ben.goto(`${url}/libros`);
    await see(ben, 'Hay cambios');
    await ben.locator('.progress-card', { hasText: 'En la estación' }).click();
    await see(ben, 'Ana Lectora ha cambiado estas frases');
    await press(ben, 'Actualizar mis frases');
    await gone(ben, 'Ana Lectora ha cambiado estas frases');
    await ben.locator('.entries strong', { hasText: 'Dos billetes, por favor.' }).waitFor();
  });

  it('leaves the list as it was for whoever does not want them', async () => {
    await correct('¿A qué hora sale?', '¿Cuándo sale?');
    await ben.goto(`${url}/libros/${copy}/editar`);
    await press(ben, 'Dejarlo como está');
    await ben.getByRole('button', { name: 'Dejarlo como está' }).waitFor({ state: 'detached' });
    await ben.locator('.entries strong', { hasText: '¿A qué hora sale?' }).waitFor();
    await ben.goto(`${url}/libros`);
    await see(ben, 'En la estación');
    assert.equal(await ben.getByText('Hay cambios').count(), 0);
  });

  it('lets a review be changed and deleted', async () => {
    await api(app, ben, 'put', `/api/market/${listing}/review`, { stars: 2, comment: 'Le faltan frases' });
    await ben.goto(`${url}/market/${listing}`);
    await press(ben, 'Cambiar mi valoración');
    await ben.locator('dialog[open] .pick label').nth(4).click();
    await ben.fill('dialog[open] [name=comment]', 'Ahora está completa');
    await confirm(ben, 'Publicar');
    await see(ben, 'Ahora está completa');
    assert.equal(await ben.getByText('Le faltan frases').count(), 0);
    await press(ben, 'Borrar mi reseña');
    await see(ben, 'Todavía no hay reseñas.');
    await ana.goto(`${url}/market/${listing}`);
    await see(ana, 'Sin valorar todavía.');
  });

  it('takes a list of the market out of one’s own', async () => {
    await ben.goto(`${url}/libros/${copy}/elegir`);
    await press(ben, 'Quitar');
    await ben.locator('dialog[open]').getByRole('button', { name: 'Quitar', exact: true }).click();
    await ben.waitForURL((where) => where.pathname === '/libros');
    await see(ben, /Crea tu primera lista/);
    assert.equal((await ben.request.get(`${url}/api/books/${copy}`)).status(), 404);
  });

  it('takes an activity off the market, and whoever added it takes it out of their own', async () => {
    const exercises = [{ type: 'elegir', title: 'Señala', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] }];
    const content = JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul', exercises });
    const activity = (await api(app, ana, 'post', '/api/activities', { content })).id;
    await api(app, ana, 'put', `/api/activities/${activity}/market`);
    await ben.goto(`${url}/libros?ver=actividades&de=market`);
    await press(ben, 'Añadir En la tienda');
    await confirm(ben, 'Sí, añadir');
    await ana.goto(`${url}/actividades/${activity}`);
    await press(ana, 'Despublicar');
    await confirm(ana, 'Despublicar');
    await ana.getByRole('button', { name: 'Publicar en el market' }).waitFor();
    await ben.reload();
    await ben.locator('.add-ready').first().waitFor();
    assert.equal(await ben.getByText('En la tienda').count(), 0);
    await ben.goto(`${url}/libros?ver=actividades`);
    await press(ben, 'Quitar En la tienda');
    await confirm(ben, 'Quitar');
    await see(ben, /Todavía no tienes ninguna/);
    assert.deepEqual(app.errors, []);
  });
});
