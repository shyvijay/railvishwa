import {metersAtKm} from '../railway/geography';
import {route} from '../railway/route';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {chosen,line,TAIL,TERMINUS_AT} from '../railway/active';
import {STATION_HALF} from './corridor';
// Every station that gets platforms: the train's stops, and on mapped lines the stations it passes.
export type Place={name:string;m:number;/** How far the train's own platform reaches behind the middle of the station. */back:number};
function all():{name:string;m:number}[]{
 const stops=route.points.map(p=>({name:p.name,m:metersAtKm(p.km)}));if(!chosen)return stops;
 if(line.terminus==='start')stops[0].m=TERMINUS_AT*1000;
 const out=[...stops],maps=new Set(chosen.info.halts.map(h=>h.map)),many=(km:number)=>!!line.pairs[0]?.some(([a,b])=>km>a-1&&km<b+1);
 for(const [m,name] of chosen.file.stations){
  // Among six tracks and more only the stops have platforms. Narrow-gauge and second entries of one place are left out.
  if(maps.has(name)||many(m/1000)||/\(NG\)| NG$|^None$/.test(name)||out.some(s=>Math.abs(s.m-m)<1300||s.name===name))continue;
  if([-140,-70,0,70,140].some(d=>tunnelAt(m+d)||(bridgeAt(m+d)?.depth??0)>7))continue;out.push({name,m});
 }
 return out.sort((a,b)=>a.m-b.m);
}
/** Long enough for the whole train, unless a tunnel, a bridge or the station before is in the way. */
function platform(m:number,i:number,list:{m:number}[]):number{
 const first=line.terminus==='start'&&i===0,want=Math.max(STATION_HALF,TAIL+14-(first?-TERMINUS_AT*1000:0));if(first)return want;
 let back=STATION_HALF;while(back<want){const q=m-back-10;if(tunnelAt(q,15)||bridgeAt(q,12)||i&&q-list[i-1].m<STATION_HALF+200)break;back+=10;}return Math.min(back,want);
}
export const stationMeters:Place[]=all().map((s,i,list)=>({...s,back:platform(s.m,i,list)}));
/** Distance along the line to the nearest station; none beside its long platform. */
export function stationGap(m:number){let a=0,b=stationMeters.length;while(a<b){const c=(a+b)>>1;if(stationMeters[c].m<m)a=c+1;else b=c;}return Math.min(a<stationMeters.length?Math.max(0,stationMeters[a].m-(stationMeters[a].back-STATION_HALF)-m):Infinity,a?m-stationMeters[a-1].m:Infinity);}
