import {type AbstractMesh,type Mesh,type Scene,type StandardMaterial,TransformNode} from '@babylonjs/core';
import {kit,type RGB} from '../world/kit';
import type {Part} from './model';
// The first coach as the FPV drone finds it: both right-hand doors open, a vestibule behind each, and the saloon at its full length.
// The Window view needs only the front half, so the rest is made here from the same parts, the first time the drone comes.
export type Box={min:[number,number,number];max:[number,number,number]};
/** Takes everything inside a box out of a part, cutting triangles along its sides. */
export function cutBox(p:Part,b:Box):Part{
 const S=p.colors?12:8,pos=p.positions,out:number[][]=[],index:number[]=[],read=(i:number)=>{const v=[pos[i*3],pos[i*3+1],pos[i*3+2],p.normals[i*3],p.normals[i*3+1],p.normals[i*3+2],p.uvs?p.uvs[i*2]:0,p.uvs?p.uvs[i*2+1]:0];if(p.colors)for(let c=0;c<4;c++)v.push(p.colors[i*4+c]);return v;};
 const kept=new Map<number,number>(),keep=(i:number)=>{let k=kept.get(i);if(k===undefined)kept.set(i,k=out.push(read(i))-1);return k;};
 for(let t=0;t<p.indices.length;t+=3){const tri=[p.indices[t],p.indices[t+1],p.indices[t+2]];
  if([0,1,2].some(a=>tri.every(i=>pos[i*3+a]<=b.min[a])||tri.every(i=>pos[i*3+a]>=b.max[a]))){for(const i of tri)index.push(keep(i));continue;}
  let rest=tri.map(read);
  for(let a=0;a<3&&rest.length>2;a++)for(const [edge,sign] of [[b.min[a],-1],[b.max[a],1]]){const off:number[][]=[],on:number[][]=[];
   rest.forEach((v,i)=>{const w=rest[(i+1)%rest.length],d=(v[a]-edge)*sign,e=(w[a]-edge)*sign;if(d>=0)off.push(v);if(d<=0)on.push(v);if(d*e<0){const u=d/(d-e),x=v.map((q,k)=>q+(w[k]-q)*u);off.push(x);on.push(x);}});
   if(off.length>2){const k=out.length;out.push(...off);for(let i=1;i<off.length-1;i++)index.push(k,k+i,k+i+1);}rest=on;if(rest.length<3)break;}
 }
 const pick=(from:number,n:number)=>{const f=new Float32Array(out.length*n);out.forEach((v,i)=>{for(let c=0;c<n;c++)f[i*n+c]=v[from+c];});return f;};
 return {...p,positions:pick(0,3),normals:pick(3,3),uvs:p.uvs?pick(6,2):p.uvs,colors:p.colors?pick(8,4):p.colors,indices:new Uint32Array(index)} as Part;
}
const FLOOR=.94,WALL=9.15,END=11.5;
/** What is cut away for the doors on the right, and for the sliding doors at both ends of the saloon. */
export const doorway=(z:number):Box=>({min:[1.2,.97,z-.43],max:[1.8,2.985,z+.43]});
const FAR:[number,number]=[-20,20];
export function createThrough(scene:Scene,o:{parts:Part[];interior:TransformNode;exterior:TransformNode;/** Middle of the doors, from the middle of the coach. */door:number;vande:boolean;mesh(p:Part):Mesh;room(name:string):StandardMaterial;outer(m:string):StandardMaterial}){
 const inside=new TransformNode('walk-through coach',scene),shell=new TransformNode('coach with open doors',scene);inside.parent=o.interior.parent;shell.parent=o.interior.parent;
 const casters:AbstractMesh[]=[],add=(m:AbstractMesh,to:TransformNode,cast:boolean)=>{m.parent=to;m.isPickable=false;if(cast)casters.push(m);return m;};
 const turned=new TransformNode('rear half',scene);turned.parent=inside;turned.rotation.y=Math.PI;
 for(const p of o.parts.filter(p=>p.vehicle==='saloon')){
  const front=cutBox(cutBox(p,{min:[FAR[0],FAR[0],FAR[0]],max:[FAR[1],FAR[1],0]}),{min:[-.43,FLOOR+.001,8.98],max:[.43,2.93,9.3]});if(!front.indices.length)continue;
  const m=o.mesh(front);m.material=o.room(p.material);add(m,inside,/panel|trim|floor/.test(p.material));if(p.material!=='decal')add(m.createInstance(m.name+' rear'),turned,/panel|trim|floor/.test(p.material));
 }
 for(const p of o.parts.filter(p=>p.vehicle==='seat')){const m=o.mesh(p);m.material=o.room(p.material);m.isVisible=false;m.parent=inside;for(let row=-11;row<6;row++)for(const x of [-1,1]){const i=add(m.createInstance(m.name),inside,false);i.position.set(x,FLOOR,2.42+row*.98);}}
 const wall:RGB=[.80,.78,.72],grey:RGB=[.40,.42,.44],dark:RGB=[.13,.14,.15],steel:RGB=[.62,.64,.66],yellow:RGB=[.85,.66,.10],green:RGB=[.10,.42,.22],red:RGB=[.58,.12,.09],k=kit(),lamps=kit(),mid=(WALL+END)/2,len=END-WALL;
 const leaf:RGB=o.vande?[.56,.58,.60]:[.72,.72,.70];
 for(const e of [-1,1]){const z=e*mid,d=e*o.door;
  k.box(0,FLOOR-.03,z,3.0,.06,len,[.30,.31,.32]).box(0,3.30,z,3.0,.06,len,wall).box(-1.49,2.1,z,.04,2.4,len,wall).box(0,2.1,e*END,3.0,2.4,.05,wall);
  // The open side: wall either side of the doorway and over it, with a lined reveal out to the body.
  const a=Math.min(e*WALL,e*END),b=Math.max(e*WALL,e*END),lo=d-.44,hi=d+.44;if(lo-a>.02)k.box(1.49,2.1,(a+lo)/2,.04,2.4,lo-a,wall);if(b-hi>.02)k.box(1.49,2.1,(hi+b)/2,.04,2.4,b-hi,wall);k.box(1.49,3.14,d,.04,.33,.88,wall);
  for(const s of [-1,1])k.box(1.555,1.97,d+s*.445,.16,2.06,.03,dark);k.box(1.555,3.0,d,.16,.03,.9,dark).box(1.50,.958,d,.36,.03,.86,yellow).box(1.50,.965,d,.30,.03,.80,steel);
  for(const s of [-1,1])k.box(1.43,1.95,d+s*.53,.035,1.0,.035,yellow);
  if(o.vande)k.box(1.70,2.02,d-e*1.06,.05,2.06,.98,leaf).box(1.73,2.4,d-e*1.06,.012,.86,.50,dark); // the door has slid along the outside
  else k.box(1.06,1.98,d+e*.50,.84,2.0,.045,leaf).box(1.06,2.5,d+e*.47,.40,.66,.02,dark).box(.74,1.95,d+e*.465,.03,.22,.03,steel); // the door has swung inwards
  // Gangway to the next vehicle, washroom door, notices.
  k.box(0,1.98,e*(END-.035),.92,2.08,.03,grey).box(0,1.98,e*(END-.055),.80,1.98,.02,[.50,.52,.53]).box(0,2.35,e*(END-.07),.42,.74,.02,dark);
  k.box(-1.455,1.94,z,.03,1.98,.74,[.55,.57,.58]).box(-1.435,2.0,z+.28,.03,.12,.03,steel).box(-1.435,2.55,z,.012,.16,.16,[.12,.28,.55]).box(.95,2.75,e*(END-.03),.30,.14,.012,green).box(-.95,1.5,e*(END-.07),.14,.40,.10,red);
  lamps.box(0,3.262,z,.9,.012,.30,[1,1,1]);
 }
 const room=k.mesh('vestibules',scene);room.material=o.room('vestibule');add(room,inside,true);const lit=lamps.mesh('vestibule lamps',scene);lit.material=o.room('light');add(lit,inside,false);
 for(const p of o.parts.filter(p=>p.vehicle==='coach'&&p.material!=='tail')){const m=o.mesh(cutBox(cutBox(p,doorway(o.door)),doorway(-o.door)));m.material=o.outer(p.material);add(m,shell,/livery|icf|grey|sand|blue|cream|roof|under|steel/.test(p.material));}
 const own=o.interior.getChildMeshes().filter(m=>/^train (saloon|seat)/.test(m.name));let now=-1;
 return {casters,groups:[inside,shell],/** 0: the plain coach; 1: doors open, seen from outside; 2: from within, where the shell would shut out the sun. */show(state:0|1|2,outside:boolean){
  if(outside)o.exterior.setEnabled(!state);if(state)o.interior.setEnabled(true);if(state===now)return;now=state;if(!state&&outside)o.interior.setEnabled(false);inside.setEnabled(state>0);shell.setEnabled(state===1);for(const m of own)m.setEnabled(!state);}};
}
