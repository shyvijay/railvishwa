import {TRAINS,type TrainInfo} from './trains';
// Choosing the train. This must happen once, before any other part of the engine loads: `prepare` fetches the
// line, and every module reads it from active.ts as it starts. Choosing another train loads the page again.
/** One file from public/routes, written by scripts/geo-processing/build_lines.py. Metres throughout. */
export type Landmark='chenab'|'anji'|'pamban';
export type LineFile={lat0:number;lon0:number;metersLon:number;length:number;/** Steps from point to point, in decimetres. */points:number[];stations:[number,string,string,string][];tunnels:[number,number][];/** From, to, drop, 1 over a mapped river, and the name of a bridge with a model of its own. */bridges:[number,number,number,number,Landmark?][];/** Height of the line every 100 m, in decimetres. */profile:number[];grids:{step:number;tiles:number[]}[]};
export type Chosen={info:TrainInfo;file:LineFile};
export const store=globalThis as typeof globalThis&{railvishwaTrain?:Chosen};
/** Name of the files that hold a train's line. */
export const lineOf=(id:string)=>TRAINS.find(t=>t.id===id)?.line??id;
export const isTrain=(id:string|null)=>TRAINS.some(t=>t.id===id);
/** The same line from its other end. The heights beside it lie on the map, so they stay as they are. */
export function turned(f:LineFile):LineFile{
 const n=f.points.length/2,L=f.length,end=Math.round(L),points=new Array<number>(n*2);let x=0,z=0;for(let i=0;i<n;i++){x+=f.points[i*2];z+=f.points[i*2+1];}
 points[0]=x;points[1]=z;for(let i=1;i<n;i++){points[i*2]=-f.points[(n-i)*2];points[i*2+1]=-f.points[(n-i)*2+1];}
 const every=100,height=(m:number)=>{const k=Math.min(f.profile.length-1,Math.max(0,m/every)),i=Math.min(f.profile.length-2,Math.floor(k));return f.profile[i]+(f.profile[i+1]-f.profile[i])*(k-i);};
 return {...f,points,stations:f.stations.map(([m,...names]):LineFile['stations'][number]=>[end-m,...names]).reverse(),tunnels:f.tunnels.map(([a,b]):[number,number]=>[end-b,end-a]).reverse(),
  bridges:f.bridges.map(([a,b,...rest]):LineFile['bridges'][number]=>[end-b,end-a,...rest]).reverse(),profile:f.profile.map((_,i)=>height(L-i*every))};
}
export function choose(id:string,file:LineFile){const info=TRAINS.find(t=>t.id===id)!;store.railvishwaTrain={info,file:info.back?turned(file):file};}
export async function prepare(id:string|null){
 if(!isTrain(id))return;const r=await fetch(`/routes/${lineOf(id!)}.json`);if(!r.ok)throw new Error('The line could not be loaded');choose(id!,await r.json() as LineFile);
}
