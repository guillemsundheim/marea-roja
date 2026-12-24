"""Mobiliario de playa y chiringuito."""
from props_lib import *
from props_vegetation import PX, puv, UP, curve, shade
WHITE, CREAM, WOODC = hexc('#f4f1e8'), hexc('#e9dfc6'), hexc('#ffffff')
TAU = 2 * math.pi

def canopy(m, y0, R_, rise, n=8, tint=(1, 0), layer='canvas', sag=.06, val=.14, z=0):
    rows = m.q(5, 2)
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n; T = tint[i % len(tint)]; k = m.q(4, 1); P = []
        for j in range(rows + 1):
            t = j / rows; r_ = R_ * t; row = []
            for q in range(k + 1):
                u = q / k; a = a0 + (a1 - a0) * u; chord = math.cos((a1 - a0) / 2) / math.cos((u - .5) * (a1 - a0)) if k > 1 else 1; rr_ = r_ * chord; y = y0 + rise * (1 - t ** 1.45) - sag * math.sin(math.pi * u) * t * 1.0; row.append((math.sin(a) * rr_, y, math.cos(a) * rr_))
            P.append(row)
        m.grid(P, layer, double=True, flip=True, tint=T, col=WHITE, wind=0)
        if val:  # faldon
            e = np.array(P[-1]); m.grid([e, e * A(1.01, 1, 1.01) - UP * val * np.array([[1 if 0 < q < k else .8] for q in range(k + 1)])], layer, double=True, flip=True, tint=1 - T, col=WHITE)
        if m.lod == 0: m.rod((0, y0 + rise - .05, 0), (math.sin(a0) * R_ * .97, y0 - .03, math.cos(a0) * R_ * .97), .011, 4, 'steel', caps=False)
def parasol(m):
    m.rod((0, -.3, 0), (0, 2.42, 0), .024, m.q(8, 5), 'paintmetal', col=WHITE); canopy(m, 1.95, 1.25, .46); m.ball((0, 2.46, 0), .04, 6, 4, 'plastic', tint=1)
    if not m.lod: m.lathe([(.05, 1.35), (.05, 1.42), (.026, 1.44)], 8, 'plastic', col=WHITE); m.lathe([(.32, 0), (.30, .06), (.08, .12), (.03, .13)], 12, 'sand', col=(1, 1, 1))
def parasol_big(m):  # terraza, cuadrada con lona
    m.rod((0, 0, 0), (0, 2.75, 0), .035, 8, 'planks'); m.lathe([(.36, 0), (.36, .07), (.33, .1), (.05, .12)], m.q(16, 8), 'concrete'); canopy(m, 2.25, 1.75, .5, 4, (1,), 'canvas', .07, .2)
def parasol_closed(m):
    m.rod((0, -.3, 0), (0, 2.4, 0), .024, 6, 'paintmetal', col=WHITE); n = m.q(16, 8); th = np.linspace(0, TAU, n + 1); P = [[(math.sin(a) * r_ * (1 + .28 * math.cos(a * 8)), y, math.cos(a) * r_ * (1 + .28 * math.cos(a * 8))) for a in th] for r_, y in [(.11, 1.05), (.13, 1.3), (.085, 1.55), (.12, 1.8), (.07, 2.2), (.02, 2.38)]]; m.grid(P, 'canvas', closeu=True, tint=1, col=WHITE)
def fringe(m, R_, y, h, n, lean=.25):
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n; u0 = (i * .37) % .8; P = [[(math.sin(a) * R_, y, math.cos(a) * R_) for a in (a0, a1)], [(math.sin(a) * (R_ + h * lean), y - h, math.cos(a) * (R_ + h * lean)) for a in (a0, a1)]]
        m.grid(P, 0, mat='F', uv=puv(PX['fringe'], np.array([[u0, u0 + .2]] * 2), np.array([[1, 1], [0, 0]])), wind=np.array([[0, 0], [.35, .35]]), col=np.full((2, 2, 3), .95), flip=True, ao=False)
def parasol_brezo(m):
    m.tube([(0, -.3, 0), (.01, 1.2, 0), (0, 2.75, 0)], [.06, .052, .045], m.q(8, 5), 'bark', col=(1.0, .95, .85))
    for i, (r0, r1, y0, y1) in enumerate([(1.55, .85, 1.98, 2.36), (1.02, .42, 2.28, 2.60), (.55, .03, 2.52, 2.92)]):
        m.lathe([(r0, y0), (r1, y1)], m.q(18, 9), 'straw', col=shade((1.0, .92, .75), 1 - .06 * i)); fringe(m, r0 * .985, y0 + .02, .24, m.q(14, 6))
    m.lathe([(.02, 2.02), (1.53, 1.98)], m.q(12, 7), 'straw', col=(.45, .38, .28), sharp=9)
    if not m.lod:
        for i in range(8): a = i * TAU / 8; m.rod((0, 2.45, 0), (math.sin(a) * 1.5, 1.97, math.cos(a) * 1.5), .02, 4, 'bark', caps=False)
