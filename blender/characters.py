"""Rigged people (armature + clips) and small animated creatures."""
from kit import *

BONES = {
    'hips': ((0, 0, .56), None), 'spine': ((0, 0, .72), 'hips'), 'head': ((0, 0, 1.1), 'spine'),
    'arm_L': ((.27, 0, 1.0), 'spine'), 'fore_L': ((.4, 0, .8), 'arm_L'), 'hand_L': ((.47, -.02, .62), 'fore_L'),
    'arm_R': ((-.27, 0, 1.0), 'spine'), 'fore_R': ((-.4, 0, .8), 'arm_R'), 'hand_R': ((-.47, -.02, .62), 'fore_R'),
    'leg_L': ((.13, 0, .54), 'hips'), 'shin_L': ((.14, 0, .3), 'leg_L'), 'leg_R': ((-.13, 0, .54), 'hips'), 'shin_R': ((-.14, 0, .3), 'leg_R'),
    'cape1': ((0, .2, 1.05), 'spine'), 'cape2': ((0, .3, .72), 'cape1'), 'eyes': ((0, -.33, 1.44), 'head'),
}


def blend(p, q, a, b, width=.09):
    """weights that slide from bone a (near p) to bone b past the joint q"""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    def w(v):
        t = min(1, max(0, ((v - q).dot(d) + width) / (2 * width)))
        t = t * t * (3 - 2 * t)
        return {a: 1 - t, b: t}
    return w


def clips(m, hold=None):
    """hold: 'staff' keeps the right arm forward with a prop"""
    S, C = sin, cos
    ra = {'staff': (-.75, 0, .1), 'tool': (-.5, 0, .1), 'lute': (-.7, .5, -.35)}.get(hold)
    la = {'lute': (-1.0, -.5, .2), 'book': (-1.0, -.4, 0)}.get(hold)
    def base(k, br=1):
        t = k * tau
        blink = 1 if not (.62 < k < .66 or .9 < k < .93) else .1
        return {
            'hips': dict(l=(0, .012 * S(t * br), 0)), 'spine': dict(r=(.02 * S(t * br), 0, 0)), 'head': dict(r=(-.03 * S(t * br), .1 * S(t), 0)),
            'arm_L': dict(r=la or (.05 * S(t), 0, .12 + .03 * S(t * br))), 'arm_R': dict(r=ra or (-.05 * S(t), 0, -.12 - .03 * S(t * br))),
            'fore_L': dict(r=(-.25 if not la else -.6, 0, 0)), 'fore_R': dict(r=(-.25 if not ra else -.7, 0, 0)),
            'hand_R': dict(r=(1.45, 0, 0) if hold == 'staff' else (0, 0, 0)),
            'cape1': dict(r=(.06 + .03 * S(t), 0, 0)), 'cape2': dict(r=(.05 + .05 * S(t - .8), 0, 0)), 'eyes': dict(s=(1, blink, 1)),
        }
    def walk(k, A=.62, knee=.85, lean=.06, bob=.035, cape=.35, arms=.55):
        t = k * tau
        d = base(0)
        d['hips'] = dict(l=(0, bob * C(t * 2) - bob * .5, 0), r=(lean, .1 * S(t), .03 * S(t)))
        d['spine'] = dict(r=(lean, -.2 * S(t), -.03 * S(t)))
        d['head'] = dict(r=(-lean * 1.5, .1 * S(t), 0))
        for side, ph in (('L', 0), ('R', pi)):
            s = S(t + ph)
            d['leg_' + side] = dict(r=(-A * s - lean, 0, 0))
            d['shin_' + side] = dict(r=(knee * max(0, C(t + ph)) ** 1.5 + .05, 0, 0))
            if not ((side == 'R' and ra) or (side == 'L' and la)):
                d['arm_' + side] = dict(r=(arms * s, 0, .14 if side == 'L' else -.14))
                d['fore_' + side] = dict(r=(-.35 - .5 * arms * max(0, -s), 0, 0))
        d['cape1'] = dict(r=(cape + .07 * S(t * 2), 0, .05 * S(t)))
        d['cape2'] = dict(r=(cape * .5 + .14 * S(t * 2 - 1), 0, .06 * S(t - 1)))
        return d
    def run(k): return walk(k, .95, 1.35, .16, .07, .85, .95)
    def jump(k):
        d = base(0)
        u = min(1, k * 3)
        d.update({'leg_L': dict(r=(-.95 * u, 0, 0)), 'shin_L': dict(r=(1.2 * u, 0, 0)), 'leg_R': dict(r=(.35 * u, 0, 0)), 'shin_R': dict(r=(.7 * u, 0, 0)),
                  'arm_L': dict(r=(-.6 * u, 0, 1.3 * u)), 'arm_R': dict(r=(-.6 * u, 0, -1.3 * u)), 'cape1': dict(r=(.9 * u + .06 * S(k * 40), 0, 0)), 'cape2': dict(r=(.4 * u + .1 * S(k * 40 - 1), 0, 0)), 'head': dict(r=(-.12, 0, 0))})
        return d
    def attack(k):
        d = base(0)
        if k < .28:
            u = k / .28; u = u * u * (3 - 2 * u)
            a, tw = -2.7 * u, .55 * u
        elif k < .5:
            u = (k - .28) / .22; u = 1 - (1 - u) ** 3
            a, tw = -2.7 + 3.0 * u, .55 - 1.25 * u
        else:
            u = (k - .5) / .5; u = u * u * (3 - 2 * u)
            a, tw = .3 * (1 - u), -.7 * (1 - u)
        d['arm_R'] = dict(r=(a, 0, -.35)); d['fore_R'] = dict(r=(-.25, 0, 0)); d['spine'] = dict(r=(.12 * S(k * pi), -tw, 0)); d['hips'] = dict(r=(.1 * S(k * pi), -tw * .4, 0), l=(0, -.04 * S(k * pi), 0))
        d['arm_L'] = dict(r=(.5 * S(k * pi), 0, .5 * S(k * pi) + .12)); d['leg_L'] = dict(r=(-.35 * S(k * pi), 0, 0)); d['leg_R'] = dict(r=(.35 * S(k * pi), 0, 0))
        d['cape1'] = dict(r=(.1 + .4 * S(k * pi), 0, tw * .3))
        return d
    def wave(k):
        d = base(k)
        u = min(1, k * 6, (1 - k) * 6)
        d['arm_L'] = dict(r=(0, 0, .12 + 1.8 * u)); d['fore_L'] = dict(r=(-.25 * (1 - u), 0, u * .45 * S(k * tau * 4))); d['head'] = dict(r=(0, 0, -.12 * u)); d['spine'] = dict(r=(0, 0, -.06 * u))
        return d
    def cast(k):
        d = base(0)
        if k < .4:
            u = k / .4; u = u * u * (3 - 2 * u); a, b = -.9 * u, -1.2 * u
        else:
            u = min(1, (k - .4) / .15); a, b = -.9 - .75 * u, -1.2 + 1.1 * u
        e = max(0, (k - .75) / .25); e = e * e * (3 - 2 * e)
        for s, sg in (('L', 1), ('R', -1)):
            d['arm_' + s] = dict(r=(a * (1 - e), 0, sg * (.12 + .25 * (1 - e) * (k > .05)))); d['fore_' + s] = dict(r=(b * (1 - e) - .25 * e, 0, 0))
        push = (k > .4) * (1 - e)
        d['spine'] = dict(r=((-.15 * min(1, k / .4) if k < .4 else .22 * push), 0, 0)); d['hips'] = dict(l=(0, -.05 * S(k * pi), 0)); d['cape1'] = dict(r=(.1 + .7 * push, 0, 0)); d['cape2'] = dict(r=(.1 + .3 * push, 0, 0)); d['leg_L'] = dict(r=(-.3 * S(k * pi), 0, 0)); d['leg_R'] = dict(r=(.3 * S(k * pi), 0, 0))
        return d
    def talk(k):
        d = base(k, 2)
        t = k * tau
        d['arm_L'] = dict(r=(-.55 - .25 * S(t * 2), 0, .25 + .1 * S(t * 3))); d['fore_L'] = dict(r=(-.9 - .3 * S(t * 3), 0, 0)); d['head'] = dict(r=(.07 * S(t * 3), .12 * S(t), .05 * S(t * 2)))
        if not ra: d['arm_R'] = dict(r=(-.35 + .2 * S(t * 2 + 1), 0, -.2)); d['fore_R'] = dict(r=(-.8 + .3 * S(t * 3 + 2), 0, 0))
        return d
    def raise_(k):  # hero lifts the sword to the sky
        d = base(0)
        u = min(1, k * 3.2); u = u * u * (3 - 2 * u)
        d['arm_R'] = dict(r=(-2.95 * u, 0, -.12 - .4 * u)); d['fore_R'] = dict(r=(-.25 * (1 - u), 0, 0)); d['hand_R'] = dict(r=(.77 * u, 0, 0)); d['head'] = dict(r=(-.35 * u, 0, 0)); d['spine'] = dict(r=(-.12 * u, 0, 0)); d['arm_L'] = dict(r=(.2 * u, 0, .12 + .25 * u)); d['cape1'] = dict(r=(.1 + .55 * u + .06 * S(k * 30), 0, 0)); d['cape2'] = dict(r=(.1 + .25 * u + .12 * S(k * 30 - 1), 0, 0))
        return d
    def hit(k):
        d = base(0); u = S(min(1, k * 1.2) * pi)
        d['spine'] = dict(r=(-.5 * u, 0, 0)); d['head'] = dict(r=(-.3 * u, 0, 0)); d['arm_L'] = dict(r=(-1 * u, 0, .9 * u + .12)); d['arm_R'] = dict(r=(-1 * u, 0, -.9 * u - .12)); d['eyes'] = dict(s=(1, .15 if k < .7 else 1, 1))
        return d
    m.clips = {'Idle': (4, base), 'Walk': (.92, walk), 'Wave': (1.9, wave), 'Talk': (3.2, talk)}
    if m.name in ('hero', 'magician'):
        m.clips.update({'Run': (.62, run), 'Jump': (.8, jump), 'Attack': (.55, attack), 'Cast': (.9, cast), 'Raise': (2.6, raise_), 'Hit': (.6, hit)})


