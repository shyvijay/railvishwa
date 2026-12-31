// Published timetable, Indian Standard Time. Compared across public timetable sites on 2026-12-31
// (ixigo.com/trains/12124, railyatri.in/time-table/12124); not an official railway feed.
import {chosen,train} from '../railway/active';
import {route} from '../railway/route';
export type Stop={name:string;km:number;arrive:number|null;depart:number|null};
const at=(h:number,m:number)=>(h*60+m)*60;
const deccan:Stop[]=[
  {name:'Pune Junction',km:0,arrive:null,depart:at(7,15)},
  {name:'Lonavala',km:64,arrive:at(8,6),depart:at(8,7)},
  {name:'Dadar',km:183,arrive:at(10,3),depart:at(10,5)},
  {name:'Mumbai CSMT',km:192,arrive:at(10,25),depart:null},
];
export const stops:readonly Stop[]=chosen?chosen.info.halts.flatMap((h,i)=>h.unsure?[]:[{name:h.name,km:route.points[i].km,arrive:h.arrive,depart:h.depart}]):deccan;
export const START=stops[0].depart!,END=stops.at(-1)!.arrive!;

const IST=5.5*3600,DAY=86400;
/** Seconds since midnight in India, whatever the viewer's own time zone. */
export const istSeconds=(epochMs:number)=>(((epochMs/1000+IST)%DAY)+DAY)%DAY;
/** Epoch milliseconds of the Indian midnight that began the current day. */
export const istMidnight=(epochMs:number)=>epochMs-istSeconds(epochMs)*1000;
/** The run to show now: a train that left yesterday and is still on its way, today's, or the next one. */
export function service(epochMs:number):{time:number;/** False on days when no train is running or due. */runs:boolean;/** Seconds until the next departure. */until:number;/** Weekday of that departure, Sunday = 0. */day:number}{
  const now=istSeconds(epochMs),today=new Date(epochMs+IST*1000).getUTCDay(),runs=(d:number)=>train.days.includes((d%7+7)%7);
  let k=now<START&&runs(today)?0:1;while(!runs(today+k))k++;
  const next={until:START+k*DAY-now,day:(today+k)%7};
  if(runs(today-1)&&now+DAY<END)return {time:now+DAY,runs:true,...next};
  return {time:now,runs:runs(today),...next};
}
export function clockText(seconds:number){
  const m=Math.floor((((seconds%DAY)+DAY)%DAY)/60);
  return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
}
export function durationText(seconds:number){
  const m=Math.max(0,Math.ceil(seconds/60)),h=Math.floor(m/60);
  return h?`${h} h ${m%60} min`:`${m} min`;
}
