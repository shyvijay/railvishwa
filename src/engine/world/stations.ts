import {metersAtKm} from '../railway/geography';
import {route} from '../railway/route';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {chosen,line,TERMINUS_AT} from '../railway/active';
// Every station that gets platforms: the train's stops, and on mapped lines the stations it passes.
export type Place={name:string;m:number};
function all():Place[]{
 const stops=route.points.map(p=>({name:p.name,m:metersAtKm(p.km)}));if(!chosen)return stops;
 if(line.terminus==='start')stops[0].m=TERMINUS_AT*1000;
 const out=[...stops],big=(m:number)=>line.wide.some(km=>Math.abs(km*1000-m)<400),maps=new Set(chosen.info.halts.map(h=>h.map)),many=line.pairs[0]?.[0];
 for(const [m,name] of chosen.file.stations){
  // Among six tracks and more only the stops and the stations of the locals have platforms. Narrow-gauge and second entries of one place are left out.
  if(maps.has(name)||many&&!big(m)&&m/1000>many[0]-1&&m/1000<many[1]+1||/\(NG\)| NG$|^None$/.test(name)||out.some(s=>Math.abs(s.m-m)<1300||s.name===name))continue;
  if([-140,-70,0,70,140].some(d=>tunnelAt(m+d)||(bridgeAt(m+d)?.depth??0)>7))continue;out.push({name,m});
 }
 return out.sort((a,b)=>a.m-b.m);
}
export const stationMeters=all();
/** Distance along the line to the nearest station. */
export function stationGap(m:number){let a=0,b=stationMeters.length;while(a<b){const c=(a+b)>>1;if(stationMeters[c].m<m)a=c+1;else b=c;}return Math.min(a<stationMeters.length?stationMeters[a].m-m:Infinity,a?m-stationMeters[a-1].m:Infinity);}
