import {Scene,Mesh,MeshBuilder,VertexData,TransformNode,Color3,Vector3,StandardMaterial,Matrix,Quaternion} from '@babylonjs/core';
import {textured,mat,noise} from './materials';
import {makeTree,instances} from './world';
import {poseAtMeters,metersAtKm,relativePose,groundHeight,geoSegments,totalGeometryM,type GeoPose} from '../railway/geography';
const TILE=250,RAIL_CHUNK=120;
type Origin={x:number;y:number;z:number};
function frame(node:TransformNode,p:Origin,o:GeoPose){const dx=p.x-o.x,dz=p.z-o.z,c=Math.cos(o.heading),s=Math.sin(o.heading);node.position.set(dx*c-dz*s,p.y-o.y,dx*s+dz*c);node.rotation.y=-o.heading;}
function mesh(scene:Scene,parent:TransformNode,name:string,material:StandardMaterial){const m=new Mesh(name,scene);m.parent=parent;m.material=material;m.isPickable=false;return m;}
function apply(m:Mesh,pos:number[],idx:number[],uv:number[],colors?:number[]){const normal:number[]=[];VertexData.ComputeNormals(pos,idx,normal);const data=new VertexData();data.positions=pos;data.indices=idx;data.normals=normal;data.uvs=uv;if(colors)data.colors=colors;data.applyToMesh(m,true);}
export function createGeoWorld(scene:Scene,low:boolean){
 const earth=textured(scene,'SRTM sampled terrain','#ffffff',.01,.18,2),ballast=textured(scene,'mapped ballast','#77736b',.05,.35,25),steel=mat(scene,'mapped rail steel','#8b9295',.45),concrete=textured(scene,'mapped sleeper','#a5a09a',.07,.20,2),pole=mat(scene,'mapped catenary','#858c87',.25);
 const bark=textured(scene,'mapped vegetation bark','#594738',.02,.22),leaves=textured(scene,'mapped leaves','#39552c',.02,.23,3),treeTemplate=makeTree(scene,1,!low,bark,leaves);
 const terrainTiles:Array<{root:TransformNode;ground:Mesh;trees:Mesh[];id:string;origin:Origin}>=[];
 const radius=low?1:2,count=(2*radius+1)**2,subdivisions=low?22:30;
 for(let i=0;i<count;i++){const root=new TransformNode('geo terrain tile',scene),ground=mesh(scene,root,'geo DEM tile',earth);ground.receiveShadows=true;const trees=treeTemplate.map(p=>{const m=p.clone('geo tree instance',root)!;m.isVisible=true;return m;});terrainTiles.push({root,ground,trees,id:'',origin:{x:0,y:0,z:0}});}
 const rails:Array<{root:TransformNode;bed:Mesh;rails:Mesh;ties:Mesh;masts:Mesh;arms:Mesh;index:number;origin:Origin}>=[];
 for(let i=0;i<(low?9:13);i++){
  const root=new TransformNode('geo railway section',scene),bed=mesh(scene,root,'curved ballast',ballast),rail=mesh(scene,root,'curved rail heads',steel);bed.receiveShadows=true;
  const ties=MeshBuilder.CreateBox('geo sleepers',{width:2.72,height:.13,depth:.24},scene);ties.parent=root;ties.material=concrete;ties.receiveShadows=true;
  const masts=MeshBuilder.CreateBox('geo catenary mast',{width:.22,height:7.2,depth:.22},scene);masts.parent=root;masts.material=pole;
  const arms=MeshBuilder.CreateBox('geo cantilever',{width:4.4,height:.12,depth:.12},scene);arms.parent=root;arms.material=pole;
  rails.push({root,bed,rails:rail,ties,masts,arms,index:NaN,origin:{x:0,y:0,z:0}});
 }
 let lastCell='',lastRail=NaN,enabled=false;
 const setEnabled=(yes:boolean)=>{if(yes===enabled)return;enabled=yes;for(const t of terrainTiles)t.root.setEnabled(yes);for(const r of rails)r.root.setEnabled(yes);if(yes){lastCell='';lastRail=NaN;}};
 // Hide every root initially; only one terrain engine is rendered per frame.
 terrainTiles.forEach(t=>t.root.setEnabled(false));rails.forEach(r=>r.root.setEnabled(false));
 function tile(tile:typeof terrainTiles[number],ix:number,iz:number,o:GeoPose){
  tile.id=ix+','+iz;tile.origin={x:ix*TILE,z:iz*TILE,y:o.y};
  const pos:number[]=[],idx:number[]=[],uv:number[]=[],rgb:number[]=[],n=subdivisions;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const x=i/n*TILE,z=j/n*TILE,wx=tile.origin.x+x,wz=tile.origin.z+z,h=groundHeight(wx,wz,0);
   pos.push(x,h-tile.origin.y,z);uv.push(wx/12,wz/12);
   const moist=noise(Math.round(wx/35)*53+Math.round(wz/35)),color=Color3.Lerp(new Color3(.37,.41,.25),new Color3(.22,.39,.19),moist);
   rgb.push(color.r,color.g,color.b,1);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;idx.push(a,a+1,b,a+1,b+1,b);}
  apply(tile.ground,pos,idx,uv,rgb);
  // Place original tree meshes directly on the rendered triangular grid, not on raw DEM estimates.
  const trees=[] as {x:number;y:number;z:number;s:number;angle:number}[];
  for(let i=0;i<(low?22:38);i++){
   const seed=ix*3499+iz*229+i*29,x=noise(seed)*TILE,z=noise(seed+3)*TILE;
   // A broad rail corridor is left clear. Terrain coverage is sampled, vegetation is illustrative.
   const railNear=geoSegments.filter(seg=>seg.source==='osm').some(seg=>seg.points.some(p=>Math.hypot(p.x-tile.origin.x-x,p.z-tile.origin.z-z)<12));
   if(railNear)continue;
   const u=x/TILE*n,v=z/TILE*n,col=Math.min(n-1,Math.floor(u)),row=Math.min(n-1,Math.floor(v)),a=(row*(n+1)+col)*3+1,b=a+(n+1)*3,fx=u-col,fz=v-row;
   const y=fx+fz<=1?pos[a]*(1-fx-fz)+pos[a+3]*fx+pos[b]*fz:pos[a+3]*(1-fz)+pos[b]*(1-fx)+pos[b+3]*(fx+fz-1);
   trees.push({x,y:y-.12,z,s:.55+noise(seed+8)*1.10,angle:noise(seed+5)*6.28});
  }
  tile.trees.forEach(t=>instances(t,trees));
 }
 function rail(r:typeof rails[number],index:number){
   r.index=index;const start=index*RAIL_CHUNK,end=Math.min(totalGeometryM,start+RAIL_CHUNK),anchor=poseAtMeters(Math.max(0,start));r.origin={x:anchor.x,y:anchor.y,z:anchor.z};
   if(start<0||end<=start){r.root.setEnabled(false);return;}r.root.setEnabled(true);
   const n=Math.ceil((end-start)/2);
   const strip=(target:Mesh,cross:[number,number,number][])=>{
    const pos:number[]=[],uv:number[]=[],idx:number[]=[],w=cross.length*2;
    for(let i=0;i<=n;i++){const p=poseAtMeters(start+(end-start)*i/n),rightX=Math.cos(p.heading),rightZ=-Math.sin(p.heading);
     for(const [offset,width,y] of cross)for(const side of [-1,1]){const x=offset+side*width/2;pos.push(p.x-r.origin.x+rightX*x,p.y-r.origin.y+y,p.z-r.origin.z+rightZ*x);uv.push(side===-1?0:1,i/4);}
    }
    for(let i=0;i<n;i++)for(let j=0;j<w;j+=2){const a=i*w+j,b=a+w;idx.push(a,a+1,b,a+1,b+1,b);}
    apply(target,pos,idx,uv);
   };
   strip(r.bed,[[0,4.4,.12]]);
   strip(r.rails,[[-.838,.09,.35],[.838,.09,.35]]);
   const populate=(mesh:Mesh,spacing:number,offset:number,y:number)=>{
    const list=[];for(let m=start+spacing/2;m<end;m+=spacing){const p=poseAtMeters(m);list.push({x:p.x-r.origin.x+Math.cos(p.heading)*offset,y:p.y-r.origin.y+y,z:p.z-r.origin.z-Math.sin(p.heading)*offset,s:1,angle:p.heading});}instances(mesh,list);
   };
   populate(r.ties,.6,0,.20);populate(r.masts,40,-4,3.6);populate(r.arms,40,-1.9,6.7);
 }
 return {setEnabled,update(km:number){
   const meters=metersAtKm(km),o=poseAtMeters(meters),ix=Math.floor(o.x/TILE),iz=Math.floor(o.z/TILE),cell=ix+','+iz;
   if(cell!==lastCell){const desired=[];for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++)desired.push({x:ix+dx,z:iz+dz,id:(ix+dx)+','+(iz+dz)});
    const keep=new Set(desired.map(t=>t.id)),free=terrainTiles.filter(t=>!keep.has(t.id));
    for(const p of desired)if(!terrainTiles.some(t=>t.id===p.id)){const t=free.shift()!;tile(t,p.x,p.z,o);}
    lastCell=cell;
   }
   const base=Math.floor(meters/RAIL_CHUNK);
   if(base!==lastRail){for(let index=base-3;index<base+rails.length-3;index++){const slot=((index%rails.length)+rails.length)%rails.length,r=rails[slot];if(r.index!==index)rail(r,index);else if(index>=0&&index*RAIL_CHUNK<totalGeometryM)r.root.setEnabled(true);}lastRail=base;}
   terrainTiles.forEach(t=>frame(t.root,t.origin,o));rails.forEach(r=>frame(r.root,r.origin,o));
   return {origin:o,carriage:(offset:number)=>relativePose(poseAtMeters(meters+offset),o)};
 }};
}
