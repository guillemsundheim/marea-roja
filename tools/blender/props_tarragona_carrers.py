"""Calles de Tarragona: fiesta romana (paradas, tiendas, escudos, estandartes, anforas, catapulta), mobiliario (candelabro de la placa de la Font,
catalejo del Balco), coche y moto aparcados y rotulos patrimoniales con letra de trazo. Color de vertice y capas que ya hay: sin textura nueva.
blender -b --factory-startup -P tools/blender/props_build.py -- tarragona_carrers"""
from props_lib import *
from props_montserrat_bosc import cinta, text, tauler, ample, pla, fletxa, arcp, L_, X, O
VERMELL, OR, CREMA, FUSTA, FOSCA, CUIR, FERRO, BRONZE = hexc('#a81e18'), hexc('#dba028'), hexc('#efe4cc'), (.62, .44, .28), (.40, .27, .17), hexc('#c9ab7c'), (.035, .036, .04), hexc('#b98a3a')
NEGRE, BLANC, PATRIMONI = (.012, .012, .014), hexc('#ece9e2'), hexc('#6a2f22')
L_.update({'D': (.80, [[(.1, .03), (.1, .97), (.30, .97)] + arcp(.30, .5, .40, .47, 90, -90, 8) + [(.1, .03)]]), 'f': (.38, [arcp(.30, .84, .15, .13, 75, 180, 4) + [(.15, 0)], [(.02, .67), (.34, .67)]]), 'j': (.26, [[(.14, X), (.14, -.18), (.0, -.26)], [(.14, .86), (.14, .97)]]),
           'g': (.62, [arcp(.29, .35, .21, .32, 0, 360, 8), [(.50, X), (.50, -.12)] + arcp(.28, -.10, .22, .17, 0, -150, 5)]), 'ò': (.60, [O(.30), [(.20, 1.02), (.34, .82)]]), 'V': (.74, [[(.04, .97), (.37, .03), (.70, .97)]]), 'R': (.76, [[(.1, 0), (.1, .97), (.36, .97)] + arcp(.36, .71, .25, .26, 90, -90, 6) + [(.1, .45)], [(.36, .45), (.68, 0)]]), 'I': (.24, [[(.12, 0), (.12, .97)]]), 'T': (.70, [[(.35, 0), (.35, .97)], [(.03, .97), (.67, .97)]]), 'L': (.62, [[(.1, .97), (.1, .03), (.58, .03)]])})

# ------------------------------------------------------------------ piezas sueltas
PERFIL = [(.02, 0), (.10, .12), (.18, .34), (.19, .52), (.13, .67), (.06, .75), (.055, .88), (.085, .94)]
def amfora(m, x, y, z, rx=0, rz=0, s=1., seg=None, col=(1., .72, .52)):
    """Anfora sencilla; en el nivel lejano, un huso de cinco caras."""
    with m.at(x, y, z, rx=rx, rz=rz, sc=s):
        P = PERFIL if not m.lod else [PERFIL[i] for i in (0, 3, 5, 7)]; m.lathe(P, seg or m.q(8, 5), 'terracotta', sharp=9, col=col)
        if not m.lod: [m.tube([(q * .055, .88, 0), (q * .15, .86, 0), (q * .165, .74, 0), (q * .15, .63, 0)], .015, 3, 'terracotta', caps=False, col=col) for q in (-1, 1)]
def roda(m, x, y, z, R, w=.09, n=8, eix=.06, col=FUSTA):
    """Rueda de radios, eje X."""
    seg = m.q(10, 7)
    if m.lod:
        with m.at(x, y, z, rz=math.pi / 2): m.lathe([(R - .12, -w / 2), (R, -w / 2), (R, w / 2), (R - .12, w / 2)], seg, 'planks', col=col)
        [m.box((x, y, z), (w * .5, 2 * R - .1, .07) if q else (w * .5, .07, 2 * R - .1), 'planks', faces='xX', col=col) for q in (0, 1)]; return
    with m.at(x, y, z, rz=math.pi / 2): m.lathe([(R - .09, -w / 2), (R, -w / 2), (R, w / 2), (R - .09, w / 2), (R - .09, -w / 2)], seg, 'planks', col=col); m.lathe([(0, -w), (eix * 1.5, -w), (eix * 1.5, w), (0, w)], m.q(8, 5), 'planks', col=FOSCA)
    for i in range(m.q(n, 4)): a = i * 2 * np.pi / m.q(n, 4); m.rod((x, y, z), (x, y + math.cos(a) * (R - .06), z + math.sin(a) * (R - .06)), .028, 4, 'planks', caps=False, col=col)
def tela(m, W, y0, y1, z, n, k, col, wind=.6, plec=.05, layer='canvas', **kw):
    """Pano colgado de arriba: rejilla con pliegues que ondea mas cuanto mas abajo."""
    u = np.linspace(-.5, .5, n + 1); v = np.linspace(0, 1, k + 1); P = np.array([[(W * a, y1 + (y0 - y1) * b, z + math.sin(a * 11 + b * 2) * plec * b) for a in u] for b in v]); m.grid(P, layer, double=True, col=col, wind=np.repeat((v * wind)[:, None], n + 1, 1), **kw)
def escut(m, x, y, z, ry=0, rx=0, s=1., fons=VERMELL):
    """Scutum: teja roja con filete dorado, rayos y umbo de bronce."""
    W, H, nx = .74, 1.12, m.q(7, 3)
    with m.at(x, y, z, ry=ry, rx=rx, sc=s):
        f = lambda u: (math.sin(u * .95) * W * .53, .20 * math.cos(u * 1.35))
        def pany(u0, u1, v0, v1, off, col, n, layer='paintwood'): u = np.linspace(u0, u1, n + 1); m.grid(np.array([[(f(a)[0], H / 2 + b * H / 2, f(a)[1] + off) for a in u] for b in (v0, v1)]), layer, col=col, double=off == 0)
        pany(-1, 1, -1, 1, 0, fons, nx)
        if m.lod: pany(-.16, .16, -.8, .8, .012, OR, 1); return
        for a, b, c, d in ((-1, 1, -1, -.93), (-1, 1, .93, 1), (-1, -.9, -.93, .93), (.9, 1, -.93, .93)): pany(a, b, c, d, .010, OR, 6 if b - a > 1 else 1)
        for sx in (-1, 1):
            for sy in (-1, 1): q = [(.08, .22), (.62, .62), (.48, .64), (.78, .88), (.40, .74), (.52, .70), (.02, .30)]; T = [(0, 1, 6), (1, 5, 6), (5, 3, 4), (2, 3, 5)]; V = np.array([(f(sx * a)[0], H / 2 + sy * b * H / 2, f(sx * a)[1] + .012) for a, b in q]); m.raw('U', V, np.tile(A(0, 0, 1), (len(V), 1)), V[:, :2], [t if sx * sy < 0 else t[::-1] for t in T], 'paintwood', col=OR, ao=False)
        m.ball((0, H / 2, .19), .115, 9, 5, 'paintmetal', (1, 1, .7), col=BRONZE); pany(-.24, .24, -.22, .22, .008, BRONZE, 2, 'paintmetal')
def pilum(m, x, z, rx=0, rz=0, y=0):
    with m.at(x, y, z, rx=rx, rz=rz): m.rod((0, 0, 0), (0, 1.25, 0), .018, m.q(5, 3), 'planks', caps=False, col=FUSTA); m.rod((0, 1.2, 0), (0, 1.95, 0), .010, m.q(4, 3), 'steel', caps=False, col=(.5, .5, .52)); m.lathe([(.001, 1.93), (.024, 1.97), (0, 2.08)], 4, 'steel', col=(.6, .6, .62)) if not m.lod else 0
def ones(m, W, y0, y1, z, n, amp=.045, bandes=4, wind=.5, x0=0.):
    """Bandera de la ciudad: palos rojos ondulados sobre oro."""
    N = 2 * bandes + 1; v = np.linspace(0, 1, n + 1)
    for i in range(N):
        a, b = i / N - .5, (i + 1) / N - .5; P = []
        for t in v: o = amp * math.sin(t * 6.283 * 2.5) / W; P.append([(x0 + W * (a + (o if i else 0)), y1 + (y0 - y1) * t, z), (x0 + W * (b + (o if i < N - 1 else 0)), y1 + (y0 - y1) * t, z)])
        m.grid(np.array(P), 'canvas', double=True, col=VERMELL if i % 2 else OR, wind=np.repeat((v * wind)[:, None], 2, 1), ao=False)

