import {Color3,Mesh,type Material,type Scene,type StandardMaterial,type Texture} from '@babylonjs/core';
import type {Beacon} from './fog';
import {poseAtMeters,metersAtKm,relativePose} from '../railway/geography';
import {line} from '../railway/active';
import {meshOf,type Part} from '../train/model';
import {look,type Air} from './look';
import {SECOND_TRACK,pairOffset} from './corridor';
import {smooth} from './noise';
import type {Doorways} from './people';
// Suburban trains on the extra tracks. They are scenery: a repeating pattern driven by the clock,
// not a timetable and not real positions. Each train shuttles between the two ends of the suburban line.
const STOPS=line.locals.map(km=>km<0?km*1000:metersAtKm(km)),SPEED=15,PULL=.55,HALT=32,TURN=48,GAP=150,PITCH=21.3;
/** Doorway positions along a middle car and a driving car. */
const DOORS=[[-6.5,0,6.5],[-6.5,-.4,5.6]];
type Leg={start:number;from:number;to:number;time:number};
/** Metres covered after t seconds of a run of the given length: speed up, cruise, slow down. */
function covered(length:number,t:number){const ramp=SPEED/PULL,d=SPEED*ramp/2,total=2*ramp+(length-2*d)/SPEED;if(t<=0)return 0;if(t>=total)return length;if(t<ramp)return PULL*t*t/2;if(t>total-ramp)return length-PULL*(total-t)**2/2;return d+SPEED*(t-ramp);}
const runTime=(length:number)=>length/SPEED+SPEED/PULL;
const legs:Leg[]=[];let clock=0;
if(STOPS.length)for(const [a,b,rest] of [[0,1,HALT],[1,2,TURN],[2,1,HALT],[1,0,TURN]] as const){const from=STOPS[a],to=STOPS[b],time=runTime(Math.abs(to-from));legs.push({start:clock,from,to,time});clock+=time+rest;}
const CYCLE=clock;
/** Trains in the pattern: a multiple of three, because every third one takes the same pair of tracks. */
export const TRAINS=Math.round(CYCLE/GAP/3)*3;
export type Local={id:number;m:number;up:boolean;speed:number;side:(m:number)=>number};
/** Where train `id` is at a clock time in seconds. `up` means the way this train is going. */
export function localAt(id:number,time:number):Local{
 const t=(((time+id*CYCLE/TRAINS)%CYCLE)+CYCLE)%CYCLE;let k=legs.length-1;while(k>0&&legs[k].start>t)k--;
 const leg=legs[k],up=leg.to>leg.from,length=Math.abs(leg.to-leg.from),go=(s:number)=>covered(length,s),d=go(t-leg.start),m=leg.from+(up?d:-d),speed=(go(t-leg.start+.25)-go(t-leg.start-.25))*2,pair=id%3;
 // Trains keep left. After turning back they cross to the other track just beyond the platform.
 const turned=k===0||k===2,lane=up?0:SECOND_TRACK,other=SECOND_TRACK-lane;
 return {id,m,up,speed,side:q=>pairOffset(pair,q)+(turned?other+(lane-other)*smooth(155,330,(up?1:-1)*(q-leg.from)):lane)};
}
export function createTraffic(scene:Scene,air:Air,parts:Part[],letters:Texture|undefined,low:boolean,riders?:Doorways){
 const cars=low?9:12,reach=low?1500:2600,CAP=cars*6,kinds=new Map<string,Material>();
 const make=(name:string,kind:Parameters<typeof look>[3],color:string,spec=.1)=>{const m=look(scene,air,'local '+name,kind,{color,spec});kinds.set(name,m);return m;};
 make('cream','paint','#e6e4de',.2);make('blue','paint','#5b3a86',.2);make('roof','paint','#8d9396',.06);make('rubber','solid','#17191b');make('under','solid','#383735');make('steel','steel','#a0a4a6',.3);make('red','paint','#8e2a20');make('copper','steel','#a5653d');
 const pane=make('glass','pane','#151b20',.6),lamp=make('lamp','solid','#f4eedb'),tail=make('tail','solid','#7a1512');if(letters)kinds.set('decal',look(scene,air,'local lettering','solid',{map:letters,alphaTest:true}));
 const sets=parts.filter(p=>p.vehicle.startsWith('emu')).map(p=>{const mesh:Mesh=meshOf(scene,p),matrix=new Float32Array(CAP*16);mesh.name=`local ${p.vehicle} ${p.material}`;mesh.material=kinds.get(p.material)??kinds.get('under')!;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);
  mesh.thinInstanceSetBuffer('matrix',matrix,16,false);return {mesh,matrix,vehicle:p.vehicle,material:p.material,count:0};});
 const shadow=sets.filter(s=>/cream|blue|roof|under/.test(s.material)&&s.vehicle!=='emupanto').map(s=>s.mesh);
 const beacons:Beacon[]=[];
 return {shadow,/** Headlights, for their glow. */beacons,/** 0 to 1: how close the nearest moving train is. */near:0,running:[] as Local[],
  light(dusk:number){pane.emissiveColor=new Color3(1,.86,.62).scale(dusk*.7);lamp.emissiveColor=new Color3(1,.95,.82).scale(.4+2*dusk);tail.emissiveColor=new Color3(1.5,.05,.03).scale(.25+.75*dusk);},
  update(meters:number,time:number,main:Local[]=[]){
   this.near=0;this.running=[];riders?.clear();for(const s of sets)s.count=0;
   const suburban=STOPS.length>0&&meters>STOPS[0]-reach-1500&&meters<STOPS[2]+reach+1500;
   if(suburban||main.length){
    const o=poseAtMeters(meters),half=(cars-1)/2;
    for(let k=0;k<main.length+(suburban?TRAINS:0)&&this.running.length<6;k++){const t=k<main.length?main[k]:localAt(k-main.length,time),id=t.id;if(Math.abs(t.m-meters)>reach)continue;this.running.push(t);
     for(let i=0;i<cars;i++){const q=t.m+(half-i)*PITCH,side=t.side(q),slew=(t.side(q+4)-t.side(q-4))/8,p=relativePose(poseAtMeters(q),o),x=p.x+Math.cos(p.yaw)*side,z=p.z-Math.sin(p.yaw)*side;
      const end=i===0||i===cars-1,yaw=p.yaw+Math.atan(slew)+(i===cars-1?Math.PI:0),c=Math.cos(yaw),n=Math.sin(yaw),leads=(i===0)===t.up,far=Math.hypot(x,z)>(low?110:260); // fine metalwork is too small to see from there
      this.near=Math.max(this.near,(1-smooth(4,60,Math.hypot(x-2,z)))*Math.min(1,t.speed/12));
      // Someone in most of the doorways that face the viewer's train.
      if(riders&&Math.hypot(x,z)<(low?34:110))DOORS[end?1:0].forEach((door,k)=>{const seed=id*31+i*7+k*3;if(seed%5<1)return;const flip=i===cars-1?-1:1,out=-1.69,along=(door+.36)*flip,face=yaw+(flip<0?Math.PI:0),cc=Math.cos(face),nn=Math.sin(face);riders.add(x+cc*out+nn*along,p.y+1,z-nn*out+cc*along,face-Math.PI/2+((seed%7)-3)*.12,seed);});
      for(const s of sets){if(s.vehicle==='emupanto'?i%4!==2:(s.vehicle==='emufront')!==end)continue;if(far&&/steel|rubber|copper|red/.test(s.material))continue;if(end&&(s.material==='lamp'&&!leads||s.material==='tail'&&leads))continue;
       s.matrix.set([c,0,-n,0,0,1,0,0,n,0,c,0,x,p.y,z,1],s.count++*16);}
     }}
   }
   riders?.done();beacons.length=0;for(const s of sets)if(s.vehicle==='emufront'&&s.material==='lamp'&&s.count)beacons.push({matrix:s.matrix,count:s.count,at:[[-1.1,1.42,10.55],[1.1,1.42,10.55]]});
   for(const s of sets){s.mesh.setEnabled(s.count>0);if(!s.count)continue;s.mesh.thinInstanceCount=s.count;s.mesh.thinInstanceBufferUpdated('matrix');}
  }};
}
