"""Edificios menores y vida de la vall de Nuria: ermita de Sant Gil, Creu d'en Riba, albergue Pic de l'Aliga, cuadras, Cabana dels Pastors,
embarcadero, pie de pistas, puestos y maquinas de nieve. Medidas tomadas a ojo sobre fotos. Frente = +Z, y = 0 en el suelo del solar.
La nieve fina de lo que mira al cielo la pone el shader (render/neu.js); aqui solo va la gruesa: losas de tejado, cojines y ventisqueros."""
from props_lib import *
from props_sitges_esglesia import quads, muro, vano, corre, malla, tono, piedra, ruido, relleno, arco, desgast, acaba, fina, caixa, ingletes, tira
from props_montserrat_fites import cara, cos, finestra, vessant, HX, TAU

NEU = A(.86, .885, .92)
GRANET, PINTA, MAONS = HX('#cbc5ba'), HX('#cfc4b2'), HX('#96543f')                         # Sant Gil: mamposteria, piedra clara, ladrillo
PISSARRA = A(.19, .36, .66)                                                                 # sobre 'tilefloor': gris azulado
OCRE, GROC, BLAU, BLAUF = HX('#e6c489'), HX('#d3b266'), HX('#4c82be'), HX('#2f5f98')        # albergue, cuadras, chapa azul
FUSTA, FUSTAF, FOSCA = A(.95, .80, .62), A(.62, .46, .34), HX('#3a2517')                    # madera clara, oscura, carpinteria
VIDRE, NEGRE, FERRO, GRIS = HX('#2b3a46'), HX('#0b0c0e'), HX('#23272b'), HX('#8d9296')
TARONJA, VERMELL, BLANC = HX('#e8501c'), HX('#c01c20'), HX('#f3f1ea')
CALID = A(1., .60, .27)                                                                     # luz de dentro

# ---------------------------------------------------------------- piezas
def poli(m, P, lay, col, **k):
    """Poligono plano convexo, antihorario visto desde fuera: un solo abanico."""
    P = np.asarray(P, float); n = nrm(np.cross(P[1] - P[0], P[2] - P[0])); W = P @ m.R.T + m.t; w = nrm(n @ m.R.T); u = nrm(np.cross(A(0, 1, 0), w)) if abs(w[1]) < .985 else A(1, 0, 0); v = np.cross(w, u)
    m.raw('U', P, np.tile(n, (len(P), 1)), np.stack([W @ u, W @ v], -1) / TILE[lay], [[0, i, i + 1] for i in range(1, len(P) - 1)], lay, col=col(W) if callable(col) else col, **k)
def prisma(m, P, w, lay, col, cap=True, x=0., clay=None, ccol=None, **k):
    """Perfil (z, y) antihorario mirando con +Z a la derecha, extruido en X; w = semiancho, o funcion de y."""
    f = w if callable(w) else (lambda y: w); n = len(P); W = [f(y) for _, y in P]
    quads(m, [((x - W[i], P[i][1], P[i][0]), (x + W[i], P[i][1], P[i][0]), (x + W[(i + 1) % n], P[(i + 1) % n][1], P[(i + 1) % n][0]), (x - W[(i + 1) % n], P[(i + 1) % n][1], P[(i + 1) % n][0])) for i in range(n)], lay, col, **k)
    if cap:
        for s in (-1, 1): q = [(x + s * W[i], y, z) for i, (z, y) in enumerate(P)]; poli(m, q if s < 0 else q[::-1], clay or lay, col if ccol is None else ccol, **k)
def fusta(m, c, size, col=FUSTA, lay='planks', faces='xXyYzZ', **k): m.box(c, size, lay, ch=0, faces=faces, col=col, **k)
def pal(m, a, b, r=.04, col=FUSTAF, lay='paintwood', seg=5, **k): m.tube([a, b], r, m.q(seg, 3), lay, caps=k.pop('caps', False), col=col, **k)

