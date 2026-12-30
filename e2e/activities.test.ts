// The activities: every kind of exercise done as a person does it, and the screens to change them.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Locator, Page } from 'playwright';
import { start } from './app.js';
import { allowMore, api, confirm, enter, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;
/** The one that comes with the application as an example, which has every kind of exercise. */
let example: { title: string; exercises: any[] };
let activity = '';

before(async () => {
  app = await start('e2e_activities', 7);
  url = app.url;
  await allowMore(app);
  ana = app.page;
  await enter(app, ana, 'ana@example.com', 'Ana Lectora');
  example = JSON.parse(await readFile(new URL('../web/public/ejemplo-actividad.json', import.meta.url), 'utf8'));
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana })));

const whole = (text: string) => new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
const tile = (within: Locator, text: string) => within.locator('.bank button:not([disabled])', { hasText: whole(text) }).first();

/** Answers right everything an exercise asks, pressing and writing. */
async function solve(exercise: any) {
  const items = ana.locator('.ex-items > li');
  switch (exercise.type) {
    case 'huecos':
    case 'transformar': {
      const answers: string[] = exercise.items.flatMap((item: any) => item.answers).map((one: string | string[]) => [one].flat()[0]);
      for (const [i, answer] of answers.entries()) {
        if (exercise.bank) await tile(ana.locator('app-gaps-part'), answer).click();
        else await ana.getByRole('textbox', { name: `Hueco ${i + 1}`, exact: true }).fill(answer);
      }
      break;
    }
    case 'elegir':
    case 'comprender':
      for (const [i, { options, answer }] of exercise.items.entries()) {
        const letter = 'ABCDEFGH'[options.indexOf(answer)];
        await items.nth(i).locator('.opt', { hasText: new RegExp(`^\\s*${letter}\\s`) }).click();
      }
      break;
    case 'unir':
      for (const [i, [, right]] of exercise.pairs.entries()) {
        await ana.locator(`.match .card.l[data-left="${i}"]`).click();
        await ana.locator('.match .card.r', { hasText: whole(right) }).click();
      }
      break;
    case 'ordenar':
      for (const [i, { answer }] of exercise.items.entries()) for (const word of answer) await tile(items.nth(i), word).click();
      break;
    case 'corregir':
      for (const [i, { wrong, answers }] of exercise.items.entries()) {
        const words = items.nth(i).locator('button.word');
        const bare = (await words.allInnerTexts()).map((word) => word.replace(/[.,!?]+$/, ''));
        const wanted = wrong.split(' ');
        const from = bare.findIndex((_, at) => wanted.every((word: string, n: number) => bare[at + n] === word));
        assert.ok(from >= 0, `«${wrong}» is not in the sentence`);
        for (let n = 0; n < wanted.length; n++) await words.nth(from + n).click();
        await items.nth(i).getByRole('textbox').fill(answers[0]);
      }
      break;
    case 'clasificar':
      for (const [group, words] of Object.entries(exercise.groups as Record<string, string[]>)) {
        for (const word of words) {
          await tile(ana.locator('app-sort-part'), word).click();
          await press(ana, `Poner en ${group}`);
        }
      }
      break;
    case 'dictado':
      for (const [i, { text }] of exercise.items.entries()) await items.nth(i).getByRole('textbox').fill(text);
      break;
    case 'hablar': {
      await press(ana, 'Empezar la conversación');
      for (const [n, turn] of exercise.turns.filter((one: any) => one.you).entries()) {
        await ana.locator('.ask .sentence', { hasText: turn.ask }).waitFor();
        // The first one is said aloud and the others written.
        if (n === 0) {
          app.heard.push(turn.you);
          await press(ana, 'Contestar en voz alta');
        } else {
          await ana.getByRole('textbox', { name: 'O escríbelo' }).fill(turn.you);
          await press(ana, 'Enviar');
        }
        await ana.locator('.bub.me').nth(n).waitFor();
      }
      break;
    }
    default:
      assert.fail(`Nobody answers «${exercise.type}»`);
  }
}

