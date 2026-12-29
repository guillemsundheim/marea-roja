"""Tarragona: lo que corre por la via de la costa. Tren regional de tres coches (blanco, con franja y puertas naranjas, sin rotulos de nadie),
modulo de via con traviesas de hormigon, poste de catenaria de celosia, estacion de lejos y farola del pretil del viaducto. Dibujo propio,
con las proporciones de un electrico de cercanias. Frente = +Z; y = 0 en la cabeza del carril (tren, via, poste) o en el solar."""
from props_lib import *
from props_sitges_esglesia import quads, muro, ruido, acaba, fina, caixa
from props_nuria_fites import rotul, poli, disc, tub, LT
LT.setdefault('G', [(.07, .05, .07, .95), (0, .93, .55, .93), (0, .07, .57, .07), (.5, .07, .5, .48), (.28, .45, .57, .45)])
TAU = 2 * np.pi
HX = lambda c: A(*hexc(c))
BLANC, TARONJA, GRIS, GRISF, NEGRE, VIDRE, FERRO = HX('#eceae4'), HX('#e2561b'), HX('#9da2a5'), HX('#4b4f53'), HX('#0b0c0e'), HX('#171c20'), HX('#2a2d30')

# ---------------------------------------------------------------- tren
PERFIL = [(.50, 1.30), (.86, 1.42), (1.30, 1.45), (2.10, 1.45), (2.90, 1.41), (3.30, 1.33), (3.58, 1.12), (3.74, .78), (3.82, .40), (3.84, 0)]  # (y, medio ancho)
hw = lambda y: float(np.interp(y, [p[0] for p in PERFIL], [p[1] for p in PERFIL]))
LC = 8.6  # medio largo del coche
def banda(m, s, z0, z1, y0, y1, d, lay, col, ny=None, **k):
    """Franja pegada al costado s, a d m de la chapa, siguiendo su curva."""
    Y = np.unique(np.r_[y0, [y for y, _ in PERFIL if y0 + .02 < y < y1 - .02], y1]); Z = (z0, z1) if s > 0 else (z1, z0)
    P = np.array([[(s * (hw(y) + d), y, z) for z in Z[::-1]] for y in Y]); c = np.array([[col(y) for _ in Z] for y in Y]) if callable(col) else np.broadcast_to(col, P.shape); m.grid(P, lay, col=c, uvs=.5, **k)
zp = lambda y: float(np.interp(y, [.5, .9, 1.35, 1.75, 3.05, 3.58, 3.84], [1.45, 1.72, 1.80, 1.68, .72, .30, 0]))  # lo que avanza el morro a cada altura
ZN = 6.75
zf = lambda a, y: ZN + zp(y) * (1 - abs(a) ** 3.2)
def morro(m, K, Y, d, lay, col):
    P = np.array([[(hw(y) * a, y, zf(a, y) + d) for a in K] for y in Y]); m.grid(P, lay, col=np.array([[col(a, y) for a in K] for y in Y]) if callable(col) else np.broadcast_to(col, P.shape), uvs=.5)
def bogi(m, z):
    m.box((0, .40, z), (2.1, .34, 2.6), 'matte', ch=0, faces='xXzZy', col=FERRO)
    for s in (-1, 1):
        m.box((s * 1.12, .50, z), (.14, .26, 2.9), 'paintmetal', ch=0, col=GRISF)
        for d in (-1.05, 1.05):
            if m.lod: quads(m, [((s * 1.0, .02, z + d - .3 * s), (s * 1.0, .02, z + d + .3 * s), (s * 1.0, .8, z + d + .3 * s), (s * 1.0, .8, z + d - .3 * s))][::1], 'matte', FERRO)
            else:
                with m.at(s * .92, .43, z + d, rz=-s * math.pi / 2): m.lathe([(.43, 0), (.43, .07), (.12, .10), (0, .10)], 14, 'steel', col=HX('#5d5650'))
