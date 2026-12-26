import { C, E, L, M, P, R, T, at, blob, face, grid, person, rod } from '../draw.mjs';
import { star } from '../things.mjs';

const clip = (id, r, d) => `<clipPath id="${id}"><circle r="${r}"/></clipPath><g clip-path="url(#${id})">${d}</g>`;
function space() {
  let s = R(0, 0, 800, 600, 0, '#1c2550');
  // A fixed scattering of small stars
  s += [...Array(90).keys()].map((i) => E((i * 197) % 800, (i * 131 + (i % 7) * 53) % 600, i % 5 ? 1.4 : 2.4, i % 5 ? 1.4 : 2.4, i % 3 ? '#dfe6ff' : '#ffe9a8')).join('');
  s += E(-30, 170, 150, 150, '#ffb52e', '#c4690e', 4) + E(-30, 170, 126, 126, C.sun) + L('M134,104L160,94M142,170H172M130,240L156,252M104,300L124,320M108,50L126,32', C.sun, 7);
  s += at(268, 170, clip('earth', 58, E(0, 0, 58, 58, C.sea) + P(blob([[-40, -40], [-8, -52], [4, -30], [-16, -12], [-30, 2], [-50, -10]]), C.leaf) + P(blob([[-14, 8], [6, 12], [4, 38], [-10, 52], [-22, 26]]), C.leaf) + P(blob([[24, -30], [56, -26], [58, 14], [36, 20], [20, -4]]), C.leaf) + L('M-50,-22q14,-8 30,0M4,24q16,-8 34,0', C.white, 6)) + E(0, 0, 58, 58, 'none', C.seaD, 3));
  s += at(382, 92, E(0, 0, 27, 27, '#e3e6e8', '#8a9298', 3) + E(-9, -7, 6, 6, '#c2c9cd', '#8a9298', 1.4) + E(9, 6, 8, 7, '#c2c9cd', '#8a9298', 1.4) + E(-6, 13, 4, 4, '#c2c9cd', '#8a9298', 1.4));
  s += at(474, 206, E(0, 0, 38, 38, '#d9623a', '#7d2a12', 3) + P('M-34,-12Q-10,-2 14,-14T36,-10', 'none', '#b04a28', 6) + E(-10, 16, 8, 5, '#b04a28') + E(16, 10, 6, 4, '#b04a28') + P('M-14,-35Q0,-30 14,-35Q0,-42 -14,-35Z', C.white));
  const ring = (d, k) => L(d, '#8a6a2a', k + 4) + L(d, '#e6d19a', k);
  s += at(646, 190, `<g transform="rotate(-16)">${ring('M-104,0A104,26 0 0 1 104,0', 9)}${clip('saturn', 60, E(0, 0, 60, 60, '#f1cf82') + L('M-60,-22H60M-60,18H60', '#d9ab56', 11))}${E(0, 0, 60, 60, 'none', '#8a6a2a', 3)}${ring('M-104,0A104,26 0 0 0 104,0', 9)}</g>`);
  // Rocket
  s += at(150, 440, `<g transform="rotate(24)">${P('M-16,66Q-20,96 0,122Q20,96 16,66Z', C.orange, C.orangeD, 2.4) + P('M-8,66Q-8,84 0,98Q8,84 8,66Z', C.sun) + M(P('M24,16L52,54V74L22,58Z', C.red, C.redD, 2.6)) + P('M0,-106Q34,-62 28,24L22,66H-22L-28,24Q-34,-62 0,-106Z', C.white, C.steelD, 2.8) + P('M0,-106Q20,-80 26,-52H-26Q-20,-80 0,-106Z', C.red, C.redD, 2.6) + E(0, -18, 15, 15, C.sky, C.seaD, 4) + P('M-5,30H5V70H-5Z', C.red, C.redD, 2)}</g>`);
  // Astronaut
  const suit = '#f2f4f5', sd = '#7f8a90';
  s += at(336, 430, `<g transform="rotate(-10)">${R(-38, -30, 76, 76, 12, C.steelM, C.steelD, 2.4)}${L('M-26,-10Q-62,-18 -66,-52M26,-10Q58,6 66,-20M-15,44L-26,88M15,44L30,84', sd, 28)}${L('M-26,-10Q-62,-18 -66,-52M26,-10Q58,6 66,-20M-15,44L-26,88M15,44L30,84', suit, 23)}${R(-30, -26, 60, 76, 18, suit, sd, 2.4)}${R(-17, 0, 34, 24, 4, C.sea, C.seaD, 1.8)}${E(-8, 12, 4, 4, C.red)}${E(6, 12, 4, 4, C.sun)}${E(0, -58, 38, 37, suit, sd, 2.6)}${E(0, -56, 28, 26, '#2c3f6b', sd, 2.4)}${at(0, -55, face({ hair: 'brown', cut: 'none' }), 0.28)}${L('M-19,-66Q-14,-76 -4,-78', '#ffffffbb', 4)}</g>`);
  // Satellite and station
  s += at(522, 354, `<g transform="rotate(-18)">${L('M-70,0H70', C.steelD, 5) + M(R(26, -18, 56, 36, 2, C.blue, C.blueD, 2.4) + L('M44,-18V18M63,-18V18M26,0H82', C.blueL, 2)) + R(-18, -24, 36, 48, 5, C.sun, C.sunD, 2.4) + P('M-17,34Q0,18 17,34Z', C.white, C.steelD, 2.2) + L('M0,24V42', C.steelD, 3)}</g>`);
  s += at(716, 360, `<g transform="rotate(-38)">${P('M-10,-15L-96,-6L-84,0L-104,8L-10,15Z', '#8fd0ea', '#5aa9d6', 2) + P('M-4,-9L-60,0L-4,9Z', C.white) + E(0, 0, 18, 17, '#dff4ff', '#5aa9d6', 3)}</g>`);
  s += at(604, 54, star(), 1.5) + at(196, 58, star(), 1.1) + at(690, 46, star(), 0.9) + at(566, 86, star(), 0.8);
  // Galaxy
  s += at(484, 512, `<g transform="rotate(-18) scale(1,0.5)">${L('M0,0Q34,-30 60,4Q70,54 6,66Q-70,66 -84,4', '#b9a3ea', 13) + L('M0,0Q-34,30 -60,-4Q-70,-54 -6,-66Q70,-66 84,-4', '#8fa6f0', 13) + E(0, 0, 24, 24, '#fff3c4')}</g>`);
  // Telescope
  s += P('M560,600Q640,556 800,566V600Z', '#3a5a4a', '#1d3328', 2) + at(690, 520, L('M0,0L-32,62M0,0L32,58M0,0V60', C.woodD, 8) + L('M0,0L-32,62M0,0L32,58M0,0V60', C.wood, 4.6) + `<g transform="rotate(-32)">${R(-62, -13, 76, 26, 4, C.red, C.redD, 2.4) + R(12, -17, 48, 34, 4, C.red, C.redD, 2.4) + R(56, -20, 10, 40, 3, C.sun, C.sunD, 2.2) + R(-74, -8, 14, 16, 3, C.ink, C.dark, 2)}</g>` + E(0, 0, 7, 7, C.sun, C.sunD));
  // Asteroid
  s += at(76, 546, P(blob([[-34, -8], [-14, -28], [18, -24], [36, 0], [22, 24], [-10, 26]]), '#8d8078', '#4b423c', 2.8) + E(-10, -6, 7, 6, '#6f635c') + E(13, 6, 6, 5, '#6f635c') + E(-6, 14, 4, 4, '#6f635c'));
  return s;
}

