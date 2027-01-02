import {kit,type RGB} from './kit';
import {terminus,forecourt,taxi,buffer,FRONT} from './csmt';
import {NAMES} from '../railway/names';
import {yards} from './yard';
import {DynamicTexture,Mesh,MeshBuilder,VertexData,type BaseTexture,type Material,type Scene,type TransformNode} from '@babylonjs/core';
import {stops,clockText} from '../status/timetable';
import {train} from '../railway/active';
import {fill,type Spot} from './plants';
import {CSMT,LINE_END,LINE_START,bays,decks,footbridges,furnish,isStall,BRIDGE_DECK,FLOOR,ROOF_HALF,type Kind} from './stationplan';
import {STATION_HALF,SECOND_TRACK,extraPairs,pairOffset} from './corridor';
// What makes a platform a station: stalls, benches, clocks, train boards, footbridges and the
// station building. Generated scenery; only the train, its times and the clock are real data.
const steel:RGB=[.60,.63,.64],white:RGB=[.92,.91,.87],black:RGB=[.09,.09,.10],red:RGB=[.70,.13,.10],wood:RGB=[.40,.26,.15],blue:RGB=[.16,.34,.52],green:RGB=[.13,.36,.24],cream:RGB=[.93,.86,.68],stone:RGB=[.52,.49,.45],dark:RGB=[.13,.15,.17],yellow:RGB=[.90,.72,.16];
const GOODS:RGB[]=[[.85,.20,.14],[.95,.74,.18],[.18,.45,.70],[.22,.55,.30],[.90,.88,.80],[.62,.24,.50],[.92,.48,.14]];
function stall(kind:'tea'|'snacks'|'books'){
 const k=kit(),main=kind==='tea'?red:kind==='snacks'?blue:green;
 k.box(0,.50,-.58,3.4,1.0,.40,main).box(0,1.02,-.60,3.5,.05,.52,steel).box(0,.08,-.79,3.42,.16,.03,black).box(0,1.25,.77,3.4,2.5,.06,cream);
 for(const x of [-1.68,1.68])k.box(x,1.25,.0,.06,2.5,1.56,main);
 k.box(0,2.54,0,3.5,.07,1.7,steel).box(0,2.80,-.80,3.5,.48,.06,cream);
 for(let i=0;i<10;i++)k.box(-1.575+i*.35,2.38,-1.02,.35,.03,.52,i%2?white:main,-.42);
 for(const [r,y] of [1.18,1.62,2.06].entries()){k.box(0,y,.62,3.3,.04,.28,wood);if(kind!=='books'||r<3)for(let i=0;i<(kind==='books'?22:13);i++){const n=kind==='books'?22:13,h=kind==='books'?.25+.07*((i*7+r)%3):.16+.12*((i*5+r*3)%3)/2;k.box(-1.55+(i+.5)*3.1/n,y+.02+h/2,.60,3.1/n*.82,h,.16,GOODS[(i*3+r*2+(i>>2))%7]);}}
 if(kind==='books'){for(let r=0;r<2;r++)for(let i=0;i<9;i++)k.box(-1.44+i*.36,.38+r*.42,-.83-.05*(1-r),.29,.36,.02,GOODS[(i*2+r*3)%7],.16);for(let i=0;i<7;i++)k.box(-1.35+i*.45,1.07,-.62,.34,.04+.03*(i%3),.26,GOODS[(i*4+1)%7]);}
 else{for(let i=0;i<5;i++)k.tube(-1.45+i*.24,1.17,-.66,.24,.17,.17,[[.86,.62,.30],[.93,.86,.70],[.66,.36,.18]][i%3] as RGB,8).tube(-1.45+i*.24,1.31,-.66,.04,.18,.18,red,8);
  k.box(.75,1.10,-.55,.75,.12,.36,steel).tube(.60,1.26,-.55,.22,.26,.20,[.74,.74,.72],10).tube(.95,1.22,-.55,.14,.30,.34,kind==='tea'?[.42,.40,.38]:[.86,.60,.22],10);for(let i=0;i<6;i++)k.tube(.1+i%3*.09,1.09,-.70+(i>>1)%2*.1,.09,.05,.065,white,6);}
 return k;
}
const make:Record<Kind,()=>ReturnType<typeof kit>>={
 tea:()=>stall('tea'),snacks:()=>stall('snacks'),books:()=>stall('books'),
 water(){const k=kit().box(0,.75,.18,2.5,1.5,.36,[.78,.86,.90]).box(0,1.52,.12,2.62,.06,.56,stone).box(0,.42,-.16,2.5,.12,.44,steel).box(0,.18,-.10,2.3,.36,.24,[.70,.72,.72]).box(0,1.98,.2,2.5,.86,.05,blue);for(const x of [-1.2,1.2])k.box(x,1.7,.2,.06,1.5,.06,steel);for(let i=0;i<5;i++)k.box(-.9+i*.45,.98,-.06,.04,.04,.16,yellow).box(-.9+i*.45,.93,-.13,.035,.10,.035,yellow);return k;},
 bins:()=>kit().tube(0,.42,-.27,.72,.30,.38,[.12,.42,.22],10).tube(0,.42,.27,.72,.30,.38,[.12,.28,.60],10).box(0,.86,0,.05,.05,1.0,steel).box(0,.44,-.5,.05,.88,.05,steel).box(0,.44,.5,.05,.88,.05,steel),
 barrow(){const k=kit().box(0,.52,0,2.1,.07,.95,wood).bar([1.0,.52,-.4],[1.24,1.05,-.4],.05,steel).bar([1.0,.52,.4],[1.24,1.05,.4],.05,steel).box(1.24,1.05,0,.05,.05,.85,steel);for(const x of [-.7,.7])for(const z of [-.4,.4])k.tube(x,.24,z,.08,.48,.48,black,10,Math.PI/2);for(const [x,y,z,w,h,d,c] of [[-.6,.80,0,.75,.5,.75,[.68,.52,.33]],[.2,.75,-.15,.7,.4,.5,[.60,.44,.28]],[.3,1.10,-.12,.5,.3,.42,[.72,.70,.62]],[-.62,1.22,.02,.6,.34,.55,[.24,.32,.44]],[.25,.72,.28,.6,.34,.3,[.44,.16,.14]]] as [number,number,number,number,number,number,RGB][])k.box(x,y,z,w,h,d,c);return k;},
 fire(){const k=kit().box(0,1.45,0,1.45,.06,.08,red).box(0,1.9,.03,1.45,.34,.03,red);for(const x of [-.7,.7])k.box(x,1.03,0,.06,2.06,.06,red);for(let i=0;i<4;i++)k.tube(-.51+i*.34,1.18,0,.26,.17,.26,red,9).box(-.51+i*.34,1.37,0,.02,.14,.02,steel);return k;},
 bag:()=>kit().box(0,.36,0,.46,.60,.24,[1,1,1]).box(0,.36,-.125,.36,.46,.015,[.8,.8,.8]).box(0,.76,.08,.24,.025,.025,black).box(-.11,.70,.08,.02,.12,.02,black).box(.11,.70,.08,.02,.12,.02,black).tube(-.17,.04,.07,.04,.08,.08,black,6,0,Math.PI/2).tube(.17,.04,.07,.04,.08,.08,black,6,0,Math.PI/2),
 planter(){const k=kit().box(0,.24,0,1.2,.48,.6,[.66,.36,.24]).box(0,.47,0,1.1,.05,.5,[.22,.15,.10]);for(let i=0;i<9;i++)k.box(-.48+i*.12,.66+.07*(i%3),(i*7%5-2)*.07,.17,.36+.12*(i%2),.17,i%4===1?[.80,.24,.34]:[.16,.36+.05*(i%3),.13],.3*(i%3-1),.35*(i%5-2)/2);return k;},
};
/** The seat top stays where people already sit, 0.43 above the platform. The back rest is on +x. */
const bench=()=>{const k=kit();for(const x of [-.17,-.03,.11])k.box(x,.41,0,.12,.04,1.9,wood);for(const y of [.60,.76])k.box(.27,y,0,.04,.12,1.9,wood);for(const z of [-.75,.75])k.box(-.02,.19,z,.42,.05,.06,dark).box(-.17,.20,z,.05,.40,.06,dark).box(.22,.42,z,.05,.84,.06,dark);return k;};
/** Roof posts with cross arms. Side roofs peak over the post; island roofs dip to it. */
const post=(island:boolean)=>{const k=kit(),y=island?4.30:4.66,out=island?3.7:2.9,end=island?4.68:4.30;k.box(0,2.62,0,.18,3.3,.18,[.80,.82,.80]).box(0,1.22,0,.34,.5,.34,[.56,.20,.15]).box(0,1.9,0,.20,.10,.20,yellow);for(const s of [-1,1])k.bar([0,y-.05,0],[s*out,end-.05,0],.10,steel).bar([0,3.35,0],[s*1.35,y+(end-y)*1.35/out-.12,0],.07,steel);return k;};
const fan=()=>{const k=kit().tube(0,.36,0,.72,.03,.03,steel,6).tube(0,0,0,.14,.26,.22,white,10);for(let i=0;i<3;i++){const a=i*2*Math.PI/3+.4;for(const r of [.28,.5])k.box(Math.cos(a)*r,-.01,Math.sin(a)*r,.2,.02,.2,white);}return k;};
const fence=()=>{const k=kit();for(const x of [-2.5,0])k.box(x,.55,0,.16,1.25,.16,white);for(const y of [.35,.95])k.box(0,y,0,5,.09,.07,white);for(let i=0;i<10;i++)k.box(-2.25+i*.5,.60,0,.14,1.05,.05,i%2?white:[.78,.77,.72]);return k;};
const frame=(w:number,h:number,up:number)=>()=>{const k=kit().box(0,0,0,w,h,.16,black).box(0,h/2+.03,0,w+.08,.05,.22,steel);for(const s of [-1,1])k.box(s*w*.36,h/2+up/2,0,.035,up,.035,steel);return k;};
/** One bay of the station building, fifteen metres long, its open verandah on -z. */
function house(upper:boolean){const k=kit(),h=3.8;k.box(0,h/2,4.4,15,h,6.0,cream).box(0,h-.12,4.4,15.1,.24,6.1,white);
 if(!upper)k.box(0,.35,1.38,15.04,.7,.06,[.50,.22,.17]).box(0,-.95,3.6,15,1.9,7.6,stone);
 for(let i=0;i<5;i++){const x=-6+i*3,door=!upper&&i%2===1;if(door)k.box(x,1.25,1.38,1.5,2.5,.08,white).box(x,1.2,1.34,1.25,2.35,.05,[.15,.33,.30]).box(x,1.2,1.31,.04,2.3,.03,white).box(x,2.75,1.36,1.3,.34,.05,dark);else{k.box(x,1.75,1.38,1.36,1.7,.08,white).box(x,1.75,1.34,1.12,1.46,.05,dark);for(let b=-2;b<=2;b++)k.box(x+b*.2,1.75,1.31,.03,1.46,.02,white);k.box(x,.86,1.3,1.5,.08,.2,stone);}}
 // The street side: a plinth, tall windows under small shades, and a door in each bay.
 k.box(0,.3,7.43,15.02,.6,.08,upper?cream:[.50,.22,.17]).box(0,h-.35,7.45,15.06,.14,.14,white);
 for(let i=0;i<5;i++){const x=-6+i*3,door=!upper&&i===2;k.box(x,door?1.3:1.75,7.43,door?1.9:1.4,door?2.6:1.8,.08,white).box(x,door?1.25:1.75,7.48,door?1.6:1.14,door?2.5:1.54,.05,door?[.15,.33,.30]:dark).box(x,door?2.85:2.78,7.75,door?2.3:1.7,.07,.7,white);if(!door)k.box(x,1.75,7.52,.05,1.54,.02,white).box(x,1.75,7.52,1.14,.05,.02,white);k.box(x+1.5,h/2,7.45,.22,h,.12,white);}
 for(let i=0;i<6;i++){const x=-7.35+i*2.94;k.box(x,(h-.5)/2,.12,.26,h-.5,.26,white).box(x,.25,.12,.42,.5,.42,upper?white:[.50,.22,.17]).box(x,h-.62,.12,.44,.14,.44,white);}
 k.box(0,h-.36,.12,15,.36,.24,cream);for(let i=0;i<5;i++)for(const s of [-1,1])k.bar([-5.88+i*2.94+s*1.3,h-1.05,.12],[-5.88+i*2.94+s*.75,h-.52,.12],.12,cream);
 if(upper){k.box(0,.85,.12,14.6,.07,.09,white).box(0,.0,.7,15,.14,1.5,white);for(let i=0;i<36;i++)k.box(-7.1+i*.405,.44,.12,.06,.8,.05,white);}else k.box(0,h-.05,.6,15.1,.10,1.6,white);
 return k;}
