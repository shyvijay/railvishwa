"""Builds the locomotive and coach: python scripts/models/build_train.py [preview]   (needs: pip install bpy)

Blender axes: x across, y forward, z up, metres; the rail head is at z = RAIL.
Writes public/models/train.glb.gz with one mesh per vehicle and material. Colours and reflections
are set in src/engine/train/model.ts; vertex colours carry baked ambient shade.
An original model in the spirit of an Indian WAP-7 and LHB coach, not a survey of either."""
import bpy, bmesh, math, sys, gzip, os, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAIL = .045
MATS = ['blue', 'cream', 'roof', 'rubber', 'glass', 'steel', 'under', 'lamp', 'tail', 'copper', 'decal', 'red']
random.seed(12124)

class Part:
    def __init__(s): s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('UVMap')
    def add(s, other, matrix=None, mat=None):
        """Copies faces of a scratch bmesh in, then frees it."""
        if matrix: other.transform(matrix)
        uv = other.loops.layers.uv.active; new = {v: s.bm.verts.new(v.co) for v in other.verts}
        for f in other.faces:
            try: g = s.bm.faces.new([new[v] for v in f.verts])
            except ValueError: continue
            g.material_index = MATS.index(mat) if mat else f.material_index
            if uv:
                for a, b in zip(g.loops, f.loops): a[s.uv].uv = b[uv].uv
        other.free()
    def box(s, mat, size, at, bevel=.0, rot=None, seg=1):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1); b.transform(Matrix.Diagonal((*size, 1)))
        if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, min(size) * .45), segments=seg, affect='EDGES', profile=.5)
        s.add(b, Matrix.Translation(at) @ (rot.to_4x4() if rot else Matrix()), mat)
    def rod(s, mat, a, b, r, n=6):
        a, b = Vector(a), Vector(b); d = b - a; c = bmesh.new()
        bmesh.ops.create_cone(c, cap_ends=True, segments=n, radius1=r, radius2=r, depth=d.length)
        s.add(c, Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), mat)
    def lathe(s, mat, profile, at, axis='X', n=20):
        """profile: (radius, along) pairs."""
        c = bmesh.new(); rings = [[c.verts.new((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), h)) for k in range(n)] for r, h in profile]
        for p, q in zip(rings, rings[1:]):
            for k in range(n): c.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]))
        c.faces.new(rings[0][::-1]); c.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(c, faces=c.faces)
        turn = {'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(-math.pi / 2, 4, 'X'), 'Z': Matrix()}[axis]
        s.add(c, Matrix.Translation(at) @ turn, mat)
    def plate(s, mat, outline, thick, matrix):
        """Extrudes a flat outline (local x, y) by thick along local z."""
        c = bmesh.new(); f = c.faces.new([c.verts.new((x, y, 0)) for x, y in outline]); r = bmesh.ops.extrude_face_region(c, geom=[f])
        bmesh.ops.translate(c, vec=(0, 0, thick), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(c, faces=c.faces); s.add(c, matrix, mat)
    def window(s, w, h, matrix, r=.09, frame=.045, mat='glass', ring='rubber', proud=.012):
        """Rubber surround with a glazed panel set slightly back inside it. Local z points outwards."""
        out, inn = rounded(w, h, r), rounded(w - 2 * frame, h - 2 * frame, max(.01, r - frame)); c = bmesh.new(); n = len(out)
        def loop(pts, z): return [c.verts.new((x, y, z)) for x, y in pts]
        a, b, d, e = loop(out, -.01), loop(out, proud), loop(inn, proud), loop(inn, proud - .010)
        for p, q in ((a, b), (b, d), (d, e)):
            for k in range(n): c.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k])).material_index = MATS.index(ring)
        c.faces.new(e).material_index = MATS.index(mat); s.add(c, matrix)
    def decal(s, w, h, matrix, u0, v0, u1, v1):
        c = bmesh.new(); uv = c.loops.layers.uv.new('UVMap'); f = c.faces.new([c.verts.new(p) for p in ((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0))])
        for l, t in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))): l[uv].uv = t
        s.add(c, matrix, 'decal')

def rounded(w, h, r, seg=4):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1): a = math.radians(a0 + 90 * k / seg); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out
def frame_at(origin, normal, up=(0, 0, 1)):
    n = Vector(normal).normalized(); x = Vector(up).cross(n).normalized(); y = n.cross(x)
    m = Matrix((x, y, n)).transposed().to_4x4(); m.translation = origin; return m
