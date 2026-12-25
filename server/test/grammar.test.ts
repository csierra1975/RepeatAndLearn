import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchText } from '../src/grammar-match.js';
import { frenchVerbs } from '../src/french.js';
import { dutchBaseForms, dutchForms, dutchVerbs, stemOf } from '../src/dutch.js';
import { germanBaseForms, germanVerbs } from '../src/german.js';
import { dutchExpressions, dutchPrepositionVerbs, germanExpressions, germanPrepositionVerbs, frenchExpressions, grammarItem, guides, idioms, irregulars, phonetics, phrasals, prepositionVerbs, type Target } from '../src/grammar.js';

const targets = Object.keys(guides) as Target[];

describe('grammar content', () => {
  it('has complete topics whose related links exist', () => {
    for (const lang of targets) for (const topic of guides[lang].topics.values()) {
      const { topics } = guides[lang];
      assert.ok(topic.title && topic.level && topic.summary && topic.when.length, topic.id);
      assert.ok(topic.examples.length && topic.examples.every((e) => e.length === 2), topic.id);
      assert.ok(topic.mistakes.every((m) => m.length === 3), topic.id);
      assert.ok(topic.form?.length || topic.table, topic.id);
      for (const id of topic.related) assert.ok(id === 'irregulares' || topics.has(id), `${topic.id} -> ${id}`);
    }
  });

  it('has 150 different phrasal verbs and irregular verbs', () => {
    assert.equal(phrasals.length, 150);
    assert.equal(new Set(phrasals.map((p) => p.id)).size, 150);
    assert.ok(phrasals.every((p) => p.type && p.meaning && p.example && p.es));
    assert.equal(new Set(irregulars.map((v) => v.id)).size, irregulars.length);
  });

  it('has every topic in its own language too, paragraph by paragraph', () => {
    for (const lang of targets) {
      const { topics, view, speech } = guides[lang];
      for (const id of topics.keys()) {
        const topic = view(id)!;
        for (const part of ['when', 'form', 'why'] as const) assert.equal(topic.original[part].length, topic.es[part].length, `${id} ${part}`);
        assert.equal(Boolean(topic.original.table), Boolean(topic.es.table), id);
        for (const voice of ['es', lang] as const) assert.ok(Object.values(speech.get(id)![voice]!).every((list) => list.length), `${id} ${voice}`);
      }
    }
  });

  it('keeps the ids of the guides apart', () => {
    const ids = targets.flatMap((lang) => [...guides[lang].topics.keys()]);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('has different French verbs and expressions, each found in its own example', () => {
    for (const [kind, list] of [['verbe', prepositionVerbs], ['expression', frenchExpressions]] as const) {
      assert.equal(new Set(list.map((item) => item.id)).size, list.length);
      const missed = list.filter((item) => !matchText(item.example, 'fr').expressions.some((found) => found.key === `${kind}:${item.id}`));
      assert.deepEqual(missed.map((item) => item.text), []);
    }
    assert.ok(frenchVerbs.every((verb) => verb.present.split(' · ').length === 6 && verb.meaning));
    assert.equal(grammarItem('verbe:avoir-besoin-de')?.lang, 'fr');
    assert.equal(grammarItem('expression:avoir-le-coeur-sur-la-main')?.translation, 'ser muy generoso');
    assert.equal(grammarItem('topic:fr-etre')?.text, 'El verbo être');
  });

  it('recognises what a French sentence has to do with', () => {
    const ids = (text: string) => matchText(text, 'fr').topics.map((topic) => topic.id);
    assert.ok(ids("Si j'avais su, je serais venu.").includes('fr-si-passe'));
    assert.ok(ids("Si j'avais le temps, je viendrais.").includes('fr-si-imparfait'));
    assert.ok(ids("S'il pleut, nous resterons à la maison.").includes('fr-si-present'));
    assert.ok(!ids("L'addition, s'il vous plaît.").includes('fr-si-present'));
    assert.ok(ids('Il faut que je parte.').includes('fr-subjonctif'));
    assert.ok(ids('Je suis allé au marché.').includes('fr-passe-compose-etre'));
    assert.ok(ids("J'ai perdu mon passeport.").includes('fr-passe-compose-avoir'));
    assert.ok(!ids("Je n'ai plus de comprimés.").includes('fr-passe-compose-avoir'));
    assert.ok(!ids('Vous devez changer de train.').includes('fr-imperatif'));
    assert.ok(!ids('Je voudrais changer de forfait.').includes('fr-imparfait'));
    assert.deepEqual(ids('Bonjour.'), []);
  });

  it('has different German verbs and expressions, each found in its own example', () => {
    for (const [kind, list] of [['verb', germanPrepositionVerbs], ['redewendung', germanExpressions]] as const) {
      assert.equal(new Set(list.map((item) => item.id)).size, list.length);
      const missed = list.filter((item) => !matchText(item.example, 'de').expressions.some((found) => found.key === `${kind}:${item.id}`));
      assert.deepEqual(missed.map((item) => item.text), []);
    }
    assert.ok(germanVerbs.every((verb) => verb.present && verb.preterite && verb.participle && verb.meaning));
    assert.equal(grammarItem('verb:warten-auf')?.lang, 'de');
    assert.equal(grammarItem('topic:de-sein')?.text, 'El verbo sein');
  });

  it('recognises what a German sentence has to do with', () => {
    const ids = (text: string) => matchText(text, 'de').topics.map((topic) => topic.id);
    assert.ok(ids('Wenn ich Zeit hätte, würde ich kommen.').includes('de-si-irreal'));
    assert.ok(ids('Wenn es regnet, bleiben wir hier.').includes('de-si-presente'));
    assert.ok(ids('Ich habe meinen Pass verloren.').includes('de-perfecto-haben'));
    assert.ok(ids('Wir sind nach Wien geflogen.').includes('de-perfecto-sein'));
    assert.ok(ids('Ich muss jetzt gehen.').includes('de-muessen'));
    assert.ok(ids('Mein Flug wurde gestrichen.').includes('de-pasiva'));
    assert.deepEqual(ids('Guten Morgen.'), []);
  });

  it('guesses the base form of a German word', () => {
    for (const [word, base] of [
      ['gefahren', 'fahren'], ['angerufen', 'anrufen'], ['fährt', 'fahren'], ['nimmst', 'nehmen'], ['gemacht', 'machen'],
      ['anzurufen', 'anrufen'], ['Züge', 'Zug'], ['Häuser', 'Haus'], ['Zimmern', 'Zimmer'], ['besucht', 'besuchen'], ['wartet', 'warten'],
    ] as const) assert.ok(germanBaseForms(word).includes(base), `${word}: ${germanBaseForms(word)}`);
  });

  it('has different Dutch verbs and expressions, each found in its own example', () => {
    for (const [kind, list] of [['werkwoord', dutchPrepositionVerbs], ['uitdrukking', dutchExpressions]] as const) {
      assert.equal(new Set(list.map((item) => item.id)).size, list.length);
      const missed = list.filter((item) => !matchText(item.example, 'nl').expressions.some((found) => found.key === `${kind}:${item.id}`));
      assert.deepEqual(missed.map((item) => item.text), []);
    }
    assert.ok(dutchVerbs.every((verb) => verb.present && verb.past && verb.plural && verb.participle && verb.meaning));
    assert.equal(grammarItem('werkwoord:wachten-op')?.lang, 'nl');
    assert.equal(grammarItem('topic:nl-zijn')?.text, 'El verbo zijn');
  });

  it('recognises what a Dutch sentence has to do with', () => {
    const ids = (text: string) => matchText(text, 'nl').topics.map((topic) => topic.id);
    assert.ok(ids('Als ik tijd had, zou ik komen.').includes('nl-si-irreal'));
    assert.ok(ids('Als het regent, blijven we hier.').includes('nl-si-presente'));
    assert.ok(ids('Ik heb mijn paspoort verloren.').includes('nl-perfecto-hebben'));
    assert.ok(ids('We zijn naar Gent gevlogen.').includes('nl-perfecto-zijn'));
    assert.ok(ids('Ik moet nu gaan.').includes('nl-moeten'));
    assert.ok(ids('Mijn vlucht werd geannuleerd.').includes('nl-pasiva'));
    assert.deepEqual(ids('Goedemorgen.'), []);
  });

  it('writes Dutch stems and guesses the base form of a word', () => {
    for (const [verb, stem] of [['maken', 'maak'], ['bellen', 'bel'], ['leven', 'leef'], ['reizen', 'reis'], ['luisteren', 'luister'], ['reageren', 'reageer'], ['openen', 'open'], ['gaan', 'ga'], ['zien', 'zie']] as const) {
      assert.equal(stemOf(verb), stem);
    }
    assert.ok(dutchForms('opbellen').joined.includes('opgebeld'));
    for (const [word, base] of [
      ['opgebeld', 'opbellen'], ['meegenomen', 'meenemen'], ['gewerkt', 'werken'], ['woont', 'wonen'], ['gegaan', 'gaan'],
      ['bomen', 'boom'], ['bussen', 'bus'], ['huizen', 'huis'], ['brieven', 'brief'], ['huisje', 'huis'],
    ] as const) assert.ok(dutchBaseForms(word).includes(base), `${word}: ${dutchBaseForms(word)}`);
  });

  it('resolves saved keys', () => {
    assert.equal(grammarItem('phrasal:give-up')?.text, 'give up');
    assert.equal(grammarItem('topic:to-be')?.text, 'El verbo to be');
    assert.equal(grammarItem('phrasal:no-such'), null);
    assert.equal(grammarItem('other:give-up'), null);
  });

  it('has different idioms that can be saved', () => {
    assert.equal(new Set(idioms.map((idiom) => idiom.id)).size, idioms.length);
    assert.ok(idioms.every((idiom) => idiom.level && idiom.meaning && idiom.example && idiom.es));
    assert.equal(grammarItem('idiom:a-piece-of-cake')?.translation, 'pan comido');
  });

  it('recognises what a sentence has to do with', () => {
    const ids = (text: string) => matchText(text).topics.map((topic) => topic.id);
    const expressions = (text: string) => matchText(text).expressions.map((item) => item.text);
    assert.ok(ids('If I had known, I would have called you.').includes('cond-tercero'));
    assert.ok(ids('If it rains, we will stay at home.').includes('cond-primero'));
    assert.ok(ids('I have been waiting for an hour.').includes('perfect-continuous'));
    assert.ok(ids('The road was closed by the police.').includes('pasiva'));
    assert.ok(ids('Are you hungry?').includes('yes-no'));
    assert.ok(!ids('I would have called.').includes('present-perfect'));
    assert.deepEqual(ids('Good morning.'), []);
    assert.ok(expressions('Please turn the light off.').includes('turn off'));
    assert.ok(expressions('She gave up smoking.').includes('give up'));
    assert.ok(expressions('The test was a piece of cake.').includes('a piece of cake'));
    assert.ok(expressions('He pulled my leg.').includes("pull someone's leg"));
  });

  it('finds every idiom in its own example', () => {
    const missed = idioms.filter((idiom) => !matchText(idiom.example).expressions.some((item) => item.key === `idiom:${idiom.id}`));
    assert.deepEqual(missed.map((idiom) => idiom.text), []);
  });

  it('says how every phrasal verb and idiom sounds, with known sounds only', () => {
    const symbols = phonetics.flatMap((group) => group.sounds.map((sound) => sound.symbol));
    assert.equal(new Set(symbols).size, 44);
    // Besides the 44: stress marks, spaces and the short i of «happy».
    const known = new RegExp(`^/(?:${[...symbols].sort((a, b) => b.length - a.length).join('|')}|i|[ˈˌ ])+/$`);
    for (const item of [...phrasals, ...idioms]) {
      assert.match(item.ipa, known, item.text);
      assert.equal(item.ipa.split(' ').length, item.text.split(' ').length, item.text);
    }
  });

  it('has a complete page for every sound', () => {
    const sounds = phonetics.flatMap((group) => group.sounds);
    assert.equal(new Set(sounds.map((sound) => sound.id)).size, sounds.length);
    for (const sound of sounds) {
      assert.ok(sound.word.includes(sound.mark) && sound.steps.length === 3 && sound.words.length === 3, sound.symbol);
      assert.ok(sound.pairs.every((pair) => pair.length === 2), sound.symbol);
      assert.ok(!sound.see || sounds.some((other) => other.symbol === sound.see![0]), sound.symbol);
    }
  });
});
