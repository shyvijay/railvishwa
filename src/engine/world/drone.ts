import {tunnels,bridges,focusOf,type Span} from '../railway/structures';
import {chosen,TAIL} from '../railway/active';
import {flyovers,footovers} from './overpasses';
import {stationGap,stationMeters} from './stations';
import {footbridges} from './stationplan';
import {lastTrack} from './corridor';
import {smooth,mix} from './noise';
// The FPV view: a small drone that flies one figure after another round the whole train, from the engine to the last coach. Places are
// metres from the engine's nose, in the train's own frame. Every figure starts and ends above the wires, so that any can follow any.
export type Flight={along:number;side:number;y:number;/** Radians: 0 looks the way the train goes, a quarter turn looks right. */yaw:number;pitch:number;roll:number;/** 1 where it has dropped between the tracks to pass through a tunnel or under a bridge. */slot:number;/** 1 while it belongs to the first coach: beside its doors, and inside. */ride:number};
/** One lap of the engine, in seconds. */
export const LAP=44;
/** From the engine's nose to the end of the last coach. */
export const LENGTH=TAIL+32.2;
/** Middle of the gap between the first two tracks: clear of trains, wires and piers. */
export const SLOT=2.35;
/** Above masts, wires and their beams. */
export const OVER=11.8;
//            time along side  y    yaw  pitch (degrees)
const KEYS:number[][]=[[0,-88,-7.2,9.5,4,-9],[6,-58,-7.0,3.8,5,-2],[13,-16,-6.9,3.1,14,0],[16.5,8,-7.5,3.9,78,-1],[20.5,28,-7.3,7,138,-7],[26,35,1,12.6,182,-16],[31,8,9,13,226,-27],[36,-38,7,13.2,334,-20],[40,-72,-1,13,358,-13]];
/** Through the first coach, towards the rear, so that it meets the passengers' faces: down between the tracks, in by the front door, along the aisle, out by the rear door, and up behind. */
const RIDE:number[][]=[[0,7.6,-1,13,182,-13],[4,-.4,SLOT,12.2,180,-14],[9,-8.4,SLOT,3.25,180,-3],[12,-14.4,SLOT,2.5,188,0],[14.3,-21.5,SLOT,2.15,232,0],[15.5,-22.38,1.66,2.08,250,0],[16.6,-22.4,.9,2.06,252,0],[18.2,-22.6,.05,2.06,208,0],[19.8,-23.8,0,2.12,180,-3],[25,-32.4,0,2.20,180,-5],[30.4,-40.8,0,2.12,174,-2],[32,-41.8,.1,2.05,132,0],[33.3,-41.95,.95,2.05,106,0],[34.3,-42,1.66,2.08,118,0],[35.5,-42.9,SLOT,2.2,140,0],[38,-50.4,SLOT,3.25,174,0],[41,-64.4,SLOT,3.25,164,0],[43.5,-74.4,SLOT,4.8,125,-2],[46,-88.4,2.2,9.6,52,-9],[49,-99.4,1,12.6,-2,-12]];
/** Seconds into the ride when the drone is down between the tracks, and when it is there again after the coach. */
export const DOWN=9,OUT=38,RIDE_END=49;
// Figures that look at a spot on the train: time, along, side, height, and the same three for the spot.
const L=LENGTH,AIMED:Record<'front'|'tail'|'chase'|'high',number[][]>={
 front:[[0,35,1,12.8,-12,0,2],[3.5,40,SLOT,11.9,-10,0,2.2],[7,37,SLOT,3.5,-6,0,2.3],[12,21,SLOT,2.3,-3,0,2.4],[15.5,15,SLOT,2.2,-3,0,2.6],[18.5,21,SLOT,3.4,-5,0,2.4],[22,27,SLOT,11.9,-10,0,2.2],[24,30,1,13,-12,0,2]],
 tail:[[0,-L-28,1,14,-L+10,0,2.5],[4,-L-34,SLOT,11.9,-L+8,0,2.4],[7.5,-L-29,SLOT,3.4,-L+6,0,2.3],[11.5,-L-17,.5,2.6,-L+5,0,2.3],[16,-L-8.5,0,2.4,-L+5,0,2.3],[20,-L-17,.3,2.7,-L+5,0,2.4],[23.5,-L-27,SLOT,3.4,-L+8,0,2.4],[27,-L-30,SLOT,11.9,-L+22,0,2.6],[30,-L-20,0,14.2,-L+60,0,3]],
 chase:[[0,-L-16,0,14.5,-L+30,0,3],[4.5,-L*.80,-4,12.6,-L*.80+48,0,3],[8,-L*.56,4,12.5,-L*.56+48,0,3],[11.5,-L*.32,-3,12.5,-L*.32+46,0,3],[15,-34,-10,12.8,2,0,2.6],[18.5,6,-15,13.2,-6,0,2.4],[22,30,-8,14,-12,0,2.2]],
 high:[[0,34,-2,14,-14,0,2],[6,72,-34,44,-L*.22,0,2],[12,24,-46,64,-L*.38,0,2],[19,-L*.5,-46,68,-L*.5,0,2],[26,-L-52,-26,46,-L*.66,0,2],[32,-L-36,0,15,-L+12,0,2.5]]};