# ------------------------------------------------------------------ fiesta romana
def tenda(m):
    """Parada: mostrador de tablas, toldo a rayas (tint) con faldon de ondas y genero."""
    k = dict(layer='planks', col=FUSTA); W, D = 3.0, 1.9
    for x in (-1, 1): m.box((x * W / 2, 1.15, D / 2), (.09, 2.3, .09), along=1, **k); m.box((x * W / 2, 1.3, -D / 2), (.09, 2.6, .09), along=1, **k)
    m.box((0, .92, .55), (W, .07, .70), along=0, **k); m.box((0, .46, .84), (W - .1, .84, .05), along=0, layer='planks', col=(.50, .33, .2)); m.box((0, 1.05, -.72), (W - .1, .05, .42), along=0, **k) if not m.lod else 0
    n = 8; y0, y1, z0, z1 = 2.25, 2.72, D / 2 + .42, -D / 2 - .05
    for i in range(n):
        a, b = -W / 2 - .15 + (W + .3) * i / n, -W / 2 - .15 + (W + .3) * (i + 1) / n; t = i % 2 == 0; kk = dict(col=(1, 1, 1) if t else CREMA, tint=1 if t else 0)
        P = np.array([[(a, y1, z1), (b, y1, z1)], [(a, (y0 + y1) / 2 - .05, (z0 + z1) / 2), (b, (y0 + y1) / 2 - .05, (z0 + z1) / 2)], [(a, y0, z0), (b, y0, z0)]]) if not m.lod else np.array([[(a, y1, z1), (b, y1, z1)], [(a, y0, z0), (b, y0, z0)]]); m.grid(P, 'canvas', double=True, wind=.05, **kk)
        c = (a + b) / 2; F = np.array([[(a, y0, z0), (c, y0, z0), (b, y0, z0)], [(a, y0 - .16, z0 + .01), (c, y0 - .27, z0 + .02), (b, y0 - .16, z0 + .01)]]); m.grid(F if not m.lod else F[:, ::2], 'canvas', double=True, wind=np.array([[0] * 3, [.35] * 3])[:, ::1 if not m.lod else 2], **kk)
    if m.lod: m.box((0, 1.06, .55), (2.4, .22, .4), 'terracotta', col=(.95, .66, .46)); return
    for i, x in enumerate((-1.2, -.85, -.5)): amfora(m, x, .95, .42 + .1 * (i % 2), s=.55, seg=7)
    m.box((.35, 1.03, .55), (.62, .16, .44), 'planks', col=(.75, .56, .36)); [m.ball((.14 + .14 * (i % 4), 1.13, .42 + .13 * (i // 4)), .078, 5, 3, 'plastic', col=[hexc('#b8321e'), hexc('#d98a22'), hexc('#6f8a2c')][(i * 2) % 3]) for i in range(12)]
    with m.at(1.12, .955, .5): m.lathe([(.05, 0), (.16, .10), (.17, .13), (.05, .05)], 9, 'terracotta', col=(.9, .6, .42)); m.ball((0, .11, 0), .12, 7, 4, 'sand', (1, .5, 1), col=(.8, .6, .35))
    for i in range(2): escut(m, -.55 + i * 1.1, 1.10, -.80, rx=-.10, s=.66, fons=[VERMELL, hexc('#23404f')][i])
def carpa(m):
    """Tienda de legion: lona a dos aguas con la boca abierta, vientos y piquetas."""
    W, D, H, h = 1.55, 1.75, 2.25, .55; k = dict(layer='canvas', double=True, col=CUIR); n = m.q(4, 1)
    for s in (-1, 1):
        t = np.linspace(0, 1, n + 1); u = np.linspace(-1, 1, m.q(5, 2)); P = np.array([[(s * W * a, H + (h - H) * a - .10 * math.sin(a * math.pi) - .05 * (1 - b * b) * (1 - a), D * b) for b in u] for a in t]); m.grid(P, wind=.03, **k)
        m.grid(np.array([[(s * W, h, D * b) for b in (-1, 1)], [(s * (W + .06), 0, D * b) for b in (-1, 1)]]), **k)
        m.grid(np.array([[(0, H - .02, D - .01), (s * W, h, D - .01)], [(s * .52, 1.0, D + .12), (s * W, .3, D)], [(s * .62, 0, D + .22), (s * (W + .06), 0, D)]]), wind=.12, **k)
    m.raw('U', [(0, H - .02, -D + .02), (-W, h, -D + .02), (-W - .06, 0, -D), (W + .06, 0, -D), (W, h, -D + .02)], [(0, 0, -1)] * 5, [(0, 2), (-1.5, .5), (-1.5, 0), (1.5, 0), (1.5, .5)], [[0, 4, 1], [1, 4, 2], [4, 3, 2]], 'canvas', col=tuple(c * .8 for c in CUIR))
    m.raw('U', [(-.62, 0, D - .5), (.62, 0, D - .5), (0, H - .3, D - .5)], [(0, 0, 1)] * 3, [(0, 0), (1, 0), (.5, 1)], [[0, 1, 2]], 'matte', col=(.025, .02, .016), ao=False)
    m.rod((0, 0, D + .02), (0, H + .25, D + .02), .04, m.q(6, 4), 'planks', col=FUSTA); m.rod((0, H + .02, -D), (0, H + .02, D + .1), .035, 4, 'planks', caps=False, col=FUSTA) if not m.lod else 0
    if not m.lod:
        for s in (-1, 1):
            for z in (-D, 0, D): m.rod((s * W, h, z), (s * (W + .75), .02, z * 1.1), .009, 3, 'canvas', caps=False, col=(.6, .5, .36)); m.rod((s * (W + .72), -.05, z * 1.1), (s * (W + .82), .18, z * 1.1), .02, 4, 'planks', col=FOSCA)
def escuts(m):
    k = dict(layer='planks', col=FUSTA)
    for x in (-1.15, 1.15): m.rod((x, 0, .28), (x, 1.32, -.06), .038, m.q(6, 4), **k); m.rod((x, 0, -.42), (x, 1.32, -.02), .038, m.q(6, 4), **k)
    m.rod((-1.25, 1.18, 0), (1.25, 1.18, 0), .035, m.q(6, 4), **k); m.rod((-1.2, .30, .22), (1.2, .30, .22), .03, m.q(5, 3), **k) if not m.lod else 0
    for i in range(3): escut(m, -.78 + i * .78, .10, .30, rx=-.22, fons=VERMELL if i != 1 else hexc('#7d1512'))
    for i in range(m.q(6, 4)): pilum(m, -1.0 + i * m.q(.4, .66), -.42, rx=.20, rz=.05 * ((i * 7) % 3 - 1))
def dreta(V, t): a, b, c = (V[i] for i in t); return t if (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0]) else t[::-1]
def llorer(m, x, y, r, z, n, L, w, col):
    """Corona de laurel abierta por arriba: dos ramas; de cerca, tallo con hojas en espiga; de lejos, una fila de hojas anchas."""
    for s in (-1, 1):
        def fulla(a, da, rr):
            c = A(s * math.sin(a) * rr, -math.cos(a) * rr); t = A(s * math.cos(a + da), math.sin(a + da)); u = A(-t[1], t[0]); Q = [tuple(A(x, y) + c + q) for q in (-t * L * .45, -u * w, t * L * .55, u * w)]; pla(m, Q, z + .002, col, 'canvas')
        for i in range(n):
            a = .16 + (i + .4) * 2.6 / n
            if m.lod: fulla(a, 0, r)
            else: fulla(a, .55, r - .07); fulla(a, -.55, r + .07)
        if not m.lod: V, F = cinta([(x + s * math.sin(a) * r, y - math.cos(a) * r) for a in np.linspace(0, 2.7, 8)], .032); m.raw('U', np.column_stack([V, np.full(len(V), z)]), np.tile(A(0, 0, 1), (len(V), 1)), V, [dreta(V, t) for t in F], 'canvas', col=col, ao=False)
def estendard(m):
    """Vexillum de 9 m para el borde del anfiteatro y el campamento: asta, travesano, pano rojo con cenefa y flecos de oro, corona de laurel y SPQT (el senado y el pueblo de Tarraco). Se lee por las dos caras."""
    W, y1, y0, Z, nx, ny, e = 2.36, 8.08, 4.98, .10, m.q(8, 4), m.q(6, 2), m.q(.10, .13); X = np.linspace(-W / 2, W / 2, nx + 1); Y = np.linspace(y1, y0, ny + 1); ona = m.q(.06, .02) * np.cos(X * 4.6 + .6); d = m.q(.016, .02); k0 = len(m.parts); k = dict(ao=False, col=OR)
    m.grid(np.array([[(x, y, 0) for x in X] for y in Y]), 'canvas', double=True, col=hexc('#7f1013'), ao=False)
    for q in (0, math.pi):
        with m.at(ry=q):
            for a, b in ((y1, y1 - e), (y0 + e + .05, y0 + .05)): m.grid(np.array([[(x, y, d) for x in X] for y in (a, b)]), 'canvas', flip=True, **k)
            for s in (-1, 1): a, b = sorted((s * W / 2, s * (W / 2 - e))); m.grid(np.array([[(a, y, d), (b, y, d)] for y in Y]), 'canvas', flip=True, **k)
            l, m.lod = m.lod, 0; text(m, 'SPQT', -ample('SPQT') * .32, 5.46, .64, d, OR, .18); m.lod = l; llorer(m, 0, 7.04, .60, d, m.q(7, 5), m.q(.36, .54), m.q(.062, .12), OR)
    if m.lod: m.grid(np.array([[(x, y, 0) for x in X] for y in (y0, y0 - .20)]), 'canvas', double=True, ao=False, col=hexc('#b57d1c'))
    else: n = 21; [m.grid(np.array([[(W * ((i + u) / n - .5), y, 0) for u in c] for y, c in ((y0, (.03, .97)), (y0 - .24, (.25, .75)))]), 'canvas', double=True, ao=False, col=hexc('#b57d1c')) for i in range(n)]
    for p in m.parts[k0:]: P = p[1]; v = (y1 - P[:, 1]) / (y1 - y0); P[:, 2] += Z + np.interp(P[:, 0], X, ona) * v; p[5][:, 0] = LAYERS.index('canvas'); p[5][:, 3] = np.clip(v, 0, 1.2) * .45 * 255  # la decoracion sigue los pliegues y el viento del pano
    f = dict(layer='planks', col=FOSCA); o = dict(layer='paintmetal', col=BRONZE); m.tube([(0, -.3, 0), (0, 8.75, 0)], m.q([.068, .050], [.10, .085]), m.q(7, 4), caps=False, **f);  # de lejos, mas grueso: con menos de un pixel el pano flotaba
    m.rod((-1.30, 8.16, .075), (1.30, 8.16, .075), .038, m.q(6, 3), **f)
    m.lathe([(.05, 8.60), (.11, 8.68), (.055, 8.78), (.035, 8.84), (.105, 8.98), (.055, 9.16), (0, 9.36)] if not m.lod else [(.05, 8.60), (.12, 8.92), (0, 9.36)], m.q(8, 4), sharp=9, **o)
    for s in (-1, 1): m.rod((s * 1.2, 8.18, .07), (0, 8.62, .03), .010, 3, 'canvas', caps=False, col=hexc('#a98f62')) if not m.lod else 0; m.ball((s * 1.33, 8.16, .075), .068, m.q(7, 4), m.q(4, 2), 'paintmetal', col=BRONZE)
    for y in (4.42, 3.90, 3.38):  # faleras
        with m.at(0, y, 0, rx=math.pi / 2): m.lathe([(0, -.085), (.12, -.075), (.215, -.05), (.215, .05), (.12, .075), (0, .085)] if not m.lod else [(0, -.07), (.215, -.05), (.215, .05), (0, .07)], m.q(12, 6), **o)
    m.box((0, .12, 0), (.52, .34, .52), 'sillar', ch=.03, col=(1, .94, .82))
def bandera(m):
    """Mastil con la bandera de la ciudad colgada en vertical."""
    k = dict(layer='paintmetal', col=(.16, .17, .18)); m.lathe([(.16, 0), (.16, .06), (.07, .14), (.045, .3)], m.q(10, 5), **k); m.tube([(0, .2, 0), (0, 5.3, 0)], [.045, .032], m.q(7, 4), caps=False, **k); m.ball((0, 5.34, 0), .06, m.q(7, 4), m.q(5, 3), 'paintmetal', col=OR); m.rod((0, 5.05, 0), (.98, 5.05, 0), .02, m.q(5, 3), **k); m.rod((0, 2.35, 0), (.98, 2.35, 0), .016, m.q(5, 3), **k) if not m.lod else 0
    ones(m, .84, 2.36, 5.03, .0, m.q(12, 6), .05, 3 if not m.lod else 2, .35, x0=.52)
def amfores(m):
    """Piramide de anforas en un cajon de arena: se deshace en piezas."""
    c = [(1., .72, .52), (.90, .60, .42), (1., .82, .64)]; m.box((0, .10, 0), (1.55, .20, 1.10), 'planks', ch=.015, along=0, col=FOSCA); n = 0
    for fila, (y, xs, zs) in enumerate(((.12, (-.54, -.18, .18, .54), (-.26, .22)), (.60, (-.36, 0, .36), (-.04,)), (1.06, (-.18, .18), (-.04,)))):
        for z in zs[:m.q(2, 1)] if fila else zs:
            for x in xs: amfora(m, x + .02 * ((n * 5) % 3 - 1), y, z, rx=.06 * ((n * 3) % 3 - 1), rz=.07 * ((n * 7) % 3 - 1), seg=m.q(7, 4), col=c[n % 3]); n += 1
def catapulta(m):
    """Onagro: bastidor con ruedas, madeja de cuerda, brazo con cuchara y piedra."""
    k = dict(layer='planks', col=FUSTA); d = dict(layer='planks', col=FOSCA)
    for s in (-1, 1): m.box((s * .62, .56, 0), (.18, .24, 3.1), along=2, **k); m.box((s * .62, 1.25, -.25), (.16, 1.3, .22), along=1, **k); m.rod((s * .62, 1.75, -.25), (s * .62, .62, 1.05), .055, m.q(6, 4), **d); m.rod((s * .62, 1.5, -.3), (s * .62, .62, -1.15), .05, m.q(6, 4), **d)
    for z in (-1.45, .55, 1.45): m.box((0, .56, z), (1.3, .18, .18), along=0, **d)
    m.box((0, 1.86, -.25), (1.5, .20, .26), along=0, **k); m.box((0, 1.72, -.12), (.7, .22, .12), 'canvas', ch=.04, col=hexc('#7b5a3a'))
    for x in (-.85, .85):
        for z in (-1.02, 1.02): roda(m, x, .42, z, .42, .10, 4)
    if not m.lod: m.rod((-.95, .42, -1.02), (.95, .42, -1.02), .045, 5, caps=False, **d); m.rod((-.95, .42, 1.02), (.95, .42, 1.02), .045, 5, caps=False, **d)
    m.rod((-.6, .66, .22), (.6, .66, .22), .13, m.q(9, 5), 'canvas', col=hexc('#a98f62')); a, b = A(0, .60, .28), A(0, 1.30, 2.05); m.tube([a, (a + b) / 2, b], [.085, .075, .06], m.q(7, 4), 'planks', col=FUSTA)
    with m.at(*(b + A(0, .02, .16)), rx=.4): m.lathe([(0, -.05), (.20, .02), (.24, .13), (.20, .13), (0, .03)], m.q(9, 5), 'planks', col=FOSCA); m.ball((0, .13, 0), .165, m.q(8, 5), m.q(6, 3), 'rock', (1, .9, 1), col=(.8, .78, .72))
    if not m.lod: m.tube([(0, 1.08, 1.5), (0, .95, 1.62), (0, .70, 1.5)], .02, 4, 'canvas', caps=False, col=hexc('#a98f62'))
def ninot(m):
    """Muneco de entrenar: paja, casco abollado y diana."""
    k = dict(layer='planks', col=FUSTA); m.rod((0, -.25, 0), (0, 1.55, 0), .045, m.q(6, 4), **k); m.rod((-.62, 1.28, 0), (.62, 1.22, 0), .035, m.q(6, 4), **k); m.lathe([(.10, .72), (.22, .80), (.24, 1.05), (.27, 1.28), (.12, 1.42)], m.q(9, 5), 'straw', col=(1, .92, .7)); m.ball((0, 1.62, 0), .155, m.q(9, 5), m.q(6, 4), 'canvas', col=hexc('#cbb48a'))
    with m.at(0, 1.66, 0, rz=.16, rx=-.08): m.lathe([(.185, -.03), (.18, .05), (.11, .16), (0, .19)], m.q(10, 5), 'paintmetal', col=BRONZE); m.box((0, .22, 0), (.035, .14, .34), 'terry', ch=.01, col=VERMELL)
    if m.lod: return
    for s in (-1, 1): m.ball((s * .60, 1.25 - s * .03, 0), .075, 6, 4, 'straw', (1.3, 1, 1), col=(1, .9, .65))
    for r, c, z in ((.17, BLANC, .245), (.115, VERMELL, .249), (.05, BLANC, .253)): pla(m, [(r * math.sin(-a), 1.10 + r * math.cos(a)) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], z, c)
    m.rod((.05, 1.12, .24), (.22, 1.34, .92), .012, 4, 'planks', col=FUSTA); m.rod((-.10, 1.02, .24), (-.22, 1.10, .80), .012, 4, 'planks', col=FUSTA)
def retall(m):
    """Tablero de feria: legionario pintado con el agujero de la cara y un letrero de pega."""
    H = 1.95; m.box((0, H / 2, -.02), (1.7, H, .035), 'paintwood', ch=.006, col=hexc('#cfe0e4')); z = .0
    for s in (-1, 1): m.rod((s * .6, 0, -.55), (s * .6, 1.3, -.04), .025, m.q(5, 3), 'planks', col=FUSTA)
    pla(m, [(-.84, .02), (.84, .02), (.84, .52), (-.84, .60)], z, hexc('#c9a35c')); p = lambda q, c, d: pla(m, q, z + d, c)
    p([(.42, .52), (.62, 1.16), (.72, 1.16), (.80, .52)], hexc('#b98a50'), .002) if not m.lod else 0  # columna de atrezo
    p([(-.40, .30), (-.10, .30), (-.13, .74), (-.36, .74)], hexc('#d8a47c'), .003); p([(-.44, .62), (.16, .62), (.10, .92), (-.38, .92)], VERMELL, .004); p([(-.42, .86), (.14, .86), (.20, 1.32), (-.48, 1.32)], hexc('#9aa0a6'), .005)
    p([(-.26, 1.70), (-.02, 1.70), (.06, 1.80), (-.14, 1.93), (-.34, 1.80)], VERMELL, .004); p([(-.33, 1.52), (.05, 1.52), (.03, 1.70), (-.06, 1.77), (-.22, 1.77), (-.31, 1.70)], BRONZE, .006)
    p([(.14 * math.sin(-a) - .14, 1.45 + .14 * math.cos(a)) for a in np.linspace(0, 2 * np.pi, m.q(12, 6), endpoint=False)], (.01, .01, .012), .009)
    if m.lod: p([(.20, .56), (.52, .56), (.52, 1.30), (.20, 1.30)], VERMELL, .007); return
    for i in range(4): y = .90 + i * .105; p([(-.44 - i * .008, y), (.16 + i * .008, y), (.17 + i * .008, y + .018), (-.45 - i * .008, y + .018)], hexc('#5c6166'), .006)
    for i in range(5): x = -.40 + i * .115; p([(x, .60), (x + .075, .60), (x + .075, .74), (x, .74)], OR, .006)
    p([(.16, .50), (.50, .50), (.54, .60), (.54, 1.26), (.50, 1.36), (.16, 1.36), (.12, 1.26), (.12, .60)], OR, .007); p([(.18, .54), (.48, .54), (.50, .62), (.50, 1.24), (.48, 1.32), (.18, 1.32), (.16, 1.24), (.16, .62)], VERMELL, .008); p([(.33 + .09 * math.sin(-a), .93 + .09 * math.cos(a)) for a in np.linspace(0, 6.283, 10, endpoint=False)], BRONZE, .010); p([(.31, 1.0), (.35, 1.0), (.37, 1.22), (.29, 1.22)], OR, .009); p([(.29, .64), (.37, .64), (.35, .86), (.31, .86)], OR, .009)
    p([(-.62, 1.10), (-.57, 1.10), (-.55, 1.72), (-.595, 1.84), (-.64, 1.72)], hexc('#c4c9ce'), .006); p([(-.70, 1.06), (-.49, 1.06), (-.49, 1.10), (-.70, 1.10)], OR, .007); p([(-.62, .92), (-.57, .92), (-.57, 1.06), (-.62, 1.06)], FOSCA, .007); p([(-.66, .94), (-.48, .98), (-.46, 1.24), (-.52, 1.24)], hexc('#d8a47c'), .005)
    text(m, 'IMPERATOR', -ample('IMPERATOR') * .15 / 2, .16, .15, z + .012, NEGRE, .15)
L_['Q'] = (.86, [arcp(.43, .5, .36, .47, 90, 450, 10), [(.50, .28), (.84, -.05)]]); L_['E'] = (.66, [[(.60, .97), (.1, .97), (.1, .03), (.60, .03)], [(.1, .5), (.52, .5)]]); L_['O'] = (.86, [arcp(.43, .5, .36, .47, 90, 450, 10)])
def estaca(m):
    """Empalizada de campamento: estacas afiladas y dos traviesas."""
    n = m.q(8, 6); r = m.rng
    for i in range(n): x = -.98 + 1.96 * i / (n - 1); h = 1.45 + r.uniform(-.10, .14); c = tuple(v * r.uniform(.8, 1.1) for v in FUSTA); m.tube([(x, -.2, 0), (x + r.uniform(-.03, .03), h - .2, 0), (x, h, 0)], [.085, .08, .004], m.q(6, 4), 'planks', caps=False, col=c)
    for y in (.42, 1.0): m.rod((-1.06, y, -.10), (1.06, y + .03, -.10), .045, m.q(5, 3), 'planks', col=FOSCA)
def carro(m):
    k = dict(layer='planks', col=FUSTA); m.box((0, .72, 0), (1.10, .07, 1.9), along=2, **k)
    for s in (-1, 1): m.box((s * .56, .94, 0), (.05, .38, 1.9), along=2, **k); roda(m, s * .74, .55, -.05, .55, .09, 6); m.box((s * .30, .66, 1.55), (.07, .09, 1.5), along=2, layer='planks', col=FOSCA)
    m.box((0, .94, -.94), (1.10, .38, .05), along=0, **k); m.rod((-.8, .55, -.05), (.8, .55, -.05), .05, m.q(6, 4), 'planks', caps=False, col=FOSCA); m.box((0, .95, -.35), (.95, .42, .95), 'hay', ch=.05, col=(1, .95, .8))
    [amfora(m, x, .78, .52, rz=.12 * x, s=.85, seg=m.q(8, 4)) for x in (-.32, 0, .32)]
def brasa(m):
    k = dict(layer='paintmetal', col=FERRO)
    for i in range(3): a = i * 2.094 + .3; m.tube([(math.sin(a) * .30, 0, math.cos(a) * .30), (math.sin(a) * .12, .45, math.cos(a) * .12), (math.sin(a) * .24, .86, math.cos(a) * .24)], .018, m.q(5, 3), caps=False, **k)
    m.lathe([(.06, .72), (.24, .80), (.31, .98), (.33, 1.0), (.29, 1.0), (.20, .86), (0, .84)], m.q(12, 6), **k); m.lathe([(.27, .95), (.16, 1.01), (0, 1.03)], m.q(9, 5), 'rock', col=(1., .20, .03), em=1.3)

# ------------------------------------------------------------------ mobiliario
def candelabre(m):
    """Candelabro de fundicion de la placa de la Font: base de volutas, fuste y cinco faroles."""
    k = dict(layer='paintmetal', col=FERRO); g = m.q(10, 5); P = [(.42, 0), (.42, .16), (.30, .22), (.27, .62), (.33, .70), (.20, .80), (.13, 1.15), (.16, 1.25), (.085, 1.34), (.065, 3.55), (.11, 3.65), (.05, 3.75), (.045, 4.35)]; m.lathe(P if not m.lod else [P[i] for i in (0, 1, 3, 5, 8, 9, 12)], g, **k)
    if not m.lod:
        for i in range(4): a = i * np.pi / 2; m.tube([(math.sin(a) * r, y, math.cos(a) * r) for r, y in ((.24, .74), (.36, .84), (.34, 1.0), (.20, 1.05))], .026, 5, caps=False, **k)
    def farol(x, y, z):
        with m.at(x, y, z):
            m.lathe([(.055, 0), (.14, .34)], 6 if not m.lod else 4, 'gloss', col=hexc('#ffcf8c'), em=1.5); m.lathe([(.19, .34), (.12, .46), (.045, .52), (.03, .62), (0, .66)] if not m.lod else [(.18, .34), (0, .60)], 6 if not m.lod else 4, **k); m.lathe([(0, -.08), (.06, -.03), (.06, .01)], 6, **k) if not m.lod else 0
            if not m.lod: [m.rod((math.sin(a) * .058, 0, math.cos(a) * .058), (math.sin(a) * .146, .34, math.cos(a) * .146), .008, 3, caps=False, **k) for a in np.arange(6) * np.pi / 3]
    farol(0, 4.38, 0)
    for i in range(4):
        a = i * np.pi / 2; s, c = math.sin(a), math.cos(a); t = [(.05, 3.45), (.36, 3.38), (.64, 3.52), (.70, 3.74)] if not m.lod else [(.05, 3.45), (.45, 3.40), (.70, 3.74)]; m.tube([(s * r, y, c * r) for r, y in t], .026, m.q(5, 3), caps=False, **k); farol(s * .70, 3.80, c * .70)
        if not m.lod: m.tube([(s * r, y, c * r) for r, y in ((.06, 3.05), (.26, 3.10), (.36, 3.28), (.24, 3.36))], .015, 4, caps=False, **k)
def ullera(m):
    """Catalejo de monedas del Balco."""
    b = dict(layer='paintmetal', col=hexc('#2c5a86')); m.lathe([(.19, 0), (.19, .05), (.075, .10), (.06, 1.02), (.09, 1.06), (.05, 1.12)], m.q(10, 5), **b)
    m.box((0, .10, .12), (.24, .05, .24), 'concrete') if not m.lod else 0
    with m.at(0, 1.28, 0, rx=-.12):
        m.box((0, 0, 0), (.24, .26, .42), ch=.045, **b)
        for s in (-1, 1): m.tube([(s * .065, .04, -.22), (s * .065, .04, -.38)], .038, m.q(7, 4), 'plastic', col=NEGRE); m.tube([(s * .065, .04, .20), (s * .065, .04, .30)], .052, m.q(8, 4), 'paintmetal', col=(.55, .56, .58))
        if not m.lod: m.box((.128, -.03, -.05), (.012, .10, .10), 'steel', col=(.8, .8, .8)); [pla(m, [(s * .065 + .042 * math.sin(-a), .04 + .042 * math.cos(a)) for a in np.linspace(0, 6.283, 8, endpoint=False)], .302, (.03, .05, .08), 'gloss') for s in (-1, 1)]
class Xapa:
    """Chapa de coche: caras soldadas por posicion, con normal suave salvo en las aristas vivas. Se da la mitad derecha (x >= 0) y se refleja."""
    def __init__(s): s.C = []
    def cara(s, k, *P, ref=None):
        """Triangulo o cuadrilatero de acabado k (None: hueco). ref: hacia donde mira, si el orden no lo dice."""
        if k is None: return
        P = np.array(P, float); n = np.cross(P[2] - P[0], P[-1] - P[1]) if len(P) == 4 else np.cross(P[1] - P[0], P[2] - P[0])
        if ref is not None and n @ A(*ref) < 0: P = P[::-1]
        s.C += [(k, P), (k, P[::-1] * A(-1, 1, 1))]
    def banda(s, R, S, k, ref=None):
        """Tira entre dos polilineas de igual largo, R abajo y S arriba; k: un acabado o uno por tramo."""
        for i in range(len(R) - 1): s.cara(k if k is None or isinstance(k, str) else k[i], R[i], R[i + 1], S[i + 1], S[i], ref=ref)
    def cosit(s, R, S, k, ref):
        """Tira entre dos polilineas de distinto numero de puntos: avanza siempre la que va mas atrasada."""
        L = [np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(q, float), axis=0), axis=1))]) for q in (R, S)]; u, v = (l / l[-1] for l in L); i = j = 0
        while i < len(R) - 1 or j < len(S) - 1:
            if j == len(S) - 1 or (i < len(R) - 1 and u[i + 1] <= v[j + 1]): s.cara(k, R[i], R[i + 1], S[j], ref=ref); i += 1
            else: s.cara(k, R[i], S[j + 1], S[j], ref=ref); j += 1
    def surt(s, m, E, viu=44):
        T, K = [], []
        for k, P in s.C:
            if len(P) == 4: q = ((0, 1, 2), (0, 2, 3)) if np.linalg.norm(P[0] - P[2]) <= np.linalg.norm(P[1] - P[3]) + 1e-6 else ((0, 1, 3), (1, 2, 3))
            else: q = ((0, 1, 2),)
            for t in q:
                t = P[list(t)]
                if np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) > 1e-7: T.append(t); K.append(k)
        T = np.array(T); K = np.array(K); fn = nrm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); an = np.stack([np.arccos(np.clip((nrm(T[:, (i + 1) % 3] - T[:, i]) * nrm(T[:, (i + 2) % 3] - T[:, i])).sum(1), -1, 1)) for i in range(3)], 1)
        on = {}; [on.setdefault(tuple(np.round(T[t, c] * 1000).astype(int)), []).append((t, c)) for t in range(len(T)) for c in range(3)]; N = np.zeros_like(T); lim = math.cos(math.radians(viu))
        for V in on.values():
            for t, c in V: N[t, c] = sum(fn[a] * an[a, b] for a, b in V if fn[a] @ fn[t] > lim)
        for k in dict.fromkeys(K.tolist()):
            e = dict(E[k]); P = T[K == k].reshape(-1, 3); c = e.pop('col', (1, 1, 1)); m.raw('U', P, N[K == k].reshape(-1, 3), np.stack([P[:, 2] + .37 * P[:, 0], P[:, 1] + .61 * P[:, 0]], 1) / TILE[e['layer']], np.arange(len(P)).reshape(-1, 3), col=c(P) if callable(c) else c, **e)
