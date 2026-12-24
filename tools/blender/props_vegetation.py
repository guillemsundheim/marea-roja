"""Vegetacion: palmeras, pinos, cipres, arbustos, hierbas, pita, chumbera, rocas."""
from props_lib import *
UP = A(0, 1, 0); GA = 2.39996
PX = dict(frond=(0, 0, 2048, 384), dry=(0, 384, 2048, 256), fan=(0, 640, 512, 512), oleander=(512, 640, 512, 512), bouga=(1024, 640, 512, 512), bush=(1536, 640, 512, 512), pine=(0, 1152, 512, 512),
          cypress=(512, 1152, 512, 512), dune=(1024, 1152, 512, 512), drygrass=(1536, 1152, 512, 512), agave=(0, 1664, 1024, 128), leaf=(0, 1792, 1024, 64), leafdry=(0, 1856, 1024, 64), fringe=(0, 1920, 1024, 128), pad=(1024, 1664, 384, 384), net=(1408, 1664, 256, 256), geranium=(1664, 1664, 384, 384))
def puv(cell, u, v): x, y, w, h = cell; return np.stack(np.broadcast_arrays((x + 1 + (w - 2) * np.asarray(u, float)) / 2048, 1 - (y + h - 1 - (h - 2) * np.asarray(v, float)) / 2048), -1)
def shade(c, k): return tuple(np.clip(np.asarray(c) * k, 0, 1))

def spine(base, az, el, L, droop, n):
    """Eje de una fronda: arranca con elevacion el y se curva por su peso."""
    p = [A(*base)]; dirs = []
    for i in range(n):
        t = (i + .5) / n; e = el - droop * t ** 1.25; d = A(math.sin(az) * math.cos(e), math.sin(e), math.cos(az) * math.cos(e)); dirs.append(d); p.append(p[-1] + d * L / n)
    return np.array(p), nrm(np.gradient(np.array(p), axis=0))
