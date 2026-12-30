"""Trees, plants, rocks, crystals: the instanced things."""
from kit import *

BARK = ('#4a3226', '#7d5a41')


def _tree(m, trunk, branches, bark=BARK, root_flare=0.5, r=0.24):
    """trunk: points. branches: [(points, r0, r1)]. Roots flare into the ground."""
    top = trunk[-1][2]
    m.tube(trunk, [r * 1.25, r * 0.95, r * 0.75, r * 0.45], grad=bark, seg=9)
    for i in range(5):
        a = i * tau / 5 + 0.4
        L = root_flare * m.rnd.uniform(0.8, 1.3)
        m.tube([(cos(a) * r * 0.5, sin(a) * r * 0.5, 0.42), (cos(a) * (r + L * 0.35), sin(a) * (r + L * 0.35), 0.13), (cos(a) * (r + L), sin(a) * (r + L), -0.12)], [r * 0.55, r * 0.4, 0.03], bark[0], seg=5, smooth=3)
    for pts, a, b in branches:
        m.tube(pts, [a, b], grad=bark, seg=6, smooth=3)


def tree_oak():
    m = Model('tree-oak', 4)
    _tree(m, [(0, 0, -0.1), (0.08, 0.05, 1), (-0.05, 0.1, 2), (0.1, 0, 3)], [
        ([(0, 0.05, 1.7), (0.7, -0.1, 2.3), (1.2, -0.2, 2.9)], 0.13, 0.05), ([(0, 0.05, 1.9), (-0.7, 0.2, 2.5), (-1.2, 0.3, 3)], 0.12, 0.05), ([(0, 0, 2.1), (0.1, 0.7, 2.7), (0.1, 1, 3.1)], 0.1, 0.04)], r=0.27)
    g = ('#1f4a34', '#4f9a4a', '#b5dc6c')
    for r, p, n in [(1.35, (0.05, 0, 4.0), 150), (1.0, (1.2, -0.25, 3.25), 95), (0.95, (-1.2, 0.3, 3.3), 90), (0.85, (0.1, 1.1, 3.3), 70), (0.8, (0.15, -1.05, 3.45), 70)]:
        m.leaves(r, p, int(n * 1.35), 0.5, g)
    return m


def tree_sakura():
    m = Model('tree-sakura', 8)
    b = ('#3c2632', '#6d4752')
    _tree(m, [(0, 0, -0.1), (0.25, 0, 0.8), (0.05, 0.05, 1.6), (0.35, 0, 2.3)], [
        ([(0.05, 0, 1.5), (-0.6, -0.1, 2.0), (-1.4, -0.1, 2.5)], 0.14, 0.05), ([(0.2, 0, 1.8), (1.0, 0.1, 2.3), (1.6, 0.1, 2.9)], 0.13, 0.05), ([(0.1, 0, 1.7), (0.1, 0.8, 2.3), (0.1, 1.2, 2.8)], 0.1, 0.04)], b, r=0.25)
    g = ('#8e3f74', '#ee8fbb', '#ffe0ea')
    for r, p, n in [(1.15, (0.35, 0, 3.25), 135), (0.95, (-1.35, -0.1, 2.85), 95), (0.95, (1.6, 0.1, 3.1), 95), (0.8, (0.1, 1.15, 3.0), 70), (0.7, (0.1, -0.95, 2.85), 60), (0.55, (-0.6, 0.1, 3.7), 45)]:
        m.leaves(r, p, int(n * 1.3), 0.42, g, s=(1.1, 1.1, 0.72))
    return m


def tree_birch():
    m = Model('tree-birch', 5)
    b = ('#b9b2ad', '#f3ede2')
    _tree(m, [(0, 0, -0.1), (0.1, 0, 1.4), (0, 0.05, 2.9), (0.15, 0, 4.4)], [([(0, 0, 2.4), (0.5, 0, 3.0), (0.8, 0, 3.5)], 0.06, 0.03), ([(0, 0, 2.9), (-0.5, 0.1, 3.5), (-0.7, 0.1, 3.9)], 0.06, 0.03)], b, 0.25, 0.15)
    for i in range(12):
        a = m.rnd.random() * tau
        z = 0.4 + i * 0.27
        m.box((0.16, 0.05, 0.05), (0.06 + cos(a) * 0.135, 0.02 + sin(a) * 0.135, z), (0, 0, a + pi / 2), '#3b3440', bevel=0)
    g = ('#8a5a1c', '#e2a336', '#ffe58a')
    for r, p, n in [(0.85, (0.1, 0, 4.9), 85), (0.8, (0.7, 0, 3.9), 75), (0.75, (-0.65, 0.1, 4.1), 70), (0.65, (0, -0.5, 3.4), 50)]:
        m.leaves(r, p, n, 0.42, g, s=(1, 1, 1.15))
    return m