def pintura(P):
    """Pintura cansada: limpia arriba, polvo de la calle en los bajos."""
    k = np.clip((P[:, 1] - .22) / .34, 0, 1)[:, None]; return A(.60, .56, .50) + (A(.95, .95, .95) - A(.60, .56, .50)) * k * k * (3 - 2 * k)
ACABATS = dict(x=dict(layer='plastic', tint=1, col=pintura), v=dict(layer='gloss', col=(.020, .027, .033), ao=False), n=dict(layer='matte', col=(.014, .014, .015)), p=dict(layer='plastic', col=(.062, .062, .066)), f=dict(layer='gloss', col=(.40, .43, .46)), F=dict(layer='gloss', col=(.93, .95, .97), ao=False), i=dict(layer='gloss', col=(.80, .22, .02)), r=dict(layer='gloss', col=(.40, .010, .009)), b=dict(layer='plastic', col=(.80, .80, .78)), e=dict(layer='plastic', col=(.02, .07, .42)))
def roda_cotxe(m, x, z, R=.30, w=.17, tapa=True):
    """Rueda con neumatico de flanco redondo; tapacubos cerrado de cinco ventanas o llanta de chapa negra con buje."""
    g = dict(layer='rubber', col=(.62, .62, .62)); h = w / 2; s = 1 if x > 0 else -1
    m.quad(*[(x - s * h, R - R * 1.05 * math.cos(a), z + R * 1.05 * math.sin(a)) for a in (-1.27, -.42, .42, 1.27)][::s], **g)  # flanco interior: la rueda del otro lado asoma bajo el parachoques
    with m.at(x, R, z, rz=math.pi / 2 if x < 0 else -math.pi / 2):
        c = (.30, .305, .32) if tapa else (.045, .045, .05); d = dict(layer='plastic', col=c)
        if m.lod: m.lathe([(R, h), (0, h)], 12, **g); q = math.pi / 2 if x > 0 else -math.pi / 2; m.lathe([(R, -h), (R, h)], 3, a0=q + .3, a1=q + math.pi - .3, **g); m.lathe([(R * .62, h + .014), (0, h + .014)], 8, layer='plastic', col=(.24, .245, .255)) if tapa else 0; return
        m.lathe([(R, -h), (R, h - .035), (R - .022, h - .004), (R - .075, h)], 18, **g); m.lathe([(R - .073, h - .004), (R - .088, h + .006), (R - .12, h - .020), (.05, h - .004), (0, h + .002)], 15, sharp=.9, **d)
        for i in range(5):
            a = i * 2 * np.pi / 5; q = [(r * math.sin(a + b), y, r * math.cos(a + b)) for r, b, y in ((R - .125, -.30, h - .016), (R - .125, .30, h - .016), (.080, .34, h - .004), (.080, -.34, h - .004))] if tapa else [(r * math.sin(a + b), y, r * math.cos(a + b)) for r, b, y in ((.150, -.13, h - .008), (.150, .13, h - .008), (.120, .16, h - .006), (.120, -.16, h - .006))]
            m.raw('U', q, [(0, 1, 0)] * 4, [(0, 0)] * 4, [[0, 1, 2], [0, 2, 3]], 'matte', col=(.010, .010, .011), ao=False)
        if not tapa: m.lathe([(.062, h - .002), (.050, h + .018), (0, h + .022)], 9, 'steel', col=(.75, .75, .76))
