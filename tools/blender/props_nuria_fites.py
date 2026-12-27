"""Vall de Nuria: lo que corre por railes y lo que cuelga de un cable. Tren cremallera, via, pasos a nivel, estacion, telecabina y
telesilla. Medidas tomadas a ojo sobre fotos. Frente = +Z; y = 0 en la cabeza del carril (tren, via), en el solar (edificios) o en el
cable (cabina, silla y pilonas). La nieve fina la pone el material sobre toda cara que mira arriba: aqui solo se modela la gruesa, y lo
que tiene que verse oscuro visto desde arriba (carriles, traviesas, gente sentada) lleva las normales tumbadas con `sec`."""
from props_lib import *
from props_sitges_esglesia import quads, muro, vano, corre, malla, tono, piedra, ruido, relleno, tira, arco, desgast, acaba, fina, caixa
from props_montserrat_fites import cara, cos, finestra, barana, fosc, GL, ANC
TAU = 2 * np.pi
HX = lambda c: A(*hexc(c))
NEU = A(.90, .925, .96)
BLAU, BLAUF, BLANC, GRIS, FERRO, VIDRE = HX('#1b4a98'), HX('#123470'), HX('#eef1f4'), HX('#8a9097'), HX('#22262a'), HX('#1a2127')
VERMELL, TARONJA, GROC, VERD, FUSTA = HX('#d2202a'), HX('#f0561d'), HX('#f2b81c'), HX('#4f756c'), HX('#4a3022')
PEDRA, CANTO, LLOSA, FORMIGO, OCRE = HX('#95908a'), HX('#c2b7a2'), HX('#454b55'), HX('#a9a59c'), HX('#cdb07c')

# ---------------------------------------------------------------- piezas
@contextmanager
def sec(m, d=(0, 0, 1), y=.30):
    """Lo de dentro no coge nieve: las normales que miran arriba se tumban hacia d."""
    n = len(m.parts); yield; D = nrm(A(*d) @ m.R.T)
    for q in m.parts[n:]:
        k = q[2][:, 1] > y
        if k.any(): h = q[2][k] * A(1, 0, 1) + D * .8; q[2][k] = nrm(h) * math.sqrt(1 - y * y) + A(0, y, 0)
def neu(m, a, b, c, d, t=.35, nu=8, nv=4, r=.2, amp=.35, s=0., cau=.12):
    """Losa de nieve sobre el plano a-b-c-d (a-b, alero de izquierda a derecha visto desde fuera; c sobre b): bordes redondos y grueso desigual."""
    a, b, c, d = A(a, b, c, d); L, H = np.linalg.norm(b - a), max(np.linalg.norm(d - a), .01); n = nrm(np.cross(b - a, d - a)); nu, nv = m.q(nu, max(1, nu // 4)), m.q(nv, 1)
    U, V = (np.r_[0, np.linspace(r / x, 1 - r / x, k + 1), 1] for x, k in ((L, nu), (H, nv))); u, v = np.meshgrid(U, V); P = (a + (b - a) * u[..., None]) * (1 - v[..., None]) + (d + (c - d) * u[..., None]) * v[..., None]
    g = t * (1 + amp * ruido(P, 1.7, 31 + s)); g[0], g[-1] = -.03, -.03; g[:, 0] = g[:, -1] = -.03; e = nrm(d - a); P = P + n * g[..., None]; P[1] -= e * cau * (e[1] > .1)
    m.grid(P, 'matte', col=np.broadcast_to(NEU, P.shape), uvs=.6)
def munt(m, x, z, rx, rz, h, y=0., n=12, s=0.):
    """Monton de nieve redondeado."""
    n = m.q(n, 7); th = np.linspace(0, TAU, n + 1); R = [(1, -.06), (.86, .3), (.55, .74), (.2, .97), (0, 1)] if not m.lod else [(1, -.06), (.6, .7), (0, 1)]
    P = np.array([[(x + rx * k * math.sin(a), y, z + rz * k * math.cos(a)) for a in th] for k, _ in R]); f = 1 + .22 * ruido(P, 1.1, 41 + s); f[:, -1] = f[:, 0]
    P[..., 0] = x + (P[..., 0] - x) * f; P[..., 2] = z + (P[..., 2] - z) * f; P[..., 1] = y + h * np.array([q for _, q in R])[:, None]; m.grid(P, 'matte', closeu=True, col=np.broadcast_to(NEU, P.shape), uvs=.6)
LT = {**GL, 'B': [(.07, 0, .07, 1), (0, .93, .45, .93), (0, .5, .47, .5), (0, .07, .47, .07), (.46, .93, .46, .5), (.49, .5, .49, .07)], 'D': [(.07, 0, .07, 1), (0, .93, .4, .93), (0, .07, .4, .07), (.38, .95, .5, .7), (.5, .74, .5, .26), (.5, .3, .38, .05)],
      'O': [(.07, .05, .07, .95), (.5, .05, .5, .95), (0, .93, .57, .93), (0, .07, .57, .07)], 'P': [(.07, 0, .07, 1), (0, .93, .5, .93), (0, .45, .5, .45), (.5, 1, .5, .4)], 'S': [(0, .93, .55, .93), (.07, .95, .07, .5), (0, .5, .55, .5), (.48, .5, .48, .05), (0, .07, .55, .07)],
      'T': [(0, .93, .57, .93), (.285, 0, .285, 1)], 'V': [(0, 1, .28, 0), (.28, 0, .56, 1)], 'Ú': [*GL['U'], (.2, 1.08, .4, 1.24)], '1': [(.2, 0, .2, 1), (0, .76, .22, .97)], '9': [(.5, 0, .5, 1), (.07, .5, .07, 1), (0, .93, .5, .93), (0, .5, .5, .5)],
      '6': [(.07, 0, .07, 1), (.5, 0, .5, .5), (0, .93, .5, .93), (0, .5, .5, .5), (0, .07, .5, .07)], '4': [(.42, 0, .42, 1), (.05, .3, .42, 1), (0, .3, .57, .3)], '0': [(.07, .05, .07, .95), (.5, .05, .5, .95), (0, .93, .57, .93), (0, .07, .57, .07)], ' ': []}
@fina
def rotul(m, txt, xc, y, z, h, col=FERRO, sep=.2, g=.07, lay='matte', **k):
    """Rotulo de trazos rectos en z, centrado en xc, con la base en y."""
    w = [{**ANC, '1': .3, ' ': .3}.get(c, .57) for c in txt]; x = -(sum(w) + sep * (len(txt) - 1)) / 2; Q = []
    for c, a in zip(txt, w):
        for x0, y0, x1, y1 in LT[c]: d = A(x1 - x0, y1 - y0); d /= np.linalg.norm(d); p = A(d[1], -d[0]) * g; Q.append([(xc + (x + u) * h, y + v * h, z) for u, v in ((x0 - p[0], y0 - p[1]), (x0 + p[0], y0 + p[1]), (x1 + p[0], y1 + p[1]), (x1 - p[0], y1 - p[1]))])
        x += a + sep
    Q = np.array(Q); n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])[:, 2]; Q[n < 0] = Q[n < 0][:, ::-1]; quads(m, Q, lay, col, **k)
def disc(m, x, y, z, r, col, lay='gloss', n=12, **k):
    a = np.linspace(0, TAU, n + 1)[:-1]; P = [(x + r * math.cos(t), y + r * math.sin(t), z) for t in a]; quads(m, [(P[0], P[i], P[i + 1], P[min(i + 2, n - 1)]) for i in range(1, n - 1, 2)], lay, col, **k)
def poli(m, P, z, col, lay='gloss', **k):
    """Poligono convexo antihorario en el plano z."""
    P = [(x, y, z) for x, y in P]; n = len(P); quads(m, [(P[0], P[i], P[i + 1], P[min(i + 2, n - 1)]) for i in range(1, n - 1, 2)], lay, col, **k)
def tub(m, P, r, col, seg=6, lay='paintmetal', caps=False): m.tube(P, r, m.q(seg, 3), lay, caps=caps, col=col)

# ---------------------------------------------------------------- tren
SOSTRE = [(1.30, 2.86), (1.27, 2.97), (1.10, 3.07), (.6, 3.12), (0, 3.13)]
ZN, Z0 = 4.95, -6.5  # donde empieza el morro; testero trasero
hw = lambda y: float(np.interp(y, [.5, 2.86, 2.97, 3.07], [1.30, 1.30, 1.27, 1.10]))
zf = lambda k, y: ZN + (.92 - .43 * max(0, y - 1.36)) * (1 - abs(k) ** 2.5)
def morro(m, K, Y, d, lay, col, **k):
    P = np.array([[(hw(y) * a * (1 + d * .3), y, zf(a, y) + d) for a in K] for y in Y]); m.grid(P, lay, col=np.broadcast_to(col, P.shape) if not callable(col) else np.array([[col(a, y) for a in K] for y in Y]), uvs=.5, **k)
GENT = ['#7d2a28', '#2b4a6e', '#8a7a35', '#3b3d44', '#6a3a63', '#2f6a5c', '#a05a2c', '#50525c']
def passatger(m, x, y, z, r, k):
    """Busto tras el cristal: mismo brillo que el vidrio, y por eso parece dentro."""
    c = HX(GENT[k % 8]) * .42; pell = HX('#b98a68') * .42; w, h = .25, .30; dx = r.uniform(-.05, .05)
    poli(m, [(x - w, y), (x + w, y), (x + w * .92, y + h * .7), (x + w * .45, y + h), (x - w * .45, y + h), (x - w * .92, y + h * .7)], z, c); poli(m, [(x + dx + .10 * math.cos(a), y + h + .13 + .135 * math.sin(a)) for a in np.arange(8) * TAU / 8], z + .002, pell)
    poli(m, [(x + dx - .115, y + h + .13), (x + dx + .115, y + h + .13), (x + dx + .08, y + h + .28), (x + dx - .08, y + h + .28)], z + .004, HX(GENT[(k * 3 + 1) % 8]) * .5)
def mans(m, x, y, z):
    """Dos palmas verdes pegadas al cristal: alguien no va a esquiar."""
    c = HX('#8fa86a') * .7
    for s in (-1, 1):
        quads(m, [((x + s * .17 - .05, y, z), (x + s * .17 + .05, y, z), (x + s * .17 + .055, y + .11, z), (x + s * .17 - .055, y + .11, z))], 'gloss', c)
        for i in range(4): a = (i - 1.5) * .22 * s; b = x + s * .17 + (i - 1.5) * .03; quads(m, [((b - .011, y + .10, z), (b + .011, y + .10, z), (b + .011 + math.sin(a) * .1, y + .21, z), (b - .011 + math.sin(a) * .1, y + .21, z))], 'gloss', c)
