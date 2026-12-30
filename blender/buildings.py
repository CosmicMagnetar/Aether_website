"""Zone landmarks and village buildings."""
from kit import *
from props import _blade, _wood

PURPLE, TEAL, RED, BLUE = ('#4b2f86', '#8a5fd0'), ('#1f6470', '#4fb0ae'), ('#8f3438', '#d9685a'), ('#2c4a92', '#6a94dd')
IVY = ('#1f4a34', '#4f9a4a', '#b5dc6c')


def _walls(m, w, d, h, wall='#e8dcc4', base=0.6, timber='#5a3b26', diag=True):
    m.box((w + 0.25, d + 0.25, base), (0, 0, base / 2 - 0.05), col='#5f6379', bevel=0.06, cuts=1, wob=0.02)
    m.stones(w + 0.25, d + 0.25, base, 0, int((w + d) * 5))
    m.box((w, d, h), (0, 0, base + h / 2), col=wall, bevel=0.03, cuts=2, wob=0.02)
    for x in (-1, 1):
        for y in (-1, 1):
            m.box((0.22, 0.22, h), (x * w / 2, y * d / 2, base + h / 2), col=timber, bevel=0.04)
    for z in (base + 0.08, base + h - 0.08):
        for y in (-1, 1):
            m.box((w, 0.14, 0.18), (0, y * d / 2, z), col=timber, bevel=0.03)
        for x in (-1, 1):
            m.box((0.14, d, 0.18), (x * w / 2, 0, z), col=timber, bevel=0.03)
    if diag:
        for x in (-1, 1):
            for y in (-1, 1):
                m.box((0.1, 0.12, h * 0.95), (x * w / 2, y * d * 0.27, base + h / 2), (y * 0.62, 0, 0), timber, bevel=0.02)
    for x in (-1, 1):  # gable ends
        pass


def _gable_ends(m, w, d, h, z, wall='#e8dcc4', timber='#5a3b26'):
    for x in (-1, 1):
        m.poly([(-d / 2, 0), (d / 2, 0), (0, h)], 0.12, (x * (w / 2 - 0.05), 0, z), (0, 0, pi / 2), wall)
        m.box((0.12, 0.13, h * 0.95), (x * (w / 2 + 0.03), 0, z + h * 0.45), col=timber, bevel=0.02)
        m.window((x * (w / 2 + 0.06), 0, z + h * 0.38), (0, 0, x * pi / 2), 0.4, 0.45)


def _flowerbox(m, x, y, z, w=0.8):
    m.box((w, 0.24, 0.2), (x, y, z), col='#6b4529', bevel=0.03)
    for i in range(5):
        m.leaves(0.13, (x + (i - 2) * w / 5, y - 0.03, z + 0.17), 8, 0.16, IVY, core=0.6)
        m.ball(0.065, (x + (i - 2) * w / 5, y - 0.12, z + 0.27), col=['#ff8fc0', '#ffd75e', '#ffffff'][i % 3], sub=1)


def house_a():
    m = Model('house-a', 3)
    w, d, h = 4.2, 3.4, 2.1
    _walls(m, w, d, h)
    _gable_ends(m, w, d, 1.9, 0.6 + h)
    m.gable(w, d, 1.9, 0.6 + h, RED)
    m.door((-0.95, -d / 2 - 0.05, 0.1))
    m.window((0.95, -d / 2 - 0.05, 1.75), shutters='#3f7f86')
    _flowerbox(m, 0.95, -d / 2 - 0.25, 1.15, 0.95)
    m.window((0, d / 2 + 0.05, 1.75), (0, 0, pi), shutters='#3f7f86')
    m.chimney((1.2, 0.75, 3.0), 1.9)
    m.at((-2.5, -1.9, 0), s=.8); m.cyl(0.38, 0.45, 0.6, (0, 0, .3), col='#8a5f3c', seg=10); m.leaves(.45, (0, 0, .8), 24, .3, IVY); m.at()
    m.fx('fx_glow', (-1.6, -2.1, 2.0), 2)
    return m


def house_b():
    m = Model('house-b', 5)
    w, d = 3.4, 3.2
    _walls(m, w, d, 2.0, '#d9cbb2')
    m.box((w + 0.7, d + 0.7, 0.2), (0, 0, 2.7), col='#5a3b26', bevel=0.04)
    m.at((0, 0, 2.15))
    m.box((w + 0.55, d + 0.55, 1.9), (0, 0, 1.6), col='#efe4cd', bevel=0.03, cuts=2, wob=0.02)
    W, D = w + .55, d + .55
    for x in (-1, 1):
        for y in (-1, 1):
            m.box((0.2, 0.2, 1.9), (x * W / 2, y * D / 2, 1.6), col='#5a3b26', bevel=0.04)
    for x in (-1.3, 1.3):
        m.box((0.1, 0.1, 1.9), (x, -D / 2, 1.6), (0, x * .3, 0), '#5a3b26', bevel=0.02)
    m.window((-0.65, -D / 2 - .05, 1.65)); m.window((0.65, -D / 2 - .05, 1.65))
    m.window((0, D / 2 + .05, 1.65), (0, 0, pi))
    m.at()
    _gable_ends(m, W, D, 2.4, 4.7, '#efe4cd')
    m.gable(W, D, 2.4, 4.7, TEAL, rows=8)
    m.door((0.6, -d / 2 - .05, 0.1), col='#3f6f8a')
    m.window((-0.85, -d / 2 - .05, 1.6), w=.6)
    m.chimney((-1.1, 0.8, 5.4), 1.7)
    m.tube([(1.2, -1.75, 2.45), (1.2, -2.3, 2.5)], [.04, .04], '#3a3a46', seg=5, smooth=0)
    m.box((0.75, 0.07, 0.5), (1.2, -2.25, 2.1), (0, 0, pi / 2), '#a9743f', bevel=0.03)
    m.fx('fx_glow', (0.6, -2.2, 2.2), 2)
    return m


