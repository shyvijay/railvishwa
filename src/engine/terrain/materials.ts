import {Color3, RawTexture, Scene, StandardMaterial, Texture} from '@babylonjs/core';
export const noise=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export function mat(scene:Scene,name:string,color:string,spec=.04){
 const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(color);m.specularColor=new Color3(spec,spec,spec);m.specularPower=32;return m;
}
export function textured(scene:Scene,name:string,color:string,spec=.04,grain=.2,scale=1){
 const material=mat(scene,name,color,spec),size=64,pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const v=Math.round(255*(1-grain*(.22+.78*noise(x+y*size))));const i=(y*size+x)*4;
   pixels.set([v,v,v,255],i);
 }
 const texture=RawTexture.CreateRGBATexture(pixels,size,size,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
 texture.wrapU=Texture.WRAP_ADDRESSMODE;texture.wrapV=Texture.WRAP_ADDRESSMODE;texture.uScale=texture.vScale=scale;material.diffuseTexture=texture;
 return material;
}
