"""Builds the locomotive and coach: python scripts/models/build_train.py [vande] [preview]   (needs: pip install bpy)

Blender axes: x across, y forward, z up, metres; the rail head is at z = RAIL.
Writes public/models/train.glb.gz with one mesh per vehicle and material. Colours and reflections
are set in src/engine/train/model.ts; vertex colours carry baked ambient shade.
An original model in the spirit of an Indian WAP-4 and LHB coach, not a survey of either."""
import bpy, bmesh, math, sys, gzip, os, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAIL = .045
MATS = ['blue', 'cream', 'roof', 'rubber', 'glass', 'steel', 'under', 'lamp', 'tail', 'copper', 'decal', 'red',
        'panel', 'trim', 'cloth', 'cover', 'floor', 'light', 'black', 'chrome', 'dials', 'screen', 'green', 'amber', 'bag', 'clear',
        'skin', 'hair', 'top', 'bottom', 'livery', 'sand', 'grey', 'louvre', 'cloth2', 'white', 'lip', 'gold', 'paper', 'silver']
random.seed(12124)
FINE = 1           # the people in the coach are seen from close by and get rounder limbs
LIGHT = False      # trains seen only in passing are built from the same parts with far fewer facets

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
        if bevel and not LIGHT: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, min(size) * .45), segments=seg, affect='EDGES', profile=.5)
        s.add(b, Matrix.Translation(at) @ (rot.to_4x4() if rot else Matrix()), mat)
    def rod(s, mat, a, b, r, n=6):
        a, b = Vector(a), Vector(b); d = b - a; c = bmesh.new(); n = 3 if LIGHT else n
        bmesh.ops.create_cone(c, cap_ends=True, segments=n, radius1=r, radius2=r, depth=d.length)
        s.add(c, Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), mat)
    def lathe(s, mat, profile, at, axis='X', n=20):
        """profile: (radius, along) pairs."""
        if LIGHT: n = max(6, n // 2)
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
    def window(s, w, h, matrix, r=.09, frame=.045, mat='glass', ring='rubber', proud=.012, seg=4):
        """Rubber surround with a glazed panel set slightly back inside it. Local z points outwards."""
        if LIGHT: seg = 1
        out, inn = rounded(w, h, r, seg), rounded(w - 2 * frame, h - 2 * frame, max(.01, r - frame), seg); c = bmesh.new(); n = len(out)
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
    if LIGHT: return p.box('under', (r * 1.8, r * 1.8, h), (at[0], at[1], at[2] + h / 2))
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

def sweep_body(p, profile, bands, length, stations, cap='blue'):
    """profile runs from the left sill over the roof to the right sill."""
    c = bmesh.new(); grid = [[c.verts.new((x, y, z)) for x, z in profile] for y in stations]
    for a, b in zip(grid, grid[1:]):
        for k in range(len(profile) - 1): c.faces.new((a[k], a[k + 1], b[k + 1], b[k])).material_index = MATS.index(bands[k])
    for g in (grid[0], grid[-1]): c.faces.new(g).material_index = MATS.index(cap)
    c.faces.new([v for g in ([grid[k][0] for k in range(len(grid))], [grid[k][-1] for k in range(len(grid) - 1, -1, -1)]) for v in g]).material_index = MATS.index('under')
    bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c)

def coach():
    p = Part(); H = 11.55; half = [(1.50, .80, 'grey'), (1.60, .98, 'grey'), (1.62, 1.18, 'grey'), (1.62, 1.74, 'livery'), (1.62, 3.02, 'livery'), (1.60, 3.14, 'roof'), (1.585, 3.19, 'roof'), (1.50, 3.38, 'roof'), (1.32, 3.55, 'roof'), (1.02, 3.69, 'roof'), (.62, 3.78, 'roof'), (.2, 3.82, 'roof')]
    prof = [(-x, z) for x, z, _ in half] + [(x, z) for x, z, _ in half[::-1]]; left = [m for *_, m in half]; bands = left + left[:-1][::-1]
    sweep_body(p, prof, bands, 2 * H, [-H + 2 * H * k / 22 for k in range(23)], 'grey')
    for x in (-1.12, -.84, -.56, -.28, 0, .28, .56, .84, 1.12):                       # roof ribs
        z = 3.825 - .118 * abs(x) ** 2 + .0; p.box('roof', (.07, 2 * H - 3.6, .022), (x, 0, z), .010)
    for s in (-1, 1):
        for k in range(8):                                               # eight wide sealed windows
            p.window(1.72, .94, side(s, 1.622, (k - 3.5) * 2.28, 2.45), .13, .055, ring='cream')
        for e in (-1, 1):
            y = e * 9.72
            # the grey wedge at each end, with a small window over it
            w = [(H - 1.22, 1.735), (H - .01, 1.735), (H - .01, 3.02), (H - .16, 3.02)]; p.plate('grey', [(s * e * a, b) for a, b in w], .007, side(s, 1.619, 0, 0) @ Matrix.Diagonal((1, 1, 1, 1)))
            p.window(.50, .74, side(s, 1.627, e * 10.72, 2.50), .09, .05, ring='cream'); p.decal(.62, .155, side(s, 1.632, e * 10.95, 1.92), .5, .25, .75, .5)
            for a, b, w, h in ((-.44, 1.98, .035, 2.05), (.44, 1.98, .035, 2.05)): p.box('rubber', (.02, w, h), (s * 1.622, y + a, b), .004)
            p.box('rubber', (.02, .915, .035), (s * 1.622, y, 3.0), .004); p.window(.46, .72, side(s, 1.624, y, 2.5), .09, .04)
            for a in (-.54, .54): p.rod('steel', (s * 1.69, y + a, 1.45), (s * 1.69, y + a, 2.35), .017); [p.rod('steel', (s * 1.6, y + a, z), (s * 1.69, y + a, z), .017) for z in (1.45, 2.35)]
            p.rod('steel', (s * 1.66, y + .30, 1.80), (s * 1.66, y + .30, 2.02), .014)
            for k in range(3): p.box('steel', (.24, .72, .03), (s * (1.50 - k * .02), y, .74 - k * .2), .006)
            for a in (-.36, .36): p.rod('under', (s * 1.46, y + a, .80), (s * 1.44, y + a, .33), .018)
        p.decal(4.4, .377, side(s, 1.632, 0, 1.45), 0, .75, .75, 1)          # name on the waist
        p.decal(2.0, .25, side(s, 1.632, 6.4, 1.45), 0, .5, .5, .75); p.decal(1.4, .35, side(s, 1.632, -6.4, 1.45), .5, 0, .75, .25)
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
    rows = [(1.50, .02, .80, 'grey'), (1.55, .02, .90, 'grey'), (1.55, .02, 1.18, 'livery'), (1.55, .03, 1.48, 'sand'), (1.55, .05, 1.76, 'livery'), (1.55, .16, 2.25, 'livery'), (1.545, .52, 3.12, 'livery'), (1.51, .60, 3.28, 'roof'), (1.42, .70, 3.44, 'roof'), (1.24, .84, 3.55, 'roof'), (1.02, 1.0, 3.60, 'roof')]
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
            yaw = Matrix.Rotation(-e * x * .125, 3, 'Z'); m = frame_at(face(x, 2.70), yaw @ Vector(nrm)); p.window(1.18, .82, m, .13, .055, ring='steel', proud=.03)
            for k in range(0 if LIGHT else 13): d = -.48 + k * .08; p.rod('rubber', m @ Vector((d, -.36, .062)), m @ Vector((d, .36, .062)), .0085, 4)   # stone guard
            for d in (-.30, 0, .30): p.rod('rubber', m @ Vector((-.56, d, .070)), m @ Vector((.56, d, .070)), .012, 4)
            for d in (-.56, .56): p.rod('rubber', m @ Vector((d, -.33, .070)), m @ Vector((d, .33, .070)), .013, 5); [p.rod('steel', m @ Vector((d, g, .0)), m @ Vector((d * 1.06, g, .075)), .014, 5) for g in (-.30, .30)]
        # red visor and cheeks that shade the windscreens
        at = Vector(face(0, 3.14)); p.box('livery', (2.62, .20, .045), at + Vector((0, e * .02, .03)), .015)
        for x in (-1.32, 1.32): a, b = Vector(face(x, 2.36)), Vector(face(x, 3.15)); p.box('livery', (.05, .12, (b - a).length), (a + b) / 2 - Vector((0, 0, 0)), .012, (b - a).to_track_quat('Z', 'Y').to_matrix())
        p.box('louvre', (1.9, .02, .022), (0, e * (L + .012), 2.02), .004)
        # roof headlight with its housing, horns on one side and a blower on the other
        y = e * (L - .92); p.box('roof', (.66, .62, .36), (0, y, 3.72), .09, seg=3); p.box('steel', (.60, .05, .29), (0, y + e * .31, 3.73), .10, seg=3)
        for x in (-.135, .135):
            q = [(.125, 0), (.125, .025), (.105, .03)]; p.lathe('steel', q if e > 0 else [(r, -h) for r, h in q[::-1]], (x, y + e * .33, 3.73), 'Y', 18); q = [(.104, .02), (.10, .036), (.05, .05)]; p.lathe('lamp', q if e > 0 else [(r, -h) for r, h in q[::-1]], (x, y + e * .33, 3.73), 'Y', 18)
        for k, x in enumerate((.50, .66, .82)):
            q = [(.03, -.26), (.035, .06), (.05, .14), (.095, .24)]; p.lathe('steel', q if e > 0 else [(r, -h) for r, h in q[::-1]], (e * x, y + e * (.12 - k * .10), 3.72 - k * .02), 'Y', 12); p.box('steel', (.05, .12, .14), (e * x, y - e * k * .10, 3.62 - k * .02), .01)
        p.lathe('roof', [(.10, 0), (.13, .02), (.13, .22), (.06, .27)], (-e * .62, y, 3.52), 'Z', 14); p.lathe('rubber', [(.09, -.10), (.11, .06)] if e > 0 else [(.11, -.06), (.09, .10)], (-e * .62, y + e * .14, 3.68), 'Y', 12)
        # white and red marker lamps one above the other
        for x in (-.92, .92):
            p.box('rubber', (.20, .06, .38), (x, e * (L + .045), 1.66), .05, seg=2); p.box('steel', (.17, .05, .34), (x, e * (L + .06), 1.66), .05, seg=2)
            for d, m in ((.08, 'lamp'), (-.08, 'tail')): q = [(.062, 0), (.062, .02), (.03, .035)]; p.lathe(m, q if e > 0 else [(r, -h) for r, h in q[::-1]], (x, e * (L + .085), 1.66 + d), 'Y', 14)
        # brake pipes: red cocks high on the nose with hoses looping down
        for x in (-.46, .46):
            u = lambda dx, dy, z: (x + dx * (1 if x > 0 else -1), e * (L + .09 + dy), z); w = -1 if x > 0 else 1
            p.box('red', (.10, .09, .09), u(0, .02, 1.98), .02); p.rod('red', u(-.12, .05, 2.02), u(.10, .05, 2.02), .018, 6); p.lathe('steel', [(.035, -.03), (.035, .03)], u(0, .06, 1.98), 'Y', 8)
            line = [u(0, .07, 1.96), u(.06, .11, 1.86), u(.13, .12, 1.68), u(.16, .12, 1.48), u(.13, .13, 1.34), u(.05, .14, 1.29), u(-.02, .13, 1.34)]; [p.rod('rubber', a, b, .024, 7) for a, b in zip(line, line[1:])]
        c = bmesh.new(); uv = c.loops.layers.uv.new('UVMap'); ring = [(math.cos(t * math.pi / 14), math.sin(t * math.pi / 14)) for t in range(28)]; f = c.faces.new([c.verts.new((.215 * a, .215 * b, 0)) for a, b in ring])
        for l, (a, b) in zip(f.loops, ring): l[uv].uv = (.875 + .124 * a, .5 + .496 * b)
        q = [(.225, 0), (.225, .03)]; p.lathe('steel', q if e > 0 else [(r, -h) for r, h in q[::-1]], (0, e * (L + .05), 1.80), 'Y', 28); p.add(c, frame_at((0, e * (L + .085), 1.80), (0, e, 0)), 'decal')
        # black apron, buffers, cattle guard
        p.box('under', (2.86, .26, .60), (0, e * (L - .01), .87), .07, seg=2); p.box('under', (2.5, .16, .10), (0, e * (L + .03), .52), .02)
        for x in (-1.0, 1.0): q = [(.15, 0), (.15, .10), (.10, .12), (.10, .34), (.24, .36), (.245, .40), (.19, .43)]; p.lathe('under', q if e > 0 else [(r, -h) for r, h in q[::-1]], (x, e * (L + .10), .98), 'Y', 20)
        for k in range(17): x = -1.28 + k * .16; p.rod('under', (x, e * (L + .06), .60), (x, e * (L + .24 - .10 * abs(x)), .17), .016, 5)
        for z, g in ((.17, .24), (.38, .15)): [p.rod('under', (x, e * (L + g - .10 * abs(x)), z), (x + .32, e * (L + g - .10 * abs(x + .32)), z), .022, 5) for x in (-1.28, -.96, -.64, -.32, 0, .32, .64, .96)]
        p.box('under', (.30, .5, .28), (0, e * (L + .20), .86), .04); p.box('steel', (.26, .26, .36), (0, e * (L + .46), .86), .06)
        for x in (-.52, -.38, .38, .52): p.rod('rubber', (x, e * (L + .06), .90), (x * 1.05, e * (L + .20), .58), .024); p.rod('rubber', (x * 1.05, e * (L + .20), .58), (x * .9, e * (L + .10), .42), .024)
        for s in (-1, 1):
            yd = e * 8.05; p.window(.62, .66, side(s, 1.552, e * 8.88, 2.62), .08, .045, ring='cream')
            for a in (-.38, .38): p.box('rubber', (.02, .03, 2.12), (s * 1.552, yd + a, 2.02), .004)
            for z in (.97, 3.07): p.box('rubber', (.02, .78, .03), (s * 1.552, yd, z), .004)
            p.window(.44, .62, side(s, 1.553, yd, 2.62), .08, .04); p.rod('steel', (s * 1.59, yd + .26, 1.92), (s * 1.59, yd + .26, 2.1), .014)
            for a in (-.47, .47): p.rod('steel', (s * 1.63, yd + a, 1.2), (s * 1.63, yd + a, 2.6), .018); [p.rod('steel', (s * 1.54, yd + a, z), (s * 1.63, yd + a, z), .015) for z in (1.2, 2.6)]
            for k in range(3): p.box('steel', (.22, .56, .03), (s * 1.46, yd, .72 - k * .19), .006)
            for a in (-.28, .28): p.rod('under', (s * 1.46, yd + a, .8), (s * 1.44, yd + a, .32), .018)
            p.rod('rubber', (s * 1.55, e * 9.32, 2.30), (s * 1.74, e * 9.36, 2.30), .012); p.box('rubber', (.17, .05, .30), (s * 1.78, e * 9.36, 2.42), .02)
    for s in (-1, 1):                                                   # machine-room louvres and portholes
        for k in range(10):                                              # recessed filter panels, a darker red
            y = (k - 4.5) * 1.30; p.box('louvre', (.02, .86, .92), (s * 1.548, y, 2.28), .008)
            for q in range(0 if LIGHT else 8): p.box('louvre', (.035, .80, .03), (s * 1.558, y, 1.90 + q * .108), rot=Matrix.Rotation(s * .6, 3, 'Y'))
            for a in (-.45, .45): p.box('livery', (.045, .05, 1.0), (s * 1.556, y + a, 2.28), .008)
            for z in (1.80, 2.76): p.box('livery', (.045, .90, .05), (s * 1.556, y, z), .008)
        for k in range(6): p.window(.62, .25, side(s, 1.547, (k - 2.5) * 2.4, 2.98), .07, .04, ring='cream')
        p.box('roof', (.05, 2 * L - 2.0, .05), (s * 1.535, 0, 3.26), .012)
        p.decal(3.5, .30, side(s, 1.562, 0, 1.33), 0, .75, .75, 1); [p.decal(1.0, .25, side(s, 1.562, y, 1.62), .25, .25, .5, .5) for y in (-5.6, 5.6)]
        p.box('under', (.12, 2 * L - 1.4, .16), (s * 1.42, 0, .80), .02); p.rod('under', (s * 1.25, -4.6, .70), (s * 1.25, 4.6, .70), .04, 8)
        for y in (-3.0, 3.0): p.lathe('under', [(.10, -.62), (.20, -.58), (.20, .58), (.10, .62)], (s * 1.12, y * 1.02, .50), 'Y', 14)
    p.box('under', (2.55, 3.4, .60), (0, 0, .50), .08, seg=2); p.box('under', (2.3, 2 * L - 1.2, .14), (0, 0, .84), .02)
    for s in (-1, 1): [p.box('rubber', (.03, .05, .42), (s * 1.28, -1.45 + k * .29, .50), .008) for k in range(11)]
    for e in (-1, 1): bogie(p, e * 5.75, (-1.85, 0, 1.85), 1.05, .4)
    # roof equipment
    top = 3.60
    for y, w in ((-1.9, 2.3), (1.0, 2.6)):
        p.box('roof', (1.7, w, .18), (0, y, top + .08), .05)
        for k in range(0 if LIGHT else int(w / .16)): p.box('rubber', (1.3, .045, .012), (0, y - w / 2 + .14 + k * .16, top + .176))
    def insulator(x, y, z, h):
        q = [(.045, 0)]
        for k in range(4): q += [(.05, h * (k + .15) / 4), (.095, h * (k + .4) / 4), (.05, h * (k + .75) / 4)]
        p.lathe('red', q + [(.045, h)], (x, y, z), 'Z', 9)
    for e, up in ((-1, True), (1, False)): panto(p, e * 5.9, top, up, insulator, e)
    for y in (-3.4, -.4, 2.6, 4.2): insulator(-1.0 + .0, y, top - .03, .26)
    p.rod('copper', (-1.0, -4.7, top + .25), (-1.0, 4.7, top + .25), .022, 6); p.box('steel', (.5, .9, .3), (.62, 3.25, top + .13), .05); insulator(.62, 3.25, top + .26, .3); p.rod('copper', (.62, 3.25, top + .56), (-1.0, 3.25, top + .25), .018)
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

