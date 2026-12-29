"""Piezas sueltas de Tarraco para repartir por el mapa (ta_*): tambor, columna corintia, columna rota, fuste caido, capitel, sarcofago,
bloque con inscripcion, torso, anfora y panel informativo; y farola de globos y banco de paseo. Frente = +Z, base en y = 0, metros."""
from props_lib import *
from props_sitges_esglesia import ruido, piedra, quads, malla, relleno, tira, arco, fina, acaba, corre
TAU, HP = 2 * np.pi, math.pi / 2
HX = lambda c: A(*hexc(c))
MEDOL, MEDOLC, MARBRE, FANG = HX('#f2d6a6'), HX('#f7e4c2'), HX('#f6f0e4'), HX('#e09a6c')   # piedra dorada del Medol, su cara limpia, marmol viejo, barro
FERRO, VERMELL = HX('#1d2124'), HX('#a8232b')
quadre = lambda a, b, c, d, z: ((a, c, z), (b, c, z), (b, d, z), (a, d, z))
def vell(col, a=.16, e=.35, peu=.18):
    """Piedra vieja: manchas a dos escalas y pie sucio de tierra."""
    col = np.asarray(col, float); return lambda P: np.clip(col * (1 + a * ruido(P, e, 5) + a * .8 * ruido(P, e * 3.4, 6) - peu * np.exp(-np.maximum(0, P[:, 1]) / .22))[:, None] * np.stack([1 + 0 * P[:, 0], 1 - .03 * ruido(P, .9, 8), 1 - .09 * ruido(P, .9, 8)], -1), 0, 1)
def sup(m, P, lay, col, closeu=False, N=None, flip=False):
    """Superficie (filas de abajo arriba, columnas antihorarias) con color por posicion."""
    P = np.asarray(P, float); W = P.reshape(-1, 3) @ m.R.T + m.t; m.grid(P, lay, closeu=closeu, N=N, flip=flip, col=(col(W) if callable(col) else np.broadcast_to(col, W.shape)).reshape(P.shape))
def torn(m, prof, k, lay, col, **o):
    """Torno con el color de la piedra variado en cada vertice."""
    n0 = len(m.parts); m.lathe(prof, k, lay, **o)
    for q in m.parts[n0:]: q[4] = col(q[1]) if callable(col) else np.broadcast_to(col, q[4].shape).copy()

ESTRIES = 20
def fust(m, y0, y1, r0, r1, col, n=4, trencat=None, tapa=True, estries=ESTRIES):
    """Fuste estriado: cuatro vertices por estria (dos aristas y el fondo). trencat(ang) = m que le faltan arriba en ese angulo."""
    k = estries if not m.lod else 8; Y = np.linspace(0, 1, m.q(n, 1) + 1)
    if m.lod: t = np.linspace(0, TAU, k + 1); q = np.full(k + 1, .965)
    else: t = np.concatenate([[(i + d) * TAU / k for d in (0, .16, .58)] for i in range(k)] + [[TAU]]); q = np.array([1, 1, .885] * k + [1])
    cim = np.zeros(len(t)) if trencat is None else np.array([trencat(a % TAU) for a in t]); P = []
    for u in Y:
        r = (r0 + (r1 - r0) * u ** 1.6) * q; h = y0 + (y1 - cim - y0) * u; e = 1 + .018 * ruido(np.stack([np.sin(t) * 3, h, np.cos(t) * 3], -1), .5, 9) - (.05 * np.maximum(0, ruido(np.stack([np.sin(t) * 2, h * 1.3, np.cos(t) * 2], -1), .4, 4) - .35)); P.append(np.stack([r * e * np.sin(t), h, r * e * np.cos(t)], -1))
    P = np.array(P); P[:, -1] = P[:, 0]; sup(m, P, 'concrete', col, closeu=True)
    if tapa:
        c = P[-1].mean(0); c[1] -= .03 if trencat else 0; Q = P[-1]; W = col(np.array([c]))[0] * 1.06 if callable(col) else col; quads(m, [(c, Q[i], Q[min(i + 3 if not m.lod else i + 1, len(Q) - 1)], Q[min(i + 3 if not m.lod else i + 1, len(Q) - 1)]) for i in range(0, len(Q) - 1, 3 if not m.lod else 1)], 'concrete', W)
