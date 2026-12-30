// World data: domain-warped terrain, droplet erosion, river + flow map. Pure JS (runs in node and browser).
export const N = globalThis.WORLD_N || 2048, SIZE = 24576, CELL = SIZE / N, HALF = SIZE / 2;
export const TRACK_Y = 24;                    // formation level; rail head is a little above
export const VIL = { x0: 1270, z0: -52, nx: 17, nz: 12, c: 13 }; // village grid (z decreases northwards)
export const RIVER_W = 46;                    // half width
export const FLOW = { x0: -3072, len: 6144, w: 2048, h: 128 };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const trackZ = x => 70 * Math.sin(x / 1300) - 70 * Math.sin(0) ;
export const riverZ = x => 235 * Math.tanh(x / 230) + 55 * Math.sin(x / 640);
const slope = (f, x) => (f(x + 1) - f(x - 1)) / 2;
export const riverD = (x, z) => (z - riverZ(x)) / Math.hypot(1, slope(riverZ, x));   // signed distance (approx.)

// --- gradient noise -------------------------------------------------------
const P = new Uint8Array(512), GX = new Float64Array(256), GY = new Float64Array(256);
{ const r = rng(41); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return 1.5 * mix(mix(n0, n1, u), mix(n2, n3, u), v);
}
export function fbm(x, y, o) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); const t = x * 1.62 + y * 1.18; y = y * 1.62 - x * 1.18 + 3.1; x = t + 1.7; a *= .5; } return s; }
// --- domain warping: f(p + a fbm(p + b fbm(p))) ---------------------------
function warp(x, z) {
  const u = x / 7000, v = z / 7000;
  const qx = fbm(u, v, 3), qy = fbm(u + 5.2, v + 1.3, 3);
  return [fbm(u + 1.6 * qx + 1.7, v + 1.6 * qy + 9.2, 4), fbm(u + 1.6 * qx + 8.3, v + 1.6 * qy + 2.8, 4)];
}
// Uplift is a domain-warped field; rivers then carve it (stream-power law, implicit O(n) solver)
export const M = 256, MC = SIZE / M;
export function streamPower(h, U, fixed, talus, steps, top) {
  const n = M * M, rec = new Int32Array(n), dist = new Float32Array(n), A = new Float32Array(n), order = new Int32Array(n), start = new Int32Array(n + 1), kids = new Int32Array(n), stack = new Int32Array(n), r = rng(6);
  const nb = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (a || b) nb.push([b * M + a, Math.hypot(a, b) * MC]);
  for (let step = 0; step < steps; step++) {
    start.fill(0);
    for (let k = 0; k < n; k++) {
      rec[k] = k; dist[k] = MC; if (fixed[k]) continue; let best = 0;
      for (const [o, l] of nb) { const s = (h[k] - h[k + o]) / l * (.86 + .28 * r()); if (s > best) { best = s; rec[k] = k + o; dist[k] = l; } }
      if (rec[k] !== k) start[rec[k] + 1]++;
    }
    for (let k = 0; k < n; k++) start[k + 1] += start[k];
    const pos = start.slice(0, n); for (let k = 0; k < n; k++) if (rec[k] !== k) kids[pos[rec[k]]++] = k;
    let m = 0; for (let k = 0; k < n; k++) if (rec[k] === k) { let t = 0; stack[t++] = k; while (t) { const q = stack[--t]; order[m++] = q; for (let c = start[q]; c < start[q + 1]; c++) stack[t++] = kids[c]; } }
    A.fill(1); for (let q = n - 1; q >= 0; q--) { const k = order[q]; if (rec[k] !== k) A[rec[k]] += A[k]; }
    const dt = 60;
    for (let q = 0; q < n; q++) { const k = order[q], c = rec[k]; if (fixed[k]) continue; const H = h[k] + U[k] * dt * .5; if (c === k) { let lo = 1e9; for (const [o] of nb) lo = Math.min(lo, h[k + o]); h[k] = Math.max(H, lo + .5); if (top) h[k] = Math.min(Math.max(h[k], lo + .5), Math.max(top[k], lo + .5)); continue; }
      const F = .5 * dt * Math.pow(A[k], .45) / dist[k]; h[k] = Math.min((H + F * h[c]) / (1 + F), h[c] + talus * dist[k]); if (top && h[k] > top[k]) h[k] = top[k]; }
  }
  return h;
}
function fluvial() {
  const n = M * M, h = new Float64Array(n), U = new Float32Array(n), fixed = new Uint8Array(n);
  const p = globalThis.WP || [6, 1.1], r = rng(5);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = (i + .5) * MC - HALF, z = (j + .5) * MC - HALF, k = j * M + i, w = warp(x, z);
    const f = fbm((x + 2600 * w[0]) / 3300 + 4, (z + 2600 * w[1]) / 3300 + 8, 4);
    const d = Math.abs(z) + 520 * fbm(x / 1100 + (z < 0 ? 0 : 40), z / 1900, 3);
    let e = smooth(250, 3000, d); const west = smooth(-6800, -9500, x + 900 * w[0]);
    e = Math.max(e * (z > 0 ? .8 : 1), west * .8) * mix(1, .45, smooth(5000, 11500, x));
    U[k] = p[0] * (.35 + .65 * e) * clamp(1 + 1.5 * f, .3, 1.9);
    fixed[k] = (d < 330 && x > -7600) || i < 1 || j < 1 || i > M - 2 || j > M - 2 ? 1 : 0;
    h[k] = fixed[k] ? 11 : 11 + 60 * e + r() * 30 + 100 * Math.max(0, f + .3);
  }
  return streamPower(h, U, fixed, p[1], 110);
}
const bw = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
export function spline(h, n, u, v) { const i = Math.floor(u), j = Math.floor(v), a = bw(u - i), b = bw(v - j); let s = 0; for (let m = 0; m < 4; m++) { const J = clamp(j + m - 1, 0, n - 1) * n; for (let q = 0; q < 4; q++) s += a[q] * b[m] * h[J + clamp(i + q - 1, 0, n - 1)]; } return s; }
function detail(F, x, z) {                    // upsample through a small warp (hides the D8 grid), add ridged detail with altitude
  const far = 620 * smooth(500, 2600, Math.abs(z)); const X = x, Z = z; x += far * fbm(X / 2600 + 2, Z / 2600, 3); z += far * fbm(X / 2600 + 9, Z / 2600 + 4, 3);   // large warp bends the solver's straight valleys
  const wx = x + 150 * fbm(x / 620, z / 620, 3), wz = z + 150 * fbm(x / 620 + 7, z / 620 + 3, 3);
  const H = spline(F, M, (wx + HALF) / MC - .5, (wz + HALF) / MC - .5), k = smooth(20, 700, H);
  let s = 0, a = 1, u = wx / 330, v = wz / 330; for (let o = 0; o < 4; o++) { s += a * (.5 - Math.abs(noise(u, v))); a *= .5; const t = u * 1.62 + v * 1.18; v = v * 1.62 - u * 1.18; u = t; }
  return H + s * 95 * k + 5 * fbm(x / 260, z / 260, 4);
}

