import { C, E, L, M, P, R, at, flip, person, rod } from '../draw.mjs';
import { basin, bath, bed, bench, bush, cat, cloud, door, flower, lamp, pane, plant, sofa, sun, toilet, tree, tv, wheel } from '../things.mjs';
import { car } from '../vehicles.mjs';

function building() {
  let s = R(0, 0, 800, 600, 0, '#cfe9f6') + at(66, 60, sun(), 0.8) + at(90, 170, cloud(), 0.8) + at(730, 90, cloud(), 0.9);
  s += R(0, 470, 800, 130, 0, '#b98a62') + R(0, 462, 800, 12, 0, C.leafL, C.leafD) + [[40, 520], [90, 566], [724, 520], [770, 572], [60, 590], [700, 580]].map(([x, y]) => E(x, y, 9, 5, '#9a6f4a')).join('');
  s += at(62, 464, tree(), 0.92) + at(746, 464, tree(C.leafL, C.leafD), 0.8);
  // Roof, chimney and aerial
  s += R(556, 40, 40, 62, 2, '#c4643c', '#7a3315', 2.4) + R(550, 32, 52, 12, 2, '#a84f2c', '#7a3315', 2.2) + L('M250,96V26M226,34H274M232,46H268M238,58H262', C.steelD, 4);
  s += P('M128,116L186,62H616L674,116Z', C.red, C.redD, 2.8) + L('M176,72H626M160,87H642M144,102H658', C.redD, 1.8);
  // The walls, cut open: three floors and a basement
  const [x0, x1] = [146, 656], stairs = [340, 446], floors = [116, 234, 352, 470, 584];
  s += R(x0, 116, x1 - x0, 470, 0, '#fff6df', C.woodD, 3);
  [['#fdeee4', '#e2ecf8'], ['#dff0ea', '#fff3d6'], ['#fff3d6', '#f7e2d0'], ['#c9c3b8', '#c9c3b8']].forEach(([a, b], i) => { s += R(x0 + 8, floors[i], stairs[0] - x0 - 8, floors[i + 1] - floors[i], 0, a) + R(stairs[0], floors[i], stairs[1] - stairs[0], floors[i + 1] - floors[i], 0, i === 3 ? '#b8b1a5' : '#f1e8d6') + R(stairs[1], floors[i], x1 - stairs[1] - 8, floors[i + 1] - floors[i], 0, b); });
  // Lift shaft and lift
  s += R(446, 116, 62, 468, 0, '#8d9a97', C.steelD, 2) + L('M477,116V236', C.ink, 3) + R(451, 240, 52, 102, 3, C.steel, C.steelD, 2.4) + L('M477,242V340', C.steelD, 2.4) + R(462, 246, 30, 9, 2, C.ink);
  // Stairs: one flight per floor, turning each time
  [0, 1, 2].forEach((i) => { const top = floors[i + 1], bottom = floors[i + 2], n = 8, w = 84 / n, h = (bottom - top) / n; const right = i % 2 === 0; let d = ''; for (let k = 0; k < n; k++) d += `V${top + h * (k + 1) - (k === n - 1 ? 0 : 0)}h${right ? w : -w}`; const sx = right ? 350 : 436; s += P(`M${sx},${top}${d}`, 'none', C.woodD, 5) + L(`M${sx},${top - 26}L${sx + (right ? 84 : -84)},${bottom - 32}`, C.brown, 4); });
  floors.slice(1, 4).forEach((y) => { s += R(x0, y - 5, 200, 10, 0, C.woodM, C.woodD, 1.8) + R(502, y - 5, x1 - 502, 10, 0, C.woodM, C.woodD, 1.8); });
  s += R(x0, 116, x1 - x0, 470, 0, 'none', C.woodD, 5);
  // Attic flat: bedroom; bathroom
  s += at(238, 228, bed(), 0.72) + at(318, 228, lamp(), 0.7) + at(540, 228, toilet(), 0.6) + at(606, 228, basin(), 0.72) + R(588, 138, 34, 38, 16, C.sky, C.skyD, 2);
  // First floor: living room, balcony; kitchen-like room
  s += at(244, 346, sofa(), 0.7) + at(560, 346, tv(), 0.6) + at(620, 346, plant(), 0.62) + R(536, 254, 50, 34, 2, C.sky, C.woodD, 3) + P('M538,286L554,268L564,278L574,264L584,286Z', C.leaf);
  s += at(188, 282, pane(48, 50));
  s += at(656, 346, R(0, -4, 78, 9, 2, C.steelM, C.steelD, 2) + L('M4,-46H74M8,-46V-4M20,-46V-4M32,-46V-4M44,-46V-4M56,-46V-4M72,-46V-4', C.ink, 3.4) + at(38, -4, flower(), 0.8));
  // Ground floor: entrance hall with letterboxes; neighbour's window
  s += R(162, 372, 40, 96, 2, C.green, C.greenD, 2.6) + R(170, 382, 24, 36, 2, C.sky, C.greenD, 1.8) + E(195, 430, 3, 3, C.sun, C.sunD, 1);
  s += R(262, 384, 66, 44, 3, C.steelM, C.steelD, 2.2) + [0, 1, 2].flatMap((c) => [0, 1].map((r) => R(266 + c * 20.5, 388 + r * 19.5, 18, 17, 1, C.steel, C.steelD, 1.4) + L(`M${270 + c * 20.5},${394 + r * 19.5}h10`, C.ink, 2))).join('');
  s += at(232, 466, person({ hair: 'black', cut: 'long', shirt: C.orange, shirtD: C.orangeD }), 0.38);
  s += at(580, 404, pane(92, 56)) + at(580, 466, at(0, 0, bench(), 0.6));
  // Basement: garage and storeroom
  s += at(240, 578, car(C.blue, C.blueD), 1.12) + L('M516,508H648M516,546H648', C.woodD, 7) + [[534, C.red], [566, C.sun], [604, C.leaf]].map(([x, c], i) => R(x - 12, 480 + (i % 2) * 6, 26, 25 - (i % 2) * 6, 2, c, C.dark, 1.6)).join('') + [[540, C.wood], [586, C.sea], [622, C.wood]].map(([x, c]) => R(x - 14, 520, 30, 23, 2, c, C.dark, 1.6)).join('') + R(530, 556, 44, 26, 2, C.wood, C.woodD, 2) + at(618, 570, wheel(13));
  return s;
}

