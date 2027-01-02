import {stationMeters} from '../world/stations';
import {STATION_HALF} from '../world/corridor';
import {metersAtKm} from '../railway/geography';
import {TAIL} from '../railway/active';
import {stops as listed} from './timetable';
import {bridges,LANDMARKS} from '../railway/structures';
import {placeAt,beside} from '../railway/scenic';
import {tunnelAt} from '../railway/structures';
import type {TrainStatus} from './status';
// The station the train is standing at or running through, for the name board over the view; or the well-known bridge it is on.
/** From the middle of the first coach to the front of the train, in metres. */
const NOSE=33;
/** The board goes up this far before the front reaches the platform. */
const BEFORE=350;
const stops=new Set(listed.map(s=>s.name));
export type AtStation={name:string;state:'stopped'|'arriving'|'leaving'|'crossing'|'bridge'|'tunnel'|'beside';/** For a place beside the line: where it is. */note?:string};
export function stationNow(s:TrainStatus):AtStation|null{
 if(s.at)return {name:s.at.name,state:'stopped'};
 const m=metersAtKm(s.km);let best:AtStation|null=null,least=Infinity;
 for(const p of stationMeters){
  const d=Math.abs(m-p.m);if(m+NOSE<p.m-p.back-BEFORE||m-TAIL>p.m+STATION_HALF||d>=least)continue;least=d;
  best={name:p.name,state:p.name===s.next?.name?'arriving':stops.has(p.name)?'leaving':'crossing'};
 }
 if(!best){const b=bridges.find(b=>b.known&&m+NOSE>b.from-60&&m-TAIL<b.to);if(b)best={name:LANDMARKS[b.known!][1],state:'bridge'};}
 if(!best){const p=placeAt(m,m-TAIL,m+NOSE);if(p?.from!==undefined)best={name:p.en,state:p.kind==='tunnel'?'tunnel':'bridge'};
  else if(p&&!tunnelAt(m)){const {away,side}=beside(p);best={name:p.en,state:'beside',note:`On the ${side}, ${away<950?`${Math.max(50,Math.round(away/50)*50)} m`:`${(away/1000).toFixed(1)} km`} from the line`};}}
 return best;
}