def frond(m, base, az, el, L, droop, crown, leaves=34, leafl=.62, dry=False, V=.55, wtip=1., colk=1.):
    r = m.rng; n = 9 if m.lod == 0 else 5; P, T = spine(base, az, el, L, droop, n); side0 = A(math.cos(az), 0, -math.sin(az)); cell = PX['leafdry' if dry else 'leaf']
    nt = lambda p: nrm(p - crown)
    if m.lod or dry:  # tira en V con textura de fronda
        w = leafl * (1.25 if not dry else .8); cl = PX['dry' if dry else 'frond']; rows, uvs, ws, ns = [], [], [], []
        for i in range(n + 1):
            t = i / n; upv = nrm(np.cross(T[i], side0)); upv = upv if upv @ UP > 0 or el < 0 else -upv
            rows.append([P[i] - side0 * w * math.cos(V) + upv * w * math.sin(V) * .7, P[i], P[i] + side0 * w * math.cos(V) + upv * w * math.sin(V) * .7]); uvs.append(puv(cl, [t] * 3, [0, .5, 1])); ws.append([.15 + .85 * t * wtip] * 3)
            ns.append([nrm(nt(P[i]) * .8 + upv - side0 * .5), nrm(nt(P[i]) * .8 + upv), nrm(nt(P[i]) * .8 + upv + side0 * .5)])
        k = colk * (.8 + .2 * max(0, min(1, (P[-1][1] - crown[1]) / 2 + .8)))
        m.grid(np.array(rows), 0, mat='F', uv=np.array(uvs), N=np.array(ns), wind=np.array(ws), col=np.full((n + 1, 3, 3), k), ao=False); return
    ts = np.linspace(0, 1, n + 1); rad = np.interp(ts, [0, .1, 1], [.045, .026, .006]) * L / 3.4
    m.tube(P, rad, 4, 'plastic', caps=False, col=shade(hexc('#8f8f45'), colk), wind=.15 + .85 * ts * wtip, ao=False)
    PP, NN, UV, FF, WW, CC = [], [], [], [], [], []
    for i in range(leaves):
        t = .10 + .90 * (i + .5) / leaves; f = t * n; j = min(int(f), n - 1); u = f - j; p = P[j] * (1 - u) + P[j + 1] * u; tg = nrm(T[j] * (1 - u) + T[j + 1] * u); upv = nrm(np.cross(tg, side0)); upv = upv if upv @ UP > -.2 else -upv
        ll = leafl * math.sin(min(1, t * 1.35 + .22) * math.pi * .60) * (1 - .35 * t * t)
        for sg in (-1, 1):
            l = ll * r.uniform(.88, 1.08); fw = .35 + .75 * t + r.uniform(-.08, .08); d = nrm(side0 * sg * math.cos(V) + upv * math.sin(V) * r.uniform(.7, 1.3) + tg * fw); w = r.uniform(.040, .052) * (.7 + .5 * math.sin(math.pi * min(1, t + .15)))
            wv = nrm(np.cross(d, upv) + .35 * upv * sg); mid = p + d * l * .5 - UP * l * .02; tip = p + d * l * .96 - UP * l * r.uniform(.12, .34); o = len(PP); g = nrm(np.cross(wv, d)); g = g if g @ upv > 0 else -g; nn = nrm(g * .75 + nt(mid) * .75)
            PP += [p - wv * w * .22, p + wv * w * .22, mid - wv * w * .5, mid + wv * w * .5, tip]; NN += [nn] * 5; WW += [.15 + .85 * t * wtip] * 2 + [.2 + .85 * t * wtip] * 2 + [min(1, .35 + .85 * t * wtip)]
            UV += [*puv(cell, [0, 0, .5, .5, 1], [0, 1, 0, 1, .5])]; c = r.uniform(.72, 1.18) * colk; hue = r.uniform(-.08, .1); CC += [(c * (1 + hue), c, c * (1 - hue))] * 5; FF += [[o, o + 1, o + 3], [o, o + 3, o + 2], [o + 2, o + 3, o + 4]]
    m.raw('F', PP, NN, UV, FF, 0, col=np.clip(np.array(CC), 0, 1.0), wind=np.array(WW), ao=False)
def fan(m, base, az, el, Lp, size, droop, crown, dry=False, colk=1.):
    """Hoja de abanico: peciolo visible y lamina plegada en V cuyas puntas cuelgan."""
    r = m.rng; d = A(math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)); side = nrm(A(math.cos(az), 0, -math.sin(az)) + UP * r.uniform(-.3, .3)); side = nrm(side - d * (side @ d)); n0 = nrm(np.cross(side, d)); n0 = n0 if n0 @ UP > 0 else -n0
    k = r.uniform(.8, 1.12) * colk; col = shade((1, .74, .42) if dry else (r.uniform(.88, 1.08), 1, .92), k); tip = A(*base) + d * Lp - UP * Lp * .10 * (0 if dry else 1)
    if not dry: m.tube([A(*base), (A(*base) + tip) / 2 + UP * .05 * Lp, tip], [.03, .019, .014], m.q(4, 3), 'plastic', caps=False, col=shade(hexc('#8b8a48'), k), wind=np.array([.1, .22, .34]), ao=False)
    nu, nv = m.q(5, 3), m.q(5, 3); rows, uvs, ws = [], [], []; x, y, pw, ph = PX['fan']
    for i in range(nv):
        v = i / (nv - 1); row, uvr, wr = [], [], []
        for j in range(nu):
            u = j / (nu - 1) * 2 - 1; q = math.hypot(u, (v - .4) * 1.25); p = tip + d * size * (v - .40) + side * size * .5 * u; p = p + n0 * size * (.13 * abs(u) - .05) - UP * size * (.20 + droop * .34) * q ** 2.2
            row.append(p); uvr.append([(x + 2 + (pw - 4) * (u * .5 + .5)) / 2048, 1 - (y + ph - 2 - (ph - 4) * v) / 2048]); wr.append(min(1, .35 + .65 * q))
        rows.append(row); uvs.append(uvr); ws.append(wr)
    P = np.array(rows); m.grid(P, 0, mat='F', uv=np.array(uvs), N=nrm(nrm(P - crown) * .55 + n0 * .9), wind=np.array(ws), col=np.broadcast_to(col, P.shape), ao=False)