# ---- Inside: the passenger saloon, a double seat, and the driver's cab ----
def soft(p, mat, size, at, rot=None, r=.3, bulge=.0, cuts=5):
    """A padded block: rounded edges and slightly swollen faces."""
    b = bmesh.new(); bmesh.ops.create_cube(b, size=2); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=cuts, use_grid_fill=True)
    e = [min(.95, r * min(size) / q) for q in size]
    for v in b.verts:
        c = [max(-1 + a, min(1 - a, x)) for x, a in zip(v.co, e)]; d = Vector([(x - y) / a for x, y, a in zip(v.co, c, e)])
        if d.length > 1e-6: d *= max(abs(d.x), abs(d.y), abs(d.z)) / d.length
        q = Vector([y + k * a for y, k, a in zip(c, d, e)]); k = min(range(3), key=lambda i: size[i]); o = [q[i] for i in range(3) if i != k]
        q[k] *= 1 + bulge * (1 - o[0] ** 2) * (1 - o[1] ** 2); v.co = Vector([a * w / 2 for a, w in zip(q, size)])
    p.add(b, Matrix.Translation(at) @ (rot.to_4x4() if rot else Matrix()), mat)
def loops(p, mat, rings, matrix, close=False):
    """Joins matching outlines, each (points, z), into a smooth surround."""
    c = bmesh.new(); r = [[c.verts.new((x, y, z)) for x, y in pts] for pts, z in rings]; n = len(r[0])
    for a, b in zip(r, r[1:]):
        for k in range(n): c.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if close: c.faces.new(r[-1])
    p.add(c, matrix, mat)
def panel(p, mat, outer, holes, matrix):
    """A flat sheet with holes cut in it."""
    c = bmesh.new(); edges = []
    for pts in [outer] + holes:
        v = [c.verts.new((x, y, 0)) for x, y in pts]; edges += [c.edges.new((v[k], v[(k + 1) % len(v)])) for k in range(len(v))]
    bmesh.ops.triangle_fill(c, edges=edges, use_beauty=True, normal=(0, 0, 1))
    for f in c.faces:
        if f.normal.z < 0: f.normal_flip()
    p.add(c, matrix, mat)
def moved(pts, dx, dy): return [(x + dx, y + dy) for x, y in pts]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def opening(p, w, h, r, matrix, deep=.09, wall='panel', glass=True):
    """The moulded recess round a window: a rolled lip, a sloping reveal, a rubber seal and the glass."""
    o = lambda g: rounded(w + 2 * g, h + 2 * g, r + g)
    loops(p, wall, [(o(.055), 0), (o(.050), .012), (o(.036), .018), (o(.022), .012), (o(.012), -.006), (o(0), -deep)], matrix)
    loops(p, 'black', [(o(.002), -deep + .012), (o(-.012), -deep + .016), (o(-.024), -deep + .010), (o(-.026), -deep - .02)], matrix)
    if glass: loops(p, 'clear', [(o(-.02), -deep - .004), (o(-.021), -deep - .004)], matrix, True)
def curve_sheet(p, mat, pts, y0, y1, n=1):
    c = bmesh.new(); g = [[c.verts.new((x, y0 + (y1 - y0) * k / n, z)) for x, z in pts] for k in range(n + 1)]
    for a, b in zip(g, g[1:]):
        for k in range(len(pts) - 1): c.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    p.add(c, None, mat)

FLOOR = .94
def saloon():
    p = Part(); Y0, Y1 = -2.28, 9.12; inner = 1.50
    p.box('floor', (2.96, Y1 - Y0, .05), (0, (Y0 + Y1) / 2, FLOOR - .025)); p.box('trim', (.50, Y1 - Y0, .006), (0, (Y0 + Y1) / 2, FLOOR + .003))
    for x in (-.255, .255): p.box('chrome', (.012, Y1 - Y0, .010), (x, (Y0 + Y1) / 2, FLOOR + .004))
    sill, head = 1.90, 3.03; centre = 2.45
    for s in (-1, 1):
        for k in range(3, 8):
            y = (k - 3.5) * 2.28; m = frame_at((s * inner, y, centre), (-s, 0, 0)); hole = rounded(1.72 + .11, .90 + .11, .13 + .055)
            panel(p, 'panel', rect(-1.14, sill - centre - .06, 1.14, head - centre), [hole], m); opening(p, 1.72, .90, .13, m, .10)
            for e in (-1,): p.box('trim', (.010, .012, head - sill + .05), (s * (inner - .002), y + e * 1.14, (sill + head) / 2 - .03), .003)
            # roller blind in its cassette, drawn a little way down
            p.lathe('trim', [(.034, -.88), (.040, -.87), (.040, .87), (.034, .88)], (s * (inner - .045), y, 2.965), 'Y', 12); d = .05 + .05 * ((k * 7) % 3)
            p.box('cover', (.004, 1.62, d), (s * (inner - .012), y, 2.955 - d / 2)); p.lathe('chrome', [(.008, -.81), (.008, .81)], (s * (inner - .012), y, 2.955 - d), 'Y', 8)
            for a in (-.28, .28): p.lathe('chrome', [(.022, 0), (.022, .012), (.014, .02)], (s * (inner - .002) - (.02 if s > 0 else 0), y + a, 1.875), 'X', 10)
        # moulded ledge, lower lining, heater grille, skirting
        curve_sheet(p, 'panel', [(s * a, z) for a, z in ((1.50, 1.845), (1.485, 1.838), (1.40, 1.826), (1.378, 1.812), (1.374, 1.79), (1.392, 1.770), (1.46, 1.745), (1.475, 1.72), (1.475, 1.12), (1.462, 1.10), (1.455, 1.04), (1.455, FLOOR))][::s], Y0, Y1)
        p.box('trim', (.012, Y1 - Y0, .012), (s * 1.474, (Y0 + Y1) / 2, 1.60), .003); p.box('trim', (.02, Y1 - Y0, .11), (s * 1.452, (Y0 + Y1) / 2, FLOOR + .055), .006)
        for y in range(-2, 10): p.box('black', (.006, .62, .05), (s * 1.473, y + .2, 1.22)); [p.box('chrome', (.010, .62, .006), (s * 1.472, y + .2, 1.20 + q * .013)) for q in range(4)]
        # ceiling cove, lamp trough and rack
        curve_sheet(p, 'panel', [(s * a, z) for a, z in ((1.50, 3.03), (1.496, 3.08), (1.47, 3.16), (1.41, 3.25), (1.31, 3.33), (1.18, 3.385), (1.02, 3.42), (.86, 3.435), (.84, 3.452))][::-s], Y0, Y1)
        curve_sheet(p, 'light', [(s * .84, 3.452), (s * .70, 3.452)][::-s], Y0, Y1); curve_sheet(p, 'panel', [(s * a, z) for a, z in ((.70, 3.452), (.68, 3.435), (.42, 3.45), (.20, 3.455), (.18, 3.462))][::-s], Y0, Y1)
        for x, z in ((1.44, 3.0), (1.33, 2.985), (1.22, 2.985), (1.11, 2.985), (1.00, 3.0), (.965, 3.045)): p.rod('chrome', (s * x, Y0, z), (s * x, Y1, z), .013, 8)
        for k in range(12):
            y = -2.28 + k * 1.14
            if y > Y1: break
            for a, b in (((1.50, 2.94), (1.36, 2.955)), ((1.36, 2.955), (.99, 2.970)), ((.99, 2.970), (.955, 3.05))): p.rod('trim', (s * a[0], y, a[1]), (s * b[0], y, b[1]), .016, 8)
            p.box('trim', (.03, .07, .12), (s * 1.49, y, 2.96), .01)
            p.lathe('light', [(.030, 0), (.030, .006), (.02, .010)], (s * 1.18, y + .57, 2.955), 'Z', 12); p.box('trim', (.20, .34, .018), (s * 1.20, y + .57, 2.972), .006)
    # luggage
    for x, y, w, d, h, m in ((1.22, 3.35, .40, .62, .26, 'bag'), (1.20, 4.25, .42, .50, .22, 'cloth'), (1.23, 6.1, .38, .70, .27, 'red'), (-1.2, 3.8, .42, .60, .25, 'bag'), (-1.22, 5.5, .40, .52, .24, 'cloth'), (1.21, 7.7, .4, .55, .25, 'bag')):
        soft(p, m, (w, d, h), (x, y, 3.005 + h / 2), None, .35, .03)
        if m != 'cloth': [p.box('black', (w * 1.004, .012, h * .9), (x, y + a * d * .25, 3.005 + h / 2), .002) for a in (-1, 1)]
        p.rod('black', (x - math.copysign(w / 2 + .012, x), y - .09, 3.0 + h * .6), (x - math.copysign(w / 2 + .012, x), y + .09, 3.0 + h * .6), .012, 6)
    # air duct down the middle
    p.box('trim', (.36, Y1 - Y0, .02), (0, (Y0 + Y1) / 2, 3.47)); [p.box('black', (.30, .012, .012), (0, Y0 + .08 + q * .16, 3.457)) for q in range(int((Y1 - Y0) / .16))]
    p.box('panel', (3.0, .06, 2.62), (0, Y0, 2.25))
    # end wall: sliding door, passenger display, notices
    p.box('panel', (3.0, .06, 2.62), (0, Y1, 2.25)); p.box('chrome', (.94, .03, 2.06), (0, Y1 - .035, FLOOR + 1.03), .01); p.box('trim', (.86, .03, 1.98), (0, Y1 - .05, FLOOR + 1.0), .01)
    p.window(.50, 1.0, frame_at((0, Y1 - .068, 2.25), (0, -1, 0)), .06, .03); p.rod('chrome', (.33, Y1 - .10, 1.75), (.33, Y1 - .10, 2.25), .014, 8)
    p.box('black', (1.10, .05, .20), (0, Y1 - .05, 3.18), .015); p.decal(1.02, .14, frame_at((0, Y1 - .078, 3.18), (0, -1, 0)), 0, 0, 1, .25)
    p.box('red', (.12, .10, .36), (.95, Y1 - .09, 1.55), .05, seg=2); p.box('green', (.30, .01, .14), (.95, Y1 - .035, 2.75), .003)
    return p