def cushion(m, x0, z0, z1, y0, y1, w, tint=1, n=6, th=.05):
    zs = np.linspace(z0, z1, n); ys = np.linspace(y0, y1, n) + .012 * np.sin(np.linspace(0, np.pi * n, n)); X = np.linspace(-w / 2, w / 2, 5); up = nrm(A(0, z1 - z0, -(y1 - y0))); up = up if up[1] > 0 else -up
    P = [[(x0 + x, y, z) + up * th * (1 - (2 * abs(x) / w) ** 4 * .8) for x in X] for y, z in zip(ys, zs)]; m.grid(P, 'canvas', flip=(z1 > z0) is False, tint=tint, col=WHITE); Q = [[(x0 + x, y, z) for x in X] for y, z in zip(ys, zs)]; m.grid(Q, 'canvas', flip=(z1 > z0), tint=tint, col=WHITE)
    for x in (-w / 2, w / 2): m.grid([[(x0 + x, y, z), A(x0 + x, y, z) + up * th * .2] for y, z in zip(ys, zs)], 'canvas', double=True, tint=tint, col=WHITE)
def sunbed(m):
    W = .66; fr = dict(layer='paintmetal', col=WHITE)
    for sx in (-1, 1):
        x = sx * W / 2; m.box((x, .30, .28), (.035, .045, 1.35), ch=.006, **fr); m.rod((x, .3, -.4), (x, .72, -.96), .018, 6, **fr)
        for z in (.82, -.25): m.box((x, .15, z), (.032, .3, .032), ch=.005, **fr)
        if not m.lod: m.rod((x, .02, .9), (x, .02, .74), .015, 5, **fr); m.box((x, .48, -.18), (.045, .025, .36), 'planks', ch=.006)
    for z in (.93, -.38, .3): m.box((0, .295, z), (W, .025, .03), ch=.005, **fr)
    cushion(m, 0, .96, -.38, .315, .315, W - .05); cushion(m, 0, -.40, -.94, .33, .72, W - .05); m.box((0, .735, -.90), (.42, .08, .16), 'canvas', ch=.03, tint=0, col=WHITE)
def towel(m):
    r = m.rng; nz, nx = m.q(15, 8), m.q(8, 4); W, L = .95, 1.8; Z = np.linspace(-L / 2, L / 2, nz); X = np.linspace(-W / 2, W / 2, nx); y = lambda x, z: .025 + .018 * math.sin(z * 5 + x * 2) * math.sin(x * 4 + 1) + .012 * math.sin(z * 11)
    st = [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]
    for i in range(nz - 1): m.grid([[(x, y(x, Z[k]), Z[k]) for x in X] for k in (i, i + 1)], 'terry', flip=True, tint=st[i % 14], col=WHITE, ao=False)
def cooler(m):
    m.box((0, .19, 0), (.56, .34, .36), 'plastic', ch=.03, tint=1); m.box((0, .39, 0), (.60, .07, .40), 'plastic', ch=.025, col=WHITE)
    m.tube([(-.27, .3, 0), (-.29, .55, 0), (.29, .55, 0), (.27, .3, 0)] if not m.lod else [(-.28, .54, 0), (.28, .54, 0)], .013, 5, 'plastic', col=WHITE); m.box((0, .2, .185), (.2, .1, .01), 'plastic', ch=.002, col=WHITE)
def ball(m):
    R_ = .24
    for i in range(6):
        a = np.linspace(i, i + 1, m.q(4, 2)) * TAU / 6; e = np.linspace(-np.pi / 2, np.pi / 2, m.q(11, 7)); P = np.array([[(math.cos(b) * math.sin(x), math.sin(b), math.cos(b) * math.cos(x)) for x in a] for b in e]); m.grid(P * R_ + A(0, R_, 0), 'gloss', N=P, tint=i % 2, col=WHITE if i % 2 == 0 or True else 1)
def ring(m):
    for i in range(8): m.torus((0, .11, 0), .36, .125, m.q(4, 2), m.q(10, 6), 'gloss', TAU * i / 8, TAU * (i + 1) / 8, sq=.85, tint=i % 2, col=WHITE)
def flamingo(m):
    pk = hexc('#f2709c'); m.torus((0, .17, 0), .48, .19, m.q(24, 12), m.q(10, 6), 'gloss', sq=.85, col=pk, tint=0)
    m.tube([(0, .25, .5), (0, .6, .68), (0, .95, .62), (0, 1.15, .45), (0, 1.12, .24)] if not m.lod else [(0, .25, .5), (0, .95, .62), (0, 1.12, .24)], np.linspace(.13, .10, m.q(5, 3)), m.q(10, 6), 'gloss', col=pk); m.ball((0, 1.1, .2), .15, 10, 7, 'gloss', col=pk); m.tube([(0, 1.08, .32), (0, 1.0, .46), (0, .9, .5)], [.075, .055, .01], 7, 'gloss', col=hexc('#26201f'))
    m.tube([(0, .3, -.45), (0, .55, -.72), (0, .62, -.7)], [.14, .08, .01], 7, 'gloss', col=pk)
    for s in (-1, 1): m.ball((s * .52, .32, 0), .2, 8, 6, 'gloss', (.45, .8, 1.3), col=hexc('#ffa6c4')); m.ball((s * .13, 1.14, .22), .025, 5, 4, 'gloss', col=(0, 0, 0))
