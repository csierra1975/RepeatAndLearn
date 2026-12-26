// What the drawings of the fichas are made of: outlines, tubes of changing width and simple shapes, as SVG.
const n1=v=>Math.round(v*10)/10;
const cr=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
/** A tube of changing width: arms, fingers, bones and muscles. Each point is [x, y, radius]. */
export function tube(p){const s=[];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;for(let k=0;k<8;k++){const t=k/8;s.push([0,1,2].map(j=>cr(a[j],b[j],c[j],d[j],t)))}}
 s.push(p[p.length-1]);const L=[],Q=[];s.forEach((q,i)=>{const a=s[i-1]||q,b=s[i+1]||q,dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,x=-dy/l*q[2],y=dx/l*q[2];L.push([q[0]+x,q[1]+y]);Q.push([q[0]-x,q[1]-y])});
 const f=q=>n1(q[0])+','+n1(q[1]),r0=n1(p[0][2]),r1=n1(p[p.length-1][2]);
 return `M${L.map(f).join('L')}A${r1},${r1} 0 0 0 ${f(Q[Q.length-1])}L${Q.reverse().map(f).join('L')}A${r0},${r0} 0 0 0 ${f(L[0])}Z`}
export function blob(p){const N=p.length;let d=`M${p[0]}`;for(let i=0;i<N;i++){const a=p[(i-1+N)%N],b=p[i],c=p[(i+1)%N],e=p[(i+2)%N];d+=`C${n1(b[0]+(c[0]-a[0])/6)},${n1(b[1]+(c[1]-a[1])/6)} ${n1(c[0]-(e[0]-b[0])/6)},${n1(c[1]-(e[1]-b[1])/6)} ${c}`}return d+'Z'}
export const sym=h=>blob([...h,...h.slice().reverse().filter(p=>p[0]!==0).map(p=>[-p[0],p[1]])]);
export const mir=p=>p.map(q=>[-q[0],...q.slice(1)]);
export const both=p=>[tube(p),tube(mir(p))];
export const uni=(ds,f,s,w=1.8)=>`<g fill="${s}" stroke="${s}" stroke-width="${2*w}" stroke-linejoin="round">${ds.map(d=>`<path d="${d}"/>`).join('')}</g><g fill="${f}">${ds.map(d=>`<path d="${d}"/>`).join('')}</g>`;
export const P=(d,f='none',s='none',w=1.8,x='')=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
export const R=(x,y,w,h,r,f,s='none',sw=1.8)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
export const E=(x,y,a,b,f,s='none',w=1.8)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
export const T=(x,y,t,z,f,w=700)=>`<text x="${x}" y="${y}" font-size="${z}" font-weight="${w}" fill="${f}" text-anchor="middle">${t}</text>`;
export const M=(s)=>s+`<g transform="scale(-1,1)">${s}</g>`;
/** Moves, sizes and turns a piece. */
export const at=(x,y,s,k=1,r=0)=>`<g transform="translate(${x},${y})${r?` rotate(${r})`:''}${k===1?'':` scale(${k})`}">${s}</g>`;
/** The other way round, facing right instead of left. */
export const flip=(s)=>`<g transform="scale(-1,1)">${s}</g>`;
export const L=(d,s,w=1.8,x='')=>P(d,'none',s,w,x);
/** A line with an outline: legs of furniture, handles, stalks. */
export const rod=(d,f,s,w)=>L(d,s,w+3.4)+L(d,f,w);

