import {geoSegments,poseAtMeters,kmAtMeters} from './geography';
import {chosen,lineId,region,inGhats,inCity} from './active';
import type {Landmark} from './choice';
// Tunnels and bridges, where the map marks them. Lengths and places are real; shapes are not surveyed.
export type Span={kind:'tunnel'|'bridge';from:number;to:number;/** Drop below a bridge, in metres. */depth:number;/** Low creek bridges stand in water. */water:boolean;arch:boolean;/** A bridge drawn from its published sizes. */known?:Landmark;/** The ground below is the measured valley, not one dug to fit. */open?:boolean};
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function read(kind:'tunnel'|'bridge',join:number){
 const out:{from:number;to:number}[]=[];
 for(const s of geoSegments)s.points.forEach((p,i)=>{if(!i||p.feature!==kind)return;const from=s.startM+s.distances[i-1],to=s.startM+s.distances[i],last=out.at(-1);if(last&&from-last.to<join)last.to=to;else out.push({from,to});});
 return out;
}
/** From here the line is at least six tracks wide, and its one short tunnel is left out. */
const WIDE=125000;
const file=chosen?.file;
export const tunnels:Span[]=file?file.tunnels.filter(([a])=>!inCity(kmAtMeters(a))).map(([from,to])=>({from,to,kind:'tunnel',depth:0,water:false,arch:false})):read('tunnel',30).filter(t=>t.to<WIDE).map(t=>({...t,kind:'tunnel',depth:0,water:false,arch:false}));
export const bridges:Span[]=file?file.bridges.map(([from,to,drop,river,known])=>{const km=kmAtMeters(from),water=!!river||known==='chenab',deep=region==='kashmir'||lineId==='11003';return {from,to,kind:'bridge',known,open:deep&&drop>=12,depth:deep&&drop>58?drop:water?Math.min(deep?58:24,Math.max(6,drop)):Math.min(58,Math.max(4,drop,Math.min(14,(to-from)*.12))),water,arch:lineId!=='11003'&&!region&&inGhats(km)&&to-from>34};}):read('bridge',5).filter(b=>b.to-b.from>14).map(b=>{const y=poseAtMeters((b.from+b.to)/2).y,water=y<30;return {...b,kind:'bridge',depth:water?7:Math.min(26,Math.max(5,(b.to-b.from)*.3)),water,arch:y>200&&y<600&&b.to-b.from>34};});
export const spans=[...tunnels,...bridges].sort((a,b)=>a.from-b.from);
/** Spans in order: the search starts at the last one that begins before the place asked about. */
const at=(list:Span[],m:number,margin=0)=>{let a=0,b=list.length;while(a<b){const c=(a+b)>>1;if(list[c].to+margin>m)b=c;else a=c+1;}const s=list[a];return s&&m>s.from-margin?s:undefined;};
export const tunnelAt=(m:number,margin=0)=>at(tunnels,m,margin);
export const bridgeAt=(m:number,margin=0)=>at(bridges,m,margin);
/** 0 at the ends of a bridge, 1 over the gap. */
export function gapAt(b:Span,m:number){const e=Math.min(b.depth*1.5,(b.to-b.from)*.42);return smooth(b.from,b.from+e,m)*(1-smooth(b.to-e,b.to,m));}
/** How far the hill covers the line: it begins behind the portal, further back for coarser ground.
 * `spread` starts the slope earlier beside the portal, so the hillside has no sheer end. */
export function coverAt(t:Span,m:number,coarse:number,spread=0){const e=Math.min(2+coarse*1.5,(t.to-t.from)*.4);return Math.min(smooth(t.from+e-spread,t.from+e+1,m),1-smooth(t.to-e-1,t.to-e+spread,m));}
/** 0 in the open, easing to 1 for a viewer inside a tunnel. */
export const enclosed=(m:number,before=12,after=12)=>tunnels.reduce((v,t)=>m<t.from-before-1||m>t.to+after+1?v:Math.max(v,Math.min(smooth(t.from-before,t.from+3,m),1-smooth(t.to-3,t.to+after,m))),0);
/** Spacing of the lamps along a tunnel wall. */
export const LAMPS=48;
/** How far the water lies below the rails. */
export const surfaceOf=(b:Span)=>b.known==='pamban'?poseAtMeters((b.from+b.to)/2).y:b.known==='chenab'?b.depth-6:file?Math.max(4.3,b.depth-1.7):4.3;
/** Names of the well-known bridges, in Hindi and English. */
export const LANDMARKS:Record<Landmark,[string,string]>={chenab:['चिनाब पुल','Chenab Bridge'],anji:['अंजी खड्ड पुल','Anji Khad Bridge'],pamban:['पांबन पुल','Pamban Bridge']};
/** The middle of a landmark's main part: the crown of the arch, the pylon, the lift span. The line may run it either way. */
export function focusOf(b:Span){const back=!!chosen?.info.back,from=(u:number)=>back?b.to-u:b.from+u;return b.known==='chenab'?from(418.5):b.known==='anji'?from(290):b.known==='pamban'?from(b.to-b.from-470):(b.from+b.to)/2;}