// Flags, 108 by 72, with their emblems made simpler.
const W = 108, H = 72;
const flag = (id, d) => `<clipPath id="f-${id}"><rect x="-54" y="-36" width="${W}" height="${H}" rx="4"/></clipPath><g clip-path="url(#f-${id})">${d}</g>` + R(-54, -36, W, H, 4, 'none', C.steelD, 2);
const bars = (...c) => c.map((f, i) => R(-54 + i * W / c.length, -36, W / c.length + 0.4, H, 0, f)).join('');
const rows = (...c) => c.map((f, i) => R(-54, -36 + i * H / c.length, W, H / c.length + 0.4, 0, f)).join('');
const spark = (x, y, r, f, a = 0) => `<path transform="translate(${x},${y}) rotate(${a})" fill="${f}" d="M${[0, 1, 2, 3, 4].map((i) => { const p = i * 144 * Math.PI / 180; return `${(Math.sin(p) * r).toFixed(1)},${(-Math.cos(p) * r).toFixed(1)}`; }).join('L')}Z"/>`;
const flags = {
  spain: R(-54, -36, W, H, 0, '#c60b1e') + R(-54, -18, W, 36, 0, '#ffc400') + at(-20, 0, L('M-12,-8V11M12,-8V11', '#d9dde0', 3.4) + P('M-8,-7H8V5Q8,12 0,13Q-8,12 -8,5Z', '#c60b1e', '#8a6a10', 1) + P('M0,-7H8V3H0Z', '#f4ecec') + P('M-8,3H0V13Q-8,12 -8,5Z', '#ffc400') + P('M-8,-8L-9,-14L-4,-11L0,-15L4,-11L9,-14L8,-8Z', '#ffc400', '#8a6a10', 1)),
  portugal: R(-54, -36, W, H, 0, '#da291c') + R(-54, -36, 43, H, 0, '#046a38') + E(-11, 0, 14, 14, 'none', '#ffe900', 3.4) + P('M-19,-9H-3V3Q-3,10 -11,11Q-19,10 -19,3Z', '#da291c', C.white, 1.4) + P('M-15.500,-5.500H-6.500V2Q-6.500,6.500 -11,7Q-15.500,6.500 -15.500,2Z', C.white) + [[-11, -2.6], [-11, 1], [-13.4, 1], [-8.6, 1], [-11, 4.4]].map(([x, y]) => E(x, y, 1, 1.200, '#002d73')).join(''),
  france: bars('#0055a4', '#ffffff', '#ef4135'),
  italy: bars('#009246', '#ffffff', '#ce2b37'),
  uk: R(-54, -36, W, H, 0, '#012169') + L('M-54,-36L54,36M54,-36L-54,36', C.white, 14, 'style="stroke-linecap:butt"') + L('M-54,-33L0,3M54,33L0,-3M54,-39L0,-3M-54,39L0,3', '#c8102e', 4.6, 'style="stroke-linecap:butt"') + L('M0,-36V36M-54,0H54', C.white, 24, 'style="stroke-linecap:butt"') + L('M0,-36V36M-54,0H54', '#c8102e', 14, 'style="stroke-linecap:butt"'),
  ireland: bars('#169b62', '#ffffff', '#ff883e'),
  germany: rows('#000000', '#dd0000', '#ffce00'),
  netherlands: rows('#ae1c28', '#ffffff', '#21468b'),
  belgium: bars('#000000', '#fae042', '#ed2939'),
  switzerland: R(-54, -36, W, H, 0, '#d52b1e') + P('M-7,-22H7V-7H22V7H7V22H-7V7H-22V-7H-7Z', C.white),
  greece: R(-54, -36, W, H, 0, C.white) + [0, 2, 4, 6, 8].map((i) => R(-54, -36 + i * 8, W, 8, 0, '#0d5eaf')).join('') + R(-54, -36, 40, 40, 0, '#0d5eaf') + P('M-38,-36H-30V-20H-14V-12H-30V4H-38V-12H-54V-20H-38Z', C.white),
  sweden: R(-54, -36, W, H, 0, '#006aa7') + P('M-24,-36H-9V-7.500H54V7.500H-9V36H-24V7.500H-54V-7.500H-24Z', '#fecc00'),
  usa: R(-54, -36, W, H, 0, C.white) + [0, 2, 4, 6, 8, 10, 12].map((i) => R(-54, -36 + i * H / 13, W, H / 13, 0, '#b22234')).join('') + R(-54, -36, 48, H * 7 / 13, 0, '#3c3b6e') + [...Array(9).keys()].flatMap((r) => [...Array(r % 2 ? 5 : 6).keys()].map((c) => spark(-50 + c * 8 + (r % 2 ? 4 : 0), -32.500 + r * 4, 1.900, C.white))).join(''),
  canada: R(-54, -36, W, H, 0, C.white) + R(-54, -36, 27, H, 0, '#d80621') + R(27, -36, 27, H, 0, '#d80621') + P('M0,-24L5,-15L10,-17L8,-5L14,-11L16,-7L22,-8L20,-2L23,0L12,9L13,13L1,11L2,24H-2L-1,11L-13,13L-12,9L-23,0L-20,-2L-22,-8L-16,-7L-14,-11L-8,-5L-10,-17L-5,-15Z', '#d80621'),
  argentina: rows('#74acdf', '#ffffff', '#74acdf') + [...Array(16).keys()].map((i) => `<path transform="rotate(${i * 22.5})" d="M0,-6V-10.500" stroke="#e0951a" stroke-width="1.8"/>`).join('') + E(0, 0, 6, 6, '#f6b40e', '#85340a', 0.8),
  brazil: R(-54, -36, W, H, 0, '#009c3b') + P('M0,-29L46,0L0,29L-46,0Z', '#ffdf00') + E(0, 0, 16.500, 16.500, '#002776') + L('M-15.500,-4Q2,-7 15,5', C.white, 3.2, 'style="stroke-linecap:butt"') + [[-7, 4], [-2, 8], [4, 9], [8, 11], [-9, 9], [1, 3], [0, -10]].map(([x, y]) => E(x, y, 0.9, 0.9, C.white)).join(''),
  morocco: R(-54, -36, W, H, 0, '#c1272d') + `<path fill="none" stroke="#006233" stroke-width="3.4" stroke-linejoin="round" d="M${[0, 1, 2, 3, 4].map((i) => { const p = i * 144 * Math.PI / 180; return `${(Math.sin(p) * 17).toFixed(1)},${(-Math.cos(p) * 17).toFixed(1)}`; }).join('L')}Z"/>`,
  india: rows('#ff9933', '#ffffff', '#138808') + E(0, 0, 9.500, 9.500, 'none', '#000080', 1.6) + [...Array(12).keys()].map((i) => `<path transform="rotate(${i * 15})" d="M0,-9V9" stroke="#000080" stroke-width="0.6"/>`).join('') + E(0, 0, 1.800, 1.800, '#000080'),
  china: R(-54, -36, W, H, 0, '#de2910') + spark(-36, -18, 11, '#ffde00') + [[-18, -29, -23], [-11, -22, 45], [-11, -11, 0], [-18, -4, 20]].map(([x, y, a]) => spark(x, y, 3.6, '#ffde00', a)).join(''),
  japan: R(-54, -36, W, H, 0, C.white) + E(0, 0, 21.600, 21.600, '#bc002d'),
};
const countries = grid(Object.entries(flags).map(([id, d]) => [id, at(0, 2, flag(id, d), 1)]), { cols: 4, h: 750 });