def sandcastle(m):
    k = dict(layer='sand', col=(1.0, .92, .8)); m.lathe([(.85, -.05), (.72, .08), (.58, .13), (.55, .14)], m.q(20, 10), **k)
    def tower(x, z, r_, h): 
        with m.at(x, .1, z):
            m.lathe([(r_ * 1.12, 0), (r_, h), (r_ * 1.12, h + .02), (r_ * 1.12, h + .07), (r_ * .8, h + .07), (.0, h + .06)], m.q(12, 7), **k)
            if not m.lod:
                for i in range(6): a = i * TAU / 6; m.box((math.sin(a) * r_ * .98, h + .1, math.cos(a) * r_ * .98), (.05, .05, .05), ch=.008, **k)
    for x, z in ((-.36, -.32), (.36, -.32), (-.36, .32), (.36, .32)): tower(x, z, .12, .3)
    tower(0, 0, .2, .5); m.lathe([(.2, .64), (.0, .9)], 10, **k); m.rod((0, .85, 0), (0, 1.1, 0), .006, 4, 'planks'); m.quad((0, 1.0, 0), (.14, 1.05, 0), (.14, 1.07, 0), (0, 1.1, 0), layer='canvas', double=True, col=hexc('#c4202b'))
    for s in (-1, 1): m.box((s * .36, .22, 0), (.08, .22, .5), ch=.015, **k); m.box((0, .22, s * .32), (.5, .22, .08), ch=.015, **k)
def bucket(m):
    m.lathe([(.0, .0), (.085, .0), (.12, .2), (.13, .2), (.13, .215), (.115, .215), (.08, .01)], m.q(14, 8), 'plastic', tint=1); m.tube([(-.12, .2, 0), (0, .06, .15), (.12, .2, 0)], .006, 4, 'plastic', col=WHITE); m.rod((.3, .02, .1), (.52, .03, .2), .014, 5, 'plastic', col=hexc('#f0b429')); m.box((.58, .025, .225), (.12, .012, .09), 'plastic', ch=.004, col=hexc('#f0b429'))
def board_shape(m, L=2.2, W=.54, th=.065):
    n, k = m.q(15, 8), m.q(9, 5); t = np.linspace(0, 1, n); half = W / 2 * np.sin(np.pi * np.clip(t * .93 + .035, 0, 1) ** .82) ** .62; rock = .16 * np.clip((t - .72) / .28, 0, 1) ** 2 + .05 * np.clip((.2 - t) / .2, 0, 1) ** 2
    for sg in (1, -1):
        for band in range(3):
            xs = [np.linspace(-1, -.22, k), np.linspace(-.22, .22, 3), np.linspace(.22, 1, k)][band]
            P = [[(x * h, L * tt, -r_ + sg * th / 2 * (1 - abs(x) ** 3) ** .5 * min(1, h * 6)) for x in xs] for tt, h, r_ in zip(t, half, rock)]; m.grid(P, 'gloss', flip=sg < 0, tint=1 if band != 1 else 0, col=WHITE if sg > 0 else (.9, .9, .88))
    if not m.lod:
        for x in (-.1, 0, .1): m.quad((x - .006, .12 + abs(x) * .6, -.03), (x + .006, .12 + abs(x) * .6, -.03), (x + .006, .22, -.16), (x - .006, .20, -.16), layer='gloss', double=True, col=(.05, .05, .05))
def surfboard(m):
    with m.at(0, -.18, 0, rx=-.08, rz=.03): board_shape(m)
def surfrack(m):
    for x in (-1.6, 1.6): m.box((x, .9, -.1), (.1, 1.8, .1), 'planks'); m.box((x, .1, .15), (.1, .1, .8), 'planks')
    for y in (.5, 1.5): m.box((0, y, 0), (3.4, .1, .06), 'planks', ch=.012)
    for i, c in enumerate(['#e0503a', '#1f8f9a', '#f0b429', '#f4f1e8', '#6b4aa0']):
        with m.at(-1.28 + i * .64, .02, .30, rx=-.14, rz=(i % 3 - 1) * .03):
            n0 = len(m.parts); board_shape(m, 2.0 + .1 * (i % 3), .5)
            for p in m.parts[n0:]:
                if p[5][0, 1] > 0: p[5][:, 1] = 0; p[4][:] = hexc(c)