def basa(m, r, col, plint=True):
    """Basa atica: plinto, dos toros y escocia. Devuelve su altura."""
    h = r * .95
    if plint: m.box((0, r * .16, 0), (r * 2.75, r * .32, r * 2.75), 'concrete', ch=.02, faces='xXYzZ', col=col(np.array([[0, .3, 0.]]))[0])
    p = [(1.36, .32), (1.42, .44), (1.34, .56), (1.18, .62), (1.14, .72), (1.24, .78), (1.22, .88), (1.02, .95)] if not m.lod else [(1.4, .32), (1.38, .55), (1.05, .95)]
    torn(m, [(a * r, b * r) for a, b in p], m.q(20, 8), 'concrete', col, sharp=1.2); return h
def capitell(m, y, r, col, fi=True):
    """Capitel corintio: campana, dos coronas de ocho hojas con la punta vuelta, volutas en las esquinas y abaco de lados concavos."""
    h = r * 2.3; k = m.q(16, 8)
    with m.at(0, y, 0):
        torn(m, [(r * 1.0, 0), (r * 1.1, r * .06), (r * 1.0, r * .12), (r * .98, r * 1.1), (r * 1.18, r * 1.75), (r * 1.4, r * 2.0)] if not m.lod else [(r, 0), (r * 1.3, r * .7), (r * 1.25, r * 1.3), (r * 1.55, r * 2.0)], k, 'concrete', col, sharp=1.)
        if not m.lod:
            for f, (n, w, al, d) in enumerate(((8, .72, 1.05, 0), (8, .66, 1.72, TAU / 16))):
                for i in range(n):
                    with m.at(ry=d + i * TAU / n):   # hoja: cinco nervios, con la punta hacia fuera y hacia abajo
                        F = [(.0, 1.03, .7), (.4, 1.10, 1.0), (.75, 1.2, .92), (.95, 1.38, .62), (.9, 1.56, .3), (.8, 1.52, .1)]
                        sup(m, [[(s * w * r * b * .5, al * r * a, r * (c - .16 * abs(s) ** 2 + (.05 if j % 2 == fi else 0))) for j, s in enumerate((-1, -.5, 0, .5, 1) if fi else (-1, 0, 1))] for a, c, b in F], 'concrete', lambda P, c=1.04 - .1 * f: np.clip(col(P) * c, 0, 1))
            for i in range(4):
                with m.at(ry=TAU / 8 + i * TAU / 4):   # voluta: cinta que sube y se enrosca
                    a = np.linspace(-.2, 4.6, 9); q = [(r * (1.0 + .0), r * 1.0), (r * 1.25, r * 1.55)] + [(r * (1.62 + (.27 - .045 * t) * math.sin(t)), r * (1.72 + (.27 - .045 * t) * math.cos(t))) for t in a]
                    P = [[(s * r * .13, yy, zz) for s in (-1, 1)] for zz, yy in q]; sup(m, P, 'concrete', col); [sup(m, [[(s * r * .13, r * 1.72, r * 1.62)] * len(a), [(s * r * .13, yy, zz) for zz, yy in q[2:]]], 'concrete', col, flip=s > 0) for s in (-1, 1)]
        C = []
        for i in range(4):   # abaco
            g = TAU / 8 + i * TAU / 4; e = .09; C += [(r * 2.05 * math.sin(g - e), r * 2.05 * math.cos(g - e)), (r * 2.05 * math.sin(g + e), r * 2.05 * math.cos(g + e))] + ([(r * 1.42 * math.sin(g + TAU / 8), r * 1.42 * math.cos(g + TAU / 8))] if not m.lod else [])
        P = [[(x * s, yy * r, z * s) for x, z in C + C[:1]] for s, yy in ((.94, 1.98), (.95, 2.1), (1, 2.14), (1, 2.3))] if not m.lod else [[(x, yy * r, z) for x, z in C + C[:1]] for yy in (1.98, 2.3)]
        quads(m, malla(P), 'concrete', col); quads(m, [((0, 2.3 * r, 0), (a[0], 2.3 * r, a[1]), (b[0], 2.3 * r, b[1]), (b[0], 2.3 * r, b[1])) for a, b in zip(C, C[1:] + C[:1])], 'concrete', col); quads(m, [((0, 1.98 * r, 0), (b[0] * .94, 1.98 * r, b[1] * .94), (a[0] * .94, 1.98 * r, a[1] * .94), (a[0] * .94, 1.98 * r, a[1] * .94)) for a, b in zip(C, C[1:] + C[:1])], 'concrete', col)
    return y + h

