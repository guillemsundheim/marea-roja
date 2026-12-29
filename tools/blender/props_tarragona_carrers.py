"""Calles de Tarragona: fiesta romana (paradas, tiendas, escudos, estandartes, anforas, catapulta), mobiliario (candelabro de la placa de la Font,
catalejo del Balco), coche y moto aparcados y rotulos patrimoniales con letra de trazo. Color de vertice y capas que ya hay: sin textura nueva.
blender -b --factory-startup -P tools/blender/props_build.py -- tarragona_carrers"""
from props_lib import *
from props_montserrat_bosc import text, tauler, ample, pla, fletxa, arcp, L_, X, O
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
def estendard(m):
    """Signum con vexillum: asta, discos dorados, pano rojo con flecos."""
    m.rod((0, -.25, 0), (0, 3.05, 0), .028, m.q(6, 4), 'planks', col=FOSCA); m.rod((-.46, 2.72, .03), (.46, 2.72, .03), .02, m.q(5, 3), 'planks', col=FUSTA); m.lathe([(.001, 3.02), (.06, 3.10), (.045, 3.2), (0, 3.44)], m.q(5, 3), 'paintmetal', col=BRONZE)
    tela(m, .80, 1.90, 2.70, .045, m.q(6, 2), m.q(5, 2), VERMELL, .55)
    u = np.linspace(-.5, .5, m.q(7, 3)); m.grid(np.array([[(.80 * a, y, .045 + math.sin(a * 11 + b * 2) * .05 * b) for a in u] for y, b in ((1.90, 1), (1.78, 1.12))]), 'canvas', double=True, col=OR, wind=.6)
    if m.lod: return
    with m.at(0, 2.33, .075): pla(m, [(.17 * math.sin(-a), .17 * math.cos(a)) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)], 0, OR, 'canvas'); pla(m, [(.115 * math.sin(-a), .115 * math.cos(a)) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], .004, VERMELL, 'canvas')
    for i, y in enumerate((1.62, 1.36, 1.10)):
        with m.at(0, y, .035, rx=math.pi / 2): m.lathe([(0, 0), (.105, 0), (.115, .012), (.07, .03), (0, .045)], 10, 'paintmetal', col=BRONZE)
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
L_['E'] = (.66, [[(.60, .97), (.1, .97), (.1, .03), (.60, .03)], [(.1, .5), (.52, .5)]]); L_['O'] = (.86, [arcp(.43, .5, .36, .47, 90, 450, 10)])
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
def roda_cotxe(m, x, y, z, R, w):
    with m.at(x, y, z, rz=math.pi / 2 if x < 0 else -math.pi / 2):
        P = [(R - .10, -w / 2), (R - .02, -w / 2), (R, -w / 2 + .03), (R, w / 2 - .03), (R - .02, w / 2), (R - .10, w / 2)]; m.lathe(P[1:5] if not m.lod else [P[1], P[4], (0, w / 2)], m.q(12, 7), 'rubber', col=(.5, .5, .5)); m.lathe([(R - .02, w / 2), (R - .09, w / 2 - .012), (.07, w / 2 - .045), (0, w / 2 - .02)], 12, 'steel', col=(.62, .63, .66)) if not m.lod else 0