def turisme(m, D):
    """Carroceria por anillos en planta. Columnas: morro (centro a esquina), flanco con pasos de rueda y cola; niveles: de los bajos al hombro. Encima, cabina con el cristal a ras de chapa."""
    lo = m.lod; X = Xapa(); zr, ra, R = D['roda'], D['arc'], .30; top = lambda z: np.interp(z, *zip(*D['espatlla'])); amp = lambda z: np.interp(z, *zip(*D['ample'])); T3 = dict(m=(0, .30, .575, .78, .94, 1), f=(0, .22, .46, .74, .93, 1), c=(0, .20, .40, .62, .92, 1))
    O3 = dict(m=(-.07, -.02, -.02, -.02, -.045, -.10), f=(-.05, -.012, 0, -.003, -.018, -.052), c=(-.06, -.015, -.01, -.016, -.028, -.055)); C = []  # columna: (x, z, normal en planta, y bajo, tipo)
    nas, cua = [D[k][::2] if lo else D[k] for k in ('morro', 'cua')]
    for i, (x, z) in enumerate(nas): C.append((x, z, 'm', None))
    for q, zc in enumerate((zr, -zr)):
        for a in np.radians((0, 45, 135, 180) if lo else (0, 28, 58, 90, 122, 152, 180)): z = zc + ra * math.cos(a); y = R + ra * math.sin(a); C.append((float(amp(z)), z, 'f', None if math.sin(a) < .01 else y))
        if not q and not lo: C += [(float(amp(z)), z, 'f', None) for z in D['portes']]
    for x, z in cua: C.append((x, z, 'c', None))
    n = len(C); pl = np.array([(c[0], c[1]) for c in C]); tg = np.gradient(pl, axis=0); nr = nrm(np.stack([-tg[:, 1], tg[:, 0]], 1)); nr[0] = (0, 1); nr[-1] = (0, -1); nv = (0, 2, 4, 5) if lo else range(6); L = [[] for _ in range(6)]
    for i, (x, z, k, arc) in enumerate(C):
        y1 = float(top(z)); y0 = D['baix']; cant = (k == 'm' and i == len(nas) - 1) or (k == 'c' and i == n - len(cua)); t = [(a + b) / 2 for a, b in zip(T3[k], T3['f'])] if cant else T3[k]
        for j in range(6):
            y = y0 + (y1 - y0) * t[j]; o = O3[k][j]
            if arc: y = max(y, arc + (y1 - arc) * (0, .16, .38, .66, .9, 1)[j]); o = (.014, .008)[j] if j < 2 else o
            L[j].append((max(0., x + nr[i, 0] * o) if x > 0 else 0., y, z + nr[i, 1] * o))
    # acabados por tramo y banda (0-1 bajos, 2-3 faros y calandra, 3 pilotos, 4 hombro)
    a, b = len(nas), n - len(cua); s_ = lambda i: 'm' if i < a else 'c' if i >= b - 1 else 'f'
    def que(i, j):
        if s_(i) == 'm':
            if j < 2: return 'p' if lo else None
            u = i / (a - 1); return 'x' if j == 4 else 'i' if i == a - 1 else 'f' if u >= .5 else 'n' if j == 2 else 'x'
        if s_(i) == 'c':
            if j < 2: return 'p' if lo else None
            return 'r' if j == 3 and i <= b else 'x'
        return 'x'
    J = list(nv)
    for p, q in zip(J, J[1:]): X.banda(L[p], L[q], [que(i, q - 1 if q < 5 else 4) if not (lo and q == 4) else (lambda k: 'x' if k == 'n' else k)(que(i, 3)) for i in range(n - 1)])
    # cabina: anillo de base y de techo, curvados entre los dos
    G0, G1, tipus = D['base'], D['sostre'], D['vidres']; I = [i for i in (0, 3, 4, 5, 6, 7, 8, 9, 11) if not (i and i < 11 and tipus[i - 1] == tipus[i] == 'x' and i == 6)] if lo else range(len(G0)); G0, G1 = (np.array([g[i] for i in I], float) for g in (G0, G1)); I = list(I); tp = [tipus[i] for i in I[:-1]]; tg = np.gradient(G0[:, [0, 2]], axis=0); nn = nrm(np.stack([-tg[:, 1], tg[:, 0]], 1)); nn[0] = (0, 1); nn[-1] = (0, -1)
    tt = (0, .92, 1) if lo else (0, .07, .5, .92, 1); r = [G0 + (G1 - G0) * t + np.stack([nn[:, 0], 0 * nn[:, 0], nn[:, 1]], 1) * .02 * 4 * t * (1 - t) for t in tt]
    for q in r: q[0, 0] = q[-1, 0] = 0
    for j in range(len(tt) - 1): X.banda(r[j], r[j + 1], ['x' if t == 'x' else {0: 'n' if t in 'vd' else 'x', len(tt) - 2: 'x'}.get(j, 'x' if t == 'h' and j == 1 else 'v') if not lo else ('v' if j == 0 and t != 'h' else 'x') for t in tp])
    zc = (G1[0, 2] + G1[-1, 2]) / 2; dins = lambda P, fx, fz, dy: np.stack([P[:, 0] * fx, P[:, 1] + dy, zc + (P[:, 2] - zc) * fz], 1); S = [r[-1]] + ([dins(G1, .92, .955, .024), dins(G1, .66, .86, .042)] if not lo else [])
    for p, q in zip(S, S[1:]): X.banda(p, q, 'x')
    e = S[-1]; c = e * A(0, 1, 1); c[1:-1, 1] += m.q(.010, .05); X.banda(e, c, 'x', ref=(0, 1, 0))
    # capo: del borde del morro a la base del parabrisas; las aletas cosen lo que sobra
    ip = next(i for i, c in enumerate(C) if c[2] == 'f' and abs(c[1] - (zr - ra)) < 1e-6); P0 = np.array(L[5][:a]); nw = D['davant'] if not lo else sum(1 for i in I if i < D['davant']); W = r[0][:nw]; k0 = np.linspace(0, 1, a); P1 = np.stack([np.interp(k0, np.linspace(0, 1, nw), W[:, q]) for q in range(3)], 1) if nw != a - 1 else None
    N0 = P0[:-1]; W = np.stack([np.interp(np.linspace(0, 1, a - 1), np.linspace(0, 1, nw), W[:, q]) for q in range(3)], 1) if nw != a - 1 else W; H = [N0]
    for s in ((.45,) if lo else (.10, .36, .68)): H.append(np.stack([N0[:, 0] + (W[:, 0] - N0[:, 0]) * s, N0[:, 1] + (W[:, 1] - N0[:, 1]) * (1 - (1 - s) ** 1.7) + .012 * (1 - (N0[:, 0] / .7) ** 2) * math.sin(math.pi * s), N0[:, 2] + (W[:, 2] - N0[:, 2]) * s], 1))
    H.append(W); [X.banda(p, q, 'x', ref=(0, 1, 0)) for p, q in zip(H, H[1:])]; vora = [h[-1] for h in H]; X.cosit([L[5][i] for i in range(a - 1, ip + 1)], [N0[-1]] + vora[1:], 'x', (.8, 1, .5)); X.cosit(L[5][ip:], r[0][nw - 1:], 'x', (0, 1, 0))
    # pasos de rueda negros
    for q in (0, 1):
        i0 = next(i for i, c in enumerate(C) if c[2] == 'f' and abs(c[1] - ((-1) ** q * zr + ra)) < 1e-6); k = 4 if lo else 7; b_ = [A(*L[0][i]) for i in range(i0, i0 + k)]; b_[0][1] = b_[-1][1] = R; d = [p * A(0, 1, 1) + A(.50, 0, 0) for p in b_]
        if not lo: [X.cara('n', b_[i], b_[i + 1], d[i + 1], d[i], ref=A(0, R, (-1) ** q * zr) - (b_[i] + b_[i + 1]) / 2 * A(0, 1, 1)) for i in range(k - 1)]
        e = A(.155, .04, .10) if lo else A(0, 0, 0); X.cara('n', *(A(.50 + e[0], y, (-1) ** q * zr + z * (ra + e[2])) for y, z in ((.2, 1), (.2, -1), (R + ra + e[1], -1), (R + ra + e[1], 1))), ref=(1, 0, 0))
    X.cara('n', (0, .06, 1.45), (.58, .06, 1.45), (.58, .06, -1.5), (0, .06, -1.5), ref=(0, 1, 0))  # panza: sin ella, donde no hay sombra proyectada, el coche flota
    m.quad((-.76, .19, -1.82), (.76, .19, -1.82), (.76, .19, 1.80), (-.76, .19, 1.80), col=(.01, .01, .01))  # hacia abajo: la sombra la hacen las caras de espaldas al sol, y sin esta era un aro con luz dentro
    # parachoques, matriculas y espejos
    nv3 = np.stack([nr[:, 0], 0 * nr[:, 0], nr[:, 1]], 1); base = np.array([(x, 0, z) for x, z, *_ in C]); y0 = D['baix']; fi, ff = list(range(a + 1)), list(range(b - 1, n)); zf, zd = C[0][1], C[-1][1]
    def ran(P, d, w, k, ref):
        """Junta o moldura plana: cinta de semiancho w en la direccion d."""
        d = A(*d) * w; [X.cara(k, P[i] - d, P[i] + d, P[i + 1] + d, P[i + 1] - d, ref=ref) for i in range(len(P) - 1)]
    z = zf + (.052 if not lo else .012); y = y0 + .165; h = L[2][0][1]
    if lo: X.cara('b', (0, y - .052, z), (.25, y - .052, z), (.25, y + .052, z), (0, y + .052, z), ref=(0, 0, 1)); X.cara('b', (0, D['placa'] - .052, zd - .012), (.25, D['placa'] - .052, zd - .012), (.25, D['placa'] + .052, zd - .012), (0, D['placa'] + .052, zd - .012), ref=(0, 0, -1)); X.cara('n', (0, h, zf - .006), (.46, h, zf - .034), (.46, h + .10, zf - .034), (0, h + .10, zf - .006), ref=(0, 0, 1))
    else:
        for ids, prof, punta in ((fi, ((-.04, -.012), (.030, .012), (.052, .10), (.052, .225), (.034, .285), (-.04, .298)), -1), (ff, ((-.04, .0), (.030, .02), (.046, .11), (.046, .25), (.030, .305), (-.04, .315)), 0)):
            k = (L[2][ids[0] if ids is fi else ids[-1]][1] - y0 + .014) / prof[-1][1]; F = [[base[i] + nv3[i] * (o if q != punta % len(ids) else min(o, .012)) * A(1, 0, 1) + A(0, y0 + y * k, 0) for q, i in enumerate(ids)] for o, y in prof]
            for q in F: q[0 if ids is fi else -1][0] = 0
            [X.banda(p, q, 'p') for p, q in zip(F, F[1:])]
        z = zf + .054; X.cara('n', (0, y0 + .03, z - .012), (.42, y0 + .03, z - .022), (.42, y0 + .085, z - .004), (0, y0 + .085, z + .001), ref=(0, 0, 1))
        for z, y, q in ((zf + .056, y0 + .165, 1), (zd - .016, D['placa'], -1)):
            if q < 0: X.cara('n', (0, y - .085, z + .004), (.30, y - .085, z + .010), (.30, y + .085, z + .010), (0, y + .085, z + .004), ref=(0, 0, q))
            z += .004 * q; X.cara('b', (0, y - .052, z), (.25, y - .052, z), (.25, y + .052, z), (0, y + .052, z), ref=(0, 0, q)); [X.cara('n', (u, y - .03, z + .003 * q), (u + .026, y - .03, z + .003 * q), (u + .026, y + .03, z + .003 * q), (u, y + .03, z + .003 * q), ref=(0, 0, q)) for u in (.012, .055, .125, .168)]
        # faros con reflector, piloto partido, junta del capo, de las puertas y del porton
        def far(u, v): j = 2 if v < .5 else 3; t = v * 2 - (j - 2); p, q = (A(*L[j][k]) * (1 - t) + A(*L[j + 1][k]) * t for k in (a - 3, a - 2)); return p + (q - p) * u  # punto del faro, que hace panza
        o = nrm(np.cross(far(1, .5) - far(0, .5), far(.5, 1) - far(.5, 0))) * .007; e_ = [far(.5 + .40 * math.cos(t), .5 + .40 * math.sin(t)) + o for t in np.arange(9) * math.pi / 4]; [X.cara('F', far(.5, .5) + o, e_[k], e_[k + 1], ref=(0, 0, 1)) for k in range(8)]
        i = b; q = [A(*L[j][k]) + nv3[k] * .005 for j, k in ((3, i), (3, i + 1), (4, i + 1), (4, i))]; X.cara('i', q[0], q[1], q[1] + (q[2] - q[1]) * .34, q[0] + (q[3] - q[0]) * .34, ref=(0, 0, -1))
        ran([p + A(0, .005, 0) for p in vora[:-1]] + [vora[-1] + A(0, .006, 0)], (1, 0, .3), .006, 'n', (0, 1, 0)); ran([A(*p) + A(0, .006, .007) for p in P0[:-1]], (0, .5, .8), .005, 'n', (0, .7, .7))
        for z in D['portes']: i = next(i for i, c in enumerate(C) if c[1] == z); ran([A(*L[j][i]) + nv3[i] * .004 for j in range(6)], (0, 0, 1), .006, 'n', (1, 0, 0))
        i = b + 1; ran([A(*L[j][i]) + nv3[i] * .005 for j in range(2, 6)], (nr[i, 1], 0, -nr[i, 0]), .006, 'n', (nr[i, 0], 0, nr[i, 1]))
        g = D['guia']; P = [A(float(amp(z)), 0, z) for z in (zr - ra - .03, .3, -.4, -zr + ra + .03)]; Q = [[p + A(o, y, 0) for p in P] for o, y in ((-.01, g), (.017, g + .008), (.017, g + .052), (-.01, g + .06))]; [X.banda(p, q, 'p') for p, q in zip(Q, Q[1:])]
        for s in (-1, 1):
            m.box((s * (float(amp(D['maneta'][1])) + .006), D['maneta'][0], D['maneta'][1]), (.044, .042, .17), 'plastic', faces='yYz' + ('X' if s > 0 else 'x'), col=(.035, .035, .038))
            m.rod((s * .10, G0[0, 1] + .035, G0[0, 2] - .015), (s * .10 + .40, G0[0, 1] + .055, G0[0, 2] - .085), .008, 3, 'matte', caps=False, col=(.02, .02, .02))
        x, y, z = D['sostre'][0]; m.rod((0, y + .035, z - .06), (0, y + .30, z - .42), .006, 3, 'matte', caps=False, col=(.02, .02, .02)); m.rod((-.42, y0 + .01, zd + .16), (-.42, y0 + .005, zd - .035), .024, 4, 'steel', col=(.30, .29, .28))
    x, y, z = D['base'][4]
    for s in (-1, 1): m.box((s * (x + .155), y + .075, z - .07), (.17, .125, .085), 'plastic', ch=.032, col=(.045, .045, .048), **({} if not lo else dict(faces='YzZ' + ('X' if s > 0 else 'x'))))
    return X, C, L, r, ran
