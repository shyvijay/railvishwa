import {train} from '../railway/active';
import {STATION_HALF} from './corridor';
import {random,smooth} from './noise';
import {between} from './platformshot';
import type {Person} from './crowd';
// What people do beside a train that has stopped: passengers get down and walk off, others board, hawkers go from window to window,
// a porter carries a case, a railwayman shows the green flag and people wave goodbye. Pure numbers of the time since it stopped, so every
// replay and every film shows the same, and tests can check it.
/** The train's own platform lies to its left. Its edge, and how far its inside is from there. */
const EDGE=-1.72;
const PITCH=23.6,DOOR=train.rake==='vande'?9.9:9.72,WALK=1.25,GAP=.95,STEP=.33,LANE=EDGE-2.3;
/** How far from the middle of the first coach the doors are busy. */
const BUSY=95;
/** Hawkers serve the windows this far either side of the middle of a coach. */
const WINDOWS=4.2;
export type Prop='case'|'load'|'tea'|'basket'|'flag';
export type Actor={m:number;side:number;/** Above the platform. */up:number;yaw:number;/** Steps: where in the stride, and how far it goes, 0 when standing. */phase:number;swing:number;figure:number;size:number;seed:number;/** Swing of the left and right arm, when they do something of their own: 0 hangs, a half turn points up. */arms?:[number,number];prop?:Prop;uniform?:'porter'|'guard'};
export type Cast={doors:number[];boarders:{p:Person;door:number;place:number}[];/** People of the crowd who take no part. */rest:Person[];m:number;/** Where the guard stands, clear of benches and posts. */guard:number};
const coaches=train.coaches-(train.rake==='vande'?2:0);
/** Gives the people near the doors of a train standing at `m` their parts. */
export function cast(people:Person[],m:number,place:{m:number;back:number}):Cast{
 const doors=Array.from({length:coaches},(_,k)=>[DOOR,-DOOR].map(d=>m-k*PITCH+d)).flat().filter(d=>Math.abs(d-m)<BUSY&&d>place.m-place.back+5&&d<place.m+STATION_HALF-5);
 const taken=new Map<number,number>(),boarders:Cast['boarders']=[],rest:Person[]=[];
 for(const p of people){
  if(p.bench||p.outside||p.side>EDGE-.8||p.side<EDGE-2.1||Math.abs(p.m-m)>BUSY){rest.push(p);continue;}
  const door=doors.reduce((a,b)=>Math.abs(b-p.m)<Math.abs(a-p.m)?b:a,1e9),n=taken.get(door)??0;
  if(Math.abs(door-p.m)<7&&n<4){taken.set(door,n+1);boarders.push({p,door,place:n});}
  // The strip along the windows belongs to the hawkers.
  else if(Math.abs((((p.m-m)%PITCH)+PITCH*1.5)%PITCH-PITCH/2)>WINDOWS+.8)rest.push(p);
 }
 return {doors,boarders,rest,m,guard:between(m+9,place.m)};
}
/** Along a line of points at walking pace: where after `s` metres, and which way. */
function along(line:[number,number][],s:number){let k=0;for(;k<line.length-2;k++){const l=Math.hypot(line[k+1][0]-line[k][0],line[k+1][1]-line[k][1]);if(s<=l)break;s-=l;}
 const [a,b]=[line[k],line[k+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=Math.min(1,s/l);return {m:a[0]+(b[0]-a[0])*u,side:a[1]+(b[1]-a[1])*u,yaw:Math.atan2(b[1]-a[1],b[0]-a[0]),done:k===line.length-2&&s>=l};}
const turn=(a:number,b:number,k:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const length=(l:[number,number][])=>l.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-l[i][0],p[1]-l[i][1]),0);
/** The step between the platform and the coach floor. */
const rise=(side:number)=>STEP*smooth(EDGE-.5,EDGE+.12,side);
/** How many leave and how many board at one door, and the time between two, so that all is done before the train goes. */
export function share(stay:number,waiting:number,want:number,kind:'start'|'stop'|'end'){const r=counts(stay,waiting,want,kind);return {...r,gap:kind==='stop'?Math.max(GAP,Math.min(2.4,(stay-3.4)/(r.off+r.on+1))):1.25};}
function counts(stay:number,waiting:number,want:number,kind:'start'|'stop'|'end'){const room=Math.max(0,Math.floor((stay-3.4)/GAP));if(kind==='start')return {off:0,on:waiting};if(kind==='end')return {off:want+2,on:0};const off=Math.min(want,Math.ceil(room*.5));return {off,on:Math.min(waiting,room-off)};}
/** Everyone who has a part, `t` seconds after the train stopped, for a stay of `stay` seconds. */
export function act(c:Cast,t:number,stay:number,kind:'start'|'stop'|'end'):Actor[]{
 const out:Actor[]=[],left=t-stay;
 c.doors.forEach((door,n)=>{
  const r=random(Math.round(door),5,77),want=Math.min(9,3+Math.floor(r()*3+Math.max(0,stay-12)/9)),mine=c.boarders.filter(b=>b.door===door),{off,on,gap}=share(stay,mine.length,want,kind);
  for(let j=0;j<off;j++){ // getting down, and away along the platform
   const way=r()<.55||door>c.m-75?-1:1,bend=.7+r()*.9,lane=LANE+(r()-.5)*.3,seed=Math.floor(r()*1e6),kindOf=Math.floor(r()*5),carries=r()<.5,s=(t-.9-j*gap)*WALK;if(s<=0)continue;
   const q=along([[door,EDGE+.55],[door,EDGE-.75],[door+way*bend,lane],[door+way*120,lane]],s);if(q.done)continue;
   out.push({m:q.m,side:q.side,up:rise(q.side),yaw:q.yaw,phase:s*Math.PI/.65,swing:1,figure:[0,2,1,3,0][kindOf],size:.94+(seed%9)*.012,seed,...(carries?{prop:'case' as const}:{})});
  }
  for(const {p,place} of mine){ // to the side of the door, in when it is clear
   const spot:[number,number]=[door+(place%2?-1:1)*(.98+.62*Math.floor(place/2)),EDGE-.72],go=kind==='start'?-50+place*9+(p.seed%7):-3.2+place*.4,walk:[number,number][]=[[p.m,p.side],spot],far=length(walk)/WALK,enter=Math.max(go+far+.2,kind==='start'?Math.min(stay-4,go+far+6+place*3):.9+(off+place)*gap),boards=place<on&&enter+2.2<stay&&kind!=='end';
   const base={figure:p.figure,size:p.size,seed:p.seed},idle=Math.PI/2;
   if(!boards||t<go){if(kind==='start'&&left>0&&boards)continue;out.push({...base,m:p.m,side:p.side,up:0,yaw:p.turn,phase:0,swing:0});continue;}
   if(t<enter){const s=(t-go)*WALK,q=along(walk,s),k=smooth(go+far-.3,go+far+.3,t);out.push({...base,m:q.m,side:q.side,up:0,yaw:turn(q.yaw,idle,k),phase:s*Math.PI/.65,swing:1-k});continue;}
   const s=(t-enter)*1.1,q=along([spot,[door,EDGE-.35],[door,EDGE+.55]],s);if(!q.done)out.push({...base,m:q.m,side:q.side,up:rise(q.side),yaw:turn(idle,q.yaw,smooth(0,.3,t-enter)),phase:s*Math.PI/.65,swing:1});
  }
 });
 // Hawkers wait a step back while the train moves, then work along the windows.
 const shelf=(m:number)=>c.doors.length>0&&m>c.doors.reduce((a,b)=>Math.min(a,b))-5,calm=smooth(.2,1.6,t)*(1-smooth(-1.6,-.2,left));
 for(let k=0;k<Math.min(3,coaches);k++){const mid=c.m-k*PITCH;if(!shelf(mid-WINDOWS))continue;
  const each=4.2,STOPS=4,u=Math.max(0,Math.min(t,stay))/each+k*1.7,i=Math.floor(u),f=u-i,ping=(n:number)=>{const q=n%(2*STOPS);return q>STOPS?2*STOPS-q:q;},a=ping(i),b=ping(i+1),move=smooth(.62,1,f),z=(a+(b-a)*move)/STOPS*2-1,going=f>.62&&t>0&&left<0,face=going?(b>a?0:Math.PI):Math.PI/2,edge=going?Math.min(smooth(.62,.72,f),1-smooth(.92,1,f)):0;
  out.push({m:mid+z*WINDOWS,side:EDGE-1.25+.62*calm,up:0,yaw:turn(Math.PI/2,face,edge),phase:z*WINDOWS*Math.PI/.65,swing:going?edge:0,figure:0,size:1,seed:[7013,40291,88127][k],arms:k===1?[2.75,1.35]:[.9,1.35+.1*Math.sin(t*2.3)],prop:k===1?'basket':'tea'});}
 // A porter with a case on his head.
 {const s=Math.max(0,t-1)*1.3,m=c.m+7-s;if(m>c.m-85&&kind!=='start')out.push({m,side:LANE-.15,up:0,yaw:s?Math.PI:Math.PI/2,phase:s*Math.PI/.65,swing:s?1:0,figure:0,size:1,seed:5147,arms:[2.8,s?-.35*Math.sin(s*Math.PI/.65):0],prop:'load',uniform:'porter'});}
 // The green flag is shown before the train goes and until it is on its way.
 if(kind!=='end'){const up=smooth(-4.2,-3.4,left)*(1-smooth(12,13,left));out.push({m:c.guard,side:EDGE-3.2,up:0,yaw:Math.PI/2-.9,phase:0,swing:0,figure:0,size:1.02,seed:9,arms:[0,.15+up*(1.9+.35*Math.sin(t*5))],prop:'flag',uniform:'guard'});
  // Friends and families wave until the train has gone.
  for(const [z,seed] of [[-6.3,30211],[-17,61108],[-41,77345]] as const){if(!shelf(c.m+z))continue;const w=smooth(-3.6+seed%3*.5,-2.8+seed%3*.5,left)*(1-smooth(14,15,left));out.push({m:c.m+z,side:EDGE-1.5,up:0,yaw:Math.PI/2-.25*w,phase:0,swing:0,figure:0,size:.97,seed,arms:[0,w*(2.55+.32*Math.sin(t*6.5+seed))]});}}
 return out;
}
