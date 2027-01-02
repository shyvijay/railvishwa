import {Texture} from '@babylonjs/core';
import {albedo,normals} from './fieldAtlas';

import {createCity} from './city';
import {createShores,type Shores} from './shores';
import {createStreetlife} from './streetlife';
import {createScenery,fallsNear} from './scenery';
import {createWinter,SNOW} from './winter';
import {createMonkeys} from './monkeys';
import {type StandardMaterial,Color3,TransformNode,Matrix,type BaseTexture,type Scene} from '@babylonjs/core';
import {poseAtMeters,metersAtKm,relativePose} from '../railway/geography';
import {createLand,type Heights} from './land';
import {createTerrain} from './terrain';
import {createPlants} from './plants';
import {createTrack} from './track';
import {createWorks} from './works';
import {createTrackside} from './trackside';
import {createPlaces} from './places';
import {createOverpasses} from './overpasses';
import {lastTrack} from './corridor';
import {cityAt} from './fog';
import {tunnels} from '../railway/structures';
import {createAir,look,BEND_FROM,BEND_STEP} from './look';
import {noiseTexture,sheetTexture,sleeperTexture,leafTexture,frondTexture,grassTexture,stoneTexture,facadeTexture,tileTexture,masonryTexture} from './textures';
/** Everything outside the train. The train stays at the origin and the world moves past it. */
/** The rail head sits this far above the track datum; the train is modelled from there. */
export const RAIL=.32;
/** Surfaces are drawn from positions within this distance, because 32-bit shaders lose fine detail far from zero. A whole number of street blocks. */
const WRAP=192000;
export function createWorld(scene:Scene,low:boolean,heights?:Heights,shores?:Shores){
 // Compare with ?ultra=0. Use the lightweight surfaces on Balanced.
 const ultra=!low&&new URLSearchParams(location.search).get('ultra')!=='0';

 const land=createLand(heights,shores),root=new TransformNode('world',scene),air=createAir(scene,noiseTexture(scene),low?170:420),stones=stoneTexture(scene);
 if(ultra){
  const fieldMap=(uri:string,name:string)=>{
   const t=new Texture(uri,scene,false,false,Texture.TRILINEAR_SAMPLINGMODE);
   t.name=name;t.anisotropicFilteringLevel=4;return t;
  };
  air.field=[fieldMap(albedo,'Landscape colour'),fieldMap(normals,'Landscape normals')];
 }
 const lamp=look(scene,air,'station lamps','solid',{color:'#e8e4d6'}),concrete=look(scene,air,'concrete','solid',{color:'#a8a39a'}),paving=look(scene,air,'platform paving','solid',{color:'#a59c8c'}),pole=look(scene,air,'galvanised steel','gloss',{color:'#8b918f',spec:.1});
 const terrain=createTerrain(scene,root,land,look(scene,air,'ground','ground'),low);
 const compare=ultra&&new URLSearchParams(location.search).get('shot')==='cutting';
 const pilot=ultra&&(compare||new URLSearchParams(location.search).get('meadow')!=='0')
  ?{compare,material:look(scene,air,'Khandala blades','grass',{color:'#617b35',doubleSided:true})}
  :undefined;
 const plants=createPlants(scene,root,land,{leaf:look(scene,air,'leaves and bark','leaf',{map:leafTexture(scene),alphaTest:true,doubleSided:true}),frond:look(scene,air,'palm fronds','leaf',{map:frondTexture(scene),alphaTest:true,doubleSided:true}),grass:look(scene,air,'grass','grass',{map:grassTexture(scene,ultra),alphaTest:true,doubleSided:true}),stone:look(scene,air,'basalt','stone',{map:stones})},low,ultra,pilot);
 const track=createTrack(scene,root,{sleeper:look(scene,air,'sleepers','tie',{map:sleeperTexture(scene)}),ballast:look(scene,air,'ballast','ballast',{map:stones}),rail:look(scene,air,'rail steel','rail',{color:'#7d746c',spec:.45}),concrete,pole,wire:look(scene,air,'copper wire','solid',{color:'#3c342e'}),lamp},low);
 const masonry=masonryTexture(scene),tunnelLamp=look(scene,air,'tunnel lamp','solid',{color:'#ffffff'});tunnelLamp.emissiveColor=new Color3(1.0,.62,.28);
 air.snow=SNOW;const ice=look(scene,air,'ice','gloss',{color:'#eaf6ff',spec:.5}),winter=createWinter(scene,root,ice,low),monkeys=createMonkeys(scene,land,look(scene,air,'monkey fur','solid',{color:'#ffffff'}),low);
 const water=look(scene,air,'creek','water',{color:'#2b3b34',spec:.5}),rivers=createShores(scene,root,shores,water,low),
  scenery=createScenery(scene,root,land,{rock:look(scene,air,'cliff','solid',{color:'#ffffff',doubleSided:true}),wall:look(scene,air,'fort walls','solid',{color:'#ffffff'}),fall:look(scene,air,'falling water','solid',{alphaTest:true,doubleSided:true}),mist:look(scene,air,'spray','solid',{doubleSided:true}),ice},low),
  streetlife=createStreetlife(scene,root,land,{solid:look(scene,air,'street paint','solid',{color:'#ffffff'}),road:look(scene,air,'yard floor','solid',{color:'#6d6a64'}),light:look(scene,air,'yard lights','solid',{color:'#3b3d3c'})},low);
 const works=createWorks(scene,root,{lining:look(scene,air,'tunnel lining','solid',{map:masonry}),stone:look(scene,air,'masonry','solid',{map:masonry}),trim:look(scene,air,'dressed stone','solid',{color:'#9c9282'}),steel:look(scene,air,'bridge steel','paint',{color:'#5d6a6c',spec:.12}),pale:look(scene,air,'pale bridge steel','paint',{color:'#a7b0b3',spec:.14}),water,lamp:tunnelLamp},low,(m,side)=>{const p=poseAtMeters(m);return land.height(p.x+Math.cos(p.heading)*side,p.z-Math.sin(p.heading)*side)-p.y;},s=>!!shores&&[.15,.3,.4,.5,.6,.7,.85].some(t=>{const p=poseAtMeters(s.from+(s.to-s.from)*t);return shores.inside(p.x,p.z)>2;}));
 const lens=(name:string)=>look(scene,air,`signal ${name}`,'solid',{color:'#101010'}),trackside=createTrackside(scene,root,land,{solid:look(scene,air,'trackside paint','solid',{color:'#ffffff'}),wire:look(scene,air,'power line','solid',{color:'#33383a',doubleSided:true}),lens:{green:lens('green'),yellow:lens('yellow'),red:lens('red')},print:t=>look(scene,air,'trackside print','solid',{map:t,alphaTest:true})},low);
 const city=createCity(scene,root,land,{solid:look(scene,air,'city paint','solid',{color:'#ffffff'}),home:look(scene,air,'city homes','home',{color:'#ffffff'}),light:look(scene,air,'city lights','solid',{color:'#3b3d3c'})},low);
 const beams=look(scene,air,'overpass lights','solid',{color:'#8a8a86'}),overpasses=createOverpasses(scene,root,land,{solid:look(scene,air,'overpass concrete','solid',{color:'#ffffff'}),paint:look(scene,air,'overpass steel','solid',{color:'#ffffff'}),road:look(scene,air,'overpass road','solid',{color:'#ffffff'}),light:beams},low);
 let yellow:ReturnType<typeof look>|undefined;
 const signs:StandardMaterial[]=[],flood=look(scene,air,'terminus stone','solid',{color:'#ffffff'}),paint=look(scene,air,'station paint','solid',{color:'#ffffff'}),places=createPlaces(scene,root,land,{facade:look(scene,air,'facade','facade',{map:facadeTexture(scene)}),tiles:look(scene,air,'clay tiles','solid',{map:tileTexture(scene),doubleSided:true}),sheet:look(scene,air,'roof sheet','solid',{map:sheetTexture(scene),doubleSided:true}),concrete,pole,paving,lamp,sign:(t:BaseTexture)=>t?look(scene,air,'station sign','solid',{map:t}):yellow??=look(scene,air,'platform edge','solid',{color:'#e0b92c'}),furniture:{paint,flood,tiles:look(scene,air,'station tiles','solid',{map:tileTexture(scene),doubleSided:true}),print:t=>{const m=look(scene,air,'station lettering','solid',{map:t});signs.push(m);return m;},screen:t=>{const m=look(scene,air,'station screen','solid',{map:t});m.emissiveColor=new Color3(1.3,1.3,1.3);return m;}}},low);
 // Positions are kept relative to a nearby anchor: 32-bit floats lose centimetres at 60 km.
 const bend=new Float32Array(16),rise=new Float32Array(16);
 let ax=0,ay=0,az=0,set=false;const placed=new Map<TransformNode,[number,number,number]>();
 const place=(m:TransformNode,x:number,z:number,y=0)=>{if(!placed.has(m))m.onDisposeObservable.addOnce(()=>placed.delete(m));placed.set(m,[x,y,z]);m.position.set(x-ax,y-ay,z-az);};
 return {root,place,winter,monkeys,rivers,streetlife,scenery,overpasses,beams,works,trackside,city,air,land,terrain,plants,places,track,lamp,paving,paint,flood,signs,update(km:number,budgetMs=5,time=0,life=time){
  const meters=metersAtKm(km),o=poseAtMeters(meters);
  if(!set||Math.hypot(o.x-ax,o.z-az)>3000){set=true;ax=Math.round(o.x);ay=Math.round(o.y);az=Math.round(o.z);for(const [m,[x,y,z]] of placed)m.position.set(x-ax,y-ay,z-az);}
  const left=terrain.update(o.x,o.z,budgetMs,place)+(track.update(meters,place),works.update(meters,place),rivers.update(o.x,o.z,place),streetlife.update(meters,life,place),trackside.update(meters,meters+30,place),city.update(o.x,o.z,o.y,meters,place),places.update(o.x,o.z,meters,place,budgetMs)+overpasses.update(meters,life,place)+scenery.update(o.x,o.z,meters,life,place,air.hollows,o.heading)+winter.update(meters,place))+plants.update(o.x,o.z,budgetMs,place,()=>fallsNear(land,meters,2200));monkeys.update(meters,life,RAIL);
  const c=Math.cos(o.heading),s=Math.sin(o.heading),dx=ax-o.x,dz=az-o.z;root.position.set(dx*c-dz*s,ay-o.y-RAIL,dx*s+dz*c);root.rotation.y=-o.heading;

  air.ghat=ultra?1:0;
  air.x=o.x-WRAP*Math.round(o.x/WRAP);air.y=o.y;air.z=o.z-WRAP*Math.round(o.z/WRAP);air.cos=c;air.sin=s;
 // Where daylight ends, for the two nearest tunnels.
  const close=tunnels.filter(t=>t.from<meters+4000&&t.to>meters-2000).sort((a,b)=>Math.max(a.from-meters,meters-a.to)-Math.max(b.from-meters,meters-b.to));
  for(let k=0;k<2;k++){const t=close[k],planes=[air.bores[k*2],air.bores[k*2+1]];if(!t){planes.forEach(b=>{b[0]=0;b[1]=1e5;b[2]=0;b[3]=1;});continue;}
   const p=relativePose(poseAtMeters(t.from),o),q=relativePose(poseAtMeters(t.to),o),bent=Math.abs(q.yaw-p.yaw)>.9;[[p,1,meters-t.from],[q,-1,t.to-meters]].forEach(([e,d,far],i)=>{const v=e as typeof p,s=d as number,hide=bent&&(far as number)>400,b=planes[i];air.sills[k*2+i]=v.y;b[0]=hide?0:v.x;b[1]=hide?-1e5:v.z;b[2]=hide?0:Math.sin(v.yaw)*s;b[3]=hide?1:Math.cos(v.yaw)*s;});}
  courseAt(meters,bend,rise);Matrix.FromArrayToRef(bend,0,air.bend);Matrix.FromArrayToRef(rise,0,air.rise);
  air.wave=meters%240;air.tracks=lastTrack(meters);air.town=cityAt(meters);air.grade=[(o.y-poseAtMeters(meters-120).y)/120,(poseAtMeters(meters+120).y-o.y)/120];
  return {left,origin:o,carriage:(offset:number)=>relativePose(poseAtMeters(meters+offset),o)};
 }};
}
export const lampColour=(emit:number,k:number)=>new Color3(emit*k,emit*k*.80,emit*k*.52);
/** How far the track has bent sideways and risen beside the straight line through the train's origin, at the 16 places the shaders know. */
export function courseAt(meters:number,bend:Float32Array,rise:Float32Array){
 const o=poseAtMeters(meters),at=(d:number)=>relativePose(poseAtMeters(meters+d),o),tilt=(yaw:number)=>Math.max(-1.2,Math.min(1.2,yaw));
 // Outwards from the train on both sides, each place starting from the last: on a bend the rails run further than the straight line does.
 for(const way of [1,-1]){let d=0,was=0;for(let i=-BEND_FROM/BEND_STEP+(way<0?-1:0);i>=0&&i<16;i+=way){const z=BEND_FROM+i*BEND_STEP;d+=z-was;was=z;let q=at(d);for(let k=0;k<4;k++){d+=Math.max(-90,Math.min(90,(z-q.z)*Math.cos(tilt(q.yaw))));q=at(d);}bend[i]=q.x+Math.tan(tilt(q.yaw))*(z-q.z);rise[i]=q.y;}}
}