def _pine(name, cols, snow=None, seed=3):
    m = Model(name, seed)
    _tree(m, [(0, 0, -0.1), (0.05, 0, 1.2), (0, 0, 3), (0, 0, 5)], [], ('#3a2822', '#6a4a38'), 0.35, 0.22)
    tiers = 7
    for t in range(tiers):
        k = t / (tiers - 1)
        z, R = 1.15 + k * 3.9, 1.75 * (1 - k) ** 0.85 + 0.22
        n = int(13 - k * 6)
        bm = bmesh.new()
        N, C = [], []
        for i in range(n):
            a = i / n * tau + t * 0.7
            for (da, sz, dz) in ((0, 1, 0), (0.24 * (1 + k), 0.72, 0.1)):
                d = Vector((cos(a + da), sin(a + da), 0))
                q = Vector((-d.y, d.x, 0))
                L = R * sz * m.rnd.uniform(0.88, 1.1)
                w = L * 0.3 + 0.06
                top, midz, tip = z + 0.62 + dz, z + 0.12 + dz, z - 0.3 * (1 - k * 0.5) + dz
                pts = [Vector((0, 0, top)), d * L * 0.55 + q * w + Vector((0, 0, midz - 0.1)), d * L * 0.6 + Vector((0, 0, midz + 0.12)), d * L * 0.55 - q * w + Vector((0, 0, midz - 0.1)), d * L + Vector((0, 0, tip))]
                vs = [bm.verts.new(p) for p in pts]
                for f in ((0, 2, 1), (0, 3, 2), (1, 2, 4), (2, 3, 4)):
                    bm.faces.new([vs[j] for j in f])
                for j in range(5):
                    N.append((d * 0.7 + Vector((0, 0, 0.75 - 0.3 * (j in (1, 3, 4))))).normalized())
                    c = mix(cols[0], cols[1], [0.15, 0.55, 0.8, 0.55, 1.0][j])
                    if snow:
                        c = mix(c, snow, [0.5, 0.35, 1.0, 0.35, 0.75][j] * m.rnd.uniform(0.75, 1))
                    C.append(c)
        m.parts.append(dict(node='root', mat='leaf', verts=[v.co.copy() for v in bm.verts], faces=[[v.index for v in f.verts] for f in (bm.verts.index_update() or bm.faces)], cols=C, normals=N, weights=None))
        bm.free()
    return m


def tree_pine(): return _pine('tree-pine', ('#143c3a', '#4f9468'))
def tree_pine_snow(): return _pine('tree-pine-snow', ('#24506a', '#6fa9b8'), '#f1f8ff', 6)


def tree_ember():
    m = Model('tree-ember', 12)
    b = ('#171018', '#40303a')
    _tree(m, [(0, 0, -0.1), (-0.15, 0, 1), (0.2, 0.05, 2.1), (0, 0, 3.4)], [
        ([(0, 0, 1.5), (0.8, 0, 2.1), (1.1, 0.2, 3.0)], 0.12, 0.03), ([(0.1, 0, 1.9), (-0.7, 0.1, 2.5), (-1.2, -0.1, 3.3)], 0.12, 0.03), ([(0.1, 0, 2.2), (0.3, 0.6, 2.8), (0.2, 0.8, 3.5)], 0.08, 0.02), ([(0.1, 0, 2.0), (0.1, -0.6, 2.5), (-0.1, -0.9, 3.1)], 0.08, 0.02)], b, 0.6, 0.27)
    for z in (0.5, 0.95, 1.5, 2.0):
        a = z * 5
        m.tube([(-0.05 + cos(a) * 0.25, sin(a) * 0.25, z - 0.25), (-0.05 + cos(a + .4) * 0.27, sin(a + .4) * 0.27, z), (cos(a) * 0.23, sin(a) * 0.23, z + 0.25)], [0.015, 0.045, 0.01], None, mat='glow:#ff6a2b:3.5', seg=4, smooth=2)
    g = ('#6e1420', '#e2502a', '#ffc04d')
    for r, p, n in [(0.6, (1.1, 0.2, 3.15), 42), (0.6, (-1.2, -0.1, 3.4), 42), (0.65, (0, 0, 3.7), 48), (0.4, (0.2, 0.8, 3.6), 24), (0.4, (-0.1, -0.9, 3.2), 24)]:
        m.leaves(r, p, n, 0.36, g, core=0.5)
    return m