def tambor(m):
    """Tambor de columna de pie: 0.9 m de alto y 0.84 de diametro."""
    c = vell(MEDOL); fust(m, 0, .9, .43, .42, c, 3)
def columna(m):
    """Columna corintia entera de 5.6 m, sobre dado de asiento."""
    c = vell(MEDOLC, .14, .5); m.box((0, .1, 0), (1.3, .2, 1.3), 'concrete', ch=.03, faces='xXYzZ', col=MEDOL * .82); 
    with m.at(0, .2, 0): h = basa(m, .4, c); fust(m, h, 4.5, .4, .345, c, 5, tapa=False); capitell(m, 4.48, .345, c, False)
def columna_t(m):
    """Columna rota a 1.9 m con la rotura al bies: se tumba."""
    c = vell(MEDOL); h = basa(m, .4, c); fust(m, h, 1.95, .4, .39, c, 4, lambda a: .3 + .27 * math.sin(a + .6) + .1 * math.sin(3 * a) + .06 * math.sin(7 * a + 1))
def fust_t(m):
    """Fuste caido de 2.7 m, tumbado a lo largo de X y medio hundido."""
    c = vell(MEDOL)
    with m.at(-1.35, .33, 0, rx=.4, rz=-HP): fust(m, 0, 2.7, .4, .37, lambda P: c(P), 3, lambda a: .16 + .13 * math.sin(a) + .06 * math.sin(4 * a)); m.lod or quads(m, [((0, 0, 0), (.4 * math.sin(b), 0, .4 * math.cos(b)), (.4 * math.sin(a), 0, .4 * math.cos(a)), (.4 * math.sin(a), 0, .4 * math.cos(a))) for a, b in zip(np.linspace(0, TAU, 13)[:-1], np.linspace(0, TAU, 13)[1:])], 'concrete', MEDOLC)
def capitell_t(m):
    """Capitel caido, algo ladeado."""
    with m.at(0, -.05, 0, rx=.16, rz=.1): capitell(m, 0, .36, vell(MARBRE, .12, .3))
