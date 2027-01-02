import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {unpackSheet,streaks,FRAMES,SIZE,ACROSS} from '../src/engine/world/torrent';
test('the sheet of water footage is cut into its frames in order',()=>{
 const row=SIZE*ACROSS,rgba=new Uint8ClampedArray(row*row*4);
 for(let y=0;y<row;y++)for(let x=0;x<row;x++)rgba[(y*row+x)*4]=Math.floor(y/SIZE)*ACROSS+Math.floor(x/SIZE);
 const d=unpackSheet(rgba);assert.equal(d.length,SIZE*SIZE*FRAMES*2);
 for(let k=0;k<FRAMES*2;k++)for(const at of [0,SIZE-1,SIZE*SIZE-1])assert.equal(d[k*SIZE*SIZE+at],k);
});
test('the footage is small, square and there, and the stand-in streaks close up',()=>{
 const b=fs.readFileSync('public/world/water.webp');assert.equal(b.toString('latin1',8,12),'WEBP');assert.ok(b.length<1.5e6);
 assert.equal(b.toString('latin1',12,16),'VP8 ');assert.equal(b.readUInt16LE(26)&0x3fff,SIZE*ACROSS);assert.equal(b.readUInt16LE(28)&0x3fff,SIZE*ACROSS);
 const W=64,H=128,s=streaks(W,H);let seam=0,inner=0;for(let j=0;j<H;j++){seam+=Math.abs(s[j*W]-s[j*W+W-1]);inner+=Math.abs(s[j*W+32]-s[j*W+31]);}assert.ok(seam<inner*3+H*8);
});
