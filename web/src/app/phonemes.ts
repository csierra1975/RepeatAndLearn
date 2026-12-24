// Splits a transcription such as /ˌɡɪv ˈʌp/ into its sounds.
export const SYMBOLS = 'iː ɪ e æ ʌ ɑː ɒ ɔː ʊ uː ɜː ə eɪ aɪ ɔɪ aʊ əʊ ɪə eə ʊə p b t d k ɡ f v θ ð s z ʃ ʒ tʃ dʒ h m n ŋ l r j w'.split(' ');
const LONGEST_FIRST = [...SYMBOLS].sort((a, b) => b.length - a.length);

export interface Phoneme {
  symbol: string;
  stress: string;
  /** The first sound of a word. */
  starts: boolean;
}

export function phonemes(ipa: string): Phoneme[] {
  const found: Phoneme[] = [];
  let stress = '';
  let starts = true;
  for (let i = 0; i < ipa.length; ) {
    const char = ipa[i]!;
    if (char === 'ˈ' || char === 'ˌ') stress = char;
    else if (char === ' ') starts = true;
    else if (char !== '/') {
      // The short i at the end of «happy» is the same sound as /iː/.
      const symbol = LONGEST_FIRST.find((known) => ipa.startsWith(known, i)) ?? (char === 'i' ? 'iː' : null);
      if (symbol) {
        found.push({ symbol, stress, starts });
        stress = '';
        starts = false;
        i += char === 'i' && ipa[i + 1] !== 'ː' ? 1 : symbol.length;
        continue;
      }
    }
    i++;
  }
  return found;
}
