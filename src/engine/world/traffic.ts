import {Color3,Mesh,type Material,type Scene,type StandardMaterial,type Texture} from '@babylonjs/core';
import type {Beacon} from './fog';
import {poseAtMeters,metersAtKm,relativePose,setVehicle,totalGeometryM} from '../railway/geography';
import {line} from '../railway/active';
import {meshOf,type Part} from '../train/model';
import {look,type Air} from './look';
import {SECOND_TRACK,pairOffset,localTrack} from './corridor';
import {smooth} from './noise';
import type {Doorways} from './people';
// Suburban trains on the extra tracks. They are scenery: a repeating pattern driven by the clock,
// not a timetable and not real positions. Slow locals keep to tracks 1 and 3, fast locals to 2 and 4,
// and the Western line's own trains shuttle on their pair around Dadar.
export type Line='slow'|'fast'|'western';
const at=(km:number)=>km<0?km*1000:metersAtKm(km),PULL=.55,HALT=32,TURN=48,PERIOD=360,PITCH=21.3;
const ENDS=line.locals.map(at),END=totalGeometryM;
/** Doorway positions along a middle car and a driving car. */
const DOORS=[[-6.5,0,6.5],[-6.5,-.4,5.6]];
/** Metres covered after t seconds of a run of the given length: speed up, cruise, slow down. */
function covered(length:number,t:number,top:number){const ramp=top/PULL,d=top*ramp/2,total=2*ramp+(length-2*d)/top;if(t<=0)return 0;if(t>=total)return length;if(t<ramp)return PULL*t*t/2;if(t>total-ramp)return length-PULL*(total-t)**2/2;return d+top*(t-ramp);}
const clockHour=(time:number)=>(((time/3600)%24)+24)%24;
/** Who stands in one doorway: [place along the train from its middle, distance from the middle of the car]. Three in the rush hours, fewer late at night. */
export function standing(seed:number,time:number):[number,number][]{
 const h=clockHour(time),rush=h>=7&&h<11.5||h>=16.5&&h<21.5,late=h<5.5||h>=23,q=(seed*7)%10,n=rush?q<1?2:3:late?q<4?0:1:q<2?1:q<8?2:3;
 return ([[.34,1.74],[-.14,1.67],[.62,1.67]] as [number,number][]).slice(0,n).map(([a,o],k)=>[a,o+(rush&&k===0?.10:0)]);
}
type Leg={start:number;from:number;to:number;turned:boolean};
type Family={line:Line;top:number;legs:Leg[];cycle:number;count:number;ahead:(m:number)=>number;back:(m:number)=>number;shift:number};
const SIDES:Record<Line,[(m:number)=>number,(m:number)=>number]>={slow:[m=>localTrack(3,m),m=>localTrack(1,m)],fast:[m=>localTrack(4,m),m=>localTrack(2,m)],western:[m=>pairOffset(2,m),m=>pairOffset(2,m)+SECOND_TRACK]};
/** Trains shuttling between the first and the last stop, one every PERIOD seconds: the cruising speed is trimmed to fit. */
function family(kind:Line,stops:number[],speed:number,more=0):Family{
 const out=stops.slice(1).map((to,i)=>[stops[i],to]),way=[...out,...[...out].reverse().map(([a,b])=>[b,a])],rest=way.map((_,i)=>i===out.length-1||i===way.length-1?TURN:HALT),idle=rest.reduce((a,b)=>a+b,0),length=way.reduce((v,[a,b])=>v+Math.abs(b-a),0);
 const time=(v:number)=>length/v+way.length*v/PULL+idle,count=Math.max(2,Math.round(time(speed)/PERIOD)+more),cycle=count*PERIOD;
 let lo=6,hi=30;for(let i=0;i<40;i++){const v=(lo+hi)/2;if(time(v)>cycle)lo=v;else hi=v;}
 const top=(lo+hi)/2,legs:Leg[]=[];let clock=0;way.forEach(([from,to],i)=>{legs.push({start:clock,from,to,turned:i===0||i===out.length});clock+=Math.abs(to-from)/top+top/PULL+rest[i];});
 return {line:kind,top,legs,cycle,count,ahead:SIDES[kind][0],back:SIDES[kind][1],shift:0};
}
export type Local={id:number;line:Line|'main';m:number;up:boolean;speed:number;side:(m:number)=>number};
function trainOf(f:Family,k0:number,time:number,id:number):Local{
 const t=(((time+f.shift+k0*PERIOD)%f.cycle)+f.cycle)%f.cycle;let k=f.legs.length-1;while(k>0&&f.legs[k].start>t)k--;
 const leg=f.legs[k],up=leg.to>leg.from,length=Math.abs(leg.to-leg.from),go=(s:number)=>covered(length,s,f.top),d=go(t-leg.start),m=leg.from+(up?d:-d),speed=(go(t-leg.start+.25)-go(t-leg.start-.25))*2,own=up?f.ahead:f.back,other=up?f.back:f.ahead;
 // Trains keep left. After turning back they cross to the other track just beyond the platform.
 return {id,line:f.line,m,up,speed,side:leg.turned?q=>{const a=other(q);return a+(own(q)-a)*smooth(155,410,(up?1:-1)*(q-leg.from));}:own};
}
/** Whether two trains, `room` metres to either side of their middles, touch the same rails. */
function meet(p:Local,q:Local,room:number){const a=Math.max(p.m,q.m)-room,b=Math.min(p.m,q.m)+room;if(b<=a)return false;for(let k=0;k<=4;k++){const m=a+(b-a)*k/4;if(Math.abs(p.side(m)-q.side(m))<3.8)return true;}return false;}
/** Slow and fast trains share two tracks in places. This finds the fast trains' offset that keeps them furthest apart. */
function settle(slow:Family,stops:number[]):{fast:Family;room:number}{
 let best:{fast:Family;room:number}|undefined;const STEP=6,table=(f:Family)=>Array.from({length:f.cycle/STEP},(_,i)=>trainOf(f,0,i*STEP,0)),S=table(slow),per=PERIOD/STEP;
 for(const more of [0,1,-1,2,-2]){const fast=family('fast',stops,21,more),F=table(fast),ok:boolean[]=[];
  for(let o=0;o<per;o++){let clear=true;for(let i=0;clear&&i<S.length;i++)for(let j=(i+o)%per;j<F.length;j+=per)if(Math.abs(S[i].m-F[j].m)<340&&meet(S[i],F[j],170)){clear=false;break;}ok.push(clear);}
  let run=0,top=0,end=0;for(let i=0;i<per*2;i++){run=ok[i%per]?run+1:0;if(run>top&&run<=per){top=run;end=i;}}
  if(!best||top*STEP>best.room){fast.shift=((end-(top-1)/2)%per)*STEP;best={fast,room:top*STEP};}if(top*STEP>=36)break;}
 return best!;
}
const families:Family[]=[];
/** Seconds of slack in the pattern of slow and fast trains; 0 would mean that two of them meet. */
export let slack=Infinity;
if(ENDS.length){
 const last=ENDS.at(-1)!,first=ENDS[0],stops=[...new Set([...ENDS,...line.wide.map(at)])].filter(m=>m>=first&&m<=last).sort((a,b)=>a-b),slow=family('slow',stops,13.5),{fast,room}=settle(slow,stops);slack=room;families.push(slow,fast);
 const zone=line.pairs[2]?.[0];if(zone){const mid=(zone[0]+zone[1])/2+.1,dadar=stops.reduce((a,b)=>Math.abs(b-at(mid))<Math.abs(a-at(mid))?b:a),a=Math.max(0,at(zone[0]+.75)),b=Math.min(END,at(zone[1]-.75)),list=[a,dadar,b].filter((m,i,l)=>!i||m-l[i-1]>1200);families.push(family('western',list[1]-list[0]>1200||list.length>1?list:[a,b],15));}
}
const starts:number[]=[];let total=0;for(const f of families){starts.push(total);total+=f.count;}
export const TRAINS=total;
/** Where train `id` is at a clock time in seconds. `up` means the way this train is going. */
export function localAt(id:number,time:number):Local{let k=starts.length-1;while(k>0&&starts[k]>id)k--;return trainOf(families[k],id-starts[k],time,id);}
export function createTraffic(scene:Scene,air:Air,parts:Part[],letters:Texture|undefined,low:boolean,riders?:Doorways){
 const cars=low?9:12,reach=low?1500:2600,CAP=cars*8,kinds=new Map<string,Material>();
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
   const suburban=ENDS.length>0&&meters>ENDS[0]-reach-1500&&meters<ENDS[2]+reach+1500;
   if(suburban||main.length){
    const o=poseAtMeters(meters),half=(cars-1)/2;
    for(let k=0;k<main.length+(suburban?TRAINS:0)&&this.running.length<8;k++){const t=k<main.length?main[k]:localAt(k-main.length,time),id=t.id;if(Math.abs(t.m-meters)>reach)continue;this.running.push(t);
     for(let i=0;i<cars;i++){const q=t.m+(half-i)*PITCH,side=t.side(q),slew=(t.side(q+4)-t.side(q-4))/8,p=relativePose(poseAtMeters(q),o),x=p.x+Math.cos(p.yaw)*side,z=p.z-Math.sin(p.yaw)*side;
      const end=i===0||i===cars-1,yaw=p.yaw+Math.atan(slew)+(i===cars-1?Math.PI:0),leads=(i===0)===t.up,far=Math.hypot(x,z)>(low?110:260); // fine metalwork is too small to see from there
      this.near=Math.max(this.near,(1-smooth(4,60,Math.hypot(x-2,z)))*Math.min(1,t.speed/12));
      // People stand in the open doorways on both sides, packed to the edge in the rush hours.
      if(riders&&Math.hypot(x,z)<(low?120:300))DOORS[end?1:0].forEach((door,k)=>{const flip=i===cars-1?-1:1,face=yaw+(flip<0?Math.PI:0),cc=Math.cos(face),nn=Math.sin(face);
       for(const e of [-1,1])for(const [spot,out] of standing(id*31+i*7+k*3+(e>0?101:0),time)){const seed=id*131+i*29+k*11+(e>0?17:0)+Math.round(spot*50),along=(door+spot)*flip,o=e*out;riders.add(x+cc*o+nn*along,p.y+1+along*Math.sin(p.pitch),z-nn*o+cc*along,face+e*Math.PI/2+((Math.abs(seed)%7)-3)*.16,Math.abs(seed),Math.hypot(x,z)>(low?30:55));}});
      for(const s of sets){if(s.vehicle==='emupanto'?i%4!==2:(s.vehicle==='emufront')!==end)continue;if(far&&/steel|rubber|copper|red/.test(s.material))continue;if(end&&(s.material==='lamp'&&!leads||s.material==='tail'&&leads))continue;
       setVehicle(s.matrix,s.count++*16,x,p.y,z,yaw,i===cars-1?-p.pitch:p.pitch);}
     }}
   }
   riders?.done();beacons.length=0;for(const s of sets)if(s.vehicle==='emufront'&&s.material==='lamp'&&s.count)beacons.push({matrix:s.matrix,count:s.count,at:[[-1.1,1.42,10.55],[1.1,1.42,10.55]]});
   for(const s of sets){s.mesh.setEnabled(s.count>0);if(!s.count)continue;s.mesh.thinInstanceCount=s.count;s.mesh.thinInstanceBufferUpdated('matrix');}
  }};
}
