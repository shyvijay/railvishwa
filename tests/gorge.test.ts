import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {choose,store} from '../src/engine/railway/choice';
// The gorge of the Dudhsagar Falls, seen by the Amaravathi Express.
const dir=new URL('../public/routes/',import.meta.url),raw=(f:string)=>fs.readFileSync(new URL(f,dir)),file=JSON.parse(raw('18048.json').toString());store.railvishwaScenic=JSON.parse(raw('18048.scenic.json').toString());choose('18048',file);
const {createLand}=await import('../src/engine/world/land'),{unpackRelief}=await import('../src/engine/world/relief'),{unpackShores}=await import('../src/engine/world/shores'),{gorge,fromGorge,openAt,streamAt,UPPER,LOWER}=await import('../src/engine/world/gorge'),{cascade,greatest}=await import('../src/engine/world/scenery'),{stand}=await import('../src/engine/world/sideshot'),{poseAtMeters}=await import('../src/engine/railway/geography');
const land=createLand(unpackRelief(new Uint8Array(gunzipSync(raw('18048.bin'))),file.grids),unpackShores(new Uint8Array(gunzipSync(raw('18048.water.bin'))),store.railvishwaScenic!.tiles)),g=gorge!,up=(a:number,b:number)=>{const p=fromGorge(g,a,b);return land.height(p.x,p.z)-g.y;};
test('the ground climbs steeply above the viaduct and drops away below it',()=>{
 assert.ok(up(0,300)>230&&up(0,300)<300,String(up(0,300)));assert.ok(up(0,-150)<-70,String(up(0,-150)));for(let b=30;b<290;b+=20)assert.ok(up(0,b+20)>up(0,b)-3,`falls back at ${b}`);
 for(const b of [-120,120])assert.ok(Math.max(up(-120,b),up(120,b))>up(0,b)+25,'walls on the sides');
 for(let m=g.bridge.from-60;m<g.bridge.to+60;m+=5){const p=poseAtMeters(m);assert.ok(land.height(p.x,p.z)<p.y-.3,`ground over the track at ${m}`);}
});
test('separate streams meet above the viaduct, and one goes on below it',()=>{
 const at=(q:number)=>UPPER.streams.flatMap(s=>streamAt(s,q)??[]).filter((_,i)=>i%2===0),wide=(q:number)=>Math.max(...at(q))-Math.min(...at(q));assert.ok(at(.6).length>=4);assert.equal(at(.02).length,1);assert.ok(wide(.6)>110&&wide(.2)<60);assert.equal(LOWER.streams.length,1);
});
test('the falling water lies on the rock, and trees keep off it',()=>{
 const two=greatest(land);assert.equal(two.length,2);for(const f of two){const c=cascade(f,land,land.height(f.x,f.z));for(const d of [c.face,c.water])assert.ok([...d.positions!].every(Number.isFinite));
  const w=c.water.positions!;let low=Infinity,high=-Infinity;for(let i=0;i<w.length;i+=3){low=Math.min(low,w[i+1]);high=Math.max(high,w[i+1]);if(i%87===0)assert.ok(openAt(f.x+w[i]!,f.z+w[i+2]!)||w[i+1]!<12,`tree in the water at ${w[i]},${w[i+2]}`);}assert.ok(high-low>(f.steps===UPPER?220:55),String(high-low));}
});
test('the side view stands over the valley, in the clear',()=>{const s=stand(g.bridge,land),o=poseAtMeters((g.bridge.from+g.bridge.to)/2),x=o.x+Math.cos(o.heading)*s.side*s.out,z=o.z-Math.sin(o.heading)*s.side*s.out;assert.ok((x-g.x)*g.ux+(z-g.z)*g.uz<-180);assert.ok(o.y+s.y>land.height(x,z)+30);});
