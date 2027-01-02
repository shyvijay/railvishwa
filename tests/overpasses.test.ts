import test from 'node:test';
import assert from 'node:assert/strict';
import {flyovers,footovers,roadHeight,underOverpass,footoverStairs,ROAD} from '../src/engine/world/overpasses';
import {flockAt,birdAt,FLOCKS} from '../src/engine/world/birds';
import {crossAt,crossersOn} from '../src/engine/world/crowd';
import {crossingAt} from '../src/engine/world/trackside';
import {stationMeters} from '../src/engine/world/land';
import {outside,lastTrack} from '../src/engine/world/corridor';
import {tunnelAt,bridgeAt} from '../src/engine/railway/structures';
import {totalGeometryM} from '../src/engine/railway/geography';
test('flyovers and footbridges stand clear of masts, stations, tunnels, bridges and crossings',()=>{
 assert.ok(flyovers.length>10&&footovers.length>20);assert.ok(ROAD-.5-.82>7.4,'the girders clear the overhead wire');
 const all=[...flyovers,...footovers].sort((a,b)=>a-b);for(let i=1;i<all.length;i++)assert.ok(all[i]-all[i-1]>=150);
 for(const m of all){assert.equal(Math.min(m%60,60-m%60),30);assert.ok(!tunnelAt(m,20)&&!bridgeAt(m,20)&&!crossingAt(m,60));assert.ok(stationMeters.every(s=>Math.abs(s.m-m)>300));assert.ok(underOverpass(m,5));}
 for(const m of footovers){const [a,b]=footoverStairs(m);assert.ok(a<-10&&b>lastTrack(m)+10);assert.ok(outside(b,m)>10);}
});
test('a flyover comes down to the ground smoothly',()=>{
 assert.equal(roadHeight(0,-1),ROAD);assert.equal(roadHeight(13,-1),ROAD);assert.ok(Math.abs(roadHeight(141,-1)+1)<1e-9);for(let d=14;d<141;d++){const fall=roadHeight(d-1,-1)-roadHeight(d,-1);assert.ok(fall>0&&fall<.13,`slope ${fall} at ${d}`);}
});
test('birds fly smoothly, beside the line, in every kind of place',()=>{
 const kinds=new Set<string>();for(let k=0;k*FLOCKS<totalGeometryM;k++){const f=flockAt(k);if(!f)continue;kinds.add(f.kind);assert.ok(f.high>=7&&outside(f.side,f.m)>=13.9);
  for(let i=0;i<f.count;i+=3){let p=birdAt(f,i,5000);for(let t=1;t<40;t++){const q=birdAt(f,i,5000+t*.1);if(f.ring)assert.ok(Math.hypot(q.m-p.m,q.side-p.side)<2.2&&Math.abs(q.up-p.up)<.6,`${f.kind} jumps`);assert.ok(Math.abs(q.wing)<1);p=q;}}}
 assert.deepEqual([...kinds].sort(),['crow','egret','kite','pigeon']);
});
test('people on a footbridge keep left and never walk through each other',()=>{
 for(const c of crossersOn(1000,-9,40,7,5))for(let t=0;t<60;t++){const p=crossAt(c,t);assert.ok(p.side>=-9&&p.side<=40&&Math.abs(p.m-1000)<1);}
 for(let t=0;t<90;t+=.5){const l=crossersOn(1000,-9,40,7,5).map(c=>crossAt(c,t));for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)assert.ok(Math.hypot(l[i].m-l[j].m,l[i].side-l[j].side)>.5||Math.abs(l[i].side-l[j].side)>40);}
});