def cotxe(m):
    """Utilitario de cinco puertas sin marca: casco por secciones (tint), cristales oscuros."""
    lo = m.lod; R = .30
    # secciones a lo largo de z (+Z delante): (z, y bajo, y cintura, medio ancho bajo, medio ancho cintura)
    S = [(-1.92, .42, .78, .66, .64), (-1.86, .30, .93, .76, .74), (-1.55, .24, 1.0, .82, .80), (-.6, .22, .98, .84, .82), (.55, .22, .95, .84, .82), (1.0, .23, .90, .83, .79), (1.62, .26, .78, .79, .72), (1.86, .32, .66, .70, .64), (1.93, .42, .56, .60, .56)]
    if lo: S = [S[i] for i in (0, 2, 5, 7, 8)]
    rows = []
    for z, y0, y1, a, b in S:
        h = y1 - y0; q = [(-b * .92, y1), (-b, y1 - .035), (-a, y0 + h * .52), (-a * .985, y0 + h * .2), (-a * .90, y0)]; q = q if not lo else [q[0], q[2], q[4]]; rows.append([(x, y, z) for x, y in q[::-1]] + [(-x, y, z) for x, y in q])
    P = np.array(rows, float); m.grid(P, 'paintmetal', tint=1, flip=True)
    for i, n in ((0, -1), (-1, 1)): V = P[i]; c = V.mean(0); k = len(V); m.raw('U', np.vstack([c, V]), np.tile(A(0, .15, n), (k + 1, 1)), np.vstack([c, V])[:, :2], [[0, 1 + j, 1 + (j + 1) % k] if n < 0 else [0, 1 + (j + 1) % k, 1 + j] for j in range(k)], 'paintmetal', tint=1)
    # habitaculo: cristal con marcos pintados y techo
    G = [(-1.80, .97, .66), (-1.36, 1.42, .57), (-.2, 1.47, .575), (.28, 1.43, .565), (1.02, .91, .70)]; T = np.array([[(-w, y, z), (w, y, z)] for z, y, w in G])
    cr = dict(layer='gloss', col=(.035, .045, .055)); pa = dict(layer='paintmetal', tint=1)
    m.grid(T[1:4], flip=True, **pa); m.grid(T[3:5], flip=True, **cr); m.grid(T[0:2], flip=True, **cr)
    for s in (-1, 1):
        q = np.array([[(s * .79, .95, z), (s * G[i][2], G[i][1] - .01, z)] for i, z in ((1, -1.36), (2, -.2), (3, .28))]); m.grid(q, flip=s < 0, **cr); m.raw('U', [(s * .74, .96, -1.80), (s * .79, .95, -1.36), (s * .57, 1.41, -1.36)], [(s, .3, 0)] * 3, [(0, 0), (1, 0), (1, 1)], [[0, 1, 2] if s < 0 else [0, 2, 1]], **cr); m.raw('U', [(s * .79, .95, .28), (s * .73, .90, 1.02), (s * .565, 1.42, .28)], [(s, .3, 0)] * 3, [(0, 0), (1, 0), (0, 1)], [[0, 1, 2] if s < 0 else [0, 2, 1]], **cr)
        if lo: continue
        for a, b in (((s * .795, .95, -.45), (s * .585, 1.46, -.36)), ((s * .74, .91, 1.02), (s * .575, 1.44, .28)), ((s * .75, .96, -1.80), (s * .58, 1.42, -1.36))): m.rod(a, b, .028, 4, 'paintmetal', tint=1, caps=False)
        for z in (-.42, .62): m.box((s * .838, .62, z), (.008, .56, .012), 'matte', ch=.001, col=NEGRE)
        for z in (-.30, .42 - 1.15): m.box((s * .842, .80, z), (.025, .03, .14), 'plastic', col=(.05, .05, .055))
        m.box((s * .90, .96, .72), (.16, .11, .09), 'plastic', ch=.03, col=(.05, .05, .055)); m.box((s * .50, .575, 1.835), (.26, .13, .13), 'gloss', ch=.03, col=(.75, .78, .80)); m.box((s * .62, .76, -1.86), (.13, .24, .06), 'gloss', ch=.02, col=(.35, .015, .012))
    for z in (-1.22, 1.22):
        for s in (-1, 1):
            if not lo: m.raw('U', [(s * .847, .24, z)] + [(s * .847, .30 + .37 * math.sin(a), z + .37 * math.cos(a)) for a in np.linspace(-.15, math.pi + .15, 9)], [(s, 0, 0)] * 10, [(0, 0)] * 10, [[0, i, i + 1] if s < 0 else [0, i + 1, i] for i in range(1, 9)], 'matte', col=(.008, .008, .009), ao=False)
            roda_cotxe(m, s * .77, R, z, R, .19)
    if lo: return
    m.box((0, .36, 1.90), (1.2, .12, .06), 'plastic', ch=.02, col=(.04, .04, .045)); m.box((0, .40, -1.90), (1.25, .14, .07), 'plastic', ch=.02, col=(.04, .04, .045)); m.box((0, .47, 1.945), (.46, .10, .01), 'plastic', ch=.003, col=(.85, .85, .83)); m.box((0, .66, -1.925), (.46, .10, .01), 'plastic', ch=.003, col=(.85, .85, .83)); m.box((0, .21, 0), (1.5, .06, 3.4), 'matte', col=(.01, .01, .01))