def person(name, o, seed=1):
    m = Model(name, seed)
    m.ground = False
    m.bones = BONES
    skin, tunic, pants, boots = o['skin'], o['tunic'], o['pants'], o['boots']
    sleeve, dark = o.get('sleeve', tunic), mix(tunic, '#1a1433', .4)
    skirt = o.get('robe')
    # legs
    for s, sx in (('L', 1), ('R', -1)):
        hip, knee, foot = (sx * .13, 0, .56), (sx * .14, 0, .3), (sx * .14, 0, .1)
        w = blend(hip, knee, 'leg_' + s, 'shin_' + s)
        m.tube([hip, knee, foot], [.125, .1, .095], pants, seg=9, smooth=5, w=w)
        m.lathe([(.1, .04), (.125, .1), (.115, .24), (.145, .28), (.14, .32), (.1, .3)], boots, seg=10, loc=(sx * .14, 0, 0), w=w)
        m.ball(.125, (sx * .145, -.075, .07), s=(.95, 1.55, .72), col=boots, w=lambda v, s=s: {'shin_' + s: 1})
        m.box((.2, .36, .05), (sx * .145, -.06, .015), col=mix(boots, '#0e0a18', .5), bevel=.02, w=lambda v, s=s: {'shin_' + s: 1})
    # torso
    tw = lambda v: (lambda t: {'hips': 1 - t, 'spine': t})(min(1, max(0, (v.z - .58) / .22)))
    if skirt:
        def rw(v):
            t = min(1, max(0, (.6 - v.z) / .45))
            L = min(1, max(0, v.x / .2 * .5 + .5))
            up = min(1, max(0, (v.z - .58) / .22))
            return {'hips': (1 - t * .7) * (1 - up), 'spine': up, 'leg_L': t * .7 * L * (1 - up), 'leg_R': t * .7 * (1 - L) * (1 - up)}
        m.lathe([(.43, .1), (.42, .2), (.34, .5), (.265, .72), (.27, .9), (.23, 1.04), (.11, 1.11)], None, grad=(mix(tunic, '#120c2a', .45), tunic), seg=16, w=rw)
        m.lathe([(.445, .08), (.45, .14), (.425, .17)], o.get('trim', '#f0c766'), seg=16, w=rw)
    else:
        m.lathe([(.33, .43), (.32, .5), (.265, .68), (.275, .88), (.235, 1.03), (.11, 1.1)], None, grad=(mix(tunic, '#120c2a', .3), tunic), seg=14, w=tw)
        m.lathe([(.34, .42), (.345, .455), (.325, .475)], o.get('trim', '#f0c766'), seg=14, w=tw)
    m.use('hips')
    m.lathe([(.27, .64), (.295, .655), (.295, .72), (.27, .735)], o.get('belt', '#4a2e1b'), seg=14, w=tw)
    m.box((.11, .05, .1), (0, -.29, .69), col='#f0c766', mat='gold', bevel=.02, w=tw)
    if o.get('pouch', True):
        m.box((.13, .1, .13), (.2, -.2, .62), (0, 0, .6), mix(o.get('belt', '#4a2e1b'), '#a87b4c', .35), bevel=.03, w=lambda v: {'hips': 1})
    if o.get('apron'):
        m.box((.36, .035, .55), (0, -.3, .68), (.1, 0, 0), o['apron'], bevel=.02, w=tw)
        m.box((.2, .03, .12), (0, -.325, .6), (.1, 0, 0), mix(o['apron'], '#6b4529', .3), bevel=.02, w=tw)
    # collar / scarf
    m.use('spine')
    if o.get('scarf'):
        m.tube([(cos(i / 12 * tau) * .19, sin(i / 12 * tau) * .17, 1.09 + .015 * sin(i * 2)) for i in range(13)], [.075, .075], o['scarf'], seg=8, smooth=2, cap=False)
        m.tube([(.1, -.18, 1.08), (.16, -.29, .95), (.15, -.3, .78)], [.06, .075, .06], o['scarf'], seg=6, flat=.45)
    else:
        m.lathe([(.2, 1.02), (.24, 1.06), (.17, 1.13), (.13, 1.1)], o.get('trim', dark), seg=12)
    # arms
    for s, sx in (('L', 1), ('R', -1)):
        a, b, c = Vector((sx * .25, 0, 1.0)), Vector((sx * .4, 0, .8)), Vector((sx * .47, -.02, .62))
        w = blend(a, b, 'arm_' + s, 'fore_' + s, .07)
        r = [.1, .09, .125] if skirt else [.1, .08, .085]
        m.tube([a, b, c], r, None, seg=9, smooth=5, w=w, grad=(mix(sleeve, '#120c2a', .2), sleeve))
        m.tube([c + (b - c) * .32, c + (b - c) * .02], [r[2] + .02, r[2] + .025], o.get('cuff', o.get('trim', '#f0c766')), seg=9, smooth=0, w=lambda v, s=s: {'fore_' + s: 1})
        hw = lambda v, s=s: {'hand_' + s: 1}
        m.ball(.082, (sx * .485, -.025, .565), col=o.get('gloves', skin), w=hw, s=(.85, 1, 1.1))
        m.ball(.035, (sx * .45, -.085, .585), col=o.get('gloves', skin), w=hw, sub=1)
        if o.get('pauldron'):
            m.ball(.155, (sx * .28, 0, 1.03), (0, sx * .35, 0), o['pauldron'], cut=(-.05, 1), s=(1, 1, .85), mat='metal', w=lambda v, s=s: {'arm_' + s: .6, 'spine': .4})
            m.ball(.12, (sx * .345, 0, .97), (0, sx * .6, 0), o['pauldron'], cut=(0, 1), s=(1, 1.1, .7), mat='metal', w=lambda v, s=s: {'arm_' + s: 1})
    # cape
    if o.get('cape'):
        bm = bmesh.new(); g = []
        for i in range(8):
            z = 1.07 - i * .115
            hw_ = .2 + .035 * i
            y = .2 + .022 * i + .012 * i ** 1.3
            g.append([bm.verts.new((hw_ * (j / 6 * 2 - 1), y - .1 * (j / 6 * 2 - 1) ** 2 + .02 * sin(j * 2 + i * .3) * i * .25, z)) for j in range(7)])
        for A, B in zip(g, g[1:]):
            for j in range(6):
                bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.025)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        def cw(v):
            t = min(1, max(0, (.88 - v.z) / .3)); u = min(1, max(0, (1.06 - v.z) / .12))
            return {'spine': 1 - u, 'cape1': u * (1 - t), 'cape2': u * t}
        m.add(bm, None, 'paint', grad=(mix(o['cape'], '#1a0c22', .35), o['cape']), w=cw)
        for sx in (-1, 1):
            m.ball(.05, (sx * .17, -.16, 1.05), col='#f0c766', mat='gold', sub=1)
    # head
    m.use('head')
    hz = 1.42
    m.ball(.355, (0, 0, hz), col=skin, s=(1, .95, .94), sub=3, jit=0)
    m.ball(.05, (0, -.345, hz - .05), col=mix(skin, '#e07a5a', .35), sub=1)
    for sx in (-1, 1):
        m.ball(.07, (sx * .35, .01, hz - .02), col=mix(skin, '#e07a5a', .2), sub=1, s=(.6, 1, 1.2))
        m.ball(.06, (sx * .215, -.265, hz - .09), (0, 0, sx * .65), mix(skin, '#ff6f6f', .45), s=(1, .3, .65), sub=1)
        m.box((.115, .035, .032), (sx * .135, -.335, hz + .155), (0, sx * -.16, sx * .35), o.get('brow', o.get('hair', '#3a2a1a')), bevel=.01)
        m.use('eyes')
        m.ball(.062, (sx * .13, -.322, hz + .025), (0, 0, sx * .38), '#1b1433', s=(.82, .42, 1.25), mat='gloss', sub=2, jit=0)
        m.ball(.02, (sx * .13 + .018, -.352, hz + .062), col='#ffffff', sub=1, jit=0)
        m.use('head')
    if not o.get('beard'):
        m.tube([(-.055, -.332, hz - .135), (0, -.336, hz - .155), (.055, -.332, hz - .135)], [.01, .014, .01], '#8a3d3a', seg=5, smooth=3)
    hair = o.get('hair')
    if hair:
        hc = lambda: mix(hair, '#ffe6b8', m.rnd.uniform(0, .16))
        m.ball(.385, (0, .035, hz + .03), (-.32, 0, 0), hair, cut=(-.12, 1), s=(1, .97, .98), sub=3)
        style = o.get('style', 'short')
        for i in range(9):  # fringe
            a = -pi / 2 + (i - 4) * .27
            m.tube([(cos(a) * .2, sin(a) * .2 + .03, hz + .37), (cos(a) * .37, sin(a) * .35, hz + .27), (cos(a + .1) * .385, sin(a + .1) * .365, hz + .1 + .03 * (i % 3))], [.095, .085, .012], hc(), seg=6, smooth=4, flat=.6)
        if style in ('short', 'spiky'):
            for i in range(11):
                a = -.15 + i / 10 * (pi + .3)
                k = 1.25 if style == 'spiky' else 1
                m.tube([(cos(a) * .22, sin(a) * .22 + .03, hz + .3), (cos(a) * .4, sin(a) * .39 + .03, hz + .1), (cos(a) * .43 * k, sin(a) * .42 * k + .03, hz - .14)], [.11, .1, .012], hc(), seg=6, smooth=4, flat=.65)
            if style == 'spiky':
                for i in range(7):
                    a = i * 2.4
                    m.tube([(cos(a) * .1, sin(a) * .1 + .05, hz + .33), (cos(a) * .2, sin(a) * .2 + .07, hz + .47), (cos(a) * .3 + .05, sin(a) * .3 + .1, hz + .54)], [.11, .08, .01], hc(), seg=6, smooth=3)
        if style == 'long':
            for i in range(11):
                a = -.25 + i / 10 * (pi + .5)
                m.tube([(cos(a) * .25, sin(a) * .25 + .03, hz + .28), (cos(a) * .4, sin(a) * .39 + .03, hz + .02), (cos(a) * .4, sin(a) * .36 + .05, hz - .3), (cos(a) * .34, sin(a) * .32 + .07, hz - .55)], [.11, .11, .1, .015], hc(), seg=6, smooth=4, flat=.6)
        if style == 'buns':
            for sx in (-1, 1):
                m.ball(.17, (sx * .29, .08, hz + .31), col=hc(), wob=.12)
                m.tube([(sx * .29 + cos(j) * .13, .08, hz + .24 + sin(j) * .05) for j in (0, 1.5, 3, 4.5, 6.2)], [.03, .03], o.get('scarf', '#ff8fc0'), seg=5, smooth=3)
        if style == 'braid':
            for i in range(6):
                m.ball(.12 - i * .008, (.28, .12 - i * .05, hz - .1 - i * .115), col=hc(), sub=2, s=(1, 1, .85))
            m.ball(.05, (.28, -.17, hz - .78), col='#ff8fc0', sub=1)
        if style == 'top':
            m.ball(.16, (0, .12, hz + .43), col=hc(), wob=.1)
    if o.get('beard'):
        b = o['beard']
        L = o.get('beard_len', .35)
        for i in range(9):
            a = -pi / 2 + (i - 4) * .27
            k = 1 - abs(i - 4) / 6
            m.tube([(cos(a) * .3, sin(a) * .3, hz - .08), (cos(a) * .34, sin(a) * .37, hz - .2), (cos(a) * .16, sin(a) * .36 - .02, hz - .24 - L * k)], [.075, .1, .012], mix(b, '#ffffff', m.rnd.uniform(0, .2)), seg=6, smooth=4)
        for sx in (-1, 1):
            m.tube([(0, -.37, hz - .1), (sx * .12, -.365, hz - .13), (sx * .21, -.31, hz - .1)], [.045, .04, .01], b, seg=6, smooth=4)
    hat = o.get('hat')
    hcol = o.get('hatcol', '#4b2f86')
    if hat == 'wizard':
        m.lathe([(.64, hz + .15), (.62, hz + .19), (.4, hz + .22), (.38, hz + .3)], None, grad=(mix(hcol, '#0e0a22', .3), hcol), seg=18, wob=.05)
        m.tube([(0, .02, hz + .18), (0, .03, hz + .5), (.05, .06, hz + .78), (.2, .1, hz + .98), (.36, .09, hz + .94)], [.39, .27, .16, .08, .015], None, seg=14, smooth=5, grad=(hcol, mix(hcol, '#c9b0ff', .3)))
        m.lathe([(.395, hz + .22), (.41, hz + .24), (.385, hz + .32), (.36, hz + .32)], '#f0c766', seg=18)
        for i in range(5):
            a = -pi / 2 + (i - 2) * .6
            m.ball(.035, (cos(a) * .285, .03 + sin(a) * .285, hz + .46 + .09 * (i % 2)), mat='glow:#ffe08a:2', sub=1)
    if hat == 'straw':
        m.lathe([(.66, hz + .16), (.67, hz + .19), (.38, hz + .24), (.35, hz + .42), (.22, hz + .5), (.001, hz + .52)], '#e3c06b', seg=18, wob=.03)
        m.lathe([(.385, hz + .23), (.4, hz + .25), (.375, hz + .32), (.35, hz + .32)], hcol, seg=18)
    if hat == 'hood':
        m.ball(.44, (0, .04, hz + .03), (-.42, 0, 0), hcol, cut=(-.35, 1), s=(1, 1, 1.05), sub=3)
        m.tube([(0, .1, hz + .4), (0, .32, hz + .42), (0, .5, hz + .25)], [.2, .13, .02], hcol, seg=8)
    if hat == 'bandana':
        m.ball(.46, (0, .03, hz + .04), (-.2, 0, 0), hcol, cut=(.22, 1), s=(1, .98, .97), sub=3)
        m.tube([(.05, .38, hz + .1), (.12, .5, hz), (.1, .53, hz - .15)], [.06, .05, .02], hcol, seg=5, flat=.5)
    if hat == 'helm':
        m.ball(.475, (0, .03, hz + .04), (-.2, 0, 0), '#a7b1cc', cut=(.14, 1), s=(1, .98, 1), sub=3, mat='metal')
        m.tube([(0, -.3, hz + .41), (0, 0, hz + .62), (0, .38, hz + .45), (0, .54, hz + .1)], [.05, .1, .09, .02], '#d94f4a', seg=8, flat=.6)
        m.box((.06, .05, .2), (0, -.43, hz + .14), col='#a7b1cc', mat='metal', bevel=.015)
    if hat == 'cap':
        m.ball(.48, (0, .03, hz + .06), (-.2, .12, 0), hcol, cut=(.24, 1), s=(1.03, 1.02, .92), sub=3)
        m.tube([(.3, .05, hz + .3), (.45, .2, hz + .55), (.4, .4, hz + .75)], [.05, .06, .005], '#f5f0ff', seg=5, flat=.35)
    if hat == 'fur':
        m.ball(.46, (0, .03, hz + .06), (-.2, 0, 0), hcol, cut=(.2, 1), s=(1, .98, .98), sub=3)
        for i in range(16):
            a = i / 16 * tau
            m.ball(.1, (cos(a) * .43, sin(a) * .43 + .03, hz + .2 - .05 * sin(a)), col='#f4f8ff', sub=1, wob=.2)
        m.ball(.12, (0, .08, hz + .58), col='#f4f8ff', wob=.2)
    if o.get('glasses'):
        for sx in (-1, 1):
            m.tube([(sx * .13 + cos(j / 10 * tau) * .095, -.375 + abs(cos(j / 10 * tau)) * .015, hz + .025 + sin(j / 10 * tau) * .1) for j in range(11)], [.013, .013], '#f0c766', mat='gold', seg=4, smooth=0, cap=False)
    # things in hand
    h = o.get('hold')
    if h:
        m.use('hand_R')
        x, y, z = -.485, -.04, .565
        if h == 'staff':  # built along the forearm so it stands upright once the hand bends
            m.tube([(x, y, z - .75), (x, y, z + .3), (x - .02, y, z + 1.05)], [.035, .032, .045], '#6b4529', seg=7)
            for j in range(3):
                a = j / 3 * tau
                m.tube([(x - .02, y, z + 1.0), (x - .02 + cos(a) * .15, y + sin(a) * .15, z + 1.17), (x - .02 + cos(a) * .05, y + sin(a) * .05, z + 1.4)], [.035, .03, .008], '#8a5f3c', seg=5)
            m.ball(.1, (x - .02, y, z + 1.2), mat='glow:#c07bff:3', sub=2)
            m.fx('fx_glow', (x - .02, y, z + 1.2), 1.6)
        if h == 'hammer':
            m.box((.05, .6, .05), (x, y - .2, z), col='#8a5f3c', bevel=.01); m.box((.16, .16, .28), (x, y - .48, z), col='#7d859c', mat='metal', bevel=.03)
        if h == 'fork':
            m.cyl(.022, .022, 1.5, (x, y, z + .1), (.4, 0, 0), '#8a5f3c', seg=6, bevel=0)
        if h == 'brush':
            m.cyl(.018, .022, .42, (x, y - .1, z + .05), (1.2, 0, 0), '#8a5f3c', seg=6, bevel=0); m.ball(.045, (x, y - .32, z + .13), col='#ff5f8f', s=(.8, 1.6, .8), sub=1)
        if h == 'spear':
            m.cyl(.025, .025, 2.1, (x, y, z + .35), (.0, 0, 0), '#6b4529', seg=6, bevel=0); m.cyl(.08, .001, .36, (x, y, z + 1.55), col='#c9d3ea', mat='metal', seg=4, bevel=0)
        if h == 'lute':
            m.ball(.23, (x + .32, y - .1, z + .12), (.2, .8, 0), '#b9743c', s=(1, .45, 1.15)); m.cyl(.03, .03, .6, (x + .62, y - .12, z + .42), (0, .8, 0), '#6b4529', seg=6); m.cyl(.07, .07, .02, (x + .33, y - .21, z + .13), (pi / 2, 0, 0), '#2a1a18', seg=10, bevel=0)
    if o.get('book'):
        m.use('hand_L')
        m.box((.26, .3, .05), (.46, -.16, .56), (.3, 0, 0), o['book'], bevel=.015); m.box((.23, .27, .055), (.46, -.165, .57), (.3, 0, 0), '#fff4dc', bevel=.01)
    if o.get('scale'):
        pass
    clips(m, 'staff' if h in ('staff', 'spear') else 'tool' if h in ('hammer', 'fork', 'brush') else 'lute' if h == 'lute' else 'book' if o.get('book') else None)
    return m


