import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fly,slotAt,narrowAt,LAP} from '../src/engine/world/drone';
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
