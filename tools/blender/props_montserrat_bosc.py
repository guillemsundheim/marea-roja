"""Bosque y carretera de Montserrat: encinas, pinos de tronco rojo, cipreses, boj, romero y brezo, tronco caido, y los
rotulos y paneles de curva (letra de trazo propia, en geometria: sin textura nueva). Usa el atlas de hojas y las capas que ya hay.
blender -b --factory-startup -P tools/blender/props_build.py -- montserrat_bosc"""
from props_lib import *
from props_vegetation import GA, UP, PX, curve, shade, shrub
MATOLL = (1562, 812, 462, 292)     # la mata sin los brotes altos: copa redonda, sin puntas
FULLA = (1692, 992, 176, 98)      # trozo macizo de la mata: viste copas opacas (nucleo y niveles lejanos)
XIPRE = (668, 1290, 200, 240)     # lo mismo del cipres
PINASSA = (170, 1330, 200, 200)   # y del pino
TERRA = (1762, 1112, 56, 30)      # marron liso: troncos lejanos en el mismo material que la hoja (una llamada menos)
VERMELL = (300, 1866, 300, 44)
GRIS = (.40, .50, .60)            # corteza de encina; la capa bark es rojiza
def sst(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cuv(cell, u, v): x, y, w, h = cell; return np.stack(np.broadcast_arrays((x + w * np.asarray(u, float)) / 2048, 1 - (y + h - h * np.asarray(v, float)) / 2048), -1)

# ------------------------------------------------------------------ copas: union de bolas
def fora(B, c, D):
    """Distancia desde c en cada direccion D hasta salir de la union de las bolas B = [(centro, radio, achatado)]."""
    out = np.full(D.shape[:-1], .2)
    for q, r, sq in B:
        k = A(1, 1 / sq, 1); o = (c - q) * k; d = D * k; a = (d * d).sum(-1); b = d @ o; e = b * b - a * (o @ o - r * r); out = np.where(e > 0, np.maximum(out, (-b + np.sqrt(np.maximum(e, 0))) / a), out)
    return out
def ombra(B, i, p):
    """Luz que llega entre bola y bola: 0 en el surco, 1 al aire."""
    k = 1.
    for j, (q, r, sq) in enumerate(B):
        if j != i: k = min(k, float(sst(.86, 1.35, np.linalg.norm((p - q) * A(1, 1 / sq, 1)) / r)))
    return k
def bola(m, c, r, sq, seg, rows, cell, k0, k1, cc, vmin=-.45, bump=.10, wind=.35, B=None, i=0, tone=(1, 1, 1)):
    """Media copa opaca con textura de hoja. k0..k1: tono de abajo arriba; cc: centro del arbol (abre las normales)."""
    rn = m.rng; a = np.linspace(math.asin(vmin), math.pi / 2, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1) + rn.uniform(0, 1); P = np.zeros((rows + 1, seg + 1, 3)); C = np.zeros((rows + 1, seg + 1, 3)); N = np.zeros_like(P); U = np.zeros((rows + 1, seg + 1, 2)); f = rn.uniform(1 - bump, 1 + bump, (rows + 1, seg)); f = np.concatenate([f, f[:, :1]], 1); f[-1] = 1
    for j in range(rows + 1):
        for q in range(seg + 1):
            d = A(math.cos(a[j]) * math.sin(th[q]), math.sin(a[j]), math.cos(a[j]) * math.cos(th[q])); P[j, q] = c + d * r * f[j, q] * A(1, sq, 1); N[j, q] = nrm(nrm(d * A(1, 1 / sq, 1)) + .5 * nrm(P[j, q] - cc) + UP * .15)
            k = k0 + (k1 - k0) * float(sst(vmin, .75, math.sin(a[j]))); k *= .45 + .55 * ombra(B, i, P[j, q]) if B else 1; C[j, q] = np.clip(k * A(*tone), 0, 1); U[j, q] = cuv(cell, *(A(q % 2, j % 2) * .9 + rn.uniform(0, .1, 2)))
    m.grid(P, 0, mat='F', uv=U, N=N, wind=np.full((rows + 1, seg + 1), wind), col=C, ao=False)
def sol(m, B, cc, seg, rows, cell, k0, k1, vmin=-.5, bump=.07, tone=(1, 1, 1), wind=.35):
    """La copa entera en una sola cascara: el perfil de la union de bolas visto desde cc."""
    rn = m.rng; a = np.linspace(math.asin(vmin), math.pi / 2, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1) + rn.uniform(0, 1); D = np.stack(np.broadcast_arrays(np.cos(a)[:, None] * np.sin(th), np.sin(a)[:, None], np.cos(a)[:, None] * np.cos(th)), -1); f = rn.uniform(1 - bump, 1 + bump, (rows + 1, seg)); f = np.concatenate([f, f[:, :1]], 1); f[-1] = 1; R = fora(B, cc, D) * f; R[:, -1] = R[:, 0]; R[-1] = R[-1, 0]
    k = k0 + (k1 - k0) * sst(vmin, .8, np.sin(a))[:, None] * np.ones(seg + 1); u = (np.arange(seg + 1) % 2) * .96 + .02; v = (np.arange(rows + 1) % 2) * .96 + .02; J = rn.uniform(-.16, .16, (2, rows + 1, seg + 1))
    m.grid(cc + D * R[..., None], 0, mat='F', uv=cuv(cell, np.clip(u[None] + J[0], 0, 1), np.clip(v[:, None] + J[1], 0, 1)), N=nrm(D + UP * .2), wind=np.full(R.shape, wind), col=np.clip(k[..., None] * A(*tone), 0, 1), ao=False)
def mata(m, p, out, size, cell, N, k, n, tone, wind=.55, lay=.9, wide=None):
    """Ramillete sobre la piel de la copa: tarjetas a medio tumbar, como escamas; cubren de frente y deshacen el borde de perfil."""
    wide = wide or (1.45 if cell is MATOLL else 1.12)
    r = m.rng; out = nrm(out); a = nrm(np.cross(out, UP + A(.02, .01, .03))); b = np.cross(out, a); ph = r.uniform(0, 3.1); hue = A(r.uniform(.90, 1.08), 1, r.uniform(.82, 1.05)) * A(*tone) * r.uniform(.84, 1.12)
    for i in range(n):
        t = ph + 2.4 * i; s = a * math.cos(t) + b * math.sin(t); g = np.cross(s, out); g = g if g[1] > 0 or n > 1 else -g; m.card(p - g * size * lay * .3, nrm(out + g * lay + r.normal(0, .10, 3)), s, size * r.uniform(.9, 1.12), size * wide * r.uniform(.92, 1.1), cell, n=N, wind=(wind * .5, wind), col=tuple(np.clip(hue * k * r.uniform(.94, 1.06), 0, 1)))
def tija(m, a, b, bow, r0, r1, n, seg, col):  # tronco cercano
    m.tube(curve(a, b, bow, n), np.linspace(r0, r1, n), seg, 'bark', caps=False, col=col, wind=np.linspace(0, .18, n))
def tijaF(m, a, b, r0, r1, col, cell=TERRA, n=2, bow=(0, 0, 0)):  # tronco lejano: prisma de tres caras con el material de la hoja
    P = curve(a, b, bow, n); th = np.linspace(0, 2 * np.pi, 4); rr = np.linspace(r0, r1, n); D = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); G = P[:, None] + D[None] * rr[:, None, None]
    m.grid(G, 0, mat='F', uv=cuv(cell, np.tile([0, 1, 0, 1], (n, 1)), np.tile((np.arange(n) % 2)[:, None], (1, 4))), N=np.tile(D, (n, 1, 1)), wind=np.tile(np.linspace(0, .18, n)[:, None], (1, 4)), col=np.broadcast_to(np.asarray(col, float), G.shape), ao=False)

