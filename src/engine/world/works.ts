import {Mesh,VertexData,type Material,type Scene,type TransformNode} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
import {spans,LAMPS,surfaceOf,type Span} from '../railway/structures';
import {lastTrack,SECOND_TRACK} from './corridor';
import {sweep} from './track';
// Tunnels with stone portals, masonry arch viaducts and steel girder bridges.
type P=[m:number,side:number,y:number];type V=[number,number,number];
type Origin={x:number;y:number;z:number};
/** Collects flat faces given along, across and above the line; `out` says which way each face looks. */
function builder(o:Origin){
 const pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[],world=([m,s,y]:P):V=>{const p=poseAtMeters(m);return [p.x-o.x+Math.cos(p.heading)*s,p.y-o.y+y,p.z-o.z-Math.sin(p.heading)*s];};
 function face(p:P[],out:P,k=.25){const v=p.map(world),[a,b,c]=v,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=[u[2]*w[1]-u[1]*w[2],u[0]*w[2]-u[2]*w[0],u[1]*w[0]-u[0]*w[1]];const l=Math.hypot(...n);if(l<1e-6)return;n=n.map(q=>q/l);
  const h=poseAtMeters(p[0][0]).heading,want=[Math.sin(h)*out[0]+Math.cos(h)*out[1],out[2],Math.cos(h)*out[0]-Math.sin(h)*out[1]],flip=n[0]*want[0]+n[1]*want[1]+n[2]*want[2]<0,q=pos.length/3;
  v.forEach((x,i)=>{pos.push(...x);nor.push(...(flip?n.map(t=>-t):n));const [m,s,y]=p[i];uv.push((Math.abs(out[1])>.5||Math.abs(out[2])>.5&&Math.abs(out[1])>.1?m:s)*k,(Math.abs(out[2])>.7?(m+s*.01):y)*k);});
  for(let i=1;i<v.length-1;i++)idx.push(...(flip?[q,q+i+1,q+i]:[q,q+i,q+i+1]));}
 return {face,box(m0:number,m1:number,s0:number,s1:number,y0:number,y1:number){
   face([[m0,s0,y0],[m0,s0,y1],[m1,s0,y1],[m1,s0,y0]],[0,-1,0]);face([[m0,s1,y0],[m0,s1,y1],[m1,s1,y1],[m1,s1,y0]],[0,1,0]);face([[m0,s0,y0],[m0,s0,y1],[m0,s1,y1],[m0,s1,y0]],[-1,0,0]);face([[m1,s0,y0],[m1,s0,y1],[m1,s1,y1],[m1,s1,y0]],[1,0,0]);
   face([[m0,s0,y1],[m1,s0,y1],[m1,s1,y1],[m0,s1,y1]],[0,0,1]);face([[m0,s0,y0],[m1,s0,y0],[m1,s1,y0],[m0,s1,y0]],[0,0,-1]);},
  data(){const d=new VertexData();d.positions=pos;d.normals=nor;d.uvs=uv;d.indices=idx;return d;}};
}
/** The bore: one arch over both tracks. */
export const BORE={middle:SECOND_TRACK/2,half:5.45,spring:3,rise:4.6};
export function bore(grow=0,steps=14):[number,number][]{const {middle,half,spring,rise}=BORE,out:[number,number][]=[[middle-half-grow,-1]];for(let k=0;k<=steps;k++){const a=Math.PI*(1-k/steps);out.push([middle+Math.cos(a)*(half+grow),spring+Math.sin(a)*(rise+grow)]);}out.push([middle+half+grow,-1]);return out;}
function tunnel(t:Span,o:Origin,low:boolean){
 const inside=sweep(t.from,t.to,low?8:5,bore(0,low?10:16).reverse(),o,.26),stone=builder(o),trim=builder(o),lamps=builder(o),L=Math.min(34,(t.to-t.from)/2),M=BORE.middle,W=11.6,H=10.4;
 // The first stretch behind each portal shows above the ground, so it needs an outside too.
 const shell=sweep(t.from+.3,t.from+L,6,bore(.9,10),o,.2).merge(sweep(t.to-L,t.to-.3,6,bore(.9,10),o,.2));
 for(const [m,dir] of [[t.from,-1],[t.to,1]] as const){
  const ring=bore(0,18),edge=ring.map(([s,y],i):[number,number]=>{const k=i/(ring.length-1);if(i===0)return [M-W,-1];if(i===ring.length-1)return [M+W,-1];return k<.25?[M-W,-1+(H+1)*k/.25]:k>.75?[M+W,-1+(H+1)*(1-k)/.25]:[M-W+2*W*(k-.25)/.5,H];}),f=m+dir*.5;
  for(let i=0;i<ring.length-1;i++)stone.face([[f,...ring[i]],[f,...edge[i]],[f,...edge[i+1]],[f,...ring[i+1]]],[dir,0,0],.30);
  for(const c of [-1,1])stone.face([[f,M+c*W,-1],[f,M+c*W,H],[m-dir*2.4,M+c*W,H],[m-dir*2.4,M+c*W,-1]],[0,c,0],.30);
  stone.face([[f,M-W,H],[f,M+W,H],[m-dir*2.4,M+W,H],[m-dir*2.4,M-W,H]],[0,0,1],.30);
  // Dressed ring of arch stones, coping and corner piers.
  const outer=bore(.75,18),g=f+dir*.16;for(let i=0;i<ring.length-1;i++){trim.face([[g,...ring[i]],[g,...outer[i]],[g,...outer[i+1]],[g,...ring[i+1]]],[dir,0,0]);const mid=[(outer[i][0]+outer[i+1][0])/2-M,(outer[i][1]+outer[i+1][1])/2-2];trim.face([[f,...outer[i]],[g,...outer[i]],[g,...outer[i+1]],[f,...outer[i+1]]],[0,mid[0],mid[1]]);trim.face([[m-dir*.2,...ring[i]],[g,...ring[i]],[g,...ring[i+1]],[m-dir*.2,...ring[i+1]]],[0,-mid[0],-mid[1]]);}
  const a=Math.min(f,g+dir*.14),b=Math.max(f,g+dir*.14);trim.box(a,b,M-W-.25,M+W+.25,H-.75,H-.35);trim.box(Math.min(m-dir*.4,b),Math.max(m-dir*.4,b),M-W-.3,M+W+.3,H,H+.45);for(const c of [-1,1])trim.box(a,b,M+c*(W-.8)-.8,M+c*(W-.8)+.8,-1,H-.75);
  trim.box(a,b,M-.45,M+.45,7.5,8.7);
 }
 for(let m=Math.ceil((t.from+8)/LAMPS)*LAMPS;m<t.to-8;m+=LAMPS)for(const c of [-1,1]){const s=M+c*(BORE.half-.12);lamps.box(m-.35,m+.35,Math.min(s,s-c*.14),Math.max(s,s-c*.14),3.05,3.3);}
 return {lining:inside,stone:stone.data().merge(shell),trim:trim.data(),lamps:lamps.data()};
}
function viaduct(b:Span,o:Origin){
 const wall=builder(o),trim=builder(o),len=b.to-b.from,n=Math.max(2,Math.round(len/13.5)),S=len/n,pier=2.3,R=(S-pier)/2,crown=-1.45,x0=-3.75,x1=lastTrack(b.from)+3.75,foot=-b.depth-5;
 for(let i=0;i<n;i++){const c=b.from+(i+.5)*S,arc=Array.from({length:13},(_,k)=>{const a=Math.PI*(1-k/12);return [c+Math.cos(a)*R,crown-R+Math.sin(a)*R] as const;});
  for(let k=0;k<12;k++){const [m0,y0]=arc[k],[m1,y1]=arc[k+1];for(const [s,d] of [[x0,-1],[x1,1]] as const){wall.face([[m0,s,y0],[m0,s,.1],[m1,s,.1],[m1,s,y1]],[0,d,0]);}
   wall.face([[m0,x0,y0],[m1,x0,y1],[m1,x1,y1],[m0,x1,y0]],[c-(m0+m1)/2,0,crown-R-(y0+y1)/2-.01]);}}
 for(let i=0;i<=n;i++){const a=b.from+i*S-pier/2,z=a+pier;for(const [s,d] of [[x0,-1],[x1,1]] as const)wall.face([[a,s,foot],[a,s,.1],[z,s,.1],[z,s,foot]],[0,d,0]);
  wall.face([[a,x0,foot],[a,x0,crown-R],[a,x1,crown-R],[a,x1,foot]],[-1,0,0]);wall.face([[z,x0,foot],[z,x0,crown-R],[z,x1,crown-R],[z,x1,foot]],[1,0,0]);trim.box(a-.18,z+.18,x0-.18,x1+.18,crown-R-.35,crown-R);}
 // Parapets and a projecting string course.
 const p=(s0:number,s1:number,y0:number,y1:number)=>sweep(b.from-4,b.to+4,4,[[s0,y0],[s0,y1],[s1,y1],[s1,y0],[s0,y0]],o,.3);
 return {stone:wall.data(),trim:trim.data().merge([p(x0-.34,x0,.05,.32),p(x1,x1+.34,.05,.32),p(x0-.16,x0+.3,-.6,1.02),p(x1-.3,x1+.16,-.6,1.02)])};
}
function girders(b:Span,o:Origin,low:boolean){
 const steel=builder(o),stone=builder(o),len=b.to-b.from,n=Math.max(1,Math.round(len/22)),S=len/n,x0=-3.6,x1=lastTrack((b.from+b.to)/2)+3.6,foot=-b.depth-4,deep=len<30?1.0:1.75;
 const strip=(s0:number,s1:number,y0:number,y1:number)=>sweep(b.from-1,b.to+1,6,m=>{const d=lastTrack(m)+3.6-x1,k=s0>1?d:0,q=s1>1?d:0;return [[s0+k,y0],[s0+k,y1],[s1+q,y1],[s1+q,y0],[s0+k,y0]];},o,.3);
 const body=[strip(x0,x1,-1.05,-.72),...[x0,x1-.3].flatMap(s=>[strip(s,s+.3,-.75-deep,.30),strip(s-.12,s+.42,-.85-deep,-.72-deep),strip(s-.12,s+.42,.28,.38)])];
 const side=(m:number,s:number)=>s>1?s+lastTrack(m)+3.6-x1:s,step=len>300||low?5.5:2.75;
 for(let m=b.from+step/2;m<b.to;m+=step)for(const [s,d] of [[x0,-1],[x1,1]] as const){const q=side(m,s);steel.box(m-.05,m+.05,Math.min(q,q+d*.12),Math.max(q,q+d*.12),-.72-deep,.28);steel.box(m-.035,m+.035,q+d*.34-.035,q+d*.34+.035,.2,1.35);}
 const rails=[x0-.34,x1+.34].flatMap(s=>[.85,1.33].map(y=>strip(s-.03,s+.03,y-.03,y+.03))),walk=[strip(x0-.42,x0,-.02,.06),strip(x1,x1+.42,-.02,.06)];
 for(let i=0;i<=n;i++){const m=b.from+i*S,w=i===0||i===n?1.6:.95,e=side(m,x1);stone.box(m-w,m+w,x0-.3,e+.3,foot,-.85-deep);stone.box(m-w-.25,m+w+.25,x0-.7,e+.7,-1.55-deep,-.85-deep);}
 return {steel:steel.data().merge([...body,...rails,...walk]),trim:stone.data()};
}
/** Water lies level, whatever the track above it does. */
export const waterLevel=(s:Span)=>poseAtMeters((s.from+s.to)/2).y-surfaceOf(s);
/** The stretch of water nearest the viewer, if any is close enough to see something in it. */
export function waterNear(m:number,reach=260){let best:Span|undefined,least=reach;for(const s of spans){if(!s.water)continue;const d=Math.max(s.from-m,m-s.to,0);if(d<least){least=d;best=s;}}return best;}
export function createWorks(scene:Scene,root:TransformNode,mats:{lining:Material;stone:Material;trim:Material;steel:Material;water:Material;lamp:Material},low:boolean){
 const live=new Map<Span,Mesh[]>(),shadow=new Set<Mesh>(),reach=low?1500:2600;
 function build(s:Span,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const o=poseAtMeters((s.from+s.to)/2),list:Mesh[]=[],data:Partial<Record<keyof typeof mats,VertexData>>=s.kind==='tunnel'?(({lining,stone,trim,lamps})=>({lining,stone,trim,lamp:lamps}))(tunnel(s,o,low)):s.arch?viaduct(s,o):girders(s,o,low);
  if(s.water)data.water=sweep(s.from-6,s.to+6,12,m=>{const y=waterLevel(s)-poseAtMeters(m).y;return [[-150,y],[lastTrack(m)+150,y]];},o,.02);
  for(const [k,d] of Object.entries(data) as [keyof typeof mats,VertexData][]){if(!d.positions?.length)continue;const m=new Mesh(`${s.kind} ${k}`,scene);d.applyToMesh(m);m.parent=root;m.material=mats[k];m.isPickable=false;m.receiveShadows=true;place(m,o.x,o.z,o.y);list.push(m);if(k!=='water'&&k!=='lining'&&k!=='lamp')shadow.add(m);}
  live.set(s,list);
 }
 return {shadow,live,update(meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  for(const s of spans){const d=Math.max(s.from-meters,meters-s.to,0),have=live.get(s);if(d<reach&&!have)build(s,place);else if(d>reach+400&&have){for(const m of have){shadow.delete(m);m.dispose();}live.delete(s);}}
 }};
}
