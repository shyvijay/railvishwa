import {stationMeters} from '../world/stations';
import {STATION_HALF} from '../world/corridor';
import {metersAtKm} from '../railway/geography';
import {TAIL} from '../railway/active';
import {stops as listed} from './timetable';
import type {TrainStatus} from './status';
// The station the train is standing at or running through, for the name board over the view.
/** From the middle of the first coach to the front of the train, in metres. */
const NOSE=33;
/** The board goes up this far before the front reaches the platform. */
const BEFORE=350;
const stops=new Set(listed.map(s=>s.name));
export type AtStation={name:string;state:'stopped'|'arriving'|'leaving'|'crossing'};
export function stationNow(s:TrainStatus):AtStation|null{
 if(s.at)return {name:s.at.name,state:'stopped'};
 const m=metersAtKm(s.km);let best:AtStation|null=null,least=Infinity;
 for(const p of stationMeters){
  const d=Math.abs(m-p.m);if(m+NOSE<p.m-p.back-BEFORE||m-TAIL>p.m+STATION_HALF||d>=least)continue;least=d;
  best={name:p.name,state:p.name===s.next?.name?'arriving':stops.has(p.name)?'leaving':'crossing'};
 }
 return best;
}
