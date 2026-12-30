import {Engine,WebGPUEngine,Scene,Color3,Color4,Vector3,FreeCamera,HemisphericLight,DirectionalLight} from '@babylonjs/core';
import {createWorld} from './terrain/world';
import {createTrain} from './train/coach';
export type View='passenger'|'locomotive'|'aerial';
export type Quality='low'|'high';
export async function createSimulation(canvas:HTMLCanvasElement,quality:Quality){
 let engine:Engine|WebGPUEngine;let backend='WebGL2';
 try {
   if(!await WebGPUEngine.IsSupportedAsync)throw new Error('WebGPU unavailable');
   const gpu=new WebGPUEngine(canvas,{antialias:true});
   try{await gpu.initAsync();engine=gpu;backend='WebGPU';}catch(err){gpu.dispose();throw err;}
 } catch {engine=new Engine(canvas,true,{disableWebGL2Support:false});backend=engine.webGLVersion===2?'WebGL2':'WebGL';}
 engine.setHardwareScalingLevel(quality==='low'?1.5:1);
 const scene=new Scene(engine);scene.clearColor=new Color4(.56,.73,.78,1);
 scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.0048;scene.fogColor=new Color3(.56,.73,.78);
 const sky=new HemisphericLight('sky',new Vector3(.2,1,.3),scene);sky.intensity=.85;sky.groundColor=new Color3(.42,.45,.33);
 const sun=new DirectionalLight('sun',new Vector3(-.65,-1,.5),scene);sun.intensity=1.05;
 const camera=new FreeCamera('journey',new Vector3(.63,2.42,.3),scene);camera.minZ=.045;camera.maxZ=1400;camera.fov=1.10;scene.activeCamera=camera;
 const world=createWorld(scene,quality==='low');const train=createTrain(scene);
 let view:View='passenger';
 function setView(v:View){
   view=v;train.interior.setEnabled(v!=='locomotive');
   if(v==='passenger'){camera.position.set(.62,2.38,.2);camera.setTarget(new Vector3(8,2.12,4.1));camera.fov=1.12;}
   if(v==='locomotive'){camera.position.set(0,3.85,29.8);camera.setTarget(new Vector3(0,2.45,95));camera.fov=.98;}
   if(v==='aerial'){camera.position.set(23,17,-31);camera.setTarget(new Vector3(0,2,6));camera.fov=1.02;}
 }
 setView('passenger');
 let night=false;
 return {
  backend,engine,scene,setView,update(km:number,elapsed:number,isNight:boolean){
    world.update(km*1000,km);
    if(view==='passenger')camera.position.y=2.38+Math.sin(elapsed*6)*.012;
    if(isNight!==night){night=isNight;scene.clearColor=night?new Color4(.035,.06,.12,1):new Color4(.56,.73,.78,1);scene.fogColor=night?new Color3(.035,.06,.12):new Color3(.56,.73,.78);sky.intensity=night?.24:.85;sun.intensity=night?.12:1.05;}
  },dispose(){scene.dispose();engine.dispose();}
 };
}
