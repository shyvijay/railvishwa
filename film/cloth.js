// Position-based Verlet cloth with aerodynamic drag + lift from a gusting wind.
import { fbm } from './alpine.js';
export class Cloth {
  constructor(nx, ny, dx, dy, place, { gaps = 0, pin }) {
    Object.assign(this, { nx, ny, n: nx * ny }); const n = this.n; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.w = new Float32Array(n); this.c = []; this.t = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, v = place(i, j); this.p.set(v, k * 3); this.q.set(v, k * 3); this.w[k] = pin(i, j) ? 0 : 1; }
    const add = (a, b, s) => { const l = Math.hypot(...[0, 1, 2].map(c => this.p[a * 3 + c] - this.p[b * 3 + c])); this.c.push([a, b, l, s]); };
    const cut = i => gaps && i % gaps === gaps - 1;                       // separate pennants on one rope
    this.cell = (i, j) => !cut(i);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i + 1 < nx && (j === 0 || !cut(i))) add(k, k + 1, 1); if (j + 1 < ny) add(k, k + nx, 1);
      if (i + 1 < nx && j + 1 < ny && !cut(i)) { add(k, k + nx + 1, .5); add(k + 1, k + nx, .5); }
      if (i + 2 < nx && (j === 0 && !gaps || !cut(i) && !cut(i + 1))) add(k, k + 2, .12); if (j + 2 < ny) add(k, k + 2 * nx, .12);
    }
    this.a = dx * dy; this.pins = this.p.slice();
  }
  step(dt, wind, iters = 14, rho = .9) {
    const { p, q, w, nx, ny, n } = this; this.t += dt; const f = new Float32Array(n * 3);
    for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
      if (!this.cell(i, j)) continue; const a = (j * nx + i) * 3, b = a + 3, c = a + nx * 3, d = c + 3;
      const ux = p[d] - p[a], uy = p[d + 1] - p[a + 1], uz = p[d + 2] - p[a + 2], vx = p[c] - p[b], vy = p[c + 1] - p[b + 1], vz = p[c + 2] - p[b + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const V = wind(p[a], p[a + 1], p[a + 2], this.t), rx = V[0] - (p[a] - q[a]) / dt, ry = V[1] - (p[a + 1] - q[a + 1]) / dt, rz = V[2] - (p[a + 2] - q[a + 2]) / dt, s = (rx * x + ry * y + rz * z) * rho * Math.min(9, Math.hypot(rx, ry, rz));
      for (const e of [a, b, c, d]) { f[e] += x * s + rx * .05; f[e + 1] += y * s + ry * .05; f[e + 2] += z * s + rz * .05; }
    }
    for (let k = 0; k < n; k++) if (w[k]) for (let c = 0; c < 3; c++) { const e = k * 3 + c, v = (p[e] - q[e]) * .992; q[e] = p[e]; p[e] += v + (f[e] + (c === 1 ? -9.8 : 0)) * dt * dt; }
    for (let it = 0; it < iters; it++) for (const [a, b, l, s] of this.c) {
      const A = a * 3, B = b * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], L = Math.hypot(x, y, z) || 1e-6, W = w[a] + w[b]; if (!W) continue;
      const g = (L - l) / L * s / W; p[A] += x * g * w[a]; p[A + 1] += y * g * w[a]; p[A + 2] += z * g * w[a]; p[B] -= x * g * w[b]; p[B + 1] -= y * g * w[b]; p[B + 2] -= z * g * w[b];
    }
  }
}
export const gust = (t, x, y, z) => { const g = 1 + 1.1 * fbm(t * .5, 3.3, 3); return [g + .9 * fbm(x * .5 - t * 2.6, y * .6 + z * .3, 3), .7 * fbm(x * .5 - t * 2.2 + 20, y * .7, 3), 1.3 * fbm(x * .45 - t * 2.4 + 50, y * .5, 3)]; };