def tree_willow():
    m = Model('tree-willow', 14)
    _tree(m, [(0, 0, -0.1), (0.2, 0, 1), (-0.1, 0.1, 2.2), (0.1, 0, 3.2)], [([(0, 0, 2.2), (0.8, 0, 3.0), (1.4, 0, 3.4)], 0.12, 0.05), ([(0, 0, 2.2), (-0.8, 0.2, 3.0), (-1.4, 0.2, 3.3)], 0.12, 0.05)], ('#2f3040', '#5d6078'), 0.6, 0.3)
    g = ('#1d4c6b', '#3fb3b0', '#c4fff0')
    m.leaves(1.35, (0, 0, 3.7), 190, 0.44, g, s=(1.25, 1.25, 0.6))
    for i in range(26):
        a = i * 2.4
        R = 0.75 + 0.95 * ((i * 0.618) % 1)
        x, y = cos(a) * R, sin(a) * R
        L = m.rnd.uniform(1.2, 2.4)
        for j in range(7):
            k = j / 6
            m.leaves(0.1, (x * (1 + k * 0.12), y * (1 + k * 0.12), 3.75 - 0.25 * R - k * L), 3, 0.42 - k * 0.14, tuple(mix(c, '#e6fff6', k * 0.45) for c in g), core=0, droop=2.5)
    return m


def mushroom_giant():
    m = Model('mushroom-giant', 3)
    m.tube([(0, 0, -0.1), (0.12, 0, 1), (-0.05, 0, 2.2), (0, 0, 3.1)], [0.42, 0.27, 0.24, 0.32], grad=('#b7a3c9', '#fff1e6'), seg=12)
    m.lathe([(0.35, 2.55), (0.62, 2.42), (0.55, 2.55), (0.3, 2.75)], '#e9d8ee', wob=0.05)
    prof = [(0.3, 2.95), (1.0, 2.82), (1.62, 2.86), (1.72, 3.02), (1.5, 3.45), (1.05, 3.85), (0.5, 4.08), (0.001, 4.15)]
    m.lathe(prof, None, seg=22, wob=0.06, grad=('#5a2a86', '#ff7fb0'))
    for i in range(16):
        a = i / 16 * tau
        m.box((1.15, 0.035, 0.16), (cos(a) * 0.95, sin(a) * 0.95, 2.86), (0, 0, a), '#ffd9ef', bevel=0)
    for i in range(13):
        a, k = i * 2.4, 0.15 + 0.8 * (i / 13)
        R = 1.5 * math.sqrt(k)
        z = 4.12 - (R / 1.62) ** 2.4 * 0.95
        m.ball(m.rnd.uniform(0.09, 0.22), (cos(a) * R, sin(a) * R, z), s=(1, 1, 0.45), rot=(-sin(a) * R * -0.5, cos(a) * R * 0.5, 0), mat='glow:#7df3ff:1.8', sub=1)
    for x, y, h in ((0.75, 0.3, 0.7), (-0.6, 0.5, 0.5), (0.4, -0.7, 0.42)):
        m.cyl(0.09, 0.06, h, (x, y, h / 2), col='#eadcf0', seg=8)
        m.ball(0.3 * (h + 0.3), (x, y, h), s=(1, 1, 0.75), cut=(0, 1), col='#c25aa6', sub=2)
    return m


def mushroom_small():
    m = Model('mushroom-small', 2)
    for x, y, h, r in ((0, 0, 0.34, 0.2), (0.2, 0.08, 0.2, 0.13), (-0.12, 0.17, 0.16, 0.1)):
        m.cyl(0.05, 0.035, h, (x, y, h / 2), col='#e8f6ff', seg=6, bevel=0)
        m.ball(r, (x, y, h - 0.02), s=(1, 1, 0.8), cut=(0, 1), mat='glow:#55d8ff:1.5', sub=1)
    return m