def alzina(seed, B, troncs, n0=75, mida=1.2):
    """Encina: varios pies grises torcidos y copa en brocoli, oscura entre bola y bola."""
    B = [(A(*c), r, s) for c, r, s in B]; w = sum(r ** 3 for _, r, _ in B); cc = sum(c * r ** 3 for c, r, _ in B) / w
    def f(m):
        r = m.rng = np.random.default_rng(seed); tone = (.94, .97, .86)
        if m.lod == 2: sol(m, B, cc - UP * .2, 7, 3, FULLA, .24, .80, -.62, .10, tone); [tijaF(m, (troncs[q][0][0], -.35, troncs[q][0][1]), B[troncs[q][1]][0] - UP * .9, .24, .17, (.42, .52, .66)) for q in (0, 1)]; return
        for (x, z), j, bow in troncs[:m.q(9, 2)]:
            c, R_, _ = B[j]; a = (x, -.35, z); b = c - UP * R_ * .25
            if m.lod: tijaF(m, a, b, .20, .10, (.50, .66, .85))
            else: tija(m, a, b, bow, .17, .075, 6, 6, GRIS); [tija(m, c - UP * R_ * .7, c + A(math.sin(q * 2.1 + j) * R_ * .6, R_ * .25, math.cos(q * 2.1 + j) * R_ * .6), (0, -.12, 0), .06, .02, 3, 4, GRIS) for q in range(2)]
        if m.lod: sol(m, [(c, R_ * .88, s) for c, R_, s in B], cc - UP * .2, 9, 4, FULLA, .16, .66, -.62, .05, tone)
        else: [bola(m, c, R_ * .80, sq, 7, 4, FULLA, .14, .40, cc, -.6, .08, B=B, i=i, tone=tone) for i, (c, R_, sq) in enumerate(B)]
        S = sum(R_ * R_ for _, R_, _ in B)
        for i, (c, R_, sq) in enumerate(B):
            n = max(4, round(m.q(n0, n0 * .62) * R_ * R_ / S))
            for q in range(n):
                v = 1 - 1.52 * (q + .5) / n; h = math.sqrt(max(0, 1 - v * v)); a = q * GA + i; o = A(math.sin(a) * h, v, math.cos(a) * h); p = c + o * A(R_, R_ * sq, R_) * m.q(.80, .86); s = ombra(B, i, c + o * A(R_, R_ * sq, R_))
                if s < .12: continue
                mata(m, p, o + UP * .12, mida * m.q(1, 1.32) * r.uniform(.85, 1.15), MATOLL, lambda P, c=c: nrm(P - c) + .5 * nrm(P - cc) + UP * .18, (.44 + .56 * float(sst(-.55, .7, v))) * (.55 + .45 * s), m.q(2, 1), (1, 1, .92), lay=m.q(.9, 1.5))
    return f