def ragged_trunk(m, pts, rad, layer, uvu, seg=(12, 6)): m.tube(pts, rad, m.q(*seg), layer, caps=False, uvu=uvu, wind=np.linspace(0, .15, len(pts)))
def curve(p0, p1, bow, n): t = np.linspace(0, 1, n)[:, None]; return A(*p0) * (1 - t) + A(*p1) * t + A(*bow) * np.sin(np.pi * t)

def washingtonia(m, H, lean, bow):
    pts = curve((0, -.4, 0), (lean[0], H, lean[1]), bow, m.q(12, 6)); ragged_trunk(m, pts, np.interp(np.linspace(0, 1, len(pts)), [0, .05, .2, .9, 1], [.36, .27, .19, .15, .20]), 'palmtrunk', 1); r = m.rng
    c = A(lean[0], H + .2, lean[1]); n = m.q(31, 21)
    for i in range(m.q(26, 12)):  # falda seca: estrecha y deshilachada
        t = i / m.q(26, 12); fan(m, c - UP * (.15 + t * 1.55 + r.uniform(0, .2)), i * GA, -1.22 - .2 * t + r.uniform(-.1, .16), .22, r.uniform(.75, 1.1) * m.q(1, 1.25), .1, c - UP * 1, True, r.uniform(.5, .85))
    for i in range(n):
        t = (i + .5) / n; fan(m, c - UP * .25 * t, i * GA + r.uniform(-.2, .2), 1.38 - 2.0 * t ** .82 + r.uniform(-.16, .16), r.uniform(1.25, 1.75) * (.82 + .25 * min(1, t * 2)), r.uniform(1.25, 1.5) * m.q(1, 1.14), .35 + .95 * t, c - UP * .3, False, 1.1 - .40 * t)
def palm_a(m): washingtonia(m, 11.5, (.55, .2), (.28, 0, .1))  # washingtonia alta
def palm_e(m): washingtonia(m, 8.4, (-.5, .55), (-.45, 0, .12))  # mas baja y torcida
def palm_b(m):  # datilera gruesa
    H = 6.6; pts = curve((0, -.4, 0), (.1, H, -.1), (-.1, 0, .06), m.q(10, 4)); ragged_trunk(m, pts, np.interp(np.linspace(0, 1, len(pts)), [0, .08, .8, .95, 1], [.44, .33, .29, .38, .30]), 'palmdate', 2, (14, 7))
    c = A(.1, H + .1, -.1); n = m.q(40, 32)
    for i in range(n): t = (i + .5) / n; frond(m, c, i * GA, 1.42 - 1.75 * t ** .9, 3.5 * m.rng.uniform(.9, 1.08), .75 + .75 * (1 - abs(t - .4)) * m.rng.uniform(.8, 1.2), c - UP * .8, 30, .55, V=.5, colk=1.08 - .36 * t)
    for i in range(m.q(14, 8)): frond(m, c - UP * .2, i * GA + .4, -.75 - .35 * m.rng.random(), 2.4 * m.rng.uniform(.8, 1.1), .55, c - UP * .8, dry=True, leafl=.42, V=.25, colk=m.rng.uniform(.6, .95))
    if not m.lod:
        for i in range(5):  # datiles
            a = i * 1.3; P, _ = spine(c, a, .3, 1.3, 1.9, 6); m.tube(P, .015, 4, 'plastic', caps=False, col=hexc('#b5762a'), wind=.3, ao=False)
            for k in range(9): m.ball(P[-1] + A(*(m.rng.normal(0, .07, 3))) - UP * .1 * (k / 4), .05, 4, 3, 'plastic', (1, 1.5, 1), col=hexc('#a3501c'), wind=.35, ao=False)
