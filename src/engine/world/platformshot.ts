import type {Call} from '../status/call';
import {ROOF_HALF,BAY,FLOOR} from './stationplan';
import {stationMeters} from './stations';
import {STATION_HALF} from './corridor';
// Where someone on the platform stands to watch the train come in, stop and leave.
type Point={/** Metres along the line, to the right of the train's track, and above its rails. */m:number;side:number;up:number};
/** Between two posts of the shelter, as near as possible to a place along the line. */
export function between(m:number,m0:number){const first=m0-ROOF_HALF+3;return first+(Math.round((m-first)/BAY-.5)+.5)*BAY;}
/** `nose` is where the front of the train is. */
export function platformShot(c:Call,nose:number):{eye:Point;aim:Point;fov:number}{
 const place=stationMeters.find(s=>s.name===c.name)??{m:c.m,back:STATION_HALF};
 // First from ahead, to see the engine come in. Then beside the doors of the first coach, a little above the heads.
 if(c.kind!=='start'&&c.t<Math.min(1.6,c.stay*.15)){const m=Math.min(between(c.m+42,place.m),place.m+STATION_HALF-4);return {eye:{m,side:-3.15,up:FLOOR+1.75},aim:{m:Math.min(nose-2,m-12),side:-1.1,up:2.0},fov:.70};}
 const drift=Math.max(-3,Math.min(40,c.t))*.022;return {eye:{m:between(c.m+17,place.m)-drift,side:-4.15,up:FLOOR+1.95},aim:{m:c.m-7,side:-2.25,up:FLOOR+.55},fov:.80};
}