def tren(m):
    """Coche de 13 m: morro con cabina en +Z, fuelle en -Z. Azul cobalto con nervios, faldon y puertas blancas, rayas blancas hacia la cola."""
    L = m.lod; r = np.random.default_rng(5); vd = VIDRE * .55; W = 1.30; vidre = lambda P: np.outer(np.clip((P[:, 1] - 1.6) / .95, 0, 1) ** 1.5, HX('#5f7f98') * .55) + VIDRE * .5; FIN = [(-6.22 + i * 1.40, -6.22 + i * 1.40 + 1.16) for i in range(6)]; PO = (2.36, 3.62)
    for s in (-1, 1):
        with m.at(s * W, 0, 0, ry=s * math.pi / 2):
            X = lambda z0, z1: tuple(sorted((-s * z0, -s * z1))); rec = lambda z0, z1, y0, y1, z, lay, col, **k: quads(m, [((X(z0, z1)[0], y0, z), (X(z0, z1)[1], y0, z), (X(z0, z1)[1], y1, z), (X(z0, z1)[0], y1, z))], lay, col, **k)
            rec(Z0, ZN, .5, .92, 0, 'gloss', BLANC); rec(Z0, ZN, 2.78, 2.86, 0, 'gloss', BLANC)
            a, b = X(Z0, ZN)
            if L: rec(Z0, ZN, .92, 2.78, 0, 'gloss', BLAU); [rec(z0, z1, 1.66, 2.54, .012, 'gloss', vd) for z0, z1 in ((-6.22, -3.45), (-3.35, -.6), (-.5, 1.94), (3.8, 4.78))]; rec(*PO, .55, 2.72, .02, 'gloss', BLANC); [rec(z, z + .4, 1.2, 2.5, .03, 'gloss', vd) for z in (2.5, 3.08)]
            else:
                muro(m, a, b, 1.62, 2.78, 99, 'gloss', BLAU, [(*X(*f), 1.68, 2.54) for f in FIN] + [(*X(3.84, 4.74), 1.62, 2.50)])
                for f in [*[(*X(*f), 1.68, 2.54) for f in FIN], (*X(3.84, 4.74), 1.62, 2.50)]:
                    x0, x1, y0, y1 = f; c = .07; q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; quads(m, [((*q[i], 0), (*q[(i + 1) % 4], 0), (*q[(i + 1) % 4], -.04), (*q[i], -.04)) for i in range(4)], 'matte', FERRO * .6); quads(m, [tuple((*p, -.04) for p in q)], 'gloss', vidre)
                    for i, (px, py) in enumerate(q): u, v = (1 if i in (0, 3) else -1), (1 if i < 2 else -1); t = [(px, py, .001), (px + u * c, py, .001), (px, py + v * c, .001)]; quads(m, [(*(t if u * v > 0 else [t[0], t[2], t[1]]), (t if u * v > 0 else [t[0], t[2], t[1]])[2])], 'gloss', BLAU)  # esquinas redondas
                    quads(m, [((x0 + .02, y1 - .13, -.036), (x1 - .02, y1 - .13, -.036), (x1 - .02, y1 - .09, -.036), (x0 + .02, y1 - .09, -.036))], 'gloss', HX('#ffd9a0'), em=.5)  # luz del pasillo
                for i, f in enumerate(FIN):
                    x0, x1 = X(*f); n = r.integers(0, 4)
                    for j in range(n): passatger(m, x0 + .26 + (j + r.uniform(-.1, .1)) * .33, 1.69, -.034 + j * .001, r, int(r.integers(0, 99)))
                    if i == (1 if s > 0 else 4): mans(m, (x0 + x1) / 2, 1.98, -.028)
                passatger(m, sum(X(3.84, 4.74)) / 2, 1.63, -.034, r, 3)
                rec(Z0, 3.72, .92, 1.62, 0, 'gloss', BLANC * .82); NR = 7; h = .1  # nervios azules; por donde faltan se ve el blanco: las rayas
                for i in range(NR):
                    y0 = .925 + i * h; z = -6.42; T = [(-6.42 + j * .60 + i * .075, max(.10, .40 - j * .055)) for j in range(7)]
                    for zc, w in T: rec(z, zc, y0, y0 + h - .018, .014, 'gloss', BLAU) if zc > z + .02 else None; z = zc + w
                    rec(z, PO[0], y0, y0 + h - .018, .014, 'gloss', BLAU)
                rec(PO[1], ZN, .92, 1.62, .0, 'gloss', BLAU)
                for j in range(5): z = -6.4 + j * .62; quads(m, [((*p, .012)) for p in ((X(z, z + .3)[0], 2.6), (X(z, z + .3)[1], 2.6), (X(z, z + .3)[1] - s * .12, 2.77), (X(z, z + .3)[0] - s * .12, 2.77))], 'gloss', BLANC)
                rec(*PO, .55, 2.74, .03, 'gloss', BLANC); caixa(m, (-s * sum(PO) / 2, .52, .05), (1.26, .06, .2), 'paintmetal', ch=0, faces='xXyYZ', col=VERMELL * .7)
                for z in (2.50, 3.05): rec(z, z + .43, 1.22, 2.52, .036, 'gloss', vd); rec(z - .02, z + .45, 1.20, 2.54, .033, 'matte', FERRO)
                rec(2.985, 2.998, .58, 2.72, .037, 'matte', FERRO); rec(-6.5, PO[0], .84, .92, .012, 'gloss', BLAU)
                with m.at(-s * 4.35, 1.14, .012): rotul(m, 'N1', 0, 0, 0, .26, BLANC, .14, .075, 'gloss')
                caixa(m, (-s * 4.86, 2.05, .13), (.08, .36, .2), 'gloss', ch=.02, col=BLAU)  # retrovisor
    # techo, morro y testero
    S = SOSTRE if not L else SOSTRE[::2]; P = S + [(-x, y) for x, y in S[-2::-1]]; G = np.array([[(x, y, z) for x, y in P] for z in (Z0, ZN)]); m.grid(G, 'gloss', col=np.broadcast_to(HX('#a7adb2'), G.shape))
    K = [-1, -.95, -.84, -.5, 0, .5, .84, .95, 1] if not L else [-1, -.84, 0, .84, 1]; Y = [.5, .74, .741, 1.05, 1.36, 2.1, 2.76, 2.86, 2.97, 3.07] if not L else [.5, .78, .781, 1.36, 2.8, 3.07]
    morro(m, K, Y, 0, 'gloss', lambda k, y: BLANC if y < .7405 or (L and y < .7805) else BLAU if y < 2.8 else HX('#a7adb2')); m.grid(np.array([[(hw(3.07) * a, 3.07, zf(a, 3.07)) for a in K], [(hw(3.07) * a, 3.12 - .05 * abs(a), ZN - .02) for a in K]]), 'gloss', col=np.broadcast_to(HX('#a7adb2'), (2, len(K), 3)))
    fina(morro)(m, K[1:-1], [1.34, 1.42, 2.1, 2.74] if not L else [1.38, 2.74], .012, 'gloss', HX('#0c0f12')); fina(morro)(m, [-.78, -.4, 0, .4, .78], [1.52, 2.1, 2.62] if not L else [1.52, 2.62], .026, 'gloss', HX('#27323b'))
    for a in (-.7, .7):
        with m.at(hw(1.1) * a, 1.08, zf(a, 1.08) + .02, ry=a * .5): fina(disc)(m, 0, 0, .0, .15, HX('#3a3f44'), 'steel', m.q(12, 6)); fina(disc)(m, 0, 0, .02, .115, HX('#fff4d8'), 'gloss', m.q(12, 6), em=7)
        if not L:
            with m.at(hw(1.1) * a * .72, 1.08, zf(a * .72, 1.08) + .02, ry=a * .3): fina(disc)(m, 0, 0, 0, .05, HX('#ff2a18'), 'gloss', 8, em=1.2)
    with m.at(0, 2.93, zf(0, 2.93)): m.box((0, .02, -.1), (.34, .26, .3), 'paintmetal', ch=.03, col=HX('#a7adb2')); fina(disc)(m, 0, .02, .056, .09, HX('#fff4d8'), 'gloss', m.q(10, 6), em=7)
    if not L:
        with m.at(0, 1.02, zf(0, 1.1) + .03): rotul(m, 'NÚRIA', 0, 0, 0, .19, BLANC, .16, .075, 'gloss')
        for x in (-.34, .3): tub(m, [(x, 1.50, zf(.2, 1.5) + .05), (x + .16, 2.0, zf(.2, 2.0) + .05), (x + .10, 2.42, zf(.15, 2.42) + .05)], .012, FERRO, 3)
        for s in (-1, 1): tub(m, [(s * .95, 1.36, zf(.8, 1.36) + .02), (s * .98, 1.75, zf(.8, 1.75) + .09)], .014, FERRO, 3)
    # quitanieves en V, con la nieve que arrastra
    n = m.q(4, 1); ac = HX('#54585c')
    for s in (-1, 1):
        G = np.array([[(s * 1.32 * (1 - u) ** .9 if u < 1 else 0, y, ZN + .12 + 1.42 * u ** .85 - .16 * math.sin(math.pi * min(1, (y - .08) / .85)) * (1 - .4 * u) + (.10 if y > .8 else 0)) for u in np.linspace(0, 1, n + 1)] for y in (m.q([.08, .3, .55, .78, .93], [.08, .55, .93]))])
        c = np.array([[HX('#b9bcbf') if y < .2 else ac for _ in g] for y, g in zip(m.q([.08, .3, .55, .78, .93], [.08, .55, .93]), G)]); m.grid(G, 'paintmetal', flip=s > 0, col=c)
        m.grid(np.array([G[-1], [(s * 1.25 * (1 - u), .80, ZN + .05 + .9 * u ** .85) for u in np.linspace(0, 1, n + 1)]]), 'matte', flip=s > 0, col=np.broadcast_to(NEU, (2, n + 1, 3)))
        for i in range(m.q(3, 0)): u = .16 + i * .3; quads(m, [[(s * 1.34 * (1 - a) ** .9 + s * .012, y, ZN + .15 + 1.42 * a ** .85 - .16 * math.sin(math.pi * (y - .08) / .85) * (1 - .4 * a)) for a, y in ((u, .34), (u + .13, .34), (u + .2, .7), (u + .07, .7))][::-s]], 'paintmetal', GROC)
    # bajos: bogies, ruedas y nieve pegada
    quads(m, [((-W, .5, ZN), (-W, .5, Z0), (W, .5, Z0), (W, .5, ZN))][::1], 'matte', FERRO * .6)
    for z in (-4.3, 3.6):
        m.box((0, .33, z), (1.9, .42, 2.3), 'matte', ch=0, faces='xXzZy', col=FERRO)
        if not L:
            for s in (-1, 1):
                for d in (-.7, .7):
                    with m.at(s * .98, .33, z + d, rz=-s * math.pi / 2): m.lathe([(.34, 0), (.34, .06), (.1, .09), (0, .09)], 12, 'steel', col=HX('#6b6460'))
                m.box((s * 1.02, .42, z), (.1, .16, 1.9), 'paintmetal', ch=.01, col=FERRO * 1.6)
    if not L:
        for z, l, w in ((-1.7, 1.9, 2.1), (.6, 1.5, 1.9)): m.box((0, .34, z), (w, .34, l), 'paintmetal', ch=.02, col=HX('#3a3f44'))
        for i in range(9): z = r.uniform(-5.8, 4.4); s = r.choice([-1, 1]); m.box((s * r.uniform(.95, 1.12), r.uniform(.30, .44), z), (r.uniform(.2, .4), r.uniform(.12, .24), r.uniform(.5, 1.1)), 'matte', ch=.05, col=NEU * .95)
    quads(m, [((W, .5, Z0), (-W, .5, Z0), (-W, 2.86, Z0), (W, 2.86, Z0)), ((W, 2.86, Z0), (-W, 2.86, Z0), (-1.1, 3.07, Z0), (1.1, 3.07, Z0))], 'gloss', BLAU * .9)
    for i in range(m.q(3, 1)): m.box((0, 1.72, Z0 - .035 - i * .07), (1.5 - .1 * (i % 2), 2.2 - .1 * (i % 2), m.q(.07, .22)), 'rubber', ch=0, faces='xXyYz', col=FERRO)
    # techo: equipos con su manto de nieve
    m.box((0, 3.25, -3.5), (1.75, .34, 5.4), 'gloss', ch=.04, col=HX('#8d959b')); m.box((0, 3.23, .7), (1.5, .26, 1.7), 'gloss', ch=.03, col=HX('#7d848a')); neu(m, (-.86, 3.41, -.86), (.86, 3.41, -.86), (.86, 3.41, -6.1), (-.86, 3.41, -6.1), .11, 3, 10, .12, .6)
    if not L:
        for i in range(8): m.box((.885, 3.25, -5.9 + i * .62), (.02, .22, .42), 'louver', ch=0, faces='X', col=GRIS); m.box((-.885, 3.25, -5.9 + i * .62), (.02, .22, .42), 'louver', ch=0, faces='x', col=GRIS)
        for s in (-1, 1): neu(m, (s * .95 - .22, 3.09, 1.6), (s * .95 + .22, 3.09, 1.6), (s * .95 + .22, 3.06, -6.3), (s * .95 - .22, 3.06, -6.3), .07, 1, 9, .08, .8, s)
    c = HX('#c8301f')
    with sec(m):
        for s in (-1, 1): m.box((s * .42, 3.24, 2.5), (.08, .12, 1.7), 'paintmetal', ch=0, col=FERRO); tub(m, [(s * .3, 3.30, 1.9), (s * .12, 4.32, 3.35)], .035, c, 5); tub(m, [(s * .12, 4.32, 3.35), (s * .42, 5.22, 2.2)], .026, c, 5)
        if not L: [m.box((s * .42, 3.2, z), (.12, .12, .12), 'terracotta', ch=.02, col=HX('#8a3b26')) for s in (-1, 1) for z in (1.75, 3.2)]; tub(m, [(-.3, 3.42, 1.95), (.3, 3.42, 1.95)], .03, c, 5)
        tub(m, [(-.82, 5.12, 2.2), (-.6, 5.25, 2.2), (.6, 5.25, 2.2), (.82, 5.12, 2.2)], .028, FERRO, 5); not L and tub(m, [(-.7, 5.2, 2.42), (.7, 5.2, 2.42)], .02, FERRO, 4)

