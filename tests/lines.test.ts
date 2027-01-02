import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {TRAINS,DECCAN_MAPPED} from '../src/engine/railway/trains';
import {statusAt} from '../src/engine/status/status';
import {service} from '../src/engine/status/timetable';
import {train,line} from '../src/engine/railway/active';
// The engine reads its line as it loads, so each train is checked in a process of its own, three at a time.
for(const part of [0,1,2])test(`lines, part ${part+1}: track, ground, stations and timetable hold together`,{concurrency:true},async t=>{
 for(const info of [...TRAINS,DECCAN_MAPPED].filter((_,i)=>i%3===part))await t.test(`${info.number} ${info.name}`,()=>new Promise<void>((done,fail)=>execFile(process.execPath,['--import','tsx',fileURLToPath(new URL('./line-check.ts',import.meta.url)),info.id],{timeout:60000},(e,out,err)=>{if(e)fail(new Error(err.slice(-900)||String(e)));else{assert.ok(out.startsWith(info.id));done();}})));
});
test('without a choice the site shows the Deccan Queen, every day',()=>{
 assert.equal(train.id,'12124');assert.deepEqual(line.wide,[138,183,192]);
 const at=Date.UTC(2026,11,30,3,0);assert.ok(service(at).runs&&service(at).until<=86400);assert.equal(statusAt(service(at).time).phase,'running');
});
