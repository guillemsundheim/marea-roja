"""Bosque y aparejos de la vall de Nuria: pino negro y abetos con la nieve de las ramas en geometria, rodal para las laderas, tronco
plateado, matas, pedruscos, montones de la quitanieves; y lo de las pistas: redes, avisos, canas de nieve, acolchados, balizas.
blender -b --factory-startup -P tools/blender/props_build.py -- nuria_bosc"""
from props_lib import *
from props_vegetation import GA, UP, PX, curve, pine_stump, shade
from props_beach import flagpole
from props_montserrat_bosc import FULLA, PINASSA, TERRA, L_, ample, arcp, cinta, cuv, fletxa, pla, sst, text
PELL = (640, 1330, 256, 320)      # parte maciza de la hoja menuda, con claros pequenos: piel de las copas lejanas
TARONJA, VERM, GROC, NEGRE, BLANC, BLAU, VERD, MARRO = (hexc(c) for c in ('#f0561d', '#d92a1c', '#f2c21a', '#101113', '#eef0f0', '#1f55b8', '#17824a', '#5a3a24'))
NEU = (.86, .888, .93)            # el blanco del suelo (render/neu.js), para los cantos de la nieve gruesa
TO = A(.80, .73, .70)             # el verde del atlas es de costa: aqui, oscuro y tirando a oliva
SEC = 16                          # em = 16: cara pintada en la que no cuaja la nieve

def neva(fn):
    """La nieve cuaja segun el AO del vertice (render/neu.js: nada por debajo de .30, toda desde .62). En el follaje ese AO viaja en el canal de capa,
    que ahi no se usa; en lo demas, las caras con em = SEC quedan secas."""
    def f(m):
        fin = m.finish
        def acaba(**k):
            fin(**k)
            for mat, (_, _, _, C, D, _) in m.out.items():
                if mat == 'F': C[:, 3] = D[:, 0] / 255; D[:, 0] = 0
                else: q = D[:, 2] > 254; C[q, 3] = .28; D[q, 2] = 0
            return m
        m.finish = acaba; fn(m)
    return f
def fulla(m, P, uv, N, ao, col, wind):
    P = np.asarray(P, float); sh = P.shape[:2]; col = np.asarray(col, float); col = col[..., None] * A(1, 1, 1) if col.ndim == 2 else col
    m.grid(P, np.clip(np.broadcast_to(ao, sh).ravel() * 255, 0, 255), mat='F', uv=uv, N=np.broadcast_to(nrm(N), P.shape), wind=np.broadcast_to(wind, sh), col=np.clip(np.broadcast_to(col, P.shape), 0, 1), ao=False)
def zig(n, r, j=.1): return np.clip((np.arange(n) % 2) * .9 + .05 + r.uniform(-j, j, n), 0, 1)

# ------------------------------------------------------------------ coniferas
def branca(m, b, az, el, cau, L, W, cell, k, neu, obre=.74):
    """Rama a dos aguas que sigue su peso; encima, la nieve: un lomo de tres filas que deja asomar las puntas."""
    r = m.rng; d = A(math.sin(az), 0, math.cos(az)); s = A(math.cos(az), 0, -math.sin(az)); n = 3; t = np.linspace(0, 1, n); P = [A(*b)]
    for i in range(n - 1): e = el - cau * (t[i] + t[i + 1]) / 2; P.append(P[-1] + (d * math.cos(e) + UP * math.sin(e)) * L / (n - 1))
    P = np.array(P); T = nrm(np.gradient(P, axis=0)); up = nrm(np.cross(T, s)); up = np.where((up @ UP)[:, None] < 0, -up, up); w = W / 2
    G = np.stack([P - (s * math.cos(obre) + UP * math.sin(obre)) * w, P, P + (s * math.cos(obre) - UP * math.sin(obre)) * w], 1); x, y, pw, ph = cell
    u = np.array([0, .5, 1.]); uv = np.stack(np.broadcast_arrays((x + 2 + (pw - 4) * u[None]) / 2048, 1 - (y + ph - 2 - (ph - 4) * t[:, None]) / 2048), -1)
    N = d * .75 + UP * .42 + np.array([-1, 0, 1])[None, :, None] * s * .55; f = .62 + .38 * t[:, None]
    fulla(m, G, uv, np.broadcast_to(N, G.shape), .39, k * f[..., None] * TO, np.array([.06, .16, .30])[:, None])
    if not neu: return
    q = np.array([.10, .38, .68, .95]) + r.uniform(-.05, .05, 4); q[-1] = min(q[-1], .97); c = np.stack([np.interp(q, t, P[:, i]) for i in range(3)], 1); un = np.stack([np.interp(q, t, up[:, i]) for i in range(3)], 1)
    h = (.05 + .085 * W) * np.array([.7, 1.1, 1.0, .4]) * r.uniform(.75, 1.3, 4); ob = obre * .86; S = [c + un * h[:, None]]
    for sg in (-1, 1): ww = W * np.array([.15, .31, .25, .07]) * r.uniform(.65, 1.25, 4) * neu; S.append(c + (s * sg * math.cos(ob) - UP * math.sin(ob)) * ww[:, None] + un * .015)
    S = np.stack([S[1], S[0], S[2]], 1); fulla(m, S, cuv(FULLA, np.tile([.1, .5, .9], (4, 1)), np.tile(np.array([.1, .4, .6, .9])[:, None], (1, 3))), np.stack([UP * .8 + s * k_ * .95 + d * e_ for e_ in (-.2, .05, .2, .8) for k_ in (-1, .001, 1)]).reshape(4, 3, 3), np.array([[.58, .95, .58], [.66, 1, .66], [.66, 1, .66], [.55, .85, .55]]), .5, np.array([.07, .13, .20, .28])[:, None])
def nucli(m, prof, y0, H, ax, seg, rows, k, rad, ao=.30):
    """Alma opaca y oscura: que no se vea el cielo a traves."""
    r = m.rng; t = np.linspace(0, 1, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1) + r.uniform(0, 1); f = r.uniform(.85, 1.15, (rows + 1, seg)); f = np.concatenate([f, f[:, :1]], 1)
    D = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); G = np.stack([ax(y0 + (H - y0) * a * .97) + D * (prof(a) * rad * (1 - .62 * a) + .02) * f[i][:, None] for i, a in enumerate(t)])
    fulla(m, G, cuv(PELL, np.tile(zig(seg + 1, r), (rows + 1, 1)), np.tile(zig(rows + 1, r)[:, None], (1, seg + 1))), np.tile(D + UP * .1, (rows + 1, 1, 1)), ao, np.tile((k * (.7 + .5 * t))[:, None], (1, seg + 1))[..., None] * TO, .06)