def house_c():
    """mushroom cottage"""
    m = Model('house-c', 8)
    m.lathe([(1.75, -0.1), (1.65, 0.5), (1.4, 1.5), (1.3, 2.4), (1.5, 3.0)], None, grad=('#cdbfa8', '#fff4e2'), seg=20, wob=0.06)
    m.lathe([(1.4, 2.75), (2.2, 2.45), (2.85, 2.5), (3.0, 2.8), (2.75, 3.5), (2.1, 4.3), (1.2, 4.95), (0.4, 5.25), (0.001, 5.3)], None, grad=('#8f2f4d', '#ff8a6b'), seg=26, wob=0.07)
    for i in range(24):
        a = i / 24 * tau
        m.box((1.2, 0.05, 0.25), (cos(a) * 2.05, sin(a) * 2.05, 2.55), (0, 0, a), '#ffe3cf', bevel=0)
    for i in range(16):
        a, k = i * 2.4 + .4, 0.1 + 0.85 * i / 16
        R = 2.75 * math.sqrt(k)
        z = 5.28 - (R / 2.95) ** 2.3 * 1.95
        m.ball(m.rnd.uniform(.18, .36), (cos(a) * R, sin(a) * R, z), (-sin(a) * -R * .22, cos(a) * R * .22, 0), '#fff4e2', s=(1, 1, .4))
    m.door((0, -1.62, 0.05), col='#7f4a8a')
    m.window((-0.95, -1.18, 1.75), (0, 0, -0.68), .45, .5)
    m.window((1.0, -1.15, 1.75), (0, 0, 0.72), .45, .5)
    m.tube([(1.6, 0.7, 4.0), (1.85, 0.8, 4.9), (1.7, 0.8, 5.5)], [.24, .2, .22], '#8b7f8f', seg=8)
    m.fx('fx_smoke', (1.7, .8, 5.6))
    for i in range(6):
        a = i * .5 + .6
        m.rock(.28, (cos(a) * 1.9, sin(a) * 1.9, .1), col='#6d7087')
    m.fx('fx_glow', (0, -2.1, 2.1), 2.2)
    return m


def village_hall():
    m = Model('village-hall', 6)
    w, d, h = 7.0, 4.6, 2.8
    _walls(m, w, d, h, '#efe2c8', .8)
    _gable_ends(m, w, d, 2.8, .8 + h, '#efe2c8')
    m.gable(w, d, 2.8, .8 + h, BLUE, rows=9, n=14)
    for x in (-2.5, 2.5):
        m.window((x, -d / 2 - .05, 2.3), w=.7, h=1.2, shutters='#a8433f')
        m.window((x, d / 2 + .05, 2.3), (0, 0, pi), w=.7, h=1.2)
        _flowerbox(m, x, -d / 2 - .25, 1.45, 1.2)
    # porch
    for x in (-1.2, 1.2):
        m.cyl(.16, .13, 2.7, (x, -d / 2 - 1.3, 1.45), col='#5a3b26', seg=8)
        m.rock(.26, (x, -d / 2 - 1.3, .1), col='#6d7087')
    m.at((0, -d / 2 - .55, 0), (0, 0, pi / 2)); m.gable(1.6, 2.6, 1.0, 2.75, BLUE, rows=4, n=4); m.at()
    m.poly([(-1.25, 0), (1.25, 0), (0, 1.0)], .1, (0, -d / 2 - 1.25, 2.75), col='#efe2c8')
    m.door((0, -d / 2 - .06, .3), w=1.35, h=2.1, col='#8a5230')
    for i in range(3):
        m.box((2.2, .4, .2), (0, -d / 2 - .55 - i * .38, .32 - i * .13), col='#8b8d9c', bevel=.05)
    # bell tower
    m.box((1.5, 1.5, 1.6), (0, 0, 6.6), col='#efe2c8', bevel=.04)
    for x in (-1, 1):
        for y in (-1, 1):
            m.box((.18, .18, 3.0), (x * .72, y * .72, 7.3), col='#5a3b26', bevel=.03)
    for rz in range(4):
        m.at((0, 0, 8.75), (0, 0, rz * pi / 2)); m.shingles(2.3, 2.15, (0, 0, 1.55), (-0.98, 0, 0), BLUE, 6, 5, taper=.95); m.at()
    m.cyl(1.0, .02, 1.6, (0, 0, 9.5), (0, 0, pi / 4), '#2c3f7a', seg=4, bevel=0)
    m.ball(.16, (0, 0, 10.45), col='#f0c766', mat='gold')
    m.node('bell', (0, 0, 8.5), Idle=(4, lambda k: dict(r=(.28 * sin(k * tau) * (1 if k < 1 else 0), 0, 0))))
    m.lathe([(.36, 7.75), (.28, 7.95), (.2, 8.25), (.06, 8.4)], '#f0c766', mat='gold', seg=12)
    m.fx('fx_glow', (0, -3.7, 2.6), 3)
    return m


def well():
    m = Model('well', 4)
    for r in range(3):
        for i in range(11):
            a = (i + r * .5) / 11 * tau
            m.box((.54, .32, .3), (cos(a) * .9, sin(a) * .9, .15 + r * .3), (0, 0, a + pi / 2), mix('#666b84', '#9a9eb4', m.rnd.random()), bevel=.06)
    m.cyl(.78, .78, .04, (0, 0, .6), mat='water', col='#4fb7ff', seg=16, bevel=0)
    for x in (-1, 1):
        m.box((.16, .16, 2.4), (x * .95, 0, 1.4), col='#5a3b26', bevel=.03)
    m.gable(2.0, 1.5, .8, 2.35, RED, rows=4, n=5, over=.2)
    m.node('crank', (0, 0, 1.9), Idle=(5, lambda k: dict(r=(1.6 * sin(k * tau), 0, 0))))
    m.cyl(.09, .09, 1.9, (0, 0, 1.9), (0, pi / 2, 0), '#8a5f3c', seg=8)
    m.use('root')
    m.node('bucket', (0, 0, 1.9), Idle=(5, lambda k: dict(l=(0, 0, -.35 * sin(k * tau)))))
    m.cyl(.015, .015, .8, (0, -.08, 1.5), col='#c7a06a', seg=4, bevel=0)
    m.cyl(.15, .2, .28, (0, -.08, 1.0), col='#8a5f3c', seg=10)
    return m