def coche(m, cap):
    L = m.lod; z1 = ZN if cap else LC; vd = lambda y: VIDRE + HX('#7f9aa8') * .30 * max(0, (y - 1.9) / 1.1) ** 1.6; PO = [(-5.6, -4.2), (2.4, 3.8)] if cap else [(-5.6, -4.2), (4.2, 5.6)]
    P = PERFIL if not L else [PERFIL[i] for i in (0, 2, 4, 5, 6, 9)]; Q = [(w, y) for y, w in P] + [(-w, y) for y, w in P[-2::-1]]; Z = [-LC, z1]
    tint = lambda y: GRISF if y < .82 else BLANC if y < 3.45 else GRIS; R = []
    for i in range(len(Q) - 1): # chapa por tramos, para que el color corte limpio
        (xa, ya), (xb, yb) = Q[i], Q[i + 1]; c = tint((ya + yb) / 2); R.append([(xa, ya, z1), (xa, ya, -LC), (xb, yb, -LC), (xb, yb, z1)]); quads(m, [R[-1]], 'gloss', c)
    for s in (-1, 1):
        fina(banda)(m, s, -LC, z1 + (.0 if cap else 0), 1.12, 1.52, .008, 'gloss', TARONJA); fina(banda)(m, s, -LC, z1, 1.56, 1.61, .008, 'gloss', TARONJA * .8); fina(banda)(m, s, -LC + .12, z1 - (.1 if cap else .12), 1.80, 2.92, .010, 'gloss', vd)
        fina(banda)(m, s, -LC, z1, 3.22, 3.30, .008, 'gloss', TARONJA)
        for a, b in PO:
            fina(banda)(m, s, a, b, .84, 3.04, .022, 'gloss', TARONJA); fina(banda)(m, s, a + .12, (a + b) / 2 - .05, 1.62, 2.86, .030, 'gloss', vd); fina(banda)(m, s, (a + b) / 2 + .05, b - .12, 1.62, 2.86, .030, 'gloss', vd)
            if not L: fina(banda)(m, s, (a + b) / 2 - .012, (a + b) / 2 + .012, .86, 3.02, .032, 'matte', NEGRE); fina(banda)(m, s, a - .02, b + .02, .78, .84, .05, 'steel', GRIS); fina(banda)(m, s, (a + b) / 2 - .10, (a + b) / 2 + .10, 3.08, 3.13, .03, 'gloss', HX('#ffb060'), em=2.)
        if not L: # montantes entre ventanas, viajeros y luz del techo
            FI = [z for z in np.arange(-7.9, z1 - .4, 1.42) if all(z + 1.36 < a - .05 or z > b + .05 for a, b in PO)]
            for z in FI: fina(banda)(m, s, z - .03, z + .03, 1.80, 2.92, .016, 'matte', NEGRE); fina(banda)(m, s, z + .08, z + 1.28, 2.80, 2.85, .014, 'gloss', HX('#ffe2b4'), em=.45)
            r = np.random.default_rng(11 + (s > 0) + 2 * cap)
            for z in FI:
                for j in range(r.integers(0, 3)):
                    x = z + .36 + j * .56 + r.uniform(-.08, .08); c = HX(['#7d2a28', '#2b4a6e', '#8a7a35', '#3b3d44', '#2f6a5c', '#a05a2c'][r.integers(0, 6)]) * .30
                    with m.at(s * (hw(2.1) + .013), 0, 0, ry=s * math.pi / 2): fina(poli)(m, [(-s * x - .22, 1.81), (-s * x + .22, 1.81), (-s * x + .19, 2.10), (-s * x + .08, 2.20), (-s * x - .08, 2.20), (-s * x - .19, 2.10)], 0, c); fina(poli)(m, [(-s * x + .10 * math.cos(a), 2.31 + .125 * math.sin(a)) for a in np.arange(8) * TAU / 8], .002, HX('#b98a68') * .32)
    # testeros planos con su fuelle: el de cola y, en el coche de en medio, los dos
    for d in ((1,) if cap else (1, -1)):
        z = -LC * d; e = [(w, y) for y, w in PERFIL if y > .6]; e = [(hw(.5), .5)] + e; E = [(x * d, y, z) for x, y in e] + [(-x * d, y, z) for x, y in e[-2::-1]]; n = len(E)
        quads(m, [(E[i + 1], E[i], E[n - 1 - i], E[n - 2 - i]) for i in range(len(e) - 1)], 'gloss', BLANC * .72); m.box((0, 2.0, z - .115 * d), (1.5, 2.5, .23), 'rubber', ch=0, faces='xXyY' + ('z' if d > 0 else 'Z'), col=FERRO)
    if cap:
        K = [-1, -.97, -.88, -.62, -.3, 0, .3, .62, .88, .97, 1] if not L else [-1, -.9, -.45, .45, .9, 1]
        Y = [.5, .84, .841, 1.12, 1.121, 1.52, 1.521, 1.80, 2.4, 3.05, 3.30, 3.45, 3.451, 3.58, 3.74, 3.84] if not L else [.5, .84, .841, 1.12, 1.121, 1.52, 1.521, 3.05, 3.45, 3.451, 3.84]
        morro(m, K, Y, 0, 'gloss', lambda a, y: GRISF if y < .8405 else BLANC if y < 1.1205 else TARONJA if y < 1.5205 else BLANC if y < 3.4505 else GRIS)
        KM = [-.93, -.88, -.62, -.3, 0, .3, .62, .88, .93] if not L else [-.92, -.45, .45, .92]
        fina(morro)(m, KM, [1.70, 1.80, 2.4, 3.05, 3.30] if not L else [1.70, 3.05, 3.30], .014, 'gloss', NEGRE); fina(morro)(m, [-.84, -.6, -.3, 0, .3, .6, .84] if not L else [-.84, -.4, .4, .84], [1.86, 2.4, 2.90], .026, 'gloss', lambda a, y: VIDRE + HX('#6f8794') * .28 * max(0, y - 1.9))
        for s in (-1, 1): # faros y pilotos en la mascara
            for x, r, c, e in ((.74, .11, '#fff2d2', 7), (.55, .085, '#fff2d2', 4), (.80, .06, '#ff2a18', 1.4)):
                y = 1.66 if e > 2 else 1.32; g = math.atan2((zf(x - .05, y) - zf(x + .05, y)), .1 * hw(y))
                with m.at(s * hw(y) * x + s * .025 * math.sin(g), y, zf(x, y) + .025 * math.cos(g), ry=s * g): fina(disc)(m, 0, 0, -.006, r * 1.35, NEGRE, 'gloss', m.q(12, 6)); fina(disc)(m, 0, 0, .006, r, HX(c), 'gloss', m.q(12, 6), em=e)
        m.box((0, .66, ZN + 1.62), (.36, .30, .34), 'paintmetal', ch=.03, col=FERRO); m.box((0, .36, ZN + 1.0), (2.2, .30, .10), 'paintmetal', ch=.02, col=GRISF)
        if not L:
            with m.at(0, 3.10, zf(0, 3.10) + .055, rx=-.58): rotul(m, 'TARRAGONA', 0, -.02, 0, .13, HX('#ffa62b'), .18, .07, 'gloss', em=2.2)
            for x in (-.42, .42): fina(tub)(m, [(x - .1, 1.84, zf(.3, 1.84) + .05), (x + .12, 2.62, zf(.3, 2.62) + .05)], .012, FERRO, 3)
    quads(m, [((-1.3, .5, z1), (-1.3, .5, -LC), (1.3, .5, -LC), (1.3, .5, z1))], 'matte', FERRO * .5)
    for z in (-5.9, 5.4 if cap else 5.9): bogi(m, z)
    m.box((0, .34, -.4), (2.3, .40, 5.2), 'paintmetal', ch=0, faces='xXyzZ', col=GRISF * .8)
    # techo: climatizacion y, en el coche de en medio, el pantografo
    for z, l in ((-4.6, 3.2), (1.2, 3.2)): m.box((0, 3.94, z), (1.7, .30, l), 'gloss', ch=.05, col=GRIS * .8)
    if not L:
        for z in (-4.6, 1.2):
            for i in (-1, 0, 1): m.box((0, 4.095, z + i * .95), (1.2, .015, .7), 'louver', ch=0, faces='Y', col=GRISF)
    if not cap: # la mesilla roza el hilo, a 5,30
        for s in (-1, 1): m.box((s * .5, 3.98, 5.0), (.08, .16, 1.9), 'paintmetal', ch=0, col=FERRO); tub(m, [(s * .42, 4.08, 4.2), (s * .14, 4.48, 5.7)], .035, TARONJA * .5, 4); tub(m, [(s * .14, 4.48, 5.7), (s * .46, 4.87, 4.5)], .026, TARONJA * .5, 4)
        tub(m, [(-.85, 4.75, 4.5), (-.6, 4.90, 4.5), (.6, 4.90, 4.5), (.85, 4.75, 4.5)], .026, FERRO, 4)
