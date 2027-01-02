import {Color3,type Material,type Mesh,type Scene} from '@babylonjs/core';
import {poseAtMeters,metersAtKm,relativePose,totalGeometryM} from '../railway/geography';
import {line} from '../railway/active';
import {meshOf,type Part} from '../train/model';
import {look,type Air} from './look';
import {OVERRUN} from './land';
import type {Beacon} from './fog';
import {SECOND_TRACK,suburbanAt} from './corridor';
import {smooth} from './noise';
import type {Local} from './traffic';
// Trains coming the other way on the second track, all along the route. Like the locals they are
// scenery driven by the clock: not a timetable, and not real positions.
export const ONCOMING=16; // metres per second
const SPACING=4200,FROM=metersAtKm(line.far),RUN=FROM+OVERRUN+700,LOOP=Math.ceil(RUN/SPACING)*SPACING;
export const SERVICES=LOOP/SPACING;
/** Where the front of service `id` is, and how long ago it set out, in seconds. */
export function oncomingAt(id:number,time:number){const d=(((time*ONCOMING+id*SPACING)%LOOP)+LOOP)%LOOP;return {m:FROM-d,age:d/ONCOMING,trip:Math.floor((time*ONCOMING+id*SPACING)/LOOP)};}
export type Kind='express'|'goods'|'local';
/** Between Karjat and Kalyan most trains are locals; the ghat sees expresses and coal trains. */
export function kindFor(id:number,trip:number,m:number):Kind{const q=(((id*7+trip*3)%5)+5)%5;if(suburbanAt(m))return 'express'; // tracks 5 and 6
 return line.shared&&m>metersAtKm(line.shared[0])&&m<metersAtKm(line.shared[1])&&q!==1&&q!==3?'local':q===1||q===4?'goods':'express';}
type Car={vehicle:string;back:number};
export function consist(kind:Kind,low:boolean):Car[]{
 const goods=kind==='goods',n=goods?low?24:40:low?11:16,pitch=goods?10.75:21.75,first=goods?16.4:21.8;
 return [{vehicle:'passloco',back:10.6},...Array.from({length:n},(_,i)=>({vehicle:goods?'passwagon':'passcoach',back:10.6+first+i*pitch}))];
}
export function createPassing(scene:Scene,air:Air,parts:Part[],low:boolean){
 const reach=low?1500:2600,CAP={passloco:3,passcoach:48,passwagon:120} as Record<string,number>,kinds=new Map<string,Material>();
 const make=(name:string,kind:Parameters<typeof look>[3],color:string,spec=.1)=>{const m=look(scene,air,'local passing '+name,kind,{color,spec});kinds.set(name,m);return m;};
 make('livery','paint','#c4341b',.2);make('sand','paint','#e8bd6a',.2);make('grey','paint','#565c61');make('blue','paint','#2b5588',.18);make('cream','paint','#ddd3b8',.18);make('roof','paint','#7f8688',.05);make('louvre','paint','#74301f',.06);make('red','paint','#8e2a20');make('black','solid','#1a1a1c');make('rubber','solid','#17191b');make('under','solid','#34322f');make('steel','steel','#a0a4a6',.3);make('copper','steel','#a5653d');make('tail','solid','#7a1512');
 const pane=make('glass','pane','#151b20',.6),lamp=make('lamp','solid','#f4eedb');
 const sets=parts.filter(p=>p.vehicle in CAP&&p.material!=='decal').map(p=>{const mesh:Mesh=meshOf(scene,p),matrix=new Float32Array(CAP[p.vehicle]*16);mesh.name=`passing ${p.vehicle} ${p.material}`;mesh.material=kinds.get(p.material)??kinds.get('under')!;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);mesh.thinInstanceSetBuffer('matrix',matrix,16,false);return {mesh,matrix,vehicle:p.vehicle,material:p.material,count:0};});
 const shadow=sets.filter(s=>/livery|sand|blue|cream|roof|under|louvre/.test(s.material)).map(s=>s.mesh),seen=new Map<number,Kind|'hidden'>(),cars={express:consist('express',low),goods:consist('goods',low)};
 const beacons:Beacon[]=[];
 return {shadow,/** Headlights, for their glow. */beacons,near:0,/** Locals on the main line are drawn with the other locals. */locals:[] as Local[],
  light(dusk:number){pane.emissiveColor=new Color3(1,.80,.52).scale(dusk*.3);lamp.emissiveColor=new Color3(1,.95,.82).scale(.8+2*dusk);},
  update(meters:number,time:number){
   this.near=0;this.locals=[];for(const s of sets)s.count=0;const o=poseAtMeters(meters);
   for(let id=0;id<SERVICES;id++){const t=oncomingAt(id,time);if(t.m>meters+reach||t.m<meters-reach-600){seen.delete(id);continue;}
    // The kind is settled out of sight; a train that sets out within view stays out of the picture.
    let kind=seen.get(id);if(!kind)seen.set(id,kind=t.age<3||line.terminus==='start'&&meters<reach+1200?'hidden':kindFor(id,t.trip,t.m));if(kind==='hidden')continue;
    if(kind==='local'){this.locals.push({id:1000+id,line:'main',m:t.m+127,up:false,speed:ONCOMING,side:()=>SECOND_TRACK});continue;}
    for(const car of cars[kind]){const q=t.m+car.back;if(Math.abs(q-meters)>reach||q<-OVERRUN+12||q>totalGeometryM)continue;
     const p=relativePose(poseAtMeters(q),o),x=p.x+Math.cos(p.yaw)*SECOND_TRACK,z=p.z-Math.sin(p.yaw)*SECOND_TRACK,yaw=p.yaw+Math.PI,c=Math.cos(yaw),n=Math.sin(yaw),far=Math.hypot(x,z)>(low?110:240);
     this.near=Math.max(this.near,1-smooth(4,60,Math.hypot(x-2,z)));
     for(const s of sets){if(s.vehicle!==car.vehicle||far&&/steel|rubber|copper|red/.test(s.material))continue;s.matrix.set([c,0,-n,0,0,1,0,0,n,0,c,0,x,p.y,z,1],s.count++*16);}
    }
   }
   beacons.length=0;for(const s of sets)if(s.vehicle==='passloco'&&s.material==='lamp'&&s.count)beacons.push({matrix:s.matrix,count:s.count,at:[[0,3.73,9.6],[-.92,1.74,10.2],[.92,1.74,10.2]]});
   for(const s of sets){s.mesh.setEnabled(s.count>0);if(!s.count)continue;s.mesh.thinInstanceCount=s.count;s.mesh.thinInstanceBufferUpdated('matrix');}
  }};
}
