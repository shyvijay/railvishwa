import {NAMES} from '../railway/names';
import {Mesh,MeshBuilder,VertexData,DynamicTexture,TransformNode,type Scene,type Material,type StandardMaterial,type BaseTexture} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
import {stationMeters,STATION_HALF,type Land} from './land';
import {underOverpass} from './overpasses';
import {onRoad,SERVICE} from './roads';
import {SECOND_TRACK,extraPairs,pairOffset,lastTrack,outside} from './corridor';
import {fill,type Spot} from './plants';
import {core,inYard} from './yard';
import {sweep} from './track';
import {createFurniture,type FurnitureMats} from './furniture';
import {footbridges,stairZone,onTerminus,LINE_START} from './stationplan';
import {random} from './noise';
type Place=(m:TransformNode,x:number,z:number,y?:number)=>void;
type V=[number,number,number];
function solid(scene:Scene,name:string,faces:{p:V[];uv:[number,number][]}[]){
 const pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[];
 for(const f of faces){const k=pos.length/3,[a,b,c]=f.p,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  f.p.forEach((p,i)=>{pos.push(...p);nor.push(n[0]/l,n[1]/l,n[2]/l);uv.push(...f.uv[i]);});for(let i=1;i<f.p.length-1;i++)idx.push(k,k+i+1,k+i);}
 const d=new VertexData();d.positions=pos;d.normals=nor;d.uvs=uv;d.indices=idx;const m=new Mesh(name,scene);d.applyToMesh(m);m.setEnabled(false);m.isPickable=false;return m;
}
/** Walls carry one facade repeat per window bay and storey. */
function walls(w:number,d:number,h:number,bay:number,storey:number,y0=0){const x=w/2,z=d/2,c:[number,number][]=[[-x,-z],[x,-z],[x,z],[-x,z]];return c.map((a,i)=>{const b=c[(i+1)%4],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/bay)),f=Math.round((h-y0)/storey);return {p:[[a[0],y0,a[1]],[a[0],h,a[1]],[b[0],h,b[1]],[b[0],y0,b[1]]] as V[],uv:[[i*7,0],[i*7,f],[i*7+n,f],[i*7+n,0]] as [number,number][]};});}
const slab=(w:number,d:number,y:number)=>({p:[[-w/2,y,-d/2],[-w/2,y,d/2],[w/2,y,d/2],[w/2,y,-d/2]] as V[],uv:[[0,0],[0,d/2],[w/2,d/2],[w/2,0]] as [number,number][]});
export function createPlaces(scene:Scene,root:TransformNode,land:Land,mats:{facade:Material;tiles:Material;sheet:Material;concrete:Material;pole:Material;paving:Material;lamp:StandardMaterial;sign:(t:BaseTexture)=>Material;furniture:FurnitureMats},low:boolean){
 const kinds=[
  {body:solid(scene,'house walls',walls(9,7,3.4,3,3.4)),top:solid(scene,'house roof',[{p:[[-5.2,3.1,-4.3],[-5.2,5.3,0],[5.2,5.3,0],[5.2,3.1,-4.3]],uv:[[0,0],[0,2.4],[5,2.4],[5,0]]},{p:[[5.2,3.1,4.3],[5.2,5.3,0],[-5.2,5.3,0],[-5.2,3.1,4.3]],uv:[[0,0],[0,2.4],[5,2.4],[5,0]]},{p:[[-4.5,3.4,-3.5],[-4.5,3.4,3.5],[-4.5,5.15,0]],uv:[[0,0],[1,0],[.5,.5]]},{p:[[4.5,3.4,3.5],[4.5,3.4,-3.5],[4.5,5.15,0]],uv:[[0,0],[1,0],[.5,.5]]}]),roof:'tiles'},
  {body:solid(scene,'block walls',walls(17,11,15.5,3.4,3.1)),top:solid(scene,'block roof',[...walls(17.6,11.6,16.4,18,1,15.4),slab(17.6,11.6,15.9),...walls(4,4,18.6,18,2.7,15.9),slab(4,4,18.6)]),roof:'concrete'},
  {body:solid(scene,'tower walls',walls(19,15,46.5,3.2,3.1)),top:solid(scene,'tower roof',[...walls(19.6,15.6,47.6,20,1,46.4),slab(19.6,15.6,47),...walls(6,5,51,20,3,47),slab(6,5,51)]),roof:'concrete'}];
 for(const k of kinds){k.body.material=mats.facade;k.top.material=k.roof==='tiles'?mats.tiles:mats.concrete;}
 const plaster:[number,number,number][]=[[1,.96,.86],[.95,.86,.70],[.80,.88,.90],[.98,.78,.66],[.86,.93,.80],[1,1,1],[.93,.80,.84]];
 const SIZE=512,reach=low?1600:3200;type Cell={x:number;z:number;meshes:Mesh[]};const cells=new Map<string,Cell>(),shadow=new Set<Mesh>();
 const clone=(m:Mesh)=>{const c=m.clone(m.name,root);c.makeGeometryUnique();c.isPickable=false;c.receiveShadows=true;return c;};
 function build(i:number,j:number,place:Place):Cell{
  const r=random(i,j,303),lists:Spot[][]=[[],[],[]],cx=(i+.5)*SIZE,cz=(j+.5)*SIZE,LOT=32,hubAt=lineAt;
  for(let a=0;a<SIZE/LOT;a++)for(let b=0;b<SIZE/LOT;b++){
   const q=r(),kind=r(),x=i*SIZE+(a+.35+r()*.3)*LOT,z=j*SIZE+(b+.35+r()*.3)*LOT,tone=plaster[Math.floor(r()*plaster.length)],g=.72+r()*.3,vary=r(),p=land.nearest(x,z);if(p.d<200&&inYard(p.m,outside(p.side,p.m),12)||onRoad(x,z,17)||land.wet(p,x,z)||p.d<200&&(outside(p.side,p.m)<SERVICE+16||land.wet(p,x+14,z+10)||land.wet(p,x-14,z-10)||underOverpass(p.m,outside(p.side,p.m),16))||onTerminus(p.m,p.side,12))continue;
   if((a+i*16)%5===0||(b+j*16)%6===0)continue;const t=land.town(x,z,p),hub=core(p.d<200?p.m:hubAt)*(t>.4?1:0);if(t<.12||q>t*.95+.08+hub*.5)continue;const h=land.height(x,z);if(Math.abs(land.height(x+9,z)-h)+Math.abs(land.height(x,z+9)-h)>4)continue;
   const v=t>.72&&kind<(h<60?.16:0)+hub*.10?2:t>.55&&kind<.72+hub*.2||hub>.3&&kind<.6?1:0;lists[v].push({x:x-cx,y:h-.3,z:z-cz,s:1,tall:v===0?1:v===1?[.4,.6,.8,1][Math.floor(vary*4)]:.6+.7*vary,w:.85+vary*.3,d:.9+.25*q,a:(Math.floor(vary*8)%2)*Math.PI/2+.3,r:tone[0]*g,g:tone[1]*g,b:tone[2]*g});
   // Around the larger stations the plots are built up: a lower house fills the gap beside the first.
   if(hub>.15&&q<.75&&v<2){const X=(i*SIZE+(a+.84)*LOT),Z=(j*SIZE+(b+.80)*LOT),y=land.height(X,Z),n=land.nearest(X,Z),o=plaster[Math.floor(q*97)%plaster.length];if((a+1+i*16)%5&&(b+1+j*16)%6&&!land.wet(n,X,Z)&&!onRoad(X,Z,14)&&!onTerminus(n.m,n.side,12)&&!(n.d<200&&(outside(n.side,n.m)<SERVICE+15||inYard(n.m,outside(n.side,n.m),12)||underOverpass(n.m,outside(n.side,n.m),12)))&&Math.abs(y-h)<3)lists[1].push({x:X-cx,y:y-.3,z:Z-cz,s:1,tall:[.4,.6,.8][Math.floor(vary*2.99)],w:.56,d:.62+.2*vary,a:lists[v].at(-1)!.a,r:o[0]*g,g:o[1]*g,b:o[2]*g});}
  }
  const cell:Cell={x:cx,z:cz,meshes:[]};lists.forEach((l,k)=>{if(!l.length)return;const body=clone(kinds[k].body),top=clone(kinds[k].top);fill(body,l);fill(top,l.map(s=>({...s,r:.9,g:.9,b:.9})));for(const m of [body,top]){place(m,cx,cz);cell.meshes.push(m);}});return cell;
 }
 // Stations: platforms that follow the curve, shelters, lamps and the yellow name boards.
 const lampPost=MeshBuilder.CreateCylinder('lamp post',{height:4.6,diameter:.09,tessellation:6},scene),lamp=MeshBuilder.CreateBox('station lamp',{width:.9,height:.09,depth:.24},scene),plate=solid(scene,'name board',[1,-1].map(s=>({p:[[s*.04,-.68,-1.7*s],[s*.04,.68,-1.7*s],[s*.04,.68,1.7*s],[s*.04,-.68,1.7*s]] as V[],uv:[[0,0],[0,1],[1,1],[1,0]] as [number,number][]}))),leg=MeshBuilder.CreateBox('board leg',{width:.1,height:1.5,depth:.1},scene);
 lampPost.material=leg.material=mats.pole;lamp.material=mats.lamp;for(const m of [lampPost,lamp,plate,leg])m.setEnabled(false);
 const stations=new Map<string,Mesh[]>();let time=0;
 const hip=solid(scene,'station roof',[{p:[[-7.9,0,-4.4],[-7.9,2.1,0],[7.9,2.1,0],[7.9,0,-4.4]],uv:[[0,0],[0,2.6],[8,2.6],[8,0]]},{p:[[7.9,0,4.4],[7.9,2.1,0],[-7.9,2.1,0],[-7.9,0,4.4]],uv:[[0,0],[0,2.6],[8,2.6],[8,0]]},{p:[[-7.5,0,-4],[-7.5,0,4],[-7.5,1.95,0]],uv:[[0,0],[1,0],[.5,.5]]},{p:[[7.5,0,4],[7.5,0,-4],[7.5,1.95,0]],uv:[[0,0],[1,0],[.5,.5]]}]);hip.material=mats.tiles;
 const furniture=createFurniture(scene,root,mats.furniture,hip);
 function board(name:string){
  if(typeof document==='undefined')return mats.lamp;
  const t=new DynamicTexture('board '+name,{width:1024,height:420},scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D,[a,b,e]=NAMES[name]??[name,name,name.toUpperCase()];
  c.fillStyle='#f5c518';c.fillRect(0,0,1024,420);c.strokeStyle='#111';c.lineWidth=10;c.strokeRect(14,14,996,392);c.fillStyle='#111';c.textAlign='center';c.textBaseline='middle';const font=(px:number)=>{c.font=`700 ${px}px "Noto Sans Devanagari","Mukta","Kohinoor Devanagari","Nirmala UI",Arial,sans-serif`;};
  if(a===name){font(170);c.fillText(e,512,215,930);}else if(a===b){font(120);c.fillText(a,512,140,940);font(118);c.fillText(e,512,295,940);}else{font(92);c.fillText(a,512,88,940);c.fillText(b,512,208,940);font(104);c.fillText(e,512,330,940);}t.update();return mats.sign(t);
 }
 function station(name:string,m0:number,back:number,place:Place){
  // The train's own platform is the long one. At the terminus where the line begins, all of them reach the buffers.
  const rear=m0-back,others=LINE_START>-1e6&&/CSMT/.test(name)?rear:m0-STATION_HALF;
  const o=poseAtMeters(m0),from=others,to=m0+STATION_HALF,out:Mesh[]=[],part=(n:string,d:VertexData,m:Material)=>{const x=new Mesh(n,scene);x.parent=root;d.applyToMesh(x);x.material=m;x.receiveShadows=true;x.isPickable=false;out.push(x);shadow.add(x);return x;};
  const L=-1.72,Rr=lastTrack(m0)+1.72,W=7.5;
  // Island platforms fill the gaps between pairs of tracks.
  const islands=extraPairs(m0-STATION_HALF,to).map((k,i,all)=>[(i?pairOffset(all[i-1],m0):0)+SECOND_TRACK+1.72,pairOffset(k,m0)-1.72]);
  part('platform walls',islands.reduce((d,[a,b])=>d.merge(sweep(from,to,5,[[a,-1],[a,.98],[b,.98],[b,-1]],o,.35)),sweep(rear,to,5,[[L-W,-1],[L-W,.98],[L,.98],[L,-1]],o,.35)).merge(sweep(from,to,5,[[Rr,-1],[Rr,.98],[Rr+W,.98],[Rr+W,-1]],o,.35)),mats.paving);
  part('platform edge',islands.reduce((d,[a,b])=>d.merge(sweep(from,to,5,[[a+.2,.99],[a+.55,.99]],o,1)).merge(sweep(from,to,5,[[b-.55,.99],[b-.2,.99]],o,1)),sweep(rear,to,5,[[L-.55,.99],[L-.2,.99]],o,1)).merge(sweep(from,to,5,[[Rr+.2,.99],[Rr+.55,.99]],o,1)),mats.sign(null as unknown as BaseTexture));
  const roof=(s:number):[number,number][]=>s<0?[[L-6.6,4.35],[L-3.7,4.75],[L-.7,4.35]]:[[Rr+.7,4.35],[Rr+3.7,4.75],[Rr+6.6,4.35]];const half=STATION_HALF*.55;
  part('platform roof',islands.reduce((d,[a,b])=>d.merge(sweep(m0-half,m0+half,5,[[a+.7,4.75],[(a+b)/2,4.35],[b-.7,4.75]],o,.6)),sweep(m0-half,m0+half,5,roof(-1),o,.6)).merge(sweep(m0-half,m0+half,5,roof(1),o,.6)),mats.sheet);
  const at=(m:number,side:number,y:number,turn=0):Spot=>{const p=poseAtMeters(m);return {x:p.x-o.x+Math.cos(p.heading)*side,y:p.y-o.y+y,z:p.z-o.z-Math.sin(p.heading)*side,s:1,a:p.heading+turn};};
  const add=(src:Mesh,list:Spot[],mat?:Material)=>{const c=clone(src);if(mat)c.material=mat;fill(c,list);out.push(c);shadow.add(c);};
  const zones=footbridges(m0).map(stairZone),lamps:Spot[]=[],poles:Spot[]=[],boards:Spot[]=[],legs:Spot[]=[];
  for(let m=m0-half+3;m<m0+half;m+=9)for(const s of [L-3.7,Rr+3.7,...islands.map(([a,b])=>(a+b)/2)]){lamps.push(at(m+4,s,4.2));}
  for(let m=m0-STATION_HALF+6-22*Math.floor((back-STATION_HALF)/22);m<to;m+=22)if(Math.abs(m-m0)>half+4&&!zones.some(([a,b])=>m>a-1&&m<b+1))for(const s of m<from?[L-6]:[L-6,Rr+6,...islands.map(([a,b])=>(a+b)/2)]){poles.push(at(m,s,3.2));lamps.push(at(m,s+(s<0?.5:-.5),5.5));}
  for(const m of [m0-STATION_HALF+9,m0-34,m0+2,m0+38,m0+STATION_HALF-9])for(const s of [L-5.1,Rr+5.1,...islands.map(([a,b])=>(a+b)/2)]){const across=Math.abs(m-m0)>60;boards.push(at(m,s,2.85,across?Math.PI/2:0));for(const e of [-1.3,1.3])legs.push(across?at(m,s+e,1.7):at(m+e,s,1.7));}
  if(back>STATION_HALF+60){const m=rear+9;boards.push(at(m,L-5.1,2.85,Math.PI/2));for(const e of [-1.3,1.3])legs.push(at(m,L-5.1+e,1.7));}
  add(lampPost,poles);add(lamp,lamps);add(plate,boards,board(name));add(leg,legs);
  // A painted board along the edges of every roof.
  const eave=(x:number,y:number)=>sweep(m0-half,m0+half,5,[[x-.03,y-.14],[x-.03,y+.10],[x+.03,y+.10],[x+.03,y-.14]],o,1,true),eaves=[[L-6.6,4.35],[L-.7,4.35],[Rr+.7,4.35],[Rr+6.6,4.35],...islands.flatMap(([a,b])=>[[a+.7,4.75],[b-.7,4.75]])].map(([x,y])=>eave(x,y));
  part('roof edge',eaves.slice(1).reduce((a,b)=>a.merge(b),eaves[0]),mats.pole);
  const f=furniture.build(name,m0,back,at,time);for(const m of f.meshes){out.push(m);if(/footbridge|house|roof|bench|post|terminus|trees/.test(m.name))shadow.add(m);} // the rest is small, and mostly under the roof
out.push(...f.flat);
  out.forEach(m=>place(m,o.x,o.z,o.y));return out;
 }
 let last='',pending:[number,number][]=[],lineAt=0;
 return {shadow,stations,/** Sets the platform clocks. */clock(seconds:number){time=seconds;furniture.tell(seconds);},update(x:number,z:number,meters:number,place:Place){lineAt=meters;
  for(const s of stationMeters){const d=Math.abs(s.m-meters),have=stations.get(s.name);if(d<1700&&!have)stations.set(s.name,station(s.name,s.m,s.back,place));else if(d>2200&&have){have.forEach(m=>{shadow.delete(m);m.dispose();});stations.delete(s.name);}}
  const ci=Math.floor(x/SIZE),cj=Math.floor(z/SIZE),id=ci+','+cj;if(id!==last){last=id;const R=Math.ceil(reach/SIZE);pending=[];for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)if(Math.hypot(i,j)*SIZE<reach&&!cells.has((ci+i)+','+(cj+j)))pending.push([ci+i,cj+j]);pending.sort((a,b)=>Math.hypot(a[0]-ci,a[1]-cj)-Math.hypot(b[0]-ci,b[1]-cj));
   for(const [k,c] of cells)if(Math.hypot(c.x-x,c.z-z)>reach+SIZE*1.5){c.meshes.forEach(m=>{shadow.delete(m);m.dispose();});cells.delete(k);}}
  const next=pending.shift();if(next)cells.set(next.join(','),build(next[0],next[1],place));
  for(const c of cells.values()){const near=Math.hypot(c.x-x,c.z-z)<620;for(const m of c.meshes)if(near)shadow.add(m);else shadow.delete(m);}
  return pending.length;
 }};
}
