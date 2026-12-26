import { C, E, L, M, P, R, T, at, grid, person, rod } from '../draw.mjs';
import { apple, backpack, ball, books, clock, pane, pencil, plant } from '../things.mjs';

const desk = (f = C.wood) => L('M-52,0V-52M52,0V-52', C.steelD, 7) + P('M-66,-66H66L74,-52H-74Z', f, C.woodD, 2) + R(-74, -52, 148, 9, 2, C.woodM, C.woodD, 2);

/** A classroom. */
function classroom() {
  let s = R(0, 0, 800, 430, 0, '#fdf3e3') + R(0, 426, 800, 174, 0, '#d9a066') + L('M0,462H800M0,508H800M0,560H800', '#c08749', 1.6) + R(0, 416, 800, 12, 0, C.white, C.steelD, 1.6);
  // Board with chalk, clock, map
  s += R(216, 74, 360, 196, 4, '#1f6b58', C.woodD, 8) + T(300, 140, '2 + 3 = 5', 34, '#f4fbf8', 700) + L('M430,190q20,-50 40,0t40,0', '#ffe08a', 4) + E(500, 130, 24, 24, 'none', '#f4fbf8', 3) + P('M250,230L286,172L322,230Z', 'none', '#f3b5aa', 3) + R(226, 272, 340, 10, 2, C.woodM, C.woodD) + R(300, 264, 26, 8, 2, C.white, C.steelD, 1.2) + R(338, 266, 20, 6, 2, C.sun, C.sunD, 1.2) + R(450, 260, 44, 12, 3, C.blue, C.blueD, 1.4);
  s += at(396, 38, clock(26, 9, 0));
  s += R(28, 78, 160, 112, 2, C.sky, C.woodD, 3) + P('M48,104q20,-14 38,0q10,14 -4,26q-6,18 -14,22q-10,-10 -8,-26q-14,-8 -12,-22Z', C.leaf, C.leafD, 1.4) + P('M108,100q30,-14 62,2q6,22 -14,26q-8,14 -20,4q-4,24 -14,24q-12,-14 -8,-30q-12,-10 -6,-26Z', C.leaf, C.leafD, 1.4) + P('M150,154q12,-6 20,2q-4,12 -16,10Z', C.leaf, C.leafD, 1.4);
  s += at(676, 160, pane(150, 160));
  // Bookcase and globe
  s += R(20, 268, 176, 150, 4, C.woodM, C.woodD, 2.2) + R(30, 278, 156, 60, 1, '#a96f35', C.woodD) + R(30, 348, 156, 60, 1, '#a96f35', C.woodD) + at(68, 338, books(), 1.35) + at(136, 338, books(), 1.35) + at(74, 408, books(), 1.3) + at(148, 408, plant(), 0.5);
  s += at(108, 266, P('M-20,0H20L10,-10H-10Z', C.woodM, C.woodD) + L('M0,-8V-14M20,-58A32,32 0 1 1 -22,-20', C.woodD, 4) + E(0, -40, 25, 25, C.sky, C.skyD, 2) + P('M-16,-54q12,-6 14,4t-8,14q-8,-4 -6,-18ZM6,-42q10,-4 14,4q-4,14 -12,12Z', C.leaf, C.leafD, 1.2));
  // Teacher
  s += at(620, 448, person({ skin: 1, hair: 'black', cut: 'bun', shirt: C.red, shirtD: C.redD, trousers: C.blueD, trousersD: '#122a45', skirt: 1, arms: 'out', glasses: 1 }), 1.12) + L('M556,328L520,250', C.woodD, 5);
  // Desks, with things on them
  s += at(196, 566, L('M-30,0V-50M30,0V-50', C.steelD, 7) + R(-36, -112, 72, 38, 6, C.blue, C.blueD, 2) + L('M-30,-50V-80M30,-50V-80', C.steelD, 6) + R(-40, -58, 80, 12, 5, C.blue, C.blueD, 2)) + at(400, 584, desk(), 2.05);
  s += P('M290,462L356,456L362,470L296,478Z', C.white, C.steelD) + P('M356,456L420,462L424,476L362,470Z', '#f4f8f6', C.steelD) + L('M304,466l44,-4M306,472l44,-4M370,464l42,4M371,469l42,4', '#8fb3d6', 1.6);
  s += at(446, 468, `<g transform="rotate(62)">${pencil()}</g>`, 0.72) + at(500, 474, R(-16, -10, 32, 16, 3, C.pink, C.pinkD) + R(-16, -10, 12, 16, 3, C.blue, C.blueD)) + at(268, 470, P('M-14,-4L4,-28L10,-26L-4,0Z', C.steel, C.steelD) + P('M14,-4L-4,-28L-10,-26L4,0Z', C.steel, C.steelD) + E(-14, 4, 8, 7, 'none', C.red, 4) + E(12, 4, 8, 7, 'none', C.red, 4)) + P('M306,484H470L474,494H304Z', '#ffe08a', C.sunD) + L([...Array(15).keys()].map((i) => `M${316 + i * 10.6},484v${i % 5 ? 4 : 7}`).join(''), C.sunD, 1.3);
  s += at(540, 474, P('M-14,-34H14L11,0H-11Z', C.green, C.greenD, 2) + L('M-7,-34V-54M0,-34V-60M8,-34V-52', C.sunD, 5) + L('M-7,-34V-52M0,-34V-58M8,-34V-50', C.sun, 2.6), 0.95);
  // Backpack and waste paper basket
  s += at(662, 584, backpack(C.violet, C.violetD), 1.15) + at(758, 584, P('M-26,-62H26L20,0H-20Z', C.steel, C.steelD, 2) + L('M-14,-62L-10,0M0,-62V0M14,-62L10,0M-24,-42H24M-22,-22H22', C.steelD, 1.3) + P('M-18,-62q2,-14 12,-10q4,-10 14,-4q10,0 8,14Z', C.white, C.steelD));
  s += at(64, 584, P('M-40,-76H40V0H-40Z', C.sun, C.sunD, 2) + P('M-48,-84H48V-72H-48Z', C.orange, C.orangeD, 2) + [[-20, -50, C.red], [6, -40, C.blue], [-10, -20, C.green], [20, -18, C.red]].map(([x, y, f]) => E(x, y, 8, 8, f, C.ink, 1.3)).join(''));
  return s;
}