export const C={
 ink:'#33403d',dark:'#141c1a',white:'#fff',cream:'#fff6df',
 red:'#e4574f',redD:'#97261f',redL:'#f07a72',green:'#2f9c82',greenD:'#14594a',greenL:'#6fc0ae',leaf:'#6fb573',leafD:'#2f6b3a',leafL:'#8cc78a',
 blue:'#3f76b5',blueD:'#23486f',blueL:'#6a9ad0',sky:'#bfe3f5',skyD:'#6d9ab0',sea:'#4aa3c7',seaD:'#1f5f7a',
 sun:'#ffc94d',sunD:'#a06a12',orange:'#f7933e',orangeD:'#9a5a12',wood:'#e9b872',woodM:'#c98d45',woodD:'#8a5a20',brown:'#8a5a3a',brownD:'#4a2c1a',
 steel:'#dfe7e6',steelM:'#a9b8b4',steelD:'#6d7c79',pink:'#f3b5aa',pinkD:'#b0675c',violet:'#8d6bb8',violetD:'#4f3576',
 skin:'#f3d3bf',skinD:'#a9745c',skin2:'#c98d6a',skin2D:'#7a4a2a',skin3:'#8a5a40',skin3D:'#4a2c1a',
};
const SKINS=[[C.skin,C.skinD],[C.skin2,C.skin2D],[C.skin3,C.skin3D]];
const HAIR={brown:['#6b4226','#3f2412'],black:['#33292a','#141010'],fair:['#e8b94f','#a06a12'],red:['#c8622d','#7d3412'],grey:['#d7dbd9','#7d8a86']};
/** A face looking ahead, centred, about 120 wide and 150 high. */
export function face({skin=0,hair='brown',cut='short',mouth='smile',eyes='open',brow=0,beard=0,glasses=0,extra=''}={}){
 const [k,kd]=SKINS[skin],[h,hd]=HAIR[hair];let s='';
 if(cut==='long')s+=P('M-60,-10C-66,-80 66,-80 60,-10L64,62Q40,76 34,40H-34Q-40,76 -64,62Z',h,hd);
 if(cut==='bun')s+=E(0,-72,20,18,h,hd);
 if(cut==='tails')s+=M(P(blob([[50,-20],[76,-16],[84,20],[70,50],[60,20]]),h,hd));
 if(cut==='curly')s+=uni([[-46,-34],[-30,-58],[0,-66],[30,-58],[46,-34],[-54,-8],[54,-8]].map(([x,y])=>`M${x-22},${y}a22,22 0 1 0 44,0a22,22 0 1 0 -44,0Z`),h,hd);
 s+=M(E(54,8,9,12,k,kd))+P(sym([[0,-66],[38,-56],[54,-14],[50,28],[30,62],[0,74]]),k,kd);
 if(beard)s+=P('M-53,14C-50,70 -24,82 0,82C24,82 50,70 53,14C44,34 34,30 20,28Q0,22 -20,28C-34,30 -44,34 -53,14Z',h,hd);
 if(cut==='short')s+=P('M-56,0C-66,-54 -34,-80 4,-78C44,-78 66,-48 56,0C52,-10 48,-20 44,-28C24,-24 4,-30 -8,-42C-16,-28 -34,-20 -46,-20C-50,-14 -54,-8 -56,0Z',h,hd);
 if(cut==='long'||cut==='bun'||cut==='tails')s+=P('M-57,4C-64,-50 -36,-78 0,-78C36,-78 64,-50 57,4C50,-14 40,-34 18,-46C-4,-30 -40,-22 -57,4Z',h,hd);
 if(cut==='curly')s+=uni([[-34,-44],[-12,-54],[12,-54],[34,-44]].map(([x,y])=>`M${x-15},${y}a15,15 0 1 0 30,0a15,15 0 1 0 -30,0Z`),h,hd);
 if(cut==='bald')s+=M(P('M52,-24C62,-14 60,4 55,10C54,0 52,-8 48,-14Z',h,hd));
 const by=-14;
 s+=M(L(brow>0?`M10,${by-4}q10,-10 22,-4`:brow<0?`M9,${by+6}L31,${by-6}`:`M10,${by}q10,-7 22,-1`,hd,3.2));
 if(eyes==='open')s+=M(E(21,6,8.4,9.4,C.white,kd,1.5)+E(20,7,4.8,5.8,'#3b2415')+E(21.6,5,1.6,1.8,C.white));
 if(eyes==='wide')s+=M(E(21,5,11,12.5,C.white,kd,1.6)+E(21,6,4.4,5,'#3b2415'));
 if(eyes==='closed')s+=M(L('M12,8q9,7 18,0','#3b2415',3));
 if(eyes==='happy')s+=M(L('M12,10q9,-10 18,0','#3b2415',3));
 if(eyes==='down')s+=M(E(21,8,8.4,8,C.white,kd,1.5)+E(20,11,4.8,4.6,'#3b2415')+P('M11,6Q21,-4 31,8Q21,2 11,6Z',k,kd,1.3));
 if(glasses)s+=M(E(21,6,15,14,'#ffffff55',C.ink,2.6))+L('M-6,4Q0,0 6,4',C.ink,2.6);
 s+=M(E(35,27,8,5,skin===2?'#a86a50':'#eeb3a0','none'))+L('M-2,9q-7,14 -5,18q5,4 11,0',kd,1.8);
 const mo={smile:P('M-18,38Q0,45 18,38Q14,57 0,57Q-14,57 -18,38Z','#5b1f1d','#9c4840')+P('M-15,40.5Q0,46 15,40.5L13,45Q0,50 -13,45Z',C.white),
  calm:L('M-13,43q13,9 26,0','#9c4840',3),flat:L('M-13,46h26','#9c4840',3),sad:L('M-15,52q15,-15 30,0','#9c4840',3.2),
  open:E(0,48,10,13,'#5b1f1d','#9c4840'),angry:P('M-18,54Q-16,38 0,38Q16,38 18,54Z','#5b1f1d','#9c4840')+L('M-14,48h28',C.white,4),
  yawn:E(0,49,15,17,'#5b1f1d','#9c4840')+E(0,60,9,5,C.red),wave:L('M-15,47q5,-7 10,0t10,0t10,0','#9c4840',3),tongue:P('M-16,40Q0,46 16,40Q12,54 0,54Q-12,54 -16,40Z','#5b1f1d','#9c4840')+P('M-7,48H7V60Q0,68 -7,60Z',C.red,C.redD,1.4)};
 return s+mo[mouth]+extra}