# ---------------------------------------------------------------- via
def via(m):
    """4 m de via metrica nevada: dos carriles y la cremallera; las traviesas asoman a medias. La plataforma queda 28 cm por debajo."""
    L, h = m.lod, 2.0; X = [-1.75, -1.4, -1.12, -.72, -.55, -.45, -.12, 0, .12, .45, .55, .72, 1.12, 1.4, 1.75]; Y = [-.42, -.23, -.11, -.10, -.17, -.17, -.12, -.12, -.12, -.17, -.17, -.10, -.11, -.23, -.42]; Zs = np.linspace(-h, h, m.q(9, 2))
    if L: X, Y = X[::2][:0] + [-1.75, -1.12, -.6, .6, 1.12, 1.75], [-.42, -.11, -.14, -.14, -.11, -.42]
    G = np.array([[(x, y + (0 if L or i in (0, len(X) - 1) or j in (0, len(Zs) - 1) else m.rng.uniform(-.018, .018) * (1 if abs(x) < 1.2 else 2.5)), z) for i, (x, y) in enumerate(zip(X, Y))] for j, z in enumerate(Zs)]); m.grid(G[::-1], 'matte', col=np.broadcast_to(NEU, G.shape), uvs=.5)
    c = HX('#3d2a20') * 1.3
    if not L:
        with sec(m, y=.42):
            for i in range(6):
                z = -1.68 + i * .67
                for x0, x1 in ((-1.0, -.62), (-.42, -.17), (.17, .42), (.62, 1.0)):
                    if m.rng.random() < .8: a = m.rng.uniform(.6, 1); m.box(((x0 + x1) / 2, -.095, z), ((x1 - x0) * a, .09, .2), 'planks', ch=0, faces='xXzZY', along=0, col=c * m.rng.uniform(.8, 1.2))
    with sec(m, (1, 0, 0), .12):
        for s in (-1, 1):
            x = s * .5; quads(m, [((x - .036, 0, h), (x + .036, 0, h), (x + .036, 0, -h), (x - .036, 0, -h))], 'gloss', HX('#c3c6c9'))
            quads(m, [((x + .036, -.05, h), (x + .036, -.05, -h), (x + .036, 0, -h), (x + .036, 0, h)), ((x - .036, -.05, -h), (x - .036, -.05, h), (x - .036, 0, h), (x - .036, 0, -h))] + ([] if L else [((x + .07, -.2, h), (x + .07, -.2, -h), (x + .02, -.05, -h), (x + .02, -.05, h)), ((x - .07, -.2, -h), (x - .07, -.2, h), (x - .02, -.05, h), (x - .02, -.05, -h))]), 'rust', HX('#5a4436'))
        k = HX('#26282b')
        if L: quads(m, [((-.06, .03, h), (.06, .03, h), (.06, .03, -h), (-.06, .03, -h)), ((.06, -.15, h), (.06, -.15, -h), (.06, .03, -h), (.06, .03, h)), ((-.06, -.15, -h), (-.06, -.15, h), (-.06, .03, h), (-.06, .03, -h))], 'matte', k)
        else:
            for s in (-1, 1):  # dos barras dentadas al tresbolillo
                n = 34; x = s * .038; Q = []
                for i in range(n):
                    z0 = -h + 4 * i / n; z1 = z0 + 4 / n; zm, e = (z0 + z1) / 2, 4 / n * .22; a, b = (.075, .012) if (i + (s > 0)) % 2 else (.012, .075); Q.append((z0, z1, .075 if (i + (s > 0)) % 2 else .012))
                for z0, z1, y in Q: quads(m, [((x - .022, y, z1), (x + .022, y, z1), (x + .022, y, z0), (x - .022, y, z0)), ((x + .022, -.15, z1), (x + .022, -.15, z0), (x + .022, y, z0), (x + .022, y, z1)), ((x - .022, -.15, z0), (x - .022, -.15, z1), (x - .022, y, z1), (x - .022, y, z0))], 'steel', k)
                quads(m, [((x - .022, .012, z), (x + .022, .012, z), (x + .022, .075, z), (x - .022, .075, z)) for z0, z1, y in Q if y > .05 for z in (z1,)], 'steel', k)
def pal(m):
    """Poste de celosia en x = -2,9 con el brazo acodado negro; hilo de contacto a 5,3 y sustentador a 6,3 sobre x = 0."""
    L = m.lod; v = HX('#4a6a60'); n = FERRO * .8; x0 = -2.9
    for d in (-.17, .17): m.box((x0, 3.2, d), (.12, 8.0, .07), 'paintmetal', ch=0, faces='xXzZY', col=v)
    for i in range(m.q(9, 3)): m.box((x0, -.2 + i * m.q(.86, 2.6), 0), (.05, .16, .34), 'paintmetal', ch=0, faces='xXyY', col=v * 1.1)
    m.box((x0, -.45, 0), (.7, .8, .8), 'concrete', ch=0, faces='xXzZY', col=FORMIGO); r = dict(col=n, seg=5)
    with sec(m, y=.2):
        m.tube([(x0, 5.7, 0), (-1.5, 6.95, 0), (.55, 7.0, 0), (1.25, 6.05, 0), (1.35, 5.62, 0)], .055, m.q(5, 3), 'paintmetal', col=n); m.tube([(1.35, 5.62, 0), (0, 5.33, 0)], .022, 3, 'paintmetal', caps=False, col=n)
        if not L:
            m.torus((0, 0, 0), .001, .001, 3, 3) if False else None; m.box((0, 6.72, 0), (.26, .34, .1), 'paintmetal', ch=.02, col=n); m.tube([(0, 6.6, 0), (0, 6.28, 0)], .03, 5, 'terracotta', col=HX('#7a3a26')); m.tube([(1.3, 5.62, 0), (1.05, 5.56, 0)], .06, 6, 'terracotta', col=HX('#7a3a26')); m.tube([(x0, 6.6, 0), (-1.5, 6.98, 0)], .02, 3, 'steel', caps=False, col=n)
    munt(m, x0, 0, .8, .8, .35, -.3, 9)
def topall(m):
    """Final de via: topes de traviesas con aspa blanca y roja, y el monton que deja la quitanieves detras."""
    for s in (-1, 1): m.box((s * .6, .35, .1), (.22, 1.2, .28), 'planks', ch=.02, col=FUSTA * 1.6); m.rod((s * .6, .8, -.0), (s * .6, -.2, -1.4), .08, 5, 'planks', col=FUSTA * 1.4); m.rod((s * .6, .62, .2), (s * .6, .62, .55), .1, 7, 'steel', col=GRIS)
    m.box((0, .66, .14), (2.3, .34, .22), 'planks', ch=.02, along=0, col=HX('#e8e4da')); fina(quads)(m, [((x, .5, .26), (x + .22, .5, .26), (x + .42, .82, .26), (x + .2, .82, .26)) for x in np.arange(-1.12, .9, .44)], 'matte', VERMELL)
    munt(m, 0, -3.2, 4.2, 2.6, 1.9, -.4, 14); munt(m, -2.8, -.6, 1.6, 2.4, .8, -.4, 9, 2); munt(m, 2.7, -.9, 1.5, 2.2, .9, -.4, 9, 3)

# ---------------------------------------------------------------- pasos a nivel
def aspa(m, y, z, l=1.75, w=.3):
    """Cruz de San Andres de paso a nivel: aspas blancas con los extremos rojos."""
    for s in (-1, 1):
        with m.at(0, y, z + (.02 if s > 0 else 0), rz=s * .62):
            m.box((0, 0, 0), (l, w, .035), 'paintmetal', ch=0, along=0, col=BLANC); e = .055
            for f, k in ((1, .019), (-1, -.019)): q = lambda a, b, c, d: [(a, c, k), (b, c, k), (b, d, k), (a, d, k)][::f]; fina(quads)(m, [q(-l / 2, -l / 2 + .5, -w / 2, w / 2), q(l / 2 - .5, l / 2, -w / 2, w / 2)] + [q(-l / 2 + .5, l / 2 - .5, c, d) for c, d in ((-w / 2, -w / 2 + e), (w / 2 - e, w / 2))], 'paintmetal', VERMELL)
def pas(m):
    """Senal del paso: poste, aspa, tablero negro con dos focos (la luz roja es otra pieza, nu_pas_llum en x = +-.44, y = 2.62) y caja del motor de la barrera."""
    L = m.lod; m.tube([(0, -.4, 0), (0, 4.1, 0)], .07, m.q(8, 5), 'paintmetal', col=GRIS * 1.2)
    for i in range(3): m.tube([(0, .25 + i * .62, 0), (0, .56 + i * .62, 0)], .078, m.q(8, 5), 'paintmetal', caps=False, col=VERMELL if i % 2 == 0 else BLANC)
    aspa(m, 3.62, .10, 1.9, .3); m.box((0, 2.62, .10), (1.6, .74, .06), 'matte', ch=0, col=HX('#101113')); fina(quads)(m, [((-.82, y, .134), (.82, y, .134), (.82, y + .035, .134), (-.82, y + .035, .134)) for y in (2.25, 2.955)], 'paintmetal', BLANC)
    for s in (-1, 1):
        fina(disc)(m, s * .44, 2.62, .14, .24, HX('#2a2c2f'), 'steel', m.q(14, 8))
        if not L: a = np.linspace(-.3, math.pi + .3, 9); P = np.array([[(s * .44 + .25 * math.cos(t), 2.62 + .25 * math.sin(t), z) for t in a] for z in (.13, .42)]); m.grid(P, 'matte', double=True, col=np.broadcast_to(HX('#101113'), P.shape))
    m.box((0, .45, -.42), (.52, 1.1, .46), 'paintmetal', ch=.03, col=HX('#d9dcdc')); m.box((0, 1.03, -.42), (.6, .08, .54), 'paintmetal', ch=.02, col=GRIS); not L and m.ball((0, 4.2, 0), .13, 8, 5, 'gloss', col=FERRO)
    neu(m, (-.31, 1.07, -.14), (.31, 1.07, -.14), (.31, 1.07, -.7), (-.31, 1.07, -.7), .12, 3, 3, .07, .4); munt(m, .1, -.3, .9, .8, .32, -.12, 9)
def llum(m):
    """Lente roja encendida; a = 0 la apaga."""
    disc(m, 0, 0, 0, .2, HX('#ff1408'), 'gloss', m.q(14, 8), em=12); not m.lod and quads(m, [((-.05, .06, .004), (.05, .06, .004), (.03, .11, .004), (-.03, .11, .004))], 'gloss', HX('#ffd0c0'), em=9)
def barrera(m):
    """Media barrera en vertical (y = 0, el eje; crece hacia +Y): asi sale entera cuando se la lleva un coche."""
    l = 6.4; n = 8
    with sec(m, y=.1):
        for i in range(n): m.box((0, .5 + (i + .5) * (l - .5) / n, 0), (.13 - .006 * i, (l - .5) / n, .05), 'paintmetal', ch=0, faces='xXzZ' if i < n - 1 else 'xXzZY', along=1, col=VERMELL if i % 2 == 0 else BLANC)
        m.box((0, .1, 0), (.22, .9, .16), 'paintmetal', ch=.02, col=GRIS); m.box((0, -.62, 0), (.34, .55, .22), 'paintmetal', ch=.03, col=FERRO)
        for y in (2.2, 4.2, 6.2): m.box((0, y, .05), (.1, .1, .07), 'gloss', ch=0, col=HX('#ff2010'), em=2.5)
        if not m.lod: [m.rod((s * .0, 1.0 + i * .7, 0), (.42, 1.0 + i * .7, 0), .008, 3, 'steel', caps=False, col=BLANC) for i in range(8) for s in (1,)]; m.rod((.42, 1, 0), (.42, 5.9, 0), .01, 3, 'steel', caps=False, col=BLANC)
def avis(m):
    """Preaviso: triangulo con un tren y, debajo, el tablero de tres rayas rojas."""
    m.tube([(0, -.3, 0), (0, 3.2, 0)], .045, m.q(7, 4), 'paintmetal', col=GRIS * 1.3); R = lambda r, z, y=2.72: [(r * math.sin(a), y + r * math.cos(a), z) for a in (0, -TAU / 3, TAU / 3)]
    for r, z, c in ((.78, .05, VERMELL), (.56, .058, HX('#f4f1e6'))): p = R(r, z); quads(m, [(p[0], p[1], p[2], p[2])], 'paintmetal', c)
    p = R(.78, .035); quads(m, [(p[0], p[2], p[1], p[1])], 'steel', GRIS); n = FERRO * .5
    fina(quads)(m, [[(a, 2.72 + b, .066) for a, b in q] for q in ([(-.27, -.12), (.27, -.12), (.27, .02), (-.27, .02)], [(-.27, .02), (-.06, .02), (-.06, .2), (-.27, .2)], [(.10, .02), (.18, .02), (.2, .17), (.08, .17)], [(-.31, .2), (-.02, .2), (-.02, .235), (-.31, .235)], [(-.24, -.2), (-.10, -.2), (-.10, -.12), (-.24, -.12)], [(.04, -.2), (.18, -.2), (.18, -.12), (.04, -.12)])], 'matte', n)
    m.box((0, 1.55, .05), (.36, 1.15, .03), 'paintmetal', ch=0, col=HX('#f4f1e6')); fina(quads)(m, [((-.18, 1.05 + i * .34, .067), (.18, 1.21 + i * .34, .067), (.18, 1.36 + i * .34, .067), (-.18, 1.20 + i * .34, .067)) for i in range(3)], 'paintmetal', VERMELL); munt(m, 0, 0, .55, .55, .3, -.08, 8)

