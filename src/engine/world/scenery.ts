import {Mesh,RawTexture,Texture,VertexData,Constants,type Material,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,kmAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt,surfaceOf} from '../railway/structures';
import {inGhats} from '../railway/active';
import {scenic,places} from '../railway/scenic';
import {lastTrack} from './corridor';
import {stationGap} from './stations';
import {onRoad} from './roads';
import {kit,type RGB} from './kit';
import {fbm,mix,random,smooth} from './noise';
import {icicle,snowAt} from './winter';
import {HOLLOWS} from './look';
import type {Land} from './land';
// Hill forts and waterfalls. Forts and the named waterfalls stand where the map has them; their shapes are not surveyed.
// In the hills more streams fall beside the line by a repeatable pattern: those are generated.
export type Fall={x:number;z:number;/** Unit vector from the foot of the fall into the hill. */ux:number;uz:number;high:number;wide:number;/** How far back the hill goes for each metre it rises. */lean:number;mapped:boolean;/** Comes down in several steps, over a gorge of its own. */steps?:boolean};
/** Which way the ground rises at a place, and how steeply. */
function slope(land:Land,x:number,z:number,d=30){const gx=(land.height(x+d,z)-land.height(x-d,z))/(2*d),gz=(land.height(x,z+d)-land.height(x,z-d))/(2*d),l=Math.hypot(gx,gz);return {l,x:gx/(l||1),z:gz/(l||1)};}
const PITCH=420,GREAT=1300;
const hilly=(m:number)=>m>=0&&m<=totalGeometryM&&inGhats(kmAtMeters(m));
/** Whether the hollow of a fall leaves the line, the roads and the houses alone. */
function room(land:Land,f:Fall){const W=reachOf(f),D=f.high*f.lean;return [[0,0],[0,D],[W,D*.5],[-W,D*.5],[W,0],[-W,0]].every(([a,b])=>{const x=f.x+f.uz*a+f.ux*b,z=f.z-f.ux*a+f.uz*b,p=land.nearest(x,z);return p.d>24&&!onRoad(x,z,14)&&land.town(x,z,p)<.14;});}
/** Whether a seat by the window shows a fall: not above the top of the glass, and nothing of the land in between. */
function inView(land:Land,p:{x:number;y:number;z:number},x:number,z:number,h:number,up:number,d:number,deep:number){
 const eye=p.y+2.7,aim=h+up*.3;return (h+up*.85-eye)/((d+deep)*1.24)<.33&&[.15,.3,.45,.6,.75,.9].every(t=>land.height(p.x+(x-p.x)*t,p.z+(z-p.z)*t)<eye+(aim-eye)*t+.6);}
/** The Dudhsagar Falls, where the map has them. Foot and crest follow the gorge in the measured heights, about 270 m apart. */
const GREATEST=places.filter(p=>p.en==='Dudhsagar Falls').map(p=>({x:p.x,z:p.z}));
function cascadeFall(land:Land,x0:number,z0:number):Fall{const fx=x0-16,fz=z0-270,dx=58,dz=425,l=Math.hypot(dx,dz);return {x:fx,z:fz,ux:dx/l,uz:dz/l,high:land.height(x0+42,z0+155)-land.height(fx,fz),wide:11,lean:0,mapped:true,steps:true};}
const besideGreatest=(f:Fall)=>GREATEST.some(g=>Math.hypot(f.x-g.x,f.z-g.z)<620);
/** How far the hollow reaches into the hill. */
const deepOf=(f:Fall)=>f.steps?452:f.high*f.lean;
/** The stream that falls beside stretch `k` of the line, if the hill there is steep enough. */
export function streamAt(land:Land,k:number):Fall|undefined{
 const r=random(k,13,1601),m=k*PITCH+r()*200;if(!hilly(m)||tunnelAt(m,50)||bridgeAt(m,40)||stationGap(m)<380||r()>.9)return undefined;
 const p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading);let best:Fall|undefined,most=9;
 for(const e of [-1,1])for(const d of [30,40,52,68,90,125,165,210]){const side=e>0?lastTrack(m)+d:-d,x=p.x+c*side,z=p.z-s*side,ux=c*e,uz=-s*e,h=land.height(x,z),up=land.height(x+ux*26,z+uz*26)-h;if(h>p.y-4&&up>most&&inView(land,p,x,z,h,up,d,24)){most=up;best={x,z,ux,uz,high:Math.min(26,up*.95),wide:3+r()*3,lean:26/up,mapped:false};}}
 return best&&!besideGreatest(best)&&room(land,best)?best:undefined;
}
/** A tall fall on the hillside above stretch `k`, where the line looks straight at a great slope. */
export function greatFallAt(land:Land,k:number):Fall|undefined{
 const r=random(k,17,1603),m=k*GREAT+r()*500;if(!hilly(m)||stationGap(m)<300||r()>.95)return undefined;let best:Fall|undefined,most=24;
 for(const on of [0,240,480]){const at=m+on;if(!hilly(at)||tunnelAt(at,60))continue;const p=poseAtMeters(at),c=Math.cos(p.heading),s=Math.sin(p.heading);
  for(const e of [-1,1])for(const d of [120,165,215,275,345,420]){const side=e>0?lastTrack(at)+d:-d,x=p.x+c*side,z=p.z-s*side;let g=slope(land,x,z,26);if(g.l<.4)continue;
   // It must face the line, more or less, and nothing may stand between.
   if(g.x*c*e-g.z*s*e<.35)continue;const h=land.height(x,z),up=land.height(x+g.x*60,z+g.z*60)-h;if(up*(1-d/1200)<=most||h<p.y-70)continue;
   if(!inView(land,p,x,z,h,up,d,55))continue;
   most=up*(1-d/1200);best={x,z,ux:g.x,uz:g.z,high:Math.min(64,up*.95),wide:6.5+r()*4,lean:57/Math.min(64,up*.95),mapped:false};}}
 return best&&!besideGreatest(best)&&room(land,best)?best:undefined;
}
const known=new WeakMap<Land,Map<string,Fall|undefined>>();
/** Every generated fall, worked out once: streams by 's', tall ones by 'g'. */
export function fallFor(land:Land,kind:'s'|'g',k:number){let list=known.get(land);if(!list)known.set(land,list=new Map());const id=kind+k;if(!list.has(id))list.set(id,kind==='s'?streamAt(land,k):greatFallAt(land,k));return list.get(id);}
/** The falls near a place on the line, nearest stretches first. */
export function fallsNear(land:Land,meters:number,reach:number):Fall[]{const out:Fall[]=[];for(const [kind,pitch] of [['s',PITCH],['g',GREAT]] as const)for(let k=Math.floor((meters-reach)/pitch);k<=Math.ceil((meters+reach)/pitch);k++){const f=fallFor(land,kind,k);if(f)out.push(f);}
 if(GREATEST.length){const o=poseAtMeters(meters);for(const g of GREATEST)if(Math.hypot(g.x-o.x,g.z-o.z)<reach+600)out.push(cascadeFall(land,g.x,g.z));}return out;}
