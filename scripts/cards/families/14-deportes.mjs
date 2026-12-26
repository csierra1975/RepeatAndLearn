import { C, E, L, M, P, R, at, face, grid, person, rod, tube, uni } from '../draw.mjs';
import { ball, star, wheel } from '../things.mjs';

/** Someone moving: limbs as lines, from the joints given. */
const mover = ({ head = [0, -78], body = [[0, -62], [0, -30]], arms = [], legs = [], shirt = C.red, shirtD = C.redD, shorts = C.blue, shortsD = C.blueD, skin = 0, hair = '#6b4226', extra = '', back = '' }) => {
  const [k, kd] = [[C.skin, C.skinD], [C.skin2, C.skin2D], [C.skin3, C.skin3D]][skin], line = (p) => `M${p.map((q) => q.join(',')).join('L')}`;
  const all = (list, w, f, s) => list.map((p) => L(line(p), s, w + 3.4)).join('') + list.map((p) => L(line(p), f, w)).join('');
  return back + all(legs, 8, k, kd) + legs.map((p) => { const [x, y] = p[p.length - 1]; return E(x - 3, y + 2, 8, 5, C.ink); }).join('') + all(legs.map((p) => [p[0], [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]]), 13, shorts, shortsD) + all([body], 21, shirt, shirtD) + all(arms, 7, k, kd) + all(arms.map((p) => [p[0], [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]]), 9, shirt, shirtD) + E(...head, 13, 14, k, kd, 1.8) + P(`M${head[0] - 14},${head[1] - 1}Q${head[0] - 14},${head[1] - 18} ${head[0]},${head[1] - 17}Q${head[0] + 15},${head[1] - 16} ${head[0] + 13},${head[1] + 5}Q${head[0] + 6},${head[1] - 6} ${head[0] - 14},${head[1] - 1}Z`, hair, C.dark, 1.4) + E(head[0] - 7, head[1] + 2, 1.6, 2, C.ink) + extra;
};
const s8 = (x) => at(4, 48, x, 0.96);
const wave = (y, c = '#5aa9d6') => L(`M-58,${y}q8,-7 16,0t16,0t16,0t16,0t16,0t16,0t16,0`, c, 5);
const sports = grid([
  ['football', s8(mover({ legs: [[[2, -30], [12, -14], [22, 0]], [[-2, -30], [-18, -22], [-34, -10]]], arms: [[[-6, -58], [-20, -48], [-30, -58]], [[6, -58], [20, -48], [26, -36]]], extra: at(-48, -8, ball(11)) }))],
  ['basketball', s8(mover({ skin: 2, hair: '#1f1512', shirt: C.orange, shirtD: C.orangeD, head: [0, -82], legs: [[[-3, -30], [-10, -14], [-6, -2]], [[4, -30], [14, -16], [24, -8]]], arms: [[[-6, -60], [-18, -76], [-26, -88]], [[6, -60], [18, -50], [22, -38]]], extra: E(-32, -96, 12, 12, '#e8813a', '#7a3408', 1.8) + L('M-44,-96H-20M-32,-108V-84', '#7a3408', 1.5) }) + L('M-58,-100V-74', C.steelD, 4) + L('M-58,-80H-46', C.red, 4))],
  ['tennis', s8(mover({ shirt: C.white, shirtD: C.steelD, shorts: C.leaf, shortsD: C.leafD, legs: [[[-3, -30], [-14, -16], [-22, 0]], [[4, -30], [12, -14], [22, 0]]], arms: [[[-6, -58], [-20, -58], [-32, -66]], [[6, -58], [18, -46], [26, -52]]], back: L('M-32,-66L-40,-78', C.woodD, 5) + `<ellipse cx="-46" cy="-88" rx="11" ry="15" transform="rotate(-28 -46 -88)" fill="#fffdf4" stroke="${C.red}" stroke-width="3.6"/>`, extra: E(-56, -58, 5, 5, '#d6e84a', '#7f8f1a') }))],
  ['swimming', R(-60, -6, 120, 48, 10, C.sky) + at(6, 0, L('M-6,0L-26,-26L-46,-6', C.skinD, 12) + L('M-6,0L-26,-26L-46,-6', C.skin, 8.6) + L('M-4,4H44', C.red, 16) + E(-24, 2, 14, 13, C.skin, C.skinD, 1.8) + P('M-38,-2Q-36,-14 -22,-13Q-10,-10 -10,4Z', C.blue, C.blueD) + L('M-38,3h8', C.ink, 4)) + wave(16) + wave(30) + wave(6, C.white)],
  ['cycling', at(0, 24, [-32, 32].map((x) => E(x, 4, 20, 20, 'none', C.ink, 4) + E(x, 4, 3, 3, C.ink)).join('') + L('M-32,4L-18,-24H14L-2,4L-20,-24M32,4L14,-24M-2,4H32M-18,-24L-22,-34H-30M14,-24V-32M6,-32H22', C.red, 4)) + at(6, 16, mover({ head: [-14, -56], body: [[-2, -42], [10, -22]], legs: [[[10, -20], [-8, -8], [-4, 10]]], arms: [[[-4, -40], [-18, -28], [-28, -26]]], shirt: C.sun, shirtD: C.sunD, extra: P('M-30,-58Q-28,-76 -12,-74Q4,-72 2,-58Z', C.blue, C.blueD) }))],
  ['running', s8(mover({ skin: 1, hair: '#33292a', shirt: C.green, shirtD: C.greenD, body: [[-4, -62], [2, -32]], head: [-10, -80], legs: [[[0, -30], [-18, -20], [-22, -2]], [[4, -30], [18, -20], [34, -26]]], arms: [[[-6, -58], [-20, -46], [-30, -56]], [[0, -58], [16, -50], [14, -36]]] }) + L('M34,-62H50M38,-48H56M40,-8H56', C.steelM, 4))],
  ['skiing', P('M-60,20L60,46H-60Z', C.white, C.steelM, 1.6) + at(2, 34, L('M-44,-8L38,10', C.red, 5) + L('M-30,-42L-14,-2M4,-36L24,4', C.steelD, 3) + mover({ head: [-12, -70], body: [[-6, -54], [6, -28]], legs: [[[6, -26], [-10, -18], [-4, -2]], [[8, -26], [0, -14], [8, 0]]], arms: [[[-6, -50], [-18, -38], [-30, -42]], [[-2, -48], [8, -36], [4, -36]]], shirt: C.sea, shirtD: C.seaD, shorts: C.ink, shortsD: C.dark, extra: P('M-26,-72Q-24,-88 -10,-86Q4,-84 2,-72Z', C.orange, C.orangeD) + E(-8, -88, 4, 4, C.white, C.orangeD) }))],
  ['gymnastics', s8(mover({ hair: '#e8b94f', shirt: C.violet, shirtD: C.violetD, shorts: C.violet, shortsD: C.violetD, head: [0, -74], body: [[0, -58], [0, -30]], legs: [[[0, -28], [0, -14], [0, 0]], [[0, -30], [26, -42], [46, -56]]], arms: [[[-4, -54], [-22, -66], [-34, -80]], [[4, -54], [18, -70], [22, -86]]] }) + L('M-34,-82q-18,-10 -10,-20t-8,-14t6,-6', C.red, 4))],
  ['judo', s8(mover({ shirt: C.white, shirtD: C.steelD, shorts: C.white, shortsD: C.steelD, head: [2, -80], legs: [[[-4, -30], [-16, -16], [-22, 0]], [[6, -30], [16, -16], [24, 0]]], arms: [[[-4, -56], [-22, -54], [-38, -60]], [[4, -56], [16, -42], [4, -38]]], extra: L('M-12,-33H14', C.ink, 6) + L('M0,-32l-5,14M4,-32l6,12', C.ink, 4) }))],
  ['skating', R(-56, 36, 112, 8, 4, '#d6eef6', C.skyD, 1.4) + at(4, 34, mover({ hair: '#c8622d', shirt: C.red, shirtD: C.redD, shorts: C.red, shortsD: C.redD, head: [-14, -74], body: [[-8, -58], [2, -34]], legs: [[[0, -32], [-6, -18], [-4, -4]], [[4, -34], [24, -34], [46, -42]]], arms: [[[-10, -54], [-28, -52], [-46, -58]], [[-4, -54], [12, -62], [28, -72]]] }) + L('M-16,2H8M42,-32L54,-40', C.steelD, 3.6))],
  ['riding', at(6, 46, at(4, 0, horseSmall(), 1) + at(2, -34, mover({ head: [-8, -52], body: [[-4, -38], [4, -16]], legs: [[[4, -14], [-8, 2], [-2, 16]]], arms: [[[-6, -34], [-16, -22], [-28, -24]]], shirt: C.blue, shirtD: C.blueD, shorts: C.white, shortsD: C.steelD, extra: P('M-23,-54Q-22,-70 -8,-69Q6,-68 6,-54H-26Z', C.ink, C.dark) }), 0.86))],
  ['skateboarding', s8(L('M-40,-8Q-44,-14 -50,-16M40,-8Q46,-14 50,-16M-42,-8H42', C.sun, 7) + E(-24, 0, 6, 6, C.ink) + E(24, 0, 6, 6, C.ink) + at(0, -8, mover({ skin: 1, hair: '#33292a', shirt: C.orange, shirtD: C.orangeD, head: [-4, -68], body: [[0, -52], [4, -28]], legs: [[[2, -26], [-18, -18], [-18, -4]], [[6, -26], [18, -16], [16, -4]]], arms: [[[-4, -48], [-22, -44], [-36, -52]], [[4, -48], [20, -42], [32, -48]]] }), 0.95))],
  ['golf', s8(E(-46, 2, 5, 5, C.white, C.steelD) + L('M20,-88L-26,2', C.steelD, 3.4) + L('M-26,2h-9', C.ink, 6) + mover({ shirt: C.leaf, shirtD: C.leafD, shorts: '#d9b07a', shortsD: C.woodD, head: [0, -74], legs: [[[-3, -28], [-8, -14], [-8, 0]], [[4, -28], [12, -14], [14, 0]]], arms: [[[-4, -54], [-14, -40], [-6, -32]], [[6, -54], [6, -40], [-4, -32]]], extra: P('M-15,-76Q-14,-90 0,-90Q14,-88 13,-76H-24Z', C.white, C.steelD) }))],
  ['climbing', P('M60,46H6L-8,20L6,0L-4,-22L14,-46H60Z', '#b9aea0', '#6b6255', 2) + L('M24,-30l12,8M20,4l16,6M34,24l12,-6', '#6b6255', 2) + at(-10, 34, mover({ skin: 0, hair: '#33292a', shirt: C.sun, shirtD: C.sunD, head: [-14, -60], body: [[-14, -44], [-18, -20]], legs: [[[-18, -18], [-2, -22], [2, -8]], [[-20, -18], [-20, -2], [-6, 8]]], arms: [[[-12, -42], [0, -54], [12, -58]], [[-12, -40], [0, -34], [8, -34]]], extra: L('M-18,-18V-86', C.red, 2.4) }))],
  ['volleyball', L('M44,-34V46M44,-34H60M44,-24H60M44,-14H60M44,-4H60M54,-34V-4', C.steelD, 2.6) + at(-8, 46, mover({ hair: '#e8b94f', shirt: C.sea, shirtD: C.seaD, head: [0, -72], legs: [[[-3, -30], [-14, -18], [-20, -4]], [[4, -30], [12, -18], [6, -4]]], arms: [[[-5, -54], [-12, -72], [-8, -86]], [[5, -54], [16, -70], [18, -86]]], extra: E(6, -96, 12, 12, C.white, C.steelD, 1.8) + L('M-6,-96Q6,-88 18,-96M6,-108Q-2,-96 6,-84', C.blue, 1.8) }), 0.96)],
  ['surfing', P('M-60,46V22Q-44,-30 6,-34Q-18,-18 -8,6Q6,26 60,24V46Z', C.sea, C.seaD, 2) + L('M-46,34Q-30,-10 -8,-22M-28,38Q-20,14 -14,4', C.white, 3.4) + at(20, 20, L('M-38,8Q0,16 40,-4', C.sun, 8) + mover({ skin: 1, hair: '#33292a', shirt: C.skin2, shirtD: C.skin2D, shorts: C.red, shortsD: C.redD, head: [0, -58], body: [[0, -44], [2, -24]], legs: [[[0, -22], [-14, -12], [-14, 4]], [[4, -22], [16, -14], [16, 0]]], arms: [[[-4, -40], [-20, -42], [-32, -50]], [[4, -40], [18, -40], [30, -46]]] }), 0.94)],
], { cols: 4 });
function horseSmall() { const f = '#a9683a', s = '#4a2c1a'; return L('M36,-36Q52,-34 48,-10', '#3f2412', 6) + uni(['M-26,-42H34Q42,-34 36,-22H-26Q-34,-32 -26,-42Z', 'M-24,-26H-16V0H-24ZM-12,-26H-4V0H-12ZM20,-26H28V0H20ZM30,-28H38V0H30Z', 'M-12,-40L-32,-66L-44,-64L-58,-50Q-58,-42 -48,-44L-38,-48L-28,-26Z'], f, s) + L('M-14,-42Q-22,-60 -34,-68', '#3f2412', 6) + E(-42, -57, 2, 2.4, C.dark) + L('M-52,-48L-16,-44', '#3f2412', 2); }

