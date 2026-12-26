"""Hitos de la montana de Montserrat: Santa Cecilia, Santa Cova, Aeri, cremallera, funicular de Sant Joan, Creu de Sant Miquel y ermitas.
Todo sale de medidas tomadas a ojo sobre fotos. Frente = +Z. Los edificios tienen y = 0 en su solar; la cabina y las torres del Aeri,
en el cable; la via, en la plataforma. El funicular se modela en llano: al colocarlo se inclina con la matriz (montserrat_fites.js)."""
from props_lib import *
from props_sitges_esglesia import quads, muro, vano, corre, malla, tono, piedra, ruido, relleno, tira, arco, desgast, acaba, fina, caixa, OBRA, NEGRE
TAU = 2 * np.pi
HX = lambda c: A(*hexc(c))
PEDRA, ROSA, LLOSA, TEULA = HX('#c9b69c'), HX('#c6a48c'), HX('#a79d8c'), A(.95, .80, .72)     # Santa Cecilia: iglesia, casa, losas
COVA, RIPI, PORTIC = HX('#dcb3a3'), A(.93, .90, .85), HX('#d8c7a4')                             # Santa Cova: revoco, mamposteria, galeria
AERI, VERMELL, GROC = HX('#c39783'), HX('#b9454b'), HX('#f2cf10')
CREMA, VERD, VERDF = HX('#e0bd9d'), HX('#2c8a35'), HX('#1f6b43')                                # funicular, tren, vagon
FORMIGO, FERRO, VIDRE, PORTA = A(1.12, 1.08, 1.0), HX('#22262a'), HX('#27323a'), HX('#5a3a24')

# ---------------------------------------------------------------- piezas
def finestra(m, x, w, a, b, prof=.22, vid=VIDRE, lay='stucco', col=CREMA, creu=True):
    """Hueco recto ya abierto en el muro (w = semiancho): derrame, cristal y cruceta. De lejos, un cristal pegado."""
    if m.lod: fina(quads)(m, [((x - w, a, .05), (x + w, a, .05), (x + w, b, .05), (x - w, b, .05))], 'gloss', vid * .8); return
    q = [(x - w, a), (x + w, a), (x + w, b), (x - w, b)]
    quads(m, [((*q[i], 0), (*q[(i + 1) % 4], 0), (*q[(i + 1) % 4], -prof), (*q[i], -prof)) for i in range(4)], lay, col)
    quads(m, [tuple((*p, -prof) for p in q)], 'gloss', vid)
    if creu: m.box((x, (a + b) / 2, -prof + .02), (.07, b - a, .05), 'matte', ch=0, faces='xXZ', col=PORTA); m.box((x, a + (b - a) * .62, -prof + .02), (2 * w, .07, .05), 'matte', ch=0, faces='yYZ', col=PORTA)
def cara(m, x0, x1, y0, y1, lay, col, arcs=(), rets=(), paso=2.6, prof=.28, marc=0., mcol=None, vid=VIDRE, alf=True, creu=True, n=6):
    """Pano en z = 0 con huecos de medio punto (x, semiancho, alfeizar, arranque) y rectos (x, semiancho, abajo, arriba)."""
    c0 = col if not callable(col) else col(np.array([[(x0 + x1) / 2, (y0 + y1) / 2, 0]]))[0]
    H = [(x - w - .22, x + w + .22, max(y0, a - .2), min(y1, s + w + .22)) for x, w, a, s in arcs]
    muro(m, x0, x1, y0, y1, m.q(paso, 99), lay, col, [] if m.lod else H + [(x - w, x + w, a, b) for x, w, a, b in rets])
    for (x, w, a, s), h in zip(arcs, H): vano(m, x, w, a, s, None if m.lod else h, prof, marc, .05, lay, col, 'stucco', c0 if mcol is None else mcol, 'gloss', vid, m.q(n, 3), alf)
    for x, w, a, b in rets: finestra(m, x, w, a, b, prof * .8, vid, 'stucco', c0 * .95, creu)
def cos(m, Q, y0, y1, lay, col, cares='FRBL', **k):
    """Cuerpo de cuatro muros Q = (x0, x1, z0, z1), z1 delante. k[F|R|B|L] = argumentos de cada cara (x local de izquierda a derecha)."""
    x0, x1, z0, z1 = Q; com = {a: b for a, b in k.items() if len(a) > 1}
    for f, x, z, ry, L in (('F', x0, z1, 0, x1 - x0), ('R', x1, z1, 90, z1 - z0), ('B', x1, z0, 180, x1 - x0), ('L', x0, z0, -90, z1 - z0)):
        if f in cares:
            with m.at(x, 0, z, ry=math.radians(ry)): cara(m, 0, L, y0, y1, lay, col, **{**com, **k.get(f, {})})
def vessant(m, a, b, c, d, lay='teja', col=TEULA, paso=2.2):
    """Faldon: a-b alero (izquierda a derecha visto desde fuera), c-d cumbrera (c sobre b)."""
    a, b, c, d = A(a, b, c, d); e = nrm(b - a); n = nrm(np.cross(b - a, (c + d) / 2 - (a + b) / 2)); s = np.cross(n, e); L = np.linalg.norm(b - a); h = max((c - a) @ s, (d - a) @ s); T = TILE[lay]
    nc, nr = m.q(max(1, round(L / paso)), 1), m.q(max(1, round(h / paso)), 1); t, r = np.meshgrid(np.linspace(0, 1, nc + 1), np.linspace(0, 1, nr + 1)); t, r = t[..., None], r[..., None]
    P = (a + (b - a) * t) * (1 - r) + (d + (c - d) * t) * r; v = 1 + .11 * ruido(P @ m.R.T + m.t, 1.9, 8)[..., None]
    m.grid(P, lay, N=np.broadcast_to(n, P.shape), uv=np.stack([(P - a) @ e, (P - a) @ s], -1) / T, col=np.clip(A(*col) * v * (.88 + .12 * np.minimum(1, r * 3)), 0, 1))
def coberta(m, B, y, h, ov=.5, lay='teja', col=TEULA, car=None, r=.12, canto=PORTA * .8):
    """Tejado a cuatro aguas sobre B = (x0, x1, z0, z1) con el alero en y; car = color de los caballetes."""
    x0, x1, z0, z1 = B[0] - ov, B[1] + ov, B[2] - ov, B[3] + ov; k = min(x1 - x0, z1 - z0) / 2; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; e = y + .14
    p, q = ((x0 + k, y + h, cz), (x1 - k, y + h, cz)) if x1 - x0 >= z1 - z0 else ((cx, y + h, z1 - k), (cx, y + h, z0 + k)); lx = x1 - x0 >= z1 - z0
    a, b, c, d = (x0, e, z1), (x1, e, z1), (x1, e, z0), (x0, e, z0)
    vessant(m, a, b, q if lx else p, p, lay, col); vessant(m, b, c, q, q if lx else p, lay, col); vessant(m, c, d, p if lx else q, q, lay, col); vessant(m, d, a, p, p if lx else q, lay, col)
    m.box((cx, y + .07, cz), (x1 - x0, .15, z1 - z0), 'matte', ch=0, faces='xXyzZ' if not m.lod else 'xXzZ', col=canto)
    if car is not None and not m.lod: [m.tube([A(*u) + A(0, .02, 0), A(*v) + A(0, .02, 0)], r, 5, 'terracotta' if lay == 'teja' else lay, caps=False, col=car) for u, v in ((a, p), (b, q if lx else p), (c, q), (d, p if lx else q), (p, q)) if np.linalg.norm(A(*u) - A(*v)) > .1]
@fina
def ripi(m, x0, x1, y0, y1, col=RIPI, z=.05, amp=1.2, paso=.9):
    """Mamposteria que asoma bajo el revoco, con el borde de arriba roto."""
    X = np.linspace(x0, x1, max(1, round((x1 - x0) / m.q(paso, 3.5))) + 1); Y = y1 + m.rng.uniform(-amp, amp * .5, len(X)); quads(m, [((a, y0, z), (b, y0, z), (b, d, z), (a, c, z)) for a, b, c, d in zip(X, X[1:], Y, Y[1:])], 'masonry', piedra(col, .12))
GL = dict(A=[(0, 0, .3, 1), (.3, 1, .6, 0), (.12, .34, .48, .34)], E=[(.07, 0, .07, 1), (0, .07, .55, .07), (0, .93, .55, .93), (0, .5, .45, .5)], F=[(.07, 0, .07, 1), (0, .93, .55, .93), (0, .5, .45, .5)], R=[(.07, 0, .07, 1), (0, .93, .45, .93), (.48, .93, .48, .48), (0, .48, .5, .48), (.25, .48, .55, 0)],
    I=[(.07, 0, .07, 1)], C=[(.07, 0, .07, 1), (0, .07, .55, .07), (0, .93, .55, .93)], M=[(.07, 0, .07, 1), (.07, 1, .38, .3), (.38, .3, .69, 1), (.69, 0, .69, 1)], L=[(.07, 0, .07, 1), (0, .07, .5, .07)], U=[(.07, 0, .07, 1), (.5, 0, .5, 1), (0, .07, .56, .07)], N=[(.07, 0, .07, 1), (.07, 1, .5, 0), (.5, 0, .5, 1)])
