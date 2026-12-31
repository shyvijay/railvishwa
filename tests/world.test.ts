import {sweep} from '../src/engine/world/track';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {NullEngine,Scene,Mesh} from '@babylonjs/core';
import {poseAtKm,poseAtMeters,metersAtKm,line,withoutSpurs} from '../src/engine/railway/geography';
import {createLand,unpackHeights,SECOND_TRACK} from '../src/engine/world/land';
import {tunnelAt,bridgeAt} from '../src/engine/railway/structures';
import {trackCount,lastTrack,extraPairs,pairOffset} from '../src/engine/world/corridor';
import {tileData} from '../src/engine/world/terrain';
import {computeSky} from '../src/engine/world/sky';
import {createWorld} from '../src/engine/world/world';
import {createTrain} from '../src/engine/train/coach';
const packed=gunzipSync(fs.readFileSync(new URL('../public/world/ghats.bin',import.meta.url)));
const heights=unpackHeights(new Int16Array(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength)));
const land=createLand(heights),turn=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
test('the line never doubles back, jumps or climbs like a road',()=>{
 for(let m=0;m<line.step*(line.count-2);m+=20){
  const a=poseAtMeters(m),b=poseAtMeters(m+20);assert.ok(turn(a.heading,b.heading)<.25,`sharp turn at ${m} m`);assert.ok(Math.abs(b.y-a.y)/20<.028,`steep at ${m} m`);
 }
 assert.ok(Math.abs(poseAtKm(0).y-560)<5);assert.ok(poseAtKm(192).y<15);
 assert.equal(withoutSpurs([{x:0,z:0},{x:0,z:100},{x:2,z:60},{x:0,z:200}]).length,3);
});
test('ground stays below both tracks and terminus tracks run on under the whole train',()=>{
 for(let km=0;km<=192;km+=.37)for(const back of [0,-70]){const at=metersAtKm(km)+back;if(tunnelAt(at)||bridgeAt(at))continue; // tests/structures.test.ts covers these
  const p=poseAtMeters(at),c=Math.cos(p.heading),s=Math.sin(p.heading);
  for(const side of [-2,0,SECOND_TRACK,lastTrack(metersAtKm(km)+back),lastTrack(metersAtKm(km)+back)+2]){const h=land.height(p.x+c*side,p.z-s*side);assert.ok(h<p.y-.4&&h>p.y-1.2,`${h-p.y} at km ${km}`);}}
});
test('two tracks widen to six from Kalyan and eight at Dadar, and never cross',()=>{
 assert.deepEqual([0,69,130,138,160,183,192].map(k=>trackCount(metersAtKm(k))),[2,2,2,6,6,8,4]);
 for(let km=135;km<192;km+=.05){const m=metersAtKm(km);let last=0;for(const k of extraPairs(m,m+1)){const x=pairOffset(k,m);assert.ok(x>=last-1e-6);last=x;}}
 const m=metersAtKm(183);assert.ok(pairOffset(1,m)-pairOffset(0,m)-SECOND_TRACK>11,'room for an island platform');
});
test('the ghats fall away from the line; the fallback works without the relief file',()=>{
 const p=poseAtKm(80),c=Math.cos(p.heading),s=Math.sin(p.heading),around=[-600,-300,-150,150,300,600].map(o=>land.height(p.x+c*o,p.z-s*o)-p.y);
 assert.ok(Math.max(...around)-Math.min(...around)>50);assert.equal(createLand().hasRelief,false);assert.ok(Number.isFinite(createLand().height(p.x+900,p.z)));
});
test('terrain tiles have upward unit normals and matching edges',()=>{
 const p=poseAtKm(72),x=Math.floor(p.x/128)*128,z=Math.floor(p.z/128)*128,a=tileData(land,x,z,128),b=tileData(land,x+128,z,128);
 for(let i=0;i<a.normals.length;i+=3)assert.ok(a.normals[i+1]>0&&Math.abs(Math.hypot(a.normals[i],a.normals[i+1],a.normals[i+2])-1)<1e-5);
 for(let j=0;j<=32;j++)assert.ok(Math.abs(a.positions[(j*33+32)*3+1]-b.positions[j*33*3+1])<1e-3);
});
test('sky: blue noon, red low sun, faint twilight, dark night',()=>{
 const at=(e:number)=>computeSky(e*Math.PI/180),noon=at(45),low=at(3),dusk=at(-5),night=at(-20);
 assert.ok(noon.up[2]>noon.up[0]*2);assert.ok(low.sun[0]>low.sun[2]*4);assert.ok(dusk.up[1]>0&&dusk.up[1]<low.up[1]/5);assert.ok(night.up[1]<dusk.up[1]/100);assert.deepEqual(dusk.sun,[0,0,0]);
 for(const s of [noon,low,dusk,night])assert.ok(s.data.every(v=>Number.isFinite(v)&&v>=0));
});
test('the world follows the train along the route without piling up meshes',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const world=createWorld(scene,true,heights),train=createTrain(scene);
  const visit=(km:number)=>{let r=world.update(km,1000);for(let i=0;i<60&&r.left>0;i++)r=world.update(km,1000);train.setAlignment(r.carriage);return r;};
  assert.equal(visit(69).left,0);const count=scene.meshes.length;
  assert.ok(count<900,`${count} meshes`);assert.ok(scene.meshes.some(m=>m instanceof Mesh&&m.name==='sleeper'&&m.thinInstanceCount>=390));
  assert.ok([...world.plants.cells.values()].reduce((n,c)=>n+c.lists.flat().length,0)>800);
  visit(183);assert.ok(world.places.stations.has('Dadar')&&!world.places.stations.has('Khandala'));
  visit(69);assert.ok(scene.meshes.length<count*1.5,`${scene.meshes.length} after returning, ${count} before`);
  for(const view of ['passenger','locomotive','aerial'] as const){train.setView(view);assert.equal(train.interior.isEnabled(),view==='passenger');}
 }finally{scene.dispose();engine.dispose();}
});
test('the ballast pattern runs on evenly along every piece of track',()=>{
 for(const from of [0,55200,57240,129600]){const d=sweep(from,from+120,4,[[0,0],[1,0]],{x:0,y:0,z:0},.5),v=(d.uvs as number[]).filter((_,i)=>i%4===1);v.forEach((x,i)=>{if(i)assert.ok(Math.abs(x-v[i-1]-2)<1e-6);});assert.ok(Math.abs(v[0]-from*.5-Math.round(v[0]-from*.5))<1e-6);}
});
