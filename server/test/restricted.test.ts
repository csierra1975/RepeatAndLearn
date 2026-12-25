import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { checkWords, restrictedWord } from '../src/restricted.js';
import { RESTRICTED } from '../src/restricted-words.js';

describe('restricted words', () => {
  const refused: [lang: string, text: string][] = [
    ['es', 'Eres un puto pesado'], ['es', 'Son unas PUTAS.'], ['es', '¡Qué coñazo!'], ['es', 'Vaya cabrones'],
    ['es', 'Es un gilipollas'], ['es', 'Hijo de  perra'], ['es', '¡Mierda!'], ['es', 'Los muy maricones'],
    ['en', 'What the fuck?'], ['en', 'You motherfuckers'], ['en', 'Those bitches'], ['en', 'He is a dick'],
    ['fr', "Espèce d'enculé"], ['fr', 'Quelle bande de connards'], ['fr', 'Ta gueule !'], ['fr', 'Tu es con'],
    ['nl', 'Wat een klootzak'], ['de', 'So eine Scheiße'], ['de', 'Ihr Arschlöcher'], ['de', 'Diese Huren'],
  ];
  it('are found with their plurals, genders and accents', () => {
    for (const [lang, text] of refused) assert.ok(restrictedWord(lang, text), text);
  });

  it('are found in a phrase in another language', () => {
    assert.equal(restrictedWord('es', 'Dijo fuck y se fue'), 'fuck');
    assert.equal(restrictedWord('it', 'Che merde'), 'merde');
  });

  it('are found in any language when they mean nothing else in the others', () => {
    for (const [lang, text] of [['es', 'Qué arsch'], ['es', 'Un bastard'], ['en', 'Menuda polla'], ['fr', 'Kacke'], ['de', 'Tu es conne']] as const) {
      assert.ok(restrictedWord(lang, text), text);
    }
  });

  it('are found when they are disguised', () => {
    for (const text of ['p.u.t.a', 'eres p u t a', 'm1erda', 'put@', 'puuuuta', 'f*ck', 'f*cking', 'm**rda', 'pu\u200bta', '$hit']) {
      assert.ok(restrictedWord('es', text), text);
    }
  });

  it('do not get in the way of normal phrases', () => {
    const fine: [lang: string, text: string][] = [
      ['es', 'El pollo con cono de helado'], ['es', 'La computadora disputa la reputación'], ['es', 'Hay mucho follaje'],
      ['es', 'Me da vergüenza'], ['es', 'Estoy con mi abuelo de 45 años'], ['es', 'Una alfombra mongola'], ['es', 'La enculturación'],
      ['es', '¡Hola! Son 50€ *'], ['en', "Don't bite the shiitake"], ['en', 'The assistant passed the class in Scunthorpe'],
      ['en', 'I read Moby Dick'], ['en', 'The cock crows'], ['fr', 'Nous sommes en retard'], ['fr', 'On fait un pique-nique'],
      ['fr', 'Une salopette bleue'], ['fr', 'Un chili con carne'], ['de', 'Das Buch ist dick'], ['de', 'Natriumjodid'], ['de', 'Die Pute ist im Ofen'],
      ['es', 'Cambié el níquel con mi amigo'], ['en', 'He drives a Pajero'], ['de', 'Die Flasche Jod ist voll, der Geruch des Jodes bleibt'],
    ];
    for (const [lang, text] of fine) assert.equal(restrictedWord(lang, text), null, text);
  });

  it('are not in the books of situations', async () => {
    const root = new URL('../content/situations/', import.meta.url);
    for (const file of await readdir(root)) await checkWords(JSON.parse(await readFile(new URL(file, root), 'utf8')).phrases);
  });

  it('are written as they are compared: lower case and without accents', () => {
    for (const { everywhere, own } of Object.values(RESTRICTED)) {
      for (const word of [...everywhere, ...own]) assert.match(word, /^[a-zñ* ]+$/);
    }
  });

  it('are explained by the number of the phrase when there are several', async () => {
    await assert.rejects(() => checkWords([{ text: { es: 'Hola' } }, { text: { es: 'Adiós', en: 'Fuck off' } }]), /la 2 \(«Fuck»\)/);
  });
});
