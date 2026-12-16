"""Builds the Wanderers stadium shell in Blender and exports it for the website.

Usage (with Blender's Python module, bpy):
    python build_stadium.py <stadium.json> <textures dir> <output dir> [--quick] [--render]

Writes to the output dir:
    stadium_env.glb  stands, suites, roofs, grass banks, field, buildings, floodlight masts
                     and surroundings, with ambient occlusion baked in Cycles (second UV set)
    seat_ao.bin      one byte per seat (0-255): how much open sky each seat sees, so the
                     website can shade chairs and crowd under roofs to match
    preview.jpg      a Cycles render of the model (only with --render)

Coordinates: the website is Y-up in metres. Points here are written in website
coordinates and converted with W(); the glTF exporter turns Blender's Z-up back to Y-up.
"""
import json
import math
import os
import random
import sys

import bpy  # must come before bmesh and mathutils
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = [a for a in sys.argv[1:] if not a.startswith('--')]
DATA, TEX, OUT = args[0], args[1], args[2]
QUICK = '--quick' in sys.argv
RENDER = '--render' in sys.argv
os.makedirs(OUT, exist_ok=True)

D = json.load(open(DATA))
DEG = math.pi / 180
PITCH = 32.6 * D['K']
FA, FB, PA = 83.6, 59.9, 25.4 * DEG
PU = (math.cos(PA), math.sin(PA))
S = D['seats']   # x, y, z, yaw, block, row, seat, status, gate, price, rowIdx
B = D['blocks']
rnd = random.Random(11)


def W(x, y, z):
    """Website (x, y-up, z) to Blender (x, -z, z-up)."""
    return Vector((x, -z, y))


def P2W(u, v):
    """Pitch coordinates (u along the pitch, v across) to website x, z."""
    return (u * PU[0] - v * PU[1], u * PU[1] + v * PU[0])


# ---------------------------------------------------------------- materials
def img(name, colour=True):
    im = bpy.data.images.load(os.path.join(TEX, name), check_existing=True)
    im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    return im


MATS = {
    # name: base texture, normal map, uv scale in metres (u, v), colour or tint, roughness, metalness
    'Concrete':   dict(tex='concrete.jpg', nrm='concrete_n.jpg', sc=(4, 4), rough=.9),
    'Exterior':   dict(tex='exterior.jpg', nrm='exterior_n.jpg', sc=(8, 32), rough=.85),
    'Deck':       dict(tex='deck.jpg', sc=(3, 3), rough=.85),
    'Render':     dict(tex='concrete.jpg', nrm='concrete_n.jpg', sc=(4, 4), tint=(1.08, 1.07, 1.05), rough=.85),
    'Nosing':     dict(col=(.86, .70, .08), rough=.6),
    'Steel':      dict(col=(.70, .73, .76), rough=.35, metal=.85),
    'DarkSteel':  dict(col=(.10, .11, .12), rough=.5, metal=.5),
    'Roof':       dict(tex='roof.jpg', nrm='roof_n.jpg', sc=(4, 4), tint=(.86, .86, .86), rough=.45, metal=.15),
    'Canopy':     dict(col=(.86, .86, .84), rough=.6),
    'SuiteFloor': dict(col=(.30, .25, .21), rough=.8),
    'Facade':     dict(tex='facade.jpg', sc=(16, 14.4), rough=.25, metal=.4),
    'Glass':      dict(col=(.50, .64, .72), rough=.05, metal=.3),
    'Lawn':       dict(tex='lawn.jpg', sc=(4, 4), rough=1),
    'Terrace':    dict(tex='terrace.jpg', nrm='terrace_n.jpg', sc=(4, 4), rough=.9),
    'Field':      dict(tex='field.jpg', rough=.95),
    'Pitch':      dict(tex='pitch.jpg', rough=1),
    'Paving':     dict(tex='paving.jpg', nrm='paving_n.jpg', sc=(6, 6), rough=.9),
    'Asphalt':    dict(tex='asphalt.jpg', sc=(6, 6), rough=.9),
    'Fairway':    dict(tex='lawn.jpg', sc=(5, 5), tint=(1.15, 1.25, 1.0), rough=1),
    'Sand':       dict(col=(.85, .78, .58), rough=1),
    'White':      dict(col=(.93, .93, .91), rough=.6),
    'Leaves':     dict(col=(1, 1, 1), rough=.9),
    'Bark':       dict(col=(.10, .075, .05), rough=1),
    'CarPaint':   dict(col=(1, 1, 1), rough=.3, metal=.5),
    'CarGlass':   dict(col=(.05, .06, .07), rough=.1, metal=.4),
    'Tyre':       dict(col=(.04, .04, .04), rough=.9),
}


