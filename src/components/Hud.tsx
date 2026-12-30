import type {View} from '../engine/scene';
import type {TrainStatus} from '../engine/status/status';
import {clockText,durationText} from '../engine/status/timetable';

export const delayText=(s:TrainStatus)=>s.delay===null?'Not known':Math.abs(s.delay)<60?'On time':`${Math.round(Math.abs(s.delay)/60)} min ${s.delay>0?'late':'early'}`;
export function headline(s:TrainStatus,time:number){
  if(s.phase==='waiting')return `At ${s.at!.name}, departs ${clockText(s.departs!)}`;
  if(s.phase==='halt')return `Stopped at ${s.at!.name}`;
  if(s.phase==='arrived')return `Arrived at ${s.at!.name}`;
  return `Next stop ${s.next!.name} in ${durationText(s.eta!-time)}`;
}
/** The same status, shown as each place on the train would show it. */
export default function Hud({view,status:s,time}:{view:View;status:TrainStatus;time:number}){
  const toNext=s.next?Math.max(0,s.next.km-s.km):0;
  if(view==='passenger')return <div className="hud coach"><span className="led">12124 DECCAN QUEEN</span><span className="led led-main">{headline(s,time)}</span><span className="led">{clockText(time)}</span></div>;
  if(view==='locomotive'){
    const turn=Math.min(1,s.speed/120);
    return <div className="hud cab"><div className="dial"><svg viewBox="0 0 100 100" aria-hidden><path d="M21 79A41 41 0 1 1 79 79" pathLength="100" className="dial-track"/><path d="M21 79A41 41 0 1 1 79 79" pathLength="100" className="dial-value" strokeDasharray={`${turn*100} 200`}/></svg><strong>{Math.round(s.speed)}</strong><small>km/h</small></div>
      <dl><div><dt>Next stop</dt><dd>{s.next?.name??'None'}</dd></div><div><dt>Distance</dt><dd>{s.next?`${toNext.toFixed(1)} km`:'0 km'}</dd></div><div><dt>Due</dt><dd>{s.eta===null?'Arrived':clockText(s.eta)}</dd></div><div><dt>Time</dt><dd>{clockText(time)}</dd></div></dl></div>;
  }
  return <div className="hud callout"><strong>12124 Deccan Queen</strong><span>{headline(s,time)}</span><span>{Math.round(s.speed)} km/h, {s.km.toFixed(1)} km from Pune</span></div>;
}
