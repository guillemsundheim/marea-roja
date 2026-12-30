"""Catedral de Santa Tecla (Tarragona) en un solo modelo, y su escalinata aparte.
Origen: centro de la fachada a ras de plaza. +Z = hacia quien la mira, +X = lado del mar. Medidas del informe de la ciudad, con el roseton en 11 m:
frente 39, cuerpo central 22.3, cornisa 28, munones del hastial hasta 32.6; nave y transepto 25-26.5; cimborrio 36 (linterna 44); campanario 46-47, templete 54."""
from props_lib import *
from props_sitges_esglesia import ruido, tono, piedra, quads, malla, lineas, arco, tira, relleno, corre, fina, acaba, desgast
from props_montserrat_monestir import sil, pany, pedres, plors, aigua, quadre, oest, est, sud, nord
TAU, HP = 2 * np.pi, math.pi / 2
HX = lambda c: A(*hexc(c))
BLANC, MEL, DAURAT, TORRE = HX('#f3eadb'), HX('#dcae80'), HX('#dfc6a2'), HX('#ead9b8')      # caliza de arriba, portal, naves de sillar dorado, campanario
CIMB, SOCOL, PORTA, VIDRE = HX('#ead8b4'), HX('#dccaa8'), HX('#4d2a22'), HX('#39444d')      # cimborrio, sillar bajo de la torre, puertas, vidrio
LLOSA, TEULA, OCRE, VERDT, FERRO = HX('#a8937f'), piedra((.94, .84, .74), .16, 2.6), HX('#c39a45'), HX('#66743c'), HX('#23282a')   # losas de cubierta, teja, cupula de Santa Tecla
FOSC = HX('#15171a')

_pedres = pedres
def pedres(m, *a, **k):
    if not m.lod: _pedres(m, *a, **k)

@fina
def carreu(m, x0, x1, y0, y1, col, hu=(), talla=None, h=.62, w=1.35, z=.014, junta=.0, to=.05, lay='llis'):
    """Silleria labrada: un quad liso por sillar, cada uno de su tono, sobre el muro que hace de junta. hu = huecos (x0, x1, y0, y1);
    talla(ya, yb) = tramos (a, b) que esa hilada no puede pisar. Solo de cerca."""
    if m.lod: return
    r, P, K = m.rng, [], []; n = max(1, round((y1 - y0) / h)); Y = np.linspace(y0, y1, n + 1); g = junta / 2
    for j, (a, b) in enumerate(zip(Y[:-1], Y[1:])):
        T = [(x0, x1)]
        for u, v in [(p, q) for p, q, c, d in hu if c < b - .02 and d > a + .02] + (list(talla(a, b)) if talla else []): T = [t for p, q in T for t in ((p, min(q, u)), (max(p, v), q)) if t[1] - t[0] > .12]
        for p, q in T:
            k = max(1, round((q - p) / w)); X = np.linspace(p, q, k + 1); X[1:-1] += (.25 if j % 2 else -.25) * (q - p) / k + r.uniform(-.1, .1, k - 1) * (q - p) / k
            for u, v in zip(X[:-1], X[1:]): P.append([(u + g, a + g, z), (v - g, a + g, z), (v - g, b - g, z), (u + g, b - g, z)]); K.append((1 + np.clip(r.normal(0, to), -2 * to, 1.4 * to)) * A(1, r.uniform(.985, 1.005), r.uniform(.95, 1.02)))
    if P: k = np.repeat(np.array(K), 4, 0); quads(m, P, lay, lambda P: np.clip(col(P) * k, 0, 1))
def blanca(m, x0, x1, y0, y1, col, H=3., W=1.6):
    """Pano liso de la caliza de arriba, con sus sillares por encima."""
    X, Y = (lineas(x0, x1, W, ()), lineas(y0, y1, H, ())) if not m.lod else ((x0, x1), lineas(y0, y1, 12, ())); quads(m, malla([[(x, y, 0) for x in X] for y in Y]), 'llis', col); carreu(m, x0, x1, y0, y1, col)

# ---------------------------------------------------------------- piezas goticas
def ogiva(xc, w, y0, ys, h, n):
    """Contorno de un hueco apuntado (flecha h sobre el arranque ys), de la jamba izquierda a la derecha."""
    r = (h * h + w * w) / (2 * w); t = np.linspace(0, math.asin(min(1, h / r)) if r >= w else HP, n + 1); E = [(xc - w + r - r * math.cos(a), ys + r * math.sin(a)) for a in t]; E[-1] = (xc, ys + h)
    return np.array([(xc - w, y0)] + E + [(2 * xc - x, y) for x, y in E[-2::-1]] + [(xc + w, y0)])
def carcanyol(m, H, y1, col, z=0., esc=2.):
    """Pano por encima de un arco: tiras verticales del contorno H hasta y1."""
    q = [((*a, z), (*b, z), (b[0], y1, z), (a[0], y1, z)) for a, b in zip(H[1:-1], H[2:-1]) if abs(a[0] - b[0]) > 1e-4]; sil(m, q, col, esc)
def cinta(m, P, g, z, col, lay='stucco', tanca=False, v=.0):
    """Traceria: tira plana de ancho g a lo largo de P (x, y), con canto hacia dentro si v."""
    P = np.asarray(P, float); d = np.gradient(P, axis=0)
    if tanca: d[0] = d[-1] = P[1] - P[-2]
    d = nrm(d); n = np.stack([-d[:, 1], d[:, 0]], -1) * g / 2; a, b = P + n, P - n; fina(quads)(m, [((*b[i], z), (*b[i + 1], z), (*a[i + 1], z), (*a[i], z)) for i in range(len(P) - 1)], lay, col)
    if v: fina(quads)(m, [((*a[i], z), (*a[i + 1], z), (*a[i + 1], z - v), (*a[i], z - v)) for i in range(len(P) - 1)] + [((*b[i + 1], z), (*b[i], z), (*b[i], z - v), (*b[i + 1], z - v)) for i in range(len(P) - 1)], lay, np.asarray(col) * .72)
cercle = lambda x, y, r, n, a0=0.: [(x + r * math.cos(a0 + t), y + r * math.sin(a0 + t)) for t in np.linspace(0, TAU, n + 1)]
def disc(m, x, y, r, z, lay, col, n=16): fina(relleno)(m, np.array(cercle(x, y, r, n)[::-1][:-1]), z, lay, col)
def finestral(m, xc, w, ya, ys, h, col, prof=.8, din=.62, llums=2, n=4, vid=VIDRE, ample=True):
    """Ventana apuntada: derrame en dos escalones, vidrio y traceria de dos luces con ojo. De lejos, dos siluetas."""
    if m.lod:
        if ample: fina(relleno)(m, ogiva(xc, w, ya, ys, h, 2), .04, 'stucco', np.asarray(col) * .72)
        fina(relleno)(m, ogiva(xc, w * din, ya + .2, ys, h * din, 2), .09, 'matte', vid * .7); return
    C = [ogiva(xc, w * k, ya + (1 - k) * .5, ys, h * k, n) for k in (1, (1 + din) / 2, (1 + din) / 2, din)]; Z = [0, -prof * .3, -prof * .55, -prof]
    for (a, b, za, zb, f) in ((C[0], C[1], Z[0], Z[1], .98), (C[2], C[3], Z[1], Z[3], .8)): quads(m, [((*a[i + 1], za), (*a[i], za), (*b[i], zb), (*b[i + 1], zb)) for i in range(len(a) - 1)], 'stucco', lambda P, f=f: np.clip((col(P) if callable(col) else np.asarray(col)) * f, 0, 1)); quads(m, [((a[0][0], a[0][1], za), (a[-1][0], a[-1][1], za), (b[-1][0], b[-1][1], zb), (b[0][0], b[0][1], zb))], 'stucco', np.asarray(col) * .9 if not callable(col) else DAURAT * .9)
    H = C[3]; relleno(m, H, Z[3], 'gloss', vid); k = w * din; g = max(.09, k * .13); z = Z[3] + .07; c = np.asarray(col) * .95 if not callable(col) else DAURAT * .95
    if llums > 1:
        cinta(m, [(xc, ya + (1 - din) * .5), (xc, ys)], g, z, c); [cinta(m, ogiva(xc + s * k / 2, k / 2, ys - .02, ys, k * .75, 3)[1:-1], g * .8, z, c) for s in (-1, 1)]; cinta(m, cercle(xc, ys + h * din * .56, k * .34, 8), g * .8, z, c, tanca=True)
def prisma(m, x, z, prof, k, lay, col, rot=None, esc=2., tanca=0.):
    """Cuerpo de k caras planas: prof = [(apotema, y)...] de abajo arriba. Las caras quedan de frente a +Z si rot es nulo."""
    f = 1 / math.cos(math.pi / k); a = np.arange(k + 1) * TAU / k + (math.pi / k if rot is None else rot); P = np.array([[(x + r * f * math.sin(t), y, z + r * f * math.cos(t)) for t in a] for r, y in prof])
    (sil(m, malla(P), col, esc) if lay == 'sil' else quads(m, malla(P), lay, col))
    if tanca: r, y = prof[-1]; quads(m, [((x, y + tanca, z), P[-1][i], P[-1][i + 1], P[-1][i + 1]) for i in range(k)], 'stucco' if lay == 'sil' else lay, col)
