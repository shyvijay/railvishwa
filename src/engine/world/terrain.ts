import {outside} from './corridor';
import {Mesh,VertexData,type Scene,type TransformNode,type Material} from '@babylonjs/core';
import {jungle,type Land} from './land';
import {clamp,smooth} from './noise';
import {tunnelAt,bridgeAt} from '../railway/structures';
const Q=32,W=Q+1;
let shared:{index:Uint16Array}|undefined;
function indices(){
 if(shared)return shared.index;const out:number[]=[];
 for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){const a=j*W+i,b=a+W;if((i+j)&1)out.push(a,a+1,b,a+1,b+1,b);else out.push(a,a+1,b+1,a,b+1,b);}
 // Skirts, longer where the ground is steep, hide the hairline gaps between neighbouring levels of detail.
 const ring:number[]=[];for(let i=0;i<Q;i++)ring.push(i);for(let j=0;j<Q;j++)ring.push(j*W+Q);for(let i=Q;i>0;i--)ring.push(Q*W+i);for(let j=Q;j>0;j--)ring.push(j*W);
 ring.forEach((a,k)=>{const n=(k+1)%ring.length,b=ring[n],c=W*W+k,d=W*W+n;out.push(a,c,b,b,c,d);});
 return (shared={index:Uint16Array.from(out)}).index;
}
export function tileData(land:Land,x0:number,z0:number,size:number){
 const step=size/Q,E=W+2,h=new Float32Array(E*E),n=W*W+4*Q,pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*4);
 for(let j=0;j<E;j++)for(let i=0;i<E;i++)h[j*E+i]=land.height(x0+(i-1)*step,z0+(j-1)*step,step);
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){
  const k=j*W+i,e=(j+1)*E+i+1,dx=(h[e-1]-h[e+1])/(2*step),dz=(h[e-E]-h[e+E])/(2*step),l=1/Math.hypot(dx,1,dz),x=x0+i*step,z=z0+j*step,near=land.nearest(x,z);
  pos.set([i*step-size/2,h[e],j*step-size/2],k*3);nor.set([dx*l,l,dz*l],k*3);
  const shore=land.shores?.inside(x,z)??-60,out=Number.isFinite(near.d)&&!tunnelAt(near.m,-14)&&!bridgeAt(near.m,4)?Math.max(0,Math.min(1,outside(near.side,near.m)/80)):1,edge=Number.isFinite(near.d)&&!tunnelAt(near.m,-14)&&!bridgeAt(near.m,-10)?.open?Math.max(0,outside(near.side,near.m)-3.6):200,town=land.town(x,z,near);
  col.set([land.forest(x,z,h[e])*smooth(8,60,edge)*(1-town)+1.3*jungle(x,z)*smooth(4,15,edge)*(1-town),town,Math.min(clamp(edge/26),shore>-26?clamp((-shore-3)/22):1),out],k*4);
 }
 let k=W*W;const drop=size*.012+.5,skirt=(a:number)=>{pos.set([pos[a*3],pos[a*3+1]-drop-Math.min(60,step*2*Math.sqrt(Math.max(0,1/nor[a*3+1]**2-1))),pos[a*3+2]],k*3);nor.set(nor.subarray(a*3,a*3+3),k*3);col.set(col.subarray(a*4,a*4+4),k*4);k++;};
 for(let i=0;i<Q;i++)skirt(i);for(let j=0;j<Q;j++)skirt(j*W+Q);for(let i=Q;i>0;i--)skirt(Q*W+i);for(let j=Q;j>0;j--)skirt(j*W);
 return {positions:pos,normals:nor,colors:col,indices:indices()};
}
type Tile={id:string;x:number;z:number;size:number;d:number};
export function createTerrain(scene:Scene,root:TransformNode,land:Land,material:Material,low:boolean){
 const live=new Map<string,Mesh>(),spare:Mesh[]=[],finest=128,reach=low?9000:14000,split=low?1.1:1.6,TOP=4096;
 let queue:Tile[]=[],wanted=new Set<string>(),lx=Infinity,lz=Infinity;
 function choose(x:number,z:number){
  const list:Tile[]=[],visit=(tx:number,tz:number,size:number)=>{
   const d=Math.hypot(Math.max(0,Math.abs(tx+size/2-x)-size/2),Math.max(0,Math.abs(tz+size/2-z)-size/2));if(d>reach)return;
   if(size>finest&&d<size*split){const s=size/2;visit(tx,tz,s);visit(tx+s,tz,s);visit(tx,tz+s,s);visit(tx+s,tz+s,s);}else list.push({id:`${tx},${tz},${size}`,x:tx,z:tz,size,d});
  };
  const a=Math.floor(x/TOP),b=Math.floor(z/TOP),r=Math.ceil(reach/TOP);for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)visit((a+i)*TOP,(b+j)*TOP,TOP);
  return list.sort((p,q)=>p.d-q.d);
 }
 function make(t:Tile,place:(m:TransformNode,x:number,z:number)=>void){
  const m=spare.pop()??new Mesh('ground',scene);m.parent=root;m.material=material;m.receiveShadows=true;m.isPickable=false;m.setEnabled(true);m.metadata={size:t.size};
  Object.assign(new VertexData(),tileData(land,t.x,t.z,t.size)).applyToMesh(m,true);place(m,t.x+t.size/2,t.z+t.size/2);live.set(t.id,m);
 }
 return {live,update(x:number,z:number,budgetMs:number,place:(m:TransformNode,x:number,z:number)=>void){
  if(Math.hypot(x-lx,z-lz)>finest/3){lx=x;lz=z;const list=choose(x,z);wanted=new Set(list.map(t=>t.id));queue=list.filter(t=>!live.has(t.id));}
  const end=performance.now()+budgetMs;while(queue.length&&performance.now()<end)make(queue.shift()!,place);
  // Old tiles stay until every replacement is ready, so the ground never has holes.
  if(!queue.length&&live.size>wanted.size)for(const [id,m] of live)if(!wanted.has(id)){m.setEnabled(false);spare.push(m);live.delete(id);}
  return queue.length;
 }};
}