function garden() {
  let s = R(0, 0, 800, 220, 0, '#cfe9f6') + at(70, 56, sun(), 0.78) + at(560, 50, cloud(), 0.85) + at(330, 40, cloud(), 0.6);
  // House, hedge and fence
  s += R(560, 86, 240, 176, 0, '#f7dcc0', C.woodD, 2.4) + P('M536,92L590,30H800V92Z', C.red, C.redD, 2.6) + at(628, 262, door(54, 104, C.blue, C.blueD)) + at(734, 176, pane(78, 74)) + P('M694,214H774L768,234H700Z', C.brown, C.brownD, 2) + [706, 724, 744, 762].map((x, i) => E(x, 208, 9, 9, i % 2 ? C.red : C.sun, C.redD, 1.6)).join('');
  s += [...Array(7).keys()].map((i) => at(30 + i * 82, 262, bush(), 1.5)).join('');
  s += R(0, 246, 800, 354, 0, C.leafL) + L('M0,246H800', C.leafD, 1.8);
  s += [[60, 470], [420, 292], [380, 420], [740, 340], [280, 580], [560, 500], [180, 420]].map(([x, y]) => L(`M${x},${y}l-4,-10M${x},${y}v-12M${x},${y}l4,-10`, C.leafD, 2)).join('');
  s += at(210, 330, tree(), 1.5) + at(214, 206, R(-16, -14, 32, 30, 2, C.wood, C.woodD, 2) + P('M-23,-12L0,-34L23,-12Z', C.red, C.redD, 2) + E(0, 0, 6, 6, C.brownD));
  // Path
  s += P('M602,262H656Q640,420 520,600H372Q560,430 602,262Z', '#e8d3a8', C.woodD, 2) + L('M598,300H650M584,348H638M560,398H618M528,450H590M480,506H556M424,556H524', C.woodD, 2);
  s += at(12, 330, [0, 1, 2, 3, 4].map((i) => P(`M${i * 22},0V-44L${i * 22 + 8},-52L${i * 22 + 16},-44V0Z`, C.white, C.steelD, 1.8)).join('') + L('M-4,-12H108M-4,-34H108', C.steelD, 5) + L('M-4,-12H108M-4,-34H108', C.white, 2));
  // Table, wheelbarrow, mower, hose, tools, bed of flowers
  s += at(392, 360, L('M0,0V-56', C.woodD, 8) + L('M-24,0H24', C.woodD, 7) + E(0, -58, 52, 12, C.wood, C.woodD, 2.4) + L('M0,-58V-160', C.woodD, 5) + P('M-74,-128Q-58,-178 0,-178Q58,-178 74,-128Z', C.sun, C.sunD, 2.4) + P('M-26,-128Q-18,-172 0,-178Q18,-172 26,-128Z', C.white, C.sunD, 1.8));
  s += at(716, 420, L('M-56,-46L-16,-16M-8,-14L46,-12M-20,-14L-34,2M38,-14L44,2', C.steelD, 6) + P('M-32,-50H52L34,-14H-16Z', C.green, C.greenD, 2.6) + P('M-28,-50Q10,-86 48,-50Z', C.brown, C.brownD, 2) + at(26, -4, wheel(14)) + L('M-62,-49L-48,-41', C.red, 8), 1.1);
  s += at(94, 512, L('M44,-20L96,-86H112', C.steelD, 6) + P('M-52,-10V-26Q-50,-40 -30,-40H40L52,-10Z', C.red, C.redD, 2.6) + R(-22, -56, 40, 18, 4, C.ink, C.dark, 2) + at(-34, -9, wheel(11)) + at(34, -9, wheel(14)));
  s += L('M236,470Q300,440 330,476Q344,520 296,520Q256,516 268,490Q286,474 306,492', C.greenD, 9) + L('M236,470Q300,440 330,476Q344,520 296,520Q256,516 268,490Q286,474 306,492', C.green, 5) + P('M240,462L220,472L226,484L246,476Z', C.sun, C.sunD, 2) + L('M212,478l-16,6M214,486l-12,12M208,470l-16,-2', '#5aa9d6', 3.4);
  s += at(620, 582, P('M-34,-54H26L32,0H-40Z', C.sea, C.seaD, 2.6) + L('M-30,-54Q-4,-96 24,-54', C.seaD, 7) + P('M30,-24L66,-60L74,-52L32,-8Z', C.sea, C.seaD, 2.4) + P('M58,-66L84,-46L78,-40L54,-60Z', C.steelM, C.steelD, 2) + E(-4, -54, 28, 6, C.seaD));
  s += at(714, 562, `<g transform="rotate(6)">${L('M-14,0V-104', C.woodD, 8) + L('M-14,0V-104', C.wood, 4.6) + P('M-30,0V-6Q-14,-12 2,-6V0L-14,24Z', C.steelM, C.steelD, 2).replace('M-30,0V-6', 'M-30,-4V-14')}</g>` + `<g transform="rotate(12)">${L('M38,10V-96', C.woodD, 8) + L('M38,10V-96', C.wood, 4.6) + L('M18,8H58M18,8V20M28,8V20M38,8V20M48,8V20M58,8V20', C.steelD, 5)}</g>`);
  s += P('M20,600Q20,556 90,556H280Q340,556 340,600Z', '#8a5a3a', C.brownD, 2.2) + [[50, C.red, C.redD], [96, C.sun, C.sunD], [142, C.violet, C.violetD], [188, '#f59bb8', '#a8446a'], [234, C.orange, C.orangeD], [284, C.red, C.redD]].map(([x, f, d]) => at(x, 582, flower(f, d), 0.95)).join('');
  s += at(430, 588, P('M-24,-34H24L18,0H-18Z', '#d98a5c', '#8a4526', 2.4) + R(-28, -44, 56, 12, 3, '#d98a5c', '#8a4526', 2.4) + at(0, -44, flower(C.violet, C.violetD), 1));
  return s;
}

