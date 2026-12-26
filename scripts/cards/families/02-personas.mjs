import { C, E, L, M, P, R, at, bust, face, grid, person, uni } from '../draw.mjs';
import { books, cat, cup, dog, wheel } from '../things.mjs';

function faces() {
  let s = R(0, 0, 800, 600, 0, '#f3f8f6') + R(24, 24, 368, 552, 30, '#fff3d6') + R(408, 24, 368, 552, 30, '#dff0ea');
  s += at(222, 290, P('M-62,150C-60,112 -40,98 -20,92H20C40,98 60,112 62,150Z', C.sun, C.sunD, 1.4) + P('M-18,56V96Q0,112 18,96V56Z', C.skin, C.skinD, 1.2) + face({ hair: 'red', cut: 'long', extra: M(L('M13,-1l-4,-6M18,-4l-2,-7M25,-4l2,-7M30,-1l5,-5', '#3b2415', 1.8) + [[30, 22], [37, 19], [40, 27], [33, 29]].map(([x, y]) => E(x, y, 1.6, 1.6, '#c07a55')).join('') + E(55, 25, 4, 5, C.sun, C.sunD, 1.2)) }), 1.9);
  s += at(578, 290, P('M-62,150C-60,112 -40,98 -20,92H20C40,98 60,112 62,150Z', C.blue, C.blueD, 1.4) + P('M-18,56V96Q0,112 18,96V56Z', C.skin2, C.skin2D, 1.2) + face({ skin: 1, hair: 'black', cut: 'short', beard: 1, glasses: 1, mouth: 'tongue', extra: P('M0,30Q-14,24 -26,38Q-12,42 0,36Q12,42 26,38Q14,24 0,30Z', '#33292a', '#141010', 1.2) + L('M-16,-34q8,-4 16,0t16,0M-12,-26q6,-3 12,0t12,0', C.skin2D, 1.3) }), 1.9);
  return s;
}

const inCircle = (x, y, bg, o, shirt, shirtD, k = 0.4) => at(x, y, `<g>${E(0, 0, 46, 46, bg, C.greenD, 2)}<clipPath id="c${x}-${y}"><circle r="45"/></clipPath><g clip-path="url(#c${x}-${y})">${at(0, 4, bust(o, shirt, shirtD), k)}</g></g>`);
function tree() {
  let s = R(0, 0, 800, 600, 0, '#eef6ea');
  s += P('M370,600C380,520 376,470 360,420H440C424,470 420,520 432,600Z', '#a9745c', '#5b3a22', 2) + uni(['M110,470a90,90 0 0 1 -40,-170a100,100 0 0 1 90,-170a130,130 0 0 1 210,-84a140,140 0 0 1 240,70a110,110 0 0 1 120,170a96,96 0 0 1 -30,184Z'], '#bfe0b4', C.leafD, 2);
  s += L('M334,86H466M400,86V180M190,180H602M190,180V230M602,180V230M100,230H190M514,230H602M145,230V350M558,230V350M80,350H210M80,350V390M210,350V390M340,350H740M340,350V390M473,350V390M607,350V390M740,350V390', '#8a5a3a', 5);
  s += inCircle(334, 86, '#fff3d6', { hair: 'grey', cut: 'bald', glasses: 1 }, C.brown, C.brownD) + inCircle(466, 86, '#fdeee4', { hair: 'grey', cut: 'bun' }, C.violet, C.violetD);
  s += inCircle(100, 230, '#dff0ea', { hair: 'black', cut: 'short', skin: 1 }, C.orange, C.orangeD) + inCircle(210, 230, '#e2ecf8', { hair: 'red', cut: 'long' }, C.leaf, C.leafD);
  s += inCircle(504, 230, '#dff0ea', { hair: 'brown', beard: 1 }, C.blue, C.blueD) + inCircle(614, 230, '#fdeee4', { hair: 'fair', cut: 'long' }, C.red, C.redD);
  s += inCircle(80, 410, '#fff3d6', { hair: 'black', cut: 'curly', skin: 1 }, C.sun, C.sunD) + inCircle(210, 410, '#fdeee4', { hair: 'red', cut: 'tails' }, C.sea, C.seaD);
  s += inCircle(340, 410, '#e2ecf8', { hair: 'brown', cut: 'short', mouth: 'open' }, C.green, C.greenD) + inCircle(473, 410, '#ffe08a', { hair: 'brown', cut: 'short', eyes: 'happy' }, C.red, C.redD) + inCircle(607, 410, '#dff0ea', { hair: 'fair', cut: 'tails' }, C.violet, C.violetD);
  s += inCircle(740, 410, '#fff3d6', { cut: 'none', hair: 'fair', eyes: 'closed', extra: L('M0,-62q-8,-12 2,-16t8,8', '#a06a12', 4) }, C.sky, C.skyD);
  return s + at(150, 580, dog(), 0.72) + at(640, 584, cat(), 0.78);
}

