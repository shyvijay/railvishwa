import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Mesh,VertexBuffer} from '@babylonjs/core';
import {geoSegments,mappedGeometryM,totalGeometryM,demSampleCount,poseAtKm,poseAtMeters,metersAtKm,relativePose,geographyStatus,groundHeight} from '../src/engine/railway/geography';
import {createGeoWorld} from '../src/engine/terrain/geoworld';
import {createTrain} from '../src/engine/train/coach';
test('corridor distinguishes mapped paths from station-anchored approximations',()=>{
 assert.equal(geoSegments.length,11);assert.equal(demSampleCount,1750);
 assert.ok(mappedGeometryM>79000&&mappedGeometryM<81000);assert.ok(mappedGeometryM<totalGeometryM);
 assert.equal(geographyStatus(70).mapped,true);assert.equal(geographyStatus(100).mapped,false);
 for(const km of [0,34,48,64,69,75,84.404,92,119,138,158,183,192]){
  const p=poseAtKm(km);assert.ok([p.x,p.y,p.z,p.heading].every(Number.isFinite));assert.ok(Math.abs(p.km-km)<.0001);
 }
});
test('curves, DEM and local frame follow mapped geometry',()=>{
 const poses=Array.from({length:25},(_,i)=>poseAtKm(69+i*.5));
 assert.ok(poses.some(p=>Math.abs(p.heading-poses[0].heading)>.4));
 assert.ok(poses.some(p=>Math.abs(p.y-poses[0].y)>20));
 const p=poseAtKm(72),next=relativePose(poseAtMeters(metersAtKm(72)+20),p);
 assert.ok(next.z>15&&next.z<22);assert.ok(groundHeight(p.x,p.z,p.y)<=p.y);
});
test('geographic tiles and curved rails recycle mesh pools and align the train',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const world=createGeoWorld(scene,true),train=createTrain(scene);world.setEnabled(true);
  const initial=world.update(70);train.setAlignment(initial.carriage);const count=scene.meshes.length;
  const ground=scene.meshes.find(m=>m.name==='geo DEM tile') as Mesh;
  const normals=ground.getVerticesData(VertexBuffer.NormalKind)!;
  assert.ok(normals.length>0&&normals[1]>0);
  assert.ok(scene.meshes.some(m=>m instanceof Mesh&&m.name==='geo sleepers'&&m.thinInstanceCount>=180));
  for(const km of [70.2,72,81,145,173]){const r=world.update(km);train.setAlignment(r.carriage);assert.equal(scene.meshes.length,count);}
  world.setEnabled(false);assert.ok(!ground.isEnabled());
 }finally{scene.dispose();engine.dispose();}
});
