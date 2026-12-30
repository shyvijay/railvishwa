import test from 'node:test';
import assert from 'node:assert/strict';
import {biomeWave,warpDomain,snowMask,flowSample} from '../src/engine/cinematic/procedural';
import {scattering,LIGHTING} from '../src/engine/cinematic/atmosphere';
import {streamCenter,streamLevel} from '../src/engine/cinematic/water';
import {terrainHeight} from '../src/engine/terrain/world';
test('domain warping deterministic and nontrivial',()=>{
 assert.deepEqual(warpDomain(40,65000),warpDomain(40,65000));assert.notDeepEqual(warpDomain(40,65000),[40,65000]);
});
test('wave collapse obeys adjacency and fixed boundary',()=>{
 for(const seed of [-2,0,545,1000]){
  const w=8,h=6,grid=biomeWave(w,h,seed);assert.equal(grid.length,w*h);assert.deepEqual(grid,biomeWave(w,h,seed));
  for(let i=0;i<grid.length;i++){const x=i%w,y=Math.floor(i/w);
   if(x===0||x===w-1||y===0||y===h-1)assert.equal(grid[i],'meadow');
   for(const j of [x<w-1?i+1:-1,y<h-1?i+w:-1])if(j>=0)assert.ok(!(['forest','rock'].includes(grid[i])&&['forest','rock'].includes(grid[j])&&grid[i]!==grid[j]));
  }
 }
});
test('snow disabled for Deccan Queen; slope matters for alpine route',()=>{
 assert.equal(snowMask(4100,1,2200,false),0);assert.equal(snowMask(4000,.2,2200,true),0);assert.ok(snowMask(4000,1,2200,true)>.95);assert.equal(snowMask(1800,1,2200,true),0);
});
test('flow map periodic blend, stream bed below simulated water',()=>{
 const u=.32,v=.49,period=1/.22;
 assert.ok(Math.abs(flowSample(u,v,0)-flowSample(u,v,period))<1e-8);
 assert.ok(Math.abs(flowSample(u,v,period-1e-6)-flowSample(u,v,period+1e-6))<1e-4);
 for(const z of [62000,65400,80000,95000])assert.ok(terrainHeight(streamCenter(z),z)<streamLevel(z));
});
test('lighting modes are distinct and color bounded',()=>{
 for(const mode of Object.keys(LIGHTING) as (keyof typeof LIGHTING)[]){const c=scattering([0,.6,.8],mode);assert.ok(c.every(v=>v>=0&&v<=1));}
 assert.notDeepEqual(scattering([0,.6,.8],'day'),scattering([0,.6,.8],'blue'));
});

import {NullEngine,Scene,TransformNode,VertexBuffer} from '@babylonjs/core';
import {createCurtain} from '../src/engine/cinematic/cloth';
import {terrainGeometry} from '../src/engine/terrain/world';
test('sampled water strip remains above the rendered stream bed',()=>{
 for(const low of [true,false])for(let index=540;index<550;index++){
  const g=terrainGeometry(index,low);
  for(let z=0;z<120;z+=12)for(const x of [-5,0,5]){
   const a=index*120+z;assert.ok(g.surface(streamCenter(a)+x,z)<streamLevel(a)+.04);
  }
 }
});
test('Verlet curtain moves without moving its pinned top row',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('pin-root',scene);
 try{
  const curtain=createCurtain(scene,root,true);const before=Array.from(curtain.mesh.getVerticesData(VertexBuffer.PositionKind)!);
  for(let i=1;i<=120;i++)curtain.update(i/60);
  const after=Array.from(curtain.mesh.getVerticesData(VertexBuffer.PositionKind)!);
  assert.ok(after.every(Number.isFinite));
  assert.ok(after.slice(0,21).every((val,i)=>Math.abs(val-before[i])<1e-6));
  assert.ok(after.some((val,i)=>Math.abs(val-before[i])>.005));
 }finally{scene.dispose();engine.dispose();}
});
