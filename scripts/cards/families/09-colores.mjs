import { C, E, L, M, P, R, T, at, blob, flip, grid, person, rod, uni } from '../draw.mjs';
import { apple, backpack, ball, bed, bench, books, clock, flower, moon, pine, star, sun, tree } from '../things.mjs';
import { bike, train } from '../vehicles.mjs';

const splash = (f, s) => P(blob([[-44, -4], [-30, -20], [-26, -38], [-8, -30], [10, -44], [20, -26], [42, -24], [36, -4], [50, 12], [30, 20], [24, 38], [4, 28], [-14, 42], [-22, 22], [-42, 20]]), f, s, 2.4) + E(-48, -26, 6, 6, f, s, 2) + E(46, 34, 7, 7, f, s, 2) + L('M-20,-14q6,-8 16,-8', '#ffffff99', 6);
const colours = grid([['red', C.red, C.redD], ['orange', C.orange, C.orangeD], ['yellow', '#ffd93b', C.sunD], ['green', C.leaf, C.leafD], ['lightblue', '#8fd0f0', C.seaD], ['blue', C.blue, C.blueD], ['purple', C.violet, C.violetD], ['pink', '#f59bb8', '#a8446a'], ['brown', C.brown, C.brownD], ['black', '#2a2f33', '#000'], ['grey', '#9aa3a8', '#566066'], ['white', C.white, C.steelD]].map(([id, f, s]) => [id, splash(f, s)]), { cols: 4, tiles: 1, dy: -4 });
const heart = 'M0,40C-58,4 -48,-42 -20,-38Q-4,-36 0,-18Q4,-36 20,-38C48,-42 58,4 0,40Z';
const shapes = grid([
  ['circle', E(0, 0, 42, 42, C.red, C.redD, 3)], ['square', R(-40, -40, 80, 80, 2, C.blue, C.blueD, 3)], ['triangle', P('M0,-42L48,38H-48Z', C.sun, C.sunD, 3)], ['rectangle', R(-56, -32, 112, 64, 2, C.leaf, C.leafD, 3)],
  ['oval', E(0, 0, 56, 34, C.violet, C.violetD, 3)], ['diamond', P('M0,-46L36,0L0,46L-36,0Z', C.orange, C.orangeD, 3)], ['star', at(0, 0, star(), 3.1)], ['heart', P(heart, '#f59bb8', '#a8446a', 3)],
  ['cube', P('M-34,-20L4,-34L40,-20L2,-6Z', '#8fc3ea', C.blueD, 2.6) + P('M-34,-20L2,-6V42L-34,26Z', C.blue, C.blueD, 2.6) + P('M40,-20L2,-6V42L40,26Z', C.blueL, C.blueD, 2.6)], ['sphere', E(0, 0, 42, 42, C.green, C.greenD, 3) + P('M-42,0A42,14 0 0 0 42,0', 'none', C.greenD, 2.2) + L('M-42,0A42,14 0 0 1 42,0', C.greenD, 2, 'stroke-dasharray="5 6"') + E(-15, -20, 10, 7, '#ffffff88')], ['cone', P('M0,-46L40,30A40,12 0 0 1 -40,30Z', C.red, C.redD, 3) + L('M-40,30A40,12 0 0 1 40,30', C.redD, 2, 'stroke-dasharray="5 6"')], ['cylinder', P('M-32,-32V32A32,11 0 0 0 32,32V-32Z', C.sun, C.sunD, 3) + E(0, -32, 32, 11, '#ffe08a', C.sunD, 3)],
], { cols: 4 });