alzina_a = alzina(31, [((.1, 3.5, 0), 2.0, .86), ((1.7, 3.05, .5), 1.45, .85), ((-1.55, 3.2, .75), 1.5, .85), ((-.5, 3.0, -1.7), 1.5, .85), ((.75, 3.3, 1.65), 1.35, .85), ((1.0, 4.45, -.65), 1.25, .85)],
                  [((.12, .05), 0, (.18, 0, .12)), ((-.22, .10), 2, (-.05, 0, .22)), ((.15, -.20), 1, (.22, 0, -.15)), ((-.05, -.25), 3, (-.16, 0, -.10))])
alzina_b = alzina(47, [((-.3, 4.3, .2), 2.2, .84), ((1.9, 3.9, -.4), 1.75, .82), ((-2.1, 3.7, -.6), 1.65, .82), ((.3, 3.7, 2.0), 1.6, .82), ((-1.0, 5.5, .6), 1.5, .8), ((.9, 5.2, -1.3), 1.4, .8), ((-.4, 3.5, -2.1), 1.5, .82)],
                  [((0, 0), 0, (-.25, 0, .15)), ((.30, .10), 1, (.25, 0, .1)), ((-.28, .05), 2, (-.12, 0, -.24)), ((.05, .30), 3, (.10, 0, .30)), ((-.1, -.26), 6, (.12, 0, -.2))], 96, 1.3)

def alzinar(m):
    """Rodal de encinas de unos 18 m que se tocan: cubre las laderas adonde no llega la carretera. Encaja con el vecino."""
    r = m.rng = np.random.default_rng(12); C = []
    for i, (x, z) in enumerate([(-6.1, -5.6), (-.4, -6.3), (5.6, -5.0), (-7.0, .4), (-1.6, -.7), (3.9, .3), (8.0, 1.1), (-4.6, 5.9), (1.2, 5.5), (6.1, 6.6)]): R = [2.9, 3.5, 3.0, 2.8, 3.6, 3.1, 2.4, 3.3, 3.4, 2.7][i]; C.append((A(x, .55 + R * .72 + [.3, .9, 0, .5, 1.1, .1, -.2, .2, .8, .1][i], z), R))
    cc = A(0, -4, 0)
    for i, (c, R) in enumerate(C):
        k = r.uniform(.84, 1.0); t = (r.uniform(.90, 1.0), .97, r.uniform(.78, .92)); t = tuple(k * q for q in t)
        if m.lod == 2: bola(m, c, R, .92, 5, 2, FULLA, .24, .84, cc, -.70, .16, tone=t); continue
        B = [(c, R * .80, .95)] + [(c + A(math.sin(a) * R * .50, R * (.12 if q % 2 else .36), math.cos(a) * R * .50), R * .52, .9) for q, a in enumerate(np.arange(4) * 1.57 + r.uniform(0, 1.5))]
        sol(m, B, c - UP * R * .1, m.q(8, 6), 3, FULLA, m.q(.18, .24), m.q(.72, .94), -.80, .09, t)
        for q in range(m.q(17, 5)):
            a = q * GA + i; v = r.uniform(-.35, .92); h = math.sqrt(1 - v * v); o = A(math.sin(a) * h, v, math.cos(a) * h); mata(m, c + o * R * .78, o + UP * .3, m.q(1.75, 2.0), MATOLL, lambda P: nrm(P - c) + UP * .3, k * (.50 + .50 * float(sst(-.3, .7, v))), 1, (1, 1, .9), lay=1.4)