def faldo(m, c, y0, y1, r0, r1, nb, ph, k, neu, wind=.12, fi=True):
    """Piso de ramas visto de lejos: corona en estrella, con la nieve en el hombro de cada rama y oscuro entre una y otra."""
    r = m.rng; n = 2 * nb; th = np.linspace(0, 2 * np.pi, n + 1) + ph; D = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); b = np.arange(n + 1) % 2 == 0; j = r.uniform(.84, 1.16, n); j = np.append(j, j[0]); dy = y1 - y0; dn = r.uniform(-.10, .10, n) * dy; dn = np.append(dn, dn[0])
    a0 = [c + UP * y1 + D * r0]; tip = c + D * (r1 * np.where(b, 1.0, .66) * j)[:, None] + UP * (y0 + np.where(b, 0, .16 * dy) + dn)[:, None]
    mid = c + D * (r1 * np.where(b, .62, .40) * j)[:, None] + UP * (y0 + dy * np.where(b, .46, .42))[:, None]
    G = np.stack([a0[0], mid, tip]) if fi else np.stack([a0[0], tip]); e = np.ones(n + 1)
    ao = np.stack([.34 * e, np.where(b, .46 + .34 * neu, .36), np.where(b, .54, .34)]) if fi else np.stack([(.44 + .28 * neu) * e, np.where(b, .52, .36)])
    kk = np.stack([.45 * e, np.where(b, .72, .34), np.where(b, 1.0, .46)]) if fi else np.stack([.62 * e, np.where(b, 1.0, .55)])
    N = np.stack([D * .8 + UP * .5, D * np.where(b, .42, .9)[:, None] + UP * np.where(b, .95, .25)[:, None], D + UP * .22]) if fi else np.stack([D * .55 + UP * .75, D + UP * .25])
    v = zig(len(G), r); fulla(m, G, cuv(PELL, np.tile(zig(n + 1, r), (len(G), 1)), np.tile(v[:, None], (1, n + 1))), N, ao, (k * kk)[..., None] * TO, wind)
def tronc(m, H, ax, rad, col, y=.0, seg=6):
    h = np.linspace(-.5, H, m.q(6, 2)); P = np.array([ax(v) for v in h])
    if m.lod: th = np.linspace(0, 2 * np.pi, 4); D = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); fulla(m, P[:, None] + D[None] * np.array([rad, rad * .7])[:, None, None], cuv(TERRA, np.tile([0, 1, 0, 1], (2, 1)), np.array([[.1] * 4, [.9] * 4])), np.tile(D, (2, 1, 1)), .32, np.broadcast_to(np.asarray(col) * .9, (2, 4, 3)), 0)
    else: m.tube(P, np.interp(h, [-.5, 0, .5, H], [rad * 1.5, rad * 1.3, rad, rad * .55]), seg, 'bark', caps=False, col=col, wind=np.linspace(0, .06, len(h)))
