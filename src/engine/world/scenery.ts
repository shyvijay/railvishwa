import {Mesh,RawTexture,Texture,VertexData,Constants,type Material,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,kmAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt} from '../railway/structures';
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
export type Fall={x:number;z:number;/** Unit vector from the foot of the fall into the hill. */ux:number;uz:number;high:number;wide:number;/** How far back the hill goes for each metre it rises. */lean:number;mapped:boolean};
/** Which way the ground rises at a place, and how steeply. */
function slope(land:Land,x:number,z:number,d=30){const gx=(land.height(x+d,z)-land.height(x-d,z))/(2*d),gz=(land.height(x,z+d)-land.height(x,z-d))/(2*d),l=Math.hypot(gx,gz);return {l,x:gx/(l||1),z:gz/(l||1)};}
const PITCH=420,GREAT=1300;
const hilly=(m:number)=>m>=0&&m<=totalGeometryM&&inGhats(kmAtMeters(m));
/** Whether the hollow of a fall leaves the line, the roads and the houses alone. */
function room(land:Land,f:Fall){const W=reachOf(f),D=f.high*f.lean;return [[0,0],[0,D],[W,D*.5],[-W,D*.5],[W,0],[-W,0]].every(([a,b])=>{const x=f.x+f.uz*a+f.ux*b,z=f.z-f.ux*a+f.uz*b,p=land.nearest(x,z);return p.d>24&&!onRoad(x,z,14)&&land.town(x,z,p)<.14;});}
/** Whether a seat by the window shows a fall: not above the top of the glass, and nothing of the land in between. */
function inView(land:Land,p:{x:number;y:number;z:number},x:number,z:number,h:number,up:number,d:number,deep:number){
 const eye=p.y+2.7,aim=h+up*.3;return (h+up*.85-eye)/((d+deep)*1.24)<.33&&[.15,.3,.45,.6,.75,.9].every(t=>land.height(p.x+(x-p.x)*t,p.z+(z-p.z)*t)<eye+(aim-eye)*t+.6);}
