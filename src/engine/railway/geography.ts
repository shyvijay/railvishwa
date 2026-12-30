import corridor from './data/corridor.json';
import dem from './data/elevation.json';

export type GeoPoint={lat:number;lon:number;node?:number;way?:number;feature?:string};
type Segment={from:string;to:string;startKm:number;endKm:number;source:string;points:GeoPoint[];lengthM:number};
export const geoData=corridor;
export const elevationData=dem;
const {lat0,lon0,metersLat,metersLon}=corridor.projection;
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
export function project(lat:number,lon:number){return {x:(lon-lon0)*metersLon,z:(lat-lat0)*metersLat};}
export function unproject(x:number,z:number){return {lat:lat0+z/metersLat,lon:lon0+x/metersLon};}
type Vec={x:number;z:number};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
let cumulative=0;
export const geoSegments=(corridor.segments as Segment[]).map((seg,index)=>{
 const points=seg.points.map(p=>({...p,...project(p.lat,p.lon)}));const distances=[0];
 for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const length=distances.at(-1)!;const startM=cumulative;cumulative+=length;
 return {...seg,index,points,distances,length,startM,endM:cumulative};
});
export const totalGeometryM=cumulative;
export const mappedGeometryM=geoSegments.filter(s=>s.source==='osm').reduce((sum,s)=>sum+s.length,0);
export function segmentAtKm(km:number){return geoSegments.find(s=>km<s.endKm)??geoSegments.at(-1)!;}
export function metersAtKm(km:number){const s=segmentAtKm(clamp(km,0,192));return s.startM+s.length*clamp((km-s.startKm)/(s.endKm-s.startKm),0,1);}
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
const centerRows=dem.rows.filter(r=>typeof r.samples[3]?.[2]==='number').map(r=>({km:r.km,m:metersAtKm(r.km),y:r.samples[3][2] as number,segment:r.segment}));
for(const row of dem.rows)for(const [lat,lon,y] of row.samples){if(typeof y!=='number'||!Number.isFinite(y))continue;const p=project(lat!,lon!),k=key(p.x,p.z),bucket=cells.get(k)??[];bucket.push({...p,y});cells.set(k,bucket);}
export const demSampleCount=[...cells.values()].reduce((n,c)=>n+c.length,0);
export function gradeAtMeters(m:number){
 const segment=position(m).segment.index;const same=centerRows.filter(r=>r.segment===segment);if(!same.length)return 0;
 const at=clamp(m,same[0].m,same.at(-1)!.m);
 let j=same.findIndex(r=>r.m>=at);if(j<0)j=same.length-1;if(j===0)return same[0].y;
 const a=same[j-1],b=same[j],t=clamp((at-a.m)/Math.max(1,b.m-a.m),0,1);
 // Conservative centerline height smoothing. Not an engineering rail grade.
 const smooth=(i:number)=>{const p=same[Math.max(0,i-1)],q=same[Math.min(same.length-1,i+1)];return (p.y+2*same[i].y+q.y)/4;};
 return lerp(smooth(j-1),smooth(j),t);
}
export type GeoPose={x:number;y:number;z:number;heading:number;km:number;source:string;feature:string};
export function poseAtMeters(m:number):GeoPose{
 const p=position(m),a=position(Math.max(0,m-5)),b=position(Math.min(totalGeometryM,m+5));
 return {x:p.x,z:p.z,y:gradeAtMeters(m),heading:Math.atan2(b.x-a.x,b.z-a.z),km:kmAtMeters(m),source:p.segment.source,feature:p.feature};
}
export function poseAtKm(km:number){return poseAtMeters(metersAtKm(km));}
export function relativePose(p:GeoPose,origin:GeoPose){const dx=p.x-origin.x,dz=p.z-origin.z,c=Math.cos(origin.heading),s=Math.sin(origin.heading);return {x:dx*c-dz*s,y:p.y-origin.y,z:dx*s+dz*c,yaw:p.heading-origin.heading};}
export function terrainElevation(x:number,z:number,fallback:number):{height:number;sampled:boolean}{
 const ix=Math.floor(x/cellSize),iz=Math.floor(z/cellSize);const near:{d:number;y:number}[]=[];
 for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)for(const p of cells.get(`${ix+dx},${iz+dz}`)??[]){const d=(p.x-x)**2+(p.z-z)**2;if(d<1)return {height:p.y,sampled:true};if(d<1_200**2)near.push({d,y:p.y});}
 near.sort((a,b)=>a.d-b.d);if(!near.length){let closest=Infinity,height=fallback;for(const bucket of cells.values())for(const p of bucket){const d=(p.x-x)**2+(p.z-z)**2;if(d<closest){closest=d;height=p.y;}}return {height,sampled:false};}
 let sum=0,weight=0;for(const p of near.slice(0,8)){const w=1/Math.max(10,p.d);sum+=p.y*w;weight+=w;}
 return {height:sum/weight,sampled:near[0].d<600**2};
}
// Short sampled segments indexed spatially for rail-bed clearance. Rendering terrain
// deliberately cuts away a small visual corridor, not a surveyed cutting or tunnel.
const trackCells=new Map<string,{a:Vec;b:Vec;ma:number;mb:number}[]>();
for(const seg of geoSegments)if(seg.source==='osm'){
 for(let m=seg.startM;m<seg.endM;m+=20){const mb=Math.min(seg.endM-.0001,m+20),a=position(m+.0001),b=position(mb),k=key((a.x+b.x)/2,(a.z+b.z)/2),bucket=trackCells.get(k)??[];bucket.push({a,b,ma:m,mb});trackCells.set(k,bucket);}
}
export function groundHeight(x:number,z:number,fallback:number){
 const h=terrainElevation(x,z,fallback).height;
 const ix=Math.floor(x/cellSize),iz=Math.floor(z/cellSize);let best=Infinity,bestM=0;
 for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const p of trackCells.get(`${ix+dx},${iz+dz}`)??[]){
  const vx=p.b.x-p.a.x,vz=p.b.z-p.a.z,t=clamp(((x-p.a.x)*vx+(z-p.a.z)*vz)/Math.max(.01,vx*vx+vz*vz),0,1);
  const d=Math.hypot(x-p.a.x-vx*t,z-p.a.z-vz*t);
  if(d<best){best=d;bestM=lerp(p.ma,p.mb,t);}
 }
 if(best<28){const t=clamp((28-best)/18,0,1),grade=gradeAtMeters(bestM)-.3;return lerp(h,Math.min(h,grade),t);}
 return h;
}
export function geographyStatus(km:number){const segment=segmentAtKm(km);const pose=poseAtKm(km);const location=unproject(pose.x,pose.z);const demReady=centerRows.some(r=>r.segment===segment.index&&Math.abs(r.km-km)<1.0);return {...location,elevation:demReady?pose.y:null,mapped:segment.source==='osm',demReady,feature:pose.feature};}
