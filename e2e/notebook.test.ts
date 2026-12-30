// What a person keeps for themselves: favourites, notes, words, the dictionary and the fichas.
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { start } from './app.js';
import { api, confirm, enter, gone, newList, press, see, shoot } from './steps.js';

let app: Awaited<ReturnType<typeof start>>;
let url = '';
let ana: Page;

before(async () => {
  app = await start('e2e_notebook', 5);
  url = app.url;
  ana = app.page;
  await enter(app, ana, 'ana@example.com', 'Ana Lectora');
});
after(() => app?.stop());
afterEach(shoot(() => ({ ana })));

/** What is asked of the server while something is done, which has to go well. */
async function saved(method: string, path: RegExp, work: () => Promise<unknown>) {
  const answer = ana.waitForResponse((response) => response.request().method() === method && path.test(new URL(response.url()).pathname));
  await work();
  assert.ok((await answer).ok(), `${method} ${path}`);
}
const accept = (name: string) => ana.locator('dialog[open]').getByRole('button', { name, exact: true }).click();

describe('the dictionary and the vocabulary', { concurrency: 1 }, () => {
  const dictionary = () => ana.locator('dialog.dic[open]');
  const lookUp = async (word: string) => {
    await ana.locator('dialog.dic [name=word]').fill(word);
    await dictionary().getByRole('button', { name: 'Buscar' }).click();
  };

  it('looks a word up from anywhere, and keeps it with the star', async () => {
    await ana.goto(`${url}/libros`);
    await ana.getByRole('button', { name: 'Diccionario' }).locator('visible=true').click();
    await lookUp('station');
    await dictionary().locator('button.star').first().click();
    await see(ana, /En tu vocabulario|Guardada en tu vocabulario/);
    const words = await api(app, ana, 'get', '/api/words');
    assert.equal(words.length, 1);
    await dictionary().getByRole('button', { name: 'Cerrar' }).click();
  });

  it('adds the word pressed with Ctrl while practising', async () => {
    const book = await newList(app, ana, 'En la estación', ['billete', 'andén']);
    await ana.goto(`${url}/libros/${book}`);
    await ana.locator('.phrases .source .w').first().click({ modifiers: ['Control'] });
    const card = ana.locator('dialog.word-card[open]');
    await card.locator('[name=meaning]').waitFor();
    await card.locator('[name=word]').fill('ticket');
    await card.locator('[name=meaning]').fill('billete');
    await saved('POST', /\/api\/words$/, () => card.getByRole('button', { name: 'Añadir a vocabulario' }).click());
    await card.getByRole('button', { name: 'Cerrar' }).click();
  });

  it('reviews the words of the day with cards, and marks favourites', async () => {
    await ana.goto(`${url}/cuaderno?tab=vocabulario`);
    await see(ana, /2 palabras te tocan hoy/);
    await press(ana, 'Repasar con tarjetas');
    await press(ana, 'Ver el significado');
    await saved('POST', /\/api\/words\/\d+\/review$/, () => press(ana, 'Me la sabía'));
    await press(ana, 'Significado primero');
    await press(ana, 'Ver la palabra');
    await saved('POST', /\/api\/words\/\d+\/review$/, () => press(ana, 'No me la sabía'));
    await see(ana, 'Ya has repasado las de hoy');
    await press(ana, 'Cerrar');
    const ticket = ana.locator('li.vocab', { hasText: 'ticket' });
    await saved('PUT', /\/api\/dictionary\/words$|\/api\/words/, () => ticket.locator('.star').click());
    await ana.reload();
    await ticket.locator('.star[aria-pressed=true]').waitFor();
  });

  it('takes a word out of the vocabulary, after asking once', async () => {
    await ana.locator('li.vocab', { hasText: 'ticket' }).locator('.word-link').click();
    await dictionary().getByRole('button', { name: 'Quitar del vocabulario' }).first().click();
    await saved('DELETE', /\/api\/words\/\d+$/, () => dictionary().getByRole('button', { name: '¿Seguro? Quitar' }).click());
    await dictionary().getByRole('button', { name: 'Cerrar' }).click();
    await ana.reload();
    await see(ana, 'station');
    assert.equal(await ana.locator('li.vocab').count(), 1);
  });
});