def cotxe(m):
    """Utilitario de tres puertas de los noventa, sin marca. Color por tint."""
    D = dict(roda=1.22, arc=.365, baix=.21, morro=[(0, 1.915), (.30, 1.905), (.48, 1.875), (.66, 1.80), (.765, 1.69)], cua=[(.785, -1.72), (.69, -1.85), (.50, -1.895), (.28, -1.91), (0, -1.915)], portes=(.70, -.41),
             ample=[(-1.72, .785), (-1.585, .805), (-1.22, .828), (-.6, .838), (.4, .838), (1.22, .822), (1.585, .79), (1.69, .765)], espatlla=[(-1.915, .955), (-1.2, .955), (-.4, .932), (.70, .895), (.86, .885), (1.22, .845), (1.585, .785), (1.80, .738), (1.915, .715)],
             base=[(0, .945, 1.06), (.30, .942, 1.045), (.52, .935, .995), (.665, .92, .90), (.722, .908, .80), (.748, .945, -.37), (.748, .948, -.47), (.738, .972, -1.26), (.715, .978, -1.60), (.615, .975, -1.755), (.34, .972, -1.80), (0, .97, -1.81)],
             sostre=[(0, 1.432, .34), (.27, 1.428, .33), (.46, 1.42, .30), (.565, 1.405, .235), (.592, 1.40, .15), (.612, 1.425, -.37), (.612, 1.426, -.46), (.602, 1.405, -1.16), (.578, 1.39, -1.36), (.50, 1.385, -1.44), (.27, 1.39, -1.475), (0, 1.392, -1.485)],
             vidres='dddxvxvxxvv', davant=4, placa=.62, guia=.49, maneta=(.80, -.27))
    X, C, L, r, ran = turisme(m, D); X.surt(m, ACABATS); [roda_cotxe(m, s * .728, z) for s in (-1, 1) for z in (-1.22, 1.22)]