def windbreak(m):
    n = 5
    for i in range(n): m.rod((i * .8 - 1.6, -.2, .12 * math.sin(i * 1.4)), (i * .8 - 1.6, 1.05, .12 * math.sin(i * 1.4)), .015, 5, 'planks')
    for i in range(n - 1):
        for j in range(4): u = np.linspace(j / 4, (j + 1) / 4, 2); m.grid([[((i + t) * .8 - 1.6, y, .12 * math.sin((i + t) * 1.4) + .04 * math.sin(math.pi * t)) for t in u] for y in (.12, .95)], 'canvas', double=True, tint=(i * 4 + j) % 2, col=WHITE)
def beach_chair(m):
    for sx in (-1, 1): x = sx * .3; m.rod((x, 0, .32), (x, .52, -.2), .014, 6, 'steel'); m.rod((x, 0, -.3), (x, .4, .26), .014, 6, 'steel'); m.rod((x, .25, -.1), (x, .95, -.42), .014, 6, 'steel'); m.box((x, .5, .02), (.05, .025, .42), 'planks', ch=.006)
    for z0, z1, y0, y1 in ((.30, -.12, .38, .26), (-.12, -.42, .26, .94)):
        for j in range(4): u = np.linspace(-.29 + j * .145, -.29 + (j + 1) * .145, 2); t = np.linspace(0, 1, 5); m.grid([[(x, y0 + (y1 - y0) * tt - .05 * math.sin(math.pi * tt), z0 + (z1 - z0) * tt) for x in u] for tt in t], 'canvas', double=True, flip=True, tint=j % 2, col=WHITE)
def pedalo(m):
    for sx in (-1, 1):
        ts = np.linspace(0, 1, m.q(9, 5)); th = np.linspace(0, TAU, m.q(13, 7)); P = [[(sx * .62 + math.sin(a) * .24 * w, .28 + math.cos(a) * .24 * w * .9 + up_, -1.5 + 3.0 * t) for a in th] for t in ts for w, up_ in [(max(.05, math.sin(math.pi * min(1, .12 + t * .9)) ** .4), .22 * max(0, t - .7) ** 1.0)]]; m.grid(P, 'gloss', closeu=True, tint=1, flip=True)
    m.box((0, .56, -.1), (1.35, .08, 1.9), 'plastic', ch=.02, col=WHITE)
    for sx in (-.33, .33): m.box((sx, .75, -.3), (.5, .1, .45), 'plastic', ch=.04, col=WHITE); m.box((sx, 1.02, -.55), (.5, .5, .08), 'plastic', ch=.035, col=WHITE); m.torus((sx, .82, .35), .12, .02, 10, 5, 'steel')
    m.box((0, .95, -.95), (.55, .05, .9), 'gloss', ch=.02, tint=1)
def lifeguard(m):
    W = dict(layer='paintwood', col=WHITE); H = 2.6
    for sx in (-1, 1):
        for sz in (-1, 1): m.tube([(sx * 1.45, -.3, sz * 1.4), (sx * 1.1, H, sz * 1.05), (sx * 1.1, H + 1.05, sz * 1.05)], .075, m.q(8, 4), 'planks'); 
        m.rod((sx * 1.4, .3, -1.35), (sx * 1.15, H - .2, 1.1), .045, 5, 'planks'); m.rod((sx * 1.4, .3, 1.35), (sx * 1.15, H - .2, -1.1), .045, 5, 'planks')
    m.box((0, H, 0), (3.1, .14, 3.1), 'planks')
    for i in range(m.q(9, 3)): m.box((-1.36 + i * 2.72 / (m.q(9, 3) - 1), H + .09, 0), (.3 if not m.lod else .9, .035, 3.2), 'planks', ch=.008, along=2)
    for s in (-1, 1):
        for y in (.5, 1.0): m.box((s * 1.48, H + y, 0), (.05, .09, 3.05), 'paintwood', ch=.01, col=WHITE); m.box((0, H + y, -1.48), (3.0, .09, .05), 'paintwood', ch=.01, col=WHITE)
        m.box((s * 1.48, H + .55, 1.48), (.08, 1.1, .08), 'paintwood', col=WHITE)
    # caseta
    c = dict(layer='paintwood', tint=1); y0 = H + .1
    m.box((0, y0 + 1.05, -1.1), (2.2, 2.1, .08), **c); m.box((-1.1, y0 + .5, -.35), (.08, 1.0, 1.5), **c); m.box((1.1, y0 + .5, -.35), (.08, 1.0, 1.5), **c); m.box((-.75, y0 + .45, .4), (.75, .9, .08), **c); m.box((.75, y0 + .45, .4), (.75, .9, .08), **c)
    for x in (-1.1, 1.1): m.box((x, y0 + 1.05, .4), (.1, 2.1, .1), 'paintwood', col=WHITE)
    for s in (-1, 1): m.quad(*((-1.55, y0 + 2.05, 1.0), (1.55, y0 + 2.05, 1.0), (1.55, y0 + 2.72, -.35), (-1.55, y0 + 2.72, -.35)) if s > 0 else ((1.55, y0 + 2.05, -1.7), (-1.55, y0 + 2.05, -1.7), (-1.55, y0 + 2.72, -.35), (1.55, y0 + 2.72, -.35)), uv=((0, 0), (3, 0), (3, 1.4), (0, 1.4)), layer='corrugated', double=True, col=hexc('#d8452e'))
    m.box((0, y0 + 1.2, -.6), (.5, .06, .5), 'planks'); m.box((0, y0 + .8, -.6), (.06, .8, .06), 'planks')
    with m.at(0, 0, 1.5, rx=-.42):  # escalera
        for sx in (-.35, .35): m.box((sx, 1.4, .02), (.07, 3.2, .1), 'planks')
        for i in range(m.q(8, 5)): m.box((0, .15 + i * 2.6 / m.q(7, 4) * .98, .02), (.7, .05, .12), 'planks', ch=.008)
    with m.at(1.56, H + .78, .5, rz=math.pi / 2):
        for i in range(8): m.torus((0, 0, 0), .27, .06, 2, 6, 'plastic', TAU * i / 8, TAU * (i + 1) / 8, col=hexc('#e8552a') if i % 2 else WHITE)
    m.rod((-1.3, H + 1, -1.3), (-1.3, H + 4.2, -1.3), .03, 6, 'steel'); X = np.linspace(0, 1.3, m.q(9, 4)); m.grid([[(-1.3 + x, y + .05 * math.sin(x * 4), -1.3 + .16 * math.sin(x * 4.5) * x) for x in X] for y in (H + 3.4, H + 4.15)], 'canvas', double=True, col=hexc('#d0202a'), wind=np.array([[.5 * x for x in X]] * 2))
