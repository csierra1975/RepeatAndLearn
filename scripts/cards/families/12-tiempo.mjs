import { C, E, L, M, P, R, at, face, grid, person, uni } from '../draw.mjs';
import { ball, bush, cloud, flower, moon, pine, star, sun, tree } from '../things.mjs';

const drops = (n = 4, c = '#1f8fd0') => [...Array(n).keys()].map((i) => L(`M${-30 + i * (60 / (n - 1))},24l-6,16`, c, 5)).join('');
const flake = (r = 12, c = '#5aa9d6') => L([0, 60, 120].map((a) => { const x = Math.cos(a * Math.PI / 180) * r, y = Math.sin(a * Math.PI / 180) * r; return `M${-x},${-y}L${x},${y}`; }).join(''), c, 3);
const bolt = () => P('M4,8L-14,34H-2L-10,56L16,26H3L12,8Z', C.sun, C.sunD, 1.8);
const thermometer = (level, f, s) => R(-9, -44, 18, 70, 9, C.white, C.steelD, 2) + E(0, 32, 16, 16, f, s, 2) + R(-4, 26 - level, 8, level + 6, 4, f) + L('M12,-32h8M12,-18h8M12,-4h8M12,10h8', C.steelD, 2);
const season = (ground, leaves, leavesD, extra) => R(-62, -46, 124, 92, 14, '#cfe9f6', C.skyD, 1.6) + P('M-61,24Q-10,8 61,22V32Q61,46 47,46H-47Q-61,46 -61,32Z', ground, 'none') + at(-14, 34, tree(leaves, leavesD), 0.62) + extra;
const weather = grid([
  ['sun', at(0, 0, sun(), 0.86)],
  ['cloud', at(4, 6, cloud(), 1.05)],
  ['rain', at(4, -10, cloud('#dfe7ea'), 0.95) + drops()],
  ['storm', at(4, -14, cloud('#8f9aa3', '#4b555d'), 0.95) + bolt() + L('M-28,20l-6,16M34,20l-6,16', '#1f8fd0', 5)],
  ['lightning', at(0, -44, bolt(), 1.5)],
  ['snow', at(4, -12, cloud(), 0.95) + at(-26, 30, flake(9)) + at(2, 36, flake(9)) + at(30, 30, flake(9))],
  ['wind', L('M-48,-14H16Q36,-14 34,-30Q28,-42 14,-34M-40,4H40Q58,4 54,20Q46,32 34,22M-50,22H4Q20,22 16,36Q8,44 0,36', '#5a8fae', 6)],
  ['fog', at(4, -20, cloud('#e3eae7', '#8f9f9a'), 0.8) + L('M-48,10H40M-36,24H50M-46,38H30', '#9fb0aa', 6)],
  ['rainbow', [[50, C.red], [41, C.orange], [32, C.sun], [23, C.leaf], [14, C.blue]].map(([r, c]) => L(`M${-r},28A${r},${r} 0 0 1 ${r},28`, c, 9.6, 'style="stroke-linecap:butt"')).join('') + at(-40, 32, cloud(), 0.42) + at(38, 32, cloud(), 0.42)],
  ['hot', at(-20, 0, thermometer(56, C.red, C.redD)) + at(28, -6, sun(), 0.5)],
  ['cold', at(-20, 0, thermometer(12, C.blue, C.blueD)) + at(28, -14, flake(18)) + at(30, 26, flake(9))],
  ['moon', R(-56, -46, 112, 90, 14, '#23305e', '#141c3a', 2) + at(-6, 0, moon(), 0.95) + at(30, -22, star(), 0.7) + at(34, 18, star(), 0.5)],
  ['spring', season(C.leafL, '#f7b8c4', '#b0567a', [16, 32, 48].map((x, i) => at(x, 42, flower([C.red, C.sun, C.violet][i], [C.redD, C.sunD, C.violetD][i]), 0.62)).join(''))],
  ['summer', season('#f1d27a', C.leaf, C.leafD, at(34, -20, sun(), 0.42) + at(30, 30, ball(), 0.5))],
  ['autumn', season('#d9b07a', C.orange, C.orangeD, [[16, 36], [28, 28], [42, 38], [50, 26], [32, 4], [46, -10]].map(([x, y], i) => P(`M${x - 6},${y}Q${x},${y - 7} ${x + 6},${y}Q${x},${y + 5} ${x - 6},${y}Z`, i % 2 ? C.red : C.sun, C.orangeD, 1.2)).join(''))],
  ['winter', R(-62, -46, 124, 92, 14, '#cfe0ee', C.skyD, 1.6) + P('M-61,24Q-10,8 61,22V32Q61,46 47,46H-47Q-61,46 -61,32Z', C.white) + at(-26, 32, pine(), 0.5) + at(26, 34, E(0, -10, 16, 15, C.white, C.steelD, 1.8) + E(0, -34, 11, 11, C.white, C.steelD, 1.8) + P('M-1,-34L-14,-31L-1,-30Z', C.orange, C.orangeD, 1) + E(-4, -38, 1.6, 1.8, C.ink) + E(4, -38, 1.6, 1.8, C.ink) + R(-10, -48, 20, 5, 1, C.ink) + R(-6, -58, 12, 11, 1, C.ink) + L('M-9,-24H9', C.red, 5)) + [[-50, -28], [-4, -34], [44, -30], [8, -10], [52, 0]].map(([x, y]) => E(x, y, 2.6, 2.6, C.white)).join('')],
], { cols: 4 });