def seat():
    """A pair of reclining seats facing forward; the origin is on the floor under the cushions."""
    p = Part(); tilt = Matrix.Rotation(-.21, 3, 'X')
    for x in (-.245, .245):
        soft(p, 'cloth', (.465, .50, .15), (x, .02, .475), Matrix.Rotation(.06, 3, 'X'), .42, .10)
        soft(p, 'cloth', (.44, .13, .62), (x, -.285, .80), tilt, .42, .14); [soft(p, 'cloth', (.07, .17, .52), (x + a * .205, -.265, .80), tilt, .48) for a in (-1, 1)]
        soft(p, 'cloth', (.40, .13, .25), (x, -.385, 1.17), tilt, .45, .10); soft(p, 'cover', (.30, .142, .19), (x, -.387, 1.195), tilt, .30, .10)
        # the back shell, with folded table, net and grab handle
        p.box('trim', (.455, .035, .82), (x, -.405, .92), .016, tilt, 2); p.box('panel', (.37, .024, .25), (x, -.452, .965), .012, tilt, 2); p.box('chrome', (.05, .02, .03), (x, -.500, 1.10), .006, tilt)
        for q in range(6): p.rod('black', (x - .17 + q * .068, -.372, .56), (x - .17 + q * .068, -.418, .74), .004, 4)
        for q in range(3): p.rod('black', (x - .185, -.374 - q * .021, .57 + q * .085), (x + .185, -.374 - q * .021, .57 + q * .085), .004 + .003 * (q == 2), 5)
        p.rod('chrome', (x - .16, .20, .30), (x + .16, .20, .30), .012, 8)
        # lighter ribbed inserts, wings beside the head, piping, recline button, seat number, bottle and magazine in the net
        up = tilt @ Vector((0, 0, 1)); out = tilt @ Vector((0, 1, 0)); back = Vector((x, -.285, .80))
        for q in range(4): soft(p, 'cloth2', (.285, .05, .118), back + up * (-.20 + q * .122) + out * .060, tilt, .55, .25, 3)
        for q in range(3): soft(p, 'cloth2', (.30, .128, .05), (x, -.10 + q * .132, .537 + (-.10 + q * .132) * .06), Matrix.Rotation(.06, 3, 'X'), .6, .2, 3)
        for a in (-1, 1):
            soft(p, 'cloth', (.065, .17, .22), (x + a * .188, -.355, 1.165), tilt @ Matrix.Rotation(-a * .35, 3, 'Z'), .5, .05, 3)
            p.rod('cover', back + up * -.27 + out * .070 + Vector((a * .160, 0, 0)), back + up * .27 + out * .070 + Vector((a * .160, 0, 0)), .0045, 5)
            p.rod('cover', (x + a * .168, -.16, .545), (x + a * .168, .225, .560), .0045, 5)
        p.box('cover', (.26, .006, .045), (x, -.460, 1.205), .002, tilt); p.box('black', (.055, .006, .030), (x + .09, -.464, 1.205), .002, tilt)
        p.lathe('clear' if x > 0 else 'green', [(.026, 0), (.030, .02), (.030, .13), (.012, .17), (.012, .19)], (x + .11, -.415, .575), 'Z', 9); p.box('red' if x > 0 else 'cover', (.17, .010, .22), (x - .07, -.405, .68), .002, tilt)
        for q in (-.04, .04): p.rod('chrome', (x + q - .02, -.468, .84), (x + q + .02, -.468, .84), .006, 5)
    for x in (-.49, 0, .49):
        soft(p, 'black', (.05, .36, .045), (x, -.02, .675), None, .45); p.box('trim', (.03, .07, .22), (x, -.14, .56), .01, Matrix.Rotation(.2, 3, 'X')); p.box('trim', (.03, .06, .20), (x, .10, .56), .01)
    for x in (-.49, .49): p.lathe('chrome', [(.011, 0), (.011, .006)], (x, .13, .697), 'Z', 9); p.box('trim', (.012, .30, .16), (x * 1.03, -.02, .56), .006); p.box('cover', (.004, .055, .035), (x * 1.045, .07, .60), .002)
    p.box('black', (.07, .012, .05), (0, .158, .655), .003); p.box('green', (.006, .004, .006), (.024, .166, .668))
    p.box('trim', (.94, .40, .05), (0, 0, .37), .015); p.box('chrome', (.80, .05, .05), (0, .06, .32), .01)
    for x in (-.30, .30): p.box('trim', (.06, .12, .30), (x, 0, .16), .015, Matrix.Rotation(-.1, 3, 'X')); p.box('trim', (.09, .34, .025), (x, 0, .013), .01)
    return p

