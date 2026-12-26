import { C, E, L, M, P, R, T, at, blob, flip, person, rod } from '../draw.mjs';
import { backpack, ball, bench, bush, cloud, clock, cup, pine, suitcase, sun, tree, wheel } from '../things.mjs';
import { crab, dolphin, starfish } from './17-fauna.mjs';
import { plane, sailing, train } from '../vehicles.mjs';

const board = (x, y, w, h, rows) => R(x, y, w, h, 6, C.ink, C.dark, 3) + rows.map((r, i) => T(x + w / 2, y + 28 + i * 23, r.replace(/ {2,}/g, '\u2003'), 18, '#ffd76a', 700)).join('');
const capHat = (f = C.blueD) => E(0, -214, 26, 10, f, C.dark, 2) + P('M-27,-212Q-32,-232 0,-234Q32,-232 27,-212Q0,-222 -27,-212Z', f, C.dark, 2) + E(0, -222, 4, 4, C.sun);

function airport() {
  let s = R(0, 0, 800, 600, 0, '#f3efe6');
  // Outside, through the big windows
  s += R(0, 0, 800, 306, 0, '#cfe9f6') + at(90, 50, cloud(), 0.8) + at(480, 40, cloud(), 0.7) + R(0, 214, 800, 92, 0, C.leafL) + P('M0,248H800V292H0Z', '#7f8a8c', C.steelD, 1.6) + L('M20,270H790', C.white, 4, 'stroke-dasharray="34 24"');
  s += at(706, 246, P('M-14,0L-10,-130H10L14,0Z', C.steel, C.steelD, 2.4) + P('M-34,-130H34L26,-164H-26Z', C.sky, C.skyD, 2.6) + L('M-10,-130L-8,-164M12,-130L9,-164', C.steelD, 2) + R(-32, -174, 64, 11, 3, C.red, C.redD, 2.2) + L('M0,-174V-200', C.steelD, 4) + E(0, -202, 4, 4, C.red));
  s += at(214, 292, plane() + at(-44, -12, L('M0,-12V0', C.steelD, 4) + E(0, 4, 5, 5, C.ink)) + at(18, -12, L('M0,-12V0', C.steelD, 4) + E(-5, 4, 5, 5, C.ink) + E(6, 4, 5, 5, C.ink)), 2.05);
  s += at(300, 74, `<g transform="rotate(16)">${flip(plane())}</g>`, 0.6);
  s += L('M0,3H800', C.steelD, 8) + L('M392,0V306M606,0V306', C.steelM, 10) + R(0, 298, 800, 14, 0, C.steelM, C.steelD, 2);
  s += R(0, 312, 800, 288, 0, '#efe8da') + L('M0,430H800M0,520H800M130,312L60,600M330,312L300,600M530,312L560,600M720,312L790,600', '#dccfb6', 2);
  s += L('M430,0V24M560,0V24', C.steelD, 4) + board(410, 22, 176, 90, ['✈  10:25   B 4', '✈  11:40   A 7', '✈  12:05   C 2']);
  // Gate
  s += at(720, 312, R(-52, 0, 104, 6, 0, C.steelM)) + R(640, 322, 150, 10, 3, C.sun, C.sunD, 2) + E(664, 354, 24, 24, C.sun, C.sunD, 3) + T(664, 362, 'B4', 22, C.ink, 800) + R(706, 332, 76, 116, 3, C.steel, C.steelD, 2.6) + R(714, 340, 28, 104, 1, C.sky, C.skyD, 1.8) + R(746, 340, 28, 104, 1, C.sky, C.skyD, 1.8);
  // Check-in desk with the belt
  s += at(108, 448, person({ hair: 'fair', cut: 'bun', shirt: C.blue, shirtD: C.blueD }) + P('M-10,-146L0,-130L10,-146Z', C.red, C.redD), 0.8);
  s += R(26, 360, 170, 96, 6, C.green, C.greenD, 2.8) + R(18, 350, 186, 14, 4, C.white, C.greenD, 2.4) + R(142, 316, 44, 34, 3, C.ink, C.dark, 2) + L('M164,350V346', C.ink, 7) + at(74, 408, plane(), 0.44);
  s += R(204, 434, 122, 22, 8, C.ink, C.dark, 2.4) + L('M218,445H312', C.steelM, 3, 'stroke-dasharray="8 8"') + at(262, 434, suitcase(C.violet, C.violetD), 0.86);
  // Travellers
  s += at(414, 572, person({ hair: 'brown', shirt: C.orange, shirtD: C.orangeD, long: 1 }), 1.02) + at(486, 572, suitcase(C.red, C.redD) + L('M0,-74V-100M-10,-100H10', C.ink, 4), 0.94);
  s += at(588, 566, person({ skin: 1, hair: 'black', shirt: C.white, shirtD: C.steelD, trousers: C.blueD, trousersD: C.dark }) + P('M-4,-146H4L5,-108L0,-102L-5,-108Z', C.ink, C.dark) + capHat() + M(L('M22,-142H34', C.sun, 4)), 1.02);
  // Trolley with luggage
  s += at(306, 582, L('M-48,-92H-34L-22,-14H50', C.steelD, 7) + at(-22, -6, wheel(8)) + at(44, -6, wheel(8)) + at(14, -15, suitcase(C.sea, C.seaD), 0.8) + at(16, -72, backpack(C.sun, C.sunD), 0.5));
  // Passport and boarding pass, large
  s += R(26, 486, 74, 96, 6, C.redD, '#5b1414', 2.6) + E(63, 526, 17, 17, 'none', C.sun, 3) + L('M46,526H80M63,509V543M52,514Q63,522 74,514M52,538Q63,530 74,538', C.sun, 1.8) + L('M46,560H80', C.sun, 4);
  s += `<g transform="rotate(-7 178 536)">${R(118, 502, 124, 62, 6, C.white, C.blueD, 2.6) + P('M118,508Q118,502 124,502H236Q242,502 242,508V518H118Z', C.blue, C.blueD, 2) + L('M206,520V562', C.blueD, 2, 'stroke-dasharray="4 5"') + at(162, 552, plane(), 0.34) + L('M214,530V554M220,530V554M225,530V554M232,530V554', C.ink, 2.6)}</g>`;
  s += at(728, 578, [0, 1, 2].map((i) => at(-44 + i * 44, 0, R(-19, -66, 38, 38, 6, C.blue, C.blueD, 2.2) + R(-20, -34, 40, 12, 4, C.blueL, C.blueD, 2.2))).join('') + L('M-66,-20H66M-50,-20V0M50,-20V0', C.steelD, 6));
  return s;
}

