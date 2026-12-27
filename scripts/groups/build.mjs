// Makes the drawings of the groups (web/public/grupos): those a group can have and those of the three kinds.
// Run it with «node scripts/groups/build.mjs» after changing them. They use the figures of the fichas.
import { mkdirSync, writeFileSync } from 'node:fs';
import * as D from '../cards/draw.mjs';
import * as T from '../cards/things.mjs';
import * as V from '../cards/vehicles.mjs';

const {C,P,R,E,L,at,bust,person,uni,flip}=D;
const txt=(x,y,t,z,f=C.white,w=800)=>`<text x="${x}" y="${y}" font-family="Figtree Variable, Figtree, system-ui, sans-serif" font-size="${z}" font-weight="${w}" fill="${f}" text-anchor="middle">${t}</text>`;
const svg=s=>`<svg viewBox="0 0 680 442" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${s}</svg>`;
const bubble=(x,y,w,h,tx,ty,inner)=>P(`M${x+22},${y}H${x+w-22}Q${x+w},${y} ${x+w},${y+22}V${y+h-22}Q${x+w},${y+h} ${x+w-22},${y+h}H${tx+16}L${tx},${ty}L${tx-16},${y+h}H${x+22}Q${x},${y+h} ${x},${y+h-22}V${y+22}Q${x},${y} ${x+22},${y}Z`,C.white,C.ink,2.6)+at(x+w/2,y+h/2,inner);
// Normal: friends passing things to each other
const normal=(bg,bg2,people,a,b)=>svg(R(0,0,680,442,0,bg)+E(340,450,420,130,bg2)
 +people.map(([x,y,k,o,s,sd])=>at(x,y,bust(o,s,sd),k)).join('')
 +bubble(96,22,190,122,190,170,a)+bubble(394,22,190,122,490,170,b)
 +P('M304,62H362V50L386,72L362,94V82H304Z',C.sun,C.sunD,2.4)+P('M376,118H318V106L294,128L318,150V138H376Z',C.greenL,C.greenD,2.4));
const trio=(a,b,c)=>[[340,322,1.0,b[0],b[1],b[2]],[130,318,1.05,...a],[550,318,1.05,...c]];
// Teaching: a board, whoever teaches and the class from behind
const back=(x,y,h,hd,s,sd,long,k=1)=>at(x,y,P('M-92,170C-92,96 -62,78 -26,72H26C62,78 92,96 92,170Z',s,sd,2.4)+R(-20,44,40,40,10,'#e2b697',C.skinD)+(long?P('M-60,-10C-66,-86 66,-86 60,-10L64,74Q0,96 -64,74Z',h,hd,2.4):P('M-56,2C-64,-90 64,-90 56,2C54,54 30,66 0,66C-30,66 -54,54 -56,2Z',h,hd,2.4)),k);
const teaching=(wall,teacher,shirt,shirtD,board)=>svg(R(0,0,680,442,0,wall)+R(0,392,680,50,0,C.wood)+L('M0,392H680',C.woodD,2)
 +R(214,24,442,266,10,C.woodM,C.woodD,2.6)+R(228,38,414,238,4,'#1f5a4e','#123c33',2)+at(435,157,board)
 +at(120,262,bust(teacher,shirt,shirtD),1.2)
 +L('M206,372L262,246',C.woodD,9)+L('M206,372L262,246',C.wood,5)+E(206,372,17,16,teacher.skin==2?C.skin3:teacher.skin?C.skin2:C.skin,teacher.skin==2?C.skin3D:C.skinD,2)
 +back(352,372,C.sun,C.sunD,C.blue,C.blueD,1,.86)+back(478,378,'#33292a','#141010',C.red,C.redD,0,.86)+back(604,372,'#c8622d','#7d3412',C.violet,C.violetD,0,.86));