def make_mat(name, sp):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = sp.get('rough', .8)
    bsdf.inputs['Metallic'].default_value = sp.get('metal', 0)
    if 'tex' in sp:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img(sp['tex'])
        if 'tint' in sp:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1
            mix.inputs[7].default_value = (*sp['tint'], 1)
            nt.links.new(t.outputs['Color'], mix.inputs[6])
            nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
        else:
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*sp['col'], 1)
    if 'nrm' in sp:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img(sp['nrm'], False)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = 0.8
        nt.links.new(t.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m


# ---------------------------------------------------------------- mesh builder
class MB:
    """Collects faces with per-corner UVs and a material name, then becomes one object."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.mats = []

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def face(self, pts, mat, uvs=None, hint=None):
        """pts in website coordinates. hint: a Blender-space direction the face should point along."""
        vs = [W(*p) for p in pts]
        if hint is not None:
            n = Vector((0, 0, 0))
            for i in range(len(vs)):  # Newell's method
                a, b = vs[i], vs[(i + 1) % len(vs)]
                n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if n.dot(hint) < 0:
                vs.reverse()
                pts = pts[::-1]
                if uvs:
                    uvs = uvs[::-1]
        try:
            f = self.bm.faces.new([self.bm.verts.new(v) for v in vs])
        except ValueError:
            return
        f.material_index = self.mi(mat)
        if uvs is None:
            uvs = world_uv(pts, mat, f.normal)
        for lp, uv in zip(f.loops, uvs):
            lp[self.uv].uv = uv

    def quad(self, a, b, c, d, mat, uvs=None, hint=None):
        self.face([a, b, c, d], mat, uvs, hint)

    def box(self, cx, cy, cz, w, h, d, yaw, mat, top=None, skip=()):
        """Box centred on (cx, cy, cz), w along local x, h up, d along local z, turned by yaw (website rotation.y).
        skip: faces nobody can see ('bottom', 'back'); leaving them out keeps the shading bake for visible ones."""
        cs, sn = math.cos(yaw), math.sin(yaw)

        def p(x, y, z):
            return (cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs)
        x, y, z = w / 2, h / 2, d / 2
        c = [p(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        C = Vector((cx, -cz, cy))
        names = {(0, 4, 5, 1): 'bottom', (0, 2, 6, 4): 'back'}
        for idx in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            if names.get(idx) in skip:
                continue
            pts = [c[i] for i in idx]
            mid = sum((W(*q) for q in pts), Vector()) / 4
            self.face(pts, top if (top and idx == (2, 3, 7, 6)) else mat, hint=mid - C)

    def tube(self, a, b, r, mat, seg=8, r2=None):
        """Cylinder from a to b (website coordinates); r2 tapers it."""
        A, Bv = W(*a), W(*b)
        ax = (Bv - A).normalized()
        t = ax.orthogonal().normalized()
        s = ax.cross(t)
        r2 = r if r2 is None else r2
        ring = lambda c, rr: [c + (t * math.cos(i / seg * 2 * math.pi) + s * math.sin(i / seg * 2 * math.pi)) * rr for i in range(seg)]
        ra, rb = ring(A, r), ring(Bv, r2)
        L = (Bv - A).length
        for i in range(seg):
            j = (i + 1) % seg
            vs = [ra[i], ra[j], rb[j], rb[i]]
            try:
                f = self.bm.faces.new([self.bm.verts.new(v) for v in vs])
            except ValueError:
                continue
            if f.normal.dot(((ra[i] + ra[j]) / 2) - A) < 0:
                f.normal_flip()
            f.material_index = self.mi(mat)
            sc = MATS[mat].get('sc', (4, 4))
            for lp, uv in zip(f.loops, [(i / seg, 0), (j / seg, 0), (j / seg, L / sc[1]), (i / seg, L / sc[1])]):
                lp[self.uv].uv = uv

    def obj(self, coll):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(bpy.data.materials[m])
        ob = bpy.data.objects.new(self.name, me)
        coll.objects.link(ob)
        for p in me.polygons:
            p.use_smooth = False
        return ob


def world_uv(pts, mat, n):
    """Real-world texture scale: planar from above for flat faces, wrapped horizontally for walls."""
    su, sv = MATS[mat].get('sc', (4, 4))
    if abs(n.z) > 0.7:
        return [(p[0] / su, -p[2] / sv) for p in pts]
    t = Vector((-n.y, n.x, 0))
    t = t.normalized() if t.length > 1e-6 else Vector((1, 0, 0))
    return [((W(*p).x * t.x + W(*p).y * t.y) / su, p[1] / sv) for p in pts]


def clean(P):
    return [p for i, p in enumerate(P) if math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-3]


def ccw(P):
    """True if the polygon runs anticlockwise in Blender's XY plane (website z is flipped)."""
    a = 0
    for i in range(len(P)):
        x0, z0 = P[i - 1]
        x1, z1 = P[i]
        a += x0 * (-z1) - x1 * (-z0)
    return a > 0


def prism(mb, poly, hf, top=None, wall=None, base=0.0, top_uv=None):
    """Polygon footprint with a sloped top (heights from hf) and vertical walls down to base."""
    P = clean(poly)
    if len(P) < 3:
        return
    H = [hf(p) for p in P]
    if top:
        mb.face([(p[0], h, p[1]) for p, h in zip(P, H)], top,
                [top_uv(p) for p in P] if top_uv else None, hint=Vector((0, 0, 1)))
    if wall:
        k = 1 if ccw(P) else -1
        for i in range(len(P)):
            j = (i + 1) % len(P)
            a, b = P[i], P[j]
            # outward in Blender space for an anticlockwise polygon is (dy, -dx)
            A, Bv = W(a[0], 0, a[1]), W(b[0], 0, b[1])
            d = Bv - A
            out = Vector((d.y, -d.x, 0)) * k
            mb.quad((a[0], base, a[1]), (b[0], base, b[1]), (b[0], H[j], b[1]), (a[0], H[i], a[1]), wall, hint=out)


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
for n, sp in MATS.items():
    make_mat(n, sp)
lv = bpy.data.materials['Leaves'].node_tree
ca = lv.nodes.new('ShaderNodeVertexColor')
ca.layer_name = 'Col'
lv.links.new(ca.outputs['Color'], lv.nodes['Principled BSDF'].inputs['Base Color'])
coll = bpy.context.scene.collection
objs = {}

# ---- stands: concrete bowl, stepped decks, aisle steps, parapets
stands = MB('Stands')
base = MB('StandsBase')  # hidden under the decks, or too small to bake: no shading map
suites = MB('Suites')
glass = MB('Glass')
for sc in D['secs']:
    fx, fz = sc['front']
    ox, oz = sc['out']
    dep = lambda p: (p[0] - fx) * ox + (p[1] - fz) * oz
    hf = lambda p, sc=sc, dep=dep: max(0.15, sc['H0'] + max(0, dep(p)) / PITCH * sc['ris'] - sc['ris'] - 0.12)
    P = clean(sc['poly'])
    if not sc['suite']:
        prism(base, P, hf, 'Concrete', None)
        prism(stands, P, hf, None, 'Exterior')
        # parapet along the front edge, with glass and a handrail on raised tiers
        mn = min(dep(p) for p in P)
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]
            if max(dep(a), dep(b)) > mn + 0.6:
                continue
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if L < 0.5:
                continue
            mx, mz = (a[0] + b[0]) / 2 - ox * 0.12, (a[1] + b[1]) / 2 - oz * 0.12
            yaw = math.atan2(b[0] - a[0], b[1] - a[1]) - math.pi / 2
            y0 = hf(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
            top = sc['H0'] + (0.35 if sc['H0'] > 4 else 0.95)
            stands.box(mx, (y0 + top) / 2, mz, L + 0.2, top - y0, 0.24, yaw, 'Concrete')
            if sc['H0'] > 4:
                g0, g1 = top, top + 0.75
                glass.quad((a[0] - ox * .12, g0, a[1] - oz * .12), (b[0] - ox * .12, g0, b[1] - oz * .12),
                           (b[0] - ox * .12, g1, b[1] - oz * .12), (a[0] - ox * .12, g1, a[1] - oz * .12), 'Glass',
                           [(0, 0), (1, 0), (1, 1), (0, 1)])
                stands.tube((a[0] - ox * .12, g1 + .05, a[1] - oz * .12), (b[0] - ox * .12, g1 + .05, b[1] - oz * .12), .045, 'Steel', 6)
        continue
    # hospitality suites: carpeted floor, glazed box, canopy
    prism(suites, P, hf, 'SuiteFloor', 'Exterior')
    top = sc['maxh'] + 3.1
    mn = min(dep(p) for p in P)
    prism(suites, P, lambda p: top, 'Canopy', None)
    prism(suites, P, lambda p: top, None, 'Facade', base=top - 0.45)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        if max(dep(a), dep(b)) < mn + 1.5:
            continue
        glass.quad((a[0], hf(a), a[1]), (b[0], hf(b), b[1]), (b[0], top - .45, b[1]), (a[0], top - .45, a[1]), 'Glass',
                   [(0, 0), (1, 0), (1, 1), (0, 1)])
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, int(L / 1.6))
        for k in range(n + 1):
            t = k / n
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            y0 = hf(a) + (hf(b) - hf(a)) * t
            suites.box(x, (y0 + top - .45) / 2, z, .07, top - .45 - y0, .07, math.atan2(b[0] - a[0], b[1] - a[1]), 'DarkSteel')

