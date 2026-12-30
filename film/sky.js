// Atmospheric scattering: Rayleigh + Mie + ozone in a spherical shell, sun allowed below the horizon (blue hour).
import { clamp } from './alpine.js';
const RG = 6360, RT = 6460, BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 4.2e-3, BO = [.65e-3, 1.881e-3, .085e-3]; // per km
export const W = 96, H = 128;
const TW = 128, TH = 48, trans = new Float32Array(TW * TH * 3);
const hit = (r, mu, R) => { const b = r * mu, d = b * b - r * r + R * R; return d < 0 ? -1 : -b + Math.sqrt(d); };
const dens = h => [Math.exp(-h / 8), Math.exp(-h / 1.2), Math.max(0, 1 - Math.abs(h - 25) / 15)];
for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {            // transmittance to the sun(h, mu)
  const h = (j / (TH - 1)) ** 2 * 100, r = RG + h + .01, mu = -.3 + 1.3 * (i / (TW - 1)) ** 2; let od = [0, 0, 0];
  const L = hit(r, mu, RT), n = 64; let occ = 1; { const b = r * mu, m = r * r - b * b; if (mu < 0) { const rm = Math.sqrt(m); occ = clamp((rm - RG + 6) / 12); } }
  for (let k = 0; k < n; k++) { const t0 = L * (k / n) ** 1.6, t1 = L * ((k + 1) / n) ** 1.6, t = (t0 + t1) / 2, hh = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG), d = dens(hh); for (let c = 0; c < 3; c++) od[c] += d[c] * (t1 - t0); }
  for (let c = 0; c < 3; c++) trans[(j * TW + i) * 3 + c] = occ * Math.exp(-(BR[c] * od[0] + BM * 1.1 * od[1] + BO[c] * od[2]));
}
function T(h, mu, o) {
  const u = Math.sqrt(clamp((mu + .3) / 1.3)) * (TW - 1), v = Math.sqrt(clamp(h / 100)) * (TH - 1), i = Math.min(TW - 2, u | 0), j = Math.min(TH - 2, v | 0), a = u - i, b = v - j;
  for (let c = 0; c < 3; c++) { const g = (x, y) => trans[(y * TW + x) * 3 + c]; o[c] = (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }
}
export const sunTransmittance = (hkm, elev) => { const o = [0, 0, 0]; T(hkm, Math.sin(elev), o); return o; };

// LUT over (azimuth from sun 0..pi, signed-sqrt elevation). Returns {data RGBA float, cube: 6 irradiances}
export function skyLUT(elev, hkm = 2.4) {
  const data = new Float32Array(W * H * 4), r0 = RG + hkm, sx = Math.cos(elev), sy = Math.sin(elev), tr = [0, 0, 0], cube = Array.from({ length: 6 }, () => [0, 0, 0]);
  for (let j = 0; j < H; j++) {
    const v = (j + .5) / H * 2 - 1, el = Math.sign(v) * v * v * Math.PI / 2, e = Math.max(el, .004), dy = Math.sin(e), ce = Math.cos(e);
    for (let i = 0; i < W; i++) {
      const az = (i + .5) / W * Math.PI, dx = ce * Math.cos(az), nu = clamp(dx * sx + dy * sy, -1, 1);
      const pr = .0597 * (1 + nu * nu), g = .8, pm = .1194 * (1 - g * g) * (1 + nu * nu) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * nu, 1.5));
      const L = hit(r0, dy, RT), n = 28, od = [0, 0, 0], c3 = [0, 0, 0];
      for (let k = 0; k < n; k++) {
        const t0 = L * (k / n) ** 1.8, t1 = L * ((k + 1) / n) ** 1.8, t = (t0 + t1) / 2, ds = t1 - t0;
        const px = dx * t, py = r0 + dy * t, r = Math.sqrt(r0 * r0 + t * t + 2 * r0 * dy * t), h = Math.max(0, r - RG), d = dens(h);
        T(h, (px * sx + py * sy) / r, tr); const ms = [0, 0, 0]; T(h, Math.max(.02, sy + .12), ms);
        const lit = Math.exp(Math.min(0, elev + .02) * 38);                 // cheap 2nd-order fill, dies as the sun sinks
        for (let c = 0; c < 3; c++) {
          const o0 = BR[c] * (od[0] + d[0] * ds / 2) + BM * 1.1 * (od[1] + d[1] * ds / 2) + BO[c] * (od[2] + d[2] * ds / 2);
          c3[c] += Math.exp(-o0) * ds * ((BR[c] * d[0] * pr + BM * d[1] * pm) * tr[c] + (BR[c] * d[0] + BM * d[1]) * .0796 * .35 * ms[c] * lit);
        }
        for (let c = 0; c < 3; c++) od[c] += d[c] * ds;
      }
      const p = (j * W + i) * 4; for (let c = 0; c < 3; c++) data[p + c] = c3[c]; data[p + 3] = 1;
      const de = Math.abs(v) * Math.PI * 2 / H, dw = de * Math.cos(el) * Math.PI / W, D = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
      const alb = el < 0 ? .5 : .12 + .88 * clamp((el - .02) / .26);  // valley walls hide the brightest strip of horizon                                       // snow-covered ground bounce
      for (let a = 0; a < 3; a++) for (const s of [0, 1]) for (const m of [1, -1]) { const q = a === 2 ? D[a] * m : D[a], w = Math.max(0, s ? -q : q); for (let c = 0; c < 3; c++) cube[a * 2 + s][c] += c3[c] * alb * w * dw; }
    }
  }
  return { data, cube };                                                  // cube order: +sun -sun up down +side -side
}