/** Whether a place lies on a fall's rock, or in the gap below it through which it is seen. */
export function onFall(f:Fall,x:number,z:number){const dx=x-f.x,dz=z-f.z,into=dx*f.ux+dz*f.uz,across=Math.abs(dx*f.uz-dz*f.ux),W=reachOf(f);if(f.steps)return into>0?into<deepOf(f)+6&&across<W*Math.max(0,1-(into/deepOf(f))**ROUND)**(1/ROUND)-7:into>-170&&across<46-into*.1;return into>0?into<f.high*f.lean+6&&across<W+4:into>-30-f.high&&across<f.wide*1.5+f.high*.22-into*.16;}
/** A mapped waterfall: at the steepest ground close to its point, if the heights show a drop there at all. */
export function mappedFall(land:Land,x0:number,z0:number):Fall|undefined{
 let x=x0,z=z0,most=0;for(let a=-96;a<=96;a+=24)for(let b=-96;b<=96;b+=24){const l=slope(land,x0+a,z0+b).l-Math.hypot(a,b)*.0012;if(l>most){most=l;x=x0+a;z=z0+b;}}
 const g=slope(land,x,z),up=Math.max(0,land.height(x+g.x*34,z+g.z*34)-land.height(x,z));return up<8?undefined:{x,z,ux:g.x,uz:g.z,high:Math.min(44,up*1.05),wide:Math.min(5.5,2+up*.16),lean:34/up,mapped:true};
}
/** Half the width of the hollow at its mouth. */
const reachOf=(f:Fall)=>f.steps?58:f.high>30?f.wide*2.2+f.high*.24:f.high*.55+f.wide*1.5;
/** How square the outline of a hollow is. The ground inside it is left out by the same rule in look.ts. */
export const ROUND=2.6;
const basalt:RGB=[.56,.50,.43];
type Surface={pos:number[];idx:number[];col:number[];uv:number[]};
/** One boulder, its top lighter than its sides, or white with snow. */
function stone({pos,idx,col,uv}:Surface,put:(a:number,y:number,b:number)=>{x:number;y:number;z:number},a:number,y:number,b:number,size:number,shade:number,white:number,k:number){
 const at=pos.length/3;for(let j=0;j<=4;j++)for(let i=0;i<=7;i++){const p=j/4*Math.PI,q=i%7/7*Math.PI*2,l=size*(.8+.45*fbm(Math.cos(q)*1.3+k*3,Math.sin(q)*1.3+j*.6,2,1655)),c=basalt.map((v,i)=>mix(v*shade*(j<2?1.1:.8),[.80,.83,.87][i],white*(j<2?1:0))),v=put(a+Math.sin(p)*Math.cos(q)*l*1.2,y+Math.cos(p)*l*.8,b+Math.sin(p)*Math.sin(q)*l);pos.push(v.x,v.y,v.z);col.push(c[0],c[1],c[2],1);uv.push(i*.5,j*.5);
  if(j&&i===7)for(let n=0;n<7;n++){const o=at+j*8+n,u=at+(j-1)*8+n;idx.push(o,u,o+1,o+1,u,u+1);}}}
