import {geoSegments,poseAtKm} from '../engine/railway/geography';
import {train,chosen} from '../engine/railway/active';
import {route} from '../engine/railway/route';
// Long lines are thinned: the drawing is only 280 units wide.
const segments=geoSegments.map(s=>({...s,points:s.points.filter((_,i,all)=>all.length<400||i%8===0||i===all.length-1)})),points=segments.flatMap(s=>s.points);
const first=points[0],last=points.at(-1)!;
const x0=Math.min(...points.map(p=>p.x)),x1=Math.max(...points.map(p=>p.x)),z0=Math.min(...points.map(p=>p.z)),z1=Math.max(...points.map(p=>p.z));
const scale=Math.min(252/(x1-x0),112/(z1-z0));
const x=(v:number)=>140+(v-(x0+x1)/2)*scale,z=(v:number)=>64-(v-(z0+z1)/2)*scale;
export default function RouteMap({km}:{km:number}){
 const p=poseAtKm(km);
 return <div className="route-map"><svg viewBox="0 0 280 128" role="img" aria-label={`Map of the ${train.name} line from ${train.from} to ${train.to}, with the estimated place of the train`}>
 <g fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
 {segments.map(s=><polyline key={s.index} points={s.points.map(p=>x(p.x)+','+z(p.z)).join(' ')} stroke={s.source==='osm'?'#c6f279':'#929e93'} strokeDasharray={s.source==='osm'?undefined:'4 5'}/>)}
 </g><circle cx={x(p.x)} cy={z(p.z)} r="5" fill="#c6f279" stroke="#18221b" strokeWidth="2"/>
 {chosen&&route.points.slice(1,-1).map(s=>{const q=poseAtKm(s.km);return <circle key={s.name} cx={x(q.x)} cy={z(q.z)} r="1.8" fill="#f3f5ec"/>;})}
 {([[first,train.from],[last,train.to]] as const).map(([p,name],i)=>{const other=i?first:last,left=p.x<other.x,top=p.z>other.z,wide=x1-x0>(z1-z0)*.8;return <text key={name} x={chosen?wide?x(p.x)+(left?-4:4):x(p.x)+11:i?x(p.x)+3:x(p.x)-4} y={chosen?wide?z(p.z)+(top?-9:13):z(p.z)+3:i?z(p.z)+10:z(p.z)-5} textAnchor={chosen?wide?left?'start':'end':'start':i?'start':'end'}>{name}</text>;})}
 </svg><div className="map-legend"><span><i/> Mapped rail</span>{!chosen&&<span><i/> Approximate</span>}</div></div>;
}
