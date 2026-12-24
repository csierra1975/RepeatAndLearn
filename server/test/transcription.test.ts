import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { phonetics } from '../src/grammar.js';
import { transcription } from '../src/transcription.js';

describe('transcription', () => {
  it('writes English with the sounds of the guide', () => {
    const symbols = phonetics.flatMap((group) => group.sounds.map((sound) => sound.symbol)).sort((a, b) => b.length - a.length);
    // What Piper gives for three sentences.
    const heard = [
      'ɐ lˈɪtəl bˈɒtəl ɒv təmˈɑːtəʊ dʒˈuːs, sˌɜː. ɡˌəʊ nˈaʊ, bˈɔɪ!',
      'ðə wˈɔːtɐɹ ɪz vˈɛɹɪ hˈɒt ænd ðə bˈɜːdz bˈɛtɐ.',
      'ˌaʊɐ hˈeəz hˈiə. wˌɒt tˈaɪm dˈʌz ðə mjuːzˈiəm ˈəʊpən?',
    ];
    const known = new RegExp(`^/(?:${symbols.join('|')}|i|[ˈˌ ])+/$`);
    for (const ipa of heard) assert.match(transcription('en', ipa), known);
    assert.equal(transcription('en', 'vˈɛɹɪ!'), '/ˈverɪ/');
    assert.equal(transcription('en', 'aɪd lˈaɪk ɐ tˈeɪbəl, plˈiːz. təmˈɑːtəʊ'), '/aɪd ˈlaɪk ə ˈteɪbəl ˈpliːz təˈmɑːtəʊ/');
  });

  it('leaves the other languages as they are, without punctuation', () => {
    assert.equal(transcription('fr', 'ʒə- vudʁˈɛz, sil vu plˈɛ.'), '/ʒə vudʁɛz sil vu plɛ/');
    assert.equal(transcription('fr', ' . '), '');
  });
});