def side(sx, x, y, z): return frame_at((sx * x, y, z), (sx, 0, 0))

def spring(p, at, r, h, turns=5):
    n = turns * 7; pts = [Vector((at[0] + r * math.cos(k / 7 * 2 * math.pi), at[1] + r * math.sin(k / 7 * 2 * math.pi), at[2] + h * k / n)) for k in range(n + 1)]
    c = bmesh.new(); rings = []
    for k, q in enumerate(pts):
        d = (pts[min(n, k + 1)] - pts[max(0, k - 1)]).normalized(); a = d.cross(Vector((0, 0, 1))).normalized(); b = d.cross(a); rings.append([c.verts.new(q + (a * math.cos(t) + b * math.sin(t)) * .019) for t in (0, 2.094, 4.189)])
    for u, v in zip(rings, rings[1:]):
        for k in range(3): c.faces.new((u[k], u[(k + 1) % 3], v[(k + 1) % 3], v[k]))
    bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c, None, 'under')
def wheelset(p, y, dia, discs=True):
    r = dia / 2; z = RAIL + r
    for s in (-1, 1):
        q = [(r + .028, -.045), (r + .028, -.02), (r, .0), (r - .004, .10), (r - .06, .10), (r - .075, .05), (r * .42, .035), (r * .36, .075), (.09, .08)]
        p.lathe('steel', [(a, s * b) for a, b in q], (s * .84, y, z), 'X', 24)
        if discs: p.lathe('under', [(.20, -.05), (.29, -.05), (.29, .05), (.20, .05)], (s * .42, y, z), 'X', 14)
        p.box('under', (.24, .30, .28), (s * 1.10, y, z), .05); p.lathe('steel', [(.085, 0), (.085, .05), (.05, .065)][::1 if s > 0 else 1], (s * 1.22, y, z), 'X', 10)
    p.rod('steel', (-1.05, y, z), (1.05, y, z), .085, 10)
def bogie(p, y0, axles, dia, beam):
    """beam: height of the side frame's underside at its middle."""
    a = max(axles); z = RAIL + dia / 2
    for y in axles: wheelset(p, y0 + y, dia, len(axles) == 2)
    for s in (-1, 1):
        o = [(-a - .55, z + .22), (-a - .3, z + .34), (a + .3, z + .34), (a + .55, z + .22), (a + .5, z + .12), (a - .34, z + .14)]
        if len(axles) == 3: o += [(.42, z + .02), (.3, z + .15), (-.3, z + .15), (-.42, z + .02)]
        else: o += [(.38, beam), (-.38, beam)]
        o += [(-a + .34, z + .14), (-a - .5, z + .12)]
        m = Matrix(((0, 0, 1, s * 1.06 - .06), (1, 0, 0, y0), (0, 1, 0, 0), (0, 0, 0, 1))); p.plate('under', o, .12, m)
        for y in axles:
            for d in (-.24, .24): spring(p, (s * 1.12, y0 + y + d, z - .06), .075, .24, 4)
        for d in (-.2, .2): spring(p, (s * 1.0, y0 + d, z + .30), .11, .30, 5)
        p.rod('under', (s * 1.23, y0 - .62, z + .26), (s * 1.23, y0 + .62, z + .40), .045, 8); p.rod('steel', (s * 1.23, y0 + .1, z + .34), (s * 1.23, y0 + .62, z + .40), .03, 8)
        for y in axles: p.rod('under', (s * 1.16, y0 + y, z + .10), (s * 1.16, y0 + y, z + .33), .035, 6)
    for y in (-a * .5, a * .5): p.box('under', (2.05, .22, .24), (0, y0 + y, z + .20), .03)
    p.box('under', (1.9, .5, .16), (0, y0, z + .38), .03)

def sweep_body(p, profile, bands, length, stations):
    """profile runs from the left sill over the roof to the right sill."""
    c = bmesh.new(); grid = [[c.verts.new((x, y, z)) for x, z in profile] for y in stations]
    for a, b in zip(grid, grid[1:]):
        for k in range(len(profile) - 1): c.faces.new((a[k], a[k + 1], b[k + 1], b[k])).material_index = MATS.index(bands[k])
    for g in (grid[0], grid[-1]): c.faces.new(g).material_index = MATS.index('blue')
    c.faces.new([v for g in ([grid[k][0] for k in range(len(grid))], [grid[k][-1] for k in range(len(grid) - 1, -1, -1)]) for v in g]).material_index = MATS.index('under')
    bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c)

