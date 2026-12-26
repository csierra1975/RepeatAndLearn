import { C, E, L, M, P, R, at, blob, flip, grid, rod, uni } from '../draw.mjs';
import { bear, croc, elephant, fox, giraffe, hippo, kangaroo, lion, monkey, panda, rabbit, snake, tiger, wolf, zebra } from '../animals.mjs';
import { cat, dog, flower } from '../things.mjs';

const eye = (x, y, r = 3) => E(x, y, r, r * 1.2, '#2b2420') + E(x - r * 0.3, y - r * 0.4, r * 0.34, r * 0.34, C.white);
const gorilla = () => { const f = '#4d4f57', s = '#22242a', k = '#9a8f8a'; return uni([blob([[0, -74], [34, -64], [40, -30], [24, -4], [-24, -4], [-40, -30], [-34, -64]]), blob([[-28, -66], [-48, -40], [-52, -8], [-38, -2], [-32, -26], [-18, -50]]), blob([[28, -66], [48, -40], [52, -8], [38, -2], [32, -26], [18, -50]])], f, s, 2) + P('M-20,-54Q0,-44 20,-54Q18,-34 0,-32Q-18,-34 -20,-54Z', '#6d6f78', s, 1.4) + P(blob([[0, -116], [20, -106], [26, -82], [14, -62], [-14, -62], [-26, -82], [-20, -106]]), f, s, 2) + P('M-18,-90Q0,-98 18,-90Q20,-68 0,-64Q-20,-68 -18,-90Z', k, s, 1.6) + eye(-8, -86) + eye(8, -86) + L('M-4,-77q2,-3 3,0M1,-77q2,-3 3,0M-8,-70q8,4 16,0', s, 1.8) + M(P('M8,0Q10,-10 24,-8Q32,-6 30,0Z', k, s, 1.6)); };
const deer = () => { const f = '#c48a55', s = '#6b4226'; return L('M-44,-122Q-60,-140 -52,-160M-52,-138L-68,-146M-36,-122Q-26,-140 -34,-160M-30,-140L-16,-148', '#8a6a4a', 5) + uni([blob([[-28, -74], [10, -70], [44, -76], [52, -58], [42, -42], [0, -40], [-28, -42]]), 'M-26,-44H-18V0H-26ZM-14,-44H-6V0H-14ZM28,-46H36V0H28ZM40,-50H48V0H40Z', 'M-18,-72L-34,-120L-50,-120L-64,-100Q-66,-92 -56,-92L-44,-96L-34,-48Z'], f, s, 2) + P('M50,-76Q62,-80 58,-64Z', C.white, s, 1.6) + P('M-34,-116L-16,-124L-26,-108Z', f, s, 1.6) + eye(-48, -108, 2.6) + E(-63, -97, 3, 2.6, C.dark) + [[10, -62], [24, -66], [36, -60], [16, -52], [30, -52]].map(([x, y]) => E(x, y, 2.4, 2.4, C.white)).join(''); };
const wild = grid([
  ['lion', at(8, 46, lion(), 0.88)], ['tiger', at(4, 46, tiger(), 0.88)], ['elephant', at(16, 46, elephant(), 0.82)], ['giraffe', at(6, 48, giraffe(), 0.56)],
  ['zebra', at(8, 46, zebra(), 0.82)], ['monkey', at(-4, 46, monkey(), 0.9)], ['bear', at(4, 46, bear(), 0.94)], ['wolf', at(8, 46, wolf(), 0.88)],
  ['fox', at(8, 44, fox(), 0.86)], ['crocodile', at(-4, 34, croc(), 0.76)], ['hippo', at(12, 46, hippo(), 1.02)], ['snake', at(0, 40, snake(), 1.2)],
  ['kangaroo', at(-6, 46, kangaroo(), 0.78)], ['panda', at(0, 46, panda(), 0.86)], ['gorilla', at(0, 46, gorilla(), 0.86)], ['deer', at(4, 46, deer(), 0.66)],
], { cols: 4 });

