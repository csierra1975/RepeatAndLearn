import { C, E, L, P, R, at, flip, person, rod } from '../draw.mjs';
import { chick, cock, cow, donkey, duck, goat, hen, horse, pig, rabbit, sheep, turkey } from '../animals.mjs';
import { cloud, dog, fence, sun, tree, wheel } from '../things.mjs';

function farm() {
  let s = R(0, 0, 800, 300, 0, '#cfe9f6') + at(720, 60, sun(), 0.8) + at(420, 60, cloud(), 0.8) + at(560, 40, cloud(), 0.55);
  s += P('M0,230Q160,170 340,214T800,190V320H0Z', '#a9d68f', C.leafD, 1.6) + R(0, 262, 800, 338, 0, C.leafL) + L('M0,262H800', C.leafD, 1.6);
  s += P('M430,232L470,214H800V262H430Z', '#f1d27a', C.sunD, 1.4) + L('M452,226L444,262M500,216L490,262M550,216L540,262M600,216L592,262M650,216L642,262M700,216L692,262M750,216L744,262', C.sunD, 1.3);
  // Barn and silo
  s += R(232, 92, 60, 172, 4, C.steel, C.steelD, 2) + P('M228,94Q262,46 296,94Z', C.steelM, C.steelD, 2) + L('M232,130H292M232,170H292M232,210H292', C.steelD, 1.4);
  s += P('M36,264V142L70,96L134,62L198,96L232,142V264Z', C.red, C.redD, 2.4) + L('M24,150L66,90L134,52L202,90L244,150', '#5b2a18', 13) + L('M24,150L66,90L134,52L202,90L244,150', '#8a4a2f', 8) + R(92, 176, 84, 88, 2, '#b53a33', C.white, 4) + L('M92,176L176,264M176,176L92,264M134,176V264', C.white, 4) + R(114, 104, 40, 34, 2, '#5b1f1d', C.white, 4);
  // Tractor
  s += at(664, 262, L('M-26,-50V-88', C.steelD, 7) + P('M-56,-52H4V-22H-56Z', C.green, C.greenD, 2) + P('M-4,-92H46L52,-52V-18H-4Z', C.green, C.greenD, 2) + P('M4,-84H38L43,-54H4Z', C.sky, C.greenD, 1.6) + R(-10, -98, 62, 8, 3, C.greenD) + at(30, -26, wheel(30)) + at(-42, -14, wheel(17)) + E(-52, -40, 4, 4, '#ffe08a', C.greenD));
  // Pond
  s += E(650, 500, 146, 52, C.sky, C.skyD, 2.4) + L('M560,500q10,-6 20,0t20,0M690,526q10,-6 20,0t20,0M610,470q10,-6 20,0', C.white, 3) + at(620, 510, duck(), 0.95) + at(720, 490, duck(), 0.8);
  s += at(20, 330, fence(12), 1) + at(772, 330, tree(), 1);
  // The animals
  s += at(330, 366, cow(), 1.05) + at(500, 366, horse(), 0.92) + at(664, 372, donkey(), 0.85) + at(98, 440, pig(), 1) + at(228, 446, sheep(), 0.95) + at(410, 462, goat(), 0.86);
  s += at(52, 576, cock(), 0.9) + at(150, 580, hen(), 0.95) + [212, 246, 276].map((x, i) => at(x, 584 - (i % 2) * 8, chick(), 0.8)).join('') + at(512, 580, rabbit(), 0.82) + at(414, 582, turkey(), 0.82);
  s += at(322, 584, person({ skin: 0, hair: 'grey', cut: 'short', shirt: C.red, shirtD: C.redD, trousers: C.blue, trousersD: C.blueD, arms: 'down' }) + E(0, -212, 36, 7, '#f1d27a', C.sunD) + P('M-20,-212Q-18,-236 0,-236Q18,-236 20,-212Z', '#f1d27a', C.sunD) + L('M-13,-146V-88M13,-146V-88', C.blueD, 5), 0.68);
  return s;
}