const digital = (a) => R(-48, -26, 96, 56, 10, C.ink, C.dark, 2.6) + R(-40, -18, 80, 40, 4, '#c8e6b8') + T(0, 13, a, 30, C.ink, 800);
const c = (h, m) => clock(44, h, m);
const sky = (top, ground, extra) => `<clipPath id="r${top.slice(1)}"><rect x="-58" y="-44" width="116" height="88" rx="12"/></clipPath><g clip-path="url(#r${top.slice(1)})">${R(-58, -44, 116, 88, 0, top) + extra + P('M-60,46V22Q-10,4 60,20V46Z', ground)}</g>` + R(-58, -44, 116, 88, 12, 'none', C.skyD, 2);
const hours = grid([
  ['oclock', c(3, 0)], ['quarterpast', c(3, 15)], ['halfpast', c(3, 30)], ['quarterto', c(2, 45)],
  ['clock', at(0, 0, R(-46, -46, 92, 92, 16, C.wood, C.woodD, 2.6) + clock(36, 10, 10))], ['alarm', M(L('M22,34L32,46', C.redD, 8) + E(26, -34, 15, 13, C.sun, C.sunD, 2.2)) + clock(38, 7, 0) + L('M0,-40V-50M-6,-51H6', C.redD, 5)], ['watch', P('M-15,-46H15L18,-20H-18ZM-15,46H15L18,20H-18Z', C.brown, C.brownD, 2.2) + clock(27, 1, 50) + R(27, -4, 7, 8, 2, C.sun, C.sunD)], ['hourglass', P('M-26,-38H26Q26,-14 5,0Q26,14 26,38H-26Q-26,14 -5,0Q-26,-14 -26,-38Z', '#e6f4fa', C.skyD, 2.4) + P('M-19,-20H19Q14,-8 0,0Q-14,-8 -19,-20ZM-22,36Q-14,18 0,14Q14,18 22,36Z', C.sun) + L('M0,0V16', C.sun, 3) + R(-34, -47, 68, 10, 4, C.woodM, C.woodD, 2.2) + R(-34, 37, 68, 10, 4, C.woodM, C.woodD, 2.2)],
  ['morning', sky('#ffe3b8', C.leafL, at(0, 16, sun(), 0.8))], ['afternoon', sky('#bfe3f6', C.leafL, at(24, -18, sun(), 0.5) + at(-22, 32, tree(), 0.44))], ['night', sky('#26335f', '#1e4a3a', at(-14, -8, moon(), 0.72) + at(28, -24, star(), 0.7) + at(36, 2, star(), 0.5))], ['minute', digital('10:01')],
], { cols: 3 });