def agulla(m, x, y, z, b, h, col, fust=.0, ganxos=5, bola=True):
    """Pinaculo: fuste cuadrado con gablete y piramide de ganchos en las aristas."""
    if fust and m.lod: prisma(m, x, z, [(b, y), (b, y + fust), (0, y + fust + h)], 4, 'stucco', col); return
    if fust: prisma(m, x, z, [(b, y), (b, y + fust), (b * 1.22, y + fust)], 4, 'stucco', col)
    y += fust; g = m.q(ganxos, 0); P = [(b * 1.0, y)] + ([(b * .07, y + h * .93), (b * .24, y + h * .965), (b * .2, y + h * 1.0), (0, y + h * 1.05)] if bola and g else [(0, y + h)]); prisma(m, x, z, P, 4, 'stucco', col); Q = []; e, k = b * .17, h * .042
    for i in range(g):
        t = (i + .6) / (g + .5); r = b * (1 - t)
        for u, v in ((1, 1), (1, -1), (-1, -1), (-1, 1)): p, q = ((x + u * (r - e), y + h * t - k, z + v * r), (x + u * r, y + h * t - k, z + v * (r - e)))[::u * v]; T = (x + u * (r + e * 1.3), y + h * t + k * .7, z + v * (r + e * 1.3)); B = (x + u * (r - e * .6), y + h * t + k * 1.1, z + v * (r - e * .6)); Q += [(p, T, B, B), (T, q, B, B), (q, T, p, p)]
    Q and quads(m, Q, 'stucco', np.asarray(col) * .95)
@fina
def dents(m, x0, x1, y, pas, col, w=.4, h=.55, v=.32, banda=.35, z=0.):
    """Cornisa con arquillos: listel volado y ristra de mensulas con su sombra."""
    m.box(((x0 + x1) / 2, y + banda / 2, z + v / 2 + .05), (x1 - x0, banda, v + .1), 'stucco', ch=0, faces='xXyYZ', col=col)
    if m.lod: quads(m, [quadre(x0, x1, y - h, y, z + .03)], 'matte', np.asarray(col) * .55); return
    n = max(1, round((x1 - x0) / pas)); quads(m, [quadre(x0, x1, y - h * .55, y, z + .02)], 'matte', np.asarray(col) * .5)
    for i in range(n): c = x0 + (x1 - x0) * (i + .5) / n; quads(m, malla([[(c + a * w / 2 * e, y - k, z + d * e) for a, d in ((-1, 0), (-1, v), (1, v), (1, 0))] for k, e in ((h, .5), (0, 1))]), 'stucco', np.asarray(col) * m.rng.uniform(.88, 1.02))
def cos_(m, x0, x1, y0, y1, z0, z1, lay, col, cares='xXyYzZ', **k): m.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), lay, ch=0, faces=cares, col=col, **k)
def sant(m, x, y, z, h, col, fi=False):
    """Figura de pie con manto: medio torno de cuatro lados (el doble y con brazo si es fi); de lejos, una tira clara."""
    if m.lod: m.raw('U', [(x + a * h, y + b * h, z + c * h) for a, b, c in ((-.15, 0, .02), (0, 0, .12), (.15, 0, .02), (.12, .84, .02), (0, 1, .08), (-.12, .84, .02))], [(-1, 0, 1), (0, 0, 1), (1, 0, 1), (1, 0, 1), (0, .3, 1), (-1, 0, 1)], [(0, 0)] * 6, [[0, 1, 4], [0, 4, 5], [1, 2, 3], [1, 3, 4]], 'stucco', col=col, ao=False); return
    t = np.linspace(-1.9, 1.9, 9 if fi else 5); f = m.rng.uniform(0, 6.28); g = 1 + .16 * np.cos(t * 3.6 + f); R = [(0, .15, .12), (.34, .128, .115), (.6, .146, .145), (.765, .142, .09), (.82, .10, .07), (.845, .05, .05), (.885, .068, .075), (.945, .066, .07), (1., .02, .03)]
    m.grid([[(x + math.sin(s) * a * h * (g[j] if b < .7 else 1), y + b * h, z + math.cos(s) * c * h * (g[j] if b < .7 else 1)) for j, s in enumerate(t)] for b, a, c in R], 'stucco', col=np.clip(col * (m.rng.uniform(.88, 1.04, (len(R), len(t))) * np.where(np.array(R)[:, :1] < .8, np.where(np.arange(len(t)) % 2, .55, 1.12)[None], .92))[..., None], 0, 1))
    if fi: m.tube([(x + .15 * h, y + .75 * h, z), (x + .17 * h, y + .58 * h, z + .09 * h), (x + .02 * h, y + .64 * h, z + .15 * h)], np.array([.055, .05, .035]) * h, 5, 'stucco', caps=False, col=col * .94); m.tube([(x - .15 * h, y + .75 * h, z), (x - .18 * h, y + .56 * h, z + .02 * h), (x - .15 * h, y + .42 * h, z + .1 * h)], np.array([.055, .05, .035]) * h, 5, 'stucco', caps=False, col=col * .9); m.ball((x, y + .925 * h, z + .02 * h), .075 * h, 8, 6, 'stucco', col=col)

# ---------------------------------------------------------------- fachada
YR, RR = 20.4, 5.5            # roseton
ZP, ZD, WP, WD, YS = 2.4, -1.7, 7.2, 2.85, 7.3   # plano del portal, de las puertas, semiancho de fuera y de dentro, arranque de los arcos
def roseta(m):
    """Roseton: siete molduras hundidas, vidrio y traceria de doce radios con dos coronas de circulos."""
    L = m.lod; n = m.q(32, 18); c = MEL * .35 + BLANC * .65; R = [(5.5, 0), (5.46, .2), (5.12, .22), (4.98, .0), (4.74, .06), (4.55, -.24), (4.32, -.2), (4.06, -.62)] if not L else [(5.5, 0), (5.4, .2), (4.9, .05), (4.1, .02)]
    for i, (a, b) in enumerate(zip(R[:-1], R[1:])):
        p, q = cercle(0, YR, a[0], n), cercle(0, YR, b[0], n); quads(m, [((*p[j], a[1]), (*p[j + 1], a[1]), (*q[j + 1], b[1]), (*q[j], b[1])) for j in range(n)], 'stucco', piedra(c * (1.02 if i % 2 == 0 else .74), .12, .6))
    z = -.6 if not L else .05; relleno(m, np.array(cercle(0, YR, 4.1, m.q(24, 16))[::-1][:-1]), z, 'gloss' if not L else 'matte', HX('#5d6a70') * (1 if not L else .8)); z += .16 if not L else .04; g = HX('#f0e2c6'); v = 0
    P = lambda r, a: (r * math.sin(a), YR + r * math.cos(a)); cinta(m, cercle(0, YR, .82, m.q(16, 8)), .22 if not L else .3, z, g, tanca=True, v=v)
    for i in range(12):
        a = i * TAU / 12; cinta(m, [P(.85, a), P(2.05, a)], .15 if not L else .2, z, g, v=v)
        if L: cinta(m, [P(2.0, a), P(2.75, a + TAU / 24), P(2.0, a + TAU / 12)], .2, z, g); cinta(m, [P(2.75, a + TAU / 24), P(4.05, a + TAU / 24)], .2, z, g); cinta(m, [P(2.8, a + TAU / 24), P(3.75, a + TAU / 12), P(2.8, a + TAU / 8)], .18, z, g); continue
        b = a + TAU / 24; cinta(m, [P(2.0, a), P(2.35, a + .05), P(2.72, b), P(2.35, a + TAU / 12 - .05), P(2.0, a + TAU / 12)], .13, z, g, v=v)   # petalo de dentro
        cinta(m, cercle(*P(2.12, b), .36, 6), .09, z, g, tanca=True); cinta(m, [P(2.72, b), P(4.08, b)], .13, z, g, v=v)
        cinta(m, [P(2.72, b), P(3.2, b + .06), P(3.72, b + TAU / 24), P(3.2, b + TAU / 12 - .06), P(2.72, b + TAU / 12)], .13, z, g, v=v); cinta(m, cercle(*P(3.0, a), .42, 7), .1, z, g, tanca=True); [cinta(m, cercle(*P(3.68, a + s * .135), .3, 5), .09, z, g, tanca=True) for s in (-1, 1)]