P = dict
def hero(): return person('hero', P(skin='#f2c39a', hair='#4a2a1a', style='spiky', tunic='#2f62c4', pants='#4a3a4a', boots='#6b4128', cape='#d13a3a', scarf='#f2b63f', pauldron='#b9c3dd', gloves='#6b4128', trim='#f0c766'), 2)
def magician(): return person('magician', P(skin='#e8b48c', hair='#e8e6f5', style='long', tunic='#5b35b5', pants='#2f2650', boots='#2a1f3a', robe=True, belt='#f0c766', hat='wizard', hatcol='#4a2aa0', beard='#f1effa', beard_len=.62, cape='#2b1d6e', hold='staff', brow='#f1effa'), 3)
def farmer(): return person('farmer', P(skin='#eebb91', hair='#c9772f', tunic='#6f9a3f', pants='#4f6a9a', boots='#5a3a22', hat='straw', hatcol='#c8413f', apron='#e8dcc0', hold='fork'), 4)
def witch(): return person('witch', P(skin='#c68b5e', hair='#2a1a3a', style='long', tunic='#8c3b7e', pants='#3a2c3a', boots='#2a1f2a', robe=True, hat='wizard', hatcol='#6b2f7a', trim='#7dff9a'), 5)
def elder(): return person('elder', P(skin='#e9b48a', hair='#ece7da', tunic='#a8433f', pants='#2f2650', boots='#4a2f22', robe=True, beard='#f3efe4', beard_len=.4, cape='#7a2a35', glasses=True, brow='#f3efe4'), 6)
def smith(): return person('smith', P(skin='#8d5a3b', hair='#241812', tunic='#c9653a', sleeve='#8d5a3b', pants='#3a2c22', boots='#2a1f15', hat='bandana', hatcol='#c43d3d', apron='#6a4a35', beard='#2a1a14', beard_len=.12, gloves='#5a3a22', hold='hammer'), 7)
def artist(): return person('artist', P(skin='#f5cfa9', hair='#ff8a5c', style='buns', tunic='#2fa08f', pants='#5a4a7a', boots='#7a4a5a', scarf='#ff8fc0', apron='#fff1dc', hold='brush'), 8)
def guard(): return person('guard', P(skin='#d9a07a', hair='#3a2a1a', tunic='#3b4f9e', pants='#333350', boots='#2b2b3c', hat='helm', pauldron='#a7b1cc', cape='#6a3fb5', hold='spear', gloves='#4a4f68'), 9)
def bard(): return person('bard', P(skin='#f0c090', hair='#e8b84a', style='short', tunic='#c8413f', sleeve='#fff1dc', pants='#3f4f8a', boots='#5a3a22', hat='cap', hatcol='#3f8a6f', scarf='#ffd75e', hold='lute'), 10)
def scholar(): return person('scholar', P(skin='#b9805a', hair='#33203f', style='braid', tunic='#3f6fc4', pants='#2f3a5a', boots='#3a3a55', robe=True, trim='#dfe8ff', glasses=True, book='#a8433f'), 11)
def ranger(): return person('ranger', P(skin='#f2c9ae', hair='#9ad0e8', style='short', tunic='#5f8fc0', pants='#44546f', boots='#6f5a50', hat='fur', hatcol='#3f6f9f', scarf='#ffffff', cape='#dfeeff', gloves='#44546f'), 12)
def trainer(): return person('trainer', P(skin='#a9704a', hair='#1d1420', style='top', tunic='#e0a03a', sleeve='#a9704a', pants='#5a2e3a', boots='#3a2a2a', belt='#c8413f', pauldron='#c98a4a', gloves='#fff1dc'), 13)


