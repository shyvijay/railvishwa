// Published timetable, Indian Standard Time. Compared across public timetable sites on 2026-12-31
// (ixigo.com/trains/12124, railyatri.in/time-table/12124); not an official railway feed.
export type Stop={name:string;km:number;arrive:number|null;depart:number|null};
const at=(h:number,m:number)=>(h*60+m)*60;
export const stops:readonly Stop[]=[
  {name:'Pune Junction',km:0,arrive:null,depart:at(7,15)},
  {name:'Lonavala',km:64,arrive:at(8,6),depart:at(8,7)},
  {name:'Dadar',km:183,arrive:at(10,3),depart:at(10,5)},
  {name:'Mumbai CSMT',km:192,arrive:at(10,25),depart:null},
];
export const START=stops[0].depart!,END=stops.at(-1)!.arrive!;

const IST=5.5*3600,DAY=86400;
/** Seconds since midnight in India, whatever the viewer's own time zone. */
export const istSeconds=(epochMs:number)=>(((epochMs/1000+IST)%DAY)+DAY)%DAY;
/** Epoch milliseconds of the Indian midnight that began the current day. */
export const istMidnight=(epochMs:number)=>epochMs-istSeconds(epochMs)*1000;
export function clockText(seconds:number){
  const m=Math.floor((((seconds%DAY)+DAY)%DAY)/60);
  return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
}
export function durationText(seconds:number){
  const m=Math.max(0,Math.ceil(seconds/60)),h=Math.floor(m/60);
  return h?`${h} h ${m%60} min`:`${m} min`;
}