def pi(seed, H, lean, B, rad, col=(1.0, .78, .66), mida=1.30, n0=69):
    """Pino alto: tronco rojo pelado en dos tercios y copa corta de pisos planos."""
    B = [(A(*c), r, s) for c, r, s in B]; w = sum(r for _, r, _ in B); cc = sum(c * r for c, r, _ in B) / w; top = A(lean[0], H, lean[1])
    def f(m):
        r = m.rng = np.random.default_rng(seed); bow = (-lean[0] * .45 + .12, 0, .18); tone = (.86, .90, .92)
        if m.lod: tijaF(m, (0, -.4, 0), top, rad * 1.15, rad * .55, (.50, .36, .42), VERMELL, 3, bow)
        else:
            n = 11; t = np.linspace(0, 1, n); G = np.stack([1 - .30 * sst(0, .28, 1 - t)] * 3, 1) * A(*col) * np.stack([.72 + .28 * sst(.1, .5, t), .82 + .18 * sst(.1, .5, t), np.full(n, .95)], 1)
            m.tube(curve((0, -.4, 0), top, bow, n), np.interp(t, [0, .06, .5, 1], [rad * 1.35, rad, rad * .78, rad * .42]), 8, 'bark', caps=False, col=G, wind=np.linspace(0, .2, n))
        if m.lod == 2:
            for c, R_, sq in B[:4]: bola(m, c, R_ * 1.04, sq * 1.3, 5, 2, PINASSA, .18, .56, cc, -.62, .16, tone=tone)
            return
        P = curve((0, -.4, 0), top, bow, 24)
        for i, (c, R_, sq) in enumerate(B):
            if not m.lod: s = P[max(8, int(23 * min(1, (c[1] - R_ * .45) / H - .04)))]; tija(m, s, c - UP * R_ * sq * .3, (0, -.18, 0), .075, .03, 5, 5, col); [tija(m, c - UP * R_ * sq * .4, c + A(math.sin(q * 2.2 + i) * R_ * .7, -.05, math.cos(q * 2.2 + i) * R_ * .7), (0, -.08, 0), .035, .012, 3, 4, shade(col, .8)) for q in range(3)]
            bola(m, c, R_ * m.q(.70, .78), sq, m.q(7, 6), m.q(3, 3), PINASSA, m.q(.13, .14), m.q(.34, .42), cc, -.5, .12, B=B, i=i, tone=tone)
            n = max(4, round(m.q(n0, 56) * R_ * R_ / sum(q[1] ** 2 for q in B)))
            for q in range(n):
                v = 1 - 1.45 * (q + .5) / n; h = math.sqrt(max(0, 1 - v * v)); a = q * GA + i; o = A(math.sin(a) * h, v, math.cos(a) * h); p = c + o * A(R_, R_ * sq, R_) * .78; mata(m, p, o * A(1, .55, 1) + UP * .42, mida * m.q(1, 1.3) * r.uniform(.85, 1.15), PX['pine'], lambda P, c=c: nrm((P - c) * A(.8, 1.3, .8)) + UP * .35, .42 + .48 * float(sst(-.6, .6, v)), m.q(2, 1), (.92, .94, 1), lay=m.q(.9, 1.1))
    return f
pi_a = pi(61, 12.6, (.9, .3), [((.9, 12.5, .3), 1.75, .52), ((2.2, 11.5, .9), 1.55, .45), ((-.8, 11.3, -.4), 1.6, .45), ((.9, 11.0, -1.5), 1.45, .42), ((.2, 10.4, 1.8), 1.35, .42), ((-1.5, 9.7, .9), 1.05, .42)], .21)
pi_b = pi(67, 7.4, (-.8, .4), [((-.8, 7.7, .4), 1.7, .72), ((.5, 6.8, .9), 1.5, .62), ((-2.1, 6.5, 0), 1.5, .62), ((-.6, 6.2, -1.2), 1.5, .6), ((-1.0, 5.6, 1.6), 1.35, .6), ((.9, 5.4, -.6), 1.2, .6)], .19, (.80, .72, .68), 1.32, 76)

