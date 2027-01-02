"""Paints the surface sheets of the locomotive and the coach: python scripts/models/build_skins.py <folder with photographs>

Two sheets per vehicle, both seen from the side (top rows), from above (middle rows) and from the front (bottom rows):
  <vehicle>-relief.webp  grey: height of joints, welds, bolts and frames; the middle grey is the plain sheet metal
  <vehicle>-wear.webp    red: brake dust and road dirt, green: paint gone down to primer and steel, blue: soot and rain marks
Places come from build_train.py. The photographs, which break up every edge, are from Poly Haven (CC0), 1k colour maps:
rusty_metal_03, rusty_painted_metal, blue_metal_plate. Painted for this site, not a survey of any one vehicle."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d, zoom
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PHOTOS = sys.argv[1]
W, H, TOP, ROW = 4096, 2048, 4.27, 704                 # a sheet is 4096 x 2048; the side and the roof take 704 rows of 5 mm each
Y = lambda z: (TOP - z) / .005
rng = np.random.default_rng(12124)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def photo(name, pick, px, row=ROW, wide=W):
    """One measure of a photograph, tiled over a strip; px: how many pixels one picture covers."""
    a = np.asarray(Image.open(f'{PHOTOS}/{name}.jpg').convert('RGB'), np.float32) / 255; a = pick(a); a = zoom(a, px / a.shape[0], order=1)
    a = np.tile(a, (row // a.shape[0] + 2, wide // a.shape[1] + 2)); dy, dx = rng.integers(0, px, 2); a = a[dy % px:, dx % px:][:row, :wide]
    lo, hi = np.percentile(a, (2, 98)); return np.clip((a - lo) / (hi - lo), 0, 1)
rust = lambda a: -(a[..., 0] * .6 + a[..., 1])          # the yellow paint of rusty_metal_03 is bright where it holds
dark = lambda a: -a.mean(-1)
def noise(sy, sx, row=ROW, wide=W):
    a = gaussian_filter(rng.standard_normal((row, wide)).astype(np.float32), (sy, sx), mode='wrap'); return a / a.std()

class Strip:
    """A flat view in pixels. a: along the vehicle or across its front, in metres; z: height, or the place across the roof."""
    def __init__(s, half, row=ROW, wide=W, at=Y):
        s.half, s.row, s.wide, s.at = half, row, wide, at; s.k = wide / (2 * half); s.h = np.zeros((row, wide), np.float32); s.marks = np.zeros((row, wide), np.float32); s.drip = np.zeros((row, wide), np.float32)
        s.a = (np.arange(wide) + .5) / s.k - half
    def x(s, a): return (a + s.half) * s.k
    def draw(s, layer, f, v, soft=0, mode='max'):
        im = Image.new('L', (s.wide, s.row)); f(ImageDraw.Draw(im)); m = np.asarray(im, np.float32) / 255
        if soft: m = gaussian_filter(m, soft)
        layer[:] = np.maximum(layer, m * v) if mode == 'max' else layer + m * v
    def line(s, a0, z0, a1, z1, v, wide=2, soft=.6): s.draw(s.h, lambda d: d.line((s.x(a0), s.at(z0), s.x(a1), s.at(z1)), 255, wide), v, soft, 'add')
    def joint(s, a0, z0, a1, z1):
        """Two sheets meet: a dark groove, with the metal raised a little on both sides by the weld."""
        s.line(a0, z0, a1, z1, .30, 9, 2.2); s.line(a0, z0, a1, z1, -1.5, 2, .5); s.worn(a0, z0, a1, z1, .55)
    def bolts(s, pts, r=2.1, v=.85):
        def f(d):
            for a, z in pts: x, y = s.x(a), s.at(z); d.ellipse((x - r * s.k / 200, y - r, x + r * s.k / 200, y + r), fill=255)
        s.draw(s.h, f, v, .55, 'add'); s.draw(s.marks, f, .30, 2.4)
    def frame(s, a, z, w, h, gap=.15, out=.035):
        """Bolts around an opening, and edges where paint goes first."""
        n, m = max(2, round(w / gap)), max(2, round(h / gap)); w, h = w / 2 + out, h / 2 + out
        s.bolts([(a - w + 2 * w * i / n, z + e * h) for i in range(n + 1) for e in (-1, 1)] + [(a + e * w, z - h + 2 * h * i / m) for i in range(1, m) for e in (-1, 1)])
    def box(s, a, z, w, h, v): [s.worn(a + e * w / 2, z - h / 2, a + e * w / 2, z + h / 2, v) for e in (-1, 1)]; [s.worn(a - w / 2, z + e * h / 2, a + w / 2, z + e * h / 2, v) for e in (-1, 1)]
    def worn(s, a0, z0, a1, z1, v, wide=7): s.draw(s.marks, lambda d: d.line((s.x(a0), s.at(z0), s.x(a1), s.at(z1)), 255, wide), v, 2.5)
    def runs(s, a, w, z, n, long=.55, v=.8):
        """Rain runs down from a ledge: n streaks between a-w/2 and a+w/2, starting at height z."""
        for _ in range(n):
            x = int(s.x(a + w * (rng.random() - .5))) % s.wide; y = int(s.at(z)); l = int(long * (.25 + rng.random() ** 2) / .005); y1 = min(s.row, y + l); wide = rng.uniform(.8, 3.6)
            if y1 - y < 4: continue
            q = np.linspace(0, 1, y1 - y)[:, None]; r = 14; xs = np.arange(max(0, x - r), min(s.wide, x + r)); drift = np.cumsum(rng.standard_normal(y1 - y))[:, None] * .03
            s.drip[y:y1, xs] = np.maximum(s.drip[y:y1, xs], v * rng.uniform(.35, 1) * np.exp(-((xs[None] - x - drift) / (wide * (1 + .7 * q))) ** 2) * (1 - q) ** 1.2 * np.minimum(1, q * 12))

def chips(s, amount, base=0.0):
    """Paint comes off where marks say so, in the shapes of a real rusted sheet."""
    r = photo('rusty_metal_03', rust, 430, s.row, s.wide) * .62 + photo('rusty_metal_03', rust, 250, s.row, s.wide) * .38; fine = noise(.9, .9, s.row, s.wide)
    return smooth(.60, .74, r * .62 + s.marks * amount * .62 + base + fine * .025)
def broken(s): return .45 + .55 * photo('rusty_painted_metal', dark, 620, s.row, s.wide)

def loco():
    s = Strip(10.25); L = 9.95
    for z in (1.18, 1.755, 3.12): s.line(-L, z, L, z, .5, 5, 1.2); s.worn(-L, z, L, z, .12)
    for k in range(11): s.joint((k - 5) * 1.3, 1.19, (k - 5) * 1.3, 3.1)
    for e in (-1, 1): s.joint(e * 7.35, .82, e * 7.35, 3.1)
    s.bolts([(a, z) for a in np.arange(-9.5, 9.55, .11) for z in (1.12, .87)], 1.9, .7)
    for k in range(10): y = (k - 4.5) * 1.3; s.frame(y, 2.28, .95, 1.0); s.box(y, 2.28, .96, 1.02, .55); s.runs(y, .92, 1.77, 9, .6, .75)
    for k in range(6): y = (k - 2.5) * 2.4; s.runs(y, .62, 2.85, 6, .9, .6)
    for e in (-1, 1):
        y = e * 8.05; s.box(y, 2.02, .78, 2.12, .72); s.worn(y - .34, 1.02, y + .34, 1.02, .95, 14); s.worn(y + .22, 2.01, y + .30, 2.01, .85, 16); s.frame(y, 2.62, .44, .62, .12, .03); s.runs(y, .44, 2.28, 5, .7, .6)
        [s.worn(y + a, 1.2, y + a, 2.6, .5, 10) for a in (-.47, .47)]; s.frame(e * 8.88, 2.62, .62, .66, .12, .03); s.runs(e * 8.88, .6, 2.28, 6, .9, .7)
        s.worn(e * 9.9, .85, e * 9.9, 3, .6, 10)
    s.worn(-L, .84, L, .84, 1.0, 12); s.runs(0, 19.5, 3.24, 150, 1.5, .55); s.runs(0, 19.5, 1.17, 120, .35, .5)
    a, z = s.a[None], TOP - .005 * (np.arange(ROW)[:, None] + .5); wheels = sum(np.exp(-((a - c) / .75) ** 2) for e in (-1, 1) for c in (e * 5.75 - 1.85, e * 5.75, e * 5.75 + 1.85)); spray = photo('blue_metal_plate', lambda p: p.mean(-1), 900)
    low = 1 - smooth(.75, 1.55 + .45 * np.clip(wheels, 0, 1) + .12 * noise(3, 9), z); dust = np.clip(low * (.50 + .30 * np.clip(wheels, 0, 1)) * (.55 + .75 * spray) + .10 * spray + .10 * s.drip * (z < 1.3), 0, 1)
    speck = smooth(2.3, 3.2, noise(1.1, 1.1)) * (1 - smooth(.9, 2.3, z)); side = (s.h, np.clip(dust + speck * .5, 0, 1), chips(s, 1.0), np.clip(s.drip * broken(s) + .16 * photo('rusty_painted_metal', dark, 620), 0, 1))
    # from above: y is the place across the roof
    r = Strip(10.25, at=lambda x: (1.76 - x) / .005)
    for k in range(13): y = (k - 6) * 1.55; r.joint(y, -1.5, y, 1.5); r.bolts([(y + d, x) for x in np.arange(-1.45, 1.5, .12) for d in (-.045, .045)])
    for x in (-1.24, 1.24): r.line(-L, x, L, x, .5, 5, 1.2); r.bolts([(a, x + .05) for a in np.arange(-9, 9.1, .2)])
    for y, w in ((-1.9, 2.3), (1.0, 2.6)): r.frame(y, 0, w, 1.7, .16, .05); r.box(y, 0, w, 1.7, .6)
    x = 1.76 - .005 * (np.arange(ROW)[:, None] + .5); pan = np.clip(sum(np.exp(-((a - e * 5.9) / 1.9) ** 2) for e in (-1, 1)), 0, 1); mottle = photo('blue_metal_plate', dark, 800)
    soot = np.clip(.30 * mottle + .55 * pan * (1 - smooth(.5, 1.5, abs(x))) * (.5 + .7 * mottle) + .25 * np.clip(noise(26, 2.2) * .5, 0, 1) * smooth(.9, 1.5, abs(x)), 0, 1); roof = (r.h, np.clip(.18 + .30 * photo('blue_metal_plate', lambda p: p.mean(-1), 900), 0, 1), chips(r, .8, -.04), soot)
    # the nose: 3.2 m wide and as high
    f = Strip(1.6, 640, 640, lambda z: (3.95 - z) / .005)
    for z in (1.18, 1.755): f.line(-1.6, z, 1.6, z, .5, 5, 1.2)
    f.joint(0, 2.06, 0, 2.28); f.bolts([(a, z) for a in np.arange(-1.3, 1.35, .11) for z in (1.24, 2.20)], 1.9, .7)
    for x in (-.64, .64): f.frame(x, 2.70, 1.22, .86, .13, .03); f.runs(x, 1.2, 2.27, 12, .9, .7); f.box(x, 2.7, 1.25, .9, .35)
    for x in (-.92, .92): f.runs(x, .2, 1.46, 5, .45, .9); f.box(x, 1.66, .24, .42, .5)
    f.runs(0, .5, 1.56, 7, .5, .7); f.worn(-1.4, 1.19, 1.4, 1.19, .7, 12); [f.worn(x, 1.2, x, 2.1, .35, 16) for x in (-1.3, 1.3)]; fz = 3.95 - .005 * (np.arange(640)[:, None] + .5)
    bugs = smooth(2.5, 3.3, noise(1.0, 1.0, 640, 640)); front = (f.h, np.clip((1 - smooth(.8, 2.0, fz)) * (.30 + .5 * photo('blue_metal_plate', lambda p: p.mean(-1), 700, 640, 640)) + .10 + bugs * .45, 0, 1), chips(f, .95), np.clip(f.drip * broken(f) + .12 * photo('rusty_painted_metal', dark, 500, 640, 640), 0, 1))
    return side, roof, front

def coach():
    s = Strip(11.8); E = 11.55
    for z in (1.18, 3.02): s.line(-E, z, E, z, .45, 5, 1.2); s.worn(-E, z, E, z, .10)
    for k in range(-4, 5): y = k * 2.28; s.joint(y, .99, y, 3.1); s.bolts([(y + d, z) for z in np.arange(1.05, 3.1, .07) for d in (-.03, .03)], 1.5, -.5)   # spot welds leave small dimples
    for z in (1.10, 1.74, 3.08): s.bolts([(a, z) for a in np.arange(-E, E, .075)], 1.4, -.42)
    for k in range(8): y = (k - 3.5) * 2.28; s.runs(y - .84, .10, 1.99, 4, 1.0, .9); s.runs(y + .84, .10, 1.99, 4, 1.0, .9); s.runs(y, 1.7, 1.985, 9, .6, .55)
    for e in (-1, 1):
        y = e * 9.72; s.box(y, 1.98, .90, 2.05, .68); s.worn(y - .38, 1.02, y + .38, 1.02, .95, 14); s.worn(y + .26, 1.91, y + .34, 1.91, .85, 16); s.runs(y, .46, 2.13, 5, .8, .6); [s.worn(y + a, 1.45, y + a, 2.35, .45, 10) for a in (-.54, .54)]
        s.runs(e * 10.72, .5, 2.12, 6, 1.0, .8); s.joint(e * 10.33, .99, e * 10.33, 3.0); s.worn(e * 11.5, .85, e * 11.5, 3, .8, 10)
    s.worn(-E, .83, E, .83, .5, 12); s.runs(0, 22.6, 3.14, 190, 1.5, .5); s.runs(0, 22.6, 1.17, 130, .35, .5)
    a, z = s.a[None], TOP - .005 * (np.arange(ROW)[:, None] + .5); wheels = np.clip(sum(np.exp(-((a - e * 7.45 - c) / .8) ** 2) for e in (-1, 1) for c in (-1.28, 1.28)), 0, 1); spray = photo('blue_metal_plate', lambda p: p.mean(-1), 900)
    low = 1 - smooth(.75, 1.5 + .5 * wheels + .12 * noise(3, 9), z); speck = smooth(2.3, 3.2, noise(1.1, 1.1)) * (1 - smooth(.9, 2.2, z))
    side = (s.h, np.clip(low * (.42 + .30 * wheels) * (.55 + .75 * spray) + .09 * spray + speck * .45, 0, 1), chips(s, .85, -.05), np.clip(s.drip * broken(s) + .15 * photo('rusty_painted_metal', dark, 620), 0, 1))
    r = Strip(11.8, at=lambda x: (1.76 - x) / .005)
    for k in range(-5, 6): r.joint(k * 2.05, -1.5, k * 2.05, 1.5)
    for x in np.arange(-1.26, 1.3, .28): r.bolts([(a, x) for a in np.arange(-9.7, 9.8, .15)], 1.5, .5)
    x = 1.76 - .005 * (np.arange(ROW)[:, None] + .5); mottle = photo('blue_metal_plate', dark, 800); vents = np.clip(sum(np.exp(-((a - e * 8.1) / 1.7) ** 2) for e in (-1, 1)), 0, 1)
    roof = (r.h, np.clip(.20 + .34 * photo('blue_metal_plate', lambda p: p.mean(-1), 900), 0, 1), chips(r, .7, -.07), np.clip(.34 * mottle + .25 * vents * mottle + .28 * np.clip(noise(26, 2.2) * .5, 0, 1) * smooth(.9, 1.5, abs(x)), 0, 1))
    zero = np.zeros((640, 640), np.float32); f = Strip(1.6, 640, 640, lambda z: (3.95 - z) / .005); f.runs(0, 3.0, 3.1, 40, 2.0, .7); return side, roof, (zero, zero + .30 + .2 * photo('blue_metal_plate', dark, 700, 640, 640), chips(f, .6, -.05), np.clip(f.drip * broken(f) + .2, 0, 1))

def sheet(parts, name):
    out = np.zeros((H, W, 4), np.float32); out[1408:, 640:, 1] = .2
    for (h, *wear), (y, w) in zip(parts, ((0, W), (ROW, W), (1408, 640))): out[y:y + h.shape[0], :w] = np.stack([h, *wear], -1)
    relief = np.clip(.5 + out[..., 0] * .30, 0, 1); folder = os.path.join(ROOT, 'public/models/skins')
    for file, a, q in ((f'{name}-relief', relief, 80), (f'{name}-wear', out[..., 1:], 78)):
        im = Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)); p = f'{folder}/{file}.webp'; im.save(p, quality=q, method=6); print(file, os.path.getsize(p) // 1000, 'kB')
for make in (loco, coach): sheet(make(), make.__name__)
