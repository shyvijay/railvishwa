import {tunnels,bridges,focusOf,surfaceOf,type Span} from '../railway/structures';
import {chosen} from '../railway/active';
import {flyovers,footovers} from './overpasses';
import {stationGap,stationMeters} from './stations';
import {footbridges} from './stationplan';
import {lastTrack} from './corridor';
import {smooth,mix} from './noise';
// The FPV view: a small drone that laps the front of the train. It dives beside the coaches, passes the engine, turns to look back
// at it, climbs over the wires and falls back again. Places are metres from the engine's nose, in the train's own frame.
export type Flight={along:number;side:number;y:number;/** Radians: 0 looks the way the train goes, a quarter turn looks right. */yaw:number;pitch:number;roll:number;/** 1 where it has dropped between the tracks to pass through a tunnel or under a bridge. */slot:number;/** 1 while it belongs to the first coach: beside its doors, and inside. */ride:number;/** 1 where it has gone below a bridge. */under:number};
/** One lap, in seconds. */
export const LAP=44;
/** Middle of the gap between the first two tracks: clear of trains, wires and piers. */
export const SLOT=2.35;
/** Above masts, wires and their beams. */
export const OVER=11.8;
//            time along side  y    yaw  pitch (degrees)
const KEYS:number[][]=[[0,-88,-7.2,9.5,4,-9],[6,-58,-7.0,3.8,5,-2],[13,-16,-6.9,3.1,14,0],[16.5,8,-7.5,3.9,78,-1],[20.5,28,-7.3,7,138,-7],[26,35,1,12.6,182,-16],[31,8,9,13,226,-27],[36,-38,7,13.2,334,-20],[40,-72,-1,13,358,-13]];
/** Through the first coach: down between the tracks, in by the rear door, along the aisle, out by the front door, and up ahead of the engine. */
const RIDE:number[][]=[[0,-72,-1,13,-2,-13],[4,-64,SLOT,12.2,0,-14],[9,-56,SLOT,3.25,0,-3],[12,-50,SLOT,2.5,-8,0],[14.6,-43.3,SLOT,2.12,-62,0],[16.6,-42,.9,2.06,-72,0],[18.2,-41.8,.05,2.06,-28,0],[19.8,-40.6,0,2.08,0,-2],[25,-32,0,2.14,0,-3],[30.4,-23.6,0,2.08,6,-1],[32,-22.6,.1,2.05,48,0],[33.4,-22.4,.95,2.05,74,0],[35.2,-21.4,2.25,2.15,42,0],[38,-14,SLOT,3.25,6,0],[41,0,SLOT,3.25,16,0],[43.5,10,SLOT,4.8,55,-2],[46,24,2.2,9.6,128,-9],[49,35,1,12.6,182,-16]];
/** Seconds into the ride when the drone is down between the tracks, and when it is there again after the coach. */
export const DOWN=9,OUT=38,RIDE_END=49;
function rideKey(t:number,c:number){const u=Math.max(0,Math.min(RIDE_END,t)),n=RIDE.length;let i=n-2;while(RIDE[i][0]>u)i--;const a=RIDE[Math.max(0,i-1)],b=RIDE[i],d=RIDE[i+1],e=RIDE[Math.min(n-1,i+2)],h=d[0]-b[0],s=(u-b[0])/h;
 // Level where a value stops changing direction, so that it never swings past a door frame.
 const m=(p:number[],q:number[],r:number[])=>(q[c]-p[c])*(r[c]-q[c])<=0?0:(r[c]-p[c])/(r[0]-p[0])*h;return (2*s**3-3*s*s+1)*b[c]+(s**3-2*s*s+s)*m(a,b,d)+(3*s*s-2*s**3)*d[c]+(s**3-s*s)*m(b,d,e);}
