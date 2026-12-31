import test from 'node:test';
import assert from 'node:assert/strict';
import {geoSegments,mappedGeometryM,totalGeometryM,demSampleCount,poseAtKm,poseAtMeters,metersAtKm,relativePose,geographyStatus} from '../src/engine/railway/geography';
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
 assert.ok(next.z>15&&next.z<22);
});
