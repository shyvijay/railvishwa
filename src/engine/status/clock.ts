import {service,START,END} from './timetable';
/** One clock drives the status, all three cameras and the light. */
export type Clock={mode:'now'}|{mode:'replay';from:number;since:number;rate:number;playing:boolean};
/** The replay buttons. What they call 1× runs the timetable five times as fast: on a screen, true speed looks too slow. */
export const BASE_RATE=5,RATES=[1,2,5,10];
export function readClock(c:Clock,nowMs:number){
  if(c.mode==='now'){const s=service(nowMs);return s.time;}
  return Math.max(START,Math.min(END,c.from+(c.playing?Math.max(0,nowMs-c.since)/1000*c.rate:0)));
}
export function replay(from:number,nowMs:number,rate=1,playing=true):Clock{return {mode:'replay',from,since:nowMs,rate,playing};}