describe('the notes of the notebook', { concurrency: 1 }, () => {
  const write = async (value: string) => {
    await ana.locator('dialog[open] [name=value]').fill(value);
    await accept('Guardar');
    await ana.locator('dialog[open]').waitFor({ state: 'detached' });
  };

  it('makes a section, writes in it and changes both', async () => {
    await ana.goto(`${url}/cuaderno?tab=notas`);
    await press(ana, 'Nueva sección');
    await write('Apuntes');
    await press(ana, 'Añadir');
    await write('El present perfect');
    await ana.locator('.note', { hasText: 'El present perfect' }).getByRole('button', { name: 'Editar' }).click();
    await write('El past simple');
    await press(ana, 'Renombrar');
    await write('Gramática');
    await ana.reload();
    await ana.getByRole('heading', { name: 'Gramática', level: 2 }).waitFor();
    await see(ana, 'El past simple');
    assert.equal(await ana.getByText('El present perfect').count(), 0);
  });

  it('deletes a note, and then the section', async () => {
    await ana.locator('.note', { hasText: 'El past simple' }).getByRole('button', { name: 'Borrar' }).click();
    await confirm(ana, 'Borrar');
    await gone(ana, 'El past simple');
    await ana.locator('.note-section .row').getByRole('button', { name: 'Borrar' }).click();
    await confirm(ana, 'Borrar');
    await see(ana, /Crea una sección/);
    assert.deepEqual((await api(app, ana, 'get', '/api/notes')).sections, []);
  });
});