const shoe = (f, s) => P('M-36,14V-22H-12C-4,-6 14,-4 30,2Q38,6 36,18H-36Z', f, s, 2.2) + R(-38, 14, 76, 9, 4, C.white, C.steelD, 2) + L('M-8,-14l10,-6M0,-6l10,-6', C.white, 3.4);
const clothes = grid([
  ['tshirt', P('M-22,-44L-54,-26L-42,2L-30,-4V44H30V-4L42,2L54,-26L22,-44Q0,-28 -22,-44Z', C.green, C.greenD, 2.2) + P('M-30,8H30V22H-30Z', C.sun, C.greenD)],
  ['trousers', P('M-30,-48H30L36,48H8L0,-8L-8,48H-36Z', C.blue, C.blueD, 2.2) + L('M-31,-36H31M0,-36V-10M-26,-34q2,12 -8,14M26,-34q-2,12 8,14', C.blueD)],
  ['dress', P('M-18,-48L-14,-20L-40,44Q0,56 40,44L14,-20L18,-48Q0,-34 -18,-48Z', C.red, C.redD, 2.2) + R(-15, -22, 30, 8, 2, C.sun, C.redD) + [[-16, 14], [4, 4], [20, 26], [-2, 34], [-24, 36]].map(([x, y]) => E(x, y, 3.6, 3.6, C.white)).join('')],
  ['skirt', P('M-22,-32H22L44,36Q0,48 -44,36Z', C.violet, C.violetD, 2.2) + R(-24, -40, 48, 12, 3, '#a98bd0', C.violetD, 2) + L('M-12,-26L-22,40M0,-26V43M12,-26L22,40', C.violetD)],
  ['jumper', P('M-20,-44L-46,-34L-58,34L-40,38L-32,-4V44H32V-4L40,38L58,34L46,-34L20,-44Q0,-34 -20,-44Z', C.orange, C.orangeD, 2.2) + L('M-32,36H32M-57,26L-40,30M57,26L40,30', C.orangeD, 2) + L('M-30,4l10,-8 10,8 10,-8 10,8 10,-8 10,8', C.white, 4)],
  ['coat', P('M-20,-48L-46,-36L-54,26L-38,30L-34,0V52H34V0L38,30L54,26L46,-36L20,-48L0,-26Z', '#b98350', C.brownD, 2.2) + L('M0,-26V52', C.brownD, 2) + P('M-20,-48L0,-26L-12,-12L-28,-34ZM20,-48L0,-26L12,-12L28,-34Z', '#d3a375', C.brownD) + [[-8, 2], [-8, 20], [-8, 38]].map(([x, y]) => E(x, y, 3.4, 3.4, C.brownD)).join('')],
  ['jacket', P('M-18,-44L-46,-32L-56,30L-40,34L-32,2V40H32V2L40,34L56,30L46,-32L18,-44Q0,-34 -18,-44Z', C.sea, C.seaD, 2.2) + L('M0,-38V40', C.white, 4) + L('M0,-38V40', C.seaD, 1.4) + R(-26, 12, 16, 16, 3, '#6cbbd9', C.seaD) + R(10, 12, 16, 16, 3, '#6cbbd9', C.seaD)],
  ['shirt', P('M-20,-44L-48,-32L-56,28L-40,32L-32,-2V46H32V-2L40,32L56,28L48,-32L20,-44L0,-30Z', C.white, C.steelD, 2.2) + P('M-20,-44L0,-30L-10,-18L-24,-36ZM20,-44L0,-30L10,-18L24,-36Z', '#e2ecf8', C.steelD) + L('M0,-30V46', C.steelD) + [-12, 6, 24].map((y) => E(4, y, 2.4, 2.4, C.steelD)).join('') + R(10, -8, 16, 16, 1, 'none', C.steelD)],
  ['shorts', P('M-32,-30H32L40,34H6L0,2L-6,34H-40Z', C.leaf, C.leafD, 2.2) + L('M-33,-18H33M-39,24H-7M39,24H7', C.leafD) + L('M-4,-18l-4,16M4,-18l4,16', C.white, 3)],
  ['pyjamas', at(0, -12, P('M-16,-36L-40,-26L-46,8L-32,10L-26,-6V20H26V-6L32,10L46,8L40,-26L16,-36Q0,-26 -16,-36Z', C.blueL, C.blueD, 2)) + P('M-24,12H24L26,52H5L0,28L-5,52H-26Z', C.blueL, C.blueD, 2) + [[-14, -20], [12, -14], [-4, -4], [-14, 34], [14, 36], [-36, -20], [36, -20]].map(([x, y]) => E(x, y, 3.4, 3.4, C.sun)).join('')],
  ['hat', E(0, 22, 58, 14, '#f1d27a', C.sunD, 2.2) + P('M-32,20C-34,-34 34,-34 32,20Q0,30 -32,20Z', '#f1d27a', C.sunD, 2.2) + P('M-33,6Q0,18 33,6V18Q0,30 -33,18Z', C.red, C.redD)],
  ['cap', P('M-40,16C-42,-40 34,-40 34,14Z', C.blue, C.blueD, 2.2) + P('M30,2Q62,4 60,18Q40,14 -10,16Z', C.blueD, C.dark, 2) + L('M-4,-26V14', C.blueD) + E(-4, -26, 4, 3, C.sun, C.sunD)],
  ['scarf', P('M-40,-34Q0,-10 40,-34L44,-14Q0,12 -44,-14Z', C.red, C.redD, 2.2) + P('M8,-8L26,-12L34,44H12Z', C.red, C.redD, 2.2) + L('M13,18l18,-3M14,30l18,-2M-26,-26l-3,18M-8,-20l-1,18M24,-26l3,16', C.white, 4) + L('M15,44v10M22,44v10M30,44v10', C.redD, 3)],
  ['gloves', M(at(26, 0, P('M-14,44V8C-26,2 -28,-14 -20,-16C-14,-16 -12,-6 -8,-6V-36Q-4,-42 0,-36V-12V-42Q5,-48 9,-42V-12V-36Q14,-42 18,-34V44Z', C.greenL, C.greenD, 2) + R(-16, 32, 36, 14, 3, C.white, C.greenD)))],
  ['socks', at(-20, -4, P('M-12,-42H12V10Q14,20 -4,34Q-24,48 -30,34Q-32,22 -12,8Z', C.white, C.steelD, 2.2) + L('M-12,-30H12M-12,-20H12', C.red, 5)) + at(30, 4, P('M-12,-42H12V10Q14,20 -4,34Q-24,48 -30,34Q-32,22 -12,8Z', C.white, C.steelD, 2.2) + L('M-12,-30H12M-12,-20H12', C.red, 5))],
  ['shoes', at(-14, -16, shoe(C.redL, C.redD), 0.92) + at(16, 18, shoe(C.red, C.redD), 0.92)],
  ['boots', at(-22, 0, P('M-16,-46H16V14Q34,18 34,38H-16Z', '#a9683a', C.brownD, 2.2) + R(-18, 36, 56, 9, 3, C.ink, C.dark) + L('M-16,-32H16', '#e0b48a', 5), 0.92) + at(30, 6, P('M-16,-46H16V14Q34,18 34,38H-16Z', '#a9683a', C.brownD, 2.2) + R(-18, 36, 56, 9, 3, C.ink, C.dark) + L('M-16,-32H16', '#e0b48a', 5), 0.92)],
  ['belt', P('M-50,-12Q0,-34 50,-12V10Q0,-10 -50,10Z', '#8a4a2f', C.brownD, 2.2) + R(-14, -26, 28, 26, 4, 'none', C.sun, 6) + L('M0,-13H18', C.sun, 4) + [30, 40].map((x) => E(x, -5, 2, 2, C.brownD)).join('')],
  ['tie', P('M-10,-48H10L6,-32L16,28L0,48L-16,28L-6,-32Z', C.blue, C.blueD, 2.2) + L('M-8,-14L9,-24M-11,4L12,-10M-14,22L14,6', C.sun, 4)],
  ['swimsuit', P('M-22,-46L-16,-46Q-14,-20 0,-20Q14,-20 16,-46H22L24,-14L28,20Q12,22 6,42H-6Q-12,22 -28,20L-24,-14Z', C.sea, C.seaD, 2.2) + L('M-24,-4Q0,4 24,-4M-26,8Q0,16 26,8', C.white, 4)],
], { cols: 5, scale: 0.92 });

