"""Recinto del monasterio de Montserrat, alrededor de la iglesia: arcada de las estatuas, tiendas bajo la plaza, bloque pastoral,
claustro gotico, mirador, modulos de ventana de la hosteleria y las celdas, farolas, pergola, paradas de mato, autocares y mobiliario.
Medidas del LiDAR y de fotos (sin calcar ninguna textura). +Y arriba, frente = +Z, metros. Los tonos van claros y poco saturados: el sol
bajo de la manana ya los dora. Los modulos de pared llevan el origen abajo en el centro, como los de props_buildings.py."""
from props_lib import *
from props_vegetation import PX, GA, UP, curve, cluster, shrub
from props_sitges_esglesia import LLIS, quads, malla, muro, corre, fina, acaba, desgast, tono, piedra, ruido, FIN
TAU = 2 * np.pi
PEDRA = [hexc(c) for c in ('#dccbb0', '#d6c3a6', '#e0d0b8', '#d2bda0', '#d9c4aa')]            # silleria clara del recinto
ROSA = hexc('#cfab95')                                                                       # algun bloque rosado
OR = [hexc(c) for c in ('#d6b383', '#cfa878', '#dcbc90', '#c9a070', '#d3ad80')]               # bloque pastoral
GRIS = [hexc(c) for c in ('#dcd2c0', '#d3c8b4', '#e2d9c9', '#cdc0ab')]                        # claustro: la piedra mas fria
MOLL, FOSC, FUSTA, ACER = hexc('#cbb698'), hexc('#0f0d0b'), hexc('#6b4630'), hexc('#66757f')
VERD, TEJA_ = hexc('#1f5a4a'), (1, .95, .9)
@fina
def box(m, c, size, layer='plastic', col=(1, 1, 1), **k):
    """'llis' = matte igualado al estuco, como en quads(): el hormigon oscurece las molduras."""
    if layer == 'llis': layer, col = 'matte', np.asarray(col) * LLIS
    m.box(c, size, layer, col=col, **k)

# ---------------------------------------------------------------- silleria con tono propio en cada bloque
def pal(m, P, rosa=0.): return ROSA if m.rng.random() < rosa else P[m.rng.integers(len(P))]
def mur(m, x0, x1, y0, y1, P, huecos=(), h=.42, paso=1., rosa=.07, z=0., amp=.06, **k):
    """Bloques en z = 0 local; cada uno con su color de la paleta P y un trozo distinto de la textura de hiladas."""
    if m.lod: h, paso, amp = h * getattr(m, "lodk", 2), paso * getattr(m, "lodk", 2), amp * .8
    ys = sorted({round(v, 3) for v in [y0, y1, *(v for q in huecos for v in q[2:] if y0 < v < y1)]}); Y = [y0]
    for a, b in zip(ys, ys[1:]): n = max(1, round((b - a) / h)); Y += [a + (b - a) * (i + 1) / n for i in range(n)]
    r, Q, C, T = m.rng, [], [], []
    for a, b in zip(Y, Y[1:]):
        t = [x0]; c = (a + b) / 2
        for u, v in sorted((q[0], q[1]) for q in huecos if q[2] < c < q[3]): t += [u, v]
        t.append(x1)
        for u, v in zip(t[::2], t[1::2]):
            if v - u < .02: continue
            n = max(1, round((v - u) / paso)); X = np.linspace(u, v, n + 1); X[1:-1] += r.uniform(-.28, .28, n - 1) * (v - u) / n
            for c, d in zip(X, X[1:]):
                Q.append([(c, a, z), (d, a, z), (d, b, z), (c, b, z)]); C.append(np.asarray(pal(m, P, rosa)) * (1 + r.uniform(-amp, amp))); j, o = FIN[r.integers(len(FIN))]; j = min(j, 4)
                T.append([(j / 6 + (y - a) / (b - a) * .3333, o + (x - c) / 2.3) for x, y, _ in Q[-1]])
    quads(m, Q, 'obra0', np.repeat(np.clip(C, 0, 1), 4, 0), uvs=T, **k)
def llis(m, Q, c, lay='llis', **k): quads(m, Q, lay, np.asarray(c), **k)
def corba(xc, w, ys, n, f=1., pt=0):
    """Curva de un arco de izquierda a derecha. f = flecha / semiluz; pt = apuntado."""
    t = np.linspace(np.pi, 0, n + 1); s = np.sin(t) if not pt else 1 - np.abs(np.cos(t)) ** 1.6; return np.stack([xc + w * np.cos(t), ys + f * w * s], -1)