def palm_c(m):  # cocotera curva
    H = 7.6; t = np.linspace(0, 1, m.q(14, 6)); pts = np.stack([2.5 * t ** 2.1, -.4 + (H + .4) * (t ** .94), .3 * np.sin(t * 3)], 1); ragged_trunk(m, pts, np.interp(t, [0, .06, .2, 1], [.34, .22, .16, .115]), 'palmtrunk', 1)
    c = pts[-1] + UP * .12; n = m.q(26, 22)
    for i in range(n): u = (i + .5) / n; frond(m, c, i * GA, 1.3 - 1.65 * u ** .9, 3.7 * m.rng.uniform(.9, 1.1), 1.25 + .5 * m.rng.random(), c - UP * .7, 40, .74, V=.32 - .5 * u, colk=1.1 - .34 * u)
    for i in range(m.q(5, 3)): frond(m, c - UP * .1, i * GA + 1, -.95, 2.8, .5, c - UP * .8, dry=True, leafl=.5, V=.1, colk=.85)
    for i in range(m.q(7, 0)): m.ball(c + A(math.sin(i * .9) * .24, -.2 - .1 * (i % 2), math.cos(i * .9) * .24), .125, 8, 6, 'plastic', (1, 1.15, 1), col=hexc(['#7a7a35', '#8a6a3a'][i % 2]), wind=.15)
def palm_d(m):  # joven, se parte
    H = 2.1; pts = curve((0, -.3, 0), (0, H, 0), (.05, 0, 0), m.q(6, 3)); ragged_trunk(m, pts, np.interp(np.linspace(0, 1, len(pts)), [0, .15, 1], [.26, .2, .17]), 'palmdate', 1, (10, 6)); c = A(0, H + .05, 0); n = m.q(24, 18)
    for i in range(n): t = (i + .5) / n; frond(m, c, i * GA, 1.38 - 1.5 * t, 2.3 * m.rng.uniform(.88, 1.1), 1.0 + .3 * m.rng.random(), c - UP * .5, 26, .46, V=.45, colk=1.08 - .3 * t)
def palm_stump(m):
    m.tube(curve((0, -.3, 0), (.02, .75, 0), (0, 0, 0), 4), [.27, .22, .2, .19], 10, 'palmdate', caps=False, uvu=1)
    for i in range(11): a = i * GA; m.rod((math.sin(a) * .12, .65, math.cos(a) * .12), (math.sin(a) * .16, .8 + .3 * m.rng.random(), math.cos(a) * .16), .05, 4, 'planks', r2=.004, col=hexc('#d9b98a'))
def pine_stump(m):
    m.tube([(0, -.3, 0), (0, .15, 0), (.02, .42, 0)], [.42, .31, .27], 9, 'bark', caps=False)
    for i in range(9): a = i * GA; m.rod((math.sin(a) * .16, .3, math.cos(a) * .16), (math.sin(a) * .2, .45 + .35 * m.rng.random(), math.cos(a) * .2), .06, 4, 'planks', r2=.004, col=hexc('#dcb27c'))
def palm_log(m):  # palma_d partida: tronco + copa, origen en el corte
    palm_d(m)

def cluster(m, c, out, size, cell, nn, k=1., wind=.6, n=3):
    """Racimo de tarjetas cruzadas que abren hacia 'out'."""
    r = m.rng; out = nrm(out); a = nrm(np.cross(out, UP + .01 * out + A(.02, 0, .03))); b = np.cross(out, a); ph = r.uniform(0, 3.1); tone = A(r.uniform(.86, 1.12), 1, r.uniform(.8, 1.05)) * r.uniform(.72, 1.1)
    for i in range(n):
        t = ph + math.pi * i / n; s = a * math.cos(t) + b * math.sin(t); kk = k * r.uniform(.93, 1.07); m.card(A(*c), nrm(out + r.normal(0, .12, 3)), s, size * r.uniform(.9, 1.15), size * r.uniform(.95, 1.2), cell, n=nn, wind=(wind * .5, wind), col=tuple(min(1, kk * q) for q in tone))
