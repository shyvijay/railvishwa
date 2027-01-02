import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {readModel} from '../src/engine/train/model';
test('the surface sheets are there, small and of the size the shader counts on',()=>{
 let total=0;for(const v of ['loco','coach'])for(const s of ['relief','wear']){const b=fs.readFileSync(`public/models/skins/${v}-${s}.webp`);total+=b.length;
  assert.equal(b.toString('latin1',12,16),'VP8 ');assert.equal(b.readUInt16LE(26)&0x3fff,4096);assert.equal(b.readUInt16LE(28)&0x3fff,2048);}
 assert.ok(total<1.2e6,`${total} bytes`);
});
test('the painted bodies lie within their sheets',()=>{
 const z=gunzipSync(fs.readFileSync('public/models/train.glb.gz')),parts=readModel(z.buffer.slice(z.byteOffset,z.byteOffset+z.length) as ArrayBuffer);
 for(const [v,long] of [['loco',20.5],['coach',23.6]] as const)for(const p of parts.filter(p=>p.vehicle===v&&/^(livery|sand|grey|louvre)$/.test(p.material)))for(let i=0;i<p.positions.length;i+=3){assert.ok(Math.abs(p.positions[i])<1.76);assert.ok(p.positions[i+1]>.74&&p.positions[i+1]<4.27);assert.ok(Math.abs(p.positions[i+2])<long/2+.02,`${v} ${p.material} ${p.positions[i+2]}`);}
});
