"""Props, physics toys and obstacles."""
from kit import *

WOOD = ('#5a3b26', '#8a5f3c')


def _wood(m): return mix(*WOOD, m.rnd.random())


def crate():
    m = Model('crate'); m.ground = False
    for f in range(6):
        rot = [(0, 0, 0), (0, 0, pi / 2), (0, 0, pi), (0, 0, -pi / 2), (pi / 2, 0, 0), (-pi / 2, 0, 0)][f]
        R = Euler(rot).to_matrix()
        for i in range(4):
            m.box((0.23, 0.06, 0.94), R @ Vector(((i - 1.5) * 0.235, -0.45, 0)), rot, _wood(m), bevel=0.012, jit=0.12)
        for z in (-0.41, 0.41):
            m.box((0.98, 0.07, 0.15), R @ Vector((0, -0.485, z)), rot, '#6b4529', bevel=0.02)
        m.box((0.13, 0.05, 1.05), R @ Vector((0, -0.49, 0)), (Matrix(R) @ Matrix.Rotation(0.75, 3, 'Y')).to_euler(), '#6b4529', bevel=0.015)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1):
                m.box((0.13, 0.13, 0.13), (x * 0.47, y * 0.47, z * 0.47), col='#5b5f73', mat='metal', bevel=0.02)
    return m


def barrel():
    m = Model('barrel'); m.ground = False
    n = 12
    for i in range(n):
        a = i / n * tau
        m.tube([(cos(a) * 0.33, sin(a) * 0.33, -0.55), (cos(a) * 0.41, sin(a) * 0.41, 0), (cos(a) * 0.33, sin(a) * 0.33, 0.55)], [0.095, 0.115, 0.095], _wood(m), seg=5, smooth=3)
    for z, r in ((-0.42, 0.43), (-0.16, 0.5), (0.16, 0.5), (0.42, 0.43)):
        m.cyl(r, r, 0.07, (0, 0, z), col='#6a6f86', mat='metal', seg=16, bevel=0.01)
    for z in (-0.5, 0.5):
        m.cyl(0.35, 0.35, 0.04, (0, 0, z), col='#a87b4c', seg=14, bevel=0)
    return m


def dummy():
    m = Model('dummy'); m.ground = False
    m.lathe([(0.001, -0.95), (0.42, -0.93), (0.45, -0.8), (0.2, -0.62), (0.09, -0.55), (0.08, -0.2)], '#7c5436', seg=12)
    m.lathe([(0.1, -0.35), (0.3, -0.2), (0.34, 0.15), (0.27, 0.42), (0.1, 0.5)], '#d9b778', seg=10, wob=0.03)
    for z in (-0.12, 0.3):
        m.cyl(0.345, 0.345, 0.06, (0, 0, z), col='#7a3d35', seg=10, bevel=0.01)
    m.box((1.35, 0.11, 0.11), (0, 0, 0.3), col='#7c5436', bevel=0.03)
    for x in (-0.66, 0.66):
        m.ball(0.13, (x, 0, 0.3), col='#e0c284', sub=1, wob=0.2)
    m.ball(0.27, (0, 0, 0.78), col='#e3c68b', wob=0.08)
    for x in (-0.1, 0.1):
        for r in (0.7, -0.7):
            m.box((0.13, 0.02, 0.03), (x, -0.262, 0.82), (0, r, 0), '#46303a', bevel=0)
    m.cyl(0.2, 0.2, 0.03, (0, -0.33, 0.08), (pi / 2, 0, 0), '#f2ead8', seg=14, bevel=0)
    m.cyl(0.13, 0.13, 0.03, (0, -0.345, 0.08), (pi / 2, 0, 0), '#c8413f', seg=14, bevel=0)
    m.cyl(0.05, 0.05, 0.03, (0, -0.36, 0.08), (pi / 2, 0, 0), '#ffd75e', seg=10, bevel=0)
    m.lathe([(0.29, 0.86), (0.31, 0.95), (0.2, 1.1), (0.001, 1.16)], '#7d859c', seg=12, mat='metal')
    return m


def ball():
    m = Model('ball'); m.ground = False
    def c(p):
        a = (math.atan2(p.y, p.x) + pi) / tau * 6
        return '#fff3dc' if abs(p.z) > 0.43 else ['#e8574f', '#fff3dc', '#3f86d8', '#fff3dc', '#ffc247', '#fff3dc'][int(a) % 6]
    m.ball(0.5, sub=3, colfn=c, jit=0)
    return m