def tren_cap(m): coche(m, True); acaba(m)
def tren_mig(m): coche(m, False); acaba(m)

# ---------------------------------------------------------------- via
CARRIL = .872
def via(m, ample=True):
    """4 m de via de ancho iberico: balasto de canto, traviesas de hormigon y carriles. Sobre los puentes, la caja estrecha (via_pont)."""
    L, h = m.lod, 2.0; V = [(3.75, -.66), (3.0, -.42), (2.45, -.27), (1.9, -.17), (1.38, -.155)] if ample else [(1.86, -.40), (1.62, -.24), (1.38, -.155)]; V = V[:1] + V[2 if ample else 1:] if L else V + [(1.0, -.155), (.55, -.155)]
    X = [-x for x, _ in V] + ([] if L else [0]) + [x for x, _ in V[::-1]]; Y = lambda x: float(np.interp(abs(x), [p[0] for p in V[::-1]], [p[1] for p in V[::-1]]))
    Zs = np.linspace(-h, h, m.q(13, 2)); G = np.array([[(x, Y(x) + (0 if L or i in (0, len(X) - 1) or j in (0, len(Zs) - 1) else m.rng.uniform(-.03, .018) * (2 if abs(x) > 1.5 else 1)), z) for i, x in enumerate(X)] for j, z in enumerate(Zs)]); m.grid(G[::-1], 'gravel', col=np.broadcast_to(HX('#b3aba0'), G.shape), uvs=1.)
    for i in range(7):
        z = -h + (i + .5) * 4 / 7; c = HX('#b5b0a4') * m.rng.uniform(.88, 1.08)
        if L: fina(quads)(m, [((-1.28, -.125, z + .13), (1.28, -.125, z + .13), (1.28, -.125, z - .13), (-1.28, -.125, z - .13))], 'concrete', c); continue
        m.box((0, -.20, z), (2.58, .15, .26), 'concrete', ch=.02, col=c)
        for s in (-1, 1):
            for d in (-.13, .13): caixa(m, (s * CARRIL + d, -.105, z), (.09, .04, .13), 'rust', ch=0, faces='xXYzZ', col=HX('#4d3b30'))
    for s in (-1, 1):
        x = s * CARRIL; quads(m, [((x - .036, 0, h), (x + .036, 0, h), (x + .036, 0, -h), (x - .036, 0, -h))], 'steel', HX('#d3d6d8'))
        quads(m, [((x + .036, -.045, h), (x + .036, -.045, -h), (x + .036, 0, -h), (x + .036, 0, h)), ((x - .036, -.045, -h), (x - .036, -.045, h), (x - .036, 0, h), (x - .036, 0, -h))], 'rust', HX('#7a5b45'))
        quads(m, [((x + .07, -.15, h), (x + .07, -.15, -h), (x + .012, -.045, -h), (x + .012, -.045, h)), ((x - .07, -.15, -h), (x - .07, -.15, h), (x - .012, -.045, h), (x - .012, -.045, -h))], 'rust', HX('#6a4a38'))
