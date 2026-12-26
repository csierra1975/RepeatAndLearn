import { C, E, L, M, P, R, at, person, rod } from '../draw.mjs';
import { basin, bath, bed, books, cloud, door, lamp, pane, plant, sofa, star, sun, toilet, tree, tv, bush, clock, moon } from '../things.mjs';

/** The house, cut open to see its rooms. */
function house() {
  let s = R(0, 0, 800, 600, 0, '#cfe9f6') + at(70, 70, sun()) + at(730, 70, cloud()) + R(0, 540, 800, 60, 0, C.leafL) + L('M0,540H800', C.leafD, 2);
  // Attic, chimney and roof
  s += R(560, 60, 46, 90, 2, '#d9786f', '#9c4840', 2) + R(554, 52, 58, 14, 2, '#c5574d', '#9c4840', 2);
  s += P('M120,214L400,56L680,214Z', '#f7e3c4', '#5b2a18', 2) + L('M92,226L400,50L708,226', '#5b2a18', 26) + L('M92,226L400,50L708,226', '#a9634a', 21);
  s += at(400, 134, E(0, 0, 25, 25, C.white, C.woodD, 2.4) + E(0, 0, 18, 18, C.sky, C.skyD) + L('M0,-18V18M-18,0H18', C.white, 4)) + at(300, 205, R(-24, -34, 48, 34, 2, C.woodM, C.woodD, 2) + L('M-24,-22H24M0,-34V0', C.woodD, 1.6)) + at(500, 205, R(-30, -26, 60, 26, 3, C.blueL, C.blueD, 2) + R(-6, -20, 12, 8, 2, C.sun, C.sunD));
  // Walls and floors
  s += R(130, 214, 270, 160, 0, '#dfeafb') + R(400, 214, 270, 160, 0, '#d6efe8') + R(130, 374, 190, 166, 0, '#fdeee4') + R(320, 374, 170, 166, 0, '#f3ead6') + R(490, 374, 180, 166, 0, '#fff3d6');
  for (let y = 226; y < 360; y += 26) s += L(`M402,${y}H668`, '#b9dcd2', 1.2);
  s += R(126, 206, 548, 12, 0, C.wood, C.woodD, 2) + R(126, 364, 548, 14, 0, C.wood, C.woodD, 2) + R(126, 532, 548, 12, 0, C.wood, C.woodD, 2) + R(120, 206, 12, 338, 0, '#f2a58c', '#9c4840', 2) + R(668, 206, 12, 338, 0, '#f2a58c', '#9c4840', 2) + R(396, 218, 8, 146, 0, C.wood, C.woodD, 1.6) + R(316, 378, 7, 154, 0, C.wood, C.woodD, 1.6) + R(486, 378, 7, 154, 0, C.wood, C.woodD, 1.6);
  // Bedroom and bathroom
  s += at(290, 362, bed(), 0.8) + at(290, 256, pane(56, 50)) + at(164, 362, R(-20, -34, 40, 34, 2, C.woodM, C.woodD) + L('M-20,-17H20', C.woodD) + at(0, -34, lamp(), 0.5));
  s += at(478, 362, bath(), 0.7) + at(586, 362, toilet(), 0.68) + at(640, 362, basin(), 0.72) + at(640, 268, E(0, 0, 18, 22, '#eaf6fb', C.steelD, 2.4)) + L('M430,320V250Q430,238 446,238', C.steelD, 5) + P('M438,238H456L460,246H434Z', C.steel, C.steelD);
  // Living room: sofa, television and picture
  s += at(232, 532, sofa(), 0.68) + at(232, 414, R(-34, -20, 68, 40, 2, C.white, C.woodD, 3) + P('M-28,14L-8,-8L6,6L14,-2L28,14Z', C.leaf) + E(16, -8, 5, 5, C.sun)) + at(300, 532, plant(), 0.6) + at(150, 532, lamp(), 1.05);
  // Hall: stairs and door
  s += P('M330,532V518H346V504H362V490H378V476H394V462H410V448H426V434H442V420H458V406H474V392H486V532Z', C.wood, C.woodD, 2) + L('M334,480L470,358', C.redD, 6) + L('M346,504V470M378,476V442M410,448V412M442,420V384', C.redD, 3);
  // Kitchen
  s += R(498, 478, 168, 54, 0, C.wood, C.woodD, 2) + L('M554,484V532M612,484V532', C.woodD, 1.6) + R(494, 470, 174, 10, 2, C.white, C.steelD) + R(498, 392, 44, 78, 4, '#eef4f3', C.steelD, 2) + L('M498,420H542M536,400V412M536,428V446', C.steelD, 2) + R(556, 392, 100, 34, 2, C.wood, C.woodD, 2) + L('M606,392V426', C.woodD) + at(584, 470, R(-14, -20, 28, 20, 3, C.red, C.redD) + L('M-18,-20H18', C.redD, 4)) + L('M636,470V452Q636,444 646,446', C.steelD, 5);
  // Garage, garden and gate
  s += R(684, 398, 116, 142, 0, '#f2c9a8', '#9c4840', 2) + P('M680,398H800V384H680Z', '#a9634a', '#5b2a18', 2) + R(698, 424, 96, 116, 2, C.white, C.steelD, 2) + L('M698,446H794M698,468H794M698,490H794M698,512H794', C.steelM, 2);
  s += at(58, 540, tree(), 1.05) + at(100, 542, bush(), 0.5) + [16, 34].map((x) => at(x, 590, L('M0,0V-22', C.leafD, 3) + E(0, -26, 7, 7, C.red, C.redD))).join('');
  return s;
}