CIM = lambda x: 28.2 - max(0., abs(x) - 5.4) * 1.15
def alt(m):
    """Pano blanco de arriba, con el hueco del roseton, los munones del hastial y los contrafuertes."""
    L = m.lod; col = tono(BLANC, .04, 28.4, .16, 2.2, .04, 12); n = m.q(32, 18); X = 7.15
    def vora(a):
        c, s = math.cos(a), math.sin(a); r = 40.
        for k in np.linspace(5.6, 13, 75):
            if abs(k * c) > X or YR + k * s > CIM(k * c) or YR + k * s < 13.9: r = k; break     # por debajo asomaria dentro de las arquivoltas
        return r
    A0 = np.linspace(0, TAU, n + 1); I = np.array([(5.45 * math.cos(a), YR + 5.45 * math.sin(a)) for a in A0]); O = np.array([(min(X, max(-X, vora(a) * math.cos(a))), YR + vora(a) * math.sin(a)) for a in A0]); sil(m, [((*I[i], 0), (*O[i], 0), (*O[i + 1], 0), (*I[i + 1], 0)) for i in range(n)], col, 2.2, 'llis')
    for s in (-1, 1): quads(m, [((s * a, CIM(a), 0), (s * b, CIM(b), 0), (s * b, CIM(b), -1.3), (s * a, CIM(a), -1.3))[::s] for a, b in ((0, 5.4), (5.4, X))], 'stucco', BLANC * .9)
    # trasdos: desde el camino de arriba se ve por detras lo que sobresale de las cubiertas
    T = [(-11.2, -10.05, 12, 26.4, 26.4), (-10.05, -X, 12, 28, 28), (-X, -5.4, 24, CIM(X), 28.2), (-5.4, 5.4, 24, 28.2, 28.2), (5.4, X, 24, 28.2, CIM(X)), (X, 10.05, 12, 28, 28), (10.05, 11.2, 12, 26.4, 26.4)]; sil(m, [((b, y, -1.3), (a, y, -1.3), (a, p, -1.3), (b, q, -1.3)) for a, b, y, p, q in T], col, 2.2, 'llis')
    sil(m, [((s * X, 24, 0), (s * X, 24, -1.3), (s * X, 28, -1.3), (s * X, 28, 0))[::s] for s in (-1, 1)] + [((s * 10.05, 26, .9), (s * 10.05, 26, -1.3), (s * 10.05, 28, -1.3), (s * 10.05, 28, .9))[::-s] for s in (-1, 1)], col, 2.2, 'llis')
    fina(M.box)(m, (0, 28.0, .12), (11.4, .32, .3), 'stucco', ch=0, faces='xXyYZ', col=BLANC * .92)
    def rodo(a, b): d = min(abs(a - YR), abs(b - YR)) if (a - YR) * (b - YR) > 0 else 0.; c = math.sqrt(max(0, 5.42 ** 2 - d * d)); return [(-c, c)] if c else []
    carreu(m, -X, X, 14.4, 26.16, col, talla=rodo); carreu(m, -5.4, 5.4, 26.16, 27.8, col, h=.55, talla=rodo)
    for s in (-1, 1):
        fina(quads)(m, [quadre(s * 6.4 - .45, s * 6.4 + .45, 15.4, 16.7, .02)], 'matte', FOSC)
        # munon: borde de fuera en rampa con ganchos y ventana de dos luces
        q = [(1.2, 28.2), (5.5, 28.2), (3.35, 32.6), (1.2, 32.7)]; F = [(s * x, y) for x, y in q][::s]; zf, zb = .02, -1.15
        w0, w1, a, b = 2.05, 3.05, 29.0, 31.0   # hueco
        if L: sil(m, [tuple((*p, zf) for p in F), tuple((*p, zb) for p in F[::-1])], col, 2.2, 'llis'); fina(quads)(m, [quadre(*sorted((s * w0, s * w1)), a, b, z) for z in (zf + .04,)], 'matte', HX('#7f95ab')); fina(quads)(m, [quadre(*sorted((s * w0, s * w1)), a, b, zb - .04)[::-1]], 'matte', HX('#7f95ab'))
        else:
            tros = [[(1.2, 28.2), (w0, 28.2), (w0, 32.67), (1.2, 32.7)], [(w0, 28.2), (w1, 28.2), (w1, a), (w0, a)], [(w0, b), (w1, b), (w1, 32.61), (w0, 32.67)], [(w1, 28.2), (5.5, 28.2), (3.35, 32.6), (w1, 32.61)]]
            for t in tros: f = [(s * x, y) for x, y in t][::s]; sil(m, [tuple((*p, zf) for p in f), tuple((*p, zb) for p in f[::-1])], col, 2.2, 'llis')
            H = [(w0, a), (w1, a), (w1, b), (w0, b)]; quads(m, [((s * H[i][0], H[i][1], zf), (s * H[(i + 1) % 4][0], H[(i + 1) % 4][1], zf), (s * H[(i + 1) % 4][0], H[(i + 1) % 4][1], zb), (s * H[i][0], H[i][1], zb))[::s] for i in range(4)], 'stucco', BLANC * .85)
            for z in (-.5,): cinta(m, [(s * 2.55, a), (s * 2.55, 30.2)], .12, z, BLANC); cinta(m, [(s * 2.55, a), (s * 2.55, 30.2)][::-1], .12, z - .02, BLANC); cos_(m, *sorted((s * w0, s * w1)), 30.35, b, z - .08, z + .02, 'stucco', BLANC * .95, 'yzZ')
        quads(m, [((s * 1.2, 28.2, zf), (s * 1.2, 32.7, zf), (s * 1.2, 32.7, zb), (s * 1.2, 28.2, zb))[::-s], ((s * 1.2, 32.7, zf), (s * 3.35, 32.6, zf), (s * 3.35, 32.6, zb), (s * 1.2, 32.7, zb))[::s], ((s * 3.35, 32.6, zf), (s * 5.5, 28.2, zf), (s * 5.5, 28.2, zb), (s * 3.35, 32.6, zb))[::s]], 'stucco', BLANC * .93)
        for i in range(m.q(9, 0)): t = (i + .5) / 9; x, y = s * (3.35 + 3.7 * t), 32.6 - 6.3 * t * (2.15 / 3.7 / .488 * .7 + .0) ; y = 32.6 - (abs(x) - 3.35) * 4.4 / 2.15 if abs(x) < 5.5 else CIM(abs(x)); m.box((x, y + .1, -.1), (.32, .34, .34), 'stucco', ch=0, faces='xXYzZ', col=BLANC * .95)
        # contrafuerte: cuerpo de frente y ala retranqueada, con su corona de gabletes
        for a, b, z, t in ((7.1, 10.05, 2.2, 28.0), (10.05, 11.2, .9, 26.4)):
            c = lambda P: col(P); x0, x1 = sorted((s * a, s * b)); Y = [0, t]
            with m.at(0, 0, z): blanca(m, x0, x1, 8 if a < 8 else 0, t, col)
            with (est(m, x1) if s > 0 else oest(m, x0)): blanca(m, *sorted((-s * z, -s * (-1.3))), 0, t, col, W=1.8)
            with (oest(m, x0) if s > 0 else est(m, x1)): blanca(m, *sorted((s * z, 0)), 12 if a < 8 else t - 1, t, col, W=2.2)
            cos_(m, x0 - .3, x1 + .3, t - .1, t + .35, -1.2, z + .35, 'stucco', BLANC * .93)
            if L: fina(quads)(m, [quadre(x0 - .1, x1 + .1, t - 1.5, t - .1, z + .1)], 'matte', BLANC * .62)
            else:
                k = 3 if a < 8 else 1; w = (x1 - x0 + .3) / k
                for i in range(k): u = x0 - .15 + (i + .5) * w; quads(m, [((u - w / 2, t - 1.0, z + .3), (u + w / 2, t - 1.0, z + .3), (u, t - .1, z + .34), (u, t - .1, z + .34)), ((u - w / 2, t - .1, z + .3), (u - w / 2, t - 1.0, z + .3), (u, t - .1, z + .3), (u, t - .1, z + .3))], 'stucco', BLANC); quads(m, [quadre(u - w * .32, u + w * .32, t - 1.6, t - .5, z + .02)], 'matte', BLANC * .4); cos_(m, u + w / 2 - .14, u + w / 2 + .14, t - 1.9, t - .9, z - .1, z + .34, 'stucco', BLANC * .9, 'xXyZ'); (i == 0) and cos_(m, u - w / 2 - .14, u - w / 2 + .14, t - 1.9, t - .9, z - .1, z + .34, 'stucco', BLANC * .9, 'xXyZ')
        x = s * 8.55
        if s < 0: prisma(m, x, .6, [(1.45, 28.3), (1.4, 28.9), (1.05, 31.0)], 4, 'stucco', BLANC * .97, tanca=.05); [m.box((x + a * (1.3 - .1 * i), 29.0 + i * .5, .6 + b * (1.3 - .1 * i)), (.22, .3, .22), 'stucco', ch=0, col=BLANC * .92) for i in range(m.q(4, 0)) for a in (-1, 1) for b in (-1, 1)]
        else: quads(m, [((x - 1.6, 28.35, 2.5), (x + 1.6, 28.35, 2.5), (x + 1.5, 29.1, .2), (x - 1.5, 29.1, .2)), ((x + 1.6, 28.35, 2.5), (x + 1.6, 28.35, -1.2), (x + 1.5, 29.1, -1.2), (x + 1.5, 29.1, .2)), ((x + 1.5, 29.1, .2), (x + 1.5, 29.1, -1.2), (x - 1.5, 29.1, -1.2), (x - 1.5, 29.1, .2))], 'stucco', BLANC * .95)
        L or cos_(m, *sorted((s * 11.2, s * 12.3)), 25.5, 25.85, .1, .45, 'stucco', BLANC * .8)   # gargola
