// The cut. m = metres along that world's track; every camera is a function of eased time.
const mix = (a, b, t) => a + (b - a) * t, v3 = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
export const FPS = 24;
export const SHOTS = [
  { id: 'ghat', world: 'ghats', dur: 6.5, sun: [-5, -4.4], key: 0.756, stars: 2, train: [0, 21], haze: 2.2e-5, c1: [150, 345, .86, .022], c2: [0, 1, 0, 0], sat: 1.12, gain: [1, 1, 1.02] , wb: [.74, .90, 1.42], tint: [1, 1, 1]},
  { id: 'village', world: 'ghats', dur: 6.8, sun: [-3.4, -2.8], key: 1.02, stars: 1, train: [0, 24], haze: 3e-5, c1: [1500, 1950, .52, .006], c2: [0, 1, 0, 0], sat: 1.1, gain: [1, 1, 1] , wb: [.74, .90, 1.42], tint: [1, 1, 1]},
  { id: 'curtain', world: 'ghats', dur: 5.4, sun: [-1.4, -.9], key: 0.75, stars: 0, train: [0, 17], haze: 2.5e-5, c1: [215, 370, .62, .012], c2: [1500, 1950, .5, .005], sat: 1.08, gain: [1, 1, 1], focus: 1.35, aper: .006 , wb: [.84, .98, 1.22], tint: [1, .8, .9]},
  { id: 'river', world: 'alpine', dur: 6.6, sun: [-3.6, -3.0], key: 0.5, stars: 1, train: [0, 26], haze: 2.5e-5, c1: [400, 520, .62, .010], c2: [0, 1, 0, 0], sat: 1.12, gain: [1, 1, 1.02], snow: 1, flakes: 1 , wb: [.74, .90, 1.42], tint: [1, 1, 1]},
  { id: 'tele', az: 9, world: 'alpine', dur: 5.4, sun: [.2, 1.5], key: 0.5, stars: 0, train: [0, 32], haze: 1.5e-5, c1: [250, 330, .40, .003], c2: [0, 1, 0, 0], sat: 1.12, gain: [1.02, 1, 1.02], snow: 1, puff: 1 , wb: [.86, .97, 1.2], tint: [1.15, .62, .92]},
  { id: 'glow', az: 17, world: 'alpine', dur: 7.6, sun: [.5, 1.9], key: 0.55, stars: 0, train: [0, 26], haze: 2e-5, c1: [330, 430, .30, .004], c2: [2450, 2720, .46, .006], sat: 1.12, gain: [1.02, 1, 1.02], snow: 1, puff: 1 , wb: [.9, .98, 1.16], tint: [1.0, .56, .78]},
];
let f = 0; for (const s of SHOTS) { s.start = f; s.frames = Math.round(s.dur * FPS); f += s.frames; }
export const TOTAL = f;
export { mix, v3 };