/** A bedroom at night. */
function bedroom() {
  let s = R(0, 0, 800, 450, 0, '#dfe8f8') + R(0, 446, 800, 154, 0, '#d9a066') + L('M0,480H800M0,524H800M0,570H800', '#c08749', 1.6) + R(0, 436, 800, 12, 0, C.white, C.steelD, 1.6);
  s += at(400, 150, R(-70, -80, 140, 150, 4, C.white, C.steelD, 2) + R(-60, -70, 120, 130, 2, '#23305e', C.blueD) + at(24, -34, moon(), 0.7) + at(-34, -40, star(), 0.7) + at(-20, 14, star(), 0.6) + at(38, 24, star(), 0.55) + L('M0,-70V60M-60,-5H60', C.white, 6)) + [-1, 1].map((d) => P(`M${400 + d * 30},62H${400 + d * 100}C${400 + d * 96},140 ${400 + d * 102},200 ${400 + d * 98},238H${400 + d * 66}C${400 + d * 62},180 ${400 + d * 40},120 ${400 + d * 30},62Z`, C.red, C.redD, 2)).join('') + L('M286,60H514', C.woodD, 7);
  // Wardrobe
  s += R(24, 120, 170, 326, 5, C.wood, C.woodD, 2.4) + R(34, 132, 72, 240, 3, '#f1c98c', C.woodD) + R(112, 132, 72, 240, 3, '#f1c98c', C.woodD) + R(34, 382, 150, 26, 3, '#f1c98c', C.woodD) + R(34, 412, 150, 26, 3, '#f1c98c', C.woodD) + [[98, 250], [120, 250], [109, 395], [109, 425]].map(([x, y]) => E(x, y, 4.5, 4.5, C.steel, C.steelD, 1.4)).join('');
  // Bed
  s += at(400, 500, R(-138, -170, 276, 130, 14, C.woodM, C.woodD, 2.4) + R(-126, -110, 252, 60, 10, C.white, C.steelD, 2) + R(-112, -128, 100, 48, 20, C.white, C.steelD, 2) + R(12, -128, 100, 48, 20, C.white, C.steelD, 2) + P('M-142,-74Q0,-92 142,-74L152,20Q0,32 -152,20Z', C.sea, C.seaD, 2.4) + P('M-142,-74Q0,-92 142,-74L144,-50Q0,-68 -144,-50Z', C.white, C.steelD, 2) + [-90, -45, 0, 45, 90].map((x) => at(x, -18, star('#ffe08a', C.sunD), 1)).join('') + R(-146, 20, 14, 26, 3, C.woodM, C.woodD) + R(132, 20, 14, 26, 3, C.woodM, C.woodD));
  // Bedside table with lamp and alarm clock
  s += R(566, 380, 90, 82, 4, C.wood, C.woodD, 2.2) + R(574, 392, 74, 28, 3, '#f1c98c', C.woodD) + E(611, 406, 4, 4, C.steel, C.steelD) + at(592, 380, lamp(), 0.95) + at(636, 362, L('M-9,16l-4,6M9,16l4,6', C.redD, 4) + E(-10, -15, 7, 6, C.sun, C.sunD) + E(10, -15, 7, 6, C.sun, C.sunD) + clock(17, 10, 10));
  // Shelf, poster, mirror, chest of drawers
  s += R(568, 176, 108, 10, 2, C.woodM, C.woodD) + at(604, 176, books(), 1.1) + at(656, 176, R(-12, -26, 24, 26, 4, C.orange, C.orangeD) + E(0, -13, 5, 5, C.white)) + at(250, 170, R(-34, -46, 68, 92, 2, '#fff3d6', C.sunD, 2) + P('M0,-32C16,-16 14,8 10,18H-10C-14,8 -16,-16 0,-32Z', C.white, C.steelD) + E(0, -6, 6, 6, C.sky, C.skyD) + P('M-10,6L-20,20H-9ZM10,6L20,20H9Z', C.red, C.redD) + P('M-6,18Q0,40 6,18Z', C.orange, C.orangeD));
  s += R(690, 336, 104, 126, 4, C.wood, C.woodD, 2.2) + [346, 384, 422].map((y) => R(698, y, 88, 32, 3, '#f1c98c', C.woodD) + L(`M732,${y + 16}h20`, C.steelD, 5)).join('') + at(742, 254, E(0, 0, 38, 52, '#eaf6fb', C.woodD, 5) + L('M-16,10L10,-26M-6,22L18,-10', C.white, 5)) + R(716, 308, 52, 28, 2, C.woodM, C.woodD) ;
  // Rug, slippers and teddy bear
  s += E(400, 566, 200, 26, '#f3b5aa', C.pinkD, 2) + E(400, 566, 164, 18, '#fbdcd5', C.pinkD, 1.4) + [612, 648].map((x) => P(`M${x - 13},560Q${x - 14},532 ${x},532Q${x + 14},532 ${x + 13},560Q${x},572 ${x - 13},560Z`, C.blueL, C.blueD, 2) + P(`M${x - 12},546Q${x},538 ${x + 12},546Q${x},558 ${x - 12},546Z`, C.white, C.blueD, 1.4)).join('');
  s += at(110, 560, E(0, -26, 28, 30, '#c98d5a', '#6b4226', 2) + E(0, -22, 16, 18, '#ecc79a') + M(E(24, -40, 9, 13, '#c98d5a', '#6b4226', 2) + E(18, 0, 13, 9, '#c98d5a', '#6b4226', 2) + E(20, -88, 9, 9, '#c98d5a', '#6b4226', 2)) + E(0, -72, 27, 24, '#c98d5a', '#6b4226', 2) + E(0, -64, 11, 8, '#ecc79a') + M(E(10, -77, 2.8, 3.4, C.ink)) + E(0, -67, 4, 3, C.ink) + L('M0,-64v4m-5,1q5,4 10,0', C.ink, 1.6) + P('M0,-48L-14,-54V-40ZM0,-48L14,-54V-40Z', C.red, C.redD));
  return s;
}