def cab():
    p = Part(); CF = 1.02; L = 9.95
    # The raked front wall, matching the windscreens outside.
    slope = Vector((0, .87, .36)).normalized(); origin = Vector((0, L - (.16 + (2.70 - 2.25) * .4138) - .10, 2.70)); m = frame_at(origin, -slope); m = m @ Matrix.Diagonal((1, 1, 1, 1))
    w, h, X, up = 1.34, 1.13, .745, .065; hole = lambda x: moved(rounded(w + .11, h + .11, .155), x, up)
    panel(p, 'panel', rect(-1.50, -.62, 1.50, .84), [hole(-X), hole(X)], m)
    for x in (-X, X): opening(p, w, h, .10, m @ Matrix.Translation((x, up, 0)), .10)
    out = lambda x, y, z: m @ Vector((x, y, z))
    for x in (-X, X):                                                  # wipers, parked low, and sun blinds
        p.rod('black', out(x + .36, -.48, -.13), out(x - .18, -.42, -.13), .009, 5); p.rod('black', out(x + .30, -.42, -.12), out(x - .34, -.41, -.12), .011, 5)
        p.box('trim', (1.10, .05, .055), out(x, .665, .035), .015); p.box('green', (1.08, .006, .09), out(x, .625, .03), .002, Matrix.Rotation(-.12, 3, 'X')); p.rod('chrome', out(x - .53, .58, .035), out(x + .53, .58, .035), .007, 6)
    p.box('trim', (.09, .05, 1.16), out(0, up, .02), .02, m.to_3x3() @ Matrix.Rotation(math.pi / 2, 3, 'X'))
    # side walls with drop windows, doors behind
    for s in (-1, 1):
        ms = frame_at((s * 1.47, 8.66, 2.62), (-s, 0, 0)); ow = rounded(.92 + .11, .80 + .11, .135)
        yy = lambda y: (y - 8.66) * ms.to_3x3()[1][0]
        a, b = sorted((yy(6.2), yy(9.72))); panel(p, 'panel', rect(a, -1.62, b, .62), [moved(ow, yy(8.86), .02)], ms); opening(p, .92, .80, .08, ms @ Matrix.Translation((yy(8.86), .02, 0)), .08)
        soft(p, 'black', (.10, .62, .05), (s * 1.42, 8.80, 2.16), None, .45); p.rod('chrome', (s * 1.42, 9.46, 1.9), (s * 1.42, 9.46, 2.9), .015, 8)
        p.box('trim', (.012, 3.4, .012), (s * 1.468, 8.0, 1.95), .003); p.box('trim', (.02, 3.4, .12), (s * 1.46, 8.0, CF + .06), .006)
        curve_sheet(p, 'panel', [(s * a, z) for a, z in ((1.47, 3.22), (1.45, 3.29), (1.38, 3.36), (1.24, 3.40), (1.0, 3.42), (0, 3.43))][::-s], 6.2, 9.72)
    p.box('floor', (2.96, 3.6, .05), (0, 7.98, CF - .025)); p.box('panel', (2.96, .06, 2.5), (0, 6.2, 2.25)); p.box('trim', (.74, .03, 1.95), (0, 6.24, 2.0), .01)
    p.box('panel', (2.94, .04, 1.30), (0, 9.66, 1.62))
    # ceiling lamps, fans, handset, notices
    for x in (-.75, .75): p.box('trim', (.20, .70, .035), (x, 8.55, 3.385), .015); p.box('light', (.13, .60, .012), (x, 8.55, 3.365), .004)
    for x in (-1.16, 1.16):
        c = Vector((x, 8.60, 3.14)); p.rod('trim', c, c + Vector((0, .10, .24)), .016, 8); d = Vector((-x * .25, -1, -.12)).normalized(); f = frame_at(c, d); p.lathe('trim', [(.045, -.07), (.05, -.02), (.035, .03)], c, 'Y', 12)
        for r, z in ((.15, 0), (.15, .055), (.10, .075), (.05, .085)): q = [f @ Vector((r * math.cos(t * math.pi / 10), r * math.sin(t * math.pi / 10), z)) for t in range(20)]; [p.rod('chrome', q[k], q[(k + 1) % 20], .0035, 4) for k in range(20)]
        for k in range(10): t = k * math.pi / 5; p.rod('chrome', f @ Vector((.15 * math.cos(t), .15 * math.sin(t), .055)), f @ Vector((.03 * math.cos(t), .03 * math.sin(t), .088)), .003, 4); p.rod('chrome', f @ Vector((.15 * math.cos(t), .15 * math.sin(t), 0)), f @ Vector((.15 * math.cos(t), .15 * math.sin(t), .055)), .003, 4)
        for k in range(3): p.box('amber', (.10, .05, .004), f @ (Matrix.Rotation(k * 2.094, 3, 'Z') @ Vector((.075, 0, .035))), .001, f.to_3x3() @ Matrix.Rotation(k * 2.094, 3, 'Z') @ Matrix.Rotation(.4, 3, 'X'))
    # The desk: a curved top, a padded edge and a raked instrument panel in three sections.
    top = 1.86; back = 9.60
    prof = [(8.62, 1.12), (8.62, 1.60), (8.55, 1.74), (8.50, 1.80), (8.51, 1.835), (8.55, 1.852), (8.72, 1.862), (8.90, 1.872), (8.95, 1.885), (9.20, 2.115), (9.235, 2.130), (9.62, 2.130)]
    c = bmesh.new(); xs = [-1.45, -1.2, -.9, -.6, -.3, 0, .3, .6, .9, 1.2, 1.45]; wrap = lambda x: -.10 * (abs(x) / 1.45) ** 3
    g = [[c.verts.new((x, y + (wrap(x) if y < 9.4 else 0), z)) for y, z in prof] for x in xs]
    for a, b in zip(g, g[1:]):
        for k in range(len(prof) - 1): c.faces.new((a[k], b[k], b[k + 1], a[k + 1])).material_index = MATS.index('trim' if k > 6 or k < 2 else 'panel')
    p.add(c); [p.rod('black', (a, 8.505 + wrap(a), 1.80), (b, 8.505 + wrap(b), 1.80), .028, 10) for a, b in zip(xs, xs[1:])]
    n = Vector((0, -.23, .25)).normalized(); mp = frame_at((0, 9.075, 2.0), n); at = lambda x, y, z=0: mp @ Vector((-x if mp.to_3x3()[0][0] < 0 else x, y, z + .004)); rot = mp.to_3x3()
    sx = -1 if rot[0][0] < 0 else 1
    for x0, x1 in ((-1.30, -.44), (-.40, .40), (.44, 1.30)): p.box('black', (x1 - x0, .30, .010), at((x0 + x1) / 2, 0, .002), .004, rot)
    def gauge(x, y, r, cell):
        o = Matrix.Translation(at(x, y, .006)) @ rot.to_4x4(); ring = [(math.cos(k * math.pi / 16), math.sin(k * math.pi / 16)) for k in range(32)]; q = lambda f: [(a * r * f, b * r * f) for a, b in ring]
        loops(p, 'chrome', [(q(1.10), 0), (q(1.10), .016), (q(1.05), .024), (q(.98), .020), (q(.96), .008)], o); c = bmesh.new(); uv = c.loops.layers.uv.new('UVMap'); f = c.faces.new([c.verts.new((a, b, .008)) for a, b in q(.97)])
        for l, (a, b) in zip(f.loops, ring): l[uv].uv = ((cell % 4 + .5 + .48 * a) / 4, 1 - (cell // 4 + .5 - .48 * b) / 4)
        p.add(c, o, 'dials')
    def face(x, y, w, h, uv, mat='dials'):
        c = bmesh.new(); l0 = c.loops.layers.uv.new('UVMap'); f = c.faces.new([c.verts.new((a * w / 2, b * h / 2, .011)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); u0, v0, u1, v1 = uv
        for l, t in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))): l[l0].uv = t
        p.add(c, Matrix.Translation(at(x, y, .004)) @ rot.to_4x4(), mat)
    for k, x in enumerate((-1.20, -1.02, -.84, -.66, -.52)): gauge(x, .035 if k < 4 else -.02, .078 if k < 4 else .050, 1 + k)
    gauge(-.24, .005, .125, 0)                                          # speedometer, in front of the driver's eyes
    for x, cell in ((.0, 6), (.16, 7)): gauge(x, .05, .062, cell)
    p.box('trim', (.40, .27, .035), at(.68, .01, .012), .012, rot, 2); face(.68, .01, .34, .215, (0, 0, .5, .25))
    loops(p, 'black', [(rounded(.36, .235, .012), .030), (rounded(.345, .22, .008), .031)], Matrix.Translation(at(.68, .01, .001)) @ rot.to_4x4())
    for i in range(9):                                                 # fault lamps and buttons
        for j in range(2): p.box(('green', 'amber', 'red', 'trim')[(i * 3 + j * 2) % 4], (.032, .022, .012), at(.93 + i * .038, .085 - j * .036, .008), .003, rot)
    for i in range(8): p.lathe('chrome', [(.017, 0), (.017, .008)], at(.94 + i * .045, -.02, .003), 'Z', 12); p.box('black', (.010, .012, .035), at(.94 + i * .045, -.02, .020), .003, rot @ Matrix.Rotation(.35 if i % 3 else -.35, 3, 'X'))
    for i in range(10): o = Matrix.Translation(at(-.04 + i * .040, -.055, .006)) @ rot.to_4x4(); q = lambda r: rounded(2 * r, 2 * r, r * .99, 3); loops(p, ('green', 'red', 'amber', 'trim', 'black')[i % 5], [(q(.0135), 0), (q(.0135), .012), (q(.010), .016)], o, True)
    for i in range(6): p.box('black', (.045, .020, .010), at(.96 + i * .058, -.095, .006), .003, rot)
    for x in (-1.12, -.94, -.76): p.box('chrome', (.09, .018, .004), at(x, -.085, .006), .001, rot)
    # controls on the flat of the desk
    def lever(x, y, lean, knob, r=.033, tall=.17, boot=.06):
        b = Vector((x, y, top + .004)); d = Vector((.0, lean, 1)).normalized(); p.lathe('black', [(boot, 0), (boot * .95, .018), (boot * .55, .035), (.018, .06)], b, 'Z', 16); p.rod('chrome', b + d * .04, b + d * tall, .010, 10); e = b + d * tall
        p.lathe(knob, [(r * .3, -r), (r * .8, -r * .6), (r, 0), (r * .8, r * .6), (r * .3, r)], e, 'Z', 16)
    p.box('trim', (.30, .26, .03), (-.98, 8.70, top + .012), .012, seg=2); lever(-1.05, 8.72, .35, 'red', .030, .15); lever(-.91, 8.70, -.2, 'black', .028, .13)   # train and loco brakes
    p.box('trim', (.24, .27, .035), (.06, 8.70, top + .014), .014, seg=2); p.lathe('black', [(.085, 0), (.085, .03), (.07, .04)], (.06, 8.72, top + .03), 'Z', 24); b = Vector((.06, 8.72, top + .085)); p.rod('chrome', b - Vector((0, 0, .03)), b, .02, 12); p.rod('black', b + Vector((-.10, -.03, .012)), b + Vector((.10, .03, .012)), .019, 12)
    p.box('chrome', (.10, .10, .008), (.29, 8.68, top + .006), .003); p.lathe('red', [(.018, 0), (.018, .022), (.036, .026), (.038, .040), (.022, .052)], (.29, 8.68, top + .008), 'Z', 20)
    p.box('black', (.07, .20, .045), (.52, 8.71, top + .028), .018, Matrix.Rotation(.15, 3, 'Z'), 3); p.box('black', (.055, .06, .035), (.535, 8.79, top + .058), .014, Matrix.Rotation(.15, 3, 'Z'), 2)   # radio handset
    q = [Vector((.54 + .018 * math.cos(k * 1.1), 8.60 - k * .004, top + .012 + .012 * math.sin(k * 1.1))) for k in range(34)]; [p.rod('black', a, b, .004, 4) for a, b in zip(q, q[1:])]
    p.box('cover', (.23, .31, .012), (-.42, 8.73, top + .012), .002, Matrix.Rotation(.10, 3, 'Z')); p.box('chrome', (.10, .02, .02), (-.437, 8.875, top + .022), .005, Matrix.Rotation(.10, 3, 'Z'))
    c = bmesh.new(); uv = c.loops.layers.uv.new('UVMap'); f = c.faces.new([c.verts.new((a * .105, b * .14, 0)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); [setattr(l[uv], 'uv', t) for l, t in zip(f.loops, ((.5, 0), (.75, 0), (.75, .25), (.5, .25)))]; p.add(c, Matrix.Translation((-.42, 8.725, top + .0195)) @ Matrix.Rotation(.10, 4, 'Z'), 'dials')
    p.lathe('chrome', [(.034, 0), (.036, .10), (.030, .11), (.030, .16), (.014, .17)], (.86, 8.74, top + .002), 'Z', 18); p.lathe('amber', [(.0365, .02), (.0365, .085)], (.86, 8.74, top + .002), 'Z', 18)   # flask
    p.lathe('chrome', [(.05, 0), (.05, .02), (.035, .035)], (0, 9.12, 3.36), 'Z', 16)
    # the driver's and assistant's chairs, backs just in view when looking round
    for x in (-.60, .75): soft(p, 'cloth', (.50, .48, .12), (x, 7.55, 1.55), None, .4, .1); soft(p, 'cloth', (.48, .12, .62), (x, 7.28, 1.92), Matrix.Rotation(-.12, 3, 'X'), .4, .1); p.rod('chrome', (x, 7.55, CF), (x, 7.55, 1.5), .04, 12)
    return p

# ---- Mumbai suburban train: seen from other trains, so kept light ----
def emu(front=False):
    p = Part(); H = 10.35
    half = [(1.52, .86, 'blue'), (1.62, 1.02, 'cream'), (1.62, 1.62, 'blue'), (1.62, 1.84, 'cream'), (1.62, 2.98, 'blue'), (1.60, 3.20, 'roof'), (1.50, 3.40, 'roof'), (1.22, 3.60, 'roof'), (.70, 3.74, 'roof'), (0, 3.78, 'roof')]
    prof = [(-x, z) for x, z, _ in half] + [(x, z) for x, z, _ in half[-2::-1]]; left = [m for *_, m in half[:-1]]; bands = left + left[::-1]
    end = H - (.55 if front else 0); sweep_body(p, prof, bands, 0, [-H + (end + H) * k / 20 for k in range(21)])
    doors = (-6.5, 0, 6.5) if not front else (-6.5, -.4, 5.6)
    for s in (-1, 1):
        for y in doors:                                                  # wide doorways, normally left open
            p.box('rubber', (.03, 1.42, 1.98), (s * 1.615, y, 2.02)); p.box('steel', (.05, .30, 1.94), (s * 1.622, y - .54, 2.02), .01); p.rod('steel', (s * 1.63, y + .1, 1.08), (s * 1.63, y + .1, 2.98), .022, 5)
            for d in (-.76, .76): p.box('steel', (.045, .06, 2.06), (s * 1.622, y + d, 2.02))
            p.box('steel', (.045, 1.58, .06), (s * 1.622, y, 3.03)); p.box('steel', (.16, 1.42, .03), (s * 1.60, y, .98))
        spans = [(-H + .3, doors[0] - .9), (doors[0] + .9, doors[1] - .9), (doors[1] + .9, doors[2] - .9), (doors[2] + .9, H - (2.0 if front else .3))]
        for a, b in spans:
            n = int((b - a) / 1.12)
            for k in range(n):
                y = (a + b) / 2 + (k - (n - 1) / 2) * 1.12; p.window(.96, .84, side(s, 1.622, y, 2.42), .08, .045, seg=2)
                for q in (-.14, 0, .14): p.box('steel', (.012, .86, .012), (s * 1.64, y, 2.32 + q))
        p.box('under', (.08, 2 * H - 1.2, .16), (s * 1.46, 0, .80))
        for y, w in ((-2.4, 2.2), (.6, 2.6), (3.0, 1.2)): p.box('under', (.66, w, .52), (s * 1.02, y, .52), .04)
    for y in (-8, -5, -2, 1, 4, 7): p.lathe('roof', [(.30, 0), (.32, .06), (.20, .14)], (0, y, 3.75), 'Z', 10)
    for e in (-1, 1):
        for a in (-1.4, 1.4):
            y = e * 7.2 + a; r = .47
            for x in (-.84, .84): p.lathe('steel', [(r + .025, -.045), (r + .025, -.02), (r, 0), (r, .09), (r - .08, .09), (.10, .05)] if x > 0 else [(.10, -.05), (r - .08, -.09), (r, -.09), (r, 0), (r + .025, .02), (r + .025, .045)], (x, y, RAIL + r), 'X', 14)
            p.rod('under', (-1.1, y, RAIL + r), (1.1, y, RAIL + r), .09, 6)
        for x in (-1.06, 1.06): p.box('under', (.14, 3.7, .20), (x, e * 7.2, .70), .04); p.box('under', (.16, .7, .34), (x, e * 7.2, .52), .05)
        if not (front and e > 0): p.box('rubber', (1.5, .22, 2.3), (0, e * (H + .10), 2.08), .04)
    if front:
        # The cab end leans back slightly behind a one-piece dark mask.
        c = bmesh.new(); rings = []
        for y, wide, low in ((end, 1, 0), (H - .22, .985, .01), (H - .05, .95, .03), (H, .90, .06)): rings.append([c.verts.new((x * wide, y - max(0, z - 1.9) * .16 * (y - end) / .55, .86 + low + (z - .86) * (1 - low))) for x, z in prof])
        for a, b in zip(rings, rings[1:]):
            for k in range(len(prof) - 1): c.faces.new((a[k], a[k + 1], b[k + 1], b[k])).material_index = MATS.index(bands[k] if bands[k] != 'cream' else 'blue')
        c.faces.new(rings[-1]).material_index = MATS.index('blue'); bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c)
        at = lambda z: H - max(0, z - 1.9) * .16; n = (0, 1, .16)
        p.window(2.42, 1.0, frame_at((0, at(2.55) + .012, 2.55), n), .16, .05, seg=3); p.box('rubber', (1.7, .05, .26), (0, at(3.26) - .02, 3.26), .02, Matrix.Rotation(.16, 3, 'X')); p.decal(1.5, .20, frame_at((0, at(3.26) + .012, 3.26), n), 0, 0, .5, .25)
        for x in (-.4, .5): p.rod('rubber', (x, at(2.1) + .05, 2.1), (x - .45, at(2.75) + .04, 2.75), .014, 4)
        p.box('cream', (2.7, .03, .16), (0, H + .004, 1.78), .01)
        for x in (-1, 1):
            p.box('rubber', (.52, .05, .22), (x * .98, H + .005, 1.42), .03); p.lathe('lamp', [(.085, 0), (.085, .02), (.05, .035)], (x * 1.10, H + .03, 1.42), 'Y', 12); p.lathe('tail', [(.07, 0), (.07, .02), (.04, .03)], (x * .86, H + .03, 1.42), 'Y', 10)
            for z in (1.25, 2.1): p.rod('steel', (x * 1.63, H - 1.45, z), (x * 1.63, H - 1.45, z + .7), .018, 5)
            p.window(.60, .72, side(x, 1.622, H - 1.0, 2.48), .07, .04, seg=2)
        p.box('under', (2.5, .10, .38), (0, H - .05, .62), .03); p.box('steel', (.28, .34, .30), (0, H + .10, .78), .05)
    return p
def emupanto():
    p = Part()
    def insulator(x, y, z, h): p.lathe('red', [(.05, 0), (.09, h * .3), (.05, h * .5), (.09, h * .8), (.05, h)], (x, y, z), 'Z', 7)
    panto(p, -4.6, 3.74, True, insulator, 1); return p

# ---- People: simple figures seen from a few metres. Colours are given to each one on the site ----
def flesh(p, mat, rings, n=9, side=None):
    """Joins ovals into a limb or body. Each ring: x, y, z, half-width, half-depth; level unless `side` gives the limb's direction."""
    c = bmesh.new(); r = []; n = round(n * FINE)
    for k, (x, y, z, a, b) in enumerate(rings):
        if side: d = (Vector(rings[min(k + 1, len(rings) - 1)][:3]) - Vector(rings[max(k - 1, 0)][:3])).normalized(); u = d.cross(Vector((0, 1, .01))).normalized() if abs(d.y) < .8 else Vector((1, 0, 0)); v = d.cross(u)
        else: u, v = Vector((1, 0, 0)), Vector((0, 1, 0))
        r.append([c.verts.new(Vector((x, y, z)) + u * a * math.cos(2 * math.pi * k2 / n) + v * b * math.sin(2 * math.pi * k2 / n)) for k2 in range(n)])
    for a, b in zip(r, r[1:]):
        for k in range(n): c.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    c.faces.new(r[0]); c.faces.new(r[-1]); bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c, None, mat)
def head(p, x, y, z, style, k=1):
    """z is the base of the neck."""
    at = lambda *q: [(x + a * k, y + b * k, z + c * k, d * k, e * k) for a, b, c, d, e in q]
    flesh(p, 'skin', at((0, -.005, -.04, .062, .060), (0, .0, .05, .052, .055), (0, .012, .075, .050, .062), (0, .026, .095, .056, .076), (0, .018, .15, .071, .092), (0, .010, .20, .076, .096), (0, .006, .25, .070, .088), (0, .0, .285, .045, .058)), 10)
    flesh(p, 'skin', at((0, .112, .150, .015, .012), (0, .124, .158, .013, .012), (0, .108, .195, .007, .008)), 5)
    flesh(p, 'hair', at((0, -.045, .09 if style != 'short' else .13, .058, .050), (0, -.034, .15, .079, .072), (0, -.024, .20, .085, .084), (0, -.004, .245, .083, .096), (0, .0, .285, .064, .076), (0, -.004, .308, .026, .032)), 10)
    for s in (-1, 1):
        ell(p, 'black', (x + s * .029 * k, y + .102 * k, z + .178 * k), (.011, .006, .0055), 5); ell(p, 'hair', (x + s * .030 * k, y + .104 * k, z + .200 * k), (.018, .006, .003), 5)
        if style == 'short': ell(p, 'skin', (x + s * .078 * k, y + .008, z + .165 * k), (.009, .017, .026), 5)
    ell(p, 'lip', (x, y + .103 * k, z + .118 * k), (.021, .007, .005), 5)
    if style == 'bun': flesh(p, 'hair', at((0, -.125, .13, .015, .015), (0, -.135, .15, .042, .038), (0, -.137, .175, .046, .042), (0, -.13, .205, .018, .018)), 7)
    if style == 'plait': flesh(p, 'hair', at((0, -.10, .16, .034, .030), (0, -.115, .05, .036, .028), (0, -.135, -.10, .030, .026), (0, -.14, -.26, .024, .020), (0, -.14, -.36, .008, .008)), 6)
def ell(p, mat, at, size, n=6):
    """A small rounded blob: an eye, an ear, a button."""
    x, y, z = at; a, b, c = size; flesh(p, mat, [(x, y, z + c * math.sin(t), a * math.cos(t), b * math.cos(t)) for t in (-1.35, -.75, 0, .75, 1.35)], n / FINE)
def arm(p, sleeve, pts, s, thick=1):
    a, b, c = (Vector(q) for q in pts); lerp = lambda u, v, t: tuple(u.lerp(v, t)); t = thick
    cut = .75 if sleeve == 'short' else 1
    up = lambda k, h: tuple(a + Vector((-s * k, 0, h)))
    flesh(p, 'top', [(*up(.045, .040), .016 * t, .030 * t), (*up(.022, .030), .036 * t, .048 * t), (*up(.004, .0), .050 * t, .056 * t), (*lerp(a, b, .3), .053 * t, .054 * t), (*lerp(a, b, cut), .047 * t, .048 * t)] + ([(*lerp(b, c, .5), .040, .040), (*lerp(b, c, .92), .036, .036)] if sleeve == 'long' else []), 7, True)
    flesh(p, 'skin', ([(*lerp(a, b, .7), .036, .038), (*b, .035, .036), (*lerp(b, c, .5), .031, .032)] if sleeve == 'short' else []) + [(*lerp(b, c, .9), .023, .026), (*c, .024, .036), (*lerp(b, c, 1.22), .022, .040), (*lerp(b, c, 1.38), .010, .020)], 6, True)
def torso(p, k=1, skirt=0, belly=0, hem=True):
    """Hips to shoulders, 0.86 to 1.45 m."""
    low = [(0, 0, .80 - skirt, .176 + skirt * .12, .122 + skirt * .10)] if hem else []
    flesh(p, 'top', low + [(0, 0, .88, .172 * k if hem else .15 * k, (.118 if hem else .10) + belly), (0, .006, .98, .152 * k, .108 + belly * 1.3), (0, .004, 1.10, .158 * k, .110 + belly), (0, 0, 1.24, .180 * k, .118), (0, -.006, 1.35, .184 * k, .105), (0, -.010, 1.415, .140 * k, .080), (0, -.008, 1.45, .070, .062)], 12)
def leg(p, s, y=0, wide=1, mat='bottom'):
    flesh(p, mat, [(s * .078, y * .1, .93, .066, .084), (s * .088, y * .2, .80, .080 * wide, .090 * wide), (s * .092, y * .5, .50, .060 * wide, .064 * wide), (s * .095, y * .8 - .006, .30, .056 * wide, .062 * wide), (s * .096, y - .012, .085, .050 * wide, .060 * wide)], 8)
    flesh(p, 'black', [(s * .098, y + .045, 0, .046, .130), (s * .098, y + .045, .035, .048, .132), (s * .097, y + .020, .075, .040, .085), (s * .096, y - .012, .105, .034, .042)], 8)
def man():
    p = Part(); torso(p, 1.04, belly=.012); leg(p, -1, .03); leg(p, 1, -.02); head(p, 0, -.01, 1.44, 'short')
    arm(p, 'short', ((-.205, -.01, 1.385), (-.255, -.035, 1.12), (-.245, .035, .88)), -1); arm(p, 'short', ((.205, -.01, 1.385), (.265, -.03, 1.13), (.200, .175, 1.10)), 1)
    p.box('black', (.034, .010, .075), (.175, .265, 1.14), .003, Matrix.Rotation(-.6, 3, 'X')); return p
def student():
    p = Part(); torso(p, .96); leg(p, -1, -.02, .92); leg(p, 1, .04, .92); head(p, 0, -.005, 1.44, 'short', .98)
    arm(p, 'long', ((-.192, -.01, 1.385), (-.235, -.04, 1.13), (-.175, .10, 1.0)), -1, .95); arm(p, 'long', ((.192, -.01, 1.385), (.235, -.05, 1.13), (.235, .02, .89)), 1, .95)
    soft(p, 'bag', (.30, .17, .44), (0, -.185, 1.20), None, .6, .15); soft(p, 'bag', (.22, .07, .20), (0, -.285, 1.10), None, .6, .1)
    for s in (-1, 1): flesh(p, 'black', [(s * .10, -.10, 1.41, .024, .008), (s * .105, .02, 1.435, .024, .008), (s * .115, .112, 1.32, .024, .008), (s * .125, .118, 1.18, .022, .008), (s * .14, .02, 1.02, .018, .008)], 5, True)
    return p
def saree():
    p = Part(); torso(p, .92, belly=.008, hem=False)
    # The draped skirt with front pleats, then the end carried over the left shoulder.
    c = bmesh.new(); r = []; n = 22
    for z, a, b in ((1.04, .150, .114), (.92, .172, .130), (.75, .180, .142), (.45, .172, .140), (.18, .186, .158), (.03, .205, .182)):
        fold = max(0, (1.0 - z)); r.append([c.verts.new(((a + .010 * fold * math.sin(q * 11)) * math.sin(q), (b + (.026 * fold * math.cos(q * 9) if math.cos(q) > .55 else .006 * fold * math.sin(q * 7))) * math.cos(q), z)) for q in (2 * math.pi * k / n for k in range(n))])
    for a, b in zip(r, r[1:]):
        for k in range(n): c.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c, None, 'bottom')
    path = [((.150, .075, 1.00), .10), ((.05, .128, 1.12), .11), ((-.055, .135, 1.27), .10), ((-.125, .075, 1.395), .085), ((-.140, -.02, 1.455), .078), ((-.135, -.105, 1.37), .085), ((-.130, -.145, 1.15), .095), ((-.130, -.165, .88), .105), ((-.130, -.170, .62), .11)]
    c = bmesh.new(); g = []
    for k, (q, w) in enumerate(path):
        q = Vector(q); d = (Vector(path[min(k + 1, 8)][0]) - Vector(path[max(0, k - 1)][0])).normalized(); out = Vector((q.x * .5, q.y, .55 if k == 4 else 0)).normalized(); u = d.cross(out).normalized(); g.append([c.verts.new(q + u * w * t + out * (.014 - .035 * t * t)) for t in (-1, -.5, 0, .5, 1)])
    for a, b in zip(g, g[1:]):
        for k in range(4): c.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    back = c.copy(); bmesh.ops.reverse_faces(back, faces=back.faces); p.add(c, None, 'bottom'); p.add(back, None, 'bottom')
    for s in (-1, 1): flesh(p, 'black', [(s * .085, .12, 0, .042, .09), (s * .085, .12, .03, .040, .085)], 7)
    head(p, 0, -.01, 1.43, 'bun', .96); arm(p, 'short', ((-.180, -.01, 1.37), (-.225, -.03, 1.12), (-.13, .13, 1.03)), -1, .9); arm(p, 'short', ((.180, -.01, 1.37), (.235, -.04, 1.12), (.225, .03, .90)), 1, .9)
    soft(p, 'bag', (.09, .26, .20), (.268, -.01, .76), None, .5, .1); p.rod('bag', (.255, -.06, .85), (.215, .0, 1.38), .010, 5); return p
