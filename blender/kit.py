"""AETHER Blender kit: small helpers to sculpt painted low-poly models from Python.

A Model is a set of nodes (or armature bones). Parts are added to a node with a
material key and a colour, then finish() joins them, paints ambient occlusion
and light into the vertex colours, builds the animation and exports a GLB.

Blender axes: Z is up and models FACE -Y (glTF turns that into +Z, "forward").
Material keys: paint, metal, gold, leaf, glass, glow:#rrggbb:strength
Empties named fx_* are hooks: the site attaches fire, smoke, light... to them.
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

pi, tau = math.pi, math.tau
sin, cos = math.sin, math.cos
FPS = 24
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def lin(c):
    """'#rrggbb' (sRGB) -> linear rgb tuple"""
    if not isinstance(c, str):
        return tuple(c)
    c = c.lstrip('#')
    out = []
    for i in (0, 2, 4):
        v = int(c[i:i + 2], 16) / 255
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mix(a, b, t):
    a, b = lin(a), lin(b)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def catmull(pts, n=6):
    pts = [Vector(p) for p in pts]
    if len(pts) < 3:
        return pts
    P = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(pts[-1])
    return out


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def material(key):
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    if key.startswith('glow'):
        _, col, strength = key.split(':')
        c = lin(col)
        b.inputs['Base Color'].default_value = (*[x * 0.4 for x in c], 1)
        b.inputs['Emission Color'].default_value = (*c, 1)
        b.inputs['Emission Strength'].default_value = float(strength)
        m.name = key.replace(':', '_').replace('#', '')
        return m
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    if key == 'metal':
        b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = 0.65, 0.38
    if key == 'gold':
        b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = 0.75, 0.3
    if key == 'gloss':
        b.inputs['Roughness'].default_value = 0.18
    if key == 'water':
        b.inputs['Roughness'].default_value = 0.08
    if key == 'leaf':
        m.use_backface_culling = False
    else:
        m.use_backface_culling = True
    return m


class Node:
    def __init__(self, name, pivot, parent, anim):
        self.name, self.pivot, self.parent, self.anim = name, Vector(pivot), parent, anim or {}


class Model:
    def __init__(self, name, seed=1):
        self.name = name
        self.rnd = random.Random(seed)
        self.nodes = {'root': Node('root', (0, 0, 0), None, None)}
        self.parts = []      # dicts: node, mat, verts, faces, cols, normals|None, weights|None
        self.empties = []    # name, pos, node, scale
        self.cur = 'root'
        self.bones = None    # rig: {bone: (pivot, parent)}
        self.clips = {}      # rig: name -> (seconds, fn)
        self.xf = Matrix.Identity(4)

    # ---- structure
    def node(self, name, pivot=(0, 0, 0), parent='root', **anim):
        """anim: ClipName=(seconds, fn(k 0..1) -> dict(r=, l=, s=))"""
        self.nodes[name] = Node(name, self.xf @ Vector(pivot), parent, anim)
        self.cur = name
        return self

    def use(self, name):
        self.cur = name
        return self

    def at(self, loc=(0, 0, 0), rot=(0, 0, 0), s=1):
        """Set a transform applied to every following part (call at() to clear)."""
        self.xf = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector((s, s, s)) if not hasattr(s, '__len__') else Vector(s))
        return self

    def fx(self, name, pos, scale=1):
        self.empties.append((name, self.xf @ Vector(pos), self.cur, scale))

    # ---- parts
    def add(self, bm, col, mat='paint', loc=(0, 0, 0), rot=(0, 0, 0), s=1, jit=0.06, grad=None, normals=None, w=None, colfn=None):
        """grad=(bottom_colour, top_colour) paints along local Z. w=fn(world_pos)->{bone: weight}"""
        S = Vector((s, s, s)) if not hasattr(s, '__len__') else Vector(s)
        M = self.xf @ Matrix.LocRotScale(Vector(loc), Euler(rot), S)
        zs = [v.co.z for v in bm.verts]
        lo, hi = min(zs), max(zs)
        base = lin(col) if col else (1, 1, 1)
        k = 1 + (self.rnd.random() - 0.5) * 2 * jit
        cols = []
        for v in bm.verts:
            if colfn:
                c = lin(colfn(v.co))
            elif grad:
                c = mix(grad[0], grad[1], (v.co.z - lo) / max(1e-6, hi - lo))
            else:
                c = base
            cols.append(tuple(min(1, x * k) for x in c))
        bm.verts.index_update()
        verts = [M @ v.co for v in bm.verts]
        faces = [[v.index for v in f.verts] for f in bm.faces]
        if M.determinant() < 0:
            faces = [f[::-1] for f in faces]
        N = None
        if normals:
            R = M.to_3x3().inverted().transposed()
            N = [(R @ Vector(n)).normalized() for n in normals]
        self.parts.append(dict(node=self.cur, mat=mat, verts=verts, faces=faces, cols=cols, normals=N, weights=w))
        bm.free()

    def box(self, size, loc=(0, 0, 0), rot=(0, 0, 0), col='#888888', bevel=0.04, taper=1.0, mat='paint', seg=1, cuts=0, wob=0, **k):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = taper if v.co.z > 0 else 1
            v.co = Vector((v.co.x * size[0] * t, v.co.y * size[1] * t, v.co.z * size[2]))
        if cuts:
            bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
        if bevel:
            b = min(bevel, min(size) * 0.45)
            es = [e for e in bm.edges if e.calc_face_angle(0) > 0.5]
            bmesh.ops.bevel(bm, geom=es, offset=b, segments=seg, affect='EDGES', profile=0.6)
        if wob:
            o = self.rnd.random() * 100
            for v in bm.verts:
                v.co += noise.noise_vector(v.co * 1.7 + Vector((o, o, o))) * wob
        self.add(bm, col, mat, loc, rot, **k)

    def cyl(self, r1, r2, h, loc=(0, 0, 0), rot=(0, 0, 0), col='#888888', seg=12, bevel=0.03, mat='paint', wob=0, **k):
        """centre at loc, axis Z"""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=max(r1, 1e-4), radius2=max(r2, 1e-4), depth=h)
        if bevel and min(r1, r2) > 0.02:
            es = [e for e in bm.edges if e.calc_face_angle(0) > 1.0]
            bmesh.ops.bevel(bm, geom=es, offset=min(bevel, h * 0.4, min(r1, r2) * 0.5), segments=1, affect='EDGES')
        if wob:
            o = self.rnd.random() * 100
            for v in bm.verts:
                v.co += noise.noise_vector(v.co * 1.5 + Vector((o, o, o))) * wob
        self.add(bm, col, mat, loc, rot, **k)

    def ball(self, r, loc=(0, 0, 0), rot=(0, 0, 0), col='#888888', sub=2, mat='paint', wob=0, freq=1.5, cut=None, **k):
        """icosphere. cut=(lo, hi) keeps only that band of unit Z"""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        if cut:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut[0]), plane_no=(0, 0, -1), clear_outer=True)
            if cut[1] < 1:
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut[1]), plane_no=(0, 0, 1), clear_outer=True)
        o = Vector([self.rnd.random() * 100 for _ in range(3)])
        for v in bm.verts:
            if wob:
                v.co *= 1 + noise.noise(v.co * freq + o) * wob
            v.co *= r
        self.add(bm, col, mat, loc, rot, **k)

    def rock(self, r, loc=(0, 0, 0), rot=None, col='#7a7f92', s=(1, 1, 0.8), **k):
        """chiselled stone: a sphere sliced by random planes, then bevelled"""
        bm = bmesh.new()
        for i in range(17):
            z = 1 - 2 * (i + 0.5) / 17
            q = math.sqrt(1 - z * z)
            a = i * 2.39996 + self.rnd.uniform(-0.45, 0.45)
            bm.verts.new(Vector((cos(a) * q, sin(a) * q, z)) * self.rnd.uniform(0.84, 1.1))
        res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
        bmesh.ops.delete(bm, geom=[g for g in set(res['geom_interior'] + res['geom_unused']) if isinstance(g, bmesh.types.BMVert)], context='VERTS')
        bmesh.ops.dissolve_limit(bm, angle_limit=0.3, verts=bm.verts[:], edges=bm.edges[:])
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.055, segments=1, affect='EDGES', clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        for v in bm.verts:
            v.co *= r
        self.add(bm, col, 'paint', loc, rot or (0, 0, self.rnd.random() * 6), s, **k)

    def tube(self, pts, r, col='#888888', seg=7, mat='paint', smooth=5, flat=1.0, cap=True, **k):
        """sweep along points. r = number or list of radii (interpolated). flat squashes one axis"""
        P = catmull(pts, smooth) if smooth else [Vector(p) for p in pts]
        rs = r if hasattr(r, '__len__') else [r, r]
        bm = bmesh.new()
        rings = []
        up = Vector((0, 0, 1))
        side = None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if side is None:
                side = d.cross(up if abs(d.z) < 0.9 else Vector((0, 1, 0))).normalized()
            side = (side - d * side.dot(d)).normalized()
            nrm = d.cross(side)
            t = i / (len(P) - 1) * (len(rs) - 1)
            a = int(min(t, len(rs) - 2))
            rr = max(1e-3, rs[a] + (rs[a + 1] - rs[a]) * (t - a))
            rings.append([bm.verts.new(p + side * cos(j / seg * tau) * rr + nrm * sin(j / seg * tau) * rr * flat) for j in range(seg)])
        for A, B in zip(rings, rings[1:]):
            for j in range(seg):
                bm.faces.new((A[j], A[(j + 1) % seg], B[(j + 1) % seg], B[j]))
        if cap:
            bm.faces.new(rings[0][::-1])
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        self.add(bm, col, mat, **k)

    def lathe(self, profile, col='#888888', seg=16, mat='paint', wob=0, **k):
        """profile: [(radius, z), ...] bottom to top"""
        bm = bmesh.new()
        rings = []
        for r, z in profile:
            rings.append([bm.verts.new((cos(j / seg * tau) * max(r, 1e-3), sin(j / seg * tau) * max(r, 1e-3), z)) for j in range(seg)])
        for A, B in zip(rings, rings[1:]):
            for j in range(seg):
                bm.faces.new((A[j], A[(j + 1) % seg], B[(j + 1) % seg], B[j]))
        if profile[0][0] > 0.01:
            bm.faces.new(rings[0][::-1])
        if profile[-1][0] > 0.01:
            bm.faces.new(rings[-1])
        if wob:
            o = self.rnd.random() * 100
            for v in bm.verts:
                v.co += noise.noise_vector(v.co * 1.2 + Vector((o, o, o))) * wob
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0015)
        self.add(bm, col, mat, **k)

    def poly(self, pts, depth, loc=(0, 0, 0), rot=(0, 0, 0), col='#888888', bevel=0.0, mat='paint', **k):
        """extrude a 2D outline [(x, z)] along Y"""
        bm = bmesh.new()
        vs = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
        f = bm.faces.new(vs)
        ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bevel:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.6], offset=bevel, segments=1, affect='EDGES')
        self.add(bm, col, mat, loc, rot, **k)

    def leaves(self, r, loc, n, size, cols, s=(1, 1, 0.85), core=0.78, droop=0.0, mat='leaf', up=0.0):
        """a fluffy crown: a dark core wrapped in leaf cards whose normals point out
        of the blob, so it is lit like one soft volume. cols = (shade, mid, light)"""
        rnd = self.rnd
        bm = bmesh.new()
        N, C = [], []
        S = Vector(s)
        if core:
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r * core)
            for v in bm.verts:
                N.append(v.co.normalized())
                v.co = Vector((v.co.x * S.x, v.co.y * S.y, v.co.z * S.z))
                C.append(mix(cols[0], cols[1], 0.25))
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n
            a = i * 2.39996 + rnd.random() * 0.5
            q = math.sqrt(max(0, 1 - z * z))
            d = Vector((cos(a) * q, sin(a) * q, z))
            p = d * r * (0.86 + rnd.random() * 0.2)
            p = Vector((p.x * S.x, p.y * S.y, p.z * S.z))
            t = (d.z * 0.5 + 0.5) * 0.75 + rnd.random() * 0.25
            c = mix(cols[0], cols[1], min(1, t * 2)) if t < 0.5 else mix(cols[1], cols[2], (t - 0.5) * 2)
            e = Euler((rnd.random() * tau, rnd.random() * tau, rnd.random() * tau))
            # tangent-ish basis so cards hug the blob, tilted outwards a little
            tx = d.orthogonal().normalized()
            tx.rotate(Matrix.Rotation(rnd.random() * tau, 3, d))
            ty = (d.cross(tx) + d * rnd.uniform(0.1, 0.8) + Vector((0, 0, up - droop))).normalized()
            L = size * rnd.uniform(0.75, 1.25)
            W = L * 0.42
            vs = [p - ty * L * 0.5, p + tx * W - d * W * 0.15, p + ty * L * 0.6, p - tx * W - d * W * 0.15]
            bv = [bm.verts.new(v) for v in vs]
            bm.faces.new(bv)
            for j in range(4):
                N.append((d * 0.85 + Vector((0, 0, 0.15))).normalized())
                C.append(tuple(x * (0.85 if j == 0 else 1.0) for x in c))
        bm.verts.index_update()
        lookup = C
        verts_col = {v.index: lookup[v.index] for v in bm.verts}
        self._leafcols = verts_col
        M = self.xf @ Matrix.Translation(Vector(loc))
        self.parts.append(dict(node=self.cur, mat=mat, verts=[M @ v.co for v in bm.verts], faces=[[v.index for v in f.verts] for f in bm.faces],
                               cols=[C[v.index] for v in bm.verts], normals=[(M.to_3x3() @ N[v.index]).normalized() for v in bm.verts], weights=None))
        bm.free()

    # ---- building pieces
    def shingles(self, w, slope, loc, rot, cols, rows=7, n=8, th=0.07, taper=0.0):
        """a slab of overlapping tiles. Local X = along the ridge, local Y = down the slope (starts at the ridge)"""
        base = self.xf
        self.xf = base @ Matrix.LocRotScale(Vector(loc), Euler(rot), None)
        rh = slope / rows
        for i in range(rows):
            ww = w * (1 - taper * (1 - (i + 0.5) / rows))
            tw = ww / n
            for j in range(n + (i % 2)):
                x = -ww / 2 + tw * (j + (0 if i % 2 else 0.5))
                cw = tw * (0.5 if i % 2 and j in (0, n) else 0.95)
                if i % 2 and j == 0: x += cw / 2
                if i % 2 and j == n: x -= cw / 2
                c = mix(cols[0], cols[1], self.rnd.random())
                self.box((cw, rh * 1.35, th), (x, rh * (i + 0.5), self.rnd.uniform(0, 0.02)), (-0.13 + self.rnd.uniform(-0.03, 0.03), 0, self.rnd.uniform(-0.03, 0.03)), c, bevel=0.012, jit=0.1)
        self.xf = base

    def gable(self, w, d, h, z, cols, over=0.35, rows=7, n=9, wood='#5a3b26'):
        """pitched roof, ridge along X. w x d is the wall footprint"""
        run = d / 2 + over
        ang = math.atan2(h, d / 2)
        L = run / cos(ang)
        W = w + over * 2
        for sg in (1, -1):
            self.box((W - 0.08, L, 0.1), (0, -sg * run / 2, z + h - run / 2 * math.tan(ang)), (sg * ang, 0, 0), '#3d2a20', bevel=0.02)
            self.shingles(W, L + 0.05, (0, 0, z + h + 0.1), (-ang if sg > 0 else ang, 0, 0) if sg < 0 else (ang, 0, pi), cols, rows, n) if False else self._slope(W, L + 0.06, z + h + 0.09, ang, sg, cols, rows, n)
        self.box((W + 0.1, 0.2, 0.16), (0, 0, z + h + 0.13), (0, 0, 0), wood, bevel=0.05)
        for sx in (-1, 1):
            for sg in (1, -1):
                self.box((0.1, L + 0.08, 0.2), (sx * (W / 2), -sg * run / 2, z + h - run / 2 * math.tan(ang) + 0.07), (sg * ang, 0, 0), wood, bevel=0.03)

    def _slope(self, W, L, z, ang, sg, cols, rows, n):
        # sg=+1: slope faces -Y (front). Local +Y runs down the slope.
        rot = (Matrix.Rotation(pi if sg > 0 else 0, 4, 'Z') @ Matrix.Rotation(-ang, 4, 'X')).to_euler()
        self.shingles(W, L, (0, 0, z), rot, cols, rows, n)

    def window(self, loc, rot=(0, 0, 0), w=0.55, h=0.75, frame='#5a3b26', glow='glow:#ffc36b:2.2', shutters=None, round_top=True):
        base = self.xf
        self.xf = base @ Matrix.LocRotScale(Vector(loc), Euler(rot), None)
        def arch(ww, hh):
            p = [(-ww / 2, -hh / 2), (ww / 2, -hh / 2)]
            if round_top:
                p += [(cos(a / 6 * pi) * ww / 2, hh / 2 - ww / 4 + sin(a / 6 * pi) * ww / 2) for a in range(7)]
            else:
                p += [(ww / 2, hh / 2), (-ww / 2, hh / 2)]
            return p
        self.poly(arch(w + 0.16, h + 0.16), 0.12, col=frame, bevel=0.02)
        self.poly(arch(w, h), 0.05, (0, -0.055, 0), mat=glow)
        self.box((0.045, 0.05, h * 1.05), (0, -0.09, 0.03), col=frame, bevel=0.01)
        self.box((w, 0.05, 0.045), (0, -0.09, 0), col=frame, bevel=0.01)
        self.box((w + 0.3, 0.2, 0.08), (0, -0.09, -h / 2 - 0.09), col=frame, bevel=0.02)
        if shutters:
            for sx in (-1, 1):
                self.box((w * 0.52, 0.06, h * 0.98), (sx * (w * 0.78 + 0.06), -0.09, 0), (0, 0, sx * 0.18), shutters, bevel=0.02)
        self.xf = base

    def door(self, loc, rot=(0, 0, 0), w=0.95, h=1.7, col='#7a4a2a', frame='#4a3226'):
        base = self.xf
        self.xf = base @ Matrix.LocRotScale(Vector(loc), Euler(rot), None)
        def arch(ww, hh):
            return [(-ww / 2, 0), (ww / 2, 0)] + [(cos(a / 8 * pi) * ww / 2, hh - ww / 2 + sin(a / 8 * pi) * ww / 2) for a in range(9)]
        self.poly(arch(w + 0.26, h + 0.13), 0.16, col=frame, bevel=0.03)
        for i in range(4):
            x = (i - 1.5) * w / 4
            top = h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x)) - 0.03
            self.box((w / 4 - 0.015, 0.08, top), (x, -0.09, top / 2), col=col, bevel=0.012, jit=0.14)
        for z in (0.35, h * 0.62):
            self.box((w * 0.8, 0.04, 0.07), (-w * 0.06, -0.145, z), col='#3a3a46', mat='metal', bevel=0.01)
        self.ball(0.055, (w * 0.33, -0.17, h * 0.45), col='#e8b65a', mat='gold', sub=1)
        self.box((w + 0.5, 0.45, 0.14), (0, -0.25, 0.05), col='#8b8d9c', bevel=0.04, wob=0.02)
        self.xf = base

    def stones(self, w, d, h, z, n, cols=('#6d7187', '#9a9caf'), size=0.34):
        """stones set into the four faces of a w x d x h block"""
        for _ in range(n):
            f = self.rnd.randrange(4)
            u = self.rnd.uniform(-0.48, 0.48)
            zz = z + self.rnd.uniform(0.05, 0.95) * h
            p = [(u * w, -d / 2), (u * w, d / 2), (-w / 2, u * d), (w / 2, u * d)][f]
            k = self.rnd.uniform(0.6, 1.2) * size
            sz = (k * 1.3, 0.16, k * 0.75) if f < 2 else (0.16, k * 1.3, k * 0.75)
            self.box(sz, (p[0], p[1], zz), (0, 0, 0), mix(cols[0], cols[1], self.rnd.random()), bevel=0.045)

    def chimney(self, loc, h=1.4, w=0.6, col='#7d7383'):
        x, y, z = loc
        self.box((w, w, h), (x, y, z + h / 2), col=col, bevel=0.04)
        self.stones(w, w, h, z, 12, size=0.24)
        o = self.parts[-12:]
        for p in o:
            p['verts'] = [v + (self.xf.to_3x3() @ Vector((x, y, 0))) for v in p['verts']]
        self.box((w + 0.2, w + 0.2, 0.16), (x, y, z + h), col='#5d5566', bevel=0.04)
        self.fx('fx_smoke', (x, y, z + h + 0.15))

    def logo(self, width, loc, rot=(0, 0, 0), depth=0.1, col='#ffffff', mat='paint'):
        """the AETHER wordmark, extruded from the real SVG. Lies in local XZ, facing -Y"""
        before = set(bpy.data.objects)
        bpy.ops.import_curve.svg(filepath=os.path.join(ROOT, 'public/brand/aether-logo-black.svg'))
        new = [o for o in bpy.data.objects if o not in before]
        bm = bmesh.new()
        for o in new:
            if o.type != 'CURVE':
                continue
            o.data.resolution_u = 3
            o.data.dimensions = '2D'
            o.data.fill_mode = 'BOTH'
            o.data.extrude = 1.0
            me = bpy.data.meshes.new_from_object(o)
            me.transform(o.matrix_world)
            bm.from_mesh(me)
        for o in new:
            bpy.data.objects.remove(o)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
        xs, ys = [v.co.x for v in bm.verts], [v.co.y for v in bm.verts]
        k = width / (max(xs) - min(xs))
        cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
        for v in bm.verts:
            v.co = Vector(((v.co.x - cx) * k, -depth / 2 if v.co.z > 0 else depth / 2, (v.co.y - cy) * k))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        self.add(bm, col, mat, loc, rot)

    # ---- finish
    def paint(self, ao=0.75, rays=18, dist=None, tint='#2a2350'):
        verts, faces, off = [], [], 0
        for p in self.parts:
            if p['mat'].startswith('glow'):
                continue
            verts += p['verts']
            faces += [[i + off for i in f] for f in p['faces']]
            off += len(p['verts'])
        if not verts:
            return
        zs = [v.z for v in verts]
        lo, hi = min(zs), max(zs)
        dist = dist or max(0.3, min(2.2, (hi - lo) * 0.3))
        # ground plane so bases get grounded
        g = 60
        verts += [Vector((-g, -g, lo)), Vector((g, -g, lo)), Vector((g, g, lo)), Vector((-g, g, lo))]
        if self.ground:
            faces.append([off, off + 1, off + 2, off + 3])
        tree = BVHTree.FromPolygons(verts, faces)
        dirs = []
        for i in range(rays):
            z = 1 - (i + 0.5) / rays
            q = math.sqrt(1 - z * z)
            dirs.append(Vector((cos(i * 2.39996) * q, sin(i * 2.39996) * q, z)))
        shade = lin(tint)
        for p in self.parts:
            if p['mat'].startswith('glow'):
                continue
            N = p['normals']
            if not N:
                N = [Vector((0, 0, 0)) for _ in p['verts']]
                for f in p['faces']:
                    a, b, c = (p['verts'][f[i]] for i in (0, 1, 2))
                    n = (b - a).cross(c - a)
                    for i in f:
                        N[i] = N[i] + n
                N = [n.normalized() if n.length > 0 else Vector((0, 0, 1)) for n in N]
            leaf = p['mat'] == 'leaf'
            out = []
            for v, n, c in zip(p['verts'], N, p['cols']):
                if leaf:
                    occ = 0
                    for d in dirs[:5]:
                        if tree.ray_cast(v + d * 0.6, d, dist * 1.3)[0] is not None:
                            occ += 0.1
                else:
                    R = n.to_track_quat('Z', 'Y')
                    occ = 0
                    for d in dirs:
                        w = R @ d
                        hit = tree.ray_cast(v + n * 0.012 + w * 0.004, w, dist)
                        if hit[0] is not None:
                            occ += 1 - 0.5 * hit[3] / dist
                    occ /= rays
                k = min(1, occ * 1.25) * ao
                light = 1 + 0.14 * n.z                     # painted sky light
                h = 0.92 + 0.12 * (v.z - lo) / max(0.01, hi - lo)
                out.append(tuple(min(1, max(0, (x * (1 - k) + x * shade[i] * 2.2 * k) * light * h)) for i, x in enumerate(c)))
            p['cols'] = out

    ground = True

    def finish(self, outdir, blenddir=None, ao=0.75, sharp=40, **kw):
        self.paint(ao, **kw)
        scene = bpy.context.scene
        coll = scene.collection
        holders = {}
        arm = None
        if self.bones:
            arm = self._armature()
        else:
            for n in self.nodes.values():
                o = bpy.data.objects.new(self.name if n.name == 'root' else n.name, None)
                o.empty_display_size = 0.2
                coll.objects.link(o)
                holders[n.name] = o
            for n in self.nodes.values():
                if n.parent:
                    holders[n.name].parent = holders[n.parent]
                    holders[n.name].location = n.pivot - self.nodes[n.parent].pivot
        groups = {}
        for p in self.parts:
            groups.setdefault(('rig' if arm else p['node'], p['mat']), []).append(p)
        for (node, mat), ps in groups.items():
            piv = Vector((0, 0, 0)) if arm else self.nodes[node].pivot
            V, F, C, N, W, off = [], [], [], [], [], 0
            for p in ps:
                V += [v - piv for v in p['verts']]
                F += [[i + off for i in f] for f in p['faces']]
                C += p['cols']
                N += p['normals'] or [None] * len(p['verts'])
                if arm:
                    w = p['weights']
                    W += [w(v) if callable(w) else {p['node']: 1} for v in p['verts']]
                off += len(p['verts'])
            name = f'{node if node != "root" else self.name}_{mat.split(":")[0]}{len(bpy.data.meshes) if mat.startswith("glow") else ""}'
            me = bpy.data.meshes.new(name)
            me.from_pydata(V, [], F)
            me.materials.append(material(mat))
            if not mat.startswith('glow'):
                attr = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
                attr.data.foreach_set('color', [x for c in C for x in (*c, 1)])
                me.color_attributes.active_color = attr
            me.shade_smooth()
            if mat == 'leaf':
                me.normals_split_custom_set_from_vertices(N)
            else:
                me.set_sharp_from_angle(angle=math.radians(sharp))
            o = bpy.data.objects.new(name, me)
            coll.objects.link(o)
            if arm:
                o.parent = arm
                vg = {}
                for i, ws in enumerate(W):
                    for b, x in ws.items():
                        if x > 0.001:
                            (vg.get(b) or vg.setdefault(b, o.vertex_groups.new(name=b))).add([i], x, 'REPLACE')
                o.modifiers.new('Armature', 'ARMATURE').object = arm
            else:
                o.parent = holders[node]
        for name, pos, node, scale in self.empties:
            o = bpy.data.objects.new(name, None)
            coll.objects.link(o)
            o.empty_display_size = 0.15
            if arm:
                o.parent, o.parent_type, o.parent_bone = arm, 'BONE', node
                b = arm.data.bones[node]
                o.matrix_parent_inverse = (arm.matrix_world @ b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()
                o.location = pos
            else:
                o.parent = holders[node]
                o.location = pos - self.nodes[node].pivot
            o.scale = (scale,) * 3
        if arm:
            self._rig_clips(arm)
        else:
            self._node_clips(holders)
        tris = sum(len(f) - 2 for p in self.parts for f in p['faces'])
        os.makedirs(outdir, exist_ok=True)
        if blenddir:
            os.makedirs(blenddir, exist_ok=True)
            bpy.context.preferences.filepaths.save_version = 0
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(blenddir, self.name + '.blend'), compress=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(outdir, self.name + '.glb'), export_format='GLB', export_yup=True, export_apply=False,
                                  export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=2,
                                  export_optimize_animation_size=True, export_texcoords=False, export_vertex_color='MATERIAL', export_skins=True, export_extras=False)
        print(f'MODEL {self.name}: {tris} tris, {len(groups)} meshes, clips {list(self.clips) or sorted({c for n in self.nodes.values() for c in n.anim})}')

    def _key(self, target, path, prop, dur, fn, get, name, idx=3):
        act = target
        n = max(2, round(dur * FPS))
        step = 2 if n > 12 else 1
        frames = list(range(0, n, step)) + [n]
        vals = [get(fn(f / n)) for f in frames]
        if all(v is None for v in vals):
            return
        for i in range(idx):
            fc = act.fcurves.new(path, index=i, action_group=name)
            fc.keyframe_points.add(len(frames))
            fc.keyframe_points.foreach_set('co', [x for f, v in zip(frames, vals) for x in (f, v[i])])
            fc.update()

    def _strip(self, obj, act, clip, dur):
        ad = obj.animation_data or obj.animation_data_create()
        t = ad.nla_tracks.new()
        t.name = clip
        s = t.strips.new(clip, 0, act)
        s.name = clip
        bpy.context.scene.frame_end = max(bpy.context.scene.frame_end, round(dur * FPS))

    def _node_clips(self, holders):
        for n in self.nodes.values():
            o = holders[n.name]
            for clip, (dur, fn) in n.anim.items():
                act = bpy.data.actions.new(f'{n.name}_{clip}')
                o.rotation_mode = 'XYZ'
                b = o.location.copy()
                self._key(act, 'location', 'l', dur, fn, lambda d: tuple(b[i] + d['l'][i] for i in range(3)) if 'l' in d else None, n.name)
                self._key(act, 'rotation_euler', 'r', dur, fn, lambda d: d.get('r'), n.name)
                self._key(act, 'scale', 's', dur, fn, lambda d: (lambda s: tuple(s) if hasattr(s, '__len__') else (s, s, s))(d['s']) if 's' in d else None, n.name)
                self._strip(o, act, clip, dur)

    def _armature(self):
        ad = bpy.data.armatures.new(self.name + '_rig')
        arm = bpy.data.objects.new(self.name, ad)
        bpy.context.scene.collection.objects.link(arm)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode='EDIT')
        for b, (piv, par) in self.bones.items():
            e = ad.edit_bones.new(b)
            e.head = piv
            e.tail = Vector(piv) + Vector((0, 0, 0.12))
            e.roll = 0
            if par:
                e.parent = ad.edit_bones[par]
        bpy.ops.object.mode_set(mode='OBJECT')
        for pb in arm.pose.bones:
            pb.rotation_mode = 'XYZ'
        return arm

    def _rig_clips(self, arm):
        # bones point up: local X = world X, local Y = world Z, local Z = -world Y
        for clip, (dur, fn) in self.clips.items():
            act = bpy.data.actions.new(f'{self.name}_{clip}')
            for b in self.bones:
                g = lambda key, d: d.get(b, {}).get(key)
                p = f'pose.bones["{b}"].'
                self._key(act, p + 'rotation_euler', 'r', dur, fn, lambda d: g('r', d) or (0, 0, 0), b)
                if any(g('l', fn(k / 8)) for k in range(9)):
                    self._key(act, p + 'location', 'l', dur, fn, lambda d: g('l', d) or (0, 0, 0), b)
                if any(g('s', fn(k / 40)) for k in range(41)):
                    self._key(act, p + 'scale', 's', dur, fn, lambda d: g('s', d) or (1, 1, 1), b)
            self._strip(arm, act, clip, dur)
