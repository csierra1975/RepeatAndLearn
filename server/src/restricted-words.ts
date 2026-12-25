// The words that cannot appear in a phrase. To restrict another one, add it to its language:
//   'puta'      the word and its plurals and genders, as that language makes them (`variants`)
//   'mierd*'    any word that starts like that
//   '*fuck*'    any word that has that inside
//   'hijo de perra'   several words in a row
// They are written without accents, except for the ñ, because accents do not count when comparing.
// `everywhere` is looked for in any phrase; `own`, only in phrases in that language, because the
// same letters can be a normal word or a name in another one («bite» in English, «pute» and «dick» in German).
// A word goes in `everywhere` only if it means nothing innocent in the others.
// Words that are mostly used with an innocent meaning are left out on purpose: zorra, capullo, cock, schwanz.

export interface RestrictedWords {
  everywhere: string[];
  own: string[];
}

export const RESTRICTED: Record<string, RestrictedWords> = {
  es: {
    everywhere: [
      'puto', 'puta', 'puton', 'putada', 'putero', 'puticlub', 'putear', 'puteado', '*hijoput*', '*hijaput*', '*hijueput*',
      '*hijodeput*', '*hijadeput*', 'mierd*', 'comemierd*', 'coño', 'coñazo', 'gilipoll*', 'gilipuert*', 'soplapoll*',
      'comepoll*', 'chupapoll*', 'pollon', 'cabron*', 'encabron*', 'maricon*', 'amariconad*', 'cojon*', 'acojon*',
      'descojon*', 'joder*', 'jodido', 'jodidamente', 'jodiendo', 'jodienda', 'jodete', 'jodeos', 'jodeis', 'jodamos', 'jodemos',
      'follar*', 'follad*', 'follando*', 'follamos', 'follamig*', 'chingar*', 'chingad*', 'chingon*', 'chingue*',
      'pendej*', 'culero', 'huevon*', 'weon', 'pelotud*', 'malparid*', 'carajo', 'hijo de perra', 'hija de perra', 'hijos de perra',
      'subnormal', 'mongolico', 'negrata', 'sudaca', 'judiada', 'furcia', 'ramera', 'bujarron',
      'polla', 'pollazo', 'hostia', 'folla', 'follan', 'follo', 'chinga', 'bollera', 'travelo', 'verga', 'cagar',
      'cagarla', 'cagarse', 'cagarme', 'cagarte', 'cagad*', 'cagon*', 'cagate', 'bastardo', 'me cago en',
    ],
    own: [
      'jode', 'joden', 'jodes', 'jodan', 'jodas', 'jodo', 'jodio', 'marica', 'mamon', 'pajero',
    ],
  },
  en: {
    everywhere: [
      '*fuck*', 'fucc', 'fuk', 'fuking', 'fck', 'fcking', 'stfu', 'shit', 'shitty', 'shittier', 'shittiest', 'shitting',
      'shitted', 'shithead', 'shithole', 'shitface*', 'shitload', 'shitshow', 'shite', '*bullshit*', 'horseshit',
      'dipshit', 'batshit', 'bitch', 'bitchy', 'bitching', 'bitched', 'biatch', 'cunt', 'cunty', 'asshole', 'arsehole',
      'jackass', 'dumbass', 'dickhead', 'cocksuck*', 'pussy', 'wanker', 'wanking', 'twat', 'slut', 'slutty', 'whore',
      'bollocks', 'blowjob', 'handjob', 'jizz', 'titties', 'douchebag', 'nigger*', 'nigga', 'faggot*', 'tranny',
      'shemale', 'son of a bitch',
      'arse', 'tits', 'fag', 'piss', 'pissed', 'pissing', 'bastard', 'retarded', 'gook', 'wank',
    ],
    own: [
      'ass', 'dick', 'retard', 'spic', 'chink', 'kike', 'paki',
    ],
  },
  fr: {
    everywhere: [
      'putain', 'merde', 'merdique', 'merdeu*', 'emmerd*', 'demerd*', 'connard', 'connarde', 'connasse', 'conasse',
      'connerie', 'salaud', 'salope', 'saloperie', 'encule', 'enculee', 'enculer', 'enculez', 'enculade', 'enculeur', 'couille', 'couillon', 'branleur', 'branleuse', 'petasse',
      'pouffiasse', 'poufiasse', 'tarlouze', 'gouine', 'bougnoule', 'negresse', 'youpin', 'youpine', 'trouduc', 'ta gueule',
      'vos gueules', 'trou du cul', 'fils de pute',
      'conne', 'foutre', 'branler', 'chiant', 'chiante', 'negre', 'bamboula', 'bicot',
    ],
    own: [
      'pute', 'con', 'bite', 'bordel', 'chier', 'nique*', 'batard', 'batarde', 'pede',
    ],
  },
  de: {
    everywhere: [
      '*scheiss*', '*arschloch*', 'arschlocher', 'arschgeige', 'arschkriech*', 'verarsch*', 'ficken', 'fickt', 'ficker',
      'gefickt', 'verfickt*', 'fickdich', 'fotze', 'hurensohn*', 'nutte', 'wichser*', 'wichsen', 'wixer',
      'schlampe', 'miststuck', 'schwuchtel', 'missgeburt', 'schwanzlutsch*', 'titten', 'verpiss*', 'pisser',
      'drecksau', 'dreckskerl', 'drecksack', 'beschissen*', 'halt die fresse',
      'arsch', 'arsche', 'fick', 'ficke', 'kacke', 'neger', 'spast', 'spasti', 'pissen',
    ],
    // «huren» is «to rent» in Dutch.
    own: ['hure', 'huren', 'kanake', 'mongo', 'bastard'],
  },
  nl: {
    everywhere: [
      'klootzak*', 'godverdomme', 'godver', 'verdomme', 'kutwijf', 'kutzooi', 'klotezooi', 'teringlijer', 'tyfuslijer',
      'kankerlijer', 'kankerhoer', 'hoerenzoon', 'hoerenjong', 'mongool', 'flikker', 'mietje', 'neuken', 'geneukt',
      'neukt', 'pijpbeurt', 'aftrekken jezelf', 'rot op', 'val dood', 'schijtlijster', 'schoft',
    ],
    // «kanker», «eikel» and «pik» are left out: they are mostly used with their innocent meaning.
    own: ['kut', 'klote', 'lul', 'hoer', 'trut', 'teef', 'slet'],
  },
};