def via_pont(m): via(m, False)
def poste(m):
    """Poste de celosia a +X de la via, con mensula, tirante y aisladores. Contacto a 5,30 y sustentador a 6,30 sobre el eje."""
    L = m.lod; c, x0 = HX('#8f9698'), 2.72; m.box((x0, -.25, 0), (.72, .62, .72), 'concrete', ch=.03, col=HX('#b8b2a6'))
    if L:
        for z in (-.13, .13): m.box((x0, 3.5, z), (.12, 7.2, .05), 'paintmetal', ch=0, faces='xXzZ', col=c)
    else:
        for z in (-.15, .15): m.box((x0, 3.5, z), (.14, 7.2, .055), 'paintmetal', ch=.006, col=c)
        for i in range(13):
            y = .22 + i * .53; s = 1 if i & 1 else -1; m.rod((x0 + .06, y, -.15 * s), (x0 + .06, y + .53, .15 * s), .016, 3, 'paintmetal', caps=False, col=c); m.rod((x0 - .06, y, .15 * s), (x0 - .06, y + .53, -.15 * s), .016, 3, 'paintmetal', caps=False, col=c)
    k = dict(seg=m.q(6, 3), layer='paintmetal', caps=False, col=c); m.rod((x0, 5.55, 0), (.05, 6.36, 0), .035, **k); m.rod((x0, 6.90, 0), (.25, 6.42, 0), .022, **k); m.rod((x0 - .5, 5.72, 0), (-.25, 5.55, 0), .024, **k)
    if L: return
    m.rod((.25, 5.56, 0), (-.05, 4.96, 0), .014, 4, 'paintmetal', caps=False, col=c); m.box((x0 + .02, 2.1, .19), (.30, .22, .02), 'gloss', ch=0, col=HX('#e8c21a'))
    for p, q in (((x0 - .12, 5.585, 0), (x0 - .46, 5.69, 0)), ((x0 - .12, 6.876, 0), (x0 - .46, 6.81, 0))):
        for t in np.linspace(0, 1, 5): u = A(*p) * (1 - t) + A(*q) * t; m.ball(tuple(u), .062, 6, 4, 'terracotta', col=HX('#6b3a2a'), sq=(.45, 1, 1))