function smoothKey(K:number[][],end:number,t:number,c:number){const u=Math.max(0,Math.min(end,t)),n=K.length;let i=n-2;while(K[i][0]>u)i--;const a=K[Math.max(0,i-1)],b=K[i],d=K[i+1],e=K[Math.min(n-1,i+2)],h=d[0]-b[0],s=(u-b[0])/h;
 // Level where a value stops changing direction, so that it never swings past a door frame.
 const m=(p:number[],q:number[],r:number[])=>(q[c]-p[c])*(r[c]-q[c])<=0?0:(r[c]-p[c])/(r[0]-p[0])*h;return (2*s**3-3*s*s+1)*b[c]+(s**3-2*s*s+s)*m(a,b,d)+(3*s*s-2*s**3)*d[c]+(s**3-s*s)*m(b,d,e);}
function key(t:number,c:number){ // a smooth curve through the keys, which repeat every lap
 const n=KEYS.length,lap=Math.floor(t/LAP),u=t-lap*LAP;let i=n-1;while(KEYS[i][0]>u)i--;
 const at=(j:number)=>{const w=Math.floor(j/n),k=KEYS[j-w*n];return {t:k[0]+w*LAP,v:k[c]+(c===4?360*w:0)};},a=at(i-1),b=at(i),d=at(i+1),e=at(i+2),h=d.t-b.t,s=(u-b.t)/h,m0=(d.v-a.v)/(d.t-a.t)*h,m1=(e.v-b.v)/(e.t-b.t)*h;
 return (2*s**3-3*s*s+1)*b.v+(s**3-2*s*s+s)*m0+(3*s*s-2*s**3)*d.v+(s**3-s*s)*m1+(c===4?360*lap:0);
}
type Narrow={from:number;to:number;/** Can also be passed from above, at this height. */over?:number;/** The cables at Anji Khad. Only with reduced motion does the drone pass between them; otherwise it stays outside. */cables?:boolean};
/** Heights that clear the lamp posts of a flyover, and the towers of the Pamban lift span. */
const CROSS=18.6,TOWERS=41;
/** Places with no room beside or above the train: tunnels, road and foot bridges over the line, the Pamban lift span, the cables at Anji Khad. */
const narrow:Narrow[]=[...tunnels.map(({from,to})=>({from,to})),...[...flyovers,...footovers].map(m=>({from:m-12,to:m+12,over:CROSS})),...bridges.flatMap((b):Narrow[]=>b.known==='pamban'?[{from:focusOf(b)-60,to:focusOf(b)+60,over:TOWERS}]:b.known==='anji'?[{from:b.from,to:b.to,cables:true}]:[])].sort((a,b)=>a.from-b.from);
// One close to a tunnel counts with it: the drone must be down by then.
for(let more=true;more;){more=false;for(const n of narrow)if(n.over&&narrow.some(q=>!q.over&&n.to>q.from-700&&n.from<q.to+500)){n.over=undefined;more=true;}}
/** `high`: from above, where only tunnels, towers and cables are in the way. */
export const narrowAt=(m:number,high=false)=>narrow.some(n=>!(high&&n.over)&&m>n.from&&m<n.to);
/** The height to climb to at `m`, to pass over what crosses the line there, or 0. */
const overAt=(m:number)=>narrow.reduce((v,n)=>!n.over||m<n.from-300||m>n.to+300?v:Math.max(v,n.over*Math.min(smooth(n.from-300,n.from-30,m),1-smooth(n.to+30,n.to+300,m))),0);
/** 0 to 1: how far the drone has moved into the gap between the tracks at `m`. Fully there 30 m before the opening. In an orbit it comes closer to a tunnel before it gives way. */
export const slotAt=(m:number,high=0,orbit=0,calm=false)=>{const before=mix(330,NEAR_IN,orbit),after=mix(190,NEAR_OUT,orbit);return narrow.reduce((v,n)=>n.cables&&!calm||m<n.from-before||m>n.to+after?v:Math.max(v,(n.over?1-high:1)*Math.min(smooth(n.from-before,n.from-30,m),1-smooth(n.to+20,n.to+after,m))),0);};
const anji=bridges.find(b=>b.known==='anji');
/** Height of the cables at Anji Khad above the rails at `m`, highest at the pylon; below zero past their ends. They reach further on one side. */
export const cablesAt=(m:number)=>{if(!anji)return -Infinity;const d=m-focusOf(anji);return 156*(1-Math.abs(d)/(d>0!==!!chosen?.info.back?182:292));};
/** 0 to 1: how far it must keep to the side of those cables at height `y`. */
const aside=(m:number,y:number,orbit:number)=>{const c=cablesAt(m);return smooth(mix(-45,-16,orbit),4,c-y)*smooth(4,20,c);};
const NEAR_IN=70,NEAR_OUT=50;
/** An orbit round the train over one bridge: how far it reaches along the line and to the sides, its heights, how long a lap takes, and the stretch its middle may use. */
export type Orbit={b:Span;along:number;side:number;low:number;high:number;lap:number;first:number;last:number;/** A tunnel follows closely, so the circle tightens as the last coach leaves. */tight:boolean};
/** The share of the train that has left the bridge when the drone goes on with it. */
export const PASSED=.8;
/** Shorter bridges are over before the eye settles. */
const ORBIT_MIN=45;
function orbitOf(b:Span):Orbit|undefined{
 const long=b.to-b.from,size=b.known==='chenab'?{along:72,side:95,low:14,high:46,lap:17}:b.known==='anji'?{along:long/2-20,side:85,low:34,high:46,lap:24}:long>=300||b.depth>=20?{along:50,side:48,low:14,high:30,lap:14}:{along:38,side:32,low:13.5,high:22,lap:12};
 let from=-Infinity,to=Infinity;for(const t of tunnels){if(t.to<=b.from+5)from=Math.max(from,t.to+NEAR_OUT);else if(t.from>=b.to-5)to=Math.min(to,t.from-NEAR_IN);else return undefined;}
 const along=Math.min(size.along,(to-from)/2),tight=b.known!=='anji'&&tunnels.some(t=>t.from>=b.to-5&&t.from<b.to+600);if(along<18)return undefined; // squeezed between two tunnels
 const clamp=(m:number)=>Math.max(from+along,Math.min(to-along,m)),last=clamp(b.to-15);if(b.known==='anji'){const c=(b.from+b.to)/2;return {b,...size,first:c,last:c,tight};}
 return {b,...size,along,first:from===-Infinity?from:Math.min(last,from+along),last,tight};
}
/** The bridges over which the drone keeps circling the train, until most of the train has passed. */
export const orbits=bridges.filter(b=>b.to-b.from>=ORBIT_MIN).flatMap(b=>orbitOf(b)??[]);
/** Goes with the engine, then waits over the bridge while the rest of the train passes, without a jerk. It leaves with the last coach. */
const middle=(o:Orbit,nose:number)=>{const m=nose-20;if(o.first===o.last)return o.last;const w=Math.min(120,(o.last-o.first)/2),soft=(x:number)=>x<-w?0:x>w?x:(x+w)**2/(4*w),v=o.last-soft(o.last-m);return o.first===-Infinity?v:Math.min(o.last,o.first+soft(v-o.first));};
/** Round and round, always above the wires, looking at the part of the train that is on the bridge. */
function orbitPlace(o:Orbit,t:number,nose:number,laps:number){
 // At Anji Khad it goes round the whole bridge, past the ends of the cables, and is at the far end when the train leaves.
 const way=o.b.known==='anji',a=way?Math.PI-2*Math.PI*laps*Math.max(0,Math.min(1,(nose-o.b.from+200)/(o.b.to-o.b.from+L*PASSED+200))):-2*Math.PI*t/o.lap,wait=middle(o,nose)-nose,tail=o.last-o.b.to-L+10,c=wait-tail>60?wait:wait-tail<-60?tail:tail+(wait-tail+60)**2/240,x=Math.cos(a),k=o.tight?smooth(o.b.to-L*.95,o.b.to-L*.25,nose-L):0,wide=mix(o.side,Math.min(o.side,13),k),at:Spot=[c+o.along*x,wide*Math.sin(a),way?mix(o.high,o.low,x**4):mix(mix(o.low,o.high,.5-.5*Math.cos(a*.37)),13.5,k)],aim:Spot=[Math.max(-L+12,Math.min(-9,way?c+o.along*x*.5:c)),0,2.2];
 return {at,aim,yaw:Math.atan2(aim[1]-at[1],aim[0]-at[0]),pitch:Math.atan2(aim[2]-at[2],Math.hypot(aim[1]-at[1],aim[0]-at[0]))};
}
/** `laps`: how often it goes round Anji Khad. */
export function orbitPose(o:Orbit,t:number,nose:number,laps=.5):Pose{
 const p=orbitPlace(o,t,nose,laps),a=orbitPlace(o,t-.4,nose,laps),b=orbitPlace(o,t+.4,nose,laps),turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
 return {along:p.at[0],side:p.at[1],y:p.at[2],yaw:p.yaw,pitch:p.pitch,roll:Math.max(-.3,Math.min(.3,turn/.8*.5)),aim:p.aim,held:1,above:1,orbit:1};
}
const near=(a:number,to:number)=>a+Math.atan2(Math.sin(to-a),Math.cos(to-a)),RAD=Math.PI/180;
export const FIGURES=['circle','front','ride','high','tail','chase','spiral','lap','coil'] as const;
export type Figure=typeof FIGURES[number];
const ABOVE=new Set<Figure>(['circle','high','chase','spiral','coil']);
/** How long each figure takes, in seconds. */
export const LASTS:Record<Figure,number>={circle:20,front:24,ride:RIDE_END,high:32,tail:30,chase:22,spiral:28,lap:LAP,coil:26};
type Spot=[number,number,number];
/** Where a figure is before anything in the way is taken into account; `aim` is the spot it looks at. */
export type Pose={along:number;side:number;y:number;yaw:number;pitch:number;roll:number;aim?:Spot;/** Share of `aim`, when two figures blend. */held:number;/** 1 for figures that pass over road and foot bridges, 0 for those that pass under. */above:number;/** 1 for the orbit over a bridge. */orbit:number};
function place(f:Figure,t:number):{at:Spot;aim?:Spot;yaw:number;pitch:number}{
 const u=Math.max(0,Math.min(LASTS[f],t)),x=u/LASTS[f],look=(at:Spot,aim:Spot)=>({at,aim,yaw:Math.atan2(aim[1]-at[1],aim[0]-at[0]),pitch:Math.atan2(aim[2]-at[2],Math.hypot(aim[1]-at[1],aim[0]-at[0]))});
 const ease=x-Math.sin(2*Math.PI*x)/(2*Math.PI)*.5; // gentle at both ends
 if(f==='ride'){const k=(c:number)=>smoothKey(RIDE,RIDE_END,u,c);return {at:[k(1),k(2),k(3)],yaw:k(4)*RAD,pitch:k(5)*RAD};}
 if(f==='lap')return {at:[key(u+26,1),key(u+26,2),key(u+26,3)],yaw:key(u+26,4)*RAD,pitch:key(u+26,5)*RAD};
 if(f==='circle'){const a=-2*Math.PI*ease;return look([-10+30*Math.cos(a),27*Math.sin(a),14.5-1.2*Math.cos(a)],[-9,0,2.2]);}
 if(f==='spiral'){const a=5*Math.PI*ease,r=mix(18,48,x);return look([-12+r*Math.cos(a),r*Math.sin(a),mix(13.5,60,x*x*(3-2*x))],[mix(-8,-34,x),0,2.2]);}
 if(f==='coil'){const a=8*Math.PI*x,c=mix(-L+6,-62,x);return look([c,14*Math.sin(a)*Math.min(1,x*8,(1-x)*8),16.6-3.4*Math.cos(a)],[c+46,0,2.6]);}
 const k=(c:number)=>smoothKey(AIMED[f],LASTS[f],u,c);return look([k(1),k(2),k(3)],[k(4),k(5),k(6)]);
}
/** A figure `t` seconds in, leaning into its turns. */
export function pose(f:Figure,t:number):Pose{
 const p=place(f,t),a=place(f,t-.4),b=place(f,t+.4),inside=f==='ride'?.3:1,turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw)),sway=(a.at[1]+b.at[1]-2*p.at[1])*Math.cos(p.yaw);
 return {along:p.at[0],side:p.at[1],y:p.at[2],yaw:p.yaw,pitch:p.pitch,roll:Math.max(-.34,Math.min(.34,(turn/.8*.55+sway*.5)*inside)),aim:p.aim,held:p.aim?1:0,above:ABOVE.has(f)?1:0,orbit:0};
}
/** One pose turning into another. */
function between(a:Pose,b:Pose,k:number):Pose{const m=(x:number,y:number)=>mix(x,y,k),held=m(a.held,b.held),p=a.aim??b.aim,q=b.aim??a.aim;return {along:m(a.along,b.along),side:m(a.side,b.side),y:m(a.y,b.y),yaw:mix(a.yaw,near(a.yaw,b.yaw),k),pitch:m(a.pitch,b.pitch),roll:m(a.roll,b.roll),aim:p&&q&&[m(p[0],q[0]),m(p[1],q[1]),m(p[2],q[2])],held,above:m(a.above,b.above),orbit:m(a.orbit,b.orbit)};}
/** Fits a pose to the line, with the engine's nose at `nose` metres: over stations, between the tracks in tunnels. `hold` is the least it stays between the tracks, so that it does not burst out of a tunnel; `cap` the most, as long as the tunnel is not too close; `lean` the side of the cables it is on, -1 or 1. `ride` is 1 while it belongs to the first coach. */
export function settle(b:Pose,nose:number,age:number,ride=0,calm=false,hold=0,cap=1,lean=0):Flight{
 let {along,side,y,yaw,pitch,roll}=b;const free=1-ride;
 if(calm)roll=0;else{const s=1-.8*ride;side+=.16*s*Math.sin(age*1.3);y+=.12*s*Math.sin(age*1.9);roll+=.018*Math.sin(age*1.1);}
 // `low`: under the wires, ahead of or behind the train. From there the way up is between the tracks.
 const low=(1-smooth(9,11,y))*smooth(-2.6,-1.7,side)*(1-smooth(3,4,side))*free;
 const lift=(w:number,to:number)=>{side=mix(side,SLOT,low*smooth(0,.35,w));y=mix(y,Math.max(y,to),smooth(.35*low,1,w));};
 // Platform roofs, station footbridges and buildings: stay above them.
 const station=(1-smooth(190,430,stationGap(nose+along)))*free,was=y;lift(station,16);y=Math.max(y,mix(y,overAt(nose+along),b.above));
 if(b.aim&&b.held>0){const [a,s,h]=b.aim,level=Math.atan2(h-y,Math.hypot(a-along,s-side))-Math.atan2(h-was,Math.hypot(a-along,s-side));pitch+=level*b.held;}pitch-=.24*station*Math.abs(Math.cos(yaw))*(1-b.held)*free;
 // Down in good time before a tunnel.
 const portal=tunnels.reduce((d,t)=>t.to>nose+along?Math.min(d,Math.max(0,t.from-nose-along)):d,Infinity);if(y>18)y=mix(Math.min(y,18+portal*.16),y,b.orbit);
 // Tunnels and overpasses: first up and over the wires, then across, then down between the tracks. Near the engine it falls back to show the train's side.
 const back=mix(mix(-38+(calm?0:24*Math.sin(age*.33)),along,smooth(-60,-200,along)),along,b.orbit),need=(o:number)=>Math.max(slotAt(nose+along,b.above,o,calm),slotAt(nose+back,b.above,o,calm)),out=calm?0:smooth(-25,-5,cablesAt(nose+along)),slot=Math.max(need(1),hold,Math.min(cap,need(smooth(0,.35,b.orbit))*(1-out)))*free,turn=smooth(.1,.6,slot),drop=smooth(.6,.97,slot);
 y=mix(y,Math.min(y,CROSS),smooth(0,.5,slot)); // down from a great height first
 along=mix(along,back,turn);side=mix(side,SLOT,smooth(.22,.6,slot));y=mix(mix(y,Math.max(y,OVER),smooth(0,.22,slot)*(1-low)),3.25,drop);yaw=mix(yaw,near(yaw,0),turn);pitch=mix(pitch,0,drop);roll*=1-.8*drop;
 if(!calm){const k=aside(nose+along,y,b.orbit)*(1-smooth(.2,.6,slot))*free,way=lean||Math.sign(side)||1;side=mix(side,way*Math.max(34,side*way),k);}
 // Wherever it had to go, it keeps looking at the train.
 if(b.aim&&!calm){const [a,z,h]=b.aim,w=b.held*(1-turn)*free*smooth(6,20,Math.hypot(a-along,z-side));yaw=mix(yaw,near(yaw,Math.atan2(z-side,a-along)),w);pitch=mix(pitch,Math.atan2(h-y,Math.hypot(a-along,z-side)),w*(1-station));}
 return {along,side,y,yaw,pitch,roll,slot,ride};
}
/** A single figure at one moment, for a look at it alone. */
export const fly=(f:Figure,t:number,nose:number,age=t)=>settle(pose(f,t),nose,age,f==='ride'?aboard(t):0);
const aboard=(t:number)=>Math.min(smooth(DOWN,DOWN+2.6,t),1-smooth(OUT,OUT+2.5,t));
const overhead=[...narrow,...stationMeters.flatMap(s=>footbridges(s.m).map(f=>({from:f.m-6,to:f.m+6})))].sort((a,b)=>a.from-b.from);
/** Nothing crosses the line between these two places. */
const openSky=(from:number,to:number)=>!overhead.some(n=>n.to>from&&n.from<to);
/** The programme after the first round, over and over. The ride is not in it: the drone goes inside once, and not again. */
const ROUND:Figure[]=['circle','front','high','tail','chase','spiral','lap','high','tail','coil'];
/** The fastest it moves sideways and up or down, in metres a second. */
const SWERVE=50;
/** The furthest it falls behind the last coach. The line is not drawn much further back. */
const FAR=85;
/** Flies the programme. `line` is the stretch of track it may use. */
export function createPilot(line:[number,number]=[-Infinity,Infinity]){
 type Leg={f:Figure;t:number;/** Set while it circles over a bridge. */o?:Orbit;laps?:number;/** Seconds since it began, and how many it takes to take over. */mixed:number;over:number};
 let now:Leg={f:'circle',t:0,mixed:1,over:1},next=1,flown=0,been=false,age=0,last=NaN,speed=0,held=0,slot=0,behind=0,stuck=0,lean=0,was:Flight|undefined;const legs=[now];
 /** Whether there is room for a figure, from here to where the train will be when it is over. */
 const fits=(f:Figure,nose:number)=>{const ahead=nose+speed*LASTS[f]+400,tail=nose-L;if((f==='high'||f==='tail'||f==='chase'||f==='coil')&&tail-70<line[0])return false;
  if(f==='ride')return nose-120>line[0]&&stationGap(nose-60)>60+speed*DOWN&&openSky(nose-130,nose+speed*(DOWN+2)+340)&&!orbits.some(({b})=>b.to>nose-120&&b.from<nose+speed*RIDE_END+500);
  if(f==='high'||f==='spiral')return !tunnels.some(n=>n.to>tail-60&&n.from<ahead);
  // The low figures are not broken off: none starts shortly before a bridge.
  return ABOVE.has(f)||!orbits.some(({b})=>b.to>nose&&b.from<ahead);};
 const at=(s:Leg,nose:number)=>s.o?orbitPose(s.o,s.t,nose,s.laps):pose(s.f,s.t),above=()=>!!now.o||ABOVE.has(now.f);
 /** Where it is on its way: each leg takes over from the ones before, also while those still blend. */
 const where=(nose:number)=>legs.slice(1).reduce((p,l)=>between(p,at(l,nose),smooth(0,1,l.mixed/l.over)),at(legs[0],nose));
 const begin=(f:Figure,t:number,o:Orbit|undefined,nose:number,cut:boolean)=>{const a=where(nose);now={f,t,o,laps:o&&.5+Math.floor(Math.max(0,Math.min(3,(o.b.to-o.b.from+L*PASSED+200)/Math.max(8,speed)/o.lap-.35))),mixed:0,over:1};const b=at(now,nose);now.over=Math.max(2.5,Math.min(o?8:14,Math.hypot(a.along-b.along,a.side-b.side,a.y-b.y)/(o?40:28)));if(cut)legs.length=0;legs.push(now);};
 /** The bridge the train is on or about to reach, until 80% of the train has passed it. A well-known one comes before any other. */
 const due=(nose:number)=>{const all=orbits.filter(({b})=>nose+Math.max(260,speed*2.8)>b.from&&nose-L*PASSED<b.to);return all.find(o=>o.b.known&&nose>o.b.from-260)??all.find(o=>o===now.o)??all.find(({b})=>nose<b.to+L*.4);};
 const follow=(nose:number,doors:boolean,cut:boolean)=>{let f:Figure='lap';
  // Going from above the bridges to below them, or back, needs a stretch without any.
  const change=openSky(nose-L-120,nose+speed*10+400),can=(q:Figure)=>(!!now.o||q!==now.f)&&(change||ABOVE.has(q)===above())&&fits(q,nose);f=above()&&!change?'circle':'lap';
  if(now.o&&nose-L-70>line[0]){ // after a bridge it goes on with the train, over the roofs, from where it is
   const from=where(nose).along;let t=0;while(t<8&&pose('chase',t).along<from)t+=.25;flown++;held=0;begin('chase',t,undefined,nose,cut);return;}
  if(doors&&!been&&flown>=1&&can('ride')){f='ride';been=true;}else for(let k=0;k<ROUND.length;k++){const q=ROUND[(next+k)%ROUND.length];if(can(q)){f=q;next=(next+k+1)%ROUND.length;break;}}
  flown++;held=0;begin(f,0,undefined,nose,cut);};
 return {/** What it is doing. */figure:()=>now.f,/** The bridge it is circling over. */over:()=>now.o?.b,/** Seconds passed, the nose of the engine in metres, and whether the coach can be entered. */step(dt:number,nose:number,doors:boolean,calm=false):Flight{
  const moved=Math.abs(nose-last),jump=!(moved<400);last=nose;age+=dt;if(dt>0&&!jump)speed+=(Math.min(600,moved/dt)-speed)*Math.min(1,dt*2);
  if(calm)return settle({...pose('lap',LAP-26+4.5),roll:0},nose,0,0,true);
  const bridge=due(nose),seek=jump&&age>dt,turn=!!bridge&&bridge!==now.o&&(seek||!!now.o||now.f!=='ride');
  // Over every bridge it circles the train until the last coach is across. From low down it first climbs out the way its figure does, only faster.
  const waiting=turn&&!seek&&(legs.some(l=>at(l,nose).y<OVER)||!above()&&!openSky(nose-L-120,nose+speed*4+150)),before=now.t;
  for(const l of legs){l.mixed+=dt;l.t+=dt*(l!==now?1:(legs.length>1&&!l.o?smooth(.5,1,l.mixed/l.over):1)*(waiting?2.5:1));}
  if(turn&&!waiting)begin(now.f,now.o?now.t:0,bridge,nose,seek);
  if(!now.o&&now.f==='ride'&&before<=OUT&&now.t>OUT&&(held+=dt)<25&&!openSky(nose-130,nose+speed*12+60))now.t=OUT; // stay between the tracks until the sky is clear
  const outside=now.f!=='ride'||now.t<DOWN||now.t>OUT;
  if(now.o?!bridge:now.t>=LASTS[now.f]||seek&&outside&&(now.f==='ride'||!fits(now.f,nose)))follow(nose,doors,jump);
  const done=legs.findLastIndex(l=>l.mixed>=l.over);if(done>0)legs.splice(0,done);
  const p=where(nose),inside=now.f==='ride'&&!now.o,ride=inside&&legs.length<2?aboard(now.t):0,fresh=jump||inside,ease=dt/(1.8+(Math.abs(p.side)+Math.abs(p.y-OVER))/20*Math.max(p.orbit,smooth(-130,-250,p.along-behind))),leaving=!now.o||nose+speed*Math.max(1,speed/75)>now.o.b.to+L*PASSED,m=nose+(was?.along??0),ahead=was&&cablesAt(m)<12&&(leaving||behind>stuck)?Math.max(slotAt(m+60,1,1),leaving?slotAt(m+60+speed*1.3,1,1):0):0,hold=fresh?0:Math.max(0,slot-ease,Math.min(ahead,slot+ease)),cap=fresh?1:slot+ease;
  // Leaving a bridge with a tunnel ahead, or kept waiting before one, it comes down in good time.
  // It hangs back before a tunnel until it has come down between the tracks, and wherever it would have to swerve, and then catches up with the train.
  const first=fresh?0:Math.max(0,Math.min(Math.max(0,p.along+L+FAR),behind-Math.min(70,behind*.5)*dt)),more=(speed*1.3+120)*dt/12;let f!:Flight,wait=first,least=Infinity;
  for(let k=0;k<13&&(!k||p.along-first-k*more>-L-FAR);k++){const q=settle({...p,along:p.along-first-k*more},nose,age,ride,false,hold,cap,lean),swerve=fresh||!was||!(dt>0)?0:Math.max(0,Math.hypot(q.side-was.side,q.y-was.y)/dt-SWERVE)+Math.max(0,q.slot-cap)*500+(Math.abs(q.side-SLOT)<20&&cablesAt(nose+q.along)>q.y?200:0);
   if(swerve<least-.01){least=swerve;f=q;wait=first+k*more;}if(!least)break;}
  was=f;  stuck=behind;behind=wait;slot=f.slot;if(!lean||fresh||aside(nose+f.along,f.y,p.orbit)===0)lean=Math.sign(f.side)||1;return f;
 }};
}
