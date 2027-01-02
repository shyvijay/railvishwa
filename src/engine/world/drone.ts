import {tunnels,bridges,focusOf} from '../railway/structures';
import {flyovers,footovers} from './overpasses';
import {stationGap} from './stations';
import {smooth,mix} from './noise';
// The FPV view: a small drone that laps the front of the train. It dives beside the coaches, passes the engine, turns to look back
// at it, climbs over the wires and falls back again. Places are metres from the engine's nose, in the train's own frame.
export type Flight={along:number;side:number;y:number;/** Radians: 0 looks the way the train goes, a quarter turn looks right. */yaw:number;pitch:number;roll:number;/** 1 where it has dropped between the tracks to pass through a tunnel or under a bridge. */slot:number};
/** One lap, in seconds. */
export const LAP=44;
/** Middle of the gap between the first two tracks: clear of trains, wires and piers. */
export const SLOT=2.35;
/** Above masts, wires and their beams. */
export const OVER=11.8;
//            time along side  y    yaw  pitch (degrees)
const KEYS=[[0,-88,-7.2,9.5,4,-9],[6,-58,-7.0,3.8,5,-2],[13,-16,-6.9,3.1,14,0],[16.5,8,-7.5,3.9,78,-1],[20.5,28,-7.3,7,138,-7],[26,35,1,12.6,182,-16],[31,8,9,13,226,-27],[36,-38,7,13.2,334,-20],[40,-72,-1,13,358,-13]];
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
/** Long open bridges leave room to swing out and look back at them. */
function roomAt(m:number){const b=bridges.find(b=>m>b.from&&m<b.to&&b.to-b.from>=120&&b.known!=='pamban'&&b.known!=='anji');if(!b)return 0;const e=Math.min(160,(b.to-b.from)*.4);return Math.min(smooth(b.from,b.from+e,m),1-smooth(b.to-e,b.to,m))*(b.known==='chenab'?38:9);}
/** Where the drone is after `t` seconds with the engine's nose at `nose` metres. `calm` keeps it level behind the train, for people who ask for less motion. */
export function fly(t:number,nose:number,calm=false):Flight{
 const u=calm?4.5:t,rad=Math.PI/180;let along=key(u,1),side=key(u,2),y=key(u,3),yaw=key(u,4)*rad,pitch=key(u,5)*rad;
 let roll=calm?0:Math.max(-.34,Math.min(.34,(key(u+.4,4)-key(u-.4,4))/.8*rad*.55+(key(u+.5,2)-2*side+key(u-.5,2))*.35));
 if(!calm){side+=.16*Math.sin(t*1.3);y+=.12*Math.sin(t*1.9);roll+=.018*Math.sin(t*1.1);}
 const out=roomAt(nose+along)*(1-smooth(-6.5,-3,side));side-=out;y-=out*.28;
 // Platform roofs, station footbridges and buildings: stay above them.
 const station=1-smooth(190,430,stationGap(nose+along));y=mix(y,Math.max(y,16),station);pitch-=.24*station*Math.abs(Math.cos(yaw));
 // First up and over the wires, then across, then down between the tracks.
 const back=-38+(calm?0:24*Math.sin(t*.33)),slot=Math.max(slotAt(nose+along),slotAt(nose+back)),aim=Math.round(yaw/(2*Math.PI))*2*Math.PI,turn=smooth(.1,.6,slot),drop=smooth(.6,.97,slot);
 along=mix(along,back,turn);side=mix(side,SLOT,smooth(.22,.6,slot));y=mix(mix(y,Math.max(y,OVER),smooth(0,.22,slot)),3.25,drop);yaw=mix(yaw,aim,turn);pitch=mix(pitch,0,drop);roll*=1-.8*drop;
 return {along,side,y,yaw,pitch,roll,slot};
}