def coach():
    p = Part(); H = 11.55; half = [(1.50, .80, 'blue'), (1.60, .98, 'blue'), (1.62, 1.18, 'blue'), (1.62, 1.66, 'cream'), (1.62, 1.72, 'blue'), (1.62, 1.86, 'cream'), (1.62, 3.02, 'blue'), (1.60, 3.12, 'cream'), (1.585, 3.19, 'roof'), (1.50, 3.38, 'roof'), (1.32, 3.55, 'roof'), (1.02, 3.69, 'roof'), (.62, 3.78, 'roof'), (.2, 3.82, 'roof')]
    prof = [(-x, z) for x, z, _ in half] + [(x, z) for x, z, _ in half[::-1]]; left = [m for *_, m in half]; bands = left + left[:-1][::-1]
    sweep_body(p, prof, bands, 2 * H, [-H + 2 * H * k / 22 for k in range(23)])
    for x in (-1.1, -.75, -.38, 0, .38, .75, 1.1):                       # roof ribs
        z = 3.825 - .118 * abs(x) ** 2 + .0; p.box('roof', (.035, 2 * H - 3.6, .03), (x, 0, z), .008)
    for s in (-1, 1):
        for k in range(8):                                               # eight wide sealed windows
            p.window(1.72, .94, side(s, 1.622, (k - 3.5) * 2.28, 2.45), .11, .05)
        for e in (-1, 1):
            y = e * 10.45; m = side(s, 1.622, y, 0)
            for a, b, w, h in ((-.44, 1.98, .035, 2.05), (.44, 1.98, .035, 2.05)): p.box('rubber', (.02, w, h), (s * 1.622, y + a, b), .004)
            p.box('rubber', (.02, .915, .035), (s * 1.622, y, 3.0), .004); p.window(.46, .72, side(s, 1.624, y, 2.5), .09, .04)
            p.window(.40, .52, side(s, 1.622, e * 9.62, 2.62), .07, .04)
            for a in (-.54, .54): p.rod('steel', (s * 1.69, y + a, 1.45), (s * 1.69, y + a, 2.35), .017); [p.rod('steel', (s * 1.6, y + a, z), (s * 1.69, y + a, z), .017) for z in (1.45, 2.35)]
            p.rod('steel', (s * 1.66, y + .30, 1.80), (s * 1.66, y + .30, 2.02), .014)
            for k in range(3): p.box('steel', (.24, .72, .03), (s * (1.50 - k * .02), y, .74 - k * .2), .006)
            for a in (-.36, .36): p.rod('under', (s * 1.46, y + a, .80), (s * 1.44, y + a, .33), .018)
        p.decal(4.9, .42, side(s, 1.632, 0, 1.42), 0, .75, .75, 1)          # name on the waist
        p.decal(2.0, .26, side(s, 1.632, 7.2, 1.42), 0, .5, .5, .75); p.decal(.9, .26, side(s, 1.632, -8.4, 1.42), .5, .5, .75, .75)
        p.box('under', (.10, 2 * H - .3, .20), (s * 1.44, 0, .80), .02)
        for y, w in ((-3.1, 1.7), (-.9, 1.5), (1.2, 1.2), (3.2, 2.0)):       # battery and electrical boxes
            p.box('under', (.62, w, .56), (s * 1.10, y, .50), .04); [p.box('steel', (.02, .05, .10), (s * 1.418, y + d * w * .3, .55), .004) for d in (-1, 1)]
            for k in range(4): p.box('rubber', (.012, w * .5, .018), (s * 1.414, y, .38 + k * .05))
    for y in (-5.0, 5.05): p.lathe('steel', [(.10, -.85), (.27, -.80), (.27, .80), (.10, .85)], (0, y * .98, .50), 'Y', 14)
    p.box('under', (2.3, 2 * H - .6, .14), (0, 0, .83), .02)
    for e in (-1, 1):
        bogie(p, e * 7.45, (-1.28, 1.28), .915, .36)
        for k in range(3): p.box('rubber', (1.55 - .05 * (k % 2), .07, 2.35), (0, e * (H + .05 + k * .085), 2.08), .03)
        p.box('under', (.34, .55, .30), (0, e * (H + .10), .72), .04); p.box('steel', (.24, .22, .34), (0, e * (H + .30), .72), .05)
        for x in (-1.1, 1.1): p.rod('steel', (x, e * (H + .06), 1.0), (x, e * (H + .06), 3.1), .018); [p.rod('steel', (x, e * (H - .02), z), (x, e * (H + .06), z), .015) for z in (1.0, 2.0, 3.1)]
        for x in (-.95, .95): p.lathe('tail', [(.07, 0), (.07, .03), (.04, .045)] if e > 0 else [(.04, -.045), (.07, -.03), (.07, 0)], (x, e * H, 3.12), 'Y', 10)
        p.box('roof', (1.9, 3.0, .24), (0, e * 8.1, 3.80), .10, seg=2)            # roof air-conditioning unit
        for k in range(2): p.lathe('rubber', [(.33, 0), (.33, .02), (.30, .035)], (0, e * (7.45 + k * 1.3), 3.915), 'Z', 18); [p.box('steel', (.62, .02, .012), (0, e * (7.45 + k * 1.3), 3.957), rot=Matrix.Rotation(a, 3, 'Z')) for a in (0, 1.047, 2.094)]
        for s in (-1, 1): [p.box('rubber', (.015, 2.2, .018), (s * .952, e * 8.1, 3.75 + k * .035)) for k in range(4)]
    return p