export default [
  {
    id: 'edificio', group: 'casa', title: 'El edificio | The building | L\'immeuble | Das Wohnhaus | Het flatgebouw', thumb: [120, 20, 560, 364],
    drawings: [{ draw: building, words: `
roof|el tejado|roof|le toit|das Dach|het dak|400,88
El gato está en el tejado.|The cat is on the roof.|Le chat est sur le toit.|Die Katze ist auf dem Dach.|De kat zit op het dak.
chimney|la chimenea|chimney|la cheminée|der Schornstein|de schoorsteen|576,20
Sale humo de la chimenea.|Smoke is coming out of the chimney.|De la fumée sort de la cheminée.|Aus dem Schornstein kommt Rauch.|Er komt rook uit de schoorsteen.
aerial|la antena|aerial|l'antenne|die Antenne|de antenne|326,30|274,34
La antena está rota.|The aerial is broken.|L'antenne est cassée.|Die Antenne ist kaputt.|De antenne is kapot.
bedroom|el dormitorio|bedroom|la chambre|das Schlafzimmer|de slaapkamer|236,144
El dormitorio está en el último piso.|The bedroom is on the top floor.|La chambre est au dernier étage.|Das Schlafzimmer ist im obersten Stock.|De slaapkamer is op de bovenste verdieping.
bathroom|el baño|bathroom|la salle de bains|das Badezimmer|de badkamer|536,138
El baño está ocupado.|The bathroom is occupied.|La salle de bains est occupée.|Das Badezimmer ist besetzt.|De badkamer is bezet.
window|la ventana|window|la fenêtre|das Fenster|het raam|188,262
Cierra la ventana.|Close the window.|Ferme la fenêtre.|Mach das Fenster zu.|Doe het raam dicht.
living|el salón|living room|le salon|das Wohnzimmer|de woonkamer|258,322
Vemos la tele en el salón.|We watch TV in the living room.|On regarde la télé dans le salon.|Der Fernseher steht im Wohnzimmer.|We kijken tv in de woonkamer.
balcony|el balcón|balcony|le balcon|der Balkon|het balkon|706,372
Hay flores en el balcón.|There are flowers on the balcony.|Il y a des fleurs sur le balcon.|Auf dem Balkon sind Blumen.|Er staan bloemen op het balkon.
stairs|las escaleras|stairs|les escaliers|die Treppe|de trap|392,300
Sube por las escaleras.|Go up the stairs.|Prends les escaliers.|Nimm die Treppe.|Neem de trap.
lift|el ascensor|lift|l'ascenseur|der Aufzug|de lift|478,362
El ascensor no funciona.|The lift isn't working.|L'ascenseur est en panne.|Der Aufzug ist kaputt.|De lift is stuk.
door|la puerta|front door|la porte d'entrée|die Haustür|de voordeur|112,414|168,424
Abre la puerta con la llave.|Open the front door with the key.|Ouvre la porte d'entrée avec la clé.|Schließ die Haustür mit dem Schlüssel auf.|Open de voordeur met de sleutel.
letterbox|el buzón|letterbox|la boîte aux lettres|der Briefkasten|de brievenbus|292,444
Hay una carta en el buzón.|There is a letter in the letterbox.|Il y a une lettre dans la boîte aux lettres.|Im Briefkasten ist ein Brief.|Er zit een brief in de brievenbus.
neighbour|la vecina|neighbour|la voisine|die Nachbarin|de buurvrouw|228,488
La vecina me saluda.|The neighbour says hello to me.|La voisine me dit bonjour.|Die Nachbarin grüßt mich.|De buurvrouw groet me.
ground|la planta baja|ground floor|le rez-de-chaussée|das Erdgeschoss|de begane grond|582,456
Vivo en la planta baja.|I live on the ground floor.|J'habite au rez-de-chaussée.|Ich wohne im Erdgeschoss.|Ik woon op de begane grond.
garage|el garaje|garage|le garage|die Garage|de garage|210,574
El coche está en el garaje.|The car is in the garage.|La voiture est dans le garage.|Das Auto steht in der Garage.|De auto staat in de garage.
basement|el sótano|basement|la cave|der Keller|de kelder|588,560
Las cajas están en el sótano.|The boxes are in the basement.|Les cartons sont dans la cave.|Die Kisten sind im Keller.|De dozen staan in de kelder.` }],
  },
  {
    id: 'jardin', group: 'casa', title: 'El jardín | The garden | Le jardin | Der Garten | De tuin', thumb: [280, 150, 460, 299],
    drawings: [{ draw: garden, words: `
tree|el árbol|tree|l'arbre|der Baum|de boom|212,104
El árbol da sombra.|The tree gives shade.|L'arbre donne de l'ombre.|Der Baum spendet Schatten.|De boom geeft schaduw.
birdhouse|la casita de pájaros|bird box|le nichoir|das Vogelhaus|het vogelhuisje|92,196|196,204
Hay un nido en la casita de pájaros.|There is a nest in the bird box.|Il y a un nid dans le nichoir.|Im Vogelhaus ist ein Nest.|Er zit een nest in het vogelhuisje.
hedge|el seto|hedge|la haie|die Hecke|de heg|516,224
Papá corta el seto.|Dad is cutting the hedge.|Papa taille la haie.|Papa schneidet die Hecke.|Papa knipt de heg.
fence|la valla|fence|la clôture|der Zaun|het hek|64,346
La valla es blanca.|The fence is white.|La clôture est blanche.|Der Zaun ist weiß.|Het hek is wit.
parasol|la sombrilla|parasol|le parasol|der Sonnenschirm|de parasol|394,166
Comemos debajo de la sombrilla.|We eat under the parasol.|On mange sous le parasol.|Wir essen unter dem Sonnenschirm.|We eten onder de parasol.
table|la mesa|table|la table|der Tisch|de tafel|394,330
Pon los vasos en la mesa.|Put the glasses on the table.|Mets les verres sur la table.|Stell die Gläser auf den Tisch.|Zet de glazen op de tafel.
path|el camino|path|l'allée|der Weg|het pad|580,374
El camino lleva a la casa.|The path leads to the house.|L'allée mène à la maison.|Der Weg führt zum Haus.|Het pad loopt naar het huis.
wheelbarrow|la carretilla|wheelbarrow|la brouette|die Schubkarre|de kruiwagen|722,384
Lleva la tierra en la carretilla.|Carry the soil in the wheelbarrow.|Transporte la terre dans la brouette.|Bring die Erde mit der Schubkarre.|Breng de aarde met de kruiwagen.
mower|el cortacésped|lawnmower|la tondeuse|der Rasenmäher|de grasmaaier|96,530
El cortacésped hace ruido.|The lawnmower is noisy.|La tondeuse fait du bruit.|Der Rasenmäher ist laut.|De grasmaaier maakt lawaai.
grass|el césped|lawn|la pelouse|der Rasen|het gazon|160,398
No pises el césped.|Don't walk on the lawn.|Ne marche pas sur la pelouse.|Tritt nicht auf den Rasen.|Loop niet over het gazon.
hose|la manguera|hose|le tuyau d'arrosage|der Gartenschlauch|de tuinslang|320,446
Riego las plantas con la manguera.|I water the plants with the hose.|J'arrose les plantes avec le tuyau d'arrosage.|Ich gieße die Pflanzen mit dem Gartenschlauch.|Ik geef de planten water met de tuinslang.
flowers|las flores|flowers|les fleurs|die Blumen|de bloemen|166,582
Las flores huelen muy bien.|The flowers smell very nice.|Les fleurs sentent très bon.|Die Blumen duften gut.|De bloemen ruiken lekker.
pot|la maceta|flowerpot|le pot de fleurs|der Blumentopf|de bloempot|430,576
La maceta es de barro.|The flowerpot is made of clay.|Le pot de fleurs est en terre cuite.|Der Blumentopf ist aus Ton.|De bloempot is van klei.
can|la regadera|watering can|l'arrosoir|die Gießkanne|de gieter|602,556
Llena la regadera de agua.|Fill the watering can with water.|Remplis l'arrosoir d'eau.|Mach die Gießkanne voll.|Vul de gieter met water.
spade|la pala|spade|la bêche|der Spaten|de schep|656,492|707,506
Haz un agujero con la pala.|Dig a hole with the spade.|Fais un trou avec la bêche.|Grab mit dem Spaten ein Loch.|Graaf een gat met de schep.
rake|el rastrillo|rake|le râteau|der Rechen|de hark|748,470
Recoge las hojas con el rastrillo.|Pick up the leaves with the rake.|Ramasse les feuilles avec le râteau.|Hark die Blätter mit dem Rechen zusammen.|Hark de bladeren bij elkaar met de hark.` }],
  },
];