/** A stream has cut a hollow into the hillside: rock walls all round its back, a floor of stones, and the water drops over the edge into it. */
export function rock(f:Fall,land:Land,y0:number,frost:number){
 const tall=f.high>30,W=reachOf(f),D=f.high*f.lean,rx=f.uz,rz=-f.ux,n=tall?72:48,rows=tall?36:18,pos:number[]=[],idx:number[]=[],col:number[]=[],uv:number[]=[],white=smooth(.25,.7,frost);
 const ground=(a:number,b:number)=>land.height(f.x+rx*a+f.ux*b,f.z+rz*a+f.uz*b)-y0,put=(a:number,y:number,b:number)=>({x:rx*a+f.ux*b,y,z:rz*a+f.uz*b});
 // Heights are slow to work out: one grid over the hollow serves everything inside it, so that a fall appears without a hitch.
 const NA=20,NB=12,grid=Array.from({length:(NA+1)*(NB+1)},(_,k)=>ground((k%(NA+1)/NA*2-1)*W,Math.floor(k/(NA+1))/NB*D)),land_=(a:number,b:number)=>{const u=Math.max(0,Math.min(NA-.001,(a/W+1)/2*NA)),v=Math.max(0,Math.min(NB-.001,b/D*NB)),i=Math.floor(u),j=Math.floor(v),k=j*(NA+1)+i;return mix(mix(grid[k],grid[k+1],u-i),mix(grid[k+NA+1],grid[k+NA+2],u-i),v-j);};
 /** Where the stream runs over the floor; on both sides of it the ground is heaped with what came down. */
 const mid=(b:number)=>Math.sin(b*.22+f.x)*f.wide*.22,heaps=(a:number,b:number)=>{const side=smooth(f.wide*.30,f.wide*.30+(tall?4.5:2.4),Math.abs(a-mid(b))),ridge=Math.max(0,1-2.6*Math.abs(fbm(a/(tall?8:4.6)+f.x*.01,b/(tall?8:4.6),2,1663)));return ((tall?3.4:1.9)*ridge*ridge+(tall?2.6:1.5)*Math.max(0,.15+fbm(a/3.1,b/3.1+f.z*.01,3,1661)))*side+.16*fbm(a*.9,b*.9,2,1665);};
 const floor=(a:number,b:number)=>{const edge=(Math.abs(a)/W)**ROUND+(Math.max(0,b)/D)**ROUND,scree=(tall?5.5:2.4)*smooth(.25,1,edge)*smooth(f.wide*.4,f.wide*1.3,Math.abs(a));return Math.min(land_(a,0)*(1-.8*smooth(0,D*.7,b))+.05*b+(heaps(a,b)+scree)*smooth(0,5,b),land_(a,b));};
 /** The rim at `t` from -1 to 1, its way outwards, and how high the wall stands there. */
 const rim=(t:number)=>{const s=Math.sin(t*Math.PI/2),c=Math.max(0,Math.cos(t*Math.PI/2)),a=W*Math.sign(s)*Math.abs(s)**(2/ROUND),b=D*c**(2/ROUND),l=Math.hypot(a,b-D*.25),o=[a/l,(b-D*.25)/l],cut=(tall?2.6:1.3)*(.5+.5*Math.sin(t*9+f.x)*fbm(t*5+f.x*.1,3,2,1641))*smooth(0,.25,c),A=a-o[0]*cut,B=Math.max(0,b-o[1]*cut),foot=floor(A,B);return {a,b,A,B,o,foot,h:Math.max(.05,ground(A,B)-foot)};};
 const rims=Array.from({length:n+1},(_,i)=>rim(i/n*2-1));
 /** How far the wall stands out below its rim: it leans, and harder beds make ledges. */
 const out=(t:number,v:number,h:number)=>{const bed=v*h/(tall?6.5:3.4)+.35*fbm(t*4,1.7,2,1643),k=bed-Math.floor(bed);return Math.min(Math.min(W,D)*.42,(1-v)*h*.13+(tall?1.5:.8)*(1-smooth(.55,.95,k))*Math.min(1,h/4)*Math.min(1,(1-v)*6)+(tall?2.2:1.1)*Math.max(0,fbm(t*(tall?9:6)+f.x*.01,v*h*.13,3,1607)+.25)*Math.min(1,(1-v)*5)*Math.min(1,h/5));};
 const wall=(t:number,v:number,q=rim(t))=>{const e=out(t,v,q.h);return {a:q.A-q.o[0]*e,b:Math.max(0,q.B-q.o[1]*e),y:q.foot-.4+(q.h+.4)*v};};
 const vertex=(p:{x:number;y:number;z:number},c:number[],u:number,v:number)=>{pos.push(p.x,p.y,p.z);col.push(c[0],c[1],c[2],1);uv.push(u,v);};
 const join=(a:number,b:number,w:number)=>{for(let i=0;i<w;i++)idx.push(a+i,b+i,a+i+1,a+i+1,b+i,b+i+1);};
 const sunk=tall?7:4; // the wall goes on below the floor, whose heaps lie against it unevenly
 for(let j=-1;j<=rows;j++)for(let i=0;i<=n;i++){const t=i/n*2-1,q=rims[i],v=Math.max(0,j/rows),e=out(t,v,q.h),a=q.A-q.o[0]*e,b=Math.max(0,q.B-q.o[1]*e),y=q.foot-.4+(q.h+.4)*v-(j<0?sunk:0),wet=(1-smooth(f.wide*.6,f.wide*1.7,Math.abs(a)))*smooth(0,.3,1-Math.abs(t));
  const beds=.10*Math.sin(y*(tall?.95:1.8)+fbm(t*6,y*.1,2,1611)*3),k=(.70+.55*fbm(i*.4,j*.7,3,1609)+beds)*(1-.42*wet),moss=Math.max(smooth(.02,.38,fbm(i*.3+9,j*.35,2,1619))*.65,smooth(.86,1,v)*.7)*(1-wet)*(1-white);vertex(put(a,y,b),[mix(basalt[0]*k,.20,moss),mix(basalt[1]*k,.28,moss),mix(basalt[2]*k,.10,moss)],i*.8,j*.8);if(j>=0&&i===n)join(j*(n+1),(j+1)*(n+1),n);}
 // Turf and stones of the brow run out over the edge of the ground, and dip under it.
 const brow=[[0,-.06],[1,.16],[tall?4:2.6,.06],[tall?7:4.6,-3]];brow.forEach(([d,up],r)=>{const at=pos.length/3;for(let i=0;i<=n;i++){const q=rims[i],a=r?q.a+q.o[0]*d:q.A,b=r?q.b+Math.max(q.o[1],-.1)*d:q.B,k=.85+.5*fbm(i*.5,r*1.3,2,1645),bare=smooth(0,.3,fbm(i*.35+4,r*.8,2,1647))*.7,c=[mix(.37,basalt[0],bare)*k,mix(.38,basalt[1],bare)*k,mix(.20,basalt[2],bare)*k];vertex(put(a,Math.max(ground(a,b),r?-1e9:q.foot)+up,b),c.map((v,i)=>mix(v,[.80,.83,.87][i],white*(1-.6*bare))),i*.8,rows*.8+d*.5);}if(r)join(at-n-1,at,n);});
 // The floor: from the line of the mouth to the foot of the wall.
 const steps=tall?26:18,base=pos.length/3,feet=rims.map((q,i)=>wall(i/n*2-1,0,q));for(let k=0;k<=steps;k++)for(let i=0;i<=n;i++){const w=feet[i],v=k/steps,a=w.a*(.97+.03*v),b=mix(-1.2,w.b+.3,v),y=b<0?ground(a,b)-.25*(1-v):floor(a,b)+.30*fbm(a*.5,b*.5,2,1649)*smooth(0,3,b),g=(.66+.5*fbm(a*.7,b*.7,3,1651))*(1-.35*(1-smooth(1,f.wide*1.3,Math.abs(a)))),green=(1-smooth(D*.15,D*.6,b))*smooth(f.wide*.5,f.wide*1.4,Math.abs(a))*.8;vertex(put(a,y,b),[mix(basalt[0]*g,.34,green),mix(basalt[1]*g,.37,green),mix(basalt[2]*g,.17,green)].map((v,i)=>mix(v,[.80,.83,.87][i],white*.75*smooth(f.wide*.5,f.wide*1.5,Math.abs(a)))),a*.3,b*.3);if(k&&i===n)join(base+(k-1)*(n+1),base+k*(n+1),n);}
 // Outside the mouth the heaps go on for a while, half sunk in the slope.
 {const long=Math.max(0,Math.min(tall?24:13,land.nearest(f.x,f.z).d-17)),A=tall?64:46,B=tall?24:16,at=pos.length/3;if(long>3)for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const u=i/A*2-1,v=1-j/B,a=u*W*(.98-.25*v),b=1.5-v*(long+1.5),edge=smooth(1,.72,Math.abs(u))*smooth(1,.55,v),y=ground(a,b)-.7+(heaps(a,b)*.85+.45*smooth(f.wide*.6,f.wide*1.4,Math.abs(a-mid(b)))+.9*Math.max(0,fbm(a*.75,b*.75,3,1687)))*edge,g=.72+.6*fbm(a*.8,b*.8,3,1667),green=smooth(-.05,.3,fbm(a*.24+3,b*.24,2,1669))*.85;vertex(put(a,y,b),[mix(basalt[0]*g,.33,green),mix(basalt[1]*g,.37,green),mix(basalt[2]*g,.16,green)].map((c,i)=>mix(c,[.80,.83,.87][i],white*.8)),a*.3,b*.3);if(j&&i===A)join(at+(j-1)*(A+1),at+j*(A+1),A);}}
 // The water leaves the edge and falls free, further out the lower it gets.
 const turn=(a:number)=>Math.sign(a)*Math.asin(Math.min(1,(Math.abs(a)/W)**(ROUND/2)))*2/Math.PI,wp:number[]=[],wn:number[]=[],wu:number[]=[],wi:number[]=[],drop=rim(0).h,fallsteps=tall?34:16;
 const strand=(mid:number)=>{let far=1e9;const t=turn(mid),q=rim(t);return Array.from({length:fallsteps+1},(_,j)=>{const v=1-j/fallsteps,w=wall(t,v,q);far=Math.min(far,w.b-.35);return {y:w.y+(j?0:.25),b:far-(tall?2.6:1.1)*Math.sqrt(1-v)};});};
 const ribbon=(list:{a:number;y:number;b:number;half:number;v:number}[],u0:number,u1:number,flat:boolean)=>list.forEach((q,k)=>{for(const e of [-1,1]){const p=put(q.a+q.half*e,q.y,q.b);wp.push(p.x,p.y,p.z);wn.push(flat?0:-f.ux*.5,flat?1:.85,flat?0:-f.uz*.5);wu.push(e<0?u0:u1,q.v);}if(k){const o=wp.length/3-4;wi.push(o,o+1,o+2,o+1,o+3,o+2);}});
 const middle=strand(0),foot=middle[fallsteps];for(let s=0;s<3;s++){const mid=(s-1)*f.wide*.34,half=f.wide*(s===1?.34:.24),l=strand(mid);ribbon(l.map((q,j)=>({a:mid,y:q.y,b:q.b-(s===1?.25:0),half:half*(1+.45*j/fallsteps),v:(1-j/fallsteps)*drop/9})),s*.37,s*.37+.5,false);}
 // It comes to the edge down its own bed, gathers in white water at the foot, and runs out through the mouth and on down the slope.
 ribbon(Array.from({length:6},(_,k)=>{const b=middle[0].b+(5-k)*(tall?2.6:1.5),a=Math.sin((5-k)*.7+f.x)*.25*(5-k);return {a,b,y:(k===5?middle[0].y:Math.max(ground(a,b),middle[0].y-.2)+.24),half:f.wide*(.28+.06*k),v:drop/9+(5-k)*.2};}),.1,.6,true);
 ribbon([0,1,2,3].map(k=>({a:mid(foot.b)*k/3,b:foot.b+2.6-k*(tall?3.2:1.9),y:floor(0,Math.max(0,foot.b+2.6-k*2))+.55,half:f.wide*[.55,.95,.95,.5][k],v:-k*.25})),.0,.9,true);
 const run=foot.b+26;ribbon(Array.from({length:31},(_,k)=>{const q=k/30,b=foot.b-q*run,a=mid(b)*smooth(0,.25,q),e=f.wide*.2,at=(x:number)=>b>0?floor(x,b):ground(x,b);return {a,b,y:Math.max(at(a),at(a-e),at(a+e))+mix(.34,.20,q),half:f.wide*(.50-.45*q),v:-(q*run)/9};}),.0,.95,true);
 // Boulders that came down with it.
 {const r=random(Math.round(f.x),Math.round(f.z),1653);for(let k=0;k<(tall?84:58);k++){const a=(r()*2-1)*W*.74,b=Math.max(tall?-15:-9,foot.b*(1.1-1.9*r())),in_=Math.abs(a-mid(b))<f.wide*.5,size=(.35+1.35*r()*r())*(tall?1.9:1.1)*(in_?.6:1);if(in_&&k%3)continue;const y=(b>0?floor(a,b):ground(a,b))+size*.12,shade=.75+.5*r();stone({pos,idx,col,uv},put,a,y,b,size,shade,white,k);}}
 const d=new VertexData(),nor:number[]=[];d.positions=pos;d.indices=idx;d.colors=col;d.uvs=uv;VertexData.ComputeNormals(pos,idx,nor);
 // The brow shows which way the surface is turned: it must look up.
 {let up=0;for(let i=(rows+3)*(n+1);i<(rows+4)*(n+1);i++)up+=nor[i*3+1];if(up<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];VertexData.ComputeNormals(pos,idx,nor);}}d.normals=nor;
 // Frozen: curtains of ice hang from the edge and the ledges on both sides of the water.
 let ice:VertexData|undefined;if(frost>.05){const k=kit(),r=random(Math.round(f.x),Math.round(f.z),1623);for(let c=0;c<110+f.high*14;c++){const t=(r()*2-1)*.8,v=.3+.7*Math.sqrt(r()),q=rim(t),w=wall(t,v,q),h=q.h;if(Math.abs(w.a)<f.wide*.45||h<2.5||r()>frost*(1.25-Math.abs(t)))continue;const long=Math.min(h*v,(.08+.34*r()*r())*h+.7),p=put(w.a*.985,w.y+.15,w.b-.2-.3*r());icicle(k,p.x,p.y,p.z,long,.14+long*.065);}ice=k.data();}
 const w=new VertexData();w.positions=wp;w.normals=wn;w.uvs=wu;w.indices=wi;return {face:d,water:w,ice,/** A place on the falling water, `v` of the way up. */on:(v:number)=>{const q=middle[Math.round((1-v)*fallsteps)];return put(0,q.y,q.b);}};
}
/** Where each step of the Dudhsagar Falls begins, as shares of the way in and of the height. Four tiers, as in photographs; their exact sizes are not surveyed. */
const TIERS=[[.055,.015],[.275,.245],[.49,.50],[.715,.775],[.95,1]];
/** The great fall: a gorge whose rock climbs in four steep steps, the white water fanning out over each and gathering on the ledge below. */
export function cascade(f:Fall,land:Land,y0:number){
 const W=reachOf(f),D=deepOf(f),rx=f.uz,rz=-f.ux,ground=(a:number,b:number)=>land.height(f.x+rx*a+f.ux*b,f.z+rz*a+f.uz*b)-y0,put=(a:number,y:number,b:number)=>({x:rx*a+f.ux*b,y,z:rz*a+f.uz*b}),NA=24,NB=60;
 const grid=Array.from({length:(NA+1)*(NB+1)},(_,k)=>ground((k%(NA+1)/NA*2-1)*W,Math.floor(k/(NA+1))/NB*D)),land_=(a:number,b:number)=>{const u=Math.max(0,Math.min(NA-.001,(a/W+1)/2*NA)),v=Math.max(0,Math.min(NB-.001,b/D*NB)),i=Math.floor(u),j=Math.floor(v),k=j*(NA+1)+i;return mix(mix(grid[k],grid[k+1],u-i),mix(grid[k+NA+1],grid[k+NA+2],u-i),v-j);};
 const low=land_(0,0),top=land_(0,D*.95)+1,mid=(b:number)=>Math.sin(b*.021+.6)*9*smooth(0,60,b)*smooth(D,D*.85,b);
 /** Share of the climb at `q` of the way in: steep over the first part of a step, then an easy ledge. */
 const climb=(q:number)=>{if(q<TIERS[0][0])return TIERS[0][1]*q/TIERS[0][0];if(q>=TIERS[4][0])return 1;const k=TIERS.findIndex((t,i)=>q<TIERS[i+1][0]),[a,ya]=TIERS[k],[b,yb]=TIERS[k+1],t=(q-a)/(b-a);return ya+(yb-ya)*(t<.46?.86*(t/.46)**1.15:.86+.14*(t-.46)/.54);};
 const wide=(b:number)=>W*Math.max(0,1-Math.min(1,b/D)**ROUND)**(1/ROUND);
 /** How far the white water reaches to each side: narrow at a lip, wide at its foot. */
 const veil=(b:number)=>{const q=b/D;if(q>TIERS[4][0])return 4.5;const k=Math.max(0,TIERS.findIndex((t,i)=>i<4&&q<TIERS[i+1][0])),[a]=TIERS[k],[c]=TIERS[k+1],t=Math.max(0,(q-a)/(c-a));return (t<.46?mix(20-2.4*k,8.5-k,(t/.46)**.7):mix(8.5-k,13-1.6*k,smooth(.5,1,t)))*smooth(-.02,.05,q+.02);};
 const surface=(a:number,b:number)=>{const w=Math.max(1,wide(b)),here=land_(a,b),off=Math.abs(a-mid(b)),inner=1-smooth(veil(b)*1.05+5,Math.max(veil(b)*1.05+14,w*.96),off),q=Math.max(0,Math.min(1,b/D)),y=low+(top-low)*climb(q),rough=3.4*fbm(a/15,b/10+f.x*.01,4,1671)+1.5*fbm(a/4.5,b/4.5,2,1691)*smooth(veil(b)*.7,veil(b)*1.1,off)+2.6*Math.max(0,1-3*Math.abs(fbm(a/12,y/16,2,1673)))*smooth(veil(b)*.5,veil(b)*1.2,off)+.8*Math.sin(y*.55+a*.1);return mix(here,y,inner*smooth(0,16,b))+rough*smooth(0,10,b)*(1-smooth(.80,1,(Math.abs(a)/w)))*smooth(D,D*.93,b);};
 const pos:number[]=[],idx:number[]=[],col:number[]=[],uv:number[]=[],cols=70,rows=230,N=cols+3;
 for(let j=-1;j<=rows;j++){const b=j<0?0:D*Math.sin(j/rows*Math.PI/2),w=wide(b);for(let i=-1;i<=cols+1;i++){const s=Math.max(-1,Math.min(1,i/cols*2-1)),e=Math.sign(s)*Math.abs(s)**1.25,rim=i<0||i>cols||j<0;let a=e*w,z=b,y:number;
   if(rim){const l=Math.hypot(a,b-D*.25)||1;a+=a/l*4.5;z+=(b-D*.25)/l*4.5;y=ground(a,z)-2.2;}else y=Math.abs(s)>.985||j===0?ground(a,z)+.12:surface(a,z);
   const p=put(a,y,z),off=Math.abs(a-mid(b)),wet=1-smooth(veil(b)*.9,veil(b)*1.5+5,off),k=(.66+.5*fbm(a*.11,b*.13,3,1675)+.55*fbm(a*.42,b*.38,2,1689)+.10*Math.sin(y*.8+3*fbm(a*.05,y*.05,2,1677)))*(1-.45*wet),moss=Math.min(1,smooth(-.02,.34,fbm(a*.09+4,b*.07,3,1679))*.8+smooth(.70,.97,Math.abs(s)))*(1-wet),leaf=.92+.75*fbm(a*.45,b*.45,3,1683),edge=smooth(.72,1,Math.abs(s));
   pos.push(p.x,p.y,p.z);col.push(mix(basalt[0]*k,mix(.32,.235,edge)*leaf,moss),mix(basalt[1]*k,mix(.36,.30,edge)*leaf,moss),mix(basalt[2]*k,mix(.16,.125,edge)*leaf,moss),1);uv.push(a*.34,y*.24+z*.20);
   if(j>=0&&i>=0){const o=(j+1)*N+i+1;idx.push(o-N-1,o-1,o-N,o-N,o-1,o);}}}
 // What the water broke off lies heaped at the foot of every step, and along the gorge.
 {const r=random(Math.round(f.x),Math.round(f.z),1685);for(let k=0;k<190;k++){const t=TIERS[k%4][0]*D,b=Math.max(1,k%5?t+(r()-.62)*34:r()*D*.9),v=veil(b),a=mid(b)+(r()*2-1)*(v+15),in_=Math.abs(a-mid(b))<v*.85;if(Math.abs(a)>wide(b)*.85||in_&&k%3)continue;const size=(.6+2.6*r()*r())*(in_?.8:1.1);stone({pos,idx,col,uv},put,a,surface(a,b)+size*.1,b,size,(.7+.5*r())*(in_?.7:1),0,k);}}
 const face=new VertexData(),nor:number[]=[];VertexData.ComputeNormals(pos,idx,nor);let up=0;for(let i=1;i<(rows+2)*N*3;i+=3)up+=nor[i];if(up<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];VertexData.ComputeNormals(pos,idx,nor);}face.positions=pos;face.indices=idx;face.colors=col;face.uvs=uv;face.normals=nor;
 // The water: one wide veil and two thinner ones beside it, close over the rock; at the foot it runs on under the viaduct.
 const under=bridgeAt(land.nearest(f.x,f.z).m,40),river=under?poseAtMeters((under.from+under.to)/2).y-surfaceOf(under)-y0-.3:-1e9;
 const wp:number[]=[],wn:number[]=[],wu:number[]=[],wi:number[]=[],sheet=(from:number,to:number,count:number,across:number,at:(b:number)=>[number,number],lift:number,u0:number)=>{const o=wp.length/3;let run=0,lastY=0,lastB=from;for(let j=0;j<=count;j++){const b=mix(from,to,j/count),[c,half]=at(b);for(let i=0;i<=across;i++){const a=c+(i/across*2-1)*half,y=(b>1?surface(a,b):Math.max(river,ground(a,b)))+lift*(1-.35*Math.abs(i/across*2-1)),p=put(a,y,b);if(i===across>>1){if(j)run+=Math.hypot(y-lastY,b-lastB);lastY=y;lastB=b;}wp.push(p.x,p.y,p.z);wn.push(-f.ux*.55,.8,-f.uz*.55);wu.push(u0+(a-c)/26,-run/11);if(j&&i){const q=o+j*(across+1)+i;wi.push(q-across-2,q-1,q-across-1,q-across-1,q-1,q);}}}};
 sheet(D*.985,2,300,14,b=>[mid(b),veil(b)],.75,.2);sheet(D*.94,4,260,6,b=>[mid(b)-veil(b)*.72,veil(b)*.42],1.0,.55);sheet(D*.94,4,260,6,b=>[mid(b)+veil(b)*.66,veil(b)*.46],1.0,.83);
 sheet(6,-95,60,8,b=>[mid(6)*Math.max(0,b)/6+Math.sin(b*.07)*3*smooth(0,-20,b),mix(13,7,smooth(0,-50,b))],.6,.1);
 const w=new VertexData();w.positions=wp;w.normals=wn;w.uvs=wu;w.indices=wi;
 const at=(q:number)=>{const b=q*D,a=mid(b);return put(a,surface(a,b)+1,b);};
 return {face,water:w,ice:undefined as VertexData|undefined,on:(v:number)=>at(mix(TIERS[0][0],TIERS[1][0],v)),/** The foot of every step. */feet:TIERS.slice(0,4).map(([q])=>at(q+.004))};
}
/** Mist that the falling water throws back up: puffs that leave the foot, drift out, rise along the fall and come back to the rock as they fade. */
export type Puff={x:number;y:number;z:number;rise:number;size:number;seed:number;rate:number;off:number};
export function puffs(f:Fall,feet:{x:number;y:number;z:number}[]):Puff[]{const r=random(Math.round(f.x),Math.round(f.z),1681),high=f.steps?70:f.high,count=f.steps?9:f.high>30?13:9;
 return feet.flatMap((p,j)=>Array.from({length:count},(_,k)=>({...p,rise:Math.min(64,high*(.75+.5*r()))*(k%3?1:.45),size:(f.steps?9:1.1+high*.105)*(.75+.6*r())*(k%3?1:1.5),seed:(k+r()*.7)/count+j*.13,rate:1/(f.steps?15+7*r():6.5+high*.16+3*r()),off:(r()*2-1)*f.wide*(f.steps?1.5:.8)})));}