def conifera(seed, H, R, y0, n, forma, cell, el, cau, neu, lean=(0, 0), ample_=1.0, plens=.62, ks=(.62, 1.0), nb=6):
    """H alto, R radio, y0 arranque de la copa; forma(t): radio 0..1; el, cau: elevacion y caida de las ramas (abajo, arriba)."""
    ax = lambda y: A(lean[0], 0, lean[1]) * max(0, y / H) ** 1.6 + UP * y; prof = lambda t: R * forma(max(0, min(1, t))); mix = lambda ab, t: ab[0] + (ab[1] - ab[0]) * t
    def f(m):
        r = m.rng = np.random.default_rng(seed); C = H - y0
        if m.lod == 2:
            for i, (a, b) in enumerate([(0, .50), (.28, .78), (.58, 1.02)]): faldo(m, ax(y0 + C * a) * A(1, 0, 1), y0 + C * a - .25, y0 + C * b, prof(b) * .30, prof(a + .05) * 1.06, 3, i * 1.1 + 1, .60, neu, fi=False)
            return
        if m.lod:
            tronc(m, y0 + .8, ax, H * .018, (.6, .62, .66)); q = 6
            for i in range(q): a = i / q; b = min(1.03, a + 1.9 / q); faldo(m, ax(y0 + C * a) * A(1, 0, 1), y0 + C * a - .3, y0 + C * b, prof(b) * .30 + .02, prof(a + .06) * 1.08, max(4, nb - i // 2), i * 1.3 + 2, .72, neu)
            return
        tronc(m, H * .8, ax, H * .017, (.62, .60, .60)); nucli(m, prof, y0 - .15, H * 1.03, ax, 7, 6, .30, plens)
        for i in range(n):
            u = (i + .5) / n; t = 1 - (1 - u) ** .60 if i < n - 3 else .97; rr = prof(t); az = i * GA + r.uniform(-.3, .3); L = max(.42, rr * r.uniform(.80, 1.18) * (1 + .13 * math.sin(2 * az + seed) + .08 * math.sin(3 * az + 5 * t))); W = np.clip(L * r.uniform(.82, 1.08) * ample_, .62, 2.6); L, W = (L, W) if i < n - 3 else (.6, .30); d = A(math.sin(az), 0, math.cos(az)); e = mix(el, t) + r.uniform(-.14, .14) if i < n - 3 else 1.2
            branca(m, ax(y0 + C * t) + d * min(rr * .16, .3), az, e, mix(cau, t), L, W, cell, mix(ks, t) * r.uniform(.82, 1.12), (.45 + .55 * neu) * r.uniform(.7, 1.25) if r.random() < .28 + .64 * neu else 0)
    return neva(f)
pinet = lambda t: (1 - t) ** .72 * (.70 + .30 * float(sst(0, .16, t)))    # pino negro: copa llena y punta roma
abet = lambda t: (1 - t) ** .95 * (.86 + .14 * float(sst(0, .10, t)))    # abeto: cono seco
avet_a = conifera(301, 10.4, 2.75, .8, 72, pinet, PX['pine'], (-.02, 1.05), (.20, -.10), .42, (.35, -.2), 1.30, .58, (.66, 1.0), 7)
avet_b = conifera(317, 9.4, 2.65, .35, 72, abet, PX['pine'], (-.20, .62), (.45, .30), .78, (-.1, .1), 1.12, .52, (.72, 1.0), 7)
avet_c = conifera(331, 3.1, 1.25, .05, 28, abet, PX['pine'], (-.05, .60), (.50, .25), 1.0, (.08, .05), 1.12, .55, (.72, 1.0), 4)
@neva
def avetar(m):
    """Rodal de unos 17 m: once arboles desiguales que se tocan. Encaja con el de al lado girado."""
    r = m.rng = np.random.default_rng(41)
    for i, (x, z, H) in enumerate([(-6.2, -5.4, 9.4), (-1.6, -6.6, 11.6), (3.6, -5.6, 8.8), (7.2, -2.0, 10.6), (-7.0, .2, 11.2), (-2.4, -1.6, 9.8), (2.2, -.6, 12.4), (6.2, 3.8, 8.6), (-4.8, 5.4, 10.4), (.2, 4.6, 9.0), (3.2, 7.4, 11.0)]):
        R = H * r.uniform(.205, .245); c = A(x, 0, z); k = r.uniform(.60, .84); s = r.uniform(.12, .62); y0 = .3; C = H - y0; prof = lambda t: R * (1 - min(1, t)) ** (.72 + .2 * (i % 3 == 0))
        if m.lod == 2: faldo(m, c, y0 - .6, y0 + C * .66, R * .26, R, 2 + i % 2, i * 1.7, k * .72, s, fi=False); faldo(m, c, y0 + C * .42, y0 + C, .02, R * .56, 2, i * .9, k * .78, s, fi=False); continue
        q = m.q(5, 3)
        for j in range(q): a = j / q; b = min(1.03, a + 1.7 / q); faldo(m, c, y0 + C * a - .5, y0 + C * b, prof(b) * .3 + .02, prof(a + .05) * 1.08, m.q(5 - j // 2, 3), i + j * 1.3, k, s)

# ------------------------------------------------------------------ monte bajo, pedruscos y nieve suelta
@neva
def sec(m):
    """Pino negro muerto en pie: fuste plateado y retorcido con munones."""
    r = m.rng = np.random.default_rng(9); c = (.40, .385, .37); n = m.q(8, 4); P = curve((0, -.4, 0), (.7, 7.4, -.3), (.25, 0, .3), n); m.tube(P, np.linspace(.24, .05, n), m.q(7, 4), 'matte', col=c)
    for i in range(m.q(11, 5)):
        t = .28 + .68 * i / m.q(11, 5); p = np.array([np.interp(t, np.linspace(0, 1, n), P[:, j]) for j in range(3)]); a = i * GA; l = 1.9 * (1.15 - t) * r.uniform(.6, 1.2); d = A(math.sin(a), .25, math.cos(a)); k = r.uniform(-.5, .5); e = A(math.sin(a + k), .75, math.cos(a + k))
        m.tube([p, p + d * l * .5, p + d * l * .5 + e * l * .45][:m.q(3, 2)], [.07 * (1.2 - t), .045, .012][:m.q(3, 2)], m.q(4, 3), 'matte', caps=False, col=c)
@neva
def mata(m):
    """Mata enterrada: un cojin de nieve con las puntas asomando por abajo."""
    r = m.rng; seg = m.q(10, 6); rows = m.q(4, 2); a = np.linspace(-.1, math.pi / 2, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1); f = r.uniform(.84, 1.16, (rows + 1, seg)); f = np.concatenate([f, f[:, :1]], 1); f[-1] = 1
    D = np.stack(np.broadcast_arrays(np.cos(a)[:, None] * np.sin(th), np.sin(a)[:, None], np.cos(a)[:, None] * np.cos(th)), -1); P = D * A(.95, .72, .85) * f[..., None] + UP * .05; ao = np.interp(np.sin(a), [-.1, .15, .5, 1], [.30, .36, .85, 1])[:, None] * np.ones(seg + 1)
    fulla(m, P, cuv(FULLA, np.tile(zig(seg + 1, r), (rows + 1, 1)), np.tile(zig(rows + 1, r)[:, None], (1, seg + 1))), D + UP * .35, ao, np.interp(np.sin(a), [-.1, .4], [.45, .8])[:, None] * np.ones(seg + 1), .15)
    for i in range(m.q(14, 4)):
        t = i * GA; o = A(math.sin(t), 0, math.cos(t)); s = A(math.cos(t), 0, -math.sin(t)); q = r.uniform(.5, .85); m.card(o * .55 + UP * -.08, nrm(o * r.uniform(.5, 1.1) + UP * .8), s, q, q * 1.1, PX['bush'], n=o + UP * .3, wind=(.1, .5), col=(.8, .78, .6)); m.parts[-1][5][:, 0] = 96
def cupula(m, c, rx, h, rz, seg, rows, bump, col=NEU, a0=-.12, pot=1., layer='matte', **k):
    """Monton de nieve: media bola con bultos."""
    r = m.rng; a = np.linspace(a0, math.pi / 2, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1); f = 1 + bump * r.normal(0, 1, (rows + 1, seg)); f = np.concatenate([f, f[:, :1]], 1); f[-1] = f[-1].mean()
    P = np.stack(np.broadcast_arrays((np.cos(a)[:, None] ** pot) * np.sin(th) * rx, np.sin(a)[:, None] * h, (np.cos(a)[:, None] ** pot) * np.cos(th) * rz), -1) * f[..., None]; m.grid(P + A(*c), layer, closeu=True, col=col, **k)
@neva
def munt(m, seed=5, rx=1.25, h=.95, rz=1.0):
    """Lo que escupe la quitanieves: terrones apelmazados."""
    r = m.rng = np.random.default_rng(seed); cupula(m, (0, 0, 0), rx, h, rz, m.q(11, 7), m.q(5, 3), .09)
    for i in range(m.q(11, 3)):
        a = i * GA; q = r.uniform(.14, .30); d = r.uniform(.5, 1.08); m.ball((math.sin(a) * rx * d, max(.03, h * (1.0 - d * d) * .92) + q * .15, math.cos(a) * rz * d), q, 6, 4, 'matte', (r.uniform(.8, 1.4), r.uniform(.5, .8), r.uniform(.8, 1.2)), col=shade(NEU, r.uniform(.94, 1.02))); p = m.parts[-1]; p[1] += r.normal(0, q * .10, p[1].shape)
@neva
def bola(m): r = m.rng; m.ball((0, .6, 0), .6, m.q(14, 8), m.q(9, 5), 'matte', col=NEU); p = m.parts[-1]; p[1] += p[2] * (np.sin(p[1] @ A(9, 7, 3)) * np.sin(p[1] @ A(-4, 8, 7)))[:, None] * .022
def roca(seed, sq, R):
    """Pedrusco de caras planas con un gorro de nieve grueso de labio redondo."""
    @neva
    def f(m):
        r = m.rng = np.random.default_rng(seed); K = nrm(r.normal(0, 1, (15, 3)) * A(1, .7, 1)); q = r.uniform(.66, 1.0, 15); c = A(0, sq[1] * R * .55, 0)
        def rad(D): return np.min(q / np.maximum(D @ K.T, .12), -1).clip(0, 1.12) * R
        def malla(a0, seg, rows): a = np.linspace(a0, math.pi / 2, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1); D = np.stack(np.broadcast_arrays(np.cos(a)[:, None] * np.sin(th), np.sin(a)[:, None], np.cos(a)[:, None] * np.cos(th)), -1); X = rad(D); X[:, -1] = X[:, 0]; X[-1] = X[-1, 0]; return a, D, X
        a, D, X = malla(-.75, m.q(16, 9), m.q(9, 5)); m.grid(D * X[..., None] * A(*sq) + c, 'rock', closeu=True, col=(.46, .60, .84))
        s, z = m.q(16, 9), m.q(5, 3); a, D, X = malla(.42, s, z); g = np.interp(np.arange(z + 1), [0, .8, z], [-.05, .13, .26])[:, None] * R; w = r.uniform(-.10, .10, s); w = np.append(w, w[0]); P = D * (X + g)[..., None] * A(*sq) + c; P[0, :, 1] += w * R; m.grid(P, 'matte', closeu=True, col=NEU)
    return f
@neva
def ninot(m):
    """Muneco de nieve con cono de obra por sombrero."""
    s = m.q(14, 7); w = m.q(9, 5); [m.ball((0, y, 0), q, s, w, 'matte', col=NEU) for y, q in ((.44, .50), (1.10, .37), (1.62, .25))]; e = dict(em=SEC)
    m.lathe([(.27, 1.80), (.27, 1.83), (.17, 1.84), (.10, 2.02), (.035, 2.24), (0, 2.25)], m.q(12, 6), 'plastic', col=TARONJA, **e); m.lathe([(.128, 1.95), (.092, 2.06)], m.q(12, 6), 'plastic', col=BLANC, **e)
    m.torus((0, 1.40, 0), .25, .07, m.q(14, 7), m.q(6, 4), 'terry', tint=1, col=(1, 1, 1), **e); m.box((.12, 1.20, .30), (.13, .42, .05), 'terry', tint=1, ch=.01, **e)
    m.tube([(0, 1.62, .22), (.02, 1.60, .48)], [.045, .006], 6, 'plastic', col=TARONJA)
    if not m.lod: [m.ball((x, y, z), .035, 6, 4, 'gloss', col=NEGRE) for x, y, z in ((-.09, 1.71, .22), (.09, 1.71, .22), (0, 1.22, .36), (0, 1.05, .375))]
    for k in (-1, 1): m.tube([(k * .30, 1.16, 0), (k * .72, 1.42, .08), (k * .98, 1.72, .05)], [.026, .02, .01], 4, 'bark', caps=False, col=(.5, .5, .5))

# ------------------------------------------------------------------ pistas
def tub(m, a, b, r=.03, seg=6, col=TARONJA, layer='plastic', **k): m.rod(a, b, r, m.q(seg, 3), layer, col=col, caps=False, **k)
def barra(m, a, b, w, col, n=A(0, 0, 1), wind=None, **k):
    """Cinta plana a dos caras entre a y b."""
    a, b = A(*a), A(*b); s = nrm(np.cross(b - a, n)) * w / 2; q = [a - s, b - s, b + s, a + s]
    for sg in (1, -1): Q = q if sg > 0 else q[::-1]; nn = nrm(np.cross(Q[1] - Q[0], Q[2] - Q[0])); m.raw('U', np.array(Q) + nn * .002, [nn] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 1, 2], [0, 2, 3]], 'matte', col=col, ao=False, wind=wind if wind is None or np.ndim(wind) == 0 else [wind[0], wind[1], wind[1], wind[0]] if sg > 0 else [wind[0], wind[1], wind[1], wind[0]][::-1], **k) if wind is not None else m.raw('U', np.array(Q) + nn * .002, [nn] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 1, 2], [0, 2, 3]], 'matte', col=col, ao=False, **k)
