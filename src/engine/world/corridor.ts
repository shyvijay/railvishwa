import {metersAtKm} from '../railway/geography';
import {route} from '../railway/route';
import {line,TERMINUS_AT} from '../railway/active';
import {smooth} from './noise';
// How many tracks run beside the train's own, and where. All extra tracks lie to its right.
// The counts are simplified: two to Kalyan, six through the suburbs, four after Kurla, and
// eight around Dadar, where the Central and Western lines run side by side.
/** Distance between the two tracks of a pair. */
export const SECOND_TRACK=4.7;
/** Half the middle part of a station. The train's own platform goes on behind it, see `back` in stations.ts. */
export const STATION_HALF=130;
/** From one pair to the next: between stations, and where an island platform fits in the gap. */
const OPEN=10.4,ISLAND=17.2,EASE=260;
/** Metres for a kilometre that may lie past either end of the line. */
const spot=(km:number)=>km<0?km*1000:km>route.distance?metersAtKm(route.distance)+(km-route.distance)*1000:metersAtKm(km);
const pairs=line.pairs.map(z=>z.map(([a,b])=>({from:a<-1e3?-1e9:spot(a),to:b>1e3&&b>route.distance+1e3?1e9:spot(b)})));
const wideStops=line.wide.map(km=>km<0?km*1000:metersAtKm(km));
const ramp=(k:number,m:number)=>pairs[k].reduce((v,p)=>v+smooth(p.from,p.from+EASE,m)*(1-smooth(p.to-EASE,p.to,m)),0);
/** 1 inside a multi-track station, easing to 0 beyond its ends. */
export const stationSpread=(m:number)=>{let best=1e9;for(const s of wideStops)best=Math.min(best,line.terminus==='start'&&s===TERMINUS_AT*1000&&m<s?0:Math.abs(s-m));return 1-smooth(STATION_HALF+15,STATION_HALF+300,best);};
/** Sideways position of each extra pair's first track. Pairs peel away from their neighbour. */
export const extraPairs=(from:number,to:number)=>pairs.map((_,k)=>k).filter(k=>pairs[k].some(p=>p.from<to&&p.to>from));
export function pairOffset(k:number,m:number){const pitch=OPEN+(ISLAND-OPEN)*stationSpread(m);let x=0;for(let j=0;j<=k;j++)x+=ramp(j,m)*pitch;return x;}
/** The last track's distance to the right of the train's own track. */
export function lastTrack(m:number){return !pairs.length||m<pairs[0][0].from||m>pairs[0][0].to?SECOND_TRACK:pairOffset(pairs.length-1,m)+SECOND_TRACK;}
/** Distance outside the outermost tracks; negative between them. */
export const outside=(side:number,m:number)=>side<2.35?-side:side-lastTrack(m);
export const trackCount=(m:number)=>2+2*pairs.filter((_,k)=>ramp(k,m)>.5).length;
/** The four suburban tracks, numbered from the far right: 1 and 3 carry slow locals, 2 and 4 fast locals; 5 and 6 are the
 * train's own pair, for expresses. 3 and 4 run the way the train goes, 1 and 2 the other way. Where only two local
 * tracks are left, slow and fast join: 3 into 4, and 2 into 1. */
export function localTrack(n:1|2|3|4,m:number){const r=pairs.length>1?ramp(1,m):0,a=pairOffset(0,m),b=pairs.length>1?pairOffset(1,m):a;return n===4?a:n===3?a+SECOND_TRACK*r:n===2?b+SECOND_TRACK*(1-r):b+SECOND_TRACK;}
/** Whether slow and fast lines are joining here, so the rails of the turnouts are needed. */
export const joining=(from:number,to:number)=>pairs.length>1&&[from,(from+to)/2,to].some(m=>{const r=ramp(1,m);return r>0&&r<1&&ramp(0,m)>.01;});
export const suburbanAt=(m:number)=>!!pairs.length&&ramp(0,m)>0;