# ---------------------------------------------------------------- estacion
def biga(m, p, q, w, h, lay='planks', col=FUSTA, caps=True, faces='lrtb', **k):
    """Viga recta de p a q, w de ancho y h de canto."""
    p, q = A(*p), A(*q); d = nrm(q - p); x = np.cross((0, 1, 0), d); x = nrm(x) if np.linalg.norm(x) > 1e-4 else A(1, 0, 0); u = np.cross(d, x); x = x * w / 2; u = u * h / 2
    Q = dict(l=(p + x - u, q + x - u, q + x + u, p + x + u)[::-1], r=(p - x - u, q - x - u, q - x + u, p - x + u), t=(p - x + u, q - x + u, q + x + u, p + x + u), b=(p - x - u, q - x - u, q + x - u, p + x - u)[::-1])
    R = [Q[f] for f in faces] + ([(p + x - u, p - x - u, p - x + u, p + x + u), (q - x - u, q + x - u, q + x + u, q - x + u)] if caps else []); quads(m, [tuple(map(tuple, r)) for r in R], lay, col, **k)
def pendent(m, a, b, c, d, t=.34, nu=6, nv=4, s=0., lay='rock', col=LLOSA, sota=FUSTA * .55, vora=.10, r=.22):
    """Faldon de losa con canto y reverso de madera y su manto de nieve, que deja ver una franja de teja en el alero."""
    a, b, c, d = A(a, b, c, d); n = nrm(np.cross(b - a, (c + d) / 2 - (a + b) / 2)); g = n * -.16; Q = [(a, b, c, d)]; T = lambda q: tuple(map(tuple, q))
    with sec(m, (0, 0, 1), .5): quads(m, [T(q) for q in Q], lay, piedra(col, .16, .5))
    quads(m, [T((b + g, a + g, d + g, c + g))], 'planks', sota); quads(m, [T((a + g, b + g, b, a)), T((b + g, c + g, c, b)), T((d + g, a + g, a, d))], 'planks', sota * 1.5)
    if t: k = vora; neu(m, a + (d - a) * k + n * .02, b + (c - b) * k + n * .02, c + n * .02, d + n * .02, t, nu, nv, r, .3, s)
def finestrab(m, x, w, a, b, vid=VIDRE, creu=True):
    """Marco blanco saliente, dintel de piedra y repisa con nieve sobre un hueco de `cara`."""
    y = (a + b) / 2; B = BLANC * .92; k = dict(ch=0, faces='xXyYZ')
    for s in (-1, 1): caixa(m, (x + s * w, y, .02), (.1, b - a + .1, .09), 'paintwood', col=B, **k)
    for q in (a, b): caixa(m, (x, q, .02), (2 * w + .1, .1, .09), 'paintwood', col=B, **k)
    if creu and not m.lod: caixa(m, (x, y, -.04), (.07, b - a, .06), 'paintwood', col=B, **k); caixa(m, (x, a + (b - a) * .64, -.04), (2 * w, .07, .06), 'paintwood', col=B, **k)
    if not m.lod: caixa(m, (x, a - .10, .07), (2 * w + .34, .1, .2), 'concrete', ch=0, faces='xXyYZ', col=CANTO)
def rellotge(m, x, y, z, r):
    n = m.q(20, 10); disc(m, x, y, z, r * 1.14, FERRO, 'matte', n); fina(disc)(m, x, y, z + .02, r, HX('#fbf8ee'), 'gloss', n)
    for i in range(0 if m.lod else 12): a = i * TAU / 12; u = (math.sin(a), math.cos(a)); v = (u[1], -u[0]); w, l = (.05, .22) if i % 3 == 0 else (.022, .12); fina(quads)(m, [[(x + r * (u[0] * k + v[0] * q * w), y + r * (u[1] * k + v[1] * q * w), z + .03) for k, q in ((.92 - l, -1), (.92 - l, 1), (.92, 1), (.92, -1))]], 'matte', FERRO)
    for a, l, w in ((-1.0, .54, .10), (1.05, .82, .07)): u = (math.sin(a), math.cos(a)); v = (u[1], -u[0]); fina(quads)(m, [[(x + r * (u[0] * k + v[0] * q * w), y + r * (u[1] * k + v[1] * q * w), z + .04) for k, q in ((-.12, -1), (-.12, 1), (l, 1), (l, -1))]], 'matte', FERRO)
def pilar(m, x, z, y0, y1, w=.24):
    m.box((x, y0 + .45, z), (.5, .9, .5), 'masonry', ch=0, faces='xXzZY', col=PEDRA); m.box((x, (y0 + .9 + y1) / 2, z), (w, y1 - y0 - .9, w), 'planks', ch=0, faces='xXzZ', col=FUSTA)
def estacio(m):
    """Estacion del cremallera: cuerpo de esquisto con cuatro pinones, porches de pizarra sobre postes, nave baja detras y anden. +X = via (eje en x = 11,4), +Z = carretera."""
    L = m.lod; W, YA, YR, o = 6., 7.6, 11.9, .75; col = tono(PEDRA, .13, 11, .2, 1.8, .2); P0 = .42; cb = FUSTA * 1.25; vd = VIDRE * .9
    y_ = lambda x: YR - (YR - YA) * abs(x) / W
    # cuerpo: pinon a la carretera (0), a la via (1), al hotel (3) y detras (2)
    for i, ry in ((0, 0), (1, math.pi / 2), (2, math.pi), (3, -math.pi / 2)):
        with m.at(0, 0, 0, ry=ry):
            with m.at(0, 0, W):
                fin = [(x, .5, 5.35, 6.95) for x in (-4.2, -2.1, 0, 2.1, 4.2)] if i != 2 else [(x, .5, 5.35, 6.95) for x in (-3.4, 3.4)]; por = [(x, .82, 0.42, 2.15) for x in (-3.1, 0, 3.1)] if i < 2 else []
                cara(m, -W, W, -.6, YA, 'masonry', col, por, fin, 2.4, .3, .2, CANTO, vd, False, False, 7); [finestrab(m, *f) for f in fin]
                if L: quads(m, [((-W, YA, 0), (W, YA, 0), (0, YR, 0), (0, YR, 0))], 'masonry', col)
                else: X = np.linspace(-W, W, 9); quads(m, [((a, YA, 0), (b, YA, 0), (b, y_(b), 0), (a, y_(a), 0)) for a, b in zip(X, X[1:])], 'masonry', col)
                if i < 2 and not L:
                    for x, w, a, s in por: caixa(m, (x, 1.45, -.24), (.09, 2.2, .07), 'paintwood', ch=0, faces='xXZ', col=cb); caixa(m, (x, 2.05, -.24), (1.6, .09, .07), 'paintwood', ch=0, faces='yYZ', col=cb); caixa(m, (x, .82, -.25), (1.6, .8, .06), 'planks', ch=0, faces='Z', col=cb)
                if i != 2: rotul(m, 'NÚRIA', 0, 7.58, .10, 1.25, HX('#17191b'), .26, .10); rellotge(m, 0, 9.95, .07, .75)
                caixa(m, (0, 5.02, .04), (2 * W, .2, .12), 'concrete', ch=0, faces='xXyYZ', col=CANTO) if i == 2 else None
                if not L:  # tirantes del alero y cadenas de las esquinas
                    for s in (-1, 1): biga(m, (s * 3.4, y_(3.4) - .75, .05), (s * 3.4, y_(3.4) - .22, o - .1), .14, .16)
                    biga(m, (0, YR - .95, .05), (0, YR - .25, o - .1), .16, .18)
                y = -.6
                while y < YA - .1:
                    h = m.rng.uniform(.34, .46) * m.q(1, 2.4); h = min(h, YA - y); w = m.rng.uniform(.55, .8) if int(y * 7) % 2 else m.rng.uniform(.3, .42)
                    for s in (-1, 1): fina(quads)(m, [[(s * W - (w if s > 0 else 0), y, .035), (s * W + (w if s < 0 else 0), y, .035), (s * W + (w if s < 0 else 0), y + h - .03, .035), (s * W - (w if s > 0 else 0), y + h - .03, .035)]], 'stucco', piedra(CANTO * m.rng.uniform(.84, 1.02), .1))
                    y += h
            # cubierta: dos faldones por brazo, hasta la limahoya
            z = W + o; e = .30; ye = YA - (YR - YA) / W * e
            pendent(m, (W + e, ye + .25, z), (W + e, ye + .25, W + e), (0, YR + .25, 0), (0, YR + .25, z), .42, 3, 7, i, vora=.05); pendent(m, (-W - e, ye + .25, W + e), (-W - e, ye + .25, z), (0, YR + .25, z), (0, YR + .25, 0), .42, 3, 7, i + 4, vora=.05)
            for s in (-1, 1): biga(m, (s * (W + e), ye + .10, z + .02), (0, YR + .10, z + .02), .10, .36, col=FUSTA * 1.1, faces='lrtb'[:4 if not L else 2])
    # porches a tres lados: faldon de pizarra sobre postes; esquinas a limatesa
    ya, yb, D = 4.95, 3.55, 3.3; R = W + D
    pendent(m, (-R, yb, R), (R, yb, R), (W, ya, W), (-W, ya, W), .34, 12, 3, 11); pendent(m, (R, yb, R), (R, yb, -20.4), (W, ya, -20.4), (W, ya, W), .34, 16, 3, 12); pendent(m, (-R, yb, -W), (-R, yb, R), (-W, ya, W), (-W, ya, -W), .34, 9, 3, 13)
    with m.at(0, 0, 0):
        for x in (-R + .5, -4.5, 0, 4.5, R - .55): pilar(m, x, R - .5, 0 if abs(x) < 5 else 0, 3.45)
        for z in (R - 6.3, R - 11.4, -8., -12., -16., -20.): pilar(m, R - .7, z, P0, 3.45)
        biga(m, (-R + .4, 3.42, R - .5), (R - .4, 3.42, R - .5), .22, .28); biga(m, (R - .7, 3.42, R - .4), (R - .7, 3.42, -20.3), .22, .28); biga(m, (-R + .5, 3.42, R - .4), (-R + .5, 3.42, -W), .22, .28)
        if not L:
            for x in (-4.5, 0, 4.5): [biga(m, (x, 2.7, R - .5), (x + s * .8, 3.35, R - .5), .12, .14) for s in (-1, 1)]
            for z in (R - 6.3, R - 11.4, -8., -12., -16.): [biga(m, (R - .7, 2.7, z), (R - .7, 3.35, z + s * .8), .12, .14) for s in (-1, 1)]
    # galeria acristalada del lado del hotel
    with m.at(-R + .5, 0, -W, ry=-math.pi / 2):
        l = 12; quads(m, [((0, -.6, 0), (l, -.6, 0), (l, .85, 0), (0, .85, 0))], 'planks', FUSTA * 1.2); quads(m, [((0, .85, -.06), (l, .85, -.06), (l, 3.35, -.06), (0, 3.35, -.06))], 'gloss', vd * .9)
        for i in range(m.q(11, 5)): x = i * l / m.q(10, 4); caixa(m, (x, 2.1, 0), (.13, 2.6, .14), 'planks', ch=0, faces='xXZ', col=FUSTA)
        caixa(m, (l / 2, 2.62, 0), (l, .09, .12), 'planks', ch=0, faces='yYZ', col=FUSTA); caixa(m, (l / 2, .88, .03), (l, .14, .2), 'planks', ch=0, faces='yYZ', col=FUSTA)
    with m.at(-R + .5, 0, -W, ry=math.pi): quads(m, [((-D + .5, -.6, 0), (0, -.6, 0), (0, 3.4, 0), (-D + .5, 4.8, 0))], 'planks', FUSTA)
    # nave baja y su cubierta
    X, Z1, Z0_, H, HR = 5.4, -W, -20., 4.3, 7.1; cw = tono(OCRE, .1, H, .2, 1.4, .25)
    with m.at(X, 0, Z1, ry=math.pi / 2): cara(m, 0, Z1 - Z0_, -.6, H, 'stucco_worn', cw, [(x, .75, .42, 2.0) for x in (2.2, 7.0, 11.8)], [(4.6, .5, 1.3, 2.6), (9.4, .5, 1.3, 2.6)], 2.6, .28, .18, CANTO, vd, False, True, 6); [finestrab(m, x, .5, 1.3, 2.6) for x in (4.6, 9.4)]
    with m.at(-X, 0, Z0_, ry=-math.pi / 2): cara(m, 0, Z1 - Z0_, -.6, H, 'stucco_worn', cw, [], [(x, .5, 1.5, 2.9) for x in (2, 5, 8, 11)], 2.6, .28, vid=vd); [finestrab(m, x, .5, 1.5, 2.9) for x in (2, 5, 8, 11)]
    with m.at(X, 0, Z0_, ry=math.pi): cara(m, 0, 2 * X, -.6, H, 'stucco_worn', cw, [], [(3, .5, 1.5, 2.9), (7.8, .5, 1.5, 2.9)], 2.6, .28, vid=vd); [finestrab(m, x, .5, 1.5, 2.9) for x in (3, 7.8)]; quads(m, [((0, H, 0), (2 * X, H, 0), (X, HR, 0), (X, HR, 0))], 'stucco_worn', cw)
    s = .6; k = (HR - H) / X; pendent(m, (-X - s, H - s * k + .2, Z0_ - .7), (-X - s, H - s * k + .2, Z1), (0, HR + .2, Z1), (0, HR + .2, Z0_ - .7), .4, 10, 4, 21); pendent(m, (X + s, H + .2 + .5, Z1), (X + s, H + .7, Z0_ - .7), (0, HR + .2, Z0_ - .7), (0, HR + .2, Z1), .4, 10, 4, 22)
    # chimenea cuadrada con caperuza
    m.box((-3.2, 11.2, -3.4), (1.25, 5.4, 1.25), 'masonry', ch=0, faces='xXzZ', col=PEDRA * .95); m.box((-3.2, 13.95, -3.4), (1.55, .16, 1.55), 'concrete', ch=0, col=CANTO)
    for a, b in ((-.6, -.6), (.6, -.6), (.6, .6), (-.6, .6)): m.box((-3.2 + a, 14.3, -3.4 + b), (.2, .6, .2), 'concrete', ch=0, faces='xXzZ', col=CANTO)
    quads(m, [((-4., 14.6, -2.6), (-2.4, 14.6, -2.6), (-3.2, 15.3, -2.6), (-3.2, 15.3, -2.6)), ((-2.4, 14.6, -4.2), (-4., 14.6, -4.2), (-3.2, 15.3, -4.2), (-3.2, 15.3, -4.2))], 'rock', LLOSA); neu(m, (-2.35, 14.6, -2.5), (-2.35, 14.6, -4.3), (-3.2, 15.35, -4.3), (-3.2, 15.35, -2.5), .2, 3, 2, .12, .2); neu(m, (-4.05, 14.6, -4.3), (-4.05, 14.6, -2.5), (-3.2, 15.35, -2.5), (-3.2, 15.35, -4.3), .2, 3, 2, .12, .2)
    # anden, con su canto claro, la linea amarilla y la nieve apartada
    XE = 9.72; quads(m, [((9.25, P0, 9.4), (XE, P0, 9.4), (XE, P0, -22), (9.25, P0, -22))], 'concrete', FORMIGO)
    with sec(m, (1, 0, 0)): quads(m, [((W - .4, P0, b), (9.25, P0, b), (9.25, P0, a), (W - .4, P0, a)) for a, b in zip(np.linspace(-22, 9.4, 9), np.linspace(-22, 9.4, 9)[1:])], 'concrete', FORMIGO * .8); quads(m, [((XE, -.7, 9.4), (XE, -.7, -22), (XE, P0, -22), (XE, P0, 9.4)), ((W - .4, -.7, 9.4), (XE, -.7, 9.4), (XE, P0, 9.4), (W - .4, P0, 9.4)), ((XE, -.7, -22), (W - .4, -.7, -22), (W - .4, P0, -22), (XE, P0, -22))], 'concrete', FORMIGO * .8)
    with sec(m, (1, 0, 0)): fina(quads)(m, [((XE - .75, P0 + .012, 9.4), (XE - .55, P0 + .012, 9.4), (XE - .55, P0 + .012, -22), (XE - .75, P0 + .012, -22))], 'matte', GROC)
    munt(m, 7.2, 8.9, 1.6, 1.2, .7, P0, 10); munt(m, -7.6, 9.6, 2.4, 1.5, .85, -.1, 10, 1); munt(m, 3.1, 10.3, 2.2, .9, .5, -.1, 9, 2); munt(m, -6.6, -14, 1.3, 5, 1.1, -.1, 10, 3)
    if not L:
        for z in (-9.9, -14): [m.box((6.4, 1.0 + i * .28, z), (.5 if not i else .07, .07 if not i else .3, 2.0), 'planks', ch=0, col=cb) for i in (0, 1)]; [m.box((6.4, .7, z + d), (.4, .55, .08), 'paintmetal', ch=0, faces='xXzZ', col=FERRO) for d in (-.8, .8)]
        for z in (-7., -17.5):  # farol del anden
            m.tube([(R - .7, 3.3, z), (R - .7, 2.95, z)], .03, 4, 'paintmetal', col=FERRO); m.box((R - .7, 2.8, z), (.3, .36, .3), 'gloss', ch=.03, col=HX('#ffe2ae'), em=2.2)
        # cartel del apeadero: madera oscura y letras claras, a los dos lados
        for ry in (math.pi / 2, -math.pi / 2):
            with m.at(R - .7, 2.62, -18 + 8.0, ry=ry): m.box((0, 0, .05), (2.9, .62, .05), 'planks', ch=0, col=FUSTA * .9); rotul(m, 'NÚRIA 1964', 0, -.15, .085, .3, HX('#f3ead2'), .2, .08)
    desgast(m); acaba(m)