def windmill():
    m = Model('windmill', 9)
    m.lathe([(2.1, -.1), (2.0, .6), (1.7, 2.5), (1.45, 4.5), (1.35, 5.4)], None, grad=('#c9b99e', '#fff2dc'), seg=14, wob=.04)
    m.cyl(2.2, 2.1, .7, (0, 0, .25), col='#666b84', seg=14, wob=.04)
    for z, r in ((2.5, 1.74), (4.4, 1.5)):
        m.cyl(r, r, .16, (0, 0, z), col='#5a3b26', seg=14, bevel=.03)
    for i in range(12):
        a = i / 12 * tau
        m.at((0, 0, 5.4), (0, 0, a)); m.shingles(.95, 2.35, (0, 0, 1.75), (-.86, 0, 0), RED, 7, 2, taper=.9); m.at()
    m.cyl(1.6, .05, 1.8, (0, 0, 6.2), col='#7a2f35', seg=12, bevel=0)
    m.door((0, -1.98, .1), col='#3f7f86')
    m.window((0, -1.66, 3.3), (-.1, 0, 0), .5, .65)
    m.cyl(.16, .16, 1.0, (0, -1.7, 5.3), (pi / 2, 0, 0), '#5a3b26', seg=8)
    m.node('sails', (0, -2.15, 5.3), Idle=(9, lambda k: dict(r=(0, k * tau, 0))))
    m.ball(.26, (0, -2.2, 5.3), col='#f0c766', mat='gold')
    for i in range(4):
        a = i * pi / 2 + .3
        R = Matrix.Rotation(a, 3, 'Y')
        c = Vector((0, -2.15, 5.3))
        rot = R.to_euler()
        m.box((.13, .1, 3.7), c + R @ Vector((0, 0, 1.9)), rot, '#5a3b26', bevel=.02)
        m.box((.85, .035, 2.7), c + R @ Vector((.48, .02, 2.25)), rot, '#fff1d6', bevel=.01)
        for z in (1.0, 1.65, 2.3, 2.95, 3.55):
            m.box((.95, .06, .06), c + R @ Vector((.45, -.02, z)), rot, '#8a5f3c', bevel=.01)
    m.fx('fx_glow', (0, -2.5, 2.4), 2)
    return m


def potion_house():
    m = Model('potion-house', 10)
    w, d, h = 4.4, 3.8, 2.3
    _walls(m, w, d, h, '#cfc3dc', timber='#463055')
    _gable_ends(m, w, d, 2.7, .6 + h, '#cfc3dc', '#463055')
    m.gable(w, d, 2.7, .6 + h, PURPLE, rows=9, wood='#463055')
    m.door((-.9, -d / 2 - .06, .1), col='#3f8a6f', frame='#463055')
    m.window((1.0, -d / 2 - .06, 1.75), w=.95, h=1.05, frame='#463055', glow='glow:#8dffb0:2')
    for i, c in enumerate(('#ff7fc0', '#7dd3ff', '#ffd75e')):  # bottles on the sill
        x = .68 + i * .32
        m.lathe([(.09, 0), (.12, .1), (.04, .2), (.04, .3)], mat=f'glow:{c}:1.7', seg=8, loc=(x, -d / 2 - .24, 1.18))
    m.chimney((-1.4, .9, 3.6), 1.9, col='#6d6280')
    # giant flask on the roof
    m.node('flask', (1.05, -.1, 5.0), Idle=(5, lambda k: dict(r=(.06 * sin(k * tau), .06 * sin(k * tau + 1.2), 0))))
    m.lathe([(.001, 4.75), (.5, 4.85), (.85, 5.35), (.8, 5.8), (.45, 6.2), (.25, 6.45), (.25, 6.95)], '#d8f6ff', mat='gloss', seg=18, loc=(1.05, -.1, 0)) if False else None
    m.lathe([(.001, 4.8), (.55, 4.9), (.88, 5.4), (.8, 5.75), (.001, 5.76)], mat='glow:#b06bff:1.7', seg=18, loc=(1.05, -.1, 0))
    m.lathe([(.8, 5.75), (.45, 6.2), (.24, 6.45), (.24, 6.95), (.33, 7.0)], '#cdefff', mat='gloss', seg=18, loc=(1.05, -.1, 0))
    m.cyl(.2, .26, .4, (1.05, -.1, 7.1), col='#b07c4c', seg=10)
    m.cyl(.9, .9, .08, (1.05, -.1, 5.3), col='#f0c766', mat='gold', seg=18, bevel=.02)
    m.fx('fx_bubbles', (1.05, -.1, 7.2), .4)
    m.use('root')
    # cauldron and crates by the door
    m.at((2.9, -2.2, 0), s=.85)
    m.lathe([(.3, .2), (.62, .35), (.75, .75), (.62, 1.1), (.72, 1.2), (.6, 1.2), (.52, 1.05)], '#33364a', mat='metal', seg=16)
    m.cyl(.58, .58, .04, (0, 0, 1.06), mat='glow:#7dff9a:1.8', seg=16, bevel=0)
    for i in range(5):
        m.box((.16, .9, .14), (0, 0, .1), (0, 0, i * pi / 5), '#4a3226', bevel=.03)
    m.fx('fx_bubbles', (0, 0, 1.1), .5)
    m.at()
    for i in range(12):
        m.leaves(.3, (-2.25 + m.rnd.uniform(-.1, .1), -1.8 + i * .06, .4 + i * .23), 13, .26, ('#3a2a66', '#7a5fc0', '#d9b0ff'), core=.55)
    m.fx('fx_glow', (-.9, -2.5, 2.2), 2.2)
    return m


