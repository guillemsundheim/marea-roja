"""Hitos: noria, faro, iglesia, velero."""
from props_lib import *
from props_vegetation import UP, curve, shade
from props_beach import WHITE, TAU, rowboat
from props_buildings import wq
RED, YEL, TEAL, IRON = hexc('#c4202b'), hexc('#f0b021'), hexc('#158a94'), hexc('#23292b')
def ferris_base(m):  # eje a 19 m
    H = 19.0
    for z in (-2.4, 2.4):
        for s in (-1, 1): m.rod((s * 7.5, 0, z * 1.4), (0, H, z), .28, m.q(10, 6), 'paintmetal', r2=.2, col=WHITE); m.box((s * 7.5, .3, z * 1.4), (1.8, .9, 1.8), 'concrete')
        for t in (.3, .6): x = 7.5 * (1 - t); m.rod((-x, H * t, z * (1.4 - .4 * t)), (x, H * t, z * (1.4 - .4 * t)), .1, 6, 'paintmetal', col=TEAL)
    for t in (.3, .6): x = 7.5 * (1 - t); zz = 2.4 * (1.4 - .4 * t); [m.rod((s * x, H * t, -zz), (s * x, H * t, zz), .09, 5, 'paintmetal', col=TEAL) for s in (-1, 1)] if t < .4 else 0
    m.rod((0, H, -3), (0, H, 3), .45, m.q(14, 8), 'steel'); m.box((0, .5, 0), (13, .3, 9), 'planks', along=0); m.box((0, .25, 0), (13.4, .5, 9.4), 'paintwood', col=RED)
    m.box((5.2, 1.9, 3.6), (1.8, 2.6, 1.5), 'paintwood', col=TEAL); m.box((5.2, 3.3, 3.6), (2.2, .16, 1.9), 'paintwood', col=YEL); m.box((5.2, 2.1, 4.37), (1.2, .9, .03), 'gloss', col=hexc('#ffd9a0'), em=1.2)
    m.sign((-1.0, 1.6, 4.75), 6.0, 1.7, (0, 1252, 1024, 190), em=.5); m.box((-1.0, 1.6, 4.68), (6.2, 1.9, .1), 'steel')
def ferris_wheel(m):  # origen en el eje, gira sobre Z; radio 16
    R_, n = 16.0, 16; g = 2.2 if m.lod else 1  # de lejos, tubos mas gruesos: que no se deshaga en subpixeles
    for z in (-1.5, 1.5):
        for r_, t in ((R_, .11), (R_ * .84, .07), (R_ * .35, .06)): a = np.linspace(0, TAU, m.q(49, 25)); m.tube([(math.sin(x) * r_, math.cos(x) * r_, z) for x in a], t * g, m.q(6, 4), 'paintmetal', caps=False, col=WHITE)
        for i in range(n):
            a = i * TAU / n; d = A(math.sin(a), math.cos(a), 0); m.rod(A(0, 0, z * 1.2) + d * .4, A(0, 0, z) + d * R_, .055 * g, 4, 'paintmetal', caps=False, col=[RED, YEL, TEAL, WHITE][i % 4]); e = A(math.sin(a + TAU / n), math.cos(a + TAU / n), 0); m.rod(A(0, 0, z) + d * R_ * .84, A(0, 0, z) + e * R_, .035 * g, 3, 'paintmetal', caps=False, col=WHITE); m.rod(A(0, 0, z) + e * R_ * .84, A(0, 0, z) + d * R_, .035 * g, 3, 'paintmetal', caps=False, col=WHITE)
            for k in range(m.q(7, 4)): p = d * (3 + k * 12.4 / m.q(6, 3)) + A(0, 0, z * 1.05 + math.copysign(.09, z)); m.ball(p, .13 if not m.lod else .17, 5, 3, 'gloss', col=hexc(['#ff5a3a', '#ffd36a', '#4fe0d0', '#fff0d0'][i % 4]), em=5, ao=False)
        for i in range(m.q(64, 32)): a = i * TAU / m.q(64, 32); m.ball((math.sin(a) * (R_ + .16), math.cos(a) * (R_ + .16), z), .12 if not m.lod else .16, 5, 3, 'gloss', col=hexc('#ffd9a0'), em=6, ao=False)
    for i in range(n): a = i * TAU / n; d = A(math.sin(a), math.cos(a), 0) * R_; m.rod(d + A(0, 0, -1.6), d + A(0, 0, 1.6), .07, 5, 'steel')
    with m.at(0, 0, 0, rx=math.pi / 2): m.lathe([(0, -2.1), (.9, -2.0), (1.0, -1.7), (.6, -1.5), (.6, 1.5), (1.0, 1.7), (.9, 2.0), (0, 2.1)], m.q(16, 8), 'paintmetal', col=RED)
