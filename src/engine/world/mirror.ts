import {Color4,Constants,MirrorTexture,Plane,type AbstractMesh,type Scene} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
import {waterLevel,waterNear} from './works';
import type {Air} from './look';
import {RAIL} from './world';
// The reflection in rivers and creeks: the scene is drawn a second time, from below the water, but only near a bridge over water
// and only from outside the train. The water's own shader lays ripples over it and adds the sky, which is left out here.
const LEFT_OUT=/^(creek|sky dome|grass|shade under train|curtain|birds)|glow|halo/;
export function createMirror(scene:Scene,air:Air,low:boolean){
 const t=new MirrorTexture('water mirror',low?512:1024,scene,false,Constants.TEXTURETYPE_HALF_FLOAT);t.clearColor=new Color4(0,0,0,0);t.renderList=[];air.mirror=t;let on=false,age=99;
 return {texture:t,update(meters:number,outside:boolean){
  age++;const s=outside?waterNear(meters):undefined;
  if(!s){if(on){on=false;scene.customRenderTargets.splice(scene.customRenderTargets.indexOf(t),1);air.mirrorY=-1e5;}return;}
  const y=waterLevel(s)-poseAtMeters(meters).y-RAIL;air.mirrorY=y;t.mirrorPlane=new Plane(0,-1,0,y);
  if(age>30||!t.renderList?.length){age=0;t.renderList=scene.meshes.filter((m:AbstractMesh)=>m.isEnabled()&&m.isVisible&&m.material&&!LEFT_OUT.test(m.name)&&!LEFT_OUT.test(m.material.name));}
  if(!on){on=true;scene.customRenderTargets.push(t);}
 }};
}
