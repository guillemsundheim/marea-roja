"""Paseo, carrera y rampas."""
from props_lib import *
from props_vegetation import PX, puv, UP, curve, shade, shrub
from props_beach import WHITE, TAU, canopy, fringe
AD, SHOP = 1, 2
adpx = (0, 0, 1024, 384); shpx = (0, 1696, 512, 80); sg = lambda i: (i * 112, 1936, 112, 112)
IRON = hexc('#1e2f2c'); RED = hexc('#c4202b'); YEL = hexc('#f0b021')

def lamp(m):  # farola de paseo, dos brazos sobre X
    k = dict(layer='paintmetal', col=IRON)
    m.lathe([(.26, 0), (.26, .10), (.20, .14), (.17, .45), (.20, .50), (.13, .58), (.10, .95), (.12, 1.0), (.075, 1.06)], m.q(12, 7), **k); m.tube([(0, 1.0, 0), (0, 3.4, 0), (0, 5.6, 0)], [.07, .058, .045], m.q(10, 6), caps=False, **k); m.lathe([(.05, 5.55), (.09, 5.62), (.05, 5.7), (.02, 5.95), (0, 6.0)], m.q(10, 6), **k)
    for s in (-1, 1):
        t = np.linspace(0, 1, m.q(9, 4)); m.tube([(s * (.05 + .95 * x), 5.05 + .55 * math.sin(x * math.pi * .62), 0) for x in t], .026, m.q(7, 4), **k)
        if not m.lod: m.tube([(s * .06, 4.75, 0), (s * .3, 4.85, 0), (s * .42, 5.1, 0), (s * .34, 5.3, 0)], .016, 5, **k)
        with m.at(s * 1.0, 5.22, 0):
            m.lathe([(.02, .40), (.10, .38), (.24, .26), (.25, .23), (.02, .23)][::-1], m.q(12, 7), **k); m.ball((0, .10, 0), .185, m.q(12, 7), m.q(8, 5), 'gloss', col=hexc('#ffd9a0'), em=5.0); m.lathe([(0, -.13), (.05, -.1), (.02, -.08)], 8, **k) if not m.lod else 0
def lamp_wall(m):  # farol de pared (pueblo)
    k = dict(layer='paintmetal', col=hexc('#141414')); m.box((0, 0, .02), (.1, .34, .03), **k); m.tube([(0, .1, .03), (0, .2, .3), (0, .12, .5)], .014, 5, **k)
    with m.at(0, -.32, .5): m.lathe([(.07, 0), (.12, .28), (.15, .3), (.03, .4), (0, .42)], 4 if m.lod else 6, **k); m.lathe([(.055, .02), (.105, .27)], 6, 'gloss', col=hexc('#ffca7a'), em=6)
def bench(m):
    for s in (-1, 1): m.tube([(s * .75, 0, .28), (s * .75, .42, .24), (s * .75, .44, -.16), (s * .75, .95, -.32)], .028, m.q(6, 4), 'paintmetal', col=IRON); m.tube([(s * .75, 0, -.34), (s * .75, .44, -.16)], .025, 5, 'paintmetal', col=IRON); m.tube([(s * .75, .42, .24), (s * .75, .64, .26), (s * .75, .66, -.2)], .02, 5, 'paintmetal', col=IRON) if not m.lod else 0
    for i in range(m.q(5, 2)): m.box((0, .455, .2 - i * m.q(.095, .28)), (1.8, .035, m.q(.075, .22)), 'planks', ch=.01, col=(1., .8, .6))
    for i in range(m.q(4, 2)): y = .56 + i * m.q(.11, .24); m.box((0, y, -.175 - (y - .44) * .3), (1.8, m.q(.08, .2), .03), 'planks', ch=.01, col=(1., .8, .6))
def bin_(m):
    m.lathe([(.18, .22), (.23, .30), (.25, .82), (.27, .84), (.27, .88), (.23, .88), (.21, .4)], m.q(14, 7), 'paintmetal', tint=1); m.rod((0, 0, 0), (0, .25, 0), .05, 6, 'steel'); m.ball((.03, .84, 0), .16, 7, 4, 'plastic', (1, .7, 1), col=(.05, .05, .06)); m.torus((0, .6, 0), .25, .012, 14, 4, 'steel') if not m.lod else 0