def bancada(m, L_, n, z0=0., tapes=''):
    """Tramo de jamba de L_ m por x: zocalo con arqueria ciega, apostoles sobre la repisa y doseletes. z0 = plano del fondo."""
    P1, Y2 = MEL * .55 + BLANC * .45, 7.3; c = piedra(MEL, .14, .8); zs = z0 + .55
    sil(m, [quadre(0, L_, 0, .35, zs + .14), quadre(0, L_, .35, 3.0, zs)], piedra(P1, .12, .9), 2); quads(m, [((0, .35, zs + .14), (L_, .35, zs + .14), (L_, .35, zs), (0, .35, zs)), ((0, 3.0, zs + .16), (L_, 3.0, zs + .16), (L_, 3.22, zs + .1), (0, 3.22, zs + .1)), ((0, 3.22, zs + .1), (L_, 3.22, zs + .1), (L_, 3.22, z0), (0, 3.22, z0)), ((0, 3.0, zs), (L_, 3.0, zs), (L_, 3.0, zs + .16), (0, 3.0, zs + .16))[::-1]], 'stucco', BLANC * .93)
    quads(m, [quadre(0, L_, 3.2, 6.4, z0)], 'stucco', MEL * .5); quads(m, [((x, a, z0 - .3), (x, a, z), (x, b, z), (x, b, z0 - .3))[::-1 if x else 1] for x in (0, L_) for a, b, z in ((0, .35, zs + .14), (.35, 3.0, zs), (3.0, 3.22, zs + .12), (6.3, Y2 + .1, z0 + .55))], 'stucco', P1 * .9)     # costados: sin ellos se ve el cielo por la junta de dos tramos
    k = max(1, round(L_ / m.q(.62, 1.4)))
    for i in range(k):
        x = (i + .5) * L_ / k; w = L_ / k * .33
        if not m.lod: fina(relleno)(m, ogiva(x, w, .55, 2.35, .42, 1), zs + .015, 'matte', P1 * .52); fina(quads)(m, [quadre(x - .02, x + .02, .55, 2.5, zs + .02)], 'matte', P1 * .9)
        else: fina(quads)(m, [quadre(x - w, x + w, .55, 2.6, zs + .02)], 'matte', P1 * .6)
    for i in range(n): sant(m, (i + .5) * L_ / n, 3.22, z0 + .3, m.rng.uniform(2.45, 2.75), (MEL * .45 + BLANC * .5) * m.rng.uniform(.88, 1.04))
    # doseletes: ristra de gabletes
    k = max(2, round(1.5 * n)); w = L_ / k; zc = z0 + .62
    if m.lod: quads(m, [quadre(0, L_, 6.25, Y2, zc)], 'stucco', MEL * .72); quads(m, [((0, Y2, zc), (L_, Y2, zc), (L_, Y2 + .35, z0), (0, Y2 + .35, z0))], 'stucco', BLANC * .9); return
    quads(m, [((0, Y2 - .05, zc + .08), (L_, Y2 - .05, zc + .08), (L_, Y2 + .35, z0), (0, Y2 + .35, z0)), ((0, 6.3, z0), (0, 6.3, zc - .1), (L_, 6.3, zc - .1), (L_, 6.3, z0))[::-1], quadre(0, L_, 6.3, Y2, zc - .1)], 'stucco', MEL * .62)
    for i in range(k): u = (i + .5) * w; q = MEL * m.rng.uniform(.82, 1.05); quads(m, [((u - w / 2, 6.3, zc - .1), (u, 6.12, zc + .16), (u, 7.05, zc + .2), (u - w / 2, 6.75, zc - .1)), ((u, 6.12, zc + .16), (u + w / 2, 6.3, zc - .1), (u + w / 2, 6.75, zc - .1), (u, 7.05, zc + .2)), ((u - w / 2, 6.75, zc - .08), (u, 6.95, zc + .16), (u, 7.42, zc + .05), (u, 7.42, zc + .05)), ((u, 6.95, zc + .16), (u + w / 2, 6.75, zc - .08), (u, 7.42, zc + .05), (u, 7.42, zc + .05))], 'stucco', q)
def portal(m):
    L = m.lod; n = m.q(8, 5); J = m.q(8, 4); c = piedra(MEL, .13, 1.1)
    # arquivoltas: cada orden, un baqueton claro y una canal oscura
    W, H, Z = np.linspace(WP, WD, J + 1), np.linspace(9.2, 4.15, J + 1), np.linspace(ZP, ZD, J + 1); K = []
    for j in range(J):
        dw, dz = W[j] - W[j + 1], Z[j] - Z[j + 1]; f = ((0, 0., 1.), (.3, .10, 1.02), (.55, -.5, .55)) if not L else ((0, 0., 1.0), (.5, -.1, .62))
        for a, b, t in f: K.append((W[j] - dw * a, H[j] - (H[j] - H[j + 1]) * a, Z[j] + dz * b, t))
    K.append((W[J], H[J], Z[J], 1.)); C = [ogiva(0, w, YS - .1, YS, h, n)[1:-1] for w, h, _, _ in K]
    for (a, b, p, q) in zip(C[:-1], C[1:], K[:-1], K[1:]): quads(m, [((*a[i], p[2]), (*b[i], q[2]), (*b[i + 1], q[2]), (*a[i + 1], p[2])) for i in range(len(a) - 1)], 'stucco', piedra(MEL * p[3], .1, .9))
    # frente con gablete
    G = lambda x: 17.6 - abs(x) * 3.7 / 7.9; o = ogiva(0, WP, YS, YS, 9.2, n)[1:-1]; quads(m, [((*p, ZP), (*q, ZP), (q[0], G(q[0]), ZP), (p[0], G(p[0]), ZP)) for p, q in zip(o[:-1], o[1:])], 'stucco', piedra(MEL * .55 + BLANC * .45, .12, 1.2))
    for s in (-1, 1):
        a, b = sorted((s * WP, s * 7.95)); quads(m, [((a, YS, ZP), (b, YS, ZP), (b, G(b), ZP), (a, G(a), ZP))], 'stucco', MEL * .55 + BLANC * .45)
        q = [((s * 8.0, G(8.0) - .3, ZP + .3), (0, 17.6 - .3, ZP + .3), (0, 17.95, ZP + .3), (s * 8.0, G(8.0) + .15, ZP + .3)), ((s * 8.0, G(8.0) + .15, ZP + .3), (0, 17.95, ZP + .3), (0, 17.95, 0), (s * 8.0, G(8.0) + .15, 0)), ((s * 8.0, G(8.0) - .3, ZP), (0, 17.3, ZP), (0, 17.3, ZP + .3), (s * 8.0, G(8.0) - .3, ZP + .3))]; quads(m, [t[::s * -1] for t in q], 'stucco', BLANC * .92)
    cos_(m, -.16, .16, 17.9, 20.3, ZP - .02, ZP + .26, 'stucco', BLANC, 'xXYzZ'); cos_(m, -.62, .62, 19.25, 19.55, ZP, ZP + .24, 'stucco', BLANC, 'xXyYzZ'); L or cos_(m, -.34, .34, 17.9, 18.25, ZP - .1, ZP + .34, 'stucco', BLANC, 'xXYzZ')
    # timpano
    r = ogiva(0, WD, YS, YS, 4.15, n)[1:-1]; relleno(m, r, ZD - .02, 'gloss' if not L else 'matte', HX('#4a5963')); g = MEL * 1.05
    if not L:
        cinta(m, cercle(0, 8.95, .5, 10), .13, ZD + .06, g, tanca=True); [cinta(m, cercle(1.12 * math.cos(a), 8.95 + 1.12 * math.sin(a), .5, 9), .12, ZD + .06, g, tanca=True) for a in np.arange(7) * TAU / 8 - HP + TAU / 8 * 1.0]
        for s in (-1, 1): cinta(m, cercle(s * 2.0, 7.95, .42, 8), .1, ZD + .06, g, tanca=True)
        cinta(m, r, .22, ZD + .07, g)
        for x, h in ((0, 1.7), (-.75, 1.15), (.75, 1.15), (-1.4, .9), (1.4, .9)): sant(m, x, YS, ZD + .16, h, MEL)
    else: cinta(m, cercle(0, 8.95, 1.1, 8), .22, ZD + .04, g, tanca=True)
    cos_(m, -WD - .05, WD + .05, 6.0, YS, ZD - .1, ZD + .24, 'stucco', MEL * .95, 'yYZ'); L or [fina(M.box)(m, (x, 6.65, ZD + .25), (.34, .6, .12), 'stucco', ch=.05, col=MEL * m.rng.uniform(.7, 1)) for x in np.linspace(-2.5, 2.5, 9)]
    # puertas y parteluz
    for s in (-1, 1):
        a, b = sorted((s * .3, s * WD)); quads(m, [quadre(a, b, 0, 6.0, ZD - .25)], 'matte', PORTA); L or [fina(quads)(m, [quadre(a, b, y, y + .05, ZD - .23)], 'matte', PORTA * .55) for y in np.arange(.5, 6, .55)]
        L or (fina(quads)(m, [quadre(a + .5, b - .5, 0, .05 + 2.6, ZD - .22)], 'matte', PORTA * .8), cinta(m, cercle((a + b) / 2, 3.1, .16, 7), .06, ZD - .2, FERRO, 'matte', tanca=True))
    cos_(m, -.3, .3, 0, 6.0, ZD - .25, ZD + .25, 'stucco', MEL, 'xXZ'); sant(m, 0, 3.0, ZD + .35, 2.5, BLANC * .92)
    # jambas: la abocinada y el frente de los pilares
    l = math.hypot(WP - WD, ZP - ZD); g = math.atan2(ZP - ZD, WP - WD)
    with m.at(WD, 0, ZD, ry=-g): bancada(m, l, 5)
    with m.at(-WP, 0, ZP, ry=g): bancada(m, l, 5)
    for s in (-1, 1):
        x0 = s * 7.35 if s > 0 else -11.35; quads(m, [((s * 7.1, 0, ZP), (s * 7.4, 0, ZP), (s * 7.4, 8.2, ZP), (s * 7.1, 8.2, ZP))[::s], ((s * 7.35, 0, ZP - .2), (s * 7.35, 0, ZP + .45), (s * 7.35, 8.2, ZP + .45), (s * 7.35, 8.2, ZP - .2))[::s]], 'stucco', MEL * .5 + BLANC * .35)
        with m.at(x0, 0, ZP + .45): bancada(m, 4.0, 3)
        with (m.at(11.35, 0, ZP + .45, ry=HP) if s > 0 else m.at(-11.35, 0, 0, ry=-HP)): bancada(m, ZP + .45, 2, -.3)
        x = s * 9.45; y = 7.6; z = ZP - .1; w = 1.2   # pilar con traceria ciega y piramide de ganchos
        quads(m, malla([[(x + a * k, yy, z + d * q) for a, d in ((-1, -.2), (-1, 1), (1, 1), (1, -.2))] for yy, k, q in ((7.3, 1.75, .95), (8.1, w, .55), (12.2, w, .55))]), 'stucco', piedra(MEL * .5 + BLANC * .5, .1, .8)); cos_(m, x - w - .2, x + w + .2, 12.2, 12.5, 0, z + .8, 'stucco', BLANC * .9)
        for a in (-.55, .55): fina(relleno)(m, ogiva(x + a, .4, 8.4, 10.6, .55, m.q(3, 1)), z + .57, 'matte', MEL * .5)
        L or cinta(m, cercle(x, 11.55, .36, 8), .1, z + .59, MEL * .95, tanca=True)
        agulla(m, x, 12.5, z - .45, 1.08, 7.0, BLANC * .97, ganxos=7)