def kurta():
    p = Part(); torso(p, .92, .26); leg(p, -1, .02, 1.05); leg(p, 1, -.02, 1.05); head(p, 0, -.01, 1.43, 'plait', .96)
    arm(p, 'long', ((-.180, -.01, 1.37), (-.225, -.04, 1.12), (-.215, .03, .89)), -1, .92); arm(p, 'long', ((.180, -.01, 1.37), (.240, -.03, 1.13), (.15, .15, 1.12)), 1, .92)
    for s in (-1, 1): flesh(p, 'bottom', [(s * .105, -.135, 1.00, .036, .012), (s * .105, -.118, 1.25, .040, .012), (s * .098, -.06, 1.425, .040, .014), (s * .088, .045, 1.415, .040, .014), (s * .080, .128, 1.25, .042, .012), (s * .090, .132, .95, .046, .010), (s * .092, .150, .72, .050, .008)], 6, True)
    return p
def sitting(woman=False):
    """Seated on something 0.45 m high; the origin is on the floor below the hips."""
    p = Part(); lift = -.42; q = Part(); k = .92 if woman else 1; torso(q, k, belly=.01, hem=False); head(q, 0, -.01, 1.44, 'bun' if woman else 'short', .96 if woman else 1)
    for s in (-1, 1): arm(q, 'short', ((s * .20 * k, -.01, 1.385), (s * .25 * k, .0, 1.14), (s * .13, .24, 1.03)), s, .9 if woman else 1)
    if woman: flesh(q, 'bottom', [(.13, .10, 1.02, .09, .014), (.04, .130, 1.12, .10, .014), (-.06, .130, 1.27, .095, .014), (-.125, .070, 1.40, .08, .014), (-.135, -.03, 1.455, .075, .014), (-.13, -.115, 1.36, .08, .014), (-.13, -.14, 1.05, .09, .012)], 6, True)
    q.bm.transform(Matrix.Translation((0, -.02, lift))); p.add(q.bm)
    if woman: flesh(p, 'bottom', [(0, -.10, .54, .165, .09), (0, .10, .54, .185, .09), (0, .34, .54, .175, .08), (0, .46, .48, .175, .075), (0, .48, .30, .180, .085), (0, .47, .06, .200, .110)], 12, True)
    for s in (-1, 1):
        if not woman: flesh(p, 'bottom', [(s * .085, -.08, .53, .088, .085), (s * .095, .08, .53, .086, .080), (s * .105, .30, .53, .070, .066), (s * .108, .42, .51, .060, .058), (s * .108, .455, .44, .056, .056), (s * .106, .45, .28, .054, .056), (s * .106, .44, .09, .050, .056)], 8, True)
        flesh(p, 'black', [(s * .108, .50, 0, .045, .13), (s * .108, .50, .035, .046, .13), (s * .107, .465, .10, .036, .05)], 8)
    return p