export function erode(h, drops) {                    // hydraulic droplet erosion
  const r = rng(7), inertia = .06;
  for (let k = 0; k < drops; k++) {
    let x = 2 + r() * (N - 5), y = 2 + r() * (N - 5), dx = 0, dy = 0, sp = 1, water = 1, sed = 0;
    for (let i = 0; i < 48; i++) {
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, q = yi * N + xi;
      const a = h[q], b = h[q + 1], c = h[q + N], d = h[q + N + 1];
      const gx = (b - a) * (1 - fy) + (d - c) * fy, gy = (c - a) * (1 - fx) + (d - b) * fx;
      const H = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
      dx = dx * inertia - gx * (1 - inertia); dy = dy * inertia - gy * (1 - inertia);
      const l = Math.hypot(dx, dy); if (l < 1e-6) break; dx /= l; dy /= l;
      const nx = x + dx, ny = y + dy; if (nx < 2 || ny < 2 || nx > N - 4 || ny > N - 4) break;
      const nxi = nx | 0, nyi = ny | 0, f2 = nx - nxi, g2 = ny - nyi, q2 = nyi * N + nxi;
      const H2 = h[q2] * (1 - f2) * (1 - g2) + h[q2 + 1] * f2 * (1 - g2) + h[q2 + N] * (1 - f2) * g2 + h[q2 + N + 1] * f2 * g2;
      const dh = H2 - H, cap = Math.max(-dh, .15) * sp * water * .55;
      let am;
      if (dh > 0 || sed > cap) am = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .25; else am = -Math.min((cap - sed) * .28, -dh * .6);
      sed -= am;
      if (am > 0) { h[q] += am * (1 - fx) * (1 - fy); h[q + 1] += am * fx * (1 - fy); h[q + N] += am * (1 - fx) * fy; h[q + N + 1] += am * fx * fy; }
      else { const e = am * .2; h[q] += e; h[q + 1] += e; h[q + N] += e; h[q + N + 1] += e; h[q - 1] += e * .25; h[q - N] += e * .25; h[q + 2] += e * .25; h[q + 2 * N] += e * .25; }
      sp = Math.sqrt(Math.max(0, sp * sp * .9 - dh * .12)); sp = Math.min(sp, 4); water *= .975; x = nx; y = ny;
    }
  }
}