/** The stream that falls beside stretch `k` of the line, if the hill there is steep enough. */
export function streamAt(land:Land,k:number):Fall|undefined{
 const r=random(k,13,1601),m=k*PITCH+r()*200;if(!hilly(m)||tunnelAt(m,50)||bridgeAt(m,40)||stationGap(m)<380||r()>.9)return undefined;
 const p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading);let best:Fall|undefined,most=9;
 for(const e of [-1,1])for(const d of [30,40,52,68,90,125,165,210]){const side=e>0?lastTrack(m)+d:-d,x=p.x+c*side,z=p.z-s*side,ux=c*e,uz=-s*e,h=land.height(x,z),up=land.height(x+ux*26,z+uz*26)-h;if(h>p.y-4&&up>most&&inView(land,p,x,z,h,up,d,24)){most=up;best={x,z,ux,uz,high:Math.min(26,up*.95),wide:3+r()*3,lean:26/up,mapped:false};}}
 return best&&room(land,best)?best:undefined;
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
 return best&&room(land,best)?best:undefined;
}
const known=new WeakMap<Land,Map<string,Fall|undefined>>();
/** Every generated fall, worked out once: streams by 's', tall ones by 'g'. */
export function fallFor(land:Land,kind:'s'|'g',k:number){let list=known.get(land);if(!list)known.set(land,list=new Map());const id=kind+k;if(!list.has(id))list.set(id,kind==='s'?streamAt(land,k):greatFallAt(land,k));return list.get(id);}
/** The falls near a place on the line, nearest stretches first. */
export function fallsNear(land:Land,meters:number,reach:number):Fall[]{const out:Fall[]=[];for(const [kind,pitch] of [['s',PITCH],['g',GREAT]] as const)for(let k=Math.floor((meters-reach)/pitch);k<=Math.ceil((meters+reach)/pitch);k++){const f=fallFor(land,kind,k);if(f)out.push(f);}return out;}
/** Whether a place lies on a fall's rock, or in the gap below it through which it is seen. */
export function onFall(f:Fall,x:number,z:number){const dx=x-f.x,dz=z-f.z,into=dx*f.ux+dz*f.uz,across=Math.abs(dx*f.uz-dz*f.ux),W=reachOf(f);return into>0?into<f.high*f.lean+6&&across<W+4:into>-30-f.high&&across<f.wide*1.5+f.high*.22-into*.16;}
/** A mapped waterfall: at the steepest ground close to its point, if the heights show a drop there at all. */
export function mappedFall(land:Land,x0:number,z0:number):Fall|undefined{
 let x=x0,z=z0,most=0;for(let a=-96;a<=96;a+=24)for(let b=-96;b<=96;b+=24){const l=slope(land,x0+a,z0+b).l-Math.hypot(a,b)*.0012;if(l>most){most=l;x=x0+a;z=z0+b;}}
 const g=slope(land,x,z),up=Math.max(0,land.height(x+g.x*34,z+g.z*34)-land.height(x,z));return up<8?undefined:{x,z,ux:g.x,uz:g.z,high:Math.min(44,up*1.05),wide:Math.min(5.5,2+up*.16),lean:34/up,mapped:true};
}
/** Half the width of the hollow at its mouth. */
const reachOf=(f:Fall)=>f.high>30?f.wide*2.2+f.high*.24:f.high*.55+f.wide*1.5;
/** How square the outline of a hollow is. The ground inside it is left out by the same rule in look.ts. */
export const ROUND=2.6;
const basalt:RGB=[.56,.50,.43];
/** A stream has cut a hollow into the hillside: rock walls all round its back, a floor of stones, and the water drops over the edge into it. */
export function rock(f:Fall,land:Land,y0:number,frost:number){
 const tall=f.high>30,W=reachOf(f),D=f.high*f.lean,rx=f.uz,rz=-f.ux,n=tall?72:48,rows=tall?36:18,pos:number[]=[],idx:number[]=[],col:number[]=[],uv:number[]=[],white=smooth(.25,.7,frost);
 const ground=(a:number,b:number)=>land.height(f.x+rx*a+f.ux*b,f.z+rz*a+f.uz*b)-y0,put=(a:number,y:number,b:number)=>({x:rx*a+f.ux*b,y,z:rz*a+f.uz*b});
 // Heights are slow to work out: one grid over the hollow serves everything inside it, so that a fall appears without a hitch.
 const NA=20,NB=12,grid=Array.from({length:(NA+1)*(NB+1)},(_,k)=>ground((k%(NA+1)/NA*2-1)*W,Math.floor(k/(NA+1))/NB*D)),land_=(a:number,b:number)=>{const u=Math.max(0,Math.min(NA-.001,(a/W+1)/2*NA)),v=Math.max(0,Math.min(NB-.001,b/D*NB)),i=Math.floor(u),j=Math.floor(v),k=j*(NA+1)+i;return mix(mix(grid[k],grid[k+1],u-i),mix(grid[k+NA+1],grid[k+NA+2],u-i),v-j);};
 const floor=(a:number,b:number)=>Math.min(land_(a,0)*(1-.8*smooth(0,D*.7,b))+.05*b,land_(a,b));
 /** The rim at `t` from -1 to 1, its way outwards, and how high the wall stands there. */
 const rim=(t:number)=>{const s=Math.sin(t*Math.PI/2),c=Math.max(0,Math.cos(t*Math.PI/2)),a=W*Math.sign(s)*Math.abs(s)**(2/ROUND),b=D*c**(2/ROUND),l=Math.hypot(a,b-D*.25),o=[a/l,(b-D*.25)/l],cut=(tall?2.6:1.3)*(.5+.5*Math.sin(t*9+f.x)*fbm(t*5+f.x*.1,3,2,1641))*smooth(0,.25,c),A=a-o[0]*cut,B=Math.max(0,b-o[1]*cut),foot=floor(A,B);return {a,b,A,B,o,foot,h:Math.max(.05,ground(A,B)-foot)};};
 const rims=Array.from({length:n+1},(_,i)=>rim(i/n*2-1));
 /** How far the wall stands out below its rim: it leans, and harder beds make ledges. */
 const out=(t:number,v:number,h:number)=>{const bed=v*h/(tall?6.5:3.4)+.35*fbm(t*4,1.7,2,1643),k=bed-Math.floor(bed);return Math.min(Math.min(W,D)*.42,(1-v)*h*.13+(tall?1.5:.8)*(1-smooth(.55,.95,k))*Math.min(1,h/4)*Math.min(1,(1-v)*6)+(tall?2.2:1.1)*Math.max(0,fbm(t*(tall?9:6)+f.x*.01,v*h*.13,3,1607)+.25)*Math.min(1,(1-v)*5)*Math.min(1,h/5));};
 const wall=(t:number,v:number,q=rim(t))=>{const e=out(t,v,q.h);return {a:q.A-q.o[0]*e,b:Math.max(0,q.B-q.o[1]*e),y:q.foot-.4+(q.h+.4)*v};};
 const vertex=(p:{x:number;y:number;z:number},c:number[],u:number,v:number)=>{pos.push(p.x,p.y,p.z);col.push(c[0],c[1],c[2],1);uv.push(u,v);};
 const join=(a:number,b:number,w:number)=>{for(let i=0;i<w;i++)idx.push(a+i,b+i,a+i+1,a+i+1,b+i,b+i+1);};
 for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){const t=i/n*2-1,q=rims[i],v=j/rows,e=out(t,v,q.h),a=q.A-q.o[0]*e,b=Math.max(0,q.B-q.o[1]*e),y=q.foot-.4+(q.h+.4)*v,wet=(1-smooth(f.wide*.6,f.wide*1.7,Math.abs(a)))*smooth(0,.3,1-Math.abs(t));
  const beds=.10*Math.sin(y*(tall?.95:1.8)+fbm(t*6,y*.1,2,1611)*3),k=(.70+.55*fbm(i*.4,j*.7,3,1609)+beds)*(1-.42*wet),moss=Math.max(smooth(.02,.38,fbm(i*.3+9,j*.35,2,1619))*.65,smooth(.86,1,v)*.7)*(1-wet)*(1-white);vertex(put(a,y,b),[mix(basalt[0]*k,.20,moss),mix(basalt[1]*k,.28,moss),mix(basalt[2]*k,.10,moss)],i*.8,j*.8);if(j&&i===n)join((j-1)*(n+1),j*(n+1),n);}
 // Turf and stones of the brow run out over the edge of the ground, and dip under it.
 const brow=[[0,.10],[1,.16],[tall?4:2.6,.06],[tall?7:4.6,-3]];brow.forEach(([d,up],r)=>{const at=pos.length/3;for(let i=0;i<=n;i++){const q=rims[i],a=r?q.a+q.o[0]*d:q.A,b=r?q.b+Math.max(q.o[1],-.1)*d:q.B,k=.85+.5*fbm(i*.5,r*1.3,2,1645),bare=smooth(0,.3,fbm(i*.35+4,r*.8,2,1647))*.7,c=[mix(.37,basalt[0],bare)*k,mix(.38,basalt[1],bare)*k,mix(.20,basalt[2],bare)*k];vertex(put(a,Math.max(ground(a,b),r?-1e9:q.foot)+up,b),c.map((v,i)=>mix(v,[.80,.83,.87][i],white*(1-.6*bare))),i*.8,rows*.8+d*.5);}if(r)join(at-n-1,at,n);});
 // The floor: from the line of the mouth to the foot of the wall.
 const steps=8,base=pos.length/3,feet=rims.map((q,i)=>wall(i/n*2-1,0,q));for(let k=0;k<=steps;k++)for(let i=0;i<=n;i++){const w=feet[i],v=k/steps,a=w.a*(.97+.03*v),b=mix(-1.2,w.b+.3,v),y=b<0?ground(a,b)-.25*(1-v):floor(a,b)+.30*fbm(a*.5,b*.5,2,1649)*smooth(0,3,b),g=(.66+.5*fbm(a*.7,b*.7,3,1651))*(1-.35*(1-smooth(1,f.wide*1.3,Math.abs(a)))),green=(1-smooth(D*.15,D*.6,b))*smooth(f.wide*.5,f.wide*1.4,Math.abs(a))*.8;vertex(put(a,y,b),[mix(basalt[0]*g,.34,green),mix(basalt[1]*g,.37,green),mix(basalt[2]*g,.17,green)].map((v,i)=>mix(v,[.80,.83,.87][i],white*.75*smooth(f.wide*.5,f.wide*1.5,Math.abs(a)))),a*.3,b*.3);if(k&&i===n)join(base+(k-1)*(n+1),base+k*(n+1),n);}
 // The water leaves the edge and falls free, further out the lower it gets.
 const turn=(a:number)=>Math.sign(a)*Math.asin(Math.min(1,(Math.abs(a)/W)**(ROUND/2)))*2/Math.PI,wp:number[]=[],wn:number[]=[],wu:number[]=[],wi:number[]=[],drop=rim(0).h,fallsteps=tall?34:16;
 const strand=(mid:number)=>{let far=1e9;const t=turn(mid),q=rim(t);return Array.from({length:fallsteps+1},(_,j)=>{const v=1-j/fallsteps,w=wall(t,v,q);far=Math.min(far,w.b-.35);return {y:w.y+(j?0:.25),b:far-(tall?2.6:1.1)*Math.sqrt(1-v)};});};
 const ribbon=(list:{a:number;y:number;b:number;half:number;v:number}[],u0:number,u1:number,flat:boolean)=>list.forEach((q,k)=>{for(const e of [-1,1]){const p=put(q.a+q.half*e,q.y,q.b);wp.push(p.x,p.y,p.z);wn.push(flat?0:-f.ux*.5,flat?1:.85,flat?0:-f.uz*.5);wu.push(e<0?u0:u1,q.v);}if(k){const o=wp.length/3-4;wi.push(o,o+1,o+2,o+1,o+3,o+2);}});
 const middle=strand(0),foot=middle[fallsteps];for(let s=0;s<3;s++){const mid=(s-1)*f.wide*.34,half=f.wide*(s===1?.34:.24),l=strand(mid);ribbon(l.map((q,j)=>({a:mid,y:q.y,b:q.b-(s===1?.25:0),half:half*(1+.45*j/fallsteps),v:(1-j/fallsteps)*drop/9})),s*.37,s*.37+.5,false);}
 // It comes to the edge down its own bed, gathers in white water at the foot, and runs out through the mouth and on down the slope.
 ribbon(Array.from({length:6},(_,k)=>{const b=middle[0].b+(5-k)*(tall?2.6:1.5),a=Math.sin((5-k)*.7+f.x)*.25*(5-k);return {a,b,y:(k===5?middle[0].y:Math.max(ground(a,b),middle[0].y-.2)+.24),half:f.wide*(.28+.06*k),v:drop/9+(5-k)*.2};}),.1,.6,true);
 ribbon([0,1,2,3].map(k=>({a:0,b:foot.b+2.6-k*(tall?3.2:1.9),y:floor(0,Math.max(0,foot.b+2.6-k*2))+.42,half:f.wide*[.55,.95,.95,.5][k],v:-k*.25})),.0,.9,true);
 const run=foot.b+26;ribbon(Array.from({length:13},(_,k)=>{const b=foot.b-k/12*run,a=Math.sin(k*.75+f.x)*.07*f.wide*Math.min(k,7);return {a,b,y:(b>0?floor(a,b)+.34:ground(a,b)+.20),half:f.wide*(.50-.038*k),v:-(k/12*run)/9};}),.0,.95,true);
 // Boulders that came down with it.
 {const r=random(Math.round(f.x),Math.round(f.z),1653);for(let k=0;k<(tall?22:11);k++){const a=(r()*2-1)*W*.72,b=Math.max(-5,foot.b*(1.1-1.35*r())),size=(.35+1.1*r()*r())*(tall?1.7:1);if(Math.abs(a)<f.wide*.55)continue;const y=(b>0?floor(a,b):ground(a,b))+size*.2,at=pos.length/3,shade=.75+.5*r();for(let j=0;j<=4;j++)for(let i=0;i<=7;i++){const p=j/4*Math.PI,q=i%7/7*Math.PI*2,l=size*(.8+.45*fbm(Math.cos(q)*1.3+k*3,Math.sin(q)*1.3+j*.6,2,1655)),c=basalt.map((v,i)=>mix(v*shade*(j<2?1.1:.8),[.80,.83,.87][i],white*(j<2?1:0)));vertex(put(a+Math.sin(p)*Math.cos(q)*l*1.2,y+Math.cos(p)*l*.8,b+Math.sin(p)*Math.sin(q)*l),c,i*.5,j*.5);if(j&&i===7)join(at+j*8,at+(j-1)*8,7);}}}
 const d=new VertexData(),nor:number[]=[];d.positions=pos;d.indices=idx;d.colors=col;d.uvs=uv;VertexData.ComputeNormals(pos,idx,nor);
 // The brow shows which way the surface is turned: it must look up.
 {let up=0;for(let i=(rows+2)*(n+1);i<(rows+3)*(n+1);i++)up+=nor[i*3+1];if(up<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];VertexData.ComputeNormals(pos,idx,nor);}}d.normals=nor;
 // Frozen: curtains of ice hang from the edge and the ledges on both sides of the water.
 let ice:VertexData|undefined;if(frost>.05){const k=kit(),r=random(Math.round(f.x),Math.round(f.z),1623);for(let c=0;c<110+f.high*14;c++){const t=(r()*2-1)*.8,v=.3+.7*Math.sqrt(r()),q=rim(t),w=wall(t,v,q),h=q.h;if(Math.abs(w.a)<f.wide*.45||h<2.5||r()>frost*(1.25-Math.abs(t)))continue;const long=Math.min(h*v,(.08+.34*r()*r())*h+.7),p=put(w.a*.985,w.y+.15,w.b-.2-.3*r());icicle(k,p.x,p.y,p.z,long,.14+long*.065);}ice=k.data();}
 const w=new VertexData();w.positions=wp;w.normals=wn;w.uvs=wu;w.indices=wi;return {face:d,water:w,ice,/** A place on the falling water, `v` of the way up. */on:(v:number)=>{const q=middle[Math.round((1-v)*fallsteps)];return put(0,q.y,q.b);}};
}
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
 function fallMeshes(f:Fall,place:(m:TransformNode,x:number,z:number,y?:number)=>void){const y=land.height(f.x,f.z),frost=snowAt(y+150),{face,water,ice,on}=rock(f,land,y,frost),a=add('fall rock',face,mats.rock),b=add('waterfall',water,mats.fall);a.receiveShadows=true;const list=[a,b,add('spray',spray(f,on),mats.mist)];if(ice?.positions?.length)list.push(add('frozen fall',ice,mats.ice));for(const m of list)place(m,f.x,f.z,y);shadow.add(a);sprays.push({m:list[2],seed:f.x%7});list[2].onDisposeObservable.addOnce(()=>{sprays.splice(sprays.findIndex(s=>s.m===list[2]),1);});return list;}
 return {shadow,forts,falls,update(x:number,z:number,meters:number,time:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void,/** Told where the ground is left out, in the train's frame. */hollows:Float32Array,heading:number){
  (mats.fall.diffuseTexture as Texture).vOffset=(time*.62)%1;for(const s of sprays)s.m.scaling.y=1+.10*Math.sin(time*.9+s.seed)+.05*Math.sin(time*2.3+s.seed*3);
  // At most one new thing at a time, so that no single frame does much.
  let busy=0;fortList.forEach((p,i)=>{const d=Math.hypot(p.x-x,p.z-z),have=forts.get(i);if(d<far&&!have){if(!busy){const f=fort(land,p.x,p.z),m=f?f.k.mesh('hill fort',scene):new Mesh('hill fort',scene);m.material=mats.wall;m.parent=root;if(f)place(m,f.x,f.z,f.y);forts.set(i,m);}busy++;}else if(d>far+800&&have){have.dispose();forts.delete(i);}});
  // A fall is looked for in one frame and built in the next.
  const want=(id:string,on:boolean,gone:boolean,make:()=>Fall|undefined)=>{const have=falls.get(id);if(on&&!have){if(!busy){const f=make();if(f&&!found.has(id)){found.add(id);busy++;return;}falls.set(id,f?fallMeshes(f,place):[]);if(f)cut.set(id,f);}busy++;}else if(gone&&have){have.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);cut.delete(id);}};
  points.forEach(([a,b],i)=>{const d=Math.hypot(a-x,b-z);want('m'+i,d<5200,d>5800,()=>mappedFall(land,a,b));});
  const k=Math.round(meters/PITCH),n=Math.ceil(near/PITCH);for(let i=k-n;i<=k+n;i++)want('s'+i,true,false,()=>fallFor(land,'s',i));
  const g=Math.round(meters/GREAT);for(let i=g-2;i<=g+2;i++)want('g'+i,true,false,()=>fallFor(land,'g',i));for(const [id,list] of falls)if(id[0]==='g'&&Math.abs(Number(id.slice(1))-g)>3){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);cut.delete(id);}
  for(const [id,list] of falls)if(id[0]==='s'&&Math.abs(Number(id.slice(1))-k)>n+1){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);cut.delete(id);}
  // The ground opens for the nearest hollows; the few beyond wait unseen.
  const c=Math.cos(heading),sn=Math.sin(heading),open=[...cut].map(([id,f])=>({id,f,d:Math.hypot(f.x-x,f.z-z)})).sort((a,b)=>a.d-b.d);hollows.fill(0);
  open.forEach(({id,f},i)=>{const on=i<HOLLOWS;for(const m of falls.get(id)!)if(m.isEnabled(false)!==on)m.setEnabled(on);if(!on)return;const dx=f.x-x,dz=f.z-z,o=HOLLOWS*4+i*4;hollows.set([dx*c-dz*sn,dx*sn+dz*c,f.ux*c-f.uz*sn,f.ux*sn+f.uz*c],i*4);hollows[o]=reachOf(f);hollows[o+1]=f.high*f.lean;});
  return busy;
 }};
}