const page = (n, draw, f = C.red, s = C.redD) => R(-46, -46, 92, 92, 9, C.white, C.steelD, 2.2) + P('M-46,-26V-37Q-46,-46 -37,-46H37Q46,-46 46,-37V-26Z', f, s, 2.2) + L('M-24,-52V-40M24,-52V-40', C.ink, 5) + T(0, -30, n, 15, C.white, 800) + at(0, 10, draw);
const tint = [[C.red, C.redD], [C.orange, C.orangeD], ['#e0a21a', C.sunD], [C.leaf, C.leafD], [C.sea, C.seaD], [C.blue, C.blueD], [C.violet, C.violetD]];
const book = P('M0,-14Q-18,-24 -34,-16V18Q-18,10 0,20Q18,10 34,18V-16Q18,-24 0,-14Z', C.white, C.blueD, 2.2) + L('M0,-14V20M-26,-6q10,-4 18,0M-26,4q10,-4 18,0M8,-6q10,-4 18,0M8,4q10,-4 18,0', C.blueD, 1.8);
const note = L('M-10,14V-18L16,-24V8', C.violetD, 5) + E(-17, 16, 9, 7, C.violetD) + E(9, 10, 9, 7, C.violetD);
const broom = L('M14,-32L-6,6', C.woodD, 6) + P('M-16,2L6,12L-2,34L-34,22Z', C.sun, C.sunD, 2);
const week = grid([
  ['monday', backpackIn()], ['tuesday', book], ['wednesday', at(0, 2, ball(24))], ['thursday', note], ['friday', at(0, 2, P('M-30,-10H30V24H-30Z', C.ink, C.dark, 2) + P('M-30,-12L26,-28L30,-18L-26,-2Z', C.white, C.dark, 2) + L('M-14,-16l8,8M4,-21l8,8', C.dark, 5))], ['saturday', at(0, 24, bike(), 0.5)], ['sunday', at(-2, 22, bed(), 0.38)],
].map(([id, d], i) => [id, page(i + 1, d, ...tint[i])]), { cols: 4, h: 440 });
function backpackIn() { return at(0, 28, backpack(), 0.62); }
const snowman = E(0, 14, 17, 15, C.white, C.steelD, 2) + E(0, -9, 12, 12, C.white, C.steelD, 2) + P('M0,-9L14,-6L0,-4Z', C.orange, C.orangeD, 1.2) + E(-4, -12, 1.6, 1.8, C.ink) + E(4, -12, 1.6, 1.8, C.ink) + R(-11, -23, 22, 5, 1, C.ink) + R(-7, -34, 14, 12, 1, C.ink);
const mask = P('M-34,-12Q-18,-22 0,-12Q18,-22 34,-12Q34,16 14,16Q4,14 0,6Q-4,14 -14,16Q-34,16 -34,-12Z', C.violet, C.violetD, 2.2) + E(-16, 0, 8, 6, C.white, C.violetD) + E(16, 0, 8, 6, C.white, C.violetD) + L('M30,-14Q34,-30 24,-34M24,-16Q24,-28 16,-32', C.sun, 4);
const umbrella = P('M-34,0Q-30,-32 0,-32Q30,-32 34,0Q24,-8 12,0Q0,-8 -12,0Q-24,-8 -34,0Z', C.sea, C.seaD, 2.2) + L('M0,-36V20Q0,30 -10,26', C.ink, 4);
const pumpkin = uni(['M-32,6a14,20 0 0 1 24,-18a16,20 0 0 1 16,0a14,20 0 0 1 24,18a20,20 0 0 1 -24,20h-16a20,20 0 0 1 -24,-20Z'], C.orange, C.orangeD, 2) + L('M-10,-10Q-16,8 -10,24M10,-10Q16,8 10,24', C.orangeD, 2) + rod('M0,-14V-26', C.leaf, C.leafD, 6);
const year = grid([
  ['january', snowman], ['february', mask], ['march', at(0, 0, L('M0,26L0,-4M0,-4L-20,-28M0,-4L20,-28', C.woodD, 3) + P('M0,-36L26,-8L0,20L-26,-8Z', C.sun, C.sunD, 2.2) + L('M0,-36V20M-26,-8H26', C.sunD, 1.8) + L('M0,20q8,6 0,12', C.red, 3))], ['april', umbrella], ['may', at(-14, 30, flower(), 0.95) + at(16, 30, flower(C.violet, C.violetD), 0.8)], ['june', at(0, 4, [...Array(9).keys()].map((i) => { const x = [-22, 0, 22, -12, 11, 0, -26, 25, 0][i], y = [-10, -14, -8, 6, 7, 20, 4, 6, -26][i]; return E(x, y, 9, 9, C.red, C.redD, 1.8); }).join('') + L('M-22,-19L0,-36M22,-17L0,-36', C.leafD, 2.6))],
  ['july', at(0, 0, sun(), 0.62)], ['august', at(0, 0, L('M0,30L0,-14', C.woodD, 5) + P('M-34,-6Q-28,-34 0,-34Q28,-34 34,-6Z', C.red, C.redD, 2.2) + P('M-12,-6Q-10,-30 0,-34Q10,-30 12,-6Z', C.white, C.redD, 1.6) + P('M-40,32Q0,20 40,32Z', '#f1d27a', C.sunD, 2))], ['september', book], ['october', at(0, 2, pumpkin, 0.95)], ['november', P('M0,-34Q34,-8 4,24Q-32,6 0,-34Z', C.orange, C.orangeD, 2.2) + L('M0,-26L4,34M2,-4L16,-10M2,6L-12,-2', C.orangeD, 2.4)], ['december', at(0, 32, pine(), 0.42) + at(0, -23, star(), 0.5) + [[-6, 16], [7, 9], [2, -6], [-6, 2]].map(([x, y]) => E(x, y, 3.4, 3.4, C.red, C.redD, 1)).join('')],
].map(([id, d], i) => [id, page(i + 1, d, ...tint[i % 7])]), { cols: 4 });