def laterals(m):
    """Frentes de las naves laterales: sillar dorado, puerta de medio punto y roseton pequeno."""
    L = m.lod; col = tono(DAURAT, .08, 15.4, .2, 1.6, .16)
    for s in (-1, 1):
        x0, x1 = sorted((s * 11.2, s * 19.6)); xc = s * 15.5; z = -.3
        with m.at(0, 0, z):
            pany(m, x0, x1, 0, 15.4, col, [(xc - 1.3, xc + 1.3, 0, 4.3)], H=3, W=3, lod=8); pedres(m, x0, x1, .4, 15, 24, col, [(xc - 2, xc + 2, 0, 5), (xc - 2, xc + 2, 8.3, 12.6)])
            h, _ = arco(xc, 1.3, 0, 3.0, m.q(10, 4)); 
            if not L: carcanyol(m, h, 4.3, col)
            H, _ = arco(xc, 2.0, 0, 3.0, m.q(10, 4)); fina(quads)(m, tira(h, H, .08, .08), 'stucco', piedra(DAURAT * .9, .14, .5)); L or quads(m, [((*h[i + 1], .08), (*h[i], .08), (*h[i], -.7), (*h[i + 1], -.7)) for i in range(len(h) - 1)], 'stucco', DAURAT * .7); relleno(m, h, -.7 if not L else .02, 'matte', HX('#33433a'))
            for i, (a, b, za, zb) in enumerate(((1.95, 1.7, 0, .16), (1.7, 1.45, .16, -.05), (1.45, 1.15, -.05, -.25)) if not L else ((1.95, 1.15, .06, .06),)):
                k = m.q(16, 9); p, q = cercle(xc, 10.4, a, k), cercle(xc, 10.4, b, k); fina(quads)(m, [((*p[j], za), (*p[j + 1], za), (*q[j + 1], zb), (*q[j], zb)) for j in range(k)], 'stucco', DAURAT * (.95, .75, .62)[i])
            disc(m, xc, 10.4, 1.2, .03, 'gloss' if not L else 'matte', VIDRE, m.q(12, 8)); L or [cinta(m, [(xc + .3 * math.cos(a), 10.4 + .3 * math.sin(a)), (xc + 1.18 * math.cos(a), 10.4 + 1.18 * math.sin(a))], .1, .06, DAURAT) for a in np.arange(6) * TAU / 6]
        cos_(m, x0 - .1, x1 + .1, 15.3, 15.7, -1.2, z + .25, 'stucco', DAURAT * .9)
        sil(m, [((x1, 11.5, -1.2), (x0, 11.5, -1.2), (x0, 15.4, -1.2), (x1, 15.4, -1.2)), ((s * 19.6, 0, z), (s * 19.6, 0, -1.2), (s * 19.6, 15.4, -1.2), (s * 19.6, 15.4, z))[::s], ((s * 19.6, 0, -1.2), (s * 16.4, 0, -1.2), (s * 16.4, 11.5, -1.2), (s * 19.6, 11.5, -1.2))[::s]], col, 2.2)     # trasdos y canto de lo que asoma del tejado

# ---------------------------------------------------------------- naves, transepto, cimborrio y abside
XN, ZT0, ZT1, XT, YN = 8.4, -53.5, -70.5, 28.2, 24.8      # muro de la nave, transepto (de delante atras) y su semilargo, alto de los muros
def naus(m):
    L = m.lod; col = tono(DAURAT, .08, YN, .24, 2.2, .1, 9)
    Z = [-7.5, -19.5, -31.5, -43.5]   # tramos: ventana apuntada entre contrafuertes
    for s, f in ((1, est), (-1, oest)):
        with f(m, s * XN):
            X = [-s * z for z in Z]; a, b = sorted((s * 1.2, -s * ZT0)); hu = [(x - 2.0, x + 2.0, 14.6, 23.0) for x in X]
            pany(m, a, b, 12.6, YN, col, [] if L else hu, H=3.6, W=4.4, lod=9); pedres(m, a, b, 14, YN, 60, col, hu); plors(m, [(m.rng.uniform(a, b), YN - .5, m.rng.uniform(2, 6), .4, .3) for _ in range(m.q(9, 0))], col, hu=hu)
            for x in X:
                if not L: carcanyol(m, ogiva(x, 2.0, 14.6, 20.0, 3.0, 4), 23.0, col)
                finestral(m, x, 2.0, 14.6, 20.0, 3.0, DAURAT, 1.1, .5)
            dents(m, a, b, YN, 1.7, DAURAT * .97, .62, .7)
            for z in (-13.5, -25.5, -37.5, -49.5): x = -s * z; cos_(m, x - .85, x + .85, 12, YN - .4, 0, 1.15, 'stucco', piedra(DAURAT * .97, .12, 1.)(np.array([[x, 18., 0]]))[0], 'xXZY')
        aigua(m, *(((s * (XN + .5), YN + .35, -1.2 if s > 0 else ZT0), (s * (XN + .5), YN + .35, ZT0 if s > 0 else -1.2), (0, 26.6, ZT0 if s > 0 else -1.2), (0, 26.6, -1.2 if s > 0 else ZT0))), 8, 2, piedra(LLOSA, .14, 1.6), 'stucco')
        # nave lateral con su tejado de una agua
        with f(m, s * 16.6): a, b = sorted((s * .5, -s * ZT0)); pany(m, a, b, 0, 12.4, tono(DAURAT, .09, 12.4, .2, 1.5, .16), H=4.2, W=7, lod=10); cos_(m, a, b, 11.9, 12.3, 0, .4, 'stucco', DAURAT * .92, 'yYZ')
        aigua(m, *(((s * 17, 12.5, -1.1 if s > 0 else ZT0), (s * 17, 12.5, ZT0 if s > 0 else -1.1), (s * XN, 14.4, ZT0 if s > 0 else -1.1), (s * XN, 14.4, -1.1 if s > 0 else ZT0))), 8, 2, TEULA)
    quads(m, [((-XN, 0, -1.25), (XN, 0, -1.25), (XN, 26, -1.25), (-XN, 26, -1.25))[::-1]], 'matte', FOSC)   # tapa del trasdos
def transepte(m):
    L = m.lod; col = tono(DAURAT * 1.02, .08, YN, .22, 2., .14)
    for s, f in ((1, est), (-1, oest)):   # testeros con hastial bajo y roseton
        with f(m, s * XT):
            a, b = sorted((-s * ZT0, -s * ZT1)); c = (a + b) / 2; g = lambda x: 23.6 + 2.4 * (1 - abs(x - c) / (b - a) * 2)
            pany(m, a, b, 0, 23.6, col, H=4, W=4.4, lod=8); sil(m, [((a, 23.6, 0), (c, 23.6, 0), (c, 26, 0), (a, 23.6, 0)), ((c, 23.6, 0), (b, 23.6, 0), (b, 23.6, 0), (c, 26, 0))], col); pedres(m, a, b, 1, 23, 50, col, [(c - 4.4, c + 4.4, 11.5, 20.5)])
            fina(quads)(m, [((a - .3, 23.5, .3), (c, 25.9, .3), (c, 26.35, .3), (a - .3, 23.95, .3)), ((c, 25.9, .3), (b + .3, 23.5, .3), (b + .3, 23.95, .3), (c, 26.35, .3))], 'stucco', DAURAT * .85)
            k = m.q(24, 12)
            for i, (ra, rb, za, zb) in enumerate(((4.1, 3.6, .02, .2), (3.6, 3.1, .2, -.1)) if not L else ((4.1, 3.1, .06, .06),)): p, q = cercle(c, 16, ra, k), cercle(c, 16, rb, k); fina(quads)(m, [((*p[j], za), (*p[j + 1], za), (*q[j + 1], zb), (*q[j], zb)) for j in range(k)], 'stucco', DAURAT * (.96, .68)[i])
            disc(m, c, 16, 3.15, .04, 'gloss' if not L else 'matte', HX('#55656e'), k); [cinta(m, [(c + .6 * math.cos(t), 16 + .6 * math.sin(t)), (c + 3.1 * math.cos(t), 16 + 3.1 * math.sin(t))], .16, .08, DAURAT) for t in np.arange(m.q(12, 6)) * TAU / m.q(12, 6)]; cinta(m, cercle(c, 16, .6, 8), .2, .08, DAURAT, tanca=True); L or cinta(m, cercle(c, 16, 2.1, 18), .14, .085, DAURAT, tanca=True)
    for s in (-1, 1):
        for f, z in ((sud, ZT0), (nord, ZT1)):
            with f(m, z):
                q = s if z == ZT0 else -s; a, b = sorted((q * XN, q * XT)); x = q * 21.5; pany(m, a, b, 0, 23.8, col, [] if L else [(x - 1.7, x + 1.7, 12.5, 20.6)], H=4, W=4.4, lod=9); pedres(m, a, b, 6, 23, 24, col, [(x - 2, x + 2, 12, 21)])
                if not L: carcanyol(m, ogiva(x, 1.7, 12.5, 18.2, 2.4, 4), 20.6, col)
                finestral(m, x, 1.7, 12.5, 18.2, 2.4, DAURAT, 1., .55); dents(m, a, b, 23.6, 1.7, DAURAT * .97, .62, .7)
        x1 = s * (XT + .2); zc = (ZT0 + ZT1) / 2; k = lambda z: (ZT0 + .4) if z else (ZT1 - .4)
        P = lambda x, z, y: (x, y, z); a, b = (8.0 * s, x1)[::s]; aigua(m, (a, 23.95, ZT0 + .4), (b, 23.95, ZT0 + .4), (b, 26.2, zc), (a, 26.2, zc), 5, 2, piedra(LLOSA, .14, 1.6), 'stucco'); aigua(m, (b, 23.95, ZT1 - .4), (a, 23.95, ZT1 - .4), (a, 26.2, zc), (b, 26.2, zc), 5, 2, piedra(LLOSA, .14, 1.6), 'stucco')