# stepped decks under every row, matching the chairs exactly
rows = D['rows']
by_block = {}
for ri, r in enumerate(rows):
    by_block.setdefault(r[6], []).append(ri)
rise_of = {}
for bi, rs in by_block.items():
    hs = sorted(rows[i][4] for i in rs)
    diffs = sorted(b - a for a, b in zip(hs, hs[1:]) if b - a > 0.05)
    rise_of[bi] = diffs[len(diffs) // 2] if diffs else 0.34
seats_by_row = {}
for i, s in enumerate(S):
    seats_by_row.setdefault(s[10], []).append(i)
for ri, r in enumerate(rows):
    ax, az, bx, bz, h, yaw, bi = r
    fx, fz = math.sin(yaw), math.cos(yaw)
    L = math.hypot(bx - ax, bz - az) + 0.7
    cx, cz = (ax + bx) / 2 - fx * (PITCH / 2 - 0.36), (az + bz) / 2 - fz * (PITCH / 2 - 0.36)
    mat = 'SuiteFloor' if B[bi]['suite'] else 'Deck'
    stands.box(cx, h - 0.6, cz, L, 1.2, PITCH + 0.02, yaw, 'Concrete', top=mat, skip=('bottom', 'back'))
    if B[bi]['suite']:
        continue
    # aisles: gaps in the row get a half step and yellow nosing
    rs = seats_by_row.get(ri, [])
    if len(rs) < 2:
        continue
    dx, dz = bx - ax, bz - az
    dl = math.hypot(dx, dz) or 1
    dx, dz = dx / dl, dz / dl
    ts = sorted((S[i][0] - ax) * dx + (S[i][2] - az) * dz for i in rs)
    rise = rise_of[bi]
    for t0, t1 in zip(ts, ts[1:]):
        gap = t1 - t0
        if gap < 0.95:
            continue
        w = gap - 0.5
        tm = (t0 + t1) / 2
        px, pz = ax + dx * tm, az + dz * tm
        # half step on the back half of the tread
        hx, hz = px - fx * 0.225, pz - fz * 0.225
        stands.box(hx, h + rise / 4, hz, w, rise / 2, 0.39, yaw, 'Concrete', top='Deck', skip=('bottom', 'back'))
        for off, y in ((0.33, h), (-0.06, h + rise / 2)):
            base.box(px + fx * off, y + 0.004, pz + fz * off, w, 0.012, 0.06, yaw, 'Nosing', skip=('bottom',))

# ---- general admission: grass banks and open terraces
ga = MB('GA')
for g in D['ga']:
    P = clean(g['poly'])
    cx = sum(p[0] for p in P) / len(P)
    cz = sum(p[1] for p in P) / len(P)
    L = math.hypot(cx, cz)
    ox, oz = cx / L, cz / L
    ds = [p[0] * ox + p[1] * oz for p in P]
    mn, mx = min(ds), max(ds)
    grass = 'Grass' in g['name'] or 'Kent' in g['name']
    rise = 4.5 if grass else 7.5
    hf = lambda p, mn=mn, mx=mx, ox=ox, oz=oz, grass=grass, rise=rise: (0.25 if grass else 1.2) + rise * ((p[0] * ox + p[1] * oz) - mn) / (mx - mn)
    uv = lambda p, mn=mn, ox=ox, oz=oz: ((p[0] * oz - p[1] * ox) / 4, ((p[0] * ox + p[1] * oz) - mn) / 4)
    prism(ga, P, hf, 'Lawn' if grass else 'Terrace', 'Lawn' if grass else 'Concrete', top_uv=uv)

# ---- roofs over the shaded stands: sheeted membrane on steel trusses
roofs = MB('Roofs')
steel = MB('RoofSteel')


def roof(stand):
    ss = [s for s in S if B[s[4]]['stand'] == stand]
    sx = sum(s[0] / math.hypot(s[0], s[2]) for s in ss)
    sz = sum(s[2] / math.hypot(s[0], s[2]) for s in ss)
    m = math.atan2(sz, sx)
    Wb = 1.5
    bins = {}
    for s in ss:
        a = math.atan2(s[2], s[0]) - m
        a = math.atan2(math.sin(a), math.cos(a)) / DEG
        k = math.floor(a / Wb)
        r = math.hypot(s[0], s[2])
        b = bins.setdefault(k, dict(n=0, rmin=1e9, rmax=0, h=0))
        b['n'] += 1
        if not B[s[4]]['suite']:
            b['rmin'] = min(b['rmin'], r)
        b['rmax'] = max(b['rmax'], r)
        b['h'] = max(b['h'], s[1])
    ok = lambda k: k in bins and bins[k]['n'] > 4 and bins[k]['rmin'] < 1e9
    ks = sorted(k for k in bins if ok(k))

    def sm(k, f):
        v = [bins[k + d][f] for d in range(-2, 3) if ok(k + d)]
        return sum(v) / len(v)
    prev = None
    arc = 0.0
    for idx, k in enumerate(ks):
        a = m + (k + .5) * Wb * DEG
        ri, ro, h = sm(k, 'rmin') + 5, sm(k, 'rmax') + 2, sm(k, 'h')
        yi, yo = h + 9, h + 5.5
        I = (ri * math.cos(a), yi, ri * math.sin(a))
        O = (ro * math.cos(a), yo, ro * math.sin(a))
        if prev and k - prev['k'] == 1:
            pI, pO = prev['I'], prev['O']
            seg = math.dist(pI, I)
            u0, u1 = arc / 4, (arc + seg) / 4
            roofs.quad(pI, pO, O, I, 'Roof', [(u0, 0), (u0, math.dist(pI, pO) / 4), (u1, math.dist(I, O) / 4), (u1, 0)], hint=Vector((0, 0, 1)))
            dn = lambda p: (p[0], p[1] - 0.25, p[2])
            roofs.quad(dn(pI), dn(pO), dn(O), dn(I), 'Canopy', hint=Vector((0, 0, -1)))
            # fascia along the leading edge
            c = W(0, 0, 0)
            out = W(I[0], 0, I[2]) - c
            steel.quad(pI, I, (I[0], I[1] - 1.4, I[2]), (pI[0], pI[1] - 1.4, pI[2]), 'Steel', hint=-out)
            steel.quad(pO, O, (O[0], O[1] - 0.6, O[2]), (pO[0], pO[1] - 0.6, pO[2]), 'Steel', hint=out)
            # purlins under the sheeting
            for t in (0.2, 0.4, 0.6, 0.8):
                q0 = [pI[j] + (pO[j] - pI[j]) * t for j in range(3)]
                q1 = [I[j] + (O[j] - I[j]) * t for j in range(3)]
                q0[1] -= 0.45
                q1[1] -= 0.45
                steel.tube(tuple(q0), tuple(q1), 0.12, 'Steel', 4)
            arc += seg
        if idx % 4 == 0:
            # column, a trussed rafter and tension rods above the roof
            steel.tube((O[0], 0, O[2]), (O[0], yo + .6, O[2]), .45, 'Steel', 12)
            top0, top1 = (O[0], yo - .35, O[2]), (I[0], yi - .35, I[2])
            bot0, bot1 = (O[0], yo - 1.6, O[2]), (I[0], yi - 1.8, I[2])
            steel.tube(top0, top1, .16, 'Steel', 6)
            steel.tube(bot0, bot1, .16, 'Steel', 6)
            n = 7
            for j in range(n):
                t0, t1 = j / n, (j + 1) / n
                lerp = lambda p, q, t: tuple(p[i] + (q[i] - p[i]) * t for i in range(3))
                steel.tube(lerp(bot0, bot1, t0), lerp(top0, top1, t1 if j % 2 == 0 else t0), .07, 'Steel', 5)
                steel.tube(lerp(top0, top1, t1 if j % 2 == 0 else t0), lerp(bot0, bot1, t1), .07, 'Steel', 5)
            mid = tuple((O[i] + I[i]) / 2 for i in range(3))
            mid = (mid[0], (yo + yi) / 2 + 4.5, mid[2])
            steel.tube((O[0], yo + .6, O[2]), mid, .09, 'Steel', 6)
            steel.tube(mid, I, .09, 'Steel', 6)
        prev = dict(k=k, I=I, O=O)


for st in ('Unity Stand', 'Memorial Stand', 'Centenary Pavilion'):
    roof(st)

# ---- field: oval, square, pitch strip, rope and the walkway round the boundary
field = MB('Field')
RX = FA - 2.5
FW, FH = 4096, 3072
RZ_img = RX * FH / FW


def field_uv(x, z):
    return ((x + RX) / (2 * RX), 1 - (z + RZ_img) / (2 * RZ_img))


N = 160
ell = lambda a, b, t: (a * math.cos(t), b * math.sin(t))
pts = [ell(FA - 2.5, FB - 2.5, i / N * 2 * math.pi) for i in range(N)]
field.face([(x, 0.03, z) for x, z in pts], 'Field', [field_uv(x, z) for x, z in pts], hint=Vector((0, 0, 1)))
for (a0, b0, a1, b1, mat, y) in ((FA - 2.5, FB - 2.5, FA + 2, FB + 2, 'Lawn', 0.03), (FA + 2, FB + 2, FA + 9, FB + 9, 'Paving', 0.02)):
    for i in range(N):
        t0, t1 = i / N * 2 * math.pi, (i + 1) / N * 2 * math.pi
        p = [ell(a0, b0, t0), ell(a0, b0, t1), ell(a1, b1, t1), ell(a1, b1, t0)]
        field.face([(x, y, z) for x, z in p], mat, hint=Vector((0, 0, 1)))
c = [P2W(u, v) for u, v in ((-11, -1.8), (11, -1.8), (11, 1.8), (-11, 1.8))]
field.face([(x, 0.06, z) for x, z in c], 'Pitch', [(0, 1), (0, 0), (1, 0), (1, 1)], hint=Vector((0, 0, 1)))
ropes = [ell(FA - 12, FB - 10, i / 240 * 2 * math.pi) for i in range(240)]
for i in range(240):
    a, b = ropes[i], ropes[(i + 1) % 240]
    field.tube((a[0], 0.1, a[1]), (b[0], 0.1, b[1]), 0.1, 'White', 6)

# ---- pavilion and change rooms, rebuilt with glazed facades, parapets and plant
bld = MB('Buildings')


def building(x0, x1, z0, z1, h, y=0.0):
    pl = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    prism(bld, pl, lambda p: y + h, 'Concrete', 'Facade', base=y)
    prism(bld, [(x0 - .4, z0 - .4), (x1 + .4, z0 - .4), (x1 + .4, z1 + .4), (x0 - .4, z1 + .4)], lambda p: y + h + .7, 'Concrete', 'Render', base=y + h)
    prism(bld, [(x0 - .4, z0 - .4), (x1 + .4, z0 - .4), (x1 + .4, z1 + .4), (x0 - .4, z1 + .4)], lambda p: y + .6, None, 'Render', base=y)
    for k in range(int((x1 - x0) / 9)):
        cx = x0 + 4 + k * 9 + rnd.random() * 2
        cz = z0 + (z1 - z0) * (.3 + rnd.random() * .4)
        bld.box(cx, y + h + 1.3, cz, 3 + rnd.random() * 2, 1.2, 2 + rnd.random(), 0, 'Steel')


building(5.9, 40.6, -123, -105, 7.5)
building(1.2, 33.5, -105, -96, 6.2)
bld.box(17.35, 3.3, -95.1, 32.3, 0.25, 1.9, 0, 'Concrete')
glass.quad((1.2, 3.42, -94.2), (33.5, 3.42, -94.2), (33.5, 4.5, -94.2), (1.2, 4.5, -94.2), 'Glass', [(0, 0), (1, 0), (1, 1), (0, 1)])

# ---- floodlight masts (the lamp heads stay in the website so they can light up at night)
masts = MB('Masts')
mast_xz = []
allR = [(math.atan2(s[2], s[0]), math.hypot(s[0], s[2])) for s in S]
allR += [(math.atan2(p[1], p[0]), math.hypot(p[0], p[1])) for g in D['ga'] for p in g['poly']]
for ad in (-152, -92, -38, 18, 72, 142):
    a = ad * DEG
    r = math.hypot(FA * math.cos(a), FB * math.sin(a)) + 30
    for b, rr in allR:
        if abs(math.atan2(math.sin(b - a), math.cos(b - a))) < 6 * DEG:
            r = max(r, rr)
    r += 12
    x, z = r * math.cos(a), r * math.sin(a)
    mast_xz.append((x, z))
    masts.tube((x, 0, z), (x, 67.5, z), 2.2, 'Steel', 16, r2=1.0)
    masts.tube((x, -0.2, z), (x, 1.2, z), 3.2, 'Concrete', 16)
    for y in (64.6, 65.6):
        masts.tube((x, y, z), (x, y + .25, z), 3.4, 'DarkSteel', 16)
    for k in range(12):
        t = k / 12 * 2 * math.pi
        px, pz = x + 3.3 * math.cos(t), z + 3.3 * math.sin(t)
        masts.tube((px, 64.8, pz), (px, 65.8, pz), .05, 'DarkSteel', 4)
    masts.tube((x, 67.5, z), (x, 69, z), 0.6, 'DarkSteel', 8)

# ---- surroundings: brick plaza, Corlett Drive, car park, golf fairways
# The concourse follows the outline of the ground: 18 m past the outermost stand, terrace or mast.
plaza = MB('Plaza')
N = 180
reach = [0.0] * N
for b, rr in allR + [(math.atan2(z, x), math.hypot(x, z)) for x, z in mast_xz]:
    k = int(((b % (2 * math.pi)) / (2 * math.pi)) * N) % N
    reach[k] = max(reach[k], rr)
for k in range(N):  # fill gaps with the ellipse edge, then smooth
    t = k / N * 2 * math.pi
    reach[k] = max(reach[k], math.hypot(FA * math.cos(t), FB * math.sin(t)) + 20)
for _ in range(4):
    reach = [max(reach[k], (reach[k - 1] + reach[k] + reach[(k + 1) % N]) / 3) for k in range(N)]
pts = [((reach[k] + 18) * math.cos(k / N * 2 * math.pi), (reach[k] + 18) * math.sin(k / N * 2 * math.pi)) for k in range(N)]
plaza.face([(x, -0.02, z) for x, z in pts], 'Paving', hint=Vector((0, 0, 1)))
surr = MB('Surrounds')
ca, sa = math.cos(-0.18), math.sin(-0.18)
road = [(-900, -7), (900, -7), (900, 7), (-900, 7)]
surr.face([(-60 + x * ca + z * sa, -0.01, -238 - x * sa + z * ca) for x, z in road], 'Asphalt', hint=Vector((0, 0, 1)))
for i in range(40):
    a0, a1 = (-177 + i * 3.45) * DEG, (-177 + (i + 1) * 3.45) * DEG
    q = [(a0, 222), (a1, 222), (a1, 268), (a0, 268)]
    surr.face([(math.cos(a) * r * 1.02, -0.015, math.sin(a) * r) for a, r in q], 'Asphalt', hint=Vector((0, 0, 1)))
for i in range(9):
    a = (20 + rnd.random() * 70) * DEG
    r = 300 + rnd.random() * 420
    cx, cz, rx, rz, rot = math.cos(a) * r, math.sin(a) * r, 30 + rnd.random() * 40, 90 + rnd.random() * 80, rnd.random() * 3
    pts = []
    for k in range(40):
        t = k / 40 * 2 * math.pi
        x, z = rx * math.cos(t), rz * math.sin(t)
        pts.append((cx + x * math.cos(rot) + z * math.sin(rot), -0.03, cz - x * math.sin(rot) + z * math.cos(rot)))
    surr.face(pts, 'Fairway', hint=Vector((0, 0, 1)))
    bx, bz, br = cx + (rnd.random() - .5) * 50, cz + (rnd.random() - .5) * 50, 7 + rnd.random() * 6
    surr.face([(bx + br * math.cos(k / 20 * 2 * math.pi), -0.02, bz + br * math.sin(k / 20 * 2 * math.pi)) for k in range(20)], 'Sand', hint=Vector((0, 0, 1)))

for mb in (stands, base, suites, glass, ga, roofs, steel, field, bld, masts, plaza, surr):
    objs[mb.name] = mb.obj(coll)

# ---- tree models: the website scatters copies of these (instanced) around the ground
def tree(name, seed, spread):
    r = random.Random(seed)
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    uv = bm.loops.layers.uv.new('UVMap')
    th = 3.2 + r.random() * 0.8
    blobs = []

    def add_tube(a, b, ra, rb, mat_i, seg=6):
        A, Bv = Vector(a), Vector(b)
        ax = (Bv - A).normalized()
        t = ax.orthogonal().normalized()
        s2 = ax.cross(t)
        ring = lambda c, rr: [bm.verts.new(c + (t * math.cos(i / seg * 6.2832) + s2 * math.sin(i / seg * 6.2832)) * rr) for i in range(seg)]
        r0, r1 = ring(A, ra), ring(Bv, rb)
        for i in range(seg):
            j = (i + 1) % seg
            f = bm.faces.new([r0[i], r0[j], r1[j], r1[i]])
            f.material_index = mat_i
            for lp in f.loops:
                lp[col] = (0.55, 0.55, 0.55, 1)
    add_tube((0, 0, 0), (0, 0, th), 0.42, 0.28, 1)
    nb = 5
    for k in range(nb):
        a = k / nb * 6.2832 + r.random() * 0.8
        L = spread * (0.55 + r.random() * 0.35)
        end = (math.cos(a) * L, math.sin(a) * L, th + 1.6 + r.random() * 2.2)
        add_tube((0, 0, th - 0.4), end, 0.2, 0.09, 1, 5)
        blobs.append((Vector(end), 1.6 + r.random() * 1.0))
    blobs.append((Vector((0, 0, th + 3.4 + r.random())), 2.3 + r.random() * 0.6))
    for k in range(2):
        a = r.random() * 6.2832
        blobs.append((Vector((math.cos(a) * spread * .45, math.sin(a) * spread * .45, th + 2.8 + r.random() * 1.6)), 1.5 + r.random() * .7))
    zs = [c.z for c, _ in blobs]
    z0, z1 = min(zs) - 2.2, max(zs) + 2.2
    ctr = sum((c for c, _ in blobs), Vector()) / len(blobs)
    for c, rad in blobs:
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rad)  # 320 triangles a clump
        for v in res['verts']:
            d = v.co.normalized()
            n = math.sin(d.x * 5.1 + seed) * math.sin(d.y * 4.3 + seed * 2) * math.sin(d.z * 6.7)
            v.co = c + v.co * (1 + 0.22 * n + 0.12 * (r.random() - .5))
        for f in {f for v in res['verts'] for f in v.link_faces}:
            f.material_index = 0
            f.smooth = True
            for lp in f.loops:
                p = lp.vert.co
                h = (p.z - z0) / (z1 - z0)
                out = min(1, (p - ctr).length / (spread * 0.9 + 2))
                k = 0.22 + 0.38 * h + 0.25 * out + (r.random() - .5) * 0.10
                k = max(0.14, min(0.85, k))
                lp[col] = (k, k, k, 1)
    for f in bm.faces:
        for lp in f.loops:
            lp[uv].uv = (0, 0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(bpy.data.materials['Leaves'])
    me.materials.append(bpy.data.materials['Bark'])
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.location = (0, 0, -500)  # out of sight; the website places the copies
    return ob


for k, (seed, spread) in enumerate(((3, 3.2), (8, 4.2), (21, 2.6), (34, 3.8))):
    objs['Tree%d' % k] = tree('Tree%d' % k, seed, spread)


# ---- a saloon car; the website parks copies of it on Corlett Drive and in the car park
car = MB('Car')


def lerp_shape(L0, L1, z0, z1, w0, w1, mat, nose=0.0):
    """A tapered block: footprint L0 x w0 at height z0 narrowing to L1 x w1 at z1 (length along x)."""
    lo = [(-L0 / 2, z0, -w0 / 2), (L0 / 2, z0, -w0 / 2), (L0 / 2, z0, w0 / 2), (-L0 / 2, z0, w0 / 2)]
    hi = [(-L1 / 2 + nose, z1, -w1 / 2), (L1 / 2 + nose, z1, -w1 / 2), (L1 / 2 + nose, z1, w1 / 2), (-L1 / 2 + nose, z1, w1 / 2)]
    C = W(nose / 2, (z0 + z1) / 2, 0)
    for i in range(4):
        j = (i + 1) % 4
        q = [lo[i], lo[j], hi[j], hi[i]]
        mid = sum((W(*v) for v in q), Vector()) / 4
        car.face(q, mat, hint=mid - C)
    car.face(hi, mat, hint=Vector((0, 0, 1)))
    car.face(lo, mat, hint=Vector((0, 0, -1)))


lerp_shape(4.45, 4.30, 0.32, 0.78, 1.80, 1.76, 'CarPaint')           # body
lerp_shape(4.30, 3.9, 0.78, 0.92, 1.76, 1.70, 'CarPaint')           # shoulder
lerp_shape(2.9, 1.9, 0.92, 1.42, 1.62, 1.30, 'CarGlass', nose=-0.25)  # glasshouse
lerp_shape(1.85, 1.75, 1.42, 1.46, 1.30, 1.26, 'CarPaint', nose=-0.25)  # roof
for x in (-1.38, 1.38):
    for z in (-0.86, 0.86):
        car.tube((x, 0.33, z - 0.11), (x, 0.33, z + 0.11), 0.33, 'Tyre', 10)
objs['Car'] = car.obj(coll)
objs['Car'].location = (0, 0, -500)
print('built', {k: len(o.data.polygons) for k, o in objs.items()})

# ---------------------------------------------------------------- ambient occlusion bake
# Ground for occlusion only (the website draws its own ground plane).
bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, -0.06))
ground = bpy.context.active_object
ground.name = 'BakeGround'