def pumpkin():
    m = Model('pumpkin'); m.ground = False
    for i in range(9):
        a = i / 9 * tau
        m.ball(0.3, (cos(a) * 0.22, sin(a) * 0.22, 0), (0, 0, a), mix('#d9631e', '#f59a35', m.rnd.random()), s=(0.95, 0.62, 1.25))
    m.tube([(0, 0, 0.3), (0.02, 0, 0.44), (0.12, 0.03, 0.55)], [0.08, 0.045], '#4f6b2c', seg=6)
    return m


def snowball():
    m = Model('snowball'); m.ground = False
    m.ball(0.7, sub=3, wob=0.09, col='#eef6ff')
    return m


def boulder():
    m = Model('boulder', 4); m.ground = False
    m.ball(1.0, sub=2, wob=0.16, col='#4b4152', freq=1.1)
    for i in range(6):
        d = Vector([m.rnd.gauss(0, 1) for _ in range(3)]).normalized()
        q = d.orthogonal().normalized()
        m.tube([(d + q * k).normalized() * 1.03 for k in (-0.5, -0.2, 0.15, 0.45)], [0.01, 0.06, 0.05, 0.01], mat='glow:#ff6a2b:3', seg=4, smooth=2)
    return m


def shard():
    m = Model('shard')
    m.node('spin', (0, 0, 0), Idle=(3, lambda k: dict(r=(0, 0, k * tau), l=(0, 0, 0.12 * sin(k * tau)))))
    m.ground = False
    m.cyl(0.26, 0.001, 0.62, (0, 0, 0.31), mat='glow:#6ff0ff:2.4', seg=6, bevel=0)
    m.cyl(0.001, 0.26, 0.42, (0, 0, -0.21), mat='glow:#6ff0ff:2.4', seg=6, bevel=0)
    m.node('ring', (0, 0, 0), Idle=(3, lambda k: dict(r=(0.5, 0, -k * tau))))
    m.tube([(cos(i / 14 * tau) * 0.52, sin(i / 14 * tau) * 0.52, 0) for i in range(15)], [0.03, 0.03], '#f0c766', mat='gold', seg=5, smooth=0, cap=False)
    return m


def hay():
    m = Model('hay'); m.ground = False
    m.cyl(0.6, 0.6, 0.95, (0, 0, 0), (0, pi / 2, 0), '#e0b958', seg=18, bevel=0.07, wob=0.05)
    for x in (-0.28, 0.28):
        m.cyl(0.625, 0.625, 0.07, (x, 0, 0), (0, pi / 2, 0), '#a5753a', seg=18, bevel=0.01)
    for x in (-0.5, 0.5):
        for r in (0.42, 0.24):
            m.cyl(r, r, 0.03, (x * 0.975, 0, 0), (0, pi / 2, 0), '#c79b43' if r > 0.3 else '#eccb72', seg=16, bevel=0)
    return m


def lantern():
    m = Model('lantern')
    m.rock(0.24, (0, 0, 0.05), col='#6d7087')
    m.tube([(0, 0, 0), (0.03, 0, 1.0), (0, 0, 1.9), (0.2, 0, 2.25), (0.5, 0, 2.2)], [0.085, 0.065, 0.05, 0.04], grad=WOOD, seg=7)
    m.tube([(0, 0, 1.75), (0.18, 0, 1.95), (0.3, 0, 2.2)], [0.03, 0.03], '#5a3b26', seg=5)
    m.node('lamp', (0.5, 0, 2.2), Idle=(4, lambda k: dict(r=(0.09 * sin(k * tau), 0.13 * sin(k * tau + 1), 0))))
    m.cyl(0.012, 0.012, 0.18, (0.5, 0, 2.1), col='#3a3a46', seg=4, bevel=0)
    m.lathe([(0.001, 2.05), (0.2, 1.93), (0.17, 1.9)], '#3c4058', mat='metal', seg=6, loc=(0.5, 0, 0))
    m.cyl(0.12, 0.14, 0.27, (0.5, 0, 1.76), mat='glow:#ffbe62:3', seg=6, bevel=0)
    for i in range(6):
        a = i / 6 * tau
        m.box((0.022, 0.022, 0.3), (0.5 + cos(a) * 0.145, sin(a) * 0.145, 1.77), (0, 0, a), '#3c4058', mat='metal', bevel=0)
    m.cyl(0.17, 0.12, 0.05, (0.5, 0, 1.61), (pi, 0, 0), '#3c4058', mat='metal', seg=6, bevel=0)
    m.fx('fx_glow', (0.5, 0, 1.77), 2.4)
    return m


def fence():
    m = Model('fence', 3)
    for x in (-1, 1):
        m.cyl(0.09, 0.075, 1.0, (x, 0, 0.48), (0, m.rnd.uniform(-.05, .05), 0), _wood(m), seg=7, wob=0.03)
    for z in (0.38, 0.74):
        m.box((2.2, 0.06, 0.13), (0, m.rnd.uniform(-.03, .03), z), (0, m.rnd.uniform(-.05, .05), 0), _wood(m), bevel=0.03, cuts=1, wob=0.03)
    return m


