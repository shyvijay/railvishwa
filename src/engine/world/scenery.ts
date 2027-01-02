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
import type {Land} from './land';
// Hill forts and waterfalls. Forts and the named waterfalls stand where the map has them; their shapes are not surveyed.
// In the hills more streams fall beside the line by a repeatable pattern: those are generated.
export type Fall={x:number;z:number;/** Unit vector from the foot of the fall into the hill. */ux:number;uz:number;high:number;wide:number;/** How far back the hill goes for each metre it rises. */lean:number;mapped:boolean};
/** Which way the ground rises at a place, and how steeply. */
function slope(land:Land,x:number,z:number,d=30){const gx=(land.height(x+d,z)-land.height(x-d,z))/(2*d),gz=(land.height(x,z+d)-land.height(x,z-d))/(2*d),l=Math.hypot(gx,gz);return {l,x:gx/(l||1),z:gz/(l||1)};}
const PITCH=420,GREAT=1300;
const hilly=(m:number)=>m>=0&&m<=totalGeometryM&&inGhats(kmAtMeters(m));
/** The stream that falls beside stretch `k` of the line, if the hill there is steep enough. */
export function streamAt(land:Land,k:number):Fall|undefined{
 const r=random(k,13,1601),m=k*PITCH+r()*200;if(!hilly(m)||tunnelAt(m,50)||bridgeAt(m,40)||stationGap(m)<380||r()>.9)return undefined;
 const p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading);let best:Fall|undefined,most=6.5;
 for(const e of [-1,1])for(const d of [30,40,52,68,90,125]){const side=e>0?lastTrack(m)+d:-d,x=p.x+c*side,z=p.z-s*side,ux=c*e,uz=-s*e,h=land.height(x,z),up=land.height(x+ux*26,z+uz*26)-h;if(h>p.y-4&&up>most){most=up;best={x,z,ux,uz,high:Math.min(26,up*.95),wide:3+r()*3,lean:26/up,mapped:false};}}
 return best&&!onRoad(best.x,best.z,28)?best:undefined;
}
/** A tall fall on the hillside above stretch `k`, where the line looks straight at a great slope. */
export function greatFallAt(land:Land,k:number):Fall|undefined{
 const r=random(k,17,1603),m=k*GREAT+r()*500;if(!hilly(m)||stationGap(m)<300||r()>.95)return undefined;let best:Fall|undefined,most=24;
 for(const on of [0,240,480]){const at=m+on;if(!hilly(at)||tunnelAt(at,60))continue;const p=poseAtMeters(at),c=Math.cos(p.heading),s=Math.sin(p.heading);
  for(const e of [-1,1])for(const d of [120,165,215,275,345,420]){const side=e>0?lastTrack(at)+d:-d,x=p.x+c*side,z=p.z-s*side;let g=slope(land,x,z,26);if(g.l<.4)continue;
   // It must face the line, more or less, and nothing may stand between.
   if(g.x*c*e-g.z*s*e<.35)continue;const h=land.height(x,z),up=land.height(x+g.x*60,z+g.z*60)-h;if(up*(1-d/1200)<=most||h<p.y-70)continue;
   const eye=p.y+3.5,aim=h+up*.45;if([.12,.25,.4,.55,.7,.85].some(t=>land.height(p.x+(x-p.x)*t,p.z+(z-p.z)*t)>eye+(aim-eye)*t+1))continue;
   most=up*(1-d/1200);best={x,z,ux:g.x,uz:g.z,high:Math.min(64,up*.95),wide:6.5+r()*4,lean:60/up,mapped:false};}}
 return best&&!onRoad(best.x,best.z,40)?best:undefined;
}
const known=new WeakMap<Land,Map<string,Fall|undefined>>();
/** Every generated fall, worked out once: streams by 's', tall ones by 'g'. */
export function fallFor(land:Land,kind:'s'|'g',k:number){let list=known.get(land);if(!list)known.set(land,list=new Map());const id=kind+k;if(!list.has(id))list.set(id,kind==='s'?streamAt(land,k):greatFallAt(land,k));return list.get(id);}
/** The falls near a place on the line, nearest stretches first. */
export function fallsNear(land:Land,meters:number,reach:number):Fall[]{const out:Fall[]=[];for(const [kind,pitch] of [['s',PITCH],['g',GREAT]] as const)for(let k=Math.floor((meters-reach)/pitch);k<=Math.ceil((meters+reach)/pitch);k++){const f=fallFor(land,kind,k);if(f)out.push(f);}return out;}
/** Whether a place lies on a fall's rock, or in the gap below it through which it is seen. */
export function onFall(f:Fall,x:number,z:number){const dx=x-f.x,dz=z-f.z,into=dx*f.ux+dz*f.uz,across=Math.abs(dx*f.uz-dz*f.ux),W=reachOf(f);return into>0?into<f.high*f.lean+10&&across<W+2:into>-30-f.high&&across<f.wide*1.5+f.high*.22-into*.16;}
/** A mapped waterfall: at the steepest ground close to its point, if the heights show a drop there at all. */
export function mappedFall(land:Land,x0:number,z0:number):Fall|undefined{
 let x=x0,z=z0,most=0;for(let a=-96;a<=96;a+=24)for(let b=-96;b<=96;b+=24){const l=slope(land,x0+a,z0+b).l-Math.hypot(a,b)*.0012;if(l>most){most=l;x=x0+a;z=z0+b;}}
 const g=slope(land,x,z),up=Math.max(0,land.height(x+g.x*34,z+g.z*34)-land.height(x,z));return up<8?undefined:{x,z,ux:g.x,uz:g.z,high:Math.min(44,up*1.05),wide:Math.min(5.5,2+up*.16),lean:34/up,mapped:true};
}
/** Half the width of the rock face. */
const reachOf=(f:Fall)=>f.high>30?f.wide*2.6:f.high*.5+f.wide*1.3;
const basalt:RGB=[.40,.36,.32];
function rock(f:Fall,land:Land,y0:number,frost:number){
 // A rock face, highest in the middle, with ledges; the hill closes round its ends.
 const W=reachOf(f),n=36,rows=f.high>30?44:22,pos:number[]=[],idx:number[]=[],col:number[]=[],uv:number[]=[],rx=f.uz,rz=-f.ux;
 // The face lies on the hillside itself: for every height, how far in the real slope has risen to it.
 const tall=f.high>30,DEEP=45,IN=tall?3:1.8,FIRST=tall?-24:-9,hill=Array.from({length:n+1},(_,i)=>{const a=(i/n*2-1)*W;let top=-1e9;return Array.from({length:DEEP},(_,k)=>{const b=FIRST+k*IN;return top=Math.max(top,land.height(f.x+rx*a+f.ux*b,f.z+rz*a+f.uz*b)-y0);});});
 const into=(i:number,y:number)=>{const one=(c:number)=>{const h=hill[c];for(let k=1;k<DEEP;k++)if(h[k]>=y)return FIRST+(k-1+Math.max(0,Math.min(1,(y-h[k-1])/Math.max(.01,h[k]-h[k-1]))))*IN;return FIRST+DEEP*IN;},c=Math.max(0,Math.min(n-1,Math.floor(i)));return mix(one(c),one(c+1),i-c);};
 const at=(i:number,j:number)=>{const u=(i/n*2-1),v=j/rows,cut=1-Math.abs(u)**2.2*.9,H=f.high*cut,rough=fbm(u*2.6+f.x*.01,v*2.8+f.z*.01,3,1607),back=Math.min(into(i,Math.max(.5,H*v))-(tall?2.4:1.3),v*H*.30+.7*Math.floor(v*4)/4)-1.3*rough+u*u*(tall?5:3);const a=u*W,x=rx*a+f.ux*(back+Math.abs(u)**2*4),z=rz*a+f.uz*(back+Math.abs(u)**2*4);return {x,z,y:-2.5+(H+2.5)*v};};
 for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){const p=at(i,j),wetness=1-smooth(f.wide*.5,f.wide*1.6,Math.abs((i/n*2-1)*W)),t=(.72+.55*fbm(i*.5,j*.9,3,1609)+.16*Math.sin(j*1.9+fbm(i*.3,3,2,1611)*3))*(1-.45*wetness),moss=smooth(.05,.4,fbm(i*.35+9,j*.5,2,1619))*.55*(1-wetness);pos.push(p.x,p.y,p.z);col.push(mix(basalt[0]*t,.20,moss),mix(basalt[1]*t,.27,moss),mix(basalt[2]*t,.10,moss),1);uv.push(i*.8,j*.8);if(i<n&&j<rows){const a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}}
 // The top runs back into the hill.
 const top=pos.length/3;for(let i=0;i<=n;i++){const p=at(i,rows),from=p.x*f.ux+p.z*f.uz,run=Math.max(4,into(i,p.y)+4-from),x=p.x+f.ux*run,z=p.z+f.uz*run;pos.push(x,Math.max(p.y-1,Math.min(p.y+7,land.height(f.x+x,f.z+z)-y0+.4)),z);col.push(.25,.33,.14,1);uv.push(i*.8,rows*.8+5);if(i<n){const a=rows*(n+1)+i,b=top+i;idx.push(a,b,a+1,a+1,b,b+1);}}
 const d=new VertexData(),nor:number[]=[];d.positions=pos;d.indices=idx;d.colors=col;d.uvs=uv;VertexData.ComputeNormals(pos,idx,nor);{let out=0;for(let i=0;i<top;i++)out-=nor[i*3]*f.ux+nor[i*3+2]*f.uz;if(out<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];VertexData.ComputeNormals(pos,idx,nor);}}d.normals=nor;
 // The water follows the face a little in front of it, in two or three strands, and spreads over the foot.
 const wp:number[]=[],wn:number[]=[],wu:number[]=[],wi:number[]=[];
 for(let s=0;s<(f.wide>3?3:2);s++){const mid=(s-1)*f.wide*.36+(s?0:.2),half=f.wide*(s===1?.34:.24),steps=f.high>30?32:14;for(let j=0;j<=steps;j++){const v=1-j/steps,p=at(n/2+mid/W*n/2,Math.min(rows,v*rows)),spread=half*(1+.55*(1-v)),ahead=.45+1.1*Math.sin((1-v)*Math.PI*.5);for(const e of [-1,1]){wp.push(p.x+rx*spread*e-f.ux*ahead,p.y+(j===0?.25:0),p.z+rz*spread*e-f.uz*ahead);wn.push(-f.ux*.5,.85,-f.uz*.5);wu.push((e+1)/2*.5+s*.37,v*f.high/9);}if(j){const a=wp.length/3-4;wi.push(a,a+1,a+2,a+1,a+3,a+2);}}}
 // From the foot it runs on down the slope and thins out between the stones.
 for(let k=0,o=0;k<=5;k++){const d=.6+k*2.4,half=f.wide*(.62-.10*k),bend=Math.sin(k*1.1+f.x)*.5*k;for(const e of [-1,1]){const x=-f.ux*d+rx*(half*e+bend),z=-f.uz*d+rz*(half*e+bend);wp.push(x,(k?land.height(f.x+x,f.z+z)-y0:.35)+.16,z);wn.push(0,1,0);wu.push((e+1)/2*.6+.13,-d/9);}if(k){o=wp.length/3-4;wi.push(o,o+1,o+2,o+1,o+3,o+2);}}
 // Frozen: curtains of ice hang from the ledges on both sides of the water.
 let ice:VertexData|undefined;if(frost>.05){const k=kit(),r=random(Math.round(f.x),Math.round(f.z),1623);for(let c=0;c<90+f.high*14;c++){const u=(r()*2-1)*.85,v=.25+.75*Math.sqrt(r()),off=Math.abs(u)*W;if(off<f.wide*.3||r()>frost*(1.25-Math.abs(u)))continue;const p=at(n/2+u*n/2,v*rows),long=Math.min(p.y+1,(.08+.34*r()*r())*f.high+.7);icicle(k,p.x-f.ux*(.15+.3*r()),p.y+.2,p.z-f.uz*(.15+.3*r()),long,.14+long*.065);}ice=k.data();}
 const w=new VertexData();w.positions=wp;w.normals=wn;w.uvs=wu;w.indices=wi;return {face:d,water:w,ice,/** A point on the middle of the face, `v` of the way up. */on:(v:number)=>at(n/2,v*rows)};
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
 const shadow=new Set<Mesh>(),forts=new Map<number,Mesh>(),falls=new Map<string,Mesh[]>(),fortList=places.filter(p=>p.kind==='fort'),points=scenic?.falls??[],far=low?8200:12500,near=low?900:1500,sprays:{m:Mesh;seed:number}[]=[];
 {const N=64,data=new Uint8Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/(N-1)*2-1,v=j/(N-1)*2-1,d=Math.hypot(u,v),o=(j*N+i)*4;data[o]=226;data[o+1]=236;data[o+2]=242;data[o+3]=150*smooth(1,.1,d)*Math.max(0,.72+.7*fbm(u*2.2+5,v*2.2,3,1625));}
  const t=new RawTexture(data,N,N,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;t.hasAlpha=true;mats.mist.diffuseTexture=t;mats.mist.useAlphaFromDiffuseTexture=true;mats.mist.disableDepthWrite=true;}
 /** Clouds of spray over the foot, and thinner ones on the way down. */
 function spray(f:Fall,on:(v:number)=>{x:number;y:number;z:number}){const d=new VertexData(),p:number[]=[],n:number[]=[],u:number[]=[],x:number[]=[],r=random(Math.round(f.x),7,1627),rx=f.uz,rz=-f.ux;for(let k=0;k<(f.high>30?9:5);k++){const up=k<4?0:.1+.5*r(),s=(k<4?.55:.35)*(f.wide+f.high*.10)*(1+.5*r()),a=(r()-.5)*f.wide*1.3,q0=up?on(up):{x:0,y:0,z:0},out=up?-1.8:-1.2-r()*2.5,y=q0.y+s*.55,q=p.length/3;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(q0.x+rx*(a+i*s*1.25)+f.ux*out,y+j*s*.8,q0.z+rz*(a+i*s*1.25)+f.uz*out);n.push(-f.ux*.4,.9,-f.uz*.4);u.push((i+1)/2,(j+1)/2);}x.push(q,q+1,q+2,q,q+2,q+3);}d.positions=p;d.normals=n;d.uvs=u;d.indices=x;return d;}
 // Long soft streaks that run down the falls.
 {const W=128,H=256,data=new Uint8Array(W*H*4);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W*Math.PI*2,v=j/H*Math.PI*2,a=fbm(Math.cos(u)*3.4+9,Math.sin(u)*3.4+Math.cos(v)*.45,3,1613)+.5*fbm(Math.cos(u)*9+Math.cos(v)*1.2,Math.sin(u)*9+Math.sin(v)*1.2,2,1617),e=smooth(-.5,.55,a),o=(j*W+i)*4;data[o]=120+120*e;data[o+1]=138+106*e;data[o+2]=150+98*e;data[o+3]=255*Math.min(1,.10+1.2*e);}
  const t=new RawTexture(data,W,H,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=Constants.TEXTURE_WRAP_ADDRESSMODE;t.hasAlpha=true;mats.fall.diffuseTexture=t;mats.fall.alphaCutOff=.42;}
 const add=(name:string,d:VertexData,m:Material)=>{const x=new Mesh(name,scene);d.applyToMesh(x);x.material=m;x.parent=root;x.isPickable=false;return x;};
 function fallMeshes(f:Fall,place:(m:TransformNode,x:number,z:number,y?:number)=>void){const y=land.height(f.x,f.z),frost=snowAt(y+150),{face,water,ice,on}=rock(f,land,y,frost),a=add('fall rock',face,mats.rock),b=add('waterfall',water,mats.fall);a.receiveShadows=true;const list=[a,b,add('spray',spray(f,on),mats.mist)];if(ice?.positions?.length)list.push(add('frozen fall',ice,mats.ice));for(const m of list)place(m,f.x,f.z,y);shadow.add(a);sprays.push({m:list[2],seed:f.x%7});list[2].onDisposeObservable.addOnce(()=>{sprays.splice(sprays.findIndex(s=>s.m===list[2]),1);});return list;}
 return {shadow,forts,falls,update(x:number,z:number,meters:number,time:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  (mats.fall.diffuseTexture as Texture).vOffset=(time*.62)%1;for(const s of sprays)s.m.scaling.y=1+.10*Math.sin(time*.9+s.seed)+.05*Math.sin(time*2.3+s.seed*3);
  // At most one new thing at a time, so that no single frame does much.
  let busy=0;fortList.forEach((p,i)=>{const d=Math.hypot(p.x-x,p.z-z),have=forts.get(i);if(d<far&&!have){if(!busy){const f=fort(land,p.x,p.z),m=f?f.k.mesh('hill fort',scene):new Mesh('hill fort',scene);m.material=mats.wall;m.parent=root;if(f)place(m,f.x,f.z,f.y);forts.set(i,m);}busy++;}else if(d>far+800&&have){have.dispose();forts.delete(i);}});
  const want=(id:string,on:boolean,gone:boolean,make:()=>Fall|undefined)=>{const have=falls.get(id);if(on&&!have){if(!busy){const f=make();falls.set(id,f?fallMeshes(f,place):[]);}busy++;}else if(gone&&have){have.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);}};
  points.forEach(([a,b],i)=>{const d=Math.hypot(a-x,b-z);want('m'+i,d<5200,d>5800,()=>mappedFall(land,a,b));});
  const k=Math.round(meters/PITCH),n=Math.ceil(near/PITCH);for(let i=k-n;i<=k+n;i++)want('s'+i,true,false,()=>fallFor(land,'s',i));
  const g=Math.round(meters/GREAT);for(let i=g-2;i<=g+2;i++)want('g'+i,true,false,()=>fallFor(land,'g',i));for(const [id,list] of falls)if(id[0]==='g'&&Math.abs(Number(id.slice(1))-g)>3){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);}
  for(const [id,list] of falls)if(id[0]==='s'&&Math.abs(Number(id.slice(1))-k)>n+1){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);}
  return busy;
 }};
}
