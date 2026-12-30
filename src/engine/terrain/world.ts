import {Scene, MeshBuilder, StandardMaterial, TransformNode, Mesh, VertexData, Matrix, Quaternion, Vector3, Color3, VertexBuffer} from '@babylonjs/core';
import {mat,textured,noise} from './materials';
import {warpDomain,fbm,biomeWave,snowMask} from '../cinematic/procedural';
import {createFlowWater,streamCenter,streamLevel,streamWeight,updateWaterMesh} from '../cinematic/water';
export {mat} from './materials';
export const CHUNK=120;
export function box(scene:Scene,parent:TransformNode,name:string,w:number,h:number,d:number,x:number,y:number,z:number,material:StandardMaterial){
 const b=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);b.parent=parent;b.position.set(x,y,z);b.material=material;return b;
}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function terrainHeight(x:number,z:number){
 const side=Math.abs(x);const w=side<5?0:smooth(5,44,side);
 const km=z/1000,ghat=smooth(54,62,km)*(1-smooth(97,106,km));
 const ridge=1-Math.exp(-Math.max(0,side-10)/140);
 const [wx,wz]=warpDomain(x,z);
 const broad=(Math.sin(wz*.0029+wx*.005)*.5+Math.cos(wz*.0015-wx*.006)*.5);
 const rolling=6+3.4*Math.sin(wz*.015+wx*.033)+1.9*Math.cos(wz*.023-wx*.046);
 // Broad asymmetric ridges and valleys, smoothly blended into the illustrative route.
 const mountain=(x<0?112:76)*ridge*(.78+.23*Math.sin(z*.0019+x*.012)) + ridge*32*broad;
 const erosion=3*Math.sin(wx*.07+wz*.035)+1.3*Math.cos(wz*.08-wx*.06)+(fbm(wx*.018,3,wz*.018)-.5)*8;
 const base=-.22+w*(rolling+ghat*(mountain+erosion));
 // This is an illustrative stream, not a mapped river. Broad cut preserves the rail bed.
 const cut=(1-smooth(25,43,Math.abs(x-streamCenter(z))))*streamWeight(z)*smooth(5,12,Math.abs(x));
 return base*(1-cut)+Math.min(base,streamLevel(z)-.65)*cut;
}
export function terrainGeometry(index:number,low:boolean){
 const columns=low?40:48,rows=low?20:30,width=1600;
 const positions:number[]=[],indices:number[]=[],colors:number[]=[],normals:number[]=[],uvs:number[]=[];
 const xs=Array.from({length:columns+1},(_,i)=>{const n=i/columns*2-1;return Math.sign(n)*Math.pow(Math.abs(n),2.65)*width/2;});
 const zs=Array.from({length:rows+1},(_,j)=>j/rows*CHUNK);
 for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
   const x=xs[i],z=zs[j]+index*CHUNK,h=terrainHeight(x,z);positions.push(x,h,zs[j]);uvs.push(x/14,z/14);
   const moisture=.5+.5*Math.sin(z*.018+x*.044)*Math.cos(z*.011-x*.059);
   const rock=smooth(55,105,h)*(.2+.65*noise(Math.round(x*3)+Math.round(z*3)*17));
   const green=Color3.Lerp(new Color3(.44,.47,.27),new Color3(.27,.43,.22),moisture);
   const groundTone=Color3.Lerp(green,new Color3(.38,.34,.29),rock);
   const slopeY=1; // Alpine routes may supply measured slope; snow is disabled here.
   const tone=Color3.Lerp(groundTone,new Color3(.91,.94,.96),snowMask(h,slopeY,2200,false));
   const shade=.88+.12*noise(Math.round(x*9)+Math.round(z*9)*19);
   colors.push(tone.r*shade,tone.g*shade,tone.b*shade,1);
 }
 // Babylon's left-handed normal convention requires this triangle winding.
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){const a=j*(columns+1)+i,b=a+columns+1;indices.push(a,a+1,b,a+1,b+1,b);}
 VertexData.ComputeNormals(positions,indices,normals);
 const data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.colors=colors;data.uvs=uvs;
 // Use the same triangular interpolation as the actual terrain to place vegetation.
 function surface(x:number,z:number){
   x=Math.max(xs[0],Math.min(xs[columns],x));z=Math.max(0,Math.min(CHUNK,z));
   let i=0;while(i<columns-1&&xs[i+1]<x)i++;
   let j=Math.min(rows-1,Math.floor(z/CHUNK*rows));
   const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
   const a=(j*(columns+1)+i)*3+1,b=a+(columns+1)*3;
   return u+v<=1?positions[a]*(1-u-v)+positions[a+3]*u+positions[b]*v:
     positions[a+3]*(1-v)+positions[b]*(1-u)+positions[b+3]*(u+v-1);
 }
 return {data,surface};
}
function matrices(list:{x:number;y:number;z:number;s:number;angle?:number;stretch?:Vector3}[]){
 const buf=new Float32Array(list.length*16);
 list.forEach((p,i)=>Matrix.Compose(p.stretch??new Vector3(p.s,p.s,p.s),Quaternion.RotationAxis(Vector3.Up(),p.angle??0),new Vector3(p.x,p.y,p.z)).copyToArray(buf,i*16));
 return buf;
}
export function instances(mesh:Mesh,list:Parameters<typeof matrices>[0]){
 mesh.isVisible=list.length>0;mesh.thinInstanceSetBuffer('matrix',matrices(list),16,true);if(list.length)mesh.thinInstanceRefreshBoundingInfo();
}
export function makeTree(scene:Scene,variant:number,detail:boolean,trunk:StandardMaterial,foliage:StandardMaterial){
 const pieces:Mesh[]=[];
 const core=MeshBuilder.CreateCylinder('trunk-source',{height:3.8,diameterTop:.15,diameterBottom:.44,tessellation:7},scene);core.position.y=1.9;core.material=trunk;pieces.push(core);
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2+variant*.5,tip=new Vector3(Math.cos(a)*1.15,4.2+noise(i+variant)*.5,Math.sin(a)*1.15),start=new Vector3(0,2.35,0);
   const branch=MeshBuilder.CreateCylinder('branch-source',{height:Vector3.Distance(start,tip),diameterTop:.055,diameterBottom:.18,tessellation:5},scene);branch.position=Vector3.Center(start,tip);branch.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),tip.subtract(start).normalize(),new Quaternion());branch.material=trunk;pieces.push(branch);
 }
 const crown:Mesh[]=[];
 for(let i=0;i<(detail?11:7);i++){
   const a=i*2.39996+variant*.72,r=i===0?0:1.4+noise(i+variant*83)*.8, h=4.2+(i===0?1.1:noise(i*27+variant)*1.05);
   const leaf=MeshBuilder.CreateIcoSphere('crown-source',{radius:1.25+noise(i*7+variant)*.6,subdivisions:detail?2:1,flat:false},scene);
   const pos=leaf.getVerticesData(VertexBuffer.PositionKind)!;
   for(let k=0;k<pos.length;k+=3){const f=.84+.25*noise(Math.round(pos[k]*70)+Math.round(pos[k+1]*70)*13+Math.round(pos[k+2]*70)*47+variant*3);pos[k]*=f;pos[k+1]*=f;pos[k+2]*=f;}
   leaf.updateVerticesData(VertexBuffer.PositionKind,pos);const normals:number[]=[];VertexData.ComputeNormals(pos,leaf.getIndices()!,normals);leaf.updateVerticesData(VertexBuffer.NormalKind,normals);
   leaf.position.set(Math.cos(a)*r,h,Math.sin(a)*r);leaf.scaling.set(1.05,.67+noise(i+variant)*.30,1.05);leaf.material=foliage;crown.push(leaf);
 }
 const barkMesh=Mesh.MergeMeshes(pieces,true,true,undefined,false,true)!;const canopyMesh=Mesh.MergeMeshes(crown,true,true,undefined,false,true)!;
 barkMesh.name='tree-bark-template';canopyMesh.name='tree-canopy-template';for(const m of [barkMesh,canopyMesh]){m.isVisible=false;m.isPickable=false;}
 return [barkMesh,canopyMesh];
}
export function createWorld(scene:Scene,low:boolean){
 const ground=textured(scene,'terrain earth','#ffffff',.01,.13,2);
 const rail=mat(scene,'rail steel','#68767a',.55),sleeper=textured(scene,'concrete sleeper','#a5a09a',.06,.24,3),ballast=textured(scene,'crushed basalt ballast','#77736b',.04,.46,36),pole=mat(scene,'galvanized steel','#7e8582',.26),trunk=textured(scene,'bark','#554537',.02,.28,3);
 const leaves=['#304b2c','#426637','#405a2c'].map((color,i)=>textured(scene,'leaf texture '+i,color,.02,.28,3));
 const prototypes=leaves.map((l,i)=>makeTree(scene,i,!low,trunk,l));
 const stone=mat(scene,'basalt rock','#59584e',.03);
 const rockPrototype=MeshBuilder.CreateIcoSphere('rock-template',{radius:1,subdivisions:1,flat:true},scene);rockPrototype.material=stone;rockPrototype.isVisible=false;
 const flow=createFlowWater(scene,!low);
 const chunks:Array<{root:TransformNode;land:Mesh;trees:Mesh[][];rocks:Mesh;water:Mesh;index:number}>=[];
 const count=low?9:13;
 for(let i=0;i<count;i++){
   const root=new TransformNode('terrain-chunk',scene);
   const land=new Mesh('terrain',scene);land.parent=root;land.material=ground;land.receiveShadows=true;land.isPickable=false;
   const bed=box(scene,root,'ballast',4.4,.32,CHUNK,0,-.03,CHUNK/2,ballast);bed.receiveShadows=true;
   for(const x of [-.838,.838]){
     box(scene,root,'rail base',.15,.045,CHUNK,x,.205,CHUNK/2,rail);
     box(scene,root,'rail web',.055,.12,CHUNK,x,.28,CHUNK/2,rail);
     box(scene,root,'rail head',.09,.045,CHUNK,x,.36,CHUNK/2,rail);
   }
   const tie=MeshBuilder.CreateBox('concrete sleepers',{width:2.73,height:.13,depth:.24},scene);tie.parent=root;tie.material=sleeper;tie.receiveShadows=true;
   instances(tie,Array.from({length:200},(_,j)=>({x:0,y:.13,z:j*.6+.3,s:1})));
   const mast=MeshBuilder.CreateBox('catenary masts',{width:.22,height:7.2,depth:.22},scene);mast.parent=root;mast.material=pole;
   const arm=MeshBuilder.CreateBox('cantilever',{width:4.4,height:.12,depth:.12},scene);arm.parent=root;arm.material=pole;
   const wire=box(scene,root,'contact wire',.028,.028,CHUNK,0,6.35,CHUNK/2,pole);
   instances(mast,[20,60,100].map(z=>({x:-4,y:3.4,z,s:1})));instances(arm,[20,60,100].map(z=>({x:-1.9,y:6.7,z,s:1})));
   const trees=prototypes.map((pair,v)=>pair.map((proto,j)=>{const m=proto.clone('tree-'+v+'-'+j,root)!;m.isVisible=true;m.isPickable=false;return m;}));
   const rocks=rockPrototype.clone('rocks',root)!;rocks.isVisible=true;rocks.isPickable=false;
   const water=new Mesh('illustrative stream / flow map',scene);water.parent=root;water.material=flow.material;water.isPickable=false;water.setEnabled(false);
   chunks.push({root,land,trees,rocks,water,index:Number.NaN});
 }
 let lastBase=Number.NaN;
 function populate(c:typeof chunks[number],index:number){
   c.index=index;const {data,surface}=terrainGeometry(index,low);data.applyToMesh(c.land,true);updateWaterMesh(c.water,index,CHUNK);
   const cover=biomeWave(8,6,index);
   const batches:Array<Parameters<typeof matrices>[0]>=Array.from({length:3},()=>[]);
   for(let i=0;i<(low?108:205);i++){
     const seed=index*2927+i*37,sign=noise(seed)>.5?1:-1,x=sign*(7+Math.pow(noise(seed+1),1.4)*302),z=noise(seed+3)*CHUNK,s=.55+noise(seed+5)*1.4;
     const cellX=Math.min(7,Math.max(0,Math.floor((x+310)/620*8))),cellZ=Math.min(5,Math.floor(z/CHUNK*6));const biome=cover[cellZ*8+cellX];
     if(biome==='rock'||(biome==='meadow'&&noise(seed+11)<.62)||Math.abs(x-streamCenter(index*CHUNK+z))<10&&streamWeight(index*CHUNK+z)>.96)continue;
     batches[i%3].push({x,y:surface(x,z)-.12,z,s:s*(biome==='scrub'?.55:1),angle:noise(seed+7)*Math.PI*2});
   }
   c.trees.forEach((pair,i)=>pair.forEach(m=>instances(m,batches[i])));
   const stones=Array.from({length:low?26:54},(_,i)=>{const seed=index*919+i*23;const x=(noise(seed)>.5?1:-1)*(4.5+noise(seed+1)*60),z=noise(seed+3)*CHUNK,scale=.18+noise(seed+4)*.75;return {x,y:surface(x,z)+scale*.18,z,s:scale,angle:noise(seed+7)*6.28,stretch:new Vector3(scale*1.6,scale*.7,scale)};});
   instances(c.rocks,stones);
 }
 return {setEnabled(enabled:boolean){chunks.forEach(c=>c.root.setEnabled(enabled));},update(meters:number,_km:number,elapsed=0){
   flow.update(elapsed);
   const base=Math.floor(meters/CHUNK);
   if(base!==lastBase){
     for(let index=base-3;index<base+count-3;index++){const slot=((index%count)+count)%count,c=chunks[slot];if(c.index!==index)populate(c,index);}
     lastBase=base;
   }
   chunks.forEach(c=>c.root.position.z=c.index*CHUNK-meters);
 },shadowCasters:chunks.flatMap(c=>c.trees.flat())};
}
