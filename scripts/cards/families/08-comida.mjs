import { C, E, L, M, P, R, T, at, blob, flip, grid, person, rod, uni } from '../draw.mjs';
import { apple, cup } from '../things.mjs';

const dish = (extra) => E(0, 24, 58, 17, C.white, C.steelD, 2.2) + E(0, 22, 42, 11, C.steel, C.steelM, 1.4) + extra;
const glass = (fill, level = -18, extra = '') => P('M-22,-40H22L16,42H-16Z', '#eef8fc', C.skyD, 2.2) + P(`M${-22 + (level + 40) * 0.075},${level}H${22 - (level + 40) * 0.075}L15,40H-15Z`, fill) + extra;
const bread = () => P('M-52,18Q-60,-14 -34,-20Q-10,-34 18,-28Q54,-26 54,0Q54,20 34,24H-34Q-48,26 -52,18Z', '#d9953f', C.woodD, 2.2) + L('M-28,-18q8,10 4,22M-4,-26q8,12 4,26M20,-26q8,12 4,26', '#f6cf8d', 6);
const cheese = () => P('M-52,6L34,-34Q52,-24 52,4Z', '#ffdb70', C.sunD, 2.2) + P('M-52,6H52V34H-52Z', C.sun, C.sunD, 2.2) + E(-26, 20, 8, 7, '#e9a93a', C.sunD, 1.4) + E(10, 17, 6, 5, '#e9a93a', C.sunD, 1.4) + E(32, 24, 7, 6, '#e9a93a', C.sunD, 1.4) + E(20, -10, 7, 4, '#e9a93a', C.sunD, 1.4);
const eggs = () => P('M-46,4C-46,-30 -34,-46 -22,-46C-10,-46 2,-30 2,4C2,24 -8,34 -22,34C-36,34 -46,24 -46,4Z', '#f6dcc0', '#a9745c', 2.2) + P(blob([[4, 10], [24, -10], [48, -2], [58, 18], [44, 36], [16, 34]]), C.white, C.steelD, 2.2) + E(32, 14, 12, 11, C.sun, C.sunD, 2);
const meat = () => P(blob([[-46, -6], [-24, -32], [14, -30], [46, -10], [40, 20], [6, 30], [-32, 26]]), '#c9544c', '#7a1f1a', 2.2) + P(blob([[-34, -4], [-18, -22], [10, -22], [32, -8], [28, 12], [2, 20], [-24, 16]]), '#e4776e', 'none') + E(-14, -2, 11, 9, C.cream, '#7a1f1a', 1.8) + L('M10,-14q14,4 14,16', C.cream, 5);
const chicken = () => dish(P(blob([[-34, 12], [-28, -14], [-4, -26], [24, -18], [36, 6], [24, 20], [-20, 22]]), '#d9953f', '#7a4310', 2.2) + M(P(blob([[20, 4], [36, -10], [50, -22], [44, -4], [32, 18]]), '#c98032', '#7a4310', 2) + E(52, -24, 5, 5, C.cream, '#7a4310', 1.6)) + L('M-14,-14q10,-6 20,-2', '#f6cf8d', 4));
const fishD = () => dish(P('M34,8L58,-10L54,10L58,26Z', '#8fb0c0', C.seaD, 2) + P('M-46,8Q-20,-20 14,-10L38,8L14,24Q-20,32 -46,8Z', '#a9c9d8', C.seaD, 2.2) + E(-30, 4, 3, 3.6, C.ink) + L('M-18,-6Q-10,8 -18,20M0,2q6,5 0,10M14,2q6,5 0,10', C.seaD, 1.8) + at(0, -22, P('M-14,0A14,14 0 0 1 14,0Z', '#ffe45c', C.sunD, 1.6)));
const rice = () => P('M-46,-6H46Q44,36 14,38H-14Q-44,36 -46,-6Z', C.blue, C.blueD, 2.2) + P('M-44,-6Q-40,-38 0,-40Q40,-38 44,-6Z', C.white, C.steelD, 2.2) + L('M-24,-16l5,-4M-8,-26l5,3M8,-18l5,-4M20,-28l4,4M-14,-12l5,2M28,-12l-5,-3M0,-34l5,2M-28,-24l4,3', C.steelM, 3) + L('M30,-52L6,-20M42,-46L14,-18', C.woodD, 4);
const pasta = () => dish(uni([blob([[-36, 16], [-28, -6], [-4, -18], [22, -10], [36, 12], [10, 24], [-20, 24]])], '#f6d27a', C.sunD, 2) + L('M-28,12q14,-14 28,0t28,0M-22,2q12,-12 22,0t22,0M-14,-8q8,-8 14,0t14,0M-24,18q14,-8 24,0t26,-2', C.sunD, 2) + P(blob([[-16, -10], [0, -20], [18, -10], [10, 2], [-10, 2]]), C.red, C.redD, 1.6) + P('M0,-16Q6,-30 16,-26Q14,-14 0,-16Z', C.leaf, C.leafD, 1.4));
const soup = () => P('M-52,-2H52Q48,36 16,38H-16Q-48,36 -52,-2Z', C.white, C.steelD, 2.2) + E(0, -2, 52, 13, C.white, C.steelD, 2.2) + E(0, -1, 44, 9, C.orange, C.orangeD, 1.4) + E(-14, -2, 6, 3, C.leaf) + E(12, 1, 6, 3, C.leaf) + E(0, -5, 5, 2, C.leaf) + L('M-16,-22q-6,-8 0,-14t0,-14M4,-22q-6,-8 0,-14t0,-14M24,-22q-6,-8 0,-14t0,-14', C.steelM, 4);
const salad = () => P('M-50,0H50Q44,38 14,40H-14Q-44,38 -50,0Z', C.woodM, C.woodD, 2.2) + uni([[-34, -4, 15], [-16, -14, 18], [8, -16, 18], [32, -5, 16]].map(([x, y, r]) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`), C.leafL, C.leafD, 2) + E(-20, -8, 9, 9, C.red, C.redD) + E(16, -10, 9, 9, C.red, C.redD) + E(0, -18, 8, 7, '#e6f2c8', C.leafD) + R(-52, -2, 104, 8, 3, C.woodM, C.woodD);
const sandwich = () => P('M-54,28L0,-36L54,28Z', '#f6dcb0', C.woodD, 2.2) + P('M-54,28H54V40H-54Z', C.wood, C.woodD, 2.2) + P('M-58,20q9,10 18,0t18,0t18,0t18,0t18,0t18,0t10,0V28H-58Z', C.leaf, C.leafD, 1.8) + R(-52, 26, 104, 6, 2, C.red, C.redD, 1.4) + P('M-46,14L0,-38L46,14Z', '#f6dcb0', C.woodD, 2.2);
const pizza = () => P('M-46,-26Q0,-52 46,-26L2,46Z', '#ffd873', C.sunD, 2.2) + P('M-50,-24Q0,-54 50,-24L46,-14Q0,-40 -46,-14Z', '#d9953f', C.woodD, 2.2) + [[-14, -12, 8], [16, -10, 8], [2, 14, 8]].map(([x, y, r]) => E(x, y, r, r, C.red, C.redD)).join('') + E(0, -22, 4, 3, C.leaf, C.leafD, 1.2) + E(-6, 2, 4, 3, C.leaf, C.leafD, 1.2) + E(16, 8, 3.6, 3, C.leaf, C.leafD, 1.2);
const icecream = () => P('M-22,-4H22L0,50Z', C.woodM, C.woodD, 2.2) + L('M-16,8L6,34M-6,0L12,20M16,8L-6,34M6,0L-12,20', C.woodD, 1.6) + E(-13, -16, 17, 16, C.pink, C.pinkD, 2.2) + E(14, -16, 17, 16, C.cream, C.sunD, 2.2) + E(0, -34, 17, 16, '#8a5a3a', C.brownD, 2.2) + E(0, -53, 5, 5, C.red, C.redD);
const cake = () => P('M-48,-4L20,-34L48,-10V32L-48,38Z', C.cream, C.woodD, 2.2) + P('M-48,-4L20,-34L48,-10L-48,-4Z', C.pink, C.pinkD, 2.2) + P('M-48,12L48,6V14L-48,22Z', C.red) + P('M-48,-4H48V2q-8,10 -16,0q-8,10 -16,0q-8,12 -16,2q-8,10 -16,0q-8,10 -16,0q-8,8 -16,0Z', C.pink, C.pinkD, 1.8) + E(16, -28, 8, 8, C.red, C.redD, 2);
const water = () => glass('#8fd0ea', -14, E(-4, 6, 3, 3, C.white) + E(6, 18, 3, 3, C.white) + L('M-12,-28L-8,20', '#ffffffaa', 4));
const milk = () => P('M-22,-20L-14,-42H14L22,-20V44H-22Z', C.white, C.steelD, 2.2) + R(-14, -52, 28, 11, 2, C.blue, C.blueD) + R(-22, -4, 44, 28, 0, C.blueL) + at(0, 10, P('M-9,-4Q0,-12 9,-4Q9,8 0,9Q-9,8 -9,-4Z', C.white, C.ink, 1.4) + E(-3.6, 0, 1.2, 1.6, C.ink) + E(3.6, 0, 1.2, 1.6, C.ink));
const juice = () => glass(C.orange, -20, at(20, -38, E(0, 0, 14, 14, '#ffb84d', C.orangeD, 2) + L('M0,-10V10M-10,0H10M-7,-7L7,7M7,-7L-7,7', C.white, 1.8)) + L('M-4,34L-16,-56', C.red, 5));
const coffee = () => E(0, 34, 46, 8, C.white, C.steelD, 2.2) + L('M26,0q22,0 18,16t-24,8', C.steelD, 8) + L('M26,0q22,0 18,16t-24,8', C.white, 4) + P('M-30,-10H30Q30,28 12,32H-12Q-30,28 -30,-10Z', C.white, C.steelD, 2.2) + E(0, -10, 30, 8, '#6b4226', C.steelD, 2.2) + L('M-10,-24q-6,-8 0,-14t0,-12M8,-24q-6,-8 0,-14t0,-12', C.steelM, 4);
const food = grid([['bread', bread()], ['cheese', cheese()], ['egg', eggs()], ['meat', meat()], ['chicken', chicken()], ['fish', fishD()], ['rice', rice()], ['pasta', pasta()], ['soup', soup()], ['salad', salad()], ['sandwich', sandwich()], ['pizza', pizza()], ['icecream', icecream()], ['cake', cake()], ['water', water()], ['milk', milk()], ['juice', juice()], ['coffee', coffee()]].map(([id, d]) => [id, at(0, 0, d, 0.92)]), { cols: 5, h: 640 });

const tin = (f, s) => R(-9, -24, 18, 24, 3, f, s, 1.6) + R(-9, -17, 18, 9, 0, C.white);
const bottle = (f, s) => P('M-8,0V-26Q-8,-32 -3,-36V-44H3V-36Q8,-32 8,-26V0Z', f, s, 1.6) + R(-8, -22, 16, 10, 0, C.white);
const box = (f, s) => R(-13, -36, 26, 36, 2, f, s, 1.6) + E(0, -18, 8, 8, C.white);
const fridge = () => R(-62, -196, 124, 196, 6, C.steel, C.steelD, 2.4) + R(-54, -186, 50, 170, 3, '#d9f0f8', C.skyD, 1.6) + R(4, -186, 50, 170, 3, '#d9f0f8', C.skyD, 1.6) + [-136, -84, -30].map((y) => L(`M-52,${y}H-6M6,${y}H52`, C.steelD, 2.4)).join('') + [-136, -84, -30].map((y, j) => [-42, -28, -14, 16, 30, 44].map((x, i) => at(x, y, (i + j) % 3 ? bottle([C.white, C.sky, C.pink][(i + j) % 3], C.steelD) : bottle(C.white, C.blueD), 0.72)).join('')).join('') + L('M-9,-110V-76M9,-110V-76', C.steelD, 4);
function market() {
  let s = R(0, 0, 800, 600, 0, '#fbf3e2') + R(0, 410, 800, 190, 0, '#e3e9e6') + L('M0,410H800', C.steelD, 2) + L('M0,470H800M0,540H800M160,410L90,600M330,410L300,600M500,410L520,600M670,410L740,600', '#c8d2ce', 2);
  s += R(0, 0, 800, 40, 0, C.green) + [...Array(8).keys()].map((i) => R(30 + i * 100, 44, 60, 9, 4, '#fff3b8', C.sunD, 1.4)).join('');
  s += at(80, 408, fridge(), 1.25);
  // Shelves
  s += R(184, 120, 290, 290, 5, C.wood, C.woodD, 2.4) + [208, 304, 400].map((y) => R(184, y, 290, 10, 2, C.woodM, C.woodD, 1.8)).join('');
  s += [204, 228, 252].map((x, i) => at(x, 208, tin([C.red, C.sun, C.leaf][i], C.dark), 1.15)).join('') + [204, 228, 252].map((x, i) => at(x, 179, tin([C.leaf, C.red, C.sun][i], C.dark), 1.15)).join('') + [290, 322, 354].map((x, i) => at(x, 208, box([C.sun, C.sea, C.redL][i], C.dark), 1.3)).join('') + [392, 414, 436, 458].map((x, i) => at(x, 208, bottle(i % 2 ? C.leaf : C.orange, C.dark), 1.25)).join('');
  s += [206, 230, 254].map((x) => at(x, 304, bottle('#e6d27a', C.dark), 1.3)).join('') + [292, 326, 360].map((x, i) => at(x, 304, P('M-14,0V-34L-9,-42H9L14,-34V0Z', [C.white, C.pink, C.sky][i], C.steelD, 1.6) + R(-14, -26, 28, 12, 0, C.blue), 1.1)).join('') + [396, 424, 452].map((x, i) => at(x, 304, box([C.violet, C.orange, C.leaf][i], C.dark), 1.2)).join('');
  s += [...Array(5).keys()].map((i) => at(214 + i * 24, 390, apple(), 0.46)).join('') + [...Array(4).keys()].map((i) => at(226 + i * 24, 372, apple(), 0.46)).join('') + P('M196,376H330L322,402H204Z', C.woodM, C.woodD, 2) + L('M200,386H326', C.woodD, 1.8) + [...Array(5).keys()].map((i) => E(356 + i * 24, 384, 13, 13, C.orange, C.orangeD)).join('') + [...Array(4).keys()].map((i) => E(368 + i * 24, 368, 13, 13, C.orange, C.orangeD)).join('') + P('M340,376H470L462,402H348Z', C.woodM, C.woodD, 2) + L('M344,386H466', C.woodD, 1.8);
  // The till and who works there
  s += at(716, 430, person({ skin: 1, hair: 'black', cut: 'bun', shirt: C.green, shirtD: C.greenD }), 1.1);
  s += R(548, 356, 252, 110, 6, C.steel, C.steelD, 2.4) + R(540, 340, 264, 18, 5, C.ink, C.dark, 2) + at(760, 340, R(-28, -42, 56, 42, 4, C.steelM, C.steelD, 2) + R(-22, -62, 44, 26, 3, C.ink, C.dark, 2) + R(-17, -57, 34, 14, 1, '#a9e0b0') + [-14, 0, 14].map((x) => R(x - 5, -28, 10, 6, 1, C.white) + R(x - 5, -17, 10, 6, 1, C.white)).join(''));
  s += at(572, 340, bread(), 0.5, 0) + at(612, 340, P('M-14,0V-44L-9,-52H9L14,-44V0Z', C.white, C.steelD, 2) + R(-14, -34, 28, 16, 0, C.blue)) + at(648, 339, tin(C.red, C.redD), 1.3);
  // Shopper, trolley, basket, bag
  s += at(214, 590, person({ hair: 'red', cut: 'long', shirt: C.violet, shirtD: C.violetD, arms: 'out', long: 1 }), 0.98);
  s += at(356, 576, L('M-86,-124H-66L-40,-26H64', C.steelD, 6) + P('M-68,-104H86L68,-40H-48Z', '#f3f8f6cc', C.steelD, 3) + at(-24, -92, box(C.sun, C.sunD), 1.1) + at(8, -84, bread(), 0.5) + at(50, -84, bottle(C.leaf, C.leafD), 1.1) + P('M-68,-104H86L68,-40H-48Z', '#ffffff66', C.steelD, 3) + L('M-63,-88H81M-58,-72H77M-53,-56H72M-34,-104L-22,-40M0,-104V-40M34,-104L26,-40M62,-104L48,-40', C.steelD, 2) + E(-34, -4, 11, 11, C.ink, C.dark) + E(56, -4, 11, 11, C.ink, C.dark) + L('M-34,-24V-10M56,-24V-10', C.steelD, 5) + R(-98, -130, 34, 9, 4, C.red, C.redD));
  s += at(536, 580, P('M-38,-46H38L30,0H-30Z', C.red, C.redD, 2.4) + L('M-34,-34H34M-32,-20H32M-20,-46L-16,0M0,-46V0M20,-46L16,0', C.redD, 2) + L('M-30,-46Q0,-92 30,-46', C.ink, 5));
  s += at(672, 584, P('M-34,-76H34L30,0H-30Z', C.woodM, C.woodD, 2.4) + L('M-14,-76Q-14,-98 0,-98Q14,-98 14,-76', C.woodD, 5) + P('M-14,-82Q-26,-104 -8,-106Q0,-94 -6,-80ZM8,-80Q8,-106 26,-100Q28,-88 18,-78Z', C.leaf, C.leafD, 1.8) + at(0, -38, apple(), 0.6));
  s += at(596, 150, R(-92, -58, 184, 96, 10, C.sun, C.sunD, 3) + T(0, 18, '−50 %', 46, C.redD, 800)) + L('M540,92V54M652,92V54', C.steelD, 3);
  return s;
}

export default [
  {
    id: 'comida', group: 'comida', title: 'Comida y bebida | Food and drink | La nourriture et les boissons | Essen und Trinken | Eten en drinken', thumb: [0, 0, 400, 260],
    drawings: [{ ...food, box: [0, 0, 800, 640], words: `
bread|el pan|bread|le pain|das Brot|het brood
El pan está recién hecho.|The bread is freshly baked.|Le pain sort du four.|Das Brot ist frisch gebacken.|Het brood is vers gebakken.
cheese|el queso|cheese|le fromage|der Käse|de kaas
Me encanta el queso.|I love cheese.|J'adore le fromage.|Ich liebe Käse.|Ik ben dol op kaas.
egg|el huevo|egg|l'œuf|das Ei|het ei
Desayuno un huevo.|I have an egg for breakfast.|Je mange un œuf au petit déjeuner.|Ich esse ein Ei zum Frühstück.|Ik eet een ei bij het ontbijt.
meat|la carne|meat|la viande|das Fleisch|het vlees
No como carne.|I don't eat meat.|Je ne mange pas de viande.|Ich esse kein Fleisch.|Ik eet geen vlees.
chicken|el pollo|chicken|le poulet|das Hähnchen|de kip
Hoy hay pollo con patatas.|Today there is chicken and chips.|Aujourd'hui, il y a du poulet et des frites.|Heute gibt es Hähnchen mit Pommes.|Vandaag eten we kip met friet.
fish|el pescado|fish|le poisson|der Fisch|de vis
El pescado es muy sano.|Fish is very healthy.|Le poisson est très bon pour la santé.|Fisch ist sehr gesund.|Vis is heel gezond.
rice|el arroz|rice|le riz|der Reis|de rijst
El arroz está en su punto.|The rice is just right.|Le riz est cuit à point.|Der Reis ist genau richtig.|De rijst is precies goed.
pasta|la pasta|pasta|les pâtes|die Nudeln|de pasta
La pasta lleva tomate.|The pasta has tomato sauce.|Les pâtes sont à la tomate.|Die Nudeln sind mit Tomatensoße.|Bij de pasta zit tomatensaus.
soup|la sopa|soup|la soupe|die Suppe|de soep
La sopa está muy caliente.|The soup is very hot.|La soupe est très chaude.|Die Suppe ist sehr heiß.|De soep is heel warm.
salad|la ensalada|salad|la salade|der Salat|de salade
Ponle aceite a la ensalada.|Put some oil on the salad.|Mets de l'huile dans la salade.|Gib Öl an den Salat.|Doe olie op de salade.
sandwich|el sándwich|sandwich|le sandwich|das Sandwich|de sandwich
Llevo un sándwich para el recreo.|I have a sandwich for break time.|J'ai un sandwich pour la récréation.|Ich habe ein Sandwich für die Pause.|Ik heb een sandwich voor de pauze.
pizza|la pizza|pizza|la pizza|die Pizza|de pizza
Pedimos una pizza grande.|We ordered a big pizza.|On a commandé une grande pizza.|Wir haben eine große Pizza bestellt.|We hebben een grote pizza besteld.
icecream|el helado|ice cream|la glace|das Eis|het ijs
Quiero un helado de chocolate.|I want a chocolate ice cream.|Je veux une glace au chocolat.|Ich möchte ein Eis mit Schokolade.|Ik wil een ijs met chocola.
cake|la tarta|cake|le gâteau|der Kuchen|de taart
La tarta es para mi cumpleaños.|The cake is for my birthday.|Le gâteau est pour mon anniversaire.|Der Kuchen ist für meinen Geburtstag.|De taart is voor mijn verjaardag.
water|el agua|water|l'eau|das Wasser|het water
Bebe más agua.|Drink more water.|Bois plus d'eau.|Trink mehr Wasser.|Drink meer water.
milk|la leche|milk|le lait|die Milch|de melk
La leche está en la nevera.|The milk is in the fridge.|Le lait est au frigo.|Die Milch ist im Kühlschrank.|De melk staat in de koelkast.
juice|el zumo|juice|le jus|der Saft|het sap
Un zumo de naranja, por favor.|An orange juice, please.|Un jus d'orange, s'il vous plaît.|Einen Saft aus Orangen, bitte.|Een sap van sinaasappels, alstublieft.
coffee|el café|coffee|le café|der Kaffee|de koffie
Mamá toma café por la mañana.|Mum drinks coffee in the morning.|Maman boit du café le matin.|Mama trinkt morgens Kaffee.|Mama drinkt 's ochtends koffie.` }],
  },
  {
    id: 'supermercado', group: 'comida', title: 'El supermercado | The supermarket | Le supermarché | Der Supermarkt | De supermarkt', thumb: [180, 330, 400, 260],
    drawings: [{ draw: market, words: `
fridge|la nevera|fridge|le frigo|der Kühlschrank|de koelkast|80,250
Los yogures están en la nevera.|The yoghurts are in the fridge.|Les yaourts sont dans le frigo.|Die Joghurts stehen im Kühlschrank.|De yoghurt staat in de koelkast.
shelf|la estantería|shelf|le rayon|das Regal|het schap|330,104
El aceite está en esa estantería.|The oil is on that shelf.|L'huile est dans ce rayon.|Das Öl steht in diesem Regal.|De olie staat in dat schap.
tin|la lata|tin|la boîte de conserve|die Dose|het blik|228,236|228,190
Abre la lata de tomate.|Open the tin of tomatoes.|Ouvre la boîte de conserve.|Mach die Dose Tomaten auf.|Maak het blik tomaten open.
box|la caja de cereales|box of cereal|le paquet de céréales|die Packung Müsli|het pak muesli|342,150|322,186
Compra una caja de cereales.|Buy a box of cereal.|Achète un paquet de céréales.|Kauf eine Packung Müsli.|Koop een pak muesli.
bottle|la botella|bottle|la bouteille|die Flasche|de fles|420,238|426,190
La botella es de cristal.|The bottle is made of glass.|La bouteille est en verre.|Die Flasche ist aus Glas.|De fles is van glas.
fruit|la fruta|fruit|les fruits|das Obst|het fruit|330,356
La fruta está muy madura.|The fruit is very ripe.|Les fruits sont bien mûrs.|Das Obst ist sehr reif.|Het fruit is heel rijp.
sale|la oferta|special offer|la promotion|das Sonderangebot|de aanbieding|596,208
Hoy hay una oferta.|There is a special offer today.|Il y a une promotion aujourd'hui.|Heute gibt es ein Sonderangebot.|Vandaag is er een aanbieding.
cashier|la cajera|cashier|la caissière|die Kassiererin|de caissière|716,286
La cajera nos da el cambio.|The cashier gives us our change.|La caissière nous rend la monnaie.|Die Kassiererin gibt uns das Wechselgeld.|De caissière geeft ons het wisselgeld.
till|la caja|till|la caisse|die Kasse|de kassa|664,414
Hay cola en la caja.|There is a queue at the till.|Il y a la queue à la caisse.|An der Kasse ist eine Schlange.|Er staat een rij bij de kassa.
customer|la clienta|customer|la cliente|die Kundin|de klant|150,440
La clienta busca el arroz.|The customer is looking for the rice.|La cliente cherche le riz.|Die Kundin sucht den Reis.|De klant zoekt de rijst.
trolley|el carro|trolley|le chariot|der Einkaufswagen|de winkelwagen|370,506
El carro va muy lleno.|The trolley is very full.|Le chariot est bien rempli.|Der Einkaufswagen ist sehr voll.|De winkelwagen is erg vol.
basket|la cesta|basket|le panier|der Korb|het mandje|536,496
Con una cesta es suficiente.|One basket is enough.|Un panier suffit.|Ein Korb reicht.|Eén mandje is genoeg.
bag|la bolsa|bag|le sac|die Tüte|de tas|672,550
Trae una bolsa de casa.|Bring a bag from home.|Apporte un sac de la maison.|Bring eine Tüte von zu Hause mit.|Neem een tas van thuis mee.` }],
  },
];