# ---- Passengers in the coach, seen from an arm's length ----
def turned(make, at, pitch=0, yaw=0, roll=0):
    """Builds something round the origin, then tips it and puts it in place."""
    q = Part(); make(q); q.bm.transform(Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(-pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Y')); return q
def hoop(p, mat, at, a, b, r, n=14, tip=0, arc=1):
    pts = [Vector(at) + Vector((a * math.sin(t), b * math.cos(t), tip * math.cos(t))) for t in (2 * math.pi * arc * (k / n - .5 * (arc < 1)) for k in range(n + 1))]
    for u, v in zip(pts, pts[1:]): p.rod(mat, u, v, r, 4)
def portrait(p, hair='hair', style='short', specs=False, tache=False, bindi=False, asleep=False, k=1):
    """A head on its neck; the origin is the base of the neck."""
    flesh(p, 'skin', [(0, -.008, -.06, .066, .060), (0, -.004, -.02, .055, .054), (0, .002, .04, .051, .054), (0, .012, .068, .050, .060), (0, .030, .084, .040, .060), (0, .033, .097, .052, .071), (0, .027, .120, .062, .081), (0, .020, .145, .069, .089), (0, .014, .170, .072, .092), (0, .012, .195, .074, .095), (0, .008, .225, .073, .092), (0, .002, .258, .064, .081), (0, 0, .285, .042, .055)], 11)
    flesh(p, 'skin', [(0, .098, .137, .010, .010), (0, .110, .143, .017, .014), (0, .117, .152, .012, .014), (0, .112, .170, .008, .011), (0, .102, .192, .007, .007)], 5)
    for s in (-1, 1):
        ell(p, 'skin', (s * .077, .004, .165), (.009, .018, .030), 8); ell(p, 'skin', (s * .012, .110, .145), (.008, .009, .006), 6)
        if asleep: ell(p, 'skin', (s * .030, .094, .177), (.016, .011, .010), 9); ell(p, 'hair', (s * .030, .102, .170), (.015, .004, .002), 7)
        else: ell(p, 'white', (s * .030, .0925, .176), (.0145, .0105, .0075), 9); ell(p, 'black', (s * .029, .0995, .176), (.0062, .0045, .0064), 7); ell(p, 'skin', (s * .030, .0935, .1845), (.017, .0115, .0042), 9); ell(p, 'hair', (s * .030, .1035, .1818), (.0155, .003, .0014), 7)
        for q in range(3): ell(p, hair, (s * (.018 + q * .012), .104 - q * .004, .198 + (.002 if q == 1 else 0)), (.009, .005, .0032), 5)
    ell(p, 'lip', (0, .104, .1225), (.021, .007, .0036), 8); ell(p, 'lip', (0, .103, .1155), (.017, .008, .0044), 8)
    if tache: [ell(p, hair, (s * .014, .1065, .131), (.018, .008, .0055), 7) for s in (-1, 1)]
    if bindi: ell(p, 'red', (0, .107, .207), (.0048, .003, .0048), 7)
    if specs:
        for s in (-1, 1): [p.rod('black', (s * .031 + .020 * math.sin(a), .114, .176 + .016 * math.cos(a)), (s * .031 + .020 * math.sin(a + .63), .114, .176 + .016 * math.cos(a + .63)), .0016, 4) for a in (q * .628 for q in range(10))]; p.rod('black', (s * .051, .113, .180), (s * .080, .0, .183), .0016, 4)
        p.rod('black', (-.011, .115, .180), (.011, .115, .180), .0016, 4)
    low = .125 if style == 'short' else .085
    flesh(p, hair, [(0, -.048, low, .056, .046), (0, -.038, .150, .077, .070), (0, -.030, .190, .082, .080), (0, -.022, .215, .084, .088), (0, -.012, .238, .083, .096), (0, -.006, .262, .077, .090), (0, -.004, .288, .058, .070), (0, -.006, .306, .030, .038)], 11)
    if style == 'short': [flesh(p, hair, [(s * .074, -.012, .150, .006, .012), (s * .076, .006, .185, .008, .022), (s * .074, .016, .215, .012, .034)], 5) for s in (-1, 1)]; ell(p, hair, (.018, .066, .258), (.050, .030, .018), 9)
    else:
        for s in (-1, 1): flesh(p, hair, [(s * .070, -.030, .120, .012, .030), (s * .074, -.006, .165, .013, .034), (s * .066, .034, .215, .020, .036), (s * .034, .060, .248, .034, .030)], 6); ell(p, 'gold', (s * .080, .014, .130), (.005, .005, .010), 6)
        if style == 'bun': ell(p, hair, (0, -.130, .165), (.046, .040, .044), 11); hoop(p, 'white', (0, -.118, .172), .050, .012, .007, 9, .040)
        else: [ell(p, hair, (.012 * (-1) ** q, -.105 - .004 * q, .100 - q * .042), (.026 - q * .0015, .022, .030), 7) for q in range(9)]; ell(p, 'red', (0, -.135, -.285), (.014, .014, .012), 6)
def hand(p, wrist, tip, s, curl=.5):
    """Palm, four fingers and a thumb, from the wrist towards `tip`."""
    w, t = Vector(wrist), Vector(tip); d = (t - w).normalized(); u = d.cross(Vector((0, 0, 1))).normalized(); n = u.cross(d)
    flesh(p, 'skin', [(*w, .021, .025), (*(w + d * .035), .016, .036), (*(w + d * .075), .013, .038), (*(w + d * .088), .010, .034)], 7, True)
    for q in range(4):
        a = w + d * .082 + u * (q - 1.5) * .0185; b = a + d * (.040 - .004 * abs(q - 1.5)) - n * .012 * curl; c = b + d * .026 * (1 - .5 * curl) - n * .030 * curl; p.rod('skin', a, b, .0088, 6); p.rod('skin', b, c, .0078, 6); ell(p, 'skin', c, (.0078, .0078, .0078), 6)
    a = w + d * .03 - u * s * .030; b = a + d * .038 - u * s * .016; p.rod('skin', a, b, .0098, 6); ell(p, 'skin', b, (.0095, .0095, .0095), 6)
def reach(p, s, elbow, wrist, tip, sleeve='short', k=1, curl=.5):
    a, b, c = Vector((s * .195 * k, -.01, 1.385)), Vector(elbow), Vector(wrist); L = lambda u, v, t: tuple(u.lerp(v, t)); cut = .72 if sleeve == 'short' else 1
    flesh(p, 'top', [(*(a + Vector((-s * .075, 0, .030))), .020, .030), (*(a + Vector((-s * .055, 0, .022))), .034 * k, .048), (*(a + Vector((-s * .034, 0, .008))), .044 * k, .055), (*(a + Vector((-s * .016, 0, -.014))), .048 * k, .057), (*L(a, b, .16), .049 * k, .056), (*L(a, b, .32), .048 * k, .053), (*L(a, b, .5), .047 * k, .050), (*L(a, b, cut), .050 * k, .050)] + ([(*L(b, c, .15), .043, .044), (*L(b, c, .5), .040, .040), (*L(b, c, .86), .034, .034), (*L(b, c, .93), .036, .036)] if sleeve == 'long' else []), 8, True)
    flesh(p, 'skin', ([(*L(a, b, .66), .038 * k, .040), (*L(a, b, .9), .035, .037), (*b, .035, .037), (*L(b, c, .3), .035, .036), (*L(b, c, .7), .027, .029)] if sleeve == 'short' else [(*L(b, c, .85), .024, .026)]) + [(*c, .021, .026)], 8, True); hand(p, c, tip, s, curl)
def rider(kind):
    """One seated passenger, as `sitting`: 0 on the phone, 1 in a sari, 2 reading the paper, 3 listening to music, 4 asleep, 5 with a book."""
    global FINE
    FINE = 1.6; p = Part(); q = Part(); woman = kind in (1, 3); k = .92 if woman else 1.02; sleeve = 'long' if kind in (2, 3, 5) else 'short'
    try:
        flesh(q, 'top', [(0, 0, .86, .155 * k, .110), (0, 0, .92, .166 * k, .124), (0, .010, .99, .154 * k, .118), (0, .010, 1.05, .152 * k, .114), (0, .008, 1.14, .164 * k, .116), (0, .004, 1.24, .180 * k, .118), (0, -.004, 1.33, .186 * k, .108), (0, -.008, 1.385, .168 * k, .092), (0, -.010, 1.425, .122 * k, .074), (0, -.008, 1.452, .068, .062)], 12)
        tip = dict([(0, (.42, -.06, 0)), (1, (.04, .30, 0)), (2, (.24, 0, 0)), (3, (.06, -.42, .05)), (4, (.16, .18, .30)), (5, (.38, .05, 0))])[kind]
        h = turned(lambda o: portrait(o, 'silver' if kind == 2 else 'hair', 'bun' if kind == 1 else 'plait' if kind == 3 else 'short', kind in (2, 5), kind in (0, 2, 4), kind == 1, kind == 4), (0, -.012, 1.455), *tip); h.bm.transform(Matrix.Diagonal((.97, .97, .97, 1)) if woman else Matrix()); q.add(h.bm)
        if not woman:                                          # collar, placket, buttons, pocket, belt
            for s in (-1, 1): q.box('top', (.060, .012, .034), (s * .036, .062, 1.437), .005, Matrix.Rotation(s * .5, 3, 'Y') @ Matrix.Rotation(-.5, 3, 'X'))
            flesh(q, 'top', [(0, -.006, 1.435, .066, .066), (0, -.006, 1.466, .061, .062)], 11)
            for z, y in ((1.37, .092), (1.28, .117), (1.19, .123), (1.10, .126), (1.01, .130)): q.box('top', (.030, .006, .096), (0, y, z), .002, Matrix.Rotation(.18 if z > 1.3 else 0, 3, 'X')); ell(q, 'white', (0, y + .005, z), (.0055, .003, .0055), 6)
            q.box('top', (.085, .006, .095), (.085, .104, 1.265), .004, Matrix.Rotation(-.42, 3, 'Z')); q.rod('black', (.095, .110, 1.27), (.095, .107, 1.335), .004, 5)
            if kind != 2: hoop(q, 'black', (0, .004, .925), .168 * k, .127, .014, 20); q.box('gold', (.040, .008, .030), (0, .136, .925), .003)
        if kind == 2:                                          # a waistcoat over the kurta
            for s in (-1, 1): flesh(q, 'bag', [(s * .088, .030, .93, .090, .104), (s * .090, .030, 1.05, .088, .102), (s * .094, .026, 1.20, .096, .104), (s * .098, .014, 1.33, .088, .098), (s * .080, 0, 1.41, .050, .076)], 9)
        if woman: hoop(q, 'gold', (0, .012, 1.432), .066, .070, .0035, 16, -.030); ell(q, 'gold', (0, .084, 1.395), (.009, .004, .011), 7)
        if kind in (1, 3):                                     # the end of the sari with its border, or a dupatta
            path = [((.150, .060, .92), .11), ((.10, .128, 1.03), .115), ((.03, .140, 1.14), .112), ((-.05, .136, 1.26), .10), ((-.118, .082, 1.385), .085), ((-.136, -.02, 1.452), .078), ((-.132, -.108, 1.37), .085), ((-.126, -.142, 1.16), .095), ((-.126, -.140, .93), .10)] if kind == 1 else [((-.105, -.135, 1.05), .055), ((-.105, -.118, 1.25), .055), ((-.094, -.055, 1.425), .05), ((-.072, .060, 1.405), .05), ((-.028, .124, 1.30), .055), ((.028, .124, 1.30), .055), ((.072, .060, 1.405), .05), ((.094, -.055, 1.425), .05), ((.105, -.118, 1.25), .055), ((.105, -.135, 1.05), .055)]
            e = len(path) - 1; c = bmesh.new(); g = []; cols = (-1, -.84, -.4, 0, .4, .84, 1)
            for i, (o, w) in enumerate(path):
                o = Vector(o); d = (Vector(path[min(i + 1, e)][0]) - Vector(path[max(0, i - 1)][0])).normalized(); out = Vector((o.x * .5, o.y, .55 if o.z > 1.4 else 0)).normalized(); u = d.cross(out).normalized(); g.append([c.verts.new(o + u * w * t + out * (.016 - .030 * t * t + .004 * (j % 2))) for j, t in enumerate(cols)])
            for a, b in zip(g, g[1:]):
                for j in range(6): c.faces.new((a[j], b[j], b[j + 1], a[j + 1])).material_index = MATS.index('gold' if j in (0, 5) else 'bottom')
            back = c.copy(); bmesh.ops.reverse_faces(back, faces=back.faces); q.add(c); q.add(back)
        # arms and what the hands hold
        if kind == 0:
            reach(q, -1, (-.245, .02, 1.13), (-.085, .215, 1.07), (-.02, .29, 1.12), sleeve, k, .8); reach(q, 1, (.245, .02, 1.13), (.085, .215, 1.07), (.02, .29, 1.12), sleeve, k, .8); r = Matrix.Rotation(-.75, 3, 'X'); q.box('black', (.076, .009, .155), (0, .292, 1.145), .004, r); q.box('paper', (.068, .002, .140), Vector((0, .292, 1.145)) + r @ Vector((0, -.0055, 0)), 0, r)
            hoop(q, 'black', (-.095, .200, 1.072), .026, .026, .006, 10); q.box('silver', (.030, .030, .010), (-.100, .196, 1.100), .004)
        if kind == 1:
            reach(q, -1, (-.235, .05, 1.12), (-.11, .245, 1.045), (.0, .33, 1.045), sleeve, k); reach(q, 1, (.235, .05, 1.12), (.11, .255, 1.055), (.0, .34, 1.055), sleeve, k); soft(q, 'bag', (.27, .14, .20), (.0, .30, .945), None, .45, .1); hoop(q, 'bag', (0, .30, 1.035), .07, .012, .007, 9)
            for s in (-1, 1): [hoop(q, 'gold' if i % 2 else 'red', (s * (.135 + i * .010), .212 - i * .012, 1.063 + i * .004), .029, .029, .0032, 9) for i in range(4)]
        if kind == 2:
            reach(q, -1, (-.27, .06, 1.15), (-.225, .275, 1.14), (-.205, .36, 1.19), sleeve, k, .9); reach(q, 1, (.27, .06, 1.15), (.225, .275, 1.14), (.205, .36, 1.19), sleeve, k, .9)
            for s in (-1, 1):
                r = Matrix.Rotation(s * .22, 3, 'Z') @ Matrix.Rotation(-.18, 3, 'X'); o = Vector((s * .125, .375, 1.215)); q.box('paper', (.255, .003, .36), o, 0, r)
                for f in (-1, 1): q.box('black', (.20, .002, .022), o + r @ Vector((0, f * .0025, .145)), 0, r); q.box('silver', (.10, .002, .085), o + r @ Vector((-.055, f * .0025, .070)), 0, r); [q.box('silver', (.10 if i < 4 else .21, .002, .007), o + r @ Vector((.06 if i < 4 else 0, f * .0025, .105 - i * .025)), 0, r) for i in range(11)]
        if kind == 3:
            reach(q, -1, (-.235, .03, 1.12), (-.10, .225, 1.03), (-.03, .32, 1.03), sleeve, k); reach(q, 1, (.235, .03, 1.12), (.10, .220, 1.04), (.03, .30, 1.08), sleeve, k, .8); r = Matrix.Rotation(-.8, 3, 'X'); q.box('black', (.072, .009, .150), (.02, .305, 1.10), .004, r); q.box('paper', (.064, .002, .135), Vector((.02, .305, 1.10)) + r @ Vector((0, -.0055, 0)), 0, r)
            for s in (-1, 1): [q.rod('white', a, b, .0018, 4) for a, b in (((s * .070, .02, 1.60), (s * .050, .115, 1.42)), ((s * .050, .115, 1.42), (0, .135, 1.28)))]
            q.rod('white', (0, .135, 1.28), (.02, .29, 1.06), .0018, 4)
        if kind == 4: reach(q, -1, (-.235, .07, 1.13), (.03, .190, 1.135), (.13, .185, 1.15), sleeve, k, .3); reach(q, 1, (.235, .08, 1.11), (-.03, .215, 1.105), (-.13, .205, 1.12), sleeve, k, .3)
        if kind == 5:
            reach(q, -1, (-.245, .02, 1.12), (-.14, .225, 1.06), (-.10, .32, 1.09), sleeve, k, .8); reach(q, 1, (.245, .02, 1.12), (.14, .225, 1.06), (.10, .32, 1.09), sleeve, k, .8)
            for s in (-1, 1): r = Matrix.Rotation(-s * .20, 3, 'Y') @ Matrix.Rotation(.55, 3, 'X'); o = Vector((s * .072, .315, 1.10)); q.box('red', (.145, .215, .006), o - r @ Vector((0, 0, .008)), .002, r); q.box('paper', (.136, .205, .012), o, .003, r); [q.box('silver', (.10, .004, .001), o + r @ Vector((0, .08 - i * .018, .0065)), 0, r) for i in range(9)]
        q.bm.transform(Matrix.Translation((0, -.02, -.42))); p.add(q.bm)
        if kind == 1:                                          # the sari over the knees, falling in pleats
            flesh(p, 'bottom', [(0, -.10, .54, .165, .09), (0, .02, .545, .180, .094), (0, .14, .545, .186, .092), (0, .30, .545, .180, .084), (0, .42, .525, .176, .078), (0, .485, .45, .174, .078), (0, .490, .30, .178, .084), (0, .485, .16, .188, .094), (0, .48, .05, .200, .108)], 13, True); hoop(p, 'gold', (0, .48, .060), .202, .110, .011, 24)
            for i in range(7): p.rod('bottom', ((i - 3) * .030, .560, .43), ((i - 3) * .038, .585, .07), .010, 5)
        for s in (-1, 1):
            if kind != 1: flesh(p, 'bottom', [(s * .085, -.10, .53, .090, .086), (s * .092, .04, .535, .092, .084), (s * .100, .18, .535, .084, .076), (s * .106, .32, .532, .072, .067), (s * .108, .42, .520, .064, .062), (s * .109, .468, .470, .060, .060), (s * .108, .470, .38, .057, .060), (s * .107, .455, .25, .055, .060), (s * .106, .445, .12, .052, .060), (s * .106, .445, .085, .055, .064)], 9, True)
            x = s * .108
            if kind in (1, 2, 3): flesh(p, 'skin', [(x, .46, .035, .032, .050), (x, .47, .055, .030, .060), (x, .45, .10, .026, .034)], 8); flesh(p, 'skin', [(x, .53, .022, .036, .070), (x, .53, .045, .030, .062)], 9); flesh(p, 'black', [(x, .505, 0, .045, .125), (x, .505, .020, .045, .125)], 10); p.rod('black', (x - .038, .53, .02), (x, .55, .060), .007, 5); p.rod('black', (x + .038, .53, .02), (x, .55, .060), .007, 5)
            else: flesh(p, 'white' if kind == 5 else 'black', [(x, .505, 0, .047, .132), (x, .505, .024, .049, .135)], 11); flesh(p, 'black' if kind != 5 else 'silver', [(x, .505, .024, .046, .130), (x, .500, .048, .043, .118), (x, .475, .078, .038, .080), (x, .455, .105, .036, .052)], 11); [p.rod('white', (x - .020, .525 + i * .018, .080 - i * .010), (x + .020, .525 + i * .018, .080 - i * .010), .003, 4) for i in range(3)]
        return p
    finally: FINE = 1
def distant():
    p = Part(); flesh(p, 'bottom', [(0, 0, 0, .10, .10), (0, 0, .5, .13, .09), (0, 0, .9, .17, .12)], 5); flesh(p, 'top', [(0, 0, .86, .18, .12), (0, 0, 1.30, .24, .12), (0, 0, 1.45, .10, .07)], 6)
    flesh(p, 'skin', [(0, .01, 1.45, .05, .05), (0, .02, 1.60, .075, .09), (0, .0, 1.70, .06, .07)], 5); flesh(p, 'hair', [(0, -.03, 1.58, .08, .07), (0, -.01, 1.70, .08, .09), (0, 0, 1.755, .04, .05)], 5); return p
def walkbody():
    p = Part(); torso(p, 1.0); flesh(p, 'bottom', [(0, 0, .84, .150, .105), (0, 0, .94, .158, .112)], 10); head(p, 0, .0, 1.44, 'short'); return p
def walkleg(): p = Part(); leg(p, 0, 0); return p
def walkarm(): p = Part(); arm(p, 'short', ((0, 0, 1.385), (0, -.02, 1.12), (0, .09, .90)), 1); return p

def light(make):
    def build():
        global LIGHT
        LIGHT = True
        try: return make()
        finally: LIGHT = False
    return build
def icf():
    """Blue coach of the older kind, with barred open windows."""
    p = Part(); H = 10.65
    half = [(1.52, .82, 'blue'), (1.62, 1.0, 'blue'), (1.62, 1.86, 'cream'), (1.62, 2.86, 'blue'), (1.61, 3.10, 'roof'), (1.50, 3.34, 'roof'), (1.18, 3.60, 'roof'), (.62, 3.77, 'roof'), (0, 3.82, 'roof')]
    prof = [(-x, z) for x, z, _ in half] + [(x, z) for x, z, _ in half[-2::-1]]; left = [m for *_, m in half[:-1]]; sweep_body(p, prof, left + left[::-1], 0, [-H + 2 * H * k / 8 for k in range(9)])
    for s in (-1, 1):
        for k in range(12):
            y = (k - 5.5) * 1.42; p.window(.92, .72, side(s, 1.622, y, 2.36), .06, .045, ring='steel')
            for q in (-.17, 0, .17): p.box('steel', (.012, .84, .014), (s * 1.638, y, 2.36 + q))
        for e in (-1, 1):
            y = e * 9.75; p.box('rubber', (.02, .04, 2.0), (s * 1.622, y - .42, 1.98)); p.box('rubber', (.02, .04, 2.0), (s * 1.622, y + .42, 1.98)); p.window(.44, .60, side(s, 1.624, y, 2.46), .06, .04)
            for a in (-.52, .52): p.rod('steel', (s * 1.68, y + a, 1.3), (s * 1.68, y + a, 2.4), .018)
            for k in range(2): p.box('steel', (.22, .7, .03), (s * 1.46, y, .72 - k * .22))
        for y, w in ((-2.6, 2.2), (.6, 1.6), (3.0, 1.4)): p.box('under', (.6, w, .5), (s * 1.08, y, .54))
        p.box('under', (.10, 2 * H - .3, .18), (s * 1.44, 0, .82))
    for y in range(-9, 10, 3): p.lathe('roof', [(.20, 0), (.22, .06), (.12, .13)], (0, y, 3.80), 'Z', 14)
    for e in (-1, 1): bogie(p, e * 7.2, (-1.45, 1.45), .915, .40); p.box('rubber', (1.4, .30, 2.2), (0, e * (H + .12), 2.05))
    return p
def boxn():
    """Open wagon heaped with coal."""
    p = Part(); H = 4.95; p.box('louvre', (3.10, 2 * H, 2.05), (0, 0, 2.02)); p.box('under', (2.4, 2 * H - .2, .22), (0, 0, .90))
    for s in (-1, 1):
        p.box('louvre', (.12, 2 * H + .06, .12), (s * 1.55, 0, 3.02)); p.box('louvre', (.12, 2 * H + .06, .14), (s * 1.55, 0, 1.05))
        for k in range(9): p.box('louvre', (.10, .13, 1.95), (s * 1.58, (k - 4) * 1.21, 2.02))
    for e in (-1, 1):
        bogie(p, e * 3.25, (-1.0, 1.0), 1.0, .42); p.box('steel', (.26, .5, .26), (0, e * (H + .2), .90)); [p.box('louvre', (.12, .10, 1.95), (x, e * (H + .03), 2.02)) for x in (-1.0, 0, 1.0)]
    rnd = random.Random(5); nx, ny = 5, 12; c = bmesh.new(); g = [[c.verts.new((-1.48 + 2.96 * i / nx, -H + .08 + (2 * H - .16) * j / ny, 2.98 if i in (0, nx) or j in (0, ny) else 3.16 + .28 * rnd.random())) for i in range(nx + 1)] for j in range(ny + 1)]
    for a, b in zip(g, g[1:]):
        for i in range(nx): c.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    p.add(c, None, 'black'); return p

# ---- Vande Bharat trainset: written to its own file, vande.glb.gz ----
# The orange and grey livery: a taupe sill, an orange line below the dark band of windows, a dark roof.
VSEC = [(1.46, .62, 'under'), (1.60, .82, 'sand'), (1.625, 1.02, 'sand'), (1.63, 1.26, 'sand'), (1.63, 1.60, 'livery'), (1.63, 1.94, 'blue'), (1.63, 2.45, 'blue'), (1.62, 2.98, 'blue'), (1.59, 3.20, 'livery'), (1.49, 3.42, 'livery'), (1.30, 3.60, 'roof'), (1.00, 3.73, 'roof'), (.66, 3.81, 'roof'), (.33, 3.845, 'roof'), (0, 3.855, 'roof')]
def vbody():
    prof = [(-x, z) for x, z, _ in VSEC] + [(x, z) for x, z, _ in VSEC[-2::-1]]; left = [m for *_, m in VSEC[:-1]]; return prof, left + left[::-1]
def vbside(p, y0, y1, doors, panes, coach):
    """Doors, sealed windows and skirts between two points along the car."""
    for s in (-1, 1):
        for y in panes: p.window(1.62, .82, side(s, 1.632, y, 2.45), .10, .035, ring='rubber')
        for y in doors:
            p.box('grey', (.02, 1.02, 2.08), (s * 1.628, y, 2.02), .006); p.window(.52, .92, side(s, 1.642, y, 2.40), .08, .03)
            for a in (-.54, .54): p.box('rubber', (.03, .03, 2.12), (s * 1.63, y + a, 2.02))
            p.box('rubber', (.03, 1.10, .03), (s * 1.63, y, 3.08)); p.box('steel', (.14, .9, .04), (s * 1.62, y, .93), .01); p.box('amber', (.015, .5, .07), (s * 1.642, y, 3.20))
        for a, b in coach: p.box('grey', (.05, b - a, .50), (s * 1.52, (a + b) / 2, .42), .02); [p.box('rubber', (.012, .9, .02), (s * 1.548, a + (k + .7) * (b - a) / 3, .36 + q * .06)) for k in range(3) for q in range(3)]
def vbroof(p, ys):
    for y in ys:
        p.box('grey', (2.1, 3.1, .20), (0, y, 3.86), .08, seg=2)
        for d in (-.8, .8): p.lathe('rubber', [(.34, 0), (.34, .02), (.30, .03)], (0, y + d, 3.955), 'Z', 16); [p.box('steel', (.64, .02, .012), (0, y + d, 3.99), rot=Matrix.Rotation(a, 3, 'Z')) for a in (0, 1.047, 2.094)]
def vbcoach():
    p = Part(); H = 11.62; prof, bands = vbody(); sweep_body(p, prof, bands, 0, [-H + 2 * H * k / 22 for k in range(23)], 'grey')
    vbside(p, -H, H, (-9.9, 9.9), [(k - 3.5) * 2.12 for k in range(8)], [(-5.3, -1.8), (-1.6, 1.6), (1.8, 5.3)]); vbroof(p, (-7.6, 0, 7.6)); [p.box('livery', (.02, .42, 2.28), (s * 1.626, e * 8.95, 2.10), .004) for s in (-1, 1) for e in (-1, 1)]; p.box('under', (2.5, 2 * H - .8, .34), (0, 0, .62), .03)
    for s in (-1, 1): p.decal(3.0, .257, side(s, 1.636, 0, 1.43), 0, .75, .75, 1); p.decal(1.0, .25, side(s, 1.636, 8.0, 1.43), .5, .5, .75, .75)
    for e in (-1, 1):
        bogie(p, e * 7.45, (-1.28, 1.28), .92, .36); p.box('rubber', (2.6, .20, 2.7), (0, e * (H + .06), 2.12), .06)
        for x in (-1.05, 1.05): p.lathe('tail', [(.07, 0), (.07, .03), (.04, .045)] if e > 0 else [(.04, -.045), (.07, -.03), (.07, 0)], (x, e * H, 3.30), 'Y', 10)
    return p
def vbfront():
    """The driving car: a raked windscreen in a black mask above a blunt orange bumper, with an orange sweep over the cab side."""
    p = Part(); B, N = -10.35, 10.55; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
    top = lambda y: 3.855 - 1.62 * (max(0, y - 5.7) / 3.95) ** 1.45 if y < 9.65 else 2.235 - .30 * ((y - 9.65) / .9) ** 1.6
    wide = lambda y, u: 1 - .27 * (max(0, y - 6.6) / (N - 6.6)) ** 2.2 - .13 * sm(6.4, 9.6, y) * u
    low = lambda y: .62 - .24 * sm(6.5, 9.3, y)
    def at(y, x, z):
        u = (z - .62) / 3.235; e = math.sqrt(max(0, 1 - max(0, (y - 9.80) / (N - 9.80)) ** 2.8)); e = .34 + .66 * e   # a blunt front with rounded edges
        return (x * wide(y, u) * e, y, 1.10 + (low(y) + u * (top(y) - low(y)) - 1.10) * e)
    def skin(s, y, z):
        """Point and outward direction on the side of the nose, for a height on the straight body."""
        x = next(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(VSEC, VSEC[1:]) if a[1] <= z <= b[1]); o, dy, dz = (Vector(at(*q)) for q in ((y, s * x, z), (y + .05, s * x, z), (y, s * x, z + .05)))
        n = (dy - o).cross(dz - o).normalized(); return o, n if n.x * s > 0 else -n
    # The skin is laid out flat first, as distance along the car and round the section from the roof's middle line, so that
    # the edges of the paint can be cut into it as clean lines. Then it is bent to shape.
    arc = [(0, 0, 3.855)]
    for (xa, za, _) in VSEC[-2::-1]: arc.append((arc[-1][0] + math.hypot(xa - arc[-1][1], za - arc[-1][2]), xa, za))
    def section(a):
        t = min(abs(a), arc[-1][0]); q, w = next((q, w) for q, w in zip(arc, arc[1:]) if t <= w[0] + 1e-9); f = (t - q[0]) / (w[0] - q[0]); return math.copysign(q[1] + (w[1] - q[1]) * f, a or 1), q[2] + (w[2] - q[2]) * f
    ring = lambda z: next(q[0] + (w[0] - q[0]) * (q[2] - z) / (q[2] - w[2]) for q, w in zip(arc, arc[1:]) if q[2] >= z >= w[2])
    half = sorted({round(v, 4) for q, w in zip(arc, arc[1:]) for v in (q[0], (q[0] + w[0]) / 2, w[0])}); rows = [-a for a in half[:0:-1]] + half
    ys = sorted({round(y, 4) for y in [B + (5.0 - B) * k / 10 for k in range(11)] + [5.0 + .2 * k for k in range(22)] + [5.75, 6.5, 6.9, 9.22, 9.52, 9.92] + [9.4 + (N - 9.4) * math.sin(math.pi / 2 * k / 16) for k in range(17)]})
    mask = lambda y: 1.30 + .20 * (y - 6.5); pane = lambda y: 1.10 + .19 * (y - 6.9); sweep_ = lambda y: mask(y) + .62; chin = lambda a: 9.30 - .55 * (a - ring(1.94))   # edges, as lines on the flat skin
    c = bmesh.new(); grid = [[c.verts.new((a, y, 0)) for a in rows] for y in ys]
    for g, h in zip(grid, grid[1:]):
        for k in range(len(rows) - 1): c.faces.new((g[k], g[k + 1], h[k + 1], h[k]))
    for f in (mask, pane, sweep_):
        for s in (-1, 1):
            o = Vector((s * f(7), 7, 0)); d = Vector((s * f(8), 8, 0)) - o; bmesh.ops.bisect_plane(c, geom=c.verts[:] + c.edges[:] + c.faces[:], dist=1e-4, plane_co=o, plane_no=Vector((d.y, -d.x, 0)))
    for s in (-1, 1):
        o = Vector((s * 3, chin(3), 0)); d = Vector((s * 4, chin(4), 0)) - o; bmesh.ops.bisect_plane(c, geom=c.verts[:] + c.edges[:] + c.faces[:], dist=1e-4, plane_co=o, plane_no=Vector((d.y, -d.x, 0)))
    def paint(a, y):
        a = abs(a); z = section(a)[1]
        if z < .82: return 'under'
        if y > 9.52: return 'sand' if y < 9.92 and .07 < a < 1.95 else 'livery'
        if 6.9 < y < 9.22 and a < pane(y): return 'glass'
        if y > 6.5 and a < mask(y): return 'rubber'
        if y > 6.5 and a < sweep_(y): return 'livery'
        if y > 5.75 and y <= 6.5: return 'roof' if a < 1.30 else 'livery' if a < mask(y) + .62 else paint(a, 5)
        if a > ring(1.94) and y > chin(a): return 'livery'
        if y > 5.75 and z < 1.94: return 'sand'
        return next(m for (_, zb, m), (_, zt, _) in zip(VSEC, VSEC[1:]) if zb <= z <= zt)
    for f in c.faces: m = f.calc_center_median(); f.material_index = MATS.index(paint(m.x, m.y))
    edge = half[-1]; sills = [sorted((v for v in c.verts if abs(v.co.x - q * edge) < 1e-3), key=lambda v: v.co.y) for q in (-1, 1)]
    for v in c.verts: v.co = at(v.co.y, *section(v.co.x))
    c.faces.new(sills[0] + sills[1][::-1]).material_index = MATS.index('under')
    tip = [v for v in c.verts if v.co.y > N - 1e-4]; tip.sort(key=lambda v: math.atan2(v.co.z - 1.2, v.co.x)); c.faces.new(tip).material_index = MATS.index('livery')
    bmesh.ops.recalc_face_normals(c, faces=c.faces); p.add(c); p.box('grey', (3.2, .04, 3.1), (0, B, 2.2))
    vbside(p, B, 5, (-8.6, 5.2), [-6.4 + k * 2.12 for k in range(5)], [(-4.4, -1.4), (-1.2, 2.2)]); vbroof(p, (-7.4, 1.2)); p.box('under', (2.5, 16.6, .34), (0, -1.6, .62), .03); [p.box('livery', (.02, .42, 2.28), (s * 1.626, 4.32, 2.10), .004) for s in (-1, 1)]
    for s in (-1, 1):
        o, n = skin(s, 6.75, 2.38); p.window(.92, .60, frame_at(o + n * .012, n), .16, .035); p.decal(2.4, .206, side(s, 1.636, -1.4, 1.43), 0, .75, .75, 1); p.decal(.92, .92, side(s, 1.636, 3.55, 2.45), .75, 0, 1, 1)
        o, n = skin(s, 9.36, 2.42); q = frame_at(o + n * .02, n)                          # twin lamps in a long black housing, below the corner of the windscreen
        p.window(.74, .25, q, .11, .03, 'black')
        for d in (-.20, .04): c = bmesh.new(); c.faces.new([c.verts.new((.08 * math.cos(t * math.pi / 8), .08 * math.sin(t * math.pi / 8), 0)) for t in range(16)]); p.add(c, q @ Matrix.Translation((d * s, 0, .02)), 'lamp')
        o, n = skin(s, 9.72, 1.35); p.window(.46, .08, frame_at(o + n * .012, n), .035, .012, 'tail')
        o, n = skin(s, 6.75, 1.45); p.decal(1.9, .163, frame_at(o + n * .012, n), 0, .75, .75, 1)
        x = s * .62; p.rod('steel', (x, 5.75, 3.78), (x, 5.75, 4.02), .03, 6); p.lathe('black', [(.05, -.16), (.06, .05), (.13, .20), (.11, .17)], (x, 5.75, 4.06), 'Y', 14)   # horns
    for x in (-.5, .45): p.rod('rubber', (x * .9, 9.28, top(9.28) + .04), (x * .9 - .35, 8.2, top(8.2) + .03), .016, 5)
    p.box('under', (2.1, .9, .46), (0, 9.55, .44), .06)
    for y in (-6.4, 5.4): bogie(p, y, (-1.28, 1.28), .92, .36)
    p.box('rubber', (2.6, .20, 2.7), (0, B - .08, 2.12), .06)
    def insulator(x, y, z, h): p.lathe('red', [(.05, 0), (.09, h * .3), (.05, h * .5), (.09, h * .8), (.05, h)], (x, y, z), 'Z', 8)
    panto(p, -3.1, 3.84, True, insulator, 1); return p

def finish(p, name):
    bmesh.ops.triangulate(p.bm, faces=[f for f in p.bm.faces if len(f.verts) > 4]); me = bpy.data.meshes.new(name); p.bm.to_mesh(me); p.bm.free()
    for m in MATS: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    for f in me.polygons: f.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(52 if name.startswith('vb') else 32)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def shade(o, room=False):
    """Ambient shade per vertex: how much sky and surroundings each corner can see, ground included."""
    me = o.data; vs = [v.co.copy() for v in me.vertices]; tree = BVHTree.FromPolygons(vs, [list(f.vertices) for f in me.polygons if MATS[f.material_index] != 'clear']); layer = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); dirs = []
    for k in range(28):
        z = 1 - (k + .5) / 28; a = k * 2.39996; r = math.sqrt(1 - z * z); dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    cache = {}; count = len(me.loops); normals = [0.0] * (count * 3); me.corner_normals.foreach_get('vector', normals); corner = [0] * count; me.loops.foreach_get('vertex_index', corner); out = [1.0] * (count * 4)
    for f in me.polygons:
        c = f.center
        for li in f.loop_indices:
            vi = corner[li]; n = Vector(normals[li * 3:li * 3 + 3]); key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1)); g = cache.get(key)
            if g is None:
                q = n.to_track_quat('Z', 'Y'); start = vs[vi].lerp(c, .04) + n * .012; total = 0
                if room:
                    near = sky = 0
                    for d in dirs:
                        hit = tree.ray_cast(start, q @ d, 30); sky += hit[0] is None; near += 1 if hit[0] is None else min(1, hit[3] / .55) ** .7
                    total = (.55 * near / len(dirs) + .45 * min(1, 3.2 * sky / len(dirs))) * len(dirs)
                for d in () if room else dirs:
                    w = q @ d; hit = tree.ray_cast(start, w, 1.6); s = 1 if hit[0] is None else min(1, hit[3] / 1.6) ** .8
                    if w.z < 0: s = min(s, .35 + .65 * min(1, (start.z + .1) / max(.05, -w.z) / 2.2))
                    total += s
                g = cache[key] = (.16 + .84 * total / len(dirs)) ** .62
            out[li * 4:li * 4 + 3] = (g, g, g)
    layer.data.foreach_set('color_srgb', out)

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []; vande = 'vande' in sys.argv
    for name, make in (('vbcoach', vbcoach), ('vbfront', vbfront)) if vande else (('coach', coach), ('loco', loco), ('saloon', saloon), ('seat', seat), ('cab', cab), ('emu', emu), ('emufront', lambda: emu(True)), ('emupanto', emupanto), ('passloco', light(loco)), ('passcoach', light(icf)), ('passwagon', light(boxn)),
                       ('personman', man), ('personstudent', student), ('personsaree', saree), ('personkurta', kurta), ('personsitting', sitting), ('personsittingwoman', lambda: sitting(True)), *((f'rider{k}', lambda k=k: rider(k)) for k in range(6)), ('personfar', distant), ('walkbody', walkbody), ('walkleg', walkleg), ('walkarm', walkarm)): o = finish(make(), name); shade(o, name in ('saloon', 'cab')); objs.append(o); print(name, sum(len(f.vertices) - 2 for f in o.data.polygons), 'triangles')
    if 'saloon' in sys.argv or 'cab' in sys.argv: return inside(objs, sys.argv[-1])
    if 'preview' in sys.argv: return preview(objs)
    path = os.path.join(ROOT, 'public/models/vande.glb' if vande else 'public/models/train.glb'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
    raw = rounded_off(open(path, 'rb').read()); open(path + '.gz', 'wb').write(gzip.compress(raw, 9, mtime=0)); os.remove(path); print(len(raw), '->', os.path.getsize(path + '.gz'))
def rounded_off(raw):
    """Drops digits nobody can see (a quarter of a millimetre, a 256th of a shade), so that the file packs smaller. People have no lettering, so no texture places."""
    import json, struct, array
    n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); o = 28 + n; b = bytearray(raw[o:]); done = set()
    for m in j['meshes']:
        for p in m['primitives']:
            for kind, k in p['attributes'].items():
                if k in done: continue
                done.add(k); c = j['accessors'][k]; v = j['bufferViews'][c['bufferView']]; s = v.get('byteOffset', 0); e = s + v['byteLength']
                if c['componentType'] == 5126:
                    f = array.array('f', bytes(b[s:e])); q = dict(POSITION=4096, NORMAL=128).get(kind, 4096)
                    b[s:e] = array.array('f', [0.0] * len(f) if kind == 'TEXCOORD_0' and m['name'].startswith(('person', 'rider', 'walk')) else [round(x * q) / q for x in f]).tobytes()
                elif c['componentType'] == 5123 and kind == 'COLOR_0': b[s:e] = array.array('H', [round(x / 257) * 257 for x in array.array('H', bytes(b[s:e]))]).tobytes()
    return raw[:o] + bytes(b)