function key(t:number,c:number){ // a smooth curve through the keys, which repeat every lap
 const n=KEYS.length,lap=Math.floor(t/LAP),u=t-lap*LAP;let i=n-1;while(KEYS[i][0]>u)i--;
 const at=(j:number)=>{const w=Math.floor(j/n),k=KEYS[j-w*n];return {t:k[0]+w*LAP,v:k[c]+(c===4?360*w:0)};},a=at(i-1),b=at(i),d=at(i+1),e=at(i+2),h=d.t-b.t,s=(u-b.t)/h,m0=(d.v-a.v)/(d.t-a.t)*h,m1=(e.v-b.v)/(e.t-b.t)*h;
 return (2*s**3-3*s*s+1)*b.v+(s**3-2*s*s+s)*m0+(3*s*s-2*s**3)*d.v+(s**3-s*s)*m1+(c===4?360*lap:0);
}
type Narrow={from:number;to:number};
/** Places with no room beside or above the train: tunnels, road and foot bridges over the line, the Pamban lift span, the cables at Anji Khad. */
const narrow:Narrow[]=[...tunnels,...[...flyovers,...footovers].map(m=>({from:m-12,to:m+12})),...bridges.flatMap(b=>b.known==='pamban'?[{from:focusOf(b)-60,to:focusOf(b)+60}]:b.known==='anji'?[b]:[])].map(({from,to})=>({from,to})).sort((a,b)=>a.from-b.from);
export const narrowAt=(m:number)=>narrow.some(n=>m>n.from&&m<n.to);
/** 0 to 1: how far the drone has moved into the gap between the tracks at `m`. Fully there 30 m before the opening. */
export const slotAt=(m:number)=>narrow.reduce((v,n)=>m<n.from-330||m>n.to+190?v:Math.max(v,Math.min(smooth(n.from-330,n.from-30,m),1-smooth(n.to+20,n.to+190,m))),0);
/** Bridges long and high enough to go below. */
export const below=bridges.filter(b=>b.to-b.from>=120&&b.depth>=6&&b.known!=='anji');
const LEAD=190;
/** 0 to 1: how far the drone has gone below bridge `b`. Up and out to the side before the bridge, down only once over it. */
function dip(b:Span,m:number){const e=Math.min(90,(b.to-b.from)*.3);return Math.min(.6*smooth(b.from-LEAD,b.from,m)+.4*smooth(b.from,b.from+e,m),1-.4*smooth(b.to-e,b.to,m)-.6*smooth(b.to,b.to+LEAD,m));}
/** Within this distance of the crown of the Chenab arch the drone swings from one side to the other, below it. */
const ARCH=130;
/** Below and beside the deck, looking up at the train. It keeps to the left, where no second track hides the wheels; at the Chenab it crosses under the arch, and stands further out on the other side. */
function belowPose(b:Span,nose:number,age:number){
 const sway=Math.sin(age*.27),old=b.known==='pamban'&&!!chosen?.info.back,low=-Math.min(old?4.2:10,b.depth*.5,surfaceOf(b)-1.7),out=old?11:5.5-low*1.6;let along=3+13*sway,side=-out,y=low+.5*Math.sin(age*.5); // the old Pamban bridge is close on that side on the way back
 if(b.known==='chenab'){const d=nose+20-focusOf(b),far=Math.abs(d),gone=smooth(35,115,far),settled=smooth(ARCH+20,ARCH+190,far),wide=70*Math.min(1,far/ARCH);
  y=mix(-31,mix(-16,d<0?y:-8,settled),gone);along=mix(40,along,gone);side=d<0?-mix(wide,out,settled):mix(wide,45,settled)+4.7*Math.min(1,d/60);}
 const dz=-17-along,flat=Math.hypot(dz,side);return {along,side,y,yaw:Math.atan2(-side,dz),pitch:Math.atan2(2.4-y,flat)};
}
const near=(a:number,to:number)=>a+Math.atan2(Math.sin(to-a),Math.cos(to-a));
/** Where the drone is, `t` seconds into a lap or a ride, with the engine's nose at `nose` metres. `calm` keeps it level behind the engine, for people who ask for less motion. */
export function fly(t:number,nose:number,calm=false,riding=false,age=t):Flight{
 const u=calm?4.5:t,rad=Math.PI/180,k=riding?rideKey:key;let along=k(u,1),side=k(u,2),y=k(u,3),yaw=k(u,4)*rad,pitch=k(u,5)*rad;
 const ride=riding?Math.min(smooth(DOWN,DOWN+2.6,t),1-smooth(OUT,OUT+2.5,t)):0,free=1-ride;
 let roll=calm?0:Math.max(-.34,Math.min(.34,((k(u+.4,4)-k(u-.4,4))/.8*rad*.55+(k(u+.5,2)-2*side+k(u-.5,2))*.35)*(1-.7*ride)));
 if(!calm){const s=1-.8*ride;side+=.16*s*Math.sin(age*1.3);y+=.12*s*Math.sin(age*1.9);roll+=.018*Math.sin(age*1.1);}
 // Platform roofs, station footbridges and buildings: stay above them.
 const station=(1-smooth(190,430,stationGap(nose+along)))*free;y=mix(y,Math.max(y,16),station);pitch-=.24*station*Math.abs(Math.cos(yaw));
 // Tunnels and overpasses: first up and over the wires, then across, then down between the tracks.
 const back=-38+(calm?0:24*Math.sin(age*.33)),slot=Math.max(slotAt(nose+along),slotAt(nose+back))*free,turn=smooth(.1,.6,slot),drop=smooth(.6,.97,slot);
 along=mix(along,back,turn);side=mix(side,SLOT,smooth(.22,.6,slot));y=mix(mix(y,Math.max(y,OVER),smooth(0,.22,slot)),3.25,drop);yaw=mix(yaw,near(yaw,0),turn);pitch=mix(pitch,0,drop);roll*=1-.8*drop;
 // Long bridges: the same way over the wires, then down beside the piers.
 let under=0;const b=calm?undefined:below.find(b=>nose>b.from-LEAD-60&&nose<b.to+LEAD+60);
 if(b){const q=belowPose(b,nose,age);under=Math.max(0,Math.min(dip(b,nose+along),dip(b,nose+q.along)))*(1-slot)*free;const go=smooth(.1,.75,under),fall=smooth(.6,1,under);
  along=mix(along,q.along,go);side=mix(side,q.side,smooth(.22,.6,under));y=mix(mix(y,Math.max(y,OVER),smooth(0,.22,under)),q.y,fall);yaw=mix(yaw,near(yaw,q.yaw),go);pitch=mix(pitch,Math.atan2(2.4-y,Math.hypot(-17-along,side)),go);roll*=1-go;}
 return {along,side,y,yaw,pitch,roll,slot,ride,under};
}
const overhead=[...narrow,...stationMeters.flatMap(s=>footbridges(s.m).map(f=>({from:f.m-6,to:f.m+6})))].sort((a,b)=>a.from-b.from);
/** Nothing crosses the line between these two places. */
const openSky=(from:number,to:number)=>!overhead.some(n=>n.to>from&&n.from<to);
/** Flies the programme: a lap round the engine, a ride through the first coach, and so on. It starts with the ride, and waits with it where there is no room. */
export function createPilot(){
 let t=36,riding=false,rested=60,age=0,last=NaN,speed=0,held=0;
 return {/** Seconds passed, the nose of the engine in metres, and whether the coach can be entered. */step(dt:number,nose:number,doors:boolean,calm=false):Flight{
  const moved=Math.abs(nose-last),jump=!(moved<400);last=nose;age+=dt;if(dt>0&&!jump)speed+=(Math.min(600,moved/dt)-speed)*Math.min(1,dt*2);
  if(jump&&riding&&(t<DOWN||t>OUT)){riding=false;t=36;} // the replay was moved to another place
  const before=t;t+=dt;
  if(!riding){rested+=dt;
   const ahead=nose+speed*34+500,ready=doors&&!calm&&rested>30&&!below.some(b=>b.to+LEAD>nose-120&&b.from-LEAD<ahead);
   if(ready&&slotAt(nose-90)>.995&&slotAt(nose+40)>.995&&slotAt(nose+speed*4)>.995){riding=true;t=DOWN;rested=0;} // already between the tracks
   else if(ready&&before<40&&t>=40&&stationGap(nose-60)>60+speed*DOWN&&openSky(nose-110,nose+speed*(DOWN+2)+340)){riding=true;t-=40;rested=0;}
   else if(t>=LAP)t-=LAP;
  }else if(before<=OUT&&t>OUT&&(held+=dt)<25&&!openSky(nose-60,nose+speed*12+60))t=OUT; // stay between the tracks until the sky is clear
  else if(t>=RIDE_END){riding=false;t=26+t-RIDE_END;held=0;}
  return fly(t,nose,calm,riding,age);
 }};
}