/** The living room. */
function living() {
  let s = R(0, 0, 800, 440, 0, '#fdf0dc') + R(0, 436, 800, 164, 0, '#c98d5a') + L('M0,474H800M0,520H800M0,568H800', '#a96f40', 1.6) + R(0, 426, 800, 12, 0, C.white, C.steelD, 1.6);
  // Window with curtains
  s += at(150, 170, pane(170, 170) + '') + [-1, 1].map((d) => P(`M${150 + d * 56},70H${150 + d * 124}C${150 + d * 118},180 ${150 + d * 126},280 ${150 + d * 120},330H${150 + d * 74}C${150 + d * 82},230 ${150 + d * 72},150 ${150 + d * 56},70Z`, C.blueL, C.blueD, 2)).join('') + L('M12,68H290', C.woodD, 7);
  // Pictures and clock
  s += at(400, 140, R(-70, -46, 140, 92, 3, C.white, C.woodD, 4) + R(-60, -36, 120, 72, 0, C.sky) + P('M-60,36V10L-30,-18L0,14L24,-8L60,22V36Z', C.leaf, C.leafD) + E(32, -20, 9, 9, C.sun)) + at(520, 110, clock(32, 5, 0));
  // Bookcase
  s += R(610, 90, 170, 346, 4, C.woodM, C.woodD, 2.4) + [100, 184, 268, 352].map((y) => R(620, y, 150, 76, 1, '#a96f35', C.woodD)).join('') + at(662, 176, books(), 1.5) + at(740, 176, plant(), 0.62) + at(724, 260, books(), 1.4) + at(652, 260, R(-20, -40, 40, 40, 2, C.white, C.woodD, 3) + E(0, -20, 10, 10, C.pink, C.pinkD)) + at(664, 344, books(), 1.55) + at(738, 344, E(0, -20, 20, 20, C.sky, C.skyD, 2) + L('M-14,-32Q0,-22 -4,-4M12,-34Q4,-18 16,-10', C.leafD, 4) + L('M-10,0H10', C.woodD, 5)) + R(626, 362, 138, 62, 2, C.wood, C.woodD) + L('M695,362V424', C.woodD);
  // Sofa with cushions
  s += at(360, 470, sofa(), 1.45) + at(270, 400, `<g transform="rotate(-10)">${R(-26, -26, 52, 52, 9, C.sun, C.sunD, 2)}</g>`) + at(448, 400, `<g transform="rotate(10)">${R(-26, -26, 52, 52, 9, C.red, C.redD, 2)}</g>`) + at(560, 474, rod('M0,0V-210', C.steel, C.steelD, 5) + E(0, 0, 26, 6, C.steel, C.steelD) + P('M-22,-262H22L42,-206H-42Z', '#ffe08a', C.sunD, 2));
  // Armchair
  s += at(78, 500, R(-54, -122, 108, 90, 20, C.orange, C.orangeD, 2) + R(-40, -58, 80, 30, 9, '#fbb676', C.orangeD, 2) + R(-66, -78, 28, 66, 12, C.orange, C.orangeD, 2) + R(38, -78, 28, 66, 12, C.orange, C.orangeD, 2) + R(-44, -24, 88, 14, 3, C.orange, C.orangeD, 2) + L('M-44,-10V2M44,-10V2', C.woodD, 8));
  // Rug and coffee table
  s += E(390, 556, 250, 36, '#e2ecf8', C.blueD, 2) + E(390, 556, 214, 26, 'none', C.blueL, 3) + L('M300,520V572M480,520V572', C.woodD, 13) + L('M300,520V572M480,520V572', C.woodM, 9) + P('M296,500H484L508,524H272Z', C.wood, C.woodD, 2) + R(272, 524, 236, 10, 2, C.woodM, C.woodD, 2) + at(340, 516, cupPlain()) + P('M400,508L442,506L448,518L404,520Z', C.red, C.redD) + P('M402,512L444,510', 'none', C.white, 1.6);
  s += at(686, 560, R(-84, -36, 168, 36, 4, C.woodM, C.woodD, 2.2) + L('M0,-36V0M-20,-18h-10M20,-18h10', C.woodD, 2.4) + at(0, -36, tv(), 1.12)) + P('M560,540l26,-6 3,10 -26,6Z', C.ink, C.dark) + [566, 572, 578].map((x) => E(x, 541 - (x - 566) * 0.22, 1.7, 1.7, C.sun)).join('');
  return s;
}
const cupPlain = () => L('M12,-16q11,0 10,8t-11,6', C.redD, 4) + P('M-12,-22H12L9,0H-9Z', C.white, C.steelD, 2);