# ---------------------------------------------------------------- estacion (se ve a mas de 300 m)
def estacio(m):
    """Estacion junto al mar: cuerpo de dos plantas con el centro mas alto y su reloj, alas de una planta y marquesina azul hacia el anden (+Z)."""
    L = m.lod; CR, SO, CO = HX('#dcc7a0'), HX('#b9a184'), HX('#efe3c8'); vd = VIDRE * 1.2; porta = HX('#3d2c20')
    def cos(x0, x1, z0, z1, h, nx, plantes, arc=()):
        w = (x1 - x0) / nx; quads(m, [((x1, 0, z0), (x0, 0, z0), (x0, h, z0), (x1, h, z0)), ((x0, 0, z0), (x0, 0, z1), (x0, h, z1), (x0, h, z0)), ((x1, 0, z1), (x1, 0, z0), (x1, h, z0), (x1, h, z1)), ((x0, 0, z1), (x1, 0, z1), (x1, h, z1), (x0, h, z1))], 'stucco', CR)
        quads(m, [((x0, h, z1), (x1, h, z1), (x1, h, z0), (x0, h, z0))], 'terracotta', HX('#a96f4d')); e = .22
        m.box(((x0 + x1) / 2, h + .12, (z0 + z1) / 2), (x1 - x0 + 2 * e, .30, z1 - z0 + 2 * e), 'stucco', ch=0, faces='xXyzZ', col=CO); caixa(m, ((x0 + x1) / 2, .45, (z0 + z1) / 2), (x1 - x0 + .1, .9, z1 - z0 + .1), 'stucco', ch=0, faces='xXzZ', col=SO)
        for i in range(nx):
            x = x0 + (i + .5) * w
            for j, (y0, y1) in enumerate(plantes):
                for z, sg in ((z1, 1), (z0, -1)):
                    q = [(x - .62 * sg, y0), (x + .62 * sg, y0), (x + .62 * sg, y1), (x - .62 * sg, y1)]
                    if not L: fina(quads)(m, [[(a + (.16 if (a > x) else -.16), b + (.16 if b == y1 else -.10), z + sg * .02) for a, b in q]], 'stucco', CO)
                    fina(quads)(m, [[(a, b, z + sg * .04) for a, b in q]], 'gloss', vd if j or i % 2 else porta)
    cos(-17.5, 17.5, -4, 4, 4.6, 13, [(.25, 3.2)]); cos(-11.5, 11.5, -4.1, 4.1, 8.6, 9, [(.25, 3.2), (5.3, 7.5)]); cos(-4.2, 4.2, -4.4, 4.4, 10.6, 3, [(.25, 3.3), (5.3, 7.6)])
    for z, s in ((4.4, 1), (-4.4, -1)): # fronton con el reloj
        quads(m, [[(-2.4 * s, 10.75, z), (2.4 * s, 10.75, z), (1.5 * s, 12.3, z), (-1.5 * s, 12.3, z)], [(2.4 * s, 10.75, z - s * .5), (-2.4 * s, 10.75, z - s * .5), (-1.5 * s, 12.3, z - s * .5), (1.5 * s, 12.3, z - s * .5)]], 'stucco', CO)
        with m.at(0, 9.35, z + s * .05, ry=0 if s > 0 else math.pi): fina(disc)(m, 0, 0, 0, .82, CO, 'stucco', m.q(14, 8)); fina(disc)(m, 0, 0, .02, .68, HX('#f4f1ea'), 'gloss', m.q(14, 8)); not L and fina(quads)(m, [((-.03, -.05, .03), (.03, -.05, .03), (.03, .52, .03), (-.03, .52, .03)), ((-.05, -.03, .03), (.36, .10, .03), (.34, .16, .03), (-.05, .03, .03))], 'matte', FERRO)
    b = HX('#2f6fa8'); m.box((0, 4.15, 8.9), (46, .26, 5.6), 'paintmetal', ch=0, col=b); m.box((0, 4.32, 8.9), (45.6, .08, 5.2), 'paintmetal', ch=0, faces='Y', col=HX('#c8ccce'))
    for x in np.linspace(-21.5, 21.5, m.q(9, 5)): m.box((x, 2.05, 9.4), (.24, 4.1, .24), 'paintmetal', ch=0, faces='xXzZ', col=b * .8)
    acaba(m)

