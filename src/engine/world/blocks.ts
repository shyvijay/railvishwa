import {poseAtMeters,totalGeometryM} from '../railway/geography';
import {region} from '../railway/active';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {lastTrack} from './corridor';
import {SERVICE,SERVICE_HALF,street} from './roads';
import {clamp,noise,random} from './noise';
// How a town is laid out: plots that fill every block of the street grid, and a row of fronts along the road beside the line.
// Generated, not surveyed. Streets run down the middle of x = 16 + 160 n and z = 16 + 192 n.
export const BLOCK=[160,192] as const;
/** Ground kept free from the middle of a street to the first wall: the road, the pavement and a strip for trees. */
const FREE=8;
export const LOT=[24,22] as const,LOTS=[6,8] as const;
/** The kinds of building, by size. Width, depth and height in metres. */
export const SIZES=[[9,7,3.4],[17,14,6.2],[19,14,12.4],[20,15,21.7],[19,16,46.5],[20,18,80.6]] as const;
export type Kind=0|1|2|3|4|5;
export type Lot={a:number;b:number;x:number;z:number};
/** The plot a place lies in, if it is not street. */
export function lotAt(x:number,z:number):Lot|undefined{
 const i=Math.floor((x-16)/BLOCK[0]),j=Math.floor((z-16)/BLOCK[1]),u=Math.floor((x-16-i*BLOCK[0]-FREE)/LOT[0]),v=Math.floor((z-16-j*BLOCK[1]-FREE)/LOT[1]);
 if(u<0||v<0||u>=LOTS[0]||v>=LOTS[1])return undefined;const a=i*LOTS[0]+u,b=j*LOTS[1]+v;return lot(a,b);
}
export function lot(a:number,b:number):Lot{const i=Math.floor(a/LOTS[0]),j=Math.floor(b/LOTS[1]);return {a,b,x:16+i*BLOCK[0]+FREE+(a-i*LOTS[0]+.5)*LOT[0],z:16+j*BLOCK[1]+FREE+(b-j*LOTS[1]+.5)*LOT[1]};}
/** Small parks and playgrounds: a few plots, and now and then a whole corner of a block. */
export const isPark=(l:Lot)=>random(l.a,l.b,311)()<.025||random(Math.floor(l.a/3),Math.floor(l.b/4),313)()<.035;
/** From here up a place is built like a city, without gaps. */
export const DENSE=.5;
/** What stands on a plot: `town` from 0 to 1, `hub` how close a major station is, `low` land near the sea, where the towers are. */
export function kindOf(l:Lot,town:number,hub:number,low:boolean):Kind|null{
 const r=random(l.a,l.b,303),q=r(),k=r();if(town<.12||isPark(l))return null;
 if(town<DENSE)return q<town*1.15+.06?k<.62-town*.5?0:k<.93?1:2:null;
 if(q>.975)return null;
 // Towers stand in groups, where the town has grown upwards.
 const up=noise(l.x/330,l.z/330,71)*1.25+(town-.8)*.9+hub*.45+(k-.5)*.95-(region?.55:low?-.06:.34);
 return up>.98&&low&&!region?5:up>.62?4:up>.14?3:up>-.42?2:1;
}
export type Front={m:number;side:number;x:number;z:number;/** Turn that lays the long side along the line. */a:number;kind:Kind;seed:number};
const STEP=21.5;
/** Middle of the row of fronts, outside the outer track. Their own fronts stand back from the road by a footpath. */
export const ROW=SERVICE+SERVICE_HALF+3.2+7.5;
/** From here outwards the plots of the grid are free of that row. */
export const BEHIND_ROW=ROW+7.5+13;
/** The fronts beside the line between two points. Whether it is town there is checked when they are placed. */
export function frontsBetween(from:number,to:number):Front[]{
 const out:Front[]=[];for(let k=Math.ceil(from/STEP);k*STEP<to;k++){const m=k*STEP;if(m<20||m>totalGeometryM-20||tunnelAt(m,30)||bridgeAt(m,30))continue;
  const p=poseAtMeters(m);for(const e of [-1,1]){const side=e>0?lastTrack(m)+ROW:-ROW,x=p.x+Math.cos(p.heading)*side,z=p.z-Math.sin(p.heading)*side,r=random(k,e+3,317),q=r();if(street(x,z)<15.5)continue;out.push({m,side,x,z,a:p.heading-Math.PI/2,kind:q<.22?1:q<.70?2:3,seed:Math.floor(r()*1e6)});}}
 return out;
}
/** How much the walls of a plot may be stretched to fill it, for a building turned by a quarter or not. */
export const turnable=(k:Kind)=>k<5&&SIZES[k][0]<=LOT[1]-1;
export const jitter=(v:number)=>clamp(.94+.12*v,.94,1.06);