def banner():
    m = Model('banner')
    m.rock(0.32, (0, 0, 0.05), col='#6d7087')
    m.cyl(0.07, 0.05, 4.2, (0, 0, 2.1), col='#5a3b26', seg=8)
    m.ball(0.13, (0, 0, 4.25), col='#f0c766', mat='gold')
    m.tube([(-0.75, 0, 3.85), (0, 0, 3.95), (0.75, 0, 3.85)], [0.045, 0.045], '#5a3b26', seg=6)
    for i in range(4):  # cloth as a chain so it ripples
        z = 3.85 - i * 0.62
        m.node(f'cloth{i}', (0, -0.05, z), 'root' if i == 0 else f'cloth{i - 1}', Idle=(4, lambda k, i=i: dict(r=(0.1 * sin(k * tau - i * 0.9) - 0.03 * i, 0, 0.03 * sin(k * tau - i)))))
        if i < 3:
            m.box((1.25, 0.04, 0.63), (0, -0.05, z - 0.31), col=mix('#3146a8', '#1f2c78', i / 3), bevel=0.01, jit=0)
            for sx in (-1, 1):
                m.box((0.07, 0.05, 0.63), (sx * 0.6, -0.05, z - 0.31), col='#f0c766', bevel=0.01, jit=0)
        else:
            m.poly([(-0.625, 0), (0, -0.12), (0.625, 0), (0.625, -0.62), (0, -0.28), (-0.625, -0.62)][0:1] + [(0.625, 0), (0.625, -0.6), (0, -0.25), (-0.625, -0.6)], 0.04, (0, -0.05, z), col='#1f2c78', jit=0)
        if i == 1:
            m.logo(1.02, (0, -0.09, z - 0.3), depth=0.03, col='#fff3d6')
    return m


def bench():
    m = Model('bench')
    for x in (-0.75, 0.75):
        m.box((0.16, 0.55, 0.45), (x, 0, 0.22), col='#7b7f95', bevel=0.05, wob=0.02)
        m.box((0.1, 0.1, 0.65), (x, 0.26, 0.75), (-0.15, 0, 0), '#5a3b26', bevel=0.02)
    for y in (-0.18, 0, 0.18):
        m.box((1.95, 0.165, 0.08), (0, y, 0.49), col=_wood(m), bevel=0.025)
    for z in (0.75, 0.96):
        m.box((1.95, 0.06, 0.16), (0, 0.27 + (z - 0.7) * 0.15, z), (-0.15, 0, 0), _wood(m), bevel=0.025)
    return m


def signpost():
    m = Model('signpost', 5)
    m.cyl(0.1, 0.08, 2.5, (0, 0, 1.25), (0.03, 0.02, 0), '#6b4529', seg=8, wob=0.03)
    m.cyl(0.16, 0.02, 0.22, (0, 0, 2.6), col='#4a3a68', seg=8)
    for i, (z, sg, c) in enumerate(((2.15, 1, '#a9743f'), (1.7, -1, '#b98650'), (1.25, 1, '#93633a'))):
        m.poly([(-0.25, -0.16), (0.85, -0.16), (1.1, 0), (0.85, 0.16), (-0.25, 0.16)], 0.08, (0, -0.1, z), (0, m.rnd.uniform(-.08, .08), 0 if sg > 0 else pi), c, bevel=0.02)
        m.box((0.6, 0.02, 0.05), (sg * 0.35, -0.155, z), col='#fff0cf', bevel=0)
    for i in range(4):
        m.rock(0.18, (cos(i * 1.6) * 0.25, sin(i * 1.6) * 0.25, 0.04), col='#6d7087')
    return m


