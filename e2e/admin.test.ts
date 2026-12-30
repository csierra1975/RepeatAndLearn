// The administration, what people report or tell, and the account itself: from the code of the email to deleting it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { ADMIN, start } from './app.js';
import { api, confirm, enter, gone, newList, PASSWORD, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
let ben: Page;
let listing = '';

before(async () => {
  app = await start('e2e_admin', 4);
  url = app.url;
  ana = app.page;
  ben = await app.newPage();
  await enter(app, ana, ADMIN, 'Ana Lectora');
  await enter(app, ben, 'ben@example.com', 'Ben Viajero');
  const book = await newList(app, ben, 'En el hotel', ['Tengo una reserva.']);
  await api(app, ben, 'put', `/api/books/${book}/market`, { title: 'En el hotel', description: 'Para llegar y dormir', kind: 'personalizado' });
  listing = (await app.db.query('SELECT id FROM market_books')).rows[0].id;
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana, ben })));

const signIn = async (page: Page, email: string, password = PASSWORD) => {
  await page.goto(`${url}/entrar`);
  await page.fill('[name=email]', email);
  await page.fill('[name=password]', password);
  await press(page, 'Entrar');
};
const home = (page: Page) => page.waitForURL((where) => where.pathname === '/');

describe('entering and leaving', { concurrency: 1 }, () => {
  it('closes the session', async () => {
    await ben.goto(url);
    await press(ben, 'Salir');
    await ben.waitForURL('**/entrar');
    assert.equal((await ben.request.get(`${url}/api/me`)).status(), 401);
  });

  it('says when the password is wrong, and enters with the right one', async () => {
    await signIn(ben, 'ben@example.com', 'esta-no-es-la-clave');
    await see(ben, /El correo o la contraseña no son correctos/);
    await signIn(ben, 'ben@example.com');
    await home(ben);
  });

  it('asks who administers for the code of the email', async () => {
    await ana.goto(url);
    await press(ana, 'Salir');
    await ana.waitForURL('**/entrar');
    app.mails.length = 0;
    await signIn(ana, ADMIN);
    await ana.getByRole('heading', { name: 'Escribe el código' }).waitFor();
    const code = app.mails.at(-1)!.text.match(/\d{6}/)![0];
    await ana.fill('[name=code]', code === '000000' ? '111111' : '000000');
    await press(ana, 'Entrar');
    await ana.locator('[role=alert]', { hasText: /\S/ }).waitFor();
    assert.equal((await ana.request.get(`${url}/api/me`)).status(), 401);
    await ana.fill('[name=code]', code);
    await press(ana, 'Entrar');
    await home(ana);
  });
});