def moto(m):
    """Escuter aparcado: escudo, plataforma, sillin y cofre. Color por tint."""
    p = dict(layer='paintmetal', tint=1); n = dict(layer='plastic', col=(.03, .03, .033)); R = .235
    for z in (-.62, .64):
        with m.at(0, R, z, rz=math.pi / 2): m.lathe([(R - .09, -.055), (R, -.03), (R, .03), (R - .09, .055)] if not m.lod else [(0, -.05), (R, -.04), (R, .04), (0, .05)], m.q(14, 7), 'rubber', col=(.45, .45, .45)); [m.lathe([(R - .09, s * .02), (0, s * .035)][::s], 8, 'steel', col=(.6, .6, .62)) for s in (-1, 1)] if not m.lod else 0
    m.box((0, .33, .02), (.30, .09, .52), ch=.03, **n); g = lambda q, **k: m.grid(np.array([[(-w, y, z), (-w * .8, y + d, z + .05), (w * .8, y + d, z + .05), (w, y, z)] for w, y, z, d in q]), double=True, **k)
    g([(.17, .34, .30, 0), (.20, .55, .40, 0), (.19, .80, .44, 0), (.13, .98, .40, 0)], **p); m.box((0, .56, .47), (.13, .22, .12), 'gloss', ch=.03, col=(.75, .78, .8)) if not m.lod else 0
    m.tube([(0, .24, .66), (0, .62, .52), (0, 1.0, .38)], .035, m.q(6, 4), 'steel', col=(.3, .3, .32)); m.tube([(-.05, .40, .66), (0, .48, .70), (.05, .40, .66)], .05, 4, **p) if not m.lod else 0
    m.rod((-.33, 1.03, .33), (.33, 1.03, .33), .020, m.q(6, 3), **n); m.box((0, .99, .42), (.20, .14, .15), ch=.04, **p)
    P = [(.10, .34, -.20), (.17, .40, -.30), (.19, .56, -.45), (.17, .62, -.75), (.08, .62, -.95)]; m.grid(np.array([[(-w, .30, z), (-w * 1.05, y, z), (0, y + .06, z), (w * 1.05, y, z), (w, .30, z)] for w, y, z in P]), flip=True, **p); m.box((0, .72, -.50), (.27, .12, .66), ch=.05, **n); m.box((0, .87, -.88), (.36, .28, .32), ch=.06, **n)
    if m.lod: return
    for s in (-1, 1): m.rod((s * .24, 1.03, .33), (s * .34, 1.24, .30), .010, 4, 'steel', caps=False); m.ball((s * .36, 1.27, .29), .06, 6, 4, 'plastic', (1.2, .8, .4), col=(.03, .03, .033)); m.box((s * .27, 1.03, .33), (.13, .042, .042), ch=.012, layer='rubber')
    m.box((0, .60, -.99), (.18, .07, .05), 'gloss', ch=.015, col=(.4, .015, .012)); m.box((0, .45, -.98), (.19, .14, .01), 'plastic', ch=.002, col=(.85, .85, .82)); m.tube([(.14, .28, -.25), (.17, .26, -.62), (.17, .32, -.88)], [.035, .05, .05], 7, 'steel', col=(.35, .35, .37)); m.rod((.02, .30, -.05), (.24, .02, -.02), .014, 4, 'steel')