def shower(m):
    m.box((0, .04, 0), (1.3, .1, 1.3), 'concrete'); m.tube([(0, 0, -.35), (0, 2.25, -.35), (0, 2.42, -.2), (0, 2.42, .05)], .035, 8, 'steel'); m.lathe([(.02, 2.42), (.1, 2.36), (.1, 2.34), (0, 2.34)], 10, 'steel') if not m.lod else None; m.box((0, 1.1, -.3), (.12, .16, .06), 'steel')
def footwalk(m):
    n = m.q(11, 4)
    for i in range(n): m.box((0, .035, -1.5 + (i + .5) * 3 / n), (1.5, .045, 3 / n - .02), 'planks', ch=.008, along=0)
    for x in (-.55, .55): m.box((x, .0, 0), (.1, .06, 3), 'planks', ch=.005)
def volley(m):
    for s in (-1, 1): m.rod((s * 4.4, -.2, 0), (s * 4.4, 2.6, 0), .05, 8, 'paintmetal', col=hexc('#e8b52a')); m.rod((s * 4.4, 2.4, 0), (s * 6, .05, 0), .008, 3, 'canvas', caps=False)
    n = 12; X = np.linspace(-4.35, 4.35, n + 1)
    for i in range(n): y = lambda x: -.09 * math.cos(x / 4.35 * math.pi / 2); x0, x1 = X[i], X[i + 1]; m.quad((x0, 1.5 + y(x0), 0), (x1, 1.5 + y(x1), 0), (x1, 2.4 + y(x1), 0), (x0, 2.4 + y(x0), 0), uv=puv(PX['net'], [0, 1, 1, 0], [0, 0, 1, 1]), mat='F', layer=0, ao=False); m.quad((x0, 2.38 + y(x0), .01), (x1, 2.38 + y(x1), .01), (x1, 2.46 + y(x1), .01), (x0, 2.46 + y(x0), .01), layer='canvas', double=True, col=WHITE, ao=False)
def flag(m, y, w=1.62, h=1.02, torn=0):
    X = np.linspace(0, 1, m.q(16, 8)); Y = np.linspace(0, 1, m.q(7, 4)); m.deco([[(.045 + w * x, y + h * v, 0) for x in X] for v in Y], 1, wind=np.array([X] * len(Y)), torn=torn)
    if not m.lod: m.tube([(.05, y + h, 0), (.03, y + h + .12, 0)], .008, 3, 'canvas', caps=False); m.tube([(.05, y, 0), (.045, y - .5, 0), (.06, 1.1, 0)], .007, 3, 'canvas', caps=False)