function station() {
  let s = R(0, 0, 800, 600, 0, '#f7ecd6') + R(0, 0, 800, 60, 0, '#6f8f8a') + [...Array(9).keys()].map((i) => L(`M${i * 100},60L${i * 100 + 50},4L${i * 100 + 100},60`, '#4f6d68', 5)).join('') + R(0, 56, 800, 12, 0, '#4f6d68', '#33504a', 2);
  // Ticket office, café, stairs
  s += R(24, 126, 168, 178, 5, C.wood, C.woodD, 2.8) + R(44, 146, 128, 82, 4, C.sky, C.woodD, 2.6) + `<clipPath id="office"><rect x="46" y="148" width="124" height="78"/></clipPath><g clip-path="url(#office)">${at(108, 316, person({ hair: 'grey', cut: 'bun', glasses: 1, shirt: C.green, shirtD: C.greenD }), 0.78)}</g>` + R(34, 226, 148, 14, 3, C.woodM, C.woodD, 2.4) + R(76, 252, 64, 30, 3, C.white, C.redD, 2.4) + L('M118,254V280', C.redD, 2, 'stroke-dasharray="4 4"') + L('M84,262H108M84,271H102', C.redD, 3);
  s += R(214, 150, 76, 154, 5, C.red, C.redD, 2.8) + R(226, 164, 52, 38, 3, '#a9e0b0', C.dark, 2.2) + [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => R(228 + c * 11, 212 + r * 11, 8, 8, 1, C.white))).join('') + R(266, 212, 8, 26, 2, C.ink) + R(230, 258, 44, 16, 3, C.ink, C.dark, 2) + P('M240,262H264V284H240Z', C.white, C.steelD, 1.8);
  s += board(318, 106, 190, 96, ['10:15   3', '10:40   1', '11:05   2']) + L('M350,68V106M476,68V106', C.steelD, 4);
  s += L('M566,68V92', C.steelD, 5) + at(566, 128, clock(36, 10, 10));
  s += R(626, 108, 160, 196, 4, '#fdeee4', C.woodD, 2.8) + P('M618,108H794L786,146Q774,158 762,146Q750,158 738,146Q726,158 714,146Q702,158 690,146Q678,158 666,146Q654,158 642,146L626,146Z', C.red, C.redD, 2.4) + R(642, 226, 128, 78, 3, C.woodM, C.woodD, 2.4) + R(636, 216, 140, 12, 3, C.white, C.woodD, 2.2) + at(672, 214, cup(), 0.8) + at(712, 214, cup(C.sun, C.sunD), 0.8) + R(738, 186, 30, 29, 3, C.steelM, C.steelD, 2);
  // Platform
  s += R(0, 304, 800, 110, 0, '#d9cdb8') + L('M0,304H800', C.woodD, 2) + R(0, 398, 800, 16, 0, C.sun, C.sunD, 2);
  s += R(0, 414, 800, 186, 0, '#8f867b') + [...Array(17).keys()].map((i) => R(4 + i * 48, 556, 26, 34, 2, C.brown, C.brownD, 1.6)).join('') + L('M0,564H800M0,584H800', C.steelD, 7) + L('M0,563H800M0,583H800', C.steel, 3);
  // The train
  s += at(334, 572, P('M-300,-20V-60Q-280,-132 -196,-138H466V-20Z', C.green, C.greenD, 3) + P('M-272,-66Q-250,-118 -204,-122V-66Z', C.sky, C.skyD, 2.4) + [-174, -112, 8, 70, 190, 252, 372].map((x) => R(x, -122, 52, 48, 5, C.sky, C.skyD, 2.2)).join('') + [-50, 132, 314].map((x) => R(x, -126, 48, 104, 4, C.sun, C.sunD, 2.4) + R(x + 6, -118, 15, 44, 2, C.sky, C.skyD, 1.6) + R(x + 27, -118, 15, 44, 2, C.sky, C.skyD, 1.6) + L(`M${x + 24},-126V-22`, C.sunD, 2)).join('') + L('M-294,-52H-54M4,-52H128M184,-52H310M366,-52H466', C.white, 7) + E(-286, -34, 8, 7, '#ffe08a', C.sunD, 2) + [-250, -208, -20, 22, 160, 202, 340, 382].map((x) => at(x, -10, wheel(17))).join(''));
  // People and luggage on the platform
  s += at(356, 404, person({ skin: 2, hair: 'black', cut: 'curly', shirt: C.sea, shirtD: C.seaD, skirt: 1, trousers: C.violet, trousersD: C.violetD }), 0.72) + at(408, 404, suitcase(), 0.82);
  s += at(558, 404, person({ hair: 'brown', beard: 1, shirt: C.redD, shirtD: '#5b1414', trousers: C.ink, trousersD: C.dark, long: 1 }) + capHat(C.redD) + L('M44,-96V-120', C.ink, 4) + E(46, -128, 10, 10, C.green, C.greenD, 2.4), 0.76);
  s += at(100, 392, bench(), 1.25) + at(192, 392, backpack(), 0.6);
  return s;
}

