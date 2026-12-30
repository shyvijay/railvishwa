import {Scene, MeshBuilder, StandardMaterial, Color3, Vector3, TransformNode, Mesh, VertexData} from '@babylonjs/core';
export const CHUNK=120;
export function mat(scene:Scene,name:string,color:string,spec=0.04) {
  const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(color);m.specularColor=new Color3(spec,spec,spec); return m;
}
export function box(scene:Scene,parent:TransformNode,name:string,w:number,h:number,d:number,x:number,y:number,z:number,material:StandardMaterial){
  const b=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);b.parent=parent;b.position.set(x,y,z);b.material=material;return b;
}
const hash=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function height(x:number,z:number,ghat:number){
  const side=Math.max(0,Math.abs(x)-8);
  return -0.17 + (1-Math.exp(-side/25))*(Math.sin(z*.013+x*.022)*2.5+Math.cos(x*.039-z*.017)*2+ghat* (9+9*Math.sin(z*.008+x*.017)+7*Math.cos(x*.022-z*.014)));
}
export function createWorld(scene:Scene,low:boolean){
  const ground=mat(scene,'earth','#687b42'), rail=mat(scene,'steel','#899a9f',.55), sleeper=mat(scene,'sleepers','#68564a'), ballast=mat(scene,'ballast','#80796c'), trunk=mat(scene,'bark','#594332'), leaves=[mat(scene,'foliage','#344f30'),mat(scene,'foliage2','#516c36'),mat(scene,'foliage3','#28482b')], pole=mat(scene,'poles','#6d7979');
  const chunks:Array<{root:TransformNode;land:Mesh;trees:TransformNode[];index:number;ghat:number}>=[];
  const count=low?7:10, grid=low?16:28, width=340;
  for(let i=0;i<count;i++){
    const root=new TransformNode('terrain-chunk',scene);
    const land=new Mesh('terrain',scene);land.parent=root;land.material=ground;
    box(scene,root,'ballast',5,.24,CHUNK,0,.03,CHUNK/2,ballast);
    for(const x of [-.84,.84])box(scene,root,'rail',.085,.13,CHUNK,x,.27,CHUNK/2,rail);
    for(let z=0;z<CHUNK;z+=1.8)box(scene,root,'sleeper',2.7,.15,.27,0,.145,z,sleeper);
    for(let z=12;z<CHUNK;z+=42){
      box(scene,root,'catenary mast',.17,7,.21,-4,3.5,z,pole);box(scene,root,'catenary arm',5,.12,.12,-1.7,6.6,z,pole);
      box(scene,root,'wire',.022,.022,42,0,6.22,z+21,pole);
    }
    const trees:TransformNode[]=[];
    for(let t=0;t<(low?18:34);t++){
      const tree=new TransformNode('tree',scene); tree.parent=root;trees.push(tree);
      const bark=MeshBuilder.CreateCylinder('trunk',{height:2.9,diameterTop:.13,diameterBottom:.3,tessellation:6},scene);bark.parent=tree;bark.position.y=1.45;bark.material=trunk;
      for(let j=0;j<3;j++){
        const crown=MeshBuilder.CreateSphere('canopy',{diameter:3.5-j*.35,segments:low?5:8},scene);crown.parent=tree;crown.position.set((j-1)*.9,3+j*.6,j%2*.6);crown.scaling.set(1,.7,1);crown.material=leaves[(t+j)%3];
      }
    }
    chunks.push({root,land,trees,index:99999,ghat:-1});
  }
  function populate(c:typeof chunks[number],index:number,ghat:number){
    c.index=index;c.ghat=ghat;
    const positions:number[]=[],indices:number[]=[],colors:number[]=[],normals:number[]=[];
    for(let j=0;j<=grid;j++)for(let i=0;i<=grid;i++){
      const x=(i/grid-.5)*width,z=j/grid*CHUNK;
      positions.push(x,height(x,z+index*CHUNK,ghat),z);
      const shade=.72+hash(index*919+i*13+j*7)*.25;
      colors.push(shade,shade,shade*.88,1);
    }
    for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){const a=j*(grid+1)+i,b=a+grid+1;indices.push(a,b,a+1,a+1,b,b+1);}
    VertexData.ComputeNormals(positions,indices,normals);
    const data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.colors=colors;data.applyToMesh(c.land,true);
    c.trees.forEach((t,i)=>{
      const seed=index*71+i*17;const x=(hash(seed)>.5?1:-1)*(9+hash(seed+1)*130);const z=hash(seed+3)*CHUNK;const s=.65+hash(seed+5)*1.35;
      t.position.set(x,height(x,z+index*CHUNK,ghat),z);t.scaling.set(s,s,s);t.rotation.y=hash(seed+7)*6.28;
    });
  }
  return {update(meters:number,km:number){
    const base=Math.floor(meters/CHUNK),ghat=km>=60&&km<100?1:0;
    chunks.forEach((c,i)=>{const index=base+i-2;if(c.index!==index||c.ghat!==ghat)populate(c,index,ghat);c.root.position.z=index*CHUNK-meters;});
  }};
}