def loco():
    p = Part(); L = 9.95
    rows = [(1.42, 0, .80, 'blue'), (1.52, .02, .92, 'blue'), (1.55, .03, 1.25, 'blue'), (1.55, .03, 1.72, 'cream'), (1.55, .04, 1.80, 'blue'), (1.55, .06, 1.92, 'cream'), (1.55, .16, 2.25, 'cream'), (1.545, .52, 3.12, 'blue'), (1.51, .60, 3.30, 'blue'), (1.42, .70, 3.44, 'roof'), (1.24, .84, 3.55, 'roof'), (1.02, 1.0, 3.60, 'roof')]
    c = bmesh.new(); rings = []
    for w, back, z, _ in rows:
        l = L - back; r = .30 if z < 3.2 else .24; pts = []
        ys = [-7.8 + 15.6 * k / 16 for k in range(17)]
        arc = lambda cx, cy, a0: [(cx + r * math.cos(math.radians(a0 + 90 * k / 5)), cy + r * math.sin(math.radians(a0 + 90 * k / 5))) for k in range(6)]
        bow = lambda x: .10 * (1 - (x / 1.3) ** 2)                      # a slight curve across the nose
        xs = [-.8, -.4, 0, .4, .8]
        pts = [(w, y) for y in ys] + arc(w - r, l - r, 0) + [(-x, l + bow(x)) for x in xs] + arc(-w + r, l - r, 90) + [(-w, y) for y in ys[::-1]] + arc(-w + r, -l + r, 180) + [(x, -l - bow(x)) for x in xs] + arc(w - r, -l + r, 270)
        rings.append([c.verts.new((x, y, z)) for x, y in pts])
    n = len(rings[0])
    for (a, b), row in zip(zip(rings, rings[1:]), rows):
        for k in range(n): c.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])).material_index = MATS.index(row[3])
    c.faces.new(rings[-1]).material_index = MATS.index('roof'); c.faces.new(rings[0][::-1]).material_index = MATS.index('under'); bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c)
    slope = Vector((0, .87, .36)).normalized()                          # normal of the raked windscreen
    for e in (-1, 1):
        face = lambda x, z: (x, e * (L - (.16 + (z - 2.25) * .4138) + .10 * (1 - (x / 1.3) ** 2) + .004), z); nrm = (0, e * slope.y, slope.z)
        for x in (-.64, .64):
            yaw = Matrix.Rotation(-e * x * .125, 3, 'Z'); p.window(1.12, .78, frame_at(face(x, 2.70), yaw @ Vector(nrm)), .10, .05)
            a = Vector(face(x * .75, 2.28)) + Vector((0, e * .05, .02)); b = Vector(face(x * 1.05, 2.92)) + Vector((0, e * .05, .02)); p.rod('rubber', a, b, .011, 4); p.rod('rubber', b - Vector((0, 0, .32)) + Vector((-.02, e * .14, 0)), b + Vector((.0, 0, .02)), .015, 4)
        y = e * (L + .055)
        p.box('steel', (.82, .10, .34), (0, y, 1.52), .05, seg=2)
        for x in (-.2, .2): p.lathe('lamp', [(.135, 0), (.135, .02), (.09, .045)] if e > 0 else [(.09, -.045), (.135, -.02), (.135, 0)], (x, y + e * .048, 1.52), 'Y', 18)
        for x in (-1.02, 1.02):
            p.box('steel', (.36, .07, .20), (x, e * (L - .02), 1.52), .04, seg=2)
            for d, m in ((-.08, 'lamp'), (.08, 'tail')): p.lathe(m, [(.06, 0), (.06, .02), (.03, .03)] if e > 0 else [(.03, -.03), (.06, -.02), (.06, 0)], (x + d * (1 if x > 0 else -1), e * (L + .015), 1.52), 'Y', 12)
            p.lathe('steel', [(.10, 0), (.10, .34), (.23, .36), (.235, .40), (.18, .425)] if e > 0 else [(.18, -.425), (.235, -.40), (.23, -.36), (.10, -.34), (.10, 0)], (x * .96, e * L, .98), 'Y', 18)
            p.rod('steel', (x * .95, e * (L + .09), 1.72), (x * .38, e * (L + .19), 1.72), .015)
        p.lathe('rubber', [(.36, 0), (.36, .03)] if e > 0 else [(.36, -.03), (.36, 0)], (0, e * (L + .10), 2.03), 'Y', 28); 
        c = bmesh.new(); uv = c.loops.layers.uv.new('UVMap'); ring = [(math.cos(t * math.pi / 14), math.sin(t * math.pi / 14)) for t in range(28)]; f = c.faces.new([c.verts.new((.34 * a, .34 * b, 0)) for a, b in ring])
        for l, (a, b) in zip(f.loops, ring): l[uv].uv = (.875 + .124 * a, .5 + .496 * b)
        p.add(c, frame_at((0, e * (L + .135), 2.03), (0, e, 0)), 'decal')
        p.box('under', (2.7, .16, .34), (0, e * (L - .04), .86), .03); p.box('red', (2.7, .02, .16), (0, e * (L + .045), .98), .004)
        # ploughshare guard, coupler, hoses, steps
        for s in (-1, 1): p.plate('under', [(0, .55), (1.32, .55), (1.32, .22), (0, .13)], .035, Matrix(((s, 0, 0, 0), (-e * .22, 0, e, e * (L + .22)), (0, 1, 0, 0), (0, 0, 0, 1))))
        for x in (-.9, 0, .9): p.rod('under', (x, e * (L + .12), .5), (x, e * (L - .25), .85), .035)
        p.box('under', (.30, .5, .28), (0, e * (L + .20), .86), .04); p.box('steel', (.26, .26, .36), (0, e * (L + .46), .86), .06)
        for x in (-.52, -.38, .38, .52): p.rod('rubber', (x, e * (L + .06), .90), (x * 1.05, e * (L + .20), .58), .024); p.rod('rubber', (x * 1.05, e * (L + .20), .58), (x * .9, e * (L + .10), .42), .024)
        for s in (-1, 1):
            yd = e * 8.05; p.window(.62, .66, side(s, 1.552, e * 8.88, 2.62), .08, .045)
            for a in (-.38, .38): p.box('rubber', (.02, .03, 2.12), (s * 1.552, yd + a, 2.02), .004)
            for z in (.97, 3.07): p.box('rubber', (.02, .78, .03), (s * 1.552, yd, z), .004)
            p.window(.44, .62, side(s, 1.553, yd, 2.62), .08, .04); p.rod('steel', (s * 1.59, yd + .26, 1.92), (s * 1.59, yd + .26, 2.1), .014)
            for a in (-.47, .47): p.rod('steel', (s * 1.63, yd + a, 1.2), (s * 1.63, yd + a, 2.6), .018); [p.rod('steel', (s * 1.54, yd + a, z), (s * 1.63, yd + a, z), .015) for z in (1.2, 2.6)]
            for k in range(3): p.box('steel', (.22, .56, .03), (s * 1.46, yd, .72 - k * .19), .006)
            for a in (-.28, .28): p.rod('under', (s * 1.46, yd + a, .8), (s * 1.44, yd + a, .32), .018)
            p.rod('rubber', (s * 1.55, e * 9.32, 2.30), (s * 1.74, e * 9.36, 2.30), .012); p.box('rubber', (.17, .05, .30), (s * 1.78, e * 9.36, 2.42), .02)
    for s in (-1, 1):                                                   # machine-room louvres and portholes
        for k in range(7):
            y = (k - 3) * 1.92; p.box('rubber', (.03, 1.62, .66), (s * 1.545, y, 2.74), .01)
            for q in range(9): p.box('cream', (.05, 1.56, .022), (s * 1.56, y, 2.46 + q * .07), rot=Matrix.Rotation(s * .6, 3, 'Y'))
            for a in (-.82, .82): p.box('steel', (.045, .035, .72), (s * 1.56, y + a, 2.74), .006)
            for z in (2.395, 3.085): p.box('steel', (.045, 1.67, .035), (s * 1.56, y, z), .006)
        for y in (-5.76, -1.92, 1.92, 5.76): p.window(.42, .42, side(s, 1.553, y, 2.10), .205, .04)
        p.decal(5.6, .48, side(s, 1.562, 0, 1.44), 0, .75, .75, 1); p.decal(.95, .28, side(s, 1.562, 6.4, 1.44), .5, .5, .75, .75); p.decal(.95, .28, side(s, 1.562, -6.4, 1.44), 0, .25, .25, .5)
        p.box('under', (.12, 2 * L - 1.4, .16), (s * 1.42, 0, .80), .02); p.rod('under', (s * 1.25, -4.6, .70), (s * 1.25, 4.6, .70), .04, 8)
        for y in (-3.0, 3.0): p.lathe('under', [(.10, -.62), (.20, -.58), (.20, .58), (.10, .62)], (s * 1.12, y * 1.02, .50), 'Y', 14)
    p.box('under', (2.55, 3.4, .60), (0, 0, .50), .08, seg=2); p.box('under', (2.3, 2 * L - 1.2, .14), (0, 0, .84), .02)
    for s in (-1, 1): [p.box('rubber', (.03, .05, .42), (s * 1.28, -1.45 + k * .29, .50), .008) for k in range(11)]
    for e in (-1, 1): bogie(p, e * 5.75, (-1.85, 0, 1.85), 1.05, .4)
    # roof equipment
    top = 3.60
    for y, w in ((-1.9, 2.3), (1.0, 2.6)):
        p.box('roof', (1.7, w, .18), (0, y, top + .08), .05)
        for k in range(int(w / .16)): p.box('rubber', (1.3, .045, .012), (0, y - w / 2 + .14 + k * .16, top + .176))
    def insulator(x, y, z, h):
        q = [(.045, 0)]
        for k in range(4): q += [(.05, h * (k + .15) / 4), (.095, h * (k + .4) / 4), (.05, h * (k + .75) / 4)]
        p.lathe('red', q + [(.045, h)], (x, y, z), 'Z', 9)
    for e, up in ((-1, True), (1, False)): panto(p, e * 5.9, top, up, insulator, e)
    for y in (-3.4, -.4, 2.6, 4.2): insulator(-1.0 + .0, y, top - .03, .26)
    p.rod('copper', (-1.0, -4.7, top + .25), (-1.0, 4.7, top + .25), .022, 6); p.box('steel', (.5, .9, .3), (.62, 3.25, top + .13), .05); insulator(.62, 3.25, top + .26, .3); p.rod('copper', (.62, 3.25, top + .56), (-1.0, 3.25, top + .25), .018)
    for e in (-1, 1):
        for x in (-.32, .32): p.lathe('steel', [(.03, -.18), (.035, .08), (.085, .22)] if e > 0 else [(.085, -.22), (.035, -.08), (.03, .18)], (x, e * 8.35, top + .10), 'Y', 10)
    return p