describe('the administration', { concurrency: 1 }, () => {
  const user = (page: Page, email: string) => page.locator('.entries > li', { hasText: email });

  it('is only for who administers', async () => {
    await ben.goto(`${url}/admin`);
    await home(ben);
  });

  it('finds an account, blocks it and lets it publish again', async () => {
    await ana.goto(`${url}/admin`);
    await user(ana, 'ben@example.com').waitFor();
    await ana.getByRole('searchbox').fill('ben@');
    await user(ana, ADMIN).waitFor({ state: 'detached' });
    await press(ana, 'Bloquear');
    await user(ana, 'ben@example.com').getByText('Bloqueado').waitFor();
    await ben.goto(`${url}/cuenta`);
    await see(ben, /Tu cuenta está bloqueada para publicar/);
    await press(ana, 'Desbloquear');
    await ana.getByRole('button', { name: 'Bloquear', exact: true }).waitFor();
    await ben.reload();
    await see(ben, 'ben@example.com');
    assert.equal(await ben.getByText(/Tu cuenta está bloqueada/).count(), 0);
  });

  it('makes somebody an administrator, and stops them being one', async () => {
    await press(ana, 'Hacer administrador');
    await press(ana, 'Sí, hacer administrador');
    await user(ana, 'ben@example.com').getByText('Administrador', { exact: true }).waitFor();
    // Their sessions were started without the second step, so they are closed.
    await ben.goto(`${url}/admin`);
    await ben.waitForURL('**/entrar');
    app.mails.length = 0;
    await signIn(ben, 'ben@example.com');
    await ben.getByRole('heading', { name: 'Escribe el código' }).waitFor();
    await ben.fill('[name=code]', app.mails.at(-1)!.text.match(/\d{6}/)![0]);
    await press(ben, 'Entrar');
    await home(ben);
    await ben.goto(`${url}/admin`);
    await user(ben, ADMIN).waitFor();
    // The configuration is for the superadministrator only.
    assert.equal(await ben.getByRole('link', { name: 'Configuración' }).count(), 0);
    await press(ana, 'Quitar administrador');
    await ana.getByRole('button', { name: 'Hacer administrador' }).waitFor();
    await ben.goto(`${url}/admin`);
    await home(ben);
  });

  it('gives one account its own limits', async () => {
    await press(ana, 'Límites de ben@example.com');
    await ana.fill('[name=lists]', '1');
    await press(ana, 'Guardar límites');
    await user(ana, 'ben@example.com').getByText('Límites propios').waitFor();
    await ben.goto(`${url}/libros`);
    await ben.locator('.callout').waitFor();
    assert.equal(await ben.getByRole('link', { name: 'Crear una lista de frases' }).count(), 0);
    await press(ana, 'Límites de ben@example.com');
    await ana.fill('[name=lists]', '');
    await press(ana, 'Guardar límites');
    await user(ana, 'ben@example.com').getByText('Límites propios').waitFor({ state: 'detached' });
    await ben.reload();
    await ben.getByRole('link', { name: 'Crear una lista de frases' }).waitFor();
  });

  it('hides a list of the market and shows it again', async () => {
    await ana.goto(`${url}/admin?ver=libros`);
    await press(ana, 'Ocultar del market');
    await see(ana, 'Oculto');
    await ben.goto(`${url}/libros?ver=market`);
    await see(ben, /Todavía no hay listas publicadas/);
    await press(ana, 'Volver a mostrar');
    await ana.getByRole('button', { name: 'Ocultar del market' }).waitFor();
    await ben.reload();
    await ben.locator('.market-card', { hasText: 'En el hotel' }).waitFor();
  });

  it('changes the limits and the speeds of everybody', async () => {
    await ana.goto(`${url}/admin?ver=configuracion`);
    await ana.fill('[name=quota-lists]', '7');
    await ana.getByRole('region', { name: 'Límites' }).getByRole('button', { name: 'Guardar' }).click();
    await see(ana, 'Guardado.');
    const paces = ana.getByRole('region', { name: 'Velocidad al practicar' });
    const pace = paces.locator('input').first();
    await pace.fill('3.5');
    await paces.getByRole('button', { name: 'Guardar' }).click();
    await paces.getByText('Guardado.').waitFor();
    await ana.reload();
    await ana.waitForFunction(() => document.querySelector<HTMLInputElement>('[name=quota-lists]')?.value === '7');
    assert.equal(await pace.inputValue(), '3.5');
    assert.equal((await api(app, ben, 'get', '/api/quotas')).lists.max, 7);
  });

  it('closes the door to new accounts, and opens it', async () => {
    const limits = ana.getByRole('region', { name: 'Límites' });
    await limits.getByRole('checkbox', { name: 'Limitar el número de usuarios' }).check();
    await ana.fill('[name=users]', '2');
    await limits.getByRole('button', { name: 'Guardar' }).click();
    await limits.getByText('Guardado.').waitFor();
    const visitor = await app.newPage();
    await visitor.goto(`${url}/entrar`);
    await press(visitor, 'Crear una cuenta nueva');
    await visitor.locator('app-full-notice').waitFor();
    assert.equal(await visitor.locator('[name=email]').count(), 0);
    await limits.getByRole('checkbox', { name: 'Limitar el número de usuarios' }).uncheck();
    await limits.getByRole('button', { name: 'Guardar' }).click();
    await limits.getByText('Guardado.').waitFor();
    await visitor.reload();
    await press(visitor, 'Crear una cuenta nueva');
    await visitor.locator('[name=email]').waitFor();
    await visitor.context().close();
  });

  it('writes down what has been decided', async () => {
    await ana.goto(`${url}/admin?ver=historial`);
    await ana.locator('.entries strong').first().waitFor();
    // Blocking, unblocking, making and unmaking an administrator, hiding, showing and the settings.
    const shown = await ana.locator('.entries > li').count();
    assert.ok(shown >= 8, `${shown} things written down`);
    await see(ana, 'ben@example.com');
  });
});

