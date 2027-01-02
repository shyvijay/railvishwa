import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,StandardMaterial,TransformNode} from '@babylonjs/core';
import {itemsBetween,boards,aspect,createTrackside,SIGNALS} from '../src/engine/world/trackside';
import {tunnelAt,bridgeAt,tunnels} from '../src/engine/railway/structures';
import {lastTrack} from '../src/engine/world/corridor';
import {createLand} from '../src/engine/world/land';
import {villages,flyovers} from '../src/engine/world/roads';
import {metersAtKm,totalGeometryM} from '../src/engine/railway/geography';
const all=itemsBetween(0,totalGeometryM);
test('nothing beside the track stands where a train runs, or in a tunnel or on a bridge',()=>{
 assert.ok(all.length>3000);
 for(const i of all){const R=lastTrack(i.m),half=i.kind==="board"?1.35:i.kind==="signal"?1.34:i.kind==='pylon'?3:i.kind==="whistle"?.5:.3;assert.ok(i.side<-1.75-half||i.side>R+1.75+half,`${i.kind} at ${i.m.toFixed(0)}, ${i.side}`);
  if(i.kind!=='pylon')assert.ok(!tunnelAt(i.m)&&!bridgeAt(i.m),`${i.kind} at ${i.m.toFixed(0)}`);}
});
test('the pattern does not depend on where you start looking',()=>{
 const key=(i:{kind:string;m:number;side:number})=>`${i.kind} ${i.m.toFixed(2)} ${i.side.toFixed(2)}`,part=new Set(itemsBetween(20000,22000).map(key));
 const want=all.filter(i=>i.m>20050&&i.m<21950&&i.kind!=='cow').map(key);assert.ok(want.length>40);for(const k of want)assert.ok(part.has(k),k);
});
test('signals protect the train and boards match the map',()=>{
 assert.equal(aspect(5000,4000),'green');assert.equal(aspect(5000,5001),'red');assert.equal(aspect(5000,5001+SIGNALS),'yellow');assert.equal(aspect(5000,5001+2*SIGNALS),'green');
 assert.ok(villages.length>8);for(const c of villages){assert.ok(c<metersAtKm(61)||c>metersAtKm(95)&&c<metersAtKm(135));assert.ok(flyovers.includes(c),'every road over the line is on a bridge');}
 // The power line stands clear of the ramps.
 for(const i of all)if(i.kind==='pylon')assert.ok(villages.every(c=>Math.abs(c-i.m)>10),`pylon at ${i.m}`);
 assert.equal(boards.filter(b=>b.text.includes('TUNNEL')).length,tunnels.length);assert.ok(boards.some(b=>b.text.endsWith('|1278 m')));
 const posts=all.filter(i=>i.kind==='post').map(i=>Number(i.text));assert.ok(posts.every((p,i)=>!i||p<posts[i-1])&&posts[0]<=192);
});
test('it builds along the whole route without broken geometry',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),m=new StandardMaterial('x',scene),t=createTrackside(scene,new TransformNode('r',scene),createLand(),{solid:m,wire:m,lens:{green:m,yellow:m,red:m},print:()=>m},true),seen=new Set<string>();
 for(const at of [0,...villages.slice(0,3),metersAtKm(70),metersAtKm(138),metersAtKm(183),totalGeometryM]){t.update(at,at+30,()=>{});for(const i of t.items())seen.add(i.kind);for(const mesh of scene.meshes)if(mesh.isEnabled())for(const v of mesh.getVerticesData('position')??[])assert.ok(Number.isFinite(v),mesh.name);}
 assert.ok(seen.size>=8);t.light(1);scene.dispose();engine.dispose();
});