# ---------------------------------------------------------------- farola del pretil
def fanal(m):
    """Farola de fundicion de un brazo sobre el dado del pretil: y = 0 en el dado; el brazo vuela hacia +Z, a la calzada."""
    L = m.lod; c = HX('#1f3a33'); n = m.q(8, 4); m.lathe([(.20, 0), (.20, .10), (.13, .20), (.10, .55), (.13, .62), (.075, .75), (.055, 2.4), (.045, 3.35), (.075, 3.42), (.04, 3.50), (0, 3.62)] if not L else [(.18, 0), (.10, .6), (.05, 3.5), (0, 3.6)], n, 'paintmetal', col=c)
    B = [(0, 3.0, 0), (0, 3.42, .22), (0, 3.62, .62), (0, 3.52, .98), (0, 3.36, 1.05)]; tub(m, B if not L else B[::2], .028, c, 5)
    if not L: tub(m, [(0, 2.72, .02), (0, 3.02, .30), (0, 3.26, .26), (0, 3.36, .14)], .016, c, 4)
    with m.at(0, 2.86, 1.05):
        m.lathe([(.05, .52), (.10, .46), (.24, .36), (.25, .33)][::-1], n, 'paintmetal', col=c); m.lathe([(.03, -.02), (.12, .0), (.225, .33)], n, 'gloss', col=HX('#fff3d6'), em=.9); m.lathe([(0, -.07), (.03, -.04), (.13, .0)], n, 'paintmetal', col=c)

MODELS = {'tg_tren_cap': (tren_cap, 2), 'tg_tren_mig': (tren_mig, 2), 'tg_via': (via, 2), 'tg_via_pont': (via_pont, 2), 'tg_cat': (poste, 2), 'tg_estacio': (estacio, 2), 'ta_via_fanal': (fanal, 2)}
AO = {'tg_via': dict(ao_dist=.5, rays=24), 'tg_via_pont': dict(ao_dist=.5, rays=24), 'tg_cat': dict(rays=16), 'tg_estacio': dict(rays=24)}
