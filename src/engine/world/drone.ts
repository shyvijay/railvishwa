import {tunnels,bridges,focusOf,surfaceOf,type Span} from '../railway/structures';
import {chosen,TAIL} from '../railway/active';
import {flyovers,footovers} from './overpasses';
import {stationGap,stationMeters} from './stations';
import {footbridges} from './stationplan';
import {lastTrack} from './corridor';
import {smooth,mix} from './noise';
// The FPV view: a small drone that flies one figure after another round the whole train, from the engine to the last coach. Places are
// metres from the engine's nose, in the train's own frame. Every figure starts and ends above the wires, so that any can follow any.
export type Flight={along:number;side:number;y:number;/** Radians: 0 looks the way the train goes, a quarter turn looks right. */yaw:number;pitch:number;roll:number;/** 1 where it has dropped between the tracks to pass through a tunnel or under a bridge. */slot:number;/** 1 while it belongs to the first coach: beside its doors, and inside. */ride:number;/** 1 where it has gone below a bridge. */under:number};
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
type Narrow={from:number;to:number;/** A deck over the line, which can also be passed from high above. */over?:boolean};
/** Places with no room beside or above the train: tunnels, road and foot bridges over the line, the Pamban lift span, the cables at Anji Khad. */
const narrow:Narrow[]=[...tunnels.map(({from,to})=>({from,to})),...[...flyovers,...footovers].map(m=>({from:m-12,to:m+12,over:true})),...bridges.flatMap(b=>b.known==='pamban'?[{from:focusOf(b)-60,to:focusOf(b)+60}]:b.known==='anji'?[{from:b.from,to:b.to}]:[])].sort((a,b)=>a.from-b.from);
// One close to a tunnel or a long bridge counts with it: the drone must be down by then.
for(let more=true;more;){more=false;for(const n of narrow)if(n.over&&[...narrow.filter(q=>!q.over),...bridges.filter(b=>b.to-b.from>=120)].some(q=>n.to>q.from-700&&n.from<q.to+500)){n.over=false;more=true;}}
/** `high`: from above, where only tunnels, towers and cables are in the way. */
export const narrowAt=(m:number,high=false)=>narrow.some(n=>!(high&&n.over)&&m>n.from&&m<n.to);
/** Height that clears the lamp posts of a flyover. */
const CROSS=18.6;
/** 0 to 1: how far it has climbed to pass over an overpass. */
const overAt=(m:number)=>narrow.reduce((v,n)=>!n.over||m<n.from-300||m>n.to+300?v:Math.max(v,Math.min(smooth(n.from-300,n.from-30,m),1-smooth(n.to+30,n.to+300,m))),0);
/** 0 to 1: how far the drone has moved into the gap between the tracks at `m`. Fully there 30 m before the opening. */
export const slotAt=(m:number,high=0)=>narrow.reduce((v,n)=>m<n.from-330||m>n.to+190?v:Math.max(v,(n.over?1-high:1)*Math.min(smooth(n.from-330,n.from-30,m),1-smooth(n.to+20,n.to+190,m))),0);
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
const near=(a:number,to:number)=>a+Math.atan2(Math.sin(to-a),Math.cos(to-a)),RAD=Math.PI/180;
export const FIGURES=['circle','front','ride','high','tail','chase','spiral','lap','coil'] as const;
export type Figure=typeof FIGURES[number];
const ABOVE=new Set<Figure>(['circle','high','chase','spiral','coil']);
/** How long each figure takes, in seconds. */
export const LASTS:Record<Figure,number>={circle:20,front:24,ride:RIDE_END,high:32,tail:30,chase:22,spiral:28,lap:LAP,coil:26};
type Spot=[number,number,number];
/** Where a figure is before anything in the way is taken into account; `aim` is the spot it looks at. */
export type Pose={along:number;side:number;y:number;yaw:number;pitch:number;roll:number;aim?:Spot;/** Share of `aim`, when two figures blend. */held:number;/** 1 for figures that pass over road and foot bridges, 0 for those that pass under. */above:number};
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
 return {along:p.at[0],side:p.at[1],y:p.at[2],yaw:p.yaw,pitch:p.pitch,roll:Math.max(-.34,Math.min(.34,(turn/.8*.55+sway*.5)*inside)),aim:p.aim,held:p.aim?1:0,above:ABOVE.has(f)?1:0};
}
/** One pose turning into another. */
function between(a:Pose,b:Pose,k:number):Pose{const m=(x:number,y:number)=>mix(x,y,k),held=m(a.held,b.held),p=a.aim??b.aim,q=b.aim??a.aim;return {along:m(a.along,b.along),side:m(a.side,b.side),y:m(a.y,b.y),yaw:mix(a.yaw,near(a.yaw,b.yaw),k),pitch:m(a.pitch,b.pitch),roll:m(a.roll,b.roll),aim:p&&q&&[m(p[0],q[0]),m(p[1],q[1]),m(p[2],q[2])],held,above:m(a.above,b.above)};}
/** Fits a pose to the line, with the engine's nose at `nose` metres: over stations, between the tracks in tunnels, below long bridges. `ride` is 1 while it belongs to the first coach. */
export function settle(b:Pose,nose:number,age:number,ride=0,calm=false):Flight{
 let {along,side,y,yaw,pitch,roll}=b;const free=1-ride;
 if(calm)roll=0;else{const s=1-.8*ride;side+=.16*s*Math.sin(age*1.3);y+=.12*s*Math.sin(age*1.9);roll+=.018*Math.sin(age*1.1);}
 // `low`: under the wires, ahead of or behind the train. From there the way up is between the tracks.
 const low=(1-smooth(9,11,y))*smooth(-2.6,-1.7,side)*(1-smooth(3,4,side))*free;
 const lift=(w:number,to:number)=>{side=mix(side,SLOT,low*smooth(0,.35,w));y=mix(y,Math.max(y,to),smooth(.35*low,1,w));};
 // Platform roofs, station footbridges and buildings: stay above them.
 const station=(1-smooth(190,430,stationGap(nose+along)))*free,was=y;lift(station,16);const cross=b.above*overAt(nose+along);y=mix(y,Math.max(y,CROSS),cross);
 if(b.aim&&b.held>0){const [a,s,h]=b.aim,level=Math.atan2(h-y,Math.hypot(a-along,s-side))-Math.atan2(h-was,Math.hypot(a-along,s-side));pitch+=level*b.held;}pitch-=.24*station*Math.abs(Math.cos(yaw))*(1-b.held)*free;
 // Tunnels and overpasses: first up and over the wires, then across, then down between the tracks. Near the engine it falls back to show the train's side.
 const back=mix(-38+(calm?0:24*Math.sin(age*.33)),along,smooth(-70,-130,along)),slot=Math.max(slotAt(nose+along,b.above),slotAt(nose+back,b.above))*free,turn=smooth(.1,.6,slot),drop=smooth(.6,.97,slot);
 along=mix(along,back,turn);side=mix(side,SLOT,smooth(.22,.6,slot));y=mix(mix(y,Math.max(y,OVER),smooth(0,.22,slot)*(1-low)),3.25,drop);yaw=mix(yaw,near(yaw,0),turn);pitch=mix(pitch,0,drop);roll*=1-.8*drop;
 // Long bridges: the same way over the wires, then down beside the piers, next to the part of the train it was flying by.
 const by=-Math.min(L-40,Math.max(0,-90-b.along)),n=nose+by;let under=0;const span=calm?undefined:below.find(b=>n>b.from-LEAD-60&&n<b.to+LEAD+60);
 if(span){const q=belowPose(span,n,age);under=Math.max(0,Math.min(dip(span,nose+along),dip(span,n+q.along)))*(1-slot)*free;const go=smooth(.1,.75,under),fall=smooth(.6,1,under);
  lift(smooth(0,.22,under),OVER);along=mix(along,by+q.along,go);side=mix(side,q.side,smooth(.22,.6,under));y=mix(y,q.y,fall);yaw=mix(yaw,near(yaw,q.yaw),go);pitch=mix(pitch,Math.atan2(2.4-y,Math.hypot(by-17-along,side)),go);roll*=1-go;}
 return {along,side,y,yaw,pitch,roll,slot,ride,under};
}
/** A single figure at one moment, for a look at it alone. */
export const fly=(f:Figure,t:number,nose:number,age=t)=>settle(pose(f,t),nose,age,f==='ride'?aboard(t):0);
const aboard=(t:number)=>Math.min(smooth(DOWN,DOWN+2.6,t),1-smooth(OUT,OUT+2.5,t));
const overhead=[...narrow,...stationMeters.flatMap(s=>footbridges(s.m).map(f=>({from:f.m-6,to:f.m+6})))].sort((a,b)=>a.from-b.from);
/** Nothing crosses the line between these two places. */
const openSky=(from:number,to:number)=>!overhead.some(n=>n.to>from&&n.from<to);
/** The programme after the first round, over and over. The ride is not in it: the drone goes inside once, and not again. */
const ROUND:Figure[]=['circle','front','high','tail','chase','spiral','lap','high','tail','coil'];
/** Flies the programme. `line` is the stretch of track it may use. */
export function createPilot(line:[number,number]=[-Infinity,Infinity]){
 let now:{f:Figure;t:number}={f:'circle',t:0},old:typeof now|undefined,mixed=0,over=1,next=1,flown=0,been=false,age=0,last=NaN,speed=0,held=0;
 /** Whether there is room for a figure, from here to where the train will be when it is over. */
 const fits=(f:Figure,nose:number)=>{const ahead=nose+speed*LASTS[f]+400,tail=nose-L;if((f==='high'||f==='tail'||f==='chase'||f==='coil')&&tail-70<line[0])return false;
  if(f==='ride')return nose-120>line[0]&&stationGap(nose-60)>60+speed*DOWN&&openSky(nose-130,nose+speed*(DOWN+2)+340)&&!below.some(b=>b.to+LEAD>nose-120&&b.from-LEAD<nose+speed*34+500);
  if(f==='high'||f==='spiral')return !tunnels.some(n=>n.to>tail-60&&n.from<ahead)&&!below.some(b=>b.to+LEAD>tail-60&&b.from-LEAD<ahead);return true;};
 const follow=(nose:number,doors:boolean)=>{old=now;let f:Figure='lap';
  // Going from above the bridges to below them, or back, needs a stretch without any.
  const change=openSky(nose-L-120,nose+speed*10+400),can=(q:Figure)=>q!==now.f&&(change||ABOVE.has(q)===ABOVE.has(now.f))&&fits(q,nose);f=ABOVE.has(now.f)&&!change?'circle':'lap';
  if(doors&&!been&&flown>=1&&can('ride')){f='ride';been=true;}else for(let k=0;k<ROUND.length;k++){const q=ROUND[(next+k)%ROUND.length];if(can(q)){f=q;next=(next+k+1)%ROUND.length;break;}}
  now={f,t:0};flown++;held=0;const a=pose(old.f,old.t),b=pose(f,0);mixed=0;over=Math.max(2.5,Math.min(8,Math.hypot(a.along-b.along,a.side-b.side,a.y-b.y)/40));};
 return {/** What it is doing. */figure:()=>now.f,/** Seconds passed, the nose of the engine in metres, and whether the coach can be entered. */step(dt:number,nose:number,doors:boolean,calm=false):Flight{
  const moved=Math.abs(nose-last),jump=!(moved<400);last=nose;age+=dt;if(dt>0&&!jump)speed+=(Math.min(600,moved/dt)-speed)*Math.min(1,dt*2);
  if(calm)return settle({...pose('lap',LAP-26+4.5),roll:0},nose,0,0,true);
  const before=now.t;mixed+=dt;now.t+=dt*(old?smooth(.5,1,mixed/over):1);if(old)old.t+=dt;
  if(now.f==='ride'&&before<=OUT&&now.t>OUT&&(held+=dt)<25&&!openSky(nose-130,nose+speed*12+60))now.t=OUT; // stay between the tracks until the sky is clear
  const outside=now.f!=='ride'||now.t<DOWN||now.t>OUT;
  if(now.t>=LASTS[now.f]||jump&&age>dt&&outside&&(now.f==='ride'||!fits(now.f,nose))){follow(nose,doors);if(jump)old=undefined;}
  if(mixed>=over)old=undefined;
  const p=pose(now.f,now.t);return settle(old?between(pose(old.f,old.t),p,smooth(0,1,mixed/over)):p,nose,age,now.f==='ride'&&!old?aboard(now.t):0);
 }};
}
