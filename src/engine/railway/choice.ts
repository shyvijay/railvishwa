import {DECCAN_MAPPED,TRAINS,type TrainInfo} from './trains';
// Choosing the train. This must happen once, before any other part of the engine loads: `prepare` fetches the
// line, and every module reads it from active.ts as it starts. Choosing another train loads the page again.
/** One file from public/routes, written by scripts/geo-processing/build_lines.py. Metres throughout. */
export type Landmark='chenab'|'anji'|'pamban';
export type LineFile={lat0:number;lon0:number;metersLon:number;length:number;/** Steps from point to point, in decimetres. */points:number[];stations:[number,string,string,string][];tunnels:[number,number][];/** From, to, drop, 1 over a mapped river, and the name of a bridge with a model of its own. */bridges:[number,number,number,number,Landmark?][];/** Height of the line every 100 m, in decimetres. */profile:number[];grids:{step:number;tiles:number[]}[]};
export type Chosen={info:TrainInfo;file:LineFile};
/** Places beside a line, written by scripts/geo-processing/build_scenic.py: kind, nearest point of the line, x and z on the map, names, and the ends of what it crosses. */
export type ScenicFile={places:[string,number,number,number,string,string,number?,number?][];/** Waterfalls, x and z. */falls:[number,number][];/** Tiles of the shorelines in the .water.bin file. */tiles:number[]};
export const store=globalThis as typeof globalThis&{railvishwaTrain?:Chosen;railvishwaScenic?:ScenicFile};
/** Name of the files that hold a train's line. */
const KNOWN=[DECCAN_MAPPED,...TRAINS];
export const lineOf=(id:string)=>KNOWN.find(t=>t.id===id)?.line??id;
export const isTrain=(id:string|null)=>KNOWN.some(t=>t.id===id);
/** The same line from its other end. The heights beside it lie on the map, so they stay as they are. */
export function turned(f:LineFile):LineFile{
 const n=f.points.length/2,L=f.length,end=Math.round(L),points=new Array<number>(n*2);let x=0,z=0;for(let i=0;i<n;i++){x+=f.points[i*2];z+=f.points[i*2+1];}
 points[0]=x;points[1]=z;for(let i=1;i<n;i++){points[i*2]=-f.points[(n-i)*2];points[i*2+1]=-f.points[(n-i)*2+1];}
 const every=100,height=(m:number)=>{const k=Math.min(f.profile.length-1,Math.max(0,m/every)),i=Math.min(f.profile.length-2,Math.floor(k));return f.profile[i]+(f.profile[i+1]-f.profile[i])*(k-i);};
 return {...f,points,stations:f.stations.map(([m,...names]):LineFile['stations'][number]=>[end-m,...names]).reverse(),tunnels:f.tunnels.map(([a,b]):[number,number]=>[end-b,end-a]).reverse(),
  bridges:f.bridges.map(([a,b,...rest]):LineFile['bridges'][number]=>[end-b,end-a,...rest]).reverse(),profile:f.profile.map((_,i)=>height(L-i*every))};
}
/** Places keep their spot on the map; only their distance along the line changes. */
export function turnedScenic(s:ScenicFile,length:number):ScenicFile{const end=Math.round(length);return {...s,places:s.places.map(([kind,m,x,z,en,mr,a,b]):ScenicFile['places'][number]=>a===undefined?[kind,end-m,x,z,en,mr]:[kind,end-m,x,z,en,mr,end-b!,end-a]).reverse()};}
export function choose(id:string,file:LineFile){const info=KNOWN.find(t=>t.id===id)!;store.railvishwaTrain={info,file:info.back?turned(file):file};}
export async function prepare(id:string|null){
 const wanted=isTrain(id)?id!:DECCAN_MAPPED.id,of=lineOf(wanted);
 // Without the scenic file the ride still works, only without names and mapped water.
 const extra=fetch(`/routes/${of}.scenic.json`).then(r=>r.ok?r.json() as Promise<ScenicFile>:undefined).catch(()=>undefined);
 const r=await fetch(`/routes/${of}.json`).catch(()=>undefined);
 if(!r?.ok){if(wanted===DECCAN_MAPPED.id)return;throw new Error('The line could not be loaded');} // the Deccan Queen also has a track of its own
 const file=await r.json() as LineFile,s=await extra;choose(wanted,file);store.railvishwaScenic=s&&(store.railvishwaTrain!.info.back?turnedScenic(s,file.length):s);
}
