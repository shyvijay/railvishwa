import corridor from './data/corridor.json';
import dem from './data/elevation.json';

import {chosen} from './active';
import {route} from './route';

export type GeoPoint={lat:number;lon:number;node?:number;way?:number;feature?:string};
type Segment={from:string;to:string;startKm:number;endKm:number;source:string;points:GeoPoint[];lengthM:number};
export const geoData=corridor;
const file=chosen?.file;
export const elevationData=dem;
const {lat0,lon0,metersLat,metersLon}=file?{lat0:file.lat0,lon0:file.lon0,metersLat:111195,metersLon:file.metersLon}:corridor.projection;
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
export function project(lat:number,lon:number){return {x:(lon-lon0)*metersLon,z:(lat-lat0)*metersLat};}
export function unproject(x:number,z:number){return {lat:lat0+z/metersLat,lon:lon0+x/metersLon};}
type Vec={x:number;z:number};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
/** The extracted graph path doubles back along two sidings. A train cannot, so drop those points. */
export function withoutSpurs<T extends Vec>(input:T[]):T[]{
 const points=input.slice();
 for(let i=1;i<points.length-1;){
  const a=points[i-1],b=points[i],c=points[i+1],ux=b.x-a.x,uz=b.z-a.z,vx=c.x-b.x,vz=c.z-b.z;
  if((ux*vx+uz*vz)/Math.max(1e-6,Math.hypot(ux,uz)*Math.hypot(vx,vz))<-.5){points.splice(i,1);i=Math.max(1,i-1);}else i++;
 }
 return points;
}
let cumulative=0;
/** The chosen line as one mapped piece. */
function mapped(f:NonNullable<typeof file>):Segment[]{
 const points:GeoPoint[]=[];let x=0,z=0,run=0,t=0,b=0;
 for(let i=0;i<f.points.length;i+=2){const dx=f.points[i]/10,dz=f.points[i+1]/10;x+=dx;z+=dz;const step=i?Math.hypot(dx,dz):0,mid=run+step/2;run+=step;while(t<f.tunnels.length&&f.tunnels[t][1]<mid)t++;while(b<f.bridges.length&&f.bridges[b][1]<mid)b++;
  points.push({...unproject(x,z),feature:f.tunnels[t]?.[0]<mid?'tunnel':f.bridges[b]?.[0]<mid?'bridge':'rail'});}
 return [{from:route.points[0].name,to:route.points.at(-1)!.name,startKm:0,endKm:route.distance,source:'osm',points,lengthM:run}];
}
export const geoSegments=(file?mapped(file):corridor.segments as Segment[]).map((seg,index)=>{
 const points=withoutSpurs(seg.points.map(p=>({...p,...project(p.lat,p.lon)})));const distances=[0];
 for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const length=distances.at(-1)!;const startM=cumulative;cumulative+=length;
 return {...seg,index,points,distances,length,startM,endM:cumulative};
});
export const totalGeometryM=cumulative;
export const mappedGeometryM=geoSegments.filter(s=>s.source==='osm').reduce((sum,s)=>sum+s.length,0);
export function segmentAtKm(km:number){return geoSegments.find(s=>km<s.endKm)??geoSegments.at(-1)!;}
export function metersAtKm(km:number){const s=segmentAtKm(clamp(km,0,route.distance));return s.startM+s.length*clamp((km-s.startKm)/(s.endKm-s.startKm),0,1);}
export function kmAtMeters(m:number){const s=geoSegments.find(s=>m<s.endM)??geoSegments.at(-1)!;return lerp(s.startKm,s.endKm,clamp((m-s.startM)/s.length,0,1));}
function position(m:number){
 const s=geoSegments.find(s=>m<s.endM)??geoSegments.at(-1)!;const local=clamp(m-s.startM,0,s.length);
 let low=0,high=s.distances.length-1;while(high-low>1){const mid=(low+high)>>1;if(s.distances[mid]<=local)low=mid;else high=mid;}
 const a=s.points[low],b=s.points[high],t=clamp((local-s.distances[low])/Math.max(.001,s.distances[high]-s.distances[low]),0,1);
 return {x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),segment:s,feature:b.feature??'rail'};
}
type Sample={x:number;z:number;y:number};
const cells=new Map<string,Sample[]>(),cellSize=400;
const key=(x:number,z:number)=>`${Math.floor(x/cellSize)},${Math.floor(z/cellSize)}`;
const centerRows=file?file.profile.map((y,i)=>({km:i/10,m:i*100,y:y/10,segment:0})):dem.rows.filter(r=>typeof r.samples[3]?.[2]==='number').map(r=>({km:r.km,m:metersAtKm(r.km),y:r.samples[3][2] as number,segment:r.segment}));
if(!file)for(const row of dem.rows)for(const [lat,lon,y] of row.samples){if(typeof y!=='number'||!Number.isFinite(y))continue;const p=project(lat!,lon!),k=key(p.x,p.z),bucket=cells.get(k)??[];bucket.push({...p,y});cells.set(k,bucket);}
export const demSampleCount=[...cells.values()].reduce((n,c)=>n+c.length,0);
// One continuous centre line, sampled every ten metres. The map's vertices are tens of metres
// apart, so the line is smoothed; approximate connectors get wide curves at their corners.
const STEP=10,count=Math.floor(totalGeometryM/STEP)+1;
export const line={step:STEP,count,x:new Float64Array(count),y:new Float64Array(count),z:new Float64Array(count)};
{
 const known=[...centerRows.map(r=>({m:r.m,y:r.y})),...(file?[]:[[0,560],[34,600],[92,55],[119,25],[192,8]] as [number,number][]).map(([km,y])=>({m:metersAtKm(km),y}))].sort((a,b)=>a.m-b.m);
 let k=0;const x=new Float64Array(count),y=new Float64Array(count),z=new Float64Array(count),wide=new Float64Array(count);
 for(let i=0;i<count;i++){
  const m=Math.min(totalGeometryM-.001,i*STEP),p=position(m),s=p.segment;x[i]=p.x;z[i]=p.z;
  while(k<known.length-2&&known[k+1].m<m)k++;
  const a=known[k],b=known[k+1];y[i]=lerp(a.y,b.y,clamp((m-a.m)/Math.max(1,b.m-a.m),0,1));
  wide[i]=s.source==='osm'?0:clamp(Math.min(m-s.startM+(s.index&&geoSegments[s.index-1].source!=='osm'?900:0),s.endM-m+(geoSegments[s.index+1]?.source==='anchor'?900:0))/900,0,1);
 }
 const blur=(src:Float64Array,out:Float64Array,radius:(i:number)=>number)=>{for(let i=0;i<count;i++){
  const r=Math.min(Math.round(radius(i)),i,count-1-i);let sum=0,weight=0;
  for(let d=-r;d<=r;d++){const w=1-Math.abs(d)/(r+1);sum+=src[i+d]*w;weight+=w;}out[i]=sum/weight;
 }};
 const r=(i:number)=>5+wide[i]*55;blur(x,line.x,r);blur(z,line.z,r);
 // SRTM reads cliffs and tunnel roofs beside the line. Hold the climb to 1 in 37, the real ruling grade.
 const high=y.slice(),low=y.slice(),rise=STEP/37;
 for(let i=1;i<count;i++){high[i]=Math.max(high[i],high[i-1]-rise);low[i]=Math.min(low[i],low[i-1]+rise);}
 for(let i=count-2;i>=0;i--){high[i]=Math.max(high[i],high[i+1]-rise);low[i]=Math.min(low[i],low[i+1]+rise);}
 for(let i=0;i<count;i++)y[i]=(high[i]+low[i])/2;
 blur(y,line.y,()=>45);
 // Where mapped and approximate pieces meet at an angle, ease the joint until a train could take it.
 for(let pass=0;pass<600;pass++){
  const ease=new Set<number>();
  for(let i=2;i<count-2;i++){const ax=line.x[i]-line.x[i-2],az=line.z[i]-line.z[i-2],bx=line.x[i+2]-line.x[i],bz=line.z[i+2]-line.z[i];if(Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz))>.115)for(let k=Math.max(1,i-14);k<=Math.min(count-2,i+14);k++)ease.add(k);}
  if(!ease.size)break;
  for(const f of [line.x,line.z]){const next=[...ease].map(i=>[i,f[i]*.5+(f[i-1]+f[i+1])*.25]);for(const [i,v] of next)f[i]=v;}
 }
}
function onLine(m:number){
 // Beyond either terminus the line carries on straight, so the whole train has track under it.
 const u=m/STEP,i=clamp(Math.floor(u),0,count-2),t=u-i;
 return {x:lerp(line.x[i],line.x[i+1],t),y:lerp(line.y[i],line.y[i+1],t),z:lerp(line.z[i],line.z[i+1],t)};
}
export type GeoPose={x:number;y:number;z:number;heading:number;/** Climb of the track, as an angle: positive when it rises ahead. */pitch:number;km:number;source:string;feature:string};
export function poseAtMeters(m:number):GeoPose{
 const p=onLine(m),a=onLine(m-6),b=onLine(m+6),raw=position(m);
 return {...p,heading:Math.atan2(b.x-a.x,b.z-a.z),pitch:Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),km:kmAtMeters(m),source:raw.segment.source,feature:raw.feature};
}
export function poseAtKm(km:number){return poseAtMeters(metersAtKm(km));}
export function relativePose(p:GeoPose,origin:GeoPose){const dx=p.x-origin.x,dz=p.z-origin.z,c=Math.cos(origin.heading),s=Math.sin(origin.heading);return {x:dx*c-dz*s,y:p.y-origin.y,z:dx*s+dz*c,yaw:p.heading-origin.heading,pitch:p.pitch};}
/** Writes the placement of one vehicle: turned by `yaw`, its nose raised by `pitch`. Rows are the vehicle's own axes. */
export function setVehicle(out:Float32Array,at:number,x:number,y:number,z:number,yaw:number,pitch:number){
 const c=Math.cos(yaw),n=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch),m=[c,0,-n,0,-n*v,u,-c*v,0,n*u,v,c*u,0,x,y,z,1];for(let i=0;i<16;i++)out[at+i]=m[i];
}
export function terrainElevation(x:number,z:number,fallback:number):{height:number;sampled:boolean}{
 const ix=Math.floor(x/cellSize),iz=Math.floor(z/cellSize);const near:{d:number;y:number}[]=[];
 for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)for(const p of cells.get(`${ix+dx},${iz+dz}`)??[]){const d=(p.x-x)**2+(p.z-z)**2;if(d<1)return {height:p.y,sampled:true};if(d<1_200**2)near.push({d,y:p.y});}
 near.sort((a,b)=>a.d-b.d);if(!near.length){let closest=Infinity,height=fallback;for(const bucket of cells.values())for(const p of bucket){const d=(p.x-x)**2+(p.z-z)**2;if(d<closest){closest=d;height=p.y;}}return {height,sampled:false};}
 let sum=0,weight=0;for(const p of near.slice(0,8)){const w=1/Math.max(10,p.d);sum+=p.y*w;weight+=w;}
 return {height:sum/weight,sampled:near[0].d<600**2};
}
export function geographyStatus(km:number){const segment=segmentAtKm(km);const pose=poseAtKm(km);const location=unproject(pose.x,pose.z);const demReady=centerRows.some(r=>r.segment===segment.index&&Math.abs(r.km-km)<1.0);return {...location,elevation:demReady?pose.y:null,mapped:segment.source==='osm',demReady,feature:pose.feature};}

// Metres really covered along the drawn centre line. Published distances are rounded and smoothing shortens corners,
// so speed has to be worked out on this length for the view to move as fast as the speed shown.
const covered=new Float64Array(count);for(let i=1;i<count;i++)covered[i]=covered[i-1]+Math.hypot(line.x[i]-line.x[i-1],line.z[i]-line.z[i-1]);
export function trackAtKm(km:number){const m=metersAtKm(km)/STEP,i=Math.min(count-2,Math.floor(m));return covered[i]+(covered[i+1]-covered[i])*(m-i);}
export function kmAtTrack(d:number){let a=0,b=count-1;while(b-a>1){const c=(a+b)>>1;if(covered[c]<=d)a=c;else b=c;}return kmAtMeters((a+(d-covered[a])/(covered[b]-covered[a]))*STEP);}
