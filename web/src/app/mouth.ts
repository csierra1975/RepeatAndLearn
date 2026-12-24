// Drawings of the mouth for the 44 sounds: from the side (facing left) and from the front.
// Everything here is fixed: nothing a person writes ends up in the markup.
/* eslint-disable */

interface Shape {
  /** Outline of the tongue, seen from the side. */
  t: number[][];
  /** How far the jaw drops. */
  j: number;
  w: number;
  h: number;
  lip?: string;
  voice?: number;
  vowel?: number[];
  to?: Shape;
  pr?: number;
  closed?: number;
  fv?: number;
  nasal?: number;
  front?: string;
  hit?: number[];
  near?: number;
  air?: string;
}

const spline=(p: number[][])=>{let d='';for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c;
 d+=`C${b[0]+(c[0]-a[0])/6},${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6},${c[1]-(e[1]-b[1])/6} ${c[0]},${c[1]} `}return d};
// vocal: x del punto más alto (145 delante..200 detrás), y (112 cerrada..165 abierta)
const vowel=(px: number,py: number,j: number)=>{const f=(x: number)=>Math.min(186,py+((x-px)/ (x<px?46:60))**2*24);
 return [[230,212],[227,Math.max(f(227),150)],[207,f(207)],[185,f(185)],[163,f(163)],[143,f(143)],[127,Math.max(f(127),150+j*.7)],[115,Math.max(168+j*.75,f(118)-6)],[121,184+j]]};
const V=(px: number,py: number,j: number,lip: string,w: number,h: number,o: Partial<Shape>={}): Shape=>({t:vowel(px,py,j),j,lip,w,h,voice:1,vowel:[px,py],...o});
const S: Record<string, Shape>={
 'iː':V(148,111,9,'spread',74,9),'ɪ':V(155,121,12,'neutral',62,12),'e':V(153,133,17,'neutral',62,18),'æ':V(152,152,26,'neutral',68,29),
 'ʌ':V(176,148,20,'neutral',54,21),'ɑː':V(200,152,28,'neutral',52,31),'ɒ':V(204,150,24,'round',40,25,{pr:4}),'ɔː':V(203,136,18,'round',30,18,{pr:9}),
 'ʊ':V(194,121,12,'round',34,11,{pr:7}),'uː':V(200,111,9,'round',22,9,{pr:12}),'ɜː':V(172,134,14,'neutral',56,13),'ə':V(174,140,13,'neutral',54,12),
};
const dip=(a: string,b: string): Shape=>({...S[a],to:S[b]});
Object.assign(S,{'eɪ':dip('e','ɪ'),'aɪ':{...V(170,156,26,'neutral',62,29),to:S['ɪ']},'ɔɪ':dip('ɔː','ɪ'),'aʊ':{...V(174,156,26,'neutral',62,29),to:S['ʊ']},'əʊ':dip('ə','ʊ'),'ɪə':dip('ɪ','ə'),'eə':dip('e','ə'),'ʊə':dip('ʊ','ə')});
const rest=(j: number)=>[[230,212],[226,165],[206,144],[180,138],[156,142],[134,152],[115,167+j*.8],[121,184+j]];
const C: Record<string, Omit<Shape, 'voice'>>={
 pb:{t:rest(4),j:0,closed:1,w:58,h:0,hit:[72,151],air:'burst'},
 m:{t:rest(4),j:0,closed:1,w:58,h:0,hit:[72,151],nasal:1},
 fv:{t:rest(6),j:4,fv:1,w:60,h:6,front:'fv',hit:[90,161],air:'mouth'},
 th:{t:[[230,212],[226,172],[206,154],[180,148],[150,151],[122,157],[100,163],[84,167],[86,176],[108,180],[122,194]],j:19,w:62,h:18,front:'th',hit:[96,165],air:'mouth'},
 td:{t:[[230,212],[226,172],[206,152],[180,142],[154,137],[134,132],[119,133],[113,140],[120,155],[128,180]],j:9,w:60,h:11,front:'up',hit:[120,131],air:'burst'},
 n:{t:[[230,212],[226,172],[206,152],[180,142],[154,137],[134,132],[119,133],[113,140],[120,155],[128,180]],j:9,w:60,h:11,front:'up',hit:[120,131],nasal:1},
 l:{t:[[230,212],[226,166],[206,148],[182,150],[158,154],[136,143],[122,132],[113,139],[122,156],[130,182]],j:14,w:60,h:15,front:'up',hit:[119,131],air:'mouth'},
 sz:{t:[[230,212],[226,170],[206,150],[180,140],[154,132],[134,133],[121,143],[114,153],[120,170],[126,186]],j:3,w:70,h:7,front:'teeth',lip:'spread',hit:[122,138],air:'mouth'},
 sh:{t:[[230,212],[226,166],[206,142],[180,122],[156,115],[140,125],[128,143],[121,155],[126,172],[130,186]],j:4,w:38,h:12,pr:9,lip:'round',front:'teeth',hit:[141,119],air:'mouth'},
 ch:{t:[[230,212],[226,166],[206,142],[180,122],[156,109],[138,113],[126,129],[119,142],[125,165],[130,186]],j:4,w:38,h:12,pr:9,lip:'round',front:'teeth',hit:[134,115],air:'burst'},
 r:{t:[[230,212],[226,162],[206,142],[184,145],[166,148],[152,137],[142,123],[132,126],[134,146],[140,172],[134,190]],j:11,w:40,h:14,pr:7,lip:'round',hit:[139,116],near:1,air:'mouth'},
 j:{t:vowel(152,107,8),j:8,w:68,h:10,lip:'spread',hit:[152,103],near:1,air:'mouth'},
 kg:{t:[[230,214],[230,160],[222,120],[208,102],[192,102],[172,120],[150,142],[130,156],[116,170],[122,190]],j:10,w:58,h:12,hit:[205,99],air:'burst'},
 ng:{t:[[230,214],[230,160],[222,124],[208,104],[192,102],[172,120],[150,142],[130,156],[116,170],[122,190]],j:10,w:58,h:12,hit:[208,102],nasal:1},
 w:{t:vowel(200,111,8),j:7,w:20,h:7,lip:'round',pr:13,hit:[64,155],near:1,air:'mouth'},
 h:{t:vowel(174,142,16),j:16,w:56,h:18,air:'throat'}};
