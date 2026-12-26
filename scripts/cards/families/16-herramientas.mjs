import { C, E, L, M, P, R, at, blob, face, grid, rod, uni } from '../draw.mjs';

const handle = (y1, y2, f = C.red, s = C.redD, w = 14) => R(-w / 2, y1, w, y2 - y1, 5, f, s, 2.2);
const turn = (a, d) => `<g transform="rotate(${a})">${d}</g>`;
const thread = (y1, y2, w) => L([...Array(Math.round((y2 - y1) / 7)).keys()].map((i) => `M${-w},${y1 + i * 7}l${w * 2},4`).join(''), C.steelD, 2.4);
const tools = grid([
  ['hammer', turn(35, handle(-26, 50, C.wood, C.woodD, 12) + P('M-34,-44H18Q34,-44 36,-28H18V-22H-34Z', C.steelM, C.steelD, 2.2))],
  ['nail', turn(35, P('M-4,-34H4V34L0,46L-4,34Z', C.steelM, C.steelD, 2) + R(-14, -42, 28, 8, 3, C.steel, C.steelD, 2))],
  ['screwdriver', turn(35, R(-4, -6, 8, 50, 1, C.steel, C.steelD, 2) + P('M-7,42H7V52H-7Z', C.steelM, C.steelD, 1.8) + handle(-52, -4, C.sun, C.sunD, 20) + L('M-4,-44V-12M4,-44V-12', C.sunD, 2))],
  ['screw', turn(35, P('M-7,-28H7L5,36L0,46L-5,36Z', C.steel, C.steelD, 2) + thread(-20, 34, 9) + P('M-18,-30Q-16,-44 0,-44Q16,-44 18,-30Z', C.steelM, C.steelD, 2.2) + L('M-9,-37H9', C.steelD, 3))],
  ['saw', turn(-14, P(`M-60,-10L26,-22V16${[...Array(12).keys()].map(() => 'l-3.6,8l-3.6,-7').join('')}Z`, C.steel, C.steelD, 2) + P('M24,-24Q34,-32 50,-26Q64,-20 60,2Q58,24 42,24Q26,24 24,14ZM36,-10Q34,8 42,10Q50,8 50,-8Q44,-16 36,-10Z', C.woodM, C.woodD, 2.2, 'fill-rule="evenodd"'))],
  ['pliers', turn(30, M(P('M2,-4Q-6,-18 0,-46Q14,-42 14,-22L10,-4Z', C.steelM, C.steelD, 2)) + L('M-6,0Q-24,16 -18,48M6,0Q24,16 18,48', C.blueD, 13) + L('M-6,0Q-24,16 -18,48M6,0Q24,16 18,48', C.blue, 9) + E(0, -4, 8, 8, C.steel, C.steelD, 2.2))],
  ['spanner', turn(35, L('M0,-20V26', C.steelD, 18) + L('M0,-20V26', C.steel, 13) + P('M-22,-50L-9,-40V-28H9V-40L22,-50Q30,-20 0,-14Q-30,-20 -22,-50Z', C.steel, C.steelD, 2.2) + P('M0,24a16,16 0 1 1 0,32a16,16 0 1 1 0,-32ZM0,32a8,8 0 1 0 0,16a8,8 0 1 0 0,-16Z', C.steel, C.steelD, 2.2, 'fill-rule="evenodd"'))],
  ['drill', P('M-14,-34H40Q50,-34 50,-22V-10Q50,-2 40,-2H34L42,38H12L8,-2H-14Z', C.orange, C.orangeD, 2.2) + R(6, 34, 44, 14, 4, C.ink, C.dark, 2) + P('M-14,-30H-26L-32,-22V-14L-26,-6H-14Z', C.ink, C.dark) + P('M-32,-21H-60L-66,-18L-60,-15H-32Z', C.steelM, C.steelD, 1.8) + R(4, 4, 7, 14, 2, C.ink) + L('M0,-26H36', C.orangeD, 2)],
  ['ladder', at(0, 0, L('M-20,48L-10,-48M20,48L10,-48', C.woodD, 10) + L('M-14,-32H14M-15,-14H15M-17,4H17M-18,22H18M-20,38H20', C.woodD, 8) + L('M-20,48L-10,-48M20,48L10,-48M-14,-32H14M-15,-14H15M-17,4H17M-18,22H18M-20,38H20', C.wood, 5))],
  ['toolbox', L('M-18,-20V-38H18V-20', C.ink, 7) + R(-52, -20, 104, 26, 5, C.redL, C.redD, 2.2) + R(-52, 2, 104, 42, 4, C.red, C.redD, 2.2) + M(R(20, -4, 12, 14, 2, C.sun, C.sunD))],
  ['brush', turn(35, handle(-52, -8, C.wood, C.woodD, 12) + R(-19, -10, 38, 20, 3, C.steelM, C.steelD, 2) + P('M-18,10H18L14,44Q4,36 0,46Q-6,36 -14,42Z', C.sea, C.seaD, 2))],
  ['roller', R(-46, -44, 78, 28, 7, C.sun, C.sunD, 2.2) + L('M32,-30H48V-4H0V12', C.steelD, 5) + R(-7, 10, 14, 40, 5, C.red, C.redD, 2.2)],
  ['tape', R(-40, -28, 60, 60, 14, C.sun, C.sunD, 2.4) + E(-10, 2, 17, 17, C.ink, C.dark, 2) + P('M20,20H60V32H20Z', '#fff6c9', C.sunD, 2) + L('M28,21v5M36,21v7M44,21v5M52,21v7', C.ink, 1.8) + L('M60,18V38', C.steelD, 5)],
  ['axe', turn(28, handle(-34, 52, C.wood, C.woodD, 11) + P('M-8,-46H10V-20H-8Q-20,-18 -36,-4Q-46,-32 -34,-60Q-22,-46 -8,-46Z', C.steelM, C.steelD, 2.2) + P('M-34,-60Q-46,-32 -36,-4Q-30,-10 -26,-12Q-34,-32 -25,-52Z', C.steel, 'none'))],
  ['glue', P('M-20,-14H20V40Q20,46 14,46H-14Q-20,46 -20,40Z', C.white, C.steelD, 2.2) + P('M-20,-14Q-14,-26 -7,-28H7Q14,-26 20,-14Z', C.white, C.steelD, 2.2) + P('M-7,-28L-3,-50H3L7,-28Z', C.red, C.redD, 2) + R(-20, 0, 40, 26, 0, C.blue) + E(0, 13, 7, 8, C.white)],
  ['nut', P('M-20,-36H20L40,0L20,36H-20L-40,0ZM0,-17A17,17 0 1 0 0.1,-17Z', C.steelM, C.steelD, 2.6, 'fill-rule="evenodd"') + L('M-15,-9Q0,-24 15,-9', C.steelD, 2)],
], { cols: 4 });