/** Names and set phrases that contain a restricted word and are fine. Written like the words above. */
export const ALLOWED = [
  'moby dick', 'dick van dyke', 'dick tracy', 'philip k dick', 'pussy cat', 'pussy willow', 'chink in the armour',
  'chink in the armor', 'pique niqu*', 'con carne', 'muckefuck',
];

/** The other forms of a word of the lists: plurals, and genders where they are regular. */
export function variants(lang: string, word: string): string[] {
  switch (lang) {
    case 'es':
      if (word.endsWith('on')) return ['es', 'a', 'as'].map((end) => word + end);
      if (word.endsWith('o')) return ['os', 'a', 'as', 'ito', 'ita', 'itos', 'itas'].map((end) => word.slice(0, -1) + end);
      return [/[aeiou]$/.test(word) ? `${word}s` : `${word}es`];
    case 'en':
      if (/[^aeiou]y$/.test(word)) return [`${word.slice(0, -1)}ies`];
      return [/(s|x|z|ch|sh)$/.test(word) ? `${word}es` : `${word}s`];
    case 'fr':
      return [`${word}s`];
    case 'nl':
      return (word.endsWith('e') ? ['n', 's'] : ['en', 's', 'e', 'je', 'jes']).map((end) => word + end);
    case 'de':
      return (word.endsWith('e') ? ['n'] : ['e', 'en', 'er', 'es', 's', 'n']).map((end) => word + end);
    default:
      return [];
  }
}
