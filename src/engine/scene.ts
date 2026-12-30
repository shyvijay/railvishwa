import {Engine,WebGPUEngine,Scene,Color3,Color4,Vector3,FreeCamera,HemisphericLight,DirectionalLight,ShadowGenerator,MeshBuilder,Mesh,StandardMaterial,RawTexture,Texture} from '@babylonjs/core';
import {createWorld} from './terrain/world';
import {createTrain} from './train/coach';
export type View='passenger'|'locomotive'|'aerial';
export type Quality='low'|'high';
function skyTexture(scene:Scene,night:boolean){
 const w=512,h=256,pixels=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const t=y/(h-1),u=x/w*2*Math.PI,elevation=Math.sin((t-.5)*Math.PI);
   const horizon=night?[27,39,58]:[192,215,216],zenith=night?[7,12,28]:[65,121,174];
   const f=Math.pow(Math.abs(elevation),.65);
   const cloud=Math.max(0,Math.sin(u*5+Math.sin(t*19)*1.8)*Math.cos(t*23+Math.cos(u*7)*1.4)+.28*Math.sin(u*13+t*64)-.52)*.30*Math.max(0,elevation);
   const i=(y*w+x)*4;for(let k=0;k<3;k++)pixels[i+k]=Math.round(horizon[k]*(1-f)+zenith[k]*f+cloud*(night?18:105));pixels[i+3]=255;
 }
 return RawTexture.CreateRGBATexture(pixels,w,h,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
}
export async function createSimulation(canvas:HTMLCanvasElement,quality:Quality){
 let engine:Engine|WebGPUEngine;let backend='WebGL2';
 try{
   if(!await WebGPUEngine.IsSupportedAsync)throw new Error('WebGPU unavailable');
   const gpu=new WebGPUEngine(canvas,{antialias:true});
   try{await gpu.initAsync();engine=gpu;backend='WebGPU';}catch(err){gpu.dispose();throw err;}
 }catch{engine=new Engine(canvas,true,{disableWebGL2Support:false});backend=engine.webGLVersion===2?'WebGL2':'WebGL';}
 engine.setHardwareScalingLevel(quality==='low'?1.25:1);
 const scene=new Scene(engine);scene.clearColor=new Color4(.55,.71,.79,1);
 scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=quality==='low'?.00165:.00125;scene.fogColor=new Color3(.70,.79,.81);
 const dome=MeshBuilder.CreateSphere('skydome',{diameter:2800,segments:24,sideOrientation:Mesh.BACKSIDE},scene),skyMat=new StandardMaterial('atmosphere',scene);
 const daySky=skyTexture(scene,false),nightSky=skyTexture(scene,true);
 skyMat.emissiveTexture=daySky;skyMat.diffuseColor=Color3.Black();skyMat.specularColor=Color3.Black();skyMat.disableLighting=true;skyMat.fogEnabled=false;dome.material=skyMat;dome.isPickable=false;dome.infiniteDistance=true;
 const sky=new HemisphericLight('sky',new Vector3(.2,1,.3),scene);sky.intensity=.64;sky.groundColor=new Color3(.32,.39,.29);
 const sun=new DirectionalLight('sun',new Vector3(-.62,-.85,.42),scene);sun.position.set(35,55,-25);sun.intensity=1.24;sun.diffuse=new Color3(1,.93,.78);
 const camera=new FreeCamera('journey',new Vector3(.85,2.47,0),scene);camera.minZ=.035;camera.maxZ=1800;camera.fov=1.01;scene.activeCamera=camera;
 const world=createWorld(scene,quality==='low');const train=createTrain(scene);
 // A bounded shadow frustum avoids paying for kilometres of distant scenery.
 const shadow=new ShadowGenerator(quality==='low'?512:1024,sun);
 sun.shadowFrustumSize=86;sun.shadowMinZ=1;sun.shadowMaxZ=150;
 shadow.bias=.0008;shadow.normalBias=.035;shadow.setDarkness(.36);
 if(quality==='high')shadow.usePercentageCloserFiltering=true;
 else shadow.usePoissonSampling=true;
 for(const mesh of scene.meshes){if(mesh.isDescendantOf(train.root)){shadow.addShadowCaster(mesh);mesh.receiveShadows=true;}}
 // The train and terrain receive shadows; canopy shadow rendering is limited to High.
 if(quality==='high')for(const mesh of world.shadowCasters)shadow.addShadowCaster(mesh);
 let view:View='passenger';
 function setView(v:View){
   view=v;train.setView(v);
   if(v==='passenger'){camera.position.set(.88,2.47,0);camera.setTarget(new Vector3(25,2.05,.25));camera.fov=1.04;}
   if(v==='locomotive'){camera.position.set(-.53,2.52,27.45);camera.setTarget(new Vector3(-.53,2.45,95));camera.fov=.96;}
   if(v==='aerial'){camera.position.set(24,15,-25);camera.setTarget(new Vector3(0,2,2));camera.fov=1.06;}
 }
 setView('passenger');
 let night=false;
 return {backend,engine,scene,setView,update(km:number,elapsed:number,isNight:boolean){
   world.update(km*1000,km);
   if(view==='passenger')camera.position.y=2.47+Math.sin(elapsed*5.2)*.009;
   if(isNight!==night){night=isNight;skyMat.emissiveTexture=night?nightSky:daySky;scene.clearColor=night?new Color4(.035,.06,.12,1):new Color4(.55,.71,.79,1);scene.fogColor=night?new Color3(.075,.10,.17):new Color3(.70,.79,.81);sky.intensity=night?.20:.64;sun.intensity=night?.12:1.24;}
 },dispose(){scene.dispose();engine.dispose();}};
}