describe('what people report and tell', { concurrency: 1 }, () => {
  const report = (page: Page, text: string) => page.locator('.entries > li', { hasText: text });

  it('hides a list that is reported', async () => {
    await ana.goto(`${url}/market/${listing}`);
    await press(ana, 'Denunciar');
    await ana.fill('[name=reason]', 'Tiene datos personales');
    await confirm(ana, 'Enviar');
    await ana.goto(`${url}/admin?ver=denuncias`);
    await report(ana, 'Tiene datos personales').getByRole('button', { name: 'Ocultar' }).click();
    await report(ana, 'En el hotel').getByRole('button', { name: 'Volver a mostrar' }).click();
    await gone(ana, 'Tiene datos personales');
    assert.equal((await ben.request.get(`${url}/api/market/${listing}`)).status(), 200);
  });

  it('leaves a review that is reported as it was', async () => {
    const book = await newList(app, ana, 'En el tren', ['Un billete, por favor.']);
    await api(app, ana, 'put', `/api/books/${book}/market`, { title: 'En el tren', description: 'Para viajar', kind: 'personalizado' });
    const mine = (await app.db.query("SELECT id FROM market_books WHERE title = 'En el tren'")).rows[0].id;
    await api(app, ben, 'post', `/api/market/${mine}/copy`);
    await api(app, ben, 'put', `/api/market/${mine}/review`, { stars: 1, comment: 'No me ha gustado' });
    await ana.goto(`${url}/market/${mine}`);
    await press(ana, 'Denunciar esta reseña');
    await ana.fill('[name=reason]', 'No es justa');
    await confirm(ana, 'Enviar');
    await ana.goto(`${url}/admin?ver=denuncias`);
    await report(ana, 'No me ha gustado').getByRole('button', { name: 'Dejarlo como está' }).click();
    await see(ana, 'No hay nada denunciado.');
    await ben.goto(`${url}/market/${mine}`);
    await see(ben, 'No me ha gustado');
  });

  it('hides an activity that is reported', async () => {
    const exercises = [{ type: 'elegir', title: 'Señala', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] }];
    const content = JSON.stringify({ formatVersion: 1, kind: 'actividad', title: 'En la tienda', level: 'A1', language: 'en', color: 'azul', exercises });
    const activity = (await api(app, ana, 'post', '/api/activities', { content })).id;
    await api(app, ana, 'put', `/api/activities/${activity}/market`);
    await ben.goto(`${url}/libros?ver=actividades&de=market`);
    await press(ben, 'Denunciar En la tienda');
    await ben.fill('[name=reason]', 'Está copiada');
    await confirm(ben, 'Enviar');
    await ana.goto(`${url}/admin?ver=denuncias`);
    await report(ana, 'Está copiada').getByRole('button', { name: 'Ocultar' }).click();
    await report(ana, 'En la tienda').getByRole('button', { name: 'Volver a mostrar' }).waitFor();
    await ben.reload();
    await ben.locator('.add-ready').first().waitFor();
    assert.equal(await ben.getByText('En la tienda').count(), 0);
  });

  it('sends a notice to who develops the application', async () => {
    await ben.goto(`${url}/libros`);
    await press(ben, 'Enviar aviso');
    await press(ben, 'Fallo');
    await ben.fill('[name=description]', 'El botón de escuchar no se ve');
    await press(ben, 'Enviar');
    await see(ben, 'Enviado. Gracias.');
    await press(ben, 'Cerrar');
    await ana.goto(`${url}/admin?ver=avisos`);
    await report(ana, 'El botón de escuchar no se ve').getByText('/libros').waitFor();
  });
});

describe('an assistant', { concurrency: 1 }, () => {
  let assistant: Server;
  let callback = '';
  let query = '';

  before(async () => {
    // The program that waits for the person to come back.
    assistant = createServer((_request, response) => response.end('<h1>De vuelta</h1>'));
    await new Promise<void>((resolve) => assistant.listen(0, '127.0.0.1', resolve));
    callback = `http://127.0.0.1:${(assistant.address() as AddressInfo).port}/vuelta`;
  });
  after(() => assistant?.close());

  it('cannot be connected until the superadministrator allows it', async () => {
    await ana.goto(`${url}/admin?ver=configuracion`);
    const allow = ana.getByRole('checkbox', { name: 'Permitir que se conecten asistentes' });
    const saved = ana.waitForResponse((response) => response.url().endsWith('/api/admin/settings') && response.request().method() === 'PUT');
    await allow.check();
    assert.ok((await saved).ok());
    await ben.goto(`${url}/cuenta`);
    await ben.getByRole('heading', { name: 'Asistentes de IA' }).waitFor();
    // What the program does before sending the person here.
    const response = await ben.request.post(`${url}/oauth/register`, { data: { client_name: 'Mi asistente', redirect_uris: [callback] } });
    assert.ok(response.ok(), await response.text());
    const { client_id } = await response.json();
    query = new URLSearchParams({
      client_id, redirect_uri: callback, response_type: 'code', code_challenge_method: 'S256', scope: 'leer crear', state: 'un-estado',
      code_challenge: createHash('sha256').update('v'.repeat(50)).digest('base64url'), resource: `${url}/mcp`,
    }).toString();
  });

  it('is refused', async () => {
    await ben.goto(`${url}/conectar?${query}`);
    await see(ben, 'Mi asistente');
    await press(ben, 'Cancelar');
    await ben.waitForURL(`${callback}**`);
    assert.equal(new URL(ben.url()).searchParams.get('error'), 'access_denied');
  });

  it('is connected to read only, and disconnected', async () => {
    await ben.goto(`${url}/conectar?${query}`);
    await ben.getByRole('checkbox', { name: /Crear listas de frases/ }).uncheck();
    await press(ben, 'Conectar');
    await ben.waitForURL(`${callback}**`);
    const back = new URL(ben.url()).searchParams;
    assert.equal(back.get('state'), 'un-estado');
    const keys = await ben.request.post(`${url}/oauth/token`, {
      form: { grant_type: 'authorization_code', code: back.get('code')!, redirect_uri: callback, client_id: new URLSearchParams(query).get('client_id')!, code_verifier: 'v'.repeat(50) },
    });
    assert.ok(keys.ok(), await keys.text());
    await ben.goto(`${url}/cuenta`);
    await see(ben, /Solo lee/);
    await press(ben, 'Desconectar Mi asistente');
    await ben.getByRole('button', { name: 'Desconectar Mi asistente' }).waitFor({ state: 'detached' });
    assert.deepEqual((await api(app, ben, 'get', '/api/assistants')).assistants, []);
  });
});