def arc_(m, xc, w, y0, ys, X0, X1, Y1, P, anell=.42, prof=.6, n=None, f=1., pt=0, sal=.03, fons='gloss', fcol=FOSC, rosa=.05, dovella=None, dentro=True, vidre=None):
    """Hueco en arco: jambas de bloque, dovelas una a una, enjuta, derrame y fondo. Ocupa X0..X1 x y0..Y1."""
    n = n or m.q(10, 6); H = corba(xc, w, ys, n, f, pt); d = nrm(np.gradient(H, axis=0)); N = np.stack([-d[:, 1], d[:, 0]], -1); G = H + N * anell; G[0, 1] = G[-1, 1] = ys; D = dovella or P
    ring = [((*H[i], sal), (*H[i + 1], sal), (*G[i + 1], sal), (*G[i], sal)) for i in range(n)]; c = np.array([np.asarray(pal(m, D, rosa)) * m.rng.uniform(.92, 1.04) for _ in range(n)])
    llis(m, ring, np.repeat(np.clip(c, 0, 1), 4, 0))
    if Y1 > ys: E = [(X0, ys), *map(tuple, G), (X1, ys)]; cc = np.asarray(P[0]) * .99; quads(m, [((*a, 0), (*b, 0), (b[0], Y1, 0), (a[0], Y1, 0)) for a, b in zip(E, E[1:]) if b[0] - a[0] > 1e-4], 'obra0', cc)
    for a, b in ((X0, xc - w), (xc + w, X1)):
        if b - a > .02: mur(m, a, b, y0, ys, P, rosa=rosa)
    S = [(xc - w, y0), *map(tuple, H), (xc + w, y0)]
    if dentro: k = np.array([np.asarray(pal(m, D, rosa)) * m.rng.uniform(.84, .98) for _ in range(n + 2)]); llis(m, [((*S[i + 1], sal if 0 < i < n + 1 else 0), (*S[i], sal if 0 < i < n + 1 else 0), (*S[i], -prof), (*S[i + 1], -prof)) for i in range(n + 2)], np.repeat(np.clip(k, 0, 1), 4, 0))
    if fons and dentro: llis(m, [((xc - w, y0, 0), (xc + w, y0, 0), (xc + w, y0, -prof), (xc - w, y0, -prof))], np.asarray(P[0]) * .8)
    if fons:
        L = [(S[i], S[-1 - i], S[-2 - i], S[i + 1]) for i in range(len(S) // 2)]; llis(m, [[(*p, -prof) for p in q] for q in L], fcol, fons)
    if vidre is not None: x0, x1, yv = xc - w, xc + w, ys + f * w; m.quad((x0, y0, -prof), (x1, y0, -prof), (x1, yv, -prof), (x0, yv, -prof), mat='W', layer=vidre, ao=False)
def finestra(m, x, y, w, h, prof=.22, marc=.12, sal=.05, mcol=MOLL, fons='gloss', fcol=FOSC, wall=None, vidre=None, ampit=True, **k):
    """Hueco rectangular (el pano ya lo deja abierto): derrame, recercado y fondo."""
    a, b, c, d = x - w / 2, x + w / 2, y, y + h; wall = mcol if wall is None else wall
    if not m.lod or prof > .3: llis(m, [((a, c, 0), (a, c, -prof), (a, d, -prof), (a, d, 0)), ((b, c, -prof), (b, c, 0), (b, d, 0), (b, d, -prof)), ((a, d, 0), (a, d, -prof), (b, d, -prof), (b, d, 0)), ((a, c, -prof), (a, c, 0), (b, c, 0), (b, c, -prof))], np.asarray(wall) * .92, **k)
    z = -prof if not m.lod or prof > .3 else -.02
    if vidre is None: llis(m, [((a, c, z), (b, c, z), (b, d, z), (a, d, z))], np.asarray(fcol) * (1 if not m.lod else .6), fons)
    else: m.quad((a, c, z), (b, c, z), (b, d, z), (a, d, z), mat='W', layer=vidre, ao=False)
    if marc:
        if not m.lod:
            for u in (a - marc / 2, b + marc / 2): box(m, (u, (c + d) / 2, sal / 2 - .02), (marc, h, sal + .04), 'llis', ch=0, faces='xXZ', col=mcol)
        box(m, (x, d + marc / 2, sal / 2 - .02), (w + 2 * marc, marc, sal + .04), 'llis', ch=0, faces='xXyYZ', col=mcol); box(m, (x, c - marc / 2, sal / 2), (w + 2 * marc + .06, marc, sal * (2 if ampit else 1) + .04), 'llis', ch=0, faces='xXyYZ', col=mcol)
def bola(m, x, y, z, r=.3, c=MOLL): m.lathe([(r * .55, y - .02), (r * .4, y + r * .3)], m.q(8, 5), 'concrete', col=c) if not (x or z) else None; m.ball((x, y + r * 1.15, z), r, m.q(9, 6), m.q(6, 4), 'concrete', col=c)
def teulada(m, a, b, c, d, col=TEJA_, lados=True):
    """Faldon de teja a-b (alero, de izquierda a derecha visto desde fuera) c-d (cumbrera, c sobre b), con su canto."""
    a, b, c, d = A(a, b, c, d); e = nrm(b - a); n = nrm(np.cross(b - a, (c + d) / 2 - (a + b) / 2)); s = np.cross(n, e); nr = m.q(3, 1); nc = m.q(max(2, round(np.linalg.norm(b - a) / 3)), 1)
    t, r = np.meshgrid(np.linspace(0, 1, nc + 1), np.linspace(0, 1, nr + 1)); t, r = t[..., None], r[..., None]; P = (a + (b - a) * t) * (1 - r) + (d + (c - d) * t) * r
    k = 1 + .10 * ruido(P, 1.6, 31)[..., None]; m.grid(P, 'teja', N=np.broadcast_to(n, P.shape), uv=np.stack([(P - a) @ e, (P - a) @ s], -1) / 1.7, col=np.clip(A(*col) * k, 0, 1))
    if not m.lod: m.quad(a - UP * .12, b - UP * .12, b, a, layer='terracotta', uv=((0, 0), (9, 0), (9, .2), (0, .2)), col=(.8, .72, .66))

# ---------------------------------------------------------------- arcada de las estatuas y tiendas
PAS = 6.7   # paso de los tramos: arco de 3 m y machon de 3.7 con su hornacina
def mt_arcada(m):
    """Un tramo: machon a la izquierda (x -5.2..-1.5) con la hornacina hacia la plaza (-Z) y arco abierto (-1.5..1.5). y = 0 en la plaza."""
    m.lodk = 2; x0, x1, H, E = -5.2, 1.5, 5.35, 1.25
    mur(m, x0, -2.05, 0, H, PEDRA); mur(m, -2.05, x1 + .0, 4.55, H, PEDRA) if False else None
    arc_(m, 0, 1.5, 1.28, 2.75, -2.05, x1, H, PEDRA, .5, E, m.q(12, 6), fons=None); mur(m, -2.05, x1, 0, 1.28, PEDRA)
    llis(m, [((-1.5, 1.28, 0), (1.5, 1.28, 0), (1.5, 1.28, -E), (-1.5, 1.28, -E))], MOLL, 'concrete')
    with m.at(0, 0, -E, ry=np.pi):  # cara de la plaza
        nx = 3.35; g = (nx - .72, nx + .72, 1.0, 4.3); mur(m, 2.05, 5.2, 0, H, PEDRA, [g]); arc_(m, 0, 1.5, 1.28, 2.75, -1.5, 2.05, H, PEDRA, .5, E, m.q(12, 6), fons=None, dentro=False); mur(m, -1.5, 2.05, 0, 1.28, PEDRA)
        arc_(m, nx, .62, 1.0, 3.35, g[0], g[1], g[3], GRIS, .1, .62, m.q(8, 5), fons='llis', fcol=np.array(PEDRA[1]) * .62, dovella=GRIS)
        box(m, (nx, .9, .12), (1.7, .22, .3), 'llis', ch=0, faces='xXyYZ', col=MOLL); box(m, (nx, 4.4, .08), (1.7, .16, .2), 'llis', ch=0, faces='xXyYZ', col=MOLL)
        if not m.lod: box(m, (nx - .1, .23, .55), (3.2, .46, .55), 'llis', ch=.02, faces='xXYzZ', col=np.array(MOLL) * .95)  # banco corrido
    box(m, ((x0 + x1) / 2, H + .12, -E / 2), (x1 - x0, .24, E + .36), 'llis', ch=0, faces='yYzZ', col=np.array(MOLL) * .92)
    desgast(m); acaba(m)
def mt_arcada_cap(m):
    """Remate oeste: machon con hornacina y contrafuerte curvo con bola."""
    m.lodk = 2; H, E = 5.35, 1.25; w = 2.4
    mur(m, 0, w, 0, H, PEDRA)
    with m.at(0, 0, -E, ry=np.pi): mur(m, -w, 0, 0, H, PEDRA)
    n = m.q(9, 5); t = np.linspace(0, 1, n + 1); X = -1.9 * (1 - t) ** 2.2; Y = .9 + (H - .9) * t; S = [(-1.9, 0), *zip(X, Y)]
    for z, s in ((0, 1), (-E, -1)): q = [((a[0], a[1], z), (0, a[1], z), (0, b[1], z), (b[0], b[1], z)) for a, b in zip(S, S[1:])]; quads(m, q if s > 0 else [(b, a, d, c) for a, b, c, d in q], 'obra0', PEDRA[1])
    llis(m, [((*a, -E), (*a, 0), (*b, 0), (*b, -E)) for a, b in zip(S, S[1:])], MOLL, 'concrete'); box(m, (w / 2 - .1, H + .12, -E / 2), (w + .2, .24, E + .36), 'llis', ch=0, faces='xyYzZ', col=np.array(MOLL) * .92)
    with m.at(-1.62, 1.0, -E / 2): bola(m, 0, 0, 0, .34)
    desgast(m); acaba(m)
def triple(m, x, y, h, w=.52, sep=.72, prof=.35, fcol=hexc('#2a2622')):
    for i in (-1, 0, 1): finestra(m, x + i * sep, y, w, h, prof, 0, wall=PEDRA[3], fcol=fcol)
def botiga(dos):
    """Tramo de las tiendas bajo la plaza: y = 0 en la plaza, -8.95 en la acera (baja medio metro mas). dos = dos filas de ventanas triples."""
    def f(m):
        m.lodk = 2; X, B = PAS / 2, -9.5; w, ys = (1.75, -7.0) if dos else (1.95, -6.9); f_ = .8; yc = ys + f_ * w
        V = [(-4.35, 1.3), (-2.35, 1.4)] if dos else [(-4.1, 2.35)]; hu = [(i * .72 - .26, i * .72 + .26, y, y + h) for y, h in V for i in (-1, 0, 1)]; R = (-2.6, 2.6, B, yc + .75)
        mur(m, -X, X, B, -.55, PEDRA, [R, *hu]); arc_(m, 0, w, B, ys, -2.6, 2.6, yc + .75, PEDRA, .55, .74, m.q(12, 6), f_, fons='gloss', vidre=None)
        for y, h in V: triple(m, 0, y, h); box(m, (0, y - .1, .05), (2.3, .16, .2), 'llis', ch=0, faces='xXyYZ', col=MOLL)
        if not m.lod:
            with m.at(X - .05, -5.0, .02): m.rod((0, 0, 0), (0, .1, .55), .025, 5, 'steel', col=ACER); m.lathe([(0, .28), (.2, .22), (.3, .06), (.3, 0), (.05, .02)][::-1], 9, 'steel', col=(.7, .72, .74)) if False else m.ball((0, .02, .62), .27, 9, 4, 'steel', (1, .6, 1), col=(.62, .65, .68))
        if not dos:
            for x in (-2.55, 2.55): m.lathe([(.0, 0), (.26, 0)], m.q(10, 6), 'gloss', col=FOSC) if False else None
            with m.at(0, -1.12, .01, rx=np.pi / 2): m.lathe([(.27, 0), (.42, 0), (.42, .05), (.27, .05)][::-1], m.q(12, 6), 'concrete', col=MOLL); m.lathe([(0, .01), (.28, .01)][::-1], m.q(12, 6), 'gloss', col=FOSC)
        # imposta y cornisa bajo el pretil
        corre(m, [(-X, 0), (X, 0)], [(0, -.75), (.10, -.70), (.14, -.55), (.32, -.42), (.36, -.28), (.36, -.12), (.06, 0)] if not m.lod else [(0, -.75), (.34, -.4), (.34, -.12), (.04, 0)], 'llis', np.array(MOLL) * .95)
        if dos: corre(m, [(-X, 0), (X, 0)], [(0, -5.02), (.09, -4.96), (.09, -4.82), (0, -4.76)], 'llis', MOLL) if False else None
        desgast(m); acaba(m)
    return f
def mt_aparador(m):
    """Escaparate bajo el arco. Va aparte porque el cristal traza su interior desde y = 0 (el suelo de la tienda)."""
    m.quad((-1.8, .3, 0), (1.8, .3, 0), (1.8, 2.75, 0), (-1.8, 2.75, 0), mat='W', layer=1, ao=False); k = dict(ch=0, col=hexc('#22282a'), ao=False)
    m.box((0, .15, .02), (4.0, .3, .06), 'paintmetal', faces='YZ', **k)
    if not m.lod: [m.box((x, 1.5, .04), (.09, 2.5, .08), 'paintmetal', faces='xXZ', **k) for x in (-1.84, -.6, .6, 1.84)]; m.box((0, 2.3, .04), (3.7, .07, .08), 'paintmetal', faces='yYZ', **k)
def mt_tendal(m):
    """Toldo de media cupula: origen en el centro del arranque del arco, vuela hacia +Z. Tinte = lona."""
    n, k = m.q(7, 4), m.q(4, 2); w, h, v = 1.85, 1.75, 1.45; th = np.linspace(.05, np.pi - .05, n * 2 + 1)
    G = [[(-w * math.cos(t) * (math.cos(a) ** .25 if a < 1.5 else .0) if False else -w * math.cos(t), h * math.sin(t) * math.cos(a), .04 + v * math.sin(t) ** .8 * math.sin(a)) for t in th] for a in np.linspace(0, np.pi / 2, k + 1)]
    m.grid(np.array(G)[::-1], 'canvas', double=True, tint=1, flip=False, col=(1, 1, 1), ao=False)
    F = np.array([[(x, y - q * .22, z) for x, y, z in G[-1]] for q in (1, 0)]); m.grid(F, 'canvas', double=True, tint=1, col=(.88, .88, .88), ao=False)
def mt_estatua(m):
    """Figura de marmol con habito y libro, 2.15 m con su peana. Generica."""
    c = hexc('#efece4'); nt, ny = m.q(14, 7), m.q(9, 5); th = np.linspace(0, TAU, nt + 1); Y = np.linspace(0, 1, ny + 1); m.box((0, .1, 0), (.72, .2, .5), 'concrete', ch=.01, col=c)
    P = np.array([[((R := np.interp(y, [0, .06, .35, .62, .80, .88, .93, .955], [.36, .31, .25, .25, .27, .22, .10, .085]) * (1 + .13 * (1 - y) ** .7 * math.sin(t * 7 + 2.2 * math.sin(y * 3)) + .03 * math.sin(t * 13 + 9 * y))) * math.sin(t) * 1.08, .2 + 1.66 * y, R * math.cos(t) * .74) for t in th] for y in Y]); m.grid(P, 'matte', closeu=True, col=c)
    m.ball((0, 1.92, .03), .125, m.q(9, 6), m.q(7, 4), 'matte', (.9, 1.2, 1), col=c); m.ball((0, 1.93, -.02), .15, m.q(8, 5), m.q(5, 3), 'matte', (1, 1.12, .95), col=np.array(c) * .93)
    for s in (-1, 1): m.tube([(s * .24, 1.52, .0), (s * .31, 1.2, .09), (s * .08, 1.16, .27)], [.095, .10, .06], m.q(7, 4), 'matte', col=c)
    m.box((.03, 1.2, .28), (.2, .27, .06), 'matte', ch=.008, col=np.array(c) * .95)

# ---------------------------------------------------------------- bloque pastoral
def mt_pastoral(m):
    """Bloque dorado: 13.6 x 17 m, alero a 22. Origen: centro de la fachada a ras de plaza."""
    m.lodk = 2.0; W, D, H, Z1 = 6.8, 17., 21.8, 6.1; P = OR; clar = hexc('#e2c49a'); ross = hexc('#c99a72')
    fin = [(x, y, 1.0, 1.55) for y in (15.3, 18.6) for x in (-3.7, .2, 3.9)]; rect = lambda q, e=0: (q[0] - q[2] / 2 - e, q[0] + q[2] / 2 + e, q[1], q[1] + q[3])
    R0, R1 = (-2.7, 2.7, -.3, 5.6), (-1.15, 1.15, 7.0, 10.6); cen = (.0, 11.5, 1.4, 2.1)
    # zocalo a cuadros rosados y beis; encima, aparejo menudo y rehundido
    mur(m, -W, W, -.3, Z1, [clar, hexc('#dfc197'), ross, clar, hexc('#d8b98f')], [R0], .62, 1.25, 0, amp=.05); mur(m, -W, W, Z1 + .3, H, P, [R1, rect(cen), *map(rect, fin)], .56, 1.15, .04, amp=.10)
    arc_(m, 0, 1.5, -.3, 3.0, *R0[:2], R0[3], [clar], .75, .55, m.q(12, 7), dovella=[clar, ross, hexc('#d9b489')], fons=None)
    pd = (.95, .55, .24); S = corba(0, 1.5, 3.0, m.q(12, 7)); llis(m, [((-1.5, -.3, -.5), (1.5, -.3, -.5), (1.5, 3, -.5), (-1.5, 3, -.5)), *[((*S[i], -.5), (*S[-1 - i], -.5), (*S[-2 - i], -.5), (*S[i + 1], -.5)) for i in range(len(S) // 2)]], pd, 'planks')
    if not m.lod:
        box(m, (0, 2.2, -.46), (.07, 4.6, .05), 'planks', ch=0, faces='xXZ', col=np.array(pd) * .55); [box(m, (x, 1.5, -.46), (.95, 2.6, .05), 'planks', ch=0, faces='xXyYZ', col=np.array(pd) * 1.1) for x in (-.75, .75)]
    # triple ventana gotica con dos columnillas
    mur(m, *R1, P, [(-1.0, 1.0, 7.3, 10.3)], .4, .7)
    for i in (-1, 0, 1):
        H_ = corba(i * .66, .29, 9.55, m.q(7, 4), 1.5, 1); X = [(i * .66 - .29, 7.3), *map(tuple, H_), (i * .66 + .29, 7.3)]; llis(m, [((*X[j], -.16), (*X[-1 - j], -.16), (*X[-2 - j], -.16), (*X[j + 1], -.16)) for j in range(len(X) // 2)], FOSC, 'gloss')
        E = [(i * .66 - .34, 9.55), *map(tuple, H_), (i * .66 + .34, 9.55)]; llis(m, [((*a, 0), (*b, 0), (b[0], 10.3, 0), (a[0], 10.3, 0)) for a, b in zip(E, E[1:])], clar)
        for s in (-1, 1): llis(m, [((i * .66 + s * .33 - .045, 7.3, -.02), (i * .66 + s * .33 + .045, 7.3, -.02), (i * .66 + s * .33 + .045, 9.6, -.02), (i * .66 + s * .33 - .045, 9.6, -.02))], clar)
    box(m, (0, 7.2, .1), (2.4, .2, .3), 'llis', ch=0, faces='xXyYZ', col=clar); box(m, (0, 10.42, .05), (2.3, .16, .16), 'llis', ch=0, faces='xXyYZ', col=clar)
    finestra(m, *cen, .25, .2, mcol=ross, vidre=0); box(m, (0, 12.55, -.16), (.09, 2.0, .06), 'planks', ch=0, faces='xXZ', col=FUSTA) if not m.lod else 0
    for q in fin: finestra(m, *q, .22, .16, mcol=ross, vidre=0)
    # laterales y trasera, mas simples
    for s in (-1, 1):
        with m.at(s * W, 0, -D / 2, ry=s * np.pi / 2):
            f2 = [(x, y, 1.0, 1.5) for y in (11.5, 15.3, 18.6) for x in (-5.4, -1.8, 1.8, 5.4)]; mur(m, -D / 2, D / 2, -.3, H, P, [rect(q) for q in f2], 1.25, 2.6, .03, amp=.08); [finestra(m, *q, .22, .14, mcol=ross, vidre=0) for q in f2]
    with m.at(0, 0, -D, ry=np.pi): mur(m, -W, W, -.3, H, P, (), 2.2, 4., .03)
    corre(m, [(-W, 0), (W, 0)], [(0, Z1), (.12, Z1 + .05), (.12, Z1 + .25), (0, Z1 + .3)], 'llis', clar); corre(m, [(-W, 0), (W, 0)], [(0, 17.55), (.08, 17.6), (.08, 17.75), (0, 17.8)], 'llis', clar)
    for s in (-1, 1): [box(m, (s * (W - .3 + .08), Z1 + .55 + i * 1.02, .0), (.75 if i % 2 else 1.05, .5, .12), 'llis', ch=0, faces='xXyYZ', col=clar) for i in range(m.q(15, 0))]
    # alero volado de madera y tejado a cuatro aguas; detras, la torreta
    e, y = 1.15, H + .1; m.box((0, H + .02, -D / 2), (2 * W + 2 * e - .1, .16, D + 2 * e - .1), 'planks', ch=0, faces='xXyzZ', col=np.array(FUSTA) * .8, along=2)
    if not m.lod: [box(m, (x, H - .16, .5), (.13, .2, 1.1), 'planks', ch=0, faces='xXyZ', col=FUSTA) for x in np.arange(-W - .7, W + .8, .62)]
    a, b, c, d = (-W - e, y, e), (W + e, y, e), (W + e, y, -D - e), (-W - e, y, -D - e); r = W + e; p, q = (0, y + 3.4, e - r), (0, y + 3.4, -D - e + r)
    teulada(m, a, b, p, p); teulada(m, b, c, q, p); teulada(m, c, d, q, q); teulada(m, d, a, p, q)
    with m.at(3.6, 0, -10.5):
        for i in range(4):
            with m.at(0, 0, 0, ry=i * np.pi / 2):
                with m.at(0, 0, 2.0): mur(m, -2, 2, 22, 28.4, P, [(-.45, .45, 25.6, 27.2)], 1.05, 1.6); finestra(m, 0, 25.6, .9, 1.6, .25, .12, mcol=ross)
        for i in range(4):
            with m.at(0, 0, 0, ry=i * np.pi / 2): teulada(m, (-2.7, 28.4, 2.7), (2.7, 28.4, 2.7), (0, 30, 0), (0, 30, 0))
        m.box((0, 28.32, 0), (5.3, .12, 5.3), 'planks', ch=0, faces='xXyzZ', col=np.array(FUSTA) * .8)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- claustro gotico
CP_ = 1.62  # paso de los arcos
def columna(m, x, y0, y1, r=.075, z=-.16):
    g = GRIS[1]; m.tube([(x, y0 + .12, z), (x, y1 - .2, z)], r, m.q(6, 4), 'matte', caps=False, col=g)
    if not m.lod: box(m, (x, y0 + .06, z), (.26, .12, .26), 'llis', ch=0, faces='xXYzZ', col=g); m.lathe([(r, 0), (r * 1.1, .05), (r * 1.9, .2), (r * 1.9, .24)], 6, 'concrete', col=GRIS[2]) if False else box(m, (x, y1 - .1, z), (.24, .22, .24), 'llis', ch=0, faces='xXyzZ', col=GRIS[2])
def mt_claustre(m):
    """Un tramo de las dos galerias: abajo arco apuntado, arriba rebajado; antepechos, alero y tejado de una agua. y = 0 en la plaza, frente en z = 0."""
    m.lodk = 1.6; h, g = CP_ / 2, GRIS; k = dict(rosa=0.)
    mur(m, -h, h, -.3, 2.25, g, h=.5, paso=.9, **k); llis(m, [((-h, 2.25, 0), (h, 2.25, 0), (h, 2.25, -.35), (-h, 2.25, -.35))], g[2], 'concrete')
    arc_(m, 0, h - .1, 4.05, 4.1, -h, h, 5.75, g, .1, .32, m.q(8, 5), 1.15, 1, .04, fons=None, **k)
    mur(m, -h, h, 5.75, 6.85, g, h=.55, paso=.9, **k); arc_(m, 0, h - .1, 8.35, 8.4, -h, h, 9.3, g, .1, .32, m.q(8, 5), .72, 0, .04, fons=None, **k); llis(m, [((-h, 6.85, 0), (h, 6.85, 0), (h, 6.85, -.35), (-h, 6.85, -.35))], g[2], 'concrete')
    for y in (5.7, 6.8, 2.2): box(m, (0, y, .05), (2 * h, .1, .16), 'llis', ch=0, faces='yYZ', col=g[2])
    columna(m, h, 2.25, 4.15); columna(m, h, 6.85, 8.45, .06)
    for y0, y1, c in ((2.25, 5.75, .30), (6.85, 9.3, .20)):  # fondo en sombra de la galeria, forjado y suelo
        llis(m, [((-h, y0, -2.9), (h, y0, -2.9), (h, y1, -2.9), (-h, y1, -2.9))], np.array(g[1]) * c, 'llis'); llis(m, [((-h, y1, -.32), (-h, y1, -2.9), (h, y1, -2.9), (h, y1, -.32)), ((-h, y0 - .7, -.35), (h, y0 - .7, -.35), (h, y0 - .7, -2.9), (-h, y0 - .7, -2.9))], np.array(FUSTA) * .5, 'planks')
    box(m, (0, 9.42, .1), (2 * h, .2, 1.4), 'planks', ch=0, faces='yzZ', col=np.array(FUSTA) * .8, along=0)
    if not m.lod: [box(m, (x, 9.3, .42), (.11, .14, .8), 'planks', ch=0, faces='xXyZ', col=FUSTA) for x in (-.54, 0, .54)]
    teulada(m, (-h, 9.5, .85), (h, 9.5, .85), (h, 11.0, -3.1), (-h, 11.0, -3.1)); desgast(m); acaba(m)
def mt_claustre_c(m):
    """Torre de esquina del claustro: 3.2 x 3.2, con un arco por planta en las dos caras vistas."""
    m.lodk = 1.6; g = GRIS; w = 1.6
    for i, ry in enumerate((0, np.pi / 2)):
        with m.at(0, 0, -w, ry=ry):
            with m.at(0, 0, w):
                mur(m, -w, w, -.3, 2.25, g, h=.5, paso=.9, rosa=0); arc_(m, 0, .72, 2.25, 4.1, -w, w, 5.75, g, .16, .5, m.q(8, 5), 1.25, 1, .04, fcol=np.array(g[1]) * .12, fons='llis', rosa=0)
                mur(m, -w, w, 5.75, 6.85, g, h=.55, paso=.9, rosa=0); arc_(m, 0, .72, 6.85, 8.35, -w, w, 9.5, g, .16, .5, m.q(8, 5), .8, 0, .04, fcol=np.array(g[1]) * .12, fons='llis', rosa=0)
                for y in (2.2, 5.7, 6.8): box(m, (0, y, .05), (2 * w + .1, .1, .16), 'llis', ch=0, faces='yYZ', col=g[2])
    m.box((0, 9.56, -w), (2 * w + 1.5, .16, 2 * w + 1.5), 'planks', ch=0, faces='xXyzZ', col=np.array(FUSTA) * .8)
    e = w + .8; T = (0, 11.1, -w)
    for i in range(4):
        with m.at(0, 0, -w, ry=i * np.pi / 2): teulada(m, (-e, 9.64, e), (e, 9.64, e), (0, 11.0, 0), (0, 11.0, 0))
    desgast(m); acaba(m)
def mt_porxo(m):
    """Cuerpo bajo entre el bloque pastoral y el edificio crema: puerta ancha de madera y galeria de cuatro arcos. 11.6 m de frente."""
    m.lodk = 2; W, P = 5.8, [hexc('#e0c8a4'), hexc('#dabf98'), hexc('#e4cfae')]; pd = (.80, .42, .20)
    mur(m, -W, W, -.3, 6.0, P, [(-4.6, 3.0, -.3, 5.3)], .5, 1., .05); arc_(m, -.8, 3.1, -.3, 2.6, -4.6, 3.0, 5.3, P, .45, .8, m.q(12, 7), .55, fons='planks', fcol=pd); mur(m, -W, W, 6.0, 7.0, P, (), .5, 1.)
    mur(m, 2.6, W, 7.0, 10.0, P, (), .5, 1.); mur(m, -W, -4.9, 7.0, 10, P, (), .5, .8)
    for i in range(4): xc = -3.96 + i * 1.875; arc_(m, xc, .8, 8.9, 8.95, xc - .9375, xc + .9375, 10, P, .13, .35, m.q(8, 5), .7, fons=None); columna(m, xc + .94, 7.0, 9.0, .09)
    e = W - .05; llis(m, [((-e, 7, 0), (e, 7, 0), (e, 7, -2.6), (-e, 7, -2.6))], P[1], 'concrete'); llis(m, [((-e, 7, -2.6), (e, 7, -2.6), (e, 11.3, -2.6), (-e, 11.3, -2.6))], np.array(P[0]) * .3)  # el fondo llega a los costados y al tejado: de lado no se ve el edificio de detras
    for s in (-1, 1):
        with m.at(s * W, 0, -2.2, ry=s * np.pi / 2): mur(m, -2.2, 2.2, -.3, 10, P, (), 1.2, 1.6)
    corre(m, [(-W, 0), (W, 0)], [(0, 5.95), (.12, 6), (.12, 6.18), (0, 6.22)], 'llis', MOLL)
    if not m.lod: [box(m, (x, 1.9, -.75), (.07, 5.0, .06), 'planks', ch=0, faces='xXZ', col=np.array(pd) * .55) for x in (-2.9, -1.5, -.1, 1.3)]
    box(m, (0, 10.06, .1), (2 * W, .16, 1.5), 'planks', ch=0, faces='xXyzZ', col=np.array(FUSTA) * .8); teulada(m, (-W, 10.16, .9), (W, 10.16, .9), (W, 11.9, -4.2), (-W, 11.9, -4.2)); desgast(m); acaba(m)

# ---------------------------------------------------------------- mirador dels Apostols: tres arcos de los doce, sobre un arco de 36 grados
def mt_mirador(m):
    """Tramo curvo: centro del circulo en el origen, muro a 10.2 m por +Z y vuelta de 38 grados; la cara buena mira hacia dentro."""
    m.lodk = 2; R, G, H = 10.2, .5, 5.0; an = math.radians(38); L = R * an; col = hexc('#cfae9b'); gres = [hexc('#bda27e'), hexc('#c6ac88'), hexc('#b0946f')]; w, pas = .72, 1.85
    n0 = len(m.parts)
    def cara(z0, girat, r0):  # se dibuja plano y luego se curva
        with m.at(0, 0, z0, ry=np.pi if girat else 0):
            s = L / 2 * r0 / R; e = 1.5 * pas
            for a, b in ((-s, -e), (e, s)): mur(m, a, b, 0, H, [col], (), 1.2, 1.2, 0, amp=.03) if b - a > .05 else 0
            mur(m, -e, e, 0, 1.0, [col], (), 1.0, 1.2, 0, amp=.03); [arc_(m, i * pas, w, 1.0, 2.95, (i - .5) * pas, (i + .5) * pas, H, [col], .28, G if not girat else .1, m.q(8, 5), fons=None, dovella=gres, dentro=not girat, sal=.03, rosa=0) for i in (-1, 0, 1)]
            box(m, (0, .95, .06), (3 * pas, .14, .26), 'llis', ch=0, faces='xXyYZ', col=gres[1]); box(m, (0, .16, .05), (2 * s, .34, .14), 'llis', ch=0, faces='YZ', col=gres[0])
    cara(G, False, R); cara(0, True, R)
    for x in (-pas / 2, pas / 2): m.tube([(x, 1.05, .0), (x, 2.8, .0)], .10, m.q(7, 4), 'matte', caps=False, col=gres[1]); box(m, (x, 2.85, .05), (.34, .3, .5), 'llis', ch=0, faces='xXyzZ', col=gres[1])
    box(m, (0, H + .1, G / 2), (L, .22, G + .3), 'llis', ch=0, faces='yYzZ', col=gres[0]); llis(m, [((-L / 2, 0, 0), (-L / 2, 0, G), (-L / 2, H, G), (-L / 2, H, 0)), ((L / 2, 0, G), (L / 2, 0, 0), (L / 2, H, 0), (L / 2, H, G))], gres[0])
    for q in m.parts[n0:]:  # plano -> cilindro: x = desarrollo, z = salida hacia fuera
        a = q[1][:, 0] / R; r = R + q[1][:, 2]; c, s = np.cos(a), np.sin(a); q[1] = np.stack([r * s, q[1][:, 1], r * c], 1); N = q[2]; q[2] = np.stack([N[:, 0] * c + N[:, 2] * s, N[:, 1], -N[:, 0] * s + N[:, 2] * c], 1)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- modulos de pared de 3.6 x 3.1 (Buildings.sobri). Tinte = color de pared
W_, H_ = 3.6, 3.1
def pla(m, huecos=(), pedra=False, dx=(1.2,)):
    """Pano del modulo con huecos: estuco liso o silleria, siempre tenido por la instancia."""
    if pedra: mur(m, -W_ / 2, W_ / 2, 0, H_, [(1, 1, 1), (.93, .92, .91), (.97, .95, .93), (.88, .86, .84)], huecos, .52, .95, 0, tint=1)
    else: X = sorted({-W_ / 2, W_ / 2, *(v for q in huecos for v in q[:2])}); Y = sorted({0, H_, *(v for q in huecos for v in q[2:])}); quads(m, [((a, c, 0), (b, c, 0), (b, d, 0), (a, d, 0)) for a, b in zip(X, X[1:]) for c, d in zip(Y, Y[1:]) if not any(q[0] < (a + b) / 2 < q[1] and q[2] < (c + d) / 2 < q[3] for q in huecos)], 'stucco', (1, 1, 1), tint=1)
def mt_p_hotel(m):
    """Ventana de la hosteleria: marco ocre, reja no, jardinera de geranios rojos."""
    x, y, w, h = 0, .85, 1.2, 1.65; oc = hexc('#c9a04a'); pla(m, [(-w / 2, w / 2, y, y + h)]); finestra(m, x, y, w, h, .2, .1, .04, oc, vidre=0, ampit=False)
    if not m.lod: box(m, (0, y + h / 2, -.16), (.06, h, .05), 'paintwood', ch=0, faces='xXZ', col=hexc('#5a3a2c'))
    box(m, (0, y - .16, .2), (1.35, .2, .26), 'terracotta', ch=0, faces='xXyZ' if m.lod else 'xXyYZz', col=(.9, .75, .7)); vr, ve = hexc('#c8301c'), hexc('#3d5a2a')
    if m.lod: m.box((0, y + .02, .2), (1.25, .16, .3), 'matte', ch=0, faces='xXYZ', col=np.array(vr) * .55 + np.array(ve) * .45, ao=False)
    else:
        for i in range(5):
            with m.at(-.52 + i * .26, y - .08, .2, ry=i * 2.1): shrub(m, PX['geranium'], .36, .44, 4, 2, 1.25)
def mt_p_pedra(m):
    """Ventana sobria con recercado de piedra."""
    x, y, w, h = 0, .8, 1.0, 1.5; pla(m, [(-w / 2, w / 2, y, y + h)], True); finestra(m, x, y, w, h, .28, .15, .04, hexc('#cbb89c'), wall=hexc('#cbb89c'), vidre=0)
    if not m.lod: box(m, (0, y + h / 2, -.22), (.07, h, .05), 'planks', ch=0, faces='xXZ', col=FUSTA)
def arquet(m, xc, w, y0, ys, col, n, anell=.14, prof=.2, sal=.03):
    H = corba(xc, w, ys, n); d = nrm(np.gradient(H, axis=0)); G = H + np.stack([-d[:, 1], d[:, 0]], -1) * anell; G[0, 1] = G[-1, 1] = ys; S = [(xc - w, y0), *map(tuple, H), (xc + w, y0)]; T = [(xc - w - anell, y0), *map(tuple, G), (xc + w + anell, y0)]
    llis(m, [((*S[i], sal), (*S[i + 1], sal), (*T[i + 1], sal), (*T[i], sal)) for i in range(len(S) - 1)], col, 'llis')
    if not m.lod: llis(m, [((*S[i + 1], sal), (*S[i], sal), (*S[i], -prof), (*S[i + 1], -prof)) for i in range(len(S) - 1)], np.asarray(col) * .8, 'llis')
    return S, T
def ompl(S, X0, X1, Y0, Y1): E = [(X0, S[0][1]), *S[0:1], *S[1:-1], *S[-1:], (X1, S[-1][1])]; return [((*a, 0), (*b, 0), (b[0], Y1, 0), (a[0], Y1, 0)) for a, b in zip(S, S[1:]) if b[0] - a[0] > 1e-4] + ([((X0, Y0, 0), (S[0][0], Y0, 0), (S[0][0], Y1, 0), (X0, Y1, 0))] if S[0][0] > X0 else []) + ([((S[-1][0], Y0, 0), (X1, Y0, 0), (X1, Y1, 0), (S[-1][0], Y1, 0))] if X1 > S[-1][0] else [])
def mt_p_arquet(m):
    """Ultimo piso de ventanitas de medio punto, tres por modulo."""
    c = (.86, .8, .74)
    for i in (-1, 0, 1):
        x = i * 1.2; S, T = arquet(m, x, .3, .95, 1.9, (.80, .74, .68), m.q(6, 4), .12); quads(m, ompl(S, x - .6, x + .6, .95, H_), 'stucco', (1, 1, 1), tint=1); m.quad((x - .3, .95, -.18), (x + .3, .95, -.18), (x + .3, 2.2, -.18), (x - .3, 2.2, -.18), mat='W', layer=0, ao=False)
    quads(m, [((-1.8, 0, 0), (1.8, 0, 0), (1.8, .95, 0), (-1.8, .95, 0))], 'stucco', (1, 1, 1), tint=1); box(m, (0, .84, .05), (3.6, .12, .12), 'llis', ch=0, faces='yYZ', col=(.82, .74, .64))
def mt_p_mao(m):
    """Fachada de ladrillo y revoco crema: ventana en arco con recercado de ladrillo y fajas de ladrillo. Tinte = revoco."""
    br = hexc('#a5694a'); S, T = arquet(m, 0, .5, .72, 1.95, br, m.q(8, 5), .27, .24, .05); quads(m, ompl(S, -1.8, 1.8, .72, H_ - .3), 'stucco', (1, 1, 1), tint=1); quads(m, [((-1.8, .3, 0), (1.8, .3, 0), (1.8, .72, 0), (-1.8, .72, 0))], 'stucco', (1, 1, 1), tint=1)
    m.quad((-.5, .72, -.22), (.5, .72, -.22), (.5, 2.45, -.22), (-.5, 2.45, -.22), mat='W', layer=0, ao=False); quads(m, [((-1.8, 0, .04), (1.8, 0, .04), (1.8, .3, .04), (-1.8, .3, .04)), ((-1.8, H_ - .3, .04), (1.8, H_ - .3, .04), (1.8, H_, .04), (-1.8, H_, .04))], 'llis', br)
    if not m.lod: box(m, (0, 1.55, -.18), (.06, 1.8, .05), 'paintwood', ch=0, faces='xXZ', col=hexc('#d8d2c4')); box(m, (0, .66, .07), (1.7, .12, .18), 'llis', ch=0, faces='xXyYZ', col=(.85, .8, .72)); [box(m, (s * 1.62, 1.55, .02), (.36, 2.5, .06), 'matte', ch=0, faces='xXZ', col=np.array(br) * .88) for s in (-1,)]

# ---------------------------------------------------------------- farolas
def mt_fanal(m):
    """Farola de hierro de la plaza: farol ambar de cuatro caras, tejadillo conico y remate en cruz. 5.6 m."""
    k = dict(layer='paintmetal', col=ACER); m.lathe([(.24, 0), (.24, .12), (.17, .18), (.14, .75), (.16, .8), (.105, .88)], m.q(10, 6), **k); m.tube([(0, .85, 0), (0, 3.95, 0)], [.10, .075], m.q(7, 4), caps=False, **k); m.lathe([(.075, 3.6), (.12, 3.66), (.075, 3.74)], m.q(8, 5), **k) if not m.lod else 0
    for i in range(m.q(4, 0)):
        with m.at(0, 0, 0, ry=i * np.pi / 2): m.tube([(.07, 3.55, 0), (.24, 3.62, 0), (.30, 3.8, 0), (.2, 3.98, 0)], .018, 4, **k)
    m.lathe([(.08, 3.95), (.25, 4.02), (.27, 4.08), (.2, 4.1)], m.q(8, 5), **k)
    with m.at(0, 0, 0, ry=np.pi / 4): m.lathe([(.225, 4.1), (.27, 4.62)], 4, 'gloss', col=hexc('#e6b45c'), em=1.3, ao=False)
    if not m.lod: [m.rod((s * .165, 4.1, t * .165), (s * .195, 4.62, t * .195), .015, 4, **k) for s in (-1, 1) for t in (-1, 1)]
    m.lathe([(.27, 4.62), (.40, 4.60), (.37, 4.67), (.16, 4.9), (.055, 5.08), (.05, 5.12), (.075, 5.17), (0, 5.24)], m.q(10, 6), **k)
    m.rod((0, 5.2, 0), (0, 5.66, 0), .014, 4, **k); m.rod((-.13, 5.49, 0), (.13, 5.49, 0), .014, 4, **k)
    if not m.lod: [m.ball(p, .026, 5, 4, **k) for p in ((-.14, 5.49, 0), (.14, 5.49, 0), (0, 5.67, 0))]
def mt_fanal_g(m):
    """Farola moderna del paseo: baculo gris con pantalla redonda y cesta de geranios. El brazo mira a +Z."""
    k = dict(layer='paintmetal', col=hexc('#8b969d')); m.tube([(0, 0, 0), (0, 5.6, 0)], [.075, .05], m.q(8, 5), **k); m.lathe([(.13, 0), (.13, .25), (.075, .32)], m.q(8, 5), **k) if not m.lod else 0
    m.tube([(0, 5.5, 0), (0, 5.58, .5), (0, 5.55, .8)], .032, m.q(6, 4), **k)
    with m.at(0, 5.42, 1.05): m.lathe([(.30, .0), (.36, .03), (.33, .12), (.16, .19), (0, .2)], m.q(12, 7), **k); m.lathe([(0, .02), (.3, .0)][::-1], m.q(12, 7), 'gloss', col=hexc('#fff0d0'), em=.5, ao=False, flip=False)
    m.lathe([(.08, 2.72), (.30, 2.78), (.40, 3.0), (.42, 3.08), (.3, 3.06)], m.q(10, 6), 'plastic', col=hexc('#5c676b'))
    if m.lod: m.ball((0, 3.2, 0), .55, 7, 4, 'matte', (1, .5, 1), col=hexc('#b32a1a'), ao=False)
    else:
        for i in range(7): a = i * TAU / 7; cluster(m, (math.sin(a) * .22, 2.98, math.cos(a) * .22), (math.sin(a), .75, math.cos(a)), .5, PX['geranium'], (math.sin(a), .8, math.cos(a)), 1.05, .25, 2)
        cluster(m, (0, 3.05, 0), UP, .5, PX['geranium'], UP, 1.05, .25, 2)

# ---------------------------------------------------------------- pergola del paseo
def mt_pergola(m):
    """Tramo de 8 m de marquesina: poste verde en el borde exterior (z = 0) y losa crema en voladizo hacia la calzada (-Z). Placas solares encima."""
    cr = hexc('#ddd2b4'); L = 8.; k = dict(layer='paintmetal', col=VERD)
    for x in (-2, 2): m.box((x, 1.65, 0), (.11, 3.4, .11), ch=.01, faces='xXyYzZ' if not m.lod else 'xXzZ', **k); m.box((x, 3.32, -1.5), (.1, .16, 3.5), ch=0, faces='xXyzZ', **k) if not m.lod else 0
    Z = [(.45, 3.40), (.5, 3.52), (.45, 3.70), (-3.3, 3.86), (-3.52, 3.78), (-3.58, 3.6), (-3.3, 3.5), (-2.8, 3.42)] if not m.lod else [(.45, 3.4), (.45, 3.7), (-3.5, 3.86), (-3.5, 3.46)]
    n = len(Z); quads(m, [((-L / 2, Z[i][1], Z[i][0]), (L / 2, Z[i][1], Z[i][0]), (L / 2, Z[(i + 1) % n][1], Z[(i + 1) % n][0]), (-L / 2, Z[(i + 1) % n][1], Z[(i + 1) % n][0])) for i in range(n)], 'llis', cr)
    if not m.lod: [quads(m, [[(s * L / 2, y, z) for z, y in q[::s]] for q in ((Z[0], Z[1], Z[2], Z[7]), (Z[7], Z[2], Z[3], Z[6]), (Z[6], Z[3], Z[4], Z[5]))], 'llis', np.array(cr) * .8) for s in (-1, 1)]
    for x in (np.arange(4) * 1.96 - 2.94 if not m.lod else (0,)):
        w = 1.86 if not m.lod else 7.7; quads(m, [((x - w / 2, 3.745, .2), (x + w / 2, 3.745, .2), (x + w / 2, 3.89, -3.1), (x - w / 2, 3.89, -3.1))], 'gloss', hexc('#1c2532'))

# ---------------------------------------------------------------- paradas de mato i mel
def text(m, s, c, alt, col, lay='matte', em=0, sal=.0):
    """Rotulo con la letra de Blender, plano, mirando a +Z y centrado."""
    import bpy
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = alt; cu.resolution_u = 2; ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); me = ob.to_mesh(); me.calc_loop_triangles()
    V = np.array([v.co[:] for v in me.vertices], float).reshape(-1, 3); F = np.array([t.vertices[:] for t in me.loop_triangles], int); e = V[F]; n = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])[:, 2]; F[n < 0] = F[n < 0][:, ::-1]
    P = V + A(*c) + A(0, 0, sal); n0 = len(m.parts); m.raw('U', P, np.tile((0, 0, 1.), (len(P), 1)), P[:, :2], F, lay, col=col, em=em, ao=False); ob.to_mesh_clear(); bpy.data.objects.remove(ob)
def mt_tenda(m):
    """Carpa blanca de 3 x 3 m con cubierta de pabellon."""
    k = dict(layer='steel', col=(.75, .76, .78)); s = 1.45; n = m.q(5, 2); w = hexc('#f4f1ea')
    for x in (-s, s):
        for z in (-s, s): m.rod((x, 0, z), (x, 2.2, z), .025, m.q(5, 3), caps=False, **k)
    for i in range(4):
        with m.at(0, 0, 0, ry=i * np.pi / 2):
            t = np.linspace(0, 1, n + 1); G = [[(u * 1.5 * (1 - q), 2.22 + 1.05 * q ** 1.35 + .02 * math.cos(u * 6) * (1 - q), 1.5 * (1 - q)) for u in np.linspace(-1, 1, m.q(5, 3))] for q in t]; m.grid(G, 'canvas', double=True, col=w, ao=False)
            m.grid([[(u * 1.5, y - (.03 * math.sin(u * 9) if y < 2.1 else 0), 1.5 + (.02 * math.sin(u * 7) if y < 2.1 else 0)) for u in np.linspace(-1, 1, m.q(7, 3))] for y in (1.96, 2.22)], 'canvas', double=True, col=np.array(w) * .97, ao=False, wind=np.array([[.12] * m.q(7, 3), [0] * m.q(7, 3)]))
    m.box((0, 2.12, 1.52), (2.3, .36, .03), 'matte', ch=0, faces='xXyYZ', col=hexc('#f3ecd6')); text(m, 'MATÓ I MEL', (0, 2.12, 1.545), .33, hexc('#5a2f16')) if not m.lod else m.box((0, 2.12, 1.54), (1.8, .14, .01), 'matte', ch=0, faces='Z', col=hexc('#8a6a50'))
def mt_parada(m):
    """Mostrador con quesos de mato, tarros de miel e higos."""
    r = m.rng; m.box((0, .45, 0), (2.5, .9, .75), 'canvas', ch=.02, col=hexc('#e8e2d2')); m.box((0, .5, .385), (2.5, .55, .02), 'canvas', ch=0, faces='xXyYZ', col=hexc('#7f9a4a')); m.box((0, .92, 0), (2.62, .05, .85), 'planks', ch=0, col=(.9, .75, .55)); mel = hexc('#c07a18'); y = .945
    for i in range(m.q(5, 2)):  # quesos
        x = -1.02 + i * m.q(.24, .5); z = -.12 + .24 * (i % 2); m.tube([(x, y, z), (x, y + .11, z)], [m.q(.115, .2), m.q(.105, .19)], m.q(8, 5), 'matte', col=hexc('#f6f3e8'))
    for a in range(m.q(3, 1)):  # tarros apilados
        for i in range(m.q(5 - a, 1)):
            x = m.q(.1 + (i + a * .5) * .15, .42); m.tube([(x, y + a * .17, .05), (x, y + a * .17 + m.q(.12, .4), .05)], m.q(.062, .3), m.q(6, 4), 'gloss', col=mel); m.tube([(x, y + a * .17 + .12, .05), (x, y + a * .17 + .155, .05)], .066, 6, 'paintmetal', col=hexc('#d8b04a')) if not m.lod else 0
    m.box((1.0, y + .06, .02), (.42, .12, .5), 'wicker', ch=.01)
    for i in range(m.q(8, 2)): m.ball((1.0 + r.uniform(-.15, .15), y + .15 + r.uniform(0, .05), .02 + r.uniform(-.18, .18)), m.q(.045, .14), m.q(5, 4), 3, 'matte', (1, 1.1, 1), col=hexc('#4a2a48'))

# ---------------------------------------------------------------- mobiliario
def mt_totem(m):
    rd = hexc('#b8242b'); m.box((0, 1.35, 0), (.95, 2.7, .42), 'paintmetal', ch=.02, col=rd); m.box((0, 2.72, 0), (.98, .06, .45), 'steel', ch=0, faces='xXYzZ')
    for z, ry in ((.215, 0), (-.215, np.pi)):
        with m.at(0, 0, z, ry=ry):
            if not m.lod: text(m, 'MONTSERRAT', (0, 2.45, .005), .125, (.95, .93, .9)); [m.quad((-.36, y, .005), (-.36 + w, y, .005), (-.36 + w, y + .035, .005), (-.36, y + .035, .005), layer='matte', col=(.9, .82, .8), ao=False) for y, w in zip(np.arange(2.2, .9, -.13), (.5, .62, .42, .66, .55, .6, .38, .64, .5, .58))]
            else: m.quad((-.36, 1.0, .005), (.3, 1.0, .005), (.3, 2.3, .005), (-.36, 2.3, .005), layer='matte', col=(.55, .16, .17), ao=False)
def mt_test(m):
    """Cuenco negro con lavanda y boj."""
    m.lathe([(.30, 0), (.34, .05), (.30, .1), (.58, .34), (.74, .56), (.76, .62), (.68, .62), (.5, .5)], m.q(14, 7), 'plastic', col=hexc('#2a2c2e')); m.lathe([(0, .54), (.66, .56)][::-1], m.q(10, 6), 'matte', col=hexc('#3a2c20'), ao=False)
    with m.at(0, .5, 0): shrub(m, PX['bush'], .62, 1.1, 9, 4, 1.0, .95)
def mt_pilar(m):
    """Dado de piedra con cuenco de flores."""
    m.lodk = 2; [mur_dau(m, i) for i in range(4)]; m.box((0, 1.24, 0), (1.12, .1, 1.12), 'concrete', ch=.01, col=MOLL); m.lathe([(.2, 1.28), (.22, 1.32), (.5, 1.52), (.54, 1.62), (.46, 1.62)], m.q(12, 7), 'concrete', col=hexc('#d9cdb4'))
    with m.at(0, 1.5, 0): shrub(m, PX['geranium'], .42, .95, m.q(9, 4), 4, 1.15, 1.1)
def mur_dau(m, i):
    with m.at(0, 0, 0, ry=i * np.pi / 2):
        with m.at(0, 0, .5): mur(m, -.5, .5, 0, 1.2, PEDRA, (), .4, .55)
def mt_bola(m):
    """Machon de pretil rematado en bola."""
    box(m, (0, .5, 0), (.62, 1.0, .62), 'llis', ch=0, faces='xXzZ', col=PEDRA[1]); box(m, (0, 1.04, 0), (.74, .1, .74), 'llis', ch=0, col=MOLL); m.lathe([(.16, 1.08), (.11, 1.16)], m.q(8, 5), 'matte', col=MOLL); m.ball((0, 1.42, 0), .29, m.q(10, 6), m.q(7, 4), 'matte', col=PEDRA[1])
def mt_platan(m, seed=5):
    """Platano de sombra del paseo: tronco claro moteado y copa abierta."""
    m.rng = r = np.random.default_rng(seed); H = 2.7; bk = (1, .93, .78); m.tube(curve((0, -.3, 0), (.08, H, .05), (.05, 0, 0), m.q(6, 3)), np.linspace(.145, .10, m.q(6, 3)), m.q(8, 5), 'concrete', caps=False, col=bk); c = A(.05, 5.1, .05)
    for i in range(m.q(6, 3)): a = i * GA; m.tube(curve((.07, H - .15, .05), (math.sin(a) * 1.35, H + 1.7 + .5 * (i % 2), math.cos(a) * 1.35), (0, -.18, 0), 4), np.linspace(.07, .025, 4), m.q(5, 3), 'concrete', caps=False, col=bk)
    n = m.q(60, 26); R = A(2.6, 1.6, 2.6)
    for i in range(n):
        v = 1 - 1.72 * (i + .5) / n; h = math.sqrt(max(0, 1 - v * v)); a = i * GA; o = A(math.sin(a) * h, v, math.cos(a) * h); g = r.uniform(.95, 1.2)
        for j in range(m.q(2, 1)): t = r.uniform(0, 3.1); s = nrm(np.cross(o, A(math.sin(t), .3, math.cos(t)))); k = (.60 + .26 * (v + 1)) * r.uniform(.85, 1.12); m.card(c + o * R * r.uniform(.42, .74), nrm(o + r.normal(0, .25, 3)), s, m.q(1.4, 2.0), m.q(1.5, 2.15), PX['bush'], n=lambda P: (P - c) * A(.8, 1.1, .8) + UP * .4, wind=(.15, .5), col=np.clip(A(1.45, 1.42, .74) * k * g, 0, 1.9))
    if m.lod: # con tan pocas ramas se veia el cielo a traves: nucleo oscuro y una capa de hojas de cara hacia fuera
        m.ball(c, 1., 7, 5, 'matte', sq=(1.25, .75, 1.25), col=(.016, .022, .008), ao=False)
        for i in range(15):
            v = .92 - 1.62 * (i + .5) / 15; h = math.sqrt(max(0, 1 - v * v)); a = i * GA + .5; o = A(math.sin(a) * h, v, math.cos(a) * h); w = nrm(UP - o * v * .98 + A(math.cos(a), 0, -math.sin(a)) * r.uniform(-.5, .5)); m.card(c + o * R * .60 - w * 1.05, nrm(w + o * .18), nrm(np.cross(w, o)), 2.1, 2.2, PX['bush'], n=lambda P: (P - c) * A(.8, 1.1, .8) + UP * .4, wind=(.15, .5), col=np.clip(A(1.45, 1.42, .74) * (.56 + .24 * (v + 1)) * r.uniform(.9, 1.15), 0, 1.9))
    for i in range(m.q(9, 0)): # fronda interior
        a = i * GA; e = -.35 + .7 * (i % 3) / 2; o = nrm(A(math.sin(a), e, math.cos(a))); s = nrm(np.cross(o, A(0, 1, 0) if i % 2 else A(math.cos(a), .9, -math.sin(a)))); m.card(c - o * A(.95, .7, .95), o, s, 2.1, m.q(1.9, 2.3), PX['bush'], n=lambda P: (P - c) * A(.8, .6, .8) + UP * .7, wind=(.1, .3), col=A(1.45, 1.42, .74) * (.60 + .05 * (i % 3)))

# ---------------------------------------------------------------- coches y autocares aparcados
def carcassa(m, L, W, perf, z_, col, **k):
    """Casco por secciones: perf(z) -> [(x, y)...] de la mitad derecha, de abajo arriba; simetrico."""
    G = []
    for z in z_: h = perf(z); G.append([(x, y, z) for x, y in h] + [(-x, y, z) for x, y in h[::-1]])
    m.grid(np.array(G), 'gloss', col=col, flip=False, **k)
def roda(m, x, y, z, r, w):
    with m.at(x, y, z, rz=np.pi / 2): m.lathe([(0, -w / 2), (r * .55, -w / 2), (r, -w / 2 + .02), (r, w / 2 - .02), (r * .55, w / 2), (0, w / 2)], m.q(12, 7), 'rubber'); [m.lathe([(0, s * w / 2 + s * .006), (r * .58, s * w / 2 + s * .006)][::1 if s < 0 else -1], m.q(9, 5), 'steel', col=(.7, .7, .72)) for s in ((-1, 1) if not m.lod else ())]
def mt_cotxe(m):
    """Utilitario aparcado, 4.1 m: carroceria redondeada en planta y en alzado, habitaculo con montantes y cristales. Tinte = pintura."""
    vi, neg = hexc('#0c1216'), (.03, .03, .034); q0 = not m.lod
    Z = [-2.05, -2.0, -1.86, -1.55, -1.0, .3, 1.0, 1.35, 1.66, 1.88, 2.0, 2.05] if q0 else [-2.04, -1.8, 0, 1.1, 1.75, 2.04]
    hw = lambda z: np.interp(z, [-2.05, -2.0, -1.86, -1.5, 0, 1.5, 1.7, 1.88, 2.0, 2.05], [.60, .74, .83, .875, .885, .87, .845, .77, .63, .50])
    sup = lambda z: np.interp(z, [-2.05, -2.0, -1.86, -1.3, .9, 1.2, 1.66, 1.88, 2.0, 2.05], [.68, .87, .955, .975, .965, .94, .86, .78, .66, .56]); inf = lambda z: np.interp(z, [-2.05, -1.88, -1.5, 1.5, 1.88, 2.05], [.42, .27, .21, .21, .25, .40])
    def sec(z): w, h, b = hw(z), sup(z), inf(z); return [(w - .07, b), (w - .004, b + .09), (w, (b + h) / 2), (w - .012, h - .15), (w - .06, h - .035), (w * .55, h + .014), (0, h + .026)] if q0 else [(w - .03, b), (w, (b + h) / 2), (w - .05, h - .03), (0, h + .02)]
    carcassa(m, 4.1, 1.77, sec, Z, (1, 1, 1), tint=1)
    for z, s in ((Z[-1], 1), (Z[0], -1)):
        P = sec(z); [m.quad(*(t if s > 0 else t[::-1]), layer='gloss', tint=1, ao=False) for t in (((-a[0], a[1], z), (a[0], a[1], z), (b[0], b[1], z), (-b[0], b[1], z)) for a, b in zip(P, P[1:]))]
    m.quad((-.8, .23, -1.7), (.8, .23, -1.7), (.8, .23, 1.7), (-.8, .23, 1.7), layer='matte', col=(.02, .02, .02), ao=False)
    # habitaculo: perfil del costado de atras adelante; t = media anchura a cada cota
    C = [(-1.86, .95), (-1.66, 1.26), (-1.44, 1.42), (-1.1, 1.485), (-.45, 1.51), (.12, 1.48), (.4, 1.385), (1.12, .94)] if q0 else [(-1.86, .95), (-1.45, 1.42), (-.4, 1.51), (.35, 1.40), (1.12, .94)]; t = lambda y: .775 - (y - .94) * .30 - .05 * max(0, (y - 1.36) / .15) ** 2
    m.grid(np.array([[(k * t(y), y + (.012 if abs(k) < 1 and y > 1.3 else 0), z) for k in ((-1, -.62, 0, .62, 1) if q0 else (-1, 0, 1))] for z, y in C]), 'gloss', col=(1, 1, 1), tint=1, flip=True)
    for s in (-1, 1): m.grid(np.array([[(s * t(max(.9, y * f + .93 * (1 - f))), y * f + .93 * (1 - f), z) for f in ((0, .55, 1) if q0 else (0, 1))] for z, y in C]), 'gloss', col=(1, 1, 1), tint=1, flip=s > 0)
    def vidre(P):  # cristal a ras, un pelo por fuera; P = [(x, y, z)...] cuatro esquinas
        P = A(*P); n = nrm(np.cross(P[1] - P[0], P[2] - P[0])); n = n if n @ (P.mean(0) - A(0, 1.0, -.3)) > 0 else -n; P = P + n * .012; m.quad(*(P if np.cross(P[1] - P[0], P[2] - P[0]) @ n > 0 else P[::-1]), layer='gloss', col=vi, ao=False)
    vidre([(-.60, 1.36, .44), (.60, 1.36, .44), (.71, 1.0, 1.025), (-.71, 1.0, 1.025)]); vidre([(-.55, 1.385, -1.50), (.55, 1.385, -1.50), (.64, 1.06, -1.79), (-.64, 1.06, -1.79)])
    for s in (-1, 1):
        x = lambda y: s * (t(y) + .004); lat = lambda *q: vidre([(x(y), y, z) for z, y in q]); lat((.93, 1.0), (.36, 1.35), (-.28, 1.405), (-.28, 1.0)); lat((-.36, 1.0), (-.36, 1.405), (-1.05, 1.39), (-1.05, 1.0)); lat((-1.12, 1.0), (-1.12, 1.385), (-1.36, 1.345), (-1.62, 1.03))
        for z in (-1.28, 1.30):
            a = np.linspace(-.3, np.pi + .3, 10 if q0 else 6); X = s * (hw(z) + .005); llis(m, [[(X, .34 + .385 * math.sin(u), z + s * .385 * math.cos(u)) for u in (a[i], a[i + 1], a[-2 - i], a[-1 - i])][::-1] for i in range(len(a) // 2)], (.012, .012, .013), 'matte'); roda(m, s * (hw(z) - .085), .32, z, .32, .2)
        if q0:
            m.box((s * .56, .70, 1.93), (.36, .13, .2), 'gloss', ch=.045, col=(.86, .89, .92)); m.box((s * .70, .82, -1.91), (.24, .24, .17), 'gloss', ch=.045, col=hexc('#8e1414')); m.box((s * .93, 1.03, .80), (.17, .12, .10), 'gloss', ch=.03, col=(1, 1, 1), tint=1)
            for z, a, b in ((.84, .36, .9), (-.32, .30, .93), (-1.02, .62, .93)): m.box((s * (hw(z) - .002), (a + b) / 2, z), (.012, b - a, .012), 'plastic', ch=0, faces='xXzZ', col=neg, ao=False)
            for z in (-.16, -.92): m.box((s * (hw(z) + .008), .81, z), (.03, .025, .17), 'plastic', ch=.006, col=neg)
            m.box((s * (hw(0) - .008), .27, .01), (.03, .09, 1.84), 'plastic', ch=.01, col=neg)
    if q0:
        for z, s in ((2.03, 1), (-2.03, -1)): m.box((0, .36, z - s * .05), (1.12, .13, .16), 'plastic', ch=.04, col=neg); m.box((0, .50 if s > 0 else .56, z + s * .035), (.52, .11, .02), 'matte', ch=0, faces='zZ', col=(.85, .85, .82))
        m.box((0, .605, 2.03), (.74, .055, .07), 'plastic', ch=.015, col=neg)
def mt_autocar(m):
    """Autocar de excursion de 11.6 m; blanco con franja. Tinte = franja."""
    bl = hexc('#eceae4'); vi = hexc('#0e1418'); L, W, Y0, Y1 = 5.8, 1.25, .38, 3.35; r = .22
    sec = lambda k: [(W * k - .03, Y0), (W * k, .7), (W * k, Y1 - .45), (W * k - .06, Y1 - .15), (W * k - .3, Y1), (0, Y1 + .04)]
    Z = [(-L, .93), (-L + .12, 1), (L - .35, 1), (L - .05, .96), (L, .92)] if not m.lod else [(-L, 1), (L, .97)]; G = [[(x, y, z) for x, y in sec(k)] + [(-x, y, z) for x, y in sec(k)[::-1]] for z, k in Z]; m.grid(np.array(G), 'gloss', col=bl, flip=False)
    for z, k, s in ((L, Z[-1][1], 1), (-L, Z[0][1], -1)): w = W * k - .02; q = [((-w, Y0, z), (w, Y0, z), (w, Y1 - .2, z), (-w, Y1 - .2, z)), ((-w, Y1 - .2, z), (w, Y1 - .2, z), (w - .28, Y1 + .02, z), (-w + .28, Y1 + .02, z))]; llis(m, q if s > 0 else [t[::-1] for t in q], bl, 'gloss')
    for s in (-1, 1):
        for z in (-3.4, 3.35): t = np.linspace(-.35, np.pi + .35, m.q(9, 5)); llis(m, [[(s * (W + .006), .5 + .6 * math.sin(a), z + s * .6 * math.cos(a)) for a in (t[i], t[i + 1], t[-2 - i], t[-1 - i])][::-1] for i in range(len(t) // 2)], (.012, .012, .013), 'matte')
        x = s * (W + .012); q = lambda a, b, c, d, e=0: ((x + s * e, c, b), (x + s * e, c, a), (x + s * e, d, a), (x + s * e, d, b)) if s > 0 else ((x + s * e, c, a), (x + s * e, c, b), (x + s * e, d, b), (x + s * e, d, a)); llis(m, [q(-L + .25, L - .5, 1.55, 2.72)], vi, 'gloss'); quads(m, [q(-L + .1, L - .3, .95, 1.22)], 'gloss', (1, 1, 1), tint=1)
        if not m.lod: [quads(m, [q(z - .03, z + .03, 1.55, 2.72, .006)], 'plastic', (.03, .03, .03)) for z in np.linspace(-4.1, 4.0, 6)]
        for z in (-3.4, 3.35): roda(m, s * 1.13, .48, z, .48, .3)
    # luna delantera con los montantes en negro hasta las ventanas, franja que da la vuelta y luna de atras
    k0 = Z[-1][1]; wf = W * k0 - .03; llis(m, [((-wf, 1.42, L + .012), (wf, 1.42, L + .012), (wf - .02, 2.86, L + .012), (-wf + .02, 2.86, L + .012)), ((-.72, 2.9, L + .012), (.72, 2.9, L + .012), (.68, 3.12, L + .012), (-.68, 3.12, L + .012))], vi, 'gloss')
    quads(m, [((-wf, .95, L + .012), (wf, .95, L + .012), (wf, 1.22, L + .012), (-wf, 1.22, L + .012)), ((wf, .95, -L - .012), (-wf, .95, -L - .012), (-wf, 1.22, -L - .012), (wf, 1.22, -L - .012))], 'gloss', (1, 1, 1), tint=1)
    llis(m, [((.95, 1.75, -L - .012), (-.95, 1.75, -L - .012), (-.95, 2.8, -L - .012), (.95, 2.8, -L - .012))], vi, 'gloss')
    if not m.lod:
        for s in (-1, 1): m.box((s * .85, .82, L), (.42, .2, .06), 'gloss', ch=.01, col=(.95, .95, .9)); m.box((s * 1.0, 1.1, -L), (.2, .5, .05), 'gloss', ch=.01, col=hexc('#a01818')); m.tube([(s * 1.05, 3.1, L - .1), (s * 1.3, 3.0, L + .35), (s * 1.3, 2.5, L + .4)], .03, 5, 'plastic', col=(.03, .03, .03)); m.box((s * 1.3, 2.35, L + .4), (.2, .42, .1), 'plastic', ch=.02, col=(.03, .03, .03))
        m.box((0, .45, L - .02), (2.2, .2, .1), 'plastic', ch=.02, col=(.05, .05, .05)); quads(m, [((-.015, 1.42, L + .02), (.015, 1.42, L + .02), (.015, 2.86, L + .02), (-.015, 2.86, L + .02)), ((-.8, 1.44, L + .02), (-.1, 1.44, L + .02), (-.1, 1.48, L + .02), (-.8, 1.48, L + .02)), ((.1, 1.44, L + .02), (.8, 1.44, L + .02), (.8, 1.48, L + .02), (.1, 1.48, L + .02))], 'plastic', (.04, .04, .04)); m.quad((-.6, 2.95, L + .02), (.5, 2.95, L + .02), (.5, 3.06, L + .02), (-.6, 3.06, L + .02), layer='matte', col=(.75, .42, .08), ao=False)

MODELS = dict(mt_arcada=(mt_arcada, 2), mt_arcada_cap=(mt_arcada_cap, 2), mt_botiga=(botiga(True), 2), mt_botiga_b=(botiga(False), 2), mt_aparador=(mt_aparador, 2), mt_tendal=(mt_tendal, 2), mt_estatua=(mt_estatua, 2), mt_pastoral=(mt_pastoral, 2),
              mt_claustre=(mt_claustre, 2), mt_claustre_c=(mt_claustre_c, 2), mt_porxo=(mt_porxo, 2), mt_mirador=(mt_mirador, 2), mt_p_hotel=(mt_p_hotel, 2), mt_p_pedra=(mt_p_pedra, 2), mt_p_arquet=(mt_p_arquet, 2), mt_p_mao=(mt_p_mao, 2),
              mt_fanal=(mt_fanal, 2), mt_fanal_g=(mt_fanal_g, 2), mt_pergola=(mt_pergola, 2), mt_tenda=(mt_tenda, 2), mt_parada=(mt_parada, 2), mt_totem=(mt_totem, 2), mt_test=(mt_test, 2), mt_pilar=(mt_pilar, 2),
              mt_bola=(mt_bola, 2), mt_platan=(mt_platan, 2), mt_cotxe=(mt_cotxe, 2), mt_autocar=(mt_autocar, 2))
_g = dict(ao_dist=2.2, rays=26, ao_min=.22); _p = dict(ao_dist=.5, rays=24, ao_min=.4, ground=False)
AO = {**{k: _g for k in ('mt_arcada', 'mt_arcada_cap', 'mt_claustre', 'mt_claustre_c', 'mt_porxo', 'mt_mirador')}, **{k: _p for k in MODELS if k[:5] == 'mt_p_'}, 'mt_botiga': dict(ao_dist=1.8, rays=24, ao_min=.22, ground=False), 'mt_botiga_b': dict(ao_dist=1.8, rays=24, ao_min=.22, ground=False),
      'mt_pastoral': dict(ao_dist=2.0, rays=20, ao_min=.25), 'mt_pergola': dict(ao_dist=2.4, rays=24, ao_min=.35), 'mt_fanal': dict(ao_dist=.8, rays=20), 'mt_fanal_g': dict(ao_dist=.8, rays=20)}
