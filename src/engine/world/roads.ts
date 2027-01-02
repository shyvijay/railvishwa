import {poseAtMeters,kmAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {inCity,inGhats} from '../railway/active';
import {stationGap,stationMeters} from './stations';
import {lastTrack} from './corridor';
import {CSMT} from './stationplan';
import {random} from './noise';
// Where roads cross the line, and where they lead. Placed by a repeatable pattern: generated scenery, not surveyed roads.
// Streets lie on a grid of 160 by 192 m; out in the country the same lines go on as cart tracks. A road that crosses the
// railway runs on until it meets one of them, so none simply stops.
/** A road beside the line, this far outside the outer track, which every street and track joins. */
export const SERVICE=27,SERVICE_HALF=3.6;
/** The ramps of a flyover begin this far outside the outer track, and are this long. */
export const LEVEL=13,RAMP=128;
/** Distance to the nearest centre line of the street grid. */
export function street(x:number,z:number){const d=(v:number,p:number)=>Math.abs((((v-16+p/2)%p)+p)%p-p/2);return Math.min(d(x,160),d(z,192));}
const clear=(m:number,margin=30)=>!tunnelAt(m,margin)&&!bridgeAt(m,margin);
/** Level crossings on the two-track plains, where a road would cross on the level. */
export const crossings:number[]=[];
for(let k=2;k*2900<totalGeometryM;k++){const m=k*2900+Math.floor(random(k,7,11)()*900)+30,km=kmAtMeters(m);if(!inCity(km)&&!inGhats(km,1,1)&&stationGap(m)>=900&&clear(m,150))crossings.push(m);}
export const crossingAt=(m:number,margin:number)=>crossings.find(c=>Math.abs(c-m)<margin);
const open=(m:number,by:number)=>m>500&&m<totalGeometryM-500&&Math.abs(m-CSMT.m)>650&&clear(m,by);
/** Half-way between two masts, which stand every 60 m. */
const between=(m:number)=>Math.floor(m/60)*60+30,town=(m:number)=>[-400,0,400].every(d=>inCity(kmAtMeters(m+d)));
export const flyovers:number[]=[],footovers:number[]=[];
for(let k=0;k*1800<totalGeometryM;k++){const r=random(k,3,1301),m=between(k*1800+200+r()*700);if(town(m)&&stationGap(m)>330&&open(m,60))flyovers.push(m);}
// Smaller towns have one beside some of their stations.
for(const s of stationMeters){const r=random(Math.round(s.m),9,1303);if(r()>.55)continue;const m=between(s.m+(r()<.5?-1:1)*(430+r()*130));if(!town(m)&&!inGhats(kmAtMeters(m),-1,1)&&stationGap(m)>330&&open(m,60)&&!flyovers.some(f=>Math.abs(f-m)<700))flyovers.push(m);}
flyovers.sort((a,b)=>a-b);
for(let k=0;k*900<totalGeometryM;k++){const m=between(k*900+450);if(town(m)&&stationGap(m)>330&&open(m,30)&&!flyovers.some(f=>Math.abs(f-m)<150))footovers.push(m);}
/** How far out the road at `m` runs on one side: to the first street it meets beyond `least` metres. */
export function reachOf(m:number,side:-1|1,least:number){
 const p=poseAtMeters(m),c=Math.cos(p.heading)*side,s=-Math.sin(p.heading)*side,base=side>0?lastTrack(m):0,x=p.x+c*base,z=p.z+s*base;let best=least+190;
 for(const [v,d,pitch] of [[x,c,160],[z,s,192]] as const){if(Math.abs(d)<.2)continue;const at=v+d*least,n=(at-16)/pitch,line=(d>0?Math.ceil(n):Math.floor(n))*pitch+16;best=Math.min(best,(line-v)/d);}
 return best;
}
export type Road={m:number;kind:'crossing'|'flyover';/** Where it ends, left and right, outside the outer tracks. */left:number;right:number};
const ends=(m:number,kind:Road['kind'],least:number):Road=>({m,kind,left:reachOf(m,-1,least),right:reachOf(m,1,least)});
export const roads:Road[]=[...crossings.map(m=>ends(m,'crossing',62)),...flyovers.map(m=>ends(m,'flyover',LEVEL+RAMP+6))];
export const roadAt=new Map(roads.map(r=>[r.m,r]));
const CELL=400,cells=new Map<string,[number,number,number,number][]>();
for(const r of roads){const p=poseAtMeters(r.m),c=Math.cos(p.heading),s=-Math.sin(p.heading),a=-r.left,b=lastTrack(r.m)+r.right,seg:[number,number,number,number]=[p.x+c*a,p.z+s*a,p.x+c*b,p.z+s*b];
 for(let i=Math.floor((Math.min(seg[0],seg[2])-30)/CELL);i<=(Math.max(seg[0],seg[2])+30)/CELL;i++)for(let j=Math.floor((Math.min(seg[1],seg[3])-30)/CELL);j<=(Math.max(seg[1],seg[3])+30)/CELL;j++){const k=i+','+j,l=cells.get(k);if(l)l.push(seg);else cells.set(k,[seg]);}}
/** Whether a place lies within `by` metres (30 at most) of the middle of a road over or across the line. */
export function onRoad(x:number,z:number,by:number){const l=cells.get(Math.floor(x/CELL)+','+Math.floor(z/CELL));return !!l?.some(([ax,az,bx,bz])=>{const vx=bx-ax,vz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz)));return Math.hypot(x-ax-vx*t,z-az-vz*t)<by;});}
