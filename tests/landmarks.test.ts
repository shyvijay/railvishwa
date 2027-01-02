import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
// The engine reads its line as it loads, so each train is checked in a process of its own.
test('the Chenab, Anji Khad and Pamban bridges stand in place, both ways',async t=>{
 for(const id of ['26401','26402','56711','56712'])await t.test(id,()=>new Promise<void>((done,fail)=>execFile(process.execPath,['--import','tsx',fileURLToPath(new URL('./landmark-check.ts',import.meta.url)),id],{timeout:60000},(e,out,err)=>{if(e)fail(new Error(err.slice(-900)||String(e)));else{assert.equal(out.trim(),`${id} ok`);done();}})));
});
