import {STATION_HALF,SECOND_TRACK,extraPairs,pairOffset,lastTrack} from './corridor';
import {random} from './noise';
import {furnish,isStall,decks} from './stationplan';
// Where people stand, sit and walk at a station. Pure numbers, so tests can check them.
/** A platform edge: its sideways position, and which way the platform lies from it. */
export type Edge={side:number;into:1|-1;island:boolean;lane:number};
export type Person={m:number;side:number;turn:number;figure:number;size:number;seed:number;bench:boolean};
export type Walker={side:number;into:1|-1;start:number;speed:number;size:number;seed:number};
export const FIGURES=['personman','personstudent','personsaree','personkurta','personsitting','personsittingwoman'] as const;
const BUSY:Record<string,number>={Dadar:1.5,'Mumbai CSMT':1.35,Kalyan:1.25,Pune:1.15};
/** The benches stand under the shelter, one every nine metres. */
export const benches=(m0:number)=>{const out:number[]=[],half=STATION_HALF*.55;for(let m=m0-half+3;m<m0+half;m+=9)out.push(m+2.5);return out;};
export function platformEdges(m0:number):Edge[]{
 const L=-1.72,R=lastTrack(m0)+1.72,out:Edge[]=[{side:L,into:-1,island:false,lane:4.4}];
 extraPairs(m0-STATION_HALF,m0+STATION_HALF).forEach((k,i,all)=>{out.push({side:(i?pairOffset(all[i-1],m0):0)+SECOND_TRACK+1.72,into:1,island:true,lane:2.9},{side:pairOffset(k,m0)-1.72,into:-1,island:true,lane:2.9});});
 out.push({side:R,into:1,island:false,lane:4.4});return out;
}
function hash(s:string){let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return Math.abs(h);}
export function crowdAt(name:string,m0:number,low:boolean){
 const rnd=random(hash(name),0,21),busy=BUSY[name]??.8,people:Person[]=[],walkers:Walker[]=[],edges=platformEdges(m0);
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
  for(let k=0;k<(low?1:2);k++)walkers.push({side:e.side+e.into*e.lane,into:e.into,start:rnd()*400,speed:1+rnd()*.35,size:.96+rnd()*.08,seed:Math.floor(rnd()*1e6)});
 });
 // Someone minds each stall. On the side platforms, where there is room, customers stand at the counter.
 const sell=random(hash(name),1,22),island=decks(m0).filter(d=>d.island).map(d=>d.back);
 for(const f of furnish(m0))if(isStall(f.kind)){const front=-Math.sin(f.turn),turn=f.turn+Math.PI;people.push({m:f.m+(sell()-.5)*.9,side:f.side-front*.12,turn,figure:sell()<.7?0:3,size:1,seed:Math.floor(sell()*1e6),bench:false});
  if(!island.includes(f.side))for(const d of [-.75,.45])if(sell()<.55*busy)people.push({m:f.m+d+sell()*.3,side:f.side+front*1.13,turn:turn+Math.PI+(sell()-.5)*.5,figure:Math.floor(sell()*4),size:.95+sell()*.1,seed:Math.floor(sell()*1e6),bench:false});}
 return {people,walkers};
}
const REACH=100;
/** Where a walker is: up and down the platform, keeping left of anyone coming the other way. */
export function walkAt(w:Walker,seconds:number){
 const span=2*REACH,d=(w.start+seconds*w.speed)%(2*span),back=d>span,m=back?span*1.5-d:d-REACH,near=Math.min(d%span,span-d%span),turning=Math.max(0,1-near/.8),dir=back?-1:1;
 // Half of each turn happens on either side of the end point.
 const half=turning*Math.PI/2,first=d%span<span/2,yaw=back?(first?Math.PI-half:Math.PI+half):(first?-half:half);
 return {m,side:w.side-dir*.28*(1-turning),yaw,phase:d*Math.PI/.65,swing:1-turning};
}
