import {Color3,Mesh,type Material,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {lastTrack} from './corridor';
import {SERVICE,SERVICE_HALF} from './roads';
import {yards,parkedAt,YARD,YARD_HALF,YARD_FLOOR,type Parked} from './yard';
import {taxi as cab} from './csmt';
import {onTerminus} from './stationplan';
import {fill,type Spot} from './plants';
import {kit,type RGB} from './kit';
import {sweep} from './track';
import {random} from './noise';
import type {Land} from './land';
// Traffic on the road beside the line in towns, and the yards of the larger stations. Generated, not real traffic.
const white:RGB=[.84,.84,.82],dark:RGB=[.09,.09,.10],glass:RGB=[.13,.17,.20],grey:RGB=[.46,.48,.49],yellow:RGB=[.95,.74,.10];
const PAINT:RGB[]=[[.86,.86,.84],[.72,.73,.75],[.22,.24,.27],[.52,.10,.10],[.16,.26,.46],[.62,.60,.54]],CLOTH:RGB[]=[[.72,.16,.14],[.13,.34,.56],[.84,.60,.16],[.16,.42,.26]];
type Model='auto'|'taxi'|'car'|'bus'|'bike'|'rider'|'stall'|'lamp'|'head';
/** Share of each on the road, and its length. */
const FLOW:[Model,number,number][]=[['auto',.28,2.8],['rider',.34,2],['car',.24,4],['taxi',.07,3.8],['bus',.07,10.4]];
const LOOP=1400;
export function createStreetlife(scene:Scene,root:TransformNode,land:Land,mats:{solid:Material;road:StandardMaterial;light:StandardMaterial},low:boolean){
 const wheels=(k:ReturnType<typeof kit>,list:number[][],d:number)=>{for(const [x,z] of list)k.tube(x,d/2,z,.2,d,d,[.05,.05,.05],low?6:9,0,Math.PI/2);return k;};
 // Fronts face local -z.
 const scooter=()=>wheels(kit().box(0,.62,0,.28,.30,1.1,[1,1,1]).box(0,.95,-.55,.62,.05,.08,dark).box(0,.84,.18,.26,.10,.72,dark).box(0,.78,-.62,.2,.3,.14,[1,1,1]),[[0,-.66],[0,.66]],.56);
 const make:Record<Model,()=>ReturnType<typeof kit>>={
  // Mumbai and Pune autos: black below, yellow above.
  auto:()=>wheels(kit().box(0,.62,.25,1.28,.52,1.7,dark).box(0,1.62,.2,1.30,.07,1.95,yellow).box(0,1.2,1.12,1.26,.8,.06,yellow).box(0,.70,-.95,.86,.62,.6,yellow).box(0,1.28,-.76,1.1,.62,.03,glass,.18).box(-.6,1.22,-.7,.05,.85,.05,dark).box(.6,1.22,-.7,.05,.85,.05,dark).box(0,1.0,.75,1.1,.5,.14,[.30,.16,.12]),[[-.55,.75],[.55,.75],[0,-1.12]],.46),
  taxi:cab,
  car:()=>wheels(kit().box(0,.72,0,1.62,.58,3.8,[1,1,1]).box(0,1.20,.25,1.42,.44,2.0,glass).box(0,1.45,.30,1.40,.10,1.75,[1,1,1]).box(0,.46,0,1.64,.14,3.9,dark).box(0,.78,-1.9,1.3,.14,.05,white).box(0,.80,1.9,1.3,.12,.05,[.55,.06,.05]),[[-.72,-1.18],[.72,-1.18],[-.72,1.18],[.72,1.18]],.58),
  bus:()=>{const k=kit().box(0,1.10,0,2.4,1.3,10,[1,1,1]).box(0,2.15,0,2.34,.80,9.9,glass).box(0,2.78,0,2.4,.46,10,[1,1,1]).box(0,1.66,0,2.44,.10,10.02,white).box(0,2.80,-5.03,1.6,.28,.04,yellow).box(0,.42,0,2.2,.2,9.8,dark);for(let i=-4;i<=4;i++)k.box(0,2.15,i*1.1,2.38,.82,.10,[1,1,1]);return wheels(k,[[-1.05,-3.1],[1.05,-3.1],[-1.05,2.9],[1.05,2.9]],.95);},
  bike:scooter,
  rider:()=>scooter().box(0,1.22,.18,.42,.62,.26,[.30,.42,.62]).box(0,1.66,.12,.24,.26,.28,[.78,.14,.12]).box(0,.92,-.02,.40,.16,.5,[.16,.17,.20]).box(-.2,1.3,-.16,.09,.09,.62,[.30,.42,.62]).box(.2,1.3,-.16,.09,.09,.62,[.30,.42,.62]),
  stall:()=>{const k=kit().box(0,.55,0,2.2,.75,1.1,[.36,.44,.50]).box(0,.95,0,2.4,.06,1.3,[.66,.64,.58]).box(0,2.35,-.1,2.9,.07,2.1,[1,1,1],.10).box(0,2.1,-1.1,2.9,.34,.04,[1,1,1]);for(const x of [-1.25,1.25])for(const z of [-.85,.6])k.box(x,1.2,z,.05,2.4,.05,grey);for(let i=0;i<7;i++)k.box(-.9+i*.3,1.08,(i%3-1)*.3,.2,.2,.22,[[.86,.50,.10],[.72,.14,.10],[.38,.58,.16],[.90,.78,.22]][i%4] as RGB);return wheels(k,[[-.9,.2],[.9,.2]],.5);},
  lamp:()=>kit().tube(0,4.5,0,9.2,.20,.12,grey,7).box(0,.25,0,.4,.6,.4,[.5,.5,.48]).box(0,9.0,0,2.8,.08,.08,grey).box(-1.4,9.0,0,.8,.10,.28,grey).box(1.4,9.0,0,.8,.10,.28,grey),
  head:()=>kit().box(-1.4,8.93,0,.66,.05,.22,[1,1,1]).box(1.4,8.93,0,.66,.05,.22,[1,1,1]),
 };
 const mesh=(k:Model,name:string,m:Material)=>{const x=make[k]().mesh(name,scene);x.material=m;x.parent=root;x.isPickable=false;x.receiveShadows=true;x.alwaysSelectAsActiveMesh=true;x.setEnabled(false);return x;};
 const still=(['auto','taxi','car','bus','bike','stall','lamp'] as const).map(k=>({k,mesh:mesh(k,'yard '+k,mats.solid)})),heads=mesh('head','yard lamp',mats.light),CAP=low?40:90;
 const moving=FLOW.map(([k])=>{const x=mesh(k,'street '+k,mats.solid),matrix=new Float32Array(CAP*16),color=new Float32Array(CAP*4).fill(1);x.thinInstanceSetBuffer('matrix',matrix,16,false);x.thinInstanceSetBuffer('color',color,4,false);return {mesh:x,matrix,color,n:0};});
 // One loop of traffic for each lane, repeated along the whole line.
 const r=random(5,3,1511),lanes=[0,1,2,3].map(()=>{const list:{k:number;at:number;tint:RGB}[]=[];let at=0;while(at<LOOP-14){const q=r();let k=0,sum=0;while(k<FLOW.length-1&&q>(sum+=FLOW[k][1]))k++;const t=FLOW[k][0];list.push({k,at:at+FLOW[k][2]/2,tint:t==='car'||t==='rider'?PAINT[Math.floor(r()*PAINT.length)]:t==='bus'?[[.72,.10,.09],[.72,.10,.09],[.16,.34,.60]][Math.floor(r()*3)] as RGB:[1,1,1]});at+=FLOW[k][2]+5+r()*r()*46;}return list;});
 // Whether the road beside the line is a street here, and how high it lies: worked out every 12 m and kept.
 const GRID=12,known=new Map<number,{x:number;y:number;z:number;a:number}|null>();
 function node(n:number,e:number){const key=n*2+e;let v=known.get(key);if(v===undefined){const m=n*GRID;v=null;if(m>0&&m<totalGeometryM&&!tunnelAt(m,20)&&!bridgeAt(m,16)){const p=poseAtMeters(m),side=e?lastTrack(m)+SERVICE:-SERVICE,x=p.x+Math.cos(p.heading)*side,z=p.z-Math.sin(p.heading)*side,q=land.nearest(x,z);if(!onTerminus(m,side,4)&&Math.abs(q.m-m)<40&&!land.wet(q,x,z)&&land.town(x,z,q)>.32){const h=land.height(x,z),c=Math.cos(p.heading)*5,d=-Math.sin(p.heading)*5;if(land.forest(x,z,h)<.42&&Math.abs(land.height(x+c,z+d)-land.height(x-c,z-d))<1.1)v={x,y:h+.03,z,a:p.heading};}}known.set(key,v);if(known.size>1500)known.clear();}return v;}
 let shown='',slab:Mesh|undefined;const tint=(p:Parked):RGB=>p.kind==='car'||p.kind==='bike'?PAINT[p.seed%PAINT.length]:p.kind==='bus'?p.seed%3?[.72,.10,.09]:[.16,.34,.60]:p.kind==='stall'?CLOTH[p.seed%CLOTH.length]:[1,1,1];
 function yard(meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const y=yards.find(y=>Math.abs(y.m-meters)<(low?1000:1700)),name=y?.name??'';if(name===shown)return;shown=name;slab?.dispose();slab=undefined;for(const s of still)s.mesh.setEnabled(false);heads.setEnabled(false);if(!y)return;
  const o=poseAtMeters(y.m),all=parkedAt(y),spot=(p:Parked):Spot=>{const q=poseAtMeters(p.m),t=tint(p);return {x:q.x-o.x+Math.cos(q.heading)*p.side,y:q.y-o.y+YARD_FLOOR,z:q.z-o.z-Math.sin(q.heading)*p.side,s:1,a:q.heading+p.turn,r:t[0],g:t[1],b:t[2]};};
  for(const s of still){const list=all.filter(p=>p.kind===s.k).map(spot);s.mesh.setEnabled(list.length>0);if(list.length){fill(s.mesh,list);place(s.mesh,o.x,o.z,o.y);if(s.k==='lamp'){fill(heads,list);place(heads,o.x,o.z,o.y);}}}
  const R=lastTrack(y.m),strip=(a:number,b:number,h:number)=>sweep(y.m-YARD_HALF,y.m+YARD_HALF,8,a<0?[[-b,h-.5],[-b,h],[a,h],[a,h-.5]]:[[a,h-.5],[a,h],[b,h],[b,h-.5]],o,.3),h=YARD_FLOOR;
  const d=strip(-YARD[0],YARD[1],h).merge([strip(R+YARD[0],R+YARD[1],h)]);{const a=SERVICE-SERVICE_HALF,b=SERVICE+SERVICE_HALF,n=d.positions!.length/3,t=strip(-a,b,h+.02).merge([strip(R+a,R+b,h+.02)]);
   // A broken line along its middle, and a zebra crossing in front of the entrance.
   const paint=kit(),dash=(m:number,side:number,l:number,w:number)=>{const q=poseAtMeters(m);paint.move(q.x-o.x+Math.cos(q.heading)*side,q.y-o.y+h+.03,q.z-o.z-Math.sin(q.heading)*side,q.heading).box(0,0,0,w,.012,l,[1,1,1]);};for(const e of [-SERVICE,R+SERVICE]){for(let a=-YARD_HALF+3;a<YARD_HALF;a+=9)if(Math.abs(a)>6)dash(y.m+a,e,3,.14);for(let k=-3;k<=3;k++)dash(y.m,e+k*1.0,3.4,.5);}
   const lines=paint.data();lines.colors=null;lines.uvs=new Float32Array(lines.positions!.length/3*2);d.merge([t,lines]);const all=d.positions!.length/3,col=new Float32Array(all*4);for(let i=0;i<all;i++)col.set(i<n?[1,1,1,1]:i<n+t.positions!.length/3?[.46,.46,.48,1]:[1.8,1.8,1.75,1],i*4);d.colors=col;}slab=new Mesh('yard floor',scene);d.applyToMesh(slab);slab.material=mats.road;slab.parent=root;slab.isPickable=false;slab.receiveShadows=true;place(slab,o.x,o.z,o.y);
 }
 return {meshes:[...moving.map(s=>s.mesh),...still.map(s=>s.mesh)],shadow:[...still.filter(s=>s.k!=='bike'||!low).map(s=>s.mesh),...moving.map(s=>s.mesh)],lamps:heads,light(on:number){mats.light.emissiveColor=new Color3(1.9*on,1.5*on,1.0*on);mats.road.emissiveColor=new Color3(.050*on,.036*on,.020*on);},
  update(meters:number,time:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
   yard(meters,place);for(const s of moving)s.n=0;const back=low?220:420,ahead=low?420:760,o=poseAtMeters(meters);
   lanes.forEach((lane,l)=>{const e=l>>1,dir=l&1?1:-1,keep=dir>0?-1:1; // vehicles keep to the left of the road
    for(const v of lane){const drift=dir*time*(7.2+(l%3)*.5),base=v.at+drift,first=Math.ceil((meters-back-base)/LOOP);for(let q=first;base+q*LOOP<meters+ahead;q++){const m=base+q*LOOP,u=m/GRID,n=Math.floor(u),a=node(n,e),b=node(n+1,e),s=moving[v.k];if(!a||!b||s.n>=CAP)continue;const t=u-n,c=Math.cos(a.a),d=Math.sin(a.a),off=keep*1.75,yaw=a.a+(b.a-a.a)*t+(dir>0?Math.PI:0),C=Math.cos(yaw),S=Math.sin(yaw);
      s.matrix.set([C,0,-S,0,0,1,0,0,S,0,C,0,a.x+(b.x-a.x)*t+c*off-o.x,a.y+(b.y-a.y)*t-o.y,a.z+(b.z-a.z)*t-d*off-o.z,1],s.n*16);s.color.set([...v.tint,1],s.n*4);s.n++;}}});
   for(const s of moving){s.mesh.setEnabled(s.n>0);if(!s.n)continue;s.mesh.thinInstanceCount=s.n;s.mesh.thinInstanceBufferUpdated('matrix');s.mesh.thinInstanceBufferUpdated('color');place(s.mesh,o.x,o.z,o.y);}
  }};
}
