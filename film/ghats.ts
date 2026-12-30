// Bhor Ghat as a film set: the repo's OSM track + SRTM samples near the line, domain-warped trap-basalt hills beyond.
// Film frame: x = east, y = up, z = SOUTH (right-handed), origin at (CX, CZ) of the repo's projection.
import { poseAtMeters, metersAtKm, terrainElevation } from '../src/engine/railway/geography';
import { warpDomain } from '../src/engine/cinematic/procedural';
import { N, SIZE, CELL, HALF, fbm, noise, mix, smooth, clamp, spline, streamPower, erode, skyVis } from './alpine.js';
export const CX = -3500, CZ = -11500, KM0 = 58, KM1 = 85.5;
export type P = [number, number, number];
export function track(): P[] {
  const a = metersAtKm(KM0), b = metersAtKm(KM1), n = Math.floor((b - a) / 5), raw: P[] = [];
  for (let i = 0; i <= n; i++) { const p = poseAtMeters(a + i * 5); raw.push([p.x - CX, p.y, -(p.z - CZ)]); }
  // smooth the polyline (its vertices are tens of metres apart) and the sampled grade
  const blur = (src: P[], r: number, c: number[]) => src.map((_, i) => { const o: P = [...src[i]]; for (const k of c) { let s = 0, w = 0; for (let d = -r; d <= r; d++) { const q = src[clamp(i + d, 0, src.length - 1)], g = 1 - Math.abs(d) / (r + 1); s += q[k] * g; w += g; } o[k] = s / w; } return o; });
  return blur(blur(raw, 9, [0, 2]), 90, [1]);
}
export const VKM = 61.2;
export function village(t: P[]) { const i = Math.round((metersAtKm(VKM) - metersAtKm(KM0)) / 5), a = t[i - 4], b = t[i + 4]; return { x: t[i][0], z: t[i][2], y: t[i][1] - .75, a: Math.atan2(b[2] - a[2], b[0] - a[0]) }; }
export function ghats(log = (_: string) => {}) {
  const T = track(), V = village(T), G = 256, gc = SIZE / G, dist = new Float32Array(G * G).fill(1e9), near = new Int32Array(G * G), dem = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + .5) * gc - HALF, z = (j + .5) * gc - HALF, k = j * G + i;
    for (let q = 0; q < T.length; q += 8) { const d = Math.hypot(T[q][0] - x, T[q][2] - z); if (d < dist[k]) { dist[k] = d; near[k] = q; } } }
  for (let k = 0; k < G * G; k++) { const x = (k % G + .5) * gc - HALF, z = ((k / G | 0) + .5) * gc - HALF; dem[k] = dist[k] < 900 ? terrainElevation(x + CX, CZ - z, 0).height : T[near[k]][1]; }
  let far = dem.slice();                                                    // diffuse the corridor trend outwards
  for (let it = 0; it < 160; it++) { const o = far.slice(); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i; if (dist[k] < 700) continue; const c = (a: number, b: number) => far[clamp(b, 0, G - 1) * G + clamp(a, 0, G - 1)]; o[k] = (c(i - 1, j) + c(i + 1, j) + c(i, j - 1) + c(i, j + 1)) / 4; } far = o; }
  log('dem');
  const at = (f: any, x: number, z: number) => spline(f, G, (x + HALF) / gc - .5, (z + HALF) / gc - .5);
  // a tilted lava plateau, domain-warped edges, dissected by streams: the real origin of the Ghats' flat-topped hills
  const hh = new Float64Array(G * G), U = new Float32Array(G * G), top = new Float32Array(G * G), fixed = new Uint8Array(G * G);
  for (let k = 0; k < G * G; k++) { const x = (k % G + .5) * gc - HALF, z = ((k / G | 0) + .5) * gc - HALF, [px, pz] = warpDomain(x, z), wx = px + 1500 * fbm(px / 5200, pz / 5200, 3), wz = pz + 1500 * fbm(px / 5200 + 7, pz / 5200 + 2, 3);
    const m = fbm(wx / 2400 + 3, wz / 2400, 4), away = smooth(420, 1500, dist[k]);
    const up = smooth(-800, 4600, z + 2600 * fbm(wx / 5000, wz / 5000 + 9, 3));                                 // escarpment: Konkan below, plateau above
    top[k] = mix(far[k], mix(110, 590, up) + mix(560, 330, up) * smooth(-.1, .2, m) * (.8 + .5 * fbm(x / 1800, z / 1800, 2)), away); U[k] = 5.5; hh[k] = mix(far[k], top[k] - 12 * noise(x / 700, z / 700) - 14, away);
    fixed[k] = dist[k] < 420 || k % G < 1 || k < G || k % G > G - 2 || k >= G * (G - 1) ? 1 : 0; if (fixed[k] && dist[k] > 420) hh[k] = 60; }
  streamPower(hh, U, fixed, 1.25, 70, top);
  for (let it = 0; it < 2; it++) { const o = hh.slice(); for (let j = 1; j < G - 1; j++) for (let i = 1; i < G - 1; i++) { const k = j * G + i; if (!fixed[k]) hh[k] = (4 * o[k] + 2 * (o[k - 1] + o[k + 1] + o[k - G] + o[k + G]) + o[k - G - 1] + o[k - G + 1] + o[k + G - 1] + o[k + G + 1]) / 16; } }
  log('dissected');
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) * CELL - HALF, z = (j + .5) * CELL - HALF, wx = x + 130 * fbm(x / 520, z / 520, 2), wz = z + 130 * fbm(x / 520 + 7, z / 520 + 3, 2), d = at(dist, x, z), k = smooth(150, 1100, d);
    let H = at(hh, mix(x, wx, k), mix(z, wz, k)) + 22 * smooth(50, 400, d) * fbm(wx / 210, wz / 210, 4);
    const step = 64, q = H / step + .3 * fbm(x / 900, z / 900, 2), f = q - Math.floor(q);                     // Deccan trap benches
    h[j * N + i] = Math.max(18, H + step * (smooth(.4, .95, f) - f) * .5 * smooth(250, 900, d));
  }
  log('hills'); erode(h, N * N * .12 | 0); log('eroded');
  // rail formation: same idea as groundHeight() in the engine, wide enough for this 12 m grid
  const best = new Float32Array(N * N).fill(1e9), y = new Float32Array(N * N);
  for (let q = 0; q + 1 < T.length; q++) { const p = T[q], ci = Math.round((p[0] + HALF) / CELL - .5), cj = Math.round((p[2] + HALF) / CELL - .5); for (let j = -16; j <= 16; j++) for (let i = -16; i <= 16; i++) { const I = ci + i, J = cj + j; if (I < 0 || J < 0 || I >= N || J >= N) continue; const d = Math.hypot((I + .5) * CELL - HALF - p[0], (J + .5) * CELL - HALF - p[2]), k = J * N + I; if (d < best[k]) { best[k] = d; y[k] = p[1]; } } }
  const c = Math.cos(V.a), s = Math.sin(V.a);
  for (let k = 0; k < N * N; k++) {
    const x = (k % N + .5) * CELL - HALF - V.x, z = ((k / N | 0) + .5) * CELL - HALF - V.z, u = x * c + z * s, w = -x * s + z * c;
    const e = Math.hypot(Math.max(Math.abs(u) - 118, 0), Math.max(-190 - w, w - 10, 0)); h[k] = mix(V.y, h[k], smooth(8, 170, e));
    const b = best[k]; if (b < 170) { const f = y[k] - .95; h[k] = mix(h[k], f, 1 - smooth(26, 90, b)); h[k] = Math.max(h[k], f - 1.5 - Math.max(0, b - 20) * .75); }
  }
  const sky = skyVis(h); log('sky'); return { h, sky, track: T };
}
