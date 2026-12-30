import {Mesh,RawTexture,Scene,StandardMaterial,Texture,VertexData,Color3} from '@babylonjs/core';
import {flowSample,smoothstep} from './procedural';
export const streamCenter=(z:number)=>55+Math.sin(z*.007)*11+Math.sin(z*.016)*4;
export const streamLevel=(z:number)=>.45+Math.sin(z*.002)*.35;
export const streamWeight=(z:number)=>smoothstep(60_000,61_000,z)*(1-smoothstep(96_000,97_000,z));
export function createFlowWater(scene:Scene,high:boolean){
 const size=high?64:32,pixels=new Uint8Array(size*size*4);
 function paint(t:number){for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const r=flowSample(x/size,y/size,t),i=(y*size+x)*4;
  pixels[i]=Math.round(56+r*29);pixels[i+1]=Math.round(92+r*43);pixels[i+2]=Math.round(89+r*45);pixels[i+3]=255;
 }}
 paint(0);const texture=RawTexture.CreateRGBATexture(pixels,size,size,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
 texture.wrapU=Texture.WRAP_ADDRESSMODE;texture.wrapV=Texture.WRAP_ADDRESSMODE;
 const material=new StandardMaterial('procedural flow-map stream',scene);material.diffuseTexture=texture;material.specularColor=new Color3(.65,.69,.68);material.specularPower=110;material.backFaceCulling=false;
 let last=-1;
 return {material,update(time:number){if(time-last<(high?.08:.25))return;last=time;paint(time);texture.update(pixels);}};
}
export function updateWaterMesh(mesh:Mesh,index:number,chunkSize:number){
 const start=index*chunkSize,end=start+chunkSize;
 mesh.setEnabled(streamWeight((start+end)/2)>.96);
 if(!mesh.isEnabled())return;
 const positions:number[]=[],indices:number[]=[],uvs:number[]=[],normals:number[]=[],segments=20;
 for(let i=0;i<=segments;i++){
 const local=i/segments*chunkSize,z=start+local,c=streamCenter(z),level=streamLevel(z),width=5.5+Math.sin(z*.011)*.6;
 positions.push(c-width,level,local,c+width,level,local);uvs.push(0,z/24,1,z/24);
 if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
 }
 VertexData.ComputeNormals(positions,indices,normals);
 const data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;data.applyToMesh(mesh,true);
}