def preview(objs):
    vb = 'vande' in sys.argv; col = dict(livery=(.88, .13, .01) if vb else (.62, .045, .02), sand=(.25, .23, .19) if vb else (.80, .52, .20), grey=(.42, .44, .45), louvre=(.30, .025, .015), blue=(.035, .04, .045) if vb else (.03, .11, .30), cream=(.75, .72, .62), roof=(.07, .08, .085) if vb else (.32, .34, .35), rubber=(.015,) * 3, glass=(.02, .03, .035), steel=(.35, .36, .37), under=(.05, .05, .052), lamp=(1, .95, .8), tail=(.5, .01, .01), copper=(.45, .2, .09), decal=(.9, .8, .3), red=(.35, .05, .03), skin=(.36, .19, .11), hair=(.02, .016, .014), top=(.55, .30, .08), bottom=(.10, .16, .33), black=(.03, .03, .03), bag=(.25, .06, .05))
    for k, c in col.items():
        m = bpy.data.materials[k]; b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        if b is None: m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .1 if k == 'glass' else .35; b.inputs['Metallic'].default_value = 1 if k in ('steel', 'copper') else 0
    by = {o.name: o for o in objs}
    for o in objs: o.hide_render = o.name not in ('coach', 'loco', 'vbcoach', 'vbfront')
    if 'emu' in sys.argv:
        by['emufront'].location.y = -.6; by['emu'].location.y = by['emupanto'].location.y = -21.9
        for o in objs: o.hide_render = not o.name.startswith('emu')
    objs[0].location.y = -22.6; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 5; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = 1100, 560
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .9, 1); sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.7, .5, .4); s.collection.objects.link(sun)
    if 'pass' in sys.argv:
        for o in objs: o.hide_render = not o.name.startswith('pass')
        by['passcoach'].location.y = -21.5; by['passwagon'].location = (-5, 2, 0)
    if 'people' in sys.argv:
        for o in objs: o.hide_render = not o.name.startswith('person')
        for k, n in enumerate(('personsittingwoman', 'personfar', 'personsaree', 'personkurta', 'personsitting')): by[n].location = ((k - 2) * .85, 0, RAIL); by[n].rotation_euler = (0, 0, (.5, 2.6, .3, -.5, .7)[k])
        objs[0].location.y = 0
    if 'riders' in sys.argv:
        for o in objs: o.hide_render = not (o.name.startswith('rider') or o.name == 'seat')
        for k in range(6): by[f'rider{k}'].location = ((k - 2.5) * .62, .04, RAIL + .08); by[f'rider{k}'].rotation_euler = (0, 0, 0)
        objs[0].location.y = 0; by['seat'].location = (2.3, .0, RAIL)
        for k, c in dict(cloth=(.05, .12, .28), cloth2=(.12, .24, .45), cover=(.75, .72, .64), trim=(.2, .21, .22), chrome=(.6, .6, .6), panel=(.6, .6, .55), white=(.85, .85, .82), lip=(.35, .10, .09), gold=(.75, .48, .12), paper=(.8, .8, .76), silver=(.45, .45, .46), red=(.5, .03, .03), green=(.05, .3, .12)).items(): bpy.data.materials[k].use_nodes = True; bpy.data.materials[k].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, RAIL)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam
    for i, (a, t, f) in enumerate((((-6.2, 16.8, 2.5), (-.3, 7.6, 2.2), 27), ((9, -12, 3.2), (0, -17.5, 1.9), 26), ((9, 13, 9), (0, 2, 2.5), 26), ((.2, 5.6, 1.6), (0, 0, .95), 40), ((.5, 4.2, 1.7), (.45, 0, .82), 36), ((-.55, 1.7, 1.35), (-.62, 0, 1.0), 42), ((3.4, 1.9, 1.7), (2.3, 0, .7), 45))):
        if str(i) not in sys.argv and any(q in sys.argv for q in '0123456'): continue
        cam.location = a; cam.rotation_euler = (Vector(t) - Vector(a)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; s.render.filepath = os.path.join(sys.argv[-1], f'p{i}.png'); bpy.ops.render.render(write_still=True)
def inside(objs, folder):
    by = {o.name: o for o in objs}; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = 946, 570
    col = dict(panel=(.62, .60, .54), trim=(.20, .21, .22), cloth=(.05, .12, .28), cover=(.75, .72, .64), floor=(.16, .16, .17), light=(1, 1, .9), black=(.02, .02, .022), chrome=(.55, .56, .57), dials=(.8, .8, .75), green=(.03, .30, .12), amber=(.8, .35, .03), bag=(.09, .05, .04), clear=(1, 1, 1), red=(.45, .03, .02), rubber=(.02, .02, .02), glass=(.05, .07, .08), decal=(.9, .5, .1))
    for k, c in col.items():
        m = bpy.data.materials[k]; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .25 if k == 'chrome' else .5; b.inputs['Metallic'].default_value = k == 'chrome'
        if k == 'clear': b.inputs['Alpha'].default_value = .03
        if k == 'light': b.inputs['Emission Color'].default_value = (1, .95, .85, 1); b.inputs['Emission Strength'].default_value = 4
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.6, .75, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.6
    for n in by: by[n].hide_render = n not in ('saloon', 'seat', 'cab')
    for k in range(-1, 7):
        for x in (-1.0, 1.0): q = by['seat'].copy(); q.location = (x, 2.42 + k * .98, FLOOR); s.collection.objects.link(q)
    by['seat'].hide_render = True; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.sensor_fit = 'VERTICAL'; cam.data.clip_start = .05
    for name, at, to, fov in (('saloon', (.50, 2.50, 2.36), (25, 18.8, 1.4), 1.0), ('cab', (-.50, 8.02, 2.60), (-.50, 73, 1.2), .95)):
        if name not in sys.argv: continue
        by['cab'].hide_render = name != 'cab'; by['saloon'].hide_render = name == 'cab'
        for o in s.collection.objects:
            if o.name.startswith('seat.'): o.hide_render = name == 'cab'
        cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = fov; s.render.filepath = os.path.join(folder, 'in-' + name + '.png'); bpy.ops.render.render(write_still=True)
if __name__ == '__main__': main()
