import {chosen} from '../railway/active';
import {DECCAN_MAPPED} from '../railway/trains';
import {announcement} from '../railway/languages';
import {stops} from './timetable';
import type {TrainStatus} from './status';
// The announcement before each stop of this train. The voices are computer voices: see public/sounds/credits.html.
const info=chosen?.info??DECCAN_MAPPED,files=new Map(stops.slice(1).map((s,i)=>[s.name,announcement(info,info.halts.find(h=>h.name===s.name)!,i===stops.length-2).map(a=>a.file)]));
export const filesFor=(stop:string)=>files.get(stop)??[];
/** What the sound needs to know about the stop ahead. Nothing while the train stands. */
export const ahead=(s:TrainStatus,time:number)=>s.phase==='running'&&s.next?{name:s.next.name,files:filesFor(s.next.name),in:s.eta!-time}:null;
/** Files of all announcements made between two times. */
export const spokenBetween=(from:number,to:number)=>[...new Set(stops.slice(1).filter(s=>s.arrive!>=from&&s.arrive!-200<=to).flatMap(s=>filesFor(s.name)))];
