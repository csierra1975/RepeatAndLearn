import { C, E, L, M, P, R, T, at, grid } from '../draw.mjs';

const turn = (a, d) => `<g transform="rotate(${a})">${d}</g>`;
const body = 'M0,-14C14,-16 22,-8 20,4C18,12 18,14 24,20C34,36 20,50 0,50C-20,50 -34,36 -24,20C-18,14 -18,12 -20,4C-22,-8 -14,-16 0,-14Z';
const strings = (y1, y2) => L(`M-3,${y1}V${y2}M0,${y1}V${y2}M3,${y1}V${y2}`, C.cream, 1);
const violin = (k = 1) => R(-4, -52, 8, 46, 2, C.ink, C.dark, 1.6) + P(body, '#b5622a', '#5b2a0c', 2.4) + P('M-4,-6H4V22H-4Z', C.ink, C.dark, 1.4) + strings(-50, 34) + P('M-7,30H7L5,35H-5Z', C.wood, C.woodD, 1.4) + M(L('M12,18q-5,6 0,12', '#5b2a0c', 2.4)) + P('M-5,-52Q-8,-62 0,-62Q8,-62 5,-52Z', C.ink, C.dark) + L('M-11,-54H11M-10,-48H10', C.ink, 3.4);
const brass = [C.sun, C.sunD];
const instruments = grid([
  ['piano', P('M-54,-18Q-54,-40 -30,-40H0Q18,-40 26,-26Q34,-14 54,-12V6H-54Z', C.ink, C.dark, 2.4) + P('M-50,-20L-10,-54L44,-34L30,-22Q22,-38 0,-38H-30Q-46,-38 -50,-20Z', '#4b5552', C.dark, 2) + R(-56, 2, 112, 13, 2, C.white, C.dark, 2) + L([...Array(15).keys()].map((i) => `M${-49 + i * 7},3V14`).join(''), C.steelD, 1.2) + L([0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 14].map((i) => `M${-49 + i * 7},3V9`).join(''), C.ink, 3.6) + L('M-46,16V44M46,16V44M0,16V40M-8,42H8', C.ink, 6)],
  ['guitar', at(-4, 6, turn(35, R(-4.500, -58, 9, 48, 2, C.brown, C.brownD, 1.6) + P(body, C.wood, C.woodD, 2.4) + E(0, 12, 8, 8, C.brownD) + strings(-56, 34) + R(-11, 32, 22, 5, 2, C.brown, C.brownD, 1.2) + R(-7, -72, 14, 16, 3, C.brown, C.brownD, 1.6)), 0.86)],
  ['violin', at(-4, 4, turn(30, violin()) + L('M-44,42L44,-40', C.woodD, 4.4) + L('M-44,42L44,-40', C.wood, 2), 0.86)],
  ['cello', at(0, 0, L('M0,42V54', C.steelD, 4) + violin(), 0.84) + at(38, 0, L('M0,48V-44', C.woodD, 4.4) + L('M0,48V-44', C.wood, 2))],
  ['drums', L('M-46,-30V42M46,-34V42', C.steelD, 3.4) + E(-46, -32, 20, 4, ...brass, 2) + E(46, -36, 20, 4, ...brass, 2) + M(at(20, -14, P('M-17,-8V8Q0,16 17,8V-8Z', C.red, C.redD, 2) + E(0, -8, 17, 5, C.white, C.redD, 2))) + E(0, 18, 28, 28, C.red, C.redD, 3) + E(0, 18, 21, 21, C.white, C.redD, 1.8)],
  ['drum', P('M-40,-16V24Q0,44 40,24V-16Z', C.blue, C.blueD, 2.4) + L('M-40,-10L-24,30L-8,-4L8,34L24,-4L40,26', C.sun, 3.4) + E(0, -16, 40, 13, C.white, C.blueD, 2.6) + L('M-50,-44L-8,-20M50,-44L10,-18', C.woodD, 7) + L('M-50,-44L-8,-20M50,-44L10,-18', C.wood, 4) + E(-8, -20, 5, 4, C.wood, C.woodD) + E(10, -18, 5, 4, C.wood, C.woodD)],
  ['trumpet', L('M-52,-6H24', brass[1], 9) + L('M-52,-6H24', brass[0], 5.4) + L('M-26,-6V18Q-26,26 -18,26H14Q22,26 22,18V-6', brass[1], 9) + L('M-26,-6V18Q-26,26 -18,26H14Q22,26 22,18V-6', brass[0], 5.4) + P('M18,-11Q42,-14 56,-34V22Q42,2 18,-1Z', ...brass, 2.4) + [-12, 0, 12].map((x) => R(x - 4, -18, 8, 40, 2, C.steel, C.steelD, 1.8) + L(`M${x},-18V-26`, C.steelD, 3) + E(x, -27, 5, 2.6, C.white, C.steelD, 1.4)).join('') + P('M-52,-14Q-62,-10 -62,-6Q-62,-2 -52,2Z', ...brass, 2)],
  ['trombone', turn(-12, L('M-54,-14H20M-54,-14V8M-54,8H56Q64,8 64,0V-18', brass[1], 8) + L('M-54,-14H20M-54,-14V8M-54,8H56Q64,8 64,0V-18H30', brass[0], 4.6) + P('M-28,-20Q-48,-26 -62,-46V14Q-48,-4 -28,-10Z', ...brass, 2.4) + L('M4,-14V8M22,-14V8', brass[1], 4))],
  ['saxophone', L('M-36,-44H-20Q-10,-44 -8,-30L4,26Q12,42 26,32Q34,26 34,8', brass[1], 17) + L('M-36,-44H-22', C.ink, 9) + L('M-24,-44H-20Q-10,-44 -8,-30L4,26Q12,42 26,32Q34,26 34,8', brass[0], 13) + P('M22,10Q24,-8 16,-20H52Q44,-6 44,10Z', ...brass, 2.4) + [[-7, -22], [-4, -9], [-1, 4], [2, 17]].map(([x, y]) => E(x, y, 4.6, 4.6, C.white, brass[1], 1.6)).join('')],
  ['flute', turn(-28, R(-60, -6, 120, 12, 5, C.steel, C.steelD, 2.2) + R(-46, -9, 16, 9, 4, C.steelM, C.steelD, 1.8) + [-10, 2, 14, 26, 40].map((x) => E(x, -1, 5, 5, C.white, C.steelD, 1.8)).join('') + L('M-22,-6V6M34,-6V6M50,-6V6', C.steelD, 2))],
  ['recorder', turn(-28, P('M-60,-3L-44,-9H40L48,-12H60V12H48L40,9H-44L-60,6Z', C.wood, C.woodD, 2.2) + R(-34, -5, 8, 6, 1, C.brownD) + [-14, -3, 8, 19, 30].map((x) => E(x, 0, 3, 3, C.brownD)).join('') + L('M-20,-9V9M42,-9V9', C.woodD, 2))],
  ['clarinet', turn(38, P('M-3,-60H3L6,-46V28L16,48H-16L-6,28V-46Z', C.ink, C.dark, 2.2) + L('M-7,-40H7M-7,-6H7M-8,28H8', C.steelM, 4) + [-30, -18, 6, 18].map((y) => E(0, y, 4, 4, C.steel, C.steelD, 1.4)).join('') + L('M9,-32V-14M9,2V20', C.steelM, 3))],
  ['harp', L('M-30,42L-34,-34Q-20,-54 2,-38Q20,-26 38,-40L4,42Z', brass[1], 11) + L('M-30,42L-34,-34Q-20,-54 2,-38Q20,-26 38,-40L4,42Z', brass[0], 7) + L('M-24,38V-40M-16,38V-42M-8,38V-40M0,38V-34M8,24V-30M16,6V-28M24,-14V-32', C.steelD, 1.4) + R(-40, 40, 56, 8, 3, ...brass, 2)],
  ['accordion', [-22, -13, -4, 5, 14].map((x) => P(`M${x},-32L${x + 4.5},-36L${x + 9},-32V32L${x + 4.5},36L${x},32Z`, C.white, C.redD, 1.8)).join('') + R(-50, -36, 28, 74, 5, C.red, C.redD, 2.4) + R(23, -36, 28, 74, 5, C.red, C.redD, 2.4) + R(-46, -30, 12, 62, 2, C.white, C.dark, 1.6) + L('M-46,-20h12M-46,-10h12M-46,0h12M-46,10h12M-46,20h12', C.dark, 1.4) + [-22, -6, 10, 26].flatMap((y) => [32, 42].map((x) => E(x, y, 3, 3, C.white, C.redD, 1.2))).join('')],
  ['xylophone', L('M-52,-16L52,-4M-52,28L52,14', C.woodD, 8) + [C.red, C.orange, C.sun, C.leaf, C.sea, C.blue, C.violet].map((c, i) => R(-52 + i * 15, -28 + i * 2.6, 12, 66 - i * 6, 3, c, C.dark, 1.6)).join('') + L('M-30,-46L6,0M52,-44L24,2', C.woodD, 4.4) + E(6, 0, 6, 6, C.red, C.redD, 1.8) + E(24, 2, 6, 6, C.red, C.redD, 1.8)],
  ['maracas', [-1, 1].map((s) => at(s * 22, 0, turn(s * 18, L('M0,0V46', C.woodD, 9) + L('M0,0V46', C.wood, 5.4) + E(0, -20, 18, 23, s < 0 ? C.red : C.green, s < 0 ? C.redD : C.greenD, 2.4) + L('M-17,-22q6,6 11,0t11,0t11,0', C.sun, 3.6)))).join('')],
], { cols: 4 });