def pole(m): m.tube([(0, -.3, 0), (0, 2.6, 0), (0, 5.35, 0)], [.045, .038, .028], m.q(8, 5), 'paintmetal', col=(.72, .70, .64)); m.ball((0, 5.4, 0), .055, m.q(8, 5), m.q(6, 4), 'steel'); m.lathe([(.16, -.2), (.15, .06), (.06, .12)], m.q(10, 6), 'concrete') ; m.box((.045, 1.1, 0), (.03, .16, .03), 'steel') if not m.lod else 0
def flagpole(m): pole(m); flag(m, 4.2)
def flagpole_half(m): pole(m); flag(m, 2.75, torn=1)  # a media asta y desgarrada
# ---- terraza
def table(m):
    m.lathe([(.0, .70), (.42, .70), (.43, .715), (.43, .73), (.42, .745), (0, .745)], m.q(18, 9), 'paintwood', tint=1); m.rod((0, 0, 0), (0, .7, 0), .035, 8, 'steel')
    for i in range(3): a = i * TAU / 3; m.rod((0, .12, 0), (math.sin(a) * .34, .02, math.cos(a) * .34), .025, 5, 'steel')
    if not m.lod:
        m.lathe([(.035, .745), (.035, .9), (.012, .98), (.012, 1.03)], 7, 'gloss', col=hexc('#2f6b35')); m.lathe([(.03, .745), (.038, .86)], 7, 'gloss', col=hexc('#e8c25a'))
        with m.at(.18, 0, .1): m.lathe([(.03, .745), (.038, .86)], 7, 'gloss', col=hexc('#e8c25a')); 
        with m.at(-.15, 0, -.12): m.lathe([(.03, .747), (.11, .765)], 10, 'gloss', col=WHITE)
def chair(m):
    k = dict(layer='paintwood', tint=1); m.box((0, .45, 0), (.44, .035, .42), 'wicker', ch=.012)
    for sx in (-1, 1): m.box((sx * .2, .225, .18), (.035, .45, .035), **k); m.tube([(sx * .2, 0, -.2), (sx * .2, .45, -.18), (sx * .2, .92, -.27)], .019, 5, **k)
    for y in (.6, .72, .84): m.box((0, y, -.2 - (y - .45) * .18), (.4, .06, .018), ch=.006, **k)
def stool(m):
    m.lathe([(0, .72), (.17, .72), (.18, .75), (.16, .78), (0, .785)], m.q(12, 7), 'wicker')
    for i in range(4): a = i * TAU / 4 + .78; m.rod((math.sin(a) * .1, .72, math.cos(a) * .1), (math.sin(a) * .22, 0, math.cos(a) * .22), .018, 5, 'paintwood', tint=1)
    m.torus((0, .28, 0), .175, .011, 12, 4, 'steel') if not m.lod else None