export default [{
  id: 'tiempo', group: 'naturaleza', title: 'El tiempo y las estaciones | Weather and seasons | Le temps et les saisons | Wetter und Jahreszeiten | Het weer en de seizoenen', thumb: [200, 0, 400, 260],
  drawings: [{ ...weather, words: `
sun|el sol|sun|le soleil|die Sonne|de zon
Hoy brilla el sol.|The sun is shining today.|Aujourd'hui, le soleil brille.|Heute scheint die Sonne.|Vandaag schijnt de zon.
cloud|la nube|cloud|le nuage|die Wolke|de wolk
Hay una nube en el cielo.|There is a cloud in the sky.|Il y a un nuage dans le ciel.|Am Himmel ist eine Wolke.|Er is een wolk aan de lucht.
rain|la lluvia|rain|la pluie|der Regen|de regen
Me gusta el sonido de la lluvia.|I like the sound of the rain.|J'aime le bruit de la pluie.|Ich mag das Geräusch des Regens.|Ik hou van het geluid van de regen.
storm|la tormenta|storm|l'orage|das Gewitter|het onweer
La tormenta asusta al perro.|The storm scares the dog.|L'orage fait peur au chien.|Das Gewitter macht dem Hund Angst.|De hond is bang voor het onweer.
lightning|el rayo|lightning|l'éclair|der Blitz|de bliksem
He visto un rayo.|I saw a flash of lightning.|J'ai vu un éclair.|Ich habe einen Blitz gesehen.|Ik heb de bliksem gezien.
snow|la nieve|snow|la neige|der Schnee|de sneeuw
La nieve es blanca.|Snow is white.|La neige est blanche.|Der Schnee ist weiß.|De sneeuw is wit.
wind|el viento|wind|le vent|der Wind|de wind
El viento sopla fuerte.|The wind is blowing hard.|Le vent souffle fort.|Der Wind weht stark.|De wind waait hard.
fog|la niebla|fog|le brouillard|der Nebel|de mist
Con la niebla no se ve nada.|You can't see anything in the fog.|On ne voit rien dans le brouillard.|Im Nebel sieht man nichts.|In de mist zie je niets.
rainbow|el arcoíris|rainbow|l'arc-en-ciel|der Regenbogen|de regenboog
Después de llover sale el arcoíris.|After the rain there is a rainbow.|Après la pluie, il y a un arc-en-ciel.|Nach dem Regen kommt der Regenbogen.|Na de regen komt de regenboog.
hot|el calor|heat|la chaleur|die Hitze|de hitte
No soporto el calor.|I can't stand the heat.|Je ne supporte pas la chaleur.|Ich halte die Hitze nicht aus.|Ik kan niet tegen de hitte.
cold|el frío|cold|le froid|die Kälte|de kou
Abrígate contra el frío.|Wrap up against the cold.|Couvre-toi contre le froid.|Zieh dich warm an gegen die Kälte.|Kleed je warm aan tegen de kou.
moon|la luna|moon|la lune|der Mond|de maan
La luna sale de noche.|The moon comes out at night.|La lune sort la nuit.|Der Mond kommt nachts heraus.|De maan komt 's nachts op.
spring|la primavera|spring|le printemps|der Frühling|de lente
En primavera hay flores.|There are flowers in spring.|Au printemps, il y a des fleurs.|Im Frühling gibt es Blumen.|In de lente zijn er bloemen.
summer|el verano|summer|l'été|der Sommer|de zomer
En verano vamos a la playa.|In summer we go to the beach.|En été, on va à la plage.|Im Sommer fahren wir an den Strand.|In de zomer gaan we naar het strand.
autumn|el otoño|autumn|l'automne|der Herbst|de herfst
En otoño caen las hojas.|In autumn the leaves fall.|En automne, les feuilles tombent.|Im Herbst fallen die Blätter.|In de herfst vallen de bladeren.
winter|el invierno|winter|l'hiver|der Winter|de winter
En invierno hacemos muñecos de nieve.|In winter we make snowmen.|En hiver, on fait des bonshommes de neige.|Im Winter bauen wir Schneemänner.|In de winter maken we sneeuwpoppen.` }],
}];