def xarxa(torta=False):
    """Red de pista de 4 m: malla de cinta naranja, relingas y dos varas. torta: vencida, para los sitios por donde ya ha pasado alguien."""
    @neva
    def f(m):
        H = 1.32; W = 2.0; q = (lambda x, y: (x, y * (.42 + .30 * math.cos(x * 1.4)), .22 * math.sin(x * 2.1) + (H - y) * .35)) if torta else (lambda x, y: (x, y + .05 - .07 * (1 - (x / W) ** 2) * y / H, .05 * math.sin(x * 1.57) * math.sin(y * 2.4)))
        for x, d in ((-W, .02), (W, -.03)):
            e = (.5, -.25) if torta else (d, 0); tub(m, (x, -.4, 0), (x + e[0] * .3, 1.62 if not torta else 1.1, e[1]), .022, 6, VERM); m.ball((x + e[0] * .3, 1.62 if not torta else 1.1, e[1]), .035, 6, 4, 'plastic', col=VERM) if not m.lod else 0
        if m.lod:  # de lejos, bandas: la malla se quedaria en nada
            for y, w in ((.10, .07), (.36, .10), (.62, .10), (.88, .10), (1.14, .10), (1.33, .08)): barra(m, q(-W, y), q(W, y), w, TARONJA)
            return
        xs = np.linspace(-W, W, 9)
        for y in np.linspace(.08, H, 8):
            for i in range(8): barra(m, q(xs[i], y), q(xs[i + 1], y), .075 if y in (.08, H) else .034, TARONJA)
        for x in np.linspace(-W, W, 23)[1:-1]: barra(m, q(x, .08), q(x, .70), .032, TARONJA); barra(m, q(x, .70), q(x, H), .032, TARONJA)
    return f