/** The entrance on the street side: a flat porch on four posts, steps down to the yard, and a board for the name. */
function porch(){const k=kit();k.box(0,3.35,8.35,12,.28,1.9,white).box(0,3.35,9.32,12.1,.42,.08,[.50,.22,.17]).box(0,4.35,8.6,10.4,1.7,.14,[.16,.16,.15]);for(const x of [-5.7,-2,2,5.7])k.box(x,.95,9.1,.34,4.9,.34,cream).box(x,-.9,9.1,.5,1.1,.5,stone);for(let i=0;i<5;i++)k.box(0,-.15-i*.28,7.6+i*.16,7,.29,.5+i*.32,stone);return k;}
/** A covered footbridge. x runs across the tracks from `x0` to `x1`; stairs go down along `down`. */
export function footbridge(x0:number,x1:number,stairs:number[],down:number){
 const k=kit(),y=BRIDGE_DECK,l=x1-x0,mid=(x0+x1)/2,Z=1.5,paint:RGB=[.34,.46,.52];
 k.box(mid,y-.06,0,l,.12,2*Z,stone);for(const z of [-Z,Z])k.box(mid,y-.18,z,l,.42,.12,paint);
 const rail=(a:number,b:number,z:number)=>{if(b-a<.3)return;k.box((a+b)/2,y+1.15,z,b-a,.09,.09,paint).box((a+b)/2,y+.16,z,b-a,.07,.07,paint);const n=Math.max(1,Math.round((b-a)/1.6)),w=(b-a)/n;for(let i=0;i<n;i++){const p=a+i*w;k.box(p,y+.62,z,.07,1.1,.07,paint);k.bar(i%2?[p,y+1.1,z]:[p,y+.2,z],i%2?[p+w,y+.2,z]:[p+w,y+1.1,z],.05,paint);}};
 rail(x0,x1,-Z*down);let from=x0;for(const s of stairs){rail(from,s-1.05,Z*down);from=s+1.05;}rail(from,x1,Z*down);
 for(const x of [x0,x1])k.box(x,y+.62,0,.08,1.1,2*Z,paint);
 const n=Math.max(2,Math.round(l/4.2));for(let i=0;i<=n;i++)for(const z of [-Z,Z])k.box(x0+.05+i*(l-.1)/n,y+1.3,z,.10,2.6,.10,paint);
 for(const s of [-1,1])k.box(mid,y+2.78,s*.92,l+.8,.05,1.94,[.44,.56,.62],s*.17);
 const run=12,rise=y-FLOOR,a=Math.atan2(rise,run),steps=22;
 for(const s of stairs){for(const z of [-1.3,1.3])for(const e of [-.85,.85])k.box(s+e,(y-.3+FLOOR)/2,z,.24,y-.3-FLOOR,.24,paint);
  for(const e of [-1.05,1.05]){const c=(h:number)=>[s+e,(y+FLOOR)/2+h,down*(Z+run/2)] as const;for(const [h,t] of [[-.12,.34],[1.08,.08],[.60,.05]]){const [x,cy,z]=c(h);k.box(x,cy,z,.08,t,Math.hypot(run,rise),paint,down*a);}for(let i=0;i<=8;i++)k.box(s+e,y-rise*i/8+.5,down*(Z+run*i/8),.06,1.15,.06,paint);}
  for(let i=0;i<steps;i++)k.box(s,y-rise*(i+.6)/steps,down*(Z+run*(i+.5)/steps),2.05,.06,run/steps+.05,stone).box(s,y-rise*(i+.15)/steps,down*(Z+run*(i+.98)/steps),2.05,.025,.05,yellow);
  k.box(s,(y+FLOOR)/2-1.75,down*(Z+run*.5),.24,rise/2-.9,.24,paint);}
 return k;
}
const SIGNS:Record<string,[string,string,string,string]>={tea:['चहा · बिस्किटे','TEA & BISCUITS','#8c1d14','#fff4dc'],snacks:['वडापाव · नाश्ता','VADA PAV & SNACKS','#173f63','#fff4dc'],books:['पुस्तके · वर्तमानपत्रे','BOOKS & NEWSPAPERS','#154a2f','#fff4dc'],water:['पिण्याचे पाणी','DRINKING WATER','#1a4a7a','#ffffff'],fire:['आग','FIRE','#a01c14','#ffffff'],ticket:['तिकीट घर','BOOKING OFFICE','#1d3557','#ffffff'],wait:['प्रतीक्षालय','WAITING ROOM','#1d3557','#ffffff'],master:['स्टेशन मास्तर','STATION MASTER','#1d3557','#ffffff']};
/** Bays with a clock, and those with a train board. No fan hangs in front of either. */
const HUNG=[3,10],BOARDS=[1,7,12];
/** What the train board shows: this train's timetabled time here, or nothing where it does not stop. */
export function boardText(name:string){const s=stops.find(s=>s.name===name);if(!s)return;return {train:`${train.number} ${train.name}`.toUpperCase(),to:s.depart===null?`FROM ${train.from==='Pune'?'Pune Jn':train.from}`.toUpperCase():`TO ${train.to}`.toUpperCase(),time:s.depart===null?`ARR ${clockText(s.arrive!)}`:`DEP ${clockText(s.depart)}`};}
export type FurnitureMats={paint:Material;/** The CSMT building, floodlit after dark. */flood:Material;tiles:Material;print:(t:BaseTexture)=>Material;screen:(t:BaseTexture)=>Material};
export function createFurniture(scene:Scene,root:TransformNode,mats:FurnitureMats,roofTop:Mesh){
 const cache=new Map<string,Mesh>(),source=(name:string,build:()=>ReturnType<typeof kit>)=>{let m=cache.get(name);if(!m){m=build().mesh(`station ${name}`,scene);m.material=name==='terminus'?mats.flood:mats.paint;m.setEnabled(false);cache.set(name,m);}return m;};
 const canvas=typeof document!=='undefined',font=(c:CanvasRenderingContext2D,px:number)=>{c.font=`700 ${px}px "Noto Sans Devanagari","Mukta","Kohinoor Devanagari","Nirmala UI",Arial,sans-serif`;};
 const keys=Object.keys(SIGNS);let print:Material|undefined,face:Material|undefined,clock:DynamicTexture|undefined,shown='';
 function letters(){if(print||!canvas)return print;const t=new DynamicTexture('station lettering',{width:1024,height:1024},scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D;c.textAlign='center';c.textBaseline='middle';keys.forEach((k,i)=>{const [a,b,back,ink]=SIGNS[k],y=i*128;c.fillStyle=back;c.fillRect(0,y,1024,128);c.fillStyle=ink;font(c,66);c.fillText(a,256,y+66,470);font(c,50);c.fillText(b,768,y+68,480);});t.update();t.anisotropicFilteringLevel=8;return print=mats.print(t);}
 function led(name:string,w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){const t=new DynamicTexture(name,{width:w,height:h},scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D;draw(c);t.update();t.anisotropicFilteringLevel=8;return t;}
 function tell(time:number){const text=clockText(time);if(text===shown||!clock)return;shown=text;const c=clock.getContext() as unknown as CanvasRenderingContext2D;c.fillStyle='#050505';c.fillRect(0,0,256,128);c.fillStyle='#ff3b22';c.textAlign='center';c.textBaseline='middle';c.font='700 92px "Courier New",monospace';c.fillText(text,128,70,240);clock.update();if(dial)hands(dial,time);}
 // The clock on the CSMT front keeps the same time.
 let dial:DynamicTexture|undefined,dialFace:Material|undefined;
 function hands(t:DynamicTexture,time:number){const c=t.getContext() as unknown as CanvasRenderingContext2D,m=time/60%60,h=time/3600%12;c.fillStyle='#f3efe2';c.fillRect(0,0,256,256);c.strokeStyle='#15130f';c.fillStyle='#15130f';c.lineCap='round';c.textAlign='center';c.textBaseline='middle';c.font='700 27px Georgia,"Times New Roman",serif';['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{const a=i*Math.PI/6;c.save();c.translate(128+Math.sin(a)*98,128-Math.cos(a)*98);c.rotate(a);c.fillText(n,0,0);c.restore();});
  const hand=(a:number,l:number,w:number)=>{c.lineWidth=w;c.beginPath();c.moveTo(128-Math.sin(a)*14,128+Math.cos(a)*14);c.lineTo(128+Math.sin(a)*l,128-Math.cos(a)*l);c.stroke();};hand(h*Math.PI/6,52,11);hand(Math.floor(m)*Math.PI/30,80,7);t.update();}
 return {tell,
  /** Everything at one station, relative to its own origin. */
  build(name:string,m0:number,back:number,at:(m:number,side:number,y:number,turn?:number)=>Spot,time:number):{meshes:Mesh[];flat:Mesh[]}{
   const meshes:Mesh[]=[],flat:Mesh[]=[],add=(key:string,make:()=>ReturnType<typeof kit>,list:Spot[])=>{if(!list.length)return;const m=source(key,make).clone(`station ${key}`,root);m.makeGeometryUnique();m.receiveShadows=true;m.isPickable=false;fill(m,list);meshes.push(m);};
   const all=decks(m0),pieces=furnish(m0),posts=bays(m0),zones=footbridges(m0);
   for(const k of Object.keys(make) as Kind[])add(k,make[k],pieces.filter(p=>p.kind===k).map(p=>{const t=p.tint??[1,1,1];return {...at(p.m,p.side,FLOOR,p.turn),r:t[0],g:t[1],b:t[2]};}));
   add('post side',()=>post(false),posts.flatMap(m=>all.filter(d=>!d.island).map(d=>at(m,d.posts,0))));add('post island',()=>post(true),posts.flatMap(m=>all.filter(d=>d.island).map(d=>at(m,d.posts,0))));
   add('bench',bench,posts.flatMap(m=>all.map(d=>at(m+2.5,d.posts+(d.left?.8:-.8),FLOOR,d.left?Math.PI:0))));
   add('fan',fan,posts.flatMap((m,i)=>m+6.5<m0+ROOF_HALF?all.filter(d=>!HUNG.concat(d.left?BOARDS:[]).some(k=>k===i||k===i+1)).map(d=>at(m+6.5,d.posts+(d.left?1.5:-1.5),3.72)):[]));
   const grand=/CSMT/.test(name),panels:Spot[]=[];for(const d of all)if(!d.island)for(let m=m0-(d.left||LINE_START>-1e6&&grand?back:STATION_HALF)+2.5;m<m0+STATION_HALF;m+=5)if(!d.left||grand||Math.abs(m-m0)>40)panels.push(at(m,d.left?d.from+.12:d.to-.12,FLOOR,Math.PI/2));add('fence',fence,panels);
   // Clocks and train boards hang over the platform and face along it, both ways.
   const edge=(d:typeof all[number],by:number)=>d.left?d.to-by:d.from+by,clocks=all.flatMap(d=>HUNG.map(i=>at(posts[i]+6.5,edge(d,2.4),3.72))),text=boardText(name),trains=text?BOARDS.map(i=>at(posts[i]+6.5,edge(all[0],2.7),3.66)):[];
   add('clock',frame(1.1,.55,.45),clocks);add('train board',frame(3.1,.80,.35),trains);
   for(const z of zones){const s=all.map(d=>d.back);add(`footbridge ${name} ${z.m.toFixed(0)}`,()=>footbridge(s[0]-1.3,s.at(-1)!+1.3,s,z.down),[at(z.m,0,0)]);}
   // The station building stands behind the left platform; its middle has a second storey.
   const wing=/Kalyan|Dadar|CSMT|Pune|Thane|Nashik|Solapur|Nagpur|Belagavi|Hubballi|Kolhapur|Sambhajinagar|Jalna|Nanded|Ballarshah|Parbhani|Miraj|Manmad|Bhusaval|Akola|Latur/.test(name)?2:0,hall=(grand?[]:[-2,-1,0,1,2]).map(i=>({i,up:Math.abs(i)<=wing?1:0})),front=all[0].from-.35;
   add('house',()=>house(false),hall.map(h=>at(m0+h.i*15,front,FLOOR,-Math.PI/2)));add('house upper',()=>house(true),hall.filter(h=>h.up).map(h=>at(m0+h.i*15,front,FLOOR+3.8,-Math.PI/2)));
   if(hall.length){const cap=roofTop.clone('station roof tiles',root);cap.makeGeometryUnique();cap.isPickable=false;cap.receiveShadows=true;fill(cap,hall.map(h=>at(m0+h.i*15,front-3.6,FLOOR+3.75+h.up*3.8,-Math.PI/2)));meshes.push(cap);}
   const yard=hall.length&&yards.some(y=>y.m===m0),entry=yard?at(m0,front,FLOOR,-Math.PI/2):undefined;if(entry)add('porch',porch,[entry]);
   if(grand){const y=.98,mid=at(CSMT.m,CSMT.side,y,-Math.PI/2),spot=(x:number,z:number,turn:number)=>at(CSMT.m+x,CSMT.side-z,y-.05,turn);
    add('terminus',terminus,[mid]);add('terminus trees and street',forecourt,[mid]);add('taxi',taxi,[-88,-64,-41,-33,-12,18,26,51,83,104].map(x=>spot(x,-36,0)).concat([-52,-20,-3,37,62,90,128].map(x=>spot(x,-46,Math.PI)),[-9,-4.5,4.5,9,13.5].map(x=>spot(x,-28.2,Math.PI/2+.1))));
    const start=LINE_START>-1e6,stop=start?LINE_START+1.2:LINE_END-1.2,about=start?Math.PI:0,pairs=extraPairs(m0,m0+1).map(k=>pairOffset(k,m0));add('buffer',buffer,[0,...pairs].flatMap(p=>[at(stop,p,.2,about),at(stop,p+SECOND_TRACK,.2,about)]));
    const from=all[0].from,to=all.at(-1)!.to;const flip=start?-1:1;add('concourse',()=>kit().box(flip*(from+to)/2,.38,0,to-from,1.2,22,[.62,.60,.56]).box(flip*(from+to)/2,.985,-10.75,to-from,.02,.35,yellow),[at(start?LINE_START-11.2:LINE_END+11.2,0,0,about)]);
    if(canvas){if(!dial){dial=new DynamicTexture('terminus clock',{width:256,height:256},scene,true);dial.anisotropicFilteringLevel=8;dialFace=mats.print(dial);hands(dial,time);}const f=MeshBuilder.CreateDisc('terminus clock',{radius:FRONT.clockR,tessellation:28},scene);f.position.set(0,FRONT.clockY,FRONT.clockZ);f.bakeCurrentTransformIntoVertices();f.parent=root;f.material=dialFace!;f.isPickable=false;fill(f,[mid]);flat.push(f);}}
   if(canvas){
    const quads=(mesh:string,mat:Material,list:{s:Spot;x:number;y:number;z:number;w:number;h:number;v0:number;v1:number}[])=>{const pos:number[]=[],uv:number[]=[],idx:number[]=[],nor:number[]=[];for(const {s,x,y,z,w,h,v0,v1} of list){const c=Math.cos(s.a),n=Math.sin(s.a),q=pos.length/3;for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]){const px=x+(u-.5)*w;pos.push(s.x+c*px+n*z,s.y+y+(v-.5)*h,s.z-n*px+c*z);uv.push(u,v0+(v1-v0)*v);nor.push(-n,0,-c);}idx.push(q,q+2,q+1,q,q+3,q+2);}
     const d=new VertexData(),m=new Mesh(mesh,scene);d.positions=pos;d.uvs=uv;d.indices=idx;d.normals=nor;d.applyToMesh(m);m.parent=root;m.material=mat;m.isPickable=false;m.receiveShadows=true;flat.push(m);return m;};
    const row=(k:string)=>{const i=keys.indexOf(k);return {v0:1-(i+.97)/8,v1:1-(i+.03)/8};};
    quads('station lettering',letters()!,[...pieces.filter(p=>isStall(p.kind)||p.kind==='water'||p.kind==='fire').map(p=>({s:at(p.m,p.side,FLOOR,p.turn),x:0,...(p.kind==='water'?{y:1.98,z:.17,w:2.4,h:.34}:p.kind==='fire'?{y:1.9,z:.01,w:1.4,h:.2}:{y:2.80,z:-.835,w:3.36,h:.42}),...row(p.kind)})),...hall.flatMap(h=>[-3,3].map((x,j)=>({s:at(m0+h.i*15,front,FLOOR,-Math.PI/2),x,y:3.02,z:1.30,w:2.5,h:.31,...row(h.i===0?'ticket':(h.i+j)%2?'wait':'master')})))]);
    if(!clock){clock=led('station clock',256,128,()=>{});face=mats.screen(clock);}shown='';tell(time);
    const both=(s:Spot)=>[s,{...s,a:s.a+Math.PI}];quads('station clocks',face!,clocks.flatMap(both).map(s=>({s,x:0,y:0,z:-.085,w:1.02,h:.48,v0:0,v1:1})));
    if(entry){const [mr,,en]=NAMES[name]??['','',name],t=led(`street board ${name}`,1024,160,c=>{c.fillStyle='#f2c81a';c.fillRect(0,0,1024,160);c.fillStyle='#14120d';c.textAlign='center';c.textBaseline='middle';c.font='700 74px "Noto Sans Devanagari","Nirmala UI",sans-serif';c.fillText(mr||en,512,mr?50:80,980);if(mr){c.font='700 50px Arial,sans-serif';c.fillText(en.toUpperCase(),512,120,980);}}),m=mats.print(t),mesh=quads('street board',m,[{s:{...entry,a:entry.a+Math.PI},x:0,y:4.35,z:-8.68,w:10.2,h:1.55,v0:0,v1:1}]);mesh.onDisposeObservable.addOnce(()=>{m.dispose();t.dispose();});}
    if(text){const t=led(`train board ${name}`,1024,256,c=>{c.fillStyle='#050505';c.fillRect(0,0,1024,256);c.textBaseline='middle';c.font='700 92px "Courier New",monospace';c.fillStyle='#ffb02e';c.textAlign='left';c.fillText(text.train,24,72,976);c.fillStyle='#ff5a30';c.fillText(text.to,24,188,560);c.textAlign='right';c.fillStyle='#5dff6a';c.fillText(text.time,1000,188,390);}),m=mats.screen(t),mesh=quads('station train boards',m,trains.flatMap(both).map(s=>({s,x:0,y:0,z:-.085,w:3.0,h:.72,v0:0,v1:1})));mesh.onDisposeObservable.addOnce(()=>{m.dispose();t.dispose();});}
   }
   return {meshes,flat};
  }};
}