/** The bathroom. */
function bathroom() {
  let s = R(0, 0, 800, 460, 0, '#d9eee9');
  for (let x = 40; x < 800; x += 40) s += L(`M${x},200V460`, '#b7d8d0', 1.4);
  for (let y = 200; y < 460; y += 40) s += L(`M0,${y}H800`, '#b7d8d0', 1.4);
  s += R(0, 192, 800, 10, 0, C.greenL, C.greenD, 1.6) + R(0, 456, 800, 144, 0, '#eef1ee') + [500, 548].map((y) => L(`M0,${y}H800`, '#cfd8d4', 1.6)).join('') + [80, 200, 320, 440, 560, 680].map((x) => L(`M${x},456L${x + (x - 400) * 0.3},600`, '#cfd8d4', 1.6)).join('') + L('M0,456H800', C.steelD, 2);
  // Bath with shower and curtain
  s += at(196, 520, bath(), 1.75) + L('M70,420V110Q70,84 100,84H112', C.steelD, 9) + L('M70,420V110Q70,84 100,84H112', C.steel, 5) + P('M100,84H134L148,104H88Z', C.steel, C.steelD, 2) + [100, 112, 124, 136].map((x) => L(`M${x},114l-4,20M${x - 5},146l-4,20`, '#5aa9d6', 3)).join('') + L('M20,56H372', C.steelD, 7) + P('M300,60H366C358,180 368,280 362,400H316C322,280 296,180 300,60Z', C.orange, C.orangeD, 2) + L('M322,62C318,180 336,280 334,398M344,62C342,180 350,280 348,398', C.orangeD, 1.6);
  // Washbasin with mirror and things on it
  s += at(490, 180, R(-62, -84, 124, 160, 12, '#eaf6fb', C.steelD, 5) + L('M-30,20L16,-50M-8,34L30,-24', C.white, 8)) + at(490, 532, basin(), 2.1) + R(394, 296, 60, 9, 2, C.white, C.steelD) + at(412, 296, P('M-11,-24H11L9,0H-9Z', C.sky, C.skyD) + L('M-3,-20L-9,-46M4,-20L10,-44', C.blue, 4) + L('M-9,-46l-3,-9M10,-44l3,-9', C.white, 7) + L('M-13,-54l3,8M9,-52l3,8', C.steelD, 1)) + at(438, 296, R(-8, -30, 16, 30, 4, C.red, C.redD) + R(-5, -38, 10, 8, 2, C.white, C.redD));
  s += at(540, 392, P('M-16,0Q-16,-14 0,-14Q16,-14 16,0Z', C.pink, C.pinkD));
  // Toilet and paper
  s += at(664, 556, toilet(), 1.75) + at(756, 412, R(-17, -13, 34, 28, 5, C.white, C.steelD, 2) + E(-17, 1, 6, 14, C.white, C.steelD, 1.6) + E(-17, 1, 2, 5, C.steelD) + P('M-4,15H17V46H-4Z', C.white, C.steelD));
  // Towel, shelf and mat
  s += L('M604,232H700', C.steelD, 7) + P('M618,232H686V330H618Z', C.sea, C.seaD, 2) + L('M618,306H686M618,316H686', C.white, 4) + R(596, 128, 160, 10, 2, C.woodM, C.woodD) + at(630, 128, P('M-14,0V-34Q-14,-40 -6,-42V-54H6V-42Q14,-40 14,-34V0Z', C.leaf, C.leafD, 2) + R(-14, -28, 28, 16, 0, C.white, C.leafD)) + at(676, 128, R(-13, -44, 26, 44, 5, C.violet, C.violetD, 2) + R(-8, -54, 16, 11, 2, C.white, C.violetD)) + at(724, 128, E(0, -12, 20, 12, '#f1d27a', C.sunD, 2) + E(-7, -14, 3, 2, C.sunD) + E(6, -9, 3, 2, C.sunD) + E(4, -17, 2, 1.6, C.sunD));
  s += E(330, 572, 100, 18, C.redL, C.redD, 2) + E(330, 572, 78, 11, '#fbc4bd', C.redD, 1.3) + at(60, 582, P('M-26,-50H26L20,0H-20Z', C.sun, C.sunD, 2) + L('M-22,-38H22M-20,-24H20M-19,-10H19', C.sunD, 1.4) + P('M-22,-50Q-10,-66 0,-52Q12,-68 22,-50Z', C.white, C.steelD));
  s += at(228, 410, E(0, 0, 18, 12, C.sun, C.sunD, 2) + E(-14, -12, 10, 9, C.sun, C.sunD, 2) + P('M-23,-13L-34,-10L-23,-7Z', C.orange, C.orangeD, 1.4) + E(-16, -14, 1.8, 2, C.ink));
  return s;
}

