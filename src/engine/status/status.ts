import {route,clampKm} from '../railway/route';
import {chosen,inGhats,inCity} from '../railway/active';
import {stops,START,END,type Stop} from './timetable';

// Estimated running between two timetabled stops: section speeds with gentle starts and
// stops, scaled so each leg takes exactly its timetabled duration. Not observed speeds.
type Leg={from:Stop;to:Stop;step:number;v:number[];t:number[]};
const sectionKmh=(km:number)=>chosen?inGhats(km)?chosen.info.id==='11003'?chosen.info.vmax:50:inCity(km)?75:chosen.info.vmax:km>=60&&km<100?48:km>=138?75:105;
function buildLeg(from:Stop,to:Stop):Leg{
  const metres=(to.km-from.km)*1000,n=Math.ceil(metres/100),step=metres/n;
  const v=Array.from({length:n+1},(_,i)=>sectionKmh(from.km+i*step/1000)/3.6);
  v[0]=0;v[n]=0;
  for(let i=1;i<=n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*.3*step));
  for(let i=n-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*.4*step));
  const t=[0];for(let i=1;i<=n;i++)t.push(t[i-1]+2*step/(v[i-1]+v[i]));
  const k=t[n]/(to.arrive!-from.depart!);
  return {from,to,step,v:v.map(x=>x*k),t:t.map(x=>x/k)};
}
const legs=stops.slice(1).map((to,i)=>buildLeg(stops[i],to));

function alongLeg(leg:Leg,elapsed:number){
  let lo=0,hi=leg.t.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(leg.t[mid]<=elapsed)lo=mid;else hi=mid;}
  const dt=elapsed-leg.t[lo],a=(leg.v[hi]-leg.v[lo])/(leg.t[hi]-leg.t[lo]);
  return {km:leg.from.km+(lo*leg.step+leg.v[lo]*dt+a*dt*dt/2)/1000,speed:(leg.v[lo]+a*dt)*3.6};
}
/** Timetable second at which the train is estimated to reach a distance (arrival time at a stop). */
export function timeAtKm(value:number){
  const km=clampKm(value);if(km<=0)return START;
  const leg=legs.find(l=>km<=l.to.km)??legs.at(-1)!,s=(km-leg.from.km)*1000;
  const i=Math.min(leg.t.length-2,Math.floor(s/leg.step)),d=s-i*leg.step,a=(leg.v[i+1]**2-leg.v[i]**2)/(2*leg.step);
  return leg.from.depart!+leg.t[i]+2*d/(leg.v[i]+Math.sqrt(Math.max(0,leg.v[i]**2+2*a*d))||1);
}

/** What a real running-status feed must supply. No feed is connected yet. */
export type LiveReport={delaySeconds:number;observedAt:number;source:string};
export const REPORT_MAX_AGE=10*60*1000;
export type Phase='waiting'|'running'|'halt'|'arrived';
export type TrainStatus={
  phase:Phase;km:number;speed:number;
  at:Stop|null;next:Stop|null;eta:number|null;departs:number|null;
  /** Null means unknown: never shown as "on time". */
  delay:number|null;source:'timetable'|'live';
};
/** `time` is seconds since Indian midnight. A report older than ten minutes is ignored. */
export function statusAt(time:number,report?:LiveReport|null,nowMs=Date.now()):TrainStatus{
  const age=report?nowMs-report.observedAt:Infinity,fresh=!!report&&age>=0&&age<=REPORT_MAX_AGE;
  const delay=fresh?report!.delaySeconds:null,shift=delay??0,t=time-shift;
  const base={delay,source:fresh?'live':'timetable'} as const;
  const last=stops.at(-1)!;
  if(t>=END)return {...base,phase:'arrived',km:route.distance,speed:0,at:last,next:null,eta:null,departs:null};
  for(const [i,stop] of stops.entries())if(stop.depart!==null&&t<stop.depart&&(i===0||t>=stop.arrive!)){
    const next=stops[i+1];
    return {...base,phase:i?'halt':'waiting',km:stop.km,speed:0,at:stop,next,eta:next.arrive!+shift,departs:stop.depart+shift};
  }
  const leg=legs.find(l=>t<l.to.arrive!)!,p=alongLeg(leg,t-leg.from.depart!);
  return {...base,phase:'running',km:clampKm(p.km),speed:p.speed,at:null,next:leg.to,eta:leg.to.arrive!+shift,departs:null};
}
