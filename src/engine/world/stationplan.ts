import {metersAtKm} from '../railway/geography';
import {route} from '../railway/route';
import {line,TERMINUS_AT} from '../railway/active';
import {stationMeters} from './stations';
import {STATION_HALF,SECOND_TRACK,extraPairs,pairOffset,lastTrack} from './corridor';
// Where the furniture stands at a station. Pure numbers, so tests can check that nothing overlaps.
export type Deck={from:number;to:number;/** Line of the roof posts. */posts:number;/** Line of stalls and stairs. */back:number;island:boolean;left:boolean};
export const ROOF_HALF=STATION_HALF*.55,BAY=9,FLOOR=.98,BRIDGE_DECK=7.35;
export type Kind='tea'|'snacks'|'books'|'water'|'bins'|'barrow'|'fire'|'bag'|'planter';
/** `turn` brings the front (local -z) towards the platform edge. */
export type Piece={kind:Kind;m:number;side:number;turn:number;tint?:[number,number,number]};
/** Half length along the platform, half depth across it. */
export const SIZE:Record<Kind,[number,number]>={tea:[1.75,.82],snacks:[1.75,.82],books:[1.75,.82],water:[1.25,.45],bins:[.2,.5],barrow:[1.25,.5],fire:[.75,.2],bag:[.24,.17],planter:[.6,.3]};
export const isStall=(k:Kind)=>k==='tea'||k==='snacks'||k==='books';
export function decks(m0:number):Deck[]{
 const L=-1.72,R=lastTrack(m0)+1.72,W=7.5,pairs=extraPairs(m0-STATION_HALF,m0+STATION_HALF);
 const islands=pairs.map((k,i)=>{const a=(i?pairOffset(pairs[i-1],m0):0)+SECOND_TRACK+1.72,b=pairOffset(k,m0)-1.72;return {from:a,to:b,posts:(a+b)/2,back:(a+b)/2,island:true,left:false};});
 return [{from:L-W,to:L,posts:L-3.7,back:L-6.35,island:false,left:true},...islands,{from:R,to:R+W,posts:R+3.7,back:R+6.35,island:false,left:false}];
}
export const nameBoards=(m0:number)=>[m0-STATION_HALF+9,m0-34,m0+2,m0+38,m0+STATION_HALF-9];
export const bays=(m0:number)=>{const out:number[]=[];for(let m=m0-ROOF_HALF+3;m<m0+ROOF_HALF;m+=BAY)out.push(m);return out;};
/** Footbridges cross clear of the masts, which stand every 60 m. One stands at each end of the station. */
export function footbridges(m0:number){
 const clear=(m:number)=>{const d=((m%60)+60)%60;return Math.min(d,60-d);},find=(d:number)=>{let best=m0+d;for(let k=-7;k<=7;k++)if(clear(m0+d+k)>clear(best)+.01&&clear(best)<8)best=m0+d+k;return best;};
 return [{m:find(-94),down:1},{m:find(94),down:-1}];
}
/** The stretch of platform a footbridge and its stairs take up. */
export const stairZone=(b:{m:number;down:number}):[number,number]=>b.down>0?[b.m-1.8,b.m+13.8]:[b.m-13.8,b.m+1.8];
/** Where the CSMT building stands: the middle of its front, which faces the street on the right. */
export const CSMT={m:line.terminus==='end'?metersAtKm(route.distance)-40:line.terminus==='start'?TERMINUS_AT*1000+40:1e9,side:49};
/** The building and the street before it, kept clear of trees and houses. */
export const onTerminus=(m:number,side:number,by=0)=>m>CSMT.m-112-by&&m<CSMT.m+152+by&&side>28-by&&side<CSMT.side+(m>CSMT.m-40?125:66)+by;
/** At the terminus the line ends at buffers, just past the platforms where the longest trains reach. */
export const LINE_END=line.terminus==='end'?metersAtKm(route.distance)+STATION_HALF+3:1e9,LINE_START=line.terminus==='start'?TERMINUS_AT*1000-stationMeters[0].back-3:-1e9;
const PLAN:Record<number,Kind>={1:'water',2:'barrow',4:'tea',6:'fire',8:'books',9:'snacks',12:'water',13:'tea',14:'barrow'};
const CASES:[number,number,number][]=[[.62,.13,.12],[.12,.22,.42],[.16,.30,.20],[.36,.24,.16],[.16,.16,.17],[.44,.12,.36]];
export function furnish(m0:number):Piece[]{
 const out:Piece[]=[],zones=footbridges(m0).map(stairZone);
 decks(m0).forEach((d,n)=>{const turn=d.left?-Math.PI/2:Math.PI/2;
  bays(m0).forEach((p,i)=>{const kind=PLAN[i];
   if(kind&&p+6.5<m0+ROOF_HALF&&!nameBoards(m0).some(b=>Math.abs(b-p-6.5)<4))out.push({kind,m:p+6.5,side:d.back,turn});
   if(i%2===0)out.push({kind:'bins',m:p+.75,side:d.posts+(d.island?0:d.left?.8:-.8),turn});
   if((i+n)%3===0)out.push({kind:'bag',m:p+3.85,side:d.posts+(d.left?.8:-.8),turn,tint:CASES[(i*5+n*3)%CASES.length]});
  });
  if(!d.island)for(let m=m0-STATION_HALF+17;m<m0+STATION_HALF-12;m+=22)if(Math.abs(m-m0)>ROOF_HALF+4&&!zones.some(([a,b])=>m>a-1&&m<b+1))out.push({kind:'planter',m,side:d.left?d.from+.75:d.to-.75,turn});
 });
 return out;
}