def passarela(m):
    """Pasarela cubierta de madera, 25 m a lo largo de Z desde la fachada de la estacion (z = 0): cuchillos en X, forro bajo y tejado de pizarra a dos aguas."""
    L = m.lod; l, w, y0, y1, yr = 25., 1.35, 4.75, 7.35, 8.5; c = FUSTA * 1.15
    m.box((0, y0 - .14, l / 2), (2 * w + .3, .28, l), 'planks', ch=0, along=2, faces='xXyzZY', col=c * .8); n = 8
    for s in (-1, 1):
        x = s * (w + .02); m.box((x, y1 - .1, l / 2), (.2, .24, l), 'planks', ch=0, along=2, col=c); m.box((x, y0 + .06, l / 2), (.22, .3, l), 'planks', ch=0, along=2, col=c)
        with m.at(x, 0, l / 2, ry=s * math.pi / 2): quads(m, [((-l / 2, y0 + .1, -.06), (l / 2, y0 + .1, -.06), (l / 2, y0 + 1.05, -.06), (-l / 2, y0 + 1.05, -.06))], 'planks', c * .85); quads(m, [((-l / 2, y0 + 1.05, -.1), (l / 2, y0 + 1.05, -.1), (l / 2, y1, -.1), (-l / 2, y1, -.1))], 'gloss', VIDRE * .5)
        for i in range(n + 1): z = i * l / n; m.box((x, (y0 + y1) / 2, z), (.18, y1 - y0, .18), 'planks', ch=0, faces='xXzZ', col=c)
        for i in range(n):
            z0, z1 = i * l / n, (i + 1) * l / n; a, b = ((y0 + .1, y1 - .1) if i < n / 2 else (y1 - .1, y0 + .1)); biga(m, (x + s * .03, a, z0), (x + s * .03, b, z1), .1, .14, col=c, caps=False)
    pendent(m, (w + .55, y1 - .1, l + .2), (w + .55, y1 - .1, -.2), (0, yr, -.2), (0, yr, l + .2), .3, 12, 2, 31); pendent(m, (-w - .55, y1 - .1, -.2), (-w - .55, y1 - .1, l + .2), (0, yr, l + .2), (0, yr, -.2), .3, 12, 2, 32)
    for z in (l * .36, l * .72):  # caballetes
        for s in (-1, 1): biga(m, (s * 1.7, -.8, z), (s * 1.15, y0 - .25, z), .3, .3, col=c); m.box((s * 1.7, -.1, z), (.7, 1.0, .7), 'masonry', ch=0, faces='xXzZY', col=PEDRA)
        m.box((0, y0 - .4, z), (3.1, .3, .3), 'planks', ch=0, along=0, col=c); biga(m, (-1.6, .8, z), (1.25, y0 - .5, z), .12, .16, col=c); biga(m, (1.6, .8, z), (-1.25, y0 - .5, z), .12, .16, col=c)
    desgast(m)

# ---------------------------------------------------------------- telecabina
GAL = 2.4  # media distancia entre los dos ramales
XAPA, VTL, ACER = HX('#5d6166'), HX('#202a31'), HX('#c9ced2')
def politja(m, x, y, z, r, col=GROC, g=.22):
    with m.at(x, y, z): m.lathe([(r * .82, -g / 2), (r, -g / 2), (r * .95, 0), (r, g / 2), (r * .82, g / 2)], m.q(22, 10), 'paintmetal', col=col); m.lathe([(0, -.05), (r * .84, -.05)], m.q(22, 10), 'steel', col=col * .6); [m.box((0, 0, 0), (r * 1.7, .12, .16), 'paintmetal', ch=0, col=col * .8) if i == 0 else None for i in range(1)]
def corrons(m, y, n, l, col=FERRO):
    """Tren de poleas bajo el cable, a lo largo de Z."""
    m.box((0, y - .30, 0), (.10, .16, l), 'paintmetal', ch=0, faces='xXyzZY', col=HX('#7f868b'))
    if m.lod: return
    for i in range(n):
        with m.at(-.10, y - .22, (i - (n - 1) / 2) * l / n, rz=math.pi / 2): m.lathe([(0, -.05), (.19, -.05), (.19, .05), (0, .05)], 9, 'rubber', col=col * 1.4)
