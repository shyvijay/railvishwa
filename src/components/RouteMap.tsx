import {geoSegments,poseAtKm} from '../engine/railway/geography';
const points=geoSegments.flatMap(s=>s.points);
const pune=points[0],mumbai=points.at(-1)!;
const x0=Math.min(...points.map(p=>p.x)),x1=Math.max(...points.map(p=>p.x)),z0=Math.min(...points.map(p=>p.z)),z1=Math.max(...points.map(p=>p.z));
const scale=Math.min(252/(x1-x0),112/(z1-z0));
const x=(v:number)=>140+(v-(x0+x1)/2)*scale,z=(v:number)=>64-(v-(z0+z1)/2)*scale;
export default function RouteMap({km}:{km:number}){
 const p=poseAtKm(km);
 return <div className="route-map"><svg viewBox="0 0 280 128" role="img" aria-label="Deccan Queen corridor diagram: solid mapped sections, dashed approximate connectors, simulated train marker">
 <g fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
 {geoSegments.map(s=><polyline key={s.index} points={s.points.map(p=>x(p.x)+','+z(p.z)).join(' ')} stroke={s.source==='osm'?'#c6f279':'#929e93'} strokeDasharray={s.source==='osm'?undefined:'4 5'}/>)}
 </g><circle cx={x(p.x)} cy={z(p.z)} r="5" fill="#c6f279" stroke="#18221b" strokeWidth="2"/>
 <text x={x(pune.x)-4} y={z(pune.z)-5} textAnchor="end">Pune</text><text x={x(mumbai.x)+3} y={z(mumbai.z)+10}>Mumbai</text>
 </svg><div className="map-legend"><span><i/> Mapped rail</span><span><i/> Approximate</span></div></div>;
}
