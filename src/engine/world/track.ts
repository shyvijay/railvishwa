import {Mesh,MeshBuilder,VertexData,type Scene,type TransformNode,type Material} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
import {OVERRUN} from './land';
import {LINE_END,LINE_START} from './stationplan';
import {SECOND_TRACK,extraPairs,pairOffset,lastTrack,localTrack,joining} from './corridor';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {cityAt} from './fog';
import {TAIL} from '../railway/active';
import {fill,type Spot} from './plants';
const CHUNK=120;
/** Sweeps a cross-section (pairs of [sideways, height]) along the line. */
export function sweep(from:number,to:number,step:number,shape:[number,number][]|((m:number)=>[number,number][]),origin:{x:number;y:number;z:number},uvScale=.5,closed=false,sag?:(m:number)=>number){
 const cut=(m:number)=>typeof shape==='function'?shape(m):shape,first=cut(from),n=Math.max(1,Math.round((to-from)/step)),pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[],pairs=first.length-(closed?0:1),start=((from*uvScale)%1+1)%1; // whole repeats are dropped, so the pattern never jumps inside a piece
 for(let i=0;i<=n;i++){const m=from+(to-from)*i/n,profile=cut(m),p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading),drop=sag?.(m)??0;let along=0;
  for(let k=0;k<pairs;k++){const a=profile[k],b=profile[(k+1)%profile.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
   for(const [q,v] of [[a,along],[b,along+l]] as const){pos.push(p.x-origin.x+c*q[0],p.y-origin.y+q[1]+drop,p.z-origin.z-s*q[0]);nor.push(-dy/l*c,dx/l,dy/l*s);uv.push(v*uvScale,(m-from)*uvScale+start);}along+=l;}
 }
 const w=pairs*2;for(let i=0;i<n;i++)for(let k=0;k<w;k+=2){const a=i*w+k,b=a+w;idx.push(a,a+1,b,a+1,b+1,b);}
 const d=new VertexData();d.positions=pos;d.normals=nor;d.uvs=uv;d.indices=idx;return d;
}
export function createTrack(scene:Scene,root:TransformNode,mats:{sleeper:Material;ballast:Material;rail:Material;concrete:Material;pole:Material;wire:Material;/** Lamps over the tracks in town. */lamp:Material},low:boolean){
 const behind=Math.max(low?2:4,Math.ceil((TAIL+(low?130:300))/CHUNK)),count=(low?7:10)+behind; // the whole train, and some line after it
 const part=(name:string,m:Material)=>{const x=new Mesh(name,scene);x.parent=root;x.material=m;x.isPickable=false;x.receiveShadows=true;return x;};
 const tie=MeshBuilder.CreateBox('sleeper',{width:2.7,height:.2,depth:.25},scene);{const p=Array.from(tie.getVerticesData('position')!);tie.setVerticesData('uv',p.reduce<number[]>((uv,v,i)=>{if(i%3!==1)uv.push(i%3?v/.25+.5:v/2.7+.5);return uv;},[]));}tie.material=mats.sleeper;tie.setEnabled(false);
 const mast=Mesh.MergeMeshes([
  ...[-.11,.11].map(z=>{const b=MeshBuilder.CreateBox('m',{width:.20,height:8.1,depth:.03},scene);b.position.set(0,3.6,z);return b;}),(()=>{const b=MeshBuilder.CreateBox('m',{width:.03,height:8.1,depth:.2},scene);b.position.y=3.6;return b;})(),
  (()=>{const b=MeshBuilder.CreateBox('m',{width:.7,height:.7,depth:.7},scene);b.position.y=-.45;return b;})(),
  ...([[0,7.2,3.1,6.75],[0,5.7,3.1,6.75],[.2,5.8,3.3,5.55]] as const).map(([x0,y0,x1,y1])=>{const b=MeshBuilder.CreateCylinder('m',{height:Math.hypot(x1-x0,y1-y0),diameter:.06,tessellation:6},scene);b.position.set((x0+x1)/2,(y0+y1)/2,0);b.rotation.z=Math.atan2(y1-y0,x1-x0)-Math.PI/2;return b;}),
  ...([[.35,7.15],[.35,5.85]] as const).map(([x,y])=>{const b=MeshBuilder.CreateCylinder('m',{height:.42,diameter:.17,tessellation:8},scene);b.position.set(x,y,0);b.rotation.z=Math.PI/2;return b;}),
 ],true)!;mast.material=mats.pole;mast.setEnabled(false);
 // Portals span the wide stretches: posts outside the outer tracks, a lattice beam across, a hanger over each track.
 const pole=(x:number,y:number,z:number,w:number,h:number,d:number,rz=0)=>{const b=MeshBuilder.CreateBox('m',{width:w,height:h,depth:d},scene);b.position.set(x,y,z);b.rotation.z=rz;return b;},ready=(name:string,list:Mesh[])=>{const m=Mesh.MergeMeshes(list,true)!;m.name=name;m.material=mats.pole;m.setEnabled(false);return m;};
 const post=ready('portal post',[pole(0,3.9,-.13,.24,8.6,.035),pole(0,3.9,.13,.24,8.6,.035),pole(0,3.9,0,.035,8.6,.24),pole(0,-.4,0,.8,.7,.8)]);
 const beam=ready('portal beam',[pole(0,0,-.14,1,.07,.07),pole(0,0,.14,1,.07,.07),pole(0,.5,-.14,1,.07,.07),pole(0,.5,.14,1,.07,.07),...Array.from({length:low?12:22},(_,i,n=low?12:22)=>pole((i+.5)/n-.5,.25,i%2?.14:-.14,.0022,.5,.04))]);
 const hanger=ready('wire hanger',[pole(0,6.98,0,.05,1.0,.05),pole(.45,5.62,0,.9,.04,.04,.09),pole(.9,6.2,0,.05,1.35,.05),(()=>{const c=MeshBuilder.CreateCylinder('m',{height:.4,diameter:.16,tessellation:8},scene);c.position.set(0,6.95,0);return c;})()]);
 const lampHead=ready('track lamp',[pole(0,0,0,.95,.09,.34)]);lampHead.material=mats.lamp;
 const copy=(m:Mesh)=>{const c=m.clone(m.name,root);c.makeGeometryUnique();c.isPickable=false;c.receiveShadows=true;return c;};
 const chunks=Array.from({length:count},()=>({index:NaN,bed:part('ballast bed',mats.ballast),rails:part('rails',mats.rail),wires:part('overhead wires',mats.wire),ties:copy(tie),masts:copy(mast),posts:copy(post),beams:copy(beam),hangers:copy(hanger),lamps:copy(lampHead)}));
 const railProfile=(c:number):[number,number][]=>[[c-.075,.20],[c-.02,.235],[c-.02,.31],[c-.036,.325],[c-.036,.365],[c+.036,.365],[c+.036,.325],[c+.02,.31],[c+.02,.235],[c+.075,.20]];
 function build(c:typeof chunks[number],index:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  c.index=index;const from=Math.max(LINE_START,index*CHUNK),to=Math.min(LINE_END,index*CHUNK+CHUNK),all=[c.bed,c.rails,c.wires,c.ties,c.masts,c.posts,c.beams,c.hangers,c.lamps];if(from<-OVERRUN||to<=from){all.forEach(m=>m.setEnabled(false));return;}all.forEach(m=>m.setEnabled(true));
  const o=poseAtMeters(from+CHUNK/2),extra=extraPairs(from,to),tracks:((m:number)=>number)[]=[()=>0,()=>SECOND_TRACK,...extra.flatMap(k=>[(m:number)=>pairOffset(k,m),(m:number)=>pairOffset(k,m)+SECOND_TRACK])];
  const laid=joining(from,to)?[...tracks,(m:number)=>localTrack(3,m),(m:number)=>localTrack(2,m)]:tracks; // and the turnouts between slow and fast lines
  const across=(m:number,e:number)=>{let x=-1.5;return tracks.flatMap(t=>[-1.5,0,1.5].map(d=>x=Math.max(x,Math.min(e+1.5,t(m)+d))));};
  const bed=sweep(from,to,low?6:4,m=>{const e=lastTrack(m),w=bridgeAt(m,4)||tunnelAt(m,2)?3.4:4.4,y=w<4?-.42:-.85;return [[-w,y],[-2.15,.10],...across(m,e).map(x=>[x,.17] as [number,number]),[e+2.15,.10],[e+w,y]];},o,.5);
  // Alpha marks the way across each track: 0 beside it, 1 on its centre line, for rust and oil.
  const pairs=tracks.length*3+3,tone:number[]=[];for(let i=0;i<bed.positions!.length/3;i++){const k=Math.floor(i%(pairs*2)/2)+i%2-2;tone.push(1,1,1,k>=0&&k<tracks.length*3&&k%3===1?1:0);}bed.colors=tone;bed.applyToMesh(c.bed,true);
  const rails=laid.flatMap(t=>[-.838,.838].map(g=>sweep(from,to,low?5:3,m=>railProfile(t(m)+g),o,1)));rails.slice(1).reduce((a,b)=>a.merge(b),rails[0]).applyToMesh(c.rails,true);
  const box=(x:number,y:number,r:number):[number,number][]=>[[x-r,y-r],[x-r,y+r],[x+r,y+r],[x+r,y-r]],span=(m:number)=>{const u=((m-from)%60)/30-1;return (u*u-1)*.95;};
  const wires=tracks.flatMap(t=>[sweep(from,to,10,m=>box(t(m),5.5,.011),o,1,true),sweep(from,to,5,m=>box(t(m),6.75,.012),o,1,true,span)]);wires.slice(1).reduce((a,b)=>a.merge(b),wires[0]).applyToMesh(c.wires,true);
  const at=(m:number,side:number,y:number,turn=0):Spot=>{const p=poseAtMeters(m);return {x:p.x-o.x+Math.cos(p.heading)*side,y:p.y-o.y+y,z:p.z-o.z-Math.sin(p.heading)*side,s:1,a:p.heading+turn};};
  const ties:Spot[]=[],masts:Spot[]=[];for(let m=from+.3;m<to;m+=.6)for(const t of tracks){const g=.70+.34*((Math.sin(m*127.1+t(m)*3.7)*43758.5)%1+1)%1;ties.push({...at(m,t(m),.12),r:g,g:g*.985,b:g*.96});}const posts:Spot[]=[],beams:Spot[]=[],hangers:Spot[]=[],lamps:Spot[]=[];for(let m=from;m<to;m+=60){if(tunnelAt(m,3))continue;const e=lastTrack(m),town=cityAt(m)>.5;if(town)lamps.push(at(m,-2.2,8.02),at(m,e+2.2,8.02));if(e<SECOND_TRACK+4){masts.push(at(m,-3.1,0),at(m,SECOND_TRACK+3.1,0,Math.PI));continue;}
   posts.push(at(m,-3.1,0),at(m,e+3.1,0));beams.push({...at(m,e/2,7.45),w:e+6.4});for(const t of tracks)hangers.push(at(m,t(m),0));if(town&&e>20)lamps.push(at(m,e/2,8.02));}
  fill(c.ties,ties);fill(c.masts,masts);fill(c.posts,posts);fill(c.beams,beams);fill(c.hangers,hangers);fill(c.lamps,lamps);all.forEach(m=>place(m,o.x,o.z,o.y));
 }
 let last=NaN;return {lamps:()=>chunks.map(c=>c.lamps).filter(m=>m.isEnabled()),masts:chunks.flatMap(c=>[c.masts,c.posts,c.beams]),update(meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const base=Math.floor(meters/CHUNK);if(base===last)return;last=base;for(let i=base-behind;i<base+count-behind;i++){const c=chunks[((i%count)+count)%count];if(c.index!==i)build(c,i,place);}
 }};
}
