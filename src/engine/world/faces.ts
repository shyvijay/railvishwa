import {VertexData} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
// Flat-faced solids placed along the line.
export type P=[m:number,side:number,y:number];type V=[number,number,number];
export type Origin={x:number;y:number;z:number};
/** Collects flat faces given along, across and above the line; `out` says which way each face looks. */
export function builder(o:Origin){
 const pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[],world=([m,s,y]:P):V=>{const p=poseAtMeters(m);return [p.x-o.x+Math.cos(p.heading)*s,p.y-o.y+y,p.z-o.z-Math.sin(p.heading)*s];};
 function face(p:P[],out:P,k=.25){const v=p.map(world),[a,b,c]=v,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=[u[2]*w[1]-u[1]*w[2],u[0]*w[2]-u[2]*w[0],u[1]*w[0]-u[0]*w[1]];const l=Math.hypot(...n);if(l<1e-6)return;n=n.map(q=>q/l);
  const h=poseAtMeters(p[0][0]).heading,want=[Math.sin(h)*out[0]+Math.cos(h)*out[1],out[2],Math.cos(h)*out[0]-Math.sin(h)*out[1]],flip=n[0]*want[0]+n[1]*want[1]+n[2]*want[2]<0,q=pos.length/3;
  v.forEach((x,i)=>{pos.push(...x);nor.push(...(flip?n.map(t=>-t):n));const [m,s,y]=p[i];uv.push((Math.abs(out[1])>.5||Math.abs(out[2])>.5&&Math.abs(out[1])>.1?m:s)*k,(Math.abs(out[2])>.7?(m+s*.01):y)*k);});
  for(let i=1;i<v.length-1;i++)idx.push(...(flip?[q,q+i+1,q+i]:[q,q+i,q+i+1]));}
 /** A straight member between two points, `w` wide and `h` deep. */
 function bar(a:P,b:P,w:number,h=w){
  const d=b.map((v,i)=>v-a[i]) as V,l=Math.hypot(...d);if(l<1e-3)return;const u=d.map(v=>v/l) as V,cross=(p:V,q:V):V=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],ref:V=Math.abs(u[2])>.95?[1,0,0]:[0,0,1];
  let p=cross(u,ref);const n=Math.hypot(...p);p=p.map(v=>v/n) as V;const q=cross(u,p),at=(e:P,i:number,j:number):P=>[0,1,2].map(k=>e[k]+p[k]*i*w/2+q[k]*j*h/2) as P;
  for(const [i0,j0,i1,j1,o] of [[1,-1,1,1,p],[-1,-1,-1,1,p.map(v=>-v)],[-1,1,1,1,q],[-1,-1,1,-1,q.map(v=>-v)]] as [number,number,number,number,V][])face([at(a,i0,j0),at(a,i1,j1),at(b,i1,j1),at(b,i0,j0)],o);
 }
 return {face,bar,box(m0:number,m1:number,s0:number,s1:number,y0:number,y1:number){
   face([[m0,s0,y0],[m0,s0,y1],[m1,s0,y1],[m1,s0,y0]],[0,-1,0]);face([[m0,s1,y0],[m0,s1,y1],[m1,s1,y1],[m1,s1,y0]],[0,1,0]);face([[m0,s0,y0],[m0,s0,y1],[m0,s1,y1],[m0,s1,y0]],[-1,0,0]);face([[m1,s0,y0],[m1,s0,y1],[m1,s1,y1],[m1,s1,y0]],[1,0,0]);
   face([[m0,s0,y1],[m1,s0,y1],[m1,s1,y1],[m0,s1,y1]],[0,0,1]);face([[m0,s0,y0],[m1,s0,y0],[m1,s1,y0],[m0,s1,y0]],[0,0,-1]);},
  data(){const d=new VertexData();d.positions=pos;d.normals=nor;d.uvs=uv;d.indices=idx;return d;}};
}
