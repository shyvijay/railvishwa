// Wave function collapse on a grid of village tiles. Edges are N,E,S,W sockets.
//  s snow   p path   r roadside   d front door   h shared house wall
import { rng } from './alpine.js';
const OK = new Set(['ss', 'pp', 'dr', 'rd', 'hh', 'sr', 'rs']);
const BASE = [
  ['snow', 'ssss', .8, 1], ['trees', 'ssss', 1.6, 1],
  ['straight', 'prpr', 1.3, 2], ['corner', 'pprr', .35, 4], ['tee', 'pppr', .3, 4], ['cross', 'pppp', .05, 1], ['end', 'rrpr', .22, 4],
  ['house', 'ssds', 5, 4], ['tall', 'ssds', 2.6, 4],
  ['rowL', 'shds', 3, 4], ['rowM', 'shdh', 2, 4], ['rowR', 'ssdh', 3, 4],
  ['temple', 'ssds', .2, 4],
];
export const TILES = [];
for (const [name, e, w, n] of BASE) for (let r = 0; r < n; r++) TILES.push({ name, rot: r, w: w / n, e: [0, 1, 2, 3].map(i => e[(i - r + 4) % 4]) });
const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function collapse(W, H, seed) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const r = rng(seed + attempt * 977), wave = Array.from({ length: W * H }, () => TILES.map(() => true)), left = new Int32Array(W * H).fill(TILES.length), order = [], done = new Uint8Array(W * H);
    let bad = false;
    const prune = (c, keep) => { let ch = false; TILES.forEach((t, k) => { if (wave[c][k] && !keep(t, k)) { wave[c][k] = false; left[c]--; ch = true; } }); if (!left[c]) bad = true; return ch; };
    const propagate = q => { while (q.length && !bad) { const c = q.pop(), x = c % W, y = (c / W) | 0; for (let d = 0; d < 4; d++) { const X = x + D[d][0], Y = y + D[d][1]; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const can = new Set(); TILES.forEach((t, k) => { if (wave[c][k]) can.add(t.e[d]); }); const n = Y * W + X; if (prune(n, t => { for (const a of can) if (OK.has(a + t.e[(d + 2) % 4])) return true; return false; })) q.push(n); } } };
    const all = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; all.push(c); const gate = y === H - 1 && x === (W >> 1);
      prune(c, t => gate ? t.name === 'cross' || t.name === 'straight' && t.rot === 0 : ![[y === 0, 0], [x === W - 1, 1], [y === H - 1, 2], [x === 0, 3]].some(([b, d]) => b && 'ph'.includes(t.e[d]))); }
    propagate(all);
    let next = (H - 1) * W + (W >> 1);                                     // first observation: the lane from the station
    while (!bad && order.length < W * H) {
      if (next < 0) { let best = 1e9; for (let c = 0; c < W * H; c++) if (!done[c]) { const near = Math.abs(c % W - (W >> 1)) + (H - 1 - ((c / W) | 0)); const s = left[c] + near * .05 + r() * .4; if (s < best) { best = s; next = c; } } }
      const c = next; next = -1; let tot = 0; TILES.forEach((t, k) => { if (wave[c][k]) tot += t.w; }); let a = r() * tot, pick = -1; TILES.forEach((t, k) => { if (wave[c][k] && pick < 0) { a -= t.w; if (a <= 0) pick = k; } });
      if (pick < 0) pick = wave[c].lastIndexOf(true);
      const entropy = left[c]; prune(c, (t, k) => k === pick); done[c] = 1; order.push({ x: c % W, y: (c / W) | 0, tile: TILES[pick], entropy }); propagate([c]);
    }
    if (bad) continue;
    const count = f => order.filter(o => f(o.tile.name)).length;
    if (count(n => /house|tall|row/.test(n)) < W * H * .3 || count(n => /straight|corner|tee|cross/.test(n)) < W * H * .16 || count(n => n === 'temple') !== 1) continue;
    return { order, attempt };
  }
  throw new Error('WFC failed');
}