const f = (o) => at(0, 2, face(o), 0.64);
const tear = P('M-22,18Q-31,32 -22,37Q-13,32 -22,18Z', '#7cc7ea', C.skyD, 1.4);
const zzz = L('M44,-60h14l-14,16h14M66,-88h18l-18,20h18', C.blue, 5);
const hearts = (x, y, k) => at(x, y, P('M0,10C-16,-2 -12,-14 -4,-12Q0,-11 0,-6Q0,-11 4,-12C12,-14 16,-2 0,10Z', C.red, C.redD, 1.6), k);
const feelings = grid([
  ['happy', f({ hair: 'brown' })],
  ['sad', f({ hair: 'fair', cut: 'long', mouth: 'sad', eyes: 'down', brow: 1, extra: tear })],
  ['angry', f({ hair: 'red', mouth: 'angry', brow: -1, extra: M(L('M66,-44l12,-8M70,-30h14', C.red, 5)) })],
  ['scared', f({ hair: 'black', skin: 1, cut: 'curly', mouth: 'wave', eyes: 'wide', brow: 1, extra: M(L('M70,-20q8,8 0,16t0,16', C.blue, 4)) })],
  ['surprised', f({ hair: 'black', skin: 2, cut: 'short', mouth: 'open', eyes: 'wide', brow: 1, extra: L('M-14,-92V-104M14,-92V-104M0,-94V-112', C.sunD, 5) })],
  ['tired', f({ hair: 'brown', mouth: 'yawn', eyes: 'closed', brow: 1 })],
  ['bored', f({ hair: 'brown', cut: 'short', skin: 1, mouth: 'flat', eyes: 'down' })],
  ['proud', f({ hair: 'black', cut: 'short', mouth: 'smile', eyes: 'closed', extra: at(66, -52, P('M-8,10L-14,34L0,26L14,34L8,10Z', C.red, C.redD) + E(0, 0, 18, 18, C.sun, C.sunD, 2) + L('M-7,0l5,6l9,-11', C.sunD, 4)) })],
  ['inlove', f({ hair: 'fair', cut: 'short', eyes: 'happy', extra: hearts(-70, -50, 1.3) + hearts(66, -62, 1.7) })],
  ['shy', f({ hair: 'fair', cut: 'short', mouth: 'calm', eyes: 'down', brow: 1, extra: M(E(34, 28, 13, 9, '#e87f72')) })],
  ['nervous', f({ hair: 'red', cut: 'short', mouth: 'wave', eyes: 'open', brow: 1, extra: P('M42,-50Q32,-34 42,-28Q52,-34 42,-50Z', '#7cc7ea', C.skyD, 1.4) + P('M-60,-40Q-70,-24 -60,-18Q-50,-24 -60,-40Z', '#7cc7ea', C.skyD, 1.4) })],
  ['calm', f({ hair: 'black', cut: 'bun', mouth: 'calm', eyes: 'closed' })],
  ['ill', f({ hair: 'brown', cut: 'short', mouth: 'sad', eyes: 'down', brow: 1, extra: L('M12,46L58,30', C.steelD, 8) + L('M12,46L58,30', C.white, 5) + L('M12,46L32,39', C.red, 3) + M(E(35, 26, 12, 8, '#e87f72')) })],
  ['sleepy', f({ hair: 'black', cut: 'long', mouth: 'calm', eyes: 'closed', extra: zzz })],
  ['hungry', f({ hair: 'black', cut: 'short', skin: 2, mouth: 'tongue', extra: at(84, 20, E(0, 0, 26, 26, C.white, C.steelD, 2) + E(0, 0, 15, 15, C.steel, C.steelM) + L('M-38,-24V26M-44,-24v14h12v-14', C.steelD, 3.4)) })],
  ['thirsty', f({ hair: 'red', cut: 'short', mouth: 'tongue', eyes: 'down', extra: at(84, 20, P('M-16,-26H16L11,26H-11Z', '#e6f4fa', C.skyD, 2) + P('M-14,-6H14L11,26H-11Z', '#8fd0ea', 'none')) })],
], { cols: 4 });