def sarcofag(m):
    """Sarcofago de marmol con estrigilos (2.1 x 0.8 m) y tapa a dos aguas con acroteras."""
    c = vell(MARBRE, .1, .3); W, H, D = 2.1, .78, .8; k = m.q(20, 0)
    if m.lod: m.box((0, H / 2, 0), (W, H, D), 'concrete', ch=0, faces='xXzZY', col=MARBRE * .92)
    else:
        for s in (-1, 1):   # frentes: marcos lisos, cartela central y estrigilos en S
            with m.at(ry=0 if s > 0 else math.pi):
                z = D / 2; quads(m, [quadre(-W / 2, W / 2, 0, .1, z), quadre(-W / 2, W / 2, H - .09, H, z), quadre(-W / 2, -W / 2 + .12, .1, H - .09, z), quadre(W / 2 - .12, W / 2, .1, H - .09, z), quadre(-.22, .22, .1, H - .09, z)], 'concrete', c)
                for a, b, g in ((-W / 2 + .12, -.22, 1), (.22, W / 2 - .12, -1)):
                    n = k // 2; w = (b - a) / n; Y = np.linspace(0, 1, 4)
                    P = np.array([[(a + min(max(i / 2 * w + g * .09 * math.sin((u - .5) * TAU) * (0 < i < 2 * n), 0), b - a), .1 + (H - .19) * u, z - (.0 if i % 2 == 0 else .035)) for i in range(2 * n + 1)] for u in Y]); sup(m, P, 'concrete', c)
                m.box((0, .4, z + .01), (.3, .42, .05), 'concrete', ch=.012, col=MARBRE); quads(m, [quadre(-.1, .1, .24 + j * .09, .26 + j * .09, z + .04) for j in range(4)], 'matte', MARBRE * .45)
        for s in (-1, 1): m.box((s * (W / 2 - .02), H / 2, 0), (.04, H, D - .01), 'concrete', ch=.01, col=MARBRE * .95)
    G = [(-W / 2 - .06, W / 2 + .06)]; y0, y1, y2 = H, H + .12, H + .36; z = D / 2 + .06
    for a, b in G:
        for s in (-1, 1): quads(m, [((a, y0, s * z), (b, y0, s * z), (b, y1, s * z), (a, y1, s * z)) if s > 0 else ((b, y0, -z), (a, y0, -z), (a, y1, -z), (b, y1, -z)), ((a, y1, z), (b, y1, z), (b, y2, 0), (a, y2, 0)) if s > 0 else ((b, y1, -z), (a, y1, -z), (a, y2, 0), (b, y2, 0))], 'concrete', c)
        for x, s in ((a, -1), (b, 1)): quads(m, [((x, y0, -s * z), (x, y0, s * z), (x, y1, s * z), (x, y1, -s * z))[::-1] if s > 0 else ((x, y0, -z), (x, y0, z), (x, y1, z), (x, y1, -z)), ((x, y1, s * z), (x, y1, -s * z), (x, y2, 0), (x, y2, 0))], 'concrete', c)
        if not m.lod:
            for x in (a + .1, b - .1):
                for s in (-1, 1): m.box((x, y1 + .07, s * (z - .1)), (.2, .18, .2), 'concrete', ch=.05, col=MARBRE * .97)