def post(m, h=2.7): m.rod((0, -.2, 0), (0, h, 0), .032, m.q(8, 5), 'steel')
def signR(i, y=2.35, r=.36, tri=False):
    def f(m):
        post(m, y + (.3 if not tri else .25)); x, yy, w, hh = sg(i); n = 3 if tri else m.q(20, 10) if i != 5 else 8; off = 0 if tri else (TAU / 16 if i == 5 else 0); a = np.arange(n) * TAU / n + off; R_ = r * (1.25 if tri else 1.04 if i == 5 else 1); P = np.stack([np.sin(a) * R_, y + np.cos(a) * R_, np.full(n, .05)], 1); c = A(0, y, .05)
        if tri: uv = [[(x + 56 + 55 * [0, 1, -1][k]) / 2048, 1 - (yy + [2, 103, 103][k]) / 2048] for k in range(3)]; cu = [(x + 56) / 2048, 1 - (yy + 69) / 2048]
        else: uv = [[(x + 56 + 54.5 * math.sin(b) * (1.06 if i == 5 else 1)) / 2048, 1 - (yy + 56 - 54.5 * math.cos(b) * (1.06 if i == 5 else 1)) / 2048] for b in a]; cu = [(x + 56) / 2048, 1 - (yy + 56) / 2048]
        F = [[0, 1 + (k + 1) % n, 1 + k] for k in range(n)]; PP = np.concatenate([[c], P]); m.raw('S', PP, [(0, 0, 1)] * (n + 1), [cu] + uv, F, 0); m.raw('U', PP - A(0, 0, .012), [(0, 0, -1)] * (n + 1), PP[:, :2], np.array(F)[:, ::-1], 'steel')
    return f
def chevron(m, inv=False): q = sg(3); post(m, 1.1); m.box((0, 1.05, .03), (1.0, 1.0, .03), 'steel', ch=.004); m.sign((0, 1.05, .05), .96, .96, (q[0] + q[2] - 2, q[1], 4 - q[2], q[3]) if inv else q); m.rod((.4, 0, 0), (.4, 1.1, 0), .03, 5, 'steel'); m.rod((-.4, 0, 0), (-.4, 1.1, 0), .03, 5, 'steel')
def billboard(m):  # 8 x 3
    for x in (-2.8, 2.8): m.box((x, 2.6, -.25), (.28, 5.6, .28), 'steel', ch=.02); m.rod((x, .2, -1.7), (x, 4.2, -.35), .07, 6, 'steel'); m.box((x, .1, -.9), (.6, .5, 2.2), 'concrete')
    m.box((0, 4.3, -.05), (8.4, 3.4, .16), 'steel', ch=.02); m.sign((0, 4.3, .045), 8.0, 3.0, adpx, table=AD, em=.12)
    for s in (-1, 1): m.box((0, 4.3 + s * 1.6, .06), (8.4, .2, .1), 'paintmetal', ch=.015, col=hexc('#2b2f33')); m.box((s * 4.1, 4.3, .06), (.2, 3.4, .1), 'paintmetal', ch=.015, col=hexc('#2b2f33'))
    m.box((0, 2.5, .35), (8.4, .06, .7), 'steel'); 
    for x in (-3, -1, 1, 3): m.tube([(x, 6.0, -.05), (x, 6.35, .3), (x, 6.3, .8)], .025, 5, 'steel'); m.box((x, 6.24, .88), (.4, .1, .2), 'paintmetal', ch=.02, col=(.05, .05, .05)); m.quad((x - .17, 6.185, .8), (x + .17, 6.185, .8), (x + .17, 6.185, .96), (x - .17, 6.185, .96), layer='matte', double=True, col=hexc('#ffe2b0'), em=6)
    if not m.lod: [m.box((-3.9 + i * 7.8 / 9, 4.3, -.2), (.06, 3.2, .14), 'steel') for i in range(10)]
def busstop(m):
    for x in (-1.9, 1.9):
        for z in (-.6, .6): m.box((x, 1.25, z), (.07, 2.5, .07), 'paintmetal', ch=.008, col=hexc('#2b3a40'))
    m.box((0, 2.52, .1), (4.2, .09, 1.7), 'paintmetal', ch=.02, col=hexc('#2b3a40')); m.box((-.6, 1.3, -.6), (2.5, 1.9, .02), 'gloss', ch=.002, col=hexc('#5f7a80')); m.box((-.6, .46, -.35), (2.2, .06, .38), 'planks', ch=.012); m.box((-.6, .22, -.35), (1.6, .42, .06), 'steel')
    with m.at(1.9, 0, 0, ry=math.pi / 2): m.box((0, 1.3, 0), (1.25, 1.9, .16), 'paintmetal', ch=.02, col=hexc('#2b3a40')); [m.sign((0, 1.3, .083 * s), 1.1, 1.7, (170 + 1024 * 0, 768, 250, 384), ry=0 if s > 0 else math.pi, em=.5) for s in (-1, 1)]
    m.sign((0, 2.72, .95), 2.2, .32, shpx, table=SHOP, em=.3); m.box((0, 2.72, .92), (2.3, .4, .04), 'steel')
