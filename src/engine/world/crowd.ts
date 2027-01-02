import {STATION_HALF,SECOND_TRACK,extraPairs,pairOffset,lastTrack} from './corridor';
import {random} from './noise';
import {yards,waitingAt,PATHS,YARD_FLOOR} from './yard';
import {furnish,isStall,decks,footbridges,BRIDGE_DECK} from './stationplan';
import {footovers,footoverStairs} from './overpasses';
// Where people stand, sit and walk at a station. Pure numbers, so tests can check them.
/** A platform edge: its sideways position, and which way the platform lies from it. */
export type Edge={side:number;into:1|-1;island:boolean;lane:number};
export type Person={m:number;side:number;turn:number;figure:number;size:number;seed:number;bench:boolean;/** In the yard outside, where the ground is lower than the platforms. */outside?:boolean};
export type Walker={side:number;into:1|-1;start:number;speed:number;size:number;seed:number;outside?:boolean};
/** Someone crossing a footbridge: `m` is where it stands, `from` and `to` its outer stairs. */
export type Crosser={m:number;from:number;to:number;z:number;start:number;speed:number;size:number;seed:number};
export const FIGURES=['personman','personstudent','personsaree','personkurta','personsitting','personsittingwoman'] as const;
const BUSY:Record<string,number>={Dadar:1.9,'Mumbai CSMT':1.75,Kalyan:1.7,Thane:1.7,Pune:1.6};
/** The benches stand under the shelter, one every nine metres. */
export const benches=(m0:number)=>{const out:number[]=[],half=STATION_HALF*.55;for(let m=m0-half+3;m<m0+half;m+=9)out.push(m+2.5);return out;};
export function platformEdges(m0:number):Edge[]{
 const L=-1.72,R=lastTrack(m0)+1.72,out:Edge[]=[{side:L,into:-1,island:false,lane:4.4}];
 extraPairs(m0-STATION_HALF,m0+STATION_HALF).forEach((k,i,all)=>{out.push({side:(i?pairOffset(all[i-1],m0):0)+SECOND_TRACK+1.72,into:1,island:true,lane:2.9},{side:pairOffset(k,m0)-1.72,into:-1,island:true,lane:2.9});});
 out.push({side:R,into:1,island:false,lane:4.4});return out;
}
function hash(s:string){let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return Math.abs(h);}
/** People on a footbridge, in two files that keep left. */
export function crossersOn(m:number,from:number,to:number,count:number,seed:number):Crosser[]{const r=random(seed,Math.round(m),23);return [0,1].flatMap(f=>{const pace=1+r()*.25,phase=r()*100;return Array.from({length:Math.ceil(count/2)},(_,k,n=Math.ceil(count/2))=>{const back=f===1;return {m,from:back?to:from,to:back?from:to,z:back?-.62:.62,start:phase+(k+r()*.6)*Math.abs(to-from)/n,speed:pace,size:.95+r()*.09,seed:Math.floor(r()*1e6)};});});}
export const crossAt=(c:Crosser,seconds:number)=>{const l=Math.abs(c.to-c.from),d=(c.start+seconds*c.speed)%l,dir=Math.sign(c.to-c.from);return {m:c.m+c.z,side:c.from+dir*d,yaw:dir*Math.PI/2,phase:d*Math.PI/.65,up:BRIDGE_DECK};};
export type Gathering={name:string;m:number};
/** Public footbridges away from the stations have people too. */
export const onFoot:Gathering[]=footovers.map(m=>({name:'footbridge '+m,m}));
export const crowdOver=(m:number,low:boolean)=>{const [a,b]=footoverStairs(m);return {people:[] as Person[],walkers:[] as Walker[],crossers:crossersOn(m,a,b,low?4:9,Math.round(m))};};
export function crowdAt(name:string,m0:number,low:boolean){
 const rnd=random(hash(name),0,21),yard=yards.find(y=>y.m===m0),busy=BUSY[name]??(yard?.85+.5*yard.size:.8),people:Person[]=[],walkers:Walker[]=[],edges=platformEdges(m0);
 edges.forEach((e,i)=>{
  const count=Math.round((low?13:22)*busy*(i<2?1.5:1)),mine:Person[]=[],facing=e.into>0?-Math.PI/2:Math.PI/2;
  for(let tries=0;mine.length<count&&tries<count*12;){tries++;
   // Small groups stand together, mostly under the shelter.
   const spread=rnd()<.72?STATION_HALF*.55:STATION_HALF-14,m=m0+(rnd()*2-1)*spread,group=1+Math.floor(rnd()*rnd()*3.6);
   for(let g=0;g<group;g++){const p:Person={m:m+(rnd()-.5)*1.9,side:e.side+e.into*(.95+rnd()*1.05),turn:0,figure:Math.floor(rnd()*4),size:.93+rnd()*.12,seed:Math.floor(rnd()*1e6),bench:false};
    p.turn=group>1&&rnd()<.6?Math.atan2(e.into*(1.45-(p.side-e.side)*e.into)||.1,m-p.m||.1):facing+(rnd()-.5)*1.5;
    if(mine.length<count&&!mine.some(q=>Math.hypot(q.m-p.m,q.side-p.side)<.62))mine.push(p);}
  }
  people.push(...mine);
  // Each shelter has one row of benches. On an island it sits nearer the first edge.
  if(!e.island||e.into>0){const width=e.island?(edges[i+1].side-e.side):0,at=e.island?width/2-.8:2.9,face=e.side<0?Math.PI/2:-Math.PI/2;
   for(const b of benches(m0))for(const d of [-.55,.12,.66])if(rnd()<.30*busy)people.push({m:b+d,side:e.side+e.into*at-Math.sin(face)*.10,turn:face,figure:rnd()<.55?4:5,size:1,seed:Math.floor(rnd()*1e6),bench:true});}
  const pace=1+rnd()*.3,many=Math.round((low?2:4)*Math.max(1,busy)),phase=rnd()*400;for(let k=0;k<many;k++)walkers.push({side:e.side+e.into*e.lane,into:e.into,start:phase+(k+rnd()*.6)*400/many,speed:pace,size:.96+rnd()*.08,seed:Math.floor(rnd()*1e6)});
 });
 // Someone minds each stall. On the side platforms, where there is room, customers stand at the counter.
 const sell=random(hash(name),1,22),island=decks(m0).filter(d=>d.island).map(d=>d.back);
 for(const f of furnish(m0))if(isStall(f.kind)){const front=-Math.sin(f.turn),turn=f.turn+Math.PI;people.push({m:f.m+(sell()-.5)*.9,side:f.side-front*.12,turn,figure:sell()<.7?0:3,size:1,seed:Math.floor(sell()*1e6),bench:false});
  if(!island.includes(f.side))for(const d of [-.75,.45])if(sell()<.55*busy)people.push({m:f.m+d+sell()*.3,side:f.side+front*1.13,turn:turn+Math.PI+(sell()-.5)*.5,figure:Math.floor(sell()*4),size:.95+sell()*.1,seed:Math.floor(sell()*1e6),bench:false});}
 if(yard){for(const p of waitingAt(yard,low))people.push({...p,size:.93+(p.seed%12)*.01,bench:false,outside:true});
  // Others come and go along both footpaths and the far side of the road.
  for(const e of [-1,1])for(const d of PATHS){const many=Math.round((low?4:8)*yard.size),phase=rnd()*400;for(let k=0;k<many;k++)walkers.push({side:e>0?lastTrack(m0)+d:-d,into:e as 1|-1,start:phase+(k+rnd()*.7)*400/many,speed:.95+rnd()*.25,size:.95+rnd()*.09,seed:Math.floor(rnd()*1e6),outside:true});}}
 return {people,walkers,crossers:footbridges(m0).flatMap(b=>{const d=decks(m0).map(d=>d.back);return crossersOn(b.m,d[0],d.at(-1)!,Math.round((low?3:7)*busy),hash(name));})};
}
/** From the platforms down to the yard. */
export const STEP_DOWN=YARD_FLOOR-.985;
/** Where a walker is: up and down the platform, keeping left of anyone coming the other way. */
export function walkAt(w:Walker,seconds:number){
 const REACH=w.outside?70:100,span=2*REACH,d=(w.start+seconds*w.speed)%(2*span),back=d>span,m=back?span*1.5-d:d-REACH,near=Math.min(d%span,span-d%span),turning=Math.max(0,1-near/.8),dir=back?-1:1;
 // Half of each turn happens on either side of the end point.
 const half=turning*Math.PI/2,first=d%span<span/2,yaw=back?(first?Math.PI-half:Math.PI+half):(first?-half:half);
 return {m,side:w.side-dir*.28*(1-turning),yaw,phase:d*Math.PI/.65,swing:1-turning};
}