export const villageY = (x, z) => 23.4 + Math.max(0, -z - 45) * .11;
function carve(h) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) * CELL - HALF, z = (j + .5) * CELL - HALF; if (Math.abs(z) > 900) continue;
    const H0 = h[j * N + i], keep = smooth(-7600, -6500, x); if (keep <= 0) continue; let H = H0; const rd = Math.abs(riverD(x, z)), td = Math.abs(z - trackZ(x));
    const vx = Math.max(VIL.x0 - x, x - VIL.x0 - VIL.nx * VIL.c, 0), vz = Math.max(z - VIL.z0 - 20, VIL.z0 - VIL.nz * VIL.c - z, 0);
    H = mix(villageY(x, z), H, smooth(12, 190, Math.hypot(vx, vz)));
    const nearRiver = smooth(80, 190, rd);
    H = mix(H, mix(H, Math.min(H, 22.4) * .35 + 22.4 * .65, nearRiver), 1 - smooth(20, 170, td));
    H = mix(H, Math.min(H, 22.4), 1 - smooth(22, 70, td));
    const bank = 7 + 5 * fbm(x / 90, z / 90, 3);
    H = mix(Math.min(H, bank), H, smooth(70, 230, rd));
    H = mix(-4.5, H, smooth(RIVER_W - 14, RIVER_W + 26, rd + 12 * fbm(x / 70, z / 70, 3)));
    h[j * N + i] = mix(H0, H, keep);
  }
}

export function skyVis(h) {                          // sky-view factor + curvature, 1024^2
  const M = N >> 1, out = new Float32Array(M * M * 2), dirs = 12;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = i * 2 + .5, y = j * 2 + .5, h0 = h[(j * 2) * N + i * 2]; let s = 0;
    for (let d = 0; d < dirs; d++) {
      const a = d / dirs * 6.2832 + .2, cx = Math.cos(a), cy = Math.sin(a); let m = 0;
      for (let t = 2; t < 240; t *= 1.45) { const X = (x + cx * t) | 0, Y = (y + cy * t) | 0; if (X < 0 || Y < 0 || X >= N || Y >= N) break; const k = (h[Y * N + X] - h0) / (t * CELL); if (k > m) m = k; }
      s += 1 / (1 + m * m);                   // cos^2 of horizon angle
    }
    const g = (a, b, r) => h[clamp(b * 2 + r[1], 0, N - 1) * N + clamp(a * 2 + r[0], 0, N - 1)];
    const cv = (g(i, j, [5, 0]) + g(i, j, [-5, 0]) + g(i, j, [0, 5]) + g(i, j, [0, -5])) / 4 - h0;
    out[(j * M + i) * 2] = s / dirs; out[(j * M + i) * 2 + 1] = clamp(.5 + cv / 90);
  }
  return out;
}

// boulders in the river deflect the current
export function riverRocks() {
  const r = rng(99), out = [];
  for (let x = -900; x < 1500; x += 13 + r() * 30) {
    const side = r() < .5 ? -1 : 1, d = side * RIVER_W * (r() < .35 ? r() * .6 : .72 + r() * .45), l = Math.hypot(1, slope(riverZ, x));
    out.push({ x: x - slope(riverZ, x) / l * d, z: riverZ(x) + d / l, u: x, d, r: 1 + r() * r() * 4.2, a: r() * 6.28, k: r() });
  }
  return out;
}
// Flow map in river space (u along the channel, v across): parabolic profile + curl noise + flow round boulders
export function flowMap() {
  const { x0, len, w, h } = FLOW, o = new Float32Array(w * h * 4), rocks = riverRocks();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = x0 + (i + .5) / w * len, d = ((j + .5) / h * 2 - 1) * 72, k = clamp(1 - (d / 60) ** 2);
    const e = .5, psi = (a, b) => fbm(a / 46, b / 30, 3) * 9;
    let fu = .35 + 1.5 * k + (psi(u, d + e) - psi(u, d - e)) / (2 * e), fv = -(psi(u + e, d) - psi(u - e, d)) / (2 * e), foam = 0;
    for (const q of rocks) {
      const dx = u - q.u, dy = d - q.d; if (Math.abs(dx) > 45 || Math.abs(dy) > 25) continue;
      const R = q.r * 1.25, r2 = dx * dx + dy * dy + .01, s = R * R / Math.max(r2, R * R) / Math.max(r2, R * R);
      fu -= 1.6 * s * (dx * dx - dy * dy); fv -= 1.6 * s * 2 * dx * dy;
      foam = Math.max(foam, Math.exp(-Math.abs(Math.sqrt(r2) - R) * .9) * .8, dx > 0 ? Math.exp(-dx / (6 * q.r)) * Math.exp(-dy * dy / (R * R * .8)) : 0);
    }
    const p = (j * w + i) * 4; o[p] = fu; o[p + 1] = fv; o[p + 2] = foam; o[p + 3] = k;
  }
  return o;
}

export function generate(log = (_ = "") => {}) {
  const F = fluvial(); log('fluvial');
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = detail(F, (i + .5) * CELL - HALF, (j + .5) * CELL - HALF);
  log('warped terrain'); erode(h, N * N * .27 | 0); log('eroded'); carve(h); const sky = skyVis(h); log('sky visibility');
  return { h, sky, flow: flowMap() };
}

// cubic B-spline lookup, identical to the GLSL one
export function sampler(h) {
  return (x, z) => spline(h, N, (x + HALF) / CELL - .5, (z + HALF) / CELL - .5);
}