def bridge():
    """spans local X, 11.6 m long, 3 m wide; the deck follows the curve the player walks on"""
    m = Model('bridge')
    L, W = 11.6, 3.0
    H = lambda x: 0.35 + cos(x / L * pi) * 0.9
    n = 27
    for i in range(n):
        x = -L / 2 + L * (i + 0.5) / n
        sl = math.atan2(H(x + .1) - H(x - .1), .2)
        m.box((L / n * 0.93, W + m.rnd.uniform(-.08, .1), 0.13), (x, 0, H(x) - 0.06), (0, -sl, m.rnd.uniform(-.015, .015)), _wood(m), bevel=0.025, jit=0.12)
    for sy in (-1, 1):
        y = sy * (W / 2 - 0.05)
        m.tube([(-L / 2 + L * i / 8, y * 0.92, H(-L / 2 + L * i / 8) - 0.26) for i in range(9)], [0.15, 0.15], '#4a3226', seg=6, smooth=3)
        m.tube([(-L / 2 + L * i / 8, y, H(-L / 2 + L * i / 8) + 0.92) for i in range(9)], [0.075, 0.075], '#8a5f3c', seg=6, smooth=3)
        m.tube([(-L / 2 + L * i / 8, y, H(-L / 2 + L * i / 8) + 0.5) for i in range(9)], [0.04, 0.04], '#c7a06a', seg=5, smooth=3)
        for i in range(7):
            x = -L / 2 + L * i / 6
            big = i in (0, 6)
            m.box((0.24 if big else 0.13, 0.24 if big else 0.13, 1.45 if big else 1.1), (x, y, H(x) + (0.5 if big else 0.42)), col='#5a3b26', bevel=0.04)
            if big:
                m.cyl(0.2, 0.02, 0.25, (x, y, H(x) + 1.33), col='#4a3a68', seg=6)
                m.ball(0.12, (x, y - sy * 0.0, H(x) + 1.55), mat='glow:#7df3ff:2.4', sub=1)
        for sx in (-1, 1):
            m.rock(0.7, (sx * (L / 2 - 0.2), sy * 1.55, -0.2), col='#6b7088')
    return m


def hero_sword():
    m = Model('hero-sword'); m.ground = False
    _blade(m)
    return m


def _blade(m, up=1):
    """grip at the origin, blade towards +Z"""
    pts = [(-0.13, 0), (0.13, 0), (0.115, 1.15), (0, 1.5), (-0.115, 1.15)]
    m.poly(pts, 0.05, (0, 0, 0.2), col='#dfe8ff', mat='metal', bevel=0.022)
    m.box((0.035, 0.075, 1.05), (0, 0, 0.78), mat='glow:#6ff0ff:2.6', bevel=0)
    m.tube([(-0.36, 0, 0.3), (-0.2, 0, 0.17), (0, 0, 0.16), (0.2, 0, 0.17), (0.36, 0, 0.3)], [0.03, 0.06, 0.075, 0.06, 0.03], '#f0c766', mat='gold', seg=6)
    m.ball(0.085, (0, -0.05, 0.17), mat='glow:#c07bff:2.6', sub=1)
    m.cyl(0.05, 0.045, 0.36, (0, 0, -0.03), col='#3b2a5e', seg=8)
    for z in (-0.14, -0.04, 0.06):
        m.cyl(0.056, 0.056, 0.03, (0, 0, z), col='#f0c766', mat='gold', seg=8, bevel=0)
    m.ball(0.08, (0, 0, -0.26), col='#f0c766', mat='gold')


def gate():
    """arrival arch with the AETHER wordmark. The way through is 5 m wide."""
    m = Model('gate', 6)
    for sx in (-1, 1):
        x = sx * 3.3
        m.box((1.5, 1.5, 0.5), (x, 0, 0.2), col='#666a82', bevel=0.09, wob=0.03)
        m.box((1.05, 1.05, 3.9), (x, 0, 2.3), col='#5a5e76', bevel=0.08, taper=0.86, cuts=2, wob=0.05)
        m.at((x, 0, 0)); m.stones(1.02, 1.02, 3.6, 0.5, 34, size=0.3); m.at()
        m.box((1.35, 1.35, 0.32), (x, 0, 4.35), col='#7b7f99', bevel=0.08)
        m.cyl(0.42, 0.24, 0.35, (x, 0, 4.68), col='#3c4058', mat='metal', seg=8)
        m.ball(0.34, (x, 0, 5.15), mat='glow:#7df3ff:2.2', sub=2)
        m.fx('fx_glow', (x, 0, 5.15), 3.2)
        for i in range(8):
            m.leaves(0.34, (x + m.rnd.uniform(-.6, .6), -0.5 + m.rnd.uniform(-.1, .1), 0.4 + i * 0.5), 15, 0.32, ('#1f4a34', '#4f9a4a', '#b5dc6c'), core=0.55)
    m.tube([(-3.3, 0, 4.0), (-1.7, 0, 5.05), (0, 0, 5.4), (1.7, 0, 5.05), (3.3, 0, 4.0)], [0.3, 0.26, 0.3], '#5a3b26', seg=8)
    m.tube([(-3.1, -0.12, 4.3), (-1.2, -0.3, 5.0), (0.3, 0.3, 5.55), (1.6, -0.3, 5.2), (3.1, 0.1, 4.3)], [0.09, 0.13, 0.08], '#6f4c33', seg=6)
    for i in range(11):
        t = (i - 5) / 5
        m.leaves(0.42, (t * 3.0, m.rnd.uniform(-.2, .2), 5.5 - t * t * 1.2), 20, 0.36, ('#8e3f74', '#ee8fbb', '#ffe0ea'), core=0.6)
    m.node('sign', (0, -0.05, 4.95), Idle=(5, lambda k: dict(r=(0.05 * sin(k * tau), 0.025 * sin(k * tau + 1), 0))))
    for sx in (-1, 1):
        m.cyl(0.025, 0.025, 0.9, (sx * 1.5, -0.05, 4.55), col='#c7a06a', seg=5, bevel=0)
    m.box((4.3, 0.16, 1.25), (0, -0.05, 3.7), col='#33235c', bevel=0.08)
    m.box((4.5, 0.2, 0.12), (0, -0.05, 4.33), col='#f0c766', mat='gold', bevel=0.03)
    m.box((4.5, 0.2, 0.12), (0, -0.05, 3.07), col='#f0c766', mat='gold', bevel=0.03)
    m.logo(3.7, (0, -0.17, 3.7), depth=0.1, mat='glow:#fff1d0:1.6')
    return m