def _crystals(name, dark, light, glow, seed):
    m = Model(name, seed)
    for i in range(8):
        a = i * 2.4
        k = 1 - i / 9
        R = 0.12 + 0.55 * (i / 8)
        h, r = 1.7 * k * m.rnd.uniform(0.8, 1.15) + 0.3, 0.24 * k + 0.07
        bm = bmesh.new()
        rings = []
        for rr, z in ((r * 0.75, -0.2), (r, h * 0.72)):
            rings.append([bm.verts.new((cos(j / 6 * tau) * rr, sin(j / 6 * tau) * rr, z)) for j in range(6)])
        tip = bm.verts.new((r * 0.25, 0, h))
        for j in range(6):
            bm.faces.new((rings[0][j], rings[0][(j + 1) % 6], rings[1][(j + 1) % 6], rings[1][j]))
            bm.faces.new((rings[1][j], rings[1][(j + 1) % 6], tip))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.02, segments=1, affect='EDGES')
        tilt = 0.12 + 0.55 * (i / 8)
        m.add(bm, None, 'gloss', (cos(a) * R, sin(a) * R, 0), (-sin(a) * tilt, cos(a) * tilt, a), grad=(dark, light))
        m.cyl(r * 0.35, 0.01, h * 0.62, (cos(a) * R * 1.0 + cos(a) * tilt * h * 0.33, sin(a) * R + sin(a) * tilt * h * 0.33, h * 0.36), (-sin(a) * tilt, cos(a) * tilt, a), mat=glow, seg=5, bevel=0) if False else None
    for i in range(5):
        a = i * 1.3
        m.rock(0.22, (cos(a) * 0.65, sin(a) * 0.65, 0.03), col='#4c4668')
    return m


def crystal_violet(): return _crystals('crystal-violet', '#4a1fa8', '#f0b3ff', 'glow:#b26bff:2', 3)
def crystal_ice(): return _crystals('crystal-ice', '#2a6fc0', '#eafcff', 'glow:#8fe9ff:2', 5)


def _rock(name, seed, parts, col):
    m = Model(name, seed)
    for r, p, s in parts:
        m.rock(r, p, col=mix(col, '#a9adc0', m.rnd.random() * 0.35), s=s)
    return m


def rock_a(): return _rock('rock-a', 2, [(0.8, (0, 0, 0.3), (1.2, 1, 0.8)), (0.4, (0.85, 0.2, 0.12), (1, 1, 0.8))], '#6b7088')
def rock_b(): return _rock('rock-b', 5, [(0.7, (0, 0, 0.45), (0.9, 0.9, 1.35)), (0.45, (-0.6, 0.3, 0.2), (1.1, 1, 0.9)), (0.25, (0.5, -0.4, 0.08), (1, 1, 0.8))], '#767389')


def cliff_rock():
    m = Model('cliff-rock', 11)
    for i in range(7):
        x = (i - 3) * 0.85
        h = m.rnd.uniform(1.2, 2.7)
        m.rock(1.0, (x, m.rnd.uniform(-0.3, 0.4), h * 0.18), col=mix('#4f4a68', '#8d88a5', m.rnd.random()), s=(0.85, 0.95, h * 0.62))
    for i in range(6):
        m.leaves(0.32, (m.rnd.uniform(-2.6, 2.6), -0.55, m.rnd.uniform(0.1, 0.6)), 14, 0.34, ('#1f4a34', '#4f9a4a', '#a5d86c'), core=0.6)
    return m


def bush():
    m = Model('bush', 7)
    g = ('#1c4636', '#4a9550', '#aee07a')
    m.leaves(0.62, (0, 0, 0.4), 60, 0.4, g, s=(1.1, 1.1, 0.85))
    m.leaves(0.42, (0.6, 0.15, 0.26), 34, 0.34, g)
    m.leaves(0.38, (-0.5, -0.25, 0.24), 30, 0.34, g)
    return m