@neva
def bambu(m):
    """Vara de bambu con banderola."""
    tub(m, (0, -.4, 0), (.05, 2.15, 0), .022, 6, hexc('#c9a45a'), 'paintwood')
    if not m.lod: [m.lathe([(.027, y), (.027, y + .025)], 6, 'paintwood', col=hexc('#8a6a30')) for y in (.35, .8, 1.25, 1.7)]
    m.grid([[(.05 + .52 * u, 1.62 + .46 * v, .05 * math.sin(u * 5)) for u in (0, .5, 1)] for v in (0, 1)], 'matte', double=True, tint=1, wind=np.array([[0, .25, .5]] * 2), ao=False)
@neva
def baliza(m):
    """Baliza de nieve del borde de la calzada: amarilla y negra."""
    for i in range(5): tub(m, (0, -.4 if not i else i * .46, 0), (0, (i + 1) * .46, 0), .038, 6, (GROC, NEGRE)[i % 2], 'paintmetal')
    m.lathe([(.038, 2.3), (.03, 2.34), (0, 2.35)], m.q(6, 3), 'paintmetal', col=GROC); m.box((0, 2.05, .040), (.07, .14, .012), 'gloss', ch=.002, col=(1, .45, .08), em=2.2)
def coixi(m, y0, y1, r, col=TARONJA, seg=14):
    """Acolchado cilindrico con cinchas."""
    n = 3; h = (y1 - y0) / n
    for i in range(n): m.lathe([(r * .92, y0 + i * h + .01), (r, y0 + i * h + .07), (r, y0 + (i + 1) * h - .07), (r * .92, y0 + (i + 1) * h - .01)], m.q(seg, 7), 'canvas', col=shade(col, (1, .92, 1)[i]))
    m.lathe([(r * .9, y1 - .02), (r * .55, y1 + .02), (0, y1 + .025)], m.q(seg, 7), 'canvas', col=col); [m.lathe([(r + .008, y0 + (i + .5) * h - .03), (r + .008, y0 + (i + .5) * h + .03)], m.q(seg, 7), 'canvas', col=NEGRE) for i in range(n)] if not m.lod else 0
@neva
def matalas(m):
    """Poste acolchado de los cruces, con franja blanca y gorro de nieve."""
    coixi(m, -.1, 1.75, .36); m.lathe([(.372, .95), (.372, 1.22)], m.q(14, 7), 'canvas', col=BLANC); cupula(m, (0, 1.74, 0), .37, .24, .37, m.q(10, 6), m.q(3, 2), .05, a0=-.25)
@neva
def llanca(m):
    """Cana de nieve: pie naranja acolchado y pertiga de aluminio inclinada hacia la pista (+Z)."""
    m.box((0, .55, 0), (.55, 1.3, .55), 'canvas', ch=.07, col=TARONJA); m.box((0, .75, .281), (.40, .28, .012), 'matte', ch=.002, col=BLANC); cupula(m, (0, 1.18, 0), .31, .17, .31, m.q(8, 6), 2, .06, a0=-.2)
    a, b = A(0, .9, .05), A(0, 7.4, 4.3); tub(m, a, a + (b - a) * .55, .055, 8, (.70, .73, .77), 'paintmetal'); tub(m, a + (b - a) * .5, b, .038, 8, (.74, .77, .81), 'paintmetal'); m.rod(b, b + nrm(b - a) * .32, .075, m.q(8, 4), 'steel', col=(.6, .62, .65)); tub(m, (0, .6, -.2), a + (b - a) * .30, .04, 6, VERM)
    if not m.lod: m.tube([(.2, .3, -.2), (.5, .12, -.5), (1.1, .06, -.6)], .035, 5, 'rubber', col=(.8, .8, .8))
@neva
def cano(m):
    """Canon de nieve de ventilador sobre su carro."""
    s = m.q(18, 9); g = dict(layer='paintmetal')
    with m.at(0, 1.55, 0, rx=-.42):
        with m.at(0, 0, -.55, rx=math.pi / 2): m.lathe([(.40, 0), (.50, .05), (.50, 1.0), (.44, 1.35), (.38, 1.36), (.34, 1.1), (.10, .7), (0, .7)], s, 'paintmetal', col=BLANC); m.lathe([(.505, .30), (.505, .52)], s, 'paintmetal', col=TARONJA); m.lathe([(0, .06), (.38, .05)], s, 'steel', col=(.25, .25, .27))
        for i in range(m.q(12, 0)): a = i * math.tau / 12; m.box((math.sin(a) * .43, math.cos(a) * .43, .82), (.05, .05, .06), 'steel', ch=.004)
    for k in (-1, 1): m.box((k * .56, 1.15, 0), (.07, 1.0, .16), ch=.01, col=(.32, .34, .36), **g); tub(m, (k * .56, .68, 0), (k * .75, .05, .7), .045, 6, (.32, .34, .36), 'paintmetal'); tub(m, (k * .56, .68, 0), (k * .75, .05, -.7), .045, 6, (.32, .34, .36), 'paintmetal')
    m.box((0, .68, 0), (1.2, .10, .12), ch=.01, col=(.32, .34, .36), **g); m.box((.0, .92, -.30), (.42, .38, .24), ch=.02, col=TARONJA, **g)
@neva
def tanca(m):
    """Empalizada contra la ventisca: listones claros con el pie enterrado."""
    r = m.rng; c = hexc('#c9b48c')
    for x in (-1.15, 1.15): m.box((x, .55, -.04), (.09, 1.9, .09), 'planks', ch=.01, along=1, col=(.26, .36, .24))
    for y in (.45, 1.15): m.box((0, y, -.005), (2.5, .07, .03), 'planks', ch=.004, along=0, col=shade(c, .8))
    for i in range(m.q(13, 7)): h = r.uniform(1.34, 1.58); w = m.q(.10, .17); m.box((-1.14 + i * 2.28 / m.q(12, 6), h / 2 - .1, .025), (w, h + .2, .022), 'planks', ch=.0, along=1, col=shade(c, r.uniform(.82, 1.08)))
    cupula(m, (0, -.08, .1), 1.4, .30, .55, m.q(12, 7), m.q(3, 2), .08)