def pine(m, seed, H=6.2, lean=(.7, .2), Rc=3.6, hc=1.35):  # pino piñonero: copa de sombrilla
    m.rng = np.random.default_rng(seed); r = m.rng; top = A(lean[0], H, lean[1]); pts = curve((0, -.4, 0), top, (-.35, 0, .2), m.q(9, 4)); m.tube(pts, np.interp(np.linspace(0, 1, len(pts)), [0, .08, 1], m.q([.42, .27, .17], [.50, .36, .27])), m.q(10, 5), 'bark', caps=False, col=m.q((1, 1, 1), (.52, .47, .45)))
    cc = top + UP * 1.0
    for i in range(m.q(9, 5)):
        a = i * GA + r.uniform(-.2, .2); e = top + A(math.sin(a) * Rc * .72, 1.0 + r.uniform(0, .5), math.cos(a) * Rc * .72); s0 = pts[-1] - UP * r.uniform(0, 1.0); m.tube(curve(s0, e, (0, -.28, 0), m.q(6, 3)), np.linspace(m.q(.12, .17), m.q(.025, .07), m.q(6, 3)), m.q(6, 4), 'bark', caps=False, col=m.q((1, 1, 1), (.45, .42, .4)))
    n = m.q(76, 34)
    for i in range(n):
        t = (i + .5) / n; a = i * GA; rad = Rc * math.sqrt(t); y = hc * math.sqrt(max(0, 1 - t * .96)); p = cc + A(math.sin(a) * rad, y * r.uniform(.35, 1.0) - .25, math.cos(a) * rad); o = nrm(A(math.sin(a) * rad * .5, 1.25 - .55 * t, math.cos(a) * rad * .5))
        cluster(m, p - o * .55, o, m.q(1.45, 2.1), PX['pine'], lambda P: (P - cc) * A(.55, 1.3, .55) + UP * .8, .72 + .36 * (p[1] - cc[1] + .3) / hc, .5, m.q(3, 2)) if not m.lod or i % 6 else None
    nb = m.q(20, 11)
    for i in range(nb):  # panza oscura
        a = i * GA * 1.7; rad = Rc * .8 * math.sqrt((i + 1) / nb); p = cc + A(math.sin(a) * rad, m.q(-.1, -.3), math.cos(a) * rad); cluster(m, p, A(math.sin(a) * .8, m.q(-.12, -.3), math.cos(a) * .8), m.q(1.35, 1.75), PX['pine'], -UP * .4 + A(math.sin(a), 0, math.cos(a)), m.q(.45, .36), .4, 2)
    for i in range(m.q(5, 6)):  # maleza al pie: asienta el arbol en la ladera
        a = i * 1.257 + r.uniform(-.3, .3); R_ = m.q(.55, .75); p = A(math.sin(a) * R_, m.q(-.35, -.45), math.cos(a) * R_); h = m.q(.75, 1.0) * r.uniform(.8, 1.2); m.card(p, nrm(UP + A(math.sin(a), 0, math.cos(a)) * .35), A(math.cos(a), 0, -math.sin(a)), h, h * 1.7, PX['bush'], n=nrm(A(math.sin(a), .8, math.cos(a))), wind=(0, .2), col=(m.q(.62, .42),) * 3)
