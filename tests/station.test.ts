import test from 'node:test';
import assert from 'node:assert/strict';
import {statusAt} from '../src/engine/status/status';
import {stationNow} from '../src/engine/status/station';
import {stops,START,END} from '../src/engine/status/timetable';
import {NAMES} from '../src/engine/railway/names';
import {stationMeters} from '../src/engine/world/stations';
test('the station label names every stop, and the stations passed between them',()=>{
 const seen=new Map<string,Set<string>>();let bare=0,all=0;
 for(let t=START-60;t<=END+60;t+=2){all++;const s=statusAt(t),at=stationNow(s);if(!at){bare++;continue;}if(!seen.has(at.name))seen.set(at.name,new Set());seen.get(at.name)!.add(at.state);
  if(s.at)assert.deepEqual(at,{name:s.at.name,state:'stopped'});else assert.notEqual(at.state,'stopped');}
 const names=new Set(stops.map(s=>s.name));
 for(const p of stationMeters){const states=seen.get(p.name);assert.ok(states,`no label at ${p.name}`);assert.ok(NAMES[p.name],`no board name for ${p.name}`);
  if(names.has(p.name))assert.ok(states!.has('stopped')&&!states!.has('crossing'),p.name);else assert.deepEqual([...states!],['crossing']);}
 for(const s of stops.slice(1,-1))assert.ok(seen.get(s.name)!.has('arriving')&&seen.get(s.name)!.has('leaving'));
 assert.ok(bare/all>.7,'the label should be gone between stations');
});