@neva
def disc(m):
    """Jalon de pista con su disco (tinte = color de la pista)."""
    tub(m, (0, -.4, 0), (0, 2.0, 0), .024, 6, (.75, .77, .8), 'steel'); [m.raw('U', *(lambda P, z: (P, np.tile(A(0, 0, z), (len(P), 1)), P[:, :2], [[0, i, i + 1] if z > 0 else [0, i + 1, i] for i in range(1, len(P) - 1)]))(np.array([(.27 * math.cos(a), 1.78 + .27 * math.sin(a), z * .03) for a in np.linspace(0, math.tau, m.q(16, 8), endpoint=False)]), z), 'matte', tint=1, ao=False) for z in (1, -1)]
    [m.raw('U', *(lambda P, z: (P, np.tile(A(0, 0, z), (len(P), 1)), P[:, :2], [[0, i, i + 1] if z > 0 else [0, i + 1, i] for i in range(1, len(P) - 1)]))(np.array([(.10 * math.cos(a), 1.78 + .10 * math.sin(a), z * .034) for a in np.linspace(0, math.tau, m.q(10, 6), endpoint=False)]), z), 'matte', col=BLANC, ao=False) for z in (1, -1)]

# ------------------------------------------------------------------ letra y avisos
L_.update({'D': (.80, [[(.1, .03), (.1, .97), (.32, .97)] + arcp(.32, .5, .38, .47, 90, -90, 8) + [(.1, .03)]]), 'E': (.66, [[(.60, .97), (.1, .97), (.1, .03), (.60, .03)], [(.1, .51), (.52, .51)]]), 'F': (.62, [[(.58, .97), (.1, .97), (.1, 0)], [(.1, .50), (.50, .50)]]),
    'G': (.84, [arcp(.46, .5, .38, .47, 48, 318, 9) + [(.76, .46), (.50, .46)]]), 'I': (.30, [[(.15, 1), (.15, 0)]]), 'L': (.60, [[(.1, 1), (.1, .03), (.56, .03)]]), 'O': (.90, [arcp(.45, .5, .36, .47, 90, 450, 12)]), 'Q': (.90, [arcp(.45, .5, .36, .47, 90, 450, 12), [(.52, .24), (.82, -.06)]]),
    'R': (.76, [[(.1, 0), (.1, .97), (.36, .97)] + arcp(.36, .71, .25, .26, 90, -90, 6) + [(.1, .45)], [(.36, .45), (.68, 0)]]), 'T': (.70, [[(.04, .97), (.66, .97)], [(.35, .97), (.35, 0)]]), 'U': (.80, [[(.1, 1), (.1, .32)] + arcp(.40, .32, .30, .29, 180, 360, 8) + [(.70, 1)]]), 'V': (.74, [[(.04, 1), (.37, .03), (.70, 1)]]),
    'g': (.62, [arcp(.29, .35, .21, .32, 0, 360, 8), [(.50, .70), (.50, -.08)] + arcp(.29, -.08, .21, .20, 0, -150, 5)]), 'ú': (.60, [[(.10, .70), (.10, .26)] + arcp(.30, .26, .20, .23, 180, 360, 6), [(.50, .70), (.50, 0)], [(.26, .82), (.40, 1.02)]]), 'À': (.80, [[(.05, 0), (.38, .97), (.71, 0)], [(.16, .30), (.60, .30)], [(.28, 1.24), (.44, 1.08)]]), "'": (.22, [[(.13, 1.0), (.10, .76)]])})
def tros(m, pts, w, z, col, o=(0, 0), h=1.):
    V, F = cinta(pts, w); V = V * h + A(*o); m.raw('U', np.column_stack([V, np.full(len(V), z)]), np.tile(A(0, 0, 1), (len(V), 1)), V, F, 'matte', col=col, ao=False)
def esquiador(m, x, y, h, z, col):
    """Pictograma: esquiador bajando hacia la derecha."""
    for pts, w in (([(-.46, .06), (.46, -.36), (.54, -.34)], .075), ([(-.10, .52), (-.16, .22)], .19), ([(-.16, .22), (.16, .16), (.06, -.16)], .13), ([(-.08, .46), (.18, .36)], .09), ([(.18, .38), (-.30, .10)], .035)): tros(m, pts, w, z, col, (x, y), h)
    pla(m, [(x + h * (.02 + .115 * math.cos(a)), y + h * (.70 + .115 * math.sin(a))) for a in np.linspace(0, math.tau, m.q(10, 6), endpoint=False)], z, col)
def placa(m, W, H, y, fons, vora, z=.0, x=0, e=.05):
    m.box((x, y, z), (W, H, .04), 'steel', ch=.006, col=(.8, .8, .82)); r = lambda q: [(x - W / 2 + q, y - H / 2 + q), (x + W / 2 - q, y - H / 2 + q), (x + W / 2 - q, y + H / 2 - q), (x - W / 2 + q, y + H / 2 - q)]; pla(m, r(.008), z + .0215, vora); pla(m, r(e), z + .024, fons); return z + .027
def tri(m, y, h, z):
    """Triangulo de peligro con el esquiador."""
    T_ = lambda k: [(-h * .60 * k, y - h * .36 * k), (h * .60 * k, y - h * .36 * k), (0, y + h * .68 * k)]; pla(m, T_(1.0), z, VERM); pla(m, T_(.74), z + .004, BLANC); esquiador(m, 0, y - h * .06, h * .52, z + .008, NEGRE)
    P = np.array([(a, b, z - .012) for a, b in T_(1.0)]); m.raw('U', P, np.tile(A(0, 0, -1), (3, 1)), P[:, :2], [[0, 2, 1]], 'steel', col=(.7, .7, .72), ao=False)
def avis(t, fons=GROC, tinta=NEGRE):
    """Aviso de cruce: triangulo de esquiador y, debajo, una palabra."""
    @neva
    def f(m):
        for s in (-1, 1): tub(m, (s * .42, -.4, -.05), (s * .42, 2.6, -.05), .035, 6, (.7, .72, .75), 'steel')
        tri(m, 2.52, 1.35, .03); W = max(1.5, ample(t) * .42 + .36); z = placa(m, W, .66, 1.55, fons, tinta); text(m, t, -ample(t) * .42 / 2, 1.34, .42, z, tinta, .17); cupula(m, (0, 1.875, 0), W * .47, .10, .07, m.q(10, 6), 2, .08, a0=-.2)
    return f
