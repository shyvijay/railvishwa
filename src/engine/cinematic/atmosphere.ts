import {Color3,RawTexture,Scene,Texture} from '@babylonjs/core';
import {clamp,fbm,noise3,smoothstep} from './procedural';
export type Lighting='day'|'sunset'|'blue'|'night';
export const LIGHTING:Record<Lighting,{horizon:[number,number,number];zenith:[number,number,number];sun:[number,number,number];fog:[number,number,number];ambient:number;direct:number;altitude:number}>={
 day:{horizon:[.75,.85,.89],zenith:[.19,.43,.70],sun:[1,.96,.83],fog:[.69,.78,.81],ambient:.65,direct:1.25,altitude:.68},
 sunset:{horizon:[.86,.55,.37],zenith:[.26,.39,.61],sun:[1,.40,.17],fog:[.68,.48,.40],ambient:.45,direct:1.20,altitude:.09},
 blue:{horizon:[.34,.40,.65],zenith:[.055,.12,.29],sun:[.75,.46,.38],fog:[.26,.33,.51],ambient:.43,direct:.17,altitude:-.09},
 night:{horizon:[.10,.14,.24],zenith:[.015,.027,.07],sun:[.27,.34,.60],fog:[.07,.10,.17],ambient:.17,direct:.045,altitude:-.38}
};
type RGB=[number,number,number];
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Rayleigh/Mie-inspired single-scattering approximation, not a spectral solver. */
export function scattering(direction:RGB,lighting:Lighting):RGB{
 const p=LIGHTING[lighting],y=Math.max(0,direction[1]),horizontal=Math.sqrt(1-p.altitude*p.altitude);
 const cos=clamp(direction[0]*horizontal*.82+direction[1]*p.altitude+direction[2]*horizontal*-.57,-1,1);
 const rayleigh=.75*(1+cos*cos),g=.74,mie=(1-g*g)/Math.pow(Math.max(.025,1+g*g-2*g*cos),1.5);
 const haze=Math.exp(-y*5),t=Math.pow(y,.42),sunStrength=lighting==='night'?.02:lighting==='blue'?.06:lighting==='sunset'?.42:.24;
 return p.horizon.map((c,i)=>clamp(lerp(c,p.zenith[i],t)+p.sun[i]*(Math.min(1,mie*.038)*sunStrength+rayleigh*.018*haze))) as RGB;
}
/** Integrate density through a bounded 3D cloud slab; bake into sky texture. */
function clouds(direction:RGB,steps:number,lighting:Lighting):{amount:number;shade:number}{
 if(direction[1]<.045||lighting==='night')return {amount:0,shade:0};
 const start=1.7/direction[1],end=2.35/direction[1];let alpha=0,light=0;
 for(let i=0;i<steps;i++){
   const t=start+(end-start)*(i+.5)/steps,x=direction[0]*t,z=direction[2]*t,y=direction[1]*t;
   const shape=fbm(x*.42+17,y*1.25,z*.42-8,3);
   const envelope=smoothstep(1.7,1.85,y)*(1-smoothstep(2.20,2.35,y));
   const density=smoothstep(.48,.69,shape)*envelope;
   const a=1-Math.exp(-density*3.9/steps/Math.max(.15,direction[1]));
   const transmitted=(1-alpha)*a;
   light+=transmitted*(.65+.35*noise3(x*.6+1,y*2.0,z*.6,71));alpha+=transmitted;
   if(alpha>.975)break;
 }
 return {amount:clamp(alpha),shade:alpha?clamp(light/alpha):0};
}
export function makeAtmosphere(scene:Scene,lighting:Lighting,high:boolean){
 const w=high?384:256,h=high?192:128,steps=high?8:4,pixels=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const elevation=(y/(h-1)-.5)*Math.PI,azimuth=x/(w-1)*2*Math.PI,direction:RGB=[Math.cos(elevation)*Math.cos(azimuth),Math.sin(elevation),Math.cos(elevation)*Math.sin(azimuth)];
   const sky=scattering(direction,lighting),volume=clouds(direction,steps,lighting);
   const tint:RGB=lighting==='sunset'?[1,.72,.51]:lighting==='blue'?[.49,.55,.74]:[.91,.94,.95];
   const i=(y*w+x)*4;
   for(let c=0;c<3;c++)pixels[i+c]=Math.round(clamp(lerp(sky[c],tint[c]*volume.shade,volume.amount))*255);
   pixels[i+3]=255;
 }
 const texture=RawTexture.CreateRGBATexture(pixels,w,h,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
 texture.wrapU=Texture.WRAP_ADDRESSMODE;texture.wrapV=Texture.CLAMP_ADDRESSMODE;return texture;
}
export const rgb=(c:[number,number,number])=>new Color3(...c);