def chiringuito(m):  # 9 x 6 m, barra hacia +Z. Tarima a 0.35
    L, D, Y = 9.0, 5.4, .35; P = dict(layer='planks'); B = dict(layer='paintwood', col=hexc('#2a8c94')); r = m.rng
    m.box((0, Y - .06, .6), (L + 1.4, .12, D + 2.6), 'planks', along=2)
    if not m.lod:
        for i in range(34): m.box((-5.0 + (i + .5) * 10.4 / 34 - .2, Y + .01, .6), (10.4 / 34 - .02, .03, D + 2.6), 'planks', ch=.006, along=2)
    m.box((0, Y - .3, .6), (L + 1.2, .45, D + 2.4), 'planks', col=(.5, .46, .42), along=1); m.box((0, Y - .17, 3.35 + .25), (2.4, .1, .5), 'planks')
    for x in (-L / 2, -L / 6, L / 6, L / 2):
        for z, h in ((-D / 2, 2.6), (D / 2 + .4, 2.75)): m.tube([(x, 0, z), (x + r.uniform(-.03, .03), Y + h / 2, z), (x, Y + h, z)], .085, m.q(8, 5), 'bark', col=(1.05, .95, .8))
    # paredes traseras y laterales
    m.box((0, Y + 1.25, -D / 2), (L, 2.5, .1), **B)
    for s in (-1, 1): m.box((s * L / 2, Y + 1.25, -D / 2 + 1.1), (.1, 2.5, 2.2), **B); m.box((s * L / 2, Y + .5, .6), (.1, 1.0, 1.3), 'azulejo')
    # barra
    m.box((0, Y + .52, 1.35), (L - .6, 1.04, .12), 'azulejo', ch=.01); m.box((0, Y + 1.08, 1.45), (L - .3, .07, .62), 'planks', ch=.015, along=0, col=(1.0, .8, .62)); m.box((0, Y + .52, 1.2), (L - .6, 1.0, .2), 'planks', col=(.4, .35, .3))
    # estanteria y neveras
    for y in (1.05, 1.5, 1.95): m.box((0, Y + y, -D / 2 + .25), (L - 1, .05, .34), 'planks', ch=.008)
    cols = ['#2f6b35', '#7a3a14', '#c9d8d2', '#1d4e89', '#b8352c', '#e8c25a', '#3c2a5a']
    for y in (1.075, 1.525, 1.975):
        for i in range(m.q(30, 0)): x = -3.8 + i * 7.6 / 29 + r.uniform(-.04, .04); h = r.uniform(.2, .3); c = hexc(cols[r.integers(7)]); 
        for i in range(m.q(30, 9)):
            x = -3.8 + i * 7.6 / m.q(29, 8); h = r.uniform(.2, .3)
            with m.at(x, Y + y, -D / 2 + .27): m.lathe([(.04, 0), (.04, h * .6), (.014, h * .8), (.014, h)], m.q(6, 4), 'gloss', col=hexc(cols[r.integers(7)]))
    for x in (-3.0, 3.1): m.box((x, Y + .45, -D / 2 + .5), (1.5, .9, .7), 'paintmetal', ch=.03, col=WHITE); 
    m.box((1.6, Y + 1.3, 1.45), (.7, .36, .4), 'steel', ch=.02); m.box((-1.7, Y + 1.24, 1.5), (.32, .24, .3), 'plastic', ch=.03, col=hexc('#c4202b'))
    for x in (-2.6, -2.45, .5): 
        with m.at(x, Y + 1.115, 1.55): m.lathe([(.03, 0), (.042, .13)], 7, 'gloss', col=hexc('#e8c25a'))
    # cubierta de brezo a dos aguas
    ov = 1.15; yR, yE = Y + 3.75, Y + 2.62; zc = .2; hz = D / 2 + ov
    for s in (1, -1):
        n = m.q(5, 2); zz = np.linspace(0, 1, n); XX = np.linspace(-L / 2 - .9, L / 2 + .9, m.q(12, 4)); rows = [[(x, yR + (yE - yR) * t + .05 * math.sin(x * 2 + t * 3) - .10 * math.sin(math.pi * t), zc + s * hz * t) for x in XX] for t in zz]
        m.grid(rows, 'straw', flip=s > 0, col=(1.0, .9, .72), uvs=.8); m.grid([[(x, y - .16, z) for x, y, z in rw] for rw in rows], 'straw', flip=s < 0, col=(.5, .42, .3), uvs=.8)
        e = np.array(rows[-1]); 
        for i in range(len(XX) - 1): u0 = (i * .31) % .7; m.grid([[e[i], e[i + 1]], [e[i] + A(0, -.42, s * .06), e[i + 1] + A(0, -.42, s * .06)]], 0, mat='F', uv=puv(PX['fringe'], np.array([[u0, u0 + .3]] * 2), np.array([[1, 1], [0, 0]])), wind=np.array([[0, 0], [.4, .4]]), col=np.full((2, 2, 3), .95), ao=False)
        for x in (-L / 2 - .9, L / 2 + .9):
            for k in range(3): t0, t1 = k / 3, (k + 1) / 3; a, b = [A(x, yR + (yE - yR) * t - .02, zc + s * hz * t) for t in (t0, t1)]; m.grid([[a, b], [a - UP * .38, b - UP * .38]], 0, mat='F', uv=puv(PX['fringe'], np.array([[k * .25, k * .25 + .22]] * 2), np.array([[1, 1], [0, 0]])), wind=.2, col=np.full((2, 2, 3), .9), ao=False)
    m.tube([(-L / 2 - .95, yR + .03, zc), (L / 2 + .95, yR + .03, zc)], .12, 7, 'straw', col=(.8, .7, .55))
    if not m.lod:
        for x in np.linspace(-L / 2, L / 2, 7): 
            for s in (1, -1): m.rod((x, yR - .22, zc), (x, yE - .12, zc + s * hz * .97), .05, 5, 'bark')
    m.box((0, Y + 2.98, D / 2 + 1.42), (5.2, .86, .1), 'planks', ch=.02); m.sign((0, Y + 2.98, D / 2 + 1.48), 5.0, .78, (0, 1536, 1024, 160), em=.25)
    for x in (-1.9, 1.9): m.rod((x, Y + 3.4, D / 2 + 1.42), (x, Y + 3.75, 2.2), .03, 5, 'bark')
    m.box((-4.7, Y + 1.0, 2.6), (.75, 1.1, .05), 'planks', ch=.01); m.sign((-4.7, Y + 1.02, 2.632), .66, .98, (896 + 6, 1938, 100, 108))
    for i in range(6):  # farolillos bajo la cubierta
        x = -3.8 + i * 1.52; m.rod((x, yE + .35, 2.3), (x, yE - .1, 2.3), .006, 3, 'canvas', caps=False); m.ball((x, yE - .22, 2.3), .14, m.q(10, 6), 6, 'matte', col=hexc(['#ffb35c', '#ff7d4a', '#ffd98a'][i % 3]), em=2.2)
    with m.at(4.7, 0, 3.2, rx=-.08): board_shape(m, 2.3)