def blacksmith():
    m = Model('blacksmith', 12)
    m.box((7.0, 5.4, .35), (0, 0, .1), col='#53505f', bevel=.08, cuts=2, wob=.03)
    m.at((0, 1.4, 0)); m.box((6.4, 2.2, 2.7), (0, 0, 1.6), col='#6b6473', bevel=.06, cuts=2, wob=.04); m.stones(6.4, 2.2, 2.6, .3, 46, ('#5b5666', '#8d8594'), .4); m.at()
    for x in (-3, 3):
        m.box((.3, .3, 3.0), (x, -2.2, 1.7), col='#4a3226', bevel=.05)
        m.box((.16, .16, 1.3), (x * .86, -2.2, 2.75), (0, -x * .26, 0), '#4a3226', bevel=.03)
    m.gable(6.6, 5.2, 2.2, 3.05, ('#3d3442', '#6d5a66'), rows=8, n=12, wood='#3a2822')
    _gable_ends(m, 6.4, 4.8, 2.1, 3.05, '#7a5a48', '#3a2822')
    # great forge
    m.box((2.0, 1.4, 1.2), (-1.5, .1, .85), col='#4b4452', bevel=.08, cuts=1, wob=.03)
    m.poly([(-.6, 0), (.6, 0), (.6, .35), (.35, .62), (-.35, .62), (-.6, .35)], .1, (-1.5, -.62, .75), mat='glow:#ff8a2b:3.2')
    m.box((1.5, .95, .12), (-1.5, .05, 1.47), mat='glow:#ff7a1f:3', bevel=.03)
    m.fx('fx_fire', (-1.5, .05, 1.5), .75)
    m.box((1.4, 1.3, 4.6), (-1.5, .9, 4.1), col='#5d5663', bevel=.07, taper=.72, cuts=2, wob=.04)
    m.box((1.35, 1.25, .25), (-1.5, .9, 6.45), col='#403a48', bevel=.05)
    m.fx('fx_smoke', (-1.5, .9, 6.6), 1.5)
    # anvil
    m.cyl(.36, .32, .55, (.9, -1.0, .5), col='#6b4529', seg=10)
    m.box((.75, .36, .24), (.9, -1.0, 1.05), col='#5b6176', mat='metal', bevel=.04)
    m.cyl(.13, .01, .45, (1.48, -1.0, 1.07), (0, pi / 2, 0), '#5b6176', mat='metal', seg=8)
    m.box((.55, .07, .05), (.85, -1.0, 1.2), mat='glow:#ff8a2b:3.4', bevel=0)
    m.fx('fx_sparks', (.85, -1.0, 1.25))
    m.node('hammer', (.2, -1.0, 1.75), Idle=(1.5, lambda k: dict(r=(0, -.95 * (1 - k / .3) ** 2 + .0 if k < .3 else -.95 * min(1, (k - .3) / .45), 0))))
    m.box((.75, .07, .07), (.5, -1.0, 1.42), (0, .25, 0), '#8a5f3c', bevel=.015)
    m.box((.2, .2, .34), (.86, -1.0, 1.38), (0, .1, 0), '#8d95ad', mat='metal', bevel=.03)
    m.use('root')
    # weapon rack, trough, sign
    m.box((1.7, .12, .12), (2.0, .2, 1.95), col='#4a3226', bevel=.02); m.box((1.7, .12, .12), (2.0, .2, 1.0), col='#4a3226', bevel=.02)
    for i in range(4):
        m.at((1.4 + i * .4, .06, 2.35), (pi, 0, 0), .85); m.poly([(-.07, 0), (.07, 0), (.06, .95), (0, 1.15), (-.06, .95)], .04, (0, 0, .2), col='#c9d3ea', mat='metal', bevel=.01); m.box((.34, .07, .07), (0, 0, .17), col='#f0c766', mat='gold', bevel=.01); m.cyl(.03, .03, .22, (0, 0, .03), col='#5a2e3a', seg=6, bevel=0); m.at()
    m.box((1.5, .7, .5), (2.4, -1.8, .5), col='#6b4529', bevel=.05); m.box((1.3, .5, .03), (2.4, -1.8, .74), mat='water', col='#4fb7ff', bevel=0)
    for i in range(6):
        m.ball(.17, (-3 + m.rnd.uniform(-.3, .3), -1.3 + m.rnd.uniform(-.3, .3), .35), col='#25222e', sub=1, wob=.2)
    m.cyl(.62, .62, .1, (0, -2.75, 3.75), (pi / 2, 0, 0), '#33364a', mat='metal', seg=16)
    m.box((.55, .05, .16), (0, -2.83, 3.82), col='#f0c766', mat='gold', bevel=.02); m.box((.2, .05, .4), (0, -2.83, 3.62), col='#f0c766', mat='gold', bevel=.02)
    return m


