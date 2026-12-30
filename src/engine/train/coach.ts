import {Scene, MeshBuilder, TransformNode, StandardMaterial, Color3} from '@babylonjs/core';
import {box,mat} from '../terrain/world';
export function createTrain(scene:Scene){
 const root=new TransformNode('train',scene);
 const navy=mat(scene,'coach blue','#244e70',.35), cream=mat(scene,'cream band','#d9d8c5',.2), metal=mat(scene,'metal','#68757e',.45), dark=mat(scene,'rubber','#202a2f'), seat=mat(scene,'upholstery','#28586a'), wall=mat(scene,'inner panels','#b3ad96'), wood=mat(scene,'table','#584f3c'), glass=mat(scene,'glass','#aabec0',.8);glass.alpha=.12;
 const interior=new TransformNode('interior',scene);interior.parent=root;
 box(scene,interior,'floor',3.05,.14,19,0,.82,0,wall);
 box(scene,interior,'ceiling',3.05,.14,19,0,3.5,0,wall);
 for(const x of [-1.52,1.52]){
   box(scene,interior,'lower wall',.14,.95,19,x,1.36,0,navy);
   box(scene,interior,'upper wall',.14,.40,19,x,3.25,0,cream);
   for(let z=-8.5;z<=8.5;z+=2.4){
     box(scene,interior,'window mullion',.16,1.55,.36,x,2.32,z,cream);
     box(scene,interior,'window rubber',.18,.08,2.04,x,1.85,z+1.2,dark);
     if(z+1.2<8.8)box(scene,interior,'window glass',.025,1.15,1.96,x,2.48,z+1.2,glass);
   }
 }
 for(let z=-7.8;z<8;z+=2.4)for(const x of [-.96,.96]){
   box(scene,interior,'seat',.85,.17,.69,x,1.30,z,seat);
   box(scene,interior,'seatback',.85,1.02,.18,x,1.73,z-.29,seat);
   box(scene,interior,'headrest',.67,.20,.20,x,2.19,z-.29,cream);
   box(scene,interior,'seat support',.12,.5,.12,x,1.05,z,metal);
 }
 box(scene,interior,'window table',.65,.09,.85,1.17,1.65,.75,wood);
 for(const z of [-9.5,9.5]) box(scene,interior,'end bulkhead',3.04,2.7,.13,0,2.15,z,wall);
 function carriage(z:number,locomotive=false){
   box(scene,root,'body',3.05,2.5,18.8,0,2.1,z,locomotive?cream:navy);
   box(scene,root,'window band',3.09,.65,18.1,0,2.65,z,locomotive?navy:cream);
   box(scene,root,'roof',2.9,.25,18.8,0,3.49,z,metal);
   for(const x of [-1.55,1.55])for(let a=-7.5;a<8;a+=2.4)box(scene,root,'window',.055,.51,1.45,x,2.67,z+a,dark);
   for(const a of [-6,6])for(const x of [-.88,.88]){
     const wheel=MeshBuilder.CreateCylinder('wheel',{height:.18,diameter:.85,tessellation:16},scene);wheel.parent=root;wheel.rotation.z=Math.PI/2;wheel.position.set(x,.49,z+a);wheel.material=dark;
   }
 }
 for(const z of [-20,-40,-60,20])carriage(z,z===20);
 box(scene,root,'undercarriage',2.6,.45,19,0,.53,0,dark);
 return {root,interior};
}