def xiprer(m):
    """Cipres de cementerio y ermita: columna de 10 m por 1 m."""
    r = m.rng; H = 10.; prof = lambda t: .50 * math.sin(math.pi * min(1, .10 + .90 * t) ** .72) ** .62 * (1 - .12 * t) + .015; t = np.linspace(0, 1, m.q(11, m.lod == 1 and 6 or 4)); seg = m.q(8, 6 - m.lod + 1); th = np.linspace(0, 2 * np.pi, seg + 1); W = np.array([prof(x) for x in t]) * m.q(.84, 1.0); f = r.uniform(.90, 1.10, (len(t), seg)); f = np.concatenate([f, f[:, :1]], 1)
    D = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); G = np.stack([D * W[i] * f[i][:, None] + UP * (.35 + x * (H - .35)) for i, x in enumerate(t)]); k = np.clip(m.q(.40, .72) * (.72 + .28 * sst(0, .4, t)), 0, 1)
    m.grid(G, 0, mat='F', uv=cuv(XIPRE, np.tile((np.arange(seg + 1) % 2) * .96 + .02, (len(t), 1)), np.tile(((np.arange(len(t)) % 2) * .96 + .02)[:, None], (1, seg + 1))), N=np.tile(nrm(D + UP * .18), (len(t), 1, 1)), wind=np.tile((.05 + .5 * t ** 1.5)[:, None], (1, seg + 1)), col=np.stack([np.tile(k[:, None], (1, seg + 1))] * 3, -1) * A(1, .90, .92), ao=False)
    if m.lod < 2: tijaF(m, (0, -.3, 0), (0, .7, 0), .13, .10, (.8, .9, 1))
    n = [104, 22, 0][m.lod]
    for i in range(n): u = (i + .3) / n; a = i * GA; R_ = prof(u) * .92; p = A(math.sin(a) * R_, .25 + u * (H - 1.25), math.cos(a) * R_); o = A(math.sin(a), 0, math.cos(a)); q = r.uniform(.55, 1.0) * (.75 + .25 * u); m.card(p - o * .05, nrm(UP + o * .10), A(math.cos(a), 0, -math.sin(a)), m.q(1.25, 2.2), m.q(.46, .72), PX['cypress'], n=o + UP * .3, wind=(.08 + .3 * u, .15 + .45 * u), col=(q, q * .93, q))

def boix(m):
    """Boj: bola baja y prieta."""
    r = m.rng; B = [(A(0, .55, 0), .72, .85), (A(.55, .42, .25), .52, .85), (A(-.45, .45, .35), .55, .85), (A(-.1, .42, -.55), .52, .85)]
    if m.lod: sol(m, B, A(0, .4, 0), 7, 2, FULLA, .35, .95, -.5, .12, (1, .95, .75)); return
    cc = A(0, .1, 0)
    for i, (c, R_, sq) in enumerate(B): bola(m, c, R_ * .82, sq, 6, 3, FULLA, .18, .55, cc, -.5, .1, B=B, i=i, tone=(1, .95, .75))
    for i in range(26): v = 1 - 1.3 * (i + .5) / 26; h = math.sqrt(1 - v * v); a = i * GA; o = A(math.sin(a) * h, v, math.cos(a) * h); p = A(0, .42, 0) + o * A(.72, .55, .72); mata(m, p, o + UP * .3, .52, MATOLL, lambda P: nrm(P - cc) + UP * .3, .62 + .38 * float(sst(-.2, .8, v)), 1, (1, .95, .72), .35)
def flors(cell, H, W, n0, n1, spread, base, flor, share, k=1.):
    """Mata de tallos: unas tarjetas de hoja y otras con flor apagada por el tinte."""
    def f(m):
        r = m.rng; n = m.q(n0, n1); cc = A(0, H * .2, 0)
        for i in range(n):
            a = i * GA; t = math.sqrt((i + .3) / n); tilt = spread * t; o = A(math.sin(a) * math.sin(tilt), math.cos(tilt), math.cos(a) * math.sin(tilt)); b = A(math.sin(a), 0, math.cos(a)) * W * .24 * t; s = nrm(np.cross(o, nrm(A(math.sin(a + r.uniform(.4, 1.6)), .2, math.cos(a + 1))))); fl = r.random() < share; c = A(*(flor if fl else base)) * r.uniform(.82, 1.12) * k; sz = H * r.uniform(.78, 1.10) * (1 - .15 * t)
            m.card(b - UP * .08, o, s, sz, sz * r.uniform(.8, 1.05) * W / H, PX[cell if fl else 'bush'], n=lambda P: (P - cc) * A(1, .7, 1) + UP * .4 * H, wind=(0, .5), col=tuple(np.clip(c, 0, 1)), bend=.2 * t, seg=m.q(2, 1))
    return f
