"""Iglesia de Sant Bartomeu i Santa Tecla (Sitges) con su anexo del lado del mar, en un solo modelo.
Origen: centro de la fachada a ras de plaza. +Z = hacia quien la mira, +X = mar. Medidas sacadas por fotogrametria de cuatro fotos
(camaras ajustadas por minimos cuadrados) con la fachada fijada en 26 m: por eso es mas esbelta que la primera estimacion."""
from props_lib import *
TAU = 2 * np.pi; T8 = math.tan(math.pi / 8)
FAC, SILLAR, MOLD, GRIS = hexc('#f9d2b5'), hexc('#f4e2c6'), hexc('#d3b893'), hexc('#dfd2bb')
CREMA, PORT, BLANC, OCRE = hexc('#ebd2b1'), hexc('#fcefdb'), hexc('#f9f1e0'), hexc('#eeb588')
OCRE2, TORRAT = hexc('#e9a95f'), hexc('#c39a72')  # flanco del anexo, molduras tostadas
FUST, NEGRE, FERRO, FUSTA = hexc('#e2b581'), hexc('#0f0d0b'), hexc('#1d1f21'), hexc('#6a3f2a')
YC, YN = 18.2, 17.35      # cornisa de la fachada, alero de la nave central
JX, XW, YR = -7.3, -1.47, 12.85      # junta Comunidor-fachada, eje de la fachada, centro del roseton
CX, AP = 8.65, 4.35                  # campanario: eje en x y apotema (cara frontal a ras de fachada, z = 0)
V2X, V3Z = CX + AP * T8, -AP + AP * T8
AX, AZ0, AZ1 = 18.8, -.2, -33.       # anexo

# ---------------------------------------------------------------- color: ruido de valor en 3D y suciedad
_R = np.random.default_rng(7).random((24, 24, 24)) * 2 - 1
def ruido(P, e, s=0.):
    Q = np.asarray(P, float) / e + 100 + s * 7.31; I = np.floor(Q).astype(int); f = Q - I; f = f * f * (3 - 2 * f); r = 0.
    for i in range(8):
        d = [(i >> a) & 1 for a in range(3)]; w = np.prod([f[..., a] if d[a] else 1 - f[..., a] for a in range(3)], 0); r = r + w * _R[tuple((I[..., a] + d[a]) % 24 for a in range(3))]
    return r
def tono(base, a=.07, y1=None, ch=.3, lar=1.7, pie=.12, y0=0., taques=()):
    """Tinte de muro: manchas suaves, chorretones bajo la cornisa y1, zocalo calido. taques = (x, y, rx, ry, fuerza, color)."""
    base = np.asarray(base, float)
    def f(P):
        k = 1 + a * (ruido(P, 2.6) + .7 * ruido(P, .9, 1)); t = ruido(P, 3.4, 2); c = base * np.stack([1 + 0 * t, 1 - .035 * t, 1 - .08 * t], -1)
        if y1 is not None: d = np.maximum(0, y1 - P[:, 1]); r = ruido(P * A(1, .06, 1), .55, 3) * .5 + .5; k = k - ch * np.exp(-d / (lar * (.35 + 1.5 * r))) * (.35 + .65 * r)
        k = k - pie * np.exp(-np.maximum(0, P[:, 1] - y0) / .8); c = c * np.maximum(.2, k)[:, None]
        for x, y, rx, ry, q, col in taques: w = q * np.exp(-((P[:, 0] - x) / rx) ** 2 - np.abs((P[:, 1] - y) / ry) ** 3) * (.75 + .25 * ruido(P, .5, 4)); c = c * (1 - w[:, None]) + np.asarray(col) * w[:, None]
        return np.clip(c, 0, 1)
    return f
def piedra(base, a=.12, e=.7):
    base = np.asarray(base, float)
    return lambda P: np.clip(base * (1 + a * ruido(P, e, 5) + a * .8 * ruido(P, e * 3.3, 6))[:, None], 0, 1)

# ---------------------------------------------------------------- piezas: todo son quads sueltos con normal plana
OBRA = A(1.02, 1.09, 1.24)  # 'obra' = capa sillar: hiladas de 20 cm con juntas y restos de revoco, igualada al estuco
LLIS = A(.885, .86, .82)  # 'llis' = capa matte igualada al estuco: revoco sin las nubes que se repiten cada 2,5 m
def quads(m, Q, lay='stucco', col=(1, 1, 1), suau=None, uvs=None, **k):
    """Q (n,4,3) antihorarios vistos desde fuera. UV en metros proyectadas sobre cada cara; col = color o funcion de la posicion."""
    Q = np.asarray(Q, float).reshape(-1, 4, 3); n = np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1]); L = np.linalg.norm(n, axis=1); assert uvs is None or (L > 1e-6).all(); Q, n = Q[L > 1e-6], n[L > 1e-6] / L[L > 1e-6][:, None]
    if not len(Q): return
    obra = lay[:4] == 'obra'; suelta = lay == 'obra'
    if obra: lay = 'sillar'; go = col; col = (lambda P: np.clip(go(P) * OBRA, 0, 1)) if callable(go) else np.clip(np.asarray(go) * OBRA, 0, 1)
    if lay == 'llis': lay = 'matte'; g = col; col = (lambda P: g(P) * LLIS) if callable(g) else np.asarray(g) * LLIS
    W = Q @ m.R.T + m.t; w = nrm(n @ m.R.T); u = np.cross(A(0, 1, 0), w); u[np.abs(w[:, 1]) > .985] = A(1, 0, 0); u = nrm(u); v = np.cross(w, u); T = TILE[lay]
    uv = np.stack([np.einsum('nij,nj->ni', W, u), np.einsum('nij,nj->ni', W, v)], -1)
    if obra:  # las hiladas casan siempre; en 'obra' cada pano corre su dibujo al azar para que no se repita ('obra0' = seguido, para panos en abanico)
        h = m.rng.random((len(Q), 3)) * suelta; uv = np.stack([uv[..., 1] / 1.2 + np.floor(h[:, :1] * 6) / 6, uv[..., 0] / 2.3 * np.where(h[:, 2:] > .5, -1, 1) + h[:, 1:2]], -1) * T
    uv = uv.reshape(-1, 2) / T if uvs is None else np.asarray(uvs, float).reshape(-1, 2); o = np.arange(len(Q))[:, None] * 4
    m.raw('U', Q.reshape(-1, 3), np.repeat(n, 4, 0) if suau is None else np.tile(suau, (len(Q) * 4, 1)), uv, np.concatenate([o + [0, 1, 2], o + [0, 2, 3]], 1), lay, col=col(W.reshape(-1, 3)) if callable(col) else col, **k)
def malla(P): P = np.asarray(P, float); return np.stack([P[:-1, :-1], P[:-1, 1:], P[1:, 1:], P[1:, :-1]], 2).reshape(-1, 4, 3)
def tapa(m, pts, y, lay, col, flip=False, **k):
    """Poligono convexo horizontal; pts (x, z) de izquierda a derecha visto desde fuera."""
    P = [(x, y, z) for x, z in pts]; c = tuple(np.mean(P, 0)); quads(m, [(c, a, b, b) if not flip else (c, b, a, a) for a, b in zip(P, P[1:] + P[:1])], lay, col, **k)
def lineas(a, b, paso, fijas):
    """Lineas de reticula: las obligadas y, entre ellas, reparto uniforme."""
    F = sorted({round(float(x), 4) for x in [a, b, *fijas] if a - 1e-6 <= x <= b + 1e-6}); L = []
    for p, q in zip(F[:-1], F[1:]): n = max(1, round((q - p) / paso)); L += list(np.linspace(p, q, n + 1)[:-1])
    return np.array(L + [F[-1]])
def muro(m, x0, x1, y0, y1, paso, lay, col, huecos=(), mapa=None, py=None, mx=(), my=()):
    """Pano en el plano z = 0 local, troceado para que el tinte y la oclusion tengan donde agarrarse. huecos = (x0, x1, y0, y1).
    mx, my = lineas de mas junto a rincones y aleros, para que la sombra de contacto no se derrame por todo el pano."""
    X = lineas(x0, x1, paso, [*mx, *(v for h in huecos for v in h[:2])]); Y = lineas(y0, y1, py or paso, [*my, *(v for h in huecos for v in h[2:])]); G = np.zeros((len(Y), len(X), 3)); G[..., 0], G[..., 1] = np.meshgrid(X, Y)
    c = ((G[:-1, :-1] + G[1:, 1:]) / 2)[..., :2].reshape(-1, 2); ok = np.ones(len(c), bool)
    for h in huecos: ok &= ~((c[:, 0] > h[0]) & (c[:, 0] < h[1]) & (c[:, 1] > h[2]) & (c[:, 1] < h[3]))
    if mapa: G = mapa(G)
    Q = malla(G)[ok]
    quads(m, Q, lay, col)
FIN = [(j, o / 7) for j in range(6) for o in range(7)]  # trozos de 'obra' (hilada, inicio)
def silleria(m, x0, x1, y0, y1, col, huecos=(), cim=None, h=.4, paso=1.02):
    """Muro de silleria en z = 0: bloques de dos hiladas (cuatro de lejos), cada uno con su tono y un trozo distinto de textura; uno de cada cuatro, liso. cim(x) = altura a la que se recorta por arriba."""
    Y = lineas(y0, y1, h, [v for k in huecos for v in k[2:]]); r, P, K, T, G = m.rng, [], [], [], []
    for a, b in zip(Y[:-1], Y[1:]):
        t = [x0]
        for u, v in sorted((k[0], k[1]) for k in huecos if k[2] < (a + b) / 2 < k[3]): t += [u, v]
        t.append(x1)
        for u, v in zip(t[::2], t[1::2]):
            if v - u < .02: continue
            n = max(1, round((v - u) / (paso if cim is None or b < min(cim(x) for x in np.linspace(u, v, 9)) else min(paso, .8)))); X = np.linspace(u, v, n + 1); X[1:-1] += r.uniform(-.3, .3, n - 1) * (v - u) / n
            for c, d in zip(X[:-1], X[1:]):
                ya, yb = (b, b) if cim is None else (min(b, float(cim(c))), min(b, float(cim(d))))
                if max(ya, yb) <= a: continue
                e = .004 * (cim is None or max(ya, yb) == b); ya, yb = max(ya, a), max(yb, a); P.append([(c, a, 0), (d, a, 0), (d, yb + e, 0), (c, ya + e, 0)])
                j, o = FIN[r.integers(len(FIN))]; sg = r.random() < .5; j = min(j, 6 - round(h / .2)); T.append([(j / 6 + (y - a) * h / 1.2 / (b - a), o + ((d - x) if sg else (x - c)) / 2) for x, y, _ in P[-1]]); G.append(r.random() < .12)
                K.append(r.choice([.88, .94, .98, 1, 1.02, 1.04], p=[.05, .15, .25, .25, .2, .1]) * A(1, r.uniform(.98, 1.01), r.uniform(.96, 1.03)))
    P, K, T, G = np.array(P), np.array(K), np.array(T), np.array(G)
    for g, l in ((G, 'stucco'), (~G, 'obra0')): k = np.repeat(K[g], 4, 0); quads(m, P[g], l, lambda P: np.clip(col(P) * k, 0, 1), uvs=T[g])
def arco(xc, w, y0, ys, n, mas=()):
    """Contorno de un hueco de medio punto, de la jamba izquierda a la derecha."""
    t = sorted({round(x, 5) for x in [*np.linspace(0, np.pi, n + 1), *mas]}, reverse=True); return np.array([(xc - w, y0)] + [(xc + w * math.cos(a), ys + w * math.sin(a)) for a in t] + [(xc + w, y0)]), t
