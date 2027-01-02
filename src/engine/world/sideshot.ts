import {bridges,focusOf,type Span} from '../railway/structures';
import {poseAtMeters} from '../railway/geography';
import {chosen} from '../railway/active';
import {lastTrack} from './corridor';
import type {Land} from './land';
import {gorge} from './gorge';
// The view from beside a bridge while the train crosses it.
/** Shorter bridges get no side view: they are over before the eye settles, and little of the span shows between its banks. */
export const SIDE_MIN=45;
export const sideBridges=bridges.filter(b=>b.to-b.from>=SIDE_MIN);
/** The bridge to watch for an engine at `m`: from just before it until most of the train is across. */
export const watched=(m:number)=>sideBridges.findLast(b=>m>b.from-18&&m<b.to+(b===gorge?.bridge?330:65));
/** Where along the bridge the camera stands: the middle, or level with the train on a long one. */
export const standAt=(b:Span,m:number)=>{if(b.known==='chenab'||b.known==='anji'||b===gorge?.bridge)return focusOf(b);const edge=Math.min(90,(b.to-b.from)/2);return Math.min(b.to-edge,Math.max(b.from+edge,m-25));};
export type Stand={side:number;out:number;y:number;fov?:number};
/** What the camera looks at: the train, or for the two great bridges a point between it and the middle of the arch or the pylon. */
export function aimAt(b:Span,nose:number):{m:number;y:number}{const m=Math.max(b.from-8,Math.min(b.to+4,nose-24));return b===gorge?.bridge?{m:focusOf(b)+(m-focusOf(b))*.12,y:64}:b.known==='chenab'?{m:focusOf(b)+(m-focusOf(b))*.38,y:-48}:b.known==='anji'?{m:focusOf(b)+(m-focusOf(b))*.3,y:22}:{m,y:b.water?1:-1.5};}
const point=(m:number,s:number)=>{const p=poseAtMeters(m);return {x:p.x+Math.cos(p.heading)*s,z:p.z-Math.sin(p.heading)*s,y:p.y};};
/** Above the deck of a tall viaduct, so that the valley shows; otherwise level with it. Picks a spot with a clear view of the deck. The left comes first: other trains pass on the right. */
export function stand(b:Span,land:Pick<Land,'height'>):Stand{
 // At Dudhsagar it looks up from over the valley, with the falls above and below the train.
 if(b===gorge?.bridge){const p=point(focusOf(b),10),q=point(focusOf(b),0);return {side:(p.x-q.x)*gorge.ux+(p.z-q.z)*gorge.uz>0?-1:1,out:240,y:62,fov:1.04};}
 const mid=b.known==='chenab'||b.known==='anji'?focusOf(b):(b.from+b.to)/2,base=point(mid,0).y,len=b.to-b.from,tall=b.depth>24&&!b.water,wish=b.known==='chenab'?400:b.known==='anji'?250:b.known==='pamban'?78:tall?72:Math.min(58,Math.max(34,len*.5));let best:Stand|undefined,least=Infinity;
 for(const side of [-1,1])for(const out of [wish,wish*.8,wish*.62]){
  const at=(d:number)=>side<0?-d:lastTrack(mid)+d,g=point(mid,at(out)),y=Math.max(b.known==='chenab'?-34:b.known==='anji'?16:b.known==='pamban'?2.5:tall?9:b.water?-1.2:-b.depth*.22,land.height(g.x,g.z)-base+3.5);let block=Math.max(0,y-5)*2;
  // Look along lines to three places on the deck.
  for(const u of [-.4,0,.4])for(let k=1;k<9;k++){const t=k/9,q=point(mid+u*len*t,at(out+(3-out)*t));block+=Math.max(0,land.height(q.x,q.z)-base-(y+(1.5-y)*t)+.5);}
  if(b.known==='pamban'&&side===(chosen?.info.back?-1:1))block+=99; // the old bridge stands on that side
  if(block<least-1){least=block;best={side,out,y};}
 }
 return best!;
}
