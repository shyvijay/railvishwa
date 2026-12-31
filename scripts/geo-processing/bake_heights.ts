// Packs the Bhor Ghat relief for the browser: npx tsx film/bake.ts ghats && npx tsx scripts/geo-processing/bake_heights.ts
// Source: SRTM samples near the line; hills beyond them are generated (see film/ghats.ts).
// Output: 1024 x 1024 heights, 24 m apart, decimetres, row-delta Int16, gzip.
import fs from 'node:fs';import {gzipSync} from 'node:zlib';
const raw=fs.readFileSync(new URL('../../film/baked/ghats_h.bin',import.meta.url)),h=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4),N=1024,out=new Int16Array(N*N);
for(let j=0;j<N;j++){let last=0;for(let i=0;i<N;i++){const a=j*2*2048+i*2,v=Math.round((h[a]+h[a+1]+h[a+2048]+h[a+2049])*2.5);out[j*N+i]=v-last;last=v;}}
const z=gzipSync(Buffer.from(out.buffer),{level:9});fs.writeFileSync(new URL('../../public/world/ghats.bin',import.meta.url),z);console.log(z.length,'bytes');