ANC = dict(I=.14, M=.76, L=.5)
@fina
def lletres(m, txt, xc, y, z, h, col=FERRO, sep=.2):
    """Rotulo de trazos rectos centrado en xc; solo en el modelo cercano."""
    if m.lod: return
    w = [ANC.get(c, .57) for c in txt]; x = -(sum(w) + sep * (len(txt) - 1)) / 2; Q = []
    for c, a in zip(txt, w):
        for x0, y0, x1, y1 in GL[c]: d = A(x1 - x0, y1 - y0); d /= np.linalg.norm(d); p = A(d[1], -d[0]) * .07; Q.append([(xc + (x + u) * h, y + v * h, z) for u, v in ((x0 - p[0], y0 - p[1]), (x0 + p[0], y0 + p[1]), (x1 + p[0], y1 + p[1]), (x1 - p[0], y1 - p[1]))])
        x += a + sep
    Q = np.array(Q); n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])[:, 2]; Q[n < 0] = Q[n < 0][:, ::-1]; quads(m, Q, 'matte', col)
def fosc(m, x0, x1, y0, y1, z): quads(m, [((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))], 'matte', HX('#050505'), suau=(0, -1, 0))  # normal hacia abajo: el sol no enciende el hueco
def barana(m, P, h=1.05, gap=.5, col=FERRO, r=.02, y=0.):
    """Barandilla de hierro por una poligonal [(x, z)...]."""
    P = [A(x, y, z) for x, z in P]
    for a, b in zip(P, P[1:]):
        m.tube([a + A(0, h, 0), b + A(0, h, 0)], r * 1.6, m.q(4, 3), 'paintmetal', caps=False, col=col)
        if not m.lod: m.tube([a + A(0, .12, 0), b + A(0, .12, 0)], r, 3, 'paintmetal', caps=False, col=col)
        k = max(1, round(np.linalg.norm(b - a) / m.q(gap, 2.5)))
        for i in range(k + 1): p = a + (b - a) * i / k; m.tube([p, p + A(0, h, 0)], r, 3, 'paintmetal', caps=False, col=col)

# ---------------------------------------------------------------- Santa Cecilia
def corba(m, Q, cx, R, col, llis=True, lay='sillar'):
    """Quads en (arco, y, resalte) enrollados en el cilindro de radio R centrado en (cx, 0)."""
    Q = np.asarray(Q, float).reshape(-1, 4, 3); a = Q[..., 0] / R; r = R + Q[..., 2]; P = np.stack([cx + r * np.sin(a), Q[..., 1], r * np.cos(a)], -1)
    n = nrm(np.cross(P[:, 2] - P[:, 0], P[:, 3] - P[:, 1]))[:, None].repeat(4, 1); N = np.stack([np.sin(a), 0 * a, np.cos(a)], -1) if llis else n
    o = np.arange(len(Q))[:, None] * 4; W = P.reshape(-1, 3); uv = np.stack([Q[..., 1] / 1.2, Q[..., 0] / 2.3 + cx], -1).reshape(-1, 2)
    m.raw('U', W, N.reshape(-1, 3), uv, np.concatenate([o + [0, 1, 2], o + [0, 2, 3]], 1), lay, col=np.clip(col(W @ m.R.T + m.t) * OBRA, 0, 1))
