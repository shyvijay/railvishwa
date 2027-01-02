import {Color3,Matrix,Mesh,Quaternion,Vector3,VertexData,type Scene,type TransformNode} from '@babylonjs/core';
import {kit,type RGB} from '../world/kit';
import {look,type Air} from '../world/look';
import type {Part} from './model';

// The original shell is continuous behind the painted windows. Keep the end
// doors and roof. Remove only the centre band and its sealed window inserts.
export function openBand(p:Part):Part{
 if(p.vehicle!=='coach'||!['livery','cream','glass'].includes(p.material))return p;
 const keep:number[]=[];
 for(let k=0;k<p.indices.length;k+=3){
  let remove=true;
  for(let j=0;j<3;j++){
   const i=p.indices[k+j]*3,x=Math.abs(p.positions[i]),y=p.positions[i+1],z=Math.abs(p.positions[i+2]);
   if(x<1.59||y<1.735||y>3.025||z>9.455)remove=false;
  }
  if(!remove)keep.push(p.indices[k],p.indices[k+1],p.indices[k+2]);
 }
 return {...p,indices:Uint32Array.from(keep)};
}
const pitch=18.32*1984/2046/14;
const figures=['personsitting','personsittingwoman','personman','personsaree'];
type Rider={x:number;y:number;z:number;yaw:number;size:number;phase:number;variant:number};
const palette:Record<string,RGB>={black:[.08,.08,.09],skin:[.78,.49,.31],hair:[.12,.09,.08],lip:[.52,.21,.17],bottom:[.18,.23,.32],bag:[.36,.21,.13]};
const cloth:RGB[]=[[.94,.62,.17],[.21,.61,.66],[.86,.86,.79],[.8,.16,.29],[.24,.43,.78],[.59,.25,.59],[.94,.42,.14],[.19,.58,.39]];

function carriage(scene:Scene,blue:boolean){
 const k=kit(),paint:RGB=blue?[.45,.62,.78]:[.79,.21,.11],steel:RGB=[.68,.68,.63],seat:RGB=[.15,.29,.41];
 k.box(0,.99,0,3.22,.08,18.91,[.21,.22,.23]).box(0,3.09,0,3.22,.1,18.91,[.5,.49,.45]);
 for(const side of [-1,1]){
  const x=1.62*side;
  k.box(x,1.844,0,.065,.212,18.91,paint).box(x,2.925,0,.065,.196,18.91,paint);
  for(const e of [-1,1]){
   k.box(x,2.39,e*9.15,.065,.9,.61,paint);
   k.box(0,2.02,e*9.38,3.18,2,.06,[.36,.35,.32]);
  }
  for(let i=0;i<14;i++){
   const z=(i-6.5)*pitch;
   for(const sign of [-1,1])k.box(x,2.39,z+sign*(pitch/2-.038),.08,.91,.079,paint);
   for(let j=0;j<5;j++)k.box(side*1.676,2.025+j*.17,z,.026,.017,pitch-.13,steel);
   k.box(x,2.39,z,.06,.89,.029,steel).box(x,1.95,z,.15,.045,pitch-.14,steel);
   k.box(side*.85,1.48,z,.43,.11,pitch-.06,seat).box(side*.63,1.72,z,.07,.47,pitch-.06,seat);
  }
 }
 return k.mesh('train GN window grilles and benches',scene);
}

// Split the original figures at the collar, keeping the head pivot at the neck.
// Each batch shares one mesh across all visible coaches and uses the export clock.
function batch(scene:Scene,parts:Part[],variant:number,head:boolean,capacity:number){
 const neck=variant<2?1.03:1.45,positions:number[]=[],normals:number[]=[],colors:number[]=[],indices:number[]=[];
 for(const p of parts.filter(p=>p.vehicle===figures[variant])){
  const remap=new Map<number,number>();
  for(let i=0;i<p.indices.length;i+=3){
   const a=p.indices[i],b=p.indices[i+1],c=p.indices[i+2];
   const above=(p.positions[3*a+1]+p.positions[3*b+1]+p.positions[3*c+1])/3>neck;
   if(above!==head)continue;
   for(const v of [a,b,c]){
    let id=remap.get(v);
    if(id===undefined){
     id=positions.length/3;remap.set(v,id);
     positions.push(p.positions[v*3],p.positions[v*3+1]-(head?neck:0),p.positions[v*3+2]);
     const rgb=palette[p.material]??[1,1,1];
     for(let j=0;j<3;j++){normals.push(p.normals[v*3+j]);colors.push(rgb[j]*(p.colors?.[v*4+j]??1));}
     colors.push(1);
    }
    indices.push(id);
   }
  }
 }
 const mesh=new Mesh('GN '+figures[variant]+(head?' head':' body'),scene),d=new VertexData();
 d.positions=positions;d.normals=normals;d.colors=colors;d.indices=indices;d.applyToMesh(mesh);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);
 const poses=new Float32Array(16*capacity),tints=new Float32Array(4*capacity).fill(1);
 mesh.thinInstanceSetBuffer('matrix',poses,16,false);mesh.thinInstanceSetBuffer('color',tints,4,false);
 return {mesh,poses,tints,count:0,neck};
}