/** Where a puff is at a time, how large and how dense. */
export function puffAt(f:Fall,p:Puff,time:number){const q=((time*p.rate+p.seed)%1+1)%1,out=-(p.size*.35+Math.sin(q*Math.PI)*p.rise*.20),a=p.off*(1+.5*q)+Math.sin(time*.45+p.seed*19)*p.size*.28*q;
 return {x:p.x+f.ux*out+f.uz*a,y:p.y+p.size*.25+p.rise*q**.85,z:p.z+f.uz*out-f.ux*a,size:p.size*(.55+1.25*q),alpha:.85*smooth(0,.13,q)*(1-smooth(.32,1,q))};}
/** Walls with round bastions that follow the edge of a hilltop, a gate, and a saffron flag. */
function fort(land:Land,x:number,z:number){
 // The map's point may lie beside the top: climb to it.
 let y=land.height(x,z);for(let k=0;k<40;k++){let moved=false;for(const [a,b] of [[14,0],[-14,0],[0,14],[0,-14]]){const h=land.height(x+a,z+b);if(h>y+.05){x+=a;z+=b;y=h;moved=true;break;}}if(!moved)break;}
 // Without a real summit in the heights there is nothing to build on.
 let fall=0;for(let i=0;i<16;i++)fall+=(y-land.height(x+Math.cos(i*Math.PI/8)*420,z+Math.sin(i*Math.PI/8)*420))/16;if(fall<35)return undefined;
 const n=36,ring=Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2;let d=34;while(d<165&&land.height(x+Math.cos(a)*(d+8),z+Math.sin(a)*(d+8))>y-15)d+=8;return {a,d};}),k=kit(),wall:RGB=[.50,.45,.38],pale:RGB=[.62,.57,.49];
 // Ease the outline so that the walls do not zigzag.
 const ease=ring.map((p,i)=>(ring[(i+n-1)%n].d+2*p.d+ring[(i+1)%n].d)/4),pts=ring.map((p,i)=>{const px=Math.cos(p.a)*ease[i],pz=Math.sin(p.a)*ease[i];return {x:px,z:pz,y:land.height(x+px,z+pz)-y};});
 pts.forEach((p,i)=>{const q=pts[(i+1)%n];const l=Math.hypot(q.x-p.x,q.z-p.z),tilt=Math.atan2(q.y-p.y,l);if(i!==5)k.move((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,Math.atan2(-(q.z-p.z),q.x-p.x)).box(0,-.6,0,l/Math.cos(tilt)+.6,12,2.2,wall,0,tilt).box(0,5.7,0,l/Math.cos(tilt)+.6,.9,1.3,pale,0,tilt).move(0,0,0,0);if(i%4===1||i===5||i===6)k.tube(p.x,p.y-1,p.z,16,9.4,7.6,wall,10).tube(p.x,p.y+7.2,p.z,1,8.4,8.4,pale,10);});
 k.box(8,2.4,-6,13,5.4,8,wall).box(8,5.4,-6,14,.7,9,pale).box(-16,1.6,12,9,4,6,wall).tube(0,8,0,16,.34,.2,[.5,.48,.44],6).bar([0,15.4,0],[5.6,14.6,0],2.6,[.93,.42,.06]);
 return {k,x,y,z};
}
export function createScenery(scene:Scene,root:TransformNode,land:Land,mats:{rock:Material;wall:Material;fall:StandardMaterial;/** Spray, half clear. */mist:StandardMaterial;ice:Material},low:boolean){
 const shadow=new Set<Mesh>(),forts=new Map<number,Mesh>(),falls=new Map<string,Mesh[]>(),cut=new Map<string,Fall>(),found=new Set<string>(),fortList=places.filter(p=>p.kind==='fort'),points=scenic?.falls??[],far=low?8200:12500,near=low?900:1500,sprays:{m:Mesh;seed:number}[]=[];
 {const N=64,data=new Uint8Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/(N-1)*2-1,v=j/(N-1)*2-1,d=Math.hypot(u,v),o=(j*N+i)*4;data[o]=226;data[o+1]=236;data[o+2]=242;data[o+3]=150*smooth(1,.1,d)*Math.max(0,.72+.7*fbm(u*2.2+5,v*2.2,3,1625));}
  const t=new RawTexture(data,N,N,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;t.hasAlpha=true;mats.mist.diffuseTexture=t;mats.mist.useAlphaFromDiffuseTexture=true;mats.mist.disableDepthWrite=true;}
 /** Clouds of spray over the foot, and thinner ones on the way down. */
 function spray(f:Fall,on:(v:number)=>{x:number;y:number;z:number}){const d=new VertexData(),p:number[]=[],n:number[]=[],u:number[]=[],x:number[]=[],r=random(Math.round(f.x),7,1627),rx=f.uz,rz=-f.ux;for(let k=0;k<(f.high>30?7:5);k++){const up=k<4?0:.08+.22*r(),s=(k<4?.40:.26)*(f.wide+f.high*.10)*(1+.5*r()),a=(r()-.5)*f.wide*(k<4?1.3:.5),q0=on(up),out=up?-1.8:-1.2-r()*2.5,y=q0.y+s*.55,q=p.length/3;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(q0.x+rx*(a+i*s*1.25)+f.ux*out,y+j*s*.8,q0.z+rz*(a+i*s*1.25)+f.uz*out);n.push(-f.ux*.4,.9,-f.uz*.4);u.push((i+1)/2,(j+1)/2);}x.push(q,q+1,q+2,q,q+2,q+3);}d.positions=p;d.normals=n;d.uvs=u;d.indices=x;return d;}
 // Long soft streaks that run down the falls.
 {const W=128,H=256,data=new Uint8Array(W*H*4);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W*Math.PI*2,v=j/H*Math.PI*2,a=fbm(Math.cos(u)*3.4+9,Math.sin(u)*3.4+Math.cos(v)*.45,3,1613)+.5*fbm(Math.cos(u)*9+Math.cos(v)*1.2,Math.sin(u)*9+Math.sin(v)*1.2,2,1617),e=smooth(-.5,.55,a),o=(j*W+i)*4;data[o]=120+120*e;data[o+1]=138+106*e;data[o+2]=150+98*e;data[o+3]=255*Math.min(1,.10+1.2*e);}
  const t=new RawTexture(data,W,H,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=Constants.TEXTURE_WRAP_ADDRESSMODE;t.hasAlpha=true;mats.fall.diffuseTexture=t;mats.fall.alphaCutOff=.42;}
 const add=(name:string,d:VertexData,m:Material)=>{const x=new Mesh(name,scene);d.applyToMesh(x);x.material=m;x.parent=root;x.isPickable=false;return x;};
 const rising:{m:Mesh;f:Fall;list:Puff[];p:Float32Array;c:Float32Array}[]=[];
 /** One mesh for all the puffs of a fall; it is moved along in `breathe`. */
 function steam(f:Fall,feet:{x:number;y:number;z:number}[]){const list=puffs(f,feet),n=list.length,p=new Float32Array(n*12),c=new Float32Array(n*16).fill(1),d=new VertexData(),idx:number[]=[],uvs:number[]=[],nor:number[]=[];
  // Built at its furthest reach first, so that its bounds hold every puff.
  list.forEach((q,k)=>{const s=q.size*2+q.rise*.25+Math.abs(q.off)*1.5;[[-1,-.5],[1,-.5],[1,1],[-1,1]].forEach(([i,j],v)=>{p.set([q.x+i*s,q.y+(j>0?q.rise+s:-s),q.z+i*s*(v%2?1:-1)],(k*4+v)*3);uvs.push((i+1)/2,j>0?1:0);nor.push(-f.ux*.4,.9,-f.uz*.4);});const o=k*4;idx.push(o,o+1,o+2,o,o+2,o+3);});
  d.positions=p;d.indices=idx;d.uvs=uvs;d.normals=nor;d.colors=c;const m=new Mesh('rising mist',scene);d.applyToMesh(m,true);m.hasVertexAlpha=true;m.material=mats.mist;m.parent=root;m.isPickable=false;const e={m,f,list,p,c};rising.push(e);m.onDisposeObservable.addOnce(()=>{rising.splice(rising.indexOf(e),1);});return m;}
 function breathe(time:number,x:number,z:number){for(const {m,f,list,p,c} of rising){if(!m.isEnabled(false)||Math.hypot(f.x-x,f.z-z)>(f.steps?5200:1500))continue;
   // The puffs stand upright and face the train.
   list.forEach((q,k)=>{const s=puffAt(f,q,time),dx=x-f.x-s.x,dz=z-f.z-s.z,l=Math.hypot(dx,dz)||1,ax=dz/l*s.size,az=-dx/l*s.size,o=k*12;
    p[o]=p[o+9]=s.x-ax;p[o+2]=p[o+11]=s.z-az;p[o+3]=p[o+6]=s.x+ax;p[o+5]=p[o+8]=s.z+az;p[o+1]=p[o+4]=s.y-s.size*.8;p[o+7]=p[o+10]=s.y+s.size*.8;c[k*16+3]=c[k*16+7]=c[k*16+11]=c[k*16+15]=s.alpha;});
   m.updateVerticesData('position',p);m.updateVerticesData('color',c);}}
 function fallMeshes(f:Fall,place:(m:TransformNode,x:number,z:number,y?:number)=>void){const y=land.height(f.x,f.z),frost=f.steps?0:snowAt(y+150),built=f.steps?cascade(f,land,y):{...rock(f,land,y,frost),feet:undefined},{face,water,ice,on}=built,a=add('fall rock',face,mats.rock),b=add('waterfall',water,mats.fall);a.receiveShadows=true;const list=[a,b,add('spray',spray(f,on),mats.mist)];if(frost<.5)list.push(steam(f,built.feet??[on(0)]));if(ice?.positions?.length)list.push(add('frozen fall',ice,mats.ice));for(const m of list)place(m,f.x,f.z,y);shadow.add(a);sprays.push({m:list[2],seed:f.x%7});list[2].onDisposeObservable.addOnce(()=>{sprays.splice(sprays.findIndex(s=>s.m===list[2]),1);});return list;}
 return {shadow,forts,falls,update(x:number,z:number,meters:number,time:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void,/** Told where the ground is left out, in the train's frame. */hollows:Float32Array,heading:number){
  (mats.fall.diffuseTexture as Texture).vOffset=(time*.62)%1;breathe(time,x,z);for(const s of sprays)s.m.scaling.y=1+.10*Math.sin(time*.9+s.seed)+.05*Math.sin(time*2.3+s.seed*3);
  // At most one new thing at a time, so that no single frame does much.
  let busy=0;fortList.forEach((p,i)=>{const d=Math.hypot(p.x-x,p.z-z),have=forts.get(i);if(d<far&&!have){if(!busy){const f=fort(land,p.x,p.z),m=f?f.k.mesh('hill fort',scene):new Mesh('hill fort',scene);m.material=mats.wall;m.parent=root;if(f)place(m,f.x,f.z,f.y);forts.set(i,m);}busy++;}else if(d>far+800&&have){have.dispose();forts.delete(i);}});
  // A fall is looked for in one frame and built in the next.
  const want=(id:string,on:boolean,gone:boolean,make:()=>Fall|undefined)=>{const have=falls.get(id);if(on&&!have){if(!busy){const f=make();if(f&&!found.has(id)){found.add(id);busy++;return;}falls.set(id,f?fallMeshes(f,place):[]);if(f)cut.set(id,f);}busy++;}else if(gone&&have){have.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);cut.delete(id);}};
  points.forEach(([a,b],i)=>{const d=Math.hypot(a-x,b-z);want('m'+i,d<5200,d>5800,()=>GREATEST.some(g=>Math.hypot(g.x-a,g.z-b)<60)?cascadeFall(land,a,b):mappedFall(land,a,b));});
  const k=Math.round(meters/PITCH),n=Math.ceil(near/PITCH);for(let i=k-n;i<=k+n;i++)want('s'+i,true,false,()=>fallFor(land,'s',i));
  const g=Math.round(meters/GREAT);for(let i=g-2;i<=g+2;i++)want('g'+i,true,false,()=>fallFor(land,'g',i));for(const [id,list] of falls)if(id[0]==='g'&&Math.abs(Number(id.slice(1))-g)>3){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);cut.delete(id);}
  for(const [id,list] of falls)if(id[0]==='s'&&Math.abs(Number(id.slice(1))-k)>n+1){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);cut.delete(id);}
  // The ground opens for the nearest hollows; the few beyond wait unseen.
  const c=Math.cos(heading),sn=Math.sin(heading),open=[...cut].map(([id,f])=>({id,f,d:Math.hypot(f.x-x,f.z-z)})).sort((a,b)=>a.d-b.d);hollows.fill(0);
  open.forEach(({id,f},i)=>{const on=i<HOLLOWS;for(const m of falls.get(id)!)if(m.isEnabled(false)!==on)m.setEnabled(on);if(!on)return;const dx=f.x-x,dz=f.z-z,o=HOLLOWS*4+i*4;hollows.set([dx*c-dz*sn,dx*sn+dz*c,f.ux*c-f.uz*sn,f.ux*sn+f.uz*c],i*4);hollows[o]=reachOf(f);hollows[o+1]=deepOf(f);});
  return busy;
 }};
}