const berry = (x, y, r, f, s) => E(x, y, r, r, f, s, 1.6);
const produce = grid([
  ['apple', at(0, 4, apple(), 1.35)],
  ['pear', P('M0,-34C14,-36 14,-14 26,4C40,26 20,46 0,44C-20,46 -40,26 -26,4C-14,-14 -14,-36 0,-34Z', '#c5d65a', '#6b7a1f', 2.2) + L('M0,-32Q0,-44 6,-50', '#5b3a22', 4) + P('M4,-42Q16,-54 28,-46Q18,-34 4,-42Z', C.leaf, C.leafD) + L('M-20,10q2,-10 8,-14', '#ffffffaa', 4)],
  ['banana', P('M-44,-34C-34,14 0,40 42,28L44,18C16,22 -14,0 -30,-38Z', '#ffd95e', C.sunD, 2.2) + P('M-44,-34L-42,-46L-32,-46L-30,-38Z', '#5b3a22', C.dark) + L('M-34,-22C-22,8 2,24 30,24', '#c99a2a', 1.8)],
  ['orange', E(0, 4, 36, 36, C.orange, C.orangeD, 2.2) + P('M0,-32Q14,-48 30,-40Q20,-24 0,-32Z', C.leaf, C.leafD) + [[-12, 8], [6, 16], [14, -4], [-6, -10], [-18, 20]].map(([x, y]) => E(x, y, 1.8, 1.8, C.orangeD)).join('')],
  ['strawberry', P('M0,44C-24,34 -40,6 -32,-14C-26,-26 26,-26 32,-14C40,6 24,34 0,44Z', C.red, C.redD, 2.2) + P('M0,-18L-26,-22L-16,-30L-20,-42L-4,-34L4,-46L10,-34L24,-38L18,-28L28,-20Z', C.leaf, C.leafD) + [[-16, 0], [0, -4], [16, 0], [-10, 16], [8, 14], [0, 30]].map(([x, y]) => E(x, y, 2, 3, '#ffe08a', C.sunD, 0.8)).join('')],
  ['grapes', L('M0,-30V-46', '#5b3a22', 4) + P('M0,-36Q18,-54 34,-40Q22,-22 0,-36Z', C.leaf, C.leafD) + [[-22, -22], [0, -24], [22, -22], [-12, -4], [11, -4], [-22, 2], [22, 2], [0, 14], [-12, 20], [12, 20], [0, 36]].map(([x, y]) => berry(x, y, 11.5, C.violet, C.violetD)).join('')],
  ['cherry', L('M-18,14Q-10,-24 14,-42M20,18Q20,-16 14,-42', C.leafD, 3.4) + P('M14,-42Q30,-52 42,-38Q28,-28 14,-42Z', C.leaf, C.leafD) + berry(-20, 24, 17, C.red, C.redD) + berry(22, 28, 17, C.red, C.redD) + L('M-29,20q2,-6 7,-7M13,24q2,-6 7,-7', '#ffffffaa', 3)],
  ['watermelon', P('M-52,-14A54,54 0 0 0 52,-14Z', C.leaf, C.leafD, 2.2) + P('M-44,-14A45,45 0 0 0 44,-14Z', C.white) + P('M-39,-14A40,40 0 0 0 39,-14Z', C.red) + [[-20, -2], [0, 2], [20, -2], [-10, 12], [10, 12]].map(([x, y]) => E(x, y, 2.4, 4, C.ink)).join('')],
  ['pineapple', M(P('M0,-14Q2,-40 24,-46Q20,-28 4,-14Z', C.leaf, C.leafD) + P('M0,-14Q18,-26 34,-24Q24,-10 4,-10Z', C.leaf, C.leafD)) + P('M0,-12Q-8,-36 0,-54Q8,-36 0,-12Z', C.leafL, C.leafD) + E(0, 18, 26, 34, '#f5b942', C.sunD, 2.2) + L('M-22,2L14,48M-14,-10L25,28M22,2L-14,48M14,-10L-25,28', C.sunD, 1.8)],
  ['lemon', P('M-46,4Q-38,0 -32,-10C-18,-34 22,-34 34,-10Q38,-2 46,2Q40,10 34,14C20,38 -18,36 -32,16Q-38,8 -46,4Z', '#fbe45e', '#a08a12', 2.2) + L('M-18,-12q8,-8 18,-8', '#ffffffcc', 4)],
  ['tomato', P('M0,-24C24,-36 44,-14 40,10C36,36 14,42 0,38C-14,42 -36,36 -40,10C-44,-14 -24,-36 0,-24Z', C.red, C.redD, 2.2) + P('M0,-22L-20,-30L-6,-34L0,-46L6,-34L20,-30L0,-22L10,-12L0,-18L-10,-12Z', C.leaf, C.leafD)],
  ['carrot', `<g transform="rotate(24)">${L('M-10,-24Q-20,-40 -16,-52M0,-24V-54M10,-24Q18,-40 18,-50', C.leaf, 7) + P('M-17,-24Q0,-34 17,-24Q14,20 0,52Q-14,20 -17,-24Z', C.orange, C.orangeD, 2.2) + L('M-14,-8h12M12,4h-10M-8,18h9', C.orangeD, 2)}</g>`],
  ['potato', P('M-40,2C-42,-22 -16,-34 8,-28C34,-24 48,-4 40,16C32,36 4,36 -14,32C-32,30 -39,18 -40,2Z', '#d9b07a', C.woodD, 2.2) + [[-18, -4], [6, -12], [22, 6], [-4, 16]].map(([x, y]) => E(x, y, 3.6, 2.4, C.woodD)).join('')],
  ['onion', P('M0,-46Q-2,-26 -14,-20C-42,-10 -44,34 0,38C44,34 42,-10 14,-20Q2,-26 0,-46Z', '#d98aa0', '#8a3a56', 2.2) + L('M-4,-24C-26,-4 -24,28 -4,37M4,-24C26,-4 24,28 4,37', '#8a3a56', 1.8) + L('M-6,38l-4,10M0,39v11M6,38l4,10', '#8a6a4a', 2)],
  ['pepper', L('M2,-30Q0,-44 10,-48', C.leafD, 7) + P('M0,-28C12,-38 38,-34 36,-8C36,20 26,44 12,42Q2,46 -10,42C-26,44 -36,20 -36,-8C-38,-34 -12,-38 0,-28Z', C.sun, C.sunD, 2.2) + L('M-8,-24C-16,0 -14,24 -8,38M10,-24C16,0 14,24 10,38', C.sunD, 1.8)],
  ['lettuce', P('M-46,8C-54,-14 -36,-34 -20,-30C-8,-46 18,-44 24,-30C44,-32 54,-8 44,10C44,34 16,42 0,38C-20,42 -44,32 -46,8Z', C.leafL, C.leafD, 2.2) + P('M-24,10C-28,-14 -4,-24 4,-18C20,-22 30,0 22,14C14,30 -18,28 -24,10Z', '#b5dfa8', C.leafD) + L('M0,30V-8M0,8L-14,-6M0,14L14,0', C.leafD)],
  ['cucumber', `<g transform="rotate(-28)">${R(-50, -15, 100, 30, 15, '#4d9a6a', '#1f5236', 2.2) + L('M-36,-6H30M-30,4H36', '#8cc78a', 2.6, 'stroke-dasharray="10 8"')}</g>` + E(24, 24, 18, 18, '#d8f0c8', '#1f5236', 3) + [[18, 20], [30, 20], [24, 31]].map(([x, y]) => E(x, y, 2, 3, '#9ac48a')).join('')],
  ['corn', P('M0,-48C18,-40 20,10 0,40C-20,10 -18,-40 0,-48Z', C.sun, C.sunD, 2.2) + L('M-14,-22H14M-15,-10H15M-15,2H15M-12,14H12M-5,-44V34M5,-44V34', C.sunD, 1.4) + M(P('M0,46C-4,24 14,4 30,-12C36,16 24,40 0,46Z', C.leaf, C.leafD, 2))],
  ['peas', `<g transform="rotate(-18)">${P('M-54,0Q0,-38 54,0Q0,38 -54,0Z', C.leaf, C.leafD, 2.2) + P('M-44,0Q0,-20 44,0Q0,20 -44,0Z', '#4d8a52') + [-26, -9, 9, 26].map((x) => berry(x, 0, 9.5 - Math.abs(x) / 14, '#b5dfa8', C.leafD)).join('')}</g>`],
  ['garlic', P('M0,-46Q2,-26 14,-18C40,-6 38,34 0,34C-38,34 -40,-6 -14,-18Q-2,-26 0,-46Z', '#fbf7f0', '#9a8a7a', 2.2) + L('M-2,-22C-18,-4 -18,20 -8,33M2,-22C18,-4 18,20 8,33', '#b9a4b8', 2) + L('M-6,35v5M0,35v7M6,35v5', '#9a8a7a', 2)],
], { cols: 5, scale: 0.92 });