export function generalCrowd(scene:Scene,air:Air,parts:Part[],count:number,blue:boolean){
 if(!count||!figures.every(name=>parts.some(p=>p.vehicle===name)))return;
 const frame=carriage(scene,blue),shell=look(scene,air,'train GN fittings','solid',{color:'#ffffff',doubleSided:true});
 frame.material=shell;frame.isVisible=false;
 const material=look(scene,air,'train GN passengers','solid',{color:'#ffffff',doubleSided:true});
 const groups=figures.flatMap((_,i)=>[batch(scene,parts,i,false,56*count),batch(scene,parts,i,true,56*count)]);
 for(const g of groups)g.mesh.material=material;
 const cars:{parent:TransformNode;panel:Mesh;riders:Rider[];near:boolean}[]=[];
 const rotation=new Quaternion(),scale=new Vector3(),origin=new Vector3(),pose=new Matrix(),world=new Matrix();
 function attach(parent:TransformNode,panel:Mesh,row:number){
  const shellInstance=frame.createInstance('GN open windows');shellInstance.parent=parent;shellInstance.isPickable=false;
  const riders:Rider[]=[];
  let seed=901+row*313;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const side of [-1,1])for(let i=0;i<14;i++)for(let j=0;j<4;j++){
   const seated=j<2;
   riders.push({x:side*(seated?.84:.29),y:1.03,z:(i-6.5)*pitch+(j%2?.32:-.32)+(rand()-.5)*.095,
    yaw:side*Math.PI/2+(rand()-.5)*.54,size:.94+.095*rand(),phase:rand()*32,variant:(seated?0:2)+(rand()<.43?1:0)});
  }
  cars.push({parent,panel,riders,near:false});
 }
 function update(){
  const camera=scene.activeCamera;if(!camera)return;
  const t=air.time;
  for(const g of groups)g.count=0;
  for(const car of cars){
   const parent=car.parent.computeWorldMatrix(true),m=parent.m;
   const dist=Math.hypot(m[12]-camera.position.x,m[13]-camera.position.y,m[14]-camera.position.z);
   car.near=dist<(car.near?146:130)&&car.parent.isEnabled();
   car.panel.isVisible=!car.near;
   if(!car.near)continue;
   for(const r of car.riders){
    const p=r.phase,body=groups[2*r.variant],head=groups[2*r.variant+1],i=body.count++;
    head.count++;
    const roll=.028*Math.sin(t*2.6)+.016*Math.sin(t*1.43+p),rise=.006*Math.sin(t*2.2+p);
    const sway=.021*Math.sin(t*2.6)+.012*Math.sin(t*1.43+p);
    scale.setAll(r.size);origin.set(r.x,r.y+rise,r.z+sway);
    Quaternion.RotationYawPitchRollToRef(r.yaw,0,roll,rotation);
    Matrix.ComposeToRef(scale,rotation,origin,pose);pose.multiplyToRef(parent,world);
    world.copyToArray(body.poses,i*16);
    const shirt=cloth[Math.floor(p)%cloth.length];
    body.tints.set(shirt,i*4);
    // Carry the head with the torso before applying its own glance and nod.
    origin.x+=pose.m[4]*head.neck;origin.y+=pose.m[5]*head.neck;origin.z+=pose.m[6]*head.neck;
    const glance=.58*Math.tanh(2*Math.sin(t*(.39+.15*Math.sin(p))+p));
    Quaternion.RotationYawPitchRollToRef(r.yaw+glance,.09*Math.sin(t*1.15+p)+.04,roll,rotation);
    Matrix.ComposeToRef(scale,rotation,origin,pose);pose.multiplyToRef(parent,world);
    world.copyToArray(head.poses,i*16);
    const skin=.91+.14*Math.sin(p*7);head.tints[i*4]=skin;head.tints[i*4+1]=skin;head.tints[i*4+2]=skin;
   }
  }
  for(const g of groups){
   g.mesh.setEnabled(g.count>0);if(!g.count)continue;
   g.mesh.thinInstanceCount=g.count;g.mesh.thinInstanceBufferUpdated('matrix');g.mesh.thinInstanceBufferUpdated('color');
  }
 }
 scene.onBeforeRenderObservable.add(update);
 return {attach,light(dusk:number){material.emissiveColor.set(.14+.26*dusk,.115+.20*dusk,.09+.15*dusk);}};
}