def baix(m):
    """Estacion inferior del telecabina: zocalo de piedra, nave de chapa gris de costados tumbados con grandes vidrios oscuros y boca abierta hacia +Z. y = 0 en el solar, cable a 9,1."""
    L = m.lod; Z0, Z1, YB, YT, B, T = -23., 0., 4.6, 13.4, 6.9, 4.0; YC = 9.1; n = m.q(7, 3); xs = lambda y: B + (T - B) * (y - YB) / (YT - YB); cp = tono(PEDRA * A(.92, .97, 1.05), .12, 4.6, .2, 1.4, .2)
    for ry, w, z in ((0, B, Z1), (math.pi / 2, (Z1 - Z0) / 2, B), (math.pi, B, -Z0), (-math.pi / 2, (Z1 - Z0) / 2, B)):  # zocalo
        c = (Z0 + Z1) / 2 if abs(math.sin(ry)) > .5 else 0
        with m.at(0, 0, c, ry=ry):
            with m.at(0, 0, z): cara(m, -w, w, -1.2, YB - .5, 'masonry', cp, [], [(x, 1.45, .25, 3.1) for x in ((-3.4, 0, 3.4) if ry == 0 else (-8.2, -4.1, 0, 4.1, 8.2) if abs(math.sin(ry)) > .5 else ())], 2.6, .35, vid=VTL)
    m.box((0, YB - .25, (Z0 + Z1) / 2 + .9), (2 * B + .7, .5, Z1 - Z0 + 2.4), 'concrete', ch=0, col=FORMIGO); m.box((0, YB - .42, Z1 + 3.24), (9.2, 1.0, .1), 'paintmetal', ch=0, col=HX('#c3252c')); rotul(m, 'TELECABINA', 0, YB - .70, Z1 + 3.36, .58, HX('#f7f8f8'), .24, .085)
    Zs = np.linspace(Z0, Z1, n + 1)
    for s in (-1, 1):
        f = lambda q: q if s > 0 else q[::-1]; P = lambda y, z, d=0.: (s * (xs(y) + d), y, z)
        quads(m, [f([P(YB, b), P(YB, a), P(YT, a), P(YT, b)]) for a, b in zip(Zs, Zs[1:])], 'corrugated', XAPA)
        for a, b in zip(Zs, Zs[1:]):  # panos de vidrio inclinados, con montantes claros
            fina(quads)(m, [f([P(YB + .8, b - .25, .05), P(YB + .8, a + .25, .05), P(YT - 2.2, a + .25, .05), P(YT - 2.2, b - .25, .05)])], 'gloss', VTL)
            if not L:
                for y in (YB + .8, YB + 3.6, YT - 2.2): biga(m, P(y, a + .2, .08), P(y, b - .2, .08), .08, .10, 'paintmetal', ACER * .8, False)
                for z in (a + .22, (a + b) / 2, b - .22): biga(m, P(YB + .8, z, .08), P(YT - 2.2, z, .08), .10, .08, 'paintmetal', ACER * .8, False)
        # rotulo corrido sobre los vidrios, a los dos costados: es lo primero que se ve desde la meta
        zc = (Z0 + Z1) / 2; fina(quads)(m, [f([P(YT - 1.85, Z1 - 1.2, .10), P(YT - 1.85, Z0 + 1.2, .10), P(YT - .35, Z0 + 1.2, .10), P(YT - .35, Z1 - 1.2, .10)])], 'gloss', VERMELL * .9)
        with m.at(s * (xs(YT - 1.85) + .13), YT - 1.85, zc, ry=s * math.pi / 2):
            with m.at(rx=-math.atan((B - T) / (YT - YB))): rotul(m, 'TELECABINA', 0, .25, .12, 1.06, HX('#f7f8f8'), .42, .10)
        biga(m, P(YB, Z1 + .02, .1), P(YT, Z1 + .02, .1), .34, .34, 'paintmetal', ACER, faces='lrtb')
        neu(m, (s * (T + .5), YT + .02, Z1 + .6 if s > 0 else Z0 - .4), (s * (T + .5), YT + .02, Z0 - .4 if s > 0 else Z1 + .6), (0, YT + .95, Z0 - .4 if s > 0 else Z1 + .6), (0, YT + .95, Z1 + .6 if s > 0 else Z0 - .4), .5, 12, 3, .3, .3, 40 + s)
    for z, r in ((Z0 - .4, -1), (Z1 + .6, 1)): q = ((-T - .5, YT - .35, z), (T + .5, YT - .35, z), (0, YT + .95, z), (0, YT + .95, z)); q2 = ((-T - .5, YT - .35, z), (T + .5, YT - .35, z), (T + .5, YT + .02, z), (-T - .5, YT + .02, z)); quads(m, [a if r > 0 else a[::-1] for a in (q2,)], 'paintmetal', ACER * .7); quads(m, [((-T - .5, YT + .02, z), (T + .5, YT + .02, z), (0, YT + .95, z), (0, YT + .95, z))[::r]], 'paintmetal', ACER * .7)
    quads(m, [((-T - .5, YT - .35, Z0 - .4), (T + .5, YT - .35, Z0 - .4), (T + .5, YT - .35, Z1 + .6), (-T - .5, YT - .35, Z1 + .6))], 'corrugated', XAPA * .5); [quads(m, [q if s > 0 else q[::-1]], 'paintmetal', ACER * .7) for s in (-1, 1) for q in [((s * (T + .5), YT - .35, Z1 + .6), (s * (T + .5), YT - .35, Z0 - .4), (s * (T + .5), YT + .02, Z0 - .4), (s * (T + .5), YT + .02, Z1 + .6))]]
    quads(m, [((B, YB, Z0), (-B, YB, Z0), (-T, YT, Z0), (T, YT, Z0))], 'corrugated', XAPA)
    # interior: fondo oscuro, poleas y viga naranja
    quads(m, [((-B, YB + .02, Z1), (B, YB + .02, Z1), (B, YB + .02, Z0 + 9), (-B, YB + .02, Z0 + 9))], 'concrete', FORMIGO * .35, suau=(0, .3, 1)); quads(m, [((-B + .1, YB, Z0 + 9), (B - .1, YB, Z0 + 9), (T - .1, YT, Z0 + 9), (-T + .1, YT, Z0 + 9))], 'matte', HX('#0b0c0d'), suau=(0, -1, 0)); [m.box((x, YT - .75, z), (.16, .1, 2.6), 'gloss', ch=0, faces='xXyzZ', col=HX('#ffe9c4'), em=2.6) for x in (-2.2, 2.2) for z in (-3, -8)]
    for s in (-1, 1): q = ((s * (B - .1), YB, Z0 + 9), (s * (B - .1), YB, Z1), (s * (T - .1), YT, Z1), (s * (T - .1), YT, Z0 + 9)); quads(m, [q if s > 0 else q[::-1]], 'corrugated', lambda P: XAPA * np.clip(.12 + .06 * (P[:, 2:] + 14), .1, .9))
    politja(m, 0, YC, -9.5, GAL); m.box((0, YC + .9, -5.5), (1.1, .8, 11.6), 'paintmetal', ch=.05, col=HX('#e8792a')); m.box((0, YC + 2.2, -5.5), (.5, 2.0, .5), 'paintmetal', ch=0, col=HX('#3f8f5a'))
    for s in (-1, 1):
        m.box((s * GAL, YC + .75, -4.4), (.5, .5, 10), 'paintmetal', ch=0, col=HX('#3f8f5a'))
        with m.at(s * GAL, 0, -1.3): corrons(m, YC, 8, 4.2)
        m.box((s * 1.3, YB + 1.2, -7), (.12, 1.1, 4), 'paintmetal', ch=0, col=GROC)
    m.box((0, YB + .33, -4.4), (2.9, .68, 9), 'concrete', ch=0, faces='xXyYZ', col=FORMIGO * .7)  # anden entre los dos ramales, a la altura del suelo de las cabinas
    # boca triangulada
    X = lambda y: xs(y); c = dict(lay='paintmetal', col=ACER, caps=False); z = Z1 + .05
    for a, b in (((-X(12.2), 12.2), (X(12.2), 12.2)), ((-X(12.2), 12.2), (-1.6, YT - .3)), ((-1.6, YT - .3), (0, 12.2)), ((0, 12.2), (1.6, YT - .3)), ((1.6, YT - .3), (X(12.2), 12.2)), ((-X(YB), YB), (-X(12.2) + 1.1, 12.2)), ((X(YB), YB), (X(12.2) - 1.1, 12.2)), ((-X(8.6), 8.6), (-5.05, 10.2)), ((X(8.6), 8.6), (5.05, 10.2))): biga(m, (*a, z), (*b, z), .2, .2, **c)
    # muelle de salida y monton al pie
    m.box((0, YB - .1, Z1 + 1.9), (2 * B - 1, .24, 2.6), 'paintmetal', ch=0, col=XAPA); barana(m, [(-B + .6, Z1 + .1), (-B + .6, Z1 + 3.1)], 1.05, .5, ACER, .02, YB); barana(m, [(B - .6, Z1 + .1), (B - .6, Z1 + 3.1)], 1.05, .5, ACER, .02, YB)
    for s in (-1, 1): [biga(m, (s * 5.2, YB - 2.2, Z1 + .1), (s * 5.2, YB - .2, Z1 + 2.7), .2, .24, 'paintmetal', XAPA)]
    for i, (x, z, a, b, h) in enumerate(((-B - .9, -4, 1.5, 4, 1.1), (B + .9, -9, 1.6, 6, 1.3), (-B - .8, -16, 1.5, 5, .9), (5.2, 1.4, 1.8, 1.2, .7), (0, Z0 - .9, 5, 1.6, 1.2))): munt(m, x, z, a, b, h, -.1, 11, i)
    desgast(m); acaba(m)
def dalt(m):
    """Estacion superior: zocalo de hormigon y ocre, tejado azul a dos aguas hasta el zocalo, pinon de vidrio triangulado hacia +Z, por donde entran las cabinas, y mastil de radio. Cable a 8,5."""
    L = m.lod; Z0, Z1, YB, YR, B = -25., 1., 3.6, 19.4, 8.2; BL, BLF = HX('#2c5fa8'), HX('#1d4076'); YC = 8.5; xs = lambda y: B * (YR - y) / (YR - YB); co = tono(OCRE, .1, 3.6, .2, 1.2, .25)
    for ry, w, z in ((0, B - .3, Z1), (math.pi / 2, (Z1 - Z0) / 2, B - .3), (math.pi, B - .3, -Z0), (-math.pi / 2, (Z1 - Z0) / 2, B - .3)):
        with m.at(0, 0, (Z0 + Z1) / 2 if abs(math.sin(ry)) > .5 else 0, ry=ry):
            with m.at(0, 0, z): cara(m, -w, w, -2.4, YB, 'stucco_worn', co, [], [(x, 1.3, .4, 2.8) for x in ((-5, -1.7, 1.7, 5) if ry == 0 else (-9, -4.5, 0, 4.5, 9) if abs(math.sin(ry)) > .5 else ())], 3, .3, vid=VTL)
    m.box((0, YB - .1, (Z0 + Z1) / 2), (2 * B + .5, .4, Z1 - Z0 + .6), 'concrete', ch=0, col=FORMIGO); Zs = np.linspace(Z0 - .6, Z1 + 1.2, m.q(9, 3)); e = .5
    for s in (-1, 1):
        f = lambda q: q if s > 0 else q[::-1]; P = lambda y, z, d=0.: (s * (xs(y) + d), y + d * .5, z)
        quads(m, [f([P(YB - e, b), P(YB - e, a), P(YR, a), P(YR, b)]) for a, b in zip(Zs, Zs[1:])], 'corrugated', BL); quads(m, [f([P(YB - e, a, -.25), P(YB - e, b, -.25), P(YR - .3, b, 0), P(YR - .3, a, 0)]) for a, b in ((Z0 - .6, Z1 + 1.2),)], 'planks', BLF * .5)
        for z in Zs[::1] if not L else (): biga(m, P(YB - e, z, .05), P(YR, z, .05), .12, .1, 'paintmetal', BLF, False)
        a, b = (Z1 + 1.2, Z0 - .6) if s > 0 else (Z0 - .6, Z1 + 1.2); neu(m, P(YB - e + .2, a, .02), P(YB - e + .2, b, .02), P(YB + 3.4, b, .02), P(YB + 3.4, a, .02), .4, 12, 3, .3, .5, 50 + s)  # la nieve solo aguanta abajo y en la cumbrera
        neu(m, P(YR - 1.6, a, .02), P(YR - 1.6, b, .02), (0, YR + .05, b), (0, YR + .05, a), .28, 10, 2, .2, .5, 52 + s)
    # pinones: vidrio con malla triangular azul; el de delante, abierto hasta 12,4
    c = dict(lay='paintmetal', col=BL, caps=False)
    for z, ry in ((Z1, 0), (Z0, math.pi)):
        with m.at(0, 0, z, ry=ry):
            y0 = 12.4 if ry == 0 else YB; quads(m, [((-xs(y0), y0, 0), (xs(y0), y0, 0), (0, YR, 0), (0, YR, 0))], 'gloss', VTL * 1.3); N = m.q(4 if ry == 0 else 6, 2)
            for i in range(N):
                a, b = y0 + (YR - y0) * i / N, y0 + (YR - y0) * (i + 1) / N; biga(m, (-xs(a), a, .08), (xs(a), a, .08), .14, .16, **c); k = N - i
                for j in range(k): xa = -xs(a) + 2 * xs(a) * j / k; xb = -xs(a) + 2 * xs(a) * (j + 1) / k; xm = (xa + xb) / 2; biga(m, (xa, a, .08), (xm, b, .08), .12, .12, **c); biga(m, (xb, a, .08), (xm, b, .08), .12, .12, **c)
            for s in (-1, 1): biga(m, (s * xs(YB), YB, .1), (0, YR, .1), .3, .34, **c)
    quads(m, [((-xs(YB) + .2, YB, Z1 - 9), (xs(YB) - .2, YB, Z1 - 9), (.2, YR - .5, Z1 - 9), (-.2, YR - .5, Z1 - 9))], 'matte', HX('#0b0c0d'), suau=(0, -1, 0)); [m.box((x, 11.4, z), (.16, .1, 2.4), 'gloss', ch=0, faces='xXyzZ', col=HX('#ffe9c4'), em=2.6) for x in (-1.9, 1.9) for z in (-2, -6)]; quads(m, [((-B + .4, YB + .12, Z1), (B - .4, YB + .12, Z1), (B - .4, YB + .12, Z1 - 9), (-B + .4, YB + .12, Z1 - 9))], 'concrete', FORMIGO * .4, suau=(0, .3, 1))
    politja(m, 0, YC, -6, GAL); vp = HX('#3f8f5a'); m.box((0, YB + .58, -2.6), (2.9, .96, 6.6), 'concrete', ch=0, faces='xXyYZ', col=FORMIGO * .7)
    for s in (-1, 1): m.box((s * (GAL + 1.3), 6.4, 1.6), (.4, 5.6, .4), 'paintmetal', ch=0, col=vp); m.box((s * GAL, YC + .75, -2.6), (.5, .5, 8), 'paintmetal', ch=0, col=vp)
    m.box((0, 9.4, 1.6), (2 * GAL + 3.4, .5, .5), 'paintmetal', ch=0, col=vp)
    for s in (-1, 1):
        with m.at(s * GAL, 0, 1.6): corrons(m, YC, 8, 4.0)
    m.box((0, YB, Z1 + 2.2), (12, .3, 3.6), 'paintmetal', ch=0, col=XAPA); [biga(m, (s * 5, -2, Z1 + 3), (s * 5, YB, Z1 + 3), .3, .3, 'paintmetal', XAPA) for s in (-1, 1)]; [barana(m, [(s * 5.8, Z1 + .4), (s * 5.8, Z1 + 3.9)], 1.05, .5, ACER, .02, YB + .1) for s in (-1, 1)]
    # mastil de celosia blanco y rojo
    x, z = 10.6, -20.; w = .45; H = 30.
    for i in range(5):
        a, b = -2 + i * (H + 2) / 5, -2 + (i + 1) * (H + 2) / 5; cc = VERMELL if i % 2 == 0 else BLANC
        for t in range(3):
            u, v = [(x + w * math.sin(k * TAU / 3), z + w * math.cos(k * TAU / 3)) for k in (t, t + 1)]; m.tube([(u[0], a, u[1]), (u[0], b, u[1])], .06, m.q(4, 3), 'paintmetal', caps=False, col=cc)
            for j in range(m.q(5, 2)): d = (b - a) / m.q(5, 2); m.tube([(u[0], a + j * d, u[1]), (v[0], a + (j + 1) * d, v[1])], .03, 3, 'paintmetal', caps=False, col=cc)
    if not L:
        for y in (22, 25.5):
            with m.at(x, y, z + .5, rx=.0): m.lathe([(0, 0), (.3, .06), (.55, .22), (.62, .3)], 10, 'paintmetal', col=BLANC) if False else m.ball((0, 0, .3), .55, 10, 6, 'paintmetal', sq=(1, 1, .35), col=BLANC)
    for i, (px, pz, a, b, h) in enumerate(((-B - .6, -6, 1.6, 5, 1.8), (B + .6, -8, 1.6, 5, 1.6), (-B - .6, -18, 1.6, 5, 1.4), (0, Z0 - 1.2, 6, 1.8, 1.6))): munt(m, px, pz, a, b, h, -.2, 11, i)
    desgast(m); acaba(m)