def kiosk(m):  # quiosco de helados hexagonal
    H = 2.5; r_ = 1.45; TL = hexc('#0f7f8a')
    m.lathe([(r_ + .15, 0), (r_ + .15, .15), (r_, .15), (r_, 1.0), (r_ + .22, 1.02), (r_ + .22, 1.1), (r_, 1.1)], 6, 'paintwood', col=TL, sharp=.4)
    for i in range(6): a = (i) * TAU / 6; m.box((math.sin(a) * r_, H / 2 + .5, math.cos(a) * r_), (.1, H - .9, .1), 'paintwood', col=WHITE)
    m.lathe([(r_ * .96, 1.1), (r_ * .96, H)], 6, 'gloss', a0=TAU / 6 * 2, a1=TAU / 6 * 5, col=hexc('#5f7a80')); m.lathe([(r_ + .75, H - .12), (r_ + .75, H), (.9, H + .5), (.2, H + 1.05), (0, H + 1.15)], 6, 'paintmetal', tint=1, sharp=.3); m.lathe([(.02, H - .1), (r_ + .73, H - .12)], 6, 'paintwood', col=WHITE, sharp=9)
    n = 6
    for i in range(n): a = (i + .5) * TAU / n; R2 = (r_ + .75) * math.cos(TAU / 12) + .02; m.sign((math.sin(a) * R2, H + .12, math.cos(a) * R2), 2.05, .34, (1024 + 20, 384 + 40, 610, 190), ry=a, em=.3)
    m.lathe([(0, H + 1.0), (.10, H + 1.1), (.24, H + 1.75), (.02, H + 1.75)], m.q(12, 7), 'straw', col=(1., .75, .45)); [m.ball((x, H + 1.9 + y, z), .23, m.q(10, 6), m.q(7, 4), 'gloss', col=hexc(c)) for x, y, z, c in ((-.1, 0, 0, '#f49ac0'), (.12, .02, .05, '#f7ead0'), (0, .27, 0, '#8fd6bf'))]
    m.box((0, 1.35, .3), (.8, .4, .5), 'steel', ch=.02)
def planter(m):
    m.lathe([(.34, 0), (.46, .5), (.52, .5), (.52, .62), (.44, .62), (.42, .54), (0, .54)], m.q(16, 8), 'concrete')
    with m.at(0, .5, 0): shrub(m, PX['geranium'], .72, .9, 8, 4, 1.1)
def pot(m):
    m.lathe([(.13, 0), (.18, .26), (.21, .26), (.21, .32), (.17, .32), (.16, .28), (0, .28)], m.q(12, 6), 'terracotta')
    with m.at(0, .26, 0): shrub(m, PX['geranium'], .5, .55, 6, 3, 1.1)
def pot_wall(m):  # maceta azul colgada en pared
    m.lathe([(.06, 0), (.11, .17), (.13, .17), (.13, .2), (.09, .2), (0, .17)], 8, 'gloss', col=hexc('#1c4f9c'))
    with m.at(0, .15, .02): shrub(m, PX['geranium'], .32, .36, 5, 3, 1.1)
def bollard(m): m.lathe([(.11, 0), (.09, .1), (.08, .7), (.1, .74), (.1, .8), (.05, .88), (0, .9)], m.q(10, 6), 'paintmetal', col=IRON)
def flagbanner(m):  # banderola tipo vela: palo de fibra que se comba en la punta y base de goma
    m.lathe([(.27, 0), (.25, .07), (.06, .11), (.045, .4)], m.q(12, 7), 'rubber'); n = m.q(15, 8); t = np.linspace(0, 1, n); px = lambda x: .62 * max(0, x - .62) ** 1.7 * 3.4; pole = [(px(x), .1 + 4.0 * x - .35 * max(0, x - .7) ** 2, 0) for x in t]; m.tube(pole, np.linspace(.02, .008, n), m.q(6, 4), 'steel', caps=False)
    q = np.linspace(.13, 1, n); W = np.linspace(0, 1, m.q(6, 4)); P = []
    for x in q: base = A(px(x), .1 + 4.0 * x - .35 * max(0, x - .7) ** 2, 0); w = .74 * (1 - .16 * (1 - x)) * min(1, max(.02, (1.0 - x) / .24)) ** .7; P.append([base + A(.015 + w * u, -.10 * u * w, 0) for u in W])
    m.deco(P, 2, wind=np.array([W * .55] * n))
def pancarta(m):  # cartel de tela entre dos palos
    X = np.linspace(-.8, .8, m.q(9, 3)); m.deco([[(x, y - .05 * math.cos(x * 1.9), .03 * math.sin(x * 7)) for x in X] for y in (0, .24, .47)], 3); [m.rod((s * .8, -.55, -.01), (s * .81, .52, -.01), .013, 4, 'planks', caps=False) for s in (-1, 1)]
def trafficlight(m): post(m, 3.0); m.box((0, 3.2, .1), (.3, .85, .22), 'paintmetal', ch=.03, col=(.03, .03, .03)); [m.ball((0, 3.46 - i * .26, .2), .095, 8, 5, 'gloss', (1, 1, .5), col=hexc(c), em=3 if i == 0 else 0) for i, c in enumerate(['#ff2a1c', '#5a3a08', '#0b3a18'])]
def cone(m):
    O = hexc('#ff5a1a'); m.box((0, .02, 0), (.4, .04, .4), 'rubber', ch=.01, col=(.8, .8, .8)); [m.lathe([(a, y0), (b, y1)], m.q(14, 7), 'plastic', col=c) for a, y0, b, y1, c in ((.145, .04, .112, .24, O), (.112, .24, .088, .39, WHITE), (.088, .39, .067, .52, O), (.067, .52, .052, .61, WHITE), (.052, .61, .032, .74, O))]; m.lathe([(.032, .74), (.0, .745)], 7, 'plastic', col=O)
