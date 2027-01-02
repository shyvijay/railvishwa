import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,TransformNode,StandardMaterial,VertexBuffer,type Mesh} from '@babylonjs/core';
import {street} from '../src/engine/world/land';
import {createTrack} from '../src/engine/world/track';
import {metersAtKm,poseAtMeters} from '../src/engine/railway/geography';
import {SECOND_TRACK,extraPairs,pairOffset} from '../src/engine/world/corridor';
test('streets run through the rows of plots that hold no building',()=>{
 for(let a=-40;a<40;a++)for(let b=-40;b<40;b++){const empty=a%5===0||b%6===0,near=street((a+.5)*32,(b+.5)*32);assert.equal(near<1e-6,empty,`plot ${a},${b}`);
  if(!empty)assert.ok(street((a+.35)*32,(b+.35)*32)-10>7&&street((a+.65)*32,(b+.65)*32)-10>7,'a house never stands on the road');}
});
test('the stone bed marks the middle of every track, and never folds back',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('r',scene),m=new StandardMaterial('m',scene);
 for(const km of [40,137.6,150,182,183]){
  const track=createTrack(scene,root,{sleeper:m,ballast:m,rail:m,concrete:m,pole:m,wire:m,lamp:m},true),at=metersAtKm(km);track.update(at,(n,x,z,y=0)=>n.position.set(x,y,z));
  const from=Math.floor(at/120)*120,beds=scene.meshes.filter(x=>x.name==='ballast bed') as Mesh[],bed=beds.find(b=>{const o=poseAtMeters(from+60);return Math.hypot(b.position.x-o.x,b.position.z-o.z)<1;})!,p=bed.getVerticesData(VertexBuffer.PositionKind)!,c=bed.getVerticesData(VertexBuffer.ColorKind)!;
  const o=poseAtMeters(from),h=o.heading,row:[number,number][]=[];for(let i=0;i<p.length/3;i++){const x=p[i*3]+bed.position.x-o.x,z=p[i*3+2]+bed.position.z-o.z;if(Math.abs(x*Math.sin(h)+z*Math.cos(h))<.01)row.push([x*Math.cos(h)-z*Math.sin(h),c[i*4+3]]);}
  for(let i=1;i<row.length;i++)assert.ok(row[i][0]>=row[i-1][0]-1e-2,`km ${km} folds`);
  for(const side of [0,SECOND_TRACK,...extraPairs(from,from+120).flatMap(k=>[pairOffset(k,from),pairOffset(k,from)+SECOND_TRACK])])if(side<=Math.max(...row.map(r=>r[0]))-2)assert.ok(row.some(([x,a])=>a===1&&Math.abs(x-side)<.05),`km ${km}: track at ${side}`);
  scene.meshes.slice().forEach(x=>x.dispose());
 }
 engine.dispose();
});