def rowboat(m, L=5.2, W=1.75, H=.85, mast=False, layer='paintwood'):
    n = m.q(15, 8); t = np.linspace(0, 1, n); hw = W / 2 * np.clip(np.sin(np.pi * np.clip(.18 + t * .82, 0, 1)) ** .55, 0, 1) * np.where(t > .97, .06, 1); sheer = H + .28 * (2 * t - 1) ** 2 + .12 * t; keel = .02 + .28 * np.clip((t - .75) / .25, 0, 1) ** 2; prof = [(0, 0), (.42, .06), (.78, .30), (.95, .62), (1, 1)]
    bands = [(0, 2, '#7a2320'), (2, 3, '#f0ece0'), (3, 4, '#1d6fa3')]
    for s in (1, -1):
        for a, b, c in bands: m.grid([[(s * hw[i] * prof[k][0], keel[i] + (sheer[i] - keel[i]) * prof[k][1], -L / 2 + L * t[i]) for k in range(a, b + 1)] for i in range(n)], layer, flip=s < 0, col=hexc(c), swap=True, tint=1 if a == 3 else 0) if a != 3 else m.grid([[(s * hw[i] * prof[k][0], keel[i] + (sheer[i] - keel[i]) * prof[k][1], -L / 2 + L * t[i]) for k in range(a, b + 1)] for i in range(n)], layer, flip=s < 0, tint=1, swap=True)
        m.grid([[(s * (hw[i] - .035) * prof[k][0], keel[i] + .03 + (sheer[i] - keel[i] - .02) * prof[k][1], -L / 2 + L * t[i]) for k in range(5)] for i in range(n)], 'planks', flip=s > 0, swap=True, col=(.9, .8, .68)); m.tube([(s * hw[i], sheer[i], -L / 2 + L * t[i]) for i in range(n)], .035, 5, 'planks', caps=False)
    m.grid([[(x * hw[0] * w_, keel[0] + (sheer[0] - keel[0]) * p_, -L / 2) for x in (-1, 1)] for w_, p_ in prof], layer, double=True, col=WHITE)
    for z in (-L * .28, 0, L * .22): i = int((z / L + .5) * (n - 1)); m.box((0, H * .62, z), (hw[i] * 1.8, .05, .28), 'planks', along=0)
    if not m.lod:
        for s in (-1, 1): m.rod((s * .35, H * .7, -L * .35), (s * .45, H * .75, L * .3), .025, 6, 'planks'); m.box((s * .45, H * .75, L * .36), (.16, .02, .5), 'planks')
def boat_wreck(m):
    with m.at(0, .1, 0, rz=.55, rx=.05): rowboat(m, 7.2, 2.5, 1.3, layer='paintwood'); m.box((0, 1.5, -1.6), (1.5, 1.3, 1.5), 'paintwood', col=WHITE); m.box((0, 2.2, -1.6), (1.8, .08, 1.9), 'paintwood', tint=1); m.rod((0, 1.2, .6), (.1, 4.6, .4), .06, 7, 'planks'); m.rod((0, 3.6, .5), (.9, 4.2, 1.2), .035, 5, 'planks')
    for i in range(5): m.box((1.6 + i * .3, .06, 2 + math.sin(i * 2) * 1.4), (.18, .04, 1.1), 'planks', ch=.01) if not m.lod else None
def buoy(m): m.ball((0, .1, 0), .3, m.q(12, 7), m.q(8, 5), 'plastic', col=hexc('#f0b429')); m.rod((0, .3, 0), (0, .55, 0), .04, 6, 'plastic', col=hexc('#d0202a'))
def bottle_crate(m): m.box((0, .14, 0), (.42, .28, .32), 'plastic', ch=.015, tint=1); [m.ball(((i - 1.5) * .09, .3, (j - 1) * .09), .03, 5, 3, 'gloss', col=hexc('#2f6b35')) for i in range(4) for j in range(3)] if not m.lod else None
MODELS = dict(parasol=(parasol, 2), parasol_big=(parasol_big, 2), parasol_closed=(parasol_closed, 2), parasol_brezo=(parasol_brezo, 2), sunbed=(sunbed, 2), towel=(towel, 2), cooler=(cooler, 2), ball=(ball, 2), ring=(ring, 2), flamingo=(flamingo, 2), sandcastle=(sandcastle, 2), bucket=(bucket, 2),
    surfboard=(surfboard, 2), surfrack=(surfrack, 2), windbreak=(windbreak, 2), beach_chair=(beach_chair, 2), pedalo=(pedalo, 2), lifeguard=(lifeguard, 2), shower=(shower, 2), footwalk=(footwalk, 2), volley=(volley, 1), flagpole=(flagpole, 2), flagpole_half=(flagpole_half, 2), table=(table, 2), chair=(chair, 2), stool=(stool, 2),
    chiringuito=(chiringuito, 2), rowboat=(rowboat, 2), boat_wreck=(boat_wreck, 2), buoy=(buoy, 2), bottle_crate=(bottle_crate, 2))
AO = dict(chiringuito=dict(ao_dist=3.5), parasol=dict(ao_dist=1.5), ball=dict(ao_dist=.5), towel=dict(ao_dist=.5))