def magic_tower():
    m = Model('magic-tower', 13)
    m.lathe([(3.0, -.2), (2.8, .5), (2.3, 1.2), (2.05, 3.5), (1.9, 7.5), (2.0, 9.0), (2.75, 9.8), (2.8, 10.3)], None, grad=('#5a6590', '#aebbe0'), seg=20, wob=.05)
    for i in range(120):  # courses of set stones
        a, z = m.rnd.random() * tau, m.rnd.uniform(.5, 8.8)
        R = 2.42 - .06 * z if z > 1.2 else 2.7 - (z - .5) * .5
        R = {True: 2.05 - (z - 3.5) * .0375, False: 2.3 - (z - 1.2) * .11}[z > 3.5] if z > 1.2 else R
        m.box((m.rnd.uniform(.3, .55), .14, .26), (cos(a) * R, sin(a) * R, z), (0, 0, a + pi / 2), mix('#6f7dab', '#c3cff0', m.rnd.random()), bevel=.04)
    # balcony
    m.cyl(3.05, 3.05, .25, (0, 0, 10.35), col='#7885b0', seg=20, bevel=.06)
    for i in range(20):
        a = i / 20 * tau
        m.box((.14, .14, .75), (cos(a) * 2.88, sin(a) * 2.88, 10.8), (0, 0, a), '#dfe6fb', bevel=.03)
    m.tube([(cos(i / 20 * tau) * 2.88, sin(i / 20 * tau) * 2.88, 11.2) for i in range(21)], [.09, .09], '#dfe6fb', seg=6, smooth=0, cap=False)
    m.lathe([(1.85, 10.4), (1.8, 12.9), (2.0, 13.1)], '#b9c5ea', seg=16)
    for i in range(6):
        a = i / 6 * tau + .3
        m.window((cos(a) * 1.86, sin(a) * 1.86, 11.75), (0, 0, a + pi / 2), .6, 1.1, '#46558c', 'glow:#8fe3ff:2.2')
    for i in range(14):
        a = i / 14 * tau
        m.at((0, 0, 13), (0, 0, a)); m.shingles(1.25, 5.2, (0, 0, 4.4), (-1.05, 0, 0), ('#26408f', '#6d9cf0'), 13, 2, th=.08, taper=.95); m.at()
    m.lathe([(2.5, 12.85), (1.2, 15.0), (.05, 17.3)], '#22367a', seg=14)
    m.ball(.22, (0, 0, 17.6), mat='glow:#aef6ff:3', sub=2)
    m.fx('fx_glow', (0, 0, 17.6), 5)
    # snow caps
    for i in range(10):
        a = i / 10 * tau
        m.ball(.6, (cos(a) * 2.6, sin(a) * 2.6, .1), s=(1.2, 1.2, .5), col='#eef6ff', wob=.1)
    m.door((0, -2.55, .1), w=1.25, h=2.1, col='#46558c', frame='#3a3560')
    for i, (a, z) in enumerate(((-1.0, 3.6), (.2, 5.2), (-2.2, 5.8), (1.9, 4.2), (-.8, 7.6), (2.9, 7.0))):
        m.window((cos(a) * 2.03, sin(a) * 2.03, z), (0, 0, a + pi / 2), .5, .85, '#46558c', 'glow:#ffd38a:2.4')
    # orrery
    for i, (r, c, sp, tl) in enumerate(((3.9, '#f0c766', 1, .35), (3.3, '#dfe6fb', -1, -.5))):
        m.node(f'ring{i}', (0, 0, 14.6), Idle=(14, lambda k, sp=sp, tl=tl: dict(r=(tl, 0, sp * k * tau))))
        m.tube([(cos(j / 36 * tau) * r, sin(j / 36 * tau) * r, 14.6) for j in range(37)], [.075, .075], c, mat='gold', seg=5, smooth=0, cap=False)
        for j in range(2 + i):
            a = j / (2 + i) * tau
            m.ball(.42 - j * .08, (cos(a) * r, sin(a) * r, 14.6), mat=['glow:#ffb35e:2', 'glow:#c07bff:2.4', 'glow:#6ff0ff:2.2'][(i + j) % 3], sub=2)
    # floating books
    for i in range(4):
        a = i * 1.57 + .6
        x, y, z = cos(a) * 3.3, sin(a) * 3.3, 3.2 + i * 1.1
        m.node(f'book{i}', (x, y, z), Idle=(7, lambda k, i=i: dict(l=(0, 0, .3 * sin(k * tau + i)), r=(.15 * sin(k * tau + i * 2), 0, k * tau if i % 2 else -k * tau))))
        for sx in (-1, 1):
            m.box((.42, .6, .06), (x + sx * .2, y, z + .03), (0, -sx * .3, 0), ['#a8433f', '#3f7f86', '#7f4a8a', '#b98640'][i], bevel=.01)
            m.box((.38, .54, .08), (x + sx * .19, y, z + .09), (0, -sx * .3, 0), '#fff4dc', bevel=.01)
    return m


def fountain():
    m = Model('fountain', 14)
    m.lathe([(3.1, -.1), (3.1, .25), (2.75, .3), (2.75, .75), (2.95, .8), (2.95, .95), (2.45, .95), (2.45, .35)], '#a7aac4', seg=24)
    for i in range(24):
        a = i / 24 * tau
        m.box((.66, .1, .36), (cos(a) * 2.76, sin(a) * 2.76, .53), (0, 0, a + pi / 2), mix('#8286a3', '#c5c8de', m.rnd.random()), bevel=.03)
    m.cyl(2.47, 2.47, .03, (0, 0, .78), col='#4fb7ff', mat='water', seg=28, bevel=0)
    m.lathe([(.75, .3), (.5, .6), (.32, 1.2), (.42, 1.75), (.9, 1.95), (1.45, 2.15), (1.5, 2.3), (1.3, 2.3), (1.1, 2.18)], '#c5c8de', seg=20)
    m.cyl(1.32, 1.32, .03, (0, 0, 2.24), col='#4fb7ff', mat='water', seg=22, bevel=0)
    m.lathe([(.3, 2.1), (.2, 2.6), (.24, 3.0), (.55, 3.12), (.8, 3.25), (.68, 3.28), (.5, 3.22)], '#c5c8de', seg=18)
    m.cyl(.7, .7, .03, (0, 0, 3.25), col='#4fb7ff', mat='water', seg=18, bevel=0)
    m.node('star', (0, 0, 4.3), Idle=(6, lambda k: dict(r=(0, 0, k * tau), l=(0, 0, .14 * sin(k * tau * 2)))))
    m.cyl(.36, .001, .85, (0, 0, 4.72), mat='glow:#ffd98a:2.4', seg=6, bevel=0); m.cyl(.001, .36, .55, (0, 0, 4.02), mat='glow:#ffd98a:2.4', seg=6, bevel=0)
    m.tube([(cos(j / 20 * tau) * .72, sin(j / 20 * tau) * .72, 4.3) for j in range(21)], [.04, .04], '#f0c766', mat='gold', seg=5, smooth=0, cap=False)
    m.use('root')
    m.fx('fx_fountain', (0, 0, 3.3)); m.fx('fx_glow', (0, 0, 4.3), 4)
    for i in range(6):
        a = i / 6 * tau
        m.fx(f'fx_spill{i}', (cos(a) * 1.42, sin(a) * 1.42, 2.25))
    return m


