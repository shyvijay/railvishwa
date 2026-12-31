import {Color3,TransformNode,type BaseTexture,type Scene} from '@babylonjs/core';
import {poseAtMeters,metersAtKm,relativePose} from '../railway/geography';
import {createLand} from './land';
import {createTerrain} from './terrain';
import {createPlants} from './plants';
import {createTrack} from './track';
import {createPlaces} from './places';
import {createAir,look} from './look';
import {noiseTexture,leafTexture,frondTexture,grassTexture,stoneTexture,facadeTexture,tileTexture} from './textures';
/** Everything outside the train. The train stays at the origin and the world moves past it. */
/** The rail head sits this far above the track datum; the train is modelled from there. */
const RAIL=.32;
export function createWorld(scene:Scene,low:boolean,heights?:Float32Array){
 const land=createLand(heights),root=new TransformNode('world',scene),air=createAir(scene,noiseTexture(scene)),stones=stoneTexture(scene);
 const lamp=look(scene,air,'station lamps','solid',{color:'#e8e4d6'}),concrete=look(scene,air,'concrete','solid',{color:'#a8a39a'}),paving=look(scene,air,'platform paving','solid',{color:'#a59c8c'}),pole=look(scene,air,'galvanised steel','gloss',{color:'#8b918f',spec:.1});
 const terrain=createTerrain(scene,root,land,look(scene,air,'ground','ground'),low);
 const plants=createPlants(scene,root,land,{leaf:look(scene,air,'leaves and bark','leaf',{map:leafTexture(scene),alphaTest:true,doubleSided:true}),frond:look(scene,air,'palm fronds','leaf',{map:frondTexture(scene),alphaTest:true,doubleSided:true}),grass:look(scene,air,'grass','grass',{map:grassTexture(scene),alphaTest:true,doubleSided:true}),stone:look(scene,air,'basalt','stone',{map:stones})},low);
 const track=createTrack(scene,root,{ballast:look(scene,air,'ballast','stone',{map:stones}),rail:look(scene,air,'rail steel','gloss',{color:'#7d746c',spec:.45}),concrete,pole,wire:look(scene,air,'copper wire','solid',{color:'#3c342e'})},low);
 let yellow:ReturnType<typeof look>|undefined;
 const places=createPlaces(scene,root,land,{facade:look(scene,air,'facade','facade',{map:facadeTexture(scene)}),tiles:look(scene,air,'clay tiles','solid',{map:tileTexture(scene),doubleSided:true}),sheet:look(scene,air,'roof sheet','solid',{map:tileTexture(scene,[150,168,176]),doubleSided:true}),concrete,pole,paving,lamp,sign:(t:BaseTexture)=>t?look(scene,air,'station sign','solid',{map:t}):yellow??=look(scene,air,'platform edge','solid',{color:'#e0b92c'})},low);
 // Positions are kept relative to a nearby anchor: 32-bit floats lose centimetres at 60 km.
 let ax=0,ay=0,az=0,set=false;const placed=new Map<TransformNode,[number,number,number]>();
 const place=(m:TransformNode,x:number,z:number,y=0)=>{if(!placed.has(m))m.onDisposeObservable.addOnce(()=>placed.delete(m));placed.set(m,[x,y,z]);m.position.set(x-ax,y-ay,z-az);};
 return {root,place,air,land,terrain,plants,places,track,lamp,paving,update(km:number,budgetMs=5){
  const meters=metersAtKm(km),o=poseAtMeters(meters);
  if(!set||Math.hypot(o.x-ax,o.z-az)>3000){set=true;ax=Math.round(o.x);ay=Math.round(o.y);az=Math.round(o.z);for(const [m,[x,y,z]] of placed)m.position.set(x-ax,y-ay,z-az);}
  const left=terrain.update(o.x,o.z,budgetMs,place)+(track.update(meters,place),places.update(o.x,o.z,meters,place))+plants.update(o.x,o.z,budgetMs,place);
  const c=Math.cos(o.heading),s=Math.sin(o.heading),dx=ax-o.x,dz=az-o.z;root.position.set(dx*c-dz*s,ay-o.y-RAIL,dx*s+dz*c);root.rotation.y=-o.heading;
  air.x=o.x;air.y=o.y;air.z=o.z;air.cos=c;air.sin=s;
  return {left,origin:o,carriage:(offset:number)=>relativePose(poseAtMeters(meters+offset),o)};
 }};
}
export const lampColour=(emit:number,k:number)=>new Color3(emit*k,emit*k*.80,emit*k*.52);