const put=(k: string,sy: string,voice: number)=>S[sy]={...C[k],voice};
for(const[k,a,b]of[['pb','p','b'],['fv','f','v'],['th','θ','ð'],['td','t','d'],['sz','s','z'],['sh','ʃ','ʒ'],['ch','tʃ','dʒ'],['kg','k','ɡ']] as const){put(k,a,0);put(k,b,1)}
for(const[k,a,v]of[['m','m',1],['n','n',1],['ng','ŋ',1],['l','l',1],['r','r',1],['j','j',1],['w','w',1],['h','h',0]] as const)put(k,a,v);

let uid = 0;

export function side(sy: string, mini = false): string {const s=S[sy]!,j=s.j,n=++uid,pr=s.pr||(s.lip==='spread'?-4:0),x=(v: number)=>v-pr;
 const ly=s.closed?151:153+j, lx=s.fv?8:0, lyy=s.fv?-1:0; // f/v: el labio de abajo entra bajo los dientes
 const LY=s.fv?158:ly;
 const flesh=`M96,0C90,20 88,34 92,46C84,62 66,82 60,94C56,104 64,111 80,111C82,117 80,122 ${x(76)},128C${x(64)},133 ${x(60)},143 ${x(65)},148C${x(70)},152 ${x(80)},151 92,149
 L94,${LY+2}C${x(84)+lx},${LY-1} ${x(72)+lx},${LY-1} ${x(66)+lx},${LY+4}C${x(61)+lx},${LY+13} ${x(70)},${LY+20} 79,${LY+27}C82,${178+j} 72,${190+j} 73,${204+j}C75,${222+j} 90,${230+j} 108,${232+j}C140,${236+j} 164,250 170,300L300,300L300,0Z`;
 const cav=`M92,149C98,146 98,138 102,133C112,131 122,131 128,126C136,112 146,99 166,97L212,96L214,60L256,72L256,300L224,300L220,240L132,${212+j}C116,${206+j} 112,${196+j} 104,${178+j}L94,${LY+2}Z`;
 const nose=`M74,108C78,98 92,92 102,78C120,56 160,48 200,54C226,56 248,62 256,78L256,112L214,92C180,84 140,86 116,94C104,100 96,106 90,110Z`;
 const velum=s.nasal?`M200,86C220,86 236,104 240,132C240,142 230,142 227,133C222,112 212,98 200,97Z`:`M200,86C222,82 244,82 256,88L256,104C246,108 240,118 236,124C230,126 228,120 229,114C226,104 214,97 200,97Z`;
 const tongue=(st: Shape)=>{const p=[[222,256],...st.t];return `M222,256${spline([...p,[132,212+st.j]])}L150,${222+st.j*.5}Z`};
 const upT=`M99,134L111,132C110,146 105,156 100,161C96,152 96,142 99,134Z`;
 const loT=`M103,${163+j}C108,${170+j} 113,${180+j} 114,${191+j}L105,${190+j}C102,${180+j} 101,${172+j} 103,${163+j}Z`;
 const upL=`M${x(77)},127C${x(64)},133 ${x(60)},143 ${x(65)},148C${x(70)},152 ${x(82)},151 93,149C92,141 ${x(86)},131 ${x(77)},127Z`;
 const loL=`M94,${LY+2}C${x(84)+lx},${LY-1} ${x(72)+lx},${LY-1} ${x(66)+lx},${LY+4}C${x(61)+lx},${LY+13} ${x(70)},${LY+19} 80,${LY+23}C90,${LY+20} 96,${LY+12} 94,${LY+2}Z`;
 const ah=`marker-end="url(#a${n})"`;
 let air='';
 const my=s.fv?155:s.closed?151:(150+ly)/2+1, mx=x(56)-(s.front==='th'?4:0);
 if(!s.vowel&&!(mini&&!s.nasal&&s.air!=='throat')){
  if(s.nasal)air=`<path class="air" d="M246,236C250,190 256,110 226,80C196,58 136,62 108,86C98,96 86,104 74,124" ${ah}/>`;
  else if(s.air==='burst')air=[-13,0,13].map(d=>`<path class="air" d="M${mx-2},${my+d*.35}L${mx-28},${my+d*1.5}" ${ah}/>`).join('');
  else if(s.air==='throat')air=`<path class="air" d="M242,290C248,220 246,160 226,128C200,110 160,112 130,132C110,146 90,${my} ${mx-26},${my}" ${ah}/>`;
  else air=`<path class="air" d="M${mx},${my}L${mx-32},${my}" ${ah}/>`}
 const to=s.to?`<path class="t2" d="M${s.to.t[1]}${spline(s.to.t.slice(1,8))}"/><path class="move" d="M${s.vowel![0]},${s.vowel![1]+20}L${s.to!.vowel![0]+(s.to!.vowel![0]-s.vowel![0])*.1},${s.to!.vowel![1]+ (s.to!.vowel![1]<s.vowel![1]?8:22)}" marker-end="url(#m${n})"/>`:'';
 const hit=s.hit?`<circle class="hit${s.near?' near':''}" cx="${s.hit[0]}" cy="${s.hit[1]}" r="${mini?15:12}"/>`:'';
 const vo=s.voice?`<g class="voz"><path d="M204,268q6,-7 12,0t12,0t12,0t12,0t12,0t12,0"/><path d="M204,280q6,-7 12,0t12,0t12,0t12,0t12,0t12,0"/></g>`:'';
 return `<svg class="mouth" viewBox="${mini?'24 40 240 210':'4 12 292 284'}" role="img" aria-label="Boca de perfil al decir ${sy}"><defs>
 <marker id="a${n}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.4" markerHeight="4.4" orient="auto"><path class="airh" d="M0,0L10,5L0,10Z"/></marker><marker id="m${n}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path class="moveh" d="M0,0L10,5L0,10Z"/></marker></defs>
 <path class="flesh" d="${flesh}"/><path class="cav edge" d="${nose}"/><path class="cav edge" d="${cav}"/><path class="cav" d="${nose}"/><path class="cav" d="${cav}"/><path class="flesh nl" d="M200,86L214,86L214,97L200,97Z"/><path class="soft" d="${velum}"/>
 <path class="tooth" d="${loT}"/>${s.front==='th'?'':`<path class="tooth" d="${upT}"/>`}<path class="tongue" d="${tongue(s)}"/>${s.front==='th'?`<path class="tooth" d="${upT}"/>`:''}${to}<path class="lip" d="${loL}"/><path class="lip" d="${upL}"/>${s.fv?`<path class="tooth" d="${upT}"/>`:''}${hit}${air}${vo}</svg>`}