def panto(p, y, top, up, insulator, e):
    """Single-arm pantograph; the wire is 5.18 above the datum."""
    for x in (-.55, .55):
        for d in (-.55, .55): insulator(x, y + d, top - .02, .24)
    z = top + .24
    for x in (-.55, .55): p.rod('steel', (x, y - .75, z), (x, y + .75, z), .03, 6)
    for d in (-.7, 0, .7): p.rod('steel', (-.55, y + d, z), (.55, y + d, z), .03, 6)
    head = 5.165 if up else z + .20; a = Vector((0, y - e * .6, z + .05)); knee = Vector((0, y + e * (.75 if up else 1.0), z + (.62 if up else .06))); h = Vector((0, y - e * .15 if up else y - e * .75, head - .10))
    p.rod('steel', a, knee, .045, 8); p.rod('steel', a + Vector((.16, -e * .12, -.02)), knee + Vector((.05, 0, -.08)), .018, 6)
    for x in (-.32, .32): p.rod('steel', knee, h + Vector((x, 0, 0)), .024, 6)
    p.rod('steel', knee - Vector((.3, 0, 0)), knee + Vector((.3, 0, 0)), .03, 8)
    for d in (-.17, .17):
        p.box('copper', (1.1, .045, .035), (0, h.y + d, head - .018), .008)
        for s in (-1, 1): p.rod('steel', (s * .55, h.y + d, head - .025), (s * .92, h.y + d, head - .22), .017, 5)
        for x in (-.32, .32): p.rod('steel', (x, h.y, head - .10), (x, h.y + d, head - .03), .012, 4)