ZC, AC, YC = -62., 9.7, 36.      # cimborrio
def cimbori(m):
    """Octogono con tres ventanas de celosia por cara, contrafuertes en las aristas, tejado bajo y linterna gallonada."""
    L = m.lod; col = tono(CIMB, .07, YC, .2, 1.8, .1, 25); hw = AC * math.tan(math.pi / 8)
    prisma(m, 0, ZC, [(AC + .8, 23.5), (AC + .8, 26.4), (AC, 27.2)], 8, 'sil', col)
    for i in range(8):
        with m.at(0, 0, ZC, ry=i * TAU / 8):
            with m.at(0, 0, AC):
                pany(m, -hw, hw, 27, YC - .6, col, H=2.6, W=2.8, lod=9); dents(m, -hw, hw, YC - .4, 1.3, CIMB * .95, .5, .5, .24, .3)
                for x, w, ya, ys in ((-1.75, .52, 28.6, 32.2), (0, .62, 28.6, 33.4), (1.75, .52, 28.6, 32.2)):
                    h, _ = arco(x, w, ya, ys, m.q(5, 2)); H, _ = arco(x, w + .16, ya - .12, ys, m.q(5, 2)); L or fina(relleno)(m, H, .03, 'stucco', CIMB * .62); fina(relleno)(m, h, .06, 'matte', VIDRE * .8)
                    if not L: [fina(quads)(m, [quadre(x - w, x + w, y, y + .16, .08)], 'stucco', CIMB * .85) for y in np.arange(ya + .7, ys + .3, .9)]
                    if not L: fina(quads)(m, [quadre(x - .05, x + .05, ya, ys + w * .9, .085)], 'stucco', CIMB * .85)
            with m.at(ry=TAU / 16): cos_(m, -.75, .75, 24, YC + .4, AC / math.cos(math.pi / 8) - .7, AC / math.cos(math.pi / 8) + .55, 'stucco', CIMB * .96, 'xXYZ'); agulla(m, 0, YC + .4, AC / math.cos(math.pi / 8) - .05, .34, 1.7, CIMB * .95, ganxos=2)
    prisma(m, 0, ZC, [(AC + .25, YC - .1), (AC + .25, YC + .35), (AC - .3, YC + .4), (2.4, 38.7)], 8, 'teja', piedra((.94, .86, .74), .15, 2.2))
    prisma(m, 0, ZC, [(2.5, 38.4), (2.5, 39.2), (2.1, 39.3)], 8, 'stucco', CIMB)   # linterna
    for i in range(8):
        a = (i + .5) * TAU / 8; m.rod((1.95 * math.sin(a), 39.2, ZC + 1.95 * math.cos(a)), (1.95 * math.sin(a), 42.0, ZC + 1.95 * math.cos(a)), .3, m.q(5, 3), 'stucco', caps=False, col=CIMB * .98)
    prisma(m, 0, ZC, [(.9, 39.2), (.9, 42)], m.q(6, 4), 'matte', FOSC); prisma(m, 0, ZC, [(2.15, 41.9), (2.55, 42.1), (2.55, 42.45), (2.2, 42.5)], 8, 'stucco', CIMB)
    k = m.q(16, 8)
    with m.at(0, 0, ZC): m.lathe([(2.3, 42.45), (2.1, 43.3), (1.45, 44.1), (.5, 44.6), (.2, 44.75), (.28, 45.0), (0, 45.2)], k, 'stucco', sharp=2, col=OCRE * 1.05); m.rod((0, 45, 0), (0, 46.6, 0), .05, 3, 'matte', caps=False, col=FERRO)
def absis(m):
    """Abside redondo con galeria volada sobre mensulas, el absidiolo del claustro y el cuerpo de la escalera."""
    L = m.lod; col = tono(DAURAT, .1, 20, .22, 2, .18); z0, R = -78.5, 8.6; k = m.q(12, 7); T = np.linspace(HP, 3 * HP, k + 1)
    for f, x in ((est, R), (oest, -R)):
        with f(m, x): a, b = sorted((-1 * (1 if x > 0 else -1) * ZT1, -1 * (1 if x > 0 else -1) * z0)); pany(m, a, b, 0, 20.6, col, H=3, W=4, lod=10)
    P = lambda r, Y: [[(r * math.sin(t), y, z0 + r * math.cos(t)) for t in T] for y in Y]; sil(m, malla(P(R, np.linspace(0, 17, m.q(5, 2)))), col, 2)
    for r, a, b, c in ((R + .35, 0, 1.2, .85), (R + .2, 9.2, 9.6, .9)): quads(m, malla([p for q, y in ((r, a), (r, b), (R, b + .15)) for p in P(q, [y])]), 'stucco', DAURAT * c)
    quads(m, malla([p for q, y in ((R, 16.6), (R + .85, 17.7), (R + .85, 20.6), (R + .55, 20.6)) for p in P(q, [y])]), 'stucco', tono(DAURAT * 1.02, .1, 20.6, .2, 1)); quads(m, [((0, 21.6, z0), (R + .55) and P(R + .5, [20.4])[0][i], P(R + .5, [20.4])[0][i + 1], P(R + .5, [20.4])[0][i + 1]) for i in range(k)], 'stucco', LLOSA)
    for i in range(m.q(20, 0)):
        t = HP + math.pi * (i + .5) / 20
        with m.at(0, 0, z0, ry=t):
            with m.at(0, 0, R): cos_(m, -.22, .22, 16.2, 17.7, 0, .85, 'stucco', DAURAT * m.rng.uniform(.8, 1), 'xXyZ')
            with m.at(0, 0, R + .85): h, _ = arco(0, .34, 18.5, 19.5, 4); fina(relleno)(m, h, .03, 'matte', FOSC * 1.6)
    if L: quads(m, malla(np.array(P(R + .88, [18.6, 19.7]))), 'matte', DAURAT * .5)
    for t in (HP + .55, math.pi, 3 * HP - .55):
        with m.at(0, 0, z0, ry=t):
            with m.at(0, 0, R * .985): h, _ = arco(0, .9, 5.6, 8.6, m.q(6, 3)); H, _ = arco(0, 1.35, 5.2, 8.6, m.q(6, 3)); fina(relleno)(m, H, .16, 'stucco', DAURAT * .72); fina(relleno)(m, h, .2, 'matte', FOSC)
    for x, z, r, h in ((-14.5, -72.5, 4.4, 11.5), (-22.8, -72, 3.4, 9.5)): prisma(m, x, z, [(r, 0), (r, h), (r + .4, h + .3), (r + .4, h + .8), (.4, h + 2.0)], m.q(10, 6), 'stucco', tono(DAURAT, .09, h, .2, 1.2, .16))
    with nord(m, -79.5): pany(m, 8.0, 12.2, 0, 23.6, col, H=3, W=3, lod=12)   # escalera entre abside y nave del claustro
    with oest(m, -12.2): pany(m, -79.5, ZT1, 0, 23.6, col, H=3, W=3, lod=12)
    with est(m, -8.0): pany(m, -ZT1, 79.5, 18, 23.6, col, H=3, W=3, lod=12)
    quads(m, [((-12.4, 23.6, -70), (-7.8, 23.6, -70), (-7.8, 23.6, -79.7), (-12.4, 23.6, -79.7))], 'stucco', LLOSA)

