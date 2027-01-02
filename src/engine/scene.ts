import {formation} from './railway/formations';
import {Engine,Scene,Color3,Color4,Vector3,FreeCamera,HemisphericLight,DirectionalLight,ShadowGenerator,MeshBuilder,Mesh,ShaderMaterial,StandardMaterial,Effect,DefaultRenderingPipeline,SSAO2RenderingPipeline,ImageProcessingConfiguration,type AbstractMesh} from '@babylonjs/core';
import {ticker} from './ticker';
import {createTrain} from './train/coach';
import {fitModel,loadModel,HEAD,PITCH} from './train/model';
import {createCurtain} from './cinematic/cloth';
import {createPeople} from './world/people';
import {createTraffic} from './world/traffic';
import {CSMT} from './world/stationplan';
import {watched,stand,standAt,aimAt,type Stand} from './world/sideshot';
import {createBirds} from './world/birds';
import {createMirror} from './world/mirror';
import {createPassing} from './world/passing';
import {enclosed,tunnelAt,bridgeAt,type Span} from './railway/structures';
import {createWorld,lampColour} from './world/world';
import {SteadyShadows} from './world/shadows';
import {loadHeights,loadShores} from './world/land';
import {stationGap} from './world/stations';
import {line,train as service,TAIL} from './railway/active';
import {lastTrack} from './world/corridor';
import {metersAtKm,totalGeometryM} from './railway/geography';
import {look,dress,uploadSky,SKY_GLSL} from './world/look';
import {skySteps,computeSky,type Sky} from './world/sky';
import {smooth,mix} from './world/noise';
import {createPilot} from './world/drone';
import {FOG_GLSL,LAMP_Y,DIP,HEADLIGHT,STATION,GREEN,YELLOW,RED,CLOCK,STREET,fogAt,cityAt,soften,createGlow} from './world/fog';
import type {Sun} from './status/daylight';
import type {Call} from './status/call';
import {platformShot} from './world/platformshot';
/** The drone keeps this far inside the line, clear of the terminus buildings. */
const LINE_FROM=30,LINE_TO=(line.terminus==='end'?CSMT.m:totalGeometryM)-45;
/** Where the camera stands for the arrival at CSMT, and what it looks at, in metres from the building's middle. */
const ARRIVE={along:80,side:158,high:40,aim:14,aside:36,up:16};
/** The side of the train a passenger looks out of, facing forwards. */
export type Side='left'|'right';
export type View='passenger'|'locomotive'|'aerial'|'drone';
export type Quality='low'|'high';
Effect.ShadersStore.railSkyVertexShader=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;varying vec3 vDir;void main(){vDir=position;vec4 p=viewProjection*vec4(position*900.+eye,1.);gl_Position=p.xyww;gl_Position.z=p.w*.99999;}`;
Effect.ShadersStore.railSkyFragmentShader=`precision highp float;varying vec3 vDir;uniform vec4 uSunA;uniform vec4 uSunC;uniform vec4 uTurn;uniform vec4 uCloud;uniform float uTime;uniform float uStars;uniform sampler2D uSkyT;uniform sampler2D uNoiseT;uniform vec4 uAir;uniform vec4 uFog;uniform vec4 uFogC;uniform vec4 uLamp;uniform vec4 uWay;uniform vec3 eye;uniform vec4 uMoon;uniform float uGlow;
${SKY_GLSL}${FOG_GLSL}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float soft(vec2 p){vec2 w=uTime*vec2(.00042,.00024);return texture2D(uNoiseT,p*.019+w).r*.56+texture2D(uNoiseT,p*.053+w*1.6+.31).a*.44;}
// Fine detail (q) hardly moves from layer to layer: copies of it side by side would show as a comb of lines at the edges.
float puff(vec2 p,vec2 q){vec2 w=uTime*vec2(.00042,.00024);return texture2D(uNoiseT,p*.019+w).r*.50+texture2D(uNoiseT,p*.053+w*1.6+.31).a*.27+texture2D(uNoiseT,q*.16+w*2.2).r*.15+texture2D(uNoiseT,q*.47+w*3.).a*.08;}
void main(){vec3 d=normalize(vDir);vec3 c=skyColor(vec3(d.x,max(d.y,.002),d.z));vec3 s=normalize(vec3(uSunA.x*uCloud.w,uSunA.w,uSunA.y*uCloud.w));float nu=dot(d,s);
 c+=uSunC.rgb*(smoothstep(.99994,.99998,nu)*22.+.55*pow(max(nu,0.),900.)+.05*pow(max(nu,0.),60.));
 if(uStars>0.&&d.y>0.){vec3 w=vec3(d.x*uTurn.x+d.z*uTurn.y,d.y,-d.x*uTurn.y+d.z*uTurn.x)*170.;vec3 id=floor(w);float r=h31(id);vec3 f=fract(w)-.5;c+=vec3(.9,.95,1.)*step(.9965,r)*smoothstep(.30,.0,length(f))*(r-.9965)*320.*uStars*smoothstep(0.,.25,d.y);}
 // The moon, where the sky has one.
 if(uMoon.w>0.){float q=dot(d,uMoon.xyz);vec3 side=normalize(cross(uMoon.xyz,vec3(0.,1.,0.)));vec2 f=vec2(dot(d,side),dot(d,cross(side,uMoon.xyz)))/.0125;float sea=texture2D(uNoiseT,f*.06+.2).r;c+=uMoon.w*(vec3(1.,.97,.88)*smoothstep(1.,.90,length(f))*step(0.,q)*(1.25-1.1*sea*.9)+vec3(.55,.68,1.)*(.10*pow(max(q,0.),420.)+.035*pow(max(q,0.),28.)));}
 c+=vec3(1.,.56,.26)*uGlow*exp(-max(d.y,0.)*5.5); // a town lights the air above it
 // Heaped clouds: a few layers between flat bases and domed tops, lit from the sun's side.
 if(d.y>.012){vec2 v=d.xz/(d.y+.055);vec2 p=vec2(v.x*uTurn.x+v.y*uTurn.y,-v.x*uTurn.y+v.y*uTurn.x)*1.5+uTurn.zw;vec2 sv=vec2(uSunA.x*uTurn.x+uSunA.y*uTurn.y,-uSunA.x*uTurn.y+uSunA.y*uTurn.x);
  vec2 away=normalize(p-uTurn.zw+1e-4)*min(1.5,length(v)*.22+.25);float left_=1.;vec3 sum=vec3(0.);float fade=smoothstep(.012,.15,d.y),moon=uMoon.w*(.030+.10*pow(max(dot(d,uMoon.xyz),0.),12.));
  for(int i=0;i<STEPS;i++){float h=(float(i)+.5)/float(STEPS);vec2 pp=p+away*h;float n=puff(pp,p+away*h*.12)-.515-.085*h*h,a=smoothstep(0.,.055,n)*(h<.34?.62:.85);
   if(a>.004){float toward=soft(pp+sv*.75)-.49,shade=exp(-max(0.,toward)*11.)*mix(.50,1.,h);float rim=pow(max(nu,0.),8.)*(1.-a);
    vec3 lit=uCloud.rgb*mix(.40,.66,h)+uSunC.rgb*(.92*shade+1.2*rim*shade)+vec3(.62,.74,1.)*moon*(.5+shade)+vec3(1.,.58,.30)*uGlow*.55*(1.-h*.6);sum+=lit*a*left_;left_*=1.-a;}
   if(left_<.04)break;}
  c=mix(c,c*left_+sum,fade);}
 // Looking up, the fog layer is a few hundred metres deep; towards the horizon it closes completely.
 if(uFog.x>0.){float clear=exp(-uFog.x*max(.05,fogLayer(eye.y))*78./(max(d.y,0.)+.012));c=c*clear+fogColour(d,normalize(vec3(uSunA.x,.25,uSunA.y)))*(1.-clear);}
 c+=beamLight(eye,d,400.);
 gl_FragColor=vec4(c,1.);}`;
/** The picture is drawn for the current light level, the way an eye adapts. */
function adapt(sky:Sky,elevation:number){
 const s=Math.max(0,Math.sin(elevation*Math.PI/180)),direct=Math.max(...sky.sun)*Math.max(.35,s),total=Math.max(...sky.up)+direct,level=mix(.05,.95,smooth(-8.5,5,elevation));
 return Math.min(level/Math.max(total,1e-5),2200);
}
export async function createSimulation(canvas:HTMLCanvasElement,quality:Quality,/** Set to draw the frames of a film, of this size, one by one. */film?:{width:number;height:number}){
 const low=quality==='low',engine=new Engine(canvas,false,{stencil:false,powerPreference:'high-performance'});
 if(engine.webGLVersion<2){engine.dispose();throw new Error('WebGL2 is not available');}
 if(film){engine.setHardwareScalingLevel(1);engine.setSize(film.width,film.height);engine.getCaps().parallelShaderCompile=undefined;} // nothing may appear a frame late
 else engine.setHardwareScalingLevel(1/Math.min(window.devicePixelRatio||1,low?1.25:2));
 const [heights,shores,parts]=await Promise.all([loadHeights(),loadShores(),loadModel()]),scene=new Scene(engine);scene.clearColor=new Color4(0,0,0,1);scene.autoClear=true;scene.skipPointerMovePicking=true;
 const camera=new FreeCamera('journey',new Vector3(.05,2.47,1.2),scene);camera.minZ=.15;camera.maxZ=16000;scene.activeCamera=camera;
 const ambient=new HemisphericLight('sky light',Vector3.Up(),scene);ambient.specular=Color3.Black();
 const sun=new DirectionalLight('sun',new Vector3(0,-1,0),scene);
 const world=createWorld(scene,low,heights,shores),air=world.air,train=createTrain(scene),curtain=createCurtain(scene,train.interior,!low);
 const generalRow=new URLSearchParams(location.search).get('shot')==='general'?formation(service.number).indexOf('GN'):-1;
 const model=parts&&fitModel(scene,air,train,parts,service.coaches-(service.rake==='vande'?2:0)),head=model?HEAD:20;air.nose=head+9.7;air.tail=1-TAIL;air.front=service.rake==='vande'?head+5:head-10.5;
 const people=parts&&createPeople(scene,air,parts,world.root,model?.furnished?train.interior:undefined,low);
 const traffic=parts&&createTraffic(scene,air,parts,model?.letters,low,people?.doorways);
 const passing=parts&&createPassing(scene,air,parts,low);
 const mirror=createMirror(scene,air,low);
 const birds=createBirds(scene,world.land,look(scene,air,'birds','solid',{color:'#ffffff',doubleSided:true}),low);
 const inside:{m:StandardMaterial;c:Color3}[]=[],lamps:StandardMaterial[]=[];
 for(const mesh of train.root.getChildMeshes()){const m=mesh.material;if(!(m instanceof StandardMaterial)||m.metadata?.dressed||m.name.includes('train'))continue;m.metadata={dressed:true};
  const cabin=mesh.isDescendantOf(train.interior)&&m.alpha===1;if(m.name==='headlight')lamps.push(m);
  dress(m,air,/paint|livery|trim|window|glass|roof/.test(m.name)?'gloss':'solid');if(cabin&&/panel|upholstery|floor|curtain|laminate|livery/.test(m.name))inside.push({m,c:m.diffuseColor.clone()});}
 // Sky
 const dome=MeshBuilder.CreateIcoSphere('sky dome',{radius:1,subdivisions:3,sideOrientation:Mesh.BACKSIDE},scene),skyMat=new ShaderMaterial('sky',scene,'railSky',{attributes:['position'],uniforms:['viewProjection','eye','uSunA','uSunC','uTurn','uCloud','uTime','uStars','uAir','uFog','uFogC','uLamp','uWay','uMoon','uGlow'],samplers:['uSkyT','uNoiseT'],defines:[`#define STEPS ${low?3:6}`]});
 skyMat.backFaceCulling=false;skyMat.disableDepthWrite=true;dome.material=skyMat;dome.alwaysSelectAsActiveMesh=true;dome.isPickable=false;skyMat.setTexture('uSkyT',air.sky);skyMat.setTexture('uNoiseT',air.noise);
 // Shadows: sharp beside the train, softer and coarser with distance.
 const shadow=new SteadyShadows(world.root,low?1024:2048,sun);shadow.numCascades=low?2:4;shadow.lambda=low?.95:.88;shadow.shadowMaxZ=air.shade;shadow.stabilizeCascades=true;shadow.cascadeBlendPercentage=low?0:.12;shadow.depthClamp=true;
 shadow.usePercentageCloserFiltering=true;shadow.filteringQuality=low?ShadowGenerator.QUALITY_LOW:ShadowGenerator.QUALITY_MEDIUM;shadow.bias=.006;shadow.normalBias=.012;
 const trainMeshes=train.root.getChildMeshes();for(const m of trainMeshes)m.receiveShadows=true;
 const fixed:AbstractMesh[]=[...trainMeshes.filter(m=>(m.material?.alpha??1)===1&&!m.material?.name.includes('train')),...(model?.casters??[]),...world.track.masts];
 const list=shadow.getShadowMap()!;list.renderList=[];
 // Film-like finish
 // Cinematic adds contact shade where things meet: wheels and rails, platforms and ground.
 if(!low&&SSAO2RenderingPipeline.IsSupported){const s=new SSAO2RenderingPipeline('contact',scene,{ssaoRatio:.5,blurRatio:.5},[camera],false,2);s.radius=1.1;s.totalStrength=1.15;s.base=.08;s.samples=12;s.maxZ=90;s.minZAspect=.4;s.expensiveBlur=true;s.textureSamples=4;}
 const pipeline=new DefaultRenderingPipeline('finish',true,scene,[camera]);pipeline.samples=low?2:4;pipeline.fxaaEnabled=true;pipeline.bloomEnabled=!low;pipeline.bloomThreshold=.9;pipeline.bloomWeight=.32;pipeline.bloomKernel=72;pipeline.bloomScale=.5;
 const grade=pipeline.imageProcessing;pipeline.imageProcessingEnabled=true;grade.toneMappingEnabled=true;grade.toneMappingType=ImageProcessingConfiguration.TONEMAPPING_ACES;grade.exposure=2.5;grade.contrast=1.06;grade.vignetteEnabled=true;grade.vignetteWeight=1.1;grade.vignetteColor=new Color4(0,0,0,0);grade.vignetteBlendMode=ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
 const seat=model?.furnished?new Vector3(.56,2.40,2.50):new Vector3(.72,2.40,1.98),driver=model?.furnished?{x:-.52,y:2.70,z:8.22,look:5.2}:{x:-.53,y:2.52,z:7.45,look:.9};
 const stands=new Map<Span,Stand>();let view:View='passenger',telephoto=false;
 const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;let heading=NaN,pilot=createPilot([LINE_FROM,LINE_TO]),flown=0,aboard=false; // the drone: its heading, eased, its flight, and whether it is inside the coach
 let held:AbstractMesh[]=fixed,openCoach:ReturnType<NonNullable<typeof model>['through']>;
 let hand=1; // 1 for the right-hand window, -1 for the left
 function setSide(side:Side){hand=side==='left'?-1:1;if(view==='passenger')enter(view);}
 function setTelephoto(value:boolean){telephoto=value;setView(view);}
 /** The view asked for. At a stop the platform takes over from it for a while: `staged`. */
 let wished:View='passenger',platform=true,staged=false,ended=0;
 function setView(v:View){
  if(v==='drone'){pilot=createPilot([LINE_FROM,LINE_TO]);if(!openCoach&&!calm){openCoach=model?.through();if(openCoach){for(const g of openCoach.groups)for(const m of g.getChildMeshes())m.receiveShadows=true;held=[...fixed,...openCoach.casters];openCoach.show(0,true);}}}
  wished=v;staged=false;enter(v);
 }
 function enter(v:View){
  view=v;heading=NaN;camera.rotation.z=0;aboard=false;openCoach?.show(0,true);people?.full(false);people?.across(v==='passenger'&&hand<0);curtain.mesh.scaling.x=hand;if(v==='drone')flown=life;train.setView(v==='drone'?'aerial':v);
  if(v==='passenger'){camera.position.set(seat.x*hand,seat.y,seat.z);camera.setTarget(new Vector3(25*hand,model?.furnished?1.2:1.7,model?.furnished?18.2:18));camera.fov=1.0;camera.minZ=.12;}
  if(v==='locomotive'){camera.position.set(driver.x,driver.y,head+driver.z);camera.setTarget(new Vector3(driver.x,2.45,95));camera.fov=model?.furnished?1.1:.9;camera.minZ=.12;}
  if(v==='drone'){camera.fov=1.18;camera.minZ=.2;}
  if(v==='aerial'){camera.position.copyFrom(telephoto?new Vector3(74,30,-88):new Vector3(10.5,9.2,head+18));camera.setTarget(telephoto?new Vector3(0,3,2):new Vector3(0,1.9,head-5));camera.fov=telephoto?.40:.86;camera.minZ=1;}
 }
 /** Moves the camera towards a spot between the rails ahead of the engine, looking back at it. */
 function lead(p:{x:number;y:number;z:number;yaw:number},k:number){const side=1.6,spot=new Vector3(p.x+Math.cos(p.yaw)*side,p.y+4.1,p.z-Math.sin(p.yaw)*side),at=camera.position.clone(),aim=camera.getTarget().subtract(at),far=Vector3.Lerp(at,spot,k);camera.position.copyFrom(far);camera.setTarget(Vector3.Lerp(at.add(aim.scale((at.z-(head-1.5))/Math.max(.05,-aim.z))),new Vector3(0,2.2,head+4),k));}
 setView('passenger');
 const glow=createGlow(scene,world.root);let foggy=false,fogBase=[0,0,0,0],lastSky:[Sky,number]|undefined;
 let moon=0,evening=0,dark=-1; // dusk outside, and the light in the train, which also comes on in tunnels
 let shown=1e9,work:Generator<void,Sky>|null=null,target=0,gain=1,up=[0,0,0],direct=[0,0,0],first=true,placed=0,catching=false,life=-1,ticked=0,clocked=-1;
 function apply(sky:Sky,elevation:number){lastSky=[sky,elevation];
  gain=adapt(sky,elevation);const night=1-smooth(-13,-5,elevation),floor=[.010,.0145,.026].map(v=>v*night),k=gain*Math.PI*1.35,blue=1-smooth(-5,-.5,elevation),tint=[mix(1,.50,blue),mix(1,.80,blue),mix(1,1.30,blue),1],scaled={...sky,data:sky.data.map((v,i)=>i%4===3?1:v*k*tint[i%4])};uploadSky(air,scaled,floor);
  up=sky.up.map((v,c)=>(v*2.1+(sky.up[0]+sky.up[1]+sky.up[2])*.28)*tint[c]*gain+floor[c]*4.6);direct=sky.sun.map(v=>v*gain);let down=sky.down.map((v,c)=>v*1.7*tint[c]*gain+floor[c]*2.4);
  if(foggy){const s=soften(up,direct,down,elevation);up=s.up;direct=s.direct;down=s.down;fogBase=[...s.colour,s.toward];}
  ambient.diffuse=new Color3(up[0],up[1],up[2]);ambient.groundColor=new Color3(down[0],down[1],down[2]);sun.diffuse=new Color3(direct[0],direct[1],direct[2]);sun.specular=sun.diffuse;
  const dusk=1-smooth(-3,5,elevation);air.sunR=direct[0];air.sunG=direct[1];air.sunB=direct[2];air.lamps=dusk;evening=dusk;dark=-1;air.emit=mix(.35,1.25,night);air.mist=mix(.00005,.00013,1-smooth(4,30,elevation));
  const lampsOn=foggy?Math.max(dusk,.45):dusk;world.lamp.emissiveColor=lampColour(1.7*lampsOn,1);world.paving.emissiveColor=lampColour(.16*dusk,1);world.paint.emissiveColor=lampColour(.13*dusk,1);world.flood.emissiveColor=lampColour(.42*dusk,1);people?.light(dusk);world.overpasses.light(dusk);world.beams.emissiveColor=lampColour(1.9*dusk,1);moon=night;world.trackside.light(dusk);world.city.light(lampsOn);world.streetlife.light(lampsOn);for(const m of lamps)m.emissiveColor=lampColour(mix(.9,2.6,lampsOn),1);
  // The coach's own warm lights take over as daylight fades.
  for(const {m,c} of inside){const g=mix(.11,.17,dusk),w=[1,mix(.98,.80,dusk),mix(.94,.55,dusk)],d=m.diffuseTexture?new Color3(w[0],w[1],w[2]):new Color3(c.r,c.g*w[1],c.b*w[2]);m.emissiveColor=d.scale(g);}
  skyMat.setVector4('uCloud',{x:up[0],y:up[1],z:up[2],w:Math.cos(elevation*Math.PI/180)} as never);skyMat.setFloat('uStars',night);shown=elevation;
 }
 // Slow devices trade sharpness for smoothness: two steps at most, judged over sixty frames.
 let frames=0,since=performance.now(),steps=0;
 function pace(){if(film||steps>1||++frames<60)return;const now=performance.now(),fps=60000/(now-since);frames=0;since=now;if(fps<27&&!document.hidden){steps++;engine.setHardwareScalingLevel(engine.getHardwareScalingLevel()*1.3);}}
 return {backend:'WebGL2',setMeadow:world.plants.setMeadow,/** Whether the drone is inside the coach, for the sound. */aboard:()=>aboard,/** Whether the view is from the platform just now. */staged:()=>staged,/** Where the listener is. */heard:():View=>aboard?'passenger':view,/** Whether stops are shown from the platform. */setPlatform(on:boolean){platform=on;},/** 0 to 1: how close another moving train is. */passing:()=>Math.max(traffic?.near??0,passing?.near??0),/** What the train is running through, for the sound. */around:(km:number)=>{const m=metersAtKm(km)+(view==='passenger'?6:head);return {tunnel:enclosed(m),bridge:bridgeAt(m)?1:0};},engine,scene,setView,setSide,setTelephoto,/** Fog on or off: a visual effect, not a weather report. */setFog(on:boolean){if(on===foggy)return;foggy=on;air.fog=0;if(lastSky)apply(...lastSky);},update(km:number,elapsed:number,light:Sun,speed=0,next='',time=0,call:Call|null=null){
  pace();const moved=Math.abs(light.elevation-shown);
  if(first||moved>3){apply(computeSky(light.elevation*Math.PI/180),light.elevation);work=null;}
  else if(!work&&moved>(light.elevation>12?.6:.15)){target=light.elevation;work=skySteps(target*Math.PI/180);}
  for(let i=0;work&&i<4;i++){const r=work.next();if(r.done){apply(r.value,target);work=null;}}
  // People, birds and road traffic live in real seconds, however fast the replay runs, and stop when it is paused.
  {const now=ticker.now()/1000;if(life<0)life=time%86400;else if(time!==clocked||call?.kind==='end'){const dt=Math.min(.12,now-ticked);life+=dt;ended=call?.kind==='end'&&call.t>=0?ended+dt:0;}if(!call)ended=0;ticked=now;clocked=time;}
  // The clock of a replay stops with the train at its last station, but the people there go on.
  if(call?.kind==='end'&&call.t>=0&&ended>call.t)call={...call,t:ended,near:ended<call.stay};
  {const on=platform&&!!call?.near;if(on!==staged){staged=on;enter(on?'aerial':wished);}}
  const rush=Math.abs(km-placed)>.012;
  {const d=Math.abs(km-placed)*1000;if(d<3000)air.motion+=(Math.min(d,1.5)-air.motion)*(d?.25:1);}if(Math.abs(km-placed)>1.5)catching=true;placed=km; // after a jump the new place is built quickly
  world.places.clock(time);for(const m of world.signs)m.emissiveColor=lampColour(.75*evening,1);const w=world.update(km,first?900:film?400:catching?60:rush?12:low?3:5,time,life);first=false;catching=w.left>0&&catching;train.setAlignment(w.carriage);passing?.update(metersAtKm(km),time);traffic?.update(metersAtKm(km),time,passing?.locals);
  if(staged&&call){const s=platformShot(call,metersAtKm(km)+head+9.7),m=metersAtKm(km),put=(q:{m:number;side:number;up:number})=>{const p=w.carriage(q.m-m);return new Vector3(p.x+Math.cos(p.yaw)*q.side,p.y+q.up,p.z-Math.sin(p.yaw)*q.side);};camera.fov=s.fov;camera.minZ=.2;camera.position.copyFrom(put(s.eye));camera.upVector.set(0,1,0);camera.setTarget(put(s.aim));}
  model?.doors(!!call&&call.t>.35&&call.t<call.stay-.35);
  const outdoors=view==='aerial'||view==='drone';
  const covered=enclosed(metersAtKm(km)+(view==='passenger'?6:head),25,10),lit=Math.max(evening,covered,foggy?.4:0);if(Math.abs(lit-dark)>.02||lit!==dark&&(lit===0||lit===1)){dark=lit;model?.light(lit);traffic?.light(lit);passing?.light(lit);}air.beam=Math.max(evening*1.6,covered*1.3,foggy?.8:0);
  air.fog=foggy?fogAt(metersAtKm(km)):0;if(foggy){const lamps=evening*cityAt(metersAtKm(km));air.fogColour=[fogBase[0]+.030*lamps,fogBase[1]+.021*lamps,fogBase[2]+.012*lamps,fogBase[3]];}air.inside=outdoors&&!aboard?0:1;air.shaft=mix(.35,3.2,Math.min(1,air.fog/.005))*mix(.55,1,evening);
  people?.update(metersAtKm(km),staged?camera.position.z:view==='passenger'?6:telephoto&&view==='aerial'?0:view==='drone'?camera.position.z:head+6,outdoors&&!staged?camera.position.y-3:0,life,world.place,call);birds.update(metersAtKm(km),life,evening);if(view==='locomotive')model?.desk(speed,next);
  mirror.update(metersAtKm(km)+(outdoors?0:head),outdoors);
  if(view==='locomotive'){const p=w.carriage(head),c=Math.cos(p.yaw),s=Math.sin(p.yaw),rise=Math.sin(p.pitch);camera.position.set(p.x+driver.x*c+driver.z*s,p.y+driver.y+driver.z*rise+(Math.sin(elapsed*7.1)+.6*Math.sin(elapsed*11.7))*.005*Math.min(1.3,speed/100),p.z-driver.x*s+driver.z*c);camera.setTarget(new Vector3(camera.position.x+65*s,camera.position.y-driver.look+65*rise,camera.position.z+65*c));}
  const bridge=view==='aerial'&&!staged?watched(metersAtKm(km)+head):undefined;
  if(staged){/* set above */}else if(bridge){ // from beside the bridge, turning to follow the train across
   const m=metersAtKm(km);let s=stands.get(bridge);if(!s)stands.set(bridge,s=stand(bridge,world.land));
   const at=standAt(bridge,m+head),p=w.carriage(at-m),x=s.side<0?-s.out:lastTrack(at)+s.out,look_=aimAt(bridge,m+head),aim=w.carriage(look_.m-m);
   camera.fov=.86;camera.position.set(p.x+Math.cos(p.yaw)*x,p.y+s.y,p.z-Math.sin(p.yaw)*x);camera.setTarget(new Vector3(aim.x,aim.y+look_.y,aim.z));
  }else if((view==='drone'&&!aboard||view==='aerial'&&!telephoto)&&(line.terminus==='start'?metersAtKm(km)<30:metersAtKm(km)>CSMT.m-30)){ // arriving at CSMT, seen from the street corner with the building in front
   const p=w.carriage(CSMT.m+ARRIVE.along-metersAtKm(km)),q=w.carriage(CSMT.m+ARRIVE.aim-metersAtKm(km));camera.fov=.86;camera.position.set(p.x+Math.cos(p.yaw)*ARRIVE.side,p.y+ARRIVE.high,p.z-Math.sin(p.yaw)*ARRIVE.side);camera.setTarget(new Vector3(q.x+Math.cos(q.yaw)*ARRIVE.aside,q.y+ARRIVE.up,q.z-Math.sin(q.yaw)*ARRIVE.aside));
  }else if(view==='drone'){ // the FPV drone, in the train's frame
   const m=metersAtKm(km),nose=head+9.7,f=pilot.step(Math.max(0,Math.min(.15,life-flown)),m+nose,!!openCoach,calm),z=Math.max(LINE_FROM-m,Math.min(LINE_TO-m,nose+f.along)),p=w.carriage(z),c=Math.cos(p.yaw),s=Math.sin(p.yaw),x=p.x+c*f.side,d=p.z-s*f.side,o=w.origin,oc=Math.cos(o.heading),os=Math.sin(o.heading);
   let y=p.y+f.y;flown=life;if(f.slot<.6&&f.ride<.01)for(const [a,b] of [[0,0],[-2.5,0],[2.5,0],[0,6],[0,14]])y=Math.max(y,world.land.height(o.x+(x+a)*oc+(d+b)*os,o.z-(x+a)*os+(d+b)*oc)-o.y+2.3);
   const want=p.yaw+f.yaw;heading=rush||Number.isNaN(heading)?want:heading+Math.atan2(Math.sin(want-heading),Math.cos(want-heading))*.18;
   camera.fov=1.18;camera.position.set(x,y,d);camera.rotation.set(-f.pitch-p.pitch*Math.cos(f.yaw),heading,-f.roll);
   if(f.ride>0){ // steered by the coach itself, which is straight where the track curves
    const q=w.carriage(0),a=Math.cos(q.yaw),b=Math.sin(q.yaw),v=nose+f.along,rise=Math.tan(q.pitch);camera.position.set(mix(x,q.x+a*f.side+b*v,f.ride),mix(y,q.y+f.y+rise*v,f.ride),mix(d,q.z-b*f.side+a*v,f.ride));}
   aboard=f.ride>.5&&f.side<1.3;camera.minZ=f.ride>.5?.07:.2;openCoach?.show(aboard?2:f.ride>0?1:0,true);people?.full(!!openCoach&&f.ride>0);
  }else if(view==='aerial'&&!telephoto){camera.fov=.86; // clear of the masts, and higher still over platform roofs
   const m=metersAtKm(km),k=1-smooth(110,320,stationGap(m)),wide=smooth(6,40,lastTrack(m));   camera.position.set(mix(10.5,8.5,k)+wide*9,mix(8.2,13,k)+wide*11,head+21+wide*6);camera.setTarget(new Vector3(wide*9,1.9,head-1.5-wide*8));
   // At a tunnel the camera drops in front of the engine and leads it through.
   const go=enclosed(m+head+24,70,70);if(go>0)lead(w.carriage(head+24),go);
  }
  else if(view==='aerial'&&telephoto){
   const m=metersAtKm(km);if(tunnelAt(m+head)&&tunnelAt(m-60)){camera.fov=.86;lead(w.carriage(head+24),1);}
   else if(line.terminus==='end'&&m>CSMT.m-150){camera.fov=.40;camera.position.set(-17,24,134);camera.setTarget(new Vector3(13,9.5,8));} // from ahead, with the CSMT building beyond
   else{const x=74,z=-88,o=w.origin,c=Math.cos(o.heading),s=Math.sin(o.heading);camera.fov=.40;camera.position.set(x,Math.max(30,world.land.height(o.x+x*c+z*s,o.z-x*s+z*c)-o.y+9),z);camera.setTarget(new Vector3(0,3,2));}
  }
  if(model&&generalRow>=0&&view==='aerial'&&!telephoto&&!staged){
   const p=w.carriage(-PITCH*generalRow);
   camera.fov=.64;
   camera.position.set(p.x+4.85*Math.cos(p.yaw),p.y+2.44,p.z-4.85*Math.sin(p.yaw));
   camera.setTarget(new Vector3(p.x,p.y+2.34,p.z));
  }
  curtain.update(elapsed);if(view==='passenger'){const p=w.carriage(0).pitch;camera.upVector.set(0,Math.cos(p),-Math.sin(p)); // level with the coach, not with the land
  camera.position.y=2.40+seat.z*Math.sin(p)+Math.sin(elapsed*5.2)*(.003+.008*Math.min(1.3,speed/100));}else camera.upVector.set(0,1,0);
  {const at=metersAtKm(km)+camera.position.z,t=tunnelAt(at);air.deep=t?Math.max(.01,Math.min(at-t.from,t.to-at)):0;}
  // Sun direction, turned into the train's own frame.
  const a=light.azimuth*Math.PI/180,e=light.elevation*Math.PI/180,sx=Math.sin(a)*air.cos-Math.cos(a)*air.sin,sz=Math.sin(a)*air.sin+Math.cos(a)*air.cos,low_=Math.max(e,.02);
  air.sunX=sx;air.sunZ=sz;air.time=ticker.now()/1000;
  // After dark the moon takes the sun's place as the one light with shadows: not its real position. Its disc hangs 13 degrees up, where a window shows it; its light falls from higher, to keep the shadows short.
  const ma=a+2.5,mx=Math.sin(ma)*air.cos-Math.cos(ma)*air.sin,mz=Math.sin(ma)*air.sin+Math.cos(ma)*air.cos,MC=.743,MS=.669,byMoon=light.elevation<-6;
  if(byMoon){sun.direction.set(-mx*MC,-MS,-mz*MC);sun.diffuse=new Color3(.085,.108,.16).scale(moon);}else sun.direction.set(-sx*Math.cos(low_),-Math.sin(low_),-sz*Math.cos(low_));sun.setEnabled(light.elevation>-1||byMoon&&moon>.05&&!foggy);
  skyMat.setVector4('uMoon',{x:mx*.974,y:.225,z:mz*.974,w:foggy?0:moon} as never);skyMat.setFloat('uGlow',.075*evening*air.town*moon);air.windows=evening;
  skyMat.setVector3('eye',camera.position);skyMat.setVector4('uSunA',{x:sx,y:sz,z:air.y,w:Math.sin(e)} as never);skyMat.setVector4('uSunC',{x:air.sunR,y:air.sunG,z:air.sunB,w:0} as never);skyMat.setVector4('uTurn',{x:air.cos,y:air.sin,z:w.origin.x*.0004,w:w.origin.z*.0004} as never);skyMat.setFloat('uTime',air.time);
  // The headlight sits on the engine's nose and turns with it, on curves and on slopes.
  {const q=w.carriage(head),vande=service.rake==='vande',z=vande?9.4:9.7,y=vande?1.51:LAMP_Y,s=Math.sin(q.yaw),c=Math.cos(q.yaw),t=Math.tan(q.pitch);air.lamp=[q.x+z*s,q.y+y+z*t,q.z+z*c,vande?9:3];air.way=[s,c,t-DIP,0];}
  // Glow around lamps, wherever fog or darkness shows it.
  const p=w.carriage(head),pc=Math.cos(p.yaw),ps=Math.sin(p.yaw),own=outdoors?(service.rake==='vande'?[[-1.37,1.51,9.36],[1.37,1.51,9.36]]:[[0,LAMP_Y,9.6],[-.92,1.74,10.2],[.92,1.74,10.2]]).map(([x,y,z])=>({x:p.x+x*pc+z*ps,y:p.y+y+z*Math.tan(p.pitch),z:p.z-x*ps+z*pc,fx:ps,fz:pc,kind:HEADLIGHT})):undefined;
  glow.update(camera.position,air.fog,evening,()=>[...[...world.places.stations.values()].flat().filter(m=>m.name==='station lamp'||m.name==='terminus clock').map(m=>(m.name==='station lamp'?[m,STATION,0]:[m,CLOCK,-1]) as [Mesh,number,number]),...world.trackside.lens.map(({c,m})=>[m,c==='green'?GREEN:c==='yellow'?YELLOW:RED,-1] as [Mesh,number,number]),[world.city.lamps,STREET,0],[world.streetlife.lamps,STREET,0],...[...world.track.lamps(),...world.overpasses.lamps()].map(m=>[m,STREET,0] as [Mesh,number,number])],[...(passing?.beacons??[]),...(traffic?.beacons??[])],own);
  skyMat.setVector4('uAir',{x:air.time,y:air.mist,z:air.beam,w:air.nose} as never);skyMat.setVector4('uFog',{x:air.fog,y:air.inside,z:air.shaft,w:air.deep} as never);skyMat.setVector4('uFogC',{x:air.fogColour[0],y:air.fogColour[1],z:air.fogColour[2],w:air.fogColour[3]} as never);
  skyMat.setVector4('uLamp',{x:air.lamp[0],y:air.lamp[1],z:air.lamp[2],w:air.lamp[3]} as never);skyMat.setVector4('uWay',{x:air.way[0],y:air.way[1],z:air.way[2],w:0} as never);
  list.renderList=[...held,...world.plants.shadow,...world.places.shadow,...world.works.shadow,...world.trackside.shadow,...world.city.shadow,...world.overpasses.shadow,...world.streetlife.shadow,...world.scenery.shadow,...world.monkeys.shadow,...(passing?.shadow??[]),...(traffic?.shadow??[]),...(people?.shadow??[])].filter(m=>m.isEnabled());
 },dispose(){scene.dispose();engine.dispose();}};
}