const slide = () => L('M62,0V-150M96,0V-150M62,-30H96M62,-60H96M62,-90H96M62,-120H96', C.steelD, 7) + P('M58,-146L-74,-12Q-88,0 -104,0V-14Q-94,-14 -86,-22L46,-158H100V-146Z', C.sun, C.sunD, 2.4) + L('M62,-150V-186M96,-150V-186M62,-186H96', C.red, 7);
const swing = () => L('M-104,0L-72,-190M-40,0L-72,-190M104,0L72,-190M40,0L72,-190', C.redD, 9) + L('M-104,0L-72,-190M-40,0L-72,-190M104,0L72,-190M40,0L72,-190', C.red, 5) + L('M-78,-190H78', C.blueD, 11) + L('M-78,-190H78', C.blue, 7) + L('M-32,-188V-58M12,-188V-58', C.steelD, 3.4) + R(-40, -60, 60, 10, 4, C.woodM, C.woodD, 2);
const seesaw = () => P('M-22,0L0,-44L22,0Z', C.green, C.greenD, 2.4) + L('M-112,-14L112,-76', C.blueD, 15) + L('M-112,-14L112,-76', C.blue, 10) + L('M-82,-22V-46M82,-68V-92', C.redD, 6) + E(0, -45, 6, 6, C.sun, C.sunD);
const teddy = () => { const f = '#c98d45', s = '#6b4226'; return M(E(24, -82, 10, 10, f, s, 2) + E(24, -82, 5, 5, '#f3d9a8') + P(blob([[18, -46], [40, -38], [38, -24], [18, -28]]), f, s, 2) + E(24, -8, 17, 13, f, s, 2) + E(27, -8, 8, 7, '#f3d9a8')) + E(0, -28, 27, 27, f, s, 2) + E(0, -26, 16, 17, '#f3d9a8') + E(0, -66, 29, 25, f, s, 2) + E(0, -58, 13, 10, '#f3d9a8', s, 1.4) + E(0, -63, 4.6, 3.4, C.ink) + M(E(12, -72, 3, 3.6, C.ink)) + L('M0,-60v5m-6,-1q6,5 12,0', s, 1.8); };
const kite = () => P('M0,-52L34,-8L0,44L-34,-8Z', C.sun, C.sunD, 2.4) + P('M0,-52L34,-8H0ZM0,-8V44L-34,-8Z', C.red, C.redD, 1.8) + L('M0,44q24,22 4,44t10,46', C.ink, 2) + [[8, 66], [6, 90], [6, 112]].map(([x, y]) => P(`M${x},${y}l-10,-6v12ZM${x},${y}l10,-6v12Z`, C.violet, C.violetD, 1.4)).join('');
const doll = () => at(0, 0, person({ hair: 'fair', cut: 'tails', skirt: 1, shirt: '#f59bb8', shirtD: '#a8446a', trousers: '#f59bb8', trousersD: '#a8446a' }), 0.44);
const blocks = () => R(-40, -34, 34, 34, 3, C.red, C.redD, 2.2) + R(-4, -34, 34, 34, 3, C.blue, C.blueD, 2.2) + `<g transform="rotate(-8 -6 -52)">${R(-24, -69, 34, 34, 3, C.sun, C.sunD, 2.2)}</g>` + E(-23, -17, 8, 8, C.white) + R(6, -24, 14, 14, 1, C.white) + P('M-7,-62L3,-44H-17Z', C.white);
const sandpit = () => P('M-130,0L-104,-54H104L130,0Z', '#f1d27a', C.sunD, 2.4) + L('M-130,0L-104,-54H104L130,0Z', C.woodD, 12) + L('M-130,0L-104,-54H104L130,0Z', C.woodM, 8) + at(48, -14, P('M-20,-36H20L15,0H-15Z', C.red, C.redD, 2.2) + L('M-18,-36Q0,-64 18,-36', C.redD, 4)) + at(-50, -12, P('M-38,0L-30,-30H-22V-38H-14V-30H-4V-38H4V-30H14V-38H22V-30H30L38,0Z', '#e6bd5c', C.sunD, 2.2) + P('M-7,0V-10Q0,-20 7,-10V0Z', C.sunD)) + at(-4, -4, L('M0,0L22,-22', C.blue, 6) + P('M-14,2L2,-8L8,4L-8,12Z', C.blue, C.blueD));
function park() {
  let s = R(0, 0, 800, 230, 0, '#cfe9f6') + R(0, 228, 800, 372, 0, C.leafL) + L('M0,228H800', C.leafD, 1.6) + at(748, 44, sun(), 0.7) + at(60, 236, tree(), 0.94) + at(742, 244, tree(C.leafL, C.leafD), 0.86);
  s += at(236, 300, swing()) + at(486, 300, slide(), 1.05);
  s += at(692, 78, kite(), 0.95);
  s += at(650, 380, seesaw(), 0.9) + at(148, 420, sandpit(), 0.92);
  s += at(338, 440, bench(), 1.5);
  s += P('M0,452Q400,424 800,452V600H0Z', '#f3e3bd', C.sunD, 2);
  s += at(74, 584, teddy(), 0.98) + at(184, 584, doll(), 1) + at(286, 580, blocks(), 1.05) + at(398, 548, ball(30)) + at(520, 576, [[-54, C.red, C.redD], [2, C.sun, C.sunD], [52, C.green, C.greenD]].map(([x, f, k], i) => (i ? L(`M${x - 30},-14h8`, C.ink, 4) : '') + (i ? R(x - 22, -36, 42, 26, 3, f, k, 2.2) + E(x - 10, -40, 7, 7, C.blue, C.blueD) + E(x + 8, -40, 7, 7, C.violet, C.violetD) : P(`M${x - 24},-10V-30H${x}V-52H${x + 24}V-10Z`, f, k, 2.2) + R(x + 4, -45, 15, 14, 2, C.sky, C.skyD) + R(x - 20, -46, 9, 17, 1, C.ink)) + E(x - 12, -7, 7, 7, C.ink) + E(x + 12, -7, 7, 7, C.ink)).join(''), 0.98);
  s += at(702, 582, bike(), 0.98);
  return s;
}