romani = flors('bouga', 1.05, .95, 15, 5, .62, (.80, .92, 1.0), (.20, .56, .48), .26)   # romero: verde ceniza y flor azul palido
bruc = flors('oleander', 1.35, 1.15, 15, 5, .50, (.78, .72, .58), (.23, .33, .26), .34)   # brezo: granate rosado
def tronc(m):
    """Encina caida, con tocon de raices y muñones."""
    P = np.array([(-2.6, .34, 0), (-1.2, .27, .10), (.4, .24, -.05), (1.8, .30, .12), (3.0, .52, .35)]); m.tube(P, [.30, .25, .22, .17, .10], m.q(8, 5), 'bark', col=GRIS)
    for x, a, l in [(-.6, .8, 1.0), (.9, -1.0, 1.3), (1.7, .4, 1.1), (2.3, -.5, .8)][:m.q(4, 2)]: s = A(x, .27, .05); m.tube([s, s + A(l * .35, l * .45, math.sin(a) * l * .5), s + A(l * .8, l * .65, math.sin(a) * l)], [.09, .06, .02], m.q(5, 3), 'bark', col=GRIS)
    for i in range(m.q(7, 3)): a = i * GA; m.tube([(-2.5, .34, 0), (-2.95, .34 + math.sin(a) * .35, math.cos(a) * .35), (-3.15, .34 + math.sin(a) * .75, math.cos(a) * .7)], [.12, .07, .02], m.q(5, 3), 'bark', col=(.42, .36, .32))

# ------------------------------------------------------------------ letra de trazo
def arcp(cx, cy, rx, ry, a, b, n=6): t = np.radians(np.linspace(a, b, n + 1)); return [(cx + rx * math.cos(q), cy + ry * math.sin(q)) for q in t]
X = .70  # alto de la x
O = lambda cx=.27: arcp(cx, X / 2, .24, X / 2 - .03, 90, 450, 8)
L_ = {  # letra: (avance, [trazos]) con la mayuscula de alto 1
    'A': (.80, [[(.05, 0), (.38, .97), (.71, 0)], [(.16, .30), (.60, .30)]]), 'B': (.74, [[(.1, .03), (.1, .97), (.38, .97)] + arcp(.38, .745, .22, .225, 90, -90, 6) + [(.1, .52)], [(.38, .52)] + arcp(.38, .275, .27, .245, 90, -90, 6) + [(.1, .03)]]),
    'C': (.80, [arcp(.46, .5, .38, .47, 48, 312, 9)]), 'J': (.62, [[(.48, .97), (.48, .28)] + arcp(.27, .28, .21, .25, 0, -165, 6)]), 'M': (.98, [[(.1, 0), (.1, .97), (.47, .28), (.84, .97), (.84, 0)]]), 'N': (.84, [[(.1, 0), (.1, .97), (.70, .03), (.70, 1)]]),
    'P': (.72, [[(.1, 0), (.1, .97), (.36, .97)] + arcp(.36, .71, .25, .26, 90, -90, 6) + [(.1, .45)]]), 'S': (.72, [arcp(.36, .735, .26, .235, 35, 268, 9) + arcp(.36, .27, .27, .24, 88, -150, 9)]),
    'a': (.62, [[(.48, X), (.48, 0)], arcp(.27, .33, .21, .30, 0, 360, 8)]), 'b': (.62, [[(.10, 1.0), (.10, 0)], arcp(.31, .35, .21, .32, 180, -180, 8)]), 'c': (.54, [arcp(.29, .35, .22, .32, 50, 310, 9)]), 'd': (.62, [[(.50, 1.0), (.50, 0)], arcp(.29, .35, .21, .32, 0, 360, 8)]),
    'e': (.60, [[(.08, .37), (.50, .37)] + arcp(.29, .35, .22, .32, 4, 315, 9)]), 'i': (.24, [[(.12, X), (.12, 0)], [(.12, .86), (.12, .97)]]), 'í': (.24, [[(.12, X), (.12, 0)], [(.08, .82), (.22, 1.02)]]), 'l': (.24, [[(.12, 1.0), (.12, 0)]]),
    'm': (.92, [[(.10, X), (.10, 0)], [(.10, .44)] + arcp(.28, .46, .18, .21, 180, 0, 6) + [(.46, 0)], [(.46, .44)] + arcp(.64, .46, .18, .21, 180, 0, 6) + [(.82, 0)]]), 'n': (.60, [[(.10, X), (.10, 0)], [(.10, .42)] + arcp(.30, .45, .20, .22, 180, 0, 6) + [(.50, 0)]]),
    'o': (.60, [O(.30)]), 'ó': (.60, [O(.30), [(.26, .82), (.40, 1.02)]]), 'q': (.62, [[(.50, X), (.50, -.28)], arcp(.29, .35, .21, .32, 0, 360, 8)]), 'r': (.40, [[(.10, X), (.10, 0)], [(.10, .40)] + arcp(.32, .43, .22, .24, 175, 75, 4)]),
    's': (.52, [arcp(.26, .52, .17, .15, 35, 265, 6) + arcp(.26, .19, .185, .16, 90, -150, 6)]), 't': (.40, [[(.17, .92), (.17, .18)] + arcp(.31, .18, .14, .15, 180, 285, 4), [(.02, .67), (.36, .67)]]), 'u': (.60, [[(.10, X), (.10, .26)] + arcp(.30, .26, .20, .23, 180, 360, 6), [(.50, X), (.50, 0)]]),
    'v': (.54, [[(.04, X), (.27, .03), (.50, X)]]), 'y': (.54, [[(.04, X), (.28, .03)], [(.50, X), (.22, -.28), (.08, -.28)]]), '-': (.46, [[(.06, .40), (.40, .40)]]), '1': (.46, [[(.08, .76), (.28, .97), (.28, 0)]]), '2': (.68, [arcp(.33, .72, .25, .25, 160, -35, 7) + [(.08, .03), (.62, .03)]]), ' ': (.34, []),
}
def cinta(pts, w):
    """Trazo de grosor w con esquinas a inglete: (puntos, caras)."""
    pts = [q for i, q in enumerate(pts) if not i or math.dist(q, pts[i - 1]) > 1e-6]; p = np.array(pts, float); n = len(p); shut = np.linalg.norm(p[0] - p[-1]) < 1e-6; d = nrm(np.diff(p, axis=0)); q = np.stack([-d[:, 1], d[:, 0]], 1); V = []
    for i in range(n):
        a = q[i - 1] if i else (q[-1] if shut else q[0]); b = q[i] if i < n - 1 else (q[0] if shut else q[-1]); k = nrm(a + b); s = w / 2 / max(.5, k @ b); V += [p[i] + k * s, p[i] - k * s]
    return np.array(V), [f for i in range(n - 1) for f in ([2 * i, 2 * i + 1, 2 * i + 3], [2 * i, 2 * i + 3, 2 * i + 2])]