def tira(a, b, za, zb): return [((*a[i], za), (*a[i + 1], za), (*b[i + 1], zb), (*b[i], zb)) for i in range(len(a) - 1)]
def relleno(m, h, z, lay, col, **k): n = len(h) - 1; quads(m, [((*h[i], z), (*h[n - i], z), (*h[n - i - 1], z), (*h[i + 1], z)) for i in range((n + 1) // 2)], lay, col, **k)
def vano(m, xc, w, y0, ys, rect=None, prof=.35, marco=0., sal=.06, lay='stucco', col=FAC, mlay='stucco', mcol=BLANC, fondo='gloss', fcol=NEGRE, n=None, alf=True, rcol=None):
    """Hueco de medio punto: pano alrededor (hasta rect), recercado, derrame y fondo. De lejos, solo dos siluetas superpuestas."""
    if m.lod:
        h, _ = arco(xc, w, y0, ys, n or 5)
        if rect: muro(m, *rect, 2, lay, col)
        if marco: M, _ = arco(xc, w + marco, y0 - (marco * .4 if alf else 0), ys, n or 5); fina(relleno)(m, M, .04, mlay, mcol)
        if fondo: fina(relleno)(m, h, .09, fondo, np.array(fcol) * dict(gloss=.5, louver=.4).get(fondo, 1), **(dict(suau=(0, -1, 0)) if fondo == 'matte' else {}))  # normal hacia abajo: el sol no enciende el hueco
        return
    n = n or 12; mas = []; m2 = marco * .6
    if rect: X0, X1, Y0, Y1 = rect; mas = [math.atan2(Y1 - ys, X1 - xc), math.atan2(Y1 - ys, X0 - xc)]
    h, t = arco(xc, w, y0, ys, n, mas); f = sal if marco else 0.; H, _ = arco(xc, w + m2, y0, ys, n, mas)
    if rect:
        R = [(X0, y0)] + [(xc + math.cos(a) * r, ys + math.sin(a) * r) for a in t for r in [min((X1 - xc) / max(math.cos(a), 1e-9) if math.cos(a) > 0 else (X0 - xc) / min(math.cos(a), -1e-9), (Y1 - ys) / max(math.sin(a), 1e-9))]] + [(X1, y0)]
        quads(m, tira(H, np.array(R), 0, 0), lay, col)
        if y0 > Y0 + .01: B = [(X0, y0), (xc - w - m2, y0), (xc + w + m2, y0), (X1, y0)]; quads(m, [((a[0], Y0, 0), (b[0], Y0, 0), (*b, 0), (*a, 0)) for a, b in zip(B, B[1:])], lay, col)
    if marco:
        M, _ = arco(xc, w + marco, y0, ys, n, mas); quads(m, tira(h, M, sal, sal) + tira(M, M, sal, 0), mlay, mcol)
    quads(m, [((*h[i + 1], f), (*h[i], f), (*h[i], -prof), (*h[i + 1], -prof)) for i in range(len(h) - 1)], mlay if marco else lay, (mcol if marco else col) if rcol is None else rcol)
    if alf: quads(m, [((xc - w, y0, f), (xc + w, y0, f), (xc + w, y0, -prof), (xc - w, y0, -prof))], 'concrete', GRIS); m.box((xc, y0 - .06, .05), (2 * (w + marco) + .06, .13, .2), mlay, ch=0, faces='xXyYZ', col=mcol(A([[xc, y0, 0]]))[0] if callable(mcol) else mcol) if marco else 0
    if fondo: relleno(m, h, -prof, fondo, fcol)
def ingletes(pts, cierra):
    """Vectores hacia fuera de una poligonal (x, z) recorrida de izquierda a derecha vista desde fuera, ya con el inglete."""
    p = np.asarray(pts, float); n = len(p); d = nrm(np.roll(p, -1, 0) - p); N = np.stack([-d[:, 1], d[:, 0]], -1); O = []
    for i in range(n):
        a, b = N[i - 1] if i or cierra else N[0], N[i] if i < n - 1 or cierra else N[n - 2]; O.append((a + b) / (1 + a @ b))
    return p, np.array(O)
def corre(m, pts, prof, lay, col, cierra=False, seg=99., **k):
    """Moldura o muro: perfil (vuelo, y) de abajo arriba a lo largo de una poligonal en planta."""
    p, o = ingletes(pts, cierra)
    if cierra: p, o = np.concatenate([p, p[:1]]), np.concatenate([o, o[:1]])
    P, O = [p[0]], [o[0]]
    for i in range(len(p) - 1): c = max(1, round(np.linalg.norm(p[i + 1] - p[i]) / seg)); P += [p[i] + (p[i + 1] - p[i]) * j / c for j in range(1, c + 1)]; O += [o[i] + (o[i + 1] - o[i]) * j / c for j in range(1, c + 1)]
    P, O = np.array(P), np.array(O); quads(m, malla([[(x + a * u, y, z + a * v) for (x, z), (u, v) in zip(P, O)] for a, y in prof]), lay, col, **k)
def octo(a, cx=CX, cz=-AP): r = a / math.cos(math.pi / 8); return [(cx + r * math.sin(t), cz + r * math.cos(t)) for t in (np.arange(8) * 2 - 1) * math.pi / 8]
def trozos_(m, x, y0, y1, l0, l1, alt, lay, col, s=1, sal=.03, dz=0.):
    """Cadena de sillares en la arista (x, z = 0): largos y cortos alternados, volviendo dz por la otra cara. s = lado hacia el que crece."""
    y, i = y0, 0
    while y < y1 - .05:
        h = min(alt * m.rng.uniform(.85, 1.2), y1 - y); w = (l1 if i % 2 else l0) * m.rng.uniform(.85, 1.15); w2 = dz * (l0 if i % 2 else l1) / l1 if dz else 0; c = np.clip(np.asarray(col) * m.rng.uniform(.84, 1.04) * A(1, m.rng.uniform(.97, 1.01), m.rng.uniform(.93, 1.02)), 0, 1)
        m.box((x + s * (w - sal) / 2, y + h / 2, (sal - w2) / 2 if dz else sal / 2 - .05), (w + sal, h - .025, w2 + sal if dz else sal + .1), lay, ch=0, faces='xXyZ', col=c); y += h; i += 1

def cadena(m, x, y0, y1, l0, l1, alt, col, s, dz):
    """Cadena de sillares de LOD1: solo las caras vistas, sin canto."""
    Q, C, n = [], [], max(1, round((y1 - y0) / alt)); h = (y1 - y0) / n; e = .03
    for i in range(n):
        a, b, y = l1 if i % 2 else l0, dz * (l0 if i % 2 else l1) / l1, y0 + i * h; u, v = sorted((x - s * e, x + s * a)); Q.append([(u, y, e), (v, y, e), (v, y + h * .95, e), (u, y + h * .95, e)]); C.append(m.rng.uniform(.88, 1.03))
        if dz: X = x - s * e; q = [(X, y, -b), (X, y, e), (X, y + h * .95, e), (X, y + h * .95, -b)]; Q.append(q if s > 0 else [q[1], q[0], q[3], q[2]]); C.append(C[-1])
    quads(m, Q, 'llis', np.clip(np.repeat(np.array(C), 4)[:, None] * np.asarray(col), 0, 1))
def fina(f):
    """Pieza de pocos centimetros pegada al muro: no debe ennegrecer la oclusion de lo que tapa (ver acaba)."""
    def g(m, *a, **k): n = len(m.parts); f(m, *a, **k); m.__dict__.setdefault('sobre', set()).update(map(id, m.parts[n:]))
    return g
def acaba(m):
    """Oclusion en dos pasadas: el muro, sin las piezas finas que lleva encima; ellas, con todo delante."""
    base, sobre = m.finish, m.__dict__.get('sobre', set())
    def f(**k):
        if m.lod: k['ao_min'] = max(.42, k.get('ao_min', 0))  # con tan pocos vertices la oclusion mancha: mas suave
        tot = m.parts; m.parts = [q for q in tot if id(q) not in sobre]; base(**k); m.parts = tot; return base(**k)
    m.finish = f
@fina
def pilastra(m, x, w, y0, y1, s, lay, col, n=3):
    """Resalte vertical troceado a lo alto, para que la oclusion de los extremos no lo oscurezca entero."""
    a, b = x - w / 2, x + w / 2; Y = np.r_[y0, np.linspace(y0 + .45, y1 - .45, n), y1] if n > 1 else A(y0, y1)
    quads(m, malla([[(a, y, 0), (a, y, s), (b, y, s), (b, y, 0)] for y in Y]), lay, col)
trozos = fina(trozos_); cadena = fina(cadena); caixa = fina(lambda m, *a, **k: m.box(*a, **k))
@fina
def carreus(m, x0, x1, y0, y1, dens, col, no=(), h=.25, z=.022, lay='stucco'):
    """Silleria menuda que asoma del revoco: hiladas de piedras sueltas agrupadas por manchas."""
    Q, C, r = [], [], m.rng
    for j in range(int(y0 / h), int(y1 / h)):
        x = x0 + r.uniform(0, .4)
        while x < x1:
            w = r.uniform(.3, .7) * max(1, h / .3); c = (x + w / 2, (j + .5) * h)
            if x + w < x1 and ruido(A([c[0] * .7, c[1], 9.]), 1.5, 12)[()] + r.uniform(-.25, .25) > dens and not any(a < c[0] < b and e < c[1] < f for a, b, e, f in no):
                a = r.uniform(-.012, .012, 4); Q.append([(x, j * h + a[0], z), (x + w - .02, j * h + a[1], z), (x + w - .02, (j + 1) * h - .02 + a[2], z), (x, (j + 1) * h - .02 + a[3], z)]); C.append(r.choice([.76, .86, .92, .96, 1.05, 1.1]) * A(1, r.uniform(.96, 1.03), r.uniform(.88, 1.1)))
            x += w
    k = np.repeat(np.array(C), 4, 0); quads(m, Q, lay, lambda P: np.clip(col(P) * k, 0, 1))
@fina
def regalims(m, col, L, z=.012, lay='obra0'):
    """Chorretones: tiras del color exacto del muro que se oscurecen hacia su eje. L = (x, y, largo, ancho, fuerza)."""
    for x, y, l, w, f in L:
        t = np.array([0, .1, .45, 1.]); d = np.cumsum(m.rng.uniform(-.25, .25, 4)) * w; G = [[(x + e + u * w * (.7 + .5 * a), y - l * a, z) for u in (-.5, -.12, .12, .5)] for a, e in zip(t, d)]
        def c(P, G=np.array(G).reshape(-1, 3), k=np.outer((1 - t) ** .7 * np.r_[.5, 1, 1, 0], [0, 1, 1, 0]).ravel() * f, R=m.R, o=m.t): i = np.argmin(np.linalg.norm(P[:, None] - (G @ R.T + o)[None], axis=-1), 1); return np.clip(col(P) * (1 - k[i][:, None] * A(.85, .95, 1)), 0, 1)
        quads(m, malla(G)[:, ::-1], lay, c)
def desgast(m):
    """Pasada final: veteado fino de la piedra y suciedad en lo que mira al cielo."""
    for q in m.parts:
        if q[0] == 'U' and LAYERS[int(q[5][0, 0])] in ('stucco', 'matte', 'rock', 'masonry', 'paintwood', 'sillar'):
            k = 1 + .045 * ruido(q[1], .42, 21) + .035 * ruido(q[1], 1.3, 22) - .2 * np.clip((q[2][:, 1] - .6) / .4, 0, 1) * (q[1][:, 1] > 6); q[4] = np.clip(q[4] * k[:, None], 0, 1)
# ---------------------------------------------------------------- fachada
def ona(x):
    """Linea de coronacion: arco entre los pinaculos y, a los lados, curva concava hasta la cornisa."""
    t = np.abs(np.asarray(x, float) - XW); return YC + np.where(t <= 2.5, 1.05 + .9 * (1 - (t / 2.5) ** 2), 1.05 * np.maximum(0, 1 - (t - 2.5) / 3.3) ** 2)
TRO = [(10.2, 20, 12.5, 20), (10.7, 20, 11.9, 20), (11.8, 20, 11.2, 20)]  # fuera de la trompa
CORN = [(0, -.46), (.05, -.44), (.09, -.3), (.2, -.17), (.27, -.13), (.27, 0), (.2, .05), (0, .09)]
def fachada(m):
    L = m.lod; fosc = np.array(FAC) * A(.52, .43, .37); groc = np.array(FAC) * A(.95, .88, .72)
    col = tono(FAC, .045, YC + .1, .24, 1.3, .1, taques=[(4.8, 13.3, .4, 2.6, .16, fosc), (-4.9, 17.0, .3, 1.5, .25, fosc), (JX, 14.5, .32, 4.2, .4, fosc), (JX + .3, 8, .4, 3.5, .25, fosc), (1.6, 17.2, 2.6, 1.2, .3, groc), (-3, 16.6, 1.6, 1.1, .25, groc), (XW + 1, 16.2, 4.2, 2.4, .55, groc), (XW, 10.2, 1.5, .8, .2, fosc), (9.5, 5, 2.5, 2.5, .2, fosc)])
    pl = [(-5.92, .55, 3.92), (2.95, .55, 3.92)]; hp = [(x - .95, x + .95, -.6, 5.0) for x, _, _ in pl]; q = 2.6
    if not L: silleria(m, -13, JX, -.6, YC - .1, col)
    else: silleria(m, -13, JX, -.6, YC - .1, col, h=.8, paso=1.9)
    if not L: silleria(m, JX, V2X, -.6, YC + 2.2, col, [(XW - q, XW + q, YR - q, YR + q), *hp, (-4.97, 1.7, -.6, 5.8)], lambda x: ona(x) - .08)
    else: silleria(m, JX, V2X, -.6, YC + 2.2, col, [(-4.97, 1.7, -.6, 5.8)], lambda x: ona(x) - .08, .8, 1.9)
    for x, w, ys in pl: vano(m, x, w, -.6, ys, hp[0] and ((x - .95, x + .95, -.6, 5.0) if not L else None), .35, .16, .05, 'obra0', col, 'stucco', piedra(np.array(FAC) * .93), 'planks', hexc('#4a3021'), 8 if not L else 3, alf=False)
    xe = lambda y: V2X + (13 - V2X) * np.where(y >= 13.7, 0, np.where(y <= 11.5, 1, 1 - np.cos(np.clip((13.7 - y) / 2.2, 0, 1) * np.pi / 2)))  # trompa: del ochavo a la esquina
    Y2 = np.linspace(11.5, 13.7, 10 if not L else 5); Y = np.array([-.6, .4, 1.6, 2.8, 4, 5.2, 6.4, 7.6, 8.8, 9.8, 10.7, *Y2] if not L else [-.6, 3, 7.5, *Y2]); U = np.linspace(0, 1, 5 if not L else 3); P = np.array([[(V2X + (xe(y) - V2X) * u, y, 0) for u in U] for y in Y]); Q = malla(P); c = Q.mean(1)
    if not L: P[1:-1, 1:-1, :2] += m.rng.uniform(-.13, .13, P[1:-1, 1:-1, :2].shape) * np.where(Y[1:-1] > 10.6, .3 * np.clip((xe(Y[1:-1]) - V2X) / 2, 0, 1), 1)[:, None, None]; Q = malla(P)
    r = (c[:, 0] > 12.0 + .5 * ruido(c, .8)) | ((c[:, 1] > 11.2) & (c[:, 0] > 11.2)); cr = piedra((1, .9, .78), .1); quads(m, Q[~r], 'obra', col); quads(m, Q[r], 'masonry', cr)
    cc = tono(CREMA, .06, YC, .3, 1.4, 0, taques=()); q1, r = [], m.rng  # silleria de la trompa: hiladas de piedras sueltas de tono
    pt = lambda y, u: (xe(y) + (13 - xe(y)) * u, y, V3Z * (1 - (xe(y) - V2X) / (13 - V2X)) * u)
    for y0, y1 in zip(Y2[:-1], Y2[1:]):
        w = math.hypot(13 - xe((y0 + y1) / 2), 2.55 * (13 - xe((y0 + y1) / 2)) / 2.55); k = max(1, round(w / (.55 if not L else 1.2))); u = np.r_[0, (np.arange(1, k) + r.uniform(-.28, .28, k - 1)) / k, 1]; q1 += [(pt(y0, a), pt(y0, b), pt(y1, b), pt(y1, a)) for a, b in zip(u[:-1], u[1:])]
    ks = np.repeat(np.array([r.uniform(.72, 1.) * A(1, r.uniform(.93, .99), r.uniform(.8, .95)) for _ in q1]), 4, 0); quads(m, q1, 'stucco' if not L else 'llis', lambda P: np.clip(np.array(SILLAR) * ks, 0, 1))
    quads(m, malla([[(V2X + (13 - V2X) * u, y, V3Z * u) for u in np.linspace(0, 1, 4 if not L else 2)] for y in np.linspace(13.7, YC, 6 if not L else 3)]), 'stucco', cc)
    ze = [V3Z * (1 - (xe(y) - V2X) / (13 - V2X)) for y in Y2]; quads(m, malla([[(13, y, z), (13, y, -6.15)] for y, z in zip(Y2, ze)] + [[(13, y, V3Z), (13, y, -6.15)] for y in (15, 16.6, YC)]), 'stucco', cc); quads(m, [((13, -.6, 0), (13, -.6, -.4), (13, 11.5, -.4), (13, 11.5, 0)), ((13, 10.7, 0), (13, 10.7, -6.15), (13, 11.5, -6.15), (13, 11.5, 0))], 'masonry', cr)
    # coronacion ondulada: moldura por delante, cubierta de losa y trasdos
    X = np.unique(np.concatenate([np.linspace(JX, XW - 2.5, m.q(8, 4)), np.linspace(XW - 2.5, XW + 2.5, m.q(15, 7)), np.linspace(XW + 2.5, 4.4, m.q(8, 4)), [CX - AP * T8]])); f = ona(X); cm = piedra(hexc('#dccdb4'), .14, .6)
    pr = (CORN if not L else [(0, -.44), (.27, -.13), (.27, .03), (0, .09)]) + [(-.8, .09), (-.8, -.5)]; quads(m, malla([[(x, y + b, a) for x, y in zip(X, f)] for a, b in pr]), 'stucco', cm)
    quads(m, [((b, 14.5, -.8), (a, 14.5, -.8), (a, u - .5, -.8), (b, v - .5, -.8)) for a, b, u, v in zip(X[:-1], X[1:], f[:-1], f[1:])], 'stucco', tono(np.array(FAC) * .85, .1, YC, .3))
    for dx, h in ((-2.47, 1.), (0, 1.12), (2.47, 1.)): pinaculo(m, XW + dx, float(ona(XW + dx)) + .06, -.25, h)
    roseton(m)
    if L:
        no = [(XW - 2.4, XW + 2.4, YR - 2.4, YR + 2.4), (-6.9, 3.9, -1, 9.8), *TRO]; o = dict(h=.42, z=.03, lay='llis'); carreus(m, -12.2, JX - .2, 1.2, YC - .8, .62, col, **o); carreus(m, JX + .3, 12.0, .8, 13.4, .58, col, no, **o); carreus(m, JX + .3, V2X - .2, 13.4, YC - .8, .62, col, no, **o); r = m.rng
        for j in range(17): w = r.uniform(.1, .26); y = 8 + j * .6 + r.uniform(-.12, .12); fina(quads)(m, [((JX - w, y, .03), (JX + w * .7, y, .03), (JX + w, y + .56, .03), (JX - w * .7, y + .56, .03))], 'llis', np.array(FAC) * r.choice([.34, .42, .5, .6]) * A(1, .93, .86))
        regalims(m, col, [(-4.9, float(ona(-4.9)) - .4, 4.4, .55, .6), (-7.2, YC - .4, 11, .75, .62), (4.8, 16, 7.4, .8, .36), (9.2, 17.7, 3.2, .4, .3)], .02);
        cadena(m, -13, -.6, YC - .46, .36, .66, .55, SILLAR, 1, .7); cadena(m, 13, -.6, 11.4, .4, .9, .5, np.array(SILLAR) * .85, -1, 0)
        [fina(relleno)(m, np.array([(x - .13, y - .4), (x - .13, y + .4), (x + .13, y + .4), (x + .13, y - .4)]), .05, 'matte', NEGRE, suau=(0, -1, 0)) for x, y in ((-10.24, 10.6), (8.67, 10.6), (-10.2, 3.1), (8.8, 3.1))]
    else:
        for x, y, s in ((-10.24, 10.6, 1), (8.67, 10.6, 1), (-10.2, 3.1, 1.2), (8.8, 3.1, 1.2)): caixa(m, (x, y, .0), (.2 * s, .66 * s, .14), 'matte', ch=0, faces='xXyYZ', col=NEGRE); fina(quads)(m, [((x - .24 * s, y - .5 * s, .027), (x + .22 * s, y - .47 * s, .027), (x + .26 * s, y + .5 * s, .027), (x - .22 * s, y + .46 * s, .027))], 'stucco', np.minimum(np.array(FAC) * 1.06, 1))
        trozos(m, -13, -.6, YC - .46, .36, .66, .38, 'stucco', SILLAR, 1, .03, .8)
        no = [(XW - 2.3, XW + 2.3, YR - 2.3, YR + 2.3), (-5.2, 2., -1, 9.6), *hp, (JX - .15, JX + .2, 0, 20), *TRO, *((x - .6, x + .6, y - .65, y + .65) for x, y in ((-10.24, 10.6), (8.67, 10.6), (-10.2, 3.1), (8.8, 3.1)))];
        carreus(m, 4.45, 5.2, 9.2, 15.9, .02, lambda P: col(P) * A(.8, .58, .48), h=.2, z=.03); regalims(m, col, [(x, float(ona(x)) - .45 if x > JX else YC - .45, l, w, f) for x, l, w, f in ((-4.9, 4.4, .55, .62), (-4.5, 2.4, .3, .4), (-7.2, 11.5, .7, .62), (-6.9, 5, .5, .4), (-11.2, 2.4, .3, .3), (-9.3, 1.6, .25, .26), (-3.2, 1.5, .25, .3), (1.1, 2, .3, .34), (2.7, 3, .3, .3), (6.2, 3.2, .35, .28), (9.2, 3.2, .35, .28))] + [(4.8, 15.8, 7.4, .75, .3), (XW - .9, 10.8, 2.6, .26, .24), (XW + .8, 10.75, 2.0, .22, .2), (-10.24, 10.2, 1.6, .16, .26), (8.67, 10.2, 1.8, .16, .26), (8.8, 2.6, 1.6, .16, .2)])
        y = 7.2; r = m.rng  # cicatriz de la junta con el Comunidor: ripio que asoma
        while y < YC - .5: h = r.uniform(.16, .34); w = r.uniform(.16, .5) * (.5 + .5 * min(1, (y - 6) / 7)); caixa(m, (JX + r.uniform(-.2, .24), y, 0), (w, h, .07), 'stucco', ch=0, faces='xXyZ', col=np.clip(np.array(FAC) * r.choice([.3, .42, .6, .8, 1.08]) * A(1, .93, .86), 0, 1)); y += h * r.uniform(.9, 1.35)
        y = -.6
        while y < 11.4: h = r.uniform(.24, .46); w = r.uniform(.35, 1.05); caixa(m, (13 - w / 2 + .012, y + h / 2, -.02), (w + .025, h - .03, .1), 'stucco', ch=0, faces='xXyZ', col=np.clip(np.array(SILLAR) * r.uniform(.66, 1.0) * A(1, r.uniform(.92, 1), r.uniform(.8, 1)), 0, 1)); y += h
def pinaculo(m, x, y, z, k=1., col=GRIS, n=None):
    n = n or m.q(9, 5); p = [(.36, -.3), (.36, .1), (.24, .18), (.18, .52), (.12, .66), (.25, .78), (.285, .92), (.21, 1.09), (0, 1.19)] if not m.lod else [(.36, -.3), (.2, .55), (.14, .68), (.29, .92), (0, 1.2)]
    with m.at(x, y, z, sc=k): m.lathe(p, n, 'stucco', sharp=.9, col=col)
def roseton(m):
    L = m.lod; cr = piedra(hexc('#d9bd98'), .1, .5); g = hexc('#5b5e60')
    if not L:
        t = np.linspace(0, TAU, 33); c, s = np.cos(t), np.sin(t); k = 2.6 / np.maximum(np.abs(c), np.abs(s)); col = tono(FAC, .045, YC + .1, .24, 1.3, .1, taques=[(XW, 10.2, 1.5, .8, .22, np.array(FAC) * A(.52, .43, .37))])
        quads(m, malla([[(XW + a * (1.95 + (b - 1.95) * u), YR + d * (1.95 + (b - 1.95) * u), 0) for a, d, b in zip(c, s, k)] for u in (0, .5, 1)])[:, ::-1], 'obra0', col)
    with m.at(XW, YR, 0, rx=math.pi / 2):
        P = [(2.14, 0), (2.14, .12), (2.06, .2), (1.76, .2), (1.7, .13), (1.62, .12), (1.58, .16), (1.44, .16), (1.38, .06), (1.36, -.4)] if not L else [(2.14, 0), (2.1, .16), (1.4, .16), (1.36, .05)]
        for a, b in zip(P[:-1], P[1:]): m.lathe([a, b], m.q(26, 16), 'stucco', col=hexc('#d9ae7f') if a[1] >= b[1] - .01 or a[0] > 2 else hexc('#bf9063'))
        m.lathe([(1.4, -.36 if not L else .06), (0, -.36 if not L else .06)], m.q(20, 16), 'gloss', sharp=9, col=hexc('#15171a'))
    if L: [quads(m, [((XW + x - .03, YR - h, .075), (XW + x + .03, YR - h, .075), (XW + x + .03, YR + h, .075), (XW + x - .03, YR + h, .075)), ((XW - h, YR + x - .03, .075), (XW + h, YR + x - .03, .075), (XW + h, YR + x + .03, .075), (XW - h, YR + x + .03, .075))], 'matte', g) for x in (-.9, -.45, 0, .45, .9) for h in [math.sqrt(1.33 ** 2 - x * x)]]; return
    for i in range(-4, 5): x = i * .285; h = math.sqrt(1.37 ** 2 - x * x); m.box((XW + x, YR, -.27), (.045, 2 * h, .05), 'paintmetal', ch=0, faces='xXZ', col=g); m.box((XW, YR + x, -.25), (2 * h, .045, .05), 'paintmetal', ch=0, faces='yYZ', col=g)

# ---------------------------------------------------------------- portal
def portal(m):
    L = m.lod; HW, D = 3.45, 3.9; col = tono(PORT, .035, 6.4, .12, 1., .13); U = [(-HW, 0), (-HW, D), (HW, D), (HW, 0)]
    with m.at(-1.65, 0, 0):
        with m.at(0, 0, D):
            r = (-2.15, 2.15, -.6, 5.75); vano(m, 0, 1.72, -.6, 3.75, r if not L else None, .55, .26, .07, 'stucco', col, 'stucco', piedra(BLANC, .04), None if not L else 'matte', NEGRE, 14 if not L else 7, alf=False); muro(m, -HW, HW, -.6, 6.1, 1.1 if not L else 2.3, 'stucco', col, [r] if not L else [])
            if not L:
                for s in (-1, 1):
                    pilastra(m, s * 2.45, .44, .05, 5.95, .11, 'stucco', col); m.box((s * 2.45, 5.92, .07), (.56, .16, .2), 'stucco', ch=0, faces='xXyYZ', col=BLANC); m.box((s * 2.45, .25, .07), (.54, .6, .18), 'stucco', ch=0, faces='xXYZ', col=GRIS)
                    m.box((s * 1.87, 3.72, .06), (.42, .16, .24), 'stucco', ch=0, faces='xXyYZ', col=BLANC); pilastra(m, s * 3.31, .28, .05, 5.95, .07, 'stucco', col)
                m.box((0, 3.72, -.3), (3.46, .14, .12), 'paintwood', ch=0, faces='yYzZ', col=FUSTA); [m.rod((1.7 * math.cos(a), 3.75 + 1.7 * math.sin(a), -.3), (0, 3.75, -.3), .022, 4, 'paintmetal', caps=False, col=FERRO) for a in np.linspace(.35, np.pi - .35, 7)]
        for s, ry in ((1, math.pi / 2), (-1, -math.pi / 2)):
            with m.at(s * HW, 0, 0, ry=ry):
                x0, x1 = (-D, 0) if s > 0 else (0, D); xc = -1.6 * s; r = (xc - 1.05, xc + 1.05, -.6, 3.4); vano(m, xc, .62, -.6, 2.35, r if not L else None, .4, .14, .05, 'stucco', col, 'stucco', piedra(BLANC, .04), None if not L else 'matte', NEGRE, 8 if not L else 4, alf=False, rcol=np.array(PORT) * .6); muro(m, x0, x1, -.6, 6.1, 1.1 if not L else 2.3, 'stucco', col, [r] if not L else [])
                if not L: h, _ = arco(xc, .62, -.6, 2.35, 8); k = [min(.75 / max(abs(x - xc), 1e-9), .7 / max(y - 2.35, 1e-9)) for x, y in h]; quads(m, [q[::-1] for q in tira(h, np.array([(xc + (x - xc) * i, 2.35 + (y - 2.35) * i if y > 2.35 else y) for (x, y), i in zip(h, k)]), -.41, -.41)], 'stucco', np.array(PORT) * .28)
                if not L: [m.box((xc + e * .72, 2.33, .05), (.26, .12, .18), 'stucco', ch=0, faces='xXyYZ', col=BLANC) for e in (-1, 1)]
        cor = [(0, 5.93), (.07, 5.97), (.07, 6.08), (.1, 6.2), (.19, 6.35), (.34, 6.47), (.5, 6.53), (.5, 6.66), (.58, 6.71), (.58, 6.86)] if not L else [(0, 6.05), (.5, 6.5), (.58, 6.86)]
        corre(m, U, cor, 'stucco', lambda P: piedra(hexc('#f3e4c6'), .06, .8)(P) * (1 - .2 * np.clip((P[:, 1] - 6.6) / .25, 0, 1) * (.6 + .4 * ruido(P, .5)))[:, None], seg=1.8 if not L else 99); corre(m, U, [(.58, 6.86), (.6, 6.92), (-.1, 7.02)], 'stucco', piedra(hexc('#c49877'), .2, .5), seg=1.8 if not L else 99)
        # peto: remate con bajadas curvas entre las esquinas y el escudo
        e, g = HW - .02, .3; X = np.array([-e, -2.74, -2.6, -2.35, -2.0, -1.2, -1.05, 1.05, 1.2, 2.0, 2.35, 2.6, 2.74, e] if not L else [-e, -2.74, -2.3, 2.3, 2.74, e]); h = lambda x: 8.25 if abs(x) >= 2.74 else 7.65 + .6 * max(0, (abs(x) - 1.95) / .8) ** 2 if abs(x) > 1.1 or L else 7.88; ct = lambda P: piedra(hexc('#fdf5e6'), .04)(P) * (1 - .15 * np.clip((P[:, 1] - 7.35) / .3, 0, 1) * (.5 + .5 * ruido(P, .4)))[:, None]
        z = D - .02; quads(m, malla([[(x, 6.9, z) for x in X], [(x, h(x), z) for x in X], [(x, h(x), z - g) for x in X], [(x, 6.9, z - g) for x in X]]), 'stucco', ct)
        for s in (-1, 1): a = [(s * e, 6.9, 0), (s * e, 6.9, z), (s * e, 7.65, z - .75), (s * e, 7.65, 0)]; b = [(x - s * g, y, w) for x, y, w in a]; q = [a, [b[1], b[0], b[3], b[2]], [a[3], a[2], b[2], b[3]]]; quads(m, q if s < 0 else [p[::-1] for p in q], 'stucco', ct); m.box((s * (e - .35), 7.6, z - .37), (.7, 1.34, .76), 'stucco', ch=0, faces='xXzYZ', col=np.array(hexc('#fdf5e6')) * .96); pinaculo(m, s * (e - .35), 8.26, z - .36, .66, BLANC)
        quads(m, [((-e, 7.0, z), (e, 7.0, z), (e, 7.06, 0), (-e, 7.06, 0))], 'terracotta', (.85, .8, .75))
        with m.at(0, 8.55, D - .17, sc=1.12): escudo(m, 0, 0, 0)
        if L: return
        d = np.array(PORT) * .28; quads(m, [((-HW, .08, D + .02), (HW, .08, D + .02), (HW, .08, 0), (-HW, .08, 0))], 'tilefloor', (.6, .55, .5)); quads(m, [((-3.05, 5.9, 0), (3.05, 5.9, 0), (3.05, 5.9, D - .5), (-3.05, 5.9, D - .5))], 'stucco', d)  # interior del nartex, en penumbra
        W = [((-3.05, 0, D - .5), (-3.05, 0, 2.3), (-3.05, 6, 2.3), (-3.05, 6, D - .5)), ((-3.05, 0, .9), (-3.05, 0, 0), (-3.05, 6, 0), (-3.05, 6, .9)), ((-3.05, 3, 2.3), (-3.05, 3, .9), (-3.05, 6, .9), (-3.05, 6, 2.3))]; quads(m, W, 'stucco', d); quads(m, [[(-x, y, w) for x, y, w in p][::-1] for p in W], 'stucco', d)
        quads(m, [((-3.05, 0, .05), (3.05, 0, .05), (3.05, 6, .05), (-3.05, 6, .05))], 'stucco', d); [m.box((s * .72, 2.05, .13), (1.4, 4.1, .1), 'planks', ch=0, faces='xXYZ', col=FUSTA) for s in (-1, 1)]; [m.box((s * .72, y, .2), (1.36, .1, .06), 'steel', ch=0, faces='yYZ', col=(.25, .22, .2)) for s in (-1, 1) for y in (.7, 2.1, 3.5)]; m.box((0, 4.22, .16), (3.2, .3, .2), 'rock', ch=0, faces='xXyYZ', col=d)
def escudo(m, x, y, z):
    """Cartela del remate: placa recortada con volutas y medallon."""
    c = np.array(BLANC) * .97; e = [(.92, -.62), (.92, -.42), (.8, -.36), (.86, -.12), (.66, .04), (.6, .3), (.44, .5), (.2, .6), (.1, .78)]; H = np.array([(x - a, y + b) for a, b in e] + [(x + a, y + b) for a, b in e[::-1]]); f, g = z + .1, z - .12
    relleno(m, H, f, 'stucco', c); quads(m, tira(H, H, f, g), 'stucco', c * .9); quads(m, [((*H[len(H) - 1 - i], g), (*H[i], g), (*H[i + 1], g), (*H[len(H) - 2 - i], g)) for i in range(len(H) // 2)], 'stucco', c * .85)
    if m.lod: return
    with m.at(x, y + .06, f, rx=math.pi / 2):
        for a, b in (((.46, 0), (.44, .1)), ((.44, .1), (.34, .1)), ((.34, .1), (.3, .02)), ((.3, .02), (0, .07))): m.lathe([a, b], 14, 'stucco', col=c if b[0] else c * A(.86, .78, .62))
    for s in (-1, 1):
        t = np.linspace(0, 5.2, 11); m.tube([(x + s * (.62 + (.23 - .038 * a) * math.cos(a + 2.2)), y - .2 + (.23 - .038 * a) * math.sin(a + 2.2), f + .02) for a in t], np.linspace(.07, .045, 11), 4, 'stucco', caps=False, col=c)

# ---------------------------------------------------------------- torre del Comunidor
def comunidor(m):
    L = m.lod; D = 7.16; R = [(-13, -D), (-13, 0), (JX, 0), (JX, -D)]; dt = np.array(FAC) * A(.98, .97, .97); col = tono(dt, .09, 23.4, .34, 1.2, 0, taques=[(-10.15, 22.4, 3, .5, .3, np.array(FAC) * .74)]); s = 1.2 if not L else 9
    corre(m, R[1:3], [(0, YC), (0, 20.6), (0, 21.9), (0, 22.6), (0, 23.4)] if not L else [(0, YC), (0, 20.6), (0, 22.5), (0, 23.4)], 'llis', col, seg=.95 if not L else 1.9)
    cf = tono(np.array(FAC) * A(.9, .86, .8), .12, 23.4, .3, 2.5, .1)
    with m.at(-13, 0, 0, ry=-math.pi / 2): muro(m, -D, 0, -.6, 23.4, 1.8 if not L else 2.4, 'obra', cf, py=1.7 if not L else 2.7); carreus(m, -D + .1, -.9, .6, 22.5, .44 if not L else .5, cf, h=.4 if not L else .5, z=.022 if not L else .03, lay='stucco' if not L else 'llis')  # flanco norte
    cm = piedra(hexc('#d3b7a4'), .2, .5); corre(m, R[2:], [(0, y) for y in (np.linspace(13.5, 23.4, 7) if not L else (13.5, 17.4, 19, 21.4, 23.4))], 'masonry', cm, seg=s); corre(m, [R[3], R[0]], [(0, y) for y in (np.linspace(13.5, 23.4, 7) if not L else (13.5, 17.4, 19, 21.4, 23.4))], 'masonry', cm, seg=s); quads(m, [((-12.5, -.6, -D), (-13, -.6, -D), (-13, 13.5, -D), (-12.5, 13.5, -D))], 'stucco', cf)  # fabrica vista sobre la nave
    corre(m, [(-12.4, -D), *R[:3], (JX, -.8)], [(a, YC + b) for a, b in (CORN if not L else [(0, -.44), (.27, -.13), (0, .09)])], 'stucco', piedra(TORRAT, .16, .6), seg=2.9 if not L else 9)
    cp = piedra(hexc('#edcbae'), .12, .6); corre(m, R, [(0, 23.3), (.06, 23.34), (.1, 23.5), (.24, 23.62), (.28, 23.66), (.28, 23.84), (.05, 23.92), (.05, 24.72), (.11, 24.74), (.11, 24.85), (-.32, 24.85), (-.32, 24.1)] if not L else [(0, 23.3), (.28, 23.62), (.28, 23.84), (.05, 23.92), (.05, 24.85), (-.32, 24.85), (-.32, 24.1)], 'stucco', cp, True, s * 1.4)
    tapa(m, R, 24.12, 'terracotta', (.8, .75, .7))
    if not L:
        for x in (-13, JX):
            for z in (0, -D): sx, sz = (1 if x < -10 else -1), (-1 if z == 0 else 1); m.box((x + sx * .5, 24.87, z + sz * .12), (1.24, .16, .5), 'stucco', ch=0, faces='xXzZY', col=SILLAR); m.box((x + sx * .12, 24.86, z + sz * .62), (.5, .14, .9), 'stucco', ch=0, faces='xXzZY', col=SILLAR)
        trozos(m, -13, YC + .1, 22.3, .55, .95, .36, 'stucco', SILLAR, 1, .03, .8); trozos(m, JX, YC + .1, 22.3, .55, .95, .36, 'stucco', SILLAR, -1, .03); regalims(m, col, [(-11.9, 23.3, 1.6, .4, .3), (-10.6, 23.3, 1.1, .35, .3), (-9.0, 23.3, 1.9, .4, .32), (-8.1, 23.3, 1.2, .3, .3)], .014)
        for i in range(7): caixa(m, (-12.3 + i * .72 + m.rng.uniform(-.2, .2), 22.55 + m.rng.uniform(-.16, .16), .0), (m.rng.uniform(.4, .9), m.rng.uniform(.14, .3), .05), 'stucco', ch=0, faces='xXyYZ', col=np.array(SILLAR) * m.rng.uniform(.75, 1))
    else:
        cadena(m, -13, YC + .1, 22.3, .55, .95, .5, SILLAR, 1, .8); cadena(m, JX, YC + .1, 22.3, .55, .95, .5, SILLAR, -1, 0)
    fina(rellotge)(m, -10.15, 19.8); gabia(m, -10.15, 24.1, -D / 2)
def rellotge(m, x, y):
    L = m.lod
    with m.at(x, y, 0, rx=math.pi / 2):
        P = [(1.36, 0), (1.36, .1), (1.28, .17), (1.12, .17), (1.05, .1), (1.02, .04)] if not L else [(1.36, 0), (1.3, .15), (1.02, .06)]
        for a, b in zip(P[:-1], P[1:]): m.lathe([a, b], m.q(28, 16), 'stucco', col=hexc('#e6c494'))
        m.lathe([(1.03, .045), (0, .045)], m.q(28, 16), 'matte', sharp=9, col=(1, 1, .97), em=.3)
        if not L: m.lathe([(1.0, .062), (.95, .062)], 28, 'matte', col=(.02, .02, .025)); m.lathe([(.64, .062), (.62, .062)], 28, 'matte', col=(.02, .02, .025))
    k = dict(ch=0, faces='Z', col=(.015, .015, .02))
    for i in range(12):  # numeros romanos: grupos de trazos
        with m.at(x, y, .065 if not L else .1, rz=-i * TAU / 12):
            n = (3, 1, 2, 3, 3, 2, 3, 4, 5, 3, 2, 3)[i] if not L else 1; [m.box(((j - (n - 1) / 2) * .055, .79, 0), (.03 if n > 1 else .045 if not L else .09, .23, .01), 'matte', **k) for j in range(n)]
    z = .085 if not L else .13
    for a, l, w in ((-106, .5, .085), (-198, .8, .06)):
        with m.at(x, y, z, rz=math.radians(a)): m.box((0, l / 2 - .08, 0), (w, l + .16, .02), 'matte', **k)
def gabia(m, x, y, z):
    """Jaula de forja de la campana: ocho pies, corona con bolas, cupulita calada y veleta."""
    L = m.lod; k = dict(layer='paintmetal', col=FERRO); V = lambda r, i, h: (r * math.sin((i + .5) * TAU / 8), h, r * math.cos((i + .5) * TAU / 8))
    with m.at(x, y, z):
        m.box((0, .62, 0), (3.5, 1.26, 3.5), 'masonry', ch=0, faces='xXzZY', col=hexc('#c98f68')); m.box((0, 1.3, 0), (3.75, .14, 3.75), 'terracotta', ch=0, faces='xXyYzZ', col=(.75, .7, .66)); y0, r0, r1 = 1.36, 1.55, 1.42
        for i in range(8):
            m.rod(V(r0, i, y0), V(r1, i, 5.2), .065 if not L else .085, m.q(5, 3), caps=False, **k)
            if L: continue
            m.rod(V(r0, i, y0), V(r0 * .97, i + 1, 3.05), .02, 3, caps=False, **k); m.rod(V(r0, i + 1, y0), V(r0 * .97, i, 3.05), .02, 3, caps=False, **k); m.rod(V(r1 * 1.03, i, 4.0), V(r1, i + .5, 5.15), .022, 3, caps=False, **k); m.rod(V(r1 * 1.03, i + 1, 4.0), V(r1, i + .5, 5.15), .022, 3, caps=False, **k); m.tube([V(r1 + .02, i, 4.45), V(r1 + .2, i, 4.62), V(1.84, i, 5.1)], .035, 3, caps=False, **k)
        for h, r, w in ((3.05, 1.5, .1), (y0 + .12, 1.56, .1), (4.0, 1.46, .07)) if not L else ((3.05, 1.5, .12),): m.lathe([(r + .03, h - w / 2), (r + .03, h + w / 2), (r - .03, h + w / 2), (r - .03, h - w / 2), (r + .03, h - w / 2)] if not L else [(r, h - w), (r, h + w)], 8, a0=TAU / 16, a1=TAU + TAU / 16, sharp=.3, **k)
        a = dict(a0=TAU / 16, a1=TAU + TAU / 16, sharp=.3); m.lathe([(1.4, 5.08), (1.72, 5.12), (1.9, 5.2), (1.92, 5.56), (1.78, 5.62), (1.4, 5.58), (1.4, 5.08)] if not L else [(1.4, 5.08), (1.9, 5.16), (1.9, 5.6), (1.0, 5.62)], 8, **a, **k)
        for i in range(8):
            with m.at(*V(1.74, i, 5.58)): m.lathe([(.06, 0), (.2, .16), (.07, .36), (.16, .52), (.03, .74), (.015, 1.0)] if not L else [(.2, 0), (.2, .7), (0, .95)], m.q(6, 3), sharp=1.6, **k)
        c = [(.86, 5.56), (.84, 6.2), (.74, 6.9), (.55, 7.4), (.24, 7.72)]
        if L: m.lathe(c, 6, **k)
        else:
            for i in range(8): m.tube([V(r, i, h) for r, h in c], .045, 4, caps=False, **k); [m.rod(V(r, i, h), V(r2, i + 1, h2), .016, 3, caps=False, **k) for (r, h), (r2, h2) in zip(c[:-1], c[1:])]; [m.rod(V(r, i + 1, h), V(r2, i, h2), .016, 3, caps=False, **k) for (r, h), (r2, h2) in zip(c[:-3], c[1:])]
            for r, h in c[:4]: m.torus((0, h, 0), r, .03, 8, 3, 'paintmetal', a0=TAU / 16, a1=TAU + TAU / 16, col=FERRO)
            m.lathe([(.55, 5.6), (.45, 6.5), (0, 7.1)], 6, **k)
        with m.at(0, 4.05, 0): m.lathe([(.62, 0), (.52, .14), (.4, .6), (.32, .95), (.12, 1.08), (0, 1.1)] if not L else [(.62, 0), (.36, .8), (0, 1.1)], m.q(12, 6), 'steel', col=hexc('#b98b45')); m.lathe([(0, .5), (.6, .01)], m.q(8, 4), 'matte', col=NEGRE); m.rod((0, 1.05, 0), (0, 1.3, 0), .05, 4, caps=False, **k) if not L else 0
        m.lathe([(.22, 7.68), (.1, 7.8), (.27, 8.0), (.27, 8.14), (.1, 8.3), (.22, 8.46), (.2, 8.6), (.05, 8.72), (.03, 9.9)] if not L else [(.24, 7.7), (.25, 8.5), (.04, 8.7), (.04, 9.9)], m.q(8, 4), sharp=1.2, **k)
        with m.at(0, 9.05, 0, ry=.5):  # veleta: angel con flecha y cruz
            o = dict(ch=0, faces='xXyYzZ', **k); m.box((-.02, .1, 0), (1.25, .045, .04), **o); m.box((.12, .2, 0), (.3, .5, .05), **o)
            if not L: m.box((.12, .52, 0), (.15, .16, .07), **o); m.quad((-.66, .12, 0), (-.42, -.03, 0), (-.42, .25, 0), (-.66, .12, 0), layer='paintmetal', double=True, col=FERRO); m.quad((.2, .28, 0), (.62, .2, 0), (.68, .55, 0), (.24, .4, 0), layer='paintmetal', double=True, col=FERRO); m.box((0, .9, 0), (.04, .5, .04), **o); m.box((0, .96, 0), (.32, .04, .04), **o)

# ---------------------------------------------------------------- campanario
def campanar(m):
    L = m.lod; O = octo(AP); s = 1.2 if not L else 9; r = m.rng
    corre(m, [*O[3:8], (O[0][0], -.06)], [(0, y) for y in (np.linspace(12.5, YC, 6) if not L else (12.5, YC))], 'stucco', tono(np.array(CREMA) * .9, .1, YC, .3, 1.5, 0), seg=s)  # por detras, bajo la moldura
    corre(m, O, [(a, YC + b) for a, b in (CORN + [(-.3, .12)] if not L else [(0, -.44), (.27, -.13), (.27, .02), (-.3, .12)])], 'stucco', piedra(hexc('#cda883'), .16, .6), True, 3 if not L else 9)
    cp, cf = piedra((1, .97, .93), .08, .5), tono(FUST, .13, 23.7, .28, 1.2, .16, 18.3)  # fuste: panos de mamposteria clara entre cadenas ocres de borde irregular
    for i in range(8):
        a, b = np.array(O[i]), np.array(O[(i + 1) % 8]); Y = np.linspace(YC + .05, 23.7, 9 if not L else 4); n = len(Y); U = np.zeros((n, 6 if not L else 4)); U[:, -1] = 1
        if not L: U[:, 1], U[:, 4] = .2 + r.uniform(-.07, .1, n), .8 + r.uniform(-.1, .07, n); U[:, 2], U[:, 3] = .4, .6
        else: U[:, 1], U[:, 2] = .22, .78
        if not L: Y = Y[:, None] + np.where(np.isin(np.arange(6), (1, 4)), 1, 0) * r.uniform(-.12, .12, (n, 1)) * np.r_[0, np.ones(n - 2), 0][:, None]
        else: Y = np.repeat(Y[:, None], 4, 1)
        P = np.stack([a[0] + (b[0] - a[0]) * U, Y, a[1] + (b[1] - a[1]) * U], -1); Q = malla(P).reshape(n - 1, U.shape[1] - 1, 4, 3); quads(m, Q[:, 1:-1], 'masonry', cp)
        if not L:
            d = nrm(b - a); t = (i * 2) * math.pi / 8; c = (a + b) / 2
            with m.at(c[0], 0, c[1], ry=t): carreus(m, -1.12, 1.12, 18.6, 23.4, -.42 if i in (0, 1, 2, 6, 7) else .1, piedra(hexc('#e9dac2'), .1), h=.3); fina(quads)(m, [((u - a, y, .035), (u + a, y + .02, .035), (u + a * .8, y + b, .035), (u - a, y + b * .9, .035)) for u, y, a, b in zip(r.uniform(-.95, .95, 6), r.uniform(18.8, 23.2, 6), r.uniform(.06, .17, 6), r.uniform(.07, .16, 6))], 'matte', hexc('#3a3029'))
        else:
            c = (a + b) / 2
            with m.at(c[0], 0, c[1], ry=i * math.pi / 4): carreus(m, -1.05, 1.05, 18.6, 23.4, -.42 if i in (0, 1, 2, 6, 7) else .1, piedra(hexc('#e4d2b6'), .09), h=.48, z=.03, lay='llis')
        quads(m, Q[:, [0, -1]], 'stucco', cf)
    m1 = piedra(hexc('#e2c39c'), .16, .5); corre(m, O, [(0, 23.58), (.08, 23.62), (.12, 23.78), (.3, 23.86), (.34, 23.9), (.34, 24.08), (.02, 24.18)] if not L else [(0, 23.6), (.32, 23.86), (.32, 24.08), (0, 24.18)], 'stucco', m1, True, 1.9 if not L else 9)
    for i, (x, z) in enumerate(O):  # mensulas de las aristas
        t = (i * 2 - 1) * math.pi / 8; p = [(0, 22.6), (.3, 22.8), (.25, 23.0), (.42, 23.22), (.46, 23.46), (.36, 23.58), (.6, 23.66), (.64, 24.08), (.3, 24.2)] if not L else [(.05, 22.6), (.4, 23.2), (.62, 23.7), (.62, 24.08), (.2, 24.2)]
        with m.at(x - .12 * math.sin(t), 0, z - .12 * math.cos(t), ry=t): m.lathe(p, m.q(6, 3), 'stucco', -1.9, 1.9, 1.2, col=np.array(hexc('#d9a669')) * (1 if i % 2 else .9))
    corre(m, O, [(-.02, 24.1), (-.02, 24.75), (-.02, 25.45)] if not L else [(-.02, 24.1), (-.02, 25.45)], 'stucco', tono(hexc('#f0dcc0'), .16, 25.4, .22, .6, 0, taques=[(CX + dx, 24.7, .7, .5, .55, FUST) for dx in (-3.6, 1.7, 4.2)]), True, .9 if not L else 9)
    corre(m, O, [(-.02, 25.4), (.06, 25.44), (.1, 25.58), (.2, 25.66), (.2, 25.8), (-.05, 25.9)] if not L else [(0, 25.42), (.2, 25.62), (.2, 25.8), (-.05, 25.9)], 'stucco', m1, True, 1.9 if not L else 9)
    # cuerpo de campanas
    ab = 4.3; hw = ab * T8; cb = tono(CREMA, .07, 31.5, .2, 1.2, .1, 25.9)
    for i in range(8):
        with m.at(CX, 0, -AP, ry=i * math.pi / 4):
            with m.at(0, 0, ab):
                vano(m, 0, .73, 26.02, 30.35, (-hw, hw, 25.8, 31.6), .75, 0, 0, 'stucco', cb, fondo=None if not L else 'matte', fcol=NEGRE, n=8 if not L else 4)
                if L: quads(m, [((-.42, 27.35, .13), (.42, 27.35, .13), (.2, 28.3, .13), (-.2, 28.3, .13))], 'matte', hexc('#36403a')); continue
                for s in (-1, 1): m.box((s * (hw + .78) / 2 + s * .03, 30.2, .0), (hw - .72, .14, .16), 'stucco', ch=0, faces='xXyYZ', col=hexc('#dcc6a0')); pilastra(m, s * (hw - .28), .56, 25.9, 30.14, .035, 'stucco', cb, 2)
            if L: continue
            with m.at(0, 0, 3.12):  # campana con su yugo
                b = 1. if i % 2 == 0 else .8; m.lathe([(.58 * b, 27.3), (.5 * b, 27.42), (.39 * b, 27.85), (.33 * b, 28.18), (0, 28.33)], 9, 'matte', col=hexc('#8fa18c')); m.lathe([(0, 27.7), (.56 * b, 27.32)], 6, 'matte', col=NEGRE); m.box((0, 28.5, 0), (1.5, .16, .16), 'planks', ch=0, col=hexc('#5a4030')); quads(m, [((-.2, 28.55, .12), (.2, 28.55, .12), (.46, 29.75, .12), (-.46, 29.75, .12)), ((-.2, 28.55, .12), (-.46, 29.75, .12), (-.46, 29.75, -.1), (-.2, 28.55, -.1)), ((.46, 29.75, .12), (.2, 28.55, .12), (.2, 28.55, -.1), (.46, 29.75, -.1))], 'planks', hexc('#9a7a5c'))
    if not L: corre(m, octo(2.5), [(0, 25.9), (0, 31.7)], 'stucco', (.05, .04, .032), True); corre(m, octo(3.6)[::-1], [(0, 25.9), (0, 31.7)], 'stucco', (.16, .13, .1), True); tapa(m, octo(3.7), 26.0, 'concrete', (.3, .27, .23)); tapa(m, octo(3.9), 31.3, 'stucco', (.2, .17, .13), True)
    cg = lambda P: piedra(hexc('#e8dbc0'), .12, .6)(P) * (1 - .25 * np.clip(ruido(P * A(1, .3, 1), .5, 9), 0, 1))[:, None]
    corre(m, octo(ab), [(0, 31.5), (.05, 31.53), (.05, 31.7), (.12, 31.76), (.2, 31.9), (.4, 31.98), (.47, 32.02), (.47, 32.3), (.4, 32.36), (-1.4, 32.42)] if not L else [(0, 31.55), (.12, 31.76), (.47, 32.02), (.47, 32.32), (-1.4, 32.42)], 'stucco', cg, True, 1.9 if not L else 9)
    # balaustrada
    B = octo(4.36); cw = piedra(hexc('#e6d9be'), .1, .5); corre(m, B, [(.03, 32.36), (.03, 32.72), (-.04, 32.76), (-.26, 32.76), (-.3, 32.7), (-.3, 32.4)] if not L else [(.03, 32.36), (.03, 33.96), (-.3, 33.96), (-.3, 32.4)], 'stucco', cw, True)
    if L:
        for i in range(8):
            with m.at(CX, 0, -AP, ry=i * math.pi / 4): w = .92; quads(m, [((-w, 32.78, 4.45), (w, 32.78, 4.45), (w, 33.66, 4.45), (-w, 33.66, 4.45))], 'stucco', (.2, .17, .13)); quads(m, [((x - .1, 32.78, 4.48), (x + .1, 32.78, 4.48), (x + .1, 33.66, 4.48), (x - .1, 33.66, 4.48)) for x in (-.72, -.36, 0, .36, .72)], 'stucco', cw)
    else:
        corre(m, B, [(-.26, 33.68), (.0, 33.68), (.06, 33.73), (.06, 33.9), (.02, 33.96), (-.3, 33.96), (-.3, 33.68)], 'stucco', cw, True)
        for i in range(8):
            v, a, b = np.array(B[i]), np.array(B[i - 1]), np.array(B[(i + 1) % 8]); e = .82; q = [v + nrm(a - v) * e, v, v + nrm(b - v) * e]; corre(m, q, [(.04, 32.7), (.04, 33.7)], 'stucco', CREMA); corre(m, q[::-1], [(.3, 32.7), (.3, 33.7)], 'stucco', CREMA)
            with m.at(CX, 0, -AP, ry=i * math.pi / 4):
                g = 4.36 * T8 - e; quads(m, [((s * g, 32.7, 4.4), (s * g, 32.7, 4.06), (s * g, 33.7, 4.06), (s * g, 33.7, 4.4))[::s] for s in (-1, 1)], 'stucco', CREMA)
                for j in range(5):
                    with m.at((j - 2) * .38, 32.74, 4.23): m.lathe([(.1, 0), (.135, .32), (.06, .68), (.11, .95)], 5, 'stucco', sharp=9, col=hexc('#ecdfc6'))
    for i, (x, z) in enumerate(octo(4.2)): pinaculo(m, x, 33.94, z, .92, hexc('#e6d9be'), m.q(6, 4))
    # tambor, cupula y Virgen
    ct = tono(hexc('#f1e2c6'), .1, 36.2, .2, 1.0, .2, 32.4); corre(m, octo(3.15), [(0, 32.4), (0, 33.8), (0, 35), (0, 36.05)] if not L else [(0, 32.4), (0, 36.05)], 'stucco', ct, True, 1.4 if not L else 9)
    corre(m, octo(3.15), [(0, 35.95), (.07, 36.0), (.07, 36.18), (.3, 36.34), (.33, 36.38), (.33, 36.62), (-.38, 36.78), (-.38, 37.42), (-.3, 37.46), (-.3, 37.58), (-.82, 37.72), (-.95, 37.8)] if not L else [(0, 36.0), (.33, 36.38), (.33, 36.62), (-.38, 36.78), (-.32, 37.55), (-.85, 37.75)], 'stucco', cg, True, 1.4 if not L else 9)
    for i in range(8):
        with m.at(CX, 34.95, -AP, ry=i * math.pi / 4):
            if L: relleno(m, np.array([(math.sin(t) * .45, math.cos(t) * .45) for t in np.arange(8) * TAU / 8 + TAU / 16]), 3.18, 'stucco', hexc('#d3b88c')); relleno(m, np.array([(math.sin(t) * .3, math.cos(t) * .3) for t in np.arange(8) * TAU / 8 + TAU / 16]), 3.22, 'matte', NEGRE); continue
            for s in (-1, 1): caixa(m, (s * 1.13, -.6, 3.16), (.34, 3.3, .07), 'stucco', ch=0, faces='xXZ', col=hexc('#f1e2c6'))
            with m.at(0, 0, 3.15, rx=math.pi / 2): m.lathe([(.46, 0), (.46, .08), (.34, .08), (.3, .02)], 12, 'stucco', col=hexc('#d3b88c')); m.lathe([(.32, .025), (0, .025)], 12, 'matte', col=NEGRE)
    f = [(2.36, 37.7), (2.02, 38.05), (1.74, 38.55), (1.52, 39.15), (1.38, 39.85)] if not L else [(2.36, 37.7), (1.74, 38.55), (1.38, 39.85)]; corre(m, octo(1.), [(a - 1, y) for a, y in f + [(1.46, 39.9), (1.46, 40.02), (1.36, 40.06)]], 'stucco', cg, True)
    with m.at(CX, 0, -AP, ry=math.pi / 8): m.lathe([(1.42, 40.04), (1.36, 40.3), (1.16, 40.65), (.86, 40.92), (.5, 41.08), (0, 41.14)] if not L else [(1.42, 40.04), (1.1, 40.72), (.4, 41.1)], m.q(16, 8), 'stucco', sharp=9, col=hexc('#ebe0c8'))
    verge(m)
def verge(m):
    c = hexc('#ece6d8'); L = m.lod
    with m.at(CX, 41.05, -AP):
        if L: m.lathe([(.55, 0), (.5, .55), (.42, 1.5), (.36, 2.3), (.1, 2.5), (.2, 2.75), (0, 3.05)], 6, 'stucco', sharp=9, col=c)
        else:
            m.lathe([(.62, 0), (.62, .16), (.5, .22), (.5, .36)], 8, 'stucco', col=c)
            for i in range(5): t = i * TAU / 5 + .3; m.ball((.36 * math.sin(t), .5, .36 * math.cos(t)), .2, 6, 3, 'stucco', (1.1, .8, 1.1), col=c)  # nubes
            Z = np.linspace(0, 1, 9); th = np.linspace(0, TAU, 15); y = .45 + 2.0 * Z; w = np.interp(Z, [0, .1, .35, .6, .75, .88, .96, 1], [.42, .4, .34, .33, .37, .34, .2, .12]); fold = 1 + .09 * np.sin(th * 6)[None] * np.clip(1.1 - Z, .15, 1)[:, None]  # tunica con pliegues
            P = np.stack([(w[:, None] * fold) * np.sin(th) + .05 * np.sin(Z * 3)[:, None], np.broadcast_to(y[:, None], (9, 15)), (w[:, None] * fold) * np.cos(th) * .8], -1); m.grid(P, 'stucco', closeu=True, col=c)
            m.ball((.03, 2.62, .03), .17, 9, 7, 'stucco', (.9, 1.15, .95), col=c); G = np.stack([np.stack([r * np.sin(th[2:13] + 0) , np.full(11, h), r * np.cos(th[2:13]) * .9 - .02], -1) for r, h in ((.385, 1.15), (.4, 1.8), (.3, 2.3), (.225, 2.62), (.17, 2.82), (.03, 2.88))]); m.grid(G, 'stucco', col=np.array(c) * .95)  # velo
            for s in (-1, 1): m.tube([(s * .33, 2.12, .02), (s * .37, 1.8, .2), (s * .06, 1.92, .37)], [.1, .1, .07], 6, 'stucco', col=c)
            t = np.linspace(-2.6, 2.6, 9); m.tube([(.52 * math.sin(a), .62 - .2 * math.cos(a), .3) for a in t], .035 + .035 * np.cos(t / 1.8), 5, 'stucco', col=np.array(c) * .9)  # luna
        with m.at(0, 2.78, -.12, rx=math.pi / 2): m.torus((0, 0, 0), .4, .028 if not L else .04, m.q(16, 8), m.q(4, 3), 'steel', col=(.3, .28, .25))
        m.rod((.42, -.2, -.35), (.42, 8.4, -.35), .035 if not L else .05, m.q(5, 3), 'steel', r2=.018 if not L else .035, caps=False, col=(.2, .2, .22)); m.ball((.42, 8.45, -.35), .05, 5, 4, 'steel') if not L else 0

# ---------------------------------------------------------------- naves, abside y cubiertas
def teulat(m, a, b, c, d, nu, nv):
    """Faldon: a-b alero (de izquierda a derecha visto desde fuera), d-c cumbrera."""
    a, b, c, d = (A(*p) for p in (a, b, c, d)); nu, nv = (nu, nv) if not m.lod else (1, 1); G = [[(a + (b - a) * u) * (1 - v) + (d + (c - d) * u) * v for u in np.linspace(0, 1, nu + 1)] for v in np.linspace(0, 1, nv + 1)]; quads(m, malla(G), 'teja', piedra((.98, .9, .82), .13, 2.2))
def nau(m):
    L = m.lod; NX0, NX1, NZ, NS = -7.4, 4.5, -31., AZ1; s = 1.6 if not L else 40; cn = tono(hexc('#ecd0b2'), .17 if not L else .1, 16.6, .42 if not L else .2, 3.4, .16); ctf = (-14.9, -21.5, -28.3); cm = piedra((1, .87, .7), .14, .6)
    ca = tono(np.array(FAC) * A(.9, .86, .8), .13, 18, .35, 2.4, .14)
    # flanco norte: muro alto y liso con contrafuertes y ventanucos
    with m.at(-12.6, 0, 0, ry=-math.pi / 2):
        F = [(z - .75, z + .75, 11.7, 14.0) for z in (-11.6, -18.2, -24.8)] if not L else []
        muro(m, NZ, -7.1, -.6, 16.6, 2.1 if not L else 3.4, 'stucco', cn, F, py=1.7 if not L else 3.4, mx=[-7.6, NZ + .5, *(z + d for z in ctf for d in (-1.05, -.55, .55, 1.05))] if not L else [-8], my=[13.2, 14.2, 15.9] if not L else [])
        for z in (-11.6, -18.2, -24.8): vano(m, z, .38, 12.2, 13.2, (z - .75, z + .75, 11.7, 14.0) if not L else None, .4, .16, .04, 'stucco', cn, 'stucco', np.array(FAC) * .95, n=6 if not L else 2)
        for z in ctf:
            h, w, d = 13.2, .55, .55; quads(m, [((z - w, -.6, d), (z + w, -.6, d), (z + w, h, d), (z - w, h, d)), ((z + w, -.6, d), (z + w, -.6, 0), (z + w, h, 0), (z + w, h, d)), ((z - w, -.6, 0), (z - w, -.6, d), (z - w, h, d), (z - w, h, 0)), ((z - w, h, d), (z + w, h, d), (z + w, h + .9, 0), (z - w, h + .9, 0)), ((z + w, h, d), (z + w, h, 0), (z + w, h + .9, 0), (z + w, h + .9, 0)), ((z - w, h, 0), (z - w, h, d), (z - w, h + .9, 0), (z - w, h + .9, 0))], 'stucco', cn)
        if not L: regalims(m, cn, [(x, 16.4, l, w, f) for x, l, w, f in ((-29.6, 5, .5, .35), (-27, 7.5, .7, .3), (-23.2, 4.5, .5, .35), (-20, 8, .6, .3), (-17.6, 5.5, .5, .35), (-13.4, 9, .8, .28), (-9.4, 5, .5, .35), (-8, 7, .5, .25))], lay='stucco'); carreus(m, -30.8, -7.3, 1, 16, .62, cn, F, h=.36)
        if not L: m.rod((-16.6, 0, .1), (-16.6, 16.4, .1), .07, 5, 'steel', caps=False)
    corre(m, [(-12.6, NZ), (-12.6, -7.1)], [(0, 16.5), (.12, 16.56), (.12, 16.75), (-.35, 16.8), (-.35, 16.3)] if not L else [(.1, 16.56), (.1, 16.78), (-.35, 16.8)], 'stucco', piedra(MOLD, .15, .8), seg=4 if not L else 40)
    teulat(m, (-12.4, 16.35, NZ - .12), (-12.4, 16.35, -7.1), (NX0, 17.3, -7.1), (NX0, 17.3, NZ - .12), 6, 1)
    # flanco sur sobre el anexo: mamposteria con alero de teja
    with m.at(12.9, 0, 0, ry=math.pi / 2):
        muro(m, 6.1, -NS, 10.9, 15.0, 2.4 if not L else 5, 'masonry', cm, py=1.4 if not L else 2.1)
        for z in (12, 20, 28): m.box((z, 13.4, .0), (.55, .75, .06 if not L else .12), 'matte', ch=0, faces='Z', col=NEGRE); m.box((z, 13.4, -.0), (.8, 1.0, .04), 'stucco', ch=0, faces='xXyYZ', col=SILLAR) if not L else 0
    corre(m, [(12.9, -6.1), (12.9, NS)], [(0, 14.9), (.3, 15.02), (.34, 15.1), (.34, 15.2)], 'terracotta', piedra((1, .9, .8), .15), seg=4 if not L else 40); teulat(m, (13.25, 15.2, -6.1), (13.25, 15.2, NS - .12), (NX1, 17.2, NS - .12), (NX1, 17.2, -6.1), 7, 2)
    o = dict(h=.34 if not L else .7, z=.022 if not L else .03, lay='stucco' if not L else 'llis')
    for a, b, z, f, g, d in ((7.4, 12.6, NZ, 17.3, 16.32, .5), (-12.9, -4.5, NS, 15.28, 17.2, .3)):  # testeros traseros de las naves laterales
        with m.at(0, 0, z, ry=math.pi):
            tp = lambda x: f + (g - f) * (x - a) / (b - a)
            muro(m, a, b, -.6, 17, 2.2 if not L else 4.5, 'obra', ca, mx=[a + .5 if z == NZ else b - .5] * (not L), mapa=lambda G: np.stack([G[..., 0], -.6 + (G[..., 1] + .6) * (tp(G[..., 0]) + .6) / 17.6, G[..., 2]], -1), py=2.2 if not L else 4.4); carreus(m, a + .2, b - .2, .4, 14.6, d, ca, **o)
    quads(m, [((12.9, 14.88, -6.1), (13.25, 14.88, -6.1), (13.25, 15.2, -6.1), (12.9, 15.28, -6.1)), ((13.25, 14.88, NS), (12.9, 14.88, NS), (12.9, 15.28, NS), (13.25, 15.2, NS))], 'terracotta', (.62, .52, .45)); quads(m, [((-12.25, 16.3, NZ), (-12.74, 16.5, NZ), (-12.74, 16.76, NZ), (-12.25, 16.8, NZ))], 'stucco', MOLD)  # testas de los aleros
    # nave central y abside poligonal
    xc, hw = (NX0 + NX1) / 2, (NX1 - NX0) / 2; P = [(NX1, -33.6), (NX1 - 2.4, -37.2), (xc + 1.7, -39.4), (xc - 1.7, -39.4), (NX0 + 2.4, -37.2), (NX0, -33.6)]
    Y = lambda y0, y1, n: [(0, y) for y in (np.linspace(y0, y1, n) if not L else (y0, y1))]
    corre(m, [(NX1, -.8), (NX1, -33.6)], Y(16.8, YN - .1, 2), 'stucco', ca, seg=s * 2); corre(m, [(NX0, -33.6), (NX0, -.8)], Y(16.9, YN - .1, 2), 'stucco', ca, seg=s * 2); corre(m, P, [(0, y) for y in np.linspace(-.6, YN - .1, 10 if not L else 5)], 'obra', ca, seg=s * 1.2)
    for i in range(5):
        a, b = np.array(P[i]), np.array(P[i + 1]); c = (a + b) / 2; d = np.linalg.norm(b - a) / 2 - .15
        with m.at(c[0], 0, c[1], ry=math.atan2(-(b - a)[1], (b - a)[0])): carreus(m, -d, d, .4, YN - .9, .5, ca, [(-1, 1, 8.9, 13.6)] * (0 < i < 4), **o)
    quads(m, [((NX1, -.6, NS + .05), (NX1, -.6, -33.6), (NX1, YN - .15, -33.6), (NX1, YN - .15, NS + .05)), ((NX0, -.6, -33.6), (NX0, -.6, NZ + .05), (NX0, YN - .15, NZ + .05), (NX0, YN - .15, -33.6))], 'stucco', ca)
    corre(m, [(NX1, -.8), *P, (NX0, -.8)], [(a, YN + b) for a, b in ([(0, -.35), (.12, -.3), (.18, -.15), (.34, -.1), (.34, 0)] if not L else [(0, -.3), (.34, -.12), (.34, 0)])], 'terracotta', piedra((1, .92, .82), .15), seg=5 if not L else 40)
    yr = 18.45; e = .34; teulat(m, (NX1 + e, YN, -.8), (NX1 + e, YN, -33.6), (xc, yr, -33.6), (xc, yr, -.8), 8, 2); teulat(m, (NX0 - e, YN, -33.6), (NX0 - e, YN, -.8), (xc, yr, -.8), (xc, yr, -33.6), 8, 2)
    p, o = ingletes([(NX1, -.8), *P, (NX0, -.8)], False); E = np.array([(NX1 + e, -33.6), *(p + o * e)[1:-1], (NX0 - e, -33.6)]); quads(m, [((*(a[0], YN, a[1]),), (b[0], YN, b[1]), (xc, yr, -33.6), (xc, yr, -33.6)) for a, b in zip(E[:-1], E[1:])], 'teja', piedra((.98, .9, .82), .13, 2.2))
    if not L: m.tube([(xc, yr + .02, -.8), (xc, yr + .02, -33.6)], .13, 6, 'terracotta', col=(.95, .85, .78))
    for i in (1, 2, 3):  # ventanas del abside
        a, b = np.array(P[i]), np.array(P[i + 1]); c = (a + b) / 2; t = math.atan2(-(b - a)[1], (b - a)[0])
        with m.at(c[0], 0, c[1], ry=t + 0): fina(vano)(m, 0, .45, 9.5, 12.3, None, .1 if L else -.03, .22, .07 if L else .09, 'stucco', ca, 'stucco', SILLAR, n=3 if L else 6)

# ---------------------------------------------------------------- anexo: capilla del Santissim y sacristias
def fanal(m, x, y, z):
    """Farol de pared con brazo; mira a +X."""
    k = dict(layer='paintmetal', col=FERRO); L = m.lod
    with m.at(x, y, z, ry=math.pi / 2):
        if L:
            with m.at(0, 0, .75, ry=math.pi / 4): m.lathe([(.13, 0), (.23, .48)], 4, 'gloss', col=hexc('#c9b283'), em=.8); m.lathe([(.32, .46), (.03, .95)], 4, **k)
            m.rod((0, -.32, 0), (0, 0, .75), .06, 3, caps=False, **k); return
        m.box((0, -.2, .03), (.12, .5, .06), ch=0, **k); m.tube([(0, -.32, .05), (0, -.3, .4), (0, -.12, .74), (0, .02, .75)], .022, 4, caps=False, **k); t = np.linspace(0, 5, 8); m.tube([(0, -.16 + (.13 - .02 * a) * math.sin(a), .25 + (.13 - .02 * a) * math.cos(a)) for a in t], .014, 3, caps=False, **k)
        with m.at(0, 0, .75, ry=math.pi / 4): m.lathe([(.08, .0), (.16, .05), (.235, .5)], 4, 'gloss', col=hexc('#f0d9a8'), em=.8); m.lathe([(.29, .5), (.26, .56), (.1, .74), (.05, .8), (.02, .95)], 4, sharp=.3, **k); [m.rod((.16 * math.sin(a), .05, .16 * math.cos(a)), (.24 * math.sin(a), .5, .24 * math.cos(a)), .014, 3, caps=False, **k) for a in np.arange(4) * TAU / 4]
def annex(m):
    L = m.lod; W = AX - 13; oc = np.array(OCRE); col = tono(oc, .085, 10.7, .2, 1.4, .2, taques=[]); cm = tono(OCRE2, .13, 10.7, .24, 2.2, .24); b = piedra(BLANC, .05); st = 1.3 if not L else 2.6
    with m.at(13, 0, AZ0):
        v, p = (1.5, 4.1, 5.6, 9.6), (1.1, 4.5, -.6, 4.3); silleria(m, 0, W, -.6, 10.75, col, [v, p]) if not L else muro(m, 0, W, -.6, 10.75, st, 'obra', col, py=2.8)
        vano(m, 2.8, .62, 6.1, 8.28, v if not L else None, .35, .36, .05, 'obra0', col, 'stucco', b, 'gloss', hexc('#20242a'), 10 if not L else 5); vano(m, 2.88, 1.02, -.6, 2.45, p if not L else None, .4, .36, .05, 'obra0', col, 'stucco', b, 'planks', hexc('#4a2f22'), 12 if not L else 5, alf=False)
        if not L: [m.box((2.8, y, -.3), (1.2, .05, .04), 'paintmetal', ch=0, faces='yYZ', col=hexc('#54585a')) for y in (6.7, 7.3, 7.9, 8.4)]; [m.box((2.8 + x, 7.4, -.28), (.05, 2.6, .04), 'paintmetal', ch=0, faces='xXZ', col=hexc('#54585a')) for x in (-.21, .21)]; m.box((2.88, 1.45, -.36), (.06, 4.1, .06), 'planks', ch=0, faces='xXZ', col=hexc('#2f1e15'))
        caixa(m, (2.75, 10.15, .0), (.2, .55, .05 if not L else .1), 'matte', ch=0, faces='Z', col=NEGRE)
    zs = (3.9, 9.8, 18.6, 24.2, 29.2); K = AX, 0, 0
    with m.at(AX, 0, 0, ry=math.pi / 2):
        R = [(z - 1.05, z + 1.05, 5.6, 9.6) for z in zs]; q = [(4.0, 2.95), (24.3, 3.1)]; muro(m, -AZ0, -AZ1, -.6, 10.75, st * 1.3, 'stucco', cm, R if not L else [], py=1.4 if not L else 2.8)
        for i, (z, r) in enumerate(zip(zs, R)):
            vano(m, z, .6, 6.1, 8.3, r if not L else None, .32, .28, .05, 'stucco', cm, 'stucco', b, 'gloss' if i in (0, 4) else 'louver', hexc('#1d2226') if i in (0, 4) else hexc('#86a892'), 9 if not L else 4)  # las tres del medio, con persiana verde
            if not L: m.box((z, 7.5, -.27), (.05, 2.8, .05), 'paintmetal', ch=0, faces='xXZ', col=hexc('#39443f')); [m.box((z, y, -.27), (1.2, .05, .05), 'paintmetal', ch=0, faces='yYZ', col=hexc('#39443f')) for y in (6.9, 7.6, 8.3)]
        for z, y in q: caixa(m, (z, y, .0), (.32, .62, .06 if not L else .1), 'matte', ch=0, faces='Z', col=NEGRE); [caixa(m, (z + a, y + c, 0), (w, h, .11), 'stucco', ch=0, faces='xXyYZ', col=BLANC) for a, c, w, h in ((-.23, 0, .14, .9), (.23, 0, .14, .9), (0, .38, .32, .14), (0, -.38, .32, .14))] if not L else 0
        if not L: m.rod((31.0, 0, .08), (31.0, 10.7, .08), .055, 5, 'steel', caps=False); regalims(m, cm, [(x, 10.5, l, w, f) for x, l, w, f in ((6.6, 6.5, .7, .28), (12.4, 8, .7, .26), (14.6, 10.2, .16, .34), (21.4, 6.5, .8, .24), (27.6, 9.8, .14, .34))] + [(z + d, 5.85, l, .26, .36) for z, l, d in zip(zs, (1.8, 2.6, 1.5, 2.3, 1.9), (.68, -.7, .68, .66, -.68))], lay='stucco')
    for z in (-2.4, -18.0 + 2.3, -31.8): fanal(m, AX, 5.0, z)
    if not L:
        with m.at(AX, 0, AZ0): trozos(m, 0, -.6, 10.7, .5, .92, .5, 'stucco', BLANC, -1, .035, .75)
    else:
        with m.at(AX, 0, AZ0): cadena(m, 0, -.6, 10.7, .5, .92, .5, BLANC, -1, .75)
    cor = [(0, 10.6), (.06, 10.64), (.06, 10.8), (.16, 10.92), (.3, 10.98), (.3, 11.14), (.24, 11.2), (-.5, 11.22)] if not L else [(0, 10.65), (.3, 10.96), (.3, 11.18), (-.5, 11.22)]
    corre(m, [(12.6, AZ0), (AX, AZ0), (AX, AZ1), (12.6, AZ1)], cor, 'stucco', lambda P: piedra(hexc('#dba974'), .07, .8)(P) * (1 - .3 * np.clip((P[:, 1] - 10.85) / .3, 0, 1) * (.6 + .4 * ruido(P, .6)))[:, None], seg=2.4 if not L else 40)
    with m.at(0, 0, AZ1, ry=math.pi): muro(m, -AX, -12.9, -.6, 11.2, 2 if not L else 3, 'stucco', cm, py=2 if not L else 4)
    e = AX + .12; teulat(m, (e, 11.2, AZ0 + .1), (e, 11.2, AZ1 - .1), (12.8, 12.75, AZ1 - .1), (12.8, 12.75, -5.8), 9, 2); quads(m, [((12.8, 11.2, AZ0 + .1), (e, 11.2, AZ0 + .1), (12.8, 12.75, -5.8), (12.8, 12.75, -5.8))], 'teja', piedra((.98, .9, .82), .13, 2.2))
    quads(m, [((e, 11.2, AZ1 - .1), (12.8, 11.2, AZ1 - .1), (12.8, 12.75, AZ1 - .1), (12.8, 12.75, AZ1 - .1))], 'stucco', cm)
    if not L: m.tube([(e, 11.24, AZ0 + .1), (12.8, 12.78, -5.8)], .12, 5, 'terracotta', col=(.95, .85, .78))
def esglesia(m): fachada(m); portal(m); comunidor(m); campanar(m); nau(m); annex(m); desgast(m); acaba(m)
MODELS = dict(sg_esglesia=(esglesia, 2))
AO = dict(sg_esglesia=dict(ao_dist=2.6, rays=24, ao_min=.2))