const palm = () => L('M0,0Q12,-60 -4,-128', C.brownD, 17) + L('M0,0Q12,-60 -4,-128', '#a9745c', 13) + L('M-2,-20l14,-4M0,-44l14,-4M0,-68l13,-4M-3,-92l12,-5', C.brownD, 2.2) + ['M-4,-128Q-44,-156 -78,-116Q-44,-132 -4,-122Z', 'M-4,-128Q-50,-184 -84,-162Q-44,-160 -6,-122Z', 'M-4,-128Q-20,-192 10,-198Q6,-162 2,-126Z', 'M-4,-128Q40,-182 78,-154Q38,-154 0,-122Z', 'M-4,-128Q42,-150 70,-106Q38,-126 -4,-120Z'].map((d) => P(d, C.leaf, C.leafD, 2.2)).join('') + E(-8, -120, 8, 8, C.brown, C.brownD) + E(7, -118, 8, 8, C.brown, C.brownD);
function beach() {
  let s = R(0, 0, 800, 180, 0, '#cfe9f6') + at(660, 54, sun(), 0.95) + at(300, 44, cloud(), 0.85) + at(500, 74, cloud(), 0.55);
  s += R(0, 176, 800, 200, 0, C.sea) + L('M0,176H800', C.seaD, 2) + L('M40,206q12,-8 24,0t24,0M420,200q12,-8 24,0t24,0M640,222q12,-8 24,0t24,0M200,240q12,-8 24,0t24,0', '#bfe6f3', 4);
  s += P('M560,178Q600,132 640,150Q680,118 740,178Z', '#7fae7a', C.leafD, 2) + at(196, 222, sailing(), 1.12) + at(470, 232, dolphin(), 0.7);
  // The wave and the shore
  s += P('M0,310Q50,250 128,262Q176,276 164,306Q146,290 118,300Q96,320 130,340H0Z', '#7fc4de', C.seaD, 2.2) + L('M20,316Q60,274 116,276M34,328Q64,296 96,300', C.white, 4);
  s += P('M0,344Q90,322 180,344T380,342T590,344T800,336V600H0Z', '#f6e0a0', C.sunD, 1.8) + L('M0,344Q90,322 180,344T380,342T590,344T800,336', C.white, 9);
  s += [[60, 420], [300, 392], [430, 440], [610, 400], [720, 470], [240, 590], [500, 590], [390, 540], [40, 540]].map(([x, y]) => E(x, y, 2.6, 2, '#d9b866')).join('');
  // Lifeguard's tower, palm
  s += at(700, 420, L('M-40,0L-28,-96M40,0L28,-96M-37,-30H37M-33,-60H33', C.woodD, 8) + L('M-40,0L-28,-96M40,0L28,-96M-37,-30H37M-33,-60H33', C.wood, 4.6) + R(-40, -104, 80, 12, 3, C.woodM, C.woodD, 2.2) + at(0, -96, person({ skin: 1, hair: 'black', shirt: C.red, shirtD: C.redD, trousers: C.red, trousersD: C.redD }), 0.46) + L('M-38,-104V-196M38,-104V-196', C.woodD, 5) + P('M-54,-192L0,-222L54,-192Z', C.red, C.redD, 2.4));
  s += at(596, 398, palm(), 0.95);
  // Umbrella, towel, bag, castle, bucket and spade
  s += at(196, 494, `<g transform="rotate(-8)">${L('M0,0V-150', C.woodD, 8) + L('M0,0V-150', C.wood, 4.6) + P('M-96,-112Q-76,-182 0,-184Q76,-182 96,-112Q72,-124 48,-112Q24,-124 0,-112Q-24,-124 -48,-112Q-72,-124 -96,-112Z', C.red, C.redD, 2.6) + P('M-48,-112Q-38,-170 0,-184Q38,-170 48,-112Q24,-124 0,-112Q-24,-124 -48,-112Z', C.white, C.redD, 2) + P('M0,-112Q-12,-160 0,-184Q12,-160 0,-112Z', C.red, C.redD, 1.6) + E(0, -186, 5, 5, C.red, C.redD)}</g>`);
  s += P('M84,508H262L300,560H50Z', C.sea, C.seaD, 2.6) + P('M118,508H146L124,560H90ZM178,508H206L212,560H178Z', C.white) + L('M50,560l-4,8M80,560v8M112,560v8M144,560v8M176,560v8M208,560v8M240,560v8M272,560v8M300,560l4,8', C.seaD, 2.4);
  s += at(284, 508, P('M-34,-54H34L28,0H-28Z', C.sun, C.sunD, 2.6) + L('M-18,-54Q-18,-88 0,-88Q18,-88 18,-54', C.sunD, 6) + P('M-31,-34H31L29,-16H-29Z', C.white));
  s += at(456, 520, P('M-70,0L-60,-46H-46V-60H-36V-50H-24V-60H-14V-46H14V-60H24V-50H36V-60H46V-46H60L70,0Z', '#e6bd5c', C.sunD, 2.8) + P('M-22,-46V-92H-12V-84H-5V-92H5V-84H12V-92H22V-46Z', '#efc96c', C.sunD, 2.6) + P('M-11,0V-18Q0,-34 11,-18V0Z', C.sunD) + L('M0,-92V-122', C.brownD, 3.4) + P('M0,-122L24,-113L0,-104Z', C.red, C.redD, 1.8) + E(-42, -26, 5, 6, C.sunD) + E(42, -26, 5, 6, C.sunD));
  s += at(566, 552, P('M-24,-46H24L18,0H-18Z', C.green, C.greenD, 2.6) + L('M-22,-46Q0,-80 22,-46', C.greenD, 5) + E(0, -46, 24, 6, C.greenD)) + at(626, 560, `<g transform="rotate(28)">${L('M0,-22V-72M-9,-72H9', C.blueD, 9) + L('M0,-22V-72M-9,-72H9', C.blue, 5) + P('M-13,-26H13V-4Q0,14 -13,-4Z', C.blue, C.blueD, 2.2)}</g>`);
  s += at(722, 526, ball(26)) + at(408, 580, starfish(), 0.52) + at(680, 578, crab(), 0.52);
  s += at(498, 578, P('M-20,14H20L22,2Q16,-26 0,-28Q-16,-26 -22,2Z', '#f8cdbb', '#b0675c', 2.4) + L('M0,12V-27M-6,12L-14,-16M6,12L14,-16', '#b0675c', 2), 0.9);
  s += at(338, 534, M(E(17, 0, 15, 12, C.ink, C.dark, 2.4) + E(12, -4, 4, 3, '#8d9a97') + L('M31,-3L44,-10', C.ink, 4)) + L('M-4,-2Q0,-6 4,-2', C.ink, 4));
  return s;
}

