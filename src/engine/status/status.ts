import {route,clampKm} from '../railway/route';
import {chosen,lineId,region,inGhats,inCity} from '../railway/active';
import {trackAtKm,kmAtTrack} from '../railway/geography';
import {smooth} from '../world/noise';
import {stops,START,END,type Stop} from './timetable';

// Estimated running between two timetabled stops: section speeds with gentle starts and
// stops, scaled so each leg takes exactly its timetabled duration. Not observed speeds.
type Leg={from:Stop;to:Stop;start:number;step:number;v:number[];t:number[]};
const vande=chosen?.info.rake==='vande';
function sectionKmh(km:number){
  if(!chosen)return km>=60&&km<100?48:km>=138?75:105;
  const {vmax,fast,back}=chosen.info;
  if(inGhats(km))return lineId==='11003'||region?vmax:50;
  if(inCity(km))return vande?100:75;
  if(!fast)return vmax;
  const from=chosen.file.stations.find(s=>s[1]===fast.beyond)![0]/1000;return (back?km<from:km>from)?fast.kmh:vmax;
}
function buildLeg(from:Stop,to:Stop):Leg{
  const start=trackAtKm(from.km),metres=trackAtKm(to.km)-start,n=Math.ceil(metres/100),step=metres/n,given=to.arrive!-from.depart!;
  const limit=Array.from({length:n+1},(_,i)=>sectionKmh(kmAtTrack(start+i*step))/3.6),cells=Math.max(1,Math.round(metres/30000)),[up,down]=vande?[.5,.6]:[.3,.4];
  /** `ease` is the share of the limit kept between the fast stretches. */
  const run=(ease:number)=>{
    const v=limit.map((x,i)=>x*(ease+(1-ease)*smooth(-.1,.6,-Math.cos(2*Math.PI*cells*i/n))));v[0]=0;v[n]=0;
    for(let i=1;i<=n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*up*step));
    for(let i=n-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*down*step));
    const t=[0];for(let i=1;i<=n;i++)t.push(t[i-1]+2*step/(v[i-1]+v[i]));return {v,t};
  };
  // Timetables leave spare time. A Vande Bharat runs at the line's limit in turn with slower stretches
  // that use it up; the other trains are slowed evenly over the whole leg.
  let ease=1;if(vande&&run(1).t[n]<given){let lo=.3,hi=1;for(let i=0;i<24;i++){ease=(lo+hi)/2;if(run(ease).t[n]>given)lo=ease;else hi=ease;}}
  const {v,t}=run(ease),k=t[n]/given;
  return {from,to,start,step,v:v.map(x=>x*k),t:t.map(x=>x/k)};
}
const legs=stops.slice(1).map((to,i)=>buildLeg(stops[i],to));

function alongLeg(leg:Leg,elapsed:number){
  let lo=0,hi=leg.t.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(leg.t[mid]<=elapsed)lo=mid;else hi=mid;}
  const dt=elapsed-leg.t[lo],a=(leg.v[hi]-leg.v[lo])/(leg.t[hi]-leg.t[lo]);
  return {km:kmAtTrack(leg.start+lo*leg.step+leg.v[lo]*dt+a*dt*dt/2),speed:(leg.v[lo]+a*dt)*3.6};
}
/** Timetable second at which the train is estimated to reach a distance (arrival time at a stop). */
export function timeAtKm(value:number){
  const km=clampKm(value);if(km<=0)return START;
  const leg=legs.find(l=>km<=l.to.km)??legs.at(-1)!,s=Math.max(0,trackAtKm(km)-leg.start);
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