def finish(p, name):
    bmesh.ops.triangulate(p.bm, faces=[f for f in p.bm.faces if len(f.verts) > 4]); me = bpy.data.meshes.new(name); p.bm.to_mesh(me); p.bm.free()
    for m in MATS: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    for f in me.polygons: f.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(32)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def shade(o):
    """Ambient shade per vertex: how much sky and surroundings each corner can see, ground included."""
    me = o.data; vs = [v.co.copy() for v in me.vertices]; tree = BVHTree.FromPolygons(vs, [list(f.vertices) for f in me.polygons]); layer = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); dirs = []
    for k in range(28):
        z = 1 - (k + .5) / 28; a = k * 2.39996; r = math.sqrt(1 - z * z); dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    cache = {}; count = len(me.loops); normals = [0.0] * (count * 3); me.corner_normals.foreach_get('vector', normals); corner = [0] * count; me.loops.foreach_get('vertex_index', corner); out = [1.0] * (count * 4)
    for f in me.polygons:
        c = f.center
        for li in f.loop_indices:
            vi = corner[li]; n = Vector(normals[li * 3:li * 3 + 3]); key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1)); g = cache.get(key)
            if g is None:
                q = n.to_track_quat('Z', 'Y'); start = vs[vi].lerp(c, .04) + n * .012; total = 0
                for d in dirs:
                    w = q @ d; hit = tree.ray_cast(start, w, 1.6); s = 1 if hit[0] is None else min(1, hit[3] / 1.6) ** .8
                    if w.z < 0: s = min(s, .35 + .65 * min(1, (start.z + .1) / max(.05, -w.z) / 2.2))
                    total += s
                g = cache[key] = (.16 + .84 * total / len(dirs)) ** .62
            out[li * 4:li * 4 + 3] = (g, g, g)
    layer.data.foreach_set('color_srgb', out)

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for name, make in (('coach', coach), ('loco', loco)): o = finish(make(), name); shade(o); objs.append(o); print(name, sum(len(f.vertices) - 2 for f in o.data.polygons), 'triangles')
    if 'preview' in sys.argv: return preview(objs)
    path = os.path.join(ROOT, 'public/models/train.glb'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
    raw = open(path, 'rb').read(); open(path + '.gz', 'wb').write(gzip.compress(raw, 9, mtime=0)); os.remove(path); print(len(raw), '->', os.path.getsize(path + '.gz'))
def preview(objs):
    col = dict(blue=(.03, .11, .30), cream=(.75, .72, .62), roof=(.32, .34, .35), rubber=(.015,) * 3, glass=(.02, .03, .035), steel=(.35, .36, .37), under=(.05, .05, .052), lamp=(1, .95, .8), tail=(.5, .01, .01), copper=(.45, .2, .09), decal=(.9, .8, .3), red=(.35, .05, .03))
    for k, c in col.items():
        m = bpy.data.materials[k]; b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        if b is None: m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .1 if k == 'glass' else .35; b.inputs['Metallic'].default_value = 1 if k in ('steel', 'copper') else 0
    objs[0].location.y = -22.6; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 5; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = 1100, 560
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .9, 1); sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.7, .5, .4); s.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, RAIL)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam
    for i, (a, t, f) in enumerate((((7.5, 17, 3.4), (0, 8.2, 1.9), 32), ((9, -12, 3.2), (0, -17.5, 1.9), 26), ((9, 13, 9), (0, 2, 2.5), 26))):
        if str(i) not in sys.argv and any(q in sys.argv for q in '012'): continue
        cam.location = a; cam.rotation_euler = (Vector(t) - Vector(a)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; s.render.filepath = os.path.join(sys.argv[-1], f'p{i}.png'); bpy.ops.render.render(write_still=True)
if __name__ == '__main__': main()