const cross = (x, y, k = 1, c = C.red) => at(x, y, P('M-4,-12H4V-4H12V4H4V12H-4V4H-12V-4H-4Z', c), k);
const b = (o, shirt, shirtD, body = '', hat = '', side = '') => at(0, 0, bust({ ...o, extra: hat }, shirt, shirtD, body) + side, 0.44);
const cap = (f1, s1, badge = '') => P('M-60,-22Q-64,-84 0,-86Q64,-84 60,-22Q0,-44 -60,-22Z', f1, s1, 2.4) + P('M-56,-26Q0,-48 56,-26Q58,-14 40,-18Q0,-30 -40,-18Q-58,-14 -56,-26Z', C.dark, C.dark) + badge;
const helmet = (f1, s1, badge = '') => P('M-60,-26Q-60,-92 0,-94Q60,-92 60,-26Z', f1, s1, 2.4) + P('M-76,-26Q0,-44 76,-26Q74,-14 0,-22Q-74,-14 -76,-26Z', f1, s1, 2.4) + L('M-10,-92V-34M10,-92V-34', s1, 2) + badge;
const coat = P('M-26,88L0,150H-60V100ZM26,88L0,150H60V100Z', C.white, C.steelD, 2);
const jobs = grid([
  ['doctor', b({ hair: 'fair', cut: 'long' }, C.white, C.steelD, P('M-26,88L0,132L26,88L18,84Q0,104 -18,84Z', C.sea, C.seaD) + L('M-34,92Q-40,128 -10,130M34,92Q38,112 34,122', C.ink, 4) + E(34, 128, 8, 8, C.steel, C.ink, 3))],
  ['nurse', b({ hair: 'black', skin: 1 }, C.sea, C.seaD, P('M-22,88L0,118L22,88', C.sea, C.seaD) + cross(46, 122, 1, C.white))],
  ['firefighter', b({ hair: 'brown' }, '#3a4a58', '#1c262e', L('M-84,132H84', C.sun, 10) + L('M0,104V150', C.sun, 5), helmet(C.red, C.redD, P('M0,-66L16,-60Q16,-42 0,-34Q-16,-42 -16,-60Z', C.sun, C.sunD)))],
  ['police', b({ hair: 'black', cut: 'long', skin: 1 }, C.blue, C.blueD, P('M-7,96H7L10,146L0,152L-10,146Z', C.ink, C.dark) + E(46, 118, 9, 9, C.sun, C.sunD), cap(C.blueD, '#13293f', E(0, -60, 10, 10, C.sun, C.sunD)))],
  ['cook', b({ hair: 'red', cut: 'short' }, C.white, C.steelD, L('M0,98V150', C.steelD, 2) + M(E(12, 112, 3.4, 3.4, C.steelD) + E(12, 130, 3.4, 3.4, C.steelD)), P('M-50,-30V-62Q-84,-70 -66,-98Q-48,-116 -30,-102Q0,-128 30,-102Q48,-116 66,-98Q84,-70 50,-62V-30Q0,-44 -50,-30Z', C.white, C.steelD, 2.4), at(-86, 90, E(0, -26, 13, 19, C.woodM, C.woodD, 2.4) + L('M0,-8V60', C.woodD, 9) + L('M0,-8V60', C.woodM, 5)))],
  ['waiter', b({ hair: 'black', cut: 'short' }, C.white, C.steelD, P('M-26,88L0,150H-64V104ZM26,88L0,150H64V104Z', C.ink, C.dark, 2) + P('M0,102L-18,92V112ZM0,102L18,92V112Z', C.red, C.redD), '', at(98, 40, E(0, 0, 36, 7, C.steel, C.steelD, 2.4) + at(-12, -6, cup(), 1.1) + R(8, -44, 14, 38, 4, C.green, C.greenD) + L('M0,8V60', C.skinD, 14) + L('M0,8V60', C.skin, 10)))],
  ['builder', b({ hair: 'brown', beard: 1 }, C.orange, C.orangeD, L('M-46,96V150M46,96V150', '#ffe08a', 12), helmet(C.sun, C.sunD), at(-92, 96, L('M0,-30V56', C.woodD, 10) + L('M0,-30V56', C.wood, 6) + P('M-24,-46H20Q30,-44 30,-30H-24Z', C.steelM, C.steelD, 2)))],
  ['farmer', b({ hair: 'grey', cut: 'short' }, C.red, C.redD, L('M-40,92V150M40,92V150', C.blue, 14), P('M-92,-26Q0,-50 92,-26Q70,-8 0,-18Q-70,-8 -92,-26Z', '#f1d27a', C.sunD, 2.4) + P('M-48,-32Q-44,-88 0,-86Q44,-88 48,-32Q0,-44 -48,-32Z', '#f1d27a', C.sunD, 2.4) + L('M-48,-36Q0,-50 48,-36', C.red, 7))],
  ['hairdresser', b({ hair: 'red', cut: 'bun' }, C.violet, C.violetD, '', '', at(-92, 80, L('M-12,34L14,-34M12,34L-14,-34', C.steelD, 8) + E(-16, 44, 10, 12, 'none', C.red, 6) + E(16, 44, 10, 12, 'none', C.red, 6)) + at(94, 84, R(-9, -40, 18, 80, 4, C.sun, C.sunD) + L('M9,-32h8M9,-22h8M9,-12h8M9,-2h8M9,8h8M9,18h8', C.sunD, 4)))],
  ['postman', b({ hair: 'fair', cut: 'short' }, C.sun, C.sunD, L('M-40,92L40,150', C.brown, 10), cap(C.sun, C.sunD), at(94, 92, R(-36, -24, 72, 48, 4, C.white, C.steelD, 2.4) + L('M-34,-22L0,6L34,-22', C.steelD, 3)))],
  ['mechanic', b({ hair: 'black', skin: 2 }, C.blue, C.blueD, L('M0,100V150', C.blueD, 3) + R(24, 112, 30, 20, 3, C.blueL, C.blueD), P('M-58,-24Q-60,-84 0,-84Q60,-84 58,-24Q0,-42 -58,-24Z', C.red, C.redD, 2.4) + P('M-54,-28Q-90,-26 -92,-14Q-40,-22 0,-34Z', C.red, C.redD, 2.4), at(94, 88, L('M0,-14V54', C.steelD, 16) + L('M0,-14V54', C.steel, 11) + P('M-22,-46L-8,-34V-22H8V-34L22,-46Q28,-14 0,-8Q-28,-14 -22,-46Z', C.steel, C.steelD, 2.4)))],
  ['pilot', b({ hair: 'brown', cut: 'short' }, C.white, C.steelD, P('M-7,96H7L9,150H-9Z', C.ink, C.dark) + M(R(46, 100, 30, 12, 2, C.ink) + L('M50,106H72', C.sun, 3)), cap(C.white, C.steelD, P('M-26,-62Q-10,-70 0,-60Q10,-70 26,-62Q12,-50 0,-52Q-12,-50 -26,-62Z', C.sun, C.sunD)))],
  ['scientist', b({ hair: 'black', cut: 'bun', glasses: 1 }, C.leaf, C.leafD, coat, '', at(94, 84, P('M-10,-44H10V-14L32,38Q32,46 24,46H-24Q-32,46 -32,38L-10,-14Z', '#e6f4fa', C.skyD, 2.6) + P('M-20,12H20L30,40Q28,44 22,44H-22Q-28,44 -30,40Z', C.leaf) + E(-6, 26, 5, 5, C.white) + E(8, 34, 4, 4, C.white)))],
  ['vet', b({ hair: 'fair', cut: 'short', beard: 1 }, C.leaf, C.leafD, '', '', at(74, 156, cat(), 1.15))],
  ['painter', b({ hair: 'black', cut: 'long' }, C.white, C.steelD, E(-40, 126, 8, 7, C.red) + E(20, 118, 9, 6, C.blue) + E(44, 134, 7, 7, C.sun), P('M-60,-30Q-80,-78 -10,-90Q60,-96 62,-46Q20,-60 -60,-30Z', C.red, C.redD, 2.4) + L('M-10,-90l4,-14', C.redD, 6), at(98, 96, P('M-40,0Q-38,-34 4,-34Q44,-30 40,2Q32,14 18,8Q6,6 10,20Q8,34 -8,32Q-40,28 -40,0Z', C.wood, C.woodD, 2.4) + E(-20, -10, 7, 6, C.red) + E(0, -20, 7, 6, C.blue) + E(20, -12, 7, 6, C.sun) + E(-22, 10, 7, 6, C.leaf)))],
  ['singer', b({ hair: 'black', cut: 'curly', skin: 2, mouth: 'open', eyes: 'closed' }, C.red, C.redD, '', '', at(-50, 80, L('M0,0L-36,56', C.ink, 13) + E(5, -9, 17, 17, C.steelM, C.ink, 3)) + L('M82,-20V22M82,-20L106,-28V14', C.violetD, 5) + E(75, 24, 9, 7, C.violetD) + E(99, 16, 9, 7, C.violetD))],
], { cols: 4 });

