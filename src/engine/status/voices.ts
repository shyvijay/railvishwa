import {chosen} from '../railway/active';
import {DECCAN_MAPPED} from '../railway/trains';
import {announcement,type Moment} from '../railway/languages';
import {stops,type Stop} from './timetable';
import type {TrainStatus} from './status';
// What is announced, and when: the next stop as the train sets off, and the station once it stands there. The voices are computer voices: see public/sounds/credits.html.
const info=chosen?.info??DECCAN_MAPPED,say=(s:Stop,moment:Moment)=>announcement(info,info.halts.find(h=>h.name===s.name)!,moment,s===stops.at(-1)).map(a=>a.file);
const leaving=new Map(stops.slice(1).map(s=>[s.name,say(s,'leaving')])),reached=new Map(stops.slice(1).map(s=>[s.name,say(s,'reached')]));
export const filesFor=(stop:string,moment:Moment)=>(moment==='leaving'?leaving:reached).get(stop)??[];
/** Timetable seconds after the moment within which an announcement may still begin. */
export const WITHIN=100;
export type Notice={key:string;files:string[];moment:Moment};
/** The announcement that is due now, if any. */
export function notice(s:TrainStatus,time:number):Notice|null{
 const late=s.delay??0;
 if(s.at&&s.at.arrive!==null)return time-s.at.arrive-late<=WITHIN?{key:'at '+s.at.name,files:filesFor(s.at.name,'reached'),moment:'reached'}:null;
 if(s.phase!=='running')return null;const from=stops[stops.indexOf(s.next!)-1];
 return time-from.depart!-late<=WITHIN?{key:'to '+s.next!.name,files:filesFor(s.next!.name,'leaving'),moment:'leaving'}:null;
}
/** Files of all announcements that can begin between two times. */
export const spokenBetween=(from:number,to:number)=>[...new Set(stops.flatMap((s,i)=>[...(s.arrive!==null&&s.arrive>=from-WITHIN&&s.arrive<=to?filesFor(s.name,'reached'):[]),...(s.depart!==null&&s.depart>=from-WITHIN&&s.depart<=to?filesFor(stops[i+1].name,'leaving'):[])]))];