/** Someone from the chest up, centred on the face: the clothes in the colours given. */
export const bust=(o={},shirt=C.green,shirtD=C.greenD,extra='')=>{const [k,kd]=SKINS[o.skin??0];
 return P('M-86,150C-86,104 -60,94 -26,86H26C60,94 86,104 86,150Z',shirt,shirtD,2)+P('M-20,58V88Q0,108 20,88V58Z',k,kd)+extra+face(o)};
/** Someone standing, seen from the front: about 90 wide and 230 high, feet at 0. */
export function person({skin=0,shirt=C.green,shirtD=C.greenD,trousers=C.blue,trousersD=C.blueD,shoes=C.ink,skirt=0,arms='down',long=0,...o}={}){
 const [k,kd]=SKINS[skin],armL=arms==='up'?[[-26,-138,9],[-44,-160,8],[-48,-186,7]]:arms==='out'?[[-26,-138,9],[-46,-120,8],[-62,-108,7]]:[[-26,-138,9],[-36,-112,8],[-38,-84,7]];
 const cut=armL.map(p=>[p[0],p[1],p[2]+2]).slice(0,long?3:2);if(!long)cut[1]=[(armL[0][0]+armL[1][0])/2-1,(armL[0][1]+armL[1][1])/2,11];
 return uni(both(skirt?[[13,-60,8],[13,-30,7],[13,-8,6]]:[[14,-70,12],[14,-40,10],[14,-10,9]]),skirt?k:trousers,skirt?kd:trousersD)
 +M(P('M5,0V-8Q14,-14 23,-6Q30,-4 30,0Z',shoes,C.dark,1.5))
 +(skirt?P('M-24,-84H24L36,-44Q0,-36 -36,-44Z',trousers,trousersD):P('M-25,-90H25L27,-62H-27Z',trousers,trousersD)+P('M-24,-88H24V-64H-24Z',trousers))
 +uni(both(armL),k,kd)+uni([...both(cut),'M-30,-146Q0,-156 30,-146L27,-78H-27Z'],shirt,shirtD)+P('M-8,-160V-148Q0,-140 8,-148V-160Z',k,kd,1.5)+at(0,-184,face({skin,...o}),.46)}

/** Things in rows, each with its name below: gives the drawing and where each name goes. */
export function grid(items,{cols=4,w=800,h=600,bg='#f3f8f6',tiles=1,scale=1,dy=0}={}){
 const rows=Math.ceil(items.length/cols),cw=w/cols,ch=h/rows,tints=['#fdeee4','#fff3d6','#dff0ea','#e2ecf8'];
 const spot=i=>{const r=Math.floor(i/cols),last=items.length-r*cols,off=last<cols?(cols-last)*cw/2:0;return[cw*(i%cols+.5)+off,ch*(r+.5)]};
 return{draw:()=>R(0,0,w,h,0,bg)+items.map(([,d],i)=>{const[x,y]=spot(i);return(tiles?R(x-cw/2+7,y-ch/2+7,cw-14,ch-14,18,tints[(i+Math.floor(i/cols))%4]):'')+at(x,y-14+dy,typeof d==='function'?d():d,scale)}).join(''),
  tags:Object.fromEntries(items.map(([id],i)=>{const[x,y]=spot(i);return[id,[x,y+ch/2-25]]}))}}
