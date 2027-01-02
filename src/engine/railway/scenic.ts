import {store} from './choice';
import {bridges,LANDMARKS} from './structures';
import {metersAtKm,kmAtMeters,poseAtMeters} from './geography';
// Well-known places beside the line. Names and positions come from the map, written by scripts/geo-processing/build_scenic.py.
export type {ScenicFile} from './choice';
export const scenic=store.railvishwaScenic;
export type PlaceKind='river'|'lake'|'fall'|'fort'|'peak'|'viaduct'|'tunnel';
/** `m` is the nearest point of the line; `from` and `to` are the ends of what the line crosses or runs through. */
export type ScenicPlace={kind:PlaceKind;m:number;x:number;z:number;en:string;mr:string;from?:number;to?:number};
export const places:ScenicPlace[]=[...(scenic?.places??[]).map(([kind,m,x,z,en,mr,from,to])=>({kind:kind as PlaceKind,m,x,z,en,mr,from,to})),
 ...bridges.filter(b=>b.known).map(b=>({kind:'viaduct' as const,m:(b.from+b.to)/2,x:0,z:0,en:LANDMARKS[b.known!][1],mr:LANDMARKS[b.known!][0],from:b.from,to:b.to}))].sort((a,b)=>a.m-b.m);
/** How far a place beside the line is, and on which side of a train going along it. */
export function beside(p:ScenicPlace){const o=poseAtMeters(p.m),dx=p.x-o.x,dz=p.z-o.z;return {away:Math.hypot(dx,dz),side:dx*Math.cos(o.heading)-dz*Math.sin(o.heading)>0?'right':'left'} as const;}
/** From how far before and after its nearest point a place beside the line is named. */
const seen=(away:number)=>Math.min(2300,500+away*.5);
/** The place to name for a train that reaches from `tail` to `nose`. What it crosses comes before what it passes. */
export function placeAt(m:number,tail:number,nose:number):ScenicPlace|undefined{
 const on=places.find(p=>p.from!==undefined&&nose>p.from-60&&tail<p.to!);if(on)return on;
 let best:ScenicPlace|undefined,least=Infinity;for(const p of places){if(p.from!==undefined)continue;const d=Math.abs(p.m-m);if(d<seen(beside(p).away)&&d<least){least=d;best=p;}}return best;
}
/** Where a ride to a place begins, in kilometres: a little before it comes into view. */
export const rideTo=(p:ScenicPlace)=>{const m=p.from!==undefined?p.from-900:p.m-Math.min(1500,seen(beside(p).away)*.7);return Math.max(0,kmAtMeters(Math.max(metersAtKm(0),m)));};