def _pilona(m, R, tel):
    """Pilona con y = 0 en el cable: fuste redondo que se hunde en el terreno, cruceta, trenes de poleas y plataformas. El pie acolchado es otra pieza."""
    L = m.lod; g = HX('#8d9a94') if tel else HX('#9aa0a4'); G = GAL if tel else 2.1; yb = -26 if tel else -24
    m.tube([(0, yb, 0), (0, -6, 0), (0, -.75, 0)], [R * 1.25, R * 1.02, R * .8], m.q(12, 6), 'paintmetal', caps=False, col=g); m.box((0, -.72, 0), (2 * G + .9, .42, .46), 'paintmetal', ch=.03, faces='xXyzZY', col=g * .95)
    if not L: [biga(m, (s * .9, -.95, 0), (0, -1.9, 0), .2, .2, 'paintmetal', g) for s in (-1, 1)]
    n, l = (8, 4.4) if tel else (6, 3.0)
    for s in (-1, 1):
        with m.at(s * G, 0, 0): corrons(m, 0, n, l); not L and [m.box((0, -.52, z), (.16, .3, .5), 'paintmetal', ch=0, col=g * .8) for z in (-l / 4, l / 4)]
        if not L:  # pasarela de mantenimiento, calada
            x = s * (G + .55); m.box((x, -.98, 0), (.6, .05, l), 'louver', ch=0, col=HX('#9ea4a6')); c = HX('#aab0b2')
            for y in (0.05, -.45): m.tube([(x + s * .3, y, -l / 2), (x + s * .3, y, l / 2)], .022, 3, 'steel', caps=False, col=c)
            for z in np.linspace(-l / 2, l / 2, 5): m.tube([(x + s * .3, -.98, z), (x + s * .3, .05, z)], .022, 3, 'steel', caps=False, col=c)
    for s in (-1, 1): m.tube([(s * .35, -.5, 0), (s * .35, .95, 0)], .05, m.q(5, 3), 'paintmetal', caps=False, col=g)
    m.box((0, .95, 0), (2 * G + 1.2, .10, .14), 'paintmetal', ch=0, col=g)
    if L: return
    for z in (R + .22,):
        for s in (-1, 1): m.tube([(s * .2, yb, z + .1), (s * .2, -1.0, z)], .025, 3, 'steel', caps=False, col=ACER)
        for y in np.arange(-21, -1.1, .62): m.tube([(-.2, y, z + .05), (.2, y, z + .05)], .016, 3, 'steel', caps=False, col=ACER)
    with m.at(0, -4.2, R * 1.0 + .02): m.box((0, 0, .18), (.62, .62, .04), 'paintmetal', ch=0, col=HX('#f2f2ee'))
def torre(m): _pilona(m, .52, True)
def torre_c(m): _pilona(m, .36, False)
def peu(m):
    """Pie de pilona: dado de hormigon, colchoneta naranja de 2,2 m con sus cinchas y la nieve amontonada."""
    m.lathe([(1.25, -1.2), (1.2, .18), (.9, .22)], m.q(12, 7), 'concrete', col=FORMIGO); n = m.q(14, 7)
    m.lathe([(.93, .15), (1.0, .3), (1.0, 2.2), (.9, 2.36), (.5, 2.4)], n, 'canvas', col=TARONJA)
    if not m.lod: [m.lathe([(1.015, y), (1.03, y + .02), (1.03, y + .1), (1.015, y + .12)], n, 'rubber', col=FERRO * 1.3) for y in (.62, 1.72)]
    munt(m, 0, -.2, 2.3, 2.2, .75, -.5, 12); munt(m, 0, 0, .86, .86, .3, 2.34, 10, 1)