@neva
def arc(m):
    """Pancarta sobre la calzada antes de un cruce de pista: se lee desde lejos. Luz de 18,8 m entre postes acolchados."""
    X = 9.4; Y0, Y1 = 5.0, 6.55
    for s in (-1, 1):
        with m.at(s * X, 0, 0): coixi(m, -.2, 2.3, .34); m.rod((0, 2.2, 0), (0, 6.9, 0), .11, m.q(10, 5), 'paintmetal', col=(.12, .30, .27)); m.box((0, 7.05, .02), (.34, .34, .26), 'paintmetal', ch=.03, col=NEGRE); m.lathe([(0, 0), (0, 0)], 3) if 0 else 0; m.ball((0, 7.05, .16), .13, m.q(10, 6), m.q(6, 4), 'gloss', (1, 1, .5), col=(1, .42, .04), em=6); cupula(m, (0, 7.22, 0), .20, .13, .17, 6, 2, .05, a0=-.2)
    for y in (Y0 - .02, Y1 + .02): m.rod((-X, y, 0), (X, y, 0), .045, m.q(6, 4), 'steel', col=(.6, .62, .65), caps=False)
    n = m.q(12, 6); V = lambda u: .10 * math.sin(u * 9.5) * math.sin(u * 3.14)
    for sg in (1, -1): m.grid([[(-X + .35 + (2 * X - .7) * i / n, Y0 + (Y1 - Y0) * v, V(i / n) + sg * .012) for i in range(n + 1)] for v in (0, 1)], 'canvas', flip=sg < 0, col=TARONJA, ao=False)
    z = .125; h = 1.06; w = ample('PISTA', .16) * h; text(m, 'PISTA', -w / 2, Y0 + .25, h, z, BLANC, .20, .16)
    for s in (-1, 1): esquiador(m, s * 3.9, Y0 + .66, 1.10, z, BLANC); [tros(m, [(s * (5.3 + i * .85) + .22, 1.32), (s * (5.3 + i * .85) - .22, .72), (s * (5.3 + i * .85) + .22, .12)] if s > 0 else [(s * (5.3 + i * .85) - .22, 1.32), (s * (5.3 + i * .85) + .22, .72), (s * (5.3 + i * .85) - .22, .12)], .20, z, NEGRE, (0, Y0 + .05)) for i in range(4)]
    m.grid([[(-X + .3 + (2 * X - .6) * i / n, Y1 + .02 + a * (1 + .4 * math.sin(i * 2.3)), b) for i in range(n + 1)] for a, b in ((0, .09), (.09, .07), (.13, 0), (.09, -.07), (0, -.09))], 'matte', col=NEU, ao=False)
def direccio(t, col, sg, num):
    """Flecha de pista: tablero con punta en el color de la pista, numero y nombre. sg: hacia +X o -X."""
    @neva
    def f(m):
        h = .36; w = ample(t) * h; W = w + 1.45; x0 = -W / 2; y = 1.95; H = .74; k = lambda P: [(sg * a, b) for a, b in P][::1 if sg > 0 else -1]
        for s in (-.32, .32): tub(m, (s * W, -.4, -.05), (s * W, 2.38, -.05), .04, 6, (.42, .30, .20), 'planks')
        B = lambda e: [(x0 + e, y - H / 2 + e), (-x0 - .42 - e * .4, y - H / 2 + e), (-x0 - e * 1.4, y), (-x0 - .42 - e * .4, y + H / 2 - e), (x0 + e, y + H / 2 - e)]
        P = np.array([(*q, -.02) for q in k(B(0))]); m.raw('U', P, np.tile(A(0, 0, -1), (5, 1)), P[:, :2], [[0, i + 1, i] for i in range(1, 4)], 'planks', col=(.6, .5, .4), ao=False); pla(m, k(B(0)), .02, BLANC); pla(m, k(B(.045)), .024, col)
        cx = sg * (x0 + .42); pla(m, [(cx + .25 * math.cos(a), y + .25 * math.sin(a)) for a in np.linspace(0, math.tau, m.q(14, 8), endpoint=False)], .028, BLANC); text(m, num, cx - ample(num) * .15, y - .15, .30, .032, col, .17); tx = x0 + .80 if sg > 0 else -x0 - .80 - w; text(m, t, tx, y - .17, h, .028, BLANC, .16)
        cupula(m, (-sg * .15, y + H / 2 - .01, 0), W * .42, .11, .08, m.q(10, 6), 2, .08, a0=-.2)
    return f
def retol(linies, fons=MARRO, tinta=BLANC, h=.27):
    """Rotulo de lugar sobre dos postes de madera: [(texto, giro de la flecha o None)]."""
    @neva
    def f(m):
        n = len(linies); fl = any(d is not None for _, d in linies); W = max(ample(t) for t, _ in linies) * h + .40 + (h * 1.35 if fl else 0); H = n * h * 1.7 + h * .5; y = 1.5 + H / 2
        for s in (-.36, .36): m.box((s * W, (y + H / 2) / 2 - .1, -.08), (.11, y + H / 2 + .4, .11), 'planks', ch=.012, along=1, col=(.40, .28, .19))
        z = placa(m, W, H, y, fons, tinta, e=.03); cupula(m, (0, y + H / 2 - .01, -.03), W * .49, .13, .10, m.q(12, 7), 2, .08, a0=-.2)
        for i, (t, d) in enumerate(linies):
            by = y + H / 2 - h * .22 - (i + 1) * h * 1.7 + h * .42; x = -W / 2 + .20
            if d is not None: fletxa(m, x + h * .42, by + h * .46, h * 1.05, z, tinta, d); x += h * 1.35
            text(m, t, x, by, h, z, tinta, .135)
    return f