# ---------------------------------------------------------------- creatures (node animated, face -Y)
def _legs(m, pts, r, h, col, clip='Walk', dur=.7, amp=.6):
    for i, (x, y) in enumerate(pts):
        ph = 0 if i in (0, 3) else pi
        m.node(f'leg{i}', (x, y, h), 'body', Walk=(dur, lambda k, ph=ph: dict(r=(amp * sin(k * tau + ph), 0, 0))), Idle=(3, lambda k: dict(r=(0, 0, 0))))
        m.cyl(r * .8, r, h, (x, y, h / 2), col=col, seg=7, bevel=.02)
    m.use('body')


def fox():
    m = Model('fox', 2); m.ground = False
    O, W, D = '#ee7a35', '#fff1dc', '#46283a'
    m.node('body', (0, 0, .3), Walk=(.5, lambda k: dict(l=(0, 0, .04 * abs(sin(k * tau))), r=(.05 * sin(k * tau), 0, 0))), Idle=(3, lambda k: dict(s=(1, 1, 1 + .02 * sin(k * tau)))))
    m.tube([(0, .38, .42), (0, .1, .44), (0, -.25, .47)], [.15, .19, .17], O, seg=10)
    m.ball(.14, (0, -.33, .42), col=W, s=(.95, .8, 1.1))
    _legs(m, [(-.1, -.25), (.1, -.25), (-.1, .28), (.1, .28)], .05, .32, D, dur=.5)
    m.node('head', (0, -.35, .62), 'body', Idle=(3, lambda k: dict(r=(0, 0, .35 * sin(k * tau)))), Walk=(.5, lambda k: dict(r=(.05 * sin(k * tau), 0, 0))))
    m.ball(.2, (0, -.42, .68), col=O, s=(1.1, .95, .9))
    m.tube([(0, -.52, .64), (0, -.7, .61)], [.12, .04], W, seg=8, smooth=0); m.ball(.035, (0, -.72, .62), col=D, sub=1)
    for sx in (-1, 1):
        m.cyl(.085, .005, .22, (sx * .13, -.38, .9), (0, sx * .2, 0), O, seg=5, bevel=0); m.cyl(.045, .003, .13, (sx * .125, -.42, .88), (.1, sx * .2, 0), D, seg=4, bevel=0)
        m.ball(.032, (sx * .1, -.58, .72), col='#1b1433', mat='gloss', sub=1)
    m.node('tail', (0, .38, .45), 'body', Idle=(1.5, lambda k: dict(r=(0, 0, .3 * sin(k * tau)))), Walk=(.5, lambda k: dict(r=(.15, 0, .3 * sin(k * tau)))))
    m.tube([(0, .36, .44), (0, .65, .55), (0, .9, .78)], [.07, .15, .1], O, seg=9); m.tube([(0, .86, .74), (0, 1.0, .93)], [.1, .01], W, seg=9, smooth=0)
    return m