def absis(m, cx, R, H, nb, fin, col):
    """Abside romanico: lesenas y arcuaciones ciegas bajo el alero, ventana de medio punto en los tramos `fin`, cubierta conica de losa."""
    bw = math.pi * R / nb; yb = .55
    for i in range(nb):
        u = -math.pi * R / 2 + bw * (i + .5)
        if m.lod: corba(m, [((u - bw / 2, -1, .1), (u + bw / 2, -1, .1), (u + bw / 2, H, .1), (u - bw / 2, H, .1))], cx, R, col); fina(corba)(m, [((u - bw * .3, yb + .2, .13), (u + bw * .3, yb + .2, .13), (u + bw * .3, H - .5, .13), (u - bw * .3, H - .5, .13))], cx, R, lambda P: col(P) * .86); continue
        w = bw / 2 - .17; ys = H - .28 - w; mas = [math.atan2(H - ys, bw / 2), math.atan2(H - ys, -bw / 2)]; h, t = arco(0, w, yb, ys, 6, mas)
        V = [(-bw / 2, yb)] + [(math.cos(a) * r, ys + math.sin(a) * r) for a in t for r in [min(bw / 2 / max(abs(math.cos(a)), 1e-9), (H - ys) / max(math.sin(a), 1e-9))]] + [(bw / 2, yb)]
        S = A(u, 0, 0); corba(m, np.array(tira(h, np.array(V), .13, .13)) + S, cx, R, col); corba(m, np.array([((*h[j + 1], .13), (*h[j], .13), (*h[j], 0), (*h[j + 1], 0)) for j in range(len(h) - 1)]) + S, cx, R, lambda P: col(P) * .8, False)
        n = len(h) - 1; corba(m, np.array([((*h[j], 0), (*h[n - j], 0), (*h[n - j - 1], 0), (*h[j + 1], 0)) for j in range((n + 1) // 2)]) + S, cx, R, lambda P: col(P) * .93)
    for i in fin:
        u = -math.pi * R / 2 + bw * (i + .5); y = H * .44
        for w, z, lay, c in ((.36, .05, 'sillar', lambda P: col(P) * 1.08), (.17, .08, 'gloss', lambda P: np.full((len(P), 3), .02))): g, _ = arco(0, w, y - (.12 if w > .3 else 0), y + .95, m.q(6, 3)); n = len(g) - 1; fina(corba)(m, np.array([((*g[j], z), (*g[n - j], z), (*g[n - j - 1], z), (*g[j + 1], z)) for j in range((n + 1) // 2)]) + A(u, 0, 0), cx, R, c, lay=lay)
    k = dict(a0=-math.pi / 2, a1=math.pi / 2); s = m.q(nb * 2, nb)
    with m.at(cx, 0, 0):
        if not m.lod: m.lathe([(R + .2, -1), (R + .2, yb - .05), (R + .1, yb + .03)], s, 'masonry', col=PEDRA * 1.1, **k)
        n = m.q(4, 1); r, y = R + .38, H; hh = R * .42; p = [(R + .1, y), (r, y + .03)]
        for i in range(n): p += [(r, y + .13), (r - (R + .3) / n + .06, y + hh / n + .06)]; r -= (R + .3) / n; y += hh / n
        m.lathe(p, s, 'rock', sharp=.35, col=LLOSA, **k)
def cecilia(m):
    L = m.lod; col = tono(PEDRA, .10, 6.5, .22, 1.6, .16); XA, YA, YR, Z = 6.5, 5.7, 8.6, -20
    absis(m, -.2, 3.35, 6.35, 7, (2, 4), col); absis(m, -5.0, 2.0, 4.7, 5, (2,), col); absis(m, 4.55, 1.75, 5.0, 4, (2,), col)
    sostre = lambda x: YR - (YR - YA) * abs(x) / XA
    for z, ry in ((0, 0), (Z, math.pi)):  # pinones
        with m.at(0, 0, z, ry=ry):
            X = np.linspace(-XA, XA, m.q(11, 3)); quads(m, [((a, y0, 0), (b, y0, 0), (b, min(y1, sostre(b)) if y1 < 9 else sostre(b), 0), (a, min(y1, sostre(a)) if y1 < 9 else sostre(a), 0)) for a, b in zip(X, X[1:]) for y0, y1 in ((-1, 2.6), (2.6, 5.6), (5.6, 9))], 'obra', col)
            if ry: vano(m, .4, 1.0, 0, 2.1, None, .1, .28, .06, 'stucco', PEDRA, 'stucco', PEDRA * 1.06, 'planks', PORTA * 1.4, m.q(8, 3), False); vano(m, .2, .24, 4.6, 5.6, None, .1, .2, .05, 'stucco', PEDRA, 'stucco', PEDRA * 1.06, n=m.q(6, 3), alf=False)
    for s in (-1, 1):
        with m.at(s * XA, 0, 0 if s > 0 else Z, ry=s * math.pi / 2): muro(m, 0, -Z, -1, YA, m.q(2.6, 7), 'obra', col); [vano(m, x, .2, 2.7, 3.6, None, .1, .18, .05, 'stucco', PEDRA, 'stucco', PEDRA * 1.05, n=m.q(5, 3), alf=False) for x in (6, 13)]
        nc, nz = m.q(6, 2), m.q(7, 2); zs = np.linspace(Z - .35, .3, nz + 1); xe, ye = XA + .4, sostre(XA + .4) + .02  # losas a hiladas, cada una monta sobre la de abajo
        for i in range(nc):
            t0, t1 = i / nc, (i + 1) / nc; x0, x1 = xe * (1 - t0), xe * (1 - t1); y0, y1 = ye + (YR + .1 - ye) * t0 + .15, ye + (YR + .1 - ye) * t1 + .04
            for a, b in zip(zs, zs[1:]):
                d = m.rng.uniform(-.03, .05) * (not L); c = LLOSA * m.rng.uniform(.82, 1.12); q = [[(s * x0, y0 + d, b), (s * x0, y0 + d, a), (s * x1, y1, a), (s * x1, y1, b)], [(s * x0, y0 - .17, b), (s * x0, y0 - .17, a), (s * x0, y0 + d, a), (s * x0, y0 + d, b)]]
                quads(m, q if s > 0 else [p[::-1] for p in q], 'rock', c)
        q = [(s * xe, ye + .02, .3), (s * xe, ye + .02, Z - .35), (0, YR + .02, Z - .35), (0, YR + .02, .3)]; quads(m, [q if s > 0 else q[::-1]], 'rock', LLOSA * .6)  # cama: por las juntas de las losas no se ve el cielo
        for z, f in ((.3, 1), (Z - .35, -1)): q = ((0, YR - .1, z), (s * xe, ye - .1, z), (s * xe, ye + .15, z), (0, YR + .25, z)); quads(m, [q if s * f < 0 else q[::-1]], 'rock', LLOSA * .8)
    for i in range(m.q(15, 0)): z = -.3 - i * 1.32; m.box((m.rng.uniform(-.04, .04), YR + .2 + m.rng.uniform(-.03, .03), z), (.56, .22, 1.36), 'rock', ch=0, faces='xXzZY', col=LLOSA * m.rng.uniform(.85, 1.1))
    # espadana
    x0, x1, e = 3.55, 6.75, .95; cb = tono(PEDRA * 1.03, .09, 12, .15, 1, 0)
    for z, ry in ((-.35, 0), (-.35 - e, math.pi)):
        s = -1 if ry else 1; xc = (x0 + x1) / 2; pr = e if not ry else 0
        with m.at(xc, 0, z, ry=ry):
            w = (x1 - x0) / 2; muro(m, -w, w, 4.2, 6.7, 3, 'obra', cb); vano(m, 0, .48, 7.0, 8.7, (-w, w, 6.7, 9.5), pr, 0, 0, 'obra0', cb, fondo='gloss' if L else None, n=m.q(8, 3), alf=False)
            for q in (-1, 1): vano(m, q * .66, .34, 10., 10.95, (min(0, q * w), max(0, q * w), 9.5, 11.6), pr, 0, 0, 'obra0', cb, fondo='gloss' if L else None, n=m.q(8, 3), alf=False)
            quads(m, [((-w, 11.6, 0), (w, 11.6, 0), (0, 12.25, 0), (0, 12.25, 0))], 'obra0', cb)
    for x, s in ((x0, -1), (x1, 1)): q = [(x, 4.2, -.35), (x, 4.2, -.35 - e), (x, 11.6, -.35 - e), (x, 11.6, -.35)]; quads(m, [q if s > 0 else q[::-1]], 'obra0', cb); c = (x0 + x1) / 2; a = [(x + s * .18, 11.58, -.18), (x + s * .18, 11.58, -.52 - e), (c, 12.36, -.52 - e), (c, 12.36, -.18)]; quads(m, [a if s > 0 else a[::-1]], 'teja', TEULA)
    m.box((c, 11.52, -.35 - e / 2), (x1 - x0 + .3, .12, e + .3), 'terracotta', ch=0, faces='xXyzZ')
    # casa adosada
    B = (6.5, 25, -9.4, -1.2); cr = tono(ROSA, .11, 6.9, .25, 1.4, .15); W = dict(arcs=[(9.0, 1.15, 0, 2.0)], rets=[(1.6, .42, 4.2, 5.4), (7.6, .5, 3.9, 5.9), (13.4, .42, 4.2, 5.4), (16.8, .42, 4.2, 5.4), (3.0, .5, .9, 2.3), (15.2, .55, .8, 2.4)], vid=HX('#201d1a'), alf=False)
    cos(m, B, -1, 6.8, 'masonry', cr, 'FRB', F=W, R=dict(rets=[(2.6, .45, 4, 5.3), (5.6, .45, 4, 5.3), (4, .5, 1, 2.4)]), B=dict(rets=[(3, .45, 4, 5.3), (8, .45, 4, 5.3), (13, .45, 4, 5.3)]))
    with m.at(6.5 + 9.0, 0, -1.2): vano(m, 0, 1.15, 0, 2.0, None, .2, .3, .06, 'stucco', ROSA, 'stucco', PEDRA * 1.02, 'planks', PORTA * 1.6, m.q(9, 4), False)
    zc = (B[2] + B[3]) / 2; vessant(m, (6.4, 6.75, -.75), (25.5, 6.75, -.75), (25.5, 9.0, zc), (6.4, 9.0, zc)); vessant(m, (25.5, 6.75, -9.85), (6.4, 6.75, -9.85), (6.4, 9., zc), (25.5, 9., zc))
    quads(m, [((25, 6.7, -1.2), (25, 6.7, -9.4), (25, 8.9, zc), (25, 8.9, zc)), ((6.5, 6.7, -9.4), (6.5, 6.7, -1.2), (6.5, 8.9, zc), (6.5, 8.9, zc))], 'masonry', cr); m.box((15.95, 6.68, -.98), (19.1, .16, .5), 'terracotta', ch=0, faces='xXyZ', col=TEULA)
    if not L: m.tube([(6.4, 9.03, zc), (25.5, 9.03, zc)], .13, 5, 'terracotta', caps=False, col=TEULA); m.box((20.6, 9.2, zc + 1), (.8, 1.5, .8), 'stucco_worn', ch=0, faces='xXzZY', col=ROSA)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- Santa Cova
def cova(m):
    L = m.lod; c1 = tono(COVA, .08, 12, .22, 1.8, .1); c2 = tono(HX('#c9b09c'), .15, 8.2, .3, 1.3, .2); cr = VERDF * .9 + .06; ull = lambda x, y, r: fina(relleno)(m, np.array([(x + r * math.cos(a), y + r * math.sin(a)) for a in np.linspace(math.pi * 1.5, -math.pi * .5, m.q(13, 7))[:-1]]), .06, 'gloss', VIDRE * .7)
    # ala larga
    W = (-20, -3.6, -9.5, 0); cos(m, W, -2, 8.2, 'stucco', c2, 'FLB', F=dict(rets=[(3.4, .5, 4.6, 6.2), (8.6, .55, 4.4, 6.3), (12.4, .5, 4.6, 6.2), (14.6, .4, 4.9, 6), (5.6, .5, .9, 2.4), (11, .9, -.6, 2.0)]), L=dict(rets=[(3, .5, 4.6, 6.2), (6.5, .5, 4.6, 6.2)]), prof=.35)
    ripi(m, -20.05, -3.6, -2, 3.9)
    with m.at(-20, 0, -9.5, ry=-math.pi / 2): ripi(m, 0, 9.5, -2, 4.2)
    coberta(m, W, 8.2, 3.0, .6, car=cr)
    # torre del frente, de piedra, con el pie en talud
    T = (-3.8, 2.8, -6, 4.6); cos(m, T, 2.8, 12.2, 'stucco', c2, 'FL', F=dict(rets=[(3.3, .55, 6.3, 8.4)])); cos(m, T, 2.8, 12.2, 'stucco', c1, 'R', R=dict(arcs=[(4.4, .95, 2.9, 4.1)], rets=[(4.4, .4, 8.2, 9.6)], alf=False))
    b = .9; P = lambda k, y: [(T[0] - k, y, T[3] + k), (T[1] + k * .5, y, T[3] + k), (T[1] + k * .5, y, T[2]), (T[0] - k, y, T[2])]; q0, q1 = P(b, -3), P(0, 2.8); quads(m, [(q0[i], q0[i + 1], q1[i + 1], q1[i]) for i in (0, 1)] + [(q0[3], q0[0], q1[0], q1[3])], 'masonry', piedra(RIPI, .14))
    with m.at(0, 0, T[3]):
        ripi(m, T[0], T[1], 2.7, 6.2, amp=1.6); ull(-.5, 10.6, .62)
        if not L: m.box((-.5, 6.2, .35), (1.7, .12, .7), 'concrete', ch=0, col=FORMIGO); barana(m, [(-1.3, .0), (-1.3, .66), (.3, .66), (.3, 0)], .9, .28, y=6.26)
    coberta(m, T, 12.2, 2.3, .55, car=cr)
    # brazo derecho, cimborrio y linterna
    D = (2.8, 8.2, -9.5, -2.6); cos(m, D, -1.5, 11.4, 'stucco', c1, 'FR', F=dict(rets=[(2.6, .45, 6, 7.7)])); coberta(m, D, 11.4, 1.9, .5, car=cr)
    with m.at(0, 0, -2.6): ull(5.5, 9.8, .55)
    C = (-2.6, 4, -11.5, -4.9); cos(m, C, 8, 15.4, 'stucco', c1, 'FRBL'); coberta(m, C, 15.4, 2.3, .5, car=cr); cx, cz = .7, -8.2
    with m.at(cx, 17.2, cz):
        m.lathe([(.95, 0), (.95, .75), (1.05, .8), (1.05, .92)], 8, 'stucco', col=PORTIC); m.lathe([(.74, .92), (.74, 2.45)], 8, 'gloss', sharp=.3, col=VIDRE)
        if not L: [m.box((.8 * math.sin(a), 1.68, .8 * math.cos(a)), (.16, 1.55, .16), 'matte', ch=0, faces='xXzZ', col=PORTIC) for a in (np.arange(8) + .0) * TAU / 8]
        m.lathe([(1.02, 2.42), (1.02, 2.56), (.82, 2.95), (.45, 3.3), (.12, 3.5), (.1, 3.8), (0, 3.95)], m.q(10, 6), 'steel', col=A(1.5, 1.52, 1.55))
    if not L: m.tube([(cx, 21, cz), (cx, 22.1, cz)], .035, 4, 'paintmetal', col=FERRO)
    # espadana del fondo y galeria de arcos sobre su terraza
    m.box((-6.6, 11.6, -7.6), (1.9, 2.6, .6), 'stucco_worn', ch=0, faces='xXzZY', col=HX('#cbb9a4')); G = (8.2, 14.4, -8.6, -3.6)
    quads(m, [((8.2, -2, -3.2), (14.8, -2, -3.2), (14.8, 3.1, -3.2), (8.2, 3.1, -3.2)), ((14.8, -2, -3.2), (14.8, -2, -9), (14.8, 3.1, -9), (14.8, 3.1, -3.2)), ((8.2, 3.1, -3.2), (14.8, 3.1, -3.2), (14.8, 3.1, -9), (8.2, 3.1, -9))], 'masonry', piedra(RIPI, .12))
    k = dict(marc=.14, mcol=PORTIC * 1.05, vid=NEGRE, prof=.5, alf=False); cos(m, G, 3.1, 6.5, 'stucco', tono(PORTIC, .06, 6.5, .2, 1), 'FR', F=dict(arcs=[(x, .68, 3.35, 5.1) for x in (1.15, 3.1, 5.05)], **k), R=dict(arcs=[(x, .68, 3.35, 5.1) for x in (1.3, 3.6)], **k))
    corre(m, [(8.2, -3.6), (14.4, -3.6), (14.4, -8.6)], [(0, 6.4), (.22, 6.62), (.22, 6.82), (.02, 6.82), (.02, 7.25), (-.25, 7.25)] if not L else [(0, 6.4), (.2, 6.82), (0, 7.25), (-.25, 7.25)], 'stucco', PORTIC); quads(m, [((8.2, 7.0, -3.6), (14.4, 7.0, -3.6), (14.4, 7.0, -8.6), (8.2, 7.0, -8.6))], 'tilefloor', TEULA)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- Aeri
def aeri(m):
    L = m.lod; col = tono(AERI, .07, 11.2, .2, 1.8, .12); B, H = (-6, 6, -11, 11), 11.2; vd = HX('#2a2a2c'); big = lambda *x: [(a, 1.05, .9, 2.5) for a in x]; peq = lambda *x: [(a, .36, 8.6, 9.5) for a in x]
    cos(m, B, 0, H, 'stucco', col, 'RL', vid=vd, R=dict(arcs=big(2.4, 5.2, 16.2, 19.4) + peq(1.6, 3.2, 4.8, 6.4, 13.9, 15.5, 17.1, 18.7, 20.3)), L=dict(arcs=big(3, 7, 11, 15, 19) + peq(3, 6, 9, 12, 15, 18)))
    cos(m, B, 0, H, 'stucco', col, 'B', vid=vd, B=dict(arcs=big(2.6, 9.4) + [(6, 1.1, 0, 2.6)] + peq(2, 4, 6, 8, 10), alf=False))
    with m.at(0, 0, 11):  # cara del valle: dos bocas para las cabinas
        bo = [(q * 3.3, 2.15, 0, 5.4) for q in (-1, 1)]
        if L: muro(m, -6, 6, 0, H, 99, 'stucco', col); [fina(relleno)(m, arco(x, w, 0, s, 4)[0], .06, 'matte', HX('#0a0908'), suau=(0, -1, 0)) for x, w, _, s in bo]
        else:
            muro(m, -6, 6, 0, H, 2.6, 'stucco', col, [(-6, 6, 0, 7.9), *[(x - .58, x + .58, 8.4, 10.08) for x in (-4.4, -2.2, 0, 2.2, 4.4)]])
            for q, (x, w, _, s) in zip((-1, 1), bo): vano(m, x, w, 0, s, (min(0, q * 6), max(0, q * 6), 0, 7.9), .9, 0, 0, 'stucco', col, fondo=None, n=12, alf=False)
            for x in (-4.4, -2.2, 0, 2.2, 4.4): vano(m, x, .36, 8.6, 9.5, (x - .58, x + .58, 8.4, 10.08), .28, 0, 0, 'stucco', col, fcol=vd, n=6)
            m.box((0, 3.4, -3.4), (.5, 6.8, 5), 'concrete', ch=0, faces='xX', col=FORMIGO * .6); fosc(m, -6, 6, 0, 7.8, -4.6); quads(m, [((-6, .05, 0), (6, .05, 0), (6, .05, -4.6), (-6, .05, -4.6))], 'concrete', FORMIGO * .55)
            dins = lambda P: np.outer(np.clip(.62 + P[:, 2] / 9, .1, 1), AERI * .8)  # por dentro: costados y techo de los muelles, mas oscuros hacia el fondo
            quads(m, [((-5.72, 0, 0), (-5.72, 0, -4.6), (-5.72, 7.8, -4.6), (-5.72, 7.8, 0)), ((5.72, 0, -4.6), (5.72, 0, 0), (5.72, 7.8, 0), (5.72, 7.8, -4.6))], 'stucco', dins); quads(m, [((-6, 7.75, -4.6), (6, 7.75, -4.6), (6, 7.75, 0), (-6, 7.75, 0))], 'concrete', FORMIGO * .22)
        caixa(m, (0, 7.95, .08), (9.6, .95, .16), 'paintmetal', ch=0, faces='xXyYZ', col=GROC); lletres(m, 'AERI', 0, 7.68, .18, .56, HX('#3a3528'), .5)
    corre(m, [(-6, 11), (6, 11), (6, -11), (-6, -11)], [(0, H - .3), (.3, H - .08), (.3, H + .1)], 'stucco', AERI * .8, cierra=True)
    coberta(m, B, H, 3.3, .35, 'corrugated', VERMELL, HX('#a8503c'), .14, HX('#c9b7a8'))
    # torre a media fachada
    T = (4.2, 8.2, -2.4, 1.6); cos(m, T, 0, 16.6, 'stucco', tono(AERI * 1.02, .07, 16.6, .2, 1.4, .12), 'FRB', vid=vd, **{f: dict(arcs=[(x, .27, 14.7, 15.7) for x in (1.05, 2, 2.95)], rets=[(2, .28, 11.2, 12.4)] if f != 'B' else [], creu=False) for f in 'FRB'}); cos(m, (4.2, 8.2, -2.4, 1.6), 11, 16.6, 'stucco', AERI, 'L', vid=vd, L=dict(arcs=[(x, .27, 14.7, 15.7) for x in (1.05, 2, 2.95)]))
    m.box((6.2, 16.65, -.4), (4.5, .3, 4.5), 'stucco', ch=.03, col=HX('#cf8468'));
    if not L: m.rod((6.2, 16.8, -.4), (6.2, 21.5, -.4), .05, 4, 'steel', r2=.02)
    # cuerpo bajo de taquillas
    A0 = (6, 9.6, -10.6, -2.6); cos(m, A0, 0, 3.7, 'stucco', col, 'FRB', vid=vd, alf=False, R=dict(arcs=[(1.6, .8, 0, 1.75), (4.0, .75, 1.1, 1.6), (6.4, .75, 1.1, 1.6)])); m.box((7.8, 3.72, -6.6), (3.8, .3, 8.2), 'gravel', ch=0, faces='xXzZY', col=AERI)
    with m.at(9.7, 0, -6.6, ry=math.pi / 2): caixa(m, (0, 3.25, .02), (8, .75, .12), 'paintmetal', ch=0, faces='xXyYZ', col=GROC); lletres(m, 'AERI', 0, 3.02, .1, .46, HX('#3a3528'), .5)
    desgast(m); acaba(m)
def torre(m):
    """Pilona de hormigon con cabeza en T; y = 0 en el apoyo de los cables, que pasan por x = +-3,3 a lo largo de Z."""
    c = tono(A(.98, .92, .82), .1, 0, .2, 4, 0); K = [(-38, 3.0, 2.3), (-22, 3.0, 2.3), (-22, 2.05, 1.45), (-3.2, 1.05, .85), (-1.75, 1.3, .85)]
    for (y0, a0, b0), (y1, a1, b1) in zip(K, K[1:]):
        r = lambda a, b, y: [(-a, y, b), (a, y, b), (a, y, -b), (-a, y, -b)]; n = m.q(max(1, round((y1 - y0) / 6)), 1)
        for i in range(n): t0, t1 = i / n, (i + 1) / n; p, q = r(a0 + (a1 - a0) * t0, b0 + (b1 - b0) * t0, y0 + (y1 - y0) * t0), r(a0 + (a1 - a0) * t1, b0 + (b1 - b0) * t1, y0 + (y1 - y0) * t1); quads(m, [(p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]) for j in range(4)], 'concrete', c)
    F = [(-4.6, -1.0), (-1.3, -1.75), (1.3, -1.75), (4.6, -1.0), (4.6, -.42), (-4.6, -.42)]  # travesano con cartelas
    for z, s in ((.95, 1), (-.95, -1)): q = [(F[0], F[1], (F[1][0], -.42), F[5]), (F[1], F[2], (F[2][0], -.42), (F[1][0], -.42)), (F[2], F[3], F[4], (F[2][0], -.42))]; quads(m, [[(*p, z) for p in (a if s > 0 else a[::-1])] for a in q], 'concrete', c)
    quads(m, [((*b, .95), (*a, .95), (*a, -.95), (*b, -.95)) for a, b in zip(F, F[1:] + F[:1])], 'concrete', c)
    for s in (-1, 1): m.box((s * 3.3, -.24, 0), (.5, .36, 2.6), 'steel', ch=.02, col=FERRO * 6)
    if m.lod: return
    P = [(-1.32, 1.7), (1.32, 1.7), (1.32, -1.7), (-1.32, -1.7), (-1.32, 1.7)]; m.box((0, -4.6, 0), (2.64, .1, 3.4), 'steel', ch=0); barana(m, P, 1., 1.7, HX('#8b9094'), .03, -4.55); [m.rod((s * .25, -21.5, 1.62), (s * .25, -.4, 1.02), .025, 3, 'steel', caps=False) for s in (-1, 1)]
    m.quad((-.25, -21.5, 1.6), (.25, -21.5, 1.6), (.25, -4.5, 1.02), (-.25, -4.5, 1.02), uv=[(0, 0), (.5, 0), (.5, 8), (0, 8)], layer='louver', col=HX('#7c7a74')); desgast(m)
def cabina(m):
    """Cabina octogonal amarilla; y = 0 en el cable."""
    L = m.lod; Y = -7.05; ap = 1.62; r = ap / math.cos(math.pi / 8); a8 = (np.arange(9) - .5) * TAU / 8; ring = lambda k, y: [(k * r * math.sin(a), y, k * r * math.cos(a)) for a in a8]; w = r * math.sin(math.pi / 8)
    def anell(p, q, lay='paintmetal', col=GROC): quads(m, [(p[i], p[i + 1], q[i + 1], q[i]) for i in range(8)], lay, col)
    anell(ring(.5, Y), ring(.86, Y + .2)); anell(ring(.86, Y + .2), ring(1, Y + .52)); quads(m, [(ring(.5, Y)[0], ring(.5, Y)[7 - i], ring(.5, Y)[6 - i], ring(.5, Y)[6 - i]) for i in range(6)], 'paintmetal', GROC * .8)
    y0, y1, yt = Y + .52, Y + 1.62, Y + 2.62
    for i in range(8):
        with m.at(0, 0, 0, ry=i * TAU / 8):
            with m.at(0, 0, ap):
                if L: quads(m, [((-w, y0, 0), (w, y0, 0), (w, yt + .22, 0), (-w, yt + .22, 0))], 'paintmetal', GROC); fina(quads)(m, [((-.47, y1, .03), (.47, y1, .03), (.47, yt, .03), (-.47, yt, .03))], 'gloss', VIDRE * .7); continue
                muro(m, -w, w, y0, yt + .22, 9, 'paintmetal', GROC, [(-.47, .47, y1, yt)]); finestra(m, 0, .47, y1, yt, .1, VIDRE, 'gloss', FERRO, False)
                caixa(m, (0, (y0 + y1) / 2 - .05, .01), (.05, y1 - y0 - .1, .05), 'paintmetal', ch=0, faces='xXZ', col=GROC * .9); caixa(m, (0, y1 - .1, .015), (2 * w, .07, .06), 'paintmetal', ch=0, faces='yYZ', col=GROC * .92); caixa(m, (0, y0 + .02, .015), (2 * w, .1, .08), 'paintmetal', ch=0, faces='yYZ', col=GROC * .85)
    T = yt + .22; anell(ring(1.0, T - .02), ring(1.1, T + .02), col=HX('#a8adb0')); anell(ring(1.1, T + .02), ring(1.1, T + .14), col=HX('#c4c8ca')); anell(ring(1.1, T + .14), ring(.3, T + .3), col=HX('#c4c8ca')); anell(ring(.3, T + .3), ring(0, T + .3), col=HX('#c4c8ca'))
    if not L: q = ring(.98, T + .5); m.tube(q, .025, 3, 'steel', caps=False, col=FERRO * 3); [m.tube([(p[0], T + .12, p[2]), p], .02, 3, 'steel', caps=False, col=FERRO * 3) for p in q[:-1]]
    # brazo en celosia y carro de ruedas
    for s in (-1, 1): m.box((0, (T - .3) / 2 + .1, s * .22), (.16, -T - .3, .12), 'paintmetal', ch=0, faces='xXzZ', col=FERRO); not L and [m.box((s * .0, T + .9 + i * .62, 0), (.1, .07, .5), 'paintmetal', ch=0, faces='xXyY', col=FERRO) for i in range(int(-T / .62) - 1) if s > 0]
    m.box((0, -.28, 0), (.5, .62, 1.0), 'paintmetal', ch=.03, col=FERRO)
    desgast(m)
def carro(m):
    L = m.lod; m.box((0, -.02, 0), (.3, .26, 3.6), 'paintmetal', ch=0, col=FERRO)
    if L: return
    for i in range(6):
        with m.at(0, .16, -1.5 + i * .6, rz=math.pi / 2): m.lathe([(0, -.1), (.22, -.1), (.22, .1), (0, .1)], 8, 'steel', col=FERRO * 4)
    for s in (-1, 1): m.box((s * .22, .06, 0), (.06, .2, 3.2), 'paintmetal', ch=0, col=FERRO * 1.4)

# ---------------------------------------------------------------- cremallera
SEC = [(1.16, .30), (1.32, .50), (1.33, 1.42), (1.29, 2.05), (1.22, 2.72), (1.08, 3.12), (.80, 3.34), (0, 3.40)]
def volta(m, S, zs, lay, col, flip=False):
    """Carroceria: seccion S (media, de abajo arriba) corrida entre dos z, con normal suave en los hombros."""
    P = S + [(-x, y) for x, y in S[-2::-1]]; G = np.array([[(x, y, z) for x, y in P] for z in zs]); g = np.gradient(np.array(P), axis=0); n = nrm(np.stack([g[:, 1], -g[:, 0], 0 * g[:, 0]], -1)); c = np.array([col(x, y) for x, y in P]); m.grid(G, lay, N=np.broadcast_to(n, G.shape), col=np.broadcast_to(c, G.shape), uvs=.5)
def tren(m):
    """Medio tren (17 m): morro en +Z, junta con el modulo central en z = 0. y = 0 en la cabeza del carril."""
    L = m.lod; G, G2 = VERD, VERD * .72; gris = HX('#9d988a'); Z = 16.2
    S = SEC if not L else [SEC[i] for i in (0, 1, 4, 6, 7)]; volta(m, S, (0, Z), 'gloss', lambda x, y: G if y < 3.2 else HX('#8f9894'))
    quads(m, [((-1.2, .3, 0), (1.2, .3, 0), (1.2, 3.3, 0), (-1.2, 3.3, 0))[::-1]], 'matte', FERRO)
    # morro: faldon saliente y luna tumbada
    zf = lambda y: Z + (.62 + .22 * smooth((y - .3) / .7) if y < 1.45 else .84 - (y - 1.45) * .46); Y = [.3, .62, 1.05, 1.45, 2.2, 2.95, 3.32] if not L else [.3, 1.05, 1.45, 2.95, 3.32]; hw = lambda y: np.interp(y, [p[1] for p in SEC], [p[0] for p in SEC]); X = [-1, -.82, 0, .82, 1]
    P = np.array([[(hw(y) * k, y, Z if abs(k) == 1 else zf(y) - .10 * (k * k)) for k in X] for y in Y]); m.grid(P, 'gloss', col=np.broadcast_to(G, P.shape), uvs=.5)
    pt = lambda k, y, d=.02: (hw(y) * k, y, zf(y) - .10 * k * k + d); lu = [(pt(a, u), pt(b, u), pt(b, v), pt(a, v)) for a, b in ((-.8, 0), (0, .8)) for u, v in ((1.5, 2.25), (2.25, 2.98))]; fina(quads)(m, lu, 'gloss', HX('#10161b'))
    for s in (-1, 1):
        fina(quads)(m, [(pt(s * .62 - .1, .92, .03), pt(s * .62 + .1, .92, .03), pt(s * .62 + .1, 1.08, .03), pt(s * .62 - .1, 1.08, .03))], 'gloss', HX('#fff1cf'), em=5)
        sd = lambda z0, z1, y0, y1, d=.015: [q if s > 0 else q[::-1] for q in [[(s * (hw(y0) + d), y0, z1), (s * (hw(y0) + d), y0, z0), (s * (hw(y1) + d), y1, z0), (s * (hw(y1) + d), y1, z1)]]]
        fina(quads)(m, sd(0, 15.9, .5, .92), 'gloss', gris); vd = HX('#161d22')
        if L: fina(quads)(m, sd(.4, 15.8, 1.5, 2.62), 'gloss', vd); continue
        for z in (.5, 2.05, 3.6, 5.15, 9.1, 10.65, 12.2): fina(quads)(m, sd(z, z + 1.42, 1.5, 2.62), 'gloss', vd)
        fina(quads)(m, sd(14.35, 15.75, 1.42, 2.66), 'gloss', vd); fina(quads)(m, sd(6.85, 8.85, .55, 2.75, .012), 'gloss', G2)
        for z in (6.98, 7.9): fina(quads)(m, sd(z, z + .82, 1.15, 2.6, .025), 'gloss', vd)
        fina(quads)(m, sd(.4, 13.9, 1.34, 1.42, .02), 'gloss', HX('#dfe5dc'))
    if not L:
        for z in (15.4,): m.box((0, 3.44, z), (.7, .14, .3), 'gloss', ch=0, faces='xXzZY', col=HX('#d8d8d0'))
        for z, l in ((3.4, 3.4), (10.2, 4)): m.box((0, 3.5, z), (1.5, .3, l), 'paintmetal', ch=.03, col=HX('#8f9894'))
        m.box((0, .75, Z + .98), (.5, .22, .3), 'matte', ch=0, col=FERRO)
    for z in (3, 13.2): m.box((0, .22, z), (1.7, .5, 2.6), 'matte', ch=0, faces='xXzZy', col=FERRO)
def smooth(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def trenm(m):
    """Modulo motor (2,4 m) con el pantografo."""
    S = [(x * .97, y * .99) for x, y in SEC]; volta(m, S if not m.lod else [S[i] for i in (0, 1, 4, 6, 7)], (-1.25, 1.25), 'gloss', lambda x, y: VERD * .8 if y < 3.2 else HX('#8f9894')); [m.box((0, 1.8, s * 1.3), (2.2, 2.9, .16), 'matte', ch=0, faces='xXyY', col=FERRO) for s in (-1, 1)]; m.box((0, .25, 0), (1.7, .6, 2.2), 'matte', ch=0, faces='xXzZy', col=FERRO)
    r = dict(seg=m.q(4, 3), layer='paintmetal', caps=False, col=HX('#6d7276')); [m.tube([(s * .55, 3.4, -.6), (s * .5, 4.1, .75), (s * .45, 4.92, -.1)], .035, **r) for s in (-1, 1)]; m.tube([(-.85, 4.8, -.1), (-.6, 4.95, -.1), (.6, 4.95, -.1), (.85, 4.8, -.1)], .04, **r)
def via(m):
    """Modulo de 5 m de via metrica con cremallera; eje Z, y = 0 en la plataforma, cabeza de carril a 0,46."""
    L, h = m.lod, 2.52; bal = A(1.35, 1.32, 1.27); f = lambda x0, y0, x1, y1, lay, col, T=None, z=h: m.quad((x0, y0, z), (x1, y1, z), (x1, y1, -z), (x0, y0, -z), uv=[(0, 0), (math.hypot(x1 - x0, y1 - y0) / (T or TILE[lay]), 0), (math.hypot(x1 - x0, y1 - y0) / (T or TILE[lay]), 2 * z / (T or TILE[lay])), (0, 2 * z / (T or TILE[lay]))], layer=lay, col=col)
    for a, b in (((-2.3, -.1), (-1.35, .3)), ((-1.35, .3), (1.35, .3)), ((1.35, .3), (2.3, -.1))): f(*a, *b, 'gravel', bal)
    for s in (-1, 1): f(s * .5 - .035, .47, s * .5 + .035, .47, 'steel', A(1.2, 1.15, 1.1)); not L and [f(*(q if k < 0 else (q[2], q[3], q[0], q[1])), 'rust', A(.6, .5, .45)) for k in (-1, 1) for q in [(s * .5 + k * .07, .3, s * .5 + k * .035, .47)]]
    f(-.06, .5, .06, .5, 'louver', A(.34, .32, .3), .6)  # dientes: las lamas de la persiana, vistas desde arriba
    if not L: f(-.075, .3, -.06, .5, 'rust', A(.5, .42, .38)); f(.06, .5, .075, .3, 'rust', A(.5, .42, .38)); [m.box((0, .33, -2.19 + i * .625), (1.9, .12, .22), 'concrete', ch=0, faces='xXzZY', col=A(.95, .9, .84)) for i in range(8)]
def tanca(m):
    """Valla de malla sobre la albardilla, 5 m a lo largo de Z."""
    g = HX('#8f9698')
    for y in (1.55, .62): m.tube([(0, y, -2.5), (0, y, 2.5)], .03, m.q(4, 3), 'steel', caps=False, col=g * 1.6)
    if not m.lod: [m.tube([(0, .1, z), (0, 1.55, z)], .03, 4, 'steel', caps=False, col=g * 1.6) for z in (-2.5, 0)]; [m.tube([(0, y, -2.5), (0, y, 2.5)], .012, 3, 'steel', caps=False, col=g * 1.4) for y in (.85, 1.08, 1.32)]; [m.tube([(0, .62, z), (0, 1.55, z)], .009, 3, 'steel', caps=False, col=g * 1.4) for z in np.linspace(-2.1, 2.1, 9)]
def pal(m):
    """Poste de catenaria en x = -2,75 con la mensula sobre el eje; el hilo va a 5,42."""
    g = HX('#9aa0a2') * 1.5; m.box((-2.75, 3.3, 0), (.2, 7.4, .24), 'steel', ch=0, faces='xXzZY', col=g); m.box((-2.75, .2, 0), (.7, .7, .7), 'concrete', ch=0, faces='xXzZY', col=FORMIGO); r = dict(seg=m.q(5, 3), layer='steel', caps=False, col=g)
    m.tube([(-2.7, 6.3, 0), (.3, 6.0, 0)], .045, **r); m.tube([(-2.7, 4.9, 0), (-.9, 6.1, 0)], .04, **r); not m.lod and (m.tube([(-1.4, 6.1, 0), (-1.1, 5.55, 0), (.1, 5.45, 0)], .03, **r), m.tube([(-2.35, 5.13, 0), (-2.05, 5.34, 0)], .09, 6, 'gloss', col=HX('#6b3a2a')))
def boca(m):
    """Boca de la estacion bajo la placa: dintel de hormigon con baranda, fondo negro y un pano de vidrio."""
    c = tono(A(1.18, 1.13, 1.04), .08, 7.4, .3, 1.2, .1); W, X0, X1, H = 9.4, -4.2, 4.6, 5.9; q = m.q(3, 99)
    muro(m, -W, X0, -.5, 7.4, q, 'concrete', c); muro(m, X1, W, -.5, 7.4, q, 'concrete', c); muro(m, X0, X1, H, 7.4, q, 'concrete', c); f = A(.8, .76, .7)
    quads(m, [((X0, -.5, 0), (X0, -.5, -7), (X0, H, -7), (X0, H, 0))[::1], ((X1, -.5, -7), (X1, -.5, 0), (X1, H, 0), (X1, H, -7)), ((X0, H, -7), (X1, H, -7), (X1, H, 0), (X0, H, 0))[::-1]], 'concrete', lambda P: np.outer(np.clip(1 + P[:, 2] / 6.5, .04, 1), f)); fosc(m, X0, X1, -.5, H, -6.8)
    m.box((0, 7.5, .1), (2 * W + .3, .32, .8), 'concrete', ch=.03, col=FORMIGO * 1.05); quads(m, [((-W, 7.4, 0), (W, 7.4, 0), (W, 7.4, -9), (-W, 7.4, -9))], 'concrete', FORMIGO); lletres(m, 'CREMALLERA', .2, 6.35, .03, .72, HX('#4a4038'), .26)
    for x in (X1 - .15, X0 + .15): m.box((x, H / 2, -.3), (.5, H, .7), 'concrete', ch=0, faces='xXZ', col=FORMIGO)
    barana(m, [(-W, .1), (0, .1), (W, .1)], 1.1, .8, HX('#2f6b52'), .025, 7.66)
    fina(quads)(m, [((X1 + .5, .8, .04), (W - .8, .8, .04), (W - .8, 5.2, .04), (X1 + .5, 5.2, .04))], 'gloss', HX('#4d6f78')); [m.box((x, 3, .06), (.12, 4.5, .1), 'matte', ch=0, faces='xXZ', col=HX('#d9d9d2')) for x in (X1 + .5, (X1 + W) / 2 - .15, W - .8)]
    for s in (-1, 1): p = ((s * W, -.5, 0), (s * W, -.5, -9), (s * W, 7.4, -9), (s * W, 7.4, 0)); quads(m, [p if s > 0 else p[::-1]], 'concrete', FORMIGO)
def andana(m):
    """12 m de anden (x de 1,75 a 4,3) con marquesina."""
    m.box((3.02, .45, 0), (2.55, 1.1, 12), 'concrete', ch=0, faces='xXzZ', col=FORMIGO); m.quad((1.7, 1.02, 6), (4.32, 1.02, 6), (4.32, 1.02, -6), (1.7, 1.02, -6), uv=[(0, 0), (2.2, 0), (2.2, 10), (0, 10)], layer='tilefloor', col=A(.9, 1.05, 1.15)); fina(quads)(m, [((1.85, 1.035, 6), (2.0, 1.035, 6), (2.0, 1.035, -6), (1.85, 1.035, -6))], 'matte', GROC)
    g = HX('#3f7a5c'); [m.box((3.9, 2.8, z), (.2, 3.6, .2), 'paintmetal', ch=0, faces='xXzZ', col=g) for z in (-4, 0, 4)]
    q = [(1.0, 4.75), (4.7, 4.35)]; m.box((2.85, 4.62, 0), (3.8, .16, 12), 'corrugated', ch=0, along=0, col=HX('#c9cdc9')); m.box((.95, 4.62, 0), (.08, .4, 12), 'paintmetal', ch=0, faces='xXyzZ', col=g)
    if not m.lod: [m.rod((3.9, 3.7, z), (2.3, 4.55, z), .05, 4, 'paintmetal', caps=False, col=g) for z in (-4, 0, 4)]; [m.box((3.7, 1.45, z), (.45, .08, 1.7), 'planks', ch=0, col=PORTA * 2) for z in (-2, 2)]; [m.box((3.7, 1.2, z + d), (.3, .4, .08), 'steel', ch=0, faces='xXzZ') for z in (-2, 2) for d in (-.6, .6)]
def roca(m, c, S, n, k, seed, col, lay='concrete', uvs=.22, y0=-1., p=2.6):
    """Bloque de conglomerado: elipsoide romo con bancos horizontales."""
    a = np.linspace(-np.pi, np.pi, n + 1); t = np.linspace(y0, 1, k + 1); P = np.zeros((k + 1, n + 1, 3))
    for i, y in enumerate(t):
        r = max(.0, 1 - abs(y) ** p) ** .5 if y > 0 else 1 - .1 * y; u = np.stack([np.sin(a), 0 * a + y, np.cos(a)], -1); u[-1] = u[0]; e = 1 + .16 * ruido(u, .8, seed) + .07 * ruido(u, .33, seed + 1) - .05 * (i % 2); P[i] = np.stack([np.sin(a) * r * e * S[0], y * S[1] * (1 + .03 * ruido(u, .5, seed + 2)), np.cos(a) * r * e * S[2]], -1)
    P[-1] = P[-1].mean(0); P[:, -1] = P[:, 0]; P += A(*c); d = 1 - .20 * (np.arange(k + 1) % 2)[:, None, None]; m.grid(P, lay, closeu=True, uvs=uvs, col=np.clip(A(*col) * d * (1 + .12 * ruido(P, 5, seed + 3)[..., None]), 0, 1))
def tunel(m):
    """Final de la via: boca de silleria con sus aletas. El espolon de roca que la envuelve se genera en el juego (montserrat_fites.js)."""
    c = tono(PEDRA * .96, .1, 7, .25, 1.4, .1)
    if m.lod: muro(m, -3.9, 3.9, -1.5, 6.9, 99, 'obra', c)
    else: muro(m, -3.9, 3.9, -1.5, 6.9, 2.2, 'obra', c, [(-2.9, 2.9, -1.5, 5.9)]); vano(m, 0, 2.35, -.2, 3.2, (-2.9, 2.9, -1.5, 5.9), .7, .42, .1, 'obra0', c, 'stucco', PEDRA * 1.05, None, n=10, alf=False)
    fina(relleno)(m, arco(0, 2.35, -.2, 3.2, m.q(10, 4))[0], .05 if m.lod else -.65, 'matte', HX('#050505'), suau=(0, -1, 0))
    m.box((0, 7.0, .05), (8.3, .4, .7), 'concrete', ch=0, col=FORMIGO); [quads(m, [q if s > 0 else q[::-1]], 'obra', c) for s in (-1, 1) for q in [((s * 3.9, -1.5, 0), (s * 3.9, -1.5, -6), (s * 3.9, 6.9, -6), (s * 3.9, 6.9, 0))]]

# ---------------------------------------------------------------- funicular de Sant Joan
def _tros(m, l, carrils, ample):
    """Losa de via con murete, escalera con pasamanos a la derecha. carrils = lista de funciones x(z)."""
    c = FORMIGO * .95; h = l / 2 + .02; n = m.q(6 if len(carrils) > 1 else 1, 3 if len(carrils) > 1 else 1); Z = np.linspace(h, -h, n + 1); S = lambda x0, y0, x1, y1, lay, col, T=None: m.grid(np.array([[(x0(z), y0, z), (x1(z), y1, z)] for z in Z]), lay, flip=False, uv=np.array([[(0, z / (T or TILE[lay])), (abs(x1(z) - x0(z)) / (T or TILE[lay]), z / (T or TILE[lay]))] for z in Z]), N=np.broadcast_to(nrm(A(y0 - y1, max(1e-6, x1(0) - x0(0)), 0)), (n + 1, 2, 3)), col=np.broadcast_to(col, (n + 1, 2, 3)))
    K = lambda v: (lambda z: v); a = ample; S(K(-a), .32, K(a), .32, 'gravel', A(1.15, 1.08, .98))
    for x, s in ((-a, -1), (a + 1.15, 1)): q = ((x, -7, h), (x, -7, -h), (x, .5, -h), (x, .5, h)); quads(m, [q if s > 0 else q[::-1]], 'masonry', piedra(RIPI, .12)); S(K(x - .14), .5, K(x + .14), .5, 'concrete', c)
    S(K(a), .5, K(a + 1.1), .5, 'louver', HX('#b9bdba'), 1.8)  # peldanos
    for f in carrils:
        for d in (-.5, .5): S(lambda z: f(z) + d - .05, .46, lambda z: f(z) + d + .05, .46, 'steel', A(1.1, 1.05, 1.0))
        if not m.lod: S(lambda z: f(z) - .03, .42, lambda z: f(z) + .03, .42, 'rubber', A(1.5, 1.4, 1.3)); [m.box((f(z), .36, z), (1.7, .1, .24), 'planks', ch=0, faces='xXzZY', col=A(.62, .58, .55)) for z in np.arange(-h + .5, h, 1.)]
    g = HX('#7f8a86') * 1.6; m.tube([(a + 1.12, 1.5, -h), (a + 1.12, 1.5, h)], .03, 3, 'steel', caps=False, col=g); [m.tube([(a + 1.12, .5, z), (a + 1.12, 1.5, z)], .025, 3, 'steel', caps=False, col=g) for z in np.arange(-h + .5, h, m.q(2, 6))]
def fvia(m): _tros(m, 6, [lambda z: 0], 1.25)
def ofs(z, l=30): return 1.55 * smooth((l / 2 - abs(z)) / 9)
def fcreu(m): _tros(m, 30, [lambda z: ofs(z), lambda z: -ofs(z)], 2.9)
def cotxe(m):
    """Vagon verde con techo de vidrio, 9,6 m; en el mapa la matriz lo inclina y queda en paralelogramo. +Z = cuesta arriba."""
    L = m.lod; l, w, H = 4.8, 1.18, 3.0; g = HX('#e4e3d6')
    for s in (-1, 1):
        with m.at(s * w, 0, 0, ry=s * math.pi / 2):
            muro(m, -l, l, .35, H, 99, 'gloss', VERDF); fina(quads)(m, [((-l, .35, .012), (l, .35, .012), (l, .62, .012), (-l, .62, .012))], 'gloss', g * .6)
            if L: fina(quads)(m, [((-l + .5, 1.35, .02), (l - .5, 1.35, .02), (l - .5, 2.5, .02), (-l + .5, 2.5, .02))], 'gloss', VIDRE * .7); continue
            for i in range(5): x = -l + .45 + i * 1.78; fina(quads)(m, [((x, 1.3, .02), (x + 1.55, 1.3, .02), (x + 1.55, 2.55, .02), (x, 2.55, .02))], 'gloss', VIDRE * .75); fina(quads)(m, [((x + .5, .7, .016), (x + 1.05, .7, .016), (x + 1.05, 2.6, .016), (x + .5, 2.6, .016))], 'gloss', g) if i in (1, 3) else None
    for s in (-1, 1):
        with m.at(0, 0, s * l, ry=0 if s > 0 else math.pi): muro(m, -w, w, .35, H, 99, 'gloss', VERDF); fina(quads)(m, [((-w + .18, 1.25, .03), (w - .18, 1.25, .03), (w - .18, 2.65, .03), (-w + .18, 2.65, .03))], 'gloss', HX('#10161b')); not L and [fina(quads)(m, [((x - .1, .8, .03), (x + .1, .8, .03), (x + .1, .95, .03), (x - .1, .95, .03))], 'gloss', HX('#fff1cf'), em=4) for x in (-.75, .75)]
    quads(m, malla([[(x, y, l) for x, y in ((-w, H), (-.8, H + .22), (.8, H + .22), (w, H))], [(x, y, -l) for x, y in ((-w, H), (-.8, H + .22), (.8, H + .22), (w, H))]])[:, ::-1][:, [3, 2, 1, 0]] if False else [((a[0], a[1], l), (b[0], b[1], l), (b[0], b[1], -l), (a[0], a[1], -l)) for a, b in (((-w, H), (-.8, H + .22)), ((-.8, H + .22), (.8, H + .22)), ((.8, H + .22), (w, H)))], 'gloss', VERDF)
    for i in range(m.q(5, 1)): z0 = -l + .4 + i * 1.8; z1 = z0 + 1.45 if not L else l - .4; fina(quads)(m, [((-.7, H + .245, z1), (.7, H + .245, z1), (.7, H + .245, z0), (-.7, H + .245, z0))], 'gloss', HX('#5d7886'))
    for z in (-3.2, 3.2): m.box((0, .2, z), (1.3, .36, 1.4), 'matte', ch=0, faces='xXzZy', col=FERRO)
def dalt(m):
    """Estacion superior: bloque crema con triple ventana de arco, terraza almenada y boca oscura para el vagon (frente = cuesta abajo)."""
    c = tono(CREMA, .06, 13, .2, 1.8, .12); L = m.lod; vd = HX('#30363a')
    A1 = (-6.4, .4, -9, 0); cos(m, A1, -7, 12.6, 'stucco', c, 'FLBR', vid=vd, F=dict(arcs=[(x, .62, 9.2, 10.4) for x in (1.7, 3.4, 5.1)] + [(3.4, .75, 2.2, 3.4)], rets=[(2.2, .35, 6, 7.2), (4.6, .35, 6, 7.2)]), L=dict(arcs=[(x, .62, 9.2, 10.4) for x in (2.8, 4.5, 6.2)]), marc=.0); coberta(m, A1, 12.6, 1.5, .7, car=TEULA)
    A2 = (.4, 7.4, -9, .5); cos(m, A2, -7, 8.6, 'stucco', c, 'RB', vid=vd, R=dict(rets=[(3, .5, 5, 6.6), (6, .5, 5, 6.6)]))
    with m.at(0, 0, .5):
        muro(m, .4, 7.4, -7, 8.6, m.q(2.4, 99), 'stucco', c, [] if L else [(1.2, 6.2, -7, 4.6)] + [(x - .55, x + .55, 5.6, 7.2) for x in (2.0, 3.9, 5.8)])
        if L: fina(relleno)(m, arco(3.7, 2.1, -7, 2.2, 4)[0], .05, 'matte', HX('#050505'), suau=(0, -1, 0))
        else: vano(m, 3.7, 2.1, -7, 2.2, (1.2, 6.2, -7, 4.6), 1.6, 0, 0, 'stucco', c, fondo=None, n=10, alf=False); fosc(m, 1.2, 6.2, -7, 4.6, -1.6)
        for x in (2.0, 3.9, 5.8): finestra(m, x, .55, 5.6, 7.2, vid=vd)
    for i in range(m.q(6, 4)): x = .9 + i * 6.0 / m.q(5, 3); m.box((x, 9.05, .3), (.7, .95, .4), 'stucco', ch=0, faces='xXzZY', col=CREMA)
    m.box((3.9, 8.55, -4.2), (7.2, .14, 9.6), 'concrete', ch=0, faces='xXzZY', col=FORMIGO)
def baix(m):
    """Estacion inferior: dos plantas color crema, arcos abajo, ventanas rectas arriba, tejado a cuatro aguas; la via sale por detras."""
    c = tono(CREMA, .06, 7.6, .22, 1.4, .14); B = (-6, 6, -9, 0); vd = HX('#39444a'); ar = lambda *x: [(a, .8, .75, 2.1) for a in x]; re = lambda *x: [(a, .42, 4.7, 6.3) for a in x]
    cos(m, B, 0, 7.6, 'stucco', c, 'FRL', vid=vd, F=dict(arcs=ar(2, 4.6, 7.4, 10), rets=re(2.4, 4.4, 8.2, 10.2)), R=dict(arcs=ar(2, 4.6, 7.2), rets=re(3, 6.4)), L=dict(arcs=ar(2, 4.6, 7.2), rets=re(3, 6.4)))
    with m.at(0, 0, -9, ry=math.pi): muro(m, -6, 6, 0, 7.6, 99, 'stucco', c); fina(relleno)(m, arco(0, 2.0, 0, 2.4, m.q(9, 4))[0], .05, 'matte', HX('#050505'), suau=(0, -1, 0))
    with m.at(0, 0, 0): lletres(m, 'FUNICULAR', 0, 3.72, .04, .62, HX('#4a3228'), .26)
    m.box((0, -3, -4.4), (15.5, 6, 12.6), 'masonry', ch=0, faces='xXzZY', col=RIPI); barana(m, [(-7.6, -4), (-7.6, 1.8), (7.6, 1.8), (7.6, -4)], 1, .9, HX('#2f6b52'), .022); coberta(m, B, 7.6, 2.1, .6, car=TEULA)

# ---------------------------------------------------------------- Creu de Sant Miquel y ermitas
def creu(m):
    """Cruz de hierro de 7,8 m con anillo calado, sobre la punta de roca y su media baranda. Vista de frente desde +Z."""
    L = m.lod; H, s = 7.8, .24; YC = 6.35; f = dict(layer='paintmetal', col=FERRO); m.box((0, H / 2, 0), (s, H, s), ch=m.q(.015, 0), **f); m.box((0, YC, 0), (3.1, s, s * .9), ch=m.q(.015, 0), **f)
    with m.at(0, YC, 0, rx=math.pi / 2):
        m.torus((0, 0, 0), .78, .055, m.q(24, 10), m.q(5, 3), **f)
        if not L:
            m.torus((0, 0, 0), .52, .03, 20, 4, **f)
            for i in range(4):
                a = (i + .5) * math.pi / 2
                with m.at(.62 * math.sin(a), 0, .62 * math.cos(a), ry=a): m.torus((0, 0, 0), .15, .026, 9, 3, **f)
                for d in (-.42, .42): m.torus((.64 * math.sin(a + d), 0, .64 * math.cos(a + d)), .085, .02, 7, 3, **f)
    m.box((0, .25, 0), (.9, .5, .9), 'concrete', ch=.04, col=FORMIGO * .8)
    roca(m, (0, -2.6, .3), (5.6, 2.9, 5.6), m.q(20, 10), m.q(7, 4), 51, HX('#c9b7a0'), uvs=.4, y0=-.8, p=5)
    P = [(4.3 * math.sin(a), .3 + 4.3 * math.cos(a)) for a in np.linspace(-1.9, 1.9, m.q(12, 7))]; barana(m, P, 1.1, .34 if not L else 3, y=.1)
def ermita(m):
    """Sant Joan: portada de piedra con arco apuntado, pinaculos y espadana; costados de revoco y cabecera redonda."""
    L = m.lod; c = tono(HX('#c2a07e'), .1, 5.4, .25, 1.4, .2); p = piedra(HX('#cdb48f'), .1); W, Z, H = 2.9, -8, 5.3
    for s in (-1, 1): q = [((s * W, -2, 0), (s * W, -2, Z), (s * W, H, Z), (s * W, H, 0))]; quads(m, q if s > 0 else [q[0][::-1]], 'stucco_worn', c)
    m_ = m.q(8, 4); a = np.linspace(np.pi / 2, np.pi * 1.5, m_ + 1); R = [(W * math.sin(t), Z + W * math.cos(t)) for t in a]; quads(m, [((*R[i][:1], -2, R[i][1]), (R[i + 1][0], -2, R[i + 1][1]), (R[i + 1][0], H, R[i + 1][1]), (R[i][0], H, R[i][1])) for i in range(m_)], 'stucco_worn', c)
    e = .25; T = [(-W - e, H, 0), (W + e, H, 0), *[(x * 1.09, H, Z + (z - Z) * 1.09) for x, z in R]]; quads(m, [((0, H + .7, Z / 2), T[i], T[(i + 1) % len(T)], T[(i + 1) % len(T)]) for i in range(len(T))], 'terracotta', TEULA)
    with m.at(0, 0, .25):
        X = np.linspace(-W - .2, W + .2, m.q(7, 3)); top = lambda x: 5.3 + 1.05 * (1 - abs(x) / (W + .2)); quads(m, [((u, -2, 0), (v, -2, 0), (v, top(v), 0), (u, top(u), 0)) for u, v in zip(X, X[1:])], 'obra', p)
        G = lambda w, y: np.array([(-w, 0), (-w, y), (-w * .86, y + w * .62), (-w * .5, y + w * 1.2), (0, y + w * 1.62), (w * .5, y + w * 1.2), (w * .86, y + w * .62), (w, y), (w, 0)]); fina(relleno)(m, G(1.15, 2.1), .05, 'stucco', HX('#dcc6a2')); fina(relleno)(m, G(.82, 2.0), .1, 'planks', A(.75, .74, .72))
    quads(m, [((W + .2, -2, .25), (W + .2, -2, -.5), (W + .2, 5.3, -.5), (W + .2, 5.3, .25)), ((-W - .2, -2, -.5), (-W - .2, -2, .25), (-W - .2, 5.3, .25), (-W - .2, 5.3, -.5))], 'obra', p)
    for s in (-1, 1):
        m.box((s * (W + .1), 5.7, 0), (.55, 1.0, .6), 'stucco', ch=0, faces='xXzZ', col=HX('#cdb48f'))
        with m.at(s * (W + .1), 0, 0, ry=math.pi / 4): m.lathe([(.42, 6.2), (.34, 6.35), (0, 7.5)], 4, 'stucco', col=HX('#cdb48f'))
    for z, ry in ((.25, 0), (-.35, math.pi)):
        with m.at(0, 0, z, ry=ry): vano(m, 0, .34, 6.5, 7.4, (-.72, .72, 5.9, 8.0), .6 if not ry else 0, 0, 0, 'stucco', p, fondo='gloss' if L else None, n=m.q(6, 3), alf=False); quads(m, [((-.72, 8, 0), (.72, 8, 0), (0, 8.6, 0), (0, 8.6, 0))], 'stucco', p)
    quads(m, [((.72, 5.9, .25), (.72, 5.9, -.35), (.72, 8, -.35), (.72, 8, .25)), ((-.72, 5.9, -.35), (-.72, 5.9, .25), (-.72, 8, .25), (-.72, 8, -.35)), ((.85, 7.95, .32), (.85, 7.95, -.42), (0, 8.7, -.42), (0, 8.7, .32)), ((-.85, 7.95, -.42), (-.85, 7.95, .32), (0, 8.7, .32), (0, 8.7, -.42))], 'stucco', p)
def benet(m):
    """Sant Benet: casa baja de piedra con tejado a dos aguas, un cuerpo menor y espadana sencilla."""
    c = tono(HX('#c9b59a'), .1, 4, .2, 1.2, .2); cos(m, (-4.5, 3, -5.5, 0), -2, 4.2, 'masonry', c, F=dict(arcs=[(2.2, .6, 0, 1.6)], rets=[(5, .4, 1.4, 2.4)], alf=False), R=dict(rets=[(2.7, .4, 1.6, 2.6)])); cos(m, (3, 6, -4.6, -.8), -2, 3, 'stucco_worn', c, 'FRB', F=dict(rets=[(1.5, .35, 1.2, 2.1)]))
    for a, b in ((.4, -2.75), (-5.9, -2.75)): q = [(-4.9, 4.1, a), (3.3, 4.1, a), (3.3, 5.7, b), (-4.9, 5.7, b)]; vessant(m, *(q if a > b else [q[1], q[0], q[3], q[2]]))
    quads(m, [((3, 4.1, 0), (3, 4.1, -5.5), (3, 5.6, -2.75), (3, 5.6, -2.75)), ((-4.5, 4.1, -5.5), (-4.5, 4.1, 0), (-4.5, 5.6, -2.75), (-4.5, 5.6, -2.75))], 'masonry', c); vessant(m, (3, 2.9, -.4), (6.4, 2.9, -.4), (6.4, 3.9, -4.8), (3, 3.9, -4.8))
    m.box((-4.2, 6.1, -2.75), (.5, 2.2, 1.3), 'masonry', ch=0, faces='xXzZY', col=RIPI); caixa(m, (-4.2, 6.5, -2.75), (.54, .8, .5), 'matte', ch=0, faces='xX', col=FERRO)

MODELS = dict(mt_cecilia=(cecilia, 2), mt_cova=(cova, 2), mt_aeri=(aeri, 2), mt_aeri_torre=(torre, 2), mt_aeri_cabina=(cabina, 2), mt_aeri_carro=(carro, 2), mt_tren=(tren, 2), mt_tren_m=(trenm, 2), mt_via=(via, 2), mt_via_tanca=(tanca, 2), mt_via_pal=(pal, 2), mt_via_boca=(boca, 2), mt_via_andana=(andana, 2),
    mt_via_tunel=(tunel, 2), mt_funi_via=(fvia, 2), mt_funi_creu=(fcreu, 2), mt_funi_cotxe=(cotxe, 2), mt_funi_dalt=(dalt, 2), mt_funi_baix=(baix, 2), mt_creu=(creu, 2), mt_ermita=(ermita, 2), mt_ermita_b=(benet, 2))
AO = {k: dict(ao_dist=2.4, rays=24, ao_min=.24) for k in MODELS}
for k in ('mt_aeri_torre', 'mt_aeri_cabina', 'mt_aeri_carro', 'mt_funi_via', 'mt_funi_creu', 'mt_funi_dalt'): AO[k]['ground'] = False