export default [{
  id: 'casa', group: 'casa', title: 'La casa | The house | La maison | Das Haus | Het huis', thumb: [60, 30, 680, 442],
  drawings: [{ draw: house, words: `
roof|el tejado|roof|le toit|das Dach|het dak|232,150
Hay un gato en el tejado.|There is a cat on the roof.|Il y a un chat sur le toit.|Auf dem Dach ist eine Katze.|Er zit een kat op het dak.
chimney|la chimenea|chimney|la cheminée|der Schornstein|de schoorsteen|582,92
Sale humo de la chimenea.|Smoke comes out of the chimney.|De la fumée sort de la cheminée.|Aus dem Schornstein kommt Rauch.|Er komt rook uit de schoorsteen.
attic|la buhardilla|attic|le grenier|der Dachboden|de zolder|400,186
Hay cajas en la buhardilla.|There are boxes in the attic.|Il y a des cartons au grenier.|Auf dem Dachboden sind Kisten.|Er staan dozen op zolder.
bedroom|el dormitorio|bedroom|la chambre|das Schlafzimmer|de slaapkamer|206,240
Duermo en mi dormitorio.|I sleep in my bedroom.|Je dors dans ma chambre.|Ich schlafe in meinem Schlafzimmer.|Ik slaap in mijn slaapkamer.
bathroom|el cuarto de baño|bathroom|la salle de bains|das Badezimmer|de badkamer|530,240
El cuarto de baño está arriba.|The bathroom is upstairs.|La salle de bains est en haut.|Das Badezimmer ist oben.|De badkamer is boven.
living|el salón|living room|le salon|das Wohnzimmer|de woonkamer|212,452
Vemos la tele en el salón.|We watch TV in the living room.|On regarde la télé dans le salon.|Wir sehen im Wohnzimmer fern.|We kijken tv in de woonkamer.
stairs|la escalera|stairs|l'escalier|die Treppe|de trap|438,494
Sube por la escalera.|Go up the stairs.|Monte l'escalier.|Geh die Treppe hinauf.|Ga de trap op.
kitchen|la cocina|kitchen|la cuisine|die Küche|de keuken|582,508
Cenamos en la cocina.|We have dinner in the kitchen.|On dîne dans la cuisine.|Wir essen in der Küche zu Abend.|We eten 's avonds in de keuken.
garage|el garaje|garage|le garage|die Garage|de garage|746,480
El coche está en el garaje.|The car is in the garage.|La voiture est dans le garage.|Das Auto ist in der Garage.|De auto staat in de garage.
garden|el jardín|garden|le jardin|der Garten|de tuin|64,566
Jugamos en el jardín.|We play in the garden.|On joue dans le jardin.|Wir spielen im Garten.|We spelen in de tuin.
wall|la pared|wall|le mur|die Wand|de muur|360,284
La pared es azul.|The wall is blue.|Le mur est bleu.|Die Wand ist blau.|De muur is blauw.
floor|el suelo|floor|le sol|der Boden|de vloer|250,540
El suelo es de madera.|The floor is made of wood.|Le sol est en bois.|Der Boden ist aus Holz.|De vloer is van hout.` }],
}, {
  id: 'dormitorio', group: 'casa', title: 'El dormitorio | The bedroom | La chambre | Das Schlafzimmer | De slaapkamer', thumb: [215, 260, 470, 305],
  drawings: [{ draw: bedroom, words: `
wardrobe|el armario|wardrobe|l'armoire|der Kleiderschrank|de kledingkast|109,190
Mi abrigo está en el armario.|My coat is in the wardrobe.|Mon manteau est dans l'armoire.|Mein Mantel ist im Kleiderschrank.|Mijn jas hangt in de kledingkast.
curtains|las cortinas|curtains|les rideaux|die Vorhänge|de gordijnen|480,100
Cierra las cortinas.|Close the curtains.|Ferme les rideaux.|Zieh die Vorhänge zu.|Doe de gordijnen dicht.
window|la ventana|window|la fenêtre|das Fenster|het raam|400,196
Se ve la luna por la ventana.|You can see the moon through the window.|On voit la lune par la fenêtre.|Durch das Fenster sieht man den Mond.|Je ziet de maan door het raam.
poster|el póster|poster|l'affiche|das Poster|de poster|250,234
Tengo un póster de un cohete.|I have a poster of a rocket.|J'ai une affiche de fusée.|Ich habe ein Poster von einer Rakete.|Ik heb een poster van een raket.
shelf|la estantería|shelf|l'étagère|das Regal|de plank|622,200
Los libros están en la estantería.|The books are on the shelf.|Les livres sont sur l'étagère.|Die Bücher stehen im Regal.|De boeken staan op de plank.
mirror|el espejo|mirror|le miroir|der Spiegel|de spiegel|742,254
Me miro en el espejo.|I look in the mirror.|Je me regarde dans le miroir.|Ich schaue in den Spiegel.|Ik kijk in de spiegel.
pillow|la almohada|pillow|l'oreiller|das Kissen|het kussen|338,396
La almohada es blanda.|The pillow is soft.|L'oreiller est doux.|Das Kissen ist weich.|Het kussen is zacht.
blanket|la manta|blanket|la couverture|die Decke|de deken|400,456
Hace frío: necesito una manta.|It's cold: I need a blanket.|Il fait froid : j'ai besoin d'une couverture.|Es ist kalt: Ich brauche eine Decke.|Het is koud: ik heb een deken nodig.
bed|la cama|bed|le lit|das Bett|het bed|296,350
Me voy a la cama.|I'm going to bed.|Je vais au lit.|Ich gehe ins Bett.|Ik ga naar bed.
lamp|la lámpara|lamp|la lampe|die Lampe|de lamp|590,276|590,306
Apaga la lámpara.|Turn off the lamp.|Éteins la lampe.|Mach die Lampe aus.|Doe de lamp uit.
alarm|el despertador|alarm clock|le réveil|der Wecker|de wekker|654,324|638,350
El despertador suena a las siete.|The alarm clock rings at seven.|Le réveil sonne à sept heures.|Der Wecker klingelt um sieben.|De wekker gaat om zeven uur.
bedside|la mesita de noche|bedside table|la table de nuit|der Nachttisch|het nachtkastje|611,442
Deja el libro en la mesita de noche.|Leave the book on the bedside table.|Laisse le livre sur la table de nuit.|Leg das Buch auf den Nachttisch.|Leg het boek op het nachtkastje.
drawers|la cómoda|chest of drawers|la commode|die Kommode|de ladekast|718,400
Los calcetines están en la cómoda.|The socks are in the chest of drawers.|Les chaussettes sont dans la commode.|Die Socken sind in der Kommode.|De sokken liggen in de ladekast.
rug|la alfombra|rug|le tapis|der Teppich|het vloerkleed|400,566
El gato duerme en la alfombra.|The cat sleeps on the rug.|Le chat dort sur le tapis.|Die Katze schläft auf dem Teppich.|De kat slaapt op het vloerkleed.
slippers|las zapatillas|slippers|les pantoufles|die Hausschuhe|de pantoffels|630,583
¿Dónde están mis zapatillas?|Where are my slippers?|Où sont mes pantoufles ?|Wo sind meine Hausschuhe?|Waar zijn mijn pantoffels?
teddy|el osito|teddy bear|l'ours en peluche|der Teddybär|de knuffelbeer|110,582
Duerme con su osito.|She sleeps with her teddy bear.|Elle dort avec son ours en peluche.|Sie schläft mit ihrem Teddybären.|Ze slaapt met haar knuffelbeer.` }],
}, {
  id: 'salon', group: 'casa', title: 'El salón | The living room | Le salon | Das Wohnzimmer | De woonkamer', thumb: [150, 220, 470, 305],
  drawings: [{ draw: living, words: `
sofa|el sofá|sofa|le canapé|das Sofa|de bank|360,440
Nos sentamos en el sofá.|We sit on the sofa.|On s'assoit sur le canapé.|Wir setzen uns auf das Sofa.|We gaan op de bank zitten.
cushion|el cojín|cushion|le coussin|das Sofakissen|het kussen|360,366|274,392
El cojín es amarillo.|The cushion is yellow.|Le coussin est jaune.|Das Sofakissen ist gelb.|Het kussen is geel.
armchair|el sillón|armchair|le fauteuil|der Sessel|de fauteuil|78,462
El abuelo lee en el sillón.|Grandpa reads in the armchair.|Papi lit dans le fauteuil.|Opa liest im Sessel.|Opa leest in de fauteuil.
tv|la televisión|television|la télévision|der Fernseher|de televisie|686,470
Apaga la televisión.|Turn off the television.|Éteins la télévision.|Mach den Fernseher aus.|Zet de televisie uit.
remote|el mando|remote control|la télécommande|die Fernbedienung|de afstandsbediening|560,580|576,544
¿Has visto el mando?|Have you seen the remote control?|Tu as vu la télécommande ?|Hast du die Fernbedienung gesehen?|Heb je de afstandsbediening gezien?
coffee-table|la mesa baja|coffee table|la table basse|der Couchtisch|de salontafel|390,540
La taza está en la mesa baja.|The cup is on the coffee table.|La tasse est sur la table basse.|Die Tasse steht auf dem Couchtisch.|De kop staat op de salontafel.
rug|la alfombra|rug|le tapis|der Teppich|het vloerkleed|216,560
La alfombra es redonda.|The rug is round.|Le tapis est rond.|Der Teppich ist rund.|Het vloerkleed is rond.
bookcase|la librería|bookcase|la bibliothèque|das Bücherregal|de boekenkast|695,98
La librería está llena.|The bookcase is full.|La bibliothèque est pleine.|Das Bücherregal ist voll.|De boekenkast is vol.
books|los libros|books|les livres|die Bücher|de boeken|724,220
Me gustan los libros de aventuras.|I like adventure books.|J'aime les livres d'aventures.|Ich mag Abenteuerbücher.|Ik hou van avonturenboeken.
photo|la foto|photo|la photo|das Foto|de foto|652,272|652,240
Es una foto de mi familia.|It's a photo of my family.|C'est une photo de ma famille.|Das ist ein Foto von meiner Familie.|Het is een foto van mijn familie.
floor-lamp|la lámpara de pie|floor lamp|le lampadaire|die Stehlampe|de staande lamp|560,240
Enciende la lámpara de pie.|Turn on the floor lamp.|Allume le lampadaire.|Mach die Stehlampe an.|Doe de staande lamp aan.
picture|el cuadro|picture|le tableau|das Bild|het schilderij|400,196
El cuadro es de un paisaje.|The picture shows a landscape.|Le tableau représente un paysage.|Das Bild zeigt eine Landschaft.|Op het schilderij staat een landschap.
clock|el reloj|clock|l'horloge|die Uhr|de klok|520,158
El reloj marca las cinco.|The clock says five.|L'horloge indique cinq heures.|Die Uhr zeigt fünf.|De klok staat op vijf uur.
window|la ventana|window|la fenêtre|das Fenster|het raam|150,170
Hay luz junto a la ventana.|There is light by the window.|Il y a de la lumière près de la fenêtre.|Am Fenster ist es hell.|Bij het raam is het licht.
curtains|las cortinas|curtains|les rideaux|die Vorhänge|de gordijnen|52,270
Abre las cortinas.|Open the curtains.|Ouvre les rideaux.|Zieh die Vorhänge auf.|Doe de gordijnen open.
plant|la planta|plant|la plante|die Pflanze|de plant|740,140
Riega la planta.|Water the plant.|Arrose la plante.|Gieß die Pflanze.|Geef de plant water.` }],
}, {
  id: 'bano', group: 'casa', title: 'El cuarto de baño | The bathroom | La salle de bains | Das Badezimmer | De badkamer', thumb: [20, 250, 480, 312],
  drawings: [{ draw: bathroom, words: `
shower|la ducha|shower|la douche|die Dusche|de douche|118,62
Me doy una ducha.|I'm having a shower.|Je prends une douche.|Ich nehme eine Dusche.|Ik neem een douche.
curtain|la cortina de ducha|shower curtain|le rideau de douche|der Duschvorhang|het douchegordijn|330,170
Corre la cortina de ducha.|Pull the shower curtain.|Tire le rideau de douche.|Zieh den Duschvorhang zu.|Doe het douchegordijn dicht.
bath|la bañera|bath|la baignoire|die Badewanne|het bad|200,476
La bañera está llena de espuma.|The bath is full of bubbles.|La baignoire est pleine de mousse.|Die Badewanne ist voller Schaum.|Het bad zit vol schuim.
duck|el patito de goma|rubber duck|le canard en plastique|die Quietscheente|het badeendje|258,378|226,404
El patito de goma flota.|The rubber duck floats.|Le canard en plastique flotte.|Die Quietscheente schwimmt.|Het badeendje drijft.
mirror|el espejo|mirror|le miroir|der Spiegel|de spiegel|490,150
Hay un espejo en la pared.|There is a mirror on the wall.|Il y a un miroir au mur.|An der Wand hängt ein Spiegel.|Er hangt een spiegel aan de muur.
toothbrush|el cepillo de dientes|toothbrush|la brosse à dents|die Zahnbürste|de tandenborstel|406,222|404,248
Este es mi cepillo de dientes.|This is my toothbrush.|C'est ma brosse à dents.|Das ist meine Zahnbürste.|Dit is mijn tandenborstel.
toothpaste|la pasta de dientes|toothpaste|le dentifrice|die Zahnpasta|de tandpasta|424,322|438,284
La pasta de dientes sabe a menta.|The toothpaste tastes of mint.|Le dentifrice a un goût de menthe.|Die Zahnpasta schmeckt nach Minze.|De tandpasta smaakt naar munt.
washbasin|el lavabo|washbasin|le lavabo|das Waschbecken|de wastafel|490,420
Lávate las manos en el lavabo.|Wash your hands in the washbasin.|Lave-toi les mains au lavabo.|Wasch dir die Hände im Waschbecken.|Was je handen in de wastafel.
soap|el jabón|soap|le savon|die Seife|de zeep|566,366|542,384
Usa jabón.|Use soap.|Utilise du savon.|Benutz Seife.|Gebruik zeep.
towel|la toalla|towel|la serviette|das Handtuch|de handdoek|652,270
Sécate con la toalla.|Dry yourself with the towel.|Sèche-toi avec la serviette.|Trockne dich mit dem Handtuch ab.|Droog je af met de handdoek.
shampoo|el champú|shampoo|le shampoing|das Shampoo|de shampoo|630,60|630,84
El champú huele bien.|The shampoo smells nice.|Le shampoing sent bon.|Das Shampoo riecht gut.|De shampoo ruikt lekker.
sponge|la esponja|sponge|l'éponge|der Schwamm|de spons|730,94|724,112
La esponja está mojada.|The sponge is wet.|L'éponge est mouillée.|Der Schwamm ist nass.|De spons is nat.
toilet|el váter|toilet|les toilettes|die Toilette|het toilet|650,500
¿Dónde está el váter?|Where is the toilet?|Où sont les toilettes ?|Wo ist die Toilette?|Waar is het toilet?
paper|el papel higiénico|toilet paper|le papier toilette|das Toilettenpapier|het wc-papier|722,382|754,410
No queda papel higiénico.|There is no toilet paper left.|Il n'y a plus de papier toilette.|Es gibt kein Toilettenpapier mehr.|Er is geen wc-papier meer.
mat|la alfombrilla|bath mat|le tapis de bain|die Badematte|de badmat|330,572
Pisa la alfombrilla.|Step on the bath mat.|Marche sur le tapis de bain.|Tritt auf die Badematte.|Ga op de badmat staan.
basket|el cesto de la ropa|laundry basket|le panier à linge|der Wäschekorb|de wasmand|76,560
Pon la camiseta en el cesto de la ropa.|Put the T-shirt in the laundry basket.|Mets le tee-shirt dans le panier à linge.|Leg das T-Shirt in den Wäschekorb.|Doe het T-shirt in de wasmand.` }],
}];
