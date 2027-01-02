import {lot,lotAt,kindOf,frontsBetween,turnable,LOT,SIZES} from '../src/engine/world/blocks';
import {SERVICE,SERVICE_HALF} from '../src/engine/world/roads';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {NullEngine,Scene,TransformNode,StandardMaterial,type Mesh} from '@babylonjs/core';
import {edgesBetween,onStreets,createCity,WALL,TILE} from '../src/engine/world/city';
import {createLand,unpackHeights,street,stationMeters} from '../src/engine/world/land';
import {lampsOf,STREET} from '../src/engine/world/fog';
import {lastTrack,outside} from '../src/engine/world/corridor';
import {metersAtKm,poseAtMeters} from '../src/engine/railway/geography';
import {tunnelAt,bridgeAt} from '../src/engine/railway/structures';
import {CSMT} from '../src/engine/world/stationplan';
const packed=gunzipSync(fs.readFileSync(new URL('../public/world/ghats.bin',import.meta.url)));
const land=createLand(unpackHeights(new Int16Array(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength))));
test('walls and homes keep clear of tracks, stations, bridges and the terminus',()=>{
 const all=edgesBetween(metersAtKm(100),metersAtKm(192));assert.ok(all.length>5000);assert.deepEqual(edgesBetween(metersAtKm(150),metersAtKm(151)),edgesBetween(metersAtKm(150),metersAtKm(151)));
 for(const i of all){const e=outside(i.side,i.m);assert.ok(e>(i.kind==='wall'?WALL-.8:9.5)&&e<23,`${i.kind} ${e} m out`);assert.ok(!tunnelAt(i.m)&&!bridgeAt(i.m)&&i.m<CSMT.m);assert.ok(stationMeters.every(s=>Math.abs(s.m-i.m)>180));}
});
test('lamps stand on the footpath, reach over the road, and light the pools painted there',()=>{
 for(let i=-3;i<4;i++)for(let j=-3;j<4;j++)for(const s of onStreets(i,j)){const d=street(s.x,s.z);
  if(s.kind!=='lamp'){assert.ok(d<4.5,'vehicles stand on the road');continue;}
  assert.ok(Math.abs(d-6.2)<1e-6);const head={x:s.x-1.8*Math.cos(s.a),z:s.z+1.8*Math.sin(s.a)};assert.ok(Math.abs(street(head.x,head.z)-4.4)<1e-6,'the arm points to the road');
  const mod=(v:number)=>Math.abs(((v%32)+32)%32-16);assert.ok(Math.min(mod(s.x),mod(s.z))<1e-6);}
 assert.equal(onStreets(0,0).filter(s=>s.kind==='lamp').length,9);assert.deepEqual(TILE,[160,192]);
});
test('city blocks are full, and nothing in them stands on a street, in the row beside the line or in a neighbour',()=>{
 let full=0,all=0;for(let a=0;a<60;a++)for(let b=0;b<60;b++){const l=lot(a,b),k=kindOf(l,1,0,true);assert.deepEqual(lotAt(l.x,l.z),l);assert.ok(street(l.x-LOT[0]/2,l.z-LOT[1]/2)>7.9&&street(l.x+LOT[0]/2,l.z+LOT[1]/2)>7.9);all++;if(k===null)continue;full++;const [w,d]=SIZES[k];assert.ok(w<=LOT[0]&&d<=LOT[1]);if(turnable(k))assert.ok(w<=LOT[1]&&d<=LOT[0]);}
 assert.ok(full/all>.88,`${full} of ${all}`);let village=0;for(let a=0;a<60;a++)for(let b=0;b<60;b++)if(kindOf(lot(a,b),.35,0,false)!==null)village++;assert.ok(village/all>.25&&village/all<.6);
 assert.equal(kindOf(lot(3,3),0,1,true),null);assert.equal(lotAt(16,40),undefined,'the middle of a street');
 const row=frontsBetween(metersAtKm(140),metersAtKm(190));assert.ok(row.length>2400,String(row.length));for(const f of row){const d=SIZES[f.kind][1]/2;assert.ok(Math.abs(f.side<0?-f.side:f.side-lastTrack(f.m))-d>SERVICE+SERVICE_HALF);}
});
test('the suburbs get walls, homes and street lamps, the open country none',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('w',scene),m=new StandardMaterial('m',scene),city=createCity(scene,root,land,{solid:m,home:m,light:m},true);
 const go=(km:number)=>{const at=metersAtKm(km),o=poseAtMeters(at);let slow=0;for(let k=0;k<90;k++){const t=performance.now();city.update(o.x,o.z,o.y,at,(n,x,z,y=0)=>n.position.set(x-o.x,y-o.y,z-o.z));slow=Math.max(slow,performance.now()-t);}return slow;};
 const n=(name:string)=>{const x=city.meshes.find(q=>q.name===name) as Mesh;return x.isEnabled()?x.thinInstanceCount:0;};
 for(const km of [158,171,186]){const slow=go(km);console.log(km,['city wall','city home','city floors','street lamp','city car','city auto'].map(x=>x+' '+n(x)).join(', '),slow.toFixed(0)+' ms',(city.meshes.reduce((s,x)=>s+(x.isEnabled()?x.getTotalIndices()/3*x.thinInstanceCount:0),0)/1000|0)+'k triangles');
  assert.ok(n('city wall')>60&&n('city home')>20&&n('street lamp')>30,`km ${km}`);assert.equal(n('street lamp'),n('city lamp'));}
 const heads=lampsOf(city.lamps,STREET,0),o=poseAtMeters(metersAtKm(186));assert.ok(heads.every(l=>Math.abs(l.y+o.y-land.height(l.x+o.x,l.z+o.z)-7.29)<.5));
 go(80);assert.ok(city.meshes.every(x=>!x.isEnabled()),'nothing in the ghats');engine.dispose();
});
