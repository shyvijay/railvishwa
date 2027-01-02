import {metersAtKm} from '../railway/geography';
import type {TrainStatus} from './status';
import {stops,type Stop} from './timetable';
// A call at a station as the platform sees it, in the seconds of the viewer's clock: people walk at their own pace however fast the replay runs.
export type Call={name:string;/** Where the train stands, in metres along the line. */m:number;kind:'start'|'stop'|'end';/** Seconds since the train stopped; negative while it runs in. */t:number;/** How long it stands. */stay:number;/** Close enough to watch from the platform. */near:boolean};
/** Metres before the stop at which the platform view begins, and after it at which it ends. */
export const RUN_IN=130,RUN_OUT=70;
/** At the first and last station there is no second time to count from. */
const WAIT=60,EMPTY=26;
/** `pace`: timetable seconds for each second of the viewer's. */
export function callNow(s:TrainStatus,time:number,pace:number):Call|null{
 const late=s.delay??0,at=(p:Stop)=>({name:p.name,m:metersAtKm(p.km)}),stay=(p:Stop)=>p.arrive===null?WAIT:p.depart===null?EMPTY:(p.depart-p.arrive)/pace;
 if(s.phase==='waiting'){const left=s.departs!-time;return {...at(s.at!),kind:'start',t:WAIT-left/pace,stay:WAIT,near:left>=0&&left<300};}
 if(s.phase==='halt')return {...at(s.at!),kind:'stop',t:(time-s.at!.arrive!-late)/pace,stay:stay(s.at!),near:true};
 if(s.phase==='arrived'){const t=Math.max(0,time-s.at!.arrive!-late)/pace;return {...at(s.at!),kind:'end',t,stay:EMPTY,near:t<EMPTY};}
 const m=metersAtKm(s.km),i=stops.indexOf(s.next!),next=s.next!,last=stops[i-1];
 if(metersAtKm(next.km)-m<RUN_IN)return {...at(next),kind:next.depart===null?'end':'stop',t:(time-s.eta!)/pace,stay:stay(next),near:true};
 if(m-metersAtKm(last.km)<RUN_OUT)return {...at(last),kind:i===1?'start':'stop',t:stay(last)+(time-last.depart!-late)/pace,stay:stay(last),near:true};
 return null;
}