# ------------------------------------------------------------------ salto y gradas
L_S, W_S, H_S, LIP = 8., 5., 1.55, .10     # como kit.js, ramp()
@neva
def salt(m):
    """Salto de nieve pisada: rayas de anilina azul en el labio y tablones a los lados del corte."""
    alt = lambda t: H_S * (t ** 1.35 * (1 + LIP) - LIP * t ** 3); n = m.q(12, 6); T = np.linspace(0, 1, n + 1); r = m.rng
    X = np.linspace(-W_S / 2, W_S / 2, 5 if m.lod else 33); m.grid([[(x, alt(t) + .03 + (.016 if i % 2 and not m.lod else 0), L_S * t) for i, x in enumerate(X)] for t in T], 'matte', flip=True, col=np.array([[shade(NEU, (.90 if i % 2 == 0 and not m.lod else 1.0) * r.uniform(.965, 1.0)) for i in range(len(X))] for t in T]))
    for s in (-1, 1): m.grid([[(s * (W_S / 2 + g * (.25 + .75 * alt(t))), (alt(t) + .03) * (1 - g ** 1.3) - .12 * g, L_S * t + .15 * g) for g in (0, .3, .65, 1)] for t in T], 'matte', flip=s > 0, col=NEU)
    m.grid([[(x * (1 + .08 * g), (alt(1) + .03) * (1 - g) - .1 * g, L_S + .55 * g ** 1.6 + r.uniform(0, .05)) for x in np.linspace(-W_S / 2, W_S / 2, m.q(9, 4))] for g in (0, .3, .65, 1)], 'matte', flip=True, col=shade(NEU, .97))
    q = lambda x0, x1, t0, t1, c: m.quad((x0, alt(t1) + .045, L_S * t1), (x1, alt(t1) + .045, L_S * t1), (x1, alt(t0) + .045, L_S * t0), (x0, alt(t0) + .045, L_S * t0), layer='matte', col=c, ao=False, em=SEC)
    for t in (.945, .82, .69): q(-W_S / 2 + .1, W_S / 2 - .1, t, t + .045, (.03, .14, .72))
    for s in (-1, 1): [q(s * W_S * .47 - .07, s * W_S * .47 + .07, a, a + .06, (.03, .14, .72)) for a in np.arange(.08, .66, .1)]; m.grid([[(s * (W_S / 2 + .06), alt(t) + dy, L_S * t) for t in np.linspace(.02, 1, m.q(9, 5))] for dy in ((-.05, .24) if s > 0 else (.24, -.05))], 'planks', double=True, col=TARONJA, ao=False); m.box((s * (W_S / 2 + .02), H_S * .62, L_S - .03), (.10, H_S * 1.35, .16), 'planks', ch=.01, along=1, col=TARONJA)
    for s in (-1, 1): tub(m, (s * (W_S / 2 + .10), .9, L_S - .1), (s * (W_S / 2 + .16), 2.9, L_S - .1), .03, 6, VERM); m.grid([[(s * (W_S / 2 + .14 + .55 * u), 2.42 + .42 * v, L_S - .1 + .04 * math.sin(u * 5)) for u in (0, .5, 1)] for v in (0, 1)], 'matte', double=True, col=TARONJA, wind=np.array([[0, .25, .5]] * 2), ao=False)
@neva
def grada_neu(m):
    """Losa de nieve de la cubierta de la grada (props_street.grandstand): medio metro, con el alero vencido y carambanos."""
    r = m.rng; n = m.q(14, 7); X = np.linspace(-6.42, 6.42, n); y = lambda z: 5.55 + (3.0 - z) * .7 / 6; e = r.uniform(0, .10, n); g = r.uniform(.36, .50, n)
    sec_ = [(-3.05, -.02, 0), (-3.12, .22, .3), (-2.8, 0, 1), (-1, 0, 1.02), (1.2, 0, 1.0), (2.75, 0, .95), (3.16, .20, .35), (3.20, -.10, 0), (3.05, -.06, 0)]
    m.grid([[(x, y(max(-3, min(3, z))) + (dy + k * g[i] if 0 < k < .9 else k * g[i] if k else dy), z + (e[i] if z > 3 else 0)) for i, x in enumerate(X)] for z, dy, k in sec_], 'matte', flip=True, col=NEU)
    for s in (0, -1): P = np.array([(X[s], y(max(-3, min(3, z))) + (dy + k * g[s] if 0 < k < .9 else k * g[s] if k else dy), z) for z, dy, k in sec_]); m.raw('U', P, np.tile(A(-1 if s == 0 else 1, 0, 0), (len(P), 1)), P[:, 1:], [[0, i, i + 1] if s else [0, i + 1, i] for i in range(1, len(P) - 1)], 'matte', col=NEU)
    for i in range(m.q(26, 9)): x = r.uniform(-6.2, 6.2); l = r.uniform(.15, .55); m.tube([(x, 5.50, 3.12), (x, 5.50 - l, 3.12)], [.035, .003], 4, 'gloss', caps=False, col=(.75, .86, .95), ao=False)

MODELS = dict(avet_a=(avet_a, 3), avet_b=(avet_b, 3), avet_c=(avet_c, 3), avetar=(avetar, 3), ne_sec=(sec, 2), ne_mata=(mata, 2), ne_pila=(munt, 2), ne_bola=(bola, 2), ne_roc_a=(roca(77, (1.15, .85, 1.0), 1.25), 2), ne_roc_b=(roca(83, (1.0, 1.05, 1.3), .85), 2), ne_ninot_con=(ninot, 2),
    ne_xarxa=(xarxa(), 2), ne_xarxa_t=(xarxa(True), 2), ne_bambu=(bambu, 2), ne_baliza=(baliza, 2), ne_matalas=(matalas, 2), ne_llanca=(llanca, 2), ne_cano=(cano, 2), ne_empal=(tanca, 2), ne_disc=(disc, 2),
    ne_avis_pista=(avis('PISTA'), 2), ne_avis_lent=(avis('LENT', TARONJA, BLANC), 2), ne_arc=(arc, 2),
    ne_dir_eina=(direccio('EINA', VERD, 1, '1'), 1), ne_dir_funi=(direccio('FUNICULAR', BLAU, 1, '2'), 1), ne_dir_llac=(direccio('LLAC', hexc('#0f7f9c'), 1, '-'), 1),
    ne_retol_vall=(retol([('Vall de Núria', None)]), 1), ne_retol_llac=(retol([('Llac', 0), ('Sant Gil', -45)]), 1), ne_retol_alberg=(retol([("Alberg Pic de l'Àliga", 0)]), 1), ne_retol_gorges=(retol([('Gorges de Núria', 90), ('Queralbs', 90)]), 1), ne_retol_riba=(retol([("Creu d'en Riba", -90)]), 1), ne_retol_estacio=(retol([('Estació', 0), ('Telecabina', 0)]), 1),
    ne_salt=(salt, 2), ne_grada_neu=(grada_neu, 2),
    flagpole=(flagpole, 2), pine_stump=(pine_stump, 1))   # copias: asi este mapa no descarga los paquetes de playa y vegetacion por un mastil y un tocon
AO = {k: dict(rays=14, ao_dist=1.2) for k in MODELS}; AO.update({k: dict(rays=8, ao_dist=.8) for k in ('avet_a', 'avet_b', 'avet_c', 'avetar', 'ne_xarxa', 'ne_xarxa_t')})
