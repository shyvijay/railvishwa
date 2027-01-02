import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {NullEngine,Scene,StandardMaterial,TransformNode} from '@babylonjs/core';
import {tunnels,bridges,tunnelAt,bridgeAt,enclosed} from '../src/engine/railway/structures';
import {geoSegments,poseAtMeters,metersAtKm,setVehicle} from '../src/engine/railway/geography';
import {createLand,unpackHeights} from '../src/engine/world/land';
import {bore,createWorks,waterLevel,waterNear} from '../src/engine/world/works';
import {SECOND_TRACK,lastTrack} from '../src/engine/world/corridor';
import {oncomingAt,kindFor,consist,SERVICES,ONCOMING} from '../src/engine/world/passing';
import {sideBridges,watched,stand,standAt} from '../src/engine/world/sideshot';
import {statusAt} from '../src/engine/status/status';
const raw=gunzipSync(fs.readFileSync(new URL('../public/world/ghats.bin',import.meta.url)));
const land=createLand(unpackHeights(new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))));
const beside=(m:number,side:number)=>{const p=poseAtMeters(m);return land.height(p.x+Math.cos(p.heading)*side,p.z-Math.sin(p.heading)*side)-p.y;};
test('tunnels and bridges sit where the map marks them',()=>{
 assert.equal(tunnels.length,10);assert.ok(bridges.length>14);assert.ok(tunnels.reduce((n,t)=>n+t.to-t.from,0)>5000);
 for(const s of [...tunnels,...bridges]){const g=geoSegments.find(g=>s.from>=g.startM-1&&s.to<=g.endM+1)!;assert.equal(g.source,'osm');let marked=0;g.points.forEach((p,i)=>{if(i&&p.feature===s.kind){const a=g.startM+g.distances[i-1],b=g.startM+g.distances[i];marked+=Math.max(0,Math.min(b,s.to)-Math.max(a,s.from));}});assert.ok(marked/(s.to-s.from)>.8,`${s.kind} at ${s.from.toFixed(0)}`);}
 for(const m of [0,64,138,183].map(metersAtKm))assert.ok(!tunnelAt(m)&&!bridgeAt(m)&&enclosed(m)===0);
});
test('the hill clears the tunnel roof, and the ground falls away under bridges',()=>{
 for(const t of tunnels){for(let m=t.from+24;m<t.to-24;m+=20)for(const side of [0,SECOND_TRACK])assert.ok(beside(m,side)>8.6,`roof at ${m.toFixed(0)}: ${beside(m,side)}`);
  for(const m of [t.from-3,t.to+3])if(!tunnelAt(m)&&!bridgeAt(m,30))assert.ok(beside(m,0)<-.4,`blocked mouth at ${m.toFixed(0)}`);assert.equal(enclosed((t.from+t.to)/2),1);}
 for(const b of bridges){const mid=(b.from+b.to)/2;assert.ok(beside(mid,0)<-b.depth*.8,`no gap at ${mid.toFixed(0)}: ${beside(mid,0)}`);}
});
test('both tracks and the wires fit inside the bore',()=>{
 const wall=bore(0,40),half=(y:number)=>{const s=wall.filter(p=>Math.abs(p[1]-y)<.5).map(p=>p[0]);return [Math.min(...s),Math.max(...s)];};
 const [lo,hi]=half(3);assert.ok(lo<-1.9&&hi>SECOND_TRACK+1.9);const crown=(x:number)=>Math.max(...wall.filter(p=>Math.abs(p[0]-x)<.5).map(p=>p[1]));for(const x of [0,SECOND_TRACK])assert.ok(crown(x)>6.9);
});
test('every tunnel and bridge builds clean geometry and is removed once passed',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),m=new StandardMaterial('x',scene),works=createWorks(scene,new TransformNode('r',scene),{lining:m,stone:m,trim:m,steel:m,pale:m,water:m,lamp:m},true),seen=new Set<unknown>();
 for(let at=40000;at<155000;at+=900){works.update(at,()=>{});for(const [s,list] of works.live){seen.add(s);for(const mesh of list)for(const v of mesh.getVerticesData('position')!)assert.ok(Number.isFinite(v));}}
 assert.equal(seen.size,tunnels.length+bridges.length);works.update(0,()=>{});assert.equal(works.live.size,0);assert.equal(works.shadow.size,0);scene.dispose();engine.dispose();
});
test('oncoming trains keep apart, and several pass in the ghat',()=>{
 const longest=Math.max(...(['express','goods'] as const).map(k=>Math.max(...consist(k,false).map(c=>c.back))))+12;
 for(let t=26000;t<37500;t+=250){const at=Array.from({length:SERVICES},(_,i)=>oncomingAt(i,t).m).sort((a,b)=>a-b);at.forEach((m,i)=>{if(i)assert.ok(m-at[i-1]>longest);});assert.ok(Math.abs(oncomingAt(3,t).m-oncomingAt(3,t+1).m-ONCOMING)<1e-6||oncomingAt(3,t+1).age<1);}
 const met=new Set<string>();let ghat=0;for(let t=29200;t<33700;t++){const m=metersAtKm(statusAt(t).km);for(let i=0;i<SERVICES;i++){const a=oncomingAt(i,t),b=oncomingAt(i,t+1),n=metersAtKm(statusAt(t+1).km);if(a.m>m&&b.m<=n&&a.m-m<100){met.add(kindFor(i,a.trip,a.m+2000));if(m<metersAtKm(92))ghat++;}}}
 assert.ok(ghat>=8,`${ghat} in the ghat`);assert.deepEqual([...met].sort(),['express','goods','local']);
});
test('each side view stands above ground with the deck in sight',()=>{
 assert.ok(sideBridges.length>=8);for(const b of bridges)if(b.to-b.from<45)assert.notEqual(watched((b.from+b.to)/2),b,'a short bridge has a side view');
 for(const b of sideBridges){const s=stand(b,land),mid=(b.from+b.to)/2,at=(d:number)=>s.side<0?-d:lastTrack(mid)+d;assert.equal(watched(mid),b);assert.ok(s.out>=20&&s.y<14,`${b.from.toFixed(0)}: ${JSON.stringify(s)}`);
  for(const m of [b.from,mid,b.to+60]){const c=standAt(b,m);assert.ok(c>=b.from&&c<=b.to);if(b.to-b.from<200)assert.ok(beside(c,at(s.out))<s.y-1,`in the ground at ${c.toFixed(0)}`);}
  for(let k=1;k<9;k++){const t=k/9;assert.ok(beside(mid,at(s.out+(3-s.out)*t))<s.y+(2.5-s.y)*t,`blocked at ${mid.toFixed(0)}`);}}
 assert.equal(watched(metersAtKm(64)),undefined);
});
test('coaches follow the slope, so that their roofs meet, and water lies level below the track',()=>{
 const half=11.7,top=3.8;let steep=0;
 for(let m=metersAtKm(62);m<metersAtKm(94);m+=170){const a=poseAtMeters(m),b=poseAtMeters(m-23.6);steep=Math.max(steep,Math.abs(a.pitch));
  const back=a.y-half*Math.sin(a.pitch)+top*Math.cos(a.pitch),front=b.y+half*Math.sin(b.pitch)+top*Math.cos(b.pitch);assert.ok(Math.abs(back-front)<.04,`a step of ${Math.abs(back-front).toFixed(3)} m at ${m.toFixed(0)}`);}
 assert.ok(steep>.02);
 const out=new Float32Array(16);setVehicle(out,0,1,2,3,.4,.1);assert.ok(Math.abs(out[9]-Math.sin(.1))<1e-6&&out[13]===2); // its nose points up
 for(const b of bridges.filter(b=>b.water)){for(const m of [b.from,(b.from+b.to)/2,b.to])assert.ok(poseAtMeters(m).y-waterLevel(b)>2.5,'the water reaches the deck');assert.equal(waterNear((b.from+b.to)/2),b);}
});