# ------------------------------------------------------------------ rotulos patrimoniales: marron rojizo con letra clara
def temple(m, x, y, h, z, c):
    """Pictograma: fronton y columnas."""
    pla(m, [(x - h * .5, y + h * .62), (x + h * .5, y + h * .62), (x, y + h * .95)], z, c); [pla(m, [(x + i * h * .27 - h * .06, y + h * .12), (x + i * h * .27 + h * .06, y + h * .12), (x + i * h * .27 + h * .06, y + h * .56), (x + i * h * .27 - h * .06, y + h * .56)], z, c) for i in (-1.4, -.47, .47, 1.4)]; pla(m, [(x - h * .5, y), (x + h * .5, y), (x + h * .5, y + h * .08), (x - h * .5, y + h * .08)], z, c)
def retol(t, d, fons=PATRIMONI, h=.26):
    def f(m):
        W = ample(t) * h + h * 3.7; H = h * 2.3; y = 2.0 + H / 2; z = tauler(m, W, H, y, fons, BLANC); fletxa(m, -W / 2 + h * .85, y, h * 1.25, z, BLANC, d); text(m, t, -W / 2 + h * 1.7, y - h * .45, h, z, BLANC, .15); temple(m, W / 2 - h * 1.0, y - h * .6, h * 1.25, z, BLANC)
    return f
def platja(m):
    """Entrada de la playa: banda roja y ola."""
    W, H, y = 1.9, 1.15, 1.75; z = tauler(m, W, H, y, hexc('#f2efe8'), hexc('#c4212b')); pla(m, [(-W / 2 + .05, y - .02), (W / 2 - .05, y - .02), (W / 2 - .05, y + H / 2 - .05), (-W / 2 + .05, y + H / 2 - .05)], z, hexc('#c4212b')); text(m, 'Platja', -ample('Platja') * .22 / 2, y + .27, .22, z + .003, BLANC, .15); text(m, 'del Miracle', -ample('del Miracle') * .19 / 2, y + .06, .19, z + .003, BLANC, .15)
    for j in range(2):
        u = np.linspace(-.8, .8, m.q(17, 9)); P = np.array([[(a, y - .20 - j * .15 + .04 * math.sin(a * 11) + o, z + .002) for a in u] for o in (0, .055)]); m.grid(P, 'matte', col=hexc('#1f6f9e'), ao=False)

MODELS = dict(ta_tenda=(tenda, 2), ta_carpa=(carpa, 2), ta_escuts=(escuts, 2), ta_estendard=(estendard, 2), ta_bandera=(bandera, 2), ta_amfores=(amfores, 2), ta_catapulta=(catapulta, 2), ta_ninot=(ninot, 2), ta_retall=(retall, 2), ta_estaca=(estaca, 2), ta_carro=(carro, 2), ta_brasa=(brasa, 2),
              ta_candelabre=(candelabre, 2), ta_ullera=(ullera, 2), ta_cotxe=(cotxe, 2), ta_moto=(moto, 2),
              ta_r_amf=(retol('Amfiteatre', 0), 1), ta_r_pont=(retol('Pont del Diable', 0), 1), ta_r_cat=(retol('Catedral', 90), 1), ta_r_balco=(retol('Balcó', 0), 1), ta_r_murs=(retol('Muralles', 90), 1), ta_r_platja=(platja, 1))
AO = dict(ta_r_amf=dict(rays=12), ta_r_pont=dict(rays=12), ta_r_cat=dict(rays=12), ta_r_balco=dict(rays=12), ta_r_murs=dict(rays=12), ta_cotxe=dict(ao_dist=1.0), ta_carpa=dict(ao_dist=1.6))