export function front(sy: string): string {const s=S[sy]!,w=s.w,h=s.h,n=++uid,cx=100,cy=70;
 const T=s.lip==='round'?15:12,B=s.lip==='round'?17:15,o=s.lip==='round'?11:13,W=w+o;
 const inner=h?`M${cx-w},${cy}C${cx-w*.55},${cy-h*1.15} ${cx+w*.55},${cy-h*1.15} ${cx+w},${cy}C${cx+w*.55},${cy+h*1.3} ${cx-w*.55},${cy+h*1.3} ${cx-w},${cy}Z`:'';
 const t=cy-h*.85,b=cy+h*.97;
 const outer=`M${cx-W},${cy}C${cx-W*.6},${t-T*.9} ${cx-16},${t-T-7} ${cx},${t-T}C${cx+16},${t-T-7} ${cx+W*.6},${t-T*.9} ${cx+W},${cy}C${cx+W*.6},${b+B*1.1} ${cx+24},${b+B} ${cx},${b+B}C${cx-24},${b+B} ${cx-W*.6},${b+B*1.1} ${cx-W},${cy}Z`;
 const teeth=(y: number,hh: number)=>`<rect class="tooth" x="${cx-w}" y="${y}" width="${2*w}" height="${hh}"/>`+[-3,-2,-1,0,1,2,3].map(i=>`<path class="gap" d="M${cx+i*13},${y}v${hh}"/>`).join('');
 let ins='';const f=s.front,top=cy-h-3;
 if(h){const up=Math.min(16,h*.62+4);
  if(f==='teeth')ins=teeth(top,h+2.4)+teeth(cy+.8,h+6);
  else if(f==='th')ins=teeth(top,14)+teeth(cy+h*.55,16)+`<path class="tongue" d="M${cx-30},${cy+3}C${cx-30},${cy-9} ${cx+30},${cy-9} ${cx+30},${cy+3}C${cx+28},${cy+h*.95} ${cx-28},${cy+h*.95} ${cx-30},${cy+3}Z"/>`;
  else if(f==='up')ins=`<path class="tongue" d="M${cx-34},${cy+h+6}C${cx-28},${cy-h*.9} ${cx+28},${cy-h*.9} ${cx+34},${cy+h+6}Z"/>`+teeth(top,up*.72);
  else if(f==='fv')ins=teeth(top,h+9);
  else {const lo=s.vowel?cy+h*1.0-(165-s.vowel[1])*.10*(s.vowel[0]<165?1.2:.5):cy+h*.4;
   ins=`<ellipse class="tongue" cx="${cx}" cy="${lo+h*.55}" rx="${w*.72}" ry="${h*.75}"/>`+(s.lip==='round'&&h<20?'':teeth(top,up))}}
 return `<svg class="mouth" viewBox="0 6 200 128" role="img" aria-label="Boca de frente al decir ${sy}"><defs><clipPath id="c${n}"><path d="${inner||'M0,0'}"/></clipPath></defs>
 <path class="lip" d="${outer}"/>${h?`<path class="in" d="${inner}"/><g clip-path="url(#c${n})">${ins}</g>`:`<path class="seam" d="M${cx-w-4},${cy}Q${cx-20},${cy+4} ${cx},${cy+1}Q${cx+20},${cy+4} ${cx+w+4},${cy}"/>`}
 ${f==='fv'?`<path class="lip" d="M${cx-w-4},${cy+1}C${cx-30},${cy+3} ${cx+30},${cy+3} ${cx+w+4},${cy+1}C${cx+w*.6},${b+B} ${cx-w*.6},${b+B} ${cx-w-4},${cy+1}Z"/>`:''}</svg>`}