# ---------------------------------------------------------------- campanario
XB, ZB = 14.6, -77.2
def campanar(m):
    L = m.lod; B, S = 6.45, tono(SOCOL * 1.04, .09, 24.5, .16, 2., .16); col = tono(TORRE, .08, 46, .2, 2.4, .1, 24)
    for f, x in ((est, XB + B), (oest, XB - B)):
        s = 1 if x > XB else -1
        with f(m, x): a, b = sorted((-s * (ZB + B), -s * (ZB - B))); pany(m, a, b, 0, 24.5, S, H=2.8, W=3.4, esc=2.6, lod=8, pla=.55); pedres(m, a, b, 5, 25, 120, S, h=.6, z=.05)
    for f, z in ((sud, ZB + B), (nord, ZB - B)):
        s = 1 if z > ZB else -1
        with f(m, z): a, b = sorted((s * (XB + B), s * (XB - B))); pany(m, a, b, 0, 24.5, S, H=2.8, W=3.4, esc=2.6, lod=8, pla=.55); pedres(m, a, b, 5, 25, 120, S, h=.6, z=.05)
    corre(m, [(XB - B, ZB + B), (XB + B, ZB + B), (XB + B, ZB - B), (XB - B, ZB - B)], [(0, 24.2), (.25, 24.4), (.25, 24.7), (0, 24.8)], 'stucco', TORRE * .93, True)
    a1, a2 = 6.25, 5.6; k = math.tan(math.pi / 8)
    # trompas: triangulo inclinado en cada esquina con su pinaculo
    for sx in (-1, 1):
        for sz in (-1, 1):
            C = (XB + sx * B, 24.7, ZB + sz * B); p, q = (XB + sx * a1, 27.0, ZB + sz * a1 * k), (XB + sx * a1 * k, 27.0, ZB + sz * a1); e, f = (XB + sx * B, 24.7, ZB + sz * a1 * k), (XB + sx * a1 * k, 24.7, ZB + sz * B); t = [(e, C, p, p), (C, f, q, q), (C, q, p, p)]; quads(m, [x if sx * sz < 0 else x[1::-1] + x[2:] if False else ((x[1], x[0], x[2], x[2]) if sx * sz > 0 else x) for x in t], 'stucco', TORRE * .9)
            agulla(m, XB + sx * (B - .85), 25.2, ZB + sz * (B - .85), .5, 3.4, TORRE * .97, fust=1.6, ganxos=3)
    for a, y0, y1, w, ya, ys, h in ((a1, 24.6, 34.0, 1.5, 26.0, 29.6, 2.5), (a2, 34.4, 46.0, 1.35, 35.6, 41.4, 2.4)):
        hw = a * k
        for i in range(8):
            with m.at(XB, 0, ZB, ry=i * TAU / 8):
                with m.at(0, 0, a):
                    pany(m, -hw, hw, y0, y1, col, [] if L else [(-w, w, ya, ys + h)], H=3.4, W=2.4, lod=7)
                    if not L: carcanyol(m, ogiva(0, w, ya, ys, h, 3), ys + h, col); pedres(m, -hw, hw, y0, y1, 18, col, [(-w - .3, w + .3, ya, ys + h)], z=.02)
                    finestral(m, 0, w, ya, ys, h, TORRE * .98, 1.0, .52 if y0 > 30 else .55, llums=2 if y0 > 30 else 1, n=3, vid=FOSC * 1.3)
    prisma(m, XB, ZB, [(a1, 33.6), (a1 + .28, 33.8), (a1 + .28, 34.1), (a2, 34.9)], 8, 'stucco', TORRE * .95)
    for i in range(8):   # cinturon de pinaculos y corona
        t = (i + .5) * TAU / 8; r1, r2 = a1 / math.cos(math.pi / 8), a2 / math.cos(math.pi / 8)
        with m.at(XB, 0, ZB, ry=t):
            cos_(m, -.42, .42, 24.8, 33.9, r1 - .5, r1 + .32, 'stucco', TORRE * .97, 'xXZY'); agulla(m, 0, 34.0, r1 - .22, .46, 3.0, TORRE * .98, ganxos=0)
            cos_(m, -.3, .3, 34.5, 45.6, r2 - .5, r2 + .16, 'stucco', TORRE * .98, 'xXZ'); L or cos_(m, -.16, .16, 45.3, 45.65, r2, r2 + 1.3, 'stucco', TORRE * .85)
            agulla(m, 0, 46.0, r2 - .1, .52, 2.4, TORRE, fust=1.3, ganxos=2)
        with m.at(XB, 0, ZB, ry=i * TAU / 8):   # antepecho calado
            hw = a2 * k; z = a2 + .1; cos_(m, -hw, hw, 45.6, 46.1, a2 - .4, a2 + .32, 'stucco', TORRE * .95, 'yYzZ'); cos_(m, -hw, hw, 47.0, 47.2, a2 - .1, a2 + .16, 'stucco', TORRE * .97, 'yYzZ')
            if L: quads(m, [quadre(-hw, hw, 46.1, 47, z), quadre(-hw, hw, 46.1, 47, z - .1)[::-1]], 'stucco', TORRE * .7)
            else:
                for j in range(5): u = -hw + (j + .5) * 2 * hw / 5; w = hw / 5; [quads(m, [q, tuple((x, y, zz - .06) for x, y, zz in q[::-1])], 'stucco', TORRE * .92) for q in (((u - w, 46.1, z), (u - w + .14, 46.1, z), (u + w, 47, z), (u + w - .14, 47, z)), ((u + w - .14, 46.1, z), (u + w, 46.1, z), (u - w + .14, 47, z), (u - w, 47, z)))]
    prisma(m, XB, ZB, [(a2 - .2, 46.0), (2.0, 46.5)], 8, 'stucco', LLOSA)
    for i in range(8): t = (i + .5) * TAU / 8; m.rod((XB + 1.55 * math.sin(t), 46.2, ZB + 1.55 * math.cos(t)), (XB + 1.55 * math.sin(t), 50.4, ZB + 1.55 * math.cos(t)), .24, m.q(5, 3), 'stucco', caps=False, col=TORRE * .95)
    prisma(m, XB, ZB, [(.7, 46.4), (.7, 50.4)], 4, 'matte', FOSC); prisma(m, XB, ZB, [(1.7, 50.2), (2.35, 50.35), (2.35, 50.6), (1.35, 52.0), (.3, 54.0)], 8, 'stucco', piedra(HX('#a0773f'), .3, .6)); L or [fina(quads)(m, [((XB + r * math.sin(t - .05), y, ZB + r * math.cos(t - .05)), (XB + r * math.sin(t + .05), y, ZB + r * math.cos(t + .05)), (XB + p * math.sin(t + .05), q, ZB + p * math.cos(t + .05)), (XB + p * math.sin(t - .05), q, ZB + p * math.cos(t - .05)))], 'matte', VERDT) for t in (np.arange(8) + .5) * TAU / 8 for r, y, p, q in ((2.58, 50.66, 1.5, 52.05), (1.5, 52.05, .36, 54.02))]
    m.ball((XB, 54.5, ZB), .42, m.q(8, 5), m.q(6, 3), 'matte', col=HX('#6d5a34')); m.rod((XB, 54.6, ZB), (XB, 58, ZB), .07 if not L else .1, 3, 'matte', caps=False, col=FERRO); quads(m, [q for w in ((-.1, 57.0), (.15, 56.4)) for q in (((XB, w[1], ZB), (XB + .85, w[1] + .1, ZB + .4), (XB + .8, w[1] + .55, ZB + .38), (XB, w[1] + .4, ZB)),)] * 1, 'matte', FERRO)
    quads(m, [((XB + .85, 57.1, ZB + .4), (XB, 57.0, ZB), (XB, 57.4, ZB), (XB + .8, 57.55, ZB + .38))], 'matte', FERRO)
def arcbotant(m):
    """Puente entre cimborrio y campanario: arco rampante que se recorta en el cielo."""
    p, q = A(8.6, 0, -69.2), A(11.0, 0, -73.0); d = q - p; n = nrm(A(d[2], 0, -d[0])) * .7; T = np.linspace(0, 1, m.q(7, 3)); up = [35.4 - .8 * t for t in T]; lo = [33.8 - 6.4 * abs(t - .35) ** 1.7 * 2.0 for t in T]
    for s in (-1, 1): quads(m, [(p + d * a + n * s + A(0, l0, 0), p + d * b + n * s + A(0, l1, 0), p + d * b + n * s + A(0, u1, 0), p + d * a + n * s + A(0, u0, 0))[::s] for a, b, l0, l1, u0, u1 in zip(T[:-1], T[1:], lo[:-1], lo[1:], up[:-1], up[1:])], 'stucco', CIMB * .95)
    for Y, s in ((up, 1), (lo, -1)): quads(m, [(p + d * a + n + A(0, y0, 0), p + d * b + n + A(0, y1, 0), p + d * b - n + A(0, y1, 0), p + d * a - n + A(0, y0, 0))[::s] for a, b, y0, y1 in zip(T[:-1], T[1:], Y[:-1], Y[1:])], 'stucco', CIMB * .8)