def fern():
    m = Model('fern', 3)
    bm = bmesh.new()
    N, C, F = [], [], []
    V = []
    for i in range(9):
        a = i / 9 * tau + 0.2
        d, q = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
        L = m.rnd.uniform(0.6, 0.95)
        prev = None
        for j in range(6):
            k = j / 5
            c = d * L * k + Vector((0, 0, 0.55 * L * sin(k * 2.4)))
            w = 0.13 * sin((k * 0.92 + 0.08) * pi) + 0.005
            b = len(V)
            V += [c - q * w - Vector((0, 0, w * 0.5)), c, c + q * w - Vector((0, 0, w * 0.5))]
            C += [mix('#1d5a4a', '#8fe0a0', k)] * 3
            N += [Vector((0, 0, 1)) * 0.8 + d * 0.4] * 3
            if prev is not None:
                F += [[prev, prev + 1, b + 1, b], [prev + 1, prev + 2, b + 2, b + 1]]
            prev = b
    m.parts.append(dict(node='root', mat='leaf', verts=V, faces=F, cols=C, normals=[n.normalized() for n in N], weights=None))
    bm.free()
    return m


def flower():
    """petals are white: the site tints each instance"""
    m = Model('flower', 3)
    V, F, C, N = [], [], [], []
    def quad(ps, c):
        b = len(V)
        V.extend(ps); F.append([b + i for i in range(len(ps))]); C.extend([lin(c)] * len(ps)); N.extend([Vector((0, 0, 1))] * len(ps))
    for x, y, h, s in ((0, 0, 0.55, 1), (0.22, 0.1, 0.4, 0.8), (-0.12, 0.2, 0.46, 0.85)):
        quad([Vector((x - 0.015, y, 0)), Vector((x + 0.015, y, 0)), Vector((x + 0.012, y, h)), Vector((x - 0.012, y, h))], '#5f9a4a')
        for i in range(5):
            a = i / 5 * tau
            d, q = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
            c = Vector((x, y, h))
            quad([c, c + d * 0.09 * s - q * 0.055 * s + Vector((0, 0, 0.03)), c + d * 0.16 * s + Vector((0, 0, 0.045)), c + d * 0.09 * s + q * 0.055 * s + Vector((0, 0, 0.03))], '#ffffff')
        quad([Vector((x + cos(i / 5 * tau) * 0.035 * s, y + sin(i / 5 * tau) * 0.035 * s, h + 0.03)) for i in range(5)], '#ffd75e')
    m.parts.append(dict(node='root', mat='leaf', verts=V, faces=F, cols=C, normals=N, weights=None))
    return m


def reeds():
    m = Model('reeds', 6)
    for i in range(9):
        a, R = i * 2.4, 0.1 + i * 0.035
        x, y, h = cos(a) * R, sin(a) * R, m.rnd.uniform(0.8, 1.5)
        m.tube([(x, y, 0), (x * 1.2, y * 1.2, h * 0.6), (x * 1.6, y * 1.6, h)], [0.022, 0.01], grad=('#2e6048', '#9ac878'), seg=4, smooth=2)
        if i % 2 == 0:
            m.cyl(0.05, 0.045, 0.26, (x * 1.62, y * 1.62, h), col='#7a4a2c', seg=6, bevel=0.015)
    return m


def stump():
    m = Model('stump', 2)
    m.cyl(0.52, 0.42, 0.55, (0, 0, 0.25), grad=BARK, seg=12, wob=0.06)
    for r, c in ((0.38, '#d9b182'), (0.26, '#b98a5c'), (0.12, '#d9b182')):
        m.cyl(r, r, 0.02, (0, 0, 0.55 + (0.4 - r) * 0.04), col=c, seg=12, bevel=0)
    for i in range(4):
        a = i * 1.7
        m.tube([(cos(a) * 0.3, sin(a) * 0.3, 0.25), (cos(a) * 0.7, sin(a) * 0.7, 0.05), (cos(a) * 1.0, sin(a) * 1.0, -0.1)], [0.16, 0.03], BARK[0], seg=5, smooth=3)
    m.ball(0.14, (0.42, -0.3, 0.35), s=(1, 1, 0.5), col='#e2795a', sub=1)
    return m


ALL = [tree_oak, tree_sakura, tree_birch, tree_pine, tree_pine_snow, tree_ember, tree_willow, mushroom_giant, mushroom_small,
       crystal_violet, crystal_ice, rock_a, rock_b, cliff_rock, bush, fern, flower, reeds, stump]
