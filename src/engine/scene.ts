import {Engine,WebGPUEngine,Scene,Color3,Color4,Vector3,FreeCamera,HemisphericLight,DirectionalLight,ShadowGenerator,MeshBuilder,Mesh,StandardMaterial,RawTexture,Texture} from '@babylonjs/core';
import {createWorld} from './terrain/world';
import {createGeoWorld} from './terrain/geoworld';
import {segmentAtKm} from './railway/geography';
import {createTrain} from './train/coach';
import {makeAtmosphere,LIGHTING,rgb,type Lighting} from './cinematic/atmosphere';
import {createCurtain} from './cinematic/cloth';
export type {Lighting} from './cinematic/atmosphere';
export type View='passenger'|'locomotive'|'aerial';
export type Quality='low'|'high';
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
 const skyTextures=new Map<Lighting,RawTexture>();
 function skyTexture(lighting:Lighting){let texture=skyTextures.get(lighting);if(!texture){texture=makeAtmosphere(scene,lighting,quality==='high');skyTextures.set(lighting,texture);}return texture;}
 skyMat.emissiveTexture=skyTexture('day');skyMat.diffuseColor=Color3.Black();skyMat.specularColor=Color3.Black();skyMat.disableLighting=true;skyMat.fogEnabled=false;dome.material=skyMat;dome.isPickable=false;dome.infiniteDistance=true;
 const sky=new HemisphericLight('sky',new Vector3(.2,1,.3),scene);sky.intensity=.64;sky.groundColor=new Color3(.32,.39,.29);
 const sun=new DirectionalLight('sun',new Vector3(-.62,-.85,.42),scene);sun.position.set(35,55,-25);sun.intensity=1.24;sun.diffuse=new Color3(1,.93,.78);
 const camera=new FreeCamera('journey',new Vector3(.85,2.47,0),scene);camera.minZ=.035;camera.maxZ=1800;camera.fov=1.01;scene.activeCamera=camera;
 const world=createWorld(scene,quality==='low');const geoWorld=createGeoWorld(scene,quality==='low');const train=createTrain(scene);const curtain=createCurtain(scene,train.interior,quality==='high');
 // A bounded shadow frustum avoids paying for kilometres of distant scenery.
 const shadow=new ShadowGenerator(quality==='low'?512:1024,sun);
 sun.shadowFrustumSize=86;sun.shadowMinZ=1;sun.shadowMaxZ=150;
 shadow.bias=.0008;shadow.normalBias=.035;shadow.setDarkness(.36);
 if(quality==='high')shadow.usePercentageCloserFiltering=true;
 else shadow.usePoissonSampling=true;
 for(const mesh of scene.meshes){if(mesh.isDescendantOf(train.root)){shadow.addShadowCaster(mesh);mesh.receiveShadows=true;}}
 // The train and terrain receive shadows; canopy shadow rendering is limited to High.
 if(quality==='high')for(const mesh of world.shadowCasters)shadow.addShadowCaster(mesh);
 let view:View='passenger',telephoto=false;
 function setTelephoto(value:boolean){telephoto=value;setView(view);}
 function setView(v:View){
   view=v;train.setView(v);
   if(v==='passenger'){camera.position.set(.05,2.47,1.2);camera.setTarget(new Vector3(25,1.6,3.4));camera.fov=1.04;}
   if(v==='locomotive'){camera.position.set(-.53,2.52,27.45);camera.setTarget(new Vector3(-.53,2.45,95));camera.fov=.96;}
   if(v==='aerial'){camera.position.copyFrom(telephoto?new Vector3(68,35,-70):new Vector3(24,15,-25));camera.setTarget(new Vector3(0,2,2));camera.fov=telephoto?.43:1.06;}
 }
 setView('passenger');
 let lighting:Lighting='day',wasMapped=false;
 return {backend,engine,scene,setView,setTelephoto,update(km:number,elapsed:number,mode:Lighting){
   const mapped=segmentAtKm(km).source==='osm';
   if(mapped!==wasMapped){world.setEnabled(!mapped);geoWorld.setEnabled(mapped);wasMapped=mapped;train.setAlignment();setView(view);}
   if(mapped){const result=geoWorld.update(km);train.setAlignment(result.carriage);
    if(view==='locomotive'){const p=result.carriage(20),c=Math.cos(p.yaw),s=Math.sin(p.yaw);camera.position.set(p.x-.53*c+7.45*s,p.y+2.52,p.z+.53*s+7.45*c);camera.setTarget(new Vector3(camera.position.x+65*s,camera.position.y-.07,camera.position.z+65*c));}
   }else world.update(km*1000,km,elapsed);curtain.update(elapsed);
   if(view==='passenger')camera.position.y=2.47+Math.sin(elapsed*5.2)*.009;
   if(mode!==lighting){lighting=mode;const p=LIGHTING[mode];skyMat.emissiveTexture=skyTexture(mode);scene.clearColor=new Color4(...p.horizon,1);scene.fogColor=rgb(p.fog);sky.intensity=p.ambient;sun.diffuse=rgb(p.sun);sun.intensity=p.direct;
    // Low-angle warm mountain highlights evoke alpenglow; no snow on this route.
    sun.direction=new Vector3(-.82,-Math.max(.08,p.altitude),.57).normalize();sun.position=sun.direction.scale(-65);}
 },dispose(){scene.dispose();engine.dispose();}};
}