describe('an activity with every kind of exercise', { concurrency: 1 }, () => {
  it('has a file of example with all of them', () => {
    const types = new Set(example.exercises.map((one) => one.type));
    assert.deepEqual([...types].sort(), ['clasificar', 'comprender', 'corregir', 'dictado', 'elegir', 'hablar', 'huecos', 'ordenar', 'transformar', 'unir']);
  });

  it('is made from the file', async () => {
    await ana.goto(`${url}/actividades/nueva`);
    await ana.locator('input[type=file]').setInputFiles(new URL('../web/public/ejemplo-actividad.json', import.meta.url).pathname);
    await see(ana, `${example.exercises.length} ejercicios listos`);
    await press(ana, 'Crear la actividad');
    await ana.waitForURL((where) => /\/actividades\/(?!nueva)[^/]+$/.test(where.pathname));
    activity = ana.url().split('/').at(-1)!;
  });

  it('is done from the first to the last, all right', async () => {
    await ana.getByRole('link', { name: 'Empezar' }).click();
    for (const [at, exercise] of example.exercises.entries()) {
      await ana.locator('[data-exercise-title]', { hasText: exercise.title }).waitFor();
      await solve(exercise);
      await press(ana, 'Comprobar');
      await ana.locator('.result').waitFor();
      assert.equal(await ana.locator('.result strong').innerText(), '¡Muy bien!', exercise.type);
      await press(ana, at + 1 < example.exercises.length ? 'Siguiente' : 'Ver el resultado');
    }
    await see(ana, '¡Actividad terminada!');
    await see(ana, /(\d+) de \1 respuestas bien/);
  });

  it('gives a hint, says what is missing and lets the sentences be heard and repeated', async () => {
    await ana.goto(`${url}/actividades/${activity}/hacer`);
    await ana.locator('[data-exercise-title]').waitFor();
    await press(ana, 'Pista');
    await press(ana, 'Comprobar');
    await see(ana, /Te faltan? \d* ?respuestas?/);
    await press(ana, 'Comprobar así');
    await ana.locator('.result').waitFor();
    await press(ana, 'Escuchar');
    app.heard.push('We arrived in London at noon.');
    await press(ana, 'Repetir en voz alta');
    await ana.locator('.repeats li').first().waitFor();
    assert.deepEqual(app.errors, []);
  });
});

