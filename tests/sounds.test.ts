import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
test('every recording the sound uses is there, credited, and small enough to load on a phone',()=>{
 const code=readFileSync('src/engine/sound.ts','utf8'),credits=readFileSync('public/sounds/credits.html','utf8'),files=readdirSync('public/sounds').filter(f=>f.endsWith('.mp3'));
 const used=[...code.match(/type Tape=([^;]+);/)![1].matchAll(/'([^']+)'/g)].map(m=>`${m[1]}.mp3`);
 assert.deepEqual([...used].sort(),[...files].sort());let total=0;
 for(const f of files){total+=readFileSync(`public/sounds/${f}`).length;const row=credits.split('\n').find(l=>l.includes(`<td>${f}</td>`));assert.ok(row?.includes('archive.org/details/')&&/Public domain|CC BY-SA/.test(row),f);}
 assert.ok(total<1e6,`${total} bytes`);
});
