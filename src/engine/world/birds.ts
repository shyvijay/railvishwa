import {Mesh,VertexData,type Material,type Scene} from '@babylonjs/core';
import {poseAtMeters,relativePose,kmAtMeters,totalGeometryM} from '../railway/geography';
import {inCity,inGhats} from '../railway/active';
import {tunnelAt} from '../railway/structures';
import {stationGap} from './stations';
import {lastTrack} from './corridor';
import type {Land} from './land';
import {random,smooth} from './noise';
// Birds along the line: egrets over the fields, kites over the hills, pigeons and crows in town. Scenery.
export type Flock={kind:'egret'|'kite'|'pigeon'|'crow';m:number;side:number;high:number;count:number;ring:number;seed:number};
export const FLOCKS=240;
/** The flock that belongs to one stretch of the line, if it has one. */
export function flockAt(k:number):Flock|undefined{
 const r=random(k,2,1409),m=k*FLOCKS+r()*150,q=r();if(m<0||m>totalGeometryM||tunnelAt(m,80)||q>.8)return;const km=kmAtMeters(m),town=inCity(km)||stationGap(m)<300,hills=inGhats(km),right=r()<.6;
 const kind=town?q<.5?'pigeon':'crow':hills?'kite':q<.55?'egret':'crow',out=kind==='kite'?38+r()*60:14+r()*30;
 return {kind,m,side:right?lastTrack(m)+out:-out,high:kind==='kite'?26+r()*34:kind==='egret'?7+r()*8:13+r()*13,count:kind==='kite'?2+Math.floor(r()*3):kind==='pigeon'?12+Math.floor(r()*12):kind==='egret'?7+Math.floor(r()*8):4+Math.floor(r()*5),ring:kind==='kite'?34+r()*20:kind==='pigeon'?20+r()*12:kind==='egret'?0:16+r()*14,seed:Math.floor(r()*1e6)};
}
const FLAP={egret:3.1,kite:1.6,pigeon:7.5,crow:4.2},SPAN={egret:2.1,kite:2.7,pigeon:1.15,crow:1.55},SPEED={egret:8,kite:7,pigeon:11,crow:8},TINT={egret:[.92,.92,.88],kite:[.24,.17,.11],pigeon:[.42,.45,.51],crow:[.055,.055,.065]};
/** Where bird `i` of a flock is, from the flock's anchor: along the line, out from it, up, its heading and the angle of its wings. */
export function birdAt(f:Flock,i:number,time:number){
 const r=random(f.seed,i,1411),a=r(),b=r(),c=r(),beat=FLAP[f.kind]*(.9+.2*a)*6.283,rest=f.kind==='kite'?smooth(.55,.8,Math.sin(time*.5+b*6)):f.kind==='egret'?1:.55+.45*smooth(-.4,.3,Math.sin(time*.9+b*6));
 const wing=.16+Math.sin(time*beat+c*6.283)*.80*rest;
 if(!f.ring){ // a loose line, crossing back and forth along the fields
  const run=340,t=(time*SPEED[f.kind]+(f.seed%997))%(2*run),back=t>run,at=back?2*run-t:t,turn=back?Math.PI:0,row=Math.ceil(i/2),e=i%2?1:-1;
  return {m:at-run/2-(back?-1:1)*row*2.8+a*1.5,side:e*row*1.9+b,up:Math.sin(time*.7+c*6)*.5-row*.1,yaw:turn,wing,bank:0};
 }
 const way=f.seed%2?1:-1,ring=f.ring*(.7+.6*a),t=way*(time*SPEED[f.kind]/f.ring+i*(f.kind==='kite'?2.3:.16)+b*.5),x=Math.cos(t)*ring,z=Math.sin(t)*ring;
 return {m:z,side:x,up:(c-.5)*(f.kind==='kite'?22:6)+Math.sin(time*.35+a*6)*1.6,yaw:Math.atan2(-Math.sin(t)*way,Math.cos(t)*way),wing,bank:-way*(f.kind==='kite'?.38:.3)};
}
export function createBirds(scene:Scene,land:Land,mat:Material,low:boolean){
 const CAP=low?90:240,reach=low?480:900;
 // Drawn about half as large again as life: at the speed of a train, true sizes are specks.
 const part=(name:string,pos:number[],idx:number[])=>{const m=new Mesh('bird '+name,scene),d=new VertexData(),nor:number[]=[];VertexData.ComputeNormals(pos,idx,nor);d.positions=pos;d.indices=idx;d.normals=nor.map((v,i)=>i%3===1?Math.abs(v)+.2:v);d.applyToMesh(m);m.material=mat;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);
  const matrix=new Float32Array(CAP*16),color=new Float32Array(CAP*4).fill(1);m.thinInstanceSetBuffer('matrix',matrix,16,false);m.thinInstanceSetBuffer('color',color,4,false);return {m,matrix,color};};
 // One wingspan is 1; the beak points along +z. Each wing has a bend, so the tips trail.
 const wing=(e:number)=>part(e>0?'right wing':'left wing',[0,.02,.15, 0,.02,-.13, e*.24,.06,.18, e*.25,.05,-.12, e*.5,.0,-.08],e>0?[0,2,1,1,2,3,3,2,4]:[0,1,2,1,3,2,3,4,2]);
 const parts=[part('body',[0,.01,.34, .065,.0,.12, -.065,0,.12, .05,.0,-.16, -.05,0,-.16, 0,.075,.05, 0,-.075,.05, .10,.0,-.36, -.10,0,-.36],[0,1,5,0,5,2,1,3,5,2,5,4,3,4,5,0,6,1,0,2,6,1,6,3,2,4,6,3,6,4,3,7,8,3,8,4]),wing(1),wing(-1)];
 const known=new Map<number,{f:Flock;y:number}|null>();
 return {count:0,meshes:parts.map(p=>p.m),update(meters:number,time:number,dusk:number){
  let n=0;if(dusk<.75){const o=poseAtMeters(meters),a=Math.floor((meters-reach)/FLOCKS),b=Math.ceil((meters+reach)/FLOCKS);for(const k of known.keys())if(k<a-1||k>b+1)known.delete(k);
   const here=Math.floor(meters/FLOCKS);for(let j=0;j<=2*Math.max(here-a,b-here)&&n<CAP;j++){const k=here+(j%2?(j+1)/2:-j/2);if(k<a||k>b)continue;let e=known.get(k);if(e===undefined){const f=flockAt(k);if(f){const p=poseAtMeters(f.m);let y=p.y;for(const d of [-60,0,60])y=Math.max(y,land.height(p.x+Math.cos(p.heading)*f.side+Math.sin(p.heading)*d,p.z-Math.sin(p.heading)*f.side+Math.cos(p.heading)*d)+4);e={f,y};}else e=null;known.set(k,e);}
    if(!e)continue;const {f}=e,p=relativePose(poseAtMeters(f.m),o),c=Math.cos(p.yaw),s=Math.sin(p.yaw),size=SPAN[f.kind],t=TINT[f.kind];
    for(let i=0;i<f.count&&n<CAP;i++){const q=birdAt(f,i,time),side=f.side+q.side,x=p.x+c*side+s*q.m,z=p.z-s*side+c*q.m,y=e.y-o.y+f.high+q.up,yaw=p.yaw+q.yaw,C=Math.cos(yaw),S=Math.sin(yaw);
     parts.forEach((w,j)=>{const roll=(j===1?q.wing:j===2?-q.wing:0)+q.bank,cr=Math.cos(roll)*size,sr=Math.sin(roll)*size;w.matrix.set([C*cr,sr,-S*cr,0,-C*sr,cr,S*sr,0,S*size,0,C*size,0,x,y,z,1],n*16);w.color.set([t[0],t[1],t[2],1],n*4);});n++;}}}
  this.count=n;for(const w of parts){w.m.setEnabled(n>0);if(n){w.m.thinInstanceCount=n;w.m.thinInstanceBufferUpdated('matrix');w.m.thinInstanceBufferUpdated('color');}}
 }};
}