def ferris_cabin(m):  # cuelga del origen
    m.rod((0, 0, 0), (0, -.7, 0), .05, 5, 'steel'); m.lathe([(1.25, -.95), (.85, -.62), (.1, -.5), (0, -.48)], 8, 'paintmetal', tint=1); m.lathe([(0, -2.55), (.8, -2.5), (1.02, -2.3), (1.08, -1.75), (1.0, -1.75), (.9, -2.35)], 8, 'paintmetal', tint=1)
    for i in range(8): a = i * TAU / 8; m.rod((math.sin(a) * 1.03, -1.75, math.cos(a) * 1.03), (math.sin(a) * 1.0, -.85, math.cos(a) * 1.0), .03, 4, 'paintmetal', caps=False, col=WHITE)
def lighthouse(m):  # 21 m
    n = m.q(28, 12); prof = [(0, y) for y in np.linspace(-1.5, 15.5, 12)]
    for i in range(11): r0, y0 = prof[i]; r1, y1 = prof[i + 1]; r0, r1 = [2.6 - 1.05 * (max(0, y) / 15.5) ** .85 for y in (y0, y1)]; m.lathe([(r0, y0), (r1, y1)], n, 'concrete', col=(1.45, 1.42, 1.36) if (i // 2) % 2 == 0 else shade(RED, 1.35))
    m.lathe([(1.5, 15.4), (2.3, 15.7), (2.3, 15.9), (0, 15.9)], n, 'concrete', col=WHITE); m.torus((0, 16.9, 0), 2.2, .04, n, 5, 'paintmetal', col=IRON); m.torus((0, 16.4, 0), 2.2, .025, n, 4, 'paintmetal', col=IRON)
    for i in range(m.q(24, 10)): a = i * TAU / m.q(24, 10); m.rod((math.sin(a) * 2.2, 15.9, math.cos(a) * 2.2), (math.sin(a) * 2.2, 16.9, math.cos(a) * 2.2), .02, 4, 'paintmetal', caps=False, col=IRON)
    m.lathe([(1.3, 15.9), (1.3, 16.7), (1.35, 16.75), (0, 16.75)], n, 'paintmetal', col=WHITE); m.lathe([(.45, 16.7), (.6, 17.3), (.6, 18.1), (.45, 18.7), (0, 18.7)], 12, 'gloss', col=hexc('#ffe2a8'), em=9)
    for i in range(8): a = i * TAU / 8; m.rod((math.sin(a) * 1.3, 16.7, math.cos(a) * 1.3), (math.sin(a) * 1.3, 19, math.cos(a) * 1.3), .045, 4, 'paintmetal', col=IRON)
    m.lathe([(1.55, 18.95), (1.55, 19.1), (1.1, 19.9), (.25, 20.5), (.18, 20.9), (0, 21)], n, 'paintmetal', col=RED); m.rod((0, 20.9, 0), (0, 22.6, 0), .03, 4, 'steel')
    m.box((0, 1.1, 2.5), (1.1, 2.2, .3), 'planks', col=TEAL); [m.box((0, y, 2.6 - 1.05 * (y / 15.5) ** .85 - .02), (.55, .9, .12), 'gloss', ch=.02, col=hexc('#26343a')) for y in (4.5, 8, 11.5)]
    # casa del farero
    m.box((6, 1.6, 0), (7, 4.2, 5), 'stucco', col=WHITE, ch=.02); s = .7
    for sg in (1, -1): q = ((2.2, 3.6, sg * 2.9), (9.8, 3.6, sg * 2.9), (9.8, 5.2, 0), (2.2, 5.2, 0)); m.quad(*(q if sg > 0 else q[::-1]), uv=((0, 0), (4.4, 0), (4.4, 1.9), (0, 1.9)) if sg > 0 else ((0, 1.9), (4.4, 1.9), (4.4, 0), (0, 0)), layer='teja', double=True)
    for x in (2.5, 9.5): m.raw('U', [(x, 3.5, -2.5), (x, 3.5, 2.5), (x, 5.15, 0)], [(np.sign(x - 6), 0, 0)] * 3, [(0, 0)] * 3, [[0, 1, 2]] if x < 6 else [[0, 2, 1]], 'stucco')
    for x in (4, 6, 8): m.box((x, 1.9, 2.5), (.9, 1.2, .06), 'gloss', ch=.01, col=hexc('#ffcf8a') if x == 6 else hexc('#26343a'), em=1.2 if x == 6 else 0); [m.box((x + sg * .68, 1.9, 2.53), (.42, 1.25, .05), 'louver', col=TEAL) for sg in (-1, 1)]
def church(m):  # nave + campanario encalado; fachada a +Z
    w = dict(layer='stucco', col=WHITE, ch=.03); m.box((0, 3.5, -7), (9, 9, 14), **w)
    for sg in (1, -1): q = ((sg * 5.0, 7.7, .3), (sg * 5.0, 7.7, -14.4), (0, 10.6, -14.4), (0, 10.6, .3)); m.quad(*(q if sg > 0 else q[::-1]), uv=((0, 0), (8.6, 0), (8.6, 3.4), (0, 3.4)) if sg > 0 else ((0, 3.4), (8.6, 3.4), (8.6, 0), (0, 0)), layer='teja', double=True)
    X = np.linspace(-4.6, 4.6, m.q(25, 13)); f = lambda x: 8 + 3.4 * max(0, 1 - (abs(x) / 3.4) ** 2.2) + (.8 if abs(x) > 4.0 else 0); m.grid([[(x, y0, .25) for x in X] if y0 == 0 else [(x, f(x), .25) for x in X] for y0 in (0, 1)], 'stucco', uv=np.zeros((2, len(X), 2))); m.grid([[(x, 0, -.25) for x in X], [(x, f(x), -.25) for x in X]], 'stucco', uv=np.zeros((2, len(X), 2)), flip=True); m.grid([[(x, f(x), .3) for x in X], [(x, f(x), -.3) for x in X]], 'terracotta')
    a = np.linspace(0, np.pi, m.q(13, 7)); m.box((0, 1.7, .22), (2.2, 3.4, .16), 'planks', col=hexc('#6b4a30')); m.lathe([(1.45, 0), (1.45, .0)], 4) if False else 0; m.tube([(-1.35, 0, .3), (-1.35, 3.2, .3)] + [(-1.35 * math.cos(t), 3.3 + 1.2 * math.sin(t), .3) for t in a] + [(1.35, 0, .3)], .17, 6, 'masonry'); 
    with m.at(0, 6.4, .27, rx=math.pi / 2): m.torus((0, 0, 0), .95, .14, m.q(20, 10), 6, 'masonry'); m.lathe([(.9, .02), (0, .03)], 16, 'gloss', col=hexc('#33566b'), sharp=9)
    # campanario
    tx = 6.4; m.box((tx, 7, -2), (3.8, 16, 3.8), **w); m.box((tx, 15.1, -2), (4.3, .35, 4.3), 'terracotta', ch=.05)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((tx + sx * 1.45, 17, -2 + sz * 1.45), (.85, 3.6, .85), **w)
    for ry in range(4):
        with m.at(tx, 0, -2, ry=ry * math.pi / 2):
            b = np.linspace(0, np.pi, 9); P = [(-1.03 * math.cos(t), 17.6 + 1.03 * math.sin(t)) for t in b]
            for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]): m.quad((xa, ya, 1.85), (xb, yb, 1.85), (xb, 18.9, 1.85), (xa, 18.9, 1.85), layer='stucco', uv=((0, 0),) * 4); m.quad((xb, yb, 1.85), (xa, ya, 1.85), (xa, ya, 1.1), (xb, yb, 1.1), layer='stucco', uv=((0, 0),) * 4)
            m.box((0, 11.5, 1.92), (.9, 1.6, .06), 'gloss', col=hexc('#26343a')); m.box((0, 7.5, 1.92), (.9, 1.6, .06), 'gloss', col=hexc('#26343a')) if ry % 2 == 0 else 0
    m.box((tx, 19.05, -2), (4.4, .35, 4.4), 'terracotta', ch=.05); 
    with m.at(tx, 0, -2): m.lathe([(2.75, 19.2), (.0, 22.4)], 4, 'azulejo', a0=TAU / 8, a1=TAU + TAU / 8)
    with m.at(tx, 16.7, -2): m.lathe([(.75, 0), (.6, .25), (.45, .8), (.25, 1.15), (0, 1.2)], m.q(14, 8), 'steel', col=hexc('#b98a45')); m.lathe([(0, .3), (.6, .1), (.75, 0)], m.q(14, 8), 'steel', col=hexc('#5a4322'))
    m.rod((tx, 22.3, -2), (tx, 24, -2), .05, 5, 'paintmetal', col=IRON); m.rod((tx - .45, 23.4, -2), (tx + .45, 23.4, -2), .05, 5, 'paintmetal', col=IRON); m.box((0, .15, 1.8), (6, .5, 3.4), 'masonry'); m.box((0, -.6, -6), (13, 2, 17), 'masonry')