def sheep():
    m = Model('sheep', 4); m.ground = False
    m.node('body', (0, 0, .35), Walk=(.8, lambda k: dict(l=(0, 0, .03 * abs(sin(k * tau))), r=(0, .04 * sin(k * tau), 0))), Idle=(3, lambda k: dict(s=(1 + .015 * sin(k * tau),) * 3)))
    for i in range(26):
        z = 1 - 2 * (i + .5) / 26; a = i * 2.4; q = math.sqrt(1 - z * z)
        m.ball(.19, (cos(a) * q * .27, sin(a) * q * .4, .62 + z * .24), col='#f6f0ff', sub=1, wob=.1)
    _legs(m, [(-.16, -.24), (.16, -.24), (-.16, .26), (.16, .26)], .05, .4, '#3d3350', dur=.8, amp=.45)
    m.node('head', (0, -.45, .75), 'body', Idle=(6, lambda k: dict(r=(.9 * max(0, sin(k * tau)) ** .5 if sin(k * tau) > 0 else 0, 0, .2 * sin(k * tau * 2)))), Walk=(.8, lambda k: dict(r=(.06 * sin(k * tau), 0, 0))))
    m.ball(.17, (0, -.58, .76), (.35, 0, 0), '#4a3f62', s=(.85, 1.25, .95)); m.ball(.15, (0, -.47, .92), col='#f6f0ff', wob=.2, sub=1)
    for sx in (-1, 1):
        m.ball(.08, (sx * .2, -.48, .8), (0, sx * .5, 0), '#4a3f62', s=(1.5, .6, .5), sub=1); m.ball(.03, (sx * .1, -.71, .83), col='#ffffff', sub=1); m.ball(.02, (sx * .1, -.735, .83), col='#1b1433', sub=1)
    return m