def ample(t, sep=.07): return sum(L_[c][0] + sep for c in t) - sep
def text(m, t, x, y, h, z, col, w=.135, sep=.07, em=0):
    """Escribe t con la base en (x, y) y mayusculas de alto h, sobre el plano z."""
    V, F, o = [], [], 0
    for c in t:
        adv, S = L_[c]
        for s in S:
            if m.lod and len(s) > 6: s = [s[i] for i in sorted({*range(0, len(s), 2), len(s) - 1})]
            v, f = cinta(s, w); V.append(v * h + A(x, y)); F += [[a + o for a in q] for q in f]; o += len(v)
        x += (adv + sep) * h
    V = np.concatenate(V); m.raw('U', np.column_stack([V, np.full(len(V), z)]), np.tile(A(0, 0, 1), (len(V), 1)), V, F, 'matte', col=col, ao=False, em=em)
def pla(m, pts, z, col, layer='matte', em=0):  # poligono convexo plano
    P = np.array([(x, y, z) for x, y in pts], float); m.raw('U', P, np.tile(A(0, 0, 1), (len(P), 1)), P[:, :2], [[0, i, i + 1] for i in range(1, len(P) - 1)], layer, col=col, ao=False, em=em)
def fletxa(m, x, y, h, z, col, d):
    """Flecha: d = giro en grados (0 arriba, 90 izquierda)."""
    R = rotm(0, 0, math.radians(d)); q = lambda pts: [tuple((R @ A(a * h, b * h, 0))[:2] + A(x, y)) for a, b in pts]; pla(m, q([(-.08, -.5), (.08, -.5), (.08, .1), (-.08, .1)]), z, col); pla(m, q([(-.34, .02), (0, .2), (0, .5)]), z, col); pla(m, q([(0, .2), (.34, .02), (0, .5)]), z, col)
NEGRE, BLANC, BLAU, MARRO, GROC = (.012, .012, .014), hexc('#e9e8e2'), hexc('#1d4f9c'), hexc('#5a3a24'), hexc('#e8b71c')
def tauler(m, W, H, y, fons, vora, posts=(-.36, .36), r=.045):
    """Placa sobre dos postes galvanizados, con filete. Devuelve la z de la cara."""
    for s in posts: m.rod((s * W, -.4, -.05), (s * W, y + H / 2 - .06, -.05), r, m.q(7, 4), 'steel')
    m.box((0, y, 0), (W, H, .035), 'steel', ch=.006, col=(.8, .8, .82)); e = .022 + .02 * min(1, H); pla(m, [(-W / 2 + .01, y - H / 2 + .01), (W / 2 - .01, y - H / 2 + .01), (W / 2 - .01, y + H / 2 - .01), (-W / 2 + .01, y + H / 2 - .01)], .0195, vora)
    pla(m, [(-W / 2 + e, y - H / 2 + e), (W / 2 - e, y - H / 2 + e), (W / 2 - e, y + H / 2 - e), (-W / 2 + e, y + H / 2 - e)], .0215, fons); return .0245