def sailboat(m):  # fondeado; flotacion en y=0
    with m.at(0, -.55, 0): rowboat(m, 8.5, 2.7, 1.35, layer='gloss')
    m.box((0, .95, -.3), (1.6, .55, 3.4), 'gloss', ch=.12, col=WHITE); m.rod((0, .8, .6), (0, 11.5, .3), .06, 6, 'steel'); m.rod((0, 1.9, .5), (0, 1.75, -3.6), .05, 6, 'steel'); m.tube([(0, 1.98, .3), (0, 1.9, -1.6), (0, 1.86, -3.4)], [.09, .17, .08], 7, 'canvas', col=TEAL)
    for z in (4.2, -4.1): m.rod((0, .9, z), (0, 11.3, .3), .008, 3, 'steel', caps=False)
    for s in (-1, 1): m.rod((s * 1.2, .8, .2), (0, 10.5, .3), .008, 3, 'steel', caps=False)
MODELS = dict(ferris_base=(ferris_base, 2), ferris_wheel=(ferris_wheel, 2), ferris_cabin=(ferris_cabin, 1), lighthouse=(lighthouse, 2), church=(church, 2), sailboat=(sailboat, 2))
AO = {k: dict(ao_dist=3., rays=20) for k in MODELS}; AO['ferris_wheel'] = dict(ao_dist=.5, rays=4, ground=False); AO['ferris_cabin'] = dict(ground=False)