LLETRA = dict(A=[(0, 0, .3, 1), (.3, 1, .6, 0), (.12, .34, .48, .34)], B=[(.07, 0, .07, 1), (0, .95, .42, .95), (0, .52, .45, .52), (0, .05, .45, .05), (.47, .95, .47, .55), (.5, .5, .5, .05)], C=[(.07, .12, .07, .88), (.07, .9, .55, .95), (.07, .1, .55, .05)], E=[(.07, 0, .07, 1), (0, .05, .5, .05), (0, .95, .5, .95), (0, .5, .4, .5)], I=[(.07, 0, .07, 1)], M=[(.07, 0, .07, 1), (.07, 1, .35, .3), (.35, .3, .63, 1), (.63, 0, .63, 1)], Q=[(.07, .1, .07, .9), (.55, .1, .55, .9), (.07, .95, .55, .95), (.07, .05, .55, .05), (.35, .2, .7, -.15)], R=[(.07, 0, .07, 1), (0, .95, .42, .95), (.47, .95, .47, .5), (0, .5, .45, .5), (.25, .5, .55, 0)], S=[(.05, .08, .5, .05), (.5, .05, .5, .48), (.5, .48, .07, .55), (.07, .55, .07, .92), (.07, .95, .52, .92)], T=[(.3, 0, .3, 1), (0, .95, .6, .95)], V=[(0, 1, .28, 0), (.28, 0, .56, 1)], O=[(.07, .1, .07, .9), (.55, .1, .55, .9), (.07, .95, .55, .95), (.07, .05, .55, .05)], N=[(.07, 0, .07, 1), (.07, 1, .5, 0), (.5, 0, .5, 1)], F=[(.07, 0, .07, 1), (0, .95, .5, .95), (0, .5, .4, .5)], L=[(.07, 0, .07, 1), (0, .05, .5, .05)], J=[(.45, .1, .45, 1), (.05, .05, .45, .05)], U=[(.07, .08, .07, 1), (.5, .08, .5, 1), (.07, .05, .5, .05)], H=[(.07, 0, .07, 1), (.5, 0, .5, 1), (0, .5, .55, .5)], D=[(.07, 0, .07, 1), (0, .95, .4, .95), (0, .05, .4, .05), (.5, .15, .5, .85)], G=[(.07, .12, .07, .88), (.07, .9, .55, .95), (.07, .1, .55, .05), (.52, .05, .52, .45)], P=[(.07, 0, .07, 1), (0, .95, .45, .95), (.5, .92, .5, .5), (0, .47, .48, .47)])
AMP = dict(I=.14, M=.7, Q=.62, O=.62, A=.6, V=.56)
@fina
def rotul(m, txt, xc, y, z, h, col=FERRO, sep=.2, g=.055, lay='matte'):
    """Letras de trazo recto centradas en xc; solo en el modelo cercano."""
    if m.lod: return
    w = [.3 if c == ' ' else AMP.get(c, .56) for c in txt]; x = -(sum(w) + sep * (len(txt) - 1)) / 2; Q = []
    for c, a in zip(txt, w):
        for x0, y0, x1, y1 in LLETRA.get(c, ()): d = A(x1 - x0, y1 - y0); d /= np.linalg.norm(d); p = A(d[1], -d[0]) * g; Q.append([(xc + (x + u) * h, y + v * h, z) for u, v in ((x0 - p[0], y0 - p[1]), (x0 + p[0], y0 + p[1]), (x1 + p[0], y1 + p[1]), (x1 - p[0], y1 - p[1]))])
        x += a + sep
    Q = np.array(Q); n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])[:, 2]; Q[n < 0] = Q[n < 0][:, ::-1]; quads(m, Q, lay, col)
def bloc(m):
    """Pedestal con inscripcion (1.0 x 1.35 x 0.7 m) inventada: 'Marco busca un cerebro'."""
    c = vell(MARBRE * .97, .13, .35); W, H, D = .84, 1.05, .56
    corre(m, [(-W / 2, D / 2), (W / 2, D / 2), (W / 2, -D / 2), (-W / 2, -D / 2)], [(.09, 0), (.09, .1), (.05, .15), (0, .2), (0, H), (.05, H + .05), (.09, H + .1), (.09, H + .2), (0, H + .24)] if not m.lod else [(.08, 0), (.08, .1), (0, .2), (0, H), (.09, H + .1), (.09, H + .22)], 'concrete', c, True)
    quads(m, [((-W / 2, H + .23, D / 2), (W / 2, H + .23, D / 2), (W / 2, H + .23, -D / 2), (-W / 2, H + .23, -D / 2))], 'concrete', c); z = D / 2 + .014; f = MARBRE * .06
    for t, y, h in (('MARCVS', .83, .115), ('CEREBRVM', .63, .1), ('QVAERIT', .44, .1), ('TARRACONE', .27, .075)): rotul(m, t, 0, y, z, h, f, .24, .075)
    if m.lod: fina(quads)(m, [quadre(-.28, .28, y, y + .05, z + .02) for y in (.85, .65, .46)], 'matte', MARBRE * .25)