def destins(linies, fons, tinta, h=.26, y0=1.5, w=.135):
    """Rotulo de carretera: una linea por destino, [(texto, giro de la flecha o None)]."""
    def f(m):
        n = len(linies); W = max(ample(t) for t, _ in linies) * h + .34 + (h * 1.35 if any(d is not None for _, d in linies) else 0); H = n * h * 1.75 + h * .55; y = y0 + H / 2; z = tauler(m, W, H, y, fons, tinta)
        for i, (t, d) in enumerate(linies):
            by = y + H / 2 - h * .30 - (i + 1) * h * 1.75 + h * .42; x = -W / 2 + .17
            if d is not None: fletxa(m, x + h * .42, by + h * .46, h * 1.05, z, tinta, d); x += h * 1.35
            text(m, t, x, by, h, z, tinta, w)
    return f
def xebro(sg):
    """Panel de curva: galones blancos sobre azul. sg: hacia donde giran (+X o -X)."""
    def f(m):
        z = tauler(m, 1.62, .78, 1.28, BLAU, BLANC, (-.34, .34), .035); y = 1.28
        for x in (-.50, 0, .50):
            for up in (1, -1): q = [(x - .19, y + up * .32), (x + .02, y + up * .32), (x + .21, y), (x, y)]; q = [(a * sg, b) for a, b in q]; pla(m, q if up * sg < 0 else q[::-1], z, BLANC)
    return f
def fita(m):
    """Hito de la carretera: BP-1121."""
    z = tauler(m, 1.0, .34, 1.35, GROC, NEGRE, (0,), .035); text(m, 'BP-1121', -ample('BP-1121') * .19 / 2, 1.265, .19, z, NEGRE, .14)
def parc(m):
    """Rotulo de madera del parque natural."""
    for s in (-1, 1): m.box((s * 1.45, 1.0, -.09), (.17, 2.9, .17), 'planks', ch=.02, along=1, col=(.42, .27, .17))
    for i in range(m.q(4, 1)): h = m.q(.315, 1.30); m.box((0, 1.86 - i * .33 - (0 if not m.lod else .495), 0), (3.3, h, .07), 'planks', ch=.012, along=0, col=shade((.50, .31, .19), m.rng.uniform(.88, 1.1)))
    m.box((0, 2.10, -.02), (3.6, .07, .34), 'planks', ch=.01, along=0, col=(.38, .24, .15)); x = lambda t, h: -ample(t) * h / 2
    for t, y, h in (('Parc Natural', 1.67, .27), ('de la Muntanya', 1.27, .22), ('de Montserrat', .88, .22)): text(m, t, x(t, h), y, h, .041, hexc('#efe6cf'), .13)

# rotulos con un solo nivel: son una veintena y se cortan pronto
MODELS = dict(alzina_a=(alzina_a, 3), alzina_b=(alzina_b, 3), alzinar=(alzinar, 3), pi_a=(pi_a, 3), pi_b=(pi_b, 3), xiprer=(xiprer, 3), boix=(boix, 2), romani=(romani, 2), bruc=(bruc, 2), tronc=(tronc, 2),
    xebro=(xebro(1), 1), xebro_i=(xebro(-1), 1), fita_bp=(fita, 1), retol_parc=(parc, 1),
    retol_monestir=(destins([('Monestir', 0), ('Santa Cecília', 0)], BLANC, NEGRE), 1), retol_cova=(destins([('Santa Cova', -90), ('Sant Joan', 0)], MARRO, BLANC), 1), retol_pobles=(destins([('Collbató', 0), ('Monistrol', 0)], BLANC, NEGRE), 1),
    retol_cecilia=(destins([('Santa Cecília', 90)], MARRO, BLANC), 1), retol_miquel=(destins([('Sant Miquel', 0), ('Monestir', 0)], MARRO, BLANC), 1))
AO = dict(tronc=dict(ao_dist=1.2), retol_parc=dict(rays=16), **{k: dict(rays=16) for k in ('alzina_a', 'alzina_b', 'pi_a', 'pi_b')})
