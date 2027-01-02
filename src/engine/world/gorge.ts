import {poseAtMeters} from '../railway/geography';
import {bridges,type Span} from '../railway/structures';
import {places} from '../railway/scenic';
import {clamp,fbm,mix,smooth} from './noise';
// The gorge of the Dudhsagar Falls. Where it lies, how high it climbs and how deep the valley goes are measured; but heights
// taken from space smooth a narrow gorge out. So the same heights are drawn closer together here, which makes the walls as
// steep as photographs show them. The streams are drawn after photographs, not surveyed.
/** `x`, `z` is the middle of the viaduct; the unit vector points into the hill. */
export type Gorge={bridge:Span;x:number;z:number;y:number;ux:number;uz:number};
export const gorge:Gorge|undefined=places.filter(p=>p.en==='Dudhsagar Falls').flatMap(p=>{
 const bridge=bridges.find(b=>Math.abs((b.from+b.to)/2-p.m)<900&&b.arch&&b.to-b.from>60);if(!bridge)return [];
 const o=poseAtMeters((bridge.from+bridge.to)/2),l=Math.hypot(58,425);return [{bridge,x:o.x,z:o.z,y:o.y,ux:58/l,uz:425/l}];})[0];
/** A place in the gorge: `a` to the right of someone who looks up at the falls from the valley, `b` into the hill. */
export const inGorge=(g:Gorge,x:number,z:number)=>{const dx=x-g.x,dz=z-g.z;return {a:dx*g.uz-dz*g.ux,b:dx*g.ux+dz*g.uz};};
export const fromGorge=(g:Gorge,a:number,b:number)=>({x:g.x+g.uz*a+g.ux*b,z:g.z-g.ux*a+g.uz*b});
/** Where the measured height for a place is read, how much deeper the stream has cut, and how far the gorge's own shape counts there. */
export function narrowed(x:number,z:number):{x:number;z:number;cut:number;share:number}|undefined{
 if(!gorge)return undefined;const {a,b}=inGorge(gorge,x,z),off=Math.abs(a);if(off>420||b<-640||b>1050)return undefined;
 const near=1-smooth(210,420,off),up=205*smooth(20,250,b)*(1-smooth(300,1000,b))+62*smooth(38,150,off)*smooth(20,110,b)*(1-smooth(250,430,b)),down=110*smooth(-10,-125,b)*(1-smooth(-160,-600,b));
 return {...fromGorge(gorge,a,b+(up-down)*near),cut:20*(1-smooth(16,85,off))*smooth(-14,-115,b)*(1-smooth(-190,-600,b)),share:near*smooth(-420,-260,b)*(1-smooth(420,600,b))};
}
/** One stream: how far in (as a share of the whole), how far to the side, and half its width. */
type Stream=[number,number,number][];
/** One of the two falls: foot and depth along the gorge, half the width of its hollow, its streams and the number of its steps. */
export type Plan={foot:number;deep:number;reach:number;steps:number;streams:Stream[]};
/** Above the viaduct: separate streams from a wide brink that run together into one just behind the arches. */
export const UPPER:Plan={foot:18,deep:350,reach:152,steps:6.5,streams:[
 [[0,0,14],[.10,-2,14],[.2,-10,11],[.33,-30,9.5],[.47,-54,8],[.6,-73,9.5],[.72,-88,13],[.82,-95,18]],
 [[.10,2,8],[.22,4,7.5],[.34,-2,6.5],[.47,-13,6],[.6,-15,9],[.7,-26,15],[.82,-40,25]],
 [[.16,6,4],[.28,17,3.6],[.40,21,3],[.52,9,3],[.64,6,3.5],[.74,-10,7]],
 [[.30,-22,2],[.44,-34,2.4],[.56,-38,2.2],[.70,-58,5]],
 [[.06,5,9],[.18,24,9],[.31,47,9],[.45,66,8.5],[.57,80,8],[.67,88,6.5]]]};
/** Below it: one stream that plunges past dark rock into the valley. */
export const LOWER:Plan={foot:-142,deep:142,reach:58,steps:2.6,streams:[[[0,36,14],[.2,31,12.5],[.45,20,10],[.7,8,8.5],[.88,0,8],[1,0,7]]]};
/** Middle and half width of a stream at a share of the way in, if it runs there. */
export function streamAt(s:Stream,q:number):[number,number]|undefined{const n=s.length-1;if(q<s[0][0]||q>s[n][0])return undefined;let k=0;while(k<n-1&&q>s[k+1][0])k++;const t=(q-s[k][0])/(s[k+1][0]-s[k][0]),e=t*t*(3-2*t)*.5+t*.5;return [mix(s[k][1],s[k+1][1],e)+(s===LOWER.streams[0]?4:13)*smooth(.02,.16,q)*(1-smooth(.85,1,q))*(fbm(q*9,s[0][1]+s[n][1],3,1705)+.5*fbm(q*34,s[0][1]-s[n][1],2,1707)),mix(s[k][2],s[k+1][2],t)];}
/** Half the width of the hollow at a depth. */
export const halfWidth=(p:Plan,b:number,round:number)=>p.reach*Math.max(0,1-clamp(b/p.deep)**round)**(1/round);
/** How far a place is from falling water (negative: in it), and how much bare rock shows there, 0 to 1. The forest holds the rest. */
export function rockAt(p:Plan,a:number,b:number):{gap:number;bare:number;/** Between two streams. */between:number}{
 const q=clamp(b/p.deep);let gap=1e3,left=-1e3,right=1e3;
 for(const s of p.streams){const n=s.length-1,c=clamp(q,s[0][0],s[n][0]),[m,w]=streamAt(s,c)!,d=Math.hypot(Math.max(0,Math.abs(a-m)-w),(q-c)*p.deep)-(c===q?Math.max(0,w-Math.abs(a-m)):0);gap=Math.min(gap,d);if(c===q){if(m<=a)left=Math.max(left,m);else right=Math.min(right,m);}}
 const between=left>-900&&right<900?smooth(3,14,gap):0;
 // The left flank is a bare face, with the forest further out; on the right trees stand close to the water.
 const nearest=between?gap*.3:a<(p===UPPER?-30:0)||p===LOWER&&a<20?gap*.27:gap,ragged=6*fbm(a/17+7,b/17,3,1703);
 return {gap,between,bare:(1-smooth(7,19,nearest+ragged))*(1-smooth(.80,.95,Math.abs(a)/Math.max(1,halfWidth(p,b,2.6))))};
}
/** Whether trees leave a place free: bare rock, and the water on its way from one fall to the next and down the valley. */
export function openAt(x:number,z:number):boolean{
 if(!gorge)return false;const {a,b}=inGorge(gorge,x,z);if(Math.abs(a)>160||b<-430||b>380)return false;
 if(b>-30&&b<=24)return Math.abs(a)<20;if(b<=LOWER.foot)return Math.abs(a-runAt(b))<24;
 const p=b>0?UPPER:LOWER,d=b-p.foot,r=rockAt(p,a,d);return r.gap<5||Math.abs(a)<halfWidth(p,d,2.6)&&r.bare>.3;
}
/** Middle of the torrent below the lower fall. */
export const runAt=(b:number)=>36+Math.sin((b-LOWER.foot)*.03)*9-8*smooth(-142,-300,b);
/** Between these falls the river is a torrent on a slope: it has no level surface and no shore. */
export const torrent=(x:number,z:number)=>{if(!gorge)return false;const {a,b}=inGorge(gorge,x,z);return Math.abs(a)<420&&b>-640&&b<1050;};