def cat():
    m = Model('cat', 5); m.ground = False
    K = '#3a3158'
    m.node('body', (0, 0, .2), Walk=(.6, lambda k: dict(l=(0, 0, .02 * abs(sin(k * tau))))), Idle=(3, lambda k: dict(s=(1, 1, 1 + .02 * sin(k * tau)))))
    m.tube([(0, .27, .3), (0, 0, .32), (0, -.22, .34)], [.11, .14, .12], K, seg=9); m.ball(.07, (0, -.3, .3), col='#fff1dc', sub=1)
    _legs(m, [(-.08, -.2), (.08, -.2), (-.08, .22), (.08, .22)], .035, .24, K, dur=.6)
    m.node('head', (0, -.28, .45), 'body', Idle=(4, lambda k: dict(r=(0, .12 * sin(k * tau * 2), .4 * sin(k * tau)))), Walk=(.6, lambda k: dict(r=(0, 0, 0))))
    m.ball(.165, (0, -.33, .52), col=K, s=(1.1, .9, .9)); m.ball(.05, (0, -.47, .48), col='#fff1dc', s=(1.3, .7, .8), sub=1)
    for sx in (-1, 1):
        m.cyl(.06, .004, .14, (sx * .1, -.31, .69), (0, sx * .2, 0), K, seg=4, bevel=0); m.ball(.035, (sx * .075, -.46, .55), mat='glow:#ffe36b:1.4', sub=1, s=(.8, .5, 1.1))
    m.node('tail', (0, .28, .34), 'body', Idle=(2.4, lambda k: dict(r=(0, .3 * sin(k * tau), .3 * sin(k * tau + 1)))), Walk=(.6, lambda k: dict(r=(0, .25 * sin(k * tau), 0))))
    m.tube([(0, .25, .33), (0, .43, .4), (0, .46, .62), (.05, .4, .8)], [.045, .04, .035, .03], K, seg=6)
    return m