export default [{
  id: 'deportes', group: 'ocio', title: 'Los deportes | Sports | Les sports | Der Sport | Sporten', thumb: [0, 0, 400, 260],
  drawings: [{ ...sports, words: `
football|el fútbol|football|le football|der Fußball|het voetbal
Jugamos al fútbol en el recreo.|We play football at break time.|On joue au football à la récréation.|In der Pause spielen wir Fußball.|In de pauze spelen we voetbal.
basketball|el baloncesto|basketball|le basket|der Basketball|het basketbal
El baloncesto se juega con las manos.|Basketball is played with your hands.|Le basket se joue avec les mains.|Basketball spielt man mit den Händen.|Basketbal speel je met je handen.
tennis|el tenis|tennis|le tennis|das Tennis|het tennis
Juego al tenis los sábados.|I play tennis on Saturdays.|Je joue au tennis le samedi.|Samstags spiele ich Tennis.|Op zaterdag speel ik tennis.
swimming|la natación|swimming|la natation|das Schwimmen|het zwemmen
La natación es muy completa.|Swimming works the whole body.|La natation fait travailler tout le corps.|Schwimmen trainiert den ganzen Körper.|Zwemmen is goed voor je hele lichaam.
cycling|el ciclismo|cycling|le cyclisme|das Radfahren|het wielrennen
Para el ciclismo hace falta casco.|You need a helmet for cycling.|Pour le cyclisme, il faut un casque.|Zum Radfahren braucht man einen Helm.|Voor wielrennen heb je een helm nodig.
running|la carrera|running|la course à pied|das Laufen|het hardlopen
Me gusta la carrera de fondo.|I like long-distance running.|J'aime la course à pied.|Ich mag das Laufen.|Ik hou van hardlopen.
skiing|el esquí|skiing|le ski|das Skifahren|het skiën
El esquí se practica en la nieve.|Skiing is done on snow.|Le ski se pratique sur la neige.|Zum Skifahren braucht man Schnee.|Skiën doe je in de sneeuw.
gymnastics|la gimnasia|gymnastics|la gymnastique|das Turnen|het turnen
Hace gimnasia dos días a la semana.|She does gymnastics twice a week.|Elle fait de la gymnastique deux fois par semaine.|Sie geht zweimal pro Woche zum Turnen.|Ze gaat twee keer per week naar het turnen.
judo|el yudo|judo|le judo|das Judo|het judo
Soy cinturón negro de yudo.|I'm a black belt in judo.|Je suis ceinture noire de judo.|Ich habe den schwarzen Gürtel im Judo.|Ik heb de zwarte band in judo.
skating|el patinaje|ice skating|le patinage|das Eislaufen|het schaatsen
El patinaje sobre hielo es difícil.|Ice skating is difficult.|Le patinage sur glace est difficile.|Eislaufen ist schwierig.|Schaatsen is moeilijk.
riding|la equitación|horse riding|l'équitation|das Reiten|het paardrijden
Va a clases de equitación.|He has horse riding lessons.|Il prend des cours d'équitation.|Er nimmt Unterricht im Reiten.|Hij heeft les in paardrijden.
skateboarding|el monopatín|skateboarding|le skateboard|das Skateboarden|het skateboarden
El monopatín es muy divertido.|Skateboarding is great fun.|Le skateboard est très amusant.|Skateboarden macht viel Spaß.|Skateboarden is heel leuk.
golf|el golf|golf|le golf|das Golf|het golf
Al golf se juega sobre hierba.|Golf is played on grass.|Le golf se joue sur l'herbe.|Golf spielt man auf Rasen.|Golf speel je op gras.
climbing|la escalada|climbing|l'escalade|das Klettern|het klimmen
En la escalada se usa cuerda.|In climbing you use a rope.|En escalade, on utilise une corde.|Beim Klettern benutzt man ein Seil.|Bij het klimmen gebruik je een touw.
volleyball|el voleibol|volleyball|le volley|der Volleyball|het volleybal
En la playa jugamos al voleibol.|We play volleyball on the beach.|À la plage, on joue au volley.|Am Strand spielen wir Volleyball.|Op het strand spelen we volleybal.
surfing|el surf|surfing|le surf|das Surfen|het surfen
Para el surf hacen falta olas.|You need waves for surfing.|Pour le surf, il faut des vagues.|Zum Surfen braucht man Wellen.|Voor surfen heb je golven nodig.` }],
}];