def capa(m, A0, A1, R0, R1, B0, B1, ca=1., cb=1., g=.42, vol=.28, nu=9, ona=.12, s=0, puntes=(1, 1)):
    """Losa de nieve sobre un tejado a dos aguas: A0-A1 alero de delante, R0-R1 cumbrera, B0-B1 alero de atras (las tres en el mismo sentido).
    ca, cb = cuanto tapa de cada faldon; entera, vuela sobre el alero con el labio curvado; a medias, el borde va en ondas."""
    A0, A1, R0, R1, B0, B1 = (A(*p) for p in (A0, A1, R0, R1, B0, B1)); nu = m.q(nu, max(2, nu // 3)); L = np.linalg.norm(R1 - R0); e = min(.3 / L, .1)
    U = np.r_[0, e, np.linspace(0, 1, nu + 1)[1:-1], 1 - e, 1]; K = np.r_[0 if puntes[0] else 1, .82, np.ones(nu - 1), .82, 0 if puntes[1] else 1]
    rows = []; nz = lambda q, f: ruido(np.stack([U * L, 0 * U + q * 3.1, 0 * U + s], -1), f, s)
    def vora(P0, P1, c, sg):
        E = P0 + (P1 - P0) * U[:, None]; R = R0 + (R1 - R0) * U[:, None]; D = (P0 + P1 - R0 - R1) / 2; H = nrm(D * A(1, 0, 1)); T = np.linalg.norm(D); o = []; gg = g * (1 + .22 * nz(sg, 1.7))
        if c >= 1:
            v = vol * (1 + .7 * nz(sg + 5, 1.3)); F = [(.25, -.1), (1, .22), (.86, .78)] if not m.lod else [(.7, -.05), (.9, .75)]
            for a, h in F: o.append(E + H * (v * a)[:, None] + A(0, 1, 0) * (gg * h * K)[:, None])
            q = [.45 / T, .5] if not m.lod else [.5]
        else:
            t = np.clip(c * (1 + ona * 2.2 * nz(sg + 9, 2.1) + ona * nz(sg + 7, .8)), .04, 1); lim = 1 - t; o.append(E + (R - E) * lim[:, None] - A(0, .03, 0)); P = lambda d: np.minimum(lim + d / T, 1)
            if not m.lod: o.append(E + (R - E) * P(.08)[:, None] + A(0, 1, 0) * (gg * .62 * K)[:, None])
            o.append(E + (R - E) * P(.4)[:, None] + A(0, 1, 0) * (gg * .97 * K)[:, None]); q = [1 - c * .45]
        for x in q: o.append(E + (R - E) * x + A(0, 1, 0) * (gg * (1 + .12 * nz(sg + x * 4, 1.9)) * K)[:, None])
        return o
    P = np.array(vora(A0, A1, ca, 1) + [R0 + (R1 - R0) * U[:, None] + A(0, 1, 0) * (g * 1.02 * (1 + .1 * nz(0, 2)) * K)[:, None]] + vora(B0, B1, cb, 2)[::-1])
    amunt(m, P)
def vent(m, pts, h=.5, w=1.1, seg=1.6, s=0, tanca=False, fons=.12):
    """Ventisquero al pie de un muro: poligonal (x, z) de izquierda a derecha vista desde fuera."""
    p, o = ingletes(pts, tanca); X, O = [p[0]], [o[0]]; seg = m.q(seg, seg * 3)
    if tanca: p, o = np.concatenate([p, p[:1]]), np.concatenate([o, o[:1]])
    for i in range(len(p) - 1): c = max(1, round(np.linalg.norm(p[i + 1] - p[i]) / seg)); X += [p[i] + (p[i + 1] - p[i]) * j / c for j in range(1, c + 1)]; O += [o[i] + (o[i + 1] - o[i]) * j / c for j in range(1, c + 1)]
    X, O = np.array(X), np.array(O); r = 1 + .55 * ruido(np.stack([X[:, 0], 0 * X[:, 0] + s, X[:, 1]], -1), 2.3, s); f = [(-.05, 1), (.35, .72), (1, -fons)] if not m.lod else [(-.05, 1), (1, -fons)]
    if not tanca: r[0] *= .3; r[-1] *= .3
    P = np.array([[(x + a * w * k * u, h * b * k if b > 0 else b, z + a * w * k * v) for (x, z), (u, v), k in zip(X, O, r)] for a, b in f]); amunt(m, P)
def amunt(m, P, lay='matte', col=NEU):
    """Malla de nieve vista desde arriba, venga como venga el orden de los puntos."""
    P = np.asarray(P, float); N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); m.grid(P, lay, flip=N[..., 1].sum() < 0, col=col)
def coixi(m, c, sx, sz, g=.16):
    """Cojin de nieve sobre un tablero, un poste o un pretil; c = centro de la base."""
    x, y, z = c; m.box((x, y + g / 2, z), (sx, g, sz), 'matte', ch=g * .42, faces='xXyYzZ' if not m.lod else 'xXYzZ', col=NEU)
def caramells(m, a, b, n, l=.5, r=.035):
    """Carambanos colgando de un alero."""
    if m.lod: return
    a, b = A(*a), A(*b)
    for t in np.sort(m.rng.random(n)): p = a + (b - a) * t; h = l * m.rng.uniform(.35, 1.2); m.tube([p, p - A(0, h, 0)], [r * m.rng.uniform(.7, 1.3), .004], 3, 'gloss', caps=False, col=A(.62, .74, .84))
def roc(m, c, r, sq=(1, .7, 1), s=0, col=HX('#8f8a80')):
    """Bloque de esquisto: esfera basta y facetada."""
    n, k = m.q(7, 5), m.q(4, 3); a = np.linspace(-np.pi / 2, np.pi / 2, k + 1); th = np.linspace(0, TAU, n + 1); d = np.stack(np.broadcast_arrays(np.cos(a)[:, None] * np.sin(th), np.sin(a)[:, None], np.cos(a)[:, None] * np.cos(th)), -1)
    P = d * A(*sq) * (r * (1 + .3 * ruido(d * 1.6 + s * 5.3, .8, s)))[..., None]; quads(m, malla(P + A(*c)), 'rock', piedra(col, .2, .5))

def _arc(cx, cy, rx, ry, a0, a1, n): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
GL = dict(A=(.6, [[(0, 0), (.3, 1), (.6, 0)], [(.12, .32), (.48, .32)]]), B=(.52, [[(0, 0), (0, 1), (.32, 1), (.46, .87), (.46, .64), (.32, .53), (0, .53)], [(.32, .53), (.5, .4), (.5, .13), (.34, 0), (0, 0)]]), C=(.56, [[(.56, .8), (.42, 1), (.15, 1), (0, .78), (0, .22), (.15, 0), (.42, 0), (.56, .2)]]),
    D=(.55, [[(0, 0), (0, 1), (.32, 1), (.55, .76), (.55, .24), (.32, 0), (0, 0)]]), E=(.46, [[(.46, 0), (0, 0), (0, 1), (.46, 1)], [(0, .52), (.38, .52)]]), F=(.44, [[(0, 0), (0, 1), (.44, 1)], [(0, .52), (.36, .52)]]), G=(.58, [[(.56, .8), (.42, 1), (.15, 1), (0, .78), (0, .22), (.15, 0), (.42, 0), (.57, .16), (.57, .46), (.32, .46)]]),
    H=(.55, [[(0, 0), (0, 1)], [(.55, 0), (.55, 1)], [(0, .52), (.55, .52)]]), I=(.0, [[(0, 0), (0, 1)]]), L=(.44, [[(0, 1), (0, 0), (.44, 0)]]), M=(.7, [[(0, 0), (0, 1), (.35, .3), (.7, 1), (.7, 0)]]), N=(.55, [[(0, 0), (0, 1), (.55, 0), (.55, 1)]]), O=(.6, [[(.16, 0), (.44, 0), (.6, .22), (.6, .78), (.44, 1), (.16, 1), (0, .78), (0, .22), (.16, 0)]]),
    P=(.5, [[(0, 0), (0, 1), (.34, 1), (.5, .86), (.5, .6), (.34, .46), (0, .46)]]), Q=(.6, [[(.16, 0), (.44, 0), (.6, .22), (.6, .78), (.44, 1), (.16, 1), (0, .78), (0, .22), (.16, 0)], [(.36, .24), (.62, -.08)]]), R=(.52, [[(0, 0), (0, 1), (.34, 1), (.5, .86), (.5, .62), (.34, .48), (0, .48)], [(.28, .48), (.52, 0)]]),
    S=(.5, [[(.48, .84), (.36, 1), (.12, 1), (0, .86), (0, .66), (.12, .54), (.38, .46), (.5, .34), (.5, .14), (.38, 0), (.12, 0), (0, .16)]]), T=(.54, [[(0, 1), (.54, 1)], [(.27, 1), (.27, 0)]]), U=(.55, [[(0, 1), (0, .2), (.15, 0), (.4, 0), (.55, .2), (.55, 1)]]), V=(.56, [[(0, 1), (.28, 0), (.56, 1)]]), X=(.54, [[(0, 0), (.54, 1)], [(0, 1), (.54, 0)]]))
GL |= {'Í': (.0, GL['I'][1] + [[(-.05, 1.14), (.1, 1.3)]]), 'À': (.6, GL['A'][1] + [[(.18, 1.3), (.34, 1.13)]]), "'": (.0, [[(0, 1), (0, .72)]]), ' ': (.12, []), '!': (.0, [[(0, 1), (0, .32)], [(0, .1), (0, -.02)]])}
@fina
def text(m, txt, xc, y, z, h, col=BLANC, w=.15, sep=.24, lod=True, **k):
    """Rotulo de trazos centrado en xc, con y en la linea de base. Letras propias: no gastan textura."""
    if m.lod and not lod: return
    x = -(sum(GL[c][0] for c in txt) + sep * (len(txt) - 1)) / 2; Q = []; t = w * (.5 if not m.lod else .72)  # de lejos, trazo gordo: el fino no llega a un pixel y desaparecen letras
    for c in txt:
        a, T = GL[c]
        for S in T:
            for p, q in zip(S, S[1:]): p, q = A(*p), A(*q); d = nrm(q - p) * t; n = A(d[1], -d[0]); p, q = p - d * .7, q + d * .7; Q.append([(xc + (x + u[0]) * h, y + u[1] * h, z) for u in (p + n, q + n, q - n, p - n)])
        x += a + sep
    quads(m, Q, 'matte', col, ao=False, **k)
def retol(m, txt, c, w, h, col=FUSTAF, tcol=BLANC, lay='planks', th=.55, dy=0., **k):
    """Tablero con rotulo mirando a +Z."""
    x, y, z = c; caixa(m, (x, y, z), (w, h, .08), lay, ch=0, faces='xXyYzZ', col=col, along=0); text(m, txt, x, y - h * th / 2 + dy, z + .05, h * th, tcol, **k)

def sec(m, f, *a, **k):
    """Pieza donde no cuaja la nieve del shader: se le baja la oclusion al acabar."""
    n = len(m.parts); f(m, *a, **k); m.__dict__.setdefault('eixut', set()).update(map(id, m.parts[n:]))
def llest(m, brut=True):
    if brut: desgast(m)
    acaba(m); base = m.finish
    def f(**k):
        base(**k); e = m.__dict__.get('eixut', ())
        if not e: return m
        for q in m.parts:
            if id(q) in e: q[8] = np.minimum(q[8], .33)
        return base(**{**k, 'rays': 1})
    m.finish = f
def coixos(m, *P):
    for p in P: coixi(m, *p)
def teulat(m, x0, x1, z0, z1, y, h, ov=.4, vz=.35, lay='tilefloor', col=PISSARRA, gruix=.13, canto=FUSTAF * .55, neta=True):
    """Dos aguas con la cumbrera a lo largo de X. Devuelve los seis puntos que pide `capa`."""
    zc = (z0 + z1) / 2; k = h / ((z1 - z0) / 2); a, b, yl = z1 + ov, z0 - ov, y - k * ov; X0, X1 = x0 - vz, x1 + vz; f = (lambda *q: sec(m, vessant, *q)) if neta else (lambda *q: vessant(m, *q))
    f((X0, yl + gruix, a), (X1, yl + gruix, a), (X1, y + h + gruix, zc), (X0, y + h + gruix, zc), lay, col); f((X1, yl + gruix, b), (X0, yl + gruix, b), (X0, y + h + gruix, zc), (X1, y + h + gruix, zc), lay, col)
    S = [((X0, yl, a), (X1, yl, a), (X1, yl + gruix, a), (X0, yl + gruix, a)), ((X1, yl, b), (X0, yl, b), (X0, yl + gruix, b), (X1, yl + gruix, b))]
    for x, s in ((X1, 1), (X0, -1)):
        for z in (a, b): q = [(x, yl, z), (x, y + h, zc), (x, y + h + gruix, zc), (x, yl + gruix, z)]; S.append(q if (s > 0) == (z == a) else q[::-1])
    if not m.lod: S += [((X0, yl, b), (X1, yl, b), (X1, y + h, zc), (X0, y + h, zc)), ((X0, y + h, zc), (X1, y + h, zc), (X1, yl, a), (X0, yl, a))]
    quads(m, S, 'planks', canto); g = gruix
    return (X0, yl + g, a), (X1, yl + g, a), (X0, y + h + g, zc), (X1, y + h + g, zc), (X0, yl + g, b), (X1, yl + g, b)
def pinyo(m, x, z0, z1, y, h, s, lay, col):
    """Triangulo del pinon en x; s = lado al que mira."""
    zc = (z0 + z1) / 2; q = [(x, y, z1), (x, y, z0), (x, y + h, zc)]; poli(m, q if s > 0 else q[::-1], lay, col)

# ---------------------------------------------------------------- Sant Gil
def gil(m):
    """Capilla de mamposteria: pinon ancho y bajo con puerta de medio punto, tres oculos de ladrillo y espadana de un ojo; anexo a la derecha."""
    L = m.lod; W, D, YA, YR = 6.2, 13.5, 4.3, 8.5; col = tono(GRANET, .13, 8.5, .1, 1.5, .18); m.rng.random(3); r = m.rng
    roca = lambda P: np.clip(col(P) * (1 + .22 * ruido(P, .55, 12))[:, None] * np.stack([1 + 0 * P[:, 0], 1 - .05 * ruido(P, .7, 14), 1 - .13 * ruido(P, .7, 15)], -1), 0, 1); sost = lambda x: YR - (YR - YA) * abs(x) / W
    X = np.linspace(-W, W, m.q(13, 5)); Y = [-.6, .9, 2.4, YA, 5.7, 7.1, YR + .01]
    if L: Y = [-.6, YA, YR + .01]
    front = [((a, y0, 0), (b, y0, 0), (b, min(y1, sost(b)), 0), (a, min(y1, sost(a)), 0)) for a, b in zip(X, X[1:]) for y0, y1 in zip(Y, Y[1:]) if min(y0, 9) < max(sost(a), sost(b))]
    front = [q for q in front if L or not (abs((q[0][0] + q[1][0]) / 2) < 1.1 and q[0][1] < 2.4)]; fix = lambda q: [(x, max(min(y, sost(x)), -.6), z) for x, y, z in q]
    quads(m, [fix(q) for q in front], 'masonry', roca)
    with m.at(0, 0, -D, ry=math.pi): poli(m, [(-W, -.6, 0), (W, -.6, 0), (W, YA, 0), (0, YR, 0), (-W, YA, 0)], 'masonry', roca)
    for s in (-1, 1):
        with m.at(s * W, 0, 0 if s > 0 else -D, ry=s * math.pi / 2): muro(m, 0, D, -.6, YA, m.q(2.2, 99), 'masonry', roca, [(3.4, 4.0, 2.2, 3.4)] if s < 0 and not L else ())
    # puerta con dovelas claras y reja abierta
    if L: fina(relleno)(m, arco(0, 1.22, -.1, 2.1, 5)[0], .05, 'sillar', PINTA); fina(relleno)(m, arco(0, .8, -.1, 2.1, 5)[0], .1, 'matte', NEGRE, suau=(0, -1, 0))
    else:
        w = X[len(X) // 2 + 1]; vano(m, 0, .8, -.05, 2.05, None, .5, .42, .06, 'sillar', PINTA, 'sillar', PINTA * 1.05, 'planks', FUSTAF * .7, 9, False)
        for s in (-1, 1):  # hojas de la reja, abiertas contra el muro
            with m.at(s * 1.28, 0, .1, ry=-s * .35):
                [m.tube([(s * (.05 + i * .17), .05, 0), (s * (.05 + i * .17), 2.75, 0)], .013, 3, 'paintmetal', caps=False, col=FERRO) for i in range(7)]; [caixa(m, (s * .56, y, 0), (1.12, .05, .03), 'paintmetal', ch=0, faces='yYzZ', col=FERRO) for y in (.12, 1.5, 2.72)]
        caixa(m, (2.35, 2.6, .03), (.42, .8, .05), 'stucco', ch=0, faces='xXYyZ', col=PINTA)
    # oculos
    for x, y, q in ((-2.35, 4.25, .36), (2.35, 4.25, .36), (0, 6.25, .30)):
        n = m.q(18, 6); a = np.arange(n + 1) * TAU / n; f = lambda k, z: [(x + k * math.cos(t), y + k * math.sin(t), z) for t in a]
        if not L: o, i = f(q + .24, .03), f(q, .06); K = np.repeat([MAONS * r.uniform(.75, 1.15) if j % 2 else HX('#c3ab8f') * r.uniform(.8, 1) for j in range(n)], 4, axis=0); fina(quads)(m, [(o[j], o[j + 1], i[j + 1], i[j]) for j in range(n)], 'stucco', lambda P, K=K: K)
        fina(poli)(m, f(q if not L else q + .1, .07)[:-1], 'gloss', VIDRE * .5)
    # sillares de esquina y piedras que resaltan
    if not L:
        for s in (-1, 1):
            for i in range(7): b = .85 if i % 2 else .55; caixa(m, (s * (W - b / 2 + .03), .1 + i * .62, -(.55 if i % 2 else .85) / 2 + .03), (b, .56, .55 if i % 2 else .85), 'stucco', ch=0, faces='xXZ', col=PINTA * r.uniform(.72, 1.0) * A(1, r.uniform(.94, 1), r.uniform(.86, 1)))
        Q, K = [], []
        for _ in range(70):
            x, y = r.uniform(-5.6, 5.6), r.uniform(0, 7.4); a, b = r.uniform(.14, .34), r.uniform(.1, .2)
            if y + b > sost(abs(x) + a) - .2 or (abs(x) < 1.6 and y < 3.6) or any(math.hypot(x - u, y - v) < .9 for u, v in ((-2.35, 4.25), (2.35, 4.25), (0, 6.25))): continue
            j = lambda k: r.uniform(-.05, .05) * k; Q.append([(x - a + j(1), y - b + j(1), .025), (x + a + j(1), y - b + j(1), .025), (x + a + j(1), y + b + j(1), .025), (x - a + j(1), y + b + j(1), .025)]); K += [[A(.80, .74, .66), A(.62, .62, .62), A(.78, .60, .48), A(.90, .86, .78), A(.55, .50, .44)][r.integers(5)] * r.uniform(.6, .95)] * 4
        K = np.array(K); fina(quads)(m, Q, 'stucco', lambda P: K)
    # cubierta de pizarra con la nieve en lo alto y a trozos
    with m.at(0, 0, 0, ry=math.pi / 2): R = teulat(m, 0, D, -W, W, YA, YR - YA, .35, .22)
    # teulat trabaja con la cumbrera en X: con el giro, +X local = -Z y -Z local = -X
    with m.at(0, 0, 0, ry=math.pi / 2):
        capa(m, *R, ca=.34, cb=.62, g=.34, nu=11, ona=.22, s=3)
        x0, x1 = R[0][0], R[1][0]; ya, za, yr = R[0][1], R[0][2], R[2][1]
        for q0, q1, sg in ((.06, .42, 1), (.55, .93, 1), (.30, .70, -1)):  # lo que ha resbalado hasta el alero
            a, b = x0 + (x1 - x0) * q0, x0 + (x1 - x0) * q1; t = .24; z = sg * za; capa(m, (a, ya, z), (b, ya, z), (a, ya + (yr - ya) * t, z * (1 - t)), (b, ya + (yr - ya) * t, z * (1 - t)), (a, ya + (yr - ya) * (t + .1), z * (.9 - t)), (b, ya + (yr - ya) * (t + .1), z * (.9 - t)), 1, .99, g=.26, vol=.16, nu=6, s=7 + sg)
    # espadana
    e = .95; cb = tono(GRANET * .95, .16, 11, .1, 1, 0)
    for z, ry in ((.02, 0), (-e, math.pi)):
        with m.at(0, 0, z, ry=ry): muro(m, -.95, .95, 7.2, 8.4, 3, 'masonry', cb); vano(m, 0, .4, 8.75, 9.8, (-.95, .95, 8.4, 10.7), e if not ry else 0, 0, 0, 'masonry', cb, fondo='gloss' if L else None, n=m.q(8, 3), alf=not ry)
    quads(m, [((.95, 7.2, .02), (.95, 7.2, -e), (.95, 10.7, -e), (.95, 10.7, .02)), ((-.95, 7.2, -e), (-.95, 7.2, .02), (-.95, 10.7, .02), (-.95, 10.7, -e))], 'masonry', cb)
    m.box((0, 10.78, -e / 2), (2.3, .16, e + .4), 'rock', ch=0, col=PINTA * .7); coixi(m, (0, 10.85, -e / 2), 2.2, e + .3, .22)
    if not L:
        with m.at(0, 9.28, -e / 2): m.lathe([(.26, 0), (.23, .08), (.16, .28), (.12, .4), (0, .44)], 8, 'steel', col=HX('#6f6040')); m.tube([(-.42, .5, 0), (.42, .5, 0)], .04, 4, 'planks', caps=False, col=FUSTAF)
    m.rod((0, 11, -e / 2), (0, 12.05, -e / 2), .035, 4, 'paintmetal', col=FERRO); m.box((0, 11.7, -e / 2), (.5, .06, .06), 'paintmetal', ch=0, col=FERRO)
    # anexo de la derecha, con su cubierta a una agua y un arco oscuro
    B = (W, W + 4.4, -11.5, -4.2); cos(m, B, -.6, 2.9, 'masonry', roca, 'FRB', paso=2.2, F=dict(arcs=[(2.3, .75, .0, 1.35)], alf=False, vid=NEGRE)); q = [(B[0], 4.15, B[2] - .3), (B[0], 4.15, B[3] + .35), (B[1] + .45, 2.85, B[3] + .35), (B[1] + .45, 2.85, B[2] - .3)]; sec(m, vessant, q[2], q[3], q[0], q[1], 'tilefloor', PISSARRA)
    quads(m, [((B[0], 2.8, B[3]), (B[1], 2.8, B[3]), (B[0], 4.0, B[3]), (B[0], 4.0, B[3])), ((B[1], 2.8, B[2]), (B[0], 2.8, B[2]), (B[0], 4.0, B[2]), (B[0], 4.0, B[2])), (q[2], tuple(A(*q[2]) - A(0, .14, 0)), tuple(A(*q[1]) - A(0, .14, 0)), q[1]), (tuple(A(*q[2]) - A(0, .14, 0)), tuple(A(*q[3]) - A(0, .14, 0)), q[3], q[2])], 'masonry', roca)
    k = [A(*p) for p in q]; capa(m, k[2] * A(1, 1, 1), k[3], k[1] + (k[2] - k[1]) * .35, k[0] + (k[3] - k[0]) * .35, k[1] + (k[2] - k[1]) * .2, k[0] + (k[3] - k[0]) * .2, 1, .99, g=.36, vol=.22, nu=6, s=4); m.box((W + 3.6, 3.9, -10.4), (.8, 2.4, .8), 'masonry', ch=0, faces='xXzZY', col=GRANET * .9); coixi(m, (W + 3.6, 5.05, -10.4), .9, .9, .22)
    # tapia baja de delante, con nieve encima, y ventisqueros
    for x0, x1 in ((-9.4, -2.6), (2.9, 9.4)): m.box(((x0 + x1) / 2, .2, 5.4), (x1 - x0, 1.1, .6), 'masonry', ch=0, faces='xXzZ', col=GRANET * .85); capa(m, (x0, .75, 5.7), (x1, .75, 5.7), (x0, .8, 5.4), (x1, .8, 5.4), (x0, .75, 5.1), (x1, .75, 5.1), g=.24, vol=.08, nu=6, s=x0)
    vent(m, [(-W, -D), (-W, 0), (-1.9, 0)], .75, 1.5, s=1); vent(m, [(1.9, 0), (W, 0), (W, -4.2)], .6, 1.2, s=2); vent(m, [(B[1], -4.2), (B[1], -11.5), (W, -11.5)], .7, 1.3, s=5); vent(m, [(W, -D), (-W, -D)], .9, 1.6, s=6)
    llest(m)

def creu(m):
    """Creu d'en Riba: cruz de piedra lisa sobre un pedestal, entre bloques de esquisto."""
    c = piedra(HX('#b9b2a4'), .12, .5); L = m.lod
    for y, a, h in ((.0, 1.7, .5), (.42, 1.15, .45)): m.box((0, y, 0), (a, h, a), 'stucco', ch=.03, col=HX('#a59d8e')); 
    m.box((0, 1.2, 0), (.66, 1.2, .66), 'stucco', ch=.03, col=HX('#aea696')); m.box((0, 1.84, 0), (.82, .14, .82), 'stucco', ch=.02, col=HX('#b9b2a4'))
    quads(m, [tuple(A(*p) * A(1, 1, s) if s > 0 else A(*p) * A(1, 1, s) for p in (q if s > 0 else q[::-1])) for s in (1, -1) for q in ([(-.17, 1.9, .15), (.17, 1.9, .15), (.17, 4.3, .15), (-.17, 4.3, .15)], [(-.78, 3.22, .15), (-.17, 3.22, .15), (-.17, 3.56, .15), (-.78, 3.56, .15)], [(.17, 3.22, .15), (.78, 3.22, .15), (.78, 3.56, .15), (.17, 3.56, .15)])], 'stucco', c)
    P = [(-.17, 1.9), (.17, 1.9), (.17, 3.22), (.78, 3.22), (.78, 3.56), (.17, 3.56), (.17, 4.3), (-.17, 4.3), (-.17, 3.56), (-.78, 3.56), (-.78, 3.22), (-.17, 3.22)]
    quads(m, [((*p, .15), (*p, -.15), (*q, -.15), (*q, .15)) for p, q in zip(P, P[1:] + P[:1])], 'stucco', c)
    coixos(m, ((0, 4.29, 0), .38, .34, .12), ((-.48, 3.55, 0), .58, .33, .1), ((.48, 3.55, 0), .58, .33, .1), ((0, 1.9, .3), .8, .3, .1), ((0, .62, .72), 1.1, .3, .16))
    for i, (x, z, r, h) in enumerate(((-2.1, .3, 1.1, .6), (1.9, -1.1, 1.5, .7), (.4, -2.3, 1.2, .9), (-1.2, -1.9, .8, .6), (2.4, 1.5, .7, .6), (-2.7, 2.0, .6, .5))): roc(m, (x, .1, z), r, (1, h, .9), i)
    llest(m)

# ---------------------------------------------------------------- Albergue Pic de l'Aliga
def alberg(m):
    """Cuerpo largo de chapa azul con dos filas de buhardillas corridas, frente bajo de pilares de piedra y pinon cruzado a la izquierda."""
    L = m.lod; X0, X1, D = -21, 21, -15.6; YE, ZE = 3.35, .75; ZB, YB = -2.4, 4.75; ZR, YR = -8.2, 14.2; k = (YR - YB) / (ZB - ZR); zt = lambda y: ZB - (y - YB) / k; oc = tono(OCRE, .07, 13, .16, 2, .06); ped = tono(HX('#c9bca6'), .16, 3.3, .1, 1, .12); r = m.rng
    chapa = lambda P: BLAU * (.92 + .1 * ruido(P, 3.1, 31))[:, None]; hall = NEGRE * 1.5
    # planta baja: pilares, antepechos y cristaleras con la luz encendida
    n = 14; pas = (X1 - X0) / n; portes = (3, 9)
    if L:
        quads(m, [((X0, -.4, 0), (X1, -.4, 0), (X1, YE, 0), (X0, YE, 0))], 'masonry', ped)
        fina(quads)(m, [((X0 + i * pas + .42, .1 if i in portes else .95, .06), (X0 + (i + 1) * pas - .42, .1 if i in portes else .95, .06), (X0 + (i + 1) * pas - .42, 2.55, .06), (X0 + i * pas + .42, 2.55, .06)) for i in range(n)], 'gloss', HX('#4a4238'), em=.12)
    else:
        for i in range(n + 1): x = X0 + i * pas; m.box((np.clip(x, X0 + .4, X1 - .4), 1.45, -.2), (.8, 3.75, .5), 'masonry', ch=0, faces='xXZ', col=HX('#c9bca6') * r.uniform(.85, 1.02))
        for i in range(n):
            a, b = X0 + i * pas + .4, X0 + (i + 1) * pas - .4
            if i not in portes: m.box(((a + b) / 2, .28, -.22), (b - a, 1.36, .3), 'masonry', ch=0, faces='Z', col=HX('#bfb29c')); caixa(m, ((a + b) / 2, .98, -.1), (b - a, .08, .34), 'stucco', ch=0, faces='YZ', col=PINTA)
            y = 1.0 if i not in portes else 0; quads(m, [((a, y, -.3), (b, y, -.3), (b, 2.5, -.3), (a, 2.5, -.3))], 'gloss', CALID * .16 + VIDRE * .6, em=.10 if i % 4 != 2 else .03); m.box(((a + b) / 2, 2.72, -.12), (b - a, .46, .3), 'planks', ch=0, faces='yZ', col=FUSTAF, along=0)
            for x in ([(a + b) / 2] if i not in portes else [a + (b - a) * q for q in (.33, .5, .67)]): caixa(m, (x, (y + 2.5) / 2, -.27), (.07, 2.5 - y, .06), 'paintmetal', ch=0, faces='xXZ', col=HX('#c9ccd0') if i not in portes else BLAUF)
        quads(m, [((X0, 2.95, .02), (X1, 2.95, .02), (X1, YE + .1, .02), (X0, YE + .1, .02))], 'planks', FUSTAF * .8)
    # testeros
    for s in (-1, 1):
        x = s * (X1 - .02) if s > 0 else X0; pts = [(0, -.4), (0, YE), (ZB, YB), (ZR, YR), (D, YE), (D, -.4)]; P = [(x, y, z) for z, y in pts]
        poli(m, [(x, YE, 0), (x, YB, ZB), (x, YR, ZR), (x, YE, D)][::-1] if s > 0 else [(x, YE, 0), (x, YB, ZB), (x, YR, ZR), (x, YE, D)], 'stucco', oc)
        with m.at(x, 0, 0 if s > 0 else D, ry=s * math.pi / 2):
            muro(m, 0, -D, -.4, YE, m.q(3, 99), 'stucco' if s > 0 else 'masonry', oc if s > 0 else ped)
            for a, y, w, h in (((8.2, 9.7, .5, 1.3), (6.2, 6.0, .55, 1.3), (10.2, 6.0, .55, 1.3), (3.2, .0, .6, 2.2), (11.6, 1.0, .5, 1.2))): f = [(a - w, y, .05), (a + w, y, .05), (a + w, y + h, .05), (a - w, y + h, .05)]; fina(quads)(m, [f], 'gloss' if y else 'planks', VIDRE * .7 if y else FUSTAF); not L and y > 2 and [caixa(m, (a + q * (w + .3), y + h / 2, .06), (.55, h + .1, .06), 'planks', ch=0, faces='xXZ', col=FUSTA * .8) for q in (-1, 1)]
    with m.at(0, 0, D, ry=math.pi):
        muro(m, X0, X1, -.4, YE, m.q(5, 99), 'stucco', oc); fina(quads)(m, [((x - .5, 1.1, .05), (x + .5, 1.1, .05), (x + .5, 2.4, .05), (x - .5, 2.4, .05)) for x in np.linspace(-18, 18, 10)], 'gloss', VIDRE * .7)
    # cubierta: alero tendido de delante, faldon, dos filas de buhardillas; detras, faldon liso
    G0, G1, GX, GY = -19.4, -8.8, -14.1, 13.3  # pinon cruzado
    def pla(x0, x1, z0, y0, z1, y1, lay='corrugated', col=chapa, **q): sec(m, vessant, (x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1), lay, col, **q) if y1 > y0 else None
    XA, XB = X0 - .5, X1 + .5; BL = BLAU * 1.05
    pla(XA, XB, ZE, YE - .08, ZB, YB, col=BL); d0, d1 = -7.6, 19.6; F1, F2 = (6.55, 7.75), (9.55, 10.7)  # filas: alfeizar y dintel
    pla(XA, d0, ZB, YB, ZR, YR, col=BL); pla(d1, XB, ZB, YB, ZR, YR, col=BL); y = YB
    for a, b in (F1, F2):
        pla(d0, d1, zt(y), y, zt(a), a, col=BL); zw = zt(a); zv = zw + .75; yt = b + 1.05; quads(m, [((d0, a, zw), (d1, a, zw), (d1, b, zw), (d0, b, zw))], 'stucco', oc); pla(d0 - .25, d1 + .25, zv, b - .02, zt(yt), yt, col=BL); y = yt
        for x, s in ((d0, -1), (d1, 1)): q = [(x, a, zw), (x, b, zw), (x, yt, zt(yt)), (x, yt, zt(yt))]; quads(m, [q[::-1] if s < 0 else q], 'stucco', oc)
        quads(m, [((d0 - .25, b - .2, zv), (d1 + .25, b - .2, zv), (d1 + .25, b, zv), (d0 - .25, b, zv))], 'paintmetal', BLAUF)
        nw = 13; pw = (d1 - d0) / nw
        for i in range(nw):  # ventana y contraventana de madera, alternas
            x = d0 + (i + .5) * pw
            if L: fina(quads)(m, [((x - .62, a + .12, zw + .05), (x + .1, a + .12, zw + .05), (x + .1, b - .12, zw + .05), (x - .62, b - .12, zw + .05))], 'gloss', VIDRE * .8); fina(quads)(m, [((x + .1, a + .12, zw + .05), (x + .62, a + .12, zw + .05), (x + .62, b - .12, zw + .05), (x + .1, b - .12, zw + .05))], 'planks', FUSTA); continue
            tanca = r.random() < .22
            if not tanca: fina(quads)(m, [((x - .42, a + .12, zw + .03), (x + .42, a + .12, zw + .03), (x + .42, b - .12, zw + .03), (x - .42, b - .12, zw + .03))], 'gloss', VIDRE * .9, em=.05 * (r.random() < .4)); caixa(m, (x, (a + b) / 2, zw + .05), (.06, b - a - .24, .05), 'matte', ch=0, faces='xXZ', col=FOSCA * 1.6)
            for s in (-1, 1): w = .4; caixa(m, (x + s * (.21 if tanca else .64), (a + b) / 2, zw + .07), (w, b - a - .2, .05), 'planks', ch=0, faces='xXyYZ', col=FUSTA * r.uniform(.85, 1.08))
    pla(d0, d1, zt(y), y, ZR, YR, col=BL)
    sec(m, vessant, (XB, YE - .1, D - .55), (XA, YE - .1, D - .55), (XA, YR, ZR), (XB, YR, ZR), 'corrugated', BL)
    quads(m, [((XA, YE - .3, ZE), (XB, YE - .3, ZE), (XB, YE - .08, ZE), (XA, YE - .08, ZE)), ((XB, YE - .32, D - .55), (XA, YE - .32, D - .55), (XA, YE - .1, D - .55), (XB, YE - .1, D - .55))], 'paintmetal', BLAUF)
    for x, s in ((XB, 1), (XA, -1)):  # tapajuntas de los bordes
        E = [(ZE, YE - .08), (ZB, YB), (ZR, YR), (D - .55, YE - .1)]; Q = [((x, b[1] - .3, b[0]), (x, a[1] - .3, a[0]), (x, a[1], a[0]), (x, b[1], b[0])) for a, b in zip(E, E[1:])]; quads(m, Q if s < 0 else [q[::-1] for q in Q], 'paintmetal', BLAUF)
    if not L:  # claraboyas en el alero tendido
        for x0, x1, c in ((-19, -9.6, 8), (-6.8, 19.6, 21)):
            for i in range(c):
                a = x0 + (x1 - x0) * (i + .12) / c; b = x0 + (x1 - x0) * (i + .88) / c; f = lambda t, h: (ZE + (ZB - ZE) * t, YE - .08 + (YB - YE + .08) * t + h); (za, ya), (zb, yb) = f(.6, .07), f(.93, .07); sec(m, fina(quads), [((a, ya, za), (b, ya, za), (b, yb, zb), (a, yb, zb))], 'paintmetal', HX('#d6dade')); (za, ya), (zb, yb) = f(.63, .09), f(.90, .09); sec(m, fina(quads), [((a + .1, ya, za), (b - .1, ya, za), (b - .1, yb, zb), (a + .1, yb, zb))], 'gloss', VIDRE * 1.3)
    # pinon cruzado
    zg = -1.5; hy = lambda x: GY - (GY - 4.6) * abs(x - GX) / ((G1 - G0) / 2); W2 = (G1 - G0) / 2
    poli(m, [(GX - W2 + .3, 4.7, zg), (GX + W2 - .3, 4.7, zg), (GX, GY - .1, zg)], 'stucco', oc)
    zf = zg + 1.0
    for s in (-1, 1):
        a, b = (GX + s * (W2 + .55), 3.75, zf), (GX + s * (W2 + .55), 3.75, zt(3.75)); c, d = (GX, GY + .2, zt(GY + .2)), (GX, GY + .2, zf); q = [a, b, c, d] if s > 0 else [b, a, d, c]; sec(m, vessant, *q, 'corrugated', BL)
        q = [(GX + s * (W2 + .55), 3.75, zf), (GX, GY + .2, zf), (GX, GY - .35, zf), (GX + s * (W2 + .2), 3.75, zf)]; quads(m, [q if s > 0 else q[::-1]], 'paintmetal', BLAU * 1.15)
        q = [(GX + s * (W2 + .45), 3.72, zf), (GX, GY + .05, zf), (GX, GY + .05, zg - .2), (GX + s * (W2 + .45), 3.72, zg - .2)]; not L and quads(m, [q[::-1] if s > 0 else q], 'planks', FUSTAF * .5)
    for x, y, w, h, p in ((-1.0, 7.6, .5, 1.9, 1), (1.0, 7.6, .5, 1.9, 1), (-.5, 10.6, .3, .7, 0), (.5, 10.6, .3, .7, 0), (-3.1, 5.3, .5, .9, 1), (-.65, 5.3, .32, .9, 0), (.65, 5.3, .32, .9, 0), (3.1, 5.3, .5, .9, 1)):
        x += GX; fina(quads)(m, [((x - w, y, zg + .04), (x + w, y, zg + .04), (x + w, y + h, zg + .04), (x - w, y + h, zg + .04))], 'gloss', VIDRE * .9)
        if not L: caixa(m, (x, y + h / 2, zg + .06), (.05, h, .05), 'matte', ch=0, faces='xXZ', col=FOSCA * 1.6); p and [caixa(m, (x + s * (w + .26), y + h / 2, zg + .07), (.48, h + .1, .06), 'planks', ch=0, faces='xXyYZ', col=FUSTA * r.uniform(.85, 1.05)) for s in ((-1, 1) if y > 7 else (np.sign(x - GX),))]
    # tienda acristalada de la izquierda
    with m.at(-25.2, 0, -5):
        for s in (-1, 1): q = [(s * 3.2, 1.4, 2.2), (s * 3.2, 1.4, -4), (0, 6.6, -4), (0, 6.6, 2.6)]; sec(m, vessant, *(q if s > 0 else [q[1], q[0], q[3], q[2]]), 'corrugated', BL)
        quads(m, [((-3.1, -.4, 2), (3.1, -.4, 2), (3.1, 1.4, 2), (-3.1, 1.4, 2)), ((-3.1, -.4, -4), (-3.1, -.4, 2), (-3.1, 1.4, 2), (-3.1, 1.4, -4)), ((3.1, -.4, 2), (3.1, -.4, -4), (3.1, 1.4, -4), (3.1, 1.4, 2)), ((3.1, -.4, -4), (-3.1, -.4, -4), (-3.1, 1.4, -4), (3.1, 1.4, -4))], 'masonry', ped); poli(m, [(-3, 1.4, 1.95), (3, 1.4, 1.95), (0, 6.4, 1.95)], 'gloss', VIDRE * 1.5); poli(m, [(3, 1.4, -4), (-3, 1.4, -4), (0, 6.4, -4)], 'stucco', oc)
        if not L:
            B = lambda a, b: m.tube([(*a, 2.0), (*b, 2.0)], .05, 3, 'paintmetal', caps=False, col=HX('#dfe4ea'))
            for i in range(5): t = i / 5; y = 1.4 + 5 * t; B((-3 * (1 - t), y), (3 * (1 - t), y)); c = 5 - i; [(B((-3 * (1 - t) + 6 / 5 * j, y), (-3 * (1 - t) + 6 / 5 * (j + .5), y + 1)), B((-3 * (1 - t) + 6 / 5 * (j + 1), y), (-3 * (1 - t) + 6 / 5 * (j + .5), y + 1))) for j in range(c)]
        capa(m, (-3.2, 1.4, 2.4), (-3.2, 1.4, -4), (0, 6.6, 2.5), (0, 6.6, -4), (3.2, 1.4, 2.4), (3.2, 1.4, -4), .3, .4, g=.3, nu=4, s=2)
    quads(m, [((-22.1, -.4, -3.2), (-21, -.4, -3.2), (-21, 2.6, -3.2), (-22.1, 2.6, -3.2))], 'masonry', ped); m.box((-21.6, 2.65, -5.2), (1.4, .14, 4), 'paintmetal', ch=0, col=BLAUF)
    # chimeneas de piedra
    for x in (-7.9, 4.2): m.box((x, 14.4, ZR - .9), (1.7, 2.6, 1.1), 'masonry', ch=0, faces='xXzZ', col=HX('#c9bca6')); m.box((x, 15.78, ZR - .9), (2, .16, 1.4), 'rock', ch=0, col=PINTA * .8); coixi(m, (x, 15.85, ZR - .9), 1.95, 1.35, .3)
    # nieve gruesa: cumbrera, alero de delante (la losa grande, a punto de caer), buhardillas y faldon de atras
    capa(m, (XA, YB, ZB), (XB, YB, ZB), (XA, YR, ZR), (XB, YR, ZR), (XA, YE, D - .55), (XB, YE, D - .55), .16, .72, g=.55, nu=16, ona=.16, s=11)
    al = lambda x0, x1, t, s, g=.62, vol=.5: capa(m, (x0, YE - .08, ZE), (x1, YE - .08, ZE), (x0, YE + (YB - YE) * t, ZE + (ZB - ZE) * t), (x1, YE + (YB - YE) * t, ZE + (ZB - ZE) * t), (x0, YE + (YB - YE) * (t + .08), ZE + (ZB - ZE) * (t + .08)), (x1, YE + (YB - YE) * (t + .08), ZE + (ZB - ZE) * (t + .08)), 1, .99, g=g, vol=vol, nu=max(5, int((x1 - x0) / 1.7)), s=s)
    al(-21.5, -11.4, .52, 21); al(-10.6, 6.2, .5, 22, .7, .62); al(7.4, 21.5, .52, 23, .55, .4)
    for i, (a, b) in enumerate((F1, F2)): zw = zt(a) + .75; yt = b + 1.05; capa(m, (d0 - .25, b, zw), (d1 + .25, b, zw), (d0 - .25, b + .8, (zw + 2.2 * zt(yt)) / 3.2), (d1 + .25, b + .8, (zw + 2.2 * zt(yt)) / 3.2), (d0 - .25, yt, zt(yt)), (d1 + .25, yt, zt(yt)), 1, .99, g=.34, vol=.2, nu=14, s=31 + i)
    capa(m, (GX - W2 - .5, 3.75, zf), (GX - W2 - .5, 3.75, zt(4)), (GX, GY + .2, zf), (GX, GY + .2, ZR + 1), (GX + W2 + .5, 3.75, zf), (GX + W2 + .5, 3.75, zt(4)), .22, .34, g=.42, nu=5, s=9)
    caramells(m, (-20, YE - .3, ZE + .1), (20, YE - .3, ZE + .1), 46, .8, .05)
    vent(m, [(X0, D), (X0, -9)], .8, 1.5, s=3); vent(m, [(X1, -1), (X1, D), (X0, D)], 1.3, 2.2, s=8); vent(m, [(-28.3, -9), (-28.3, -3), (-22.4, -3)], .7, 1.2, s=4)
    for i in range(n): i not in portes and i % 3 != 1 and vent(m, [(X0 + i * pas + .1, .06), (X0 + (i + 1) * pas - .1, .06)], .42, .8, .8, s=i)
    # rotulo sobre el alero, en letras sueltas
    retol(m, "ALBERG PIC DE L'ÀLIGA", (7, 5.5, -1.7), 11.8, 1.2, BLAUF, BLANC, 'paintmetal', .62, -.03); not L and [m.box((x, 4.7, -1.85), (.08, 1, .08), 'paintmetal', ch=0, faces='xXzZ', col=FERRO) for x in (2, 7, 12)]
    llest(m)

# ---------------------------------------------------------------- cuadras
def cavall(m, x, y, z, ry, col, cap=False):
    """Cabeza y cuello de caballo que asoma por la media puerta."""
    with m.at(x, y, z, ry=ry):
        n = m.q(7, 4); c = col if not callable(col) else col
        m.tube([(0, -.55, -.75), (0, -.05, -.42), (0, .32, -.08), (0, .42, .08)], [.26, .22, .15, .13], n, 'terry', caps=False, col=c); m.tube([(0, .46, -.02), (0, .36, .16), (0, .12, .44), (0, -.02, .58), (0, -.06, .62)], [.125, .14, .10, .085, .05], n, 'terry', col=c)
        if m.lod: return
        for s in (-1, 1): m.tube([(s * .08, .5, -.03), (s * .1, .7, -.05)], [.045, .005], 4, 'terry', caps=False, col=c); m.ball((s * .115, .34, .17), .022, 5, 4, 'gloss', col=NEGRE)
        m.tube([(0, .6, -.04), (0, .5, -.22), (0, .2, -.44), (0, -.2, -.66)], [.02, .07, .08, .05], 4, 'terry', caps=False, col=HX('#2a1c14'))
        m.tube([(0, .46, .27), (0, .14, .53)], [.03, .045], 4, 'terry', caps=False, col=BLANC) if cap else None
def quadres(m):
    """Cuadra larga de revoco ocre con medias puertas y, al norte (+X), la casa amarilla con su torreta."""
    L = m.lod; oc = tono(HX('#d8c08a'), .09, 3.4, .2, 1.4, .18); gr = tono(GROC, .07, 6, .16, 1.6, .14); X0, X1, D, H = -16, 14, -8.6, 3.2
    P = [X0 + 2.2 + i * 3.65 for i in range(8)]; mig = (3,)
    with m.at(0, 0, 0):
        muro(m, X0, X1, -.5, H, m.q(2.4, 99), 'stucco', oc, [] if L else [(x - (1.4 if i in mig else .62), x + (1.4 if i in mig else .62), -.5, 2.55 if i in mig else 2.25) for i, x in enumerate(P)])
        for i, x in enumerate(P):
            w, h = (1.4, 2.55) if i in mig else (.62, 2.25)
            if L: fina(quads)(m, [((x - w, 1.15 if i not in mig else 0, .05), (x + w, 1.15 if i not in mig else 0, .05), (x + w, h, .05), (x - w, h, .05))], 'matte', NEGRE, suau=(0, -1, 0)); i not in mig and fina(quads)(m, [((x - w, 0, .05), (x + w, 0, .05), (x + w, 1.15, .05), (x - w, 1.15, .05))], 'planks', FUSTAF); continue
            quads(m, [((x - w, -.5, 0), (x - w, -.5, -.9), (x - w, h, -.9), (x - w, h, 0)), ((x + w, -.5, -.9), (x + w, -.5, 0), (x + w, h, 0), (x + w, h, -.9)), ((x - w, h, -.9), (x + w, h, -.9), (x + w, h, 0), (x - w, h, 0))], 'stucco', HX('#4a3f2c')); quads(m, [((x - w, -.5, -.9), (x + w, -.5, -.9), (x + w, h, -.9), (x - w, h, -.9))], 'matte', NEGRE, suau=(0, -1, 0))
            caixa(m, (x, h + .1, .03), (2 * w + .5, .2, .12), 'planks', ch=0, faces='xXyYZ', col=FUSTAF, along=0)
            if i in mig: [fusta(m, (x + s * (w + .72), 1.25, .1), (1.42, 2.5, .07), FUSTAF * 1.15) for s in (-1, 1)]; [m.box((x + (j - 1) * .82, .28 + (j == 1) * .0, -.35), (.78, .52, .5), 'hay', ch=.03, col=A(1.05, 1, .9)) for j in range(3)]; m.box((x + .1, .8, -.4), (.8, .5, .5), 'hay', ch=.03, col=A(1, .95, .85)); continue
            fusta(m, (x, .58, -.02), (2 * w, 1.12, .07), FUSTAF * 1.2, faces='xXYZ'); caixa(m, (x, .58, .03), (.09, 1.35, .03), 'planks', ch=0, faces='Z', col=FUSTAF * .8); fusta(m, (x - w - .62, 1.7, .08), (1.2, 1.05, .06), FUSTAF * 1.2, faces='xXyYZ')
            if i in (1, 4, 6): cavall(m, x, 1.45, -.2, (.25, -.3, .1)[(1, 4, 6).index(i)], (HX('#6a3f22'), HX('#e2dace'), HX('#3a2a20'))[(1, 4, 6).index(i)], i != 4)
    cos(m, (X0, X1, D, 0), -.5, H, 'stucco', oc, 'LB', paso=4, L=dict(rets=[(4.3, 1.1, 0, 2.3)], vid=NEGRE, creu=False)); R = teulat(m, X0, X1, D, 0, H, 1.75, .75, .5, neta=False); pinyo(m, X0, D, 0, H, 1.75, -1, 'planks', FUSTAF); capa(m, *R, g=.5, vol=.3, nu=14, s=2)
    not L and [pal(m, (x, -.1, .62), (x, 2.86, .62), .07, FUSTAF) for x in np.linspace(X0 + .3, X1 - 3, 9)]
    # casa amarilla y torreta
    B = (X1, 25, -9.4, -1.4); W = dict(rets=[(6.2, .5, 1.1, 2.4), (8.6, .5, 1.1, 2.4), (3.6, .55, 0, 2.2)]); cos(m, B, -.5, 3.9, 'stucco', gr, 'FRB', paso=3, F=W, R=dict(rets=[(2.6, .5, 1.1, 2.4), (5.4, .5, 1.1, 2.4)]))
    q = teulat(m, X1 - .5, 25, -9.4, -1.4, 3.9, 2.5, .5, .4); pinyo(m, 25, -9.4, -1.4, 3.9, 2.5, 1, 'stucco', gr); capa(m, *q, ca=.55, cb=.8, g=.4, nu=7, ona=.2, s=6)
    T = (12.6, 16.2, -5.0, -1.0); cos(m, T, 0, 6.5, 'stucco', gr, 'FRBL', paso=3, F=dict(rets=[(1.8, .4, 4.6, 5.6)]), L=dict(rets=[(2, .35, 4.6, 5.6)])); q = teulat(m, 12.6, 16.2, -5.0, -1.0, 6.5, .75, .4, .35); [pinyo(m, x, -5, -1, 6.5, .75, s, 'stucco', gr) for x, s in ((12.6, -1), (16.2, 1))]; capa(m, *q, g=.4, vol=.2, nu=3, s=4)
    vent(m, [(X0, D), (X0, -6)], .7, 1.3); vent(m, [(14.2, -1), (16.6, -1.2)], .5, 1, s=2); vent(m, [(18.6, -1.4), (25, -1.4), (25, -9.4), (X0, D - .6)], .7, 1.4, s=3)
    llest(m)
def tanca(m):
    """Valla de troncos de 3 m, con nieve en los largueros."""
    for x in (-1.5, 1.5): pal(m, (x, -.3, 0), (x, 1.2, 0), .075, HX('#8a6a48'), seg=6, caps=True); coixi(m, (x, 1.17, 0), .2, .2, .12)
    for y in (.55, .98): pal(m, (-1.55, y, .0), (1.55, y, .0), .055, HX('#9a7852'))
    if not m.lod: coixi(m, (0, 1.02, 0), 2.6, .1, .07); coixi(m, (.3, .59, 0), 1.9, .1, .05)
def bales(m):
    """Balas redondas de heno con su capa de nieve."""
    for x, z, y in ((-.75, 0, .62), (.75, .1, .62), (0, .05, 1.68)):
        with m.at(x, y, z): m.tube([(0, 0, -.6), (0, 0, .6)], .62, m.q(12, 7), 'hay', col=A(1.05, .98, .82))
    capa(m, (-.62, 1.95, -.6), (-.62, 1.95, .7), (0, 2.27, -.6), (0, 2.27, .7), (.62, 1.95, -.6), (.62, 1.95, .7), g=.2, vol=.05, nu=3); coixi(m, (-1.05, 1.1, 0), .5, 1.1, .22); coixi(m, (1.05, 1.1, .1), .5, 1.1, .22); vent(m, [(-1.4, -.6), (-1.4, .6), (1.4, .7), (1.4, -.6)], .35, .8, .8)

# ---------------------------------------------------------------- Cabana dels Pastors y parque de nieve
def pastors(m):
    """Refugio de piedra bajo y ancho, con gran tejado de losa y terraza al sol."""
    L = m.lod; ped = tono(HX('#c2b49a'), .18, 3.2, .12, 1, .14); X0, X1, D, H = -11, 9, -9, 2.7
    cos(m, (X0, X1, D, 0), -.6, H, 'masonry', ped, 'FRBL', paso=2.6, F=dict(rets=[(3, .9, .9, 2.1), (6.2, .9, .9, 2.1), (9.6, .75, 0, 2.2), (13, 1.1, .8, 2.1), (16.6, 1.1, .8, 2.1)], vid=CALID * .12 + VIDRE * .6), L=dict(rets=[(4.5, .5, 1, 2)]), R=dict(rets=[(3, .5, 1, 2), (6, .5, 1, 2)])); R = teulat(m, X0, X1, D, 0, H, 1.75, 1.3, .7); [pinyo(m, x, D, 0, H, 1.75, s, 'masonry', ped) for x, s in ((X0, -1), (X1, 1))]
    capa(m, *R, ca=.86, cb=1, g=.55, vol=.35, nu=12, ona=.1, s=1)
    q = (3.2, 7.6, -6.4, -2.6); cos(m, q, 3, 5.1, 'planks', FUSTA * .9, 'FRL', paso=9, F=dict(rets=[(x, .42, 3.9, 4.8) for x in (.7, 1.7, 2.7, 3.7)], vid=VIDRE)); r = teulat(m, q[0], q[1], q[2], q[3], 5.1, .7, .5, .4); capa(m, *r, g=.4, vol=.25, nu=4, s=5); [pinyo(m, x, q[2], q[3], 5.1, .7, s, 'planks', FUSTA * .8) for x, s in ((q[0], -1), (q[1], 1))]
    m.box((-5.6, 4.6, -5.2), (1.2, 2.6, 1), 'masonry', ch=0, faces='xXzZ', col=HX('#c2b49a') * .95); m.box((-5.6, 5.95, -5.2), (1.5, .14, 1.3), 'rock', ch=0, col=PINTA * .7); coixi(m, (-5.6, 6, -5.2), 1.4, 1.2, .26)
    not L and [pal(m, (x, -.2, 1.05), (x, 2.45, 1.05), .09, FUSTAF, seg=6) for x in (-10.6, -6, -1.4, 3.2, 8.6)]
    retol(m, 'CABANA DELS PASTORS', (-1, 2.62, 1.42), 7.6, .62, FUSTAF * .9, BLANC, th=.55, lod=False)
    vent(m, [(X0, D), (X0, 0)], .8, 1.4); vent(m, [(X1, 0), (X1, D), (X0, D)], .9, 1.8, s=3)
    llest(m)
def catifa(m):
    """Cinta cubierta: tramo de 6 m a lo largo de Z, cupula de placas translucidas sobre costillas."""
    n = m.q(9, 5); a = np.linspace(0, np.pi, n + 1); R = 1.35; f = lambda r, z: [(r * math.cos(t), .25 + r * 1.35 * math.sin(t), z) for t in a[::-1]]
    for i in range(m.q(4, 1)): w = 6 / m.q(4, 1); z0 = -3 + i * w; m.grid([f(R, z0 + w), f(R, z0)], 'gloss', col=HX('#a9bcc8') * m.rng.uniform(.85, 1.05), ao=False, double=m.lod == 0)
    if not m.lod:
        for i in range(5): z = -3 + i * 1.5; m.tube(f(R + .03, np.clip(z, -2.97, 2.97)), .035, 3, 'steel', caps=False, col=GRIS)
    for s in (-1, 1): m.box((s * 1.36, .1, 0), (.14, .7, 6), 'paintmetal', ch=0, faces='xXY', col=TARONJA if s > 0 else TARONJA * .9)
    m.box((0, .02, 0), (1.1, .2, 6), 'rubber', ch=0, faces='xXYzZ', col=A(1, 1, 1)); capa(m, (-1.0, 1.55, 3), (-1.0, 1.55, -3), (0, 2.09, 3), (0, 2.09, -3), (1.0, 1.55, 3), (1.0, 1.55, -3), .85, .9, g=.2, vol=0, nu=4, ona=.3)
def arcada(m):
    """Arco hinchable de entrada al parque."""
    n = m.q(18, 9); a = np.linspace(0, np.pi, n + 1); P = np.stack([-4.2 * np.cos(a), .2 + 4.6 * np.sin(a) ** .62, 0 * a], -1); g = m.q(3, 3); [m.tube(P[i:i + g + 1], .62, m.q(10, 6), 'plastic', caps=False, col=VERMELL if (i // g) % 2 == 0 else BLANC) for i in range(0, n, g)]
    m.box((0, 4.75, .5), (5.2, 1.0, .25), 'plastic', ch=.1, col=BLANC); text(m, 'PARC DE NEU', 0, 4.48, .64, .55, VERMELL, .17)
    for s in (-1, 1): coixi(m, (s * 4.2, -.02, 0), 2.1, 1.9, .5); not m.lod and [pal(m, (s * 4.4, 3, 0), (s * 6.6, 0, q * 1.8), .015, FERRO, 'canvas', 3) for q in (-1, 1)]
    capa(m, (-1.6, 4.95, .5), (1.6, 4.95, .5), (-1.6, 5.38, 0), (1.6, 5.38, 0), (-1.6, 4.95, -.5), (1.6, 4.95, -.5), g=.16, vol=.02, nu=4)
def iglu(m):
    """Iglu de bloques con su tunel de entrada."""
    R = 1.9; k = m.q(6, 4); Q, C = [], []; r = m.rng; m.ball((0, -.1, 0), R - .05, m.q(12, 8), m.q(8, 6), 'matte', (1, .95, 1), col=NEU * A(.55, .66, .80))
    for i in range(k):
        a0, a1 = i / k * 1.42 + .012, (i + 1) / k * 1.42 - .012; n = max(5, round(m.q(15, 9) * math.cos(a0) ** .8))
        for j in range(n):
            t0, t1 = (j + .5 * (i % 2) + .02) * TAU / n, (j + .5 * (i % 2) + .98) * TAU / n; p = R + r.uniform(0, .05); f = lambda a, t: (p * math.cos(a) * math.sin(t), p * .95 * math.sin(a) - .1, p * math.cos(a) * math.cos(t))
            if abs(math.sin((t0 + t1) / 4)) < .24 and a0 < .4: continue
            Q.append([f(a0, t0), f(a0, t1), f(a1, t1), f(a1, t0)]); C += [NEU * r.uniform(.88, 1.0)] * 4
    C = np.array(C); quads(m, Q, 'matte', lambda P: C); n = m.q(7, 5); a = np.linspace(0, np.pi, n + 1)[::-1]
    for i in range(m.q(3, 1)): z = 1.5 + i * .5; w = .5 if m.lod == 0 else 1.5; q = .8 + r.uniform(0, .03); f = lambda s, z: [(s * math.cos(t), s * 1.15 * math.sin(t), z) for t in a]; quads(m, malla([f(q, z + w - .02), f(q, z)]), 'matte', NEU * r.uniform(.9, 1)); quads(m, tira(np.array([p[:2] for p in f(.55, 0)]), np.array([p[:2] for p in f(q, 0)]), z + w - .02, z + w - .02), 'matte', NEU * .97)
    fina(relleno)(m, np.array([(.56 * math.cos(t), .64 * math.sin(t)) for t in a]), 2.6 if m.lod == 0 else 2.95, 'matte', HX('#1a2a3c'), suau=(0, -1, 0)); vent(m, [(-1.8, -.6), (-1.2, 1.3), (-.8, 2.8)], .3, .7, .8); vent(m, [(.8, 2.8), (1.2, 1.3), (1.8, -.6)], .3, .7, .8, s=2)

def _boles(m, ulls=True):
    n, k = m.q(12, 7), m.q(8, 5); m.ball((0, .52, 0), .66, n, k, 'matte', (1, .88, 1), col=NEU); m.ball((0, 1.32, 0), .46, n, k, 'matte', (1, .92, 1), col=NEU)
    not m.lod and [m.ball((0, 1.22 + i * .17, .44 - abs(i - 1) * .02), .035, 5, 4, 'matte', col=NEGRE) for i in range(3)]
def ninot(m):
    """Muneco de nieve de toda la vida: gorro, bufanda, ramas y zanahoria."""
    n, k = m.q(12, 7), m.q(8, 5); _boles(m); m.ball((0, 1.93, 0), .33, n, k, 'matte', col=NEU); m.tube([(0, 1.93, .3), (0, 1.9, .62)], [.055, .008], 5, 'plastic', caps=False, col=TARONJA)
    m.torus((0, 1.68, 0), .27, .085, m.q(12, 7), m.q(6, 4), 'terry', col=VERMELL); m.lathe([(.35, 2.02), (.35, 2.14), (.30, 2.3), (.16, 2.46), (0, 2.5)], m.q(12, 7), 'terry', col=VERMELL); m.ball((0, 2.54, 0), .09, 6, 4, 'terry', col=BLANC)
    if m.lod: return
    m.box((.17, 1.45, .40), (.15, .5, .05), 'terry', ch=.02, col=VERMELL); [m.ball((s * .12, 2.0, .295), .035, 5, 4, 'matte', col=NEGRE) for s in (-1, 1)]; [m.ball((.17 * math.sin(a), 1.88 - .12 * math.cos(a), .30 - .02 * abs(a)), .018, 4, 3, 'matte', col=NEGRE) for a in (-.9, -.45, 0, .45, .9)]
    for s in (-1, 1): m.tube([(s * .4, 1.4, 0), (s * .75, 1.62, .05), (s * 1.05, 1.9, .05)], [.03, .024, .012], 4, 'bark', col=A(.8, .7, .6)); m.tube([(s * .85, 1.72, .05), (s * 1.08, 1.7, .12)], [.016, .008], 3, 'bark', caps=False, col=A(.8, .7, .6))
def ninot_roig(m):
    """El que ha probado alguien: mordisco en la cabeza con sirope rojo, brazos de zombi y una oferta."""
    L = m.lod; _boles(m); sang, molla = HX('#7d0a0c'), HX('#b3141a'); c, R = A(0, 1.98, 0), .40; n, k = m.q(28, 9), m.q(20, 7); a = np.linspace(-np.pi / 2, np.pi / 2, k + 1); th = np.linspace(0, TAU, n + 1)
    d = np.stack(np.broadcast_arrays(np.cos(a)[:, None] * np.sin(th), np.sin(a)[:, None], np.cos(a)[:, None] * np.cos(th)), -1); P = c + d * R; C = np.broadcast_to(NEU, P.shape).copy()
    for b, q in ((A(.31, 2.22, .17), .21), (A(.16, 2.37, .10), .20), (A(.40, 2.06, .05), .17), (A(.28, 2.32, -.10), .24)):  # dentelladas: lo que cae dentro se hunde hasta el fondo de la esfera
        t = P - b; l = np.linalg.norm(t, axis=-1); w = l < q; g = (t * d).sum(-1); e = -g - np.sqrt(np.maximum(g * g - l * l + q * q, 0)); P[w] = (P + d * e[..., None])[w]; C[w] = molla
    m.grid(P, 'matte', col=C, closeu=True); m.tube([(-.05, 1.97, .35), (-.08, 1.95, .53)], [.06, .04], 6, 'plastic', col=TARONJA)  # media zanahoria
    for p, q in (([(.13, 2.20, .31), (.135, 2.08, .375), (.12, 1.93, .395)], .030), ([(.24, 2.08, .305), (.255, 1.93, .325), (.24, 1.72, .30), (.25, 1.52, .385), (.26, 1.36, .40)], .036), ([(.36, 1.93, .16), (.345, 1.82, .17), (.30, 1.68, .20)], .028)): m.tube(p, [q * .8] + [q * .75] * (len(p) - 2) + [q * 1.35], m.q(6, 3), 'gloss', col=sang)  # sirope que gotea
    if not L: m.ball((-.17, 2.10, .335), .055, 8, 6, 'gloss', col=BLANC); m.ball((-.175, 2.105, .38), .025, 6, 4, 'gloss', col=NEGRE); m.ball((.055, 2.09, .375), .032, 6, 4, 'matte', col=NEGRE); m.tube([(-.20, 1.84, .33), (-.08, 1.79, .36), (.04, 1.80, .365), (.10, 1.85, .37)], .016, 4, 'matte', col=NEGRE)
    pell = HX('#7f9070')
    for s in (-1, 1):  # brazos prestados, con las mangas rotas y la mano abierta
        e = A(s * .78, 1.62, .12); h = A(s * .98, 2.06, .2); m.tube([(s * .38, 1.42, .02), e], [.105, .10], m.q(6, 4), 'terry', col=HX('#30465e')); m.tube([e - (e - A(s * .38, 1.42, .02)) * .12, (e + h) / 2, h], [.07, .062, .048], m.q(6, 4), 'plastic', col=pell); m.tube([(s * .36, 1.40, .02), (s * .44, 1.45, .03)], [.15, .11], m.q(7, 4), 'gloss', col=sang)
        m.ball(h + A(0, .06, 0), .072, m.q(6, 4), 4, 'plastic', (1, 1.1, .6), col=pell)
        if not L: [m.tube([h + A(q * .035, .1, 0), h + A(q * .075, .21 - abs(q) * .012, .03), h + A(q * .095, .29 - abs(q) * .022, .075)], [.021, .018, .010], 4, 'plastic', caps=False, col=pell) for q in (-1.5, -.5, .5, 1.5)]; m.tube([h + A(-s * .05, .04, 0), h + A(-s * .15, .1, .04)], [.022, .013], 4, 'plastic', col=pell)
    if not L: t = np.linspace(0, TAU, 15); amunt(m, [[(q * (1 + .14 * math.sin(3 * u + i)) * math.sin(u), y, q * (1 + .14 * math.sin(3 * u + i)) * math.cos(u)) for u in t] for i, (q, y) in enumerate(((.45, .10), (.74, .045), (1.0, -.10)))], col=NEU * A(.98, .52, .52))  # nieve tenida alrededor
    with m.at(1.25, 0, .55, ry=-.2):
        pal(m, (0, -.1, 0), (0, 1.0, 0), .03, FUSTAF); fusta(m, (0, .92, .03), (1.15, .5, .04), A(1.1, .95, .8), faces='xXyYZ'); text(m, 'GUST DE', 0, .97, .055, .13, HX('#2a1712'), .18); text(m, 'MADUIXA', 0, .75, .055, .16, sang * 1.6, .2); coixi(m, (0, 1.16, .03), 1.1, .1, .08)

# ---------------------------------------------------------------- lago
def presa_casa(m):
    """Caseta de compuertas, sobre la coronacion de la presa."""
    c = tono(HX('#b8b4aa'), .12, 2.6, .3, 1, .2); cos(m, (-1.5, 1.5, -1.5, 1.5), 0, 2.5, 'concrete', lambda P: np.clip(c(P) * 1.5, 0, 1), paso=1.3, F=dict(rets=[(1.5, .45, 0, 2.0)], creu=False, vid=HX('#3c5a4a')), R=dict(rets=[(1.5, .35, 1.1, 1.8)]), L=dict(rets=[(1.5, .35, 1.1, 1.8)])); R = teulat(m, -1.5, 1.5, -1.5, 1.5, 2.5, .8, .35, .3); [pinyo(m, x, -1.5, 1.5, 2.5, .8, s, 'concrete', HX('#d5d1c6')) for x, s in ((-1.5, -1), (1.5, 1))]; capa(m, *R, g=.4, vol=.2, nu=3, s=1)
    [m.rod((x, 0, 2.1), (x, 1.15, 2.1), .05, 5, 'paintmetal', col=HX('#3f6f8a')) for x in (-.9, .9)]; [_volant(m, x, 1.2, 2.1) for x in (-.9, .9)]
    llest(m)
def _volant(m, x, y, z):
    m.torus((x, y, z), .3, .022, 12, 4, 'paintmetal', col=VERMELL); [m.rod((x - .3 * math.cos(a), y, z - .3 * math.sin(a)), (x + .3 * math.cos(a), y, z + .3 * math.sin(a)), .015, 3, 'paintmetal', caps=False, col=VERMELL) for a in (0, TAU / 4)]
def salva(m):
    """Poste con salvavidas para la punta del embarcadero."""
    pal(m, (0, -.4, 0), (0, 1.75, 0), .05, FUSTAF); m.box((0, 1.35, .07), (.8, .8, .04), 'paintwood', ch=0, faces='xXyYZ', col=BLANC); coixi(m, (0, 1.75, .06), .8, .1, .08)
    with m.at(0, 1.35, .13, rx=math.pi / 2): m.torus((0, 0, 0), .27, .065, 14, 6, 'plastic', col=VERMELL)
def barques(m):
    """Caseta de las barcas: madera oscura, tejado de pizarra y ventanilla."""
    f = tono(FUSTAF * .8, .1, 2.6, .1, 1, .1); W = dict(rets=[(1.3, .75, 1.05, 2.0), (3.1, .45, 0, 2.05)], creu=False, vid=NEGRE * 2); cos(m, (-2, 2, -3.4, 0), -.4, 2.5, 'planks', f, paso=1.9, F=W, L=dict(rets=[(1.7, .5, 1.1, 1.9)])); R = teulat(m, -2, 2, -3.4, 0, 2.5, 1.0, .5, .4); [pinyo(m, x, -3.4, 0, 2.5, 1.0, s, 'planks', FUSTAF * .8) for x, s in ((-2, -1), (2, 1))]
    capa(m, *R, ca=.9, cb=1, g=.42, vol=.22, nu=5, ona=.15, s=3); retol(m, 'BARQUES', (0, 2.36, .56), 2.5, .44, HX('#1f6d72'), BLANC, 'paintmetal', .55)
    if not m.lod:
        with m.at(-.7, 2.05, .02, rx=-1.1): fusta(m, (0, .42, .03), (1.5, .85, .05), FUSTAF)
        m.box((-.7, 1.0, .15), (1.6, .06, .3), 'planks', ch=0, col=FUSTA); [m.rod((2.12, .0, -.6 - i * .22), (2.06, 2.0, -.7 - i * .22), .02, 4, 'planks', col=FUSTA) for i in range(4)]; [m.box((2.1, .28, -.6 - i * .22), (.03, .5, .13), 'planks', ch=0, col=FUSTA) for i in range(4)]
    vent(m, [(-2, -3.4), (-2, 0)], .7, 1.1, 1.2); vent(m, [(2, 0), (2, -3.4), (-2, -3.4)], .6, 1.1, 1.2, s=2); llest(m)
def _buc(m, L, w, h, popa, col, dins, neu, y0=-.14, seg=(11, 7)):
    """Casco abierto a lo largo de Z; popa = 1 de espejo, 0 en punta. Medio hundido en el hielo y con nieve dentro."""
    n, k = m.q(*seg), m.q(6, 4); t = np.linspace(-1, 1, n); f = np.where(t < 0, 1 - popa * 0 - (1 - popa * .78) * np.abs(t) ** 2.6, 1 - np.abs(t) ** 2.4); f = np.maximum(f, .02); al = h * (1 + .32 * np.abs(t) ** 3); a = np.linspace(-np.pi / 2, np.pi / 2, k + 1)
    def cas(q, d): return np.array([[(w * f[i] * q * np.sign(s) * abs(math.sin(s)) ** .62, y0 + d + (al[i] - d) * (1 - abs(math.cos(s)) ** 1.0) if True else 0, L / 2 * t[i] * (q * .25 + .75)) for s in a] for i in range(n)])
    P = cas(1, 0); m.grid(P, 'plastic', col=col, tint=1, flip=False, double=False); Q = cas(.93, .06); m.grid(Q, 'plastic', col=dins, tint=1, flip=True)
    quads(m, [(P[i, 0], P[i + 1, 0], Q[i + 1, 0], Q[i, 0]) for i in range(n - 1)] + [(Q[i, -1], Q[i + 1, -1], P[i + 1, -1], P[i, -1]) for i in range(n - 1)], 'plastic', A(.85, .85, .8))
    popa and poli(m, [tuple(p) for p in P[0]], 'plastic', col, tint=1); z = np.linspace(-.72, .72, m.q(6, 3)); W = np.interp(z, t, f) * w * .86; m.grid([[(x * b, y0 + h * (.62 + .12 * (1 - x * x)) + .05 * math.sin(c * 7 + x), c * L / 2) for x in (-1, -.5, 0, .5, 1)] for b, c in zip(W, z)], 'matte', flip=True, col=NEU)
def canoa(m): _buc(m, 4.7, .44, .52, 0, A(.10, .42, .44), A(.16, .55, .56), 1); [m.box((0, .32, z), (.72, .035, .2), 'planks', ch=0, col=FUSTAF) for z in (-1.1, .95)]; vent(m, [(-.2, -1.9), (-.44, -.9), (-.44, .9), (-.2, 1.9)], .13, .42, .6, fons=.3); vent(m, [(.2, 1.9), (.44, .9), (.44, -.9), (.2, -1.9)], .13, .42, .6, s=2, fons=.3)
def barca(m):
    _buc(m, 3.7, .74, .62, 1, A(.86, .84, .78), A(.62, .60, .55), 1); [m.box((0, .40, z), (1.3, .045, .26), 'planks', ch=0, col=FUSTA) for z in (-.9, .35)]; vent(m, [(-.66, -1.6), (-.72, 0), (-.5, 1.3)], .16, .5, .6, fons=.35); vent(m, [(.5, 1.3), (.72, 0), (.66, -1.6)], .16, .5, .6, s=2, fons=.35)
    if not m.lod:
        for s in (-1, 1): m.rod((s * .3, .5, -1.1), (s * .75, .62, 1.3), .024, 4, 'planks', col=FUSTA); m.box((s * .82, .64, 1.6), (.15, .03, .55), 'planks', ch=0, col=FUSTA)

# ---------------------------------------------------------------- pie de pistas
def _xalet(m, x0, x1, d, h, r, front, col=FUSTA, ov=(.8, .5), laterals=None, g=.45, s=0, porta=True, pedra=.7):
    """Caseta de madera sobre zocalo de piedra, con la cumbrera a lo largo de X y su losa de nieve."""
    c = tono(col, .08, h, .1, 1, .08); W = dict(laterals or {}); cos(m, (x0, x1, -d, 0), pedra if pedra > 0 else -.4, h, 'planks', c, paso=2.4, F=dict(front), **W); R = teulat(m, x0, x1, -d, 0, h, r, ov[0], ov[1]); [pinyo(m, x, -d, 0, h, r, q, 'planks', col * .9) for x, q in ((x0, -1), (x1, 1))]
    if pedra > 0: b = tono(HX('#b8ab95'), .16, pedra, .05, 1, .1); [quads(m, [q], 'masonry', b) for q in (((x0 - .06, -.4, .06), (x1 + .06, -.4, .06), (x1 + .06, pedra, .06), (x0 - .06, pedra, .06)), ((x1 + .06, -.4, .06), (x1 + .06, -.4, -d - .06), (x1 + .06, pedra, -d - .06), (x1 + .06, pedra, .06)), ((x0 - .06, -.4, -d - .06), (x0 - .06, -.4, .06), (x0 - .06, pedra, .06), (x0 - .06, pedra, -d - .06)), ((x1 + .06, -.4, -d - .06), (x0 - .06, -.4, -d - .06), (x0 - .06, pedra, -d - .06), (x1 + .06, pedra, -d - .06)))]
    capa(m, *R, g=g, vol=.3, nu=max(4, int((x1 - x0) / 1.3)), s=s); caramells(m, (R[0][0], R[0][1] - .1, R[0][2]), (R[1][0], R[1][1] - .1, R[1][2]), int((x1 - x0) * 1.6), .4, .03); return R
def _porta(m, x, z=.0, w=.5, h=2.1, col=FOSCA * 2, vid=True):
    fina(quads)(m, [((x - w, -.2, z + .08), (x + w, -.2, z + .08), (x + w, h, z + .08), (x - w, h, z + .08))], 'planks', col); vid and fina(quads)(m, [((x - w * .6, 1.1, z + .1), (x + w * .6, 1.1, z + .1), (x + w * .6, h - .25, z + .1), (x - w * .6, h - .25, z + .1))], 'gloss', VIDRE)
def escola(m):
    """Escuela de esqui: caseta con porche, tablon de clases y esquis en la pared."""
    _xalet(m, -3.6, 3.6, 5, 2.7, 1.7, dict(rets=[(1.4, .7, 1.1, 2.1), (5.8, .8, 1.1, 2.1)], vid=CALID * .12 + VIDRE * .7), ov=(1.5, .5), laterals=dict(L=dict(rets=[(2.5, .5, 1.1, 2.1)]), R=dict(rets=[(2.5, .5, 1.1, 2.1)])), s=1); _porta(m, 0); [pal(m, (x, -.2, 1.25), (x, 2.0, 1.25), .08, FUSTAF, seg=6) for x in (-3.5, 3.5)]
    retol(m, "ESCOLA D'ESQUÍ", (0, 2.02, 1.98), 5.2, .62, VERMELL, BLANC, 'paintmetal', .55)
    if not m.lod: [_esqui(m, (-3.72, .1 + i % 2 * .05, -1.0 - i * .38), math.pi / 2 * -1, c) for i, c in enumerate((VERMELL, HX('#e9e23a'), HX('#2aa1c9'), BLANC))]
    vent(m, [(-3.6, -5), (-3.6, -2.6)], .6, 1.1); vent(m, [(3.6, 0), (3.6, -5), (-3.6, -5)], .7, 1.2, s=3); llest(m)
def _esqui(m, p, ry, col, l=1.68, rz=0):
    """Un esqui de pie, con la punta arriba."""
    with m.at(*p, ry=ry, rz=rz): m.box((0, l / 2, 0), (.095, l, .02), 'plastic', ch=0, faces='xXzZ', col=col); m.quad((-.047, l, .01), (.047, l, .01), (.02, l + .16, .08), (-.02, l + .16, .08), layer='plastic', col=col, double=True); m.lod == 0 and m.box((0, l * .47, .05), (.08, .3, .07), 'plastic', ch=0, faces='xXyYZ', col=NEGRE * 2)
def taquilla(m):
    """Taquilla de forfaits: ventanilla, visera y tablon."""
    _xalet(m, -1.7, 1.7, 2.8, 2.45, .95, dict(rets=[(1.7, .75, 1.05, 1.85)], creu=False, vid=CALID * .15 + VIDRE * .6), ov=(.75, .35), g=.4, s=4); m.box((0, 1.0, .2), (1.9, .07, .4), 'planks', ch=0, col=FUSTA); retol(m, 'FORFETS', (0, 2.16, 1.2), 2.7, .5, HX('#1f58a8'), BLANC, 'paintmetal', .56)
    if not m.lod: fina(quads)(m, [((-1.55, 1.0, .1), (-1.0, 1.0, .1), (-1.0, 1.8, .1), (-1.55, 1.8, .1))], 'plastic', BLANC); [caixa(m, (-1.27, 1.12 + i * .15, .11), (.42, .05, .02), 'plastic', ch=0, faces='Z', col=c) for i, c in enumerate((HX('#2aa04a'), HX('#2a62c0'), VERMELL, NEGRE))]
    vent(m, [(1.7, 0), (1.7, -2.8), (-1.7, -2.8), (-1.7, 0)], .5, 1); llest(m)
def bar(m):
    """Bar de pistas: cristalera, tarima baja y tejado que la cubre a medias."""
    R = _xalet(m, -5, 5, 6, 2.9, 2.2, dict(rets=[(1.7, 1.1, .75, 2.3), (4.3, 1.1, .75, 2.3), (8.5, 1.0, .75, 2.3)], vid=CALID * .2 + VIDRE * .6), ov=(1.9, .6), laterals=dict(R=dict(rets=[(1.8, .7, .9, 2.2), (4.2, .7, .9, 2.2)]), L=dict(rets=[(3, .7, .9, 2.2)])), g=.55, s=6); _porta(m, 1.6, w=.6)
    [pal(m, (x, -.2, 1.65), (x, 2.05, 1.65), .09, FUSTAF, seg=6) for x in (-4.9, 4.9)]; retol(m, 'BAR LA MARMOTA', (0, 2.0, 2.42), 6.2, .7, FOSCA * 1.4, HX('#f0c65a'), 'planks', .56); m.box((-3.4, 4.9, -4), (.8, 2.2, .8), 'masonry', ch=0, faces='xXzZ', col=HX('#b8ab95')); m.box((-3.4, 6.02, -4), (1.05, .12, 1.05), 'rock', ch=0, col=PINTA * .7); coixi(m, (-3.4, 6.07, -4), 1, 1, .2)
    vent(m, [(5, 0), (5, -6), (-5, -6), (-5, 0)], .8, 1.4, s=2); llest(m)

# ---------------------------------------------------------------- puestos de la recta
def _parada(m, c1, c2, nom, tcol=BLANC):
    """Quiosco de madera de 2,8 x 2 m con toldo a rayas y mostrador."""
    L = m.lod; f = tono(FUSTA, .1, 2.4, .1, 1, .12); W = 1.4; cos(m, (-W, W, -1.9, 0), -.1, 1.05, 'planks', f, paso=2); cos(m, (-W, W, -1.9, 0), 1.05, 2.4, 'planks', f, 'RBL', paso=3); m.box((0, 1.09, .08), (2 * W + .2, .07, .5), 'planks', ch=0, col=FUSTAF, along=0)
    quads(m, [((-W, 1.05, -1.2), (W, 1.05, -1.2), (W, 2.4, -1.2), (-W, 2.4, -1.2))], 'planks', FUSTAF * .55, em=.0); [m.box((s * (W - .05), 1.75, -.02), (.12, 1.35, .12), 'planks', ch=0, faces='xXzZ', col=FUSTAF) for s in (-1, 1)]; quads(m, [((-W + .1, 2.32, -.2), (-W + .1, 2.32, -1.1), (W - .1, 2.32, -1.1), (W - .1, 2.32, -.2))], 'gloss', CALID, em=1.2) if not L else None
    n = m.q(8, 4); xs = np.linspace(-W - .15, W + .15, n + 1)
    for i in range(n): c = c1 if i % 2 == 0 else c2; a, b = xs[i], xs[i + 1]; sec(m, quads, [((a, 2.12, .95), (b, 2.12, .95), (b, 2.55, 0), (a, 2.55, 0))], 'canvas', c); quads(m, [((a, 1.88, .97), (b, 1.88, .97), (b, 2.12, .95), (a, 2.12, .95))], 'canvas', c); L or quads(m, [((b, 2.1, .94), (a, 2.1, .94), (a, 2.52, 0), (b, 2.52, 0))], 'canvas', c * .5)
    m.box((0, 2.5, -.95), (2 * W + .5, .14, 2.2), 'planks', ch=0, col=FUSTAF, along=0); capa(m, (-W - .22, 2.57, .1), (W + .22, 2.57, .1), (-W - .22, 2.6, -.95), (W + .22, 2.6, -.95), (-W - .22, 2.57, -2), (W + .22, 2.57, -2), g=.34, vol=.14, nu=4, s=2)
    retol(m, nom, (0, 3.08, .02), 2.7 if len(nom) > 6 else 2.3, .52, c1 * .85, tcol, 'planks', .58)
def crepes(m):
    _parada(m, VERMELL, BLANC, 'CREPS')
    with m.at(.95, 2.86, -1.05, rz=-.12):  # crep gigante de cucurucho, con chocolate
        n = m.q(9, 5); m.lathe([(.06, 0), (.24, .5), (.42, 1.05)], n, 'canvas', col=HX('#e8bd72')); a = np.linspace(0, TAU, n + 1); m.grid([[(.42 * math.cos(t), 1.05 + .06 * math.sin(3 * t), .42 * math.sin(t)) for t in a], [(.2 * math.cos(t), 1.2, .2 * math.sin(t)) for t in a], [(0, 1.26, 0)] * (n + 1)], 'gloss', flip=True, col=HX('#4a2412'))
        if not m.lod: m.grid([[(.40 * math.cos(t) + .1, 1.04 + .35 * math.sin(t * .5 + .3), .3 * math.sin(t)) for t in np.linspace(.2, 2.9, 7)], [(.44 * math.cos(t) + .16, 1.32 + .25 * math.sin(t * .5 + .3), .34 * math.sin(t)) for t in np.linspace(.2, 2.9, 7)]], 'canvas', double=True, col=HX('#efc984')); [m.ball((.2 * math.cos(a), 1.24, .2 * math.sin(a)), .09, 6, 5, 'gloss', col=HX('#b9101c')) for a in (.4, 2.4, 4.4)]
    if not m.lod: m.lathe([(.27, 1.13), (.28, 1.2), (0, 1.2)], 12, 'steel', col=NEGRE * 4); m.ball((-.85, 1.25, .1), .1, 6, 5, 'gloss', (1, 1.5, 1), col=HX('#4a2412')); m.box((.75, 1.18, .1), (.3, .12, .25), 'canvas', ch=.02, col=HX('#efc984'))
    llest(m, False)
def xocolata(m):
    _parada(m, HX('#7a4322'), HX('#f0dcb8'), 'XOCOLATA')
    with m.at(-.85, 2.86, -1.05):  # taza gigante, con su nata y su melindro
        n = m.q(14, 7); m.lathe([(.34, 0), (.46, .1), (.52, .45), (.54, .9), (.49, .9), (.47, .78)], n, 'gloss', col=VERMELL); m.lathe([(.48, .8), (.0, .84)], n, 'gloss', col=HX('#3c1c0e')); m.lathe([(.36, .82), (.33, .96), (.2, 1.06), (.12, 1.2), (0, 1.27)], m.q(9, 5), 'matte', col=NEU)
        with m.at(-.5, .46, 0, rx=math.pi / 2): m.torus((0, 0, 0), .25, .06, m.q(10, 6), m.q(6, 4), 'gloss', col=VERMELL)
        m.tube([(.2, .8, -.1), (.44, 1.5, -.2)], .085, m.q(6, 4), 'canvas', col=HX('#e2a85c')); fina(quads)(m, [((x - .05, y - .05, z), (x + .05, y - .05, z), (x + .05, y + .05, z), (x - .05, y + .05, z)) for x, y, z in ((0, .5, .54), (0, .72, .555), (0, .28, .53), (.19, .6, .51), (-.19, .6, .51), (.19, .4, .50), (-.19, .4, .50))], 'matte', BLANC)
    if not m.lod: m.lathe([(.2, 1.13), (.22, 1.5), (.12, 1.6), (0, 1.62)], 10, 'steel', col=A(1.1, .7, .45)); [m.lathe([(.05, 1.13), (.06, 1.27), (0, 1.25)], 7, 'gloss', col=VERMELL) for _ in (0,)]; [_tassa(m, x, 1.13, .2) for x in (-.9, -.65, .75, 1.0)]
    llest(m, False)
def _tassa(m, x, y, z):
    with m.at(x, y, z): m.lathe([(.05, 0), (.065, .14), (.05, .125), (0, .12)], 7, 'gloss', col=VERMELL)

# ---------------------------------------------------------------- maquinas
def roda(m, x, y, z, r, w, col=GRIS):
    """Rueda con el eje en X."""
    n = m.q(12, 7); a = np.linspace(0, TAU, n + 1); f = lambda q, X: [(X, y + q * math.cos(t), z + q * math.sin(t)) for t in a]; s = 1 if x > 0 else -1; A0, A1 = x - w / 2, x + w / 2
    m.grid([f(r, A0), f(r, A1)], 'rubber', flip=False, col=A(1.6, 1.6, 1.6), N=[[(0, math.cos(t), math.sin(t)) for t in a]] * 2); o = A1 if s > 0 else A0; q = f(r, o)[:-1]; poli(m, q if s > 0 else q[::-1], 'rubber', A(1.3, 1.3, 1.3)); q = f(r * .58, o + s * .015)[:-1]; poli(m, q if s > 0 else q[::-1], 'steel', col)
def ratrac(m):
    """Pisapistas grande: cabina de cristal, dos orugas anchas, pala delante y fresa detras."""
    L = m.lod; V = HX('#c3141c'); G = GRIS * .55
    for s in (-1, 1):
        x = s * 1.42; n = m.q(6, 4); a0 = [(1.75 + .52 * math.cos(t), .55 + .52 * math.sin(t)) for t in np.linspace(-np.pi / 2, np.pi / 2, n)] + [(-2.35 + .52 * math.cos(t), .55 + .52 * math.sin(t)) for t in np.linspace(np.pi / 2, 3 * np.pi / 2, n)]; prisma(m, a0, .66, 'rubber', A(1.5, 1.5, 1.5), True, x, 'matte', NEGRE * 1.6)
        if L: continue
        P = np.array(a0 + a0[:1]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for d in np.arange(.1, l[-1], .42):  # tacos de aluminio
            p = A(np.interp(d, l, P[:, 0]), np.interp(d, l, P[:, 1])); q = A(np.interp(d + .05, l, P[:, 0]), np.interp(d + .05, l, P[:, 1])); t = nrm(q - p); o = A(t[1], -t[0]) * .08; u = [p + t * .04, p + t * .02 + o, p - t * .02 + o, p - t * .04]; quads(m, [((x - .68, u[i][1], u[i][0]), (x + .68, u[i][1], u[i][0]), (x + .68, u[i + 1][1], u[i + 1][0]), (x - .68, u[i + 1][1], u[i + 1][0]))[::-1] for i in range(3)], 'steel', GRIS * 1.1, ao=False)
        for z in (-2.3, -1.3, -.3, .7, 1.7): b = np.linspace(0, TAU, 9)[:-1]; q = [(x + s * .675, .55 + .33 * math.sin(t), z + .33 * math.cos(t)) for t in b]; poli(m, q[::-1] if s > 0 else q, 'steel', G)
        for i in range(2): m.box((x, 1.13, -1.6 + i * 2.2), (1.3, .07, 1.5), 'paintmetal', ch=0, faces='xXyYzZ', col=NEGRE * 2.4)
    prisma(m, [(2.1, .45), (2.35, .8), (2.3, 1.15), (-2.9, 1.15), (-2.9, .5)], .76, 'paintmetal', V)
    m.box((0, 1.4, -1.35), (2.5, .5, 2.9), 'paintmetal', ch=.05, col=V); m.box((-.6, 1.92, -1.9), (1.1, .56, 1.2), 'paintmetal', ch=.05, col=V * .9); m.box((.7, 1.75, -1.5), (.8, .22, 1.5), 'louver', ch=0, col=NEGRE * 3)
    cab = lambda y: 1.18 if y < 1.9 else 1.18 - (y - 1.9) * .16; C = [(1.95, 1.15), (2.15, 1.7), (1.35, 2.92), (-.1, 2.98), (-.35, 1.7), (-.3, 1.15)]; prisma(m, C, cab, 'gloss', HX('#141b22')); prisma(m, [(2.0, 1.12), (2.2, 1.62), (2.12, 1.74), (-.38, 1.74), (-.34, 1.12)], 1.2, 'paintmetal', V)
    prisma(m, [(1.5, 2.86), (1.42, 3.06), (-.15, 3.1), (-.2, 2.92)], 1.1, 'paintmetal', V)
    if not L:
        for s in (-1, 1): m.tube([(s * 1.2, 1.72, 2.12), (s * 1.02, 2.92, 1.35)], .05, 4, 'paintmetal', caps=False, col=V); m.tube([(s * 1.2, 1.72, .75), (s * 1.02, 2.96, .7)], .045, 4, 'paintmetal', caps=False, col=V); m.box((s * 1.45, 2.3, 1.75), (.2, .4, .08), 'gloss', ch=0, col=NEGRE * 2); m.rod((s * 1.15, 2.3, 1.75), (s * 1.4, 2.3, 1.75), .02, 3, 'steel', caps=False)
        [m.box((x, 3.17, 1.4), (.24, .16, .1), 'gloss', ch=.02, col=A(1, .95, .8), em=.9) for x in (-.85, -.5, .5, .85)]
    for x in (-.8, .8): m.lathe([(.08, 3.08), (.08, 3.26), (.04, 3.31), (0, 3.32)], m.q(7, 4), 'gloss', col=A(1, .42, .02), em=1.6) if x > 0 else None
    # pala curvada con sus brazos, y fresa con faldon
    B = [(3.05, .12), (2.86, .35), (2.82, .75), (2.95, 1.12), (3.1, 1.2)]; m.grid([[(x, y, z + .22 * (abs(x) > 2.3)) for x in (-2.75, -2.3, 2.3, 2.75)] for z, y in B], 'paintmetal', double=True, flip=True, col=V); m.box((0, 1.2, 3.08), (4.6, .06, .08), 'steel', ch=0, col=G); [m.tube([(s * .55, .62, 2.0), (s * .75, .55, 2.85)], .09, 4, 'paintmetal', caps=False, col=G) for s in (-1, 1)]; coixi(m, (.3, .02, 3.3), 3.9, .8, .42)
    m.tube([(-2.5, .5, -3.6), (2.5, .5, -3.6)], .3, m.q(8, 5), 'paintmetal', col=V); m.box((0, .24, -4.05), (5.1, .06, .8), 'rubber', ch=0, col=A(1.2, 1.2, 1.2)); [m.tube([(s * .5, .8, -2.8), (s * .6, .6, -3.55)], .08, 4, 'paintmetal', caps=False, col=G) for s in (-1, 1)]; m.rod((0, 1.6, -2.7), (0, 1.0, -3.5), .05, 4, 'steel') if not L else None
    llest(m, False)
def llevaneus(m):
    """Camion quitanieves naranja: cuna delante, tolva de sal detras."""
    L = m.lod; T = HX('#ef7a12'); G = NEGRE * 2.5
    m.box((0, .82, -.6), (1.0, .3, 6.6), 'paintmetal', ch=0, col=G); C = [(2.95, .7), (3.02, 1.55), (2.72, 2.72), (2.55, 2.82), (1.1, 2.82), (1.0, .7)]; f = lambda y: 1.2 if y < 1.7 else 1.2 - (y - 1.7) * .1
    prisma(m, C, f, 'paintmetal', T); q = lambda y: 2.95 - (y - 1.55) * .256 + .07; fina(quads)(m, [((-1.02, 1.68, q(1.68) + .02), (1.02, 1.68, q(1.68) + .02), (.96, 2.55, q(2.55) + .02), (-.96, 2.55, q(2.55) + .02))], 'gloss', VIDRE * .7)
    for s in (-1, 1): p = [(s * 1.215, 1.62, 2.72), (s * 1.215, 1.62, 1.5), (s * 1.13, 2.5, 1.5), (s * 1.13, 2.5, 2.52)]; fina(poli)(m, p if s > 0 else p[::-1], 'gloss', VIDRE * .7); [roda(m, s * 1.02, .52, z, .52, .34) for z in (1.95, -1.9, -3.05)]; m.box((s * 1.1, 1.12, -2.45), (.42, .06, 2.7), 'rubber', ch=0, col=A(1.4, 1.4, 1.4))
    H = [(-.1, 1.2), (.35, 2.45), (-3.9, 2.45), (-3.6, 1.2)]; prisma(m, H[::1], lambda y: 1.18 if y > 2 else .8, 'paintmetal', T); capa(m, (-1.05, 2.42, .2), (-1.05, 2.42, -3.7), (0, 2.62, .2), (0, 2.62, -3.7), (1.05, 2.42, .2), (1.05, 2.42, -3.7), .99, .99, g=.2, nu=5, ona=.1)
    m.box((0, .8, -4.0), (.9, .7, .5), 'steel', ch=0, col=GRIS)
    for i in range(m.q(10, 4)): w = 2.36 / m.q(10, 4); caixa(m, (-1.18 + (i + .5) * w, 1.02, -3.72), (w, .22, .05), 'paintmetal', ch=0, faces='zyY', col=VERMELL if i % 2 else BLANC)
    # cuna: dos alas curvadas
    for s in (-1, 1): P = [[(s * x, y, 4.75 - x * .62 + .26 * ((y - .75) / .7) ** 2 * (1 - x / 3)) for x in ((0, .8, 1.6) if not L else (0, 1.6))] for y in ((.08, .4, .8, 1.2, 1.42) if not L else (.08, .8, 1.42))]; m.grid(P, 'paintmetal', double=True, flip=s < 0, col=T); m.tube([(s * .4, .8, 2.9), (s * .7, .7, 4.2)], .07, 4, 'paintmetal', caps=False, col=G)
    m.lathe([(.09, 2.82), (.09, 3.02), (.04, 3.08), (0, 3.09)], m.q(7, 4), 'gloss', col=A(1, .42, .02), em=1.6)
    if not L: [m.box((s * .9, 1.15, 3.02), (.34, .2, .06), 'gloss', ch=.02, col=A(1, .97, .85), em=.6) for s in (-1, 1)]; m.box((0, 1.15, 3.0), (1.2, .28, .06), 'louver', ch=0, col=NEGRE * 3); m.box((0, .62, 2.98), (2.3, .3, .14), 'paintmetal', ch=.03, col=G); [(m.box((s * 1.4, 2.0, 2.75), (.2, .5, .1), 'gloss', ch=0, col=NEGRE * 2), m.rod((s * 1.15, 2.2, 2.7), (s * 1.36, 2.2, 2.75), .02, 3, 'steel', caps=False)) for s in (-1, 1)]; coixi(m, (0, 2.8, 1.8), 2.0, 1.2, .16)
    llest(m, False)
def cotxe(m):
    """Coche aparcado de hace dias: se ven los costados y poco mas."""
    L = m.lod; f = lambda y: .86 if y < .85 else .86 - (y - .85) * .30; S = [(2.05, .28), (2.12, .6), (1.95, .82), (1.05, .95), (.35, 1.42), (-1.1, 1.46), (-1.85, 1.02), (-2.02, .9), (-2.08, .3)]; prisma(m, S, f, 'paintmetal', A(1, 1, 1), tint=1); G = NEGRE * 2
    for s in (-1, 1):
        w = lambda y: s * (f(y) + .012); p = [(w(.95), .95, .85), (w(.95), .95, -.35), (w(1.36), 1.36, -.35), (w(1.36), 1.36, .32)]; q = [(w(.95), .95, -.43), (w(.99), .99, -1.55), (w(1.36), 1.36, -1.05), (w(1.36), 1.36, -.43)]; [fina(poli)(m, u if s > 0 else u[::-1], 'gloss', VIDRE * .6) for u in (p, q)]; [roda(m, s * .78, .3, z, .32, .2) for z in (1.3, -1.35)]
        if not L: m.box((s * .62, .68, 2.06), (.36, .16, .08), 'gloss', ch=.02, col=A(.9, .92, .92)); m.box((s * .68, .74, -2.05), (.26, .2, .06), 'gloss', ch=.02, col=HX('#a01010')); m.box((s * .98, .98, .72), (.2, .14, .1), 'paintmetal', ch=.03, col=A(1, 1, 1), tint=1); caixa(m, (s * .872, .78, -.55), (.02, .03, .16), 'steel', ch=0, faces='xXyYzZ'); caixa(m, (s * .868, .6, -.38), (.015, .55, .015), 'matte', ch=0, faces='xX', col=NEGRE)
    not L and (m.box((0, .34, 2.1), (1.5, .16, .08), 'plastic', ch=0, col=G), m.box((0, .36, -2.08), (1.5, .16, .08), 'plastic', ch=0, col=G), fina(quads)(m, [((-.26, .46, 2.15), (.26, .46, 2.15), (.26, .57, 2.15), (-.26, .57, 2.15))], 'plastic', BLANC))
    # manto: sigue el perfil del coche y cuelga por los lados
    Z = [(2.14, .74, .02), (2.02, .84, .16), (1.5, .9, .30), (.95, .98, .34), (.25, 1.42, .34), (-.4, 1.46, .40), (-1.1, 1.46, .36), (-1.8, 1.04, .30), (-2.0, .92, .18), (-2.12, .82, .0)]; Z = Z if not L else Z[::3]; U = (-1.04, -.92, -.45, 0, .45, .92, 1.04) if not L else (-1.02, -.5, .5, 1.02)
    m.grid([[(u * f(y) * 1.0, y + g * (1 - .12 * u * u) * (1 + .18 * float(ruido(A([u * 1.1, z, 2.]), .8))) - (.14 if abs(u) > 1 else 0) - (g * .55 if abs(u) > 1 else 0), z) for u in U] for z, y, g in Z], 'matte', col=NEU); vent(m, [(-.8, -2.1), (-.86, 0), (-.86, 2.0), (.86, 2.0), (.86, 0), (.8, -2.1)], .36, .85, .8, s=1, fons=.62)
def moto(m):
    """Moto de nieve."""
    L = m.lod; G = NEGRE * 2; prisma(m, [(1.15, .32), (1.32, .55), (1.05, .74), (.45, .98), (.1, .9), (0, .32)], lambda y: .36 if y < .7 else .28, 'gloss', A(1, 1, 1), tint=1); prisma(m, [(.1, .34), (.1, .78), (-.35, .72), (-1.15, .78), (-1.3, .7), (-1.2, .5), (-1.1, .34)], .2, 'canvas', G)
    prisma(m, [(.35, .02), (.5, .2), (.3, .36), (-1.2, .36), (-1.5, .24), (-1.45, .06), (-1.3, 0)], .2, 'rubber', A(1.4, 1.4, 1.4)); m.box((0, .37, -.5), (.86, .05, 1.5), 'paintmetal', ch=0, col=G); m.box((0, .5, -1.42), (.44, .1, .3), 'plastic', ch=0, col=A(1, 1, 1), tint=1)
    p = [(-.3, .92, .62), (.3, .92, .62), (.22, 1.28, .3), (-.22, 1.28, .3)]; quads(m, [p, [(x, y - .01, z - .015) for x, y, z in p[::-1]]], 'gloss', VIDRE * 1.2); m.tube([(-.36, 1.06, .02), (0, 1.0, .16), (.36, 1.06, .02)], .02, 4, 'rubber', col=A(2, 2, 2))
    for s in (-1, 1): m.box((s * .46, .06, 1.0), (.13, .035, 1.0), 'plastic', ch=0, col=G); m.quad((s * .46 - .065, .07, 1.5), (s * .46 + .065, .07, 1.5), (s * .46 + .04, .25, 1.72), (s * .46 - .04, .25, 1.72), layer='plastic', col=G, double=True); m.tube([(s * .3, .5, .85), (s * .46, .1, 1.02)], .03, 4, 'steel', caps=False); L or m.box((s * .17, .68, 1.17), (.18, .09, .1), 'gloss', ch=.02, col=A(1, .97, .85), em=.4)
    coixi(m, (0, .74, -.55), .36, .9, .1)
def esquiera(m):
    """Soporte de esquis con sus pares y bastones."""
    L = m.lod; [pal(m, (s * 1.35, -.1, 0), (s * 1.35, 1.15, 0), .05, FUSTAF, seg=5) for s in (-1, 1)]; [m.box((0, y, z), (2.9, .07, .07), 'planks', ch=0, faces='xXyYzZ', col=FUSTAF, along=0) for y, z in ((1.05, .08), (.45, .1))]; r = m.rng; C = [VERMELL, HX('#e9e23a'), HX('#2aa1c9'), BLANC, HX('#35a853'), HX('#e27a1e'), NEGRE * 4]
    for i in range(m.q(8, 5)): x = -1.15 + i * m.q(.33, .56); c = C[int(r.integers(7))]; [_esqui(m, (x + q * .055, .02, .16 + r.uniform(0, .03)), 0, c, 1.62 + r.uniform(-.1, .14), r.uniform(-.05, .05)) for q in ((-1, 1) if not L else (0,))]; L or (i % 2 == 0 and m.rod((x + .16, .05, .2), (x + .13, 1.25, .16), .012, 3, 'steel', caps=False, col=C[(i + 2) % 7]))
def esquis(m):
    """Un par clavado en la nieve, con los bastones."""
    c = A(1, 1, 1)
    for s, rz in ((-.09, .10), (.09, -.13)):
        with m.at(s, -.25, 0, rz=rz): m.box((0, .92, 0), (.1, 1.84, .022), 'plastic', ch=0, faces='xXzZ', col=c, tint=1); m.quad((-.05, 1.84, .011), (.05, 1.84, .011), (.02, 2.0, .09), (-.02, 2.0, .09), layer='plastic', col=c, tint=1, double=True); m.box((0, .95, .05), (.085, .32, .08), 'plastic', ch=0, faces='xXyYZ', col=NEGRE * 2)
    for s, rz in ((-.34, .06), (.36, -.09)):
        with m.at(s, -.1, .1, rz=rz): m.rod((0, 0, 0), (0, 1.25, 0), .011, 3, 'steel', caps=False, col=GRIS); m.rod((0, 1.12, 0), (0, 1.27, 0), .022, 4, 'rubber', col=A(2, 2, 2))
    m.ball((0, -.06, .02), .42, m.q(8, 5), 4, 'matte', (1, .42, .8), col=NEU)
def trineu(m):
    """Trineo de madera."""
    c = A(1.05, .82, .55)
    for s in (-1, 1): m.tube([(s * .22, .03, -.5), (s * .22, .03, .35), (s * .22, .1, .55), (s * .22, .3, .62)], .018, 4, 'planks', col=VERMELL)
    [m.box((x, .24, 0), (.085, .025, 1.1), 'planks', ch=0, col=c) for x in (-.2, -.1, 0, .1, .2)]; [m.box((0, .2, z), (.5, .04, .05), 'planks', ch=0, col=c) for z in (-.4, .35)]; [m.rod((s * .22, .03, z), (s * .2, .2, z), .014, 3, 'planks', caps=False, col=VERMELL) for s in (-1, 1) for z in (-.4, .35)]
def plat(m):
    """Trineo de plastico de plato."""
    m.lathe([(0, .04), (.3, .05), (.42, .12), (.46, .2), (.44, .2), (.38, .13), (.28, .085), (0, .075)], m.q(12, 7), 'gloss', sharp=2, col=A(1, 1, 1), tint=1); [m.box((s * .43, .21, 0), (.05, .03, .16), 'plastic', ch=0, col=NEGRE * 2) for s in (-1, 1)]
def gandula(m):
    """Tumbona de lona."""
    c = FUSTA; [m.rod((s * .29, .02, .5), (s * .29, .95, -.45), .022, 4, 'planks', caps=False, col=c) for s in (-1, 1)]; [m.rod((s * .25, .02, -.4), (s * .25, .55, .42), .02, 4, 'planks', caps=False, col=c) for s in (-1, 1)]; m.rod((-.3, .95, -.45), (.3, .95, -.45), .02, 4, 'planks', col=c); m.rod((-.27, .5, .42), (.27, .5, .42), .02, 4, 'planks', col=c)
    P = [(.5, .42), (.36, .24), (.24, .02), (.42, -.22), (.94, -.45)]; m.grid([[(x, y, z) for x in (-.23, .23)] for y, z in P], 'canvas', double=True, col=A(1, 1, 1), tint=1); m.lod or m.grid([[(x, y + .02, z) for x in (-.05, .05)] for y, z in P], 'canvas', col=BLANC)
def taula(m):
    """Mesa de merendero de madera gruesa, con su cojin de nieve en un banco."""
    c = FUSTAF * 1.15; m.box((0, .74, 0), (1.9, .07, .78), 'planks', ch=0, col=c, along=0); [m.box((0, .44, s * .72), (1.9, .06, .28), 'planks', ch=0, col=c, along=0) for s in (-1, 1)]; [(m.rod((x, 0, -.72), (x, .72, .2), .045, 4, 'planks', caps=False, col=c), m.rod((x, 0, .72), (x, .72, -.2), .045, 4, 'planks', caps=False, col=c)) for x in (-.75, .75)]; coixi(m, (0, .47, -.72), 1.8, .26, .16); coixi(m, (.35, .775, .1), 1.05, .5, .12)
def pal_neu(m):
    """Baliza de nieve: vara oscura con la punta naranja y una banda reflectante."""
    m.tube([(0, -.6, 0), (0, 2.3, 0)], .035, m.q(5, 3), 'planks', caps=False, col=HX('#2b2622')); m.tube([(0, 2.3, 0), (0, 3.05, 0)], .042, m.q(5, 3), 'paintmetal', col=TARONJA * 1.1); m.tube([(0, 2.05, 0), (0, 2.22, 0)], .040, m.q(5, 3), 'gloss', caps=False, col=BLANC); m.lod or m.ball((0, -.02, 0), .28, 7, 4, 'matte', (1, .5, 1), col=NEU); m.ball((0, 3.08, 0), .075, 5, 4, 'matte', (1, .8, 1), col=NEU)
def senyal_neu(m):
    """Senal de peligro enterrada: solo asoma la punta."""
    t = lambda k, z, y=.0: [(-.62 * k, y - .28 + (1 - k) * .36, z), (.62 * k, y - .28 + (1 - k) * .36, z), (0, y + .80 - (1 - k) * .72, z)]; poli(m, t(1, .02), 'paintmetal', VERMELL); fina(poli)(m, t(.74, .032), 'paintmetal', BLANC); poli(m, t(1, -.02)[::-1], 'steel', GRIS); m.rod((0, -.5, -.05), (0, .5, -.05), .035, 5, 'steel')
    fina(quads)(m, [((-.045, .10, .04), (.045, .10, .04), (.06, .42, .04), (-.06, .42, .04))], 'matte', NEGRE); m.ball((.1, -.16, .02), 1.0, m.q(12, 7), m.q(5, 4), 'matte', (1, .30, .62), col=NEU); coixi(m, (.0, .74, 0), .2, .12, .1)

MODELS = dict(nu_gil=(gil, 2), nu_creu=(creu, 2), nu_alberg=(alberg, 2), nu_quadres=(quadres, 2), nu_pastors=(pastors, 2), nu_catifa=(catifa, 2), nu_arcada=(arcada, 2), nu_iglu=(iglu, 2), nu_presa_casa=(presa_casa, 2), nu_barques=(barques, 2),
    nu_escola=(escola, 2), nu_taquilla=(taquilla, 2), nu_bar=(bar, 2), nu_ratrac=(ratrac, 2), nu_llevaneus=(llevaneus, 2), ne_crepes=(crepes, 2), ne_xocolata=(xocolata, 2), ne_ninot_gorra=(ninot, 2), ne_ninot_roig=(ninot_roig, 2), ne_salva=(salva, 1), ne_canoa=(canoa, 2), ne_barca=(barca, 2),
    ne_cotxe=(cotxe, 2), ne_moto=(moto, 2), ne_esquiera=(esquiera, 2), ne_esquis=(esquis, 1), ne_trineu=(trineu, 1), ne_plat=(plat, 1), ne_gandula=(gandula, 1), ne_taula=(taula, 1), ne_corral=(tanca, 2), ne_bales=(bales, 2), ne_pal_neu=(pal_neu, 2), ne_senyal_neu=(senyal_neu, 1))
AO = {k: dict(ao_dist=2.2 if k[:2] == 'nu' else 1.2, rays=22, ao_min=.26) for k in MODELS}
for k in ('nu_presa_casa', 'ne_pal_neu', 'ne_senyal_neu'): AO[k]['ground'] = False
