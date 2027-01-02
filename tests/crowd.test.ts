import {yards,YARD} from '../src/engine/world/yard';
import {outside} from '../src/engine/world/corridor';
import test from 'node:test';
import assert from 'node:assert/strict';
import {crowdAt,platformEdges,walkAt,benches} from '../src/engine/world/crowd';
import {STATION_HALF,SECOND_TRACK,extraPairs,pairOffset} from '../src/engine/world/corridor';
import {stationMeters} from '../src/engine/world/land';
const tracks=(m0:number)=>[0,SECOND_TRACK,...extraPairs(m0-STATION_HALF,m0+STATION_HALF).flatMap(k=>[pairOffset(k,m0),pairOffset(k,m0)+SECOND_TRACK])];
test('people stay on the platforms, back from the edge and out of each other',()=>{
 for(const s of stationMeters)for(const low of [true,false]){const all=crowdAt(s.name,s.m,low).people,people=all.filter(p=>!p.outside),edges=platformEdges(s.m),lines=tracks(s.m);assert.ok(people.length>15,s.name);
  for(const p of people){assert.ok(Math.abs(p.m-s.m)<STATION_HALF-10);assert.ok(lines.every(t=>Math.abs(p.side-t)>2.5),`${s.name}: ${p.side}`);
   assert.ok(edges.some(e=>{const d=(p.side-e.side)*e.into;return d>.7&&d<7;}));}
  for(let i=0;i<people.length;i++)for(let j=i+1;j<people.length;j++)assert.ok(Math.hypot(people[i].m-people[j].m,people[i].side-people[j].side)>.5,`${s.name}: two people in one spot`);
  const out=all.filter(p=>p.outside),yard=yards.find(y=>y.m===s.m);assert.equal(out.length>20,!!yard,s.name);if(yard)for(const p of out){const d=outside(p.side,p.m);assert.ok(d>YARD[0]&&d<YARD[1]&&Math.abs(d-27)>3.6,`${s.name}: on the road, ${d}`);}
  for(const p of people.filter(p=>p.bench))assert.ok(benches(s.m).some(b=>Math.abs(b-p.m)<.9));
 }
});
test('walkers move at walking pace, turn smoothly and keep clear of those waiting',()=>{
 const s=stationMeters.find(s=>s.name==='Dadar')!,{people,walkers}=crowdAt(s.name,s.m,false);assert.ok(walkers.length>4);
 for(const w of walkers){let last=walkAt(w,0);for(let t=.05;t<420;t+=.05){const p=walkAt(w,t),turn=Math.abs(Math.atan2(Math.sin(p.yaw-last.yaw),Math.cos(p.yaw-last.yaw)));
   assert.ok(Math.hypot(p.m-last.m,p.side-last.side)<.12,`jump at ${t}`);assert.ok(turn<.35,`snap turn ${turn} at ${t}`);last=p;
   if(Math.round(t*20)%10===0)assert.ok(people.every(q=>Math.hypot(q.m-s.m-p.m,q.side-p.side)>.42),`walks through someone at ${t}`);}}
});
