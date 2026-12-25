import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compare, gradeOf } from '../src/scoring.js';

describe('scoring', () => {
  it('gives equal marks to different spellings of the same words', () => {
    for (const [target, heard, lang] of [
      ["I'm eight.", 'I am 8', 'en'],
      ["It's very cold.", 'it is very cold', 'en'],
      ['My name is Ana.', 'my name is Anna', 'en'],
      ['¿Dónde está?', 'donde esta', 'es'],
      ["I don't know", 'I do not know', 'en'],
      ["J'ai dix-sept ans.", "J'ai 17 ans.", 'fr'],
      ["J'ai mal au cœur.", "j'ai mal au coeur", 'fr'],
      ['Jeudi à dix heures et demie, ça me va.', 'Jeudi à 10h30, ça me va.', 'fr'],
      ['Est-ce que nous dînons à neuf heures ?', 'Est-ce que nous dînons à 9h ?', 'fr'],
      ['Ça fait vingt-trois euros cinquante.', 'Ça fait 23,50 €.', 'fr'],
      ['Du sans-plomb quatre-vingt-quinze.', 'Du sans plomb 95.', 'fr'],
      ['Je voudrais retirer deux cents euros.', 'Je voudrais retirer 200 euros.', 'fr'],
      ['Votre chambre est la 214.', 'Votre chambre est la deux cent quatorze', 'fr'],
      ['Il a soixante et onze ans et une fille.', 'Il a 71 ans et 1 fille.', 'fr'],
      ['Vous vous êtes trompé.', 'Vous vous êtes trompés.', 'fr'],
    ] as const) {
      assert.equal(compare(target, heard, lang).score, 100, `${target} / ${heard}`);
    }
  });

  it('takes what sounds the same in Dutch as the same', () => {
    for (const [phrase, heard] of [
      ['Vierentwintig euro.', '€ 24'], ['Om half elf.', 'Om 10.30.'], ['Kwart over acht.', '8:15'],
      ['Ik heb één broer.', 'Ik heb 1 broer.'], ['Drieënveertig.', '43'], ['Het kost drieëntwintig euro vijftig.', 'Het kost € 23,50.'],
    ] as const) assert.equal(compare(phrase, heard, 'nl').score, 100, `${phrase} / ${heard}`);
    assert.ok(compare('Om half elf.', 'Om 11.30.', 'nl').score < 100);
  });

  it('takes what sounds the same in German as the same', () => {
    for (const [phrase, heard] of [
      ['Ihr Zimmer ist die 214, im zweiten Stock.', 'Ihr Zimmer ist die zweihundertvierzehn im zweiten Stock'],
      ['Das macht dreiundzwanzig Euro fünfzig.', 'Das macht 23,50 €.'],
      ['Donnerstag um halb elf passt mir gut.', 'Donnerstag um 10:30 Uhr passt mir gut.'],
      ['Der Zug fährt um Viertel nach acht.', 'Der Zug fährt um 8.15.'],
      ['Ich habe fünf Jahre als Kellner gearbeitet.', 'Ich habe 5 Jahre als Kellner gearbeitet.'],
      ['Ein Dutzend Eier.', '1 Dutzend Eier.'],
      ['Ich habe eine Katze.', 'Ich habe 1 Katze.'],
      ['Es ist ein Uhr.', 'Es ist 1 Uhr.'],
      ['Das kostet tausend Euro.', 'Das kostet 1.000 Euro.'],
      ['Zimmer einhunderteins.', 'Zimmer 101.'],
      ['Wir sind in der Königstraße.', 'Wir sind in der Königstrasse'],
    ] as const) assert.equal(compare(phrase, heard, 'de').score, 100, `${phrase} / ${heard}`);
    assert.ok(compare('Ich habe einen Bruder.', 'Ich habe eine Bruder.', 'de').score < 100);
    assert.ok(compare('Um halb elf.', 'Um 11:30.', 'de').score < 100);
  });

  it('still tells French words apart', () => {
    assert.ok(compare('Je voudrais une chambre.', 'Je voudrais un chambre.', 'fr').score < 100);
    assert.ok(compare("J'ai dix-sept ans.", "J'ai 16 ans.", 'fr').score < 100);
    assert.deepEqual(
      compare('Il est neuf heures et demie.', 'Il est 8h30.', 'fr').words.filter((w) => !w.ok).map((w) => w.word),
      ['neuf'],
    );
  });

  it('points at the missing words and needs them in order', () => {
    const result = compare('My name is Ana.', 'My name are Ana', 'en');
    assert.equal(result.score, 75);
    assert.deepEqual(result.words.filter((w) => !w.ok).map((w) => w.word), ['is']);
    assert.ok(compare('is this yours', 'yours this is', 'en').score < 60);
    assert.equal(compare('Hello', '', 'en').score, 0);
    assert.deepEqual([gradeOf(80), gradeOf(60), gradeOf(59)], ['bien', 'casi', 'repetir']);
  });
});