// Ranking: a podium
const conf=(seed)=>[[60,120],[110,60],[36,230],[250,34],[640,110],[590,54],[650,230],[440,60],[70,180],[610,190],[90,300],[600,310]].map(([x,y],i)=>`<rect x="${x}" y="${y}" width="16" height="9" rx="2" fill="${[C.red,C.sun,C.green,C.sea,C.violet][(i+seed)%5]}" transform="rotate(${i*37} ${x} ${y})"/>`).join('');
const trophy=()=>L('M-34,-70Q-62,-70 -56,-44Q-50,-26 -26,-24M34,-70Q62,-70 56,-44Q50,-26 26,-24',C.sunD,11)+L('M-34,-70Q-62,-70 -56,-44Q-50,-26 -26,-24M34,-70Q62,-70 56,-44Q50,-26 26,-24',C.sun,6)+P('M-38,-84H38C38,-34 24,-10 0,-8C-24,-10 -38,-34 -38,-84Z',C.sun,C.sunD,2.6)+P('M-8,-10H8L11,12H-11Z',C.sun,C.sunD,2)+R(-28,12,56,18,4,C.woodM,C.woodD,2.4)+at(0,-50,T.star(C.white,C.sunD),1.2);
const ranking=(bg,seed,[p1,p2,p3],top)=>svg(R(0,0,680,442,0,bg)+P('M340,-20L60,442H620Z','#ffffff55')+conf(seed)
 +at(176,338,person({arms:'down',...p2}),1.02)+at(504,356,person({arms:'down',...p3}),1.02)+at(340,300,person({arms:'up',mouth:'smile',...p1}),1.02)
 +R(98,336,158,120,4,C.steel,C.steelD,2.6)+R(424,354,158,100,4,'#e3a878','#8a4526',2.6)+R(252,298,176,150,4,C.sun,C.sunD,2.6)
 +txt(340,392,'1',84,'#7a4a00')+txt(177,412,'2',62,C.ink)+txt(503,424,'3',58,'#5b2a12')+(top??''));
const s2=(a,b,y=0)=>txt(0,y-18,a,54)+txt(0,y+54,b,44,'#ffe08a',700);
const chart=()=>[[-150,50,C.greenL],[-90,84,C.sun],[-30,66,C.redL],[30,112,C.greenL],[90,140,C.sun]].map(([x,h,c])=>R(x,84-h,40,h,4,c)).join('')+L('M-172,86H158',C.white,4)+L('M-130,4L-70,-30L-10,-14L50,-62L112,-88',C.white,5);
const tag=(t,c,cd,w)=>R(340-w/2,8,w,62,16,c,cd,2.6)+txt(340,51,t,36,C.white);
const book=(t,f,fd)=>P('M0,-34C-20,-46 -48,-46 -68,-38V34C-48,26 -20,26 0,38C20,26 48,26 68,34V-38C48,-46 20,-46 0,-34Z',C.white,C.ink,2.6)+L('M0,-34V38M-54,-20q22,-6 40,4M-54,0q22,-6 40,4M14,-16q18,-10 40,-4M14,4q18,-10 40,-4',C.ink,2.6);
const cross=()=>R(-62,-62,124,124,24,C.white)+P('M-16,-44H16V-16H44V16H16V44H-16V16H-44V-16H-16Z',C.red,C.redD,2);
const A=[{hair:'brown',cut:'short'},C.green,C.greenD],B=[{hair:'black',cut:'curly',skin:2},C.sun,C.sunD],G=[{hair:'red',cut:'long'},C.blue,C.blueD],F=[{hair:'fair',cut:'bun',mouth:'smile'},C.red,C.redD],H=[{hair:'black',cut:'short',skin:1,glasses:1},C.violet,C.violetD],J=[{hair:'grey',cut:'short',beard:1},C.orange,C.orangeD];
// The same as PICTURES in server/src/groups.ts, plus the two kinds that cannot be created yet.
const drawings = {
  charla: normal('#dff0ea', '#bfe0d3', trio(A, B, G), at(0, 0, book()), txt(0, 18, 'Hello!', 46, C.greenD)),
  viajes: normal('#d6ebf7', '#9fd0c0', trio(G, A, B), at(0, 36, V.plane(), 0.85), at(0, 46, T.suitcase(), 1.22)),
  cocina: normal('#fff3d6', '#f3cf94', trio(H, F, J), at(0, 8, T.apple(), 1.45), at(-4, 34, T.cup(), 2)),
  animales: normal('#e7f3da', '#bcdc9c', trio(B, G, H), at(0, 30, T.dog(), 1), at(0, 30, T.cat(), 1)),
  ciudad: normal('#e8e0f5', '#cdbfe8', trio(J, A, F), at(0, 30, V.bus(), 0.8), at(0, 30, V.bike(), 0.8)),
  deporte: normal('#fdeee4', '#f3c3a3', trio(F, H, A), at(0, 14, T.ball(), 1.4), txt(0, 18, 'Go!', 52, C.greenD)),
  teaching: teaching('#fdeee4', { hair: 'black', cut: 'bun', skin: 1, glasses: 1 }, C.green, C.greenD, at(0, -4, chart(), 1.15)),
  ranking: ranking('#e2ecf8', 0, [{ shirt: C.red, shirtD: C.redD, hair: 'black', cut: 'curly', skin: 2 }, { shirt: C.green, hair: 'fair', cut: 'tails' }, { shirt: C.violet, shirtD: C.violetD, hair: 'brown' }], at(596, 150, trophy(), 1.25)),
};

const folder = new URL('../../web/public/grupos/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const [name, drawing] of Object.entries(drawings)) writeFileSync(new URL(`${name}.svg`, folder), `${drawing}\n`);