const hamster = () => { const f = '#e0a05a', s = '#7a4a1a'; return M(E(20, -56, 9, 9, f, s, 2) + E(20, -56, 4, 4, C.pink)) + P(blob([[0, -64], [26, -54], [34, -26], [24, 0], [-24, 0], [-34, -26], [-26, -54]]), f, s, 2) + E(0, -16, 19, 17, C.white) + M(E(17, -34, 11, 9, C.white)) + eye(-13, -44, 3.6) + eye(13, -44, 3.6) + E(0, -37, 3, 2.4, '#b0675c') + L('M0,-35q-3,4 -6,1M0,-35q3,4 6,1M-22,-36h-12M22,-36h12', s, 1.5) + R(-4, -31, 8, 5, 1, C.white, s, 1) + E(0, -18, 7, 5, C.sun, C.sunD, 1.4) + M(P('M14,-24Q4,-24 4,-16Q12,-12 16,-18Z', f, s, 1.6) + E(14, 0, 9, 4, C.pink, s, 1.4)); };
const fish = () => { const f = C.orange, s = C.orangeD; return P('M26,0Q48,-26 56,-20Q48,0 56,20Q48,26 26,0Z', '#ffb46b', s, 2) + P('M-10,-20Q6,-38 22,-16Z', '#ffb46b', s, 1.8) + P('M-44,0Q-20,-32 14,-18L30,0L14,18Q-20,32 -44,0Z', f, s, 2) + L('M-14,-18Q-6,0 -14,18M4,-10q6,4 0,8M4,4q6,4 0,8', s, 1.8) + eye(-28, -5, 3.6); };
const bird = (f, s, w) => L('M-4,0V-12M6,0V-12', C.orangeD, 3) + P('M22,-24L56,-4L46,6L14,-12Z', w, s, 1.8) + P(blob([[-22, -68], [-4, -60], [10, -42], [26, -22], [8, -10], [-14, -14], [-28, -36], [-36, -56]]), f, s, 2) + P('M-6,-46Q14,-40 26,-18Q6,-16 -6,-26Z', w, s, 1.8);
const parrot = () => bird(C.leaf, C.leafD, C.red) + P('M-36,-62Q-48,-60 -44,-46Q-38,-50 -32,-50Z', C.ink, C.dark) + E(-24, -56, 7, 7, C.white, C.leafD, 1.3) + eye(-25, -56, 2.8) + L('M-60,0H60', C.woodD, 8) + L('M-60,0H60', C.wood, 4.6);
const canary = () => bird(C.sun, C.sunD, '#f5b13d') + P('M-35,-58L-46,-53L-33,-50Z', C.orange, C.orangeD) + eye(-25, -57, 2.8);
const turtle = () => { const f = '#a7c98a', s = '#3f6b2f'; return uni(['M-46,-28Q-76,-46 -78,-26Q-76,-14 -44,-14Z', 'M-34,0V-18H-16V0ZM16,0V-18H34V0Z', 'M42,-14L58,-6L42,-6Z'], f, s, 2) + P('M-50,-16Q-46,-62 0,-62Q46,-62 50,-16Z', '#7a9a4a', s, 2.2) + P('M-14,-54H14L22,-34L12,-18H-12L-22,-34Z', '#9dbb5f', s, 1.6) + L('M-14,-54L-22,-58M14,-54L22,-58M22,-34L46,-32M-22,-34L-46,-32', s, 1.6) + R(-52, -20, 104, 8, 4, '#c9b56b', s, 1.8) + eye(-68, -30, 2.6) + L('M-76,-22h8', s, 1.4); };
const bowl = () => P('M-40,-30H40L30,0H-30Z', C.red, C.redD, 2) + [[-22, -34], [-8, -38], [8, -37], [22, -34], [0, -32]].map(([x, y]) => E(x, y, 8, 6, C.brown, C.brownD, 1.4)).join('') + at(0, -13, P('M-12,-4a5,5 0 1 1 5,3h14a5,5 0 1 1 5,3a5,5 0 1 1 -5,3h-14a5,5 0 1 1 -5,-3a5,5 0 0 1 0,-6Z', C.white, 'none', 0));
const cage = () => P('M-40,40V-14Q-40,-52 0,-52Q40,-52 40,-14V40Z', '#fffdf4', C.steelD, 3) + at(6, 26, canary(), 0.62) + L('M-26,40V-40M-13,40V-50M0,40V-52M13,40V-50M26,40V-40', C.steelD, 2) + R(-44, 34, 88, 12, 4, C.steelM, C.steelD, 2) + L('M0,-52v-6', C.steelD, 5);
const kennel = () => P('M-40,42V-10H40V42Z', C.wood, C.woodD, 2.2) + P('M-52,-6L0,-50L52,-6L42,2L0,-32L-42,2Z', C.red, C.redD, 2.2) + P('M-18,42V18Q-18,0 0,0Q18,0 18,42Z', C.brownD, C.dark, 2);
const lead = () => P('M-44,10Q-44,-14 -20,-14Q4,-14 4,10Q4,34 -20,34Q-44,34 -44,10ZM-34,10Q-34,24 -20,24Q-6,24 -6,10Q-6,-4 -20,-4Q-34,-4 -34,10Z', C.red, C.redD, 1.8, 'fill-rule="evenodd"') + L('M4,8Q30,20 24,-8Q18,-34 44,-40', C.redD, 7) + L('M4,8Q30,20 24,-8Q18,-34 44,-40', C.red, 4) + E(-20, 38, 6, 6, C.sun, C.sunD) + E(47, -40, 9, 8, 'none', C.red, 5);
const tank = () => R(-52, -34, 104, 74, 5, '#d9f0f8', C.steelD, 2.6) + R(-50, -22, 100, 60, 3, '#a9daee') + R(-50, 30, 100, 9, 2, '#f1d27a', C.sunD, 1) + at(-14, 0, fish(), 0.46) + at(24, 14, flip(fish()), 0.34) + L('M34,30Q28,16 36,8M40,30Q46,20 42,12', C.leafD, 4) + [[-40, -10], [-36, -17]].map(([x, y]) => E(x, y, 2.6, 2.6, C.white, C.skyD, 1)).join('');
const puppy = () => at(0, 0, dog('#f1ddb8', '#8a6a3a'), 0.66) + at(52, 0, E(0, -8, 9, 9, C.red, C.redD));
const kitten = () => at(0, 0, cat('#b9c0c6', '#4b555d'), 0.72) + at(-44, -9, E(0, 0, 11, 11, C.violet, C.violetD) + L('M-8,-6q8,4 14,12M-10,2q8,0 12,8M9,8q10,6 16,0', C.violetD, 1.6));
const paw = () => P(blob([[0, -6], [20, 6], [24, 28], [8, 34], [-8, 34], [-24, 28], [-20, 6]]), C.brown, C.brownD, 2) + [[-30, -6, -20], [-12, -26, -6], [12, -26, 6], [30, -6, 20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="14" transform="rotate(${r} ${x} ${y})" fill="${C.brown}" stroke="${C.brownD}" stroke-width="2"/>`).join('');
const feather = () => P('M34,-44Q-30,-40 -34,26Q-20,28 -6,20L-2,12L6,14Q38,-8 34,-44Z', C.sea, C.seaD, 2) + L('M26,-36Q-14,-6 -42,42M-6,-8l-16,4M6,-20l-14,2M0,-2l16,2M10,-14l14,0', C.seaD, 2.4);
const pets = grid([
  ['dog', at(2, 46, dog(), 1)], ['cat', at(0, 46, cat(), 1.05)], ['rabbit', at(0, 46, rabbit('#f3ede2', '#8a7a64'), 0.86)], ['hamster', at(0, 44, hamster(), 1.15)],
  ['fish', at(-6, 0, fish(), 1.15)], ['parrot', at(4, 42, parrot(), 1.1)], ['canary', at(2, 44, canary(), 1.05)], ['turtle', at(8, 40, turtle(), 1)],
  ['puppy', at(-4, 44, puppy(), 1.05)], ['kitten', at(6, 44, kitten(), 1.1)], ['cage', at(0, 0, cage(), 0.95)], ['tank', at(0, 0, tank())],
  ['kennel', at(0, 0, kennel(), 1)], ['lead', at(0, 0, lead(), 0.98)], ['paw', at(0, 0, paw(), 1)], ['feather', at(0, 0, feather(), 0.95)],
], { cols: 4 });

export default [
  {
    id: 'animales-salvajes', group: 'naturaleza', title: 'Animales salvajes | Wild animals | Les animaux sauvages | Wilde Tiere | Wilde dieren', thumb: [0, 0, 400, 260],
    drawings: [{ ...wild, words: `
lion|el león|lion|le lion|der Löwe|de leeuw
El león ruge muy fuerte.|The lion roars very loudly.|Le lion rugit très fort.|Der Löwe brüllt sehr laut.|De leeuw brult heel hard.
tiger|el tigre|tiger|le tigre|der Tiger|de tijger
El tigre tiene rayas negras.|The tiger has black stripes.|Le tigre a des rayures noires.|Der Tiger hat schwarze Streifen.|De tijger heeft zwarte strepen.
elephant|el elefante|elephant|l'éléphant|der Elefant|de olifant
El elefante bebe con la trompa.|The elephant drinks with its trunk.|L'éléphant boit avec sa trompe.|Der Elefant trinkt mit dem Rüssel.|De olifant drinkt met zijn slurf.
giraffe|la jirafa|giraffe|la girafe|die Giraffe|de giraf
La jirafa come hojas de los árboles.|The giraffe eats leaves from the trees.|La girafe mange les feuilles des arbres.|Die Giraffe frisst Blätter von den Bäumen.|De giraf eet bladeren van de bomen.
zebra|la cebra|zebra|le zèbre|das Zebra|de zebra
La cebra es blanca y negra.|The zebra is black and white.|Le zèbre est noir et blanc.|Das Zebra ist schwarz-weiß.|De zebra is zwart-wit.
monkey|el mono|monkey|le singe|der Affe|de aap
El mono salta de rama en rama.|The monkey jumps from branch to branch.|Le singe saute de branche en branche.|Der Affe springt von Ast zu Ast.|De aap springt van tak naar tak.
bear|el oso|bear|l'ours|der Bär|de beer
El oso duerme todo el invierno.|The bear sleeps all winter.|L'ours dort tout l'hiver.|Der Bär schläft den ganzen Winter.|De beer slaapt de hele winter.
wolf|el lobo|wolf|le loup|der Wolf|de wolf
El lobo vive en manada.|The wolf lives in a pack.|Le loup vit en meute.|Der Wolf lebt im Rudel.|De wolf leeft in een roedel.
fox|el zorro|fox|le renard|der Fuchs|de vos
El zorro es muy astuto.|The fox is very clever.|Le renard est très rusé.|Der Fuchs ist sehr schlau.|De vos is heel slim.
crocodile|el cocodrilo|crocodile|le crocodile|das Krokodil|de krokodil
El cocodrilo tiene muchos dientes.|The crocodile has a lot of teeth.|Le crocodile a beaucoup de dents.|Das Krokodil hat viele Zähne.|De krokodil heeft veel tanden.
hippo|el hipopótamo|hippo|l'hippopotame|das Nilpferd|het nijlpaard
El hipopótamo pasa el día en el agua.|The hippo spends the day in the water.|L'hippopotame passe la journée dans l'eau.|Das Nilpferd verbringt den Tag im Wasser.|Het nijlpaard ligt de hele dag in het water.
snake|la serpiente|snake|le serpent|die Schlange|de slang
La serpiente no tiene patas.|The snake has no legs.|Le serpent n'a pas de pattes.|Die Schlange hat keine Beine.|De slang heeft geen poten.
kangaroo|el canguro|kangaroo|le kangourou|das Känguru|de kangoeroe
El canguro lleva a su cría en la bolsa.|The kangaroo carries its baby in its pouch.|Le kangourou porte son petit dans sa poche.|Das Känguru trägt sein Junges im Beutel.|De kangoeroe draagt haar jong in de buidel.
panda|el oso panda|panda|le panda|der Panda|de panda
El oso panda come bambú.|The panda eats bamboo.|Le panda mange du bambou.|Der Panda frisst Bambus.|De panda eet bamboe.
gorilla|el gorila|gorilla|le gorille|der Gorilla|de gorilla
El gorila es muy fuerte.|The gorilla is very strong.|Le gorille est très fort.|Der Gorilla ist sehr stark.|De gorilla is heel sterk.
deer|el ciervo|deer|le cerf|der Hirsch|het hert
El ciervo vive en el bosque.|The deer lives in the forest.|Le cerf vit dans la forêt.|Der Hirsch lebt im Wald.|Het hert leeft in het bos.` }],
  },
  {
    id: 'mascotas', group: 'naturaleza', title: 'Las mascotas | Pets | Les animaux de compagnie | Haustiere | Huisdieren', thumb: [0, 0, 400, 260],
    drawings: [{ ...pets, words: `
dog|el perro|dog|le chien|der Hund|de hond
Saco al perro a pasear.|I take the dog for a walk.|Je promène le chien.|Ich gehe mit dem Hund spazieren.|Ik ga met de hond wandelen.
cat|el gato|cat|le chat|die Katze|de kat
El gato persigue una pelota.|The cat is chasing a ball.|Le chat court après une balle.|Die Katze jagt einem Ball nach.|De kat rent achter een bal aan.
rabbit|el conejo|rabbit|le lapin|das Kaninchen|het konijn
El conejo come zanahorias.|The rabbit eats carrots.|Le lapin mange des carottes.|Das Kaninchen frisst Karotten.|Het konijn eet wortels.
hamster|el hámster|hamster|le hamster|der Hamster|de hamster
El hámster corre en su rueda.|The hamster runs in its wheel.|Le hamster court dans sa roue.|Der Hamster läuft in seinem Rad.|De hamster rent in zijn rad.
fish|el pez|fish|le poisson|der Fisch|de vis
El pez nada en círculos.|The fish swims in circles.|Le poisson nage en rond.|Der Fisch schwimmt im Kreis.|De vis zwemt rondjes.
parrot|el loro|parrot|le perroquet|der Papagei|de papegaai
Mi loro sabe hablar.|My parrot can talk.|Mon perroquet sait parler.|Mein Papagei kann sprechen.|Mijn papegaai kan praten.
canary|el canario|canary|le canari|der Kanarienvogel|de kanarie
El canario canta todas las mañanas.|The canary sings every morning.|Le canari chante tous les matins.|Der Kanarienvogel singt jeden Morgen.|De kanarie zingt elke ochtend.
turtle|la tortuga|tortoise|la tortue|die Schildkröte|de schildpad
La tortuga camina despacio.|The tortoise walks slowly.|La tortue marche lentement.|Die Schildkröte läuft langsam.|De schildpad loopt langzaam.
puppy|el cachorro|puppy|le chiot|der Welpe|de puppy
El cachorro quiere jugar.|The puppy wants to play.|Le chiot veut jouer.|Der Welpe will spielen.|De puppy wil spelen.
kitten|el gatito|kitten|le chaton|das Kätzchen|het katje
El gatito juega con un ovillo.|The kitten is playing with a ball of wool.|Le chaton joue avec une pelote de laine.|Das Kätzchen spielt mit einem Wollknäuel.|Het katje speelt met een bolletje wol.
cage|la jaula|cage|la cage|der Käfig|de kooi
Limpio la jaula del canario.|I clean the canary's cage.|Je nettoie la cage du canari.|Ich putze den Käfig des Kanarienvogels.|Ik maak de kooi van de kanarie schoon.
tank|la pecera|fish tank|l'aquarium|das Aquarium|het aquarium
Hay dos peces en la pecera.|There are two fish in the fish tank.|Il y a deux poissons dans l'aquarium.|Im Aquarium sind zwei Fische.|Er zitten twee vissen in het aquarium.
kennel|la caseta|kennel|la niche|die Hundehütte|het hondenhok
El perro duerme en su caseta.|The dog sleeps in its kennel.|Le chien dort dans sa niche.|Der Hund schläft in seiner Hundehütte.|De hond slaapt in zijn hondenhok.
lead|la correa|lead|la laisse|die Leine|de riem
Ponle la correa al perro.|Put the dog on its lead.|Mets la laisse au chien.|Nimm den Hund an die Leine.|Doe de hond aan de riem.
paw|la pata|paw|la patte|die Pfote|de poot
El perro me da la pata.|The dog gives me its paw.|Le chien me donne la patte.|Der Hund gibt mir die Pfote.|De hond geeft me een poot.
feather|la pluma|feather|la plume|die Feder|de veer
He encontrado una pluma azul.|I found a blue feather.|J'ai trouvé une plume bleue.|Ich habe eine blaue Feder gefunden.|Ik heb een blauwe veer gevonden.` }],
  },
];