const screen = (x, y, w, h, c = '#8fd0ea') => R(x, y, w, h, 3, c, C.dark, 1.8);
const tech = grid([
  ['computer', R(-50, -46, 78, 56, 5, C.ink, C.dark, 2.2) + screen(-45, -41, 68, 44) + P('M-20,10H-2L2,24H-24Z', C.steelM, C.steelD, 2) + R(-32, 23, 42, 6, 3, C.steelM, C.steelD, 1.8) + R(34, -40, 24, 70, 4, C.steel, C.steelD, 2.2) + E(46, -26, 4, 4, C.leaf, C.leafD, 1.4) + L('M39,-10h14M39,-2h14', C.steelD, 2) + R(-46, 35, 72, 10, 3, C.steel, C.steelD, 1.8)],
  ['laptop', R(-40, -40, 80, 58, 5, C.steelM, C.steelD, 2.2) + screen(-34, -34, 68, 46) + P('M-40,18H40L56,38H-56Z', C.steel, C.steelD, 2.2) + L('M-36,24H36M-40,29H40', C.steelD, 2.4) + L('M-10,34H10', C.steelD, 3)],
  ['keyboard', R(-58, -20, 116, 42, 6, C.steel, C.steelD, 2.4) + [0, 1, 2].flatMap((r) => [...Array(11).keys()].map((i) => R(-52 + i * 9.6, -14 + r * 9, 7.4, 6.6, 1.4, C.white, C.steelD, 1))).join('') + R(-30, 13, 60, 5.600, 1.4, C.white, C.steelD, 1)],
  ['mouse', L('M0,-26Q0,-40 14,-42T40,-48', C.steelD, 3) + P('M-24,-4Q-24,-28 0,-28Q24,-28 24,-4V18Q24,44 0,44Q-24,44 -24,18Z', C.white, C.steelD, 2.4) + L('M-24,0H24M0,-28V0', C.steelD, 2) + R(-4, -20, 8, 15, 4, C.sea, C.seaD, 1.8)],
  ['printer', R(-30, -48, 60, 34, 2, C.white, C.steelD, 2) + R(-50, -20, 100, 44, 7, C.steelM, C.steelD, 2.4) + R(-40, -12, 16, 7, 3, C.leaf, C.leafD, 1.4) + R(-34, 8, 68, 7, 2, C.ink) + P('M-28,12H28L34,44H-34Z', C.white, C.steelD, 2) + L('M-20,22H20M-22,30H16', C.sea, 3)],
  ['phone', R(-25, -48, 50, 96, 9, C.ink, C.dark, 2.4) + screen(-20, -38, 40, 74) + [C.red, C.sun, C.leaf, C.violet, C.white, C.orange].map((c, i) => R(-16 + (i % 3) * 11.4, -32 + Math.floor(i / 3) * 12, 9, 9, 2, c)).join('') + E(0, 42, 3.4, 3.4, C.steelM)],
  ['tablet', R(-54, -38, 108, 78, 8, C.ink, C.dark, 2.4) + screen(-46, -31, 92, 64) + P('M-46,20Q-20,0 6,14T46,8V33H-46Z', C.leafL) + E(26, -14, 8, 8, C.sun)],
  ['charger', R(-46, -26, 34, 40, 6, C.white, C.steelD, 2.4) + L('M-38,-26V-38M-20,-26V-38', C.steelD, 5) + L('M-29,14Q-28,42 0,40Q22,38 18,10Q16,-14 40,-14', C.steelD, 7) + L('M-29,14Q-28,42 0,40Q22,38 18,10Q16,-14 40,-14', C.white, 3.4) + R(38, -20, 16, 12, 3, C.steelM, C.steelD, 2) + P('M-27,-18L-36,-4H-29L-32,8L-22,-8H-29Z', C.sun, C.sunD, 1.2)],
  ['headphones', L('M-36,10V-4A36,36 0 0 1 36,-4V10', C.ink, 9) + M(R(28, 2, 18, 36, 8, C.red, C.redD, 2.4))],
  ['speaker', R(-30, -48, 60, 94, 7, C.ink, C.dark, 2.4) + E(0, -26, 12, 12, C.steelM, C.steel, 2) + E(0, -26, 4, 4, C.ink) + E(0, 16, 21, 21, C.steelM, C.steel, 2.4) + E(0, 16, 9, 9, C.ink)],
  ['microphone', L('M0,14V38M-20,40H20', C.steelD, 6) + L('M-24,-8V-4A24,22 0 0 0 24,-4V-8', C.steelD, 5) + R(-14, -48, 28, 54, 14, C.steelM, C.steelD, 2.4) + L('M-13,-32H13M-14,-22H14M-14,-12H14', C.steelD, 2)],
  ['camera', R(-50, -26, 100, 64, 9, C.ink, C.dark, 2.4) + P('M-20,-26L-14,-40H14L20,-26Z', C.ink, C.dark, 2.4) + R(-42, -34, 16, 8, 2, C.red, C.redD) + E(0, 6, 25, 25, C.steel, C.steelD, 2.4) + E(0, 6, 17, 17, '#3a5f80', C.dark, 2) + E(-6, 0, 5, 5, '#ffffff99') + E(38, -14, 5, 5, C.sun, C.sunD)],
  ['usb', turn(-30, R(-46, -15, 62, 30, 6, C.blue, C.blueD, 2.4) + R(16, -11, 28, 22, 2, C.steel, C.steelD, 2.2) + R(26, -6, 7, 5, 1, C.steelD) + R(26, 2, 7, 5, 1, C.steelD) + E(-34, 0, 4, 4, C.white, C.blueD))],
  ['battery', R(-44, -20, 84, 44, 6, C.white, C.steelD, 2.6) + R(40, -7, 9, 18, 3, C.steelM, C.steelD, 2.2) + [0, 1, 2].map((i) => R(-37 + i * 18, -13, 14, 30, 2, C.leaf, C.leafD, 1.4)).join('')],
  ['console', P('M-30,-22H30Q50,-22 54,4Q60,38 44,38Q34,38 24,18H-24Q-34,38 -44,38Q-60,38 -54,4Q-50,-22 -30,-22Z', C.violet, C.violetD, 2.4) + L('M-32,-12V8M-42,-2H-22', C.white, 6) + [[32, -12, C.sun], [32, 6, C.leaf], [23, -3, C.red], [41, -3, C.sea]].map(([x, y, c]) => E(x, y, 4.4, 4.4, c, C.violetD, 1.3)).join('') + L('M-7,-4H7', C.violetD, 4)],
  ['robot', L('M0,-40V-50', C.steelD, 3.4) + E(0, -51, 4.4, 4.4, C.red, C.redD) + R(-24, -40, 48, 34, 7, C.steel, C.steelD, 2.4) + M(E(10, -26, 6, 6, C.sea, C.seaD, 2) + L('M28,2Q42,6 40,22', C.steelD, 6) + E(40, 25, 6, 6, C.orange, C.orangeD) + R(6, 34, 14, 14, 3, C.ink, C.dark)) + L('M-9,-14H9', C.steelD, 3) + R(-28, -4, 56, 38, 7, C.steelM, C.steelD, 2.4) + R(-14, 4, 28, 18, 3, '#a9e0b0', C.steelD, 1.6) + L('M-10,14h5l4,-6l4,10l3,-4h5', C.leafD, 2)],
], { cols: 4 });