export default [
  {
    id: 'cara', group: 'yo', title: 'La cara | The face | Le visage | Das Gesicht | Het gezicht', thumb: [52, 190, 340, 221],
    drawings: [{ draw: faces, words: `
hair|el pelo|hair|les cheveux|die Haare|het haar|80,120|128,168
Me lavo el pelo.|I wash my hair.|Je me lave les cheveux.|Ich wasche mir die Haare.|Ik was mijn haar.
forehead|la frente|forehead|le front|die Stirn|het voorhoofd|222,232
Tiene la frente caliente.|His forehead is hot.|Il a le front chaud.|Seine Stirn ist heiß.|Zijn voorhoofd is warm.
eyebrow|la ceja|eyebrow|le sourcil|die Augenbraue|de wenkbrauw|330,150|270,256
Levanta una ceja.|Raise an eyebrow.|Lève un sourcil.|Zieh eine Augenbraue hoch.|Trek een wenkbrauw op.
eyelashes|las pestañas|eyelashes|les cils|die Wimpern|de wimpers|86,240|158,286
Tienes las pestañas largas.|You have long eyelashes.|Tu as de longs cils.|Du hast lange Wimpern.|Je hebt lange wimpers.
nose|la nariz|nose|le nez|die Nase|de neus|222,330
Se suena la nariz.|He blows his nose.|Il se mouche le nez.|Er putzt sich die Nase.|Hij snuit zijn neus.
cheek|la mejilla|cheek|la joue|die Wange|de wang|330,408|302,342
Dame un beso en la mejilla.|Give me a kiss on the cheek.|Fais-moi un bisou sur la joue.|Gib mir einen Kuss auf die Wange.|Geef me een kus op mijn wang.
freckles|las pecas|freckles|les taches de rousseur|die Sommersprossen|de sproeten|122,418|154,342
Mi hermana tiene pecas.|My sister has freckles.|Ma sœur a des taches de rousseur.|Meine Schwester hat Sommersprossen.|Mijn zus heeft sproeten.
teeth|los dientes|teeth|les dents|die Zähne|de tanden|222,450|222,376
Lávate los dientes.|Brush your teeth.|Brosse-toi les dents.|Putz dir die Zähne.|Poets je tanden.
earring|el pendiente|earring|la boucle d'oreille|der Ohrring|de oorbel|332,470|326,338
He perdido un pendiente.|I have lost an earring.|J'ai perdu une boucle d'oreille.|Ich habe einen Ohrring verloren.|Ik ben een oorbel kwijt.
wrinkles|las arrugas|wrinkles|les rides|die Falten|de rimpels|578,150|578,232
El abuelo tiene arrugas.|Grandpa has wrinkles.|Papi a des rides.|Opa hat Falten.|Opa heeft rimpels.
glasses|las gafas|glasses|les lunettes|die Brille|de bril|690,240|640,298
Llevo gafas para leer.|I wear glasses for reading.|Je porte des lunettes pour lire.|Ich trage eine Brille zum Lesen.|Ik draag een bril om te lezen.
ear|la oreja|ear|l'oreille|das Ohr|het oor|470,240|476,306
Me duele la oreja.|My ear hurts.|J'ai mal à l'oreille.|Mein Ohr tut weh.|Mijn oor doet pijn.
moustache|el bigote|moustache|la moustache|der Schnurrbart|de snor|684,346|612,354
Papá se ha afeitado el bigote.|Dad has shaved off his moustache.|Papa a rasé sa moustache.|Papa hat sich den Schnurrbart abrasiert.|Papa heeft zijn snor afgeschoren.
tongue|la lengua|tongue|la langue|die Zunge|de tong|470,410|574,400
Saca la lengua.|Stick out your tongue.|Tire la langue.|Streck die Zunge heraus.|Steek je tong uit.
beard|la barba|beard|la barbe|der Bart|de baard|684,440|620,412
Tiene la barba negra.|He has a black beard.|Il a une barbe noire.|Er hat einen schwarzen Bart.|Hij heeft een zwarte baard.` }],
  },
  {
    id: 'familia', group: 'yo', title: 'La familia | The family | La famille | Die Familie | De familie', thumb: [270, 30, 260, 169],
    drawings: [{ draw: tree, words: `
grandfather|el abuelo|grandfather|le grand-père|der Großvater|de opa|320,144
Mi abuelo cuenta historias.|My grandfather tells stories.|Mon grand-père raconte des histoires.|Mein Großvater erzählt Geschichten.|Mijn opa vertelt verhalen.
grandmother|la abuela|grandmother|la grand-mère|die Großmutter|de oma|480,144
Mi abuela hace galletas.|My grandmother makes biscuits.|Ma grand-mère fait des biscuits.|Meine Großmutter backt Kekse.|Mijn oma bakt koekjes.
uncle|el tío|uncle|l'oncle|der Onkel|de oom|100,288
Mi tío vive en París.|My uncle lives in Paris.|Mon oncle habite à Paris.|Mein Onkel wohnt in Paris.|Mijn oom woont in Parijs.
aunt|la tía|aunt|la tante|die Tante|de tante|210,288
Mi tía es muy simpática.|My aunt is very nice.|Ma tante est très gentille.|Meine Tante ist sehr nett.|Mijn tante is heel aardig.
father|el padre|father|le père|der Vater|de vader|504,288
Mi padre cocina muy bien.|My father cooks very well.|Mon père cuisine très bien.|Mein Vater kocht sehr gut.|Mijn vader kan heel goed koken.
mother|la madre|mother|la mère|die Mutter|de moeder|614,288
Mi madre trabaja en un hospital.|My mother works in a hospital.|Ma mère travaille dans un hôpital.|Meine Mutter arbeitet in einem Krankenhaus.|Mijn moeder werkt in een ziekenhuis.
cousinm|el primo|cousin (boy)|le cousin|der Cousin|de neef|80,468
Mi primo juega conmigo.|My cousin plays with me.|Mon cousin joue avec moi.|Mein Cousin spielt mit mir.|Mijn neef speelt met mij.
cousinf|la prima|cousin (girl)|la cousine|die Cousine|de nicht|210,468
Mi prima tiene ocho años.|My cousin is eight years old.|Ma cousine a huit ans.|Meine Cousine ist acht Jahre alt.|Mijn nicht is acht jaar.
brother|el hermano|brother|le frère|der Bruder|de broer|340,468
Mi hermano es mayor que yo.|My brother is older than me.|Mon frère est plus âgé que moi.|Mein Bruder ist älter als ich.|Mijn broer is ouder dan ik.
me|yo|me|moi|ich|ik|473,468
Este de la foto soy yo.|The one in the photo is me.|Sur la photo, c'est moi.|Der auf dem Foto bin ich.|Die op de foto ben ik.
sister|la hermana|sister|la sœur|die Schwester|de zus|607,468
Mi hermana canta en un coro.|My sister sings in a choir.|Ma sœur chante dans une chorale.|Meine Schwester singt in einem Chor.|Mijn zus zingt in een koor.
baby|el bebé|baby|le bébé|das Baby|de baby|735,468
El bebé está dormido.|The baby is asleep.|Le bébé dort.|Das Baby schläft.|De baby slaapt.
dog|el perro|dog|le chien|der Hund|de hond|226,556
El perro es uno más de la familia.|The dog is part of the family.|Le chien fait partie de la famille.|Der Hund gehört zur Familie.|De hond hoort bij de familie.
cat|el gato|cat|le chat|die Katze|de kat|560,556
El gato duerme en el sofá.|The cat sleeps on the sofa.|Le chat dort sur le canapé.|Die Katze schläft auf dem Sofa.|De kat slaapt op de bank.` }],
  },
  {
    id: 'emociones', group: 'yo', title: 'Las emociones | Feelings | Les émotions | Die Gefühle | Gevoelens', thumb: [0, 0, 400, 260],
    drawings: [{ ...feelings, words: `
happy|contento|happy|content|fröhlich|blij
Hoy estoy muy contento.|I'm very happy today.|Je suis très content aujourd'hui.|Heute bin ich sehr fröhlich.|Vandaag ben ik heel blij.
sad|triste|sad|triste|traurig|verdrietig
Está triste porque llueve.|She is sad because it's raining.|Elle est triste parce qu'il pleut.|Sie ist traurig, weil es regnet.|Ze is verdrietig omdat het regent.
angry|enfadado|angry|fâché|wütend|boos
¿Por qué estás enfadado?|Why are you angry?|Pourquoi es-tu fâché ?|Warum bist du wütend?|Waarom ben je boos?
scared|asustado|scared|effrayé|ängstlich|bang
El niño está asustado.|The boy is scared.|Le garçon est effrayé.|Der Junge ist ängstlich.|De jongen is bang.
surprised|sorprendido|surprised|surpris|überrascht|verrast
Se quedó muy sorprendido.|He was very surprised.|Il a été très surpris.|Er war sehr überrascht.|Hij was erg verrast.
tired|cansado|tired|fatigué|müde|moe
Estoy cansado de correr.|I'm tired from running.|Je suis fatigué d'avoir couru.|Ich bin müde vom Laufen.|Ik ben moe van het rennen.
bored|aburrido|bored|ennuyé|gelangweilt|verveeld
Está aburrido en casa.|He is bored at home.|Il a l'air ennuyé à la maison.|Er sitzt gelangweilt zu Hause.|Hij zit verveeld thuis.
proud|orgulloso|proud|fier|stolz|trots
Estoy orgulloso de ti.|I'm proud of you.|Je suis fier de toi.|Ich bin stolz auf dich.|Ik ben trots op je.
inlove|enamorado|in love|amoureux|verliebt|verliefd
Creo que está enamorado.|I think he is in love.|Je crois qu'il est amoureux.|Ich glaube, er ist verliebt.|Ik denk dat hij verliefd is.
shy|tímido|shy|timide|schüchtern|verlegen
Es un chico tímido.|He is a shy boy.|C'est un garçon timide.|Er ist ein schüchterner Junge.|Hij is een verlegen jongen.
nervous|nervioso|nervous|nerveux|nervös|zenuwachtig
Me pongo nervioso en los exámenes.|I get nervous in exams.|Je suis nerveux pendant les examens.|Bei Prüfungen bin ich nervös.|Bij toetsen ben ik zenuwachtig.
calm|tranquila|calm|calme|ruhig|rustig
Respira y quédate tranquila.|Breathe and stay calm.|Respire et reste calme.|Atme und bleib ruhig.|Adem in en blijf rustig.
ill|enfermo|ill|malade|krank|ziek
Está enfermo y no va a clase.|He is ill and isn't going to school.|Il est malade et ne va pas à l'école.|Er ist krank und geht nicht zur Schule.|Hij is ziek en gaat niet naar school.
sleepy|tener sueño|to be sleepy|avoir sommeil|schläfrig sein|slaap hebben
Es normal tener sueño a estas horas.|It's normal to be sleepy at this time.|C'est normal d'avoir sommeil à cette heure.|Um diese Zeit ist es normal, schläfrig zu sein.|Het is normaal om nu slaap te hebben.
hungry|tener hambre|to be hungry|avoir faim|Hunger haben|honger hebben
No me gusta tener hambre.|I don't like to be hungry.|Je n'aime pas avoir faim.|Ich mag es nicht, Hunger zu haben.|Ik hou er niet van om honger te hebben.
thirsty|tener sed|to be thirsty|avoir soif|Durst haben|dorst hebben
Es fácil tener sed en verano.|It's easy to be thirsty in summer.|On peut vite avoir soif en été.|Im Sommer kann man schnell Durst haben.|In de zomer kun je snel dorst hebben.` }],
  },
  {
    id: 'profesiones', group: 'calle', title: 'Las profesiones | Jobs | Les métiers | Die Berufe | Beroepen', thumb: [200, 0, 400, 260],
    drawings: [{ ...jobs, words: `
doctor|la médica|doctor|la médecin|die Ärztin|de dokter
La médica me ha curado.|The doctor made me better.|La médecin m'a soigné.|Die Ärztin hat mich gesund gemacht.|De dokter heeft me beter gemaakt.
nurse|el enfermero|nurse|l'infirmier|der Krankenpfleger|de verpleger
El enfermero me pone una venda.|The nurse puts a bandage on me.|L'infirmier me met un bandage.|Der Krankenpfleger legt mir einen Verband an.|De verpleger doet een verband om.
firefighter|el bombero|firefighter|le pompier|der Feuerwehrmann|de brandweerman
El bombero apaga el fuego.|The firefighter puts out the fire.|Le pompier éteint le feu.|Der Feuerwehrmann löscht das Feuer.|De brandweerman blust het vuur.
police|la policía|police officer|la policière|die Polizistin|de politieagente
La policía ayuda a cruzar la calle.|The police officer helps people cross the street.|La policière aide à traverser la rue.|Die Polizistin hilft beim Überqueren der Straße.|De politieagente helpt bij het oversteken.
cook|el cocinero|cook|le cuisinier|der Koch|de kok
El cocinero prepara la cena.|The cook is making dinner.|Le cuisinier prépare le dîner.|Der Koch macht das Abendessen.|De kok maakt het avondeten.
waiter|el camarero|waiter|le serveur|der Kellner|de ober
El camarero trae las bebidas.|The waiter brings the drinks.|Le serveur apporte les boissons.|Der Kellner bringt die Getränke.|De ober brengt de drankjes.
builder|el albañil|builder|le maçon|der Bauarbeiter|de bouwvakker
El albañil construye una pared.|The builder is building a wall.|Le maçon construit un mur.|Der Bauarbeiter baut eine Mauer.|De bouwvakker bouwt een muur.
farmer|el agricultor|farmer|l'agriculteur|der Landwirt|de boer
El agricultor trabaja en el campo.|The farmer works in the fields.|L'agriculteur travaille dans les champs.|Der Landwirt arbeitet auf dem Feld.|De boer werkt op het land.
hairdresser|la peluquera|hairdresser|la coiffeuse|die Friseurin|de kapster
La peluquera me corta el pelo.|The hairdresser cuts my hair.|La coiffeuse me coupe les cheveux.|Die Friseurin schneidet mir die Haare.|De kapster knipt mijn haar.
postman|el cartero|postman|le facteur|der Briefträger|de postbode
El cartero trae una carta.|The postman brings a letter.|Le facteur apporte une lettre.|Der Briefträger bringt einen Brief.|De postbode brengt een brief.
mechanic|el mecánico|mechanic|le mécanicien|der Mechaniker|de monteur
El mecánico arregla el coche.|The mechanic repairs the car.|Le mécanicien répare la voiture.|Der Mechaniker repariert das Auto.|De monteur repareert de auto.
pilot|el piloto|pilot|le pilote|der Pilot|de piloot
El piloto saluda a los pasajeros.|The pilot greets the passengers.|Le pilote salue les passagers.|Der Pilot begrüßt die Passagiere.|De piloot begroet de passagiers.
scientist|la científica|scientist|la scientifique|die Wissenschaftlerin|de wetenschapster
La científica hace un experimento.|The scientist is doing an experiment.|La scientifique fait une expérience.|Die Wissenschaftlerin macht ein Experiment.|De wetenschapster doet een proef.
vet|el veterinario|vet|le vétérinaire|der Tierarzt|de dierenarts
El veterinario cuida al gato.|The vet looks after the cat.|Le vétérinaire soigne le chat.|Der Tierarzt kümmert sich um die Katze.|De dierenarts zorgt voor de kat.
painter|la pintora|painter|la peintre|die Malerin|de schilderes
La pintora mezcla los colores.|The painter mixes the colours.|La peintre mélange les couleurs.|Die Malerin mischt die Farben.|De schilderes mengt de kleuren.
singer|la cantante|singer|la chanteuse|die Sängerin|de zangeres
La cantante tiene una voz preciosa.|The singer has a beautiful voice.|La chanteuse a une très belle voix.|Die Sängerin hat eine schöne Stimme.|De zangeres heeft een prachtige stem.` }],
  },
];