const skinArm = (d, w = 24) => L(d, C.skinD, w + 3.6) + L(d, C.skin, w);
const plaster = () => turn(-35, R(-50, -16, 100, 32, 16, '#eec39a', C.skinD, 2.2) + R(-16, -16, 32, 32, 2, '#f8e0c6', C.skinD, 1.6) + [-7, 0, 7].flatMap((x) => [-7, 0, 7].map((y) => E(x, y, 1.6, 1.6, C.skinD))).join('') + [-38, -28, 28, 38].flatMap((x) => [-5, 5].map((y) => E(x, y, 1.6, 1.6, C.skinD))).join(''));
const cross = (k, c = C.red) => at(0, 0, P('M-5,-15H5V-5H15V5H5V15H-5V5H-15V-5H-5Z', c), k);
const clinic = grid([
  ['firstaid', L('M-14,-28V-40H14V-28', C.redD, 6) + R(-48, -28, 96, 70, 9, C.red, C.redD, 2.4) + E(0, 7, 24, 24, C.white) + cross(1.05)],
  ['plaster', plaster()],
  ['bandage', skinArm('M-56,14Q-10,18 30,-6L56,-26', 25) + [[-24, 14, 0], [-12, 13, -8], [0, 10, -14], [12, 5, -22], [23, -1, -30]].map(([x, y, a]) => `<g transform="translate(${x},${y}) rotate(${a})">${R(-8, -16, 14, 33, 4, C.white, C.steelD, 1.8)}</g>`).join('')],
  ['thermometer', turn(40, R(-9, -50, 18, 84, 9, C.white, C.steelD, 2.2) + R(-5, -30, 10, 26, 2, '#c8e6b8', C.steelD, 1.4) + P('M-6,34H6L4,52H-4Z', C.steelM, C.steelD, 2) + E(0, 12, 4, 4, C.red))],
  ['stethoscope', L('M-28,-46Q-30,-8 -8,2Q14,-8 12,-46M-8,2Q-10,42 18,40Q42,36 40,14', C.ink, 5) + L('M-28,-46l-5,-3M12,-46l5,-3', C.steelD, 6) + E(40, 6, 14, 14, C.steel, C.steelD, 3) + E(40, 6, 6, 6, C.steelM)],
  ['syringe', turn(45, L('M0,34V54', C.steelD, 2.4) + R(-5, 26, 10, 9, 1, C.steelM, C.steelD, 1.6) + R(-12, -24, 24, 50, 3, '#e6f4fa', C.skyD, 2.2) + R(-11, 0, 22, 25, 2, '#8fd0ea') + L('M-11,-12h8M-11,-2h8M-11,8h8M-11,18h8', C.skyD, 1.6) + R(-3, -44, 6, 40, 1, C.steelM, C.steelD, 1.6) + R(-11, -6, 22, 6, 1, C.ink) + R(-17, -28, 34, 6, 3, C.steelM, C.steelD, 1.8) + R(-12, -50, 24, 7, 3, C.steelM, C.steelD, 1.8))],
  ['pills', at(-20, 6, turn(-40, P('M0,-14H20A14,14 0 0 1 20,14H0Z', C.white, C.steelD, 2.2) + P('M0,-14H-20A14,14 0 0 0 -20,14H0Z', C.red, C.redD, 2.2))) + E(30, -14, 18, 18, C.white, C.steelD, 2.2) + L('M19,-14H41', C.steelD, 2.2) + E(30, 28, 16, 12, C.sun, C.sunD, 2.2)],
  ['syrup', P('M-26,-14Q-26,-26 -14,-28V-38H14V-28Q26,-26 26,-14V44H-26Z', '#a9562a', '#5b2a0c', 2.4) + R(-17, -50, 34, 14, 3, C.white, C.steelD, 2) + R(-26, -6, 52, 34, 0, C.white) + cross(0.8) .replace('translate(0,0)', 'translate(0,11)')],
  ['cream', turn(40, P('M-16,-30H16L22,40H-22Z', C.sea, C.seaD, 2.2) + R(-24, 38, 48, 9, 2, C.seaD) + R(-10, -48, 20, 18, 3, C.white, C.steelD, 2) + L('M-12,-2H12M-12,10H8', C.white, 5))],
  ['crutches', [-22, 22].map((x) => at(x, 0, L('M-12,-44L-9,6L0,48M12,-44L9,6L0,48M-11,-12H11', C.steelD, 8) + L('M-12,-44L-9,6L0,48M12,-44L9,6L0,48', C.steel, 4.4) + L('M-11,-12H11', C.ink, 7) + L('M-13,-46H13', C.blue, 11) + E(0, 48, 5, 4, C.ink))).join('')],
  ['wheelchair', E(8, 20, 27, 27, 'none', C.ink, 5) + E(8, 20, 4, 4, C.ink) + L('M8,-6V46M-18,20H34M-10,2L26,38M26,2L-10,38', C.steelM, 1.6) + E(-34, 38, 9, 9, 'none', C.ink, 4.4) + L('M36,-42H24V4H-20L-32,30M-24,4L-46,30', C.steelD, 5) + P('M14,-32H26V0H14Z', C.blue, C.blueD, 2) + R(-22, -4, 46, 10, 3, C.blue, C.blueD, 2) + L('M20,-18H-12V-4', C.ink, 5)],
  ['stretcher', L('M-46,6L-20,38M20,38L46,6M46,6L-20,38', C.steelD, 4) + R(-60, -2, 120, 11, 4, C.steelM, C.steelD, 2) + R(-56, -14, 112, 13, 5, C.white, C.steelD, 2) + R(-54, -28, 30, 16, 7, C.sky, C.skyD, 2) + P('M-18,-16Q0,-24 54,-20V-4H-18Z', C.leaf, C.leafD, 2) + E(-26, 42, 7, 7, C.ink) + E(26, 42, 7, 7, C.ink)],
  ['xray', R(-40, -48, 80, 94, 6, '#1e2c3f', C.dark, 2.4) + L('M0,-40V36', '#dcebf2', 7) + M(L('M4,-26Q28,-30 28,-14M4,-14Q30,-18 30,0M4,-2Q30,-4 28,14M4,10Q24,8 24,24', '#dcebf2', 4.4))],
  ['scales', R(-48, 14, 96, 26, 8, C.sea, C.seaD, 2.4) + P('M-40,14L-30,-6H30L40,14Z', '#7fc4de', C.seaD, 2.2) + E(0, -20, 28, 28, C.white, C.seaD, 3) + L('M-20,-20h5M20,-20h-5M0,-40v5M-14,-34l3,4M14,-34l-3,4', C.ink, 2.4) + L('M0,-20L11,-34', C.red, 4)],
  ['mask', at(0, 0, face({ hair: 'brown', mouth: 'flat', extra: P('M-46,24Q0,8 46,24L40,56Q0,82 -40,56Z', '#a9daee', C.seaD, 2.4) + L('M-46,26L-56,14M46,26L56,14M-40,56L-54,30M40,56L54,30', C.white, 3) + L('M-36,34Q0,24 36,34M-34,46Q0,42 34,46', C.seaD, 1.8) }), 0.62)],
  ['drops', P('M-18,-8H18V42H-18Z', C.white, C.steelD, 2.2) + R(-18, 6, 36, 22, 0, C.leaf) + P('M-14,-8Q-14,-20 -6,-22H6Q14,-20 14,-8Z', C.leaf, C.leafD, 2) + P('M-4,-22L-2,-38H2L4,-22Z', C.white, C.steelD, 1.8) + P('M36,-26Q24,-8 36,-2Q48,-8 36,-26Z', '#7cc7ea', C.skyD, 2) + P('M44,12Q34,28 44,34Q54,28 44,12Z', '#7cc7ea', C.skyD, 2)],
], { cols: 4 });