export default [{
  id: 'granja', group: 'naturaleza', title: 'La granja | The farm | La ferme | Der Bauernhof | De boerderij', thumb: [20, 230, 430, 280],
  drawings: [{ draw: farm, words: `
barn|el granero|barn|la grange|die Scheune|de schuur|134,156
La paja está en el granero.|The straw is in the barn.|La paille est dans la grange.|Das Stroh ist in der Scheune.|Het stro ligt in de schuur.
tractor|el tractor|tractor|le tracteur|der Traktor|de tractor|676,146
El granjero conduce el tractor.|The farmer drives the tractor.|Le fermier conduit le tracteur.|Der Bauer fährt den Traktor.|De boer rijdt op de tractor.
field|el campo de trigo|wheat field|le champ de blé|das Weizenfeld|het korenveld|510,238
El campo de trigo es dorado.|The wheat field is golden.|Le champ de blé est doré.|Das Weizenfeld ist golden.|Het korenveld is goudgeel.
fence|la valla|fence|la clôture|der Zaun|het hek|54,310
La vaca no salta la valla.|The cow doesn't jump the fence.|La vache ne saute pas la clôture.|Die Kuh springt nicht über den Zaun.|De koe springt niet over het hek.
cow|la vaca|cow|la vache|die Kuh|de koe|346,316
La vaca da leche.|The cow gives milk.|La vache donne du lait.|Die Kuh gibt Milch.|De koe geeft melk.
horse|el caballo|horse|le cheval|das Pferd|het paard|512,306
El caballo corre mucho.|The horse runs fast.|Le cheval court vite.|Das Pferd läuft schnell.|Het paard rent hard.
donkey|el burro|donkey|l'âne|der Esel|de ezel|678,324
El burro lleva la carga.|The donkey carries the load.|L'âne porte la charge.|Der Esel trägt die Last.|De ezel draagt de last.
pig|el cerdo|pig|le cochon|das Schwein|het varken|116,400
El cerdo se revuelca en el barro.|The pig rolls in the mud.|Le cochon se roule dans la boue.|Das Schwein wälzt sich im Schlamm.|Het varken rolt in de modder.
sheep|la oveja|sheep|le mouton|das Schaf|het schaap|242,400
La oveja tiene mucha lana.|The sheep has a lot of wool.|Le mouton a beaucoup de laine.|Das Schaf hat viel Wolle.|Het schaap heeft veel wol.
goat|la cabra|goat|la chèvre|die Ziege|de geit|424,420
La cabra come hierba.|The goat eats grass.|La chèvre mange de l'herbe.|Die Ziege frisst Gras.|De geit eet gras.
cock|el gallo|cockerel|le coq|der Hahn|de haan|50,480
El gallo canta por la mañana.|The cockerel crows in the morning.|Le coq chante le matin.|Der Hahn kräht am Morgen.|De haan kraait 's ochtends.
hen|la gallina|hen|la poule|die Henne|de kip|146,494
La gallina pone huevos.|The hen lays eggs.|La poule pond des œufs.|Die Henne legt Eier.|De kip legt eieren.
chicks|los pollitos|chicks|les poussins|die Küken|de kuikens|238,536
Los pollitos siguen a su madre.|The chicks follow their mother.|Les poussins suivent leur mère.|Die Küken folgen ihrer Mutter.|De kuikens lopen achter hun moeder aan.
farmer|el granjero|farmer|le fermier|der Bauer|de boer|330,562
El granjero se levanta temprano.|The farmer gets up early.|Le fermier se lève tôt.|Der Bauer steht früh auf.|De boer staat vroeg op.
turkey|el pavo|turkey|la dinde|der Truthahn|de kalkoen|430,508
El pavo abre la cola.|The turkey opens its tail.|La dinde ouvre sa queue.|Der Truthahn spreizt den Schwanz.|De kalkoen spreidt zijn staart.
rabbit|el conejo|rabbit|le lapin|das Kaninchen|het konijn|522,560
El conejo tiene orejas largas.|The rabbit has long ears.|Le lapin a de longues oreilles.|Das Kaninchen hat lange Ohren.|Het konijn heeft lange oren.
duck|el pato|duck|le canard|die Ente|de eend|628,488
El pato nada en el estanque.|The duck swims in the pond.|Le canard nage dans la mare.|Die Ente schwimmt im Teich.|De eend zwemt in de vijver.
pond|el estanque|pond|la mare|der Teich|de vijver|690,538
El agua del estanque está fría.|The water in the pond is cold.|L'eau de la mare est froide.|Das Wasser im Teich ist kalt.|Het water in de vijver is koud.` }],
}];