def market_stall():
    m = Model('market-stall', 3)
    for x in (-1.3, 1.3):
        for y in (-0.8, 0.8):
            m.cyl(0.07, 0.06, 2.5 if y > 0 else 2.15, (x, y, 1.2), col='#6b4529', seg=7)
    m.box((2.9, 0.9, 0.12), (0, -0.55, 0.95), col='#8a5f3c', bevel=0.03)
    for i in range(7):
        m.box((0.4, 0.06, 0.85), ((i - 3) * 0.41, -0.95, 0.5), col=_wood(m), bevel=0.02)
    for i in range(8):
        m.box((0.4, 2.25, 0.05), ((i - 3.5) * 0.4, -0.1, 2.42), (0.2, 0, 0), '#d94f4a' if i % 2 else '#fff1d6', bevel=0.01, jit=0)
        m.cyl(0.2, 0.2, 0.05, ((i - 3.5) * 0.4, -1.2, 2.17), (pi / 2, 0, 0), '#d94f4a' if i % 2 else '#fff1d6', seg=10, bevel=0)
    for bx, c in ((-0.95, '#e2502a'), (0, '#8fc84a'), (0.95, '#f2b53c')):
        m.box((0.75, 0.6, 0.2), (bx, -0.55, 1.1), (0.15, 0, 0), '#6b4529', bevel=0.03)
        for i in range(9):
            m.ball(0.11, (bx + (i % 3 - 1) * 0.21, -0.55 + (i // 3 - 1) * 0.17, 1.25 + (i // 3) * 0.02), col=c, sub=1, jit=0.15)
    return m


def cart():
    m = Model('cart', 3)
    m.at((0, 0, 0), (0.0, 0, 0))
    m.box((1.4, 2.0, 0.12), (0, 0, 0.75), col='#8a5f3c', bevel=0.03)
    for sx in (-1, 1):
        for z in (0.92, 1.14):
            m.box((0.07, 2.05, 0.18), (sx * 0.7, 0, z), (0, sx * 0.15, 0), _wood(m), bevel=0.02)
        m.tube([(sx * (0.82), cos(i / 16 * tau) * 0.58, 0.58 + sin(i / 16 * tau) * 0.58) for i in range(17)], [0.07, 0.07], '#4a3226', seg=6, smooth=0, cap=False)
        for i in range(4):
            m.box((0.06, 0.07, 1.1), (sx * 0.82, 0, 0.58), (i * pi / 4, 0, 0), '#8a5f3c', bevel=0.01)
        m.box((0.08, 1.5, 0.08), (sx * 0.45, -1.7, 0.66), (0.1, 0, 0), '#6b4529', bevel=0.02)
    for i in range(12):
        m.ball(0.24, (m.rnd.uniform(-.45, .45), m.rnd.uniform(-.75, .75), 0.98 + m.rnd.uniform(0, .25)), col=mix('#d9631e', '#f59a35', m.rnd.random()), s=(1, 1, .8), sub=1)
    return m


def cauldron():
    m = Model('cauldron')
    m.lathe([(0.3, 0.2), (0.62, 0.35), (0.75, 0.75), (0.62, 1.1), (0.72, 1.2), (0.6, 1.2), (0.52, 1.05)], '#33364a', mat='metal', seg=16)
    m.cyl(0.58, 0.58, 0.04, (0, 0, 1.06), mat='glow:#7dff9a:1.8', seg=16, bevel=0)
    for i in range(5):
        m.box((0.16, 0.9, 0.14), (0, 0, 0.1), (0, 0, i * pi / 5), '#4a3226', bevel=0.03)
    m.fx('fx_bubbles', (0, 0, 1.1), 0.5)
    return m


# ---------------------------------------------------------------- obstacles
def log_hurdle():
    m = Model('log-hurdle', 4)
    m.cyl(0.42, 0.38, 3.6, (0, 0, 0.36), (0, pi / 2, 0), '#6d4a33', seg=11, wob=0.07, cuts=0) if False else m.tube([(-1.8, 0, 0.36), (-0.5, 0.05, 0.4), (0.7, -0.05, 0.36), (1.8, 0, 0.38)], [0.42, 0.39, 0.4, 0.36], '#6d4a33', seg=11)
    for sx in (-1, 1):
        m.cyl(0.33, 0.33, 0.03, (sx * 1.81, 0, 0.37), (0, pi / 2, 0), '#d9b182', seg=11, bevel=0)
        m.cyl(0.17, 0.17, 0.03, (sx * 1.825, 0, 0.37), (0, pi / 2, 0), '#b98a5c', seg=11, bevel=0)
    m.tube([(0.5, 0, 0.6), (0.65, 0.1, 0.95), (0.9, 0.1, 1.15)], [0.12, 0.05], '#6d4a33', seg=6)
    for i in range(5):
        m.leaves(0.26, (m.rnd.uniform(-1.6, 1.5), m.rnd.uniform(-.15, .15), 0.72), 12, 0.24, ('#1f4a34', '#5aa04a', '#b5dc6c'), core=0.6, s=(1.4, 1, .5))
    return m


def spinner():
    """a padded beam that sweeps round. Clip Idle = one turn"""
    m = Model('spinner')
    m.cyl(0.6, 0.5, 0.5, (0, 0, 0.2), col='#6d7087', seg=10, wob=0.03)
    m.cyl(0.2, 0.16, 1.1, (0, 0, 0.8), col='#5a3b26', seg=10)
    m.node('arm', (0, 0, 0.62), Idle=(3.6, lambda k: dict(r=(0, 0, k * tau))))
    m.cyl(0.3, 0.3, 0.3, (0, 0, 0.62), col='#f0c766', mat='gold', seg=10)
    for sx in (-1, 1):
        m.cyl(0.1, 0.1, 2.5, (sx * 1.35, 0, 0.62), (0, pi / 2, 0), '#8a5f3c', seg=8)
        for i in range(5):
            m.cyl(0.22, 0.22, 0.27, (sx * (1.35 + i * 0.28), 0, 0.62), (0, pi / 2, 0), '#d94f4a' if i % 2 else '#fff1d6', seg=10, bevel=0.05, jit=0)
    return m


def pendulum():
    """a rune blade swinging under a stone arch. Clip Idle swings +-60 degrees along X"""
    m = Model('pendulum', 7)
    for sx in (-1, 1):
        for i in range(5):
            m.box((0.85, 0.85, 0.85), (sx * (2.6 - i * 0.06), m.rnd.uniform(-.05, .05), 0.4 + i * 0.82), (0, 0, m.rnd.uniform(-.1, .1)), mix('#5d6480', '#8a90a8', m.rnd.random()), bevel=0.09, wob=0.05)
    m.box((6.4, 1.0, 0.75), (0, 0, 4.6), (0, 0.02, 0), '#6b7290', bevel=0.12, cuts=2, wob=0.06)
    for i in range(5):
        m.box((0.12, 0.03, 0.3), ((i - 2) * 0.9, -0.52, 4.6), (0, m.rnd.uniform(-.5, .5), 0), mat='glow:#6ff0ff:2.4', bevel=0)
    m.node('swing', (0, 0, 4.3), Idle=(3, lambda k: dict(r=(0, 1.0 * sin(k * tau), 0))))
    m.cyl(0.07, 0.07, 2.9, (0, 0, 2.85), col='#7d859c', mat='metal', seg=6)
    m.poly([(-0.2, 1.75), (0.2, 1.75), (0.3, 1.5), (0.95, 1.3), (0.75, 0.75), (0, 0.45), (-0.75, 0.75), (-0.95, 1.3), (-0.3, 1.5)], 0.16, col='#b9c3dd', mat='metal', bevel=0.06)
    m.ball(0.17, (0, 0, 1.25), s=(1, 1, 1), mat='glow:#c07bff:3', sub=1)
    return m


def geyser():
    m = Model('geyser', 5)
    m.lathe([(1.3, -0.1), (1.05, 0.2), (0.7, 0.5), (0.45, 0.52), (0.38, 0.25)], '#3b2f3a', seg=13, wob=0.12)
    m.cyl(0.4, 0.4, 0.05, (0, 0, 0.27), mat='glow:#ff7a2b:3', seg=12, bevel=0)
    for i in range(6):
        a = i * 1.05
        m.tube([(cos(a) * 0.5, sin(a) * 0.5, 0.52), (cos(a + .1) * 0.85, sin(a + .1) * 0.85, 0.36), (cos(a) * 1.2, sin(a) * 1.2, 0.08)], [0.05, 0.07, 0.02], mat='glow:#ff7a2b:3', seg=4, smooth=2)
        m.rock(0.25, (cos(a + .5) * 1.2, sin(a + .5) * 1.2, 0.05), col='#3b2f3a')
    return m


def bounce_mushroom():
    """a springy cap. Clips: Idle, Bounce"""
    m = Model('bounce-mushroom', 4)
    m.cyl(0.42, 0.34, 0.6, (0, 0, 0.25), grad=('#b7a3c9', '#fff1e6'), seg=12)
    m.node('cap', (0, 0, 0.5), Idle=(2.4, lambda k: dict(s=(1 + 0.03 * sin(k * tau), 1 + 0.03 * sin(k * tau), 1 - 0.05 * sin(k * tau)))),
           Bounce=(0.7, lambda k: (lambda q: dict(s=(1 - q * 0.35, 1 - q * 0.35, 1 + q)))(-0.6 * math.exp(-5 * k) * cos(k * 18) if k < 1 else 0)))
    m.lathe([(0.35, 0.5), (1.15, 0.5), (1.28, 0.66), (1.1, 0.95), (0.6, 1.12), (0.001, 1.16)], None, seg=20, grad=('#1f7f8f', '#8dffd9'), wob=0.03)
    for i in range(9):
        a, R = i * 2.4, 0.32 * math.sqrt(i)
        m.ball(0.13, (cos(a) * R, sin(a) * R, 1.13 - (R / 1.1) ** 2.2 * 0.24), s=(1, 1, .5), mat='glow:#fff3a8:1.8', sub=1)
    return m


def rune_step():
    """a floating slab you can stand on"""
    m = Model('rune-step', 6); m.ground = False
    m.box((2.1, 2.1, 0.32), (0, 0, -0.16), col='#6b7290', bevel=0.12, cuts=2, wob=0.05)
    m.lathe([(0.001, -1.0), (0.45, -0.65), (0.85, -0.28)], '#4a4f6b', seg=8, wob=0.14)
    m.tube([(cos(i / 20 * tau) * 0.72, sin(i / 20 * tau) * 0.72, 0.012) for i in range(21)], [0.035, 0.035], mat='glow:#6ff0ff:2.2', seg=4, smooth=0, cap=False)
    for r in (0, pi / 3, -pi / 3):
        m.box((1.15, 0.05, 0.03), (0, 0, 0.012), (0, 0, r), mat='glow:#6ff0ff:2.2', bevel=0)
    return m


def thorns():
    """crystal spikes that thrust up and sink back. Clip Idle"""
    m = Model('thorns', 5)
    m.cyl(1.35, 1.2, 0.12, (0, 0, 0.02), col='#3d2f5e', seg=14, wob=0.08)
    def f(k):
        u = 0 if k < .45 else min(1, (k - .45) / .06) if k < .8 else max(0, 1 - (k - .8) / .15)
        return dict(l=(0, 0, -1.5 * (1 - u)))
    m.node('spikes', (0, 0, 0), Idle=(3, f))
    for i in range(9):
        a, R = i * 2.4, 0.32 * math.sqrt(i)
        h = 1.5 - R * 0.55
        m.cyl(0.17, 0.004, h, (cos(a) * R, sin(a) * R, h / 2), (-sin(a) * R * .3, cos(a) * R * .3, 0), None, seg=5, bevel=0, mat='gloss', grad=('#5a1f9e', '#ff9df0'))
    return m


def tent():
    m = Model('tent')
    m.poly([(-1.5, 0), (1.5, 0), (0.08, 2.1), (-0.08, 2.1)], 0.05, (0, 1.25, 0), col='#a8433f')
    for sx in (-1, 1):
        for i in range(5):
            m.box((0.05, 0.56, 2.6), (sx * 0.76, -1.1 + i * 0.56, 1.03), (0, -sx * 0.62, 0), '#d9574d' if i % 2 else '#f5e3c0', bevel=0.01, jit=0.02)
        m.box((0.05, 0.9, 1.5), (sx * 0.95, -1.42, 0.62), (0, -sx * 0.62, sx * 0.5), '#c04c44', bevel=0.01)
        m.cyl(0.05, 0.05, 2.7, (sx * 0.7, -1.4, 1.1), (0, -sx * 0.62, 0), '#6b4529', seg=6)
    m.cyl(0.05, 0.05, 3.1, (0, -0.05, 2.12), (pi / 2, 0, 0), '#6b4529', seg=6)
    m.box((1.2, 1.9, 0.1), (0, 0.1, 0.06), col='#4c6fb0', bevel=0.04)
    m.box((1.0, 0.4, 0.2), (0, 0.8, 0.15), col='#f5e3c0', bevel=0.08)
    return m


def pillar():
    m = Model('pillar', 9)
    m.box((1.5, 1.5, 0.4), (0, 0, 0.15), col='#68708c', bevel=0.09, wob=0.04)
    z = 0.35
    for i in range(4):
        h = 0.85 - i * 0.05
        m.cyl(0.5, 0.48, h, (m.rnd.uniform(-.05, .05), m.rnd.uniform(-.05, .05), z + h / 2), (0, 0, m.rnd.random()), mix('#7a82a0', '#a2aac2', m.rnd.random()), seg=12, bevel=0.06, wob=0.04)
        z += h
    m.rock(0.5, (0.05, 0, z), col='#7a82a0', s=(1, 1, .6))
    for i in range(3):
        a = i * 1.3 - 2.6
        m.box((0.09, 0.05, 0.42), (cos(a) * 0.49, sin(a) * 0.49, 1.6 + (i % 2) * .3), (0, 0, a + pi / 2), mat='glow:#6ff0ff:2.2', bevel=0)
    for i in range(6):
        a = i * 1.1
        m.leaves(0.28, (cos(a) * 0.55, sin(a) * 0.55, 0.35 + i * 0.4), 13, 0.26, ('#1d4c45', '#3f9078', '#a5e0b0'), core=0.55)
    return m


def ice_spire():
    m = Model('ice-spire', 8)
    for i, (x, y, h, r) in enumerate(((0, 0, 4.6, .8), (.8, .3, 2.7, .5), (-.7, .4, 3.1, .5), (.3, -.75, 1.9, .42), (-.5, -.55, 1.4, .36))):
        m.cyl(r, 0.03, h, (x, y, h / 2 - .1), (-y * .15, x * .15, i), None, seg=6, bevel=0, mat='gloss', grad=('#3f86d0', '#f2fdff'), wob=0.05)
    for i in range(6):
        a = i * 1.05
        m.ball(0.55, (cos(a) * 1.0, sin(a) * 1.0, 0), s=(1, 1, .5), col='#eef6ff', wob=0.1, sub=2)
    return m


def kite_whale():
    """sky whale that swims round the island. Clip Idle. Faces -Y"""
    m = Model('sky-whale', 3); m.ground = False
    def body(p):
        return '#e9f4ff' if p.z < -0.35 else mix('#3d59b8', '#6f8df0', p.z * .5 + .5)
    m.ball(1, (0, 0, 0), s=(1.35, 2.6, 1.15), sub=3, colfn=body, jit=0)
    for sx in (-1, 1):
        m.ball(0.11, (sx * 1.12, -1.5, 0.05), col='#0d1230', mat='gloss', sub=1)
        for i in range(4):
            m.ball(0.07 + .02 * i, (sx * (1.15 - i * .06), -0.6 + i * 0.6, 0.55), mat='glow:#aef6ff:2', sub=1)
        m.node(f'fin{sx}', (sx * 1.15, -0.5, -0.35), Idle=(5, lambda k, sx=sx: dict(r=(0, sx * (0.25 + 0.4 * sin(k * tau)), 0))))
        m.ball(1, (sx * 1.95, -0.25, -0.45), (0.15, sx * 0.25, -sx * 0.5), '#4c6bd0', s=(1.0, 0.45, 0.1))
        m.use('root')
    m.node('tail', (0, 2.0, 0.1), Idle=(5, lambda k: dict(r=(0.3 * sin(k * tau), 0, 0))))
    m.tube([(0, 1.6, 0.05), (0, 2.8, 0.25), (0, 3.9, 0.45)], [0.85, 0.5, 0.2], '#4a68cc', seg=12)
    m.node('fluke', (0, 3.8, 0.45), 'tail', Idle=(5, lambda k: dict(r=(0.45 * sin(k * tau - 0.8), 0, 0))))
    for sx in (-1, 1):
        m.ball(1, (sx * 0.75, 4.25, 0.5), (0, 0, sx * 0.55), '#6f8df0', s=(0.95, 0.42, 0.09))
    return m


ALL = [crate, barrel, dummy, ball, pumpkin, snowball, boulder, shard, hay, lantern, fence, banner, bench, signpost, bridge, hero_sword, gate,
       market_stall, cart, cauldron, log_hurdle, spinner, pendulum, geyser, bounce_mushroom, rune_step, thorns, tent, pillar, ice_spire, kite_whale]
kite_whale.__name__ = 'sky_whale'