def tors(m):
    """Estatua togada sin cabeza ni manos (1.55 m) sobre pedestal bajo."""
    c = vell(MARBRE, .1, .28); m.box((0, .3, 0), (.86, .6, .66), 'concrete', ch=.03 if not m.lod else 0, faces='xXYzZ', col=MEDOL * .9); m.box((0, .64, 0), (.74, .08, .56), 'concrete', ch=.015 if not m.lod else 0, faces='xXYzZ', col=MARBRE * .9)
    k = m.q(24, 8); t = np.linspace(0, TAU, k + 1); F = [(0, .30, .22, 1), (.12, .285, .21, 1), (.5, .25, .19, .9), (.85, .265, .19, .7), (1.05, .285, .19, .5), (1.25, .315, .18, .3), (1.4, .27, .15, .15), (1.47, .13, .11, 0), (1.55, .1, .095, 0)]; F = F if not m.lod else [F[i] for i in (0, 2, 5, 6, 8)]; P = []
    for y, a, b, p in F:
        r = 1 + p * (.075 * np.sin(9 * t + 2.2 * y) + .045 * np.sin(17 * t - 3 * y)) * (not m.lod); g = .035 * math.sin(y * 3.2); P.append(np.stack([a * r * np.sin(t) + g, np.full(k + 1, .68 + y), b * r * np.cos(t)], -1))
    P = np.array(P); P[:, -1] = P[:, 0]; sup(m, P, 'concrete', c, closeu=True); q = P[-1]; u = q.mean(0) - A(0, .03, 0); quads(m, [(u, q[i], q[i + 1], q[i + 1]) for i in range(k)], 'concrete', MARBRE * 1.03)
    if m.lod: return
    for j in range(5):   # pliegues en banda de la toga, del hombro izquierdo a la cadera derecha
        h = .07 * j; m.tube([(.27 - .01 * j, 2.02 - h * .5, .02), (.2, 1.86 - h, .17), (0, 1.62 - h * 1.15, .225), (-.2, 1.44 - h * 1.1, .16), (-.29, 1.36 - h, 0), (-.18, 1.42 - h, -.16)], [.02, .034, .04, .036, .03, .02], 5, 'concrete', caps=False, col=MARBRE * (.98 - .03 * (j % 2)))
    m.tube([(-.3, 1.98, 0), (-.37, 1.78, .03), (-.36, 1.62, .1)], [.085, .078, .07], 7, 'concrete', col=MARBRE); m.tube([(.3, 1.98, 0), (.38, 1.74, .02), (.34, 1.56, .17), (.22, 1.55, .27)], [.085, .08, .065, .055], 7, 'concrete', col=MARBRE); m.tube([(.36, 1.56, .16), (.37, 1.2, .17), (.35, .86, .16)], [.07, .06, .045], 6, 'concrete', col=MARBRE * .95)
def amfora(m):
    """Anfora vinaria de 0.95 m en su aro de hierro."""
    c = vell(FANG, .16, .16, .1); k = m.q(14, 6); p = [(.02, .06), (.045, .1), (.06, .18), (.15, .34), (.19, .52), (.185, .64), (.12, .73), (.062, .78), (.056, .9), (.075, .93), (.078, .98), (.05, .985), (.045, .9)] if not m.lod else [(.03, .06), (.17, .38), (.185, .62), (.06, .78), (.075, .98)]
    torn(m, p, k, 'concrete', c, sharp=1.2)
    for s in (-1, 1): m.tube([(s * .055, .9, 0), (s * .13, .9, 0), (s * .15, .82, 0), (s * .14, .7, 0)] if not m.lod else [(s * .06, .9, 0), (s * .15, .82, 0), (s * .14, .7, 0)], .02, m.q(5, 3), 'concrete', caps=False, col=FANG * .9)
    for i in range(3): a = i * TAU / 3 + .3; m.rod((.2 * math.sin(a), 0, .2 * math.cos(a)), (.155 * math.sin(a), .36, .155 * math.cos(a)), .012, m.q(4, 3), 'matte', caps=False, col=FERRO)
    if not m.lod: m.torus((0, .35, 0), .165, .012, 14, 4, 'matte', col=FERRO)
