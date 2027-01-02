import type {View} from '../engine/scene';
import type {TrainStatus} from '../engine/status/status';
import {NAMES} from '../engine/railway/names';
import type {AtStation} from '../engine/status/station';
import {train} from '../engine/railway/active';
import {clockText,durationText} from '../engine/status/timetable';

export const delayText=(s:TrainStatus)=>s.delay===null?'Not known':Math.abs(s.delay)<60?'On time':`${Math.round(Math.abs(s.delay)/60)} min ${s.delay>0?'late':'early'}`;
export function headline(s:TrainStatus,time:number,day=''){
  if(s.phase==='waiting')return `At ${s.at!.name}, departs ${day}${clockText(s.departs!)}`;
  if(s.phase==='halt')return `Stopped at ${s.at!.name}`;
  if(s.phase==='arrived')return `Arrived at ${s.at!.name}`;
  return `Next stop ${s.next!.name} in ${durationText(s.eta!-time)}`;
}
const BOARD={stopped:'Stopped here',arriving:'Arriving',leaving:'Leaving',crossing:'Crossing, no stop',bridge:'Crossing the bridge'};
/** A station's yellow name board, shown while the train stands there or runs through. */
export function StationLabel({at,status:s}:{at:AtStation;status:TrainStatus}){
  const [mr,,en]=NAMES[at.name]??['','',at.name.toUpperCase()];
  return <div className="station-label" role="status"><div>{mr&&<span lang="mr">{mr}</span>}<strong>{en}</strong></div><small>{at.state==='stopped'?s.departs!==null?`Stopped, departs ${clockText(s.departs)}`:'Arrived':BOARD[at.state]}</small></div>;
}
/** The fourth quarter of the split view: the status in one place. */
export function SplitStatus(p:{status:TrainStatus;time:number;day?:string}){
  return <div className="tile status"><strong>{train.number} {train.name}</strong><span>{headline(p.status,p.time,p.day)}</span><Hud view="locomotive" {...p}/></div>;
}
/** The same status, shown as each place on the train would show it. */
export default function Hud({view,status:s,time,day}:{view:View;status:TrainStatus;time:number;day?:string}){
  const toNext=s.next?Math.max(0,s.next.km-s.km):0;
  if(view==='passenger')return <div className="hud coach"><span className="led">{`${train.number} ${train.name}`.toUpperCase()}</span><span className="led led-main">{headline(s,time,day)}</span><span className="led">{clockText(time)}</span></div>;
  if(view==='locomotive'){
    const turn=Math.min(1,s.speed/120);
    return <div className="hud cab"><div className="dial"><svg viewBox="0 0 100 100" aria-hidden><path d="M21 79A41 41 0 1 1 79 79" pathLength="100" className="dial-track"/><path d="M21 79A41 41 0 1 1 79 79" pathLength="100" className="dial-value" strokeDasharray={`${turn*100} 200`}/></svg><strong>{Math.round(s.speed)}</strong><small>km/h</small></div>
      <dl><div><dt>Next stop</dt><dd>{s.next?.name??'None'}</dd></div><div><dt>Distance</dt><dd>{s.next?`${toNext.toFixed(1)} km`:'0 km'}</dd></div><div><dt>Due</dt><dd>{s.eta===null?'Arrived':clockText(s.eta)}</dd></div><div><dt>Time</dt><dd>{clockText(time)}</dd></div></dl></div>;
  }
  return <div className="hud callout"><strong>{train.number} {train.name}</strong><span>{headline(s,time,day)}</span><span>{Math.round(s.speed)} km/h, {s.km.toFixed(1)} km from {train.from}</span></div>;
}
