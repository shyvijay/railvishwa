"""Synthesised soundtrack: wind, rolling stock, rail joints, horn, river, tile ticks and a slow pad. No samples."""
import sys, wave, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; START = [0, 156, 319, 449, 607, 737, 919]; T = [f / 24 for f in START]; N = int(T[-1] * SR); t = np.arange(N) / SR; R = np.random.default_rng(12124)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def env(pts): return np.interp(t, *zip(*pts))
def st(fn): return np.stack([fn(R.standard_normal(N)), fn(R.standard_normal(N))])
def add(m, s, at, g=1., pan=0.):
    i = int(at * SR)
    if i < 0: s = s[-i:]; i = 0
    n = min(len(s), N - i)
    if n > 0: m[0, i:i+n] += s[:n] * g * np.sqrt((1 - pan) / 2); m[1, i:i+n] += s[:n] * g * np.sqrt((1 + pan) / 2)
mix = np.zeros((2, N)); wet = np.zeros((2, N))
lfo = 1 + .45 * np.sin(2 * np.pi * .13 * t) + .3 * np.sin(2 * np.pi * .31 * t + 1)
mix += st(lambda n: bp(n, 160, 850)) * lfo * env([(0, 0), (1.5, .05), (T[1], .045), (T[2]-.05, .03), (T[2]+.05, .10), (T[3]-.5, .10), (T[3]+.3, .035), (T[4], .05), (T[5], .06), (T[6]-1, .05), (T[6], 0)])
# train: rumble + wheel roar, close inside the coach
tr = env([(0, 0), (1, .25), (T[1]-.1, .32), (T[1]+.1, .35), (T[1]+4, .5), (T[2]-.05, .45), (T[2]+.03, 1), (T[3]-.5, 1), (T[3], .0), (T[3]+.6, .22), (T[4]-.1, .30), (T[4]+.1, .22), (T[5]-.05, .95), (T[5]+.1, .42), (T[5]+4, .22), (T[6], 0)])
mix += st(lambda n: bp(n, 38, 140)) * tr * .40 + st(lambda n: bp(n, 260, 1500, 1)) * tr * .035
def clack(b):
    n = int(.16 * SR); q = np.arange(n) / SR; x = R.standard_normal(n)
    return bp(x, 500, 2600) * np.exp(-q * 70) * b + np.sin(2 * np.pi * 88 * q) * np.exp(-q * 30) * .8 + bp(x, 120, 420) * np.exp(-q * 34) * .7
for a, b, v, g, br in [(T[0]+.5, T[1], 21, .05, .3), (T[1], T[2], 24, .11, .6), (T[2], T[3]-.2, 17, .30, .35), (T[3]+.4, T[4], 26, .07, .4), (T[4], T[5], 32, .10, .5), (T[5], T[6]-1.2, 26, .07, .4)]:
    p = 13 / v; x = a                                                   # 13 m rail panels, two bogie axles 1.9 m apart
    while x < b:
        for d, k in [(0, 1), (1.9 / v, .85), (7.6 / v, .35), (9.5 / v, .3)]: add(mix, clack(br), x + d, g * k * R.uniform(.8, 1.1), R.uniform(-.2, .2))
        x += p
# river: bubbling resonances
rv = env([(T[3]-.01, 0), (T[3]+.6, 1), (T[4]-.05, 1), (T[4]+.1, 0)]) if True else 0
mix += st(lambda n: bp(n, 420, 2400)) * rv * .035
for _ in range(330):
    f = R.uniform(380, 1500); n = int(.07 * SR); q = np.arange(n) / SR; add(mix, np.sin(2 * np.pi * (f * q + f * 3 * q * q)) * np.exp(-q * 55) * np.minimum(1, q * 400), R.uniform(T[3]+.3, T[4]-.15), .014, R.uniform(-.8, .8))
# horn: two-tone, distant
def horn(L):
    n = int(L * SR); q = np.arange(n) / SR; e = np.minimum(1, q / .09) * np.minimum(1, (L - q) / .25); return sum(a * np.sin(2 * np.pi * f * h * q + .3 * np.sin(2 * np.pi * 5 * q)) / h ** 1.1 for f, a in [(311, 1), (370, .9), (466, .5)] for h in (1, 2, 3, 4, 5)) * e
for at, L, g in [(2.2, .5, .012), (2.85, 1.3, .014), (T[4]+1.2, .45, .030), (T[4]+1.8, 1.5, .034)]: add(wet, horn(L), at, g, .2)
# wave function collapse: soft wooden ticks on a pentatonic, one per few decided cells
sc = [0, 3, 5, 7, 10, 12, 15, 17]
for i in range(0, 204, 3):
    at = T[1] + .35 + 4.3 * (i / 204) ** .85; f = 392 * 2 ** (sc[R.integers(8)] / 12); n = int(.5 * SR); q = np.arange(n) / SR; s = (np.sin(2 * np.pi * f * q) + .35 * np.sin(2 * np.pi * f * 3.93 * q) * np.exp(-q * 30)) * np.exp(-q * 11) * np.minimum(1, q * 900); p = R.uniform(-.7, .7); add(mix, s, at, .016, p); add(wet, s, at, .02, p)
# curtain flaps
for at in np.arange(T[2]+.3, T[3]-.6, .37): n = int(.12 * SR); q = np.arange(n) / SR; add(mix, bp(R.standard_normal(n), 180, 1100) * np.sin(np.pi * q / .12) ** 2, at + R.uniform(-.1, .1), R.uniform(.02, .08), -.35)
# pad: slow D-minor to F colours, opening up with the light
def note(m, a, b, g):
    L = b - a + 3; n = int(L * SR); q = np.arange(n) / SR; e = np.minimum(1, q / 2.2) ** 1.5 * np.minimum(1, (L - q) / 3) ** 1.5; f = 440 * 2 ** ((m - 69) / 12)
    for d, p in [(-.0025, -.6), (0, 0), (.0027, .6)]:
        s = sum(np.sin(2 * np.pi * f * (1 + d) * h * q + R.uniform(0, 6)) / h ** 2.1 for h in range(1, 7)) * e; add(wet, s, a, g, p); add(mix, s, a, g * .5, p)
for a, b, ch, g in [(0, T[1]-1, (38, 50, 57, 62), .020), (T[1]-1, T[2]-.6, (34, 50, 58, 65), .020), (T[2]-.6, T[3]-1, (41, 53, 57, 60), .016), (T[3]-.8, T[4]-1, (38, 50, 57, 64), .024), (T[4]-1, T[5]-1, (34, 53, 58, 62, 65), .026), (T[5]-1, T[6]-3.2, (41, 53, 60, 65, 69, 72), .027)]:
    for m in ch: note(m, a, b, .75 * g * (.8 if m > 66 else 1))
n = int(3.4 * SR); q = np.arange(n) / SR
for c in (0, 1): ir = bp(R.standard_normal(n), 180, 5200, 1) * np.exp(-q * 1.9); ir /= np.sqrt((ir ** 2).sum()); mix[c] += fftconvolve(wet[c], ir)[:N] * .9
mix *= env([(0, 0), (.6, 1), (T[6]-1.3, 1), (T[6]-.03, 0), (T[6], 0)]); mix = np.tanh(mix / np.abs(mix).max() * 1.15) * .82
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype('<i2').tobytes())
