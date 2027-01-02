import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fly,pose,slotAt,narrowAt,createPilot,orbits,PASSED,FIGURES,LASTS,LENGTH,OVER,DOWN,OUT,RIDE_END,type Flight} from '../src/engine/world/drone';
import {checkFlight} from './flight';
import {createLand,unpackHeights} from '../src/engine/world/land';
import {tunnels} from '../src/engine/railway/structures';
import {flyovers,footovers} from '../src/engine/world/overpasses';
import {stationGap} from '../src/engine/world/stations';
import {totalGeometryM} from '../src/engine/railway/geography';
const packed=gunzipSync(fs.readFileSync(new URL('../public/world/ghats.bin',import.meta.url))),land=createLand(unpackHeights(new Int16Array(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength))));
test('the FPV drone keeps clear of trains, wires, tunnels and bridges along the whole line',()=>{
 assert.ok(checkFlight(300,totalGeometryM-700,land.height)>50);
});
test('it slips between the tracks before every tunnel and overpass',()=>{
 assert.ok(tunnels.length&&flyovers.length&&footovers.length);
 for(const m of [...tunnels.flatMap(t=>[t.from,t.to]),...flyovers,...footovers])assert.ok(slotAt(m)>.999,String(m));
 for(const t of tunnels)assert.ok(narrowAt((t.from+t.to)/2));
});
const clear=(reach:number)=>{let nose=70000;while([0,-90,40,-LENGTH,-LENGTH/2].some(d=>slotAt(nose+d)||stationGap(nose+d)<600)||orbits.some(({b})=>nose>b.from-reach&&nose<b.to+reach))nose+=50;return nose;};
const turn=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))),gap=(a:Flight,b:Flight)=>Math.hypot(a.along-b.along,a.side-b.side,a.y-b.y);
test('every figure flies smoothly, starts and ends above the wires, and shows the train',()=>{
 const nose=clear(900);
 for(const f of FIGURES){let seen=0,n=0;for(const t of [0,LASTS[f]])assert.ok(pose(f,t).y>OVER,`${f} at ${t}: ${pose(f,t).y}`);
  for(let t=0;t<LASTS[f]-.1;t+=.1){const a=fly(f,t,nose),b=fly(f,t+.1,nose);assert.ok(gap(a,b)<5.5,`${f} jumps at ${t}: ${gap(a,b)}`);assert.ok(turn(a.yaw,b.yaw)<.13,`${f} spins at ${t}: ${turn(a.yaw,b.yaw)}`);assert.ok(Math.abs(a.roll)<.4&&a.pitch>-1.35);
   n++;let hit=f==='ride';for(let z=-2;z>-LENGTH&&!hit;z-=12){const d=z-a.along,x=-a.side;hit=Math.hypot(d,x)>3&&turn(Math.atan2(x,d),a.yaw)<.7;}if(hit)seen++;}
  assert.ok(seen>n*.84,`${f}: train in view ${seen} of ${n}`);}
});
test('the figures see the train from its tail, from high above and from all round',()=>{
 const all=(f:typeof FIGURES[number])=>Array.from({length:200},(_,i)=>pose(f,i/199*LASTS[f]));
 assert.ok(all('tail').some(p=>p.along<-LENGTH-7&&p.y<3&&turn(p.yaw,0)<.1));assert.ok(all('high').some(p=>p.y>60));
 for(const f of ['circle','spiral'] as const){const q=new Set(all(f).map(p=>`${p.along>-11}${p.side>0}`));assert.equal(q.size,4,f);}
 assert.ok(all('spiral').at(-1)!.y>55);assert.ok(all('coil')[0].along<-LENGTH+10&&all('coil').at(-1)!.along>-70);
});
test('the ride goes in by one door, along the whole aisle towards the faces, and out by the other',()=>{
 const nose=clear(400);let aisle=0,doors=0;
 for(let t=0;t<RIDE_END;t+=.05){const a=fly('ride',t,nose),b=fly('ride',t+.05,nose);assert.ok(gap(a,b)<.45,`jump at ${t}`);if(a.ride===1&&Math.abs(a.side)<.3){aisle+=a.along-b.along;if(t>20&&t<30)assert.ok(turn(a.yaw,Math.PI)<.2);}if(a.ride===1&&(a.side-1.55)*(b.side-1.55)<0)doors++;}
 assert.ok(aisle>17,`aisle ${aisle}`);assert.equal(doors,2);assert.ok(DOWN<OUT);
});
test('the pilot goes inside once at most, never without open doors or with reduced motion, and flies every figure',()=>{
 const nose=clear(900),run=(calm:boolean,doors:boolean)=>{const p=createPilot(),seen=new Set<string>();let first=-1,rides=0,on=false,last:Flight|undefined;for(let t=0;t<600;t+=.05){const f=p.step(.05,nose,doors,calm);if(last)assert.ok(gap(f,last)<6,`jump of ${gap(f,last)} at ${t}, ${p.figure()}`);last=f;seen.add(p.figure());if(f.ride===1&&!on){rides++;if(first<0)first=t;}on=f.ride===1;}return {first,rides,seen};};
 const r=run(false,true);assert.equal(r.rides,1);assert.ok(r.first>20&&r.first<80,`inside after ${r.first} s`);assert.deepEqual([...r.seen].sort(),[...FIGURES].sort());
 assert.equal(run(true,true).rides,0);const locked=run(false,false);assert.equal(locked.rides,0);assert.ok(!locked.seen.has('ride')&&locked.seen.size===FIGURES.length-1);
});
test('near the start of the line it stays with the front of the train',()=>{
 const q=createPilot([30,1e9]);const nose=70;for(let t=0;t<200;t+=.1){q.step(.1,nose,false);assert.ok(!['tail','high','chase','coil'].includes(q.figure()));}
});
test('over every bridge it keeps circling the train, without a jump, until 80% of it has passed, and then follows it',()=>{
 const o=orbits.find(({b})=>b.to-b.from>=120)??orbits[0],speed=90,pilot=createPilot();let turned=0,last:Flight|undefined,n=0;
 for(let nose=o.b.from-1500;nose<o.b.to+LENGTH*1.2;nose+=speed*.05){const f=pilot.step(.05,nose,false);if(last)assert.ok(gap(f,last)<12,`jump of ${gap(f,last)} at ${nose}`);
  if(nose>o.b.from+60&&nose<o.b.to+LENGTH*PASSED-10){n++;assert.ok(pilot.over(),`not circling at ${nose-o.b.from}`);assert.ok(f.slot>.3||f.y>OVER,`down to ${f.y}`);turned+=Math.abs(Math.atan2(Math.sin(f.yaw-last!.yaw),Math.cos(f.yaw-last!.yaw)));}
  if(nose>o.b.to+LENGTH*PASSED+speed*.1)assert.ok(pilot.over()!==o.b,'still at the bridge');last=f;}
 assert.ok(n>50&&turned>1.5,`turned ${turned}`);
});
test('it never swoops: sideways and up or down it stays below 80 m/s at a fast replay',()=>{
 const pilot=createPilot();let last:Flight|undefined;const from=orbits[0].b.from-3000,to=orbits.at(-1)!.b.to+1000;
 for(let nose=from;nose<to;nose+=75*.05){const f=pilot.step(.05,nose,false);if(last){const v=Math.hypot(f.side-last.side,f.y-last.y)/.05;assert.ok(v<80,`${v.toFixed(0)} m/s with the nose at ${nose.toFixed(0)}`);}last=f;}
});
test('it stays where it is while no time passes',()=>{
 const pilot=createPilot(),nose=orbits[0].b.from+60;for(let t=0;t<5;t+=.1)pilot.step(.1,nose-90*(5-t),false);
 const a=pilot.step(0,nose,false),b=pilot.step(0,nose,false);assert.ok(Object.values(b).every(Number.isFinite));assert.ok(gap(a,b)<.01);
});