export default [{
  id: 'clase', group: 'cole', title: 'La clase | The classroom | La classe | Das Klassenzimmer | Het klaslokaal', thumb: [230, 300, 420, 273],
  drawings: [{ draw: classroom, words: `
board|la pizarra|board|le tableau|die Tafel|het bord|396,226
Sal a la pizarra.|Come to the board.|Viens au tableau.|Komm an die Tafel.|Kom naar het bord.
clock|el reloj|clock|l'horloge|die Uhr|de klok|460,34|422,38
Mira el reloj: son las nueve.|Look at the clock: it's nine.|Regarde l'horloge : il est neuf heures.|Schau auf die Uhr: Es ist neun.|Kijk op de klok: het is negen uur.
map|el mapa|map|la carte|die Landkarte|de kaart|66,176
Busca España en el mapa.|Find Spain on the map.|Cherche l'Espagne sur la carte.|Such Spanien auf der Landkarte.|Zoek Spanje op de kaart.
globe|el globo terráqueo|globe|le globe|der Globus|de wereldbol|172,234|126,232
El globo terráqueo gira.|The globe spins.|Le globe tourne.|Der Globus dreht sich.|De wereldbol draait.
teacher|la profesora|teacher|la professeure|die Lehrerin|de lerares|684,330|650,320
La profesora explica la lección.|The teacher explains the lesson.|La professeure explique la leçon.|Die Lehrerin erklärt die Lektion.|De lerares legt de les uit.
window|la ventana|window|la fenêtre|das Fenster|het raam|690,130
No mires por la ventana.|Don't look out of the window.|Ne regarde pas par la fenêtre.|Schau nicht aus dem Fenster.|Kijk niet uit het raam.
books|los libros|books|les livres|die Bücher|de boeken|76,384
Abrid los libros.|Open your books.|Ouvrez vos livres.|Macht eure Bücher auf.|Doe jullie boeken open.
desk|el pupitre|desk|le bureau|der Tisch|de tafel|404,540
Siéntate en tu pupitre.|Sit at your desk.|Assieds-toi à ton bureau.|Setz dich an deinen Tisch.|Ga aan je tafel zitten.
chair|la silla|chair|la chaise|der Stuhl|de stoel|196,476
Empuja la silla.|Push your chair in.|Range ta chaise.|Schieb den Stuhl ran.|Schuif je stoel aan.
notebook|el cuaderno|notebook|le cahier|das Heft|het schrift|362,430|340,462
Escribe en el cuaderno.|Write in your notebook.|Écris dans ton cahier.|Schreib in dein Heft.|Schrijf in je schrift.
pencil|el lápiz|pencil|le crayon|der Bleistift|het potlood|446,438|446,466
¿Me dejas un lápiz?|Can I borrow a pencil?|Tu me prêtes un crayon ?|Leihst du mir einen Bleistift?|Mag ik een potlood lenen?
rubber|la goma|rubber|la gomme|der Radiergummi|de gum|504,502|502,474
Bórralo con la goma.|Rub it out with the rubber.|Efface-le avec la gomme.|Radier es mit dem Radiergummi aus.|Gum het uit met de gum.
scissors|las tijeras|scissors|les ciseaux|die Schere|de schaar|252,430|268,458
Corta el papel con las tijeras.|Cut the paper with the scissors.|Coupe le papier avec les ciseaux.|Schneid das Papier mit der Schere.|Knip het papier met de schaar.
ruler|la regla|ruler|la règle|das Lineal|de liniaal|370,502|380,490
Haz una línea con la regla.|Draw a line with the ruler.|Trace une ligne avec la règle.|Zieh eine Linie mit dem Lineal.|Trek een lijn met de liniaal.
backpack|la mochila|backpack|le sac à dos|der Rucksack|de rugzak|662,560
La mochila pesa mucho.|The backpack is very heavy.|Le sac à dos est très lourd.|Der Rucksack ist sehr schwer.|De rugzak is heel zwaar.
bin|la papelera|bin|la corbeille|der Papierkorb|de prullenbak|738,502|756,526
Tira el papel a la papelera.|Throw the paper in the bin.|Jette le papier à la corbeille.|Wirf das Papier in den Papierkorb.|Gooi het papier in de prullenbak.` }],
}, {
  id: 'ropa', group: 'yo', title: 'La ropa | Clothes | Les vêtements | Die Kleidung | De kleren', thumb: [0, 0, 320, 208],
  drawings: [{ ...clothes, words: `
tshirt|la camiseta|T-shirt|le tee-shirt|das T-Shirt|het T-shirt
La camiseta es verde.|The T-shirt is green.|Le tee-shirt est vert.|Das T-Shirt ist grün.|Het T-shirt is groen.
trousers|los pantalones|trousers|le pantalon|die Hose|de broek
Los pantalones son azules.|The trousers are blue.|Le pantalon est bleu.|Die Hose ist blau.|De broek is blauw.
dress|el vestido|dress|la robe|das Kleid|de jurk
Lleva un vestido rojo.|She is wearing a red dress.|Elle porte une robe rouge.|Sie trägt ein rotes Kleid.|Ze draagt een rode jurk.
skirt|la falda|skirt|la jupe|der Rock|de rok
La falda es corta.|The skirt is short.|La jupe est courte.|Der Rock ist kurz.|De rok is kort.
jumper|el jersey|jumper|le pull|der Pullover|de trui
Ponte un jersey: hace frío.|Put on a jumper: it's cold.|Mets un pull : il fait froid.|Zieh einen Pullover an: Es ist kalt.|Doe een trui aan: het is koud.
coat|el abrigo|coat|le manteau|der Mantel|de jas
Cuelga el abrigo.|Hang up your coat.|Accroche ton manteau.|Häng deinen Mantel auf.|Hang je jas op.
jacket|la chaqueta|jacket|la veste|die Jacke|het jack
La chaqueta tiene dos bolsillos.|The jacket has two pockets.|La veste a deux poches.|Die Jacke hat zwei Taschen.|Het jack heeft twee zakken.
shirt|la camisa|shirt|la chemise|das Hemd|het overhemd
Plancho la camisa.|I'm ironing the shirt.|Je repasse la chemise.|Ich bügle das Hemd.|Ik strijk het overhemd.
shorts|los pantalones cortos|shorts|le short|die Shorts|de korte broek
En verano llevo pantalones cortos.|In summer I wear shorts.|En été, je porte un short.|Im Sommer trage ich Shorts.|In de zomer draag ik een korte broek.
pyjamas|el pijama|pyjamas|le pyjama|der Schlafanzug|de pyjama
Ponte el pijama.|Put your pyjamas on.|Mets ton pyjama.|Zieh deinen Schlafanzug an.|Doe je pyjama aan.
hat|el sombrero|hat|le chapeau|der Hut|de hoed
El sombrero protege del sol.|The hat protects you from the sun.|Le chapeau protège du soleil.|Der Hut schützt vor der Sonne.|De hoed beschermt tegen de zon.
cap|la gorra|cap|la casquette|die Kappe|de pet
Lleva la gorra al revés.|He wears his cap backwards.|Il porte sa casquette à l'envers.|Er trägt seine Kappe verkehrt herum.|Hij draagt zijn pet achterstevoren.
scarf|la bufanda|scarf|l'écharpe|der Schal|de sjaal
La bufanda es de lana.|The scarf is made of wool.|L'écharpe est en laine.|Der Schal ist aus Wolle.|De sjaal is van wol.
gloves|los guantes|gloves|les gants|die Handschuhe|de handschoenen
He perdido los guantes.|I've lost my gloves.|J'ai perdu mes gants.|Ich habe meine Handschuhe verloren.|Ik ben mijn handschoenen kwijt.
socks|los calcetines|socks|les chaussettes|die Socken|de sokken
Los calcetines tienen rayas.|The socks have stripes.|Les chaussettes ont des rayures.|Die Socken haben Streifen.|De sokken hebben strepen.
shoes|los zapatos|shoes|les chaussures|die Schuhe|de schoenen
Átate los zapatos.|Tie your shoes.|Attache tes chaussures.|Binde dir die Schuhe zu.|Strik je schoenen.
boots|las botas|boots|les bottes|die Stiefel|de laarzen
Llevo botas cuando llueve.|I wear boots when it rains.|Je porte des bottes quand il pleut.|Bei Regen trage ich Stiefel.|Ik draag laarzen als het regent.
belt|el cinturón|belt|la ceinture|der Gürtel|de riem
El cinturón es marrón.|The belt is brown.|La ceinture est marron.|Der Gürtel ist braun.|De riem is bruin.
tie|la corbata|tie|la cravate|die Krawatte|de stropdas
Mi padre lleva corbata.|My father wears a tie.|Mon père porte une cravate.|Mein Vater trägt eine Krawatte.|Mijn vader draagt een stropdas.
swimsuit|el bañador|swimsuit|le maillot de bain|der Badeanzug|het badpak
Mete el bañador en la maleta.|Put your swimsuit in the suitcase.|Mets ton maillot de bain dans la valise.|Pack deinen Badeanzug in den Koffer.|Doe je badpak in de koffer.` }],
}, {
  id: 'fruta', group: 'comida', title: 'Fruta y verdura | Fruit and vegetables | Fruits et légumes | Obst und Gemüse | Groente en fruit', thumb: [0, 0, 320, 208],
  drawings: [{ ...produce, words: `
apple|la manzana|apple|la pomme|der Apfel|de appel
Me como una manzana al día.|I eat an apple a day.|Je mange une pomme par jour.|Ich esse einen Apfel am Tag.|Ik eet een appel per dag.
pear|la pera|pear|la poire|die Birne|de peer
La pera está madura.|The pear is ripe.|La poire est mûre.|Die Birne ist reif.|De peer is rijp.
banana|el plátano|banana|la banane|die Banane|de banaan
Al mono le gusta el plátano.|The monkey likes the banana.|Le singe aime la banane.|Der Affe mag die Banane.|De aap lust de banaan graag.
orange|la naranja|orange|l'orange|die Orange|de sinaasappel
Pelo una naranja.|I'm peeling an orange.|J'épluche une orange.|Ich schäle eine Orange.|Ik pel een sinaasappel.
strawberry|la fresa|strawberry|la fraise|die Erdbeere|de aardbei
La fresa es muy dulce.|The strawberry is very sweet.|La fraise est très sucrée.|Die Erdbeere ist sehr süß.|De aardbei is heel zoet.
grapes|las uvas|grapes|le raisin|die Trauben|de druiven
Lava las uvas.|Wash the grapes.|Lave le raisin.|Wasch die Trauben.|Was de druiven.
cherry|la cereza|cherry|la cerise|die Kirsche|de kers
Hay una cereza en la tarta.|There is a cherry on the cake.|Il y a une cerise sur le gâteau.|Auf der Torte ist eine Kirsche.|Er zit een kers op de taart.
watermelon|la sandía|watermelon|la pastèque|die Wassermelone|de watermeloen
En verano comemos sandía.|In summer we eat watermelon.|En été, on mange de la pastèque.|Im Sommer essen wir Wassermelone.|In de zomer eten we watermeloen.
pineapple|la piña|pineapple|l'ananas|die Ananas|de ananas
La piña pincha.|The pineapple is prickly.|L'ananas pique.|Die Ananas ist stachelig.|De ananas prikt.
lemon|el limón|lemon|le citron|die Zitrone|de citroen
El limón es ácido.|The lemon is sour.|Le citron est acide.|Die Zitrone ist sauer.|De citroen is zuur.
tomato|el tomate|tomato|la tomate|die Tomate|de tomaat
Corta el tomate.|Cut the tomato.|Coupe la tomate.|Schneid die Tomate.|Snijd de tomaat.
carrot|la zanahoria|carrot|la carotte|die Karotte|de wortel
El conejo come una zanahoria.|The rabbit is eating a carrot.|Le lapin mange une carotte.|Das Kaninchen frisst eine Karotte.|Het konijn eet een wortel.
potato|la patata|potato|la pomme de terre|die Kartoffel|de aardappel
Pela la patata.|Peel the potato.|Épluche la pomme de terre.|Schäl die Kartoffel.|Schil de aardappel.
onion|la cebolla|onion|l'oignon|die Zwiebel|de ui
La cebolla me hace llorar.|The onion makes me cry.|L'oignon me fait pleurer.|Die Zwiebel bringt mich zum Weinen.|Van de ui moet ik huilen.
pepper|el pimiento|pepper|le poivron|die Paprika|de paprika
El pimiento es amarillo.|The pepper is yellow.|Le poivron est jaune.|Die Paprika ist gelb.|De paprika is geel.
lettuce|la lechuga|lettuce|la laitue|der Kopfsalat|de sla
La lechuga está fresca.|The lettuce is fresh.|La laitue est fraîche.|Der Kopfsalat ist frisch.|De sla is vers.
cucumber|el pepino|cucumber|le concombre|die Gurke|de komkommer
Pon pepino en la ensalada.|Put cucumber in the salad.|Mets du concombre dans la salade.|Gib Gurke in den Salat.|Doe komkommer in de salade.
corn|el maíz|sweetcorn|le maïs|der Mais|de mais
El maíz es amarillo.|The sweetcorn is yellow.|Le maïs est jaune.|Der Mais ist gelb.|De mais is geel.
peas|los guisantes|peas|les petits pois|die Erbsen|de erwten
Los guisantes son verdes.|Peas are green.|Les petits pois sont verts.|Erbsen sind grün.|Erwten zijn groen.
garlic|el ajo|garlic|l'ail|der Knoblauch|de knoflook
La salsa lleva ajo.|The sauce has garlic in it.|Il y a de l'ail dans la sauce.|In der Soße ist Knoblauch.|Er zit knoflook in de saus.` }],
}];