export default [
  {
    id: 'espacio', group: 'naturaleza', title: 'El espacio | Space | L\'espace | Der Weltraum | De ruimte', thumb: [190, 70, 400, 260],
    drawings: [{ draw: space, words: `
sun|el Sol|Sun|le Soleil|die Sonne|de zon|58,180
El Sol es una estrella.|The Sun is a star.|Le Soleil est une étoile.|Die Sonne ist ein Stern.|De zon is een ster.
earth|la Tierra|Earth|la Terre|die Erde|de aarde|268,250
La Tierra gira alrededor del Sol.|The Earth goes round the Sun.|La Terre tourne autour du Soleil.|Die Erde dreht sich um die Sonne.|De aarde draait om de zon.
moon|la Luna|Moon|la Lune|der Mond|de maan|382,140
La Luna gira alrededor de la Tierra.|The Moon goes round the Earth.|La Lune tourne autour de la Terre.|Der Mond dreht sich um die Erde.|De maan draait om de aarde.
planet|el planeta|planet|la planète|der Planet|de planeet|474,266
Marte es un planeta rojo.|Mars is a red planet.|Mars est une planète rouge.|Mars ist ein roter Planet.|Mars is een rode planeet.
rings|los anillos|rings|les anneaux|die Ringe|de ringen|690,268|700,196
Saturno tiene anillos.|Saturn has rings.|Saturne a des anneaux.|Saturn hat Ringe.|Saturnus heeft ringen.
star|la estrella|star|l'étoile|der Stern|de ster|604,92
Esa estrella brilla mucho.|That star is very bright.|Cette étoile brille beaucoup.|Der Stern dort leuchtet sehr hell.|De ster daar schijnt heel fel.
rocket|el cohete|rocket|la fusée|die Rakete|de raket|146,440
El cohete despega a las diez.|The rocket takes off at ten.|La fusée décolle à dix heures.|Die Rakete startet um zehn.|De raket vertrekt om tien uur.
astronaut|la astronauta|astronaut|l'astronaute|die Astronautin|de astronaut|338,546
La astronauta flota en el espacio.|The astronaut floats in space.|L'astronaute flotte dans l'espace.|Die Astronautin schwebt im Weltraum.|De astronaut zweeft in de ruimte.
satellite|el satélite|satellite|le satellite|der Satellit|de satelliet|524,410
El satélite envía fotos de la Tierra.|The satellite sends pictures of the Earth.|Le satellite envoie des photos de la Terre.|Der Satellit schickt Fotos von der Erde.|De satelliet stuurt foto's van de aarde.
comet|el cometa|comet|la comète|der Komet|de komeet|720,404
El cometa tiene una cola larga.|The comet has a long tail.|La comète a une longue queue.|Der Komet hat einen langen Schweif.|De komeet heeft een lange staart.
galaxy|la galaxia|galaxy|la galaxie|die Galaxie|het sterrenstelsel|484,560
En una galaxia hay millones de estrellas.|There are millions of stars in a galaxy.|Dans une galaxie, il y a des millions d'étoiles.|In einer Galaxie gibt es Millionen Sterne.|In een sterrenstelsel zijn miljoenen sterren.
telescope|el telescopio|telescope|le télescope|das Teleskop|de telescoop|700,484
Con el telescopio vemos la Luna.|We can see the Moon with the telescope.|Avec le télescope, on voit la Lune.|Mit dem Teleskop sehen wir den Mond.|Met de telescoop zien we de maan.
asteroid|el asteroide|asteroid|l'astéroïde|der Asteroid|de asteroïde|80,494
Un asteroide es una roca del espacio.|An asteroid is a rock in space.|Un astéroïde est un rocher de l'espace.|Ein Asteroid ist ein Fels im Weltraum.|Een asteroïde is een rots in de ruimte.` }],
  },
  {
    id: 'paises', group: 'calle', title: 'Los países | Countries | Les pays | Die Länder | Landen', thumb: [0, 0, 400, 260],
    drawings: [{ ...countries, box: [0, 0, 800, 750], words: `
spain|España|Spain|l'Espagne|Spanien|Spanje
En España se cena tarde.|People have dinner late in Spain.|En Espagne, on dîne tard.|In Spanien isst man spät zu Abend.|In Spanje eten ze laat.
portugal|Portugal|Portugal|le Portugal|Portugal|Portugal
Portugal está al lado de España.|Portugal is next to Spain.|Le Portugal est à côté de l'Espagne.|Portugal liegt neben Spanien.|Portugal ligt naast Spanje.
france|Francia|France|la France|Frankreich|Frankrijk
La torre Eiffel está en Francia.|The Eiffel Tower is in France.|La tour Eiffel est en France.|Der Eiffelturm steht in Frankreich.|De Eiffeltoren staat in Frankrijk.
italy|Italia|Italy|l'Italie|Italien|Italië
La pizza viene de Italia.|Pizza comes from Italy.|La pizza vient d'Italie.|Pizza kommt aus Italien.|Pizza komt uit Italië.
uk|el Reino Unido|United Kingdom|le Royaume-Uni|Großbritannien|het Verenigd Koninkrijk
Londres está en el Reino Unido.|London is in the United Kingdom.|Londres est au Royaume-Uni.|London ist die Hauptstadt von Großbritannien.|Londen ligt in het Verenigd Koninkrijk.
ireland|Irlanda|Ireland|l'Irlande|Irland|Ierland
En Irlanda llueve a menudo.|It often rains in Ireland.|Il pleut souvent en Irlande.|In Irland regnet es oft.|In Ierland regent het vaak.
germany|Alemania|Germany|l'Allemagne|Deutschland|Duitsland
Berlín es la capital de Alemania.|Berlin is the capital of Germany.|Berlin est la capitale de l'Allemagne.|Berlin ist die Hauptstadt von Deutschland.|Berlijn is de hoofdstad van Duitsland.
netherlands|los Países Bajos|Netherlands|les Pays-Bas|die Niederlande|Nederland
En los Países Bajos hay muchas bicis.|There are lots of bikes in the Netherlands.|Il y a beaucoup de vélos aux Pays-Bas.|Die Niederlande haben viele Fahrräder.|In Nederland zijn er veel fietsen.
belgium|Bélgica|Belgium|la Belgique|Belgien|België
El chocolate de Bélgica es famoso.|Chocolate from Belgium is famous.|Le chocolat de Belgique est célèbre.|Schokolade aus Belgien ist berühmt.|Chocola uit België is beroemd.
switzerland|Suiza|Switzerland|la Suisse|die Schweiz|Zwitserland
En Suiza hay montañas muy altas.|There are very high mountains in Switzerland.|En Suisse, il y a de très hautes montagnes.|Die Schweiz hat sehr hohe Berge.|In Zwitserland zijn heel hoge bergen.
greece|Grecia|Greece|la Grèce|Griechenland|Griekenland
Grecia tiene muchas islas.|Greece has many islands.|La Grèce a beaucoup d'îles.|Griechenland hat viele Inseln.|Griekenland heeft veel eilanden.
sweden|Suecia|Sweden|la Suède|Schweden|Zweden
En Suecia nieva en invierno.|It snows in winter in Sweden.|En Suède, il neige en hiver.|In Schweden schneit es im Winter.|In Zweden sneeuwt het in de winter.
usa|Estados Unidos|United States|les États-Unis|die USA|de Verenigde Staten
Nueva York está en Estados Unidos.|New York is in the United States.|New York se trouve aux États-Unis.|Die USA sind sehr groß.|New York ligt in de Verenigde Staten.
canada|Canadá|Canada|le Canada|Kanada|Canada
En Canadá hay osos.|There are bears in Canada.|Au Canada, il y a des ours.|In Kanada gibt es Bären.|In Canada zijn er beren.
argentina|Argentina|Argentina|l'Argentine|Argentinien|Argentinië
El tango es de Argentina.|Tango comes from Argentina.|Le tango vient d'Argentine.|Tango kommt aus Argentinien.|De tango komt uit Argentinië.
brazil|Brasil|Brazil|le Brésil|Brasilien|Brazilië
En Brasil hablan portugués.|They speak Portuguese in Brazil.|Au Brésil, on parle portugais.|In Brasilien spricht man Portugiesisch.|In Brazilië spreken ze Portugees.
morocco|Marruecos|Morocco|le Maroc|Marokko|Marokko
Marruecos está en África.|Morocco is in Africa.|Le Maroc est en Afrique.|Marokko liegt in Afrika.|Marokko ligt in Afrika.
india|la India|India|l'Inde|Indien|India
En la India hay tigres.|There are tigers in India.|Il y a des tigres en Inde.|In Indien gibt es Tiger.|In India zijn er tijgers.
china|China|China|la Chine|China|China
China es un país enorme.|China is a huge country.|La Chine est un pays immense.|China ist ein riesiges Land.|China is een enorm land.
japan|Japón|Japan|le Japon|Japan|Japan
En Japón comen con palillos.|They eat with chopsticks in Japan.|Au Japon, on mange avec des baguettes.|In Japan isst man mit Stäbchen.|In Japan eten ze met stokjes.` }],
  },
];
