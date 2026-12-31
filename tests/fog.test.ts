import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,MeshBuilder,TransformNode,VertexBuffer,type Mesh} from '@babylonjs/core';
import {fogAt,clearness,throughBeam,soften,lampsOf,createGlow,SPREAD,GREEN,STATION} from '../src/engine/world/fog';
import {metersAtKm} from '../src/engine/railway/geography';
import {stationMeters} from '../src/engine/world/land';
import {fill} from '../src/engine/world/plants';
test('fog is thickest in the ghats, thinner at stations, and never jumps',()=>{
 assert.ok(fogAt(metersAtKm(80))>fogAt(metersAtKm(30)));for(const s of stationMeters)assert.ok(fogAt(s.m)<=.0051);
 for(let km=0;km<192;km+=.02){const a=fogAt(metersAtKm(km)),b=fogAt(metersAtKm(km+.02));assert.ok(a>.003&&a<.007&&Math.abs(a-b)<.0003,`km ${km}: ${a} then ${b}`);}
});
test('near things stay clear, far things fade, and valleys hold more fog than hilltops',()=>{
 const d=fogAt(metersAtKm(80));assert.ok(clearness(d,3,3,20)>.8);assert.ok(clearness(d,3,3,900)<.02);
 for(let r=10;r<900;r+=10)assert.ok(clearness(d,3,3,r+10)<clearness(d,3,3,r));
 assert.ok(clearness(d,60,-20,200)<clearness(d,60,90,200));
});
test('a ray meets the headlight beam only in front of the lamp and inside its cone',()=>{
 const inside=(q:number[],d:number[],t:number)=>{const p=q.map((v,i)=>v+d[i]*t);return p[2]>=-1e-6&&p[0]**2+p[1]**2<=SPREAD*p[2]**2+1e-4;};
 const across=throughBeam([-50,0,60],[1,0,0],400)!;assert.ok(across);assert.ok(inside([-50,0,60],[1,0,0],across[0])&&inside([-50,0,60],[1,0,0],across[1]));assert.ok(Math.abs(across[1]-across[0]-2*60*Math.sqrt(SPREAD))<1e-6);
 assert.equal(throughBeam([-50,0,-60],[1,0,0],400),undefined);assert.equal(throughBeam([0,40,60],[0,1,0],400),undefined);
 const along=throughBeam([.5,0,-2],[0,0,1],400)!;assert.ok(along[0]>2&&along[1]===400);
 assert.ok(throughBeam([-50,0,60],[1,0,0],30)===undefined,'the ray stops before the beam');
});
test('fog hides the sun but keeps the daylight, and takes its colour from it',()=>{
 const s=soften([.4,.5,.7],[2,1.8,1.5],[.2,.2,.2],35);s.direct.forEach((v,i)=>assert.ok(v<[2,1.8,1.5][i]*.25));assert.ok(s.up[0]>.4);
 const spread=(c:number[])=>Math.max(...c)/Math.min(...c);assert.ok(spread(s.colour)<spread([.4,.5,.7]),'fog is greyer than the sky');
 assert.ok(soften([.01,.01,.02],[0,0,0],[0,0,0],-15).colour.every(v=>v>0&&v<.02),'and dark at night');
});
test('every lamp glows from its own place and only where it can be seen',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('world',scene),lens=MeshBuilder.CreateBox('lens',{size:.2},scene) as Mesh;
 lens.position.set(0,5,-.5);lens.bakeCurrentTransformIntoVertices();lens.parent=root;fill(lens,[{x:4,y:1,z:60,s:1,a:0},{x:4,y:1,z:90,s:1,a:Math.PI}]);
 const [a,b]=lampsOf(lens,GREEN,-1);assert.ok(Math.hypot(a.x-4,a.y-6,a.z-59.5)<1e-4);assert.ok(Math.hypot(b.x-4,b.y-6,b.z-90.5)<1e-4);assert.ok(a.fz===-1&&Math.abs(b.fz-1)<1e-6);
 const glow=createGlow(scene,root),eye={x:0,y:3,z:0};glow.update(eye,.005,0,()=>[[lens,GREEN,-1]],[]);assert.equal(glow.count,1,'the signal facing away stays dark');
 const p=glow.mesh.getVerticesData(VertexBuffer.PositionKind)!;assert.ok(Math.abs(p[2]-59.5)<1e-3);
 glow.update(eye,0,0,()=>[[lens,GREEN,-1]],[]);assert.equal(glow.count,0,'nothing glows on a clear day');assert.ok(!glow.mesh.isEnabled());
 const roof=createGlow(scene,root);roof.update({x:4,y:40,z:50},.005,1,()=>[[lens,STATION,0]],[]);assert.equal(roof.count,0,'no glow through a station roof');
 engine.dispose();
});
