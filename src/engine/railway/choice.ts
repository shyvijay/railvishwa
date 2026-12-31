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
export function choose(id:string,file:LineFile){store.railvishwaTrain={info:TRAINS.find(t=>t.id===id)!,file};}
export async function prepare(id:string|null){
 if(!isTrain(id))return;const r=await fetch(`/routes/${lineOf(id!)}.json`);if(!r.ok)throw new Error('The line could not be loaded');choose(id!,await r.json() as LineFile);
}
