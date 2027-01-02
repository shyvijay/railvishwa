import {Mesh,RawTexture,Texture,VertexData,Constants,type Material,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,kmAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {inGhats,region} from '../railway/active';
import {scenic,places} from '../railway/scenic';
import {lastTrack} from './corridor';
import {stationGap} from './stations';
import {onRoad} from './roads';
import {kit,type RGB} from './kit';
import {fbm,mix,random,smooth} from './noise';
import type {Land} from './land';
// Hill forts and waterfalls. Forts and the named waterfalls stand where the map has them; their shapes are not surveyed.
// In the Ghats more streams fall beside the line by a repeatable pattern: those are generated.
export type Fall={x:number;z:number;/** Unit vector from the foot of the fall into the hill. */ux:number;uz:number;high:number;wide:number;/** How far back the hill goes for each metre it rises. */lean:number;mapped:boolean};
/** Which way the ground rises at a place, and how steeply. */
function slope(land:Land,x:number,z:number,d=30){const gx=(land.height(x+d,z)-land.height(x-d,z))/(2*d),gz=(land.height(x,z+d)-land.height(x,z-d))/(2*d),l=Math.hypot(gx,gz);return {l,x:gx/(l||1),z:gz/(l||1)};}
const PITCH=620;
/** The stream that falls beside stretch `k` of the line, if the hill there is steep enough. */
export function streamAt(land:Land,k:number):Fall|undefined{
 const r=random(k,13,1601),m=k*PITCH+r()*300;if(region||m<0||m>totalGeometryM||!inGhats(kmAtMeters(m))||tunnelAt(m,50)||bridgeAt(m,40)||stationGap(m)<380||r()>.72)return undefined;
 const p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading);let best:Fall|undefined,most=7;
 for(const e of [-1,1])for(const d of [34,48,66,90,125]){const side=e>0?lastTrack(m)+d:-d,x=p.x+c*side,z=p.z-s*side,ux=c*e,uz=-s*e,h=land.height(x,z),up=land.height(x+ux*26,z+uz*26)-h;if(h>p.y-4&&up>most){most=up;best={x,z,ux,uz,high:Math.min(24,up*.92),wide:1.8+r()*2.4,lean:26/up,mapped:false};}}
 return best&&!onRoad(best.x,best.z,28)?best:undefined;
}
/** A mapped waterfall: at the steepest ground close to its point, if the heights show a drop there at all. */
export function mappedFall(land:Land,x0:number,z0:number):Fall|undefined{
 let x=x0,z=z0,most=0;for(let a=-96;a<=96;a+=24)for(let b=-96;b<=96;b+=24){const l=slope(land,x0+a,z0+b).l-Math.hypot(a,b)*.0012;if(l>most){most=l;x=x0+a;z=z0+b;}}
 const g=slope(land,x,z),up=Math.max(0,land.height(x+g.x*34,z+g.z*34)-land.height(x,z));return up<8?undefined:{x,z,ux:g.x,uz:g.z,high:Math.min(44,up*1.05),wide:Math.min(5.5,2+up*.16),lean:34/up,mapped:true};
}
const basalt:RGB=[.40,.36,.32];
function rock(f:Fall,land:Land,y0:number){
 // A rock face, highest in the middle, with ledges; the hill closes round its ends.
 const W=f.high*.5+f.wide*1.3,n=36,rows=22,pos:number[]=[],idx:number[]=[],col:number[]=[],uv:number[]=[],rx=f.uz,rz=-f.ux;
 const at=(i:number,j:number)=>{const u=(i/n*2-1),v=j/rows,cut=1-Math.abs(u)**2.4*.55,H=f.high*cut,rough=fbm(u*2.6+f.x*.01,v*2.8+f.z*.01,3,1607),out=-(1.9*rough+.9*Math.floor(v*4)/4*-1.4)-Math.abs(u)*-5.5*Math.abs(u),back=v*H*Math.min(1.1,f.lean*.62)+out;const a=u*W,x=rx*a+f.ux*(back+Math.abs(u)**2*4),z=rz*a+f.uz*(back+Math.abs(u)**2*4);return {x,z,y:-2.5+(H+2.5)*v};};
 for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){const p=at(i,j),wetness=1-smooth(f.wide*.5,f.wide*1.6,Math.abs((i/n*2-1)*W)),t=(.72+.55*fbm(i*.5,j*.9,3,1609)+.16*Math.sin(j*1.9+fbm(i*.3,3,2,1611)*3))*(1-.45*wetness),moss=smooth(.05,.4,fbm(i*.35+9,j*.5,2,1619))*.55*(1-wetness);pos.push(p.x,p.y,p.z);col.push(mix(basalt[0]*t,.20,moss),mix(basalt[1]*t,.27,moss),mix(basalt[2]*t,.10,moss),1);uv.push(i*.8,j*.8);if(i<n&&j<rows){const a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}}
 // The top runs back into the hill.
 const top=pos.length/3;for(let i=0;i<=n;i++){const p=at(i,rows),x=p.x+f.ux*22,z=p.z+f.uz*22;pos.push(x,Math.max(p.y-1,Math.min(p.y+7,land.height(f.x+x,f.z+z)-y0+.4)),z);col.push(.25,.33,.14,1);uv.push(i*.8,rows*.8+5);if(i<n){const a=rows*(n+1)+i,b=top+i;idx.push(a,b,a+1,a+1,b,b+1);}}
 const d=new VertexData(),nor:number[]=[];d.positions=pos;d.indices=idx;d.colors=col;d.uvs=uv;VertexData.ComputeNormals(pos,idx,nor);{let out=0;for(let i=0;i<top;i++)out-=nor[i*3]*f.ux+nor[i*3+2]*f.uz;if(out<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];VertexData.ComputeNormals(pos,idx,nor);}}d.normals=nor;
 // The water follows the face a little in front of it, in two or three strands, and spreads over the foot.
 const wp:number[]=[],wn:number[]=[],wu:number[]=[],wi:number[]=[];
 for(let s=0;s<(f.wide>3?3:2);s++){const mid=(s-1)*f.wide*.36+(s?0:.2),half=f.wide*(s===1?.34:.24),steps=14;for(let j=0;j<=steps;j++){const v=1-j/steps,p=at(n/2+mid/W*n/2,Math.min(rows,v*rows)),spread=half*(1+.55*(1-v)),ahead=.45+1.1*Math.sin((1-v)*Math.PI*.5);for(const e of [-1,1]){wp.push(p.x+rx*spread*e-f.ux*ahead,p.y+(j===0?.25:0),p.z+rz*spread*e-f.uz*ahead);wn.push(-f.ux*.5,.85,-f.uz*.5);wu.push((e+1)/2*.5+s*.37,v*f.high/9);}if(j){const a=wp.length/3-4;wi.push(a,a+1,a+2,a+1,a+3,a+2);}}}
 // From the foot it runs on down the slope and thins out between the stones.
 for(let k=0,o=0;k<=5;k++){const d=.6+k*2.4,half=f.wide*(.62-.10*k),bend=Math.sin(k*1.1+f.x)*.5*k;for(const e of [-1,1]){const x=-f.ux*d+rx*(half*e+bend),z=-f.uz*d+rz*(half*e+bend);wp.push(x,(k?land.height(f.x+x,f.z+z)-y0:.35)+.16,z);wn.push(0,1,0);wu.push((e+1)/2*.6+.13,-d/9);}if(k){o=wp.length/3-4;wi.push(o,o+1,o+2,o+1,o+3,o+2);}}
 const w=new VertexData();w.positions=wp;w.normals=wn;w.uvs=wu;w.indices=wi;return {face:d,water:w};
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
export function createScenery(scene:Scene,root:TransformNode,land:Land,mats:{rock:Material;wall:Material;fall:StandardMaterial},low:boolean){
 const shadow=new Set<Mesh>(),forts=new Map<number,Mesh>(),falls=new Map<string,Mesh[]>(),fortList=places.filter(p=>p.kind==='fort'),points=scenic?.falls??[],far=low?8200:12500,near=low?900:1500;
 // Long soft streaks that run down the falls.
 {const W=128,H=256,data=new Uint8Array(W*H*4);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W*Math.PI*2,v=j/H*Math.PI*2,a=fbm(Math.cos(u)*3.4+9,Math.sin(u)*3.4+Math.cos(v)*.45,3,1613)+.5*fbm(Math.cos(u)*9+Math.cos(v)*1.2,Math.sin(u)*9+Math.sin(v)*1.2,2,1617),e=smooth(-.5,.55,a),o=(j*W+i)*4;data[o]=120+120*e;data[o+1]=138+106*e;data[o+2]=150+98*e;data[o+3]=255*Math.min(1,.10+1.2*e);}
  const t=new RawTexture(data,W,H,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=Constants.TEXTURE_WRAP_ADDRESSMODE;t.hasAlpha=true;mats.fall.diffuseTexture=t;mats.fall.alphaCutOff=.42;}
 const add=(name:string,d:VertexData,m:Material)=>{const x=new Mesh(name,scene);d.applyToMesh(x);x.material=m;x.parent=root;x.isPickable=false;return x;};
 function fallMeshes(f:Fall,place:(m:TransformNode,x:number,z:number,y?:number)=>void){const y=land.height(f.x,f.z),{face,water}=rock(f,land,y),a=add('fall rock',face,mats.rock),b=add('waterfall',water,mats.fall);a.receiveShadows=true;for(const m of [a,b])place(m,f.x,f.z,y);shadow.add(a);return [a,b];}
 return {shadow,forts,falls,update(x:number,z:number,meters:number,time:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  (mats.fall.diffuseTexture as Texture).vOffset=(time*.62)%1;
  // At most one new thing at a time, so that no single frame does much.
  let busy=0;fortList.forEach((p,i)=>{const d=Math.hypot(p.x-x,p.z-z),have=forts.get(i);if(d<far&&!have){if(!busy){const f=fort(land,p.x,p.z),m=f?f.k.mesh('hill fort',scene):new Mesh('hill fort',scene);m.material=mats.wall;m.parent=root;if(f)place(m,f.x,f.z,f.y);forts.set(i,m);}busy++;}else if(d>far+800&&have){have.dispose();forts.delete(i);}});
  const want=(id:string,on:boolean,gone:boolean,make:()=>Fall|undefined)=>{const have=falls.get(id);if(on&&!have){if(!busy){const f=make();falls.set(id,f?fallMeshes(f,place):[]);}busy++;}else if(gone&&have){have.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);}};
  points.forEach(([a,b],i)=>{const d=Math.hypot(a-x,b-z);want('m'+i,d<5200,d>5800,()=>mappedFall(land,a,b));});
  const k=Math.round(meters/PITCH),n=Math.ceil(near/PITCH);for(let i=k-n;i<=k+n;i++)want('s'+i,true,false,()=>streamAt(land,i));for(const [id,list] of falls)if(id[0]==='s'&&Math.abs(Number(id.slice(1))-k)>n+1){list.forEach(m=>{shadow.delete(m);m.dispose();});falls.delete(id);}
  return busy;
 }};
}