def campfire():
    m = Model('campfire', 15)
    for i in range(11):
        a = i / 11 * tau
        m.rock(.27, (cos(a) * .85, sin(a) * .85, .1), col='#6d7087')
    m.cyl(.7, .7, .05, (0, 0, .03), col='#2b2430', seg=14, bevel=0)
    for i in range(5):
        a = i / 5 * tau
        m.tube([(cos(a) * .6, sin(a) * .6, .1), (cos(a) * .08, sin(a) * .08, .75)], [.1, .07], '#4a3226', seg=6, smooth=0)
    m.ball(.33, (0, 0, .15), mat='glow:#ff7a1f:3', sub=1, s=(1, 1, .5))
    m.fx('fx_fire', (0, 0, .2), 1.1)
    for i, a in enumerate((.4, 1.75, 3.4, 4.7)):  # log seats
        x, y = cos(a) * 2.5, sin(a) * 2.5
        t = Vector((-sin(a), cos(a), 0))
        p = Vector((x, y, .3))
        m.tube([p - t * .95, p, p + t * .95], [.3, .28, .3], '#7a5439', seg=10, smooth=2)
        for s_ in (-1, 1):
            m.cyl(.23, .23, .03, p + t * .96 * s_, (0, pi / 2, a + pi / 2), '#d9b182', seg=10, bevel=0)
    for x, r in ((-.9, .5), (.9, -.5)):
        m.tube([(x, -.9 * 0, 0), (x * .95, 0, 1.45)], [.05, .04], '#5a3b26', seg=5, smooth=0)
    m.cyl(.03, .03, 2.0, (0, 0, 1.45), (0, pi / 2, 0), '#5a3b26', seg=6, bevel=0)
    m.node('pot', (0, 0, 1.42), Idle=(3, lambda k: dict(r=(.1 * sin(k * tau), .06 * sin(k * tau + 1), 0))))
    m.lathe([(.001, .85), (.22, .88), (.3, 1.05), (.25, 1.22), (.29, 1.25)], '#33364a', mat='metal', seg=12)
    m.cyl(.012, .012, .25, (0, 0, 1.33), col='#33364a', seg=4, bevel=0)
    return m


def training():
    m = Model('training', 16)
    for x in (-1.9, 1.9):
        m.box((.32, .32, 3.4), (x, 0, 1.6), col='#6b4529', bevel=.05, wob=.02)
        m.rock(.4, (x, 0, .08), col='#6d7087')
        m.cyl(.26, .02, .35, (x, 0, 3.45), col='#a8433f', seg=6)
    m.box((4.6, .24, .35), (0, 0, 3.05), col='#8a5f3c', bevel=.05)
    m.box((2.7, .14, .85), (0, -.05, 2.42), col='#a9743f', bevel=.04)
    for sg in (1, -1):
        m.at((0, -.17, 2.42), (0, sg * .85, 0), .62); m.poly([(-.08, -.2), (.08, -.2), (.07, .75), (0, .95), (-.07, .75)], .05, (0, 0, -.35), col='#dfe8ff', mat='metal', bevel=.015); m.box((.4, .08, .08), (0, 0, -.55), col='#f0c766', mat='gold', bevel=.02); m.box((.09, .07, .28), (0, 0, -.72), col='#5a2e3a', bevel=.02); m.at()
    m.at((3.3, .3, 0), (0, 0, -.3))  # archery target
    for x in (-.5, .5):
        m.box((.1, .1, 2.0), (x, .25, .95), (-.18, x * .1, 0), '#6b4529', bevel=.02)
    for r, c, y in ((.85, '#e9d6a8', 0), (.7, '#fff6e6', -.09), (.52, '#3f86d8', -.11), (.34, '#d94f4a', -.13), (.15, '#ffd75e', -.15)):
        m.cyl(r, r, .16 if r > .8 else .03, (0, y, 1.25), (pi / 2 - .15, 0, 0), c, seg=20, bevel=.02 if r > .8 else 0, jit=0)
    m.at()
    return m


def _runes(m, a, R, z, n=1):
    for i in range(n):
        m.box((.09, .04, m.rnd.uniform(.3, .5)), (cos(a) * R, sin(a) * R, z + i * .5), (0, m.rnd.uniform(-.6, .6), a + pi / 2), mat='glow:#6ff0ff:2.4', bevel=0)


