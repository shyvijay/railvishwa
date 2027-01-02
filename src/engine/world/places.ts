import {NAMES} from '../railway/names';
import {Mesh,MeshBuilder,VertexData,DynamicTexture,TransformNode,type Scene,type Material,type StandardMaterial,type BaseTexture} from '@babylonjs/core';
import {poseAtMeters,totalGeometryM} from '../railway/geography';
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
import {kit,type RGB} from './kit';
import {BLOCK,BEHIND_ROW,DENSE,LOT,LOTS,ROW,SIZES,frontsBetween,jitter,kindOf,lot,turnable,type Front,type Kind} from './blocks';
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
 // Six sizes of building, each of walls, a roof, and the small things that are drawn only close by: balconies, tanks, awnings.
 const roof=(w:number,d:number,h:number)=>[...walls(w+.5,d+.5,h+.9,18,1,h-.1),slab(w+.5,d+.5,h+.35)];
 const detailed=!low&&new URLSearchParams(location.search).get('ultra')!=='0';
 function cottage(){
  const c=kit(),stone:RGB=[.45,.39,.33],wood:RGB=[.33,.19,.11],cream:RGB=[.94,.86,.68],glass:RGB=[.15,.23,.25];
  // Keep the front open, with two low compound walls and a shaded verandah.
  c.box(0,.04,0,9.32,.42,7.23,stone).box(0,.16,4.27,8.9,.32,1.53,stone)
   .box(0,.09,5.22,2.15,.18,.47,stone).box(0,2.75,4.3,9.42,.14,1.98,[.56,.25,.14],.12)
   .box(0,1.26,3.56,1.28,2.24,.13,wood).box(0,2.44,3.62,1.52,.16,.18,cream);
  for(const x of [-4.25,-1.48,1.48,4.25])c.box(x,1.43,4.94,.14,2.57,.14,cream).box(x,.42,4.94,.26,.48,.26,stone);
  for(const side of [-1,1]){
   const x=side*3;
   c.box(x,1.64,3.58,1.66,1.52,.15,cream).box(x,1.64,3.68,1.46,1.31,.07,glass)
    .box(x,1.64,3.74,.07,1.36,.06,wood).box(x,.86,3.67,1.94,.13,.33,stone)
    .box(side*5.35,.29,1.3,.19,1.12,8.8,stone).box(side*5.35,.89,1.3,.25,.11,8.85,cream)
    .box(side*5.35,.57,5.68,.36,1.57,.36,cream).box(0,3.10,side*4.24,10.45,.17,.17,wood);
  }
  const m=c.mesh('verandah and compound',scene);m.setEnabled(false);m.material=mats.furniture.paint;return m;
 }
 const kinds=[
  {body:solid(scene,'house walls',walls(9,7,3.4,3,3.4)),top:solid(scene,'house roof',[{p:[[-5.2,3.1,-4.3],[-5.2,5.3,0],[5.2,5.3,0],[5.2,3.1,-4.3]],uv:[[0,0],[0,2.4],[5,2.4],[5,0]]},{p:[[5.2,3.1,4.3],[5.2,5.3,0],[-5.2,5.3,0],[-5.2,3.1,4.3]],uv:[[0,0],[0,2.4],[5,2.4],[5,0]]},{p:[[-4.5,3.4,-3.5],[-4.5,3.4,3.5],[-4.5,5.15,0]],uv:[[0,0],[1,0],[.5,.5]]},{p:[[4.5,3.4,3.5],[4.5,3.4,-3.5],[4.5,5.15,0]],uv:[[0,0],[1,0],[.5,.5]]}]),trim:detailed?cottage():undefined},
  ...SIZES.slice(1).map(([w,d,h],i)=>({body:solid(scene,`building ${i+1} walls`,walls(w,d,h,3.2,3.1)),top:solid(scene,`building ${i+1} roof`,[...roof(w,d,h),...(i?[...walls(5,4.4,h+3.2,18,2.7,h+.3),slab(5,4.4,h+3.2)]:[])]),trim:trim(w,d,h,i+1)}))];
 function trim(w:number,d:number,h:number,k:number){
  const c=kit(),floors=Math.round(h/3.1),pale:RGB=[.86,.84,.79],grey:RGB=[.55,.56,.56],black:RGB=[.08,.08,.09],tin:[RGB,RGB,RGB]=[[.16,.34,.60],[.62,.30,.20],[.42,.46,.47]];
  // A ledge at every floor, and balconies with a parapet on the two long sides. Towers have theirs at the corners.
  for(let f=1;f<floors;f++){const y=f*3.1;if(k<4||f%2)c.box(0,y,0,w+.34,.16,d+.34,pale);
   if(f*3.1>h-1)continue;const wide=k<3?w*.62:k===3?w*.27:w*.24,at=k<3?[0]:[-w*.33,w*.33];if(k===1)continue;
   for(const e of [-1,1])for(const x of at){c.box(x,y+.05,e*(d/2+.62),wide,.16,1.24,pale).box(x,y+.58,e*(d/2+1.2),wide,.92,.08,f%3?pale:grey);if(k<4)for(const s of [-1,1])c.box(x+s*wide/2,y+.58,e*(d/2+.62),.08,.92,1.24,pale);
    if(k<4&&(f*7+at.indexOf(x)*3+(e>0?1:0))%4===0)c.box(x-wide*.2,y+.66,e*(d/2+1.27),wide*.34,.78,.05,([[.72,.20,.20],[.90,.84,.66],[.22,.42,.60]] as RGB[])[(f+k)%3]);}} // washing
  // Awnings over the shops, drain pipes, water tanks, a stair house, dishes.
  for(const e of [-1,1])for(let i=0;i<4;i++)c.box((i-1.5)*w/4,2.72,e*(d/2+.85),w/4-.35,.07,1.7,tin[(i+k+(e>0?1:0))%3],e*.17);
  for(const sx of [-1,1])for(const sz of [-1,1])c.box(sx*(w/2-.5),h/2,sz*(d/2+.10),.13,h,.13,grey);
  for(const [x,z] of k===1?[[w*.3,d*.25],[-w*.3,-d*.2]]:[[w*.34,d*.3],[w*.34,d*.3-1.7],[-w*.36,-d*.32]])c.tube(x,h+1.25,z,1.7,1.35,1.25,black,9).box(x,h+.45,z,1.5,.25,1.5,pale);
  if(k===1)c.box(-w*.12,h+1.85,d*.05,w*.52,.08,d*.62,tin[0],.07).box(-w*.36,h+1.1,d*.05,.1,1.6,.1,grey).box(w*.12,h+1.1,d*.05,.1,1.6,.1,grey);
  if(k>=4)c.box(0,h+5.2,0,.14,5,.14,grey).box(0,h+3.3,0,5.6,.2,5,pale);
  for(let i=0;i<Math.min(6,floors);i++)for(const e of [-1,1])c.box(e*(w/2+.28),3.1*(1+i*Math.max(1,Math.floor(floors/6)))+1.1,(i%3-1)*d*.28,.5,.62,.85,[.80,.80,.77]).box(e*(w/2+.54),3.1*(1+i*Math.max(1,Math.floor(floors/6)))+1.1,(i%3-1)*d*.28,.03,.46,.5,black);
  const m=c.mesh(`building ${k} trim`,scene);m.setEnabled(false);m.material=mats.furniture.paint;return m;
 }
 kinds.forEach((k,i)=>{k.body.material=mats.facade;k.top.material=i?mats.concrete:mats.tiles;});
 const plaster:RGB[]=[[1,.94,.80],[.96,.80,.58],[.70,.82,.86],[.98,.70,.55],[.76,.86,.68],[.96,.95,.90],[.90,.68,.70],[.82,.74,.62],[.62,.70,.80],[.90,.86,.60],[.74,.56,.46],[.66,.66,.64]],felt:RGB[]=[[.72,.71,.68],[.55,.54,.52],[.82,.80,.75],[.66,.50,.42],[.46,.50,.52],[.74,.70,.62]];
 // A cell holds two blocks by two. The row of fronts beside the line is shared out among the cells it passes.
 const CW=BLOCK[0]*2,CD=BLOCK[1]*2,AREA=Math.hypot(CW,CD)/2,reach=low?1600:3000,close=low?300:620;type Cell={x:number;z:number;meshes:Mesh[];trim:Mesh[]};const cells=new Map<string,Cell>(),shadow=new Set<Mesh>();
 const clone=(m:Mesh)=>{const c=m.clone(m.name,root);c.makeGeometryUnique();c.isPickable=false;c.receiveShadows=true;return c;};
 const cellOf=(x:number,z:number)=>[Math.floor((x-16)/CW),Math.floor((z-16)/CD)],rows=new Map<string,Front[]>(),known=new Map<Front,boolean>();
 for(const f of frontsBetween(0,totalGeometryM)){const k=cellOf(f.x,f.z).join(','),l=rows.get(k);if(l)l.push(f);else rows.set(k,[f]);}
 /** Builds one cell in many small steps, so that no single frame does much. */
 function* build(i:number,j:number,place:Place):Generator<void,Cell>{
  const lists:Spot[][]=kinds.map(()=>[]),cx=16+(i+.5)*CW,cz=16+(j+.5)*CD,hubAt=lineAt;
  /** Puts a building down if the ground suits it: dry, level, and clear of roads over the line, yards and the terminus. */
  const put=(k:Kind,x:number,z:number,a:number,w:number,d:number,y:number,seed:number)=>{
   const [W,D]=SIZES[k],c=Math.cos(a),s=Math.sin(a);let lowest=y,top=y;for(const [u,v] of [[1,1],[-1,1],[1,-1],[-1,-1]]){const px=x+(c*u*W*w+s*v*D*d)/2,pz=z+(-s*u*W*w+c*v*D*d)/2,h=land.height(px,pz);if(h<lowest)lowest=h;if(h>top)top=h;}
   if(top-lowest>(k<2?3.4:5.5))return;const r=random(seed,k,331),tone=plaster[Math.floor(r()*plaster.length)],g=.66+r()*.34;
   lists[k].push({x:x-cx,y:lowest-.15,z:z-cz,s:1,tall:k===0?1:.96+.08*r(),w,d,a,r:tone[0]*g,g:tone[1]*g,b:tone[2]*g});};
  for(let a=i*2*LOTS[0];a<(i+1)*2*LOTS[0];a++)for(let b=j*2*LOTS[1];b<(j+1)*2*LOTS[1];b++){if(b%4===0)yield;
   const l=lot(a,b),{x,z}=l,p=land.nearest(x,z),e=p.d<200?outside(p.side,p.m):1e9;if(e<SERVICE+16||e<160&&inYard(p.m,e,13))continue;const t=land.town(x,z,p);if(t<.12||e<BEHIND_ROW&&t>DENSE&&rowAt(x,z))continue;
   if(onRoad(x,z,18)||land.wet(p,x,z)||e<200&&(land.wet(p,x+12,z+10)||land.wet(p,x-12,z-10)||underOverpass(p.m,e,17))||onTerminus(p.m,p.side,13))continue;
   const y=land.height(x,z),k=kindOf(l,t,core(p.d<200?p.m:hubAt)*(t>.4?1:0),y<60);if(k===null)continue;
   const r=random(a,b,307),turn=turnable(k)&&r()<.5,[W,D]=SIZES[k],full=t>DENSE,w=jitter(r())*(full&&k>0?turn?(LOT[1]-1.6)/W:(LOT[0]-1.8)/W:1),d=jitter(r())*(full&&k>0?Math.min(1.4,turn?(LOT[0]-3.4)/D:(LOT[1]-3.4)/D):1);
   put(k,full?x:x+(r()-.5)*6,full?z:z+(r()-.5)*6,(turn?Math.PI/2:0)+(full?0:(r()-.5)*.5),Math.min(w,1.22),d,y,a*7919+b);
  }
  for(const f of rows.get(i+','+j)??[]){if(!fits(f))continue;put(f.kind,f.x,f.z,f.a,1.02,1,land.height(f.x,f.z),f.seed);}
  yield;const cell:Cell={x:cx,z:cz,meshes:[],trim:[]};for(const [k,l] of lists.entries()){if(!l.length)continue;yield;const {body:B,top:T,trim:S}=kinds[k],body=clone(B),top=clone(T);fill(body,l);fill(top,l.map((s,n)=>{const c=k?felt[(n*7+Math.round(Math.abs(s.a)*9)+k)%felt.length]:detailed?[[.98,.85,.72],[.79,.59,.49],[.68,.67,.65],[.95,.72,.55]][Math.floor(Math.abs(s.x*3+s.z*7))%4]:[.9,.9,.9];return {...s,r:c[0],g:c[1],b:c[2]};}));for(const m of [body,top]){place(m,cx,cz);cell.meshes.push(m);}
   if(S){const m=clone(S);fill(m,l.map(s=>({...s,r:.55+.45*s.r!,g:.55+.45*s.g!,b:.55+.45*s.b!})));place(m,cx,cz);m.setEnabled(false);cell.trim.push(m);}}return cell;
 }
 function fits(f:Front){let ok=known.get(f);if(ok===undefined)known.set(f,ok=suits(f));return ok;}
 function suits(f:Front){const e=ROW,p=land.nearest(f.x,f.z);return Math.abs(p.m-f.m)<30&&land.town(f.x,f.z,p)>DENSE&&!inYard(f.m,e,13)&&!onRoad(f.x,f.z,17)&&!land.wet(p,f.x,f.z)&&!underOverpass(f.m,e,13)&&!onTerminus(f.m,f.side,14);}
 /** Whether one of the fronts beside the line stands within reach of a plot. */
 function rowAt(x:number,z:number){const [i,j]=cellOf(x,z);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const f of rows.get((i+a)+','+(j+b))??[])if(Math.hypot(f.x-x,f.z-z)<23&&fits(f))return true;return false;}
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
 let last='',pending:[number,number][]=[],lineAt=0,work:{id:string;steps:Generator<void,Cell>}|undefined;
 return {shadow,stations,/** Sets the platform clocks. */clock(seconds:number){time=seconds;furniture.tell(seconds);},update(x:number,z:number,meters:number,place:Place,budgetMs=5){lineAt=meters;
  for(const s of stationMeters){const d=Math.abs(s.m-meters),have=stations.get(s.name);if(d<1700&&!have)stations.set(s.name,station(s.name,s.m,s.back,place));else if(d>2200&&have){have.forEach(m=>{shadow.delete(m);m.dispose();});stations.delete(s.name);}}
  const [ci,cj]=cellOf(x,z),id=ci+','+cj;if(id!==last){last=id;const A=Math.ceil(reach/CW),B=Math.ceil(reach/CD),far=(i:number,j:number)=>Math.hypot(i*CW,j*CD);pending=[];for(let i=-A;i<=A;i++)for(let j=-B;j<=B;j++)if(far(i,j)<reach&&!cells.has((ci+i)+','+(cj+j))&&work?.id!==(ci+i)+','+(cj+j))pending.push([ci+i,cj+j]);pending.sort((a,b)=>far(a[0]-ci,a[1]-cj)-far(b[0]-ci,b[1]-cj));
   for(const [k,c] of cells)if(Math.hypot(c.x-x,c.z-z)>reach+CD*1.5){for(const m of [...c.meshes,...c.trim]){shadow.delete(m);m.dispose();}cells.delete(k);}}
  const end=performance.now()+budgetMs*.8;while(work||pending.length){if(!work){const next=pending.shift()!;work={id:next.join(','),steps:build(next[0],next[1],place)};}const s=work.steps.next();if(s.done){cells.set(work.id,s.value);work=undefined;}if(performance.now()>end)break;}
  for(const c of cells.values()){const d=Math.hypot(c.x-x,c.z-z)-AREA,near=d<close*.6;for(const m of c.meshes)if(near)shadow.add(m);else shadow.delete(m);for(const m of c.trim)if(m.isEnabled(false)!==(d<close))m.setEnabled(d<close);}
  return pending.length+(work?1:0);
 }};
}
