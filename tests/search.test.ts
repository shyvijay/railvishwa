import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL,findTrains,linkTo} from '../src/engine/railway/search';
import {DECCAN,TRAINS} from '../src/engine/railway/trains';
import {turned,type LineFile} from '../src/engine/railway/choice';
const ids=(q:string)=>findTrains(q).map(f=>f.t.id);
test('every train has one that runs the other way',()=>{
 const all=[DECCAN,...TRAINS];assert.equal(new Set(all.map(t=>t.id)).size,all.length);assert.equal(ALL.length,all.length);assert.equal(new Set(ALL).size,all.length);
 for(const t of all){const o=all.find(x=>x.id===t.pair)!;assert.ok(o,t.id);assert.equal(o.pair,t.id);assert.equal(o.from,t.to);assert.equal(o.to,t.from);assert.notEqual(!!o.up,!!t.up);}
 for(let i=0;i<ALL.length;i+=2)assert.equal(ALL[i].pair,ALL[i+1].id);
});
test('trains are found by number, name, station and older names, in English and Marathi',()=>{
 assert.equal(findTrains('').length,ALL.length);assert.deepEqual(ids('12123'),['12123']);assert.deepEqual(ids('1213').sort(),['12135','12136']);
 assert.deepEqual(ids('deccan').sort(),['12123','12124']);assert.deepEqual(ids('कोयना').sort(),['11029','11030']);
 for(const q of ['ballarshah','Balharshah','बल्लारशाह'])assert.deepEqual(ids(q).sort(),['11001','11002'],q);
 for(const q of ['jalna','aurangabad','संभाजीनगर'])assert.deepEqual(ids(q).sort(),['11001','11002','20705','20706'],q);
 assert.deepEqual(ids('kolhapur up').sort(),['11030','17412']);assert.equal(findTrains('igatpuri')[0].via,'Igatpuri');assert.deepEqual(ids('zzz'),[]);
 for(const q of ['chenab','Chinab bridge','srinagar','श्रीनगर'])assert.deepEqual(ids(q).sort(),['26401','26402'],q);for(const q of ['rameshwaram','pamban','रामेश्वरम'])assert.deepEqual(ids(q).sort(),['56711','56712'],q);
 for(const q of ['dudhsagar','goa','Vasco','दूधसागर'])assert.deepEqual(ids(q).sort(),['18047','18048'],q);for(const q of ['20631','trivandrum','Mangalore','calicut','kochi'])assert.deepEqual(ids(q).sort(),['26659','26660'],q);
 assert.ok(ALL.every(t=>t.away===/^(264|567|180|266)/.test(t.id)));assert.ok(!ids('up').includes('26402'));
 assert.equal(linkTo('12124'),'/');assert.equal(linkTo('12123'),'/?train=12123');
});
test('a line turned round twice is the same line',()=>{
 const f={name:'x',length:250,points:[5,7,100,0,0,100,50,0],stations:[[0,'A'],[200,'B'],[250,'C']],tunnels:[[20,60]],bridges:[[100,140,8,1]],profile:[10,20,30,35],grids:[]} as unknown as LineFile;
 const once=turned(f);assert.deepEqual(once.stations.map(s=>[s[0],s[1]]),[[0,'C'],[50,'B'],[250,'A']]);assert.deepEqual(once.points.slice(0,4),[155,107,-50,-0]);assert.equal(once.profile[0],32.5);
 const back=turned(once);assert.deepEqual(back.points.map(v=>v+0),f.points);assert.deepEqual(back.tunnels,f.tunnels);assert.deepEqual(back.bridges,f.bridges);
});