def furgo(m):
    """Furgoneta pequena de reparto, vieja y sin marca: morro de utilitario, caja cerrada, puerta corredera, dos puertas detras y baca."""
    D = dict(roda=1.30, arc=.375, baix=.22, morro=[(0, 1.985), (.32, 1.975), (.50, 1.945), (.67, 1.87), (.775, 1.76)], cua=[(.80, -1.87), (.73, -1.965), (.52, -1.985), (.27, -1.99), (0, -1.99)], portes=(.80, -.21),
             ample=[(-1.87, .80), (-1.675, .815), (-1.3, .83), (-.6, .835), (.4, .835), (1.3, .822), (1.675, .80), (1.76, .775)], espatlla=[(-1.99, 1.0), (-.4, 1.0), (.80, .985), (.925, .975), (1.3, .925), (1.675, .855), (1.87, .80), (1.985, .775)],
             base=[(0, 1.04, 1.36), (.30, 1.037, 1.345), (.54, 1.03, 1.30), (.68, 1.01, 1.19), (.735, .998, 1.08), (.768, 1.02, -.16), (.768, 1.022, -.26), (.746, 1.02, -1.70), (.715, 1.02, -1.85), (.62, 1.02, -1.90), (.07, 1.02, -1.922), (0, 1.02, -1.922)],
             sostre=[(0, 1.755, .66), (.28, 1.752, .65), (.49, 1.745, .62), (.605, 1.73, .55), (.64, 1.725, .46), (.676, 1.76, -.16), (.676, 1.761, -.26), (.668, 1.76, -1.64), (.64, 1.75, -1.79), (.55, 1.745, -1.845), (.07, 1.75, -1.865), (0, 1.75, -1.865)],
             vidres='dddxvxxxxhx', davant=4, placa=.66, guia=.52, maneta=(.87, -.07))
    X, C, L, r, ran = turisme(m, D)
    if not m.lod:
        def paret(z, f=.004): return [A(*(q[6] + (q[7] - q[6]) * (z - q[6][2]) / (q[7][2] - q[6][2]))) + A(f, 0, 0) for q in r]
        for z in (-.24, -1.22): ran(paret(z), (0, 0, 1), .006, 'n', (1, 0, 0))
        ran([A(*p) + A(.005, 0, 0) for p, c in zip(L[4], C) if c[2] == 'f' and -1.62 < c[1] < -.2], (0, 1, 0), .013, 'n', (1, 0, 0)); ran([q[-1] + A(0, 0, -.005) for q in r], (1, 0, 0), .006, 'n', (0, 0, -1)); ran([A(*L[j][-1]) + A(0, 0, -.005) for j in range(2, 6)], (1, 0, 0), .006, 'n', (0, 0, -1))
        for y0, y1 in ((1.12, 1.17), (1.60, 1.65)): Q = [[A(*(paret(z)[0] + (paret(z)[-1] - paret(z)[0]) * (y - 1.02) / .74)) + A(.022 * (1 if y in (y0 + .012, y1 - .012) else 0) + .012, 0, 0) for z in (-.34, -1.60)] for y in (y0, y0 + .012, y1 - .012, y1)]; [X.banda(p, q, 'x') for p, q in zip(Q, Q[1:])]
    else: q, p = r[0], r[-1]; X.cara('v', *[A(x, *(q[-1] + (p[-1] - q[-1]) * t)[1:]) + A(0, 0, -.012 + .02 * (x > .3)) for x, t in ((.07, .48), (.575, .48), (.53, .92), (.07, .92))], ref=(0, 0, -1))
    k = dict(layer='steel', col=(.30, .30, .31), caps=False)
    for z in (-.20, -.85, -1.5): m.rod((-.62, 1.87, z), (.62, 1.87, z), .017, m.q(4, 3), **k)
    for s in (-1, 1): m.rod((s * .60, 1.875, -.05), (s * .60, 1.875, -1.65), .017, m.q(4, 3), **k); [m.rod((s * .60, 1.75, z), (s * .60, 1.875, z), .014, 3, **k) for z in (-.20, -1.5)] if not m.lod else 0
    X.surt(m, ACABATS); [roda_cotxe(m, s * .728, z, tapa=False) for s in (-1, 1) for z in (-1.30, 1.30)]