def rune_stones():
    m = Model('rune-stones', 17)
    m.cyl(5.6, 5.4, .3, (0, 0, .02), col='#5d6480', seg=22, bevel=.08, wob=.05)
    for r in range(3):
        for i in range(9 + r * 6):
            a = (i + r * .4) / (9 + r * 6) * tau
            m.box((1.05, .95, .12), (cos(a) * (1.7 + r * 1.35), sin(a) * (1.7 + r * 1.35), .19), (0, 0, a), mix('#6f7894', '#a5acc4', m.rnd.random()), bevel=.05)
    n = 8
    for i in range(n):  # standing stones, front left open
        a = (i + .5) / n * tau - pi / 2
        if i in (0, n - 1):
            continue
        h = m.rnd.uniform(3.4, 4.6)
        x, y = cos(a) * 4.7, sin(a) * 4.7
        m.box((1.25, .75, h), (x, y, h / 2), (m.rnd.uniform(-.06, .06), m.rnd.uniform(-.05, .05), a + pi / 2), mix('#666f8f', '#8f97b2', m.rnd.random()), bevel=.13, taper=.8, cuts=2, wob=.12)
        for j in range(3):
            m.box((.1, .05, m.rnd.uniform(.35, .55)), (cos(a) * 4.32, sin(a) * 4.32, 1.2 + j * .62), (0, m.rnd.uniform(-.7, .7), a - pi / 2), mat='glow:#6ff0ff:2.4', bevel=0)
        for j in range(3):
            m.leaves(.3, (x + m.rnd.uniform(-.5, .5), y + m.rnd.uniform(-.4, .4), m.rnd.uniform(.3, h * .9)), 14, .27, ('#1d4c45', '#3f9078', '#a5e0b0'), core=.55)
    for i, j in ((2, 3), (4, 5)):  # lintels
        a = (i + 1) / n * tau - pi / 2
        m.box((4.6, 1.0, .75), (cos(a) * 4.45, sin(a) * 4.45, 4.35), (.03, .03, a + pi / 2), '#7a83a2', bevel=.13, cuts=2, wob=.08)
    m.lathe([(1.2, .2), (1.05, .5), (.7, .6), (.6, 1.1), (.85, 1.25), (.85, 1.4)], '#8a92ae', seg=8)
    m.node('crystal', (0, 0, 2.7), Idle=(7, lambda k: dict(r=(0, 0, k * tau), l=(0, 0, .18 * sin(k * tau * 2)))))
    m.cyl(.5, .001, 1.15, (0, 0, 3.27), mat='glow:#6ff0ff:2.2', seg=6, bevel=0); m.cyl(.001, .5, .75, (0, 0, 2.32), mat='glow:#6ff0ff:2.2', seg=6, bevel=0)
    for i in range(5):
        a0 = i / 5 * tau
        m.node(f'orb{i}', (0, 0, 2.6), Idle=(9, lambda k, i=i: dict(r=(.2, .15 * i, -k * tau), l=(0, 0, .25 * sin(k * tau + i)))))
        m.rock(.3, (cos(a0) * 1.7, sin(a0) * 1.7, 2.6), col='#8a92ae')
    m.use('root'); m.fx('fx_glow', (0, 0, 2.7), 6); m.fx('fx_motes', (0, 0, 1.5), 3)
    return m


def portal():
    m = Model('portal', 18)
    for i, (r, z) in enumerate(((4.0, .12), (3.3, .38), (2.6, .62))):
        m.cyl(r, r - .08, .27, (0, 0, z), col=mix('#5b5580', '#8780b3', i / 2), seg=10, bevel=.07, wob=.03)
    n = 17
    c = Vector((0, 0, 3.75))
    for i in range(n):
        a = -pi / 2 + (i + .5) / n * tau
        big = i % 4 == 0
        m.box((1.0 if big else .82, 1.0 if big else .8, 1.08), c + Vector((cos(a) * 2.75, 0, sin(a) * 2.75)), (0, -a, 0), mix('#544f7c', '#8a83bd', m.rnd.random()), bevel=.1, wob=.04)
        m.box((.1, .04, .42), c + Vector((cos(a) * 2.75, -.43 - (.1 if big else 0), sin(a) * 2.75)), (0, -a + m.rnd.uniform(-.7, .7), 0), mat='glow:#d08bff:2.6', bevel=0)
    m.tube([c + Vector((cos(j / 40 * tau) * 2.28, 0, sin(j / 40 * tau) * 2.28)) for j in range(41)], [.09, .09], '#f0c766', mat='gold', seg=6, smooth=0, cap=False)
    m.fx('fx_portal', c, 2.25); m.fx('fx_glow', c, 9)
    for i in range(7):
        a = i / 7 * tau
        m.node(f'chunk{i}', c, Idle=(12, lambda k, i=i: dict(r=(0, -k * tau, 0))))
        p = c + Vector((cos(a) * 4.0, m.rnd.uniform(-.4, .4), sin(a) * 4.0))
        m.rock(m.rnd.uniform(.2, .38), p, col='#6d668f')
        if i % 2: m.cyl(.13, .001, .55, p + Vector((0, 0, .4)), mat='glow:#d08bff:2.4', seg=5, bevel=0)
    m.use('root')
    for sx in (-1, 1):
        m.at((sx * 3.6, -.9, 0), s=.9)
        m.box((.9, .9, 1.0), (0, 0, .5), col='#544f7c', bevel=.08); m.box((1.05, 1.05, .2), (0, 0, 1.08), col='#8a83bd', bevel=.05)
        m.cyl(.3, .001, .95, (0, 0, 1.75), mat='glow:#d08bff:2.4', seg=6, bevel=0)
        m.at()
    return m


def sword():
    """Sword of Legends in the stone. Clips: Idle, Pull (the blade rises)"""
    m = Model('sword', 19)
    m.cyl(3.1, 2.95, .3, (0, 0, .05), col='#6b6f8c', seg=8, bevel=.08, wob=.03)
    m.cyl(2.3, 2.2, .26, (0, 0, .3), col='#8b8fae', seg=8, bevel=.06)
    m.tube([(cos(j / 32 * tau) * 1.95, sin(j / 32 * tau) * 1.95, .44) for j in range(33)], [.04, .04], mat='glow:#6ff0ff:2.4', seg=4, smooth=0, cap=False)
    for i in range(8):
        a = i / 8 * tau + pi / 8
        m.box((.3, .06, .03), (cos(a) * 1.62, sin(a) * 1.62, .44), (0, 0, a + m.rnd.uniform(-.6, .6)), mat='glow:#6ff0ff:2.4', bevel=0)
        if i % 2:
            m.cyl(.18, .13, .9, (cos(a) * 2.6, sin(a) * 2.6, .6), col='#8b8fae', seg=6); m.ball(.17, (cos(a) * 2.6, sin(a) * 2.6, 1.2), mat='glow:#ffd98a:2.4', sub=1)
    m.rock(1.0, (0, 0, .75), (0, 0, .4), '#5d6282', (1.05, .95, .85))
    m.rock(.5, (.8, .3, .55), col='#6d7292'); m.rock(.4, (-.75, -.25, .5), col='#6d7292')
    for i in range(5):
        a = i * 1.35 + .5
        m.leaves(.24, (cos(a) * .95, sin(a) * .95, .55), 12, .24, IVY, core=.55)
    def pull(k):
        if k < .35:
            u = k / .35
            return dict(l=(.02 * sin(k * 260), .02 * sin(k * 210), .16 * u), r=(pi, 0, .03 * sin(k * 240)))
        u = min(1, (k - .35) / .45); u = 1 - (1 - u) ** 3
        return dict(l=(0, 0, .16 + 2.5 * u), r=(pi, 0, u * tau * 2))
    m.node('blade', (0, 0, 2.55), Idle=(4, lambda k: dict(l=(0, 0, 0), r=(pi, 0, 0))), Pull=(3.2, pull))
    m.at((0, 0, 2.55), s=1.25); _blade(m); m.at()
    m.empties.append(('fx_glow', Vector((0, 0, 2.6)), 'blade', 3.5))
    m.use('root'); m.fx('fx_beam', (0, 0, .5), 1.2); m.fx('fx_motes', (0, 0, 1), 2)
    return m