sc_ = bpy.context.scene
sc_.render.engine = 'CYCLES'
sc_.cycles.device = 'CPU'
sc_.cycles.samples = 16 if QUICK else 64
sc_.world = bpy.data.worlds.new('World')
sc_.world.light_settings.distance = 24.0
sc_.render.bake.margin = 6

BAKE = {'Stands': 4096, 'Suites': 2048, 'GA': 2048, 'Roofs': 2048, 'RoofSteel': 2048, 'Buildings': 1024, 'Plaza': 4096}
if QUICK:
    BAKE = {k: v // 4 for k, v in BAKE.items()}
objs['Glass'].hide_render = True
for k in range(4):
    objs['Tree%d' % k].hide_render = True
objs['Car'].hide_render = True

gl = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
gl.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')


def select_only(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


for name, res in BAKE.items():
    ob = objs[name]
    me = ob.data
    me.uv_layers.new(name='UV1')
    me.uv_layers.active = me.uv_layers['UV1']
    select_only(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.002 if res >= 2048 else 0.004, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.uv_layers.active = me.uv_layers['UVMap']

    im = bpy.data.images.new('ao_' + name, res, res, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color'
    tmp = bpy.data.materials.new('bake_' + name)
    tmp.use_nodes = True
    tn = tmp.node_tree.nodes.new('ShaderNodeTexImage')
    tn.image = im
    tmp.node_tree.nodes.active = tn
    saved = [s.material for s in ob.material_slots]
    for s in ob.material_slots:
        s.material = tmp
    bpy.ops.object.bake(type='AO', uv_layer='UV1', margin=6, use_clear=True)
    for s, m in zip(ob.material_slots, saved):
        s.material = m
    path = os.path.join(OUT, 'ao_%s.png' % name)
    im.filepath_raw = path
    im.file_format = 'PNG'
    im.save()
    # ship it as a greyscale JPEG
    sc_.render.image_settings.file_format = 'JPEG'
    sc_.render.image_settings.color_mode = 'BW'
    sc_.render.image_settings.quality = 85
    jpg = os.path.join(OUT, 'ao_%s.jpg' % name)
    im.save_render(jpg, scene=sc_)
    im = bpy.data.images.load(jpg)
    im.colorspace_settings.name = 'Non-Color'
    print('baked', name, res)

    # Give this object its own copies of its materials, each reading its AO map from UV1.
    for s in ob.material_slots:
        m = s.material.copy()
        m.name = '%s.%s' % (s.material.name, name)
        nt = m.node_tree
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = im
        uvn = nt.nodes.new('ShaderNodeUVMap')
        uvn.uv_map = 'UV1'
        nt.links.new(uvn.outputs['UV'], t.inputs['Vector'])
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], sep.inputs['Color'])
        g = nt.nodes.new('ShaderNodeGroup')
        g.node_tree = gl
        nt.links.new(sep.outputs['Red'], g.inputs['Occlusion'])
        s.material = m

# ---------------------------------------------------------------- sky visibility per seat
occ = [objs[n] for n in ('Stands', 'StandsBase', 'Suites', 'GA', 'Roofs', 'RoofSteel', 'Buildings')]
verts, polys = [], []
for ob in occ:
    me = ob.data
    off = len(verts)
    verts += [ob.matrix_world @ v.co for v in me.vertices]
    polys += [[off + i for i in p.vertices] for p in me.polygons]
bvh = BVHTree.FromPolygons(verts, polys)
dirs = []
NR = 48
for k in range(NR):  # cosine-weighted hemisphere (Fibonacci spiral)
    z = math.sqrt(1 - (k + .5) / NR)
    r = math.sqrt(1 - z * z)
    phi = k * 2.399963
    dirs.append(Vector((r * math.cos(phi), r * math.sin(phi), z)))
ao = bytearray()
for s in S:
    p = W(s[0], s[1] + 0.9, s[2])
    hit = sum(1 for d in dirs if bvh.ray_cast(p, d, 30)[0] is not None)
    ao.append(round(255 * (1 - hit / NR)))
open(os.path.join(OUT, 'seat_ao.bin'), 'wb').write(bytes(ao))
print('seat ao: mean', sum(ao) / len(ao) / 255)

# ---------------------------------------------------------------- preview render
if RENDER:
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 4
    sun.rotation_euler = (math.radians(40), 0, math.radians(-140))
    coll.objects.link(sun)
    sc_.world.use_nodes = True
    sc_.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .7, .9, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    coll.objects.link(cam)
    cam.location = W(420, 330, 520)
    d = (Vector((0, 0, 0)) - cam.location)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc_.camera = cam
    sc_.render.resolution_x, sc_.render.resolution_y = 1280, 800
    sc_.cycles.samples = 32
    sc_.render.image_settings.file_format = 'JPEG'
    sc_.render.image_settings.color_mode = 'RGB'
    sc_.render.image_settings.quality = 90
    sc_.render.filepath = os.path.join(OUT, 'preview.jpg')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(sun)
    bpy.data.objects.remove(cam)

# ---------------------------------------------------------------- export
bpy.data.objects.remove(ground)
bpy.ops.object.select_all(action='DESELECT')
for ob in objs.values():
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'stadium_env.glb'), export_format='GLB', use_selection=True,
                          export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT',
                          export_image_format='AUTO', export_apply=False, export_vertex_color='MATERIAL')
print('exported', os.path.getsize(os.path.join(OUT, 'stadium_env.glb')))