def moto(m):
    """Escuter urbano aparcado, sin marca: escudo, plataforma, carenado trasero, sillin y cofre. Color por tint."""
    lo = m.lod; X = Xapa(); R = .235; k = dict(layer='plastic', col=(.035, .035, .038)); f = dict(layer='steel', col=(.32, .32, .34))
    def seccions(S, forma, ac, tap=True):
        """Volumen por secciones a lo largo de z: S = (z, y bajo, y alto, semiancho); forma = (fraccion del ancho, del alto) desde abajo."""
        P = [[(w * a, y0 + (y1 - y0) * b, z) for a, b in forma] for z, y0, y1, w in sorted(S, reverse=True)]; [X.banda(q, p, ac) for p, q in zip(P, P[1:])]
        if tap: [[X.cara(ac, (0, p[0][1], p[0][2]), p[i], p[i + 1], ref=(0, 0, n)) for i in range(len(p) - 1)] for p, n in ((P[0], 1), (P[-1], -1))]
    pas = lambda L: L if not lo else L[::2] if len(L) % 2 else L[::2] + L[-1:]
    # carenado, sillin, plataforma y cofre
    F = [(1, 0), (1.04, .38), (.90, .80), (.55, 1), (0, 1.04)]; F = F if not lo else [F[0], F[2], F[4]]
    seccions(pas([(-.13, .29, .44, .12), (-.20, .27, .62, .155), (-.42, .25, .66, .18), (-.66, .32, .68, .178), (-.86, .43, .69, .135), (-.97, .53, .68, .07)]), F, 'x')
    seccions(pas([(-.12, .66, .735, .10), (-.18, .655, .775, .135), (-.46, .665, .775, .15), (-.54, .67, .81, .15), (-.80, .68, .815, .13)]), F, 'n'); seccions([(-.18, .235, .325, .13), (.33, .235, .325, .14)], [(1, 0), (1.1, .5), (1.05, 1), (0, 1)] if not lo else [(1, 0), (1.05, 1), (0, 1)], 'p', False)
    seccions([(-.70, .84, 1.10, .16), (-.74, .83, 1.13, .185), (-1.02, .83, 1.13, .185), (-1.07, .84, 1.09, .16)] if not lo else [(-.71, .84, 1.12, .18), (-1.05, .84, 1.12, .18)], F, 'x'); m.box((0, .82, -.88), (.20, .05, .28), faces='xXyzZ', **k)
    # escudo: cara pintada en quilla y reverso oscuro
    E = [(.27, .33, .15), (.42, .43, .20), (.62, .485, .215), (.80, .47, .19), (.95, .41, .11)]; E = E if not lo else [E[i] for i in (0, 2, 3, 4)]; a, d = ([[(0, y, z + .055), (w * .62, y, z + .035), (w, y, z - .035)] if not lo else [(0, y, z + .055), (w, y, z - .035)] for y, z, w in E] for _ in (0, 1))
    for p, q in zip(a, a[1:]): X.banda(p, q, 'x', ref=(0, 0, 1)); X.banda([(x * .97, y, z - .022) for x, y, z in p], [(x * .97, y, z - .022) for x, y, z in q], 'p', ref=(0, 0, -1))
    # guardabarros delantero, ruedas, horquilla
    t = np.radians(np.linspace(-8, 126, 6 if not lo else 4)); G = [[(x, R + r * math.sin(b), .64 + r * math.cos(b)) for x, r in (((.082, .215), (.068, .268), (0, .282)) if not lo else ((.08, .235), (0, .28)))] for b in t]; [X.banda(q, p, 'x') or X.banda([A(*v) * A(.96, 1, 1) - A(0, .004, 0) for v in p], [A(*v) * A(.96, 1, 1) - A(0, .004, 0) for v in q], 'n') for p, q in zip(G, G[1:])]
    for z in (-.62, .64):
        with m.at(0, R, z, rz=math.pi / 2):
            if lo: m.lathe([(0, -.05), (R, -.045), (R, .045), (0, .05)], 10, 'rubber', col=(.6, .6, .6)); [m.lathe([(R * .55, s * .064), (0, s * .064)][::s], 7, 'plastic', col=(.22, .22, .23)) for s in (-1, 1)]
            else: m.lathe([(R - .085, -.045), (R - .025, -.052), (R, -.022), (R, .022), (R - .025, .052), (R - .085, .045)], 14, 'rubber', col=(.6, .6, .6)); [m.lathe([(R - .083, s * .044), (R - .105, s * .024), (.05, s * .034), (0, s * .046)][::s], 11, 'plastic', col=(.26, .265, .28)) for s in (-1, 1)]
    for s in (-1, 1): m.tube([(s * .062, .25, .655), (s * .055, .58, .52)], .017, 4, caps=False, **f) if not lo else 0
    # manillar con su carenado, faro, retrovisores
    seccions([(.30, .97, 1.08, .06), (.42, .94, 1.10, .095), (.485, .97, 1.08, .075)] if not lo else [(.31, .96, 1.09, .08), (.48, .96, 1.09, .08)], F, 'x'); w = .056; X.cara('F', (0, .985, .492), (w, .995, .488), (w, 1.055, .488), (0, 1.065, .492), ref=(0, 0, 1))
    m.rod((-.33, 1.045, .345), (.33, 1.045, .345), .017, m.q(6, 3), **k)
    for s in (-1, 1):
        if lo: m.quad(*[(s * .355 + s * a, 1.235 + b, .315) for a, b in ((-.055, -.035), (.055, -.035), (.055, .035), (-.055, .035))][::s], layer='plastic', double=True, col=(.035, .035, .038)); m.rod((s * .22, 1.05, .345), (s * .345, 1.21, .315), .010, 3, caps=False, **k); continue
        m.rod((s * .22, 1.05, .345), (s * .33, 1.045, .345), .024, 6, 'rubber', col=(.7, .7, .7)); m.rod((s * .20, 1.04, .375), (s * .32, 1.035, .395), .007, 3, caps=False, **f); m.rod((s * .20, 1.05, .345), (s * .345, 1.22, .315), .008, 4, caps=False, **k); m.ball((s * .365, 1.245, .312), .058, 7, 4, 'plastic', (1.25, .8, .35), col=(.035, .035, .038)); m.box((s * .165, .74, .465), (.05, .045, .05), 'gloss', ch=.015, col=(.80, .22, .02))
    # piloto, matricula, escape y caballete
    X.cara('r', (0, .575, -.977), (.058, .575, -.977), (.052, .65, -.977), (0, .65, -.977), ref=(0, 0, -1)); X.cara('b', (0, .40, -1.0), (.10, .40, -1.0), (.10, .53, -.985), (0, .53, -.985), ref=(0, 0, -1))
    if not lo: X.cara('n', (.10, .40, -.995), (0, .40, -.995), (0, .56, -.975), (.10, .56, -.975), ref=(0, 0, 1)); m.tube([(.13, .25, -.28), (.165, .23, -.52), (.175, .27, -.70), (.18, .31, -.90)], [.022, .045, .052, .045], 8, **f); m.rod((-.10, .27, -.12), (-.27, .015, -.10), .012, 4, **f)
    X.surt(m, ACABATS)