def world_tree():
    m = Model('world-tree', 21)
    bark = ('#3a2c4a', '#8b6a66')
    m.tube([(0, 0, -.3), (.35, .1, 2.2), (-.4, .15, 4.8), (.3, 0, 7.4), (0, 0, 9.5)], [2.5, 1.65, 1.35, 1.25, .8], grad=bark, seg=16, smooth=8)
    for i in range(6):  # twisted ribs that wind up the trunk
        a = i / 6 * tau
        m.tube([(cos(a + k * .55) * (2.35 - k * .28) + [0, .35, .2, -.4, -.2, .3][k] * .9, sin(a + k * .55) * (2.35 - k * .28), -.2 + k * 1.75) for k in range(6)], [.55, .42, .34, .3, .26, .12], mix(bark[0], bark[1], .3 + .1 * i), seg=7, smooth=5)
    for i in range(9):  # roots
        a = i / 9 * tau + .2
        L = m.rnd.uniform(3.4, 5.4)
        b = m.rnd.uniform(-.3, .3)
        m.tube([(cos(a) * 1.7, sin(a) * 1.7, 1.25), (cos(a + b * .4) * L * .62, sin(a + b * .4) * L * .62, .6), (cos(a + b) * L, sin(a + b) * L, -.25)], [.7, .42, .1], mix(bark[0], bark[1], m.rnd.random() * .5), seg=7, smooth=5)
    tips = []
    for i in range(8):
        a = i / 8 * tau + .3
        R, z = m.rnd.uniform(4.3, 5.8), m.rnd.uniform(10.0, 12.4)
        z0 = 6.2 + (i % 3) * .9
        m.tube([(cos(a) * .6, sin(a) * .6, z0), (cos(a + .2) * R * .5, sin(a + .2) * R * .5, z0 + 1.6), (cos(a) * R, sin(a) * R, z)], [.6, .36, .14], grad=(mix(*bark, .5), bark[1]), seg=7, smooth=5)
        tips.append((cos(a) * R, sin(a) * R, z + .6))
    g = ('#154a5e', '#3fae8f', '#d4ffae')
    for p in tips:
        m.leaves(m.rnd.uniform(2.3, 2.9), p, 210, .78, g, s=(1.1, 1.1, .75))
    m.leaves(3.7, (0, 0, 13.6), 380, .82, g, s=(1.15, 1.15, .78))
    m.leaves(2.4, (.6, -.8, 16.0), 180, .78, g, s=(1, 1, .8))
    for i in range(26):  # glowing fruit
        a, R = i * 2.4, 2 + 4.6 * ((i * .618) % 1)
        m.ball(.2, (cos(a) * R, sin(a) * R, 9.7 + m.rnd.uniform(-.7, .8) + (6 - R) * .12), mat=['glow:#ffd98a:2.6', 'glow:#ff9df0:2.4'][i % 2], sub=1)
    # hollow with a warm door
    m.at((0, -1.75, 0), (-.12, 0, 0)); m.door((0, -.35, .1), w=1.15, h=1.9, col='#8a5230', frame='#5a4052'); m.window((1.25, .15, 3.4), (0, 0, .5), .5, .7, '#5a4052'); m.window((-1.1, .25, 4.6), (0, 0, -.5), .45, .6, '#5a4052'); m.at()
    for i in range(7):  # hanging lanterns
        a, R = i * .9 + .3, 3.2 + (i % 3) * .9
        x, y, L = cos(a) * R, sin(a) * R, 2.2 + (i % 3) * .7
        m.node(f'lamp{i}', (x, y, 10), Idle=(6, lambda k, i=i: dict(r=(.07 * sin(k * tau + i), .07 * sin(k * tau * 2 + i * 2) * .6, 0))))
        m.cyl(.02, .02, L, (x, y, 10 - L / 2), col='#c7a06a', seg=4, bevel=0)
        m.lathe([(.001, .32), (.28, .1), (.24, .05)], '#3c4058', mat='metal', seg=6, loc=(x, y, 10 - L)); m.cyl(.19, .22, .4, (x, y, 9.85 - L), mat='glow:#ffbe62:3', seg=6, bevel=0)
        m.fx('fx_glow', (x, y, 9.85 - L), 2.4)
    m.node('halo', (0, 0, 9.2), Idle=(20, lambda k: dict(r=(.12, .08, k * tau))))
    for i in range(16):
        a = i / 16 * tau
        m.box((.1, .09, .5 + .2 * (i % 2)), (cos(a) * 7.6, sin(a) * 7.6, 9.2), (0, .5 * (i % 3 - 1), a + pi / 2), mat='glow:#6ff0ff:2.4', bevel=0)
    m.use('root'); m.fx('fx_motes', (0, 0, 4), 7)
    return m


ALL = [house_a, house_b, house_c, village_hall, well, windmill, potion_house, blacksmith, magic_tower, fountain, campfire, training, rune_stones, portal, sword, world_tree]