def tires(m):  # muro 2.6 m: 4 pilas x 4
    for i in range(4):
        for j in range(4 if i % 3 else 3): red = (i + j) % 2; dx, dz = m.rng.uniform(-.03, .03, 2); m.torus((-.98 + i * .655 + dx, .125 + j * .245, dz), .225, .105, m.q(14, 7), m.q(8, 5), 'paintmetal' if red else 'rubber', sq=1.15, col=(1, 1, 1) if not red else (.82, .8, .75) if (i + j) % 4 == 1 else RED)
def jersey(m):
    prof = [(.30, 0), (.30, .08), (.16, .34), (.09, .82), (0, .84)]; X = (-1.5, 1.5)
    for s in (1, -1): m.grid([[(x, y, s * z) for x in X] for z, y in prof], 'concrete', flip=s < 0, N=[[nrm(A(0, n_[0], s * n_[1]))] * 2 for n_ in ((0, 1), (.3, 1), (.35, 1), (.3, 1), (1, .1))], col=WHITE)
    for x in X: P = [(x, y, z) for z, y in prof] + [(x, y, -z) for z, y in prof[-2::-1]]; F = [[0, i, i + 1] if x < 0 else [0, i + 1, i] for i in range(1, len(P) - 1)]; m.raw('U', P, [(np.sign(x), 0, 0)] * len(P), [(p[2], p[1]) for p in P], F, 'concrete')
    for i in range(4):
        x0 = -1.4 + i * .75
        for s in (1, -1): a, b = A(x0, .42, s * .143), A(x0 + .38, .42, s * .143); c = A(0, .28, -s * .045); q = (a, b, b + c, a + c) if s > 0 else (b, a, a + c, b + c); m.quad(*[p + A(0, 0, s * .006) for p in q], layer='paintmetal', col=RED)
def fence(m):  # valla amarilla de obra/publico
    k = dict(layer='paintmetal', col=YEL, tint=0); m.tube([(-1.15, .15, 0), (-1.15, 1.02, 0), (-1.08, 1.08, 0), (1.08, 1.08, 0), (1.15, 1.02, 0), (1.15, .15, 0)], .02, m.q(7, 4), **k); m.rod((-1.15, .2, 0), (1.15, .2, 0), .016, 5, **k)
    for i in range(m.q(16, 8)): x = -1.15 + (i + 1) * 2.3 / m.q(17, 9); m.rod((x, .2, 0), (x, 1.08, 0), .008, 4, caps=False, **k)
    for x in (-.85, .85): m.tube([(x, .02, -.3), (x, .2, 0), (x, .02, .3)], .016, 5, **k)
    m.box((0, .82, .01), (.9, .28, .015), 'paintmetal', ch=.003, col=WHITE); m.sign((0, .82, .022), .86, .25, (0, 1152 + 100, 1024, 190))
def roadblock(m):  # valla de obra a franjas
    for x in (-.8, .8): m.tube([(x, 0, -.32), (x, 1.05, 0), (x, 0, .32)], .022, 5, 'steel')
    for y in (.52, .9):
        n = m.q(8, 8)
        for i in range(n): m.box((-1.0 + (i + .5) * 2 / n, y, .03), (2 / n, .2, .03), 'paintmetal', ch=.001, col=RED if i % 2 else WHITE)
    for x in (-.8, .8): m.ball((x, 1.16, .02), .085, 8, 6, 'gloss', (1, 1, .6), col=hexc('#ff9a1a'), em=3.5)
def drum(m, c, stripe, px=None):
    R_ = .29; m.lathe([(0, .0), (R_ - .01, 0), (R_, .02), (R_, .28), (R_ + .018, .30), (R_, .32), (R_, .58), (R_ + .018, .60), (R_, .62), (R_, .87), (R_ - .01, .89), (R_ - .02, .87), (0, .865)], m.q(20, 9), 'paintmetal', col=c, sharp=.9)
    m.lathe([(R_ + .003, .36), (R_ + .003, .54)], m.q(20, 9), 'paintmetal', col=stripe); m.lathe([(0, .865), (.035, .865), (.035, .885), (0, .89)], 6, 'steel') if not m.lod else 0
    if px:
        for a0 in (0, math.pi): a = np.linspace(-.5, .5, m.q(6, 3)); u = np.linspace(0, 1, len(a)); x, y, w, h = px; m.grid([[(math.sin(t + a0) * (R_ + .006), yy, math.cos(t + a0) * (R_ + .006)) for t in a] for yy in (.33, .60)], 0, mat='S', uv=np.array([[((x + 2 + (w - 4) * uu) / 2048, 1 - (y + h - 2 - (h - 4) * v) / 2048) for uu in u] for v in (0, 1)]))