# ------------------------------------------------------------------ rotulos patrimoniales: marron rojizo con letra clara
def temple(m, x, y, h, z, c):
    """Pictograma: fronton y columnas."""
    pla(m, [(x - h * .5, y + h * .62), (x + h * .5, y + h * .62), (x, y + h * .95)], z, c); [pla(m, [(x + i * h * .27 - h * .06, y + h * .12), (x + i * h * .27 + h * .06, y + h * .12), (x + i * h * .27 + h * .06, y + h * .56), (x + i * h * .27 - h * .06, y + h * .56)], z, c) for i in (-1.4, -.47, .47, 1.4)]; pla(m, [(x - h * .5, y), (x + h * .5, y), (x + h * .5, y + h * .08), (x - h * .5, y + h * .08)], z, c)
def pi(m, x, y, h, z, c):
    """Pictograma: pino de tres faldas."""
    pla(m, [(x - h * .06, y), (x + h * .06, y), (x + h * .06, y + h * .24), (x - h * .06, y + h * .24)], z, c); [pla(m, [(x - h * a, y + h * b), (x + h * a, y + h * b), (x, y + h * e)], z, c) for a, b, e in ((.40, .20, .56), (.32, .42, .76), (.23, .62, .98))]
def retol(t, d, fons=PATRIMONI, h=.26, dib=temple):
    """Una linea con flecha y pictograma; d = giro de la flecha (0 arriba, 90 izquierda, -90 derecha). La flecha va en el lado hacia el que apunta."""
    def f(m):
        W = ample(t) * h + h * 3.7; H = h * 2.3; y = 2.0 + H / 2; z = tauler(m, W, H, y, fons, BLANC); q = d < 0; fletxa(m, (W / 2 - h * .85) if q else (-W / 2 + h * .85), y, h * 1.25, z, BLANC, d); text(m, t, -W / 2 + h * (2.0 if q else 1.7), y - h * .45, h, z, BLANC, .15); dib(m, (-W / 2 + h * 1.0) if q else (W / 2 - h * 1.0), y - h * .6, h * 1.25, z, BLANC)
    return f
def platja(m):
    """Entrada de la playa: banda roja y ola."""
    W, H, y = 1.9, 1.15, 1.75; z = tauler(m, W, H, y, hexc('#f2efe8'), hexc('#c4212b')); pla(m, [(-W / 2 + .05, y - .02), (W / 2 - .05, y - .02), (W / 2 - .05, y + H / 2 - .05), (-W / 2 + .05, y + H / 2 - .05)], z, hexc('#c4212b')); text(m, 'Platja', -ample('Platja') * .22 / 2, y + .27, .22, z + .003, BLANC, .15); text(m, 'del Miracle', -ample('del Miracle') * .19 / 2, y + .06, .19, z + .003, BLANC, .15)
    for j in range(2):
        u = np.linspace(-.8, .8, m.q(17, 9)); P = np.array([[(a, y - .20 - j * .15 + .04 * math.sin(a * 11) + o, z + .002) for a in u] for o in (0, .055)]); m.grid(P, 'matte', col=hexc('#1f6f9e'), ao=False)

MODELS = dict(ta_tenda=(tenda, 2), ta_carpa=(carpa, 2), ta_escuts=(escuts, 2), ta_estendard=(estendard, 2), ta_bandera=(bandera, 2), ta_amfores=(amfores, 2), ta_catapulta=(catapulta, 2), ta_ninot=(ninot, 2), ta_retall=(retall, 2), ta_estaca=(estaca, 2), ta_carro=(carro, 2), ta_brasa=(brasa, 2),
              ta_candelabre=(candelabre, 2), ta_ullera=(ullera, 2), ta_cotxe=(cotxe, 2), ta_furgo=(furgo, 2), ta_moto=(moto, 2),
              ta_r_amf=(retol('Amfiteatre', 90), 1), ta_r_pont=(retol('Pont del Diable', 0), 1), ta_r_cat=(retol('Catedral', -90), 1), ta_r_balco=(retol('Balcó', 0), 1), ta_r_murs=(retol('Muralles', 90), 1), ta_r_platja=(platja, 1), ta_r_tall=(retol('Tallafoc', 90, dib=pi), 1))
AO = dict(ta_r_amf=dict(rays=12), ta_r_pont=dict(rays=12), ta_r_cat=dict(rays=12), ta_r_balco=dict(rays=12), ta_r_murs=dict(rays=12), ta_r_tall=dict(rays=12), ta_cotxe=dict(ao_dist=1.0), ta_furgo=dict(ao_dist=1.0), ta_carpa=dict(ao_dist=1.6))
