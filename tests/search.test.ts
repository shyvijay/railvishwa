import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ENTRIES,search} from '../src/engine/railway/search';
import {TRAINS} from '../src/engine/railway/trains';
import {reversed,lineOf,type LineFile} from '../src/engine/railway/choice';
const ids=(q:string)=>search(q).map(e=>e.id);
test('every train and its return partner can be chosen, once each',()=>{
 const pairs=[[12123,12124],[22225,22226],[11003,11004],[11011,11012],[12135,12136],[22143,22144],[20669,20670],[17411,17412],[11029,11030]].flat().map(String);
 assert.deepEqual(ENTRIES.map(e=>e.id).sort(),pairs.sort());
 for(const t of TRAINS)for(const kind of ['json','bin'])assert.ok(fs.existsSync(new URL(`../public/routes/${lineOf(t.id)}.${kind}`,import.meta.url)),t.id);
});
test('search finds trains by number, name, station and Marathi',()=>{
 const all=ENTRIES.map(e=>e.id);assert.deepEqual(ids('  '),all);assert.deepEqual(ids('(['),all);assert.deepEqual(ids('zzz'),[]);
 assert.deepEqual(ids('12123'),['12123']);assert.deepEqual(ids('1103'),['11030']);
 assert.deepEqual(ids('deccan QUEEN').sort(),['12123','12124']);assert.deepEqual(ids('कोयना').sort(),['11029','11030']);
 assert.deepEqual(ids('belgaum').sort(),['20669','20670']);assert.deepEqual(ids('vande pune').sort(),['20669','20670','22225','22226']);
 assert.equal(ids('kolhapur').length,4);assert.ok(ids('satara').includes('20669'));
});
test('a line turned round twice is the same line',()=>{
 const file=JSON.parse(fs.readFileSync(new URL('../public/routes/12123.json',import.meta.url),'utf8')) as LineFile,back=reversed(file),again=reversed(back);
 assert.deepEqual(again.points,file.points);assert.deepEqual(again.tunnels,file.tunnels);assert.equal(back.stations[0][1],'Pune Junction');
 assert.ok(Math.abs(back.profile[0]-file.profile.at(-1)!)<20);assert.equal(back.grids,file.grids);
});