function mountain() {
  let s = R(0, 0, 800, 600, 0, '#cfe9f6') + at(96, 62, sun(), 0.9) + at(330, 52, cloud(), 0.85) + at(700, 60, cloud(), 0.75);
  // Range with snow, waterfall and cave
  s += P('M330,300L470,120L560,220L640,150L800,300Z', '#a8b8bd', '#6a7a82', 2.2) + P('M470,120L500,154L484,164L470,152L456,168L440,158ZM640,150L664,172L648,182L638,174L622,184L612,174Z', C.white, '#6a7a82', 1.6);
  s += P('M60,320L280,60L500,320Z', '#8f9ea6', '#4f5f68', 2.8) + P('M280,60L340,131L318,150L300,128L282,156L262,132L240,154L218,133Z', C.white, '#4f5f68', 2.2) + L('M176,250l22,-28M352,260l-18,-30M400,300l-20,-24', '#6f7f88', 3);
  s += R(60, 312, 740, 50, 0, '#8f9ea6');
  s += P('M288,206H316Q312,262 320,320H280Q290,262 288,206Z', '#a9daee', C.seaD, 2) + L('M296,214V310M306,214V312', C.white, 3.4);
  s += P('M392,322Q392,268 420,268Q450,268 450,322Z', '#2b3230', C.dark, 2);
  // Hills, wood and fields
  s += P('M0,330Q120,262 262,316T560,306T800,290V600H0Z', '#a9d68f', C.leafD, 2);
  s += [[506, 330, 0.72], [548, 322, 0.86], [594, 330, 0.76], [636, 320, 0.94], [684, 330, 0.8], [730, 322, 0.98], [776, 332, 0.8], [530, 350, 0.8], [574, 352, 0.92], [622, 352, 0.82], [666, 354, 0.94], [712, 354, 0.86], [758, 358, 0.96]].map(([x, y, k]) => at(x, y, pine(), k)).join('');
  s += P('M0,400Q60,350 150,352L188,400Q90,420 0,470Z', '#f1d27a', C.sunD, 2) + L('M12,406Q70,366 144,362M8,432Q80,386 164,376M20,446Q100,404 178,392', C.sunD, 1.8);
  // River from the waterfall to the lake
  s += P('M282,316H320Q360,370 300,410Q250,450 330,492L250,520Q150,452 236,392Q300,350 282,316Z', C.sea, C.seaD, 2.4) + E(226, 536, 200, 52, C.sea, C.seaD, 2.6) + L('M150,520q10,-7 20,0t20,0M250,552q10,-7 20,0t20,0M90,546q10,-7 20,0t20,0', '#bfe6f3', 4);
  // Bridge
  s += at(270, 420, P('M-74,10Q0,-46 74,10V24Q0,-28 -74,24Z', C.woodM, C.woodD, 2.6) + L('M-70,8V-22M-36,-10V-40M0,-18V-48M36,-10V-40M70,8V-22M-70,-22Q0,-74 70,-22', C.woodD, 6));
  // Path, tent, fire, hiker, signpost, rock
  s += P('M470,600Q520,500 620,460T800,404V430Q700,460 650,490T560,600Z', '#ecd6a4', C.woodD, 2);
  s += at(466, 470, P('M-72,0L0,-88L72,0Z', C.orange, C.orangeD, 2.8) + P('M0,-88L72,0H98L24,-86Z', '#d9722a', C.orangeD, 2.6) + P('M-22,0L0,-62L22,0Z', C.ink, C.dark, 2) + P('M0,-62L22,0L34,-6Z', '#ffc08a', C.orangeD, 1.8));
  s += at(436, 540, L('M-24,0L24,-12M-24,-12L24,0', C.brownD, 12) + L('M-24,0L24,-12M-24,-12L24,0', C.brown, 8) + P('M-20,-10Q-26,-34 -6,-54Q-4,-40 6,-36Q8,-48 4,-62Q30,-40 20,-10Q0,-2 -20,-10Z', C.orange, C.orangeD, 2.4) + P('M-9,-10Q-12,-26 0,-36Q14,-24 10,-10Z', C.sun));
  s += at(722, 566, person({ hair: 'red', cut: 'tails', shirt: C.green, shirtD: C.greenD, trousers: '#a9784a', trousersD: C.brownD, shoes: C.brown }) + L('M-15,-148V-92M15,-148V-92', C.redD, 6) + L('M40,-84L52,0', C.woodD, 5), 0.86);
  s += at(596, 574, L('M0,0V-104', C.woodD, 10) + L('M0,0V-104', C.wood, 6) + P('M-40,-96H28L42,-84L28,-72H-40Z', C.wood, C.woodD, 2.4) + P('M40,-66H-26L-40,-54L-26,-42H40Z', C.wood, C.woodD, 2.4) + at(-6, -76, P('M-16,0L0,-16L16,0Z', '#6f7f88')) + at(6, -46, P('M-14,0L0,-15L14,0Z', C.orange)));
  s += at(772, 582, P(blob([[-34, 6], [-28, -22], [-4, -36], [22, -26], [36, 6]]), '#a39a90', '#5b534c', 2.6) + L('M-12,-20l10,8M8,-14l8,10', '#5b534c', 2.4)) + at(36, 508, bush(), 1);
  s += at(74, 322, tree(), 0.7) + at(28, 334, tree(C.leafL, C.leafD), 0.6);
  return s;
}

