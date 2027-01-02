import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readdirSync,statSync,readFileSync} from 'node:fs';
import {DECCAN_MAPPED,TRAINS} from '../src/engine/railway/trains';
import {allAnnouncements,announcement,languagesOf,spokenOn} from '../src/engine/railway/languages';
import {notice,filesFor,spokenBetween,WITHIN} from '../src/engine/status/voices';
import {statusAt} from '../src/engine/status/status';
import {START,END,stops} from '../src/engine/status/timetable';
const all=[DECCAN_MAPPED,...TRAINS];
test('every train is announced in two languages, those of the states at its ends',()=>{
 assert.deepEqual(languagesOf('Mumbai CSMT','Pune'),['mr','en']);assert.deepEqual(languagesOf('Mumbai CSMT','New Delhi'),['mr','hi']);assert.deepEqual(languagesOf('Mumbai CSMT','Chennai Central'),['mr','ta']);assert.deepEqual(languagesOf('Mumbai CSMT','Amritsar'),['mr','pa']);
 const of=(id:string)=>spokenOn(all.find(t=>t.id===id)!);assert.deepEqual(of('22143'),['mr','kn']);assert.deepEqual(of('22144'),['kn','mr']);assert.deepEqual(of('56711'),['ta','en']);assert.deepEqual(of('26401'),['hi','en']);assert.deepEqual(of('18047'),['kn','mr']);assert.deepEqual(of('26659'),['kn','ml']);assert.deepEqual(of('26660'),['ml','kn']);
 for(const t of all){const [a,b]=spokenOn(t);assert.notEqual(a,b);assert.ok(new Set(announcement(t,t.halts.at(-1)!,'reached',true).map(x=>x.lang)).size===2);}
});
test('every announcement has its voice, in its own script, and none is left over',()=>{
 const need=allAnnouncements(all),script={mr:/^[\u0900-\u097f\s.,]+$/,hi:/^[\u0900-\u097f\s.,]+$/,kn:/^[\u0c80-\u0cff\s.,]+$/,ta:/^[\u0b80-\u0bff\s.,]+$/,ml:/^[\u0d00-\u0d7f\u200c\u200d\s.,]+$/,pa:/^[\u0a00-\u0a7f\s.,]+$/,en:/^[A-Za-z\s.,]+$/};let bytes=0;
 for(const a of need){assert.match(a.text,script[a.lang],a.text);const f=`public/voices/${a.file}`;assert.ok(existsSync(f),f);const n=statSync(f).size;assert.ok(n>4000&&n<60000,`${f} ${n}`);bytes+=n;}
 const have=readdirSync('public/voices').flatMap(l=>readdirSync(`public/voices/${l}`).map(f=>`${l}/${f}`));assert.deepEqual(have.sort(),need.map(a=>a.file).sort());assert.ok(bytes<16e6);
 assert.match(readFileSync('public/sounds/credits.html','utf8'),/computer voices[\s\S]*Indic-TTS/);
});
test('announcements come only when the train sets off and when it has reached a station',()=>{
 const heard:string[]=[];let last='';for(let t=START;t<=END;t+=5){const n=notice(statusAt(t),t);if(n&&n.key!==last)heard.push(n.key);last=n?.key??'';
  if(n)assert.ok(stops.some(s=>s.arrive!==null&&t>=s.arrive&&t<=s.arrive+WITHIN||s.depart!==null&&t>=s.depart&&t<=s.depart+WITHIN),`${n.key} at ${t}`);}
 assert.deepEqual(heard,stops.flatMap((s,i)=>[...(i?['at '+s.name]:[]),...(stops[i+1]?['to '+stops[i+1].name]:[])]));
 for(const s of stops.slice(1)){assert.ok(filesFor(s.name,'leaving').length===2);assert.equal(filesFor(s.name,'reached').length,s===stops.at(-1)?4:2);}
 assert.equal(notice(statusAt(START-5),START-5),null);assert.ok(spokenBetween(START,END).length>spokenBetween(START,START+600).length);assert.deepEqual(spokenBetween(START+1000,START+1100),[]);
});