def slime():
    m = Model('slime', 6); m.ground = False
    q = lambda k, a: (1 + a * sin(k * tau), 1 + a * sin(k * tau), 1 - a * 1.3 * sin(k * tau))
    m.node('body', (0, 0, 0), Idle=(1.6, lambda k: dict(s=q(k, .06))), Walk=(.8, lambda k: dict(l=(0, 0, .45 * max(0, sin(k * tau))), s=q(k + .5, .16))))
    m.lathe([(.36, .0), (.46, .1), (.44, .32), (.3, .55), (.12, .68), (.001, .72)], None, mat='gloss', grad=('#1fa89a', '#a5ffd9'), seg=16)
    for sx in (-1, 1):
        m.ball(.06, (sx * .14, -.375, .35), col='#123a44', mat='gloss', s=(.8, .5, 1.2), sub=1); m.ball(.045, (sx * .24, -.36, .25), col='#ff9dbf', s=(1, .4, .6), sub=1)
    m.tube([(-.05, -.42, .27), (0, -.43, .24), (.05, -.42, .27)], [.012, .012], '#123a44', seg=4, smooth=3)
    m.tube([(0, 0, .68), (.03, 0, .82), (.12, 0, .88)], [.03, .02], '#1fa89a', seg=5); m.ball(.07, (.15, 0, .9), mat='glow:#fff3a8:2', sub=1)
    return m


