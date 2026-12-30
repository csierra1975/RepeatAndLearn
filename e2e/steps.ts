// What the tests do again and again: making people and lists, and pressing and looking for what is on screen.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import type { Page } from 'playwright';
import type { start } from './app.js';

type App = Awaited<ReturnType<typeof start>>;
export const PASSWORD = 'una-clave-bien-larga';

/** A call of the API with the session of a page, for what another test already does through the screens. */
export async function api(app: App, page: Page, method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, data?: object) {
  const response = await page.request[method](`${app.url}${path}`, { data });
  assert.ok(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`);
  return response.status() === 204 ? null : response.json();
}

/** An account with its nick, already inside. */
export async function enter(app: App, page: Page, email: string, publicName: string) {
  await api(app, page, 'post', '/api/auth/register', { email, password: PASSWORD });
  const token = new URL(await app.linkFor(email)).hash.slice(1);
  await api(app, page, 'post', '/api/auth/register/confirm', { token, password: PASSWORD });
  await api(app, page, 'patch', '/api/me', { publicName });
}

/** Lets everybody make more things than a new account may. */
export const allowMore = (app: App) =>
  app.db.query(`INSERT INTO settings (name, value) VALUES ('limit-lists', '50'), ('limit-situations', '50'), ('limit-activities', '50'), ('limit-courses', '50')`);

/** A list ready to practise. The translator of the tests puts the language before the phrase. */
export const newList = async (app: App, page: Page, title: string, phrases: string[]) =>
  (await api(app, page, 'post', '/api/books', { title, level: 'principiante', baseLanguage: 'es', phrasesPerPage: 25, phrases })).bookId as string;

/** The day it is for the person, which after midnight is not yet the one of UTC. */
export const today = () => new Date().toLocaleDateString('sv-SE');

export const see = (page: Page, text: string | RegExp) => page.getByText(text).first().waitFor();
export const gone = (page: Page, text: string | RegExp) => page.getByText(text).first().waitFor({ state: 'detached' });
export const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
/** The button of the dialog that is open, which closes once it is done. */
export async function confirm(page: Page, name: string) {
  const dialog = page.locator('dialog[open]');
  await dialog.getByRole('button', { name, exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
}

/** For «afterEach»: how the screens were when a test failed. */
export const shoot = (pages: () => Record<string, Page>) => async (t: unknown) => {
  const { name, passed } = t as { name: string; passed?: boolean };
  if (passed !== false) return;
  await mkdir(new URL('./results', import.meta.url), { recursive: true });
  for (const [who, page] of Object.entries(pages())) await page.screenshot({ path: `e2e/results/${name.replace(/\W+/g, '-')}-${who}.png`, fullPage: true });
};
