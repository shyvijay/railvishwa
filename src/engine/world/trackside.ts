import {Color3,DynamicTexture,Mesh,MeshBuilder,VertexBuffer,VertexData,type BaseTexture,type Material,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,metersAtKm,kmAtMeters,totalGeometryM} from '../railway/geography';
import {spans,tunnelAt,bridgeAt,LANDMARKS} from '../railway/structures';
import {chosen,region,inGhats,inCity} from '../railway/active';
import {stationGap} from './stations';
import {lastTrack} from './corridor';
import {random} from './noise';
import {fill,type Spot} from './plants';
import type {Land} from './land';
// The small things beside a railway: signals, posts, boards, crossings, power lines, cattle.
// Tunnel and bridge lengths are read from the map; everything else is placed by a repeatable pattern.
export type Kind='signal'|'post'|'board'|'whistle'|'hut'|'gate'|'auto'|'truck'|'car'|'bike'|'cow'|'stack'|'pylon'|'stone';
export type Item={kind:Kind;m:number;side:number;/** Turn from the direction of travel. */turn:number;text?:string;tint?:[number,number,number];s?:number};
const nearStation=(m:number,d:number)=>stationGap(m)<d;
const clear=(m:number,margin=30)=>!tunnelAt(m,margin)&&!bridgeAt(m,margin);
export const SIGNALS=1020;
/** Level crossings on the two-track plains, where a road would cross on the level. */
export const crossings:number[]=[];
for(let k=2;k*2900<totalGeometryM;k++){const m=k*2900+Math.floor(random(k,7,11)()*900)+30,km=kmAtMeters(m);if(!inCity(km)&&!inGhats(km,1,1)&&!nearStation(m,900)&&clear(m,150))crossings.push(m);}
export const crossingAt=(m:number,margin:number)=>crossings.find(c=>Math.abs(c-m)<margin);
export const boards=spans.filter(s=>s.kind==='tunnel'||s.to-s.from>30).map(s=>({m:s.from-26,text:`${s.known?LANDMARKS[s.known][1].toUpperCase():region==='tamil'?'BRIDGE':region?s.kind==='tunnel'?'सुरंग  TUNNEL':'पुल  BRIDGE':s.kind==='tunnel'?'बोगदा  TUNNEL':'पूल  BRIDGE'}|${Math.round(s.to-s.from)} m`}));
const PYLONS=280;
/** Everything standing between two points of the line. Pure, so tests can walk the whole route. */
export function itemsBetween(from:number,to:number):Item[]{
 const out:Item[]=[],each=(step:number,offset:number,f:(m:number,k:number)=>void)=>{for(let k=Math.ceil((from-offset)/step);k*step+offset<to;k++){const m=k*step+offset;if(m>40&&m<totalGeometryM-40)f(m,k);}};
 each(SIGNALS,330,m=>{if(clear(m)&&!nearStation(m,230)&&!crossingAt(m,14))out.push({kind:'signal',m,side:-3.5,turn:0,s:1.22},{kind:'signal',m:m+9,side:lastTrack(m+9)+3.5,turn:Math.PI,s:1.22});});
 // Kilometres are counted from Mumbai.
 for(let km=Math.ceil(kmAtMeters(Math.max(0,from)));km<=Math.ceil(kmAtMeters(totalGeometryM))-1&&metersAtKm(km)<to;km++){const m=metersAtKm(km)+14;if(m>=from&&m<to&&clear(m,4)&&!nearStation(m,190)&&!crossingAt(m,10))out.push({kind:'post',m,side:-3.9,turn:0,text:String(chosen?chosen.info.posts+(chosen.info.back?Math.round(chosen.file.length/1000)-km:km):192-km)});}
 for(const b of boards)if(b.m>=from&&b.m<to&&clear(b.m,0))out.push({kind:'board',m:b.m,side:-4.7,turn:0,s:1.4,text:b.text});
 for(const w of [...crossings.map(c=>c-420),...spans.filter(s=>s.kind==='tunnel').map(s=>s.from-320)])if(w>=from&&w<to&&clear(w,4)&&!nearStation(w,190))out.push({kind:'whistle',m:w,side:-3.8,turn:0,s:1.3,text:'सी/फा|W/L'});
 for(const c of crossings)if(c>=from&&c<to){const r=random(Math.round(c),3,5),R=lastTrack(c);
  out.push({kind:'gate',m:c+3.6,side:-5.2,turn:-Math.PI/2},{kind:'gate',m:c-3.6,side:R+5.2,turn:Math.PI/2},{kind:'hut',m:c+11,side:R+8.5,turn:-Math.PI/2});
  for(const e of [-1,1]){let d=8.6;const n=2+Math.floor(r()*3);for(let i=0;i<n;i++){const kind=(['auto','car','truck','bike','bike'] as const)[Math.floor(r()*5)],long={auto:3,car:4.2,truck:7.6,bike:2.2}[kind],tint=([[.80,.16,.10],[.86,.87,.86],[.15,.30,.55],[.93,.52,.12],[.32,.34,.36]] as [number,number,number][])[Math.floor(r()*5)];
   out.push({kind,m:c-e*1.7+(r()-.5)*.5,side:e<0?-(d+long/2):R+d+long/2,turn:e<0?Math.PI/2:-Math.PI/2,tint});d+=long+1.2;}}}
 each(PYLONS,90,(m)=>{if(!inCity(kmAtMeters(m),-1)&&!nearStation(m,500))out.push({kind:'pylon',m,side:pylonSide(m),turn:0});});
 each(170,60,(m,k)=>{const r=random(k,41,3),km=kmAtMeters(m);if(inCity(km)||nearStation(m,700)||!clear(m,60)||crossingAt(m,40))return;const plain=!inGhats(km),q=r(),e=r()<.7?1:-1,at=(d:number)=>e>0?lastTrack(m)+d:-d;
  if(q<.42){const n=2+Math.floor(r()*4),d=9+r()*17;for(let i=0;i<n;i++)out.push({kind:'cow',m:m+r()*22,side:at(d+r()*13),turn:r()*6.28,s:.88+r()*.2,tint:([[.93,.90,.83],[.62,.42,.27],[.24,.21,.20],[.80,.72,.60]] as [number,number,number][])[Math.floor(r()*4)]});}
  else if(plain&&q<.68){const d=22+r()*30;for(let i=0;i<1+Math.floor(r()*3);i++)out.push({kind:'stack',m:m+i*6.5,side:at(d+r()*5),turn:r()*6,s:.8+r()*.5});}
  else if(q>.88)out.push({kind:'hut',m,side:at(9+r()*3),turn:e>0?-Math.PI/2:Math.PI/2});});
 // Low white marker stones at the edge of the formation.
 each(50,25,m=>{if(clear(m,3)&&!nearStation(m,190)&&!crossingAt(m,9))out.push({kind:'stone',m,side:lastTrack(m)+4.0,turn:0},{kind:'stone',m,side:-4.0,turn:0});});
 return out.filter(i=>i.m>=from-30&&i.m<to+30);
}
const pylonSide=(m:number)=>lastTrack(m)+112+26*Math.sin(m/3100);
/** What a signal shows: green ahead, red just behind the train, yellow one further back. */
export const aspect=(signal:number,nose:number):'green'|'yellow'|'red'=>signal>nose?'green':signal>nose-SIGNALS?'red':signal>nose-2*SIGNALS?'yellow':'green';
type V3=[number,number,number];
export function createTrackside(scene:Scene,root:TransformNode,land:Land,mats:{solid:Material;road:Material;wire:Material;lens:Record<'green'|'yellow'|'red',StandardMaterial>;print:(t:BaseTexture)=>Material},low:boolean){
 const paint=(m:Mesh,[r,g,b]:V3)=>{const n=m.getTotalVertices(),c=new Float32Array(n*4);for(let i=0;i<n;i++)c.set([r,g,b,1],i*4);m.setVerticesData(VertexBuffer.ColorKind,c);return m;};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:V3,rz=0,rx=0)=>{const m=MeshBuilder.CreateBox('p',{width:w,height:h,depth:d},scene);m.position.set(x,y,z);m.rotation.set(rx,0,rz);return paint(m,c);};
 const tube=(x:number,y:number,z:number,h:number,d0:number,d1:number,c:V3,rz=0,rx=0,n=10)=>{const m=MeshBuilder.CreateCylinder('p',{height:h,diameterBottom:d0,diameterTop:d1,tessellation:n},scene);m.position.set(x,y,z);m.rotation.set(rx,0,rz);return paint(m,c);};
 const ball=(x:number,y:number,z:number,w:number,h:number,d:number,c:V3,rx=0)=>{const m=MeshBuilder.CreateSphere('p',{segments:low?5:8,diameterX:w,diameterY:h,diameterZ:d},scene);m.position.set(x,y,z);m.rotation.x=rx;return paint(m,c);};
 const beam=(a:V3,b:V3,t:number,c:V3)=>{const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d),m=MeshBuilder.CreateBox('p',{width:t,height:t,depth:l},scene);m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.rotation.set(-Math.asin(d[1]/l),Math.atan2(d[0],d[2]),0);return paint(m,c);};
 const white:V3=[.93,.92,.87],black:V3=[.09,.09,.10],grey:V3=[.56,.58,.58],glass:V3=[.13,.17,.20],red:V3=[.78,.12,.09];
 const wheels=(list:[number,number][],d:number,w=.2)=>list.map(([x,z])=>tube(x,d/2,z,w,d,d,black,Math.PI/2,0,12));
 function gate(){const list=[box(0,.55,0,.42,1.1,.42,white),box(0,1.12,-.55,.32,.42,.5,grey),box(0,.02,0,.8,.12,.8,grey)];
  // The arm lies across the road, with a skirt of thin rods.
  for(let k=0;k<12;k++)list.push(box(0,1.12,.45+k*.6,.07,.12,.6,k%2?red:white));for(let k=1;k<18;k++)list.push(box(0,.78,.3+k*.4,.02,.6,.02,grey));list.push(tube(0,1.13,4,.05,.42,.42,red,Math.PI/2,0,14));return list;}
 function pylon(){const c:V3=[.58,.61,.62],list:Mesh[]=[],H=27,w=(y:number)=>y<17?2.9-(y/17)*2.15:.75-(y-17)/10*.35,ys=[0,4.6,8.8,12.6,15.6,18.4,21.2,24,H];
  for(let k=0;k<ys.length-1;k++){const [a,b]=[ys[k],ys[k+1]],p=w(a),q=w(b);for(const sx of [-1,1])for(const sz of [-1,1])list.push(beam([sx*p,a,sz*p],[sx*q,b,sz*q],.17,c));for(const s of [-1,1]){list.push(beam([-p,a,s*p],[q,b,s*q],.09,c),beam([p,a,s*p],[-q,b,s*q],.09,c),beam([s*p,a,-p],[s*q,b,q],.09,c),beam([s*p,a,p],[s*q,b,-q],.09,c));}}
  for(const y of ARMS)for(const s of [-1,1]){list.push(beam([0,y,.4],[s*4.4,y,0],.12,c),beam([0,y,-.4],[s*4.4,y,0],.12,c),beam([0,y+1.5,0],[s*4.4,y,0],.09,c),tube(s*4.3,y-.75,0,1.4,.24,.24,[.35,.22,.18],0,0,6));}return list;}
 const make:Record<Kind,()=>Mesh[]>={
  signal:()=>[tube(0,2.6,0,5.6,.17,.15,grey),box(0,-.2,0,.7,.7,.7,[.66,.64,.60]),box(0,4.65,-.02,.52,1.72,.18,black),...[5.18,4.65,4.12].flatMap(y=>[tube(0,y,-.13,.06,.33,.33,[.03,.03,.04],0,Math.PI/2,14),box(0,y+.18,-.24,.36,.03,.3,black)]),box(0,3.35,-.10,.46,.34,.03,white),box(.34,2.6,.05,.03,5.0,.03,grey),box(.60,2.6,.05,.03,5.0,.03,grey),...Array.from({length:14},(_,k)=>box(.47,.4+k*.34,.05,.28,.025,.025,grey)),box(.47,3.45,.42,.95,.05,.8,grey),...[0,.9].map(x=>box(x,3.95,.80,.03,1,.03,grey)),box(.45,4.45,.80,.93,.03,.03,grey),box(-.75,.35,.1,.62,1.05,.5,[.62,.64,.62])],
  post:()=>[box(0,.42,0,.44,1.15,.12,white),box(0,-.12,0,.52,.2,.2,[.6,.58,.54])],
  board:()=>[box(0,1.72,.03,1.92,1.02,.04,[.86,.66,.12]),...[-.7,.7].map(x=>box(x,.7,.07,.07,2.5,.07,grey))],
  whistle:()=>[box(0,1.95,.03,.72,.72,.04,[.86,.66,.12],Math.PI*0),box(0,.7,.07,.07,2.6,.07,grey)],
  hut:()=>[box(0,1.4,0,3.1,2.8,2.6,[.93,.87,.70]),box(0,2.92,0,3.8,.16,3.3,[.62,.60,.56]),box(0,.25,0,3.16,.5,2.66,[.48,.22,.16]),box(-.6,1.02,1.31,.9,2.0,.05,[.17,.33,.42]),box(.85,1.65,1.31,.8,.8,.05,glass),box(.85,1.65,1.34,.9,.05,.05,white),box(1.56,1.65,0,.05,.8,.9,glass),box(-1.2,3.2,-.7,.7,.5,.7,black)],
  gate,
  auto:()=>[box(0,.62,-.25,1.28,.52,1.7,[.10,.36,.20]),box(0,1.62,-.2,1.30,.07,1.95,[.95,.78,.12]),box(0,1.2,-1.12,1.26,.8,.06,[.95,.78,.12]),box(0,.70,.95,.86,.62,.6,[.95,.78,.12],0,.16),box(0,1.28,.76,1.1,.62,.03,glass,0,-.18),...[-.6,.6].flatMap(x=>[box(x,1.22,.72,.05,.85,.05,black),box(x,1.22,-.35,.05,.85,.05,black)]),box(0,.98,-.6,1.1,.5,.14,[.25,.14,.10]),...wheels([[-.55,-.75],[.55,-.75],[0,1.12]],.46,.12)],
  truck:()=>[box(0,1.75,2.75,2.2,1.9,1.6,[1,1,1]),box(0,2.15,3.57,1.9,.75,.04,glass),box(0,.95,3.6,2.2,.35,.14,white),box(0,2.85,2.85,2.0,.35,1.3,[.90,.62,.16]),box(0,.82,-.6,1.0,.2,6.6,black),box(0,1.15,-1.1,2.3,.2,5.2,[.30,.22,.16]),...[-1.12,1.12].map(x=>box(x,1.75,-1.1,.08,1.1,5.2,[1,1,1])),...[-3.68,1.48].map(z=>box(0,1.85,z,2.3,1.3,.08,[.95,.75,.2])),ball(0,2.05,-1.1,2.1,1.5,5.0,[.72,.66,.50]),...wheels([[-.95,2.6],[.95,2.6],[-.95,-1.6],[.95,-1.6],[-.95,-2.7],[.95,-2.7]],.95,.28)],
  car:()=>[box(0,.74,0,1.66,.62,3.9,[1,1,1]),box(0,1.24,-.35,1.46,.46,2.0,glass),box(0,1.50,-.40,1.44,.13,1.75,[1,1,1]),box(0,1.24,.72,1.38,.52,.05,glass,0,-.6),box(0,1.24,-.30,1.50,.48,.12,[1,1,1]),...[-.7,.7].flatMap(x=>[box(x,1.15,-.25,.06,.5,.08,[1,1,1]),box(x*.8,.75,1.96,.3,.16,.04,white),box(x*.8,.78,-1.96,.3,.14,.04,red)]),box(0,.5,0,1.66,.16,4.0,black),...wheels([[-.7,1.2],[.7,1.2],[-.7,-1.2],[.7,-1.2]],.58,.18)],
  bike:()=>[...wheels([[0,.62],[0,-.62]],.58,.1),box(0,.62,0,.2,.3,.8,[1,1,1]),box(0,.82,-.3,.26,.1,.75,black),tube(0,.9,.52,.62,.05,.05,grey,0,-.4,6),box(0,1.12,.42,.62,.04,.04,black),
   ball(0,1.22,-.2,.40,.66,.28,[.88,.86,.80]),ball(0,1.68,-.16,.26,.29,.28,black),...[-.17,.17].flatMap(x=>[beam([x,.95,-.2],[x*1.2,.80,.22],.14,[.20,.22,.32]),beam([x*1.2,.80,.22],[x*1.2,.38,.1],.11,[.20,.22,.32]),beam([x*1.2,1.42,-.18],[x*1.5,1.13,.38],.09,[.88,.86,.80])])],
  cow:()=>[ball(0,1.02,0,.62,.74,1.5,[1,1,1]),ball(0,1.40,.42,.30,.30,.46,[1,1,1]),ball(0,1.12,.80,.30,.44,.62,[1,1,1],-.5),ball(0,1.22,1.16,.26,.30,.54,[1,1,1],.55),ball(0,1.06,1.36,.18,.17,.18,[.35,.28,.25]),...[-1,1].flatMap(x=>[tube(x*.12,1.48,1.02,.34,.06,.015,[.30,.27,.24],x*-.35,0,6),ball(x*.21,1.30,1.00,.24,.10,.12,[.85,.78,.72]),...[.48,-.52].flatMap(z=>[tube(x*.19,.62,z,.62,.13,.19,[1,1,1],0,0,7),tube(x*.19,.2,z,.42,.09,.10,[.85,.80,.75],0,0,7)])]),beam([0,1.25,-.72],[0,.55,-.84],.05,[.6,.5,.42]),ball(0,.5,-.84,.10,.24,.10,black)],
  stack:()=>[tube(0,1.0,0,2.2,3.2,3.5,[.78,.62,.32],0,0,14),tube(0,2.75,0,1.35,3.9,.35,[.70,.54,.27],0,0,14),tube(0,3.5,0,.5,.12,.06,[.45,.32,.18],0,0,6),box(0,-.05,0,3.4,.3,3.4,[.42,.32,.22])],
  pylon,
  stone:()=>[box(0,-.18,0,.16,.75,.16,white),box(0,.12,0,.17,.12,.17,black)],
 };
 const ARMS=[17.5,20.7,23.9];
 // Hidden until used: the initial build is a few merged meshes, one per kind.
 const kinds=Object.keys(make) as Kind[],sources=new Map(kinds.map(k=>{const m=Mesh.MergeMeshes(make[k](),true,true)!;m.name=`trackside ${k}`;m.material=mats.solid;m.parent=root;m.isPickable=false;m.receiveShadows=true;m.setEnabled(false);return [k,m];}));
 const lens=(['green','yellow','red'] as const).map((c,i)=>{const m=MeshBuilder.CreateDisc(`signal ${c}`,{radius:.145,tessellation:16},scene);m.position.set(0,[4.12,4.65,5.18][i],-.175);m.bakeCurrentTransformIntoVertices();m.material=mats.lens[c];m.parent=root;m.isPickable=false;m.setEnabled(false);return {c,m};});
 // One picture holds every number and board, so all lettering is a single draw.
 const S=2048,cells=new Map<string,[number,number,number,number]>();let print:Mesh|undefined;
 if(typeof document!=='undefined'){const t=new DynamicTexture('trackside lettering',{width:S,height:S/2},scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D;c.clearRect(0,0,S,S/2);c.textAlign='center';c.textBaseline='middle';const font=(px:number)=>{c.font=`700 ${px}px "Noto Sans Devanagari","Mukta","Kohinoor Devanagari","Nirmala UI",Arial,sans-serif`;};// Solid backgrounds in the board's own colour keep small letters crisp from afar.
  c.fillStyle='#edebde';c.fillRect(0,0,S,128);c.fillStyle='#dba81f';c.fillRect(0,128,S,S/2-128);c.fillStyle='#16181a';
  for(let d=0;d<10;d++){font(118);c.fillText(String(d),48+d*96,64);cells.set(String(d),[d*96,0,96,128]);}
  [...new Set(boards.map(b=>b.text)),'सी/फा|W/L'].forEach((s,i)=>{const x=(i%8)*256,y=128+Math.floor(i/8)*136,[a,b]=s.split('|');font(b==='W/L'?56:40);c.fillText(a,x+128,y+38,b==='W/L'?150:244);font(b==='W/L'?72:60);c.fillText(b,x+128,y+98,b==='W/L'?150:240);cells.set(s,b==='W/L'?[x+48,y,160,136]:[x,y,256,136]);});
  t.update();t.anisotropicFilteringLevel=8;print=new Mesh('trackside lettering',scene);print.material=mats.print(t);print.parent=root;print.isPickable=false;print.receiveShadows=true;print.setEnabled(false);}
 const road=new Mesh('level crossing road',scene),wires=new Mesh('power lines',scene);road.material=mats.road;wires.material=mats.wire;for(const m of [road,wires]){m.parent=root;m.isPickable=false;m.receiveShadows=m===road;m.setEnabled(false);}
 const point=(m:number,side:number)=>{const p=poseAtMeters(m);return {x:p.x+Math.cos(p.heading)*side,z:p.z-Math.sin(p.heading)*side,y:p.y,a:p.heading};};
 /** Road surface: level with the rails between the gates, then easing down to the fields. */
 function roadY(c:number,side:number){const y=poseAtMeters(c).y,p=point(c,side),R=lastTrack(c),e=Math.max(0,side<0?-side-3:side-R-3),k=Math.min(1,e/16);return Math.max(y+.335*(1-k)+(land.height(p.x,p.z)+.30)*k-y*k,e>4?land.height(p.x,p.z)+.30:-1e9);}
 const ground=(i:Item)=>{const p=poseAtMeters(i.m);if(/gate|auto|truck|car|bike/.test(i.kind))return roadY(i.kind==='gate'?i.m:crossingAt(i.m,6)??i.m,i.side);const q=point(i.m,i.side);return Math.abs(i.side)<5||i.side>0&&i.side<lastTrack(i.m)+5?Math.max(p.y-.42,land.height(q.x,q.z)):land.height(q.x,q.z)-(i.kind==='pylon'?.6:.04);};
 const back=low?500:800,ahead=low?1300:2200,shadow=[...sources].filter(([k])=>k!=='pylon'&&k!=='stone').map(([,m])=>m);
 let last=NaN,shown:Item[]=[],o=poseAtMeters(0),state='';
 const show=(m:Mesh,data:VertexData)=>{m.setEnabled(!!data.positions?.length);if(data.positions?.length)data.applyToMesh(m,true);};
 function lights(nose:number){for(const {c,m} of lens){const list=shown.filter(i=>i.kind==='signal'&&(i.turn===0?aspect(i.m,nose):'green')===c).map(spot);m.setEnabled(list.length>0);if(list.length)fill(m,list);}}
 const spot=(i:Item):Spot=>{const p=point(i.m,i.side),t=i.tint??[1,1,1];return {x:p.x-o.x,y:ground(i)-o.y,z:p.z-o.z,s:i.s??1,a:p.a+i.turn,r:t[0],g:t[1],b:t[2]};};
 function rebuild(meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  o=poseAtMeters(meters);const from=meters-back,to=meters+ahead,far=(i:Item)=>Math.abs(i.m-meters);shown=itemsBetween(from,to).filter(i=>{const q=point(i.m,i.side);if(i.kind==='cow'||i.kind==='stack'||i.kind==='pylon'){const n=land.nearest(q.x,q.z);if(land.town(q.x,q.z,n)>.35||land.wet(n,q.x,q.z))return i.kind==='pylon'&&!land.wet(n,q.x,q.z);}return i.kind==='pylon'||far(i)<(i.kind==='stone'?500:1300);});
  for(const [k,m] of sources){const list=shown.filter(i=>i.kind===k).map(spot);m.setEnabled(list.length>0);if(list.length)fill(m,list);}
  const pos:number[]=[],uv:number[]=[],idx:number[]=[];
  if(print){for(const i of shown){if(!i.text||far(i)>420)continue;const s=spot(i),c=Math.cos(s.a),n=Math.sin(s.a),quad=(x:number,y:number,w:number,h:number,z:number,cell:[number,number,number,number])=>{const q=pos.length/3;for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]){const g=s.s,px=(x+(u-.5)*w)*g,py=(y+(v-.5)*h)*g;pos.push(s.x+c*px+n*z,s.y+py,s.z-n*px+c*z);uv.push((cell[0]+u*cell[2])/S,1-(cell[1]+(1-v)*cell[3])/(S/2));}idx.push(q,q+2,q+1,q,q+3,q+2);};
    if(i.kind==='post'){const d=i.text;for(let k=0;k<d.length;k++)quad((k-(d.length-1)/2)*.135,.66,.15,.24,-.065,cells.get(d[k])!);}else quad(0,i.kind==='board'?1.72:1.95,i.kind==='board'?1.84:.66,i.kind==='board'?.96:.60,.004,cells.get(i.text)!);}
   const d=new VertexData();d.positions=pos;d.uvs=uv;d.indices=idx;d.normals=[];if(pos.length)VertexData.ComputeNormals(pos,idx,d.normals as number[]);show(print,d);}
  const rp:number[]=[],ri:number[]=[],rn:number[]=[];for(const c of crossings){if(c<from||c>to)continue;const R=lastTrack(c),sides:number[]=[];for(let s=-70;s<=R+70;s+=s>-6&&s<R+6?.5:3)sides.push(s);
   sides.forEach((s,k)=>{const y=roadY(c,s);for(const [w,h] of [[-4.2,-.6],[-3.3,0],[3.3,0],[4.2,-.6]]){const p=point(c+w,s);rp.push(p.x-o.x,y-o.y+h,p.z-o.z);rn.push(0,1,0);}if(!k)return;const q=rp.length/3-8;
    // Slots for the wheels leave the rails clear.
    const mid=(s+sides[k-1])/2;if([0,4.7].some(t=>[-.838,.838].some(g=>Math.abs(mid-t-g)<.12)))return;for(let e=0;e<3;e++)if(e===1||Math.abs(s)>8)ri.push(q+e,q+4+e,q+e+1,q+e+1,q+4+e,q+5+e);});}
  const rd=new VertexData();rd.positions=rp;rd.normals=rn;rd.indices=ri;show(road,rd);
  const wp:number[]=[],wn:number[]=[],wi:number[]=[],towers=shown.filter(i=>i.kind==='pylon');for(let k=1;k<towers.length;k++){const [a,b]=[towers[k-1],towers[k]];if(b.m-a.m>PYLONS+5)continue;const p=spot(a),q=spot(b);
   for(const y of ARMS)for(const s of [-1,1]){const N=low?8:14;for(let i=0;i<=N;i++){const t=i/N,cx=p.x+(q.x-p.x)*t+s*4.3*(Math.cos(p.a)*(1-t)+Math.cos(q.a)*t),cz=p.z+(q.z-p.z)*t-s*4.3*(Math.sin(p.a)*(1-t)+Math.sin(q.a)*t),cy=p.y+(q.y-p.y)*t+y-1.45-22*t*(1-t),v=wp.length/3;
    for(const [h,w] of [[.045,0],[-.03,.045],[-.03,-.045]]){wp.push(cx+Math.cos(p.a)*w,cy+h,cz-Math.sin(p.a)*w);wn.push(0,1,0);}if(i)for(let e=0;e<3;e++){const f=(e+1)%3;wi.push(v-3+e,v-3+f,v+e,v-3+f,v+f,v+e);}}}}
  const wd=new VertexData();wd.positions=wp;wd.normals=wn;wd.indices=wi;show(wires,wd);
  for(const m of [...sources.values(),...lens.map(l=>l.m),road,wires,...(print?[print]:[])])place(m,o.x,o.z,o.y);
 }
 return {shadow,lens,items:()=>shown,/** `nose` is the front of the train, which signals react to. */update(meters:number,nose:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const at=Math.round(meters/120),s=`${at} ${Math.floor((nose-330)/SIGNALS)}`;if(s===state)return;state=s;if(at!==last){last=at;rebuild(meters,place);}lights(nose);
 },light(dusk:number){const k=1.6+1.6*dusk;mats.lens.green.emissiveColor=new Color3(.05,1,.42).scale(k);mats.lens.yellow.emissiveColor=new Color3(1,.62,.04).scale(k);mats.lens.red.emissiveColor=new Color3(1,.05,.03).scale(k);}};
}