def pine_a(m): pine(m, 11)
def pine_b(m): pine(m, 23, 4.6, (-1.0, .5), 3.0, 1.2)
def cypress(m):
    r = m.rng; H = 7.5; prof = lambda t: .82 * math.sin(math.pi * min(1, .1 + t * .92) ** .8) ** .8 * (1 - .15 * t); m.rod((0, -.3, 0), (0, 1, 0), .14, 6, 'bark')
    t = np.linspace(0, 1, 8); m.lathe([(max(.01, prof(x) * .72), .35 + x * (H - .8)) for x in t], m.q(8, 6), 'matte', col=hexc('#0f1a0b'), wind=.1, sharp=3)
    n = m.q(95, 36)
    for i in range(n): u = (i + .3) / n; a = i * GA; R_ = prof(u) * .78; p = A(math.sin(a) * R_, .2 + u * (H - 1.2), math.cos(a) * R_); o = A(math.sin(a), 0, math.cos(a)); m.card(p - o * .08, nrm(UP + o * .16), A(math.cos(a), 0, -math.sin(a)), m.q(1.3, 1.9), m.q(.72, 1.05), PX['cypress'], n=o + UP * .35, wind=(.1 + .3 * u, .25 + .5 * u), col=(min(1, r.uniform(.6, 1.15)),) * 3)
def shrub(m, cell, H, W, n0, n1, spread=.95, k=1., wind=.5):
    r = m.rng; n = m.q(n0, n1); cc = A(0, H * .25, 0)
    for i in range(n):
        a = i * GA; t = math.sqrt((i + .3) / n); tilt = spread * t; o = A(math.sin(a) * math.sin(tilt), math.cos(tilt), math.cos(a) * math.sin(tilt)); b = A(math.sin(a), 0, math.cos(a)) * W * .22 * t; s = nrm(np.cross(o, nrm(A(math.sin(a + r.uniform(.4, 1.6)), .2, math.cos(a + 1)))))
        kk = min(1, k * r.uniform(.86, 1.14)); sz = H * r.uniform(.82, 1.08) * (1 - .18 * t); m.card(b - UP * .08, o, s, sz, sz * r.uniform(.9, 1.15) * W / H, cell, n=lambda P: (P - cc) * A(1, .8, 1) + UP * .35 * H, wind=(0, wind), col=(kk,) * 3, bend=.25 * t, seg=m.q(2, 1))