# ---------------------------------------------------------------- capillas del lado del mar, Santa Tecla y claustro
def capelles(m):
    """Capillas goticas: cuerpos con finestral de dos luces, antepecho calado y pinaculos; despues, Santa Tecla con su cupula de gajos."""
    L = m.lod; col = tono(DAURAT * .97, .1, 16.5, .24, 1.8, .16); Z = [-6, -14.5, -23, -31.5]; X = 24.6
    with est(m, X):
        pany(m, 6, 38, 0, 16.4, col, [] if L else [(-z + 4.25 - 1.35, -z + 4.25 + 1.35, 5.4, 13.8) for z in Z], H=2.6, W=3, lod=9); pedres(m, 6, 38, .5, 16, 90, col, [(-z + 4.25 - 1.6, -z + 4.25 + 1.6, 5, 14) for z in Z])
        for z in Z:
            x = -z + 4.25
            if not L: carcanyol(m, ogiva(x, 1.35, 5.4, 11.6, 2.2, 4), 13.8, col)
            finestral(m, x, 1.35, 5.4, 11.6, 2.2, DAURAT * .97, .8, .56)
            if L: fina(quads)(m, [quadre(x - 3.4, x + 3.4, 16.7, 17.7, 0), quadre(x - 3.4, x + 3.4, 16.7, 17.7, -.1)[::-1]], 'stucco', DAURAT * .7)
            else: cos_(m, x - 3.5, x + 3.5, 17.55, 17.8, -.15, .15, 'stucco', DAURAT * .93, 'yYzZ'); [cinta(m, cercle(x - 2.8 + i * 1.4, 17.15, .42, 6), .22, zz, DAURAT * .9, tanca=True) for i in range(5) for zz in (.05,)]
        dents(m, 6, 38, 16.2, 1.8, DAURAT * .93, .6, .6)
        for z in (*Z, -40 + .5): x = -z - .2; cos_(m, x - .75, x + .75, 0, 17.8, 0, 1.7, 'stucco', piedra(DAURAT * .95, .1, 1)(np.array([[0, 5., z]]))[0], 'xXYZ'); cos_(m, x - .85, x + .85, 5.0, 5.3, 0, 1.9, 'stucco', DAURAT * .85, 'xXyYZ'); agulla(m, x, 17.8, .85, .62, 4.4, DAURAT * .97, fust=1.0, ganxos=3)
    with sud(m, -5.8): pany(m, 16.6, X, 0, 16.4, col, H=3, W=4, lod=9)
    quads(m, [((16.4, 16.4, -5.8), (X, 16.4, -5.8), (X, 16.4, -38), (16.4, 16.4, -38))], 'stucco', LLOSA)
    # Santa Tecla: cuerpo barroco de frente curvo, tambor claro y cupula de tejas ocres con nervios verdes
    xc, zc = 22.5, -45.8; c2 = tono(TORRE * .97, .08, 11, .2, 1.4, .16); K = m.q(16, 10); R = 5.75
    with m.at(xc, 0, zc):
        m.lathe([(7.6, 0), (7.6, 1.0), (7.3, 1.1), (7.3, 9.4)], K, 'stucco', sharp=.5, col=TORRE * .95); m.lathe([(7.3, 9.4), (8.0, 9.9), (8.0, 10.5), (7.6, 10.6), (R + .3, 11.8)], K, 'stucco', sharp=.5, col=TORRE * .88); m.lathe([(R, 11.4), (R, 16.6)], K, 'stucco', col=TORRE); m.lathe([(R, 16.4), (R + .6, 16.9), (R + .6, 17.4), (R + .1, 17.6)], K, 'stucco', sharp=.5, col=TORRE * .9)
        for i in range(8):
            with m.at(ry=(i + .5) * TAU / 8): cos_(m, -.5, .5, 11.4, 16.6, R - .3, R + .5, 'stucco', TORRE * .95, 'xXZ'); agulla(m, 0, 17.4, R + .1, .34, 1.6, TORRE, ganxos=0)
            with m.at(ry=i * TAU / 8): h, _ = arco(0, .7, 13, 14.9, m.q(5, 2)); H, _ = arco(0, 1.0, 12.7, 14.9, m.q(5, 2)); fina(relleno)(m, H, R + .02, 'stucco', TORRE * .78); fina(relleno)(m, h, R + .07, 'matte', VIDRE)
        P = [(5.7, 17.5), (5.55, 18.8), (4.9, 20.4), (3.7, 21.9), (2.2, 23.0), (1.3, 23.4)]; k = m.q(16, 16); a = np.linspace(0, TAU, k + 1); g = np.array([1.03 if i % (k // 8) == 0 else 1. for i in range(k + 1)]); G = np.array([[(r * q * math.sin(t), y, r * q * math.cos(t)) for t, q in zip(a, g)] for r, y in (P if not L else P[::2] + P[-1:])]); C = np.where((g > 1.01)[None, :, None], VERDT * 1.05, OCRE * 1.0); m.grid(G, 'stucco', col=np.broadcast_to(C, G.shape))
        prisma(m, 0, 0, [(1.35, 23.2), (1.35, 25.0), (1.7, 25.2), (1.7, 25.4), (1.1, 26.2), (.2, 26.8), (0, 27.4)], 8, 'stucco', TORRE); [fina(quads)(m, [quadre(-.28, .28, 23.7, 24.8, 0)], 'matte', FOSC) for i in range(8) for _ in [0] if not L] if False else None
        for i in range(m.q(8, 0)):
            with m.at(ry=i * TAU / 8): fina(quads)(m, [quadre(-.3, .3, 23.7, 24.8, 1.38)], 'matte', FOSC)
def claustre(m):
    """Claustro (40 x 40 m) en el angulo del transepto: muros ciegos, pandas de teja y patio con sus arcos."""
    L = m.lod; x0, x1, z0, z1, H = -69., -29., -110., -71., 9.2; col = tono(DAURAT * .97, .1, H, .2, 1.4, .18); g = 6.2
    for f, p, a, b in ((oest, x0, z0, z1), (est, x1, -z1, -z0), (sud, z1, x0, x1), (nord, z0, -x1, -x0)):
        with f(m, p):
            pany(m, a, b, -1.5, H, col, H=5, W=8, lod=14); cos_(m, a, b, H - .35, H + .1, 0, .3, 'stucco', DAURAT * .9, 'yYZ')
            for i in range(m.q(6, 4)): x = a + (b - a) * (i + .5) / m.q(6, 4); fina(quads)(m, [quadre(x - .35, x + .35, 5.2, 6.9, .04)], 'matte', FOSC * 1.5)
    q = [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]; p = [(x0 + g, z1 - g), (x1 - g, z1 - g), (x1 - g, z0 + g), (x0 + g, z0 + g)]
    for i in range(4):
        a, b, c, d = q[i], q[(i + 1) % 4], p[(i + 1) % 4], p[i]; o = nrm(A(*a) - A(*d)) * .0; aigua(m, (a[0], H + .1, a[1]), (b[0], H + .1, b[1]), (c[0], 10.6, c[1]), (d[0], 10.6, d[1]), 6, 2, TEULA)
        n = m.q(6, 3); D = (A(*d) - A(*c)); l = float(np.linalg.norm(D)); t = math.atan2(-D[1], D[0])
        with m.at(c[0], 0, c[1], ry=t):
            quads(m, [quadre(0, l, 1.2, 10.6, 0)], 'stucco', DAURAT * .95)
            for j in range(n): h = ogiva((j + .5) * l / n, l / n * .4, 1.6, 4.6, l / n * .42, m.q(4, 2)); fina(relleno)(m, h, .05, 'matte', FOSC * 2)
    quads(m, [(*[(x, 1.35, z) for x, z in p],)], 'matte', HX('#6d7a3e'))
def catedral(m):
    alt(m); roseta(m); portal(m); laterals(m); naus(m); transepte(m); cimbori(m); absis(m); campanar(m); arcbotant(m); capelles(m); claustre(m); desgast(m); acaba(m)

# ---------------------------------------------------------------- escalinata
def escales(m):
    """Placeta (Pla de la Seu) delante de la fachada y escalinata hacia la calle Mayor. Origen: el de la catedral; la placeta llega a z = 26."""
    L = m.lod; W = 9.5; col = piedra(HX('#a89c8b'), .2, .9); X = lineas(-20, 20, m.q(4, 14), ()); Z = lineas(-2, 26, m.q(4, 14), ()); sil(m, malla([[(x, .06, z) for x in X] for z in Z[::-1]]), piedra(HX('#b5a893'), .18, 1.6), 3.)
    n = m.q(20, 7); D, H = 26., 3.9; dz, dy = D / n, H / n
    for i in range(n):
        y, z = .06 - i * dy, 26 + i * dz; quads(m, [quadre(-W, W, y - dy, y, z)], 'stucco', lambda P: col(P) * .78); sil(m, [((-W, y - dy, z + dz), (W, y - dy, z + dz), (W, y - dy, z), (-W, y - dy, z))], col, 3.25); m.lod or fina(quads)(m, [quadre(-W, W, y - .045, y, z + .01)], 'stucco', HX('#c6baa6'))
    for s in (-1, 1): P = [(26, .9), (26 + D, .9 - H), (26 + D, -H - 2), (26, -2.5)]; quads(m, [tuple((s * (W + e), y, z) for z, y in P)[::q] for e, q in ((0, s), (.8, -s))], 'masonry', HX('#d8c19a')); quads(m, [((s * W, .9, 26), (s * (W + .8), .9, 26), (s * (W + .8), .9 - H, 26 + D), (s * W, .9 - H, 26 + D))[::-s]], 'stucco', HX('#cbb48e')); quads(m, [((s * W, -H - 2, 26 + D), (s * (W + .8), -H - 2, 26 + D), (s * (W + .8), .9 - H, 26 + D), (s * W, .9 - H, 26 + D))[::s]], 'stucco', HX('#cbb48e'))
    if not L: m.tube([(0, 1.0, 26), (0, 1.0 - H, 26 + D)], .035, 4, 'matte', caps=False, col=FERRO); [m.rod((0, .1 - H * t, 26 + D * t), (0, 1.0 - H * t, 26 + D * t), .025, 3, 'matte', caps=False, col=FERRO) for t in np.linspace(0, 1, 7)]
    acaba(m)

MODELS = dict(tg_catedral=(catedral, 2), tg_escales=(escales, 2))
AO = dict(tg_catedral=dict(ao_dist=3.4, ao_min=.2, rays=22), tg_escales=dict(ao_dist=1.6, ao_min=.4, rays=14, ground=False))