describe('favourites', { concurrency: 1 }, () => {
  let book = '';
  before(async () => {
    book = await newList(app, ana, 'En el hotel', ['Tengo una reserva.', 'La llave no funciona.']);
  });

  it('gathers the phrases marked, which are practised together and taken out', async () => {
    await ana.goto(`${url}/libros/${book}`);
    await ana.locator('.phrases .star').nth(1).waitFor();
    for (const star of await ana.locator('.phrases .star').all()) await saved('PUT', /\/api\/favorites\/phrases\/\d+$/, () => star.click());
    await ana.goto(`${url}/cuaderno`);
    await ana.getByRole('link', { name: 'Practicar mis favoritas' }).click();
    await ana.getByRole('heading', { name: 'Mis favoritas' }).waitFor();
    // The heading is there before the phrases.
    await ana.locator('.phrases > li').nth(1).waitFor();
    assert.equal(await ana.locator('.phrases > li').count(), 2);
    await ana.goto(`${url}/cuaderno`);
    await saved('DELETE', /\/api\/favorites\/phrases\/\d+$/, () => press(ana, 'Quitar de favoritas: La llave no funciona.'));
    await gone(ana, 'La llave no funciona.');
    await see(ana, 'Tengo una reserva.');
  });

  it('writes, changes and deletes the note of a favourite phrase', async () => {
    await ana.goto(`${url}/cuaderno`);
    await press(ana, 'Escribir una nota: Tengo una reserva.');
    await ana.locator('dialog[open] [name=value]').fill('Preguntar por el desayuno');
    await confirm(ana, 'Guardar');
    await ana.goto(`${url}/cuaderno?tab=notas`);
    const note = ana.locator('.note', { hasText: 'Preguntar por el desayuno' });
    await note.getByRole('button', { name: 'Editar' }).click();
    await ana.locator('dialog[open] [name=value]').fill('');
    await confirm(ana, 'Guardar');
    await gone(ana, 'Preguntar por el desayuno');
  });

  it('keeps an expression of the grammar with its note, until they are taken out', async () => {
    await ana.goto(`${url}/gramatica?ver=phrasal`);
    const entry = ana.locator('.entries li', { hasText: 'give up' }).first();
    await saved('PUT', /\/api\/favorites\/items\//, () => entry.locator('.star').click());
    await entry.getByRole('button', { name: /^Añadir una nota/ }).click();
    await entry.locator('[name=note]').fill('Dejar de hacer algo');
    await entry.getByRole('button', { name: 'Guardar' }).click();
    await entry.locator('.phrase-note', { hasText: 'Dejar de hacer algo' }).waitFor();
    await ana.goto(`${url}/cuaderno`);
    await see(ana, 'give up');
    await ana.goto(`${url}/cuaderno?tab=notas`);
    await ana.locator('.note', { hasText: 'Dejar de hacer algo' }).getByRole('button', { name: 'Editar' }).click();
    await ana.locator('dialog[open] [name=value]').fill('');
    await confirm(ana, 'Guardar');
    await gone(ana, 'Dejar de hacer algo');
    await ana.goto(`${url}/gramatica?ver=phrasal`);
    await saved('DELETE', /\/api\/favorites\/items\//, () => entry.locator('.star').click());
    await entry.locator('.star[aria-pressed=false]').waitFor();
  });

  it('takes a saved topic of the grammar out, also from the notebook', async () => {
    await ana.goto(`${url}/gramatica/to-be`);
    const save = ana.locator('button.chip', { hasText: 'Guardar tema' });
    const kept = ana.locator('button.chip', { hasText: 'En favoritas' });
    await saved('PUT', /\/api\/favorites\/items\//, () => save.click());
    await saved('DELETE', /\/api\/favorites\/items\//, () => kept.click());
    await save.waitFor();
    await saved('PUT', /\/api\/favorites\/items\//, () => save.click());
    await ana.goto(`${url}/cuaderno`);
    await saved('DELETE', /\/api\/favorites\/items\//, () => ana.getByRole('button', { name: /^Quitar de favoritas: .*be/ }).click());
    assert.deepEqual(app.errors, []);
  });
});

describe('the fichas', { concurrency: 1 }, () => {
  let title = '';

  it('adds one of the market to one’s own', async () => {
    await ana.goto(`${url}/fichas?de=market`);
    await ana.getByRole('searchbox').fill('zzzz');
    await see(ana, 'No hay ninguna ficha con esa búsqueda.');
    await ana.getByRole('searchbox').fill('cara');
    const add = ana.getByRole('button', { name: /^Añadir / }).first();
    title = (await add.getAttribute('aria-label'))!.replace(/^Añadir /, '');
    await add.click();
    await saved('PUT', /\/api\/library\/cards\//, () => accept('Sí, añadir'));
    await ana.goto(`${url}/fichas`);
    await ana.locator('.cards a', { hasText: title }).click();
    await ana.getByRole('heading', { name: title, level: 1 }).waitFor();
  });

  it('hears each word, and keeps the ones wanted', async () => {
    const words = ana.locator('.card-words li button');
    await saved('POST', /\/api\/cards\/[^/]+\/seen$/, () => words.first().click());
    await ana.getByText(/Palabras pulsadas: 1 de/).waitFor();
    await saved('POST', /\/api\/words$/, () => press(ana, 'Guardar en el vocabulario'));
    await saved('DELETE', /\/api\/words\/\d+$/, () => press(ana, 'Quitar del vocabulario'));
    await press(ana, 'Ocultar nombres');
    await ana.locator('.card-words .veil').first().waitFor();
    assert.equal(await ana.locator('.card-words .veil').count(), (await words.count()) - 1);
    await press(ana, 'Ver nombres');
  });

  it('tests what is known, touching the drawing', async () => {
    await press(ana, 'Ponte a prueba');
    const total = Number((await ana.locator('.card-ask .row span').first().innerText()).split(' de ')[1]);
    for (let turn = 1; turn <= total; turn++) {
      await ana.getByText(`${turn} de ${total}`, { exact: true }).waitFor();
      await ana.locator('app-card-picture .mark').first().click();
      await ana.locator('.card-result').waitFor();
      await press(ana, turn === total ? 'Ver el resultado' : 'Siguiente');
    }
    await ana.locator('.summary h2', { hasText: /Has encontrado|Las has encontrado todas/ }).waitFor();
    await press(ana, 'Repetir las falladas');
    await press(ana, 'Dejar la prueba');
    await ana.locator('.card-view').waitFor();
  });

  it('takes it out of one’s own', async () => {
    await ana.goto(`${url}/fichas`);
    await press(ana, `Quitar ${title}`);
    await saved('DELETE', /\/api\/library\/cards\//, () => accept('Quitar'));
    await see(ana, /Todavía no tienes fichas/);
    assert.deepEqual(app.errors, []);
  });
});
