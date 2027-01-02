import {Scene, MeshBuilder, TransformNode, StandardMaterial, Mesh, VertexData, Vector3, Color3} from '@babylonjs/core';
import {box,mat,textured} from './parts';
const ring=[[-1.34,.86],[-1.53,1.08],[-1.53,3.00],[-1.42,3.31],[-1.1,3.55],[-.60,3.67],[.60,3.67],[1.1,3.55],[1.42,3.31],[1.53,3.00],[1.53,1.08],[1.34,.86]];
/** Extrudes a closed profile. Shallow corners are smooth; sharp ones stay crisp. */
function shell(scene:Scene,parent:TransformNode,name:string,profile:number[][],length:number,material:StandardMaterial){
 const positions:number[]=[],indices:number[]=[],normals:number[]=[],uvs:number[]=[],n=profile.length;
 const face=profile.map((a,i)=>{const b=profile[(i+1)%n],x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [-y/l,x/l];});
 const corner=(i:number,at:number)=>{const f=face[i],g=face[at===0?(i-1+n)%n:(i+1)%n];if(f[0]*g[0]+f[1]*g[1]<.78)return f;const x=f[0]+g[0],y=f[1]+g[1],l=Math.hypot(x,y);return [x/l,y/l];};
 for(let i=0;i<n;i++){const j=(i+1)%n,k=positions.length/3;for(const [v,q] of [[i,corner(i,0)],[j,corner(i,1)]] as const)for(const z of [-length/2,length/2]){positions.push(profile[v][0],profile[v][1],z);normals.push(q[0],q[1],0);uvs.push(v/(n-1),z/length+.5);}
  indices.push(k,k+1,k+2,k+2,k+1,k+3);}
 for(const e of [-1,1]){const k=positions.length/3;for(const [x,y] of profile){positions.push(x,y,e*length/2);normals.push(0,0,e);uvs.push(x*.3,y*.3);}for(let i=1;i<n-1;i++)indices.push(k,e>0?k+i+1:k+i,e>0?k+i:k+i+1);}
 const m=new Mesh(name,scene),data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;data.applyToMesh(m);
 m.parent=parent;m.material=material;return m;
}
function cylinder(scene:Scene,parent:TransformNode,name:string,diameter:number,height:number,x:number,y:number,z:number,m:StandardMaterial,axis:'x'|'y'|'z'='y'){
 const o=MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:16},scene);o.parent=parent;o.position.set(x,y,z);if(axis==='x')o.rotation.z=Math.PI/2;if(axis==='z')o.rotation.x=Math.PI/2;o.material=m;return o;
}
export function createTrain(scene:Scene){
 const root=new TransformNode('train',scene);
 const navy=textured(scene,'paint navy','#315570',.35,.05),cream=textured(scene,'ivory livery','#d4d9d4',.22,.06),roof=textured(scene,'brushed roof','#888f91',.35,.15,4),metal=mat(scene,'steel trim','#797f81',.38),dark=textured(scene,'rubber and bogies','#20272b',.07,.18,3),seat=textured(scene,'woven upholstery','#3d7389',.05,.10,3),wall=textured(scene,'molded interior panels','#b9b9ad',.12,.08,2),cover=textured(scene,'antimacassar upholstery','#c9c3ae',.05,.2,3),wood=textured(scene,'wood laminate','#695b47',.1,.21,3),floor=textured(scene,'coach flooring','#6f706a',.07,.22,5),glass=mat(scene,'window glass','#9db5ba',.8);glass.alpha=.06;
 const tinted=mat(scene,'reflective window','#253c43',.8);tinted.emissiveColor=new Color3(.035,.055,.06);
 const lamps=mat(scene,'headlight','#e5e7c4',.8);lamps.emissiveColor=new Color3(.85,.82,.54);
 const interior=new TransformNode('passenger-interior',scene);interior.parent=root;
 box(scene,interior,'floor',3.03,.14,19,0,.87,0,floor);
 box(scene,interior,'ceiling panel',2.97,.12,19,0,3.48,0,wall);
 for(const x of [-1.51,1.51]){
   box(scene,interior,'lower interior wall',.14,.84,19,x,1.35,0,wall);
   box(scene,interior,'upper wall panel',.14,.48,19,x,3.22,0,wall);
   box(scene,interior,'window sill',.23,.09,19,x,1.84,0,metal);
   box(scene,interior,'overhead luggage rack',.66,.07,19,x*.75,3.08,0,metal);
   for(let z=-8.4;z<9.0;z+=2.4){
     box(scene,interior,'thin window pillar',.14,1.55,.19,x,2.32,z,wall);
     box(scene,interior,'window side gasket',.16,1.45,.06,x,2.3,z+.12,dark);
     box(scene,interior,'window upper gasket',.19,.055,2.17,x,2.99,z+1.2,dark);
     box(scene,interior,'window lower gasket',.19,.055,2.17,x,1.87,z+1.2,dark);
     if(z+1.2<9.1)box(scene,interior,'window glass',.025,1.07,2.13,x,2.43,z+1.2,glass);
   }
 }
 for(let z=-7.8;z<8;z+=2.4)for(const x of [-.96,.96]){
   const pad=(name:string,w:number,t:number,l:number,y:number,dz:number,tilt:number,m:StandardMaterial)=>{const r=t*.46,shape:Vector3[]=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;shape.push(new Vector3(Math.sign(Math.cos(a))*(w/2-r)+Math.cos(a)*r,Math.sign(Math.sin(a))*(t/2-r)+Math.sin(a)*r,0));}
    const o=MeshBuilder.ExtrudeShape(name,{shape,path:[new Vector3(0,0,-l/2),new Vector3(0,0,l/2)],cap:Mesh.CAP_ALL},scene);o.parent=interior;o.position.set(x,y,z+dz);o.rotation.x=tilt;o.material=m;return o;};
   pad('fabric seat cushion',.80,.17,.62,1.31,.02,0,seat);pad('sloped fabric seatback',.80,.17,.98,1.80,-.36,Math.PI/2-.16,seat);
   pad('headrest',.62,.13,.30,2.26,-.38,Math.PI/2-.16,cover);
   for(const offset of [-.31,.31])box(scene,interior,'armrest',.075,.075,.53,x+offset,1.59,z,metal);
   box(scene,interior,'seat support',.12,.48,.12,x,1.06,z,metal);
 }
 box(scene,interior,'window table',.58,.065,.78,1.18,1.67,1.05,wood);
 for(const z of [-9.49,9.49])box(scene,interior,'end bulkhead',3.04,2.58,.12,0,2.18,z,wall);
 const exterior=new TransformNode('passenger-exterior',scene);exterior.parent=root;
 const locomotiveExterior=new TransformNode('locomotive-exterior',scene);locomotiveExterior.parent=root;locomotiveExterior.position.z=20;
 const cab=new TransformNode('driver-cab',scene);cab.parent=root;cab.position.z=20;
 function bogies(parent:TransformNode){
   box(scene,parent,'underframe',2.6,.34,18.5,0,.73,0,dark);
   for(const z of [-6.2,6.2]){
     box(scene,parent,'bogie assembly',2.37,.35,2.75,0,.56,z,dark);
     for(const dz of [-.95,.95]){
       cylinder(scene,parent,'axle',.11,2.2,0,.47,z+dz,metal,'x');
       for(const x of [-.90,.90]){
         cylinder(scene,parent,'wheel flange',.85,.17,x,.47,z+dz,dark,'x');
         cylinder(scene,parent,'wheel hub',.35,.19,x,.47,z+dz,metal,'x');
       }
     }
   }
   for(const z of [-9.7,9.7])box(scene,parent,'coupler',.35,.24,.7,0,.82,z,dark);
 }
 function body(parent:TransformNode,locomotive=false){
   const hull=shell(scene,parent,locomotive?'rounded locomotive hull':'rounded coach hull',ring,18.8,locomotive?cream:navy);hull.material!.backFaceCulling=false;
   const roofProfile=ring.slice(2,10).map(([x,y])=>[x*1.006,y+.016]);const upper=shell(scene,parent,'curved roof',roofProfile,18.8,roof);upper.material!.backFaceCulling=false;
   for(const z of [-9.37,9.37])box(scene,parent,'end face',2.77,2.45,.09,0,2.12,z,locomotive?cream:navy);
   for(const x of [-1.545,1.545]){
     box(scene,parent,'window livery band',.036,.67,18.1,x,2.66,0,locomotive?navy:cream);
     box(scene,parent,'lower waist stripe',.035,.10,18.1,x,1.65,0,cream);
     if(locomotive){
       for(let z=-6.5;z<7;z+=2.1){box(scene,parent,'equipment vent',.06,.85,1.6,x,2.05,z,dark);for(let i=0;i<6;i++)box(scene,parent,'vent slat',.075,.035,1.5,x,1.73+i*.12,z,metal);}
     }else for(let z=-7.8;z<8;z+=2.4){
       box(scene,parent,'window seal',.055,.61,1.65,x,2.66,z,dark);
       box(scene,parent,'window glazing',.065,.51,1.49,x,2.66,z,tinted);
     }
     for(const z of [-8.75,8.75]){box(scene,parent,'door outline',.06,2.05,.75,x,2,z,dark);box(scene,parent,'door panel',.075,1.92,.65,x,2,z,locomotive?cream:navy);box(scene,parent,'door window',.085,.51,.37,x,2.66,z,tinted);}
   }
   bogies(parent);
 }
 body(exterior);body(locomotiveExterior,true);
 for(const z of [-20,-40,-60]){const coach=new TransformNode('carriage',scene);coach.parent=root;coach.position.z=z;body(coach);}
 for(const x of [-.66,.66]){box(scene,locomotiveExterior,'front windscreen seal',1.05,.75,.1,x,2.77,9.43,dark);box(scene,locomotiveExterior,'front windscreen',.94,.65,.115,x,2.77,9.44,tinted);}
 for(const x of [-.83,.83])cylinder(scene,locomotiveExterior,'headlight',.23,.11,x,1.68,9.49,lamps,'z');
 box(scene,locomotiveExterior,'pantograph base',1.65,.13,2.7,0,3.79,-2,metal);
 for(const x of [-.5,.5])for(const z of [-2.75,-1.25]){
   const bar=box(scene,locomotiveExterior,'pantograph linkage',.08,1.28,.08,x,4.35,z,metal);bar.rotation.x=z<-2?.67:-.67;
 }
 box(scene,locomotiveExterior,'pantograph contact',1.85,.08,.15,0,5.04,-2,dark);
 // Cab-mode camera sits behind a real dashboard and above a full-width windshield.
 box(scene,cab,'cab floor',2.98,.12,3.15,0,.95,8,floor);
 box(scene,cab,'cab roof',3,.14,3.15,0,3.48,8,roof);
 box(scene,cab,'cab front apron',3.05,.83,.13,0,1.39,9.5,wall);
 box(scene,cab,'windscreen frame top',3.05,.25,.16,0,3.34,9.5,wall);
 for(const x of [-1.48,1.48]){
   box(scene,cab,'cab side pillar',.18,2.38,.17,x,2.25,9.5,wall);
   box(scene,cab,'cab side panel',.14,1.04,3.12,x,1.47,8,wall);
 }
 box(scene,cab,'windscreen divider',.075,1.5,.09,0,2.55,9.5,dark);
 for(const x of [-.74,.74])box(scene,cab,'windscreen',1.38,1.50,.035,x,2.48,9.53,glass);
 const dash=box(scene,cab,'driver control console',2.80,.31,.8,0,1.75,8.75,dark);dash.rotation.x=-.12;
 for(let i=0;i<3;i++){const x=-.62+i*.39;cylinder(scene,cab,'instrument bezel',.25,.06,x,1.95,8.52,metal,'y');cylinder(scene,cab,'instrument face',.20,.065,x,1.96,8.52,tinted,'y');}
 for(const x of [.68,.93]){box(scene,cab,'switch',.095,.08,.14,x,1.95,8.55,cream);box(scene,cab,'switch base',.16,.04,.20,x,1.90,8.55,metal);}
 box(scene,cab,'throttle lever',.055,.26,.055,1.12,2.05,8.61,metal);
 box(scene,cab,'throttle grip',.18,.08,.08,1.12,2.19,8.61,dark);
 bogies(interior);
 function setView(view:'passenger'|'locomotive'|'aerial'){
   interior.setEnabled(view==='passenger');exterior.setEnabled(view!=='passenger');
   cab.setEnabled(view==='locomotive');locomotiveExterior.setEnabled(view!=='locomotive');
 }
 // Merge static meshes with a common material per coach/cab. Preserve world
 // transforms when putting merged geometry back under the camera-mode node.
 for(const group of root.getChildTransformNodes(true)){
   const batches=new Map<StandardMaterial,Mesh[]>();
   for(const m of group.getChildMeshes(true)){
     if(!(m instanceof Mesh)||!(m.material instanceof StandardMaterial))continue;
     const list=batches.get(m.material)??[];list.push(m);batches.set(m.material,list);
   }
   for(const [material,list] of batches){
     if(list.length<2)continue;
     group.computeWorldMatrix(true);list.forEach(m=>m.computeWorldMatrix(true));
     const merged=Mesh.MergeMeshes(list,true,true);
     if(merged){merged.material=material;merged.name=group.name+' / '+material.name;merged.setParent(group);merged.isPickable=false;}
   }
 }
 const alignment=root.getChildTransformNodes(true).map(group=>({group,offset:group.position.z}));
 function setAlignment(resolve?: (offset:number)=>{x:number;y:number;z:number;yaw:number;pitch?:number}){
  for(const {group,offset} of alignment){const p=resolve?.(offset)??{x:0,y:0,z:offset,yaw:0};group.position.set(p.x,p.y,p.z);group.rotation.set(-(p.pitch??0),p.yaw,0);}
 }
 setView('passenger');
 return {root,interior,exterior,locomotiveExterior,cab,alignment,setView,setAlignment};
}