def owl():
    """flies. Clip Idle flaps"""
    m = Model('owl', 7); m.ground = False
    m.node('body', (0, 0, 0), Idle=(.9, lambda k: dict(l=(0, 0, -.06 * sin(k * tau)))))
    m.ball(.22, (0, 0, 0), (.9, 0, 0), '#8b7fb8', s=(.9, .8, 1.35)); m.ball(.17, (0, -.12, -.06), (.9, 0, 0), '#efe6ff', s=(.8, .6, 1.15))
    m.ball(.19, (0, -.28, .1), col='#8b7fb8', s=(1.1, .9, .95))
    for sx in (-1, 1):
        m.ball(.075, (sx * .075, -.43, .13), col='#fff6e6', s=(1, .4, 1), sub=2); m.ball(.04, (sx * .075, -.46, .13), mat='glow:#ffd75e:1.5', sub=1); m.cyl(.04, .003, .13, (sx * .12, -.27, .29), (0, sx * .4, 0), '#6f639f', seg=4, bevel=0)
        m.node(f'wing{sx}', (sx * .16, -.02, .06), 'body', Idle=(.9, lambda k, sx=sx: dict(r=(0, -sx * (.75 * sin(k * tau) + .1), 0))))
        for i in range(5):
            m.ball(1, (sx * (.4 + i * .11), .06 + i * .05 - .1, .06), (0, 0, sx * (-.25 + i * .22)), mix('#6f639f', '#b5a9e0', i / 5), s=(.3 - i * .02, .085, .025), sub=1)
        m.use('body')
    m.cyl(.03, .003, .09, (0, -.47, .07), (1.9, 0, 0), '#f2a53f', seg=5, bevel=0); m.poly([(-.1, 0), (.1, 0), (.16, -.3), (-.16, -.3)], .03, (0, .22, -.05), (1.3, 0, 0), '#6f639f')
    return m


def dragon():
    """a small friendly sky dragon. Clip Idle flaps"""
    m = Model('dragon', 8); m.ground = False
    A, B = '#2f9f8f', '#ffe3a8'
    m.node('body', (0, 0, 0), Idle=(1.1, lambda k: dict(l=(0, 0, -.12 * sin(k * tau)), r=(.05 * sin(k * tau), 0, 0))))
    m.tube([(0, .7, 0), (0, .1, -.05), (0, -.5, .05)], [.26, .4, .24], A, seg=12); m.tube([(0, .55, -.12), (0, .1, -.2), (0, -.4, -.06)], [.16, .28, .17], B, seg=10)
    m.node('neck', (0, -.5, .1), 'body', Idle=(1.1, lambda k: dict(r=(.12 * sin(k * tau + 1), 0, 0))))
    m.tube([(0, -.4, .05), (0, -.8, .3), (0, -1.0, .6)], [.22, .17, .16], A, seg=10)
    m.ball(.27, (0, -1.1, .72), col=A, s=(1, 1.1, .9)); m.tube([(0, -1.25, .66), (0, -1.55, .6)], [.19, .13], A, seg=9, smooth=0)
    for sx in (-1, 1):
        m.ball(.07, (sx * .19, -1.27, .82), col='#1b1433', mat='gloss', sub=1); m.ball(.022, (sx * .21, -1.33, .85), col='#ffffff', sub=1); m.ball(.03, (sx * .06, -1.67, .68), col='#1f6f66', sub=1)
        m.tube([(sx * .13, -.98, .92), (sx * .2, -.8, 1.08), (sx * .2, -.6, 1.13)], [.06, .04, .008], B, seg=6)
        m.use('body')
        m.node(f'wing{sx}', (sx * .28, 0, .18), 'body', Idle=(1.1, lambda k, sx=sx: dict(r=(0, -sx * (.7 * sin(k * tau) + .15), 0))))
        m.tube([(sx * .25, 0, .18), (sx * 1.0, -.3, .3), (sx * 1.9, 0, .22)], [.07, .06, .02], A, seg=6)
        for i in range(3):
            t0 = [(.3, .0), (1.0, -.28), (1.45, -.18), (1.9, 0)]
            e = [(.35, .75), (.95, .8), (1.45, .7), (1.9, 0)]
            bm = bmesh.new(); vs = [bm.verts.new((sx * x, y, .22)) for x, y in (t0[i], t0[i + 1], e[i + 1], e[i])]; bm.faces.new(vs if sx > 0 else vs[::-1])
            bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.025); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); m.add(bm, mix('#ff9a6b', '#ffd59a', i / 3))
        m.use('body')
        m.tube([(sx * .2, .4, -.2), (sx * .28, .45, -.45), (sx * .26, .35, -.6)], [.12, .08, .06], A, seg=7)
    m.node('tail', (0, .7, 0), 'body', Idle=(1.1, lambda k: dict(r=(.2 * sin(k * tau - 1), 0, .1 * sin(k * tau)))))
    m.tube([(0, .6, 0), (0, 1.3, -.1), (0, 2.0, .15)], [.25, .14, .04], A, seg=9); m.poly([(0, .22), (.17, 0), (0, -.2), (-.17, 0)], .06, (0, 2.1, .18), (pi / 2, 0, 0), '#ff9a6b')
    m.use('body')
    for i in range(6):
        m.cyl(.07, .003, .17, (0, -.35 + i * .2, .33 - abs(i - 2.5) * .03), col=B, seg=4, bevel=0)
    return m


def butterfly():
    """white wings: the site tints each one. Clip Idle flaps"""
    m = Model('butterfly', 9); m.ground = False
    m.tube([(0, .09, 0), (0, -.1, .01)], [.012, .016], '#3a2c4a', seg=5, smooth=0)
    for sx in (-1, 1):
        m.node(f'w{sx}', (0, 0, 0), Idle=(.4, lambda k, sx=sx: dict(r=(0, -sx * (.35 + .85 * sin(k * tau)), 0))))
        for pts in ([(0, -.02), (.14, -.16), (.25, -.13), (.22, 0), (.02, .02)], [(0, .0), (.17, .02), (.18, .13), (.08, .17), (0, .06)]):
            bm = bmesh.new(); f = bm.faces.new([bm.verts.new((sx * x, y, 0)) for x, y in pts]); f.normal_update()
            if f.normal.z < 0: f.normal_flip()
            m.add(bm, '#ffffff', 'leaf', normals=[(0, 0, 1)] * 5)
    return m


ALL = [hero, magician, farmer, witch, elder, smith, artist, guard, bard, scholar, ranger, trainer, fox, sheep, cat, slime, owl, dragon, butterfly]