export default [
  {
    id: 'aeropuerto', group: 'calle', title: 'El aeropuerto | The airport | L\'aéroport | Der Flughafen | De luchthaven', thumb: [20, 130, 420, 273],
    drawings: [{ draw: airport, words: `
plane|el avión|plane|l'avion|das Flugzeug|het vliegtuig|190,180
El avión sale a las diez.|The plane leaves at ten.|L'avion part à dix heures.|Das Flugzeug fliegt um zehn ab.|Het vliegtuig vertrekt om tien uur.
runway|la pista|runway|la piste|die Landebahn|de landingsbaan|520,272
El avión está en la pista.|The plane is on the runway.|L'avion est sur la piste.|Das Flugzeug steht auf der Landebahn.|Het vliegtuig staat op de landingsbaan.
tower|la torre de control|control tower|la tour de contrôle|der Tower|de verkeerstoren|702,188
Desde la torre de control se ve todo.|You can see everything from the control tower.|De la tour de contrôle, on voit tout.|Vom Tower aus sieht man alles.|Vanuit de verkeerstoren zie je alles.
screen|la pantalla|screen|l'écran|der Bildschirm|het scherm|498,128
Mira la hora en la pantalla.|Check the time on the screen.|Regarde l'heure sur l'écran.|Schau auf den Bildschirm.|Kijk op het scherm.
desk|el mostrador|check-in desk|le comptoir|der Schalter|de balie|112,440
Hay cola en el mostrador.|There is a queue at the check-in desk.|Il y a la queue au comptoir.|Am Schalter ist eine Schlange.|Er staat een rij bij de balie.
gate|la puerta de embarque|gate|la porte d'embarquement|das Gate|de gate|698,466
Vamos a la puerta de embarque.|We're going to the gate.|On va à la porte d'embarquement.|Wir gehen zum Gate.|We gaan naar de gate.
passenger|el pasajero|passenger|le passager|der Passagier|de passagier|414,488
El pasajero espera su vuelo.|The passenger is waiting for his flight.|Le passager attend son vol.|Der Passagier wartet auf seinen Flug.|De passagier wacht op zijn vlucht.
pilot|el piloto|pilot|le pilote|der Pilot|de piloot|590,534
El piloto lleva gorra.|The pilot wears a cap.|Le pilote porte une casquette.|Der Pilot trägt eine Mütze.|De piloot draagt een pet.
suitcase|la maleta|suitcase|la valise|der Koffer|de koffer|492,584
Mi maleta pesa mucho.|My suitcase is very heavy.|Ma valise est très lourde.|Mein Koffer ist sehr schwer.|Mijn koffer is erg zwaar.
trolley|el carrito|luggage trolley|le chariot|der Gepäckwagen|de bagagekar|318,583
Pon las bolsas en el carrito.|Put the bags on the luggage trolley.|Mets les sacs sur le chariot.|Stell die Taschen auf den Gepäckwagen.|Zet de tassen op de bagagekar.
passport|el pasaporte|passport|le passeport|der Reisepass|het paspoort|62,583
No olvides el pasaporte.|Don't forget your passport.|N'oublie pas ton passeport.|Vergiss den Reisepass nicht.|Vergeet je paspoort niet.
ticket|la tarjeta de embarque|boarding pass|la carte d'embarquement|die Bordkarte|de instapkaart|182,486
Enseña la tarjeta de embarque.|Show your boarding pass.|Montre ta carte d'embarquement.|Zeig deine Bordkarte.|Laat je instapkaart zien.
seats|los asientos|seats|les sièges|die Sitze|de stoelen|728,583
Los asientos están libres.|The seats are free.|Les sièges sont libres.|Die Sitze sind frei.|De stoelen zijn vrij.` }],
  },
  {
    id: 'estacion', group: 'calle', title: 'La estación de tren | The train station | La gare | Der Bahnhof | Het station', thumb: [20, 330, 415, 270],
    drawings: [{ draw: station, words: `
office|la taquilla|ticket office|le guichet|der Fahrkartenschalter|het loket|108,112
La taquilla abre a las ocho.|The ticket office opens at eight.|Le guichet ouvre à huit heures.|Der Fahrkartenschalter öffnet um acht.|Het loket gaat om acht uur open.
ticket|el billete|ticket|le billet|die Fahrkarte|het kaartje|108,300|108,270
Compra un billete de ida y vuelta.|Buy a return ticket.|Achète un billet aller-retour.|Kauf eine Fahrkarte hin und zurück.|Koop een kaartje heen en terug.
machine|la máquina de billetes|ticket machine|le distributeur|der Automat|de kaartautomaat|258,136
La máquina de billetes acepta monedas.|The ticket machine takes coins.|Le distributeur accepte les pièces.|Der Automat nimmt Münzen.|De kaartautomaat neemt munten aan.
board|el panel de horarios|departure board|le panneau des départs|die Anzeigetafel|het vertrekbord|412,216
Mira el andén en el panel de horarios.|Check the platform on the departure board.|Regarde le quai sur le panneau des départs.|Schau auf die Anzeigetafel.|Kijk op het vertrekbord.
clock|el reloj|clock|l'horloge|die Uhr|de klok|566,180
El reloj de la estación es muy grande.|The station clock is very big.|L'horloge de la gare est très grande.|Die Uhr im Bahnhof ist sehr groß.|De klok op het station is heel groot.
cafe|la cafetería|café|le café|das Café|het café|704,260
Te espero en la cafetería.|I'll wait for you in the café.|Je t'attends au café.|Ich warte im Café auf dich.|Ik wacht op je in het café.
passenger|la viajera|passenger|la voyageuse|die Reisende|de reizigster|352,320
La viajera sube al tren.|The passenger gets on the train.|La voyageuse monte dans le train.|Die Reisende steigt in den Zug.|De reizigster stapt in de trein.
inspector|el revisor|ticket inspector|le contrôleur|der Schaffner|de conducteur|560,316
El revisor pide los billetes.|The ticket inspector asks for the tickets.|Le contrôleur demande les billets.|Der Schaffner kontrolliert die Fahrkarten.|De conducteur controleert de kaartjes.
bench|el banco|bench|le banc|die Bank|de bank|100,350
Siéntate en el banco.|Sit on the bench.|Assieds-toi sur le banc.|Setz dich auf die Bank.|Ga op de bank zitten.
luggage|el equipaje|luggage|les bagages|das Gepäck|de bagage|440,372
No dejes el equipaje solo.|Don't leave your luggage alone.|Ne laisse pas tes bagages sans surveillance.|Lass das Gepäck nicht allein.|Laat je bagage niet alleen.
platform|el andén|platform|le quai|der Bahnsteig|het perron|698,366
El tren sale del andén tres.|The train leaves from platform three.|Le train part du quai trois.|Der Zug steht am Bahnsteig drei.|De trein vertrekt van het derde perron.
train|el tren|train|le train|der Zug|de trein|210,522
El tren llega puntual.|The train is on time.|Le train est à l'heure.|Der Zug ist pünktlich.|De trein is op tijd.
door|la puerta del vagón|train door|la porte du train|die Zugtür|de treindeur|490,522
Se abre la puerta del vagón.|The train door opens.|La porte du train s'ouvre.|Die Zugtür geht auf.|De treindeur gaat open.
track|la vía|track|la voie|das Gleis|het spoor|748,584
No cruces la vía.|Don't cross the track.|Ne traverse pas la voie.|Geh nicht über das Gleis.|Steek het spoor niet over.` }],
  },
  {
    id: 'playa', group: 'ocio', title: 'La playa | The beach | La plage | Der Strand | Het strand', thumb: [80, 290, 480, 310],
    drawings: [{ draw: beach, words: `
sun|el sol|sun|le soleil|die Sonne|de zon|660,54
El sol quema mucho.|The sun is very strong.|Le soleil tape fort.|Die Sonne brennt.|De zon brandt.
sea|el mar|sea|la mer|das Meer|de zee|360,276
El mar está tranquilo.|The sea is calm.|La mer est calme.|Das Meer ist ruhig.|De zee is rustig.
wave|la ola|wave|la vague|die Welle|de golf|74,298
Viene una ola enorme.|A huge wave is coming.|Une énorme vague arrive.|Eine riesige Welle kommt.|Er komt een enorme golf aan.
boat|el velero|sailing boat|le voilier|das Segelboot|de zeilboot|196,96
El velero se aleja.|The sailing boat is moving away.|Le voilier s'éloigne.|Das Segelboot fährt weg.|De zeilboot vaart weg.
island|la isla|island|l'île|die Insel|het eiland|670,192
Vamos nadando hasta la isla.|We're swimming to the island.|On nage jusqu'à l'île.|Wir schwimmen bis zur Insel.|We zwemmen naar het eiland.
umbrella|la sombrilla|beach umbrella|le parasol|der Sonnenschirm|de parasol|176,356
Ponte debajo de la sombrilla.|Sit under the beach umbrella.|Mets-toi sous le parasol.|Setz dich unter den Sonnenschirm.|Ga onder de parasol zitten.
towel|la toalla|towel|la serviette|das Handtuch|de handdoek|160,540
La toalla está llena de arena.|The towel is full of sand.|La serviette est pleine de sable.|Das Handtuch ist voller Sand.|De handdoek zit vol zand.
bag|la bolsa|beach bag|le sac de plage|die Strandtasche|de strandtas|296,440
La crema está en la bolsa.|The sun cream is in the beach bag.|La crème est dans le sac de plage.|Die Sonnencreme ist in der Strandtasche.|De zonnebrand zit in de strandtas.
sunglasses|las gafas de sol|sunglasses|les lunettes de soleil|die Sonnenbrille|de zonnebril|314,562
¿Dónde están mis gafas de sol?|Where are my sunglasses?|Où sont mes lunettes de soleil ?|Wo ist meine Sonnenbrille?|Waar is mijn zonnebril?
castle|el castillo de arena|sandcastle|le château de sable|die Sandburg|het zandkasteel|456,494
Una ola rompió el castillo de arena.|A wave broke the sandcastle.|Une vague a cassé le château de sable.|Eine Welle hat die Sandburg zerstört.|Een golf heeft het zandkasteel kapotgemaakt.
palm|la palmera|palm tree|le palmier|die Palme|de palmboom|586,250
Hay un coco en la palmera.|There is a coconut in the palm tree.|Il y a une noix de coco sur le palmier.|An der Palme hängt eine Kokosnuss.|Er hangt een kokosnoot in de palmboom.
lifeguard|el socorrista|lifeguard|le maître-nageur|der Rettungsschwimmer|de strandwacht|704,376
El socorrista vigila a los bañistas.|The lifeguard watches the swimmers.|Le maître-nageur surveille les baigneurs.|Der Rettungsschwimmer passt auf die Badenden auf.|De strandwacht let op de zwemmers.
sand|la arena|sand|le sable|der Sand|het zand|420,404
La arena quema los pies.|The sand burns your feet.|Le sable brûle les pieds.|Der Sand ist sehr heiß.|Het zand is heel heet.
bucket|el cubo|bucket|le seau|der Eimer|de emmer|570,584
Llena el cubo de agua.|Fill the bucket with water.|Remplis le seau d'eau.|Füll den Eimer mit Wasser.|Vul de emmer met water.
spade|la pala|spade|la pelle|die Schaufel|de schep|650,474|652,500
Cavo con la pala.|I dig with the spade.|Je creuse avec la pelle.|Ich grabe mit der Schaufel.|Ik graaf met de schep.
starfish|la estrella de mar|starfish|l'étoile de mer|der Seestern|de zeester|466,556|414,574
He visto una estrella de mar.|I saw a starfish.|J'ai vu une étoile de mer.|Ich habe einen Seestern gesehen.|Ik heb een zeester gezien.
crab|el cangrejo|crab|le crabe|die Krabbe|de krab|754,582|700,578
El cangrejo se esconde en la arena.|The crab hides in the sand.|Le crabe se cache dans le sable.|Die Krabbe versteckt sich im Sand.|De krab verstopt zich in het zand.` }],
  },
  {
    id: 'montana', group: 'naturaleza', title: 'El campo y la montaña | Countryside and mountains | La campagne et la montagne | Land und Berge | Platteland en bergen', thumb: [170, 40, 460, 299],
    drawings: [{ draw: mountain, words: `
mountain|la montaña|mountain|la montagne|der Berg|de berg|178,196
Subimos a la montaña.|We climbed the mountain.|On a grimpé la montagne.|Wir sind auf den Berg gestiegen.|We hebben de berg beklommen.
snow|la nieve|snow|la neige|der Schnee|de sneeuw|280,100
En la cima hay nieve.|There is snow at the top.|Il y a de la neige au sommet.|Auf dem Gipfel liegt Schnee.|Op de top ligt sneeuw.
waterfall|la cascada|waterfall|la cascade|der Wasserfall|de waterval|304,238
La cascada hace mucho ruido.|The waterfall is very loud.|La cascade fait beaucoup de bruit.|Der Wasserfall ist sehr laut.|De waterval maakt veel lawaai.
cave|la cueva|cave|la grotte|die Höhle|de grot|422,250
En la cueva hay murciélagos.|There are bats in the cave.|Il y a des chauves-souris dans la grotte.|In der Höhle gibt es Fledermäuse.|In de grot zijn vleermuizen.
forest|el bosque|forest|la forêt|der Wald|het bos|640,316
Nos perdimos en el bosque.|We got lost in the forest.|On s'est perdus dans la forêt.|Wir haben uns im Wald verlaufen.|We zijn verdwaald in het bos.
field|el campo|field|le champ|das Feld|het veld|76,404
El campo está lleno de trigo.|The field is full of wheat.|Le champ est plein de blé.|Das Feld ist voller Weizen.|Het veld staat vol graan.
bridge|el puente|bridge|le pont|die Brücke|de brug|270,392
Cruzamos el puente andando.|We walked across the bridge.|On a traversé le pont à pied.|Wir sind zu Fuß über die Brücke gegangen.|We zijn over de brug gelopen.
river|el río|river|la rivière|der Fluss|de rivier|230,456
El agua del río está helada.|The water in the river is freezing.|L'eau de la rivière est glacée.|Das Wasser im Fluss ist eiskalt.|Het water in de rivier is ijskoud.
lake|el lago|lake|le lac|der See|het meer|180,564
Nos bañamos en el lago.|We swam in the lake.|On s'est baignés dans le lac.|Wir haben im See gebadet.|We hebben in het meer gezwommen.
tent|la tienda de campaña|tent|la tente|das Zelt|de tent|476,364
Dormimos en una tienda de campaña.|We slept in a tent.|On a dormi dans une tente.|Wir haben im Zelt geschlafen.|We hebben in een tent geslapen.
campfire|la hoguera|campfire|le feu de camp|das Lagerfeuer|het kampvuur|438,562
Cantamos alrededor de la hoguera.|We sang around the campfire.|On a chanté autour du feu de camp.|Wir haben am Lagerfeuer gesungen.|We hebben bij het kampvuur gezongen.
signpost|la señal|signpost|le panneau|der Wegweiser|de wegwijzer|594,584
Sigue la señal.|Follow the signpost.|Suis le panneau.|Folge dem Wegweiser.|Volg de wegwijzer.
hiker|la excursionista|hiker|la randonneuse|die Wanderin|de wandelaarster|722,478
La excursionista lleva buenas botas.|The hiker has good boots.|La randonneuse a de bonnes chaussures.|Die Wanderin trägt gute Schuhe.|De wandelaarster draagt goede schoenen.
path|el sendero|path|le sentier|der Pfad|het pad|616,446
El sendero sube hasta la cima.|The path goes up to the top.|Le sentier monte jusqu'au sommet.|Der Pfad führt zum Gipfel.|Het pad loopt naar de top.
rock|la roca|rock|le rocher|der Fels|de rots|760,574
Descansamos en una roca.|We rested on a rock.|On s'est reposés sur un rocher.|Wir haben auf einem Fels Pause gemacht.|We hebben op een rots uitgerust.` }],
  },
];