def barrel(m): drum(m, hexc('#d01a12'), hexc('#f2c230'), sg(9))
def barrel_blue(m): drum(m, hexc('#1f5f93'), hexc('#d8d4c8'))
def crate(m):
    S_ = .9; m.box((0, S_ / 2, 0), (S_ - .06, S_ - .06, S_ - .06), 'planks', ch=.004, col=(.8, .72, .6)); h = S_ / 2; w = .11
    for s in (-1, 1):
        for y in (w / 2, S_ - w / 2): m.box((0, y, s * (h - .02)), (S_, w, .04), 'planks', ch=.006); m.box((s * (h - .02), y, 0), (.04, w, S_ - .08), 'planks', ch=.006)
        for x in (-1, 1): m.box((x * (h - w / 2), h, s * (h - .02)), (w, S_ - 2 * w, .04), 'planks', ch=.006); m.box((s * (h - .02), h, x * (h - w / 2 - .04)), (.04, S_ - 2 * w, w), 'planks', ch=.006)
        if not m.lod:
            with m.at(0, h, s * (h - .022), rz=math.pi / 4): m.box((0, 0, 0), (S_ * 1.15, .1, .03), 'planks', ch=.005)
            with m.at(s * (h - .022), h, 0, rx=math.pi / 4): m.box((0, 0, 0), (.03, .1, S_ * 1.12), 'planks', ch=.005)
def plank(m): m.box((0, 0, 0), (.14, .03, .9), 'planks', ch=.005)
def pallet(m):
    for i in range(7): m.box((-.54 + i * .18, .125, 0), (.13, .022, .95), 'planks', ch=.004)
    for z in (-.42, 0, .42): m.box((0, .10, z), (1.2, .022, .1), 'planks', ch=.004); [m.box((x, .05, z), (.13, .09, .1), 'planks', ch=.004) for x in (-.53, 0, .53)]
def hay(m): m.box((0, .28, 0), (1.2, .55, .6), 'hay', ch=.05, along=0); [m.tube([(x, .555, -.3), (x, .56, .3)], .008, 4, 'canvas', caps=False, col=RED) for x in (-.3, .3)]
def speaker(m): m.box((0, .9, 0), (.9, 1.8, .7), 'paintwood', col=(.02, .02, .022)); [m.lathe([(.04, 0), (r_, .06), (r_ + .03, .06)], 12, 'plastic', col=(.05, .05, .05)) for r_ in ()]; [m.torus((0, 0, 0), 0.01, .005, 3, 3) for _ in ()]; [_cone(m, y, r_) for y, r_ in ((.5, .34), (1.25, .22), (1.6, .1))]
def _cone(m, y, r_):
    with m.at(0, y, .355, rx=math.pi / 2): m.lathe([(r_, .015), (r_ * .85, .02), (r_ * .3, -.0), (0, .012)], m.q(16, 8), 'plastic', col=(.09, .09, .1))
