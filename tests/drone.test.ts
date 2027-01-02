import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fly,slotAt,narrowAt,createPilot,below,LAP,DOWN,OUT,RIDE_END} from '../src/engine/world/drone';
import {checkFlight} from './flight';
import {createLand,unpackHeights} from '../src/engine/world/land';
import {tunnels} from '../src/engine/railway/structures';
import {flyovers,footovers} from '../src/engine/world/overpasses';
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
test('a lap flies smoothly, closes on itself and shows the train',()=>{
 const open=70000;let nose=open;while(slotAt(nose-90)||slotAt(nose+40))nose+=50;
 const turn=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));let seen=0;
 for(let t=0;t<LAP;t+=.1){const a=fly(t,nose),b=fly(t+.1,nose);assert.ok(Math.hypot(a.along-b.along,a.side-b.side,a.y-b.y)<2,`jump at ${t}`);assert.ok(turn(a.yaw,b.yaw)<.08,`spin at ${t}`);assert.ok(Math.abs(a.roll)<.4);
  // Part of the front 120 m of the train within a wide lens.
  if([-120,-80,-50,-30,-15,-3].some(z=>{const d=z-a.along,x=-a.side;return Math.hypot(d,x)>3&&turn(Math.atan2(x,d),a.yaw)<.75;}))seen++;}
 assert.ok(seen>LAP*10*.85,`train in view ${seen} of ${LAP*10}`);
 const a=fly(0,nose,true),b=fly(30,nose,true);assert.equal(a.side,b.side);assert.equal(a.roll,0);
});
test('the ride joins the lap without a jump and passes both doors and the whole aisle',()=>{
 let nose=70000;while(slotAt(nose-90)||slotAt(nose+40)||below.some(b=>nose>b.from-400&&nose<b.to+400))nose+=50;
 const gap=(a:ReturnType<typeof fly>,b:ReturnType<typeof fly>)=>Math.hypot(a.along-b.along,a.side-b.side,a.y-b.y);
 assert.ok(gap(fly(40,nose,false,false,7),fly(0,nose,false,true,7))<.05);assert.ok(gap(fly(26,nose,false,false,7),fly(RIDE_END,nose,false,true,7))<.05);
 let aisle=0,doors=0;for(let t=0;t<RIDE_END;t+=.05){const a=fly(t,nose,false,true),b=fly(t+.05,nose,false,true);assert.ok(gap(a,b)<.45,`jump at ${t}`);if(a.ride===1&&Math.abs(a.side)<.3)aisle+=b.along-a.along;if(a.ride===1&&(a.side-1.55)*(b.side-1.55)<0)doors++;}
 assert.ok(aisle>17,`aisle ${aisle}`);assert.equal(doors,2);assert.ok(DOWN<OUT);
});
test('the pilot rides through the coach soon after the start, stays out with reduced motion, and comes back',()=>{
 let nose=70000;while(slotAt(nose-90)||slotAt(nose+40)||below.some(b=>nose>b.from-900&&nose<b.to+400))nose+=50;
 const run=(calm:boolean,doors:boolean)=>{const p=createPilot();let first=-1,rides=0,on=false;for(let t=0;t<240;t+=.05){const f=p.step(.05,nose,doors,calm);if(f.ride===1&&!on){rides++;if(first<0)first=t;}on=f.ride===1;}return {first,rides};};
 const r=run(false,true);assert.ok(r.first>0&&r.first<20,`first ride after ${r.first} s`);assert.ok(r.rides===2||r.rides===3);assert.equal(run(true,true).rides,0);assert.equal(run(false,false).rides,0);
});