export default [
  {
    id: 'herramientas', group: 'casa', title: 'Las herramientas | Tools | Les outils | Werkzeuge | Gereedschap', thumb: [0, 0, 400, 260],
    drawings: [{ ...tools, words: `
hammer|el martillo|hammer|le marteau|der Hammer|de hamer
Dame el martillo.|Give me the hammer.|Donne-moi le marteau.|Gib mir den Hammer.|Geef me de hamer.
nail|el clavo|nail|le clou|der Nagel|de spijker
El clavo está torcido.|The nail is bent.|Le clou est tordu.|Der Nagel ist krumm.|De spijker is krom.
screwdriver|el destornillador|screwdriver|le tournevis|der Schraubenzieher|de schroevendraaier
Aprieta el tornillo con el destornillador.|Tighten it with the screwdriver.|Serre la vis avec le tournevis.|Zieh die Schraube mit dem Schraubenzieher fest.|Draai de schroef vast met de schroevendraaier.
screw|el tornillo|screw|la vis|die Schraube|de schroef
Falta un tornillo.|There is a screw missing.|Il manque une vis.|Es fehlt eine Schraube.|Er ontbreekt een schroef.
saw|la sierra|saw|la scie|die Säge|de zaag
La sierra corta la madera.|The saw cuts the wood.|La scie coupe le bois.|Die Säge schneidet das Holz.|De zaag gaat door het hout.
pliers|los alicates|pliers|la pince|die Zange|de tang
Corta el cable con los alicates.|Cut the wire with the pliers.|Coupe le fil avec la pince.|Schneide den Draht mit der Zange durch.|Knip de draad door met de tang.
spanner|la llave inglesa|spanner|la clé|der Schraubenschlüssel|de moersleutel
Necesito una llave inglesa.|I need a spanner.|J'ai besoin d'une clé.|Ich brauche einen Schraubenschlüssel.|Ik heb een moersleutel nodig.
drill|el taladro|drill|la perceuse|die Bohrmaschine|de boormachine
El taladro hace mucho ruido.|The drill is very noisy.|La perceuse fait beaucoup de bruit.|Die Bohrmaschine ist sehr laut.|De boormachine maakt veel lawaai.
ladder|la escalera|ladder|l'échelle|die Leiter|de ladder
Sujeta bien la escalera.|Hold the ladder tight.|Tiens bien l'échelle.|Halt die Leiter gut fest.|Houd de ladder goed vast.
toolbox|la caja de herramientas|toolbox|la boîte à outils|der Werkzeugkasten|de gereedschapskist
Guárdalo en la caja de herramientas.|Put it in the toolbox.|Range-le dans la boîte à outils.|Leg es in den Werkzeugkasten.|Leg het in de gereedschapskist.
brush|la brocha|paintbrush|le pinceau|der Pinsel|de kwast
Limpia la brocha con agua.|Clean the paintbrush with water.|Nettoie le pinceau à l'eau.|Mach den Pinsel mit Wasser sauber.|Maak de kwast schoon met water.
roller|el rodillo|paint roller|le rouleau|die Farbrolle|de verfroller
Con el rodillo se pinta más rápido.|You paint faster with a paint roller.|On peint plus vite avec le rouleau.|Mit der Farbrolle malt man schneller.|Met de verfroller verf je sneller.
tape|la cinta métrica|tape measure|le mètre ruban|das Maßband|het meetlint
Mide la mesa con la cinta métrica.|Measure the table with the tape measure.|Mesure la table avec le mètre ruban.|Miss den Tisch mit dem Maßband.|Meet de tafel met het meetlint.
axe|el hacha|axe|la hache|die Axt|de bijl
El hacha es peligrosa.|The axe is dangerous.|La hache est dangereuse.|Die Axt ist gefährlich.|De bijl is gevaarlijk.
glue|el pegamento|glue|la colle|der Klebstoff|de lijm
El pegamento ya está seco.|The glue is dry now.|La colle est sèche.|Der Klebstoff ist schon trocken.|De lijm is al droog.
nut|la tuerca|nut|l'écrou|die Mutter|de moer
La tuerca no entra.|The nut doesn't fit.|L'écrou ne rentre pas.|Die Mutter passt nicht.|De moer past niet.` }],
  },
  {
    id: 'medico', group: 'yo', title: 'En el médico | At the doctor\'s | Chez le médecin | Beim Arzt | Bij de dokter', thumb: [0, 0, 400, 260],
    drawings: [{ ...clinic, words: `
firstaid|el botiquín|first-aid kit|la trousse de secours|der Verbandskasten|de verbanddoos
El botiquín está en el baño.|The first-aid kit is in the bathroom.|La trousse de secours est dans la salle de bains.|Der Verbandskasten ist im Bad.|De verbanddoos ligt in de badkamer.
plaster|la tirita|plaster|le pansement|das Pflaster|de pleister
Ponme una tirita.|Put a plaster on me.|Mets-moi un pansement.|Kleb mir ein Pflaster auf.|Doe er een pleister op.
bandage|la venda|bandage|le bandage|der Verband|het verband
Lleva una venda en el brazo.|She has a bandage on her arm.|Elle a un bandage au bras.|Sie trägt einen Verband am Arm.|Ze heeft een verband om haar arm.
thermometer|el termómetro|thermometer|le thermomètre|das Thermometer|de thermometer
El termómetro marca 38 grados.|The thermometer says 38 degrees.|Le thermomètre indique 38 degrés.|Das Thermometer zeigt 38 Grad.|De thermometer geeft 38 graden aan.
stethoscope|el estetoscopio|stethoscope|le stéthoscope|das Stethoskop|de stethoscoop
El estetoscopio está frío.|The stethoscope is cold.|Le stéthoscope est froid.|Das Stethoskop ist kalt.|De stethoscoop is koud.
syringe|la jeringuilla|syringe|la seringue|die Spritze|de spuit
La enfermera prepara la jeringuilla.|The nurse prepares the syringe.|L'infirmière prépare la seringue.|Die Krankenschwester bereitet die Spritze vor.|De verpleegster maakt de spuit klaar.
pills|las pastillas|pills|les comprimés|die Tabletten|de pillen
Toma las pastillas con agua.|Take the pills with water.|Prends les comprimés avec de l'eau.|Nimm die Tabletten mit Wasser.|Neem de pillen in met water.
syrup|el jarabe|cough syrup|le sirop|der Hustensaft|de hoestdrank
El jarabe sabe a fresa.|The cough syrup tastes of strawberry.|Le sirop a un goût de fraise.|Der Hustensaft schmeckt nach Erdbeere.|De hoestdrank smaakt naar aardbei.
cream|la crema|cream|la crème|die Salbe|de zalf
Ponte crema en la herida.|Put some cream on the wound.|Mets de la crème sur la blessure.|Gib etwas Salbe auf die Wunde.|Smeer zalf op de wond.
crutches|las muletas|crutches|les béquilles|die Krücken|de krukken
Camina con muletas.|He walks on crutches.|Il marche avec des béquilles.|Er geht an Krücken.|Hij loopt met krukken.
wheelchair|la silla de ruedas|wheelchair|le fauteuil roulant|der Rollstuhl|de rolstoel
La silla de ruedas cabe en el ascensor.|The wheelchair fits in the lift.|Le fauteuil roulant entre dans l'ascenseur.|Der Rollstuhl passt in den Aufzug.|De rolstoel past in de lift.
stretcher|la camilla|stretcher|le brancard|die Trage|de brancard
Túmbate en la camilla.|Lie down on the stretcher.|Allonge-toi sur le brancard.|Leg dich auf die Trage.|Ga op de brancard liggen.
xray|la radiografía|X-ray|la radio|das Röntgenbild|de röntgenfoto
La radiografía está bien.|The X-ray is fine.|La radio est bonne.|Das Röntgenbild ist in Ordnung.|De röntgenfoto is goed.
scales|la báscula|scales|la balance|die Waage|de weegschaal
Súbete a la báscula.|Get on the scales.|Monte sur la balance.|Stell dich auf die Waage.|Ga op de weegschaal staan.
mask|la mascarilla|face mask|le masque|die Maske|het mondkapje
En el hospital llevo mascarilla.|I wear a face mask in the hospital.|À l'hôpital, je porte un masque.|Im Krankenhaus trage ich eine Maske.|In het ziekenhuis draag ik een mondkapje.
drops|las gotas|drops|les gouttes|die Tropfen|de druppels
Estas gotas son para los ojos.|These drops are for your eyes.|Ces gouttes sont pour les yeux.|Diese Tropfen sind für die Augen.|Deze druppels zijn voor je ogen.` }],
  },
];