def gantry(m):  # portico de meta: vano 21 m, luz 6.4 m; mira a +Z (contra la marcha: se coloca girado)
    X = 10.6; H = 6.5; k = dict(layer='paintmetal', col=RED)
    def truss(a, b, w, n):
        a, b = A(*a), A(*b); d = nrm(b - a); u = A(0, 0, 1); v = np.cross(d, u); c = [(u * i + v * j) * w / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q in c: m.rod(a + q, b + q, .055, m.q(6, 4), **k)
        for i in range(n):
            for j in range(4): p = a + (b - a) * (i / n) + c[j]; q = a + (b - a) * ((i + 1) / n) + c[(j + 1) % 4]; m.rod(p, q, .026, 4, caps=False, **k)
    for s in (-1, 1): truss((s * X, 0, 0), (s * X, H + 1.6, 0), .8, m.q(7, 4)); m.box((s * X, .3, 0), (1.5, .7, 1.8), 'concrete', ch=.05); [m.rod((s * X, 3.5, 0), (s * (X + .4), .3, z), .03, 4, **k) for z in (-1.6, 1.6)]
    truss((-X, H + 1.1, 0), (X, H + 1.1, 0), 1.0, m.q(18, 9))
    for ry, z in ((0, .62), (math.pi, -.62)):
        m.box((0, H + 1.15, z * .93), (15.4, 2.5, .12), 'steel', ch=.02); m.sign((0, H + 1.55, z + (.02 if z > 0 else -.02)), 15.0, 1.66, (0, 1152 + 100, 1024, 160), ry=ry, em=.55); m.sign((0, H + .25, z + (.02 if z > 0 else -.02)), 15.0, .82, (1024, 1536, 1024, 160), ry=ry, em=2.6)
    n = m.q(40, 14)
    for i in range(n):  # ajedrez y focos
        x = -7.6 + i * 15.2 / (n - 1)
        for z in (.72, -.72): m.ball((x, H + 2.5, z), .07, 6, 4, 'gloss', col=hexc('#ffd27a'), em=6 if i % 2 else 3)
    for s in (-1, 1):
        for j in range(4): m.box((s * 8.6, H + .35 + j * .5, .66), (1.0, .42, .3), 'paintmetal', ch=.03, col=(.03, .03, .03)); m.ball((s * 8.6 - .24, H + .35 + j * .5, .8), .15, 9, 6, 'gloss', (1, 1, .5), col=hexc('#ff2414'), em=2.2); m.ball((s * 8.6 + .24, H + .35 + j * .5, .8), .15, 9, 6, 'gloss', (1, 1, .5), col=hexc('#0d4a1c'))
        [m.sign((s * X, 2.2 + j * 1.06, zz), 1.05, 1.05, sg(7 if j % 2 else 6), ry=0 if zz > 0 else math.pi) for j in range(4) for zz in (.48, -.48)]
def grandstand(m):  # 12 m ancho, 6 filas, cubierta; mira a +Z
    W, n = 12.0, 6
    for i in range(n):
        y = .7 + i * .45; z = 2.4 - i * .82; m.box((0, y - .06, z), (W, .1, .85), 'planks', ch=.01, along=0); m.box((0, y - .25, z + .4), (W, .34, .04), 'paintmetal', ch=.005, col=hexc('#2b3a40'))
        for j in range(20):  # butacas de concha descoloridas por el sol; faltan unas cuantas
            r = np.random.default_rng(i * 31 + j); x = -W / 2 + .45 + j * (W - .9) / 19
            if r.random() < .10: m.box((x, y + .02, z - .12), (.3, .03, .06), 'rust') if not m.lod else 0; continue
            c = np.array(hexc(['#a8473a', '#cfc7b2', '#3d7f86'][((j + 3) // 7 + i // 2) % 3])) * r.uniform(.72, 1.08); U = np.linspace(-.5, .5, m.q(5, 2)); prof = [(.24, .13), (.27, .10), (.25, -.10), (.30, -.24), (.50, -.31), (.68, -.34)] if not m.lod else [(.26, .13), (.26, -.24), (.66, -.34)]
            m.grid([[(x + u * (.46 - .05 * max(0, k - 2)), y + py + .16 * u * u, z + pz + .10 * u * u) for u in U] for k, (py, pz) in enumerate(prof)], 'plastic', double=True, col=np.clip(c, 0, 1))
    for x in np.linspace(-W / 2, W / 2, m.q(7, 4)): m.rod((x, 0, -2.2), (x, 6.2, -2.6), .06, 6, 'steel'); m.rod((x, 0, 2.4), (x, .7, 2.4), .05, 5, 'steel'); m.rod((x, .3, 2.5), (x, 3.0, -1.9), .05, 5, 'steel', caps=False); m.rod((x, 0, -2.2), (x, .4, 2.4), .04, 4, 'steel', caps=False); m.rod((x, 6.2, -2.6), (x, 5.5, 2.6), .05, 5, 'steel')
    m.grid([[(x, 6.25 + (5.55 - 6.25) * t, -3.0 + 6.0 * t) for x in (-W / 2 - .3, W / 2 + .3)] for t in (0, .5, 1)], 'corrugated', double=True, flip=True, col=hexc('#e9e4d6'))
    for i in range(m.q(12, 6)): c = [RED, WHITE][i % 2]; n_ = m.q(12, 6); x0 = -W / 2 - .3 + i * (W + .6) / n_; m.quad((x0, 5.2, 3.02), (x0 + (W + .6) / n_, 5.2, 3.02), (x0 + (W + .6) / n_, 5.56, 3.0), (x0, 5.56, 3.0), layer='canvas', double=True, col=c)
    m.rod((-W / 2, 1.5, 2.85), (W / 2, 1.5, 2.85), .035, 5, 'steel'); m.sign((-3.1, 1.05, 2.9), 5.2, 1.1, (1120, 1936, 464, 112)); m.sign((3.1, 1.05, 2.9), 5.2, 1.1, (1584, 1936, 464, 112)); m.box((0, 1.05, 2.86), (W, 1.15, .03), 'paintmetal', col=hexc('#2b3a40'))
    for s in (-1, 1): m.rod((s * W / 2, .7, 2.6), (s * W / 2, 4.0, -2.2), .035, 5, 'steel')
def wheel(m, x, z, tire=True, r_=.32):
    with m.at(x, r_ if tire else .23, z, rz=math.pi / 2): (m.torus((0, 0, 0), r_ * .74, r_ * .26, m.q(14, 8), 7, 'rubber', sq=1.2, col=(.8, .75, .7)) if tire else 0); m.lathe([(.05, -.1), (.2, -.09), (.22, -.1), (.22, .1), (.2, .09), (.05, .1)], m.q(12, 7), 'rust')
def carwreck(m, van=False):
    r = m.rng; k = dict(layer='burnt'); L, W = (4.6, 1.9) if van else (4.3, 1.75); z = np.linspace(-L / 2, L / 2, m.q(17, 9)); u = z / L + .5
    belt = 1.05 if van else .82; top = lambda t: belt + (.0 if van else -.14 * max(0, (t - .72) / .28) ** 1.5 - .06 * max(0, (.15 - t) / .15)); sec = [(.36, .24), (.47, .3), (.5, .55), (.48, .74)]
    for s in (-1, 1):
        rows = []
        for zz, t in zip(z, u): end = 1 - .1 * (abs(2 * t - 1) ** 6); rows.append([(s * W * a * end + r.normal(0, .012), (b if b < .5 else b / .82 * top(t)) + r.normal(0, .012), zz) for a, b in sec] + [(s * W * .46 * end, top(t), zz)])
        P = np.array(rows)
        for wz in (-L * .29, L * .30):  # pasos de rueda
            d = np.hypot(P[..., 2] - wz, P[..., 1] - .3); hit = d < .40; P[..., 1] = np.where(hit & (P[..., 1] < .72), np.sqrt(np.clip(.44 ** 2 - (P[..., 2] - wz) ** 2, 0, 1)) + .26, P[..., 1])
        m.grid(P, flip=s < 0, double=True, swap=True, **k)
    def deck(t0, t1, dy=0, n=5): zs = np.linspace(-L / 2 + L * t0, -L / 2 + L * t1, n); X = np.linspace(-.46, .46, 5); m.grid([[(W * x, top(q / L + .5) + dy + .04 * math.cos(x * 3) + r.normal(0, .02), q) for x in X] for q in zs], double=True, flip=False, **k)
    if van: deck(.86, 1.0)
    else: deck(.0, .2); deck(.70, .97, .10)
    for s, t in ((1, .5), (-1, .5)): m.grid([[(x * W, y, s * L / 2 * .985) for x in np.linspace(-.46, .46, 5)] for y in (.3, .55, belt - .15)], flip=s < 0, double=True, **k); m.box((0, .42, s * L / 2), (W * .96, .16, .12), 'burnt', ch=.03)
    yT = 2.05 if van else 1.36; zr = (-.48, .32) if van else (-.23, .10); zb = (-.49, .42) if van else (-.36, .22); rw = .40 if van else .36
    rf = [[(W * x, yT + .03 * math.cos(x * 4) - .05 * r.random(), L * (zr[0] + (zr[1] - zr[0]) * t)) for x in np.linspace(-rw, rw, 5)] for t in np.linspace(0, 1, 5)]; m.grid(rf, double=True, **k)
    for s in (-1, 1):
        for (za, zz) in ((zb[0], zr[0]), (zb[1], zr[1])): m.tube([(s * W * .455, belt - .02, L * za), (s * W * rw, yT, L * zz)], .035, 5, **k)
        m.tube([(s * W * rw, yT, L * zr[0]), (s * W * rw, yT, L * zr[1])], .035, 5, **k); zc = (zr[0] + zr[1]) / 2; m.tube([(s * W * .46, belt, L * zc), (s * W * rw, yT, L * zc)], .04, 5, **k)
        if van: m.grid([[(s * W * (.46 - .06 * t), belt + (yT - belt) * t, L * zz) for zz in np.linspace(zr[0], .02, 5)] for t in (0, .5, 1)], double=True, **k)
    if not m.lod: [m.box((s * .38, .62, .1), (.5, .16, .5), 'burnt', ch=.05) or m.box((s * .38, .9, -.18), (.5, .55, .12), 'burnt', ch=.05) for s in (-1, 1)]; m.torus((.38, .85, .6), .17, .015, 10, 4, 'steel'); m.box((0, .7, .95), (W * .85, .25, .3), 'burnt', ch=.04)
    m.box((0, .27, 0), (W * .8, .08, L * .9), 'burnt', col=(.4, .4, .4)); [wheel(m, sx * W * .43, L * zz, tire=(sx > 0) == (zz > 0)) for sx in (-1, 1) for zz in (-.29, .30)]
def van_wreck(m): carwreck(m, True)
def ramp(L, W, H, metal=False, lip=0.):
    """Rampa: sube hacia +Z, origen en el centro del borde bajo. Perfil suavemente concavo."""
    def f(m):
        n = m.q(13, 6); t = np.linspace(0, 1, n); prof = lambda x: H * (x ** 1.35 * (1 + lip) - lip * x ** 3 * 1.0); lay = 'corrugated' if metal else 'planks'
        if metal: m.grid([[(x, prof(q) + .03, L * q) for x in np.linspace(-W / 2, W / 2, 4)] for q in t], 'steel', flip=True, uvs=.6, ao=False, col=(.62, .6, .57))
        else:
            k = m.q(int(L / .22), 10)
            for i in range(k): q0, q1 = i / k, (i + 1) / k; y0, y1 = prof(q0), prof(q1); a = math.atan2(y1 - y0, L / k); w = W + (m.rng.uniform(-.08, .08) if not m.lod else 0); m_ = m.at(0, (y0 + y1) / 2 + .02, L * (q0 + q1) / 2, rx=-a); 
            for i in range(k):
                q0, q1 = i / k, (i + 1) / k; y0, y1 = prof(q0), prof(q1); a = math.atan2(y1 - y0, L / k)
                with m.at(m.rng.uniform(-.04, .04), (y0 + y1) / 2 + .01, L * (q0 + q1) / 2, rx=-a): c = m.rng.uniform(.8, 1.1); m.box((0, 0, 0), (W + m.rng.uniform(-.08, .08), .05, math.hypot(L / k, y1 - y0) - .015), 'planks', ch=.006, along=0, col=(c, c * .95, c * .86))
        for s in (-1, 1):
            m.grid([[(s * W * .47, 0, L * q), (s * W * .47, prof(q) - .02, L * q)][::1] for q in t], lay, flip=s < 0, double=True, swap=not metal, col=hexc('#e9e4d6') if metal else (.75, .68, .58)); m.tube([(s * W / 2, prof(q) + (.07 if metal else .05), L * q) for q in t], .05, 5, 'paintmetal' if metal else 'planks', col=YEL if metal else (1, 1, 1))
        m.grid([[(x, y, L) for x in (-W * .47, W * .47)] for y in (0, prof(1) - .03)], lay, double=True, col=(.75, .68, .58) if not metal else hexc('#e9e4d6'))
        for i in range(3): x = (i - 1) * W * .42; m.rod((x, 0, L * 1.0 + .03), (x, prof(1), L + .03), .06, 5, 'planks'); 
        nn = 4 if W < 6 else 6  # flechas pintadas
        for i in range(nn):
            for s in (-1, 1): q0 = .30; q1 = .50; x = (i - (nn - 1) / 2) * W / nn; a = A(x, prof(q0) + .062, L * q0); b = A(x + s * W / nn * .36, prof(q0 - .07) + .062, L * (q0 - .07)); c = A(0, prof(q0 + .09) - prof(q0), L * .09); q = (a, b, b + c, a + c) if s < 0 else (b, a, a + c, b + c); m.quad(*q, layer='paintmetal', col=YEL if not metal else RED)
        m.sign((0, prof(1) * .55, L + .1), W * .9, W * .9 * .19 if H > .9 else .3, (0, 1252, 1024, 190))
    return f
def debris_board(m): m.box((0, 0, 0), (.5, .02, .35), 'paintwood', ch=.004, tint=1)
def phone(m):
    k = dict(layer='paintmetal', col=hexc('#1f6fa8')); [m.box((x, 1.1, z), (.06, 2.2, .06), **k) for x in (-.42, .42) for z in (-.42, .42)]; m.box((0, 2.25, 0), (.95, .18, .95), ch=.03, **k); m.box((0, .05, 0), (.95, .1, .95), 'concrete'); [m.box(c, s, 'gloss', ch=.002, col=hexc('#5f7a80')) for c, s in (((-.42, 1.2, 0), (.015, 1.7, .78)), ((.42, 1.2, 0), (.015, 1.7, .78)), ((0, 1.2, -.42), (.78, 1.7, .015)))]; m.box((0, 1.35, -.3), (.32, .5, .16), 'plastic', ch=.02, col=(.05, .05, .05))
MODELS = dict(lamp=(lamp, 2), lamp_wall=(lamp_wall, 2), bench=(bench, 2), bin=(bin_, 2), sign_30=(signR(0), 2), sign_zombi=(signR(1, tri=True), 2), sign_shark=(signR(2, tri=True), 2), sign_stop=(signR(5), 2), sign_chevron=(chevron, 2), sign_chevron_i=(lambda m: chevron(m, True), 2), billboard=(billboard, 2), busstop=(busstop, 2), kiosk=(kiosk, 2), planter=(planter, 2), pot=(pot, 2), pot_wall=(pot_wall, 1), bollard=(bollard, 2),
    flagbanner=(flagbanner, 2), pancarta=(pancarta, 2), trafficlight=(trafficlight, 2), cone=(cone, 2), tires=(tires, 2), jersey=(jersey, 1), fence=(fence, 2), roadblock=(roadblock, 2), barrel=(barrel, 2), barrel_blue=(barrel_blue, 2), crate=(crate, 2), plank=(plank, 1), pallet=(pallet, 1), hay=(hay, 2), speaker=(speaker, 2), phone=(phone, 2),
    gantry=(gantry, 2), grandstand=(grandstand, 2), car_wreck=(carwreck, 2), van_wreck=(van_wreck, 2), ramp_wood=(ramp(6, 4.2, 1.15), 2), ramp_metal=(ramp(7, 4.6, 1.5, True), 2), ramp_big=(ramp(15, 8, 3.6, False, .15), 2))
AO = dict(gantry=dict(ao_dist=2), grandstand=dict(ao_dist=2.5, rays=24))