def oleander(m): shrub(m, PX['oleander'], 2.1, 2.1, 15, 6)
def bouga(m): shrub(m, PX['bouga'], 1.9, 2.3, 15, 6, 1.1)
def bush(m): shrub(m, PX['bush'], 1.25, 1.7, 13, 5, 1.1)
def bouga_shape(path, spread, n0, seed):
    """Trepadora pegada a un muro (z = 0): tallo lenoso a lo largo de `path` y matas que cuelgan de el, densas arriba y ralas abajo."""
    def f(m):
        r = m.rng = np.random.default_rng(seed); pts = np.array([(x, y, .07) for x, y in path], float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); at = lambda t: np.array([np.interp(t * L[-1], L, pts[:, k]) for k in range(3)])
        T = np.linspace(0, 1, m.q(14, 6)); C = np.array([at(t) + A(.05 * math.sin(t * 17), 0, .02 * math.sin(t * 23)) for t in T]); m.tube(C, np.interp(T, [0, 1], [.055, .016]), m.q(6, 4), 'bark', caps=False, col=(.7, .62, .55))
        for s in (-1, 1): m.tube(C + A(.07 * s, 0, .015) * np.sin(T * 9 + s)[:, None], np.interp(T, [0, 1], [.03, .01]), 4, 'bark', caps=False, col=(.6, .54, .48)) if not m.lod else None
        n = m.q(n0, n0 // 2)
        for i in range(n):
            t = .22 + .78 * ((i + r.random()) / n) ** .8; w = np.interp(t, [.2, .55, 1], spread); p = at(t) + A(r.uniform(-w, w), r.uniform(-w, w) * .6 - .25, r.uniform(0, .16)); k = r.uniform(.72, 1.08) * (.78 + .22 * t); up = nrm(A(r.uniform(-.8, .8), 1 if r.random() < .7 else -.7, .3)); sz = r.uniform(.62, 1.0) * m.q(1, 1.3)
            flor = r.random() < .72; m.card(p, up, nrm(A(1, r.uniform(-.3, .3), r.uniform(-.35, .35))), sz, sz * 1.15, PX['bouga' if flor else 'bush'], n=nrm(A(r.uniform(-.4, .4), .45, 1)), wind=(.05, .3), col=(k, k * m.q(1, .66), k) if flor else (k, k, k), bend=r.uniform(.1, .5), seg=m.q(2, 1))
    return f
bouga_wall = bouga_shape([(0, -.1), (.12, 1.2), (-.05, 2.3), (.1, 2.9), (.9, 3.15), (1.8, 3.0)], (.12, .34, .42), 38, 41)     # sube y se tiende a la derecha
bouga_wall2 = bouga_shape([(0, -.1), (-.1, 1.4), (.08, 2.5), (-.5, 3.0), (-1.7, 3.25), (-2.9, 2.95)], (.10, .30, .38), 44, 42)  # dintel largo a la izquierda
bouga_wall3 = bouga_shape([(0, -.1), (.1, 1.6), (0, 2.8), (.06, 4.2), (-.1, 5.0)], (.16, .42, .30), 40, 43)                      # columna alta
def grass(cell, H, n0): return lambda m: shrub(m, PX[cell], H, H * 1.05, n0, 3, .5, 1, .9)
def agave(m):
    n = m.q(30, 16)
    for i in range(n):
        t = (i + .5) / n; a = i * GA; el = 1.45 - 1.25 * t; L = m.rng.uniform(.95, 1.25) * (.75 + .35 * math.sin(math.pi * t)); k = m.q(5, 3); P, T = spine((math.sin(a) * .06, .05, math.cos(a) * .06), a, el, L, -.35 if i % 4 else .5, k - 1); s = A(math.cos(a), 0, -math.sin(a)); rows, uvs = [], []
        for j in range(k): u = j / (k - 1); w = .11 * math.sin(math.pi * min(1, .22 + u * .80)) ** .8; upv = nrm(np.cross(T[j], s)); upv = upv if upv @ UP > -.3 else -upv; rows.append([P[j] - s * w + upv * w * .55, P[j], P[j] + s * w + upv * w * .55]); uvs.append(puv(PX['agave'], [u * .99] * 3, [.02, .5, .98]))
        m.grid(np.array(rows), 0, mat='F', uv=np.array(uvs), wind=0, ao=False, col=(m.rng.uniform(.65, 1) * (1 - .25 * t),) * 3, flip=bool(np.cross(s, T[0]) @ UP < 0))
def agave_flor(m):
    agave(m); H = 5.2; m.tube(curve((0, 0, 0), (.25, H, .1), (.06, 0, 0), 6), np.linspace(.07, .03, 6), 6, 'plastic', caps=False, col=hexc('#6f7a45'), wind=np.linspace(0, .5, 6))
    for i in range(m.q(16, 9)):
        t = i / m.q(16, 9); y = H * (.55 + .43 * t); a = i * GA; l = .85 * (1 - t * .6); e = A(math.sin(a) * l + .2, y + .25, math.cos(a) * l + .08); m.rod((.2 * y / H, y, .08), e, .018, 4, 'plastic', caps=False, col=hexc('#6f7a45'), wind=.45); [m.ball(e + UP * .06 + A(*(m.rng.normal(0, .1, 3) * A(1, .3, 1))), .13, m.q(6, 5), 3, 'matte', (1, .6, 1), col=shade(hexc('#c9b23c'), m.rng.uniform(.7, 1.1)), wind=.5) for _ in range(m.q(4, 1))]
def opuntia(m):
    r = m.rng; todo = [(A(0, 0, 0), UP, 0)]
    for i in range(5): a = i * 1.26; todo.append((A(math.sin(a) * .35, -.05, math.cos(a) * .35), nrm(A(math.sin(a) * .5, 1, math.cos(a) * .5)), 0))
    c = 0
    while todo and c < m.q(26, 18):
        b, d, g = todo.pop(0); c += 1; h = r.uniform(.36, .5); w = h * .72; f = nrm(np.cross(d, r.normal(0, 1, 3))); s = nrm(np.cross(f, d)); f = np.cross(s, d); th = np.linspace(0, 2 * np.pi, m.q(11, 7)); rows, uvs = [], []
        prof = [(0, .055), (.55, .05), (1, .0)]
        for sg in (1, -1):
            rows = [[b + d * h / 2 + (s * math.sin(t) * w / 2 * R_ * (1 - .12 * math.cos(t)) - d * math.cos(t) * h / 2 * R_) + f * sg * zz for t in th] for R_, zz in prof]; uv = [[puv(PX['pad'], .5 + .48 * math.sin(t) * R_, .5 - .48 * math.cos(t) * R_) for t in th] for R_, zz in prof]
            ns = [[nrm(f * sg * (1.05 - R_) + (s * math.sin(t) - d * math.cos(t)) * R_ * .9) for t in th] for R_, zz in prof]; k = r.uniform(.75, 1.0); m.grid(np.array(rows), 0, mat='F', uv=np.array(uv).reshape(3, len(th), 2), N=np.array(ns), col=(k, k, k * .95), flip=sg < 0, ao=False)
        e = b + d * h * .93
        if g < 3:
            for k in range(2 if g < 2 else 1): todo.append((b + d * h * .8 + s * w * .34 * (1 if k else -1), nrm(d + s * (.6 if k else -.6) + r.normal(0, .2, 3) + UP * .2), g + 1))
        if g > 1 and not m.lod:
            for k in range(3): m.ball(e + s * (k - 1) * .09, .04, 5, 4, 'plastic', (1, 1.5, 1), col=hexc('#b8352c'))
def rock(m, seed, sq):
    from mathutils import noise
    n = m.q(14, 7); a = np.linspace(-np.pi / 2, np.pi / 2, n + 1); th = np.linspace(0, 2 * np.pi, n * 2 + 1); P = np.zeros((n + 1, n * 2 + 1, 3))
    for i in range(n + 1):
        for j in range(n * 2 + 1):
            t = th[j] if j < n * 2 else 0; d = A(math.cos(a[i]) * math.sin(t), math.sin(a[i]), math.cos(a[i]) * math.cos(t)); v = Vector(d * 1.1 + seed * 3.7); r_ = 1 + .38 * noise.noise(v) + .2 * noise.noise(v * 2.3) + (.08 * noise.noise(v * 5) if n > 8 else 0)
            c = noise.cell(v * 1.7); P[i, j] = d * (r_ + .08 * c) * A(*sq)
    P[..., 1] += sq[1] * .45; m.grid(P, 'rock', closeu=True, flip=False)
MODELS = dict(palm_a=(palm_a, 2), palm_b=(palm_b, 2), palm_c=(palm_c, 2), palm_d=(palm_d, 2), palm_stump=(palm_stump, 1), pine_a=(pine_a, 2), pine_b=(pine_b, 2), cypress=(cypress, 2), oleander=(oleander, 2), bouga=(bouga, 2), bush=(bush, 2), bouga_wall=(bouga_wall, 2), bouga_wall2=(bouga_wall2, 2), bouga_wall3=(bouga_wall3, 2), pine_stump=(pine_stump, 1), palm_e=(palm_e, 2),
    grass_dune=(grass('dune', .95, 7), 2), grass_dry=(grass('drygrass', .7, 7), 2), geranium=(lambda m: shrub(m, PX['geranium'], .55, .6, 8, 3, 1.1), 2), agave=(agave, 2), agave_flor=(agave_flor, 2), opuntia=(opuntia, 2),
    rock_a=(lambda m: rock(m, 1, (1.2, .8, .95)), 2), rock_b=(lambda m: rock(m, 2, (.9, 1.15, 1.0)), 2), rock_c=(lambda m: rock(m, 5, (1.9, .7, 1.2)), 2))
AO = {}