SECC = [(.30, 0.), (.66, .10), (1.02, .92), (1.02, 1.06), (.72, 2.02), (.30, 2.14)]  # media seccion de la cabina, de abajo arriba
def _cabina(m, col):
    """Cabina de ocho plazas: costado hexagonal, lo mas ancho a media altura; marco blanco grueso, vidrio tintado y faldon de color. y = 0 en el cable."""
    L = m.lod; Y = -4.25; hz = 1.0; P = [(x, y + Y) for x, y in SECC]; Q = P + [(-x, y) for x, y in P[::-1]]; k = len(Q); vd = HX('#1b2730') * .8; W = BLANC
    with sec(m, (0, 0, 1), .30), m.at(0, 1.09, 0, sc=1.15):
        for z, s in ((hz, 1), (-hz, -1)):  # testeros
            a = [(x * .97, y, z) for x, y in Q]; quads(m, [[a[i], a[k - 1 - i], a[k - 2 - i], a[i + 1]][::(-1 if s > 0 else 1)] for i in range(k // 2 - 1)], 'gloss', W) if L else None
            if not L:
                f = lambda x0, x1, y0, y1, d, lay, c: None
                for i in range(k // 2 - 1): quads(m, [[a[i], a[k - 1 - i], a[k - 2 - i], a[i + 1]][::(-1 if s > 0 else 1)]], 'gloss', col if i == 1 else W)
            wi = lambda y: float(np.interp(y, [p[1] - Y for p in P], [p[0] for p in P])); g = lambda ys, m0, d: [[(-wi(y) + m0, y + Y, z + s * d) for y in ys], [(wi(y) - m0, y + Y, z + s * d) for y in ys]]
            for ys, m0, c in (((1.10, 1.95), .13, vd), ((.30, .86), .16, vd * .8)): l, r = g(ys, m0, .012); fina(quads)(m, [[l[0], r[0], r[1], l[1]][::s]], 'gloss', c)
            if not L: m.box((0, 1.0 + Y, z + s * .05), (1.86, .09, .1), 'rubber', ch=.02, col=FERRO)
        for i in range(k):  # costados, uno por tramo del perfil
            a, b = Q[i], Q[(i + 1) % k]; c = FERRO if i in (k - 1,) else HX('#2b2f33') if i in (0, k - 2) else col if i in (1, k - 3) else W; q = [(a[0], a[1], hz), (a[0], a[1], -hz), (b[0], b[1], -hz), (b[0], b[1], hz)]; quads(m, [q], 'gloss', c)
        for s in (-1, 1):
            for i, d, c, zz in ((3, .1, vd, .86), (1, .12, vd * .85, .86)):
                a, b = A(*P[i]), A(*P[i + 1]); n = nrm(A(b[1] - a[1], a[0] - b[0])) * .014; e = nrm(b - a); a, b = a + e * (d if i == 3 else .34) + n, b - e * d + n; q = [(s * a[0], a[1], zz), (s * a[0], a[1], -zz), (s * b[0], b[1], -zz), (s * b[0], b[1], zz)]; fina(quads)(m, [q if s > 0 else q[::-1]], 'gloss', c)
            if not L:
                a, b = A(*P[3]), A(*P[4]); q = [(s * (a[0] + .02), a[1] + .02, .05), (s * (a[0] + .02), a[1] + .02, -.05), (s * (b[0] + .02), b[1], -.05), (s * (b[0] + .02), b[1], .05)]; fina(quads)(m, [q if s > 0 else q[::-1]], 'gloss', W); a, b = A(*P[1]), A(*P[2]); q = [(s * (a[0] + .02), a[1] + .02, .05), (s * (a[0] + .02), a[1] + .02, -.05), (s * (b[0] + .02), b[1], -.05), (s * (b[0] + .02), b[1], .05)]; fina(quads)(m, [q if s > 0 else q[::-1]], 'gloss', W)
                with m.at(s * 1.05, 1.18 + Y, .55): m.box((0, .12, 0), (.1, .5, .34), 'paintmetal', ch=.02, col=FERRO); [m.tube([(s * .05, -.1, z), (s * .05, .9, z)], .028, 4, 'gloss', col=HX(c)) for z, c in ((-.08, '#f2b81c'), (.0, '#d2202a'), (.08, '#2f7ad0'))]  # esquis en el portaesquis
        # siluetas y brazo con la pinza
        if not L:
            for x, c in ((-.36, '#c23a2a'), (.3, '#2c6fb0')):
                for z in (hz + .018, -hz - .018): f = 1 if z > 0 else -1; q = [(x - .2, 1.13 + Y, z), (x + .2, 1.13 + Y, z), (x + .15, 1.42 + Y, z), (x - .15, 1.42 + Y, z)]; fina(quads)(m, [q[::f], [(x - .1, 1.46 + Y, z), (x + .1, 1.46 + Y, z), (x + .09, 1.70 + Y, z), (x - .09, 1.70 + Y, z)][::f]], 'gloss', HX(c) * .28)
    with sec(m, (0, 0, 1), .30):
        c = HX('#aab1b6'); m.tube([(0, -1.37, 0), (0, -1.2, 0), (.34, -.95, 0), (.34, -.42, 0), (.05, -.08, 0)], .065, m.q(6, 3), 'paintmetal', caps=False, col=c); m.box((0, -1.28, 0), (.58, .16, 1.44), 'paintmetal', ch=.02, col=FERRO * 2); m.box((.04, -.02, 0), (.2, .2, .62), 'paintmetal', ch=0, col=FERRO * 1.6)
    neu(m, (-.71, -1.35, 1.06), (.71, -1.35, 1.06), (.71, -1.35, -1.06), (-.71, -1.35, -1.06), .18, 4, 4, .18, .4)
def cabina(m): _cabina(m, VERMELL); acaba(m)

# ---------------------------------------------------------------- telesilla
def cadira(m, gent=0):
    """Silla de cuatro plazas colgada a 3,3 m del cable (y = 0): asientos oscuros, brazo gris y apoyapies. gent = esquiadores sentados."""
    L = m.lod; g = HX('#9aa2a7'); d = HX('#23282d'); w = .98; Y = -3.25
    with sec(m, (0, 0, 1), .30):
        t = lambda P, r=.032: m.tube(P, r, 3, 'paintmetal', caps=False, col=g); m.tube([(0, -.05, 0), (.0, -.5, -.28), (0, Y + 1.25, -.34)], .045, m.q(4, 3), 'paintmetal', caps=False, col=g)
        m.box((0, 0, 0), (.14, .16, .5), 'paintmetal', ch=0, faces='xXzZY', col=FERRO * 1.6)
        for q in ([((-w, Y, .28), (w, Y, .28), (w, Y - .02, -.24), (-w, Y - .02, -.24)), ((-w, Y - .02, -.24), (w, Y - .02, -.24), (w, Y + .55, -.38), (-w, Y + .55, -.38))]): quads(m, [q, q[::-1]], 'rubber', d)
        if not L: t([(-w, Y + .02, .3), (-w - .06, Y + .3, -.28), (-w * .8, Y + 1.25, -.34), (w * .8, Y + 1.25, -.34), (w + .06, Y + .3, -.28), (w, Y + .02, .3)], .03); m.box((0, Y - .03, .28), (2 * w, .05, .06), 'paintmetal', ch=0, faces='yYZ', col=g)
        if not L and gent: t([(-w, Y + .5, -.2), (-w * .95, Y + .34, .42), (w * .95, Y + .34, .42), (w, Y + .5, -.2)], .022); t([(0, Y + .34, .42), (0, Y - .42, .62)], .02); t([(-w * .7, Y - .42, .62), (w * .7, Y - .42, .62)], .02)
        r = np.random.default_rng(77 + gent); cj = ['#e23b2e', '#f2b81c', '#1f7fc4', '#7bb93a', '#d8467e', '#e9762b']; cp = ['#22262c', '#2d3f63', '#5a2b2b', '#3a3a3a']; cc = ['#f2f2f0', '#16181a', '#e23b2e', '#2bb0b8']
        for i in range(gent):
            x = (-.72, -.24, .24, .72)[i if gent > 2 else i * 2]; J, Pn, Cs = HX(cj[(i * 2 + gent) % 6]), HX(cp[(i + gent) % 4]), HX(cc[i % 4]); b = dict(ch=0)
            if L: m.box((x, Y + .32, -.1), (.42, .66, .3), 'matte', faces='xXzZ', col=J, **b); m.box((x, Y - .1, .3), (.36, .5, .3), 'matte', faces='xXZz', col=Pn, **b); m.box((x, Y + .78, -.06), (.24, .27, .26), 'gloss', faces='xXzZ', col=Cs, **b); continue
            m.box((x, Y + .33, -.1), (.42, .62, .28), 'canvas', faces='xXzZY', col=J, **b); m.box((x, Y + .1, .18), (.38, .18, .5), 'canvas', faces='xXyYZ', col=Pn, **b); m.box((x, Y - .2, .40), (.34, .5, .17), 'canvas', faces='xXzZ', col=Pn, **b); m.box((x, Y - .52, .46), (.32, .2, .3), 'plastic', faces='xXzZ', col=FERRO * 1.5, **b)
            m.ball((x, Y + .79, -.08), .155, 7, 4, 'gloss', col=Cs); m.box((x, Y + .77, .06), (.22, .1, .06), 'gloss', faces='xXyYZ', col=HX('#f09a2a') if i % 2 else HX('#22384a'), **b)
            for s in (-1, 1): m.tube([(x + s * .22, Y + .55, -.1), (x + s * .24, Y + .3, .12), (x + s * .12, Y + .36, .4)], .06, 3, 'canvas', caps=False, col=J * .92); e = r.uniform(-.06, .06); ck = HX(cj[(i + 3) % 6]); quads(m, [((x + s * .09 - .05, Y - .63 + e, 1.25), (x + s * .09 + .05, Y - .63 + e, 1.25), (x + s * .09 + .05, Y - .63 - e, -.35), (x + s * .09 - .05, Y - .63 - e, -.35)), ((x + s * .09 - .05, Y - .63 + e, 1.25), (x + s * .09 + .05, Y - .63 + e, 1.25), (x + s * .09 + .05, Y - .63 - e, -.35), (x + s * .09 - .05, Y - .63 - e, -.35))[::-1]], 'gloss', ck)
def cadira_ple(m): cadira(m, 4)
def cadira_dos(m): cadira(m, 2)
def _terminal(m, dalt):
    """Estacion del telesilla: carenado blanco y azul sobre dos patas, polea de 4,2 m debajo y caseta de madera con nieve. +Z = hacia la primera pilona; cable a 4,7."""
    L = m.lod; YC, G = 4.7, 2.1; az = HX('#2466b8')
    S = [(1.3, YC + .35), (2.45, YC + .5), (2.7, YC + .95), (2.35, YC + 1.55), (1.2, YC + 1.95), (0, YC + 2.05)]; S = S if not L else [S[0], S[2], S[3], S[5]]; Q = S + [(-x, y) for x, y in S[-2::-1]]; k = len(Q); Zs = [-3.9, -3.2, 2.2, 3.4] if not L else [-3.9, 3.4]; f = [.72, 1, 1, .72] if not L else [1, 1]
    G_ = np.array([[(x * a, YC + .35 + (y - YC - .35) * (a * .5 + .5), z) for x, y in Q] for z, a in zip(Zs, f)]); quads(m, malla(G_), 'gloss', BLANC); [quads(m, [[tuple(G_[j][i]), tuple(G_[j][k - 1 - i]), tuple(G_[j][k - 2 - i]), tuple(G_[j][i + 1])][::(-1 if j else 1)] for i in range(k // 2)], 'gloss', BLANC) for j in (0, -1)]
    for s in (-1, 1): X = 2.72; q = ((s * X, YC + .72, 2.2), (s * X, YC + .72, -3.2), (s * X, YC + 1.12, -3.2), (s * X, YC + 1.12, 2.2)); fina(quads)(m, [q if s > 0 else q[::-1]], 'gloss', az)
    quads(m, [tuple(tuple(p) for p in q) for q in [(G_[0][0], G_[0][-1], G_[-1][-1], G_[-1][0])]], 'paintmetal', XAPA * .5); neu(m, (-2.1, YC + 1.72, 2.6), (2.1, YC + 1.72, 2.6), (2.1, YC + 1.72, -3.4), (-2.1, YC + 1.72, -3.4), .45, 5, 6, .3, .3, 61)
    politja(m, 0, YC, -1.3, G, HX('#d9dde0')); m.tube([(0, YC + .4, -1.3), (0, YC - .5, -1.3)], .35, m.q(10, 6), 'paintmetal', col=XAPA)
    for z in (-2.9, 1.4): m.box((0, YC / 2 - .3, z), (.62, YC + 1.2, .5), 'paintmetal', ch=.04, faces='xXyYzZ', col=az * .9)
    for s in (-1, 1):
        with m.at(s * G, 0, 2.7): corrons(m, YC, 5, 2.6)
    # caseta del maquinista
    with m.at(5.6, 0, -2.2):
        cos(m, (-1.5, 1.5, -1.6, 1.6), -.8, 2.5, 'planks', tono(FUSTA * 1.7, .1, 2.5, .1, 1, .1), F=dict(rets=[(1.5, 1.05, 1.0, 2.2)]), L=dict(rets=[(1.6, 1.1, 1.0, 2.2)]), R=dict(rets=[(1.6, .7, 1.0, 2.2)]), vid=VIDRE)
        for s in (-1, 1): a, b = (2.0, -2.0) if s > 0 else (-2.0, 2.0); pendent(m, (s * 1.95, 2.35, a), (s * 1.95, 2.35, b), (0, 3.4, b), (0, 3.4, a), .36, 4, 3, 63 + s)
        for z, r in ((1.6, 1), (-1.6, -1)): quads(m, [((-1.5, 2.5, z), (1.5, 2.5, z), (0, 3.3, z), (0, 3.3, z))[::r]], 'planks', FUSTA * 1.6)
        munt(m, 1.9, 0, .9, 2, .6, -.1, 9)
    if dalt: munt(m, 0, -7.5, 7, 3.5, 1.0, -.6, 14, 3); return
    # panel de pistas
    with m.at(-6.4, 0, -8.5, ry=.5): [m.box((s * 1.5, 1.5, 0), (.16, 3.6, .16), 'planks', ch=0, col=FUSTA * 1.5) for s in (-1, 1)]; m.box((0, 2.3, .06), (3.3, 1.7, .08), 'paintmetal', ch=0, col=HX('#e9eef2')); fina(quads)(m, [((a, 1.6, .11), (b, 1.6, .11), (d, h, .11), (d, h, .11)) for a, b, d, h in ((-1.5, .3, -.5, 2.95), (-.3, 1.5, .6, 2.75))], 'matte', HX('#8fb4d8')); not L and fina(quads)(m, [((x, 1.65, .12), (x + .07, 1.65, .12), (x + .07 + e, 2.4, .12), (x + e, 2.4, .12)) for x, e in ((-1.0, .4), (-.4, -.15), (.4, .2), (.9, -.2))], 'matte', VERMELL); neu(m, (-1.7, 3.16, .2), (1.7, 3.16, .2), (1.7, 3.16, -.12), (-1.7, 3.16, -.12), .16, 6, 1, .08, .5)
    munt(m, -4.6, .5, 1.6, 2.4, .7, -.1, 10, 4)
def cua(m):
    """Valla de la cola del telesilla: red naranja de 2,6 m entre dos postes."""
    for x in (-1.3, 1.3): m.tube([(x, -.3, 0), (x, 1.15, 0)], .04, m.q(6, 4), 'paintmetal', col=HX('#2466b8')); not m.lod and m.ball((x, 1.16, 0), .06, 6, 4, 'matte', col=NEU)
    for y in m.q((.32, .62, .92), (.62,)): m.grid(np.array([[(-1.3, y - m.q(.10, .3), 0), (1.3, y - m.q(.10, .3), 0)], [(-1.3, y + m.q(.10, .3), 0), (1.3, y + m.q(.10, .3), 0)]]), 'canvas', double=True, col=np.broadcast_to(TARONJA, (2, 2, 3)))
def cad_baix(m): _terminal(m, False); acaba(m)
def cad_dalt(m): _terminal(m, True); acaba(m)

# ---------------------------------------------------------------- piezas a ras de calzada
def via_pas(m):
    """2 m de via en el paso: tablones a ras de carril (y = 0), con la garganta de cada rueda y la cremallera hundida."""
    h = 1.0
    with sec(m, (0, 0, 1), .30):
        c = HX('#4b3a2e') * 1.2; y = .012
        for x0, x1 in ((-1.55, -.575), (-.40, -.12), (.12, .40), (.575, 1.55)):
            n = max(1, round((x1 - x0) / .29)) if not m.lod else 1
            for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; quads(m, [((a, y, h), (b, y, h), (b, y, -h), (a, y, -h))], 'planks', c * m.rng.uniform(.6, 1.15))
        quads(m, [((a, y - .004, h), (b, y - .004, h), (b, y - .004, -h), (a, y - .004, -h)) for a, b in ((-.575, -.40), (-.12, .12), (.40, .575))], 'rubber', HX('#1a1b1d'))
        # canto hasta el terreno: 12 cm de tablon, que es lo que asoma en la calzada; debajo, nieve, que fuera de ella cae 28 cm
        for y0, y1, mt, cl in ((-.11, y, 'planks', c * .5), (-.42, -.11, 'matte', NEU * .97)): quads(m, [((1.55, y0, h), (1.55, y0, -h), (1.55, y1, -h), (1.55, y1, h)), ((-1.55, y0, -h), (-1.55, y0, h), (-1.55, y1, h), (-1.55, y1, -h)), ((-1.55, y0, h), (1.55, y0, h), (1.55, y1, h), (-1.55, y1, h)), ((1.55, y0, -h), (-1.55, y0, -h), (-1.55, y1, -h), (1.55, y1, -h))], mt, cl)
        for s in (-1, 1): quads(m, [((s * .5 - .04, y + .004, h), (s * .5 + .04, y + .004, h), (s * .5 + .04, y + .004, -h), (s * .5 - .04, y + .004, -h))], 'steel', HX('#b9b7b2'))
        for i in range(m.q(17, 1)): z = -h + (i + .5) * 2 / m.q(17, 1); quads(m, [((-.05, y, z + (.03 if not m.lod else h)), (.05, y, z + (.03 if not m.lod else h)), (.05, y, z - (.03 if not m.lod else h)), (-.05, y, z - (.03 if not m.lod else h)))], 'steel', HX('#6b6c6e'))
def stop(m):
    """STOP pintado y su linea de detencion, 3,2 m de ancho y 4,4 de largo: se lee en escorzo. +Z = hacia el que llega. Gastado por las ruedas."""
    k = 3.9; Q = []; x = -(4 * .57 + 3 * .26) / 2; r = m.rng; N = m.q(5, 1); W = HX('#e9e6de')
    for c in 'STOP':
        for a, b, d, e in LT[c]:
            u = A(d - a, e - b); u /= np.linalg.norm(u); p = A(u[1], -u[0]) * A(.085, .045)
            for i in range(N): t0, t1 = i / N, (i + 1) / N; q = lambda t, s: (x + a + (d - a) * t + p[0] * s, 0, -(b + (e - b) * t + p[1] * s) * k + k / 2 + .5); Q.append([q(t0, 1), q(t1, 1), q(t1, -1), q(t0, -1)])
        x += .57 + .26
    Q = np.array(Q); n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])[:, 1]; Q[n < 0] = Q[n < 0][:, ::-1]; z = -k / 2 - .35
    with sec(m, (0, 0, 1), .30): quads(m, Q, 'matte', np.repeat(r.uniform(.72, 1.0, len(Q)), 4)[:, None] * W); quads(m, [((-1.85, 0, z), (1.85, 0, z), (1.85, 0, z - .45), (-1.85, 0, z - .45))], 'matte', W * .95)

MODELS = dict(nu_tren=(tren, 2), nu_via=(via, 2), nu_via_pal=(pal, 2), nu_via_topall=(topall, 2), nu_via_pas=(via_pas, 2), nu_pas=(pas, 2), nu_pas_llum=(llum, 2), nu_barrera=(barrera, 2), ne_avis=(avis, 2), ne_stop=(stop, 2), ne_cua=(cua, 2),
    nu_estacio=(estacio, 2), nu_passarela=(passarela, 2), nu_tele_baix=(baix, 2), nu_tele_dalt=(dalt, 2), nu_tele_torre=(torre, 2), nu_peu=(peu, 2), nu_cabina=(cabina, 2),
    nu_cadira=(cadira, 2), nu_cadira_ple=(cadira_ple, 2), nu_cadira_dos=(cadira_dos, 2), nu_cadira_torre=(torre_c, 2), nu_cadira_baix=(cad_baix, 2), nu_cadira_dalt=(cad_dalt, 2))
AO = {k: dict(ao_dist=2.4, rays=24, ao_min=.24) for k in MODELS}
for k in ('nu_tren', 'nu_via', 'nu_tele_torre', 'nu_cadira_torre', 'nu_cabina', 'nu_cadira', 'nu_cadira_ple', 'nu_cadira_dos', 'nu_via_pas', 'ne_stop', 'nu_barrera', 'nu_pas_llum'): AO[k]['ground'] = False
for k in ('nu_via_pas', 'ne_stop', 'nu_pas_llum', 'nu_barrera'): AO[k]['ao_min'] = .8
AO['nu_estacio'] = AO['nu_tele_baix'] = AO['nu_tele_dalt'] = dict(ao_dist=2.8, rays=24, ao_min=.2)
