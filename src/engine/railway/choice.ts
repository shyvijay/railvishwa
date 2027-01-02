import {TRAINS,type TrainInfo} from './trains';
// Choosing the train. This must happen once, before any other part of the engine loads: `prepare` fetches the
// line, and every module reads it from active.ts as it starts. Choosing another train loads the page again.
/** One file from public/routes, written by scripts/geo-processing/build_lines.py. Metres throughout. */
export type LineFile={lat0:number;lon0:number;metersLon:number;length:number;/** Steps from point to point, in decimetres. */points:number[];stations:[number,string,string,string][];tunnels:[number,number][];/** From, to, drop, and 1 over a mapped river. */bridges:[number,number,number,number][];/** Height of the line every 100 m, in decimetres. */profile:number[];grids:{step:number;tiles:number[]}[]};
export type Chosen={info:TrainInfo;file:LineFile};
export const store=globalThis as typeof globalThis&{railvishwaTrain?:Chosen};
/** Name of the files that hold a train's line. */
export const lineOf=(id:string)=>TRAINS.find(t=>t.id===id)?.line??id;
export const isTrain=(id:string|null)=>TRAINS.some(t=>t.id===id);
/** The same line from its other end. The relief stays as it is: its tiles lie on the map, not along the line. */
export function reversed(f:LineFile):LineFile{
 const L=f.length,n=f.points.length/2,points:number[]=[];let x=0,z=0;for(let i=0;i<n;i++){x+=f.points[2*i];z+=f.points[2*i+1];}
 points.push(x,z);for(let i=n-1;i>0;i--)points.push(-f.points[2*i],-f.points[2*i+1]);
 const back=(m:number)=>Math.max(0,L-m),last=f.profile.length-1,height=(m:number)=>{const u=Math.min(last,m/100),i=Math.min(last-1,Math.floor(u));return f.profile[i]+(f.profile[i+1]-f.profile[i])*(u-i);};
 return {...f,points,stations:f.stations.map(([m,...names]):LineFile['stations'][number]=>[back(m),...names]).reverse(),tunnels:f.tunnels.map(([a,b]):[number,number]=>[back(b),back(a)]).reverse(),
  bridges:f.bridges.map(([a,b,drop,river]):LineFile['bridges'][number]=>[back(b),back(a),drop,river]).reverse(),profile:Array.from({length:Math.floor(L/100)+1},(_,i)=>height(L-i*100))};
}
export function choose(id:string,file:LineFile){const info=TRAINS.find(t=>t.id===id)!;store.railvishwaTrain={info,file:info.back?reversed(file):file};}
export async function prepare(id:string|null){
 if(!isTrain(id))return;const r=await fetch(`/routes/${lineOf(id!)}.json`);if(!r.ok)throw new Error('The line could not be loaded');choose(id!,await r.json() as LineFile);
}
