import {service,START,END} from './timetable';
/** One clock drives the status, all three cameras and the light. */
export type Clock={mode:'now'}|{mode:'replay';from:number;since:number;rate:number;playing:boolean};
/** The replay buttons. At 1× the train covers the ground at exactly the speed shown; 5× is for getting through a long journey. */
export const RATES=[1,5];
export function readClock(c:Clock,nowMs:number){
  if(c.mode==='now'){const s=service(nowMs);return s.time;}
  return Math.max(START,Math.min(END,c.from+(c.playing?Math.max(0,nowMs-c.since)/1000*c.rate:0)));
}
export function replay(from:number,nowMs:number,rate=1,playing=true):Clock{return {mode:'replay',from,since:nowMs,rate,playing};}
