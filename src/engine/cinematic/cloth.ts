import {Mesh,Scene,TransformNode,VertexData,VertexBuffer} from '@babylonjs/core';
import {mat} from '../terrain/materials';
export function createCurtain(scene:Scene,parent:TransformNode,animated:boolean){
 const cols=7,rows=10,positions:number[]=[],previous:number[]=[],indices:number[]=[],normals:number[]=[];
 const w=.25,h=1.04,dx=w/(cols-1),dy=h/(rows-1);
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)positions.push(1.39+Math.sin(c*1.5)*.018,2.99-r*dy,1.02+c*dx);
 previous.push(...positions);
 for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){const a=r*cols+c,b=a+cols;indices.push(a,a+1,b,a+1,b+1,b);}
 VertexData.ComputeNormals(positions,indices,normals);
 const mesh=new Mesh('curtain / pinned Verlet grid',scene),data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.applyToMesh(mesh,true);mesh.parent=parent;mesh.isPickable=false;
 const m=mat(scene,'woven curtain','#476372',.07);m.backFaceCulling=false;mesh.material=m;
 const rest=positions.slice(),links:{a:number;b:number;length:number}[]=[];
 function link(a:number,b:number){links.push({a,b,length:Math.hypot(rest[a*3]-rest[b*3],rest[a*3+1]-rest[b*3+1],rest[a*3+2]-rest[b*3+2])});}
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=r*cols+c;if(c+1<cols)link(i,i+1);if(r+1<rows)link(i,i+cols);if(c+1<cols&&r+1<rows)link(i,i+cols+1);}
 let last=0,carry=0;
 function update(time:number){
   if(!animated||!parent.isEnabled())return;
   carry+=Math.min(.07,Math.max(0,time-last));last=time;if(carry<1/60)return;
   for(let iter=0;carry>=1/60&&iter<4;iter++,carry-=1/60){
    for(let i=cols;i<cols*rows;i++){const k=i*3;for(let c=0;c<3;c++){const p=positions[k+c];const force=c===0?.35*Math.sin(time*3+i*.13):c===1?-.35:0;positions[k+c]=p+(p-previous[k+c])*.965+force/3600;previous[k+c]=p;}}
    for(let s=0;s<4;s++)for(const {a,b,length} of links){const i=a*3,j=b*3,d=[positions[j]-positions[i],positions[j+1]-positions[i+1],positions[j+2]-positions[i+2]],l=Math.hypot(...d);if(l<1e-7)continue;const correction=(l-length)/l;const wa=a<cols?0:b<cols?1:.5,wb=b<cols?0:a<cols?1:.5;for(let c=0;c<3;c++){positions[i+c]+=d[c]*correction*wa;positions[j+c]-=d[c]*correction*wb;}}
    for(let i=cols;i<cols*rows;i++){const k=i*3;positions[k]=Math.max(1.23,Math.min(1.48,positions[k]));}
   }
   VertexData.ComputeNormals(positions,indices,normals);mesh.updateVerticesData(VertexBuffer.PositionKind,positions,true);mesh.updateVerticesData(VertexBuffer.NormalKind,normals);
 }
 return {mesh,update};
}