describe('changing an activity', { concurrency: 1 }, () => {
  const rows = () => ana.locator('.exlist.editing > li');
  const titles = () => rows().locator('strong').allInnerTexts();
  const edit = async () => {
    await ana.goto(`${url}/actividades/${activity}/editar`);
    await rows().first().waitFor();
  };

  it('keeps its title, level and colour', async () => {
    await edit();
    await ana.fill('[name=title]', 'Un finde fuera');
    await ana.fill('[name=subtitle]', 'Lo de siempre');
    await press(ana, 'C1');
    await ana.locator('.dots button').last().click();
    await press(ana, 'Guardar los datos');
    await see(ana, 'Guardado');
    await ana.reload();
    await rows().first().waitFor();
    assert.equal(await ana.inputValue('[name=title]'), 'Un finde fuera');
    assert.equal(await ana.getByRole('button', { name: 'C1', exact: true }).getAttribute('aria-pressed'), 'true');
    assert.equal(await ana.locator('.dots button').last().getAttribute('aria-pressed'), 'true');
  });

  it('moves and deletes exercises, and adds more from a JSON', async () => {
    const [first, second] = example.exercises.map((one) => one.title);
    await press(ana, `Bajar ${first}`);
    await ana.waitForFunction((title) => document.querySelector('.exlist.editing li strong')?.textContent === title, second);
    await ana.reload();
    await rows().first().waitFor();
    assert.deepEqual((await titles()).slice(0, 2), [second, first]);
    await press(ana, `Borrar ${second}`);
    await confirm(ana, 'Borrar');
    await ana.waitForFunction((total) => document.querySelectorAll('.exlist.editing > li').length === total, example.exercises.length - 1);
    await press(ana, 'Añadir ejercicios desde un JSON');
    const more = { type: 'elegir', title: 'Uno más', instruction: 'Elige.', items: [{ text: 'I like ___ boots.', options: ['these', 'this'], answer: 'these' }] };
    await ana.fill('dialog[open] textarea.code', JSON.stringify(more));
    await ana.locator('dialog[open]').getByRole('button', { name: 'Añadir', exact: true }).click();
    await rows().filter({ hasText: 'Uno más' }).waitFor();
    assert.equal(await rows().count(), example.exercises.length);
  });

  it('changes an exercise with its form or with its JSON, asking before losing it', async () => {
    /** The page of the exercise, once it is there: the one before has a title too. */
    const open = async (name: string) => {
      await ana.getByRole('link', { name: `Editar ${name}` }).click();
      await ana.getByRole('heading', { name: /^Editar el ejercicio/ }).waitFor();
    };
    await open('Uno más');
    const title = ana.getByLabel('Título', { exact: true }).first();
    await title.fill('El último');
    await ana.getByRole('link', { name: 'Volver a editar la actividad' }).click();
    await press(ana, 'Seguir editando');
    await press(ana, 'Guardar cambios');
    await rows().filter({ hasText: 'El último' }).waitFor();

    await open('El último');
    await press(ana, 'JSON');
    const json = ana.locator('textarea.code');
    const content = JSON.parse(await json.inputValue());
    await json.fill(JSON.stringify({ ...content, title: 'El de verdad' }));
    await press(ana, 'Guardar cambios');
    await rows().filter({ hasText: 'El de verdad' }).waitFor();

    await open('El de verdad');
    await ana.getByLabel('Título', { exact: true }).first().fill('Esto se pierde');
    await ana.getByRole('link', { name: 'Volver a editar la actividad' }).click();
    await press(ana, 'Salir sin guardar');
    await rows().filter({ hasText: 'El de verdad' }).waitFor();
    assert.equal(await ana.getByText('Esto se pierde').count(), 0);
  });

  it('is deleted', async () => {
    await ana.goto(`${url}/actividades/${activity}`);
    await press(ana, 'Borrar');
    await ana.locator('dialog[open]').getByRole('button', { name: 'Borrar', exact: true }).click();
    await ana.waitForURL((where) => where.pathname === '/libros');
    assert.equal((await ana.request.get(`${url}/api/activities/${activity}`)).status(), 404);
  });
});

describe('the activities that come ready', () => {
  it('are added, done in an aprendizaje, and done again from the start', async () => {
    await ana.goto(`${url}/libros?ver=actividades&de=market`);
    const add = ana.locator('.add-ready').first();
    const title = (await add.getAttribute('aria-label'))!.replace(/^Añadir /, '');
    await add.click();
    await confirm(ana, 'Sí, añadir');
    await ana.goto(`${url}/libros?ver=actividades`);
    await see(ana, title);
    const id = (await api(app, ana, 'get', '/api/activities'))[0].id;
    const { exercises } = await api(app, ana, 'get', `/api/activities/${id}`);
    const course = (await api(app, ana, 'post', '/api/courses', { title: 'Inglés', language: 'en' })).id;
    await api(app, ana, 'patch', `/api/courses/${course}`, { activityIds: [id] });
    for (const exercise of exercises) {
      await api(app, ana, 'post', `/api/activities/${id}/exercises/${exercise.id}/check`, { answers: [] });
    }
    await ana.goto(`${url}/actividades/${id}?aprendizaje=${course}`);
    await press(ana, 'Hacerla otra vez');
    await ana.waitForURL('**/hacer**');
    await see(ana, `1 de ${exercises.length}`);
    assert.equal(await ana.locator('.result').count(), 0);
    assert.deepEqual(app.errors, []);
  });
});