describe('the account', { concurrency: 1 }, () => {
  let eva: Page;
  before(async () => {
    eva = await app.newPage();
    await enter(app, eva, 'eva@example.com', 'Eva');
    await eva.goto(`${url}/cuenta`);
  });

  it('changes its nick while nothing is published', async () => {
    await press(eva, 'Editar');
    await eva.fill('[name=name]', 'Ben Viajero');
    await press(eva, 'Comprobar si está libre');
    await eva.locator('[role=alert]', { hasText: /\S/ }).waitFor();
    await eva.fill('[name=name]', 'Eva Lectora');
    await press(eva, 'Comprobar si está libre');
    await press(eva, 'Guardar este nick');
    await eva.locator('.nick', { hasText: 'Eva Lectora' }).waitFor();
  });

  it('keeps its look, its goal, its language and the style of the PDF', async () => {
    const chosen = (group: string) => eva.getByRole('group', { name: group });
    const saved = async (work: () => Promise<unknown>) => {
      const answer = eva.waitForResponse((response) => response.url().endsWith('/api/me') && response.request().method() === 'PATCH');
      await work();
      assert.ok((await answer).ok());
    };
    for (const group of ['Tema', 'Color de día o de noche', 'Estilo de los PDF']) await saved(() => chosen(group).getByRole('button').last().click());
    await saved(() => eva.getByLabel('Idioma que aprendes por defecto').selectOption('fr'));
    await saved(() => eva.getByLabel(/Objetivo diario/).selectOption({ index: 0 }));
    const goal = await eva.getByLabel(/Objetivo diario/).inputValue();
    await eva.reload();
    for (const group of ['Tema', 'Color de día o de noche', 'Estilo de los PDF']) {
      await eva.waitForFunction((name) => [...document.querySelectorAll(`[aria-label="${name}"] button`)].at(-1)?.getAttribute('aria-pressed') === 'true', group);
    }
    assert.equal(await eva.getByLabel('Idioma que aprendes por defecto').inputValue(), 'fr');
    assert.equal(await eva.getByLabel(/Objetivo diario/).inputValue(), goal);
  });

  it('changes its password, only with the one it had', async () => {
    const form = eva.locator('form', { hasText: 'Cambiar la contraseña' });
    await form.locator('[name=current]').fill('esta-no-es-la-clave');
    await form.locator('[name=password]').fill('otra-clave-bien-larga');
    await form.getByRole('button').click();
    await see(eva, 'La contraseña actual no es correcta.');
    await form.locator('[name=current]').fill(PASSWORD);
    await form.locator('[name=password]').fill('otra-clave-bien-larga');
    await form.getByRole('button').click();
    await form.locator('[role=status]', { hasText: /\S/ }).waitFor();
    await eva.goto(url);
    await press(eva, 'Salir');
    await eva.waitForURL('**/entrar');
    await signIn(eva, 'eva@example.com', 'otra-clave-bien-larga');
    await home(eva);
  });

  it('is deleted, only with its password', async () => {
    await eva.goto(`${url}/cuenta`);
    const form = eva.locator('form', { hasText: 'Borrar la cuenta' });
    await form.locator('[name=password]').fill(PASSWORD);
    await press(eva, 'Borrar mi cuenta');
    await form.locator('[role=alert]', { hasText: /\S/ }).waitFor();
    await form.locator('[name=password]').fill('otra-clave-bien-larga');
    await press(eva, 'Borrar mi cuenta');
    await eva.waitForURL('**/entrar');
    assert.equal((await app.db.query("SELECT 1 FROM users WHERE email = 'eva@example.com'")).rowCount, 0);
    await signIn(eva, 'eva@example.com', 'otra-clave-bien-larga');
    await see(eva, /El correo o la contraseña no son correctos/);
    assert.deepEqual(app.errors, []);
  });
});