export default [
  {
    id: 'instrumentos', group: 'ocio', title: 'Instrumentos musicales | Musical instruments | Les instruments de musique | Musikinstrumente | Muziekinstrumenten', thumb: [0, 0, 400, 260],
    drawings: [{ ...instruments, words: `
piano|el piano|piano|le piano|das Klavier|de piano
El piano tiene teclas blancas y negras.|The piano has black and white keys.|Le piano a des touches blanches et noires.|Das Klavier hat weiße und schwarze Tasten.|De piano heeft witte en zwarte toetsen.
guitar|la guitarra|guitar|la guitare|die Gitarre|de gitaar
La guitarra tiene seis cuerdas.|The guitar has six strings.|La guitare a six cordes.|Die Gitarre hat sechs Saiten.|De gitaar heeft zes snaren.
violin|el violín|violin|le violon|die Geige|de viool
Aprendo a tocar el violín.|I'm learning to play the violin.|J'apprends le violon.|Ich lerne, die Geige zu spielen.|Ik leer op de viool spelen.
cello|el violonchelo|cello|le violoncelle|das Cello|de cello
El violonchelo se toca sentado.|You play the cello sitting down.|On joue du violoncelle assis.|Das Cello spielt man im Sitzen.|De cello speel je zittend.
drums|la batería|drum kit|la batterie|das Schlagzeug|het drumstel
Mi vecino toca la batería.|My neighbour has a drum kit.|Mon voisin joue de la batterie.|Mein Nachbar spielt Schlagzeug.|Mijn buurman heeft een drumstel.
drum|el tambor|drum|le tambour|die Trommel|de trommel
Marca el ritmo con el tambor.|Keep the beat with the drum.|Marque le rythme avec le tambour.|Schlag den Takt auf der Trommel.|Sla de maat op de trommel.
trumpet|la trompeta|trumpet|la trompette|die Trompete|de trompet
La trompeta suena muy fuerte.|The trumpet sounds very loud.|La trompette sonne très fort.|Die Trompete klingt sehr laut.|De trompet klinkt heel hard.
trombone|el trombón|trombone|le trombone|die Posaune|de trombone
El trombón es de metal.|The trombone is made of metal.|Le trombone est en métal.|Die Posaune ist aus Metall.|De trombone is van metaal.
saxophone|el saxofón|saxophone|le saxophone|das Saxofon|de saxofoon
Me gusta el sonido del saxofón.|I like the sound of the saxophone.|J'aime le son du saxophone.|Ich mag, wie das Saxofon klingt.|Ik hou van de klank van de saxofoon.
flute|la flauta travesera|flute|la flûte traversière|die Querflöte|de dwarsfluit
Ella toca la flauta travesera.|She plays the flute.|Elle joue de la flûte traversière.|Sie spielt Querflöte.|Zij speelt op de dwarsfluit.
recorder|la flauta dulce|recorder|la flûte à bec|die Blockflöte|de blokfluit
En clase tocamos la flauta dulce.|We play the recorder in class.|En classe, on joue de la flûte à bec.|In der Schule spielen wir Blockflöte.|In de klas spelen we op de blokfluit.
clarinet|el clarinete|clarinet|la clarinette|die Klarinette|de klarinet
El clarinete es de madera.|The clarinet is made of wood.|La clarinette est en bois.|Die Klarinette ist aus Holz.|De klarinet is van hout.
harp|el arpa|harp|la harpe|die Harfe|de harp
El arpa pesa mucho.|The harp is very heavy.|La harpe est très lourde.|Die Harfe ist sehr schwer.|De harp is erg zwaar.
accordion|el acordeón|accordion|l'accordéon|das Akkordeon|de accordeon
El abuelo toca el acordeón.|Grandpa plays the accordion.|Papi joue de l'accordéon.|Opa spielt Akkordeon.|Opa speelt op de accordeon.
xylophone|el xilófono|xylophone|le xylophone|das Xylofon|de xylofoon
El xilófono es de colores.|The xylophone is colourful.|Le xylophone est de toutes les couleurs.|Das Xylofon ist bunt.|De xylofoon heeft veel kleuren.
maracas|las maracas|maracas|les maracas|die Maracas|de maracas
Agita las maracas.|Shake the maracas.|Secoue les maracas.|Schüttle die Maracas.|Schud de maracas.` }],
  },
  {
    id: 'tecnologia', group: 'cole', title: 'La tecnología | Technology | La technologie | Die Technik | Technologie', thumb: [0, 0, 400, 260],
    drawings: [{ ...tech, words: `
computer|el ordenador|computer|l'ordinateur|der Computer|de computer
Enciende el ordenador.|Turn on the computer.|Allume l'ordinateur.|Mach den Computer an.|Zet de computer aan.
laptop|el portátil|laptop|l'ordinateur portable|der Laptop|de laptop
Me llevo el portátil de viaje.|I take my laptop when I travel.|J'emporte l'ordinateur portable en voyage.|Ich nehme den Laptop mit auf die Reise.|Ik neem de laptop mee op reis.
keyboard|el teclado|keyboard|le clavier|die Tastatur|het toetsenbord
Escribo rápido con este teclado.|I type fast on this keyboard.|J'écris vite avec ce clavier.|Auf dieser Tastatur schreibe ich schnell.|Op dit toetsenbord typ ik snel.
mouse|el ratón|mouse|la souris|die Maus|de muis
El ratón no funciona.|The mouse doesn't work.|La souris ne marche pas.|Die Maus geht nicht.|De muis doet het niet.
printer|la impresora|printer|l'imprimante|der Drucker|de printer
La impresora no tiene papel.|The printer is out of paper.|L'imprimante n'a plus de papier.|Der Drucker hat kein Papier mehr.|De printer heeft geen papier meer.
phone|el móvil|mobile phone|le téléphone portable|das Handy|de mobiele telefoon
Apaga el móvil en clase.|Turn off your mobile phone in class.|Éteins le téléphone portable en classe.|Mach das Handy im Unterricht aus.|Zet de mobiele telefoon uit in de klas.
tablet|la tableta|tablet|la tablette|das Tablet|de tablet
Leo cuentos en la tableta.|I read stories on the tablet.|Je lis des histoires sur la tablette.|Ich lese Geschichten auf dem Tablet.|Ik lees verhalen op de tablet.
charger|el cargador|charger|le chargeur|das Ladegerät|de oplader
¿Me dejas el cargador?|Can I borrow your charger?|Tu me prêtes le chargeur ?|Leihst du mir das Ladegerät?|Mag ik de oplader lenen?
headphones|los auriculares|headphones|le casque|die Kopfhörer|de koptelefoon
Escucho música con los auriculares.|I listen to music on my headphones.|J'écoute de la musique au casque.|Ich höre Musik über die Kopfhörer.|Ik luister muziek met de koptelefoon.
speaker|el altavoz|speaker|l'enceinte|der Lautsprecher|de luidspreker
Baja el altavoz, por favor.|Turn the speaker down, please.|Baisse l'enceinte, s'il te plaît.|Mach bitte den Lautsprecher leiser.|Zet de luidspreker zachter, alsjeblieft.
microphone|el micrófono|microphone|le micro|das Mikrofon|de microfoon
Habla más cerca del micrófono.|Speak closer to the microphone.|Parle plus près du micro.|Geh näher an das Mikrofon.|Praat dichter bij de microfoon.
camera|la cámara de fotos|camera|l'appareil photo|die Kamera|de camera
La cámara de fotos está en la mochila.|The camera is in the backpack.|L'appareil photo est dans le sac à dos.|Die Kamera ist im Rucksack.|De camera zit in de rugzak.
usb|la memoria USB|USB stick|la clé USB|der USB-Stick|de usb-stick
Guarda el trabajo en la memoria USB.|Save your work on the USB stick.|Enregistre ton travail sur la clé USB.|Speicher deine Arbeit auf dem USB-Stick.|Zet je werk op de usb-stick.
battery|la batería|battery|la batterie|der Akku|de batterij
Queda poca batería.|The battery is low.|La batterie est faible.|Der Akku ist fast leer.|De batterij is bijna leeg.
console|la videoconsola|games console|la console de jeux|die Spielkonsole|de spelcomputer
Jugamos con la videoconsola el domingo.|We play on the games console on Sundays.|On joue à la console de jeux le dimanche.|Sonntags spielen wir mit der Spielkonsole.|Op zondag spelen we op de spelcomputer.
robot|el robot|robot|le robot|der Roboter|de robot
El robot sabe bailar.|The robot can dance.|Le robot sait danser.|Der Roboter kann tanzen.|De robot kan dansen.` }],
  },
];