export default [
  {
    id: 'colores-formas', group: 'cole', title: 'Colores y formas | Colours and shapes | Les couleurs et les formes | Farben und Formen | Kleuren en vormen', thumb: [0, 0, 400, 260],
    drawings: [
      { id: 'colores', title: 'Colores', ...colours, words: `
red|rojo|red|rouge|rot|rood
El tomate es rojo.|The tomato is red.|La tomate, c'est rouge.|Die Tomate ist rot.|De tomaat is rood.
orange|naranja|orange|orange|orange|oranje
La zanahoria es naranja.|The carrot is orange.|La carotte est orange.|Die Karotte ist orange.|De wortel is oranje.
yellow|amarillo|yellow|jaune|gelb|geel
El sol es amarillo.|The sun is yellow.|Le soleil est jaune.|Die Sonne ist gelb.|De zon is geel.
green|verde|green|vert|grün|groen
El árbol es verde.|The tree is green.|L'arbre est vert.|Der Baum ist grün.|De boom is groen.
lightblue|azul claro|light blue|bleu clair|hellblau|lichtblauw
El cielo es azul claro.|The sky is light blue.|Le ciel est bleu clair.|Der Himmel ist hellblau.|De lucht is lichtblauw.
blue|azul|blue|bleu|blau|blauw
Mi pantalón es azul.|My trousers are blue.|Mon pantalon est bleu.|Meine Hose ist blau.|Mijn broek is blauw.
purple|morado|purple|violet|lila|paars
El globo es morado.|The balloon is purple.|Le ballon est violet.|Der Luftballon ist lila.|De ballon is paars.
pink|rosa|pink|rose|rosa|roze
El flamenco es rosa.|The flamingo is pink.|Le flamant est rose.|Der Flamingo ist rosa.|De flamingo is roze.
brown|marrón|brown|marron|braun|bruin
El oso es marrón.|The bear is brown.|L'ours est marron.|Der Bär ist braun.|De beer is bruin.
black|negro|black|noir|schwarz|zwart
Mi gato es negro.|My cat is black.|Mon chat est noir.|Mein Kater ist schwarz.|Mijn kat is zwart.
grey|gris|grey|gris|grau|grijs
El elefante es gris.|The elephant is grey.|L'éléphant est gris.|Der Elefant ist grau.|De olifant is grijs.
white|blanco|white|blanc|weiß|wit
El papel es blanco.|The paper is white.|Le papier est blanc.|Das Papier ist weiß.|Het papier is wit.` },
      { id: 'formas', title: 'Formas', ...shapes, words: `
circle|el círculo|circle|le cercle|der Kreis|de cirkel
Dibuja un círculo.|Draw a circle.|Dessine un cercle.|Zeichne einen Kreis.|Teken een cirkel.
square|el cuadrado|square|le carré|das Quadrat|het vierkant
Un cuadrado tiene cuatro lados iguales.|A square has four equal sides.|Un carré a quatre côtés égaux.|Ein Quadrat hat vier gleiche Seiten.|Een vierkant heeft vier gelijke zijden.
triangle|el triángulo|triangle|le triangle|das Dreieck|de driehoek
El triángulo tiene tres lados.|The triangle has three sides.|Le triangle a trois côtés.|Das Dreieck hat drei Seiten.|De driehoek heeft drie zijden.
rectangle|el rectángulo|rectangle|le rectangle|das Rechteck|de rechthoek
La puerta es un rectángulo.|The door is a rectangle.|La porte est un rectangle.|Die Tür ist ein Rechteck.|De deur is een rechthoek.
oval|el óvalo|oval|l'ovale|das Oval|het ovaal
El espejo es un óvalo.|The mirror is an oval.|Le miroir est un ovale.|Der Spiegel ist ein Oval.|De spiegel is een ovaal.
diamond|el rombo|diamond|le losange|die Raute|de ruit
La cometa parece un rombo.|The kite looks like a diamond.|Le cerf-volant ressemble à un losange.|Der Drachen sieht aus wie eine Raute.|De vlieger lijkt op een ruit.
star|la estrella|star|l'étoile|der Stern|de ster
Recorta una estrella de papel.|Cut out a paper star.|Découpe une étoile en papier.|Schneide einen Stern aus Papier aus.|Knip een ster uit papier.
heart|el corazón|heart|le cœur|das Herz|het hart
Me ha dibujado un corazón.|He has drawn me a heart.|Il m'a dessiné un cœur.|Er hat mir ein Herz gemalt.|Hij heeft een hart voor me getekend.
cube|el cubo|cube|le cube|der Würfel|de kubus
El cubo tiene seis caras.|The cube has six faces.|Le cube a six faces.|Der Würfel hat sechs Flächen.|De kubus heeft zes vlakken.
sphere|la esfera|sphere|la sphère|die Kugel|de bol
La Tierra es casi una esfera.|The Earth is almost a sphere.|La Terre est presque une sphère.|Die Erde ist fast eine Kugel.|De aarde is bijna een bol.
cone|el cono|cone|le cône|der Kegel|de kegel
El cucurucho tiene forma de cono.|An ice cream cornet is shaped like a cone.|Le cornet a la forme d'un cône.|Die Eistüte hat die Form von einem Kegel.|Een ijshoorntje heeft de vorm van een kegel.
cylinder|el cilindro|cylinder|le cylindre|der Zylinder|de cilinder
Una lata es un cilindro.|A tin is a cylinder.|Une boîte de conserve est un cylindre.|Eine Dose ist ein Zylinder.|Een blik is een cilinder.` },
    ],
  },
  {
    id: 'hora-calendario', group: 'cole', title: 'La hora y el calendario | Time and the calendar | L\'heure et le calendrier | Uhrzeit und Kalender | De tijd en de kalender', thumb: [0, 200, 400, 260],
    drawings: [
      { id: 'hora', title: 'La hora', ...hours, words: `
oclock|las tres en punto|three o'clock|trois heures|drei Uhr|drie uur
Son las tres en punto.|It's three o'clock.|Il est trois heures.|Es ist drei Uhr.|Het is drie uur.
quarterpast|las tres y cuarto|quarter past three|trois heures et quart|Viertel nach drei|kwart over drie
Salgo a las tres y cuarto.|I leave at quarter past three.|Je pars à trois heures et quart.|Ich gehe um Viertel nach drei.|Ik vertrek om kwart over drie.
halfpast|las tres y media|half past three|trois heures et demie|halb vier|half vier
La clase acaba a las tres y media.|The class ends at half past three.|Le cours finit à trois heures et demie.|Der Unterricht endet um halb vier.|De les is om half vier afgelopen.
quarterto|las tres menos cuarto|quarter to three|trois heures moins le quart|Viertel vor drei|kwart voor drie
Quedamos a las tres menos cuarto.|Let's meet at quarter to three.|On se voit à trois heures moins le quart.|Wir treffen uns um Viertel vor drei.|We spreken om kwart voor drie af.
clock|el reloj de pared|clock|l'horloge|die Uhr|de klok
El reloj de pared va adelantado.|The clock is fast.|L'horloge avance.|Die Uhr geht vor.|De klok loopt voor.
alarm|el despertador|alarm clock|le réveil|der Wecker|de wekker
El despertador suena a las siete.|The alarm clock rings at seven.|Le réveil sonne à sept heures.|Der Wecker klingelt um sieben.|De wekker gaat om zeven uur.
watch|el reloj de pulsera|watch|la montre|die Armbanduhr|het horloge
Llevo un reloj de pulsera nuevo.|I'm wearing a new watch.|Je porte une nouvelle montre.|Ich trage eine neue Armbanduhr.|Ik draag een nieuw horloge.
hourglass|el reloj de arena|hourglass|le sablier|die Sanduhr|de zandloper
Dale la vuelta al reloj de arena.|Turn the hourglass over.|Retourne le sablier.|Dreh die Sanduhr um.|Draai de zandloper om.
morning|la mañana|morning|le matin|der Morgen|de ochtend
Por la mañana desayuno leche.|In the morning I have milk.|Le matin, je bois du lait.|Am Morgen trinke ich Milch.|In de ochtend drink ik melk.
afternoon|la tarde|afternoon|l'après-midi|der Nachmittag|de middag
Por la tarde hago los deberes.|In the afternoon I do my homework.|L'après-midi, je fais mes devoirs.|Am Nachmittag mache ich Hausaufgaben.|In de middag maak ik mijn huiswerk.
night|la noche|night|la nuit|die Nacht|de nacht
De noche se ven las estrellas.|At night you can see the stars.|La nuit, on voit les étoiles.|In der Nacht sieht man die Sterne.|In de nacht zie je de sterren.
minute|el minuto|minute|la minute|die Minute|de minuut
Espera un minuto.|Wait a minute.|Attends une minute.|Warte eine Minute.|Wacht een minuut.` },
      { id: 'dias', title: 'Los días', box: [0, 0, 800, 440], ...week, words: `
monday|el lunes|Monday|lundi|der Montag|maandag
El lunes empieza la semana.|The week starts on Monday.|La semaine commence lundi.|Am Montag beginnt die Woche.|Op maandag begint de week.
tuesday|el martes|Tuesday|mardi|der Dienstag|dinsdag
El martes vamos a la biblioteca.|On Tuesday we go to the library.|On va à la bibliothèque mardi.|Am Dienstag gehen wir in die Bibliothek.|Op dinsdag gaan we naar de bibliotheek.
wednesday|el miércoles|Wednesday|mercredi|der Mittwoch|woensdag
El miércoles tengo fútbol.|I have football on Wednesday.|J'ai foot mercredi.|Am Mittwoch habe ich Fußball.|Op woensdag heb ik voetbal.
thursday|el jueves|Thursday|jeudi|der Donnerstag|donderdag
El jueves hay clase de música.|There is a music class on Thursday.|Il y a musique jeudi.|Am Donnerstag haben wir Musik.|Op donderdag hebben we muziek.
friday|el viernes|Friday|vendredi|der Freitag|vrijdag
El viernes vamos al cine.|On Friday we're going to the cinema.|On va au cinéma vendredi.|Am Freitag gehen wir ins Kino.|Op vrijdag gaan we naar de film.
saturday|el sábado|Saturday|samedi|der Samstag|zaterdag
El sábado salgo en bici.|On Saturday I go out on my bike.|Je fais du vélo samedi.|Am Samstag fahre ich Rad.|Op zaterdag ga ik fietsen.
sunday|el domingo|Sunday|dimanche|der Sonntag|zondag
El domingo me levanto tarde.|On Sunday I get up late.|Je me lève tard dimanche.|Am Sonntag stehe ich spät auf.|Op zondag sta ik laat op.` },
      { id: 'meses', title: 'Los meses', ...year, words: `
january|enero|January|janvier|der Januar|januari
En enero hace frío.|It's cold in January.|Il fait froid en janvier.|Im Januar ist es kalt.|In januari is het koud.
february|febrero|February|février|der Februar|februari
El carnaval es en febrero.|Carnival is in February.|Le carnaval est en février.|Im Februar ist Karneval.|In februari is het carnaval.
march|marzo|March|mars|der März|maart
En marzo hace viento.|It's windy in March.|Il y a du vent en mars.|Im März ist es windig.|In maart waait het.
april|abril|April|avril|der April|april
En abril llueve mucho.|It rains a lot in April.|Il pleut beaucoup en avril.|Im April regnet es viel.|In april regent het veel.
may|mayo|May|mai|der Mai|mei
En mayo salen las flores.|The flowers come out in May.|Les fleurs sortent en mai.|Im Mai blühen die Blumen.|In mei bloeien de bloemen.
june|junio|June|juin|der Juni|juni
En junio hay cerezas.|There are cherries in June.|Il y a des cerises en juin.|Im Juni gibt es Kirschen.|In juni zijn er kersen.
july|julio|July|juillet|der Juli|juli
En julio no hay clase.|There is no school in July.|Il n'y a pas école en juillet.|Im Juli haben wir Ferien.|In juli hebben we vakantie.
august|agosto|August|août|der August|augustus
En agosto vamos a la playa.|We go to the beach in August.|On va à la plage en août.|Im August fahren wir an den Strand.|In augustus gaan we naar het strand.
september|septiembre|September|septembre|der September|september
El cole empieza en septiembre.|School starts in September.|L'école reprend en septembre.|Im September fängt die Schule an.|In september begint de school.
october|octubre|October|octobre|der Oktober|oktober
En octubre hay calabazas.|There are pumpkins in October.|Il y a des citrouilles en octobre.|Im Oktober gibt es Kürbisse.|In oktober zijn er pompoenen.
november|noviembre|November|novembre|der November|november
En noviembre caen las hojas.|The leaves fall in November.|Les feuilles tombent en novembre.|Im November fallen die Blätter.|In november vallen de bladeren.
december|diciembre|December|décembre|der Dezember|december
La Navidad es en diciembre.|Christmas is in December.|Noël est en décembre.|Im Dezember ist Weihnachten.|In december is het Kerstmis.` },
    ],
  },
  {
    id: 'juguetes-parque', group: 'ocio', title: 'Juguetes y parque | Toys and playground | Les jouets et l\'aire de jeux | Spielzeug und Spielplatz | Speelgoed en speeltuin', thumb: [120, 80, 460, 299],
    drawings: [{ draw: park, words: `
swing|el columpio|swing|la balançoire|die Schaukel|de schommel|228,92
Empújame en el columpio.|Push me on the swing.|Pousse-moi sur la balançoire.|Schubs mich auf der Schaukel an.|Duw me op de schommel.
slide|el tobogán|slide|le toboggan|die Rutsche|de glijbaan|438,206
Me tiro por el tobogán.|I go down the slide.|Je descends le toboggan.|Ich rutsche die Rutsche hinunter.|Ik ga van de glijbaan.
kite|la cometa|kite|le cerf-volant|der Drachen|de vlieger|692,64
La cometa vuela muy alto.|The kite flies very high.|Le cerf-volant vole très haut.|Der Drachen fliegt sehr hoch.|De vlieger vliegt heel hoog.
seesaw|el balancín|seesaw|la bascule|die Wippe|de wip|650,306
En el balancín hacen falta dos.|You need two people for the seesaw.|Il faut être deux pour la bascule.|Für die Wippe braucht man zwei.|Voor de wip moet je met z'n tweeën zijn.
sandpit|el arenero|sandpit|le bac à sable|der Sandkasten|de zandbak|148,436
Hago un castillo en el arenero.|I'm making a castle in the sandpit.|Je fais un château dans le bac à sable.|Ich baue eine Burg im Sandkasten.|Ik maak een kasteel in de zandbak.
bench|el banco|bench|le banc|die Bank|de bank|338,390
Papá me espera en el banco.|Dad is waiting for me on the bench.|Papa m'attend sur le banc.|Papa wartet auf der Bank auf mich.|Papa wacht op de bank op mij.
tree|el árbol|tree|l'arbre|der Baum|de boom|744,176
Nos sentamos debajo del árbol.|We sit under the tree.|On s'assoit sous l'arbre.|Wir sitzen unter dem Baum.|We zitten onder de boom.
teddy|el osito de peluche|teddy bear|l'ours en peluche|der Teddybär|de teddybeer|78,474
Duermo con mi osito de peluche.|I sleep with my teddy bear.|Je dors avec mon ours en peluche.|Ich schlafe mit meinem Teddybär.|Ik slaap met mijn teddybeer.
doll|la muñeca|doll|la poupée|die Puppe|de pop|186,560
La muñeca lleva un vestido rosa.|The doll is wearing a pink dress.|La poupée porte une robe rose.|Die Puppe trägt ein rosa Kleid.|De pop draagt een roze jurk.
blocks|los bloques|building blocks|les cubes|die Bauklötze|de blokken|290,484
Hago una torre con los bloques.|I'm making a tower with the building blocks.|Je fais une tour avec les cubes.|Mit den Bauklötzen baue ich einen Turm.|Ik bouw een toren met de blokken.
ball|la pelota|ball|le ballon|der Ball|de bal|398,502
Pásame la pelota.|Pass me the ball.|Passe-moi le ballon.|Gib mir den Ball.|Geef me de bal.
toytrain|el tren de juguete|toy train|le petit train|die Spielzeugeisenbahn|het speelgoedtreintje|520,502
El tren de juguete tiene tres vagones.|The toy train has three carriages.|Le petit train a trois wagons.|Die Spielzeugeisenbahn hat drei Wagen.|Het speelgoedtreintje heeft drie wagons.
bike|la bici|bike|le vélo|das Fahrrad|de fiets|700,492
Aprendo a montar en bici.|I'm learning to ride a bike.|J'apprends à faire du vélo.|Ich lerne, Fahrrad zu fahren.|Ik leer op de fiets rijden.` }],
  },
];