def panell(m):
    """Atril informativo de acero rojo: tablero inclinado con la planta del anfiteatro y lineas de texto."""
    for s in (-1, 1): m.box((s * .42, .45, -.02), (.07, .9, .07), 'matte', ch=0, faces='xXzZ', col=FERRO)
    with m.at(0, .98, .02, rx=-.72 + HP * 0):
        m.box((0, 0, 0), (1.15, .72, .04), 'matte', ch=.008 if not m.lod else 0, col=VERMELL * .8); z = .024; quads(m, [quadre(-.54, .54, -.32, .32, z)], 'gloss', HX('#efe9da'))
        fina(quads)(m, [quadre(-.54, .54, .2, .32, z + .003)], 'gloss', VERMELL)
        if not m.lod:
            rotul(m, 'TARRACO', -.24, .225, z + .006, .065, HX('#f6efe0'), .2, .07)
            t = np.linspace(TAU, 0, 21); e = lambda a, b: np.stack([-.24 + a * np.cos(t), -.06 + b * np.sin(t)], -1); fina(quads)(m, tira(e(.24, .17), e(.17, .1), z + .004, z + .004), 'gloss', HX('#c98d4c')); fina(relleno)(m, e(.15, .085), z + .004, 'gloss', HX('#e6cf9c')); r = m.rng
            fina(quads)(m, [quadre(.09, .09 + r.uniform(.28, .4), .13 - i * .055, .15 - i * .055, z + .004) for i in range(7)], 'gloss', HX('#6b675f'))

# ---------------------------------------------------------------- mobiliario de paseo
def fanal(m):
    """Farola de paseo de fundicion negra con dos globos blancos (4.3 m)."""
    k = m.q(8, 5); v = FERRO; m.lathe([(.2, 0), (.2, .35), (.13, .42), (.12, .95), (.07, 1.05), (.05, 3.3), (.075, 3.36), (.045, 3.42), (.035, 3.75), (.05, 3.8), (0, 3.95)] if not m.lod else [(.2, 0), (.12, .9), (.05, 1.05), (.04, 3.9)], k, 'matte', sharp=.5, col=v)
    for s in (-1, 1):
        m.tube([(0, 3.42, 0), (s * .22, 3.4, 0), (s * .4, 3.5, 0), (s * .42, 3.62, 0)], .028, m.q(5, 3), 'matte', caps=False, col=v)
        m.ball((s * .42, 3.84, 0), .2, m.q(12, 6), m.q(8, 4), 'gloss', col=HX('#f4f1e8'), em=.25)
def banc(m):
    """Banco de paseo de listones blancos y patas de hierro (1.9 m)."""
    b = HX('#efece4'); n = m.q(5, 2)
    for x in (-.7, .7): m.tube([(x, 0, .22), (x, .42, .2), (x, .42, -.18), (x, .86, -.3)], .022, m.q(5, 3), 'matte', caps=False, col=FERRO); m.rod((x, .42, -.16), (x, 0, -.24), .02, m.q(5, 3), 'matte', caps=False, col=FERRO)
    for i in range(n): z = .2 - .38 * (i + .5) / n; m.box((0, .45, z), (1.9, .035, .38 / n - .02), 'matte', ch=0, col=b)
    for i in range(m.q(4, 1)): y = .56 + .3 * (i + .5) / m.q(4, 1); m.box((0, y, -.2 - (y - .42) * .27), (1.9, .3 / m.q(4, 1) - .02, .03), 'matte', ch=0, col=b)

PECES = dict(ta_tambor=tambor, ta_columna=columna, ta_columna_t=columna_t, ta_fust=fust_t, ta_capitell=capitell_t, ta_sarcofag=sarcofag, ta_bloc=bloc, ta_tors=tors, ta_amfora=amfora, ta_panell=panell, ta_fanal=fanal, ta_banc=banc)
def _acaba(f):
    def g(m): f(m); acaba(m)
    return g
PECES = {k: (_acaba(f), 2) for k, f in PECES.items()}
AO = {k: dict(ao_dist=1.2, ao_min=.25, rays=24) for k in PECES}
