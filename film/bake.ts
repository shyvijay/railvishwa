// Offline: writes both worlds and the repo's own train model as raw geometry for the film renderer.
import fs from 'node:fs';
import { NullEngine, Scene, Mesh, StandardMaterial, VertexBuffer } from '@babylonjs/core';
import { createTrain } from '../src/engine/train/coach';
import { generate, trackZ, TRACK_Y } from './alpine.js';
import { ghats, village, VKM, KM0 } from './ghats';
import { metersAtKm } from '../src/engine/railway/geography';
const what = process.argv[2], out = new URL('./baked/', import.meta.url), put = (n: string, a: Float32Array) => fs.writeFileSync(new URL(n, out), Buffer.from(a.buffer, a.byteOffset, a.byteLength));
fs.mkdirSync(out, { recursive: true }); console.time(what);
const log = (m = '') => console.timeLog(what, m);
if (what === 'ghats') { const w = ghats(log); put('ghats_h.bin', w.h); put('ghats_sky.bin', w.sky); put('ghats_track.bin', new Float32Array(w.track.flat())); fs.writeFileSync(new URL('village.json', out), JSON.stringify({ ...village(w.track), m: Math.round((metersAtKm(VKM) - metersAtKm(KM0)) / 5) * 5 })); }
if (what === 'alpine') { const w = generate(log); put('alpine_h.bin', w.h); put('alpine_sky.bin', w.sky); put('flow.bin', w.flow); const t = []; for (let x = -6000; x < 6000; x += 5) t.push(x, TRACK_Y + .95, trackZ(x)); put('alpine_track.bin', new Float32Array(t)); }
if (what === 'train') {
  const scene = new Scene(new NullEngine()), train = createTrain(scene), groups: Record<string, number[]> = {}, names: Record<string, string[]> = {};
  for (const g of train.root.getChildTransformNodes(true)) {
    if (groups[g.name]) continue; const o: number[] = groups[g.name] = []; names[g.name] = []; g.position.set(0, 0, 0); g.computeWorldMatrix(true);
    for (const m of g.getChildMeshes(false)) { if (!(m instanceof Mesh) || !m.getTotalVertices()) continue; m.computeWorldMatrix(true); const w = m.getWorldMatrix(), p = m.getVerticesData(VertexBuffer.PositionKind)!, idx = m.getIndices()!, mt = m.material as StandardMaterial, c = mt?.diffuseColor ?? { r: .5, g: .5, b: .5 };
      if (!mt) continue; names[g.name].push(mt.name); const kind = /glazing|door window|reflective/.test(mt.name) ? 1 : /headlight/.test(mt.name) ? 3 : /window glass/.test(mt.name) ? 5 : /steel|roof|slat|axle|bezel/.test(mt.name) ? 2 : /hull|livery/.test(mt.name) ? 4 : 6; const e = w.m;
      const P = (i: number) => { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; return [x * e[2] + y * e[6] + z * e[10] + e[14], x * e[1] + y * e[5] + z * e[9] + e[13], x * e[0] + y * e[4] + z * e[8] + e[12]]; };   // (z,y,x): forward = +x, right-handed
      for (let t = 0; t < idx.length; t += 3) { const a = P(idx[t]), b = P(idx[t + 1]), d = P(idx[t + 2]), u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(q => q / l);
        for (const q of [a, b, d]) o.push(...q, ...n, c.r ** 2.2, c.g ** 2.2, c.b ** 2.2, kind); } }
  }
  const idx: Record<string, [number, number]> = {}, all: number[] = []; for (const k in groups) { idx[k] = [all.length / 10, groups[k].length / 10]; for (const v of groups[k]) all.push(v); }
  put('train.bin', new Float32Array(all)); fs.writeFileSync(new URL('train.json', out), JSON.stringify(idx)); console.log(idx, names);
}
console.timeEnd(what); process.exit(0);
