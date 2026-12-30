import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Mesh} from '@babylonjs/core';
import {terrainGeometry, terrainHeight,createWorld,CHUNK} from '../src/engine/terrain/world';
import {createTrain} from '../src/engine/train/coach';
test('terrain normals face upwards, near-track surface stays below rails',()=>{
 for(const low of [true,false]){
  const {data,surface}=terrainGeometry(545,low);const normals=data.normals!;
  for(let i=1;i<normals.length;i+=3)assert.ok(normals[i]>0);
  assert.ok(surface(0,60)<0);
  assert.ok(surface(2,60)<0);
 }
});
test('adjacent terrain tiles agree at their seam and vegetation follows mesh',()=>{
 const a=terrainGeometry(545,true),b=terrainGeometry(546,true);
 for(const x of [-320,-12,0,12,320])assert.ok(Math.abs(a.surface(x,CHUNK)-b.surface(x,0))<1e-8);
 assert.ok(Math.abs(a.surface(0,0)-terrainHeight(0,545*CHUNK))<1e-8);
});
test('world recycles a fixed number of meshes and batches track & vegetation',()=>{
 const engine=new NullEngine();const scene=new Scene(engine);
 try{
  const w=createWorld(scene,true);const t=createTrain(scene);
  w.update(65400,65.4);const n=scene.meshes.length;
  assert.ok(n<400,`Expected fewer than 400 meshes, got ${n}`);
  assert.ok(scene.meshes.some(m=>m instanceof Mesh&&m.thinInstanceCount>=200));
  for(const km of [65.52,70,110,0,192]){w.update(km*1000,km);assert.equal(scene.meshes.length,n);}
  for(const view of ['passenger','locomotive','aerial'] as const){t.setView(view);assert.equal(t.interior.isEnabled(),view==='passenger');}
 }finally{scene.dispose();engine.dispose();}
});
