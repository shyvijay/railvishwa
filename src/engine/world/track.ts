import {Mesh,MeshBuilder,VertexData,type Scene,type TransformNode,type Material} from '@babylonjs/core';
import {poseAtMeters,totalGeometryM} from '../railway/geography';
import {SECOND_TRACK,OVERRUN} from './land';
import {fill,type Spot} from './plants';
const CHUNK=120;
/** Sweeps a cross-section (pairs of [sideways, height]) along the line. */
export function sweep(from:number,to:number,step:number,profile:[number,number][],origin:{x:number;y:number;z:number},uvScale=.5,closed=false,sag?:(m:number)=>number){
 const n=Math.max(1,Math.round((to-from)/step)),pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[],pairs=profile.length-(closed?0:1);
 for(let i=0;i<=n;i++){const m=from+(to-from)*i/n,p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading),drop=sag?.(m)??0;let along=0;
  for(let k=0;k<pairs;k++){const a=profile[k],b=profile[(k+1)%profile.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
   for(const [q,v] of [[a,along],[b,along+l]] as const){pos.push(p.x-origin.x+c*q[0],p.y-origin.y+q[1]+drop,p.z-origin.z-s*q[0]);nor.push(-dy/l*c,dx/l,dy/l*s);uv.push(v*uvScale,m*uvScale%1024);}along+=l;}
 }
 const w=pairs*2;for(let i=0;i<n;i++)for(let k=0;k<w;k+=2){const a=i*w+k,b=a+w;idx.push(a,a+1,b,a+1,b+1,b);}
 const d=new VertexData();d.positions=pos;d.normals=nor;d.uvs=uv;d.indices=idx;return d;
}
export function createTrack(scene:Scene,root:TransformNode,mats:{ballast:Material;rail:Material;concrete:Material;pole:Material;wire:Material},low:boolean){
 const count=low?9:14,behind=low?2:4;
 const part=(name:string,m:Material)=>{const x=new Mesh(name,scene);x.parent=root;x.material=m;x.isPickable=false;x.receiveShadows=true;return x;};
 const tie=MeshBuilder.CreateBox('sleeper',{width:2.7,height:.2,depth:.25},scene);tie.material=mats.concrete;tie.setEnabled(false);
 const mast=Mesh.MergeMeshes([
  ...[-.11,.11].map(z=>{const b=MeshBuilder.CreateBox('m',{width:.20,height:8.1,depth:.03},scene);b.position.set(0,3.6,z);return b;}),(()=>{const b=MeshBuilder.CreateBox('m',{width:.03,height:8.1,depth:.2},scene);b.position.y=3.6;return b;})(),
  (()=>{const b=MeshBuilder.CreateBox('m',{width:.7,height:.7,depth:.7},scene);b.position.y=-.45;return b;})(),
  ...([[0,7.2,3.1,6.75],[0,5.7,3.1,6.75],[.2,5.8,3.3,5.55]] as const).map(([x0,y0,x1,y1])=>{const b=MeshBuilder.CreateCylinder('m',{height:Math.hypot(x1-x0,y1-y0),diameter:.06,tessellation:6},scene);b.position.set((x0+x1)/2,(y0+y1)/2,0);b.rotation.z=Math.atan2(y1-y0,x1-x0)-Math.PI/2;return b;}),
  ...([[.35,7.15],[.35,5.85]] as const).map(([x,y])=>{const b=MeshBuilder.CreateCylinder('m',{height:.42,diameter:.17,tessellation:8},scene);b.position.set(x,y,0);b.rotation.z=Math.PI/2;return b;}),
 ],true)!;mast.material=mats.pole;mast.setEnabled(false);
 const copy=(m:Mesh)=>{const c=m.clone(m.name,root);c.makeGeometryUnique();c.isPickable=false;c.receiveShadows=true;return c;};
 const chunks=Array.from({length:count},()=>({index:NaN,bed:part('ballast bed',mats.ballast),rails:part('rails',mats.rail),wires:part('overhead wires',mats.wire),ties:copy(tie),masts:copy(mast)}));
 const railProfile=(c:number):[number,number][]=>[[c-.075,.20],[c-.02,.235],[c-.02,.31],[c-.036,.325],[c-.036,.365],[c+.036,.365],[c+.036,.325],[c+.02,.31],[c+.02,.235],[c+.075,.20]];
 function build(c:typeof chunks[number],index:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  c.index=index;const from=index*CHUNK,to=Math.min(totalGeometryM+OVERRUN,from+CHUNK),all=[c.bed,c.rails,c.wires,c.ties,c.masts];if(from<-OVERRUN||to<=from){all.forEach(m=>m.setEnabled(false));return;}all.forEach(m=>m.setEnabled(true));
  const o=poseAtMeters(from+CHUNK/2),centres=[0,SECOND_TRACK];
  sweep(from,to,low?6:4,[[-4.4,-.85],[-2.15,.10],[-1.5,.17],[SECOND_TRACK+1.5,.17],[SECOND_TRACK+2.15,.10],[SECOND_TRACK+4.4,-.85]],o,.5).applyToMesh(c.bed,true);
  const rails=centres.flatMap(t=>[-.838,.838].map(g=>sweep(from,to,low?5:3,railProfile(t+g),o,1)));rails.slice(1).reduce((a,b)=>a.merge(b),rails[0]).applyToMesh(c.rails,true);
  const box=(x:number,y:number,r:number):[number,number][]=>[[x-r,y-r],[x-r,y+r],[x+r,y+r],[x+r,y-r]],span=(m:number)=>{const u=((m-from)%60)/30-1;return (u*u-1)*.95;};
  const wires=centres.flatMap(t=>[sweep(from,to,10,box(t,5.5,.011),o,1,true),sweep(from,to,5,box(t,6.75,.012),o,1,true,span)]);wires.slice(1).reduce((a,b)=>a.merge(b),wires[0]).applyToMesh(c.wires,true);
  const at=(m:number,side:number,y:number,turn=0):Spot=>{const p=poseAtMeters(m);return {x:p.x-o.x+Math.cos(p.heading)*side,y:p.y-o.y+y,z:p.z-o.z-Math.sin(p.heading)*side,s:1,a:p.heading+turn};};
  const ties:Spot[]=[],masts:Spot[]=[];for(let m=from+.3;m<to;m+=.6)for(const t of centres)ties.push({...at(m,t,.12),r:.92,g:.9,b:.86});for(let m=from;m<to;m+=60)masts.push(at(m,-3.1,0),at(m,SECOND_TRACK+3.1,0,Math.PI));
  fill(c.ties,ties);fill(c.masts,masts);all.forEach(m=>place(m,o.x,o.z,o.y));
 }
 let last=NaN;return {masts:chunks.map(c=>c.masts),update(meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const base=Math.floor(meters/CHUNK);if(base===last)return;last=base;for(let i=base-behind;i<base+count-behind;i++){const c=chunks[((i%count)+count)%count];if(c.index!==i)build(c,i,place);}
 }};
}
