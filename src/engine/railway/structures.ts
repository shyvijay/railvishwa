import {geoSegments,poseAtMeters} from './geography';
// Tunnels and bridges, where the map marks them. Lengths and places are real; shapes are not surveyed.
export type Span={kind:'tunnel'|'bridge';from:number;to:number;/** Drop below a bridge, in metres. */depth:number;/** Low creek bridges stand in water. */water:boolean;arch:boolean};
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function read(kind:'tunnel'|'bridge',join:number){
 const out:{from:number;to:number}[]=[];
 for(const s of geoSegments)s.points.forEach((p,i)=>{if(!i||p.feature!==kind)return;const from=s.startM+s.distances[i-1],to=s.startM+s.distances[i],last=out.at(-1);if(last&&from-last.to<join)last.to=to;else out.push({from,to});});
 return out;
}
/** From here the line is at least six tracks wide, and its one short tunnel is left out. */
const WIDE=125000;
export const tunnels:Span[]=read('tunnel',30).filter(t=>t.to<WIDE).map(t=>({...t,kind:'tunnel',depth:0,water:false,arch:false}));
export const bridges:Span[]=read('bridge',5).filter(b=>b.to-b.from>14).map(b=>{const y=poseAtMeters((b.from+b.to)/2).y,water=y<30;return {...b,kind:'bridge',depth:water?7:Math.min(26,Math.max(5,(b.to-b.from)*.3)),water,arch:y>200&&y<600&&b.to-b.from>34};});
export const spans=[...tunnels,...bridges].sort((a,b)=>a.from-b.from);
const at=(list:Span[],m:number,margin=0)=>list.find(s=>m>s.from-margin&&m<s.to+margin);
export const tunnelAt=(m:number,margin=0)=>at(tunnels,m,margin);
export const bridgeAt=(m:number,margin=0)=>at(bridges,m,margin);
/** 0 at the ends of a bridge, 1 over the gap. */
export function gapAt(b:Span,m:number){const e=Math.min(b.depth*1.5,(b.to-b.from)*.42);return smooth(b.from,b.from+e,m)*(1-smooth(b.to-e,b.to,m));}
/** How far the hill covers the line: it begins behind the portal, further back for coarser ground.
 * `spread` starts the slope earlier beside the portal, so the hillside has no sheer end. */
export function coverAt(t:Span,m:number,coarse:number,spread=0){const e=Math.min(2+coarse*1.5,(t.to-t.from)*.4);return Math.min(smooth(t.from+e-spread,t.from+e+1,m),1-smooth(t.to-e-1,t.to-e+spread,m));}
/** 0 in the open, easing to 1 for a viewer inside a tunnel. */
export const enclosed=(m:number,before=12,after=12)=>tunnels.reduce((v,t)=>Math.max(v,Math.min(smooth(t.from-before,t.from+3,m),1-smooth(t.to-3,t.to+after,m))),0);
/** 0 to 1 beside a bridge long enough to look at from outside. */
export const crossing=(m:number)=>bridges.reduce((v,b)=>b.to-b.from<50||b.to-b.from>900?v:Math.max(v,Math.min(smooth(b.from-110,b.from-10,m),1-smooth(b.to+10,b.to+110,m))),0);
/** Spacing of the lamps along a tunnel wall. */
export const LAMPS=48;
