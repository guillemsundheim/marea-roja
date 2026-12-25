"""Sitges: Palau de Maricel, Cau Ferrat y las casas blancas de la Punta, detras de la iglesia.
Marco comun: origen en el centro de la fachada de la iglesia, suelo de la plaza en y = 0; +Z oeste (plaza), +X sur (mar), -Z este.
Cada cuerpo es un rectangulo B = (x0, x1, z0, z1) con z0 al oeste; sus caras: W (+Z), S (+X, mar), E (-Z) y N (-X).
En una cara, u va de izquierda a derecha visto desde fuera e y es la altura del mundo."""
from props_lib import *
from contextlib import nullcontext
TAU = 2 * np.pi
HX = lambda c: A(*hexc(c))
WH, CREAM, OLD = A(1, .96, .87), HX('#f3e4c4'), HX('#f3e8d2')
OCH, PALE, DADO = A(.92, .80, .70), HX('#e6cfa2'), A(1, .93, .80)  # piedra: marcos ('sand'), sillares ('stucco'), zocalo
MAS, BRICK, TEJA, WOOD, DWOOD = A(.98, .91, .78), A(.74, .52, .40), A(1, .86, .78), HX('#7a5236'), HX('#4a3426')
IRON, DARK, GREEN, BLUE = HX('#1d2022'), HX('#1e272c'), HX('#3a6e55'), HX('#39709a')
VERD, BLAU, PORTA = HX('#83988a'), HX('#7d99ad'), A(.72, .44, .29)  # persianas comidas por el sol y puertas

# --- utiles
def nz(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; return (np.sin(x * .9 + z * 1.3 + 1.7) * np.sin(y * .8 - z * .6 + .4) + .6 * np.sin(x * 2.3 - y * 1.1 + z * 1.9) + .4 * np.sin(x * 4.1 + z * 5.3 + y * .7)) / 2
def rnd(*k): v = math.sin(sum(a * b for a, b in zip(k, (12.9898, 78.233, 37.719, 4.581))) + 1.234) * 43758.5453; return v - math.floor(v)
def wpos(m, P): return np.asarray(P, float) @ m.R.T + m.t
def wcol(m, P, col, top=99, bot=-99, am=1.):
    """Color de pared envejecida: chorretones bajo la coronacion, base calida y manchas suaves."""
    w = wpos(m, P); y, n = w[..., 1], nz(w); am = am * (.4 if m.lod else 1); c = np.broadcast_to(A(*col), w.shape) * (1 + .045 * n * am)[..., None]  # de lejos, con pocos vertices, la mancha se estira
    t = 1 - np.clip((top - y) / 1.8, 0, 1) ** .6; c = c * (1 - (t * (.17 + .13 * n) * am)[..., None] * A(1, .97, .90)); b = 1 - np.clip((y - bot) / 2.2, 0, 1) ** .7
    return c * (1 - (b * (.8 + .3 * n) * am)[..., None] * A(.16, .27, .42))
@contextmanager
def face(m, s, B):
    x, z, a = dict(W=(B[0], B[2], 0), S=(B[1], B[2], 90), E=(B[1], B[3], 180), N=(B[0], B[3], -90))[s]
    with m.at(x, 0, z, ry=math.radians(a)): yield B[1] - B[0] if s in 'WE' else B[2] - B[3]
def rect(m, x0, x1, y0, y1, z, lay='gloss', col=DARK, **k): T = TILE[lay]; m.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), uv=[(x0 / T, y0 / T), (x1 / T, y0 / T), (x1 / T, y1 / T), (x0 / T, y1 / T)], layer=lay, col=col, **k)
def pan(m, pts, z, lay='gloss', col=DARK, **k):  # poligono convexo antihorario, mirando a +z
    p = A(*pts); m.raw('U', np.c_[p, np.full(len(p), z)], [(0, 0, 1)] * len(p), p / TILE[lay], [[0, i, i + 1] for i in range(1, len(p) - 1)], lay, col=col, **k)
def blk(m, x0, x1, y0, y1, z0, z1, lay='stucco', col=PALE, f='xXyYZ', **k): m.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), lay, ch=0, faces=f, col=col, **k)
def arcp(x0, x1, y1, a, n, pt=0):
    """Curva de un arco de izquierda a derecha: clave en y1, flecha a; pt = apuntado."""
    c, r = (x0 + x1) / 2, (x1 - x0) / 2; t = np.linspace(np.pi, 0, n + 1); s = np.sin(t)
    return [(c + r * math.cos(q), y1 - a + a * (v if not pt else 1 - abs(math.cos(q)) ** 1.55)) for q, v in zip(t, s)]
def lines(v, step):
    v = sorted(v); o = [v[0]]
    for x in v[1:]:
        if x - o[-1] > 1e-4: a = o[-1]; k = max(1, math.ceil((x - a) / step - 1e-6)); o += [a + (x - a) * i / k for i in range(1, k + 1)]
    return np.array(o)

# --- oclusion: lo que va pegado a la pared no debe ennegrecer los vertices que tapa
@contextmanager
def fino(m): n = len(m.parts); yield; m.__dict__.setdefault('sobre', set()).update(map(id, m.parts[n:]))
def fina(f):
    def g(m, *a, **k):
        with fino(m): f(m, *a, **k)
    return g
def acaba(m):
    """Dos pasadas: el muro sin las piezas finas; ellas, con todo delante."""
    base, sobre = m.finish, m.__dict__.get('sobre', set())
    def f(**k):
        tot = m.parts; m.parts = [q for q in tot if id(q) not in sobre]; base(**k)
        if m.lod:  # paños de dos vertices: sin negros que se estiren; y los cristales planos, apagados como si estuvieran hundidos
            for q in m.parts: q[8] = np.minimum(q[8], .4) if LAYERS[int(q[5][0, 0])] == 'gloss' else np.maximum(q[8], .62)
        m.parts = tot; return base(**k)
    m.finish = f

# --- paredes y huecos
def H(u, v, w, h, k='v', **o): return dict(dict(u0=u - w / 2, u1=u + w / 2, v0=v, v1=v + h, k=k, a=0, d=.24, pt=0), **o)
def snap(hs, a, b, tol):
    """Alinea cantos de huecos casi iguales: menos filas y columnas en la malla de la pared."""
    v = sorted((h[k], i, k) for i, h in enumerate(hs) for k in (a, b)); g = []
    for x in v:
        if g and x[0] - g[-1][0][0] < tol and x[1] not in [y[1] for y in g[-1]]: g[-1].append(x)
        else: g.append([x])
    for q in g:
        for x in q: hs[x[1]][x[2]] = sum(y[0] for y in q) / len(q)
def wall(m, W, y0, y1, hs=(), lay='stucco', col=WH, bot=-99, top=None, step=3.6, u0=0, am=1.):
    top = y1 if top is None else top; hs = [dict(h) for h in hs]; cut = [h for h in hs if not m.lod or h.get('cut')]; U, V = {u0, W}, {y0, y1}; snap(cut, 'v0', 'v1', .42); snap(cut, 'u0', 'u1', .28)
    for h in cut: U |= {h['u0'], h['u1']}; V |= {h['v0'], h['v1']}
    for y in ((y1 - .5, y1 - 1.9, bot + 1.9) if not m.lod else (y1 - 1.7, bot + 2)): V |= {y} if y0 + .3 < y < y1 - .2 and all(abs(y - v) > .4 for v in V) else set()
    U, V = (lines(q, m.q(step, 99)) for q in (U, V)); P = np.stack([*np.meshgrid(U, V), np.zeros((len(V), len(U)))], -1); I = np.arange(len(U) * len(V)).reshape(len(V), len(U)); F = []
    for i in range(len(V) - 1):
        for j in range(len(U) - 1):
            cu, cv = (U[j] + U[j + 1]) / 2, (V[i] + V[i + 1]) / 2
            if not any(h['u0'] < cu < h['u1'] and h['v0'] < cv < h['v1'] for h in cut): F += [[I[i, j], I[i, j + 1], I[i + 1, j + 1]], [I[i, j], I[i + 1, j + 1], I[i + 1, j]]]
    P = P.reshape(-1, 3); m.raw('U', P, [(0, 0, 1)] * len(P), P[:, :2] / TILE[lay], F, lay, col=wcol(m, P, col, top, bot, am))
    for h in hs: hole(m, h, lay, col, top, bot)
def borde(x, ph, amp, k=1.): return amp * (.45 * np.sin(x * .8 + ph) + .15 * np.sin(x * 2.1 + ph * 2) + k * .42 * (np.array([rnd(ph, v) for v in x]) - .5))
@fina
def skirt(m, W, y0, y1, lay='masonry', col=MAS, bat=0., amp=.45, u0=0, c2=None, vora=None):
    """Mamposteria vista al pie: borde superior roto, talud 'bat' hacia fuera, humedades, color c2 arriba y, encima, la capa de
    mortero viejo que asoma entre la piedra y el enlucido (vora = su color)."""
    roto = amp >= .6; U = lines({u0, W}, m.q(.5 if roto else 1.4, 2. if roto else 4)); ph = 6.28 * rnd(m.t[0], m.t[2]); T = TILE[lay] * (1.45 if lay == 'masonry' else 1); o = ph * 3
    g = y1 + borde(U, ph, amp, 1 - m.lod); U[0] -= .03; U[-1] += .03; rows = m.q(2, 1); c2 = col if c2 is None else c2; t = np.arange(rows + 1) / rows; uv = lambda x, y: ((x + .23 * y) / T + o, (y - .11 * x) / T + o)  # aparejo mayor y sesgado: la textura no se repite en columnas
    P = np.array([[(x, y0 + (h - y0) * r, .07 + bat * (1 - r)) for x, h in zip(U, g)] for r in t]); wet = np.array([.42 * rnd(x // 1.1, m.t[2], 7) ** 2 for x in U]); w = wpos(m, P)
    c = (np.asarray(col) + (np.asarray(c2) - col) * t[:, None, None] ** 2) * (1 + .24 * nz(w * .7) + .1 * nz(w * 2.1))[..., None] * (1 - wet[None] * t[:, None])[..., None] * (.72 + .28 * np.minimum(1, t * 2))[:, None, None]; m.grid(P, lay, uv=np.stack(uv(P[..., 0], P[..., 1]), -1), col=c)
    for j, k in ((0, 1), (-1, -1)): e = P[:, j]; b = e * A(1, 1, 0) + A(0, 0, -.02); Q = np.stack([b, e][::k], 1); m.grid(Q, lay, uv=np.stack(uv(Q[..., 2], Q[..., 1]), -1), col=np.asarray(col) * .85)
    if not m.lod: Q = np.array([[(x, h, .07) for x, h in zip(U, g)], [(x, h + .05, -.02) for x, h in zip(U, g)]]); m.grid(Q, lay, uv=np.stack(uv(Q[..., 0], Q[..., 1]), -1), col=np.asarray(c2) * .8)
    if vora is not None and not m.lod:
        k = np.array([.16 + .75 * rnd(x // 1.4, ph) * rnd(x, ph, 2) for x in U]); Q = np.array([[(x, h - .2, .03) for x, h in zip(U, g)], [(x, h + d, .03) for x, h, d in zip(U, g, k)]]); m.grid(Q, 'stucco', col=np.asarray(vora) * np.array([[.8 + .2 * rnd(x, i) for x in U] for i in (3, 4)])[..., None])
@fina
def patch(m, u, v, w, h, dins=True, fora=None, col=BRICK, lay='masonry'):
    """Desconchon: mancha rota de mortero viejo y, si es hondo (dins), piedra en el centro."""
    r = lambda *k: rnd(u, v, *k)
    def taca(n, esc, du, dv, z, lay, col, s):
        a = np.linspace(0, TAU, n, endpoint=False); f = 1 + .22 * np.sin(2 * a + 6 * r(s)) + .16 * np.sin(3 * a + 6 * r(s, 1)) + .10 * np.sin(5 * a + 6 * r(s, 2)) + (np.array([r(s, i, 3) for i in range(n)]) - .5) * .42 * (1 - m.lod)
        pts = np.c_[u + du + np.cos(a) * w / 2 * esc * f, v + dv + np.sin(a) * h / 2 * esc * f]; c = np.r_[[(u + du, v + dv)], pts]; T = TILE[lay] * 1.3
        m.raw('U', np.c_[c, np.full(n + 1, z)], [(0, 0, 1)] * (n + 1), c / T, [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], lay, col=np.r_[[A(*col)], A(*col) * (.92 - .2 * np.sin(a) + .14 * (np.array([r(s, i, 5) for i in range(n)]) - .5))[:, None]])
    taca(m.q(17, 7), 1, 0, 0, m.q(.02, .05), 'stucco', OLDP if fora is None else fora, 1)
    if dins and not m.lod: taca(11, .58, .08 * w * (r(8) - .5), .1 * h * (r(9) - .5), .04, lay, col, 2)
@fina
def strip(m, x0, x1, y0, y1, z, col, lay='paintmetal'): rect(m, x0, x1, y0, y1, z, lay, col)
@fina
def shutters(m, h, c, z=.03):
    w = (h['u1'] - h['u0']) / 2; y0, y1 = h['v0'], h['v1'] - h['a'] * .3
    for s in (-1, 1):
        x = (h['u0'] if s < 0 else h['u1']) + s * (w / 2 + .03)
        if m.lod: rect(m, x - w / 2, x + w / 2, y0, y1, .06, 'louver', c)
        else: blk(m, x - w / 2, x + w / 2, y0, y1, 0, z + .03, 'louver', c, 'xXZ'); strip(m, x - w / 2, x + w / 2, (y0 + y1) / 2 - .05, (y0 + y1) / 2 + .05, z + .042, A(*c) * .8)
def light(h):  # algunas ventanas encendidas al atardecer
    return dict(col=HX('#d08a48'), em=h['lit']) if h.get('lit') else dict(col=A(*DARK) * (.8 + .9 * rnd(h['u0'], h['v0'], h['v1'])))
@fina
def stone(m, h):
    """Recercado de piedra ocre con sillares dentados, dintel y alfeizar."""
    x0, x1, y0, y1 = h['u0'], h['u1'], h['v0'], h['v1']; c = lambda i: A(*OCH) * (.84 + .2 * rnd(x0, y0, i))
    if m.lod: rect(m, x0 - .26, x1 + .26, y0 - .14, y1 + .3, .05, 'sand', OCH); return
    n = max(2, round((y1 - y0) / .55)); e = (y1 - y0) / n
    for i in range(n):
        for s in (-1, 1): t = .34 if (i + (s > 0)) % 2 else .2; a, b = (x0 - t, x0) if s < 0 else (x1, x1 + t); blk(m, a, b, y0 + i * e + .008, y0 + (i + 1) * e - .008, 0, .05, 'sand', c(i * s), 'YyZ' + ('x' if s < 0 else 'X') if t > .3 else 'Z' + ('x' if s < 0 else 'X'))
    blk(m, x0 - .34, x1 + .34, y1, y1 + .32, -.02, .075, 'sand', c(20), 'xXyZ'); blk(m, x0 - .4, x1 + .4, y0 - .15, y0, -.02, .15, 'sand', c(21), 'xXYZ')
    if h.get('hood'): blk(m, x0 - .5, x1 + .5, y1 + .32, y1 + .42, -.02, .2, 'sand', c(22))
def lights(m, h, z, n, lay='sand', col=OCH):
    """Ventana de n luces con arquillos y columnitas; fondo oscuro en z."""
    x0, x1, y0, y1 = h['u0'], h['u1'], h['v0'], h['v1']; b = (x1 - x0) / n; c = min(.09, b * .2); g = m.q(5, 2); r = min(b / 2 - c / 2, .8)
    if m.lod:
        for i in range(n): a = x0 + i * b + c; pan(m, [(a, y0), (a + b - 2 * c, y0), *arcp(a, a + b - 2 * c, y1 - .1, r, 2, 1)[::-1]], z, 'gloss', DARK)
        return
    rect(m, x0, x1, y0, y1, z - .3, 'gloss', **light(h))
    for i in range(n):
        a = arcp(x0 + i * b + c / 2, x0 + (i + 1) * b - c / 2, y1 - .1, r * 1.15, g, h.get('pt', 1))
        for p, q in zip(a[:-1], a[1:]): m.quad((*p, z), (*q, z), (q[0], y1, z), (p[0], y1, z), uv=[(p[0] / .6, p[1] / .6), (q[0] / .6, q[1] / .6), (q[0] / .6, y1 / .6), (p[0] / .6, y1 / .6)], layer=lay, col=col)
        for x in ([x0 + i * b] if i else []): blk(m, x - c / 2, x + c / 2, y0, y1, z - .12, z + .02, lay, col, 'xXZ'); blk(m, x - c, x + c, y1 - .1 - r * 1.15 - .12, y1 - .1 - r * 1.15, z - .14, z + .05, lay, col)
def hole(m, h, lay, col, top, bot):
    x0, x1, y0, y1, k, a, d = (h[i] for i in ('u0', 'u1', 'v0', 'v1', 'k', 'a', 'd')); w = x1 - x0; ar = arcp(x0, x1, y1, a, m.q(8, h.get('ng', 4)), h['pt']) if a else [(x0, y1), (x1, y1)]; out = [(x0, y0), (x1, y0), *ar[::-1]]; mid = (x0 + x1) / 2
    fc = h.get('fc', DWOOD * 1.3 if k == 's' else WH * .92); mult = k in ('s', 'gal', 'arc') and (h.get('n', 1) > 1 or h['pt']); d = max(d, .42) if mult else d; sc = h.get('sc'); st = k == 's'
    if st: stone(m, h)
    if h.get('sh') is not None: shutters(m, h, h['sh'])
    if m.lod and k == 'nada' and not h.get('cut'): return
    if m.lod and not h.get('cut'):  # de lejos: manchas pegadas a la pared
        if st: lights(m, h, .09, h.get('n', 1)) if h.get('n', 1) > 1 or h['pt'] else pan(m, out, .09, 'gloss', DARK)
        elif k == 'arc': lights(m, h, .06, h['n'])
        elif k == 'gal': rect(m, x0 - .14, x1 + .14, y0 - .16, y1 + .14, .05, 'sand', A(.46, .28, .17)); lights(m, h, .09, h['n'])
        elif k == 'p': c = A(*h.get('dc', WOOD)); pan(m, out, .06, 'planks', c * (2.4 if c.max() < .4 else 1))
        elif sc is not None: pan(m, out, .06, 'louver', sc)
        else: pan(m, out, .06, 'gloss', **light(h)); strip(m, mid - .045, mid + .045, y0, y1, .085, fc) if k == 'v' and w > .82 else 0
        return
    rl, rc = ('sand', A(*OCH) * .9) if st or h.get('ocre') else (lay if lay in ('stucco', 'stucco_worn') else 'stucco', A(*col) * .93); q = dict(layer=rl, col=rc); s = y1 - a; T = TILE[rl]; ru = ((0, 0), (d / T, 0), (d / T, (s - y0) / T), (0, (s - y0) / T))
    for (xa, ya), (xb, yb) in zip(ar[:-1], ar[1:]):
        if a: P = A((xa, ya, 0), (xb, yb, 0), (xb, y1, 0), (xa, y1, 0)); m.raw('U', P, [(0, 0, 1)] * 4, P[:, :2] / TILE[lay], [[0, 1, 2], [0, 2, 3]], lay, col=wcol(m, P, col, top, bot))
        m.quad((xb, yb, 0), (xa, ya, 0), (xa, ya, -d), (xb, yb, -d), uv=((0, 0), (.3, 0), (.3, .3), (0, .3)), **q)
    m.quad((x0, y0, 0), (x0, y0, -d), (x0, s, -d), (x0, s, 0), uv=ru, **q); m.quad((x1, y0, -d), (x1, y0, 0), (x1, s, 0), (x1, s, -d), uv=ru, **q); m.quad((x0, y0, -d), (x0, y0, 0), (x1, y0, 0), (x1, y0, -d), layer='concrete', col=A(.95, .9, .8), uv=((0, 0), (0, .1), (w / 2.5, .1), (w / 2.5, 0)))
    if mult: lights(m, h, -.1, h.get('n', 1), *(('sand', A(*OCH) * .95) if st else ('stucco', A(*col)) if k == 'arc' else ('planks', A(.62, .40, .26))))
    elif k == 'p':  # puerta de tablas de dos hojas con peinazos
        c = A(*h.get('dc', WOOD)); c = c * (2.4 if c.max() < .4 else 1); pan(m, out, -d, 'planks', c); strip(m, mid - .015, mid + .015, y0, s, -d + .012, c * .3, 'matte'); [strip(m, x0, x1, y, y + .09, -d + .02, c * .7, 'planks') for y in (y0 + .12, y0 + (s - y0) * .55, s - .1)] if w > .9 else 0
    elif sc is not None: pan(m, out, -.1, 'louver', sc); strip(m, mid - .02, mid + .02, y0, s, -.08, A(*sc) * .5); [strip(m, x - .03, x + .03, y0, s, -.085, A(*sc) * .85) for x in (x0 + .03, x1 - .03, mid)]
    elif k != 'nada':
        pan(m, out, -d, 'gloss', **light(h)); t, z = .06, -d + .04
        for c in ((x0, x0 + t, y0, s), (x1 - t, x1, y0, s), (x0, x1, y0, y0 + t), (mid - .035, mid + .035, y0, y1 - (.03 if a else 0))) + (((x0, x1, s - t, s),) if y1 - y0 < 1.9 or a else ((x0, x1, s - t, s), (x0, x1, y0 + (s - y0) * .72, y0 + (s - y0) * .72 + .05))): strip(m, *c, z, fc)
        if h.get('sill', 1) and not st: blk(m, x0 - .1, x1 + .1, y0 - .07, y0, -.02, .1, 'concrete', A(1, .96, .88), 'YZ')
    if k == 'gal': [blk(m, *b, -.02, .06, 'sand', A(.40, .23, .14)) for b in ((x0 - .16, x1 + .16, y1, y1 + .16), (x0 - .16, x1 + .16, y0 - .18, y0), (x0 - .16, x0, y0, y1), (x1, x1 + .16, y0, y1))]
    if h.get('reja'): [m.rod((x, y0 - .02, .05), (x, y1 + .02, .05), .012, 3, 'paintmetal', caps=False, col=IRON) for x in np.linspace(x0 + .06, x1 - .06, max(3, round(w / .16)))]; [m.rod((x0 - .05, y, .05), (x1 + .05, y, .05), .014, 3, 'paintmetal', caps=False, col=IRON) for y in (y0 + .12, y1 - .12)]
def fac(m, s, B, y0, y1, hs=(), sk=None, far=0, **k):
    """Cara completa; sk = (altura, talud, opciones) de la mamposteria del pie; far = huecos sin relieve (callejon)."""
    l = m.lod; m.lod = max(l, far)
    with face(m, s, B) as W:
        if sk: o = sk[2] if len(sk) > 2 else {}; skirt(m, W, y0, sk[0], bat=sk[1], **o); y0 = sk[0] - .5 - o.get('amp', .45)
        wall(m, W, y0, y1, hs, **k)
    m.lod = l

# --- tejados, azoteas y herreria
def faldon(m, a, b, c, d, col=TEJA, caps=True):
    """Faldon de teja: a-b alero (izquierda a derecha visto desde fuera), c-d cumbrera (c sobre b)."""
    a, b, c, d = A(a, b, c, d); e = nrm(b - a); n = nrm(np.cross(b - a, (c + d) / 2 - (a + b) / 2)); s = np.cross(n, e); L = np.linalg.norm(b - a); hgt = max((c - a) @ s, (d - a) @ s); nc, nr = m.q(max(2, round(L / 2)), 1), m.q(max(2, round(hgt / 1.4)), 1)
    t, r = np.meshgrid(np.linspace(0, 1, nc + 1), np.linspace(0, 1, nr + 1)); t, r = t[..., None], r[..., None]; P = (a + (b - a) * t) * (1 - r) + (d + (c - d) * t) * r
    v = 1 + .16 * nz(wpos(m, P) * 1.7)[..., None]; m.grid(P, 'teja', N=np.broadcast_to(n, P.shape), uv=np.stack([(P - a) @ e, (P - a) @ s], -1) / 1.7, col=A(*col) * v * (.86 + .14 * np.minimum(1, r * 3)))
    if caps and not m.lod:  # bocas de teja en el alero
        g = np.linspace(0, np.pi, 3); ps, ns, uv, F, cs = [], [], [], [], []
        for i in range(int(L / .2125)):
            p = a + e * (i + .5) * .2125 - n * .02; o = len(ps); sh = .8 + .4 * rnd(i, a[0], a[2], a[1])
            for dd in (-.05, .3):
                for q in g: dr = e * -math.cos(q) + n * math.sin(q); ps.append(p + dr * (.115 if dd < 0 else .1) + s * dd); ns.append(dr); uv.append((.2 + .05 * q, dd)); cs.append(A(1, .80, .68) * sh)
            F += [t3 for j in range(2) for t3 in ([o + j + 1, o + j, o + 3 + j], [o + j + 1, o + 3 + j, o + 4 + j])]; k = len(ps)
            for q in g: ps.append(p + (e * -math.cos(q) + n * math.sin(q)) * .115 - s * .05); ns.append(-s); uv.append((0, 0)); cs.append(A(.5, .33, .26) * sh)
            F += [[k, k + 1, k + 2]]
        F = np.array(F); ps = np.array(ps); fn = np.cross(ps[F[:, 1]] - ps[F[:, 0]], ps[F[:, 2]] - ps[F[:, 0]]); bad = (fn * np.array(ns)[F[:, 0]]).sum(1) < 0; F[bad] = F[bad][:, ::-1]; m.raw('U', ps, ns, uv, F, 'terracotta', col=cs)
def caballete(m, *pts, r=.12): m.tube([A(*p) + A(0, .01, 0) for p in pts], r, m.q(5, 3), 'terracotta', caps=False, col=A(1, .84, .74))
def canes(m, W, y, ov, u0=0, step=1.2):  # canecillos del alero (en el marco de una cara)
    if not m.lod: [blk(m, x - .05, x + .05, y - .17, y, 0, ov - .06, 'planks', DWOOD, 'xXyZ') for x in np.arange(u0 + .2, W, step)]
def alero(m, B, y, th=.12, col=WOOD):  # sotabanco y canto del alero
    x0, x1, z0, z1 = B; m.quad((x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), layer='planks', col=DWOOD, uv=((0, 0), (0, x1 - x0), (z0 - z1, x1 - x0), (z0 - z1, 0)))
    for s in 'WSEN':
        with face(m, s, B) as W: rect(m, 0, W, y, y + th, 0, 'terracotta', A(.9, .7, .58))
def hip(m, B, y, h, ov=.6, caps='WSEN', punta=False):
    """Tejado a cuatro aguas sobre el cuerpo B; el alero queda en y."""
    x0, x1, z0, z1 = B[0] - ov, B[1] + ov, B[2] + ov, B[3] - ov; r = min(x1 - x0, z0 - z1) / 2; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; e = y + .12
    p, q = ((x0 + r, y + h, cz), (x1 - r, y + h, cz)) if x1 - x0 > z0 - z1 else ((cx, y + h, z0 - r), (cx, y + h, z1 + r)); alero(m, (x0, x1, z0, z1), y); lx = x1 - x0 > z0 - z1; p, q = ((cx, y + h, cz),) * 2 if punta else (p, q)
    faldon(m, (x0, e, z0), (x1, e, z0), q if lx else p, p, caps='W' in caps); faldon(m, (x1, e, z0), (x1, e, z1), q, q if lx else p, caps='S' in caps); faldon(m, (x1, e, z1), (x0, e, z1), p if lx else q, q, caps='E' in caps); faldon(m, (x0, e, z1), (x0, e, z0), p, p if lx else q, caps='N' in caps)
    for a, b in (((x0, e, z0), p), ((x1, e, z0), q if lx else p), ((x1, e, z1), q), ((x0, e, z1), p if lx else q)): caballete(m, a, b)
    if not punta and abs(r * 2 - max(x1 - x0, z0 - z1)) > .1: caballete(m, p, q)
def agua(m, a, b, c, d, th=.14, caps=True):
    """Faldon suelto con canto y forro inferior (aleros vistos desde abajo)."""
    faldon(m, a, b, c, d, caps=caps); a, b, c, d = A(a, b, c, d); n = nrm(np.cross(b - a, d - a)) * th; q = [p - n for p in (a, b, c, d)]; L, S = np.linalg.norm(b - a), np.linalg.norm(d - a); m.quad(q[1], q[0], q[3], q[2], layer='planks', col=DWOOD, uv=((0, 0), (0, L), (S, L), (S, 0)))
    for i, j in ((0, 1), (1, 2), (2, 3), (3, 0)): p = (a, b, c, d); m.quad(q[i], q[j], p[j], p[i], layer='terracotta', col=A(.9, .7, .58), uv=((0, 0), (3, 0), (3, .2), (0, .2)))
def azotea(m, B, y, ph=.9, t=.24, col=WH, cop=A(1, .95, .85), floor=A(.95, .92, .9), lados='WSEN'):
    """Suelo de baldosa en y con antepecho de altura ph en esos lados (la cara exterior la pone la pared)."""
    x0, x1, z0, z1 = B; a, b, c, d = x0 + t * ('N' in lados), x1 - t * ('S' in lados), z0 - t * ('W' in lados), z1 + t * ('E' in lados); T = 1.2; g = m.q(1 if min(x1 - x0, z0 - z1) < 5 else 2, 1); X, Z = np.linspace(a, b, g + 1), np.linspace(c, d, g + 1)
    P = np.array([[(x, y, z) for x in X] for z in Z]); m.grid(P, 'tilefloor', N=np.broadcast_to(A(0, 1, 0), P.shape), uv=P[..., [0, 2]] / T, ao=False, col=A(*floor) * (.86 + .1 * nz(P))[..., None])
    for s, (xa, za), (xb, zb) in (('W', (b, c), (a, c)), ('S', (b, d), (b, c)), ('E', (a, d), (b, d)), ('N', (a, c), (a, d))):
        if s not in lados: continue
        P = A((xa, y, za), (xb, y, zb), (xb, y + ph, zb), (xa, y + ph, za)); m.raw('U', P, [np.cross(P[1] - P[0], (0, 1, 0))] * 4, [(0, 0)] * 4, [[0, 1, 2], [0, 2, 3]], 'stucco', col=wcol(m, P, col, y + ph, y))
    o, k = m.q(.05, 0), m.q('xXYzZ', 'Y'); h = y + ph
    for s, c0, s0 in ('W', ((x0 + x1) / 2, h + .03, z0 - t / 2), (x1 - x0 + 2 * o, .06, t + 2 * o)), ('E', ((x0 + x1) / 2, h + .03, z1 + t / 2), (x1 - x0 + 2 * o, .06, t + 2 * o)), ('N', (x0 + t / 2, h + .028, (z0 + z1) / 2), (t + 2 * o, .06, z0 - z1 - 2 * t)), ('S', (x1 - t / 2, h + .028, (z0 + z1) / 2), (t + 2 * o, .06, z0 - z1 - 2 * t)):
        if s in lados: m.box(c0, s0, 'concrete', ch=0, faces=k, col=cop)
def reja(m, pts, h=.95, y=0, gap=.2, col=IRON, r=.011):
    """Barandilla de hierro por una polilinea en planta."""
    pts = [A(p[0], y, p[1]) for p in pts]; k = dict(layer='paintmetal', caps=False, col=col); up = A(0, h, 0); m.tube([p + up for p in pts], m.q(.024, .035), 3, **k)
    if not m.lod: m.tube([p + up * .1 for p in pts], .014, 3, **k)
    for a, b in zip(pts[:-1], pts[1:]):
        L = np.linalg.norm(b - a); n = max(1, round(L / m.q(gap, 1.5)))
        for i in range(n + 1): p = a + (b - a) * i / n; m.rod(p, p + up, m.q(r, .02), 3, **k)
def balcon(m, u, v, w, d=.85, orn=0, lay='concrete', col=A(1, .95, .85), gap=.27):
    """Balcon en el marco de una cara; orn = tornapuntas de forja como las del Cau Ferrat."""
    with (fino(m) if m.lod else nullcontext()): blk(m, u - w / 2, u + w / 2, v - .13, v, 0, d, lay, col, 'xXyYZ')
    x = w / 2 - .05
    reja(m, [(u - x, .02), (u - x, d - .05), (u + x, d - .05), (u + x, .02)], y=v, gap=gap)
    for t in (np.linspace(-x + .1, x - .1, max(2, round(w / (.42 if orn else 1.3)))) if not m.lod else ()):
        if orn: m.tube([(u + t, v - .13, d - .12), (u + t, v - .5, d * .55), (u + t, v - 1., .04)], [.016, .035, .016], 4, 'paintmetal', caps=False, col=IRON); m.ball((u + t, v - .55, d * .5), .055, 5, 3, 'paintmetal', col=IRON)
        else: blk(m, u + t - .07, u + t + .07, v - .38, v - .13, 0, d * .55, lay, col, 'xXyZ')
def fanal(m, u, v, d=.55):  # farol de pared
    if m.lod: return
    m.tube([(u, v - .3, .02), (u, v, d * .5), (u, v + .02, d)], .016, 3, 'paintmetal', caps=False, col=IRON); m.rod((u, v - .35, .03), (u, v + .2, .03), .02, 3, 'paintmetal', caps=False, col=IRON)
    with m.at(u, v - .02, d): m.lathe([(.07, -.42), (.13, -.08)], 4, 'gloss', col=hexc('#ffd9a0'), em=1.6); m.lathe([(.17, -.08), (.05, .06), (0, .1)], 4, 'paintmetal', col=IRON); m.lathe([(0, -.46), (.09, -.42)], 4, 'paintmetal', col=IRON)
def chimenea(m, x, y, z, h=1.3, w=.6):
    m.box((x, y + h / 2, z), (w, h, w * .8), 'stucco', ch=0, faces='xXzZ', col=WH * .95); m.box((x, y + h + .05, z), (w + .16, .1, w * .8 + .16), 'terracotta', ch=0)
    if not m.lod: [m.box((x + s * w * .32, y + h + .2, z), (.1, .22, w * .6), 'terracotta', ch=0, faces='xXzZ') for s in (-1, 1)]
    m.box((x, y + h + m.q(.34, .16), z), (w + .06, .07, w * .8 + .06), 'terracotta', ch=0)
def antena(m, x, y, z, h=2.6):
    k = dict(layer='steel', caps=False); m.rod((x, y, z), (x, y + h, z), m.q(.022, .03), 3, **k); [m.rod((x - .5, y + h - .2 - i * .22, z), (x + .5 - i * .1, y + h - .2 - i * .22, z), .01, 3, **k) for i in range(m.q(3, 1))]
def tiesto(m, x, y, z, r=.2):
    if not m.lod: m_at = m.at(x, y, z)
    else: return
    with m_at: m.lathe([(r * .65, 0), (r * 1.1, r * 1.8), (0, r * 1.6)], 6, 'terracotta'); m.ball((0, r * 2.4, 0), r * 1.15, 6, 3, 'hay', sq=(1, .85, 1), col=hexc('#5d8a3a'))
def almenas(m, B, y, n, w=1.05, t=.42, h=1.15, col=PALE, lay='stucco', lados='WSEN', u0=(0, 0), k=3, cuna=True):
    """Merlones escalonados y puntiagudos, como los de la torre: k hiladas cada vez mas estrechas (de lejos, una cuña)."""
    seen = set()
    for s in lados:
        with face(m, s, B) as W:
            for i in range(n[s in 'SN'] + 1):
                u = W * i / n[s in 'SN']
                if u < u0[s in 'SN']: continue
                wp = m.R @ A(u, 0, 0) + m.t; key = (round(wp[0], 1), round(wp[2], 1)); ends = i in (0, n[s in 'SN'])
                if key in seen: continue
                seen.add(key); c = A(*col) * (.88 + .16 * rnd(u, wp[0], wp[2]))
                if m.lod and not cuna:
                    for y0, y1, hw in ((y, y + h * .45, w / 2), (y + h * .45, y + h, w * .23)): a, b, zz = (u - hw, u + hw, -t) if not ends else (max(u - hw, 0), min(u + hw, W), -min(hw, 1.)); blk(m, a, b, y0, y1, zz, 0, lay, c * (1 if y0 == y else .9), 'xXYzZ')
                    continue
                if m.lod:
                    q = [(max(u - w / 2, 0), y), (min(u + w / 2, W), y), (min(u + w * .1, W), y + h), (max(u - w * .1, 0), y + h)]; z = -min(w / 2, 1.) if ends else -t; F = [(p[0], p[1], 0) for p in q]; K = [(p[0], p[1], z) for p in q]
                    for v in (F, K[::-1], (F[1], K[1], K[2], F[2]), (K[0], F[0], F[3], K[3])): m.quad(*v, layer=lay, col=c, uv=[(0, 0)] * 4)
                    continue
                for j in range(k):
                    hw = w / 2 * (1 - j / k * .94); a, b = u - hw, u + hw; zz = -t * (1 - .12 * j)
                    if ends: a, b, zz = max(a, 0), min(b, W), -min(hw, 1.)
                    blk(m, a, b, y + h * j / k, y + h * (j + 1) / k, zz, -.03 * j if not ends else 0, lay, c * (.86 + .24 * rnd(u, wp[0], wp[2], j)), 'xXYzZ')
@fina
def sillares(m, B, corners, y0, y1, hh=.44, col=PALE, p=.045, lay='stucco'):
    """Cadena de sillares en las esquinas ('WS' = esquina entre las caras W y S)."""
    for c in corners:
        x, sx = (B[1], 1) if 'S' in c else (B[0], -1); z, sz = (B[2], 1) if 'W' in c else (B[3], -1); f = ('' if m.lod else 'yY') + ('X' if sx > 0 else 'x') + ('Z' if sz > 0 else 'z'); n = max(2, round((y1 - y0) / hh / m.q(1, 2.2))); e = (y1 - y0) / n; q = m.q(.01, 0)
        for i in range(n):
            a, b = (.62, .34) if i % 2 else (.34, .62); m.box((x + sx * (p - a) / 2, y0 + e * (i + .5), z + sz * (p - b) / 2), (a + p, e - 2 * q, b + p), lay, ch=0, faces=f, col=A(*col) * (.82 + .26 * rnd(x, z, i)))

# --- cuerpos
WT, GW, M3, TU = (-1.7, 7.6, -44.5, -50.8), (-.2, 7.6, -50.8, -57.8), (2, 8.2, -57.8, -66), (2.6, 5.6, -57.8, -60.8)
CT, SB, CTP = (-3.2, 3.2, 3.2, -3.2), (3.2, 4.95, 2.9, -3.2), dict(x=17.9, z=-50.9, ry=math.radians(10), sc=1.08)  # la torre gira 10 grados, como la costa
S1, S2A, S2B, S3, S4 = (13.6, 22, -53.2, -61.4), (14.5, 22.15, -61.4, -67), (14.5, 20.6, -61.4, -67), (13.2, 22.35, -67, -73.4), (13.8, 22, -73.4, -76)  # x >= 22: el terreno del juego cae entre 21 y 22 y no debe asomar
N1, N1B, N2, N2B, N3, N4, N5 = (-12, -4.2, -44.5, -54), (-4.2, -.2, -45.4, -55), (-12, -4.2, -54, -62), (-8.2, -4.2, -54, -59), (-4.2, 2, -55, -64), (-10.6, -3, -62, -70.5), (-3, 3.4, -64, -73)
C1, C2, P1, P2, BR = (3.4, 8.4, -66, -73.6), (8., 13.2, -66, -75), (-12, -3, -62, -76), (-3, 13.8, -72.5, -76), (8.2, 13.6, -58.2, -61.2)
QC = A(.96, .90, .84)
OLDP = A(.72, .58, .42)  # mortero viejo bajo el enlucido
def pinon(m, pts, s, lay='stucco', col=WH * .92):  # triangulo de cierre bajo un tejado
    p = A(*pts); n = np.cross(p[1] - p[0], p[2] - p[0]); F = [[0, 1, 2]] if n @ A(*s) > 0 else [[0, 2, 1]]; m.raw('U', p, [s] * 3, [(0, 0)] * 3, F, lay, col=col)

def maricel(m):
    """Torre blanca, ala de la galeria y cuerpo almenado (Maricel de Terra)."""
    T, w = 21., dict(step=4.2, am=.45)
    fac(m, 'W', WT, -.8, T, [H(1.9, 17.6, .95, 1.5, fc=DWOOD), H(7.0, 12.2, 1.3, 2., 's', n=2), H(2.9, 12.2, 1., 1.6, fc=DWOOD), H(2.9, 6.6, 1.1, 2.2, sh=GREEN), H(7.0, 6.2, 1.2, 2.5, 's', n=2, pt=1, hood=1), H(3.4, 1.5, .9, 1.4, 's', reja=1), H(7.0, 0, 1.7, 3.0, 'p', a=.85, d=.35, dc=PORTA)], bot=0, **w)
    fac(m, 'S', WT, -.8, T, [H(3.2, 17.5, 2.3, 2.0, 'arc', n=3), H(5.35, 12.2, .75, 2.7, 's'), H(1.4, 6.8, 1.4, 1.7, 's', hood=1), H(4.0, 6.4, 1.3, 2.4, 's', n=2, pt=1), H(1.4, 2.0, .8, 1.5, 's', a=.4), H(3.5, 2.0, .8, 1.5, 's', hood=1), H(5.3, 2.0, .7, 1.2, 's')], bot=0, **w)
    fac(m, 'E', WT, 11.7, T, [H(2.4, 18.4, 1.0, 1.4, fc=DWOOD), H(7.2, 18.4, 1.0, 1.4, fc=DWOOD)], **w); fac(m, 'N', WT, -.8, T, [H(2., 17.6, .9, 1.5, fc=DWOOD), H(4.4, 17.6, .9, 1.5, fc=DWOOD)], **w)
    for s in 'WS':
        with face(m, s, WT) as W: canes(m, W, T, .85)
    with fino(m):
        for s in 'WSEN' if not m.lod else '':
            with face(m, s, WT) as W: blk(m, -.05, W + .05, T - .42, T - .26, -.02, .06, 'sand', OCH, 'yYZ')
        with face(m, 'S', WT) as W: [blk(m, a, b, -.5, 1.05, -.02, .06, 'concrete', DADO) for a, b in ((0, W + 4.9), (W + 6.3, W + 7.))]; fanal(m, 6.1, 5.3)
        with face(m, 'W', WT) as W: fanal(m, 5.2, 4.4); [blk(m, a, b, -.5, 1.05, -.02, .06, 'concrete', DADO) for a, b in ((0, 6.1), (7.9, W))]
    with face(m, 'W', WT) as W: balcon(m, 2.9, 6.6, 2.4, .8, 1)
    hip(m, WT, T, 4.5, .95, 'WS', True); cx, cz, e = 2.95, -47.65, T + 4.5; m.ball((cx, e + .2, cz), .2, m.q(7, 4), m.q(4, 2), 'terracotta'); m.rod((cx, e + .2, cz), (cx, e + 1.8, cz), m.q(.03, .045), 4, 'paintmetal', col=IRON); m.rod((cx - .38, e + 1.3, cz), (cx + .38, e + 1.3, cz), m.q(.025, .045), 4, 'paintmetal', col=IRON); m.torus((cx, e + .8, cz), .16, .016, 7, 3, 'paintmetal', col=IRON) if not m.lod else 0
    # ala de la galeria, a dos aguas y adosada a la torre
    fac(m, 'S', GW, -.8, 16.2, [H(3.55, 12.3, 6.1, 2.8, 'gal', n=8, d=.45), H(1.2, 6.8, 1.2, 2.3, 's', n=2, pt=1), H(4.8, 6.6, 1.1, 2.3, 's', hood=1), H(1.4, 2.0, .8, 1.5, 's', a=.4), H(3.3, 2.0, .7, 1.2, 's'), H(5.6, 0, 1.2, 2.6, 'p', a=.6, d=.3, dc=PORTA)], bot=0, **w)
    fac(m, 'E', GW, 9.6, 16.2, [H(1.1, 13.6, .9, 1.4, sh=GREEN), H(6.4, 13.6, .9, 1.4, sh=GREEN)], far=1, **w); fac(m, 'N', GW, 8.6, 16.2, [H(1.6, 13.6, 1., 1.4, sh=GREEN), H(4.2, 13.6, 1., 1.4, sh=GREEN)], **w)
    x0, x1, z0, z1, xr, e, r = -.75, 8.4, -50.8, -58.35, 3.7, 16.25, 17.9
    agua(m, (x1, e, z0), (x1, e, z1), (xr, r, z1), (xr, r, z0)); agua(m, (x0, e, z1), (x0, e, z0), (xr, r, z0), (xr, r, z1), caps=False); caballete(m, (xr, r, z0), (xr, r, z1)); pinon(m, ((7.6, 16.1, -57.8), (-.2, 16.1, -57.8), (xr, 17.8, -57.8)), (0, 0, -1))
    with face(m, 'S', GW) as W: canes(m, W, 16.3, .75); balcon(m, 4.8, 6.6, 2.0, .75, 1)
    # torrecilla y cuerpo almenado que avanza hacia el mar
    [fac(m, s, TU, 11, 16.6, [H(1.5, 14.4, .8, 1.3, a=.4, fc=DWOOD)], far=1) for s in 'SEN']; hip(m, TU, 16.6, 2.2, .5, '', True)
    fac(m, 'W', M3, -.8, 12.8, (), col=CREAM, bot=0, u0=5.5)
    fac(m, 'S', M3, 8.9, 12.8, [H(1.9, 9.3, 1., 1.5, 's')], col=CREAM); fac(m, 'S', M3, -.8, 8.9, [H(5.0, 6.8, 1.1, 2.0, 's', n=2, pt=1), H(7.0, 6.8, .9, 1.6, 's'), H(4.6, 1.6, .9, 1.4, 's', reja=1), H(6.6, 0, 1.4, 2.6, 'p', a=.7, d=.3)], col=CREAM, bot=0, far=1)
    fac(m, 'E', M3, 5, 12.8, [H(1.4, 9.4, .9, 1.4, sh=BLUE), H(4.3, 9.4, .9, 1.4, sh=BLUE)], col=CREAM, far=1); fac(m, 'N', M3, 7, 12.8, [H(3., 9.8, .9, 1.2)], col=CREAM, far=1); azotea(m, M3, 11.9, .9, .35, CREAM); almenas(m, M3, 12.8, (5, 5), 1.2, .3, 1., lados='WSE', col=CREAM * .95, u0=(5.4, 0), k=3)
    with face(m, 'S', M3) as W: agua(m, (0, 11.35, .55), (W, 11.35, .55), (W, 11.8, 0), (0, 11.8, 0), .08, caps=False)
    with face(m, 'W', M3) as W: agua(m, (5.6, 11.35, .55), (W + .55, 11.35, .55), (W + .55, 11.8, 0), (5.6, 11.8, 0), .08)
def torre(m):
    """Torre almenada de Maricel de Mar, con el portal adovelado, y el cuerpo bajo del lado del mar."""
    por = H(3.2, 0, 2.2, 3.0, 'p', a=1.1, d=.5, dc=A(.85, .43, .28), cut=1, ng=8); vent = H(3.2, 5.5, 1.15, 2.1, 's', a=.5, hood=1, d=.35, fc=DWOOD); Q = HX('#f8eed6'); t = dict(col=Q, bot=0, step=2.6, am=.7)
    with face(m, 'W', CT) as W:
        wall(m, W, -.8, 13.05, [por, vent, H(3.2, 9.27, 1.05, 2.9, 'nada', d=.3, ocre=1)], **t); [skirt(m, b, -.8, 2.0, amp=.1, u0=a, col=A(1, .80, .54)) for a, b in ((0, 1.1), (5.3, W))]
        n = m.q(13, 8); R0, R1, yc = 1.1, 2.12, 1.9; g = np.linspace(0, np.pi, n + 1)
        with fino(m):  # dovelas
            for i, (a, b) in enumerate(zip(g[:-1], g[1:])):
                e = .012 if not m.lod else 0; a, b = a + e, b - e; q = [(3.2 + r * math.cos(v), yc + r * math.sin(v)) for r, v in ((R0, a), (R1, a), (R1, b), (R0, b))]; c = A(*OCH) * (.92 + .16 * rnd(i, 5) if not m.lod else (.86, 1.04)[i % 2]); z = m.q(.11, .12); m.quad(*[(*p, z) for p in q], uv=[(p[0] / .9, p[1] / .9) for p in q], layer='sand', col=c)
                if not m.lod: m.quad((*q[1], 0), (*q[2], 0), (*q[2], z), (*q[1], z), uv=((0, 0), (.6, 0), (.6, .1), (0, .1)), layer='sand', col=c * .85); m.quad((*q[0], z), (*q[3], z), (*q[3], -.05), (*q[0], -.05), uv=((0, 0), (.4, 0), (.4, .2), (0, .2)), layer='sand', col=c * .85)
            if not m.lod: [m.quad(*[(3.2 + r * math.cos(v), yc + r * math.sin(v), .035) for r, v in ((R0, a), (R1, a), (R1, b), (R0, b))], layer='stucco', col=A(.50, .36, .22)) for a, b in zip(g[:-1], g[1:])]  # junta
            for s in (-1, 1): a, b = sorted((3.2 + s * R0, 3.2 + s * R1)); [blk(m, a, b, y, y + .6, -.05, .11 - .01 * (i % 2), 'sand', A(*OCH) * (.86 + .1 * rnd(s, i)), 'xXYZ') for i, y in enumerate((.1, .705, 1.3))] if not m.lod else blk(m, a, b, 0, yc, 0, .12, 'sand', OCH, 'xXZ')
            if not m.lod: [m.ball((3.2 + sx * .3, .7 + .6 * j, -.47), .035, 4, 2, 'steel', col=hexc('#3a3230')) for sx in (-2.4, -.8, .8, 2.4) for j in range(3)]; blk(m, 1.6, 4.8, -.4, .1, 0, .5, 'concrete', DADO)
            with m.at(0, .5, 0):
                if m.lod: rect(m, 2.4, 4.0, 8.65, 11.9, .05, 'sand', A(*OCH) * .95); rect(m, 2.72, 3.68, 9.0, 11.5, .09, 'sand', A(.6, .5, .45)); pan(m, [(2.9, 9.1), (3.5, 9.1), (3.42, 10.35), (3.3, 10.6), (3.1, 10.6), (2.98, 10.35)], .14, 'sand', OCH); pan(m, [(3.08, 10.62), (3.32, 10.62), (3.32, 10.95), (3.08, 10.95)], .14, 'sand', OCH); [pan(m, q[::k], .115, 'sand', A(*OCH) * .82) for k in (1, -1) for q in [[(3.2 + k * .15, 9.7), (3.2 + k * .38, 9.6), (3.2 + k * .46, 11.1), (3.2 + k * .15, 10.6)]]]
                else:  # hornacina con relieve
                    rect(m, 2.6, 3.8, 8.8, 11.7, -.28, 'sand', A(.74, .50, .36)); [blk(m, *b, -.02, .1, 'sand', A(*OCH) * 1.02) for b in ((2.33, 2.68, 8.8, 11.65), (3.72, 4.07, 8.8, 11.65), (2.33, 4.07, 11.6, 11.88))]; blk(m, 2.15, 4.25, 11.88, 12.02, -.02, .24, 'sand', OCH); blk(m, 2.2, 4.2, 8.62, 8.8, -.02, .2, 'sand', OCH); blk(m, 2.82, 3.58, 8.8, 9.15, -.27, .19, 'sand', OCH)
                    with m.at(3.2, 9.15, -.12):  # Sant Miquel: tunica, alas plegadas, escudo y lanza
                        c = A(1, .90, .78); m.lathe([(.30, 0), (.24, .35), (.19, .85), (.24, 1.22), (.17, 1.42), (.07, 1.5), (.07, 1.6)], 8, 'sand', col=c, sharp=9); m.ball((0, 1.70, .02), .13, 7, 5, 'sand', col=c, sq=(.9, 1.15, 1))
                        for k in (-1, 1): m.grid([[(k * .1, .55, -.1), (k * .34, .5, -.1)], [(k * .12, 1.2, -.12), (k * .5, 1.25, -.06)], [(k * .16, 1.62, -.12), (k * .47, 1.92, -.04)]], 'sand', flip=k < 0, double=True, col=c * .86); m.tube([(k * .2, 1.3, .02), (k * .33, 1.06, .1), (k * .24, .86, .2)], [.08, .07, .05], 5, 'sand', col=c)
                        m.ball((-.2, .74, .22), .2, 7, 4, 'sand', col=c * .92, sq=(.8, 1.15, .3)); m.rod((.27, .02, .22), (.27, 2.1, .2), .022, 4, 'sand', col=c * .8)
            for a, b in ((-.06, 2.32), (4.08, W + .06)): blk(m, a, b, 10.95, 11.15, -.02, .1, 'sand', A(*OCH) * .85)
            if not m.lod: [blk(m, a, a + .7, 10.52, 10.82, -.02, .05, 'sand', A(*OCH) * .85) for a in (1.0, 4.7)]; [blk(m, a, a + .75, 4.0, 4.45, -.02, .05, 'sand', A(*OCH) * .9) for a in (.65, 5.0)]; fanal(m, 1.2, 3.4)
        [patch(m, *p) for p in ((.85, 3.0, .9, 1.3, 0), (5.65, 2.75, .8, 1.0), (5.1, 7.9, .8, .7, 0))]
    fac(m, 'S', CT, -.8, 13.05, [H(3.2, 10.8, .5, .8)], **t); fac(m, 'N', CT, -.8, 13.05, [H(1.8, 5.6, .8, 1.4, 's'), H(2.0, 9.2, .7, 1.2, 's'), H(4.7, .0, 1.1, 2.2, 'p', dc=PORTA)], **t); fac(m, 'E', CT, 10, 13.05, **t)
    with fino(m):
        for s in 'SNE':
            with face(m, s, CT) as W: blk(m, -.06, W + .06, 10.95, 11.15, -.02, .1, 'sand', A(*OCH) * .85, 'yYZ')
    sillares(m, CT, ('WS', 'WN'), 2.1, 13.05, .38, lay='sand', col=OCH * QC); sillares(m, CT, ('EN', 'ES'), 9, 13.05, .5, lay='sand', col=OCH * QC); azotea(m, CT, 12.35, .7, .42, CREAM); almenas(m, CT, 13.05, (4, 4), 1.5, .42, 1.4, col=A(.94, .82, .60), k=4, cuna=False)
    # cuerpo bajo con medio tejadillo y enlucido caido
    ws = dict(col=OLD, step=2.4, am=1.5); k = dict(c2=BRICK, vora=OLDP); fac(m, 'W', SB, -6.7, 7.6, [H(.98, 5.4, .62, .85, 's')], (.9, .1, dict(amp=.6, **k)), **ws); fac(m, 'S', SB, -6.7, 7.6, [H(1.7, 5.3, .8, 1.2, 's'), H(4.3, 1.9, .55, .7, fc=DWOOD)], (-.6, .55, dict(amp=1.3, **k)), **ws); fac(m, 'E', SB, -6.7, 7.6, (), (-3.2, .1), far=1, **ws)
    with face(m, 'S', SB) as W: [patch(m, *q) for q in ((1.5, 3.1, 1.9, 1.7), (4.9, 4.1, 1.5, 1.9, 0), (3.2, 1.2, 2.3, 1.4), (3.2, 4.2, .8, .7, 0), (.7, 5.9, .7, 1.1, 0), (5.4, 1.4, .9, 1.3), (3.4, 6.5, 1.3, .6, 0))]
    with face(m, 'W', SB) as W: patch(m, 1.0, 3.3, 1.1, 1.7); patch(m, .5, 6.6, .8, .7, 0) if not m.lod else 0  # de lejos pisaria el marco de la ventana
    for s in 'WE':
        with face(m, s, SB) as W: a, b = (0, W) if s == 'W' else (W, 0); pinon(m, ((a, 7.5, 0), (b, 7.5, 0), (a, 9.6, 0)), (0, 0, 1), 'stucco', OLD)
    agua(m, (5.35, 7.35, 3.2), (5.35, 7.35, -3.35), (3.2, 9.8, -3.35), (3.2, 9.8, 3.2))
def puente(m):
    """Paso cerrado sobre la calle, con cuatro arquillos y tejado a dos aguas."""
    B = BR; c0, r0, ys, f = 2.7, 2., 2.9, 1.7; x0, x1 = B[0] + c0 - r0, B[0] + c0 + r0; q = lambda p, k: (c0 + (p[0] - c0) * k, ys + (p[1] - ys) * k)
    for s in 'WE':
        with face(m, s, B) as W:
            wall(m, W, 2.6, 7.7, [H(c0, 2.6, 2 * r0, ys + f - 2.6, 'nada', a=f, d=.4, cut=1), H(c0, 5.4, 4.2, 1.35, 'arc', n=4)], col=CREAM, bot=2, step=9)
            if not m.lod:
                a = arcp(c0 - r0, c0 + r0, ys + f, f, 10)
                with fino(m): [m.quad((*p, .05), (*v, .05), (*q(v, 1.15), .05), (*q(p, 1.15), .05), layer='sand', col=A(*OCH) * (.85 + .2 * rnd(i, 3)), uv=((0, 0), (.6, 0), (.6, .3), (0, .3))) for i, (p, v) in enumerate(zip(a[:-1], a[1:]))]
            [rect(m, a, b, -.1, 2.61, 0, 'stucco', CREAM) for a, b in ((0, c0 - r0), (c0 + r0, W))]
    a = arcp(x0, x1, ys + f, f, m.q(8, 4)); z0, z1 = B[2] - .4, B[3] + .4; [m.quad((*v, z0), (*p, z0), (*p, z1), (*v, z1), layer='stucco', col=CREAM, uv=[(0, 0)] * 4) for p, v in zip(a[:-1], a[1:])]
    for x, s in ((x0, 1), (x1, -1)): v = ((x, -.1, B[2]), (x, -.1, B[3]), (x, ys, B[3]), (x, ys, B[2])); m.quad(*(v if s > 0 else v[::-1]), layer='stucco', col=CREAM, uv=[(0, 0)] * 4)
    zr = (B[2] + B[3]) / 2; a, b = B[0], B[1]; agua(m, (a, 7.55, B[2] + .45), (b, 7.55, B[2] + .45), (b, 8.6, zr), (a, 8.6, zr)); agua(m, (b, 7.55, B[3] - .45), (a, 7.55, B[3] - .45), (a, 8.6, zr), (b, 8.6, zr), caps=False); caballete(m, (a, 8.6, zr), (b, 8.6, zr))
def mar(m):
    """Cau Ferrat y casas del acantilado, de la torre a la punta."""
    w = dict(step=4.2); o = dict(col=OLD, **w); k = dict(amp=1.2, vora=OLDP); baj = lambda m, u, y0, y1: m.tube([(u, y1, .06), (u, y0, .06)], .045, m.q(4, 3), 'paintmetal', caps=False, col=HX('#a89a84'))
    # S1: dos balcones corridos
    fac(m, 'S', S1, 3.45, 10.9, [H(2.25, 7.45, .8, 2.15, sc=VERD), H(3.7, 7.45, .95, 2.15, sh=VERD), H(5.5, 7.45, .95, 2.15), H(7.2, 8.1, .9, 1.4, sh=VERD), H(2.45, 3.55, .8, 2.0), H(3.5, 3.55, .85, 2.0, fc=DWOOD), H(4.7, 3.55, .85, 2.0, sc=A(.66, .58, .46)), H(6.7, 3.55, 1.6, 2.0, fc=DWOOD)], **o)
    fac(m, 'S', S1, -7.2, 3.45, [H(2.5, .9, .5, .7), H(3.6, -.9, 1.3, 2.6, sc=A(.86, .84, .78)), H(6.2, -.4, .8, 1.2, reja=1), H(4.9, -1.3, .5, .6)], (-3.2, .55, k), bot=-4.5, am=1.5, **o)
    with face(m, 'S', S1) as W: balcon(m, 3.75, 7.45, 5.0, .95); balcon(m, 4.75, 3.55, 6.9, 1.0); canes(m, W, 10.9, .6, 1.2); patch(m, 7.0, -2.0, 1.9, 2.0); patch(m, 1.9, -1.5, 1.5, 1.9); patch(m, 7.35, 1.5, 1.2, 1.5, 0); patch(m, 5.4, 1.75, 1.5, .9, 0); baj(m, 8.05, -3, 10.8)
    fac(m, 'N', S1, -.8, 10.9, [H(6.5, 0, 1.2, 2.5, 'p', dc=PORTA), H(6.5, 5.6, 1.2, 2.2, 's', n=2, pt=1), H(4.8, 1.5, .8, 1.2, 's', reja=1)], bot=0, **w); fac(m, 'E', S1, -.8, 10.9, [H(5.4, 7.4, .9, 1.4, sh=GREEN)], far=1, **w); fac(m, 'W', S1, -.8, 10.9, bot=0, **w)
    x0, x1, z0, z1, xr = 13.05, 22.65, -52.9, -61.8, 17.8; agua(m, (x1, 10.95, z0), (x1, 10.95, z1), (xr, 12.4, z1), (xr, 12.4, z0)); agua(m, (x0, 10.95, z1), (x0, 10.95, z0), (xr, 12.4, z0), (xr, 12.4, z1), caps=False); caballete(m, (xr, 12.4, z0), (xr, 12.4, z1))
    [pinon(m, ((13.6, 10.8, z), (22, 10.8, z), (xr, 12.3, z)), (0, 0, s)) for z, s in ((S1[3], -1), (S1[2], 1))]; chimenea(m, 15.6, 11.4, -59.6, 1.5); antena(m, 18.6, 11.6, -57.2)
    # S2: cuerpo bajo con terraza y casa retranqueada
    fac(m, 'S', S2A, -7.2, 4.0, [H(1.4, .9, 1., 1.7, a=.5, sc=A(.95, .90, .78)), H(3.9, .8, .8, 1.3, fc=DWOOD)], (-2.0, .5, dict(lay='stucco', col=HX('#c99a5e'), amp=.2)), col=OLD, **w); fac(m, 'E', S2A, 0, 4.0); [fac(m, 'W', B, -7.2, y, lay=l, col=c, u0=B[1] - B[0] - 1.4) for B, y, l, c in ((S2A, -1.95, 'stucco', HX('#b98c54')), (S3, -.8, 'masonry', MAS * .85))]; fac(m, 'W', S2A, -1.95, 4., col=OLD, u0=5.6); azotea(m, S2A, 3.35, .65, .2)
    with face(m, 'S', S2A) as W, m.at(3.4, -3.3, .2, rx=-.106), fino(m): rect(m, -.5, .5, -.55, .55, .04, 'stucco', WH * .9); rect(m, -.33, .33, -.4, .4, .07); patch(m, -2.3, .5, 1.5, 1.9, 1, A(.52, .38, .24)); patch(m, 1.3, -1.9, 2.2, 1.6, 1, A(.52, .38, .24))
    fac(m, 'S', S2B, 3.3, 10.4, [H(1.2, 3.4, 1.0, 2.1, sc=BLAU), H(3.9, 3.4, 1.0, 2.1, sh=BLAU), H(1.4, 7.1, .85, 2.0, sh=BLAU), H(4.1, 7.4, .9, 1.4, sh=BLAU)], **w); fac(m, 'E', S2B, 8.6, 10.4); fac(m, 'W', S2B, 9.5, 10.4); fac(m, 'N', S2B, -.8, 11.7, [H(1.5, 0, 1.1, 2.3, 'p', dc=BLUE), H(4.1, 1.2, .9, 1.3, reja=1, fc=DWOOD), H(1.5, 4.8, .9, 1.5, sh=BLUE), H(4.1, 4.8, .9, 1.5, sh=BLUE), H(2.8, 8.2, .9, 1.4)], bot=0, far=1, **w)
    with face(m, 'S', S2B) as W: balcon(m, 1.6, 7.05, 2.6, .8)
    agua(m, (21.25, 10.4, -61.2), (21.25, 10.4, -67.25), (14.3, 11.9, -67.25), (14.3, 11.9, -61.2)); [pinon(m, ((14.5, 10.3, z), (20.6, 10.3, z), (14.5, 11.7, z)), (0, 0, s)) for z, s in ((-67., -1), (-61.41, 1))]
    chimenea(m, 16.0, 11.2, -65.6, 1.4); reja(m, [(22.03, -61.5), (22.03, -66.9)], .5, 4.05, .5)
    # S3: el cubo blanco
    fac(m, 'S', S3, -7.2, 9.5, [H(2.7, 7.0, 1.05, 1.35, fc=DWOOD), H(5.1, 4.0, .5, .7), H(3.2, -1.6, .95, 2.2, 'p', dc=A(.72, .56, .36)), H(5.3, .6, .7, 1.0, sh=VERD)], (-3.1, .5, dict(c2=BRICK, **k)), am=.7, **w)
    fac(m, 'E', S3, -.8, 9.5, [H(1.85, 6.4, 1.0, 1.5, sh=GREEN), H(4.75, 5.6, 1.0, 2.2, sh=GREEN), H(7.55, 6.4, 1.0, 1.5, sc=GREEN)], **w); fac(m, 'E', (21.4, 22.35, -67, -73.4), -7.2, -.7, (), (-3, .1), **w); fac(m, 'N', S3, 4, 9.5, [H(3., 6.3, 1., 1.4, sc=GREEN)], far=1, **w); fac(m, 'W', S3, -.8, 9.5, [H(.65, 1.2, .7, 1.1)], bot=0, far=1, **w); azotea(m, S3, 8.7, .8)
    with face(m, 'S', S3) as W: balcon(m, 3.2, -1.65, 1.7, .7); patch(m, 5.2, -1.3, 1.7, 2.0); patch(m, 1.5, -1.9, 1.5, 1.2, 0); baj(m, .5, -2.4, 9.3)
    with face(m, 'E', S3) as W: balcon(m, 4.75, 5.55, 2.2, .8)
    m.box((15.2, 10.1, -69.2), (3.0, 2.8, 2.8), 'stucco', ch=0, faces='xXYzZ', col=WH * .97); m.box((15.2, 11.54, -69.2), (3.2, .09, 3.0), 'concrete', ch=0, col=A(1, .95, .85))
    with m.at(15.2, 0, -70.6, ry=math.pi): rect(m, -.45, .45, 8.75, 10.8, .04, 'planks', BLUE)
    # S4: la punta
    fac(m, 'S', S4, -7.2, 5.0, [H(1.3, 1.3, .8, 1.3, sh=BLUE)], (-3.6, .45), **o); fac(m, 'E', S4, -7.2, 5.0, [H(1.9, 1.2, .95, 1.5, sh=BLUE), H(4.4, 1.2, .95, 1.5, sh=BLUE), H(6.7, .3, 1., 2.1, 'p', dc=BLUE), H(2.6, -2.4, .7, .8, fc=DWOOD), H(5.6, -2.3, .7, .8, fc=DWOOD)], (-3.8, .5, k), **o); fac(m, 'N', S4, -1.5, 5.0, [H(1.4, 1.4, .8, 1.2, sh=BLUE)], **o); azotea(m, S4, 4.6, .4); reja(m, [(21.85, -73.5), (21.85, -75.85), (13.95, -75.85), (13.95, -73.5)], .6, 5.05, .8)
    with face(m, 'E', S4) as W: balcon(m, 6.7, .28, 1.7, .7); patch(m, 1.2, -1.6, 1.4, 1.7); patch(m, 4.1, -2.9, 2.0, 1.3)
def terra(m):
    """Lado de tierra y del este: bloques escalonados hasta el borde."""
    w = dict(step=3); o = dict(col=OLD, **w)
    # N1: palacio con tejado, puerta y cochera a la calle que baja
    fac(m, 'W', N1, -.8, 9.6, [H(1.6, 5.4, 1.1, 2.3, 's', n=2, pt=1), H(4.1, 5.2, 1.1, 2.2, sh=GREEN), H(6.4, 5.2, 1.1, 2.2, sh=GREEN), H(1.6, 1.2, 1.0, 1.5, 's', reja=1), H(4.1, 0, 1.7, 2.9, 'p', a=.85, d=.35, dc=PORTA), H(6.4, 1.2, 1., 1.5, reja=1, fc=DWOOD)], bot=0, **w)
    fac(m, 'N', N1, -6.7, 9.6, [H(1.7, 5.6, 1.1, 2.1, sh=GREEN), H(4.5, 5.4, 1.2, 2.3, 's', n=2, pt=1), H(7.7, 5.6, 1.1, 2.1, sh=GREEN), H(1.7, 2.0, 1.0, 1.4, reja=1, fc=DWOOD), H(4.8, 2.0, .9, 1.4, 's', reja=1), H(7.6, -1.5, 1.3, 2.3, 'p', a=.65, dc=PORTA), H(2.0, -2.1, 2.6, 2.6, 'p', dc=A(.42, .5, .46))], (-2.6, 0.), bot=-1.6, **w)
    fac(m, 'E', N1, 5.5, 9.6); hip(m, N1, 9.6, 2.3, .55, 'N')
    with face(m, 'S', N1) as W: rect(m, 0, 1.1, -.8, 9.6, 0, 'stucco', WH * .95)
    with face(m, 'W', N1) as W: balcon(m, 5.25, 5.15, 4.0, .85); fanal(m, 5.4, 3.3); [blk(m, a, b, -.5, .8, -.02, .05, 'concrete', DADO) for a, b in ((0, 3.2), (5., W))]
    with face(m, 'N', N1) as W: balcon(m, 4.5, 5.35, 3.2, .8, 1); canes(m, W, 9.6, .5); fanal(m, 6.3, 1.8)
    fac(m, 'W', (-4.2, -1.7, -45.4, -55), -.8, 12.6, [H(1.25, 8.6, 1.5, 2.2, 's', n=3), H(1.25, 4.8, 1.1, 2.1, 's', n=2, pt=1), H(1.25, 0, 1.3, 2.6, 'p', a=.65, dc=PORTA)], col=CREAM, bot=0, **w); fac(m, 'N', N1B, 9, 12.6, [H(3., 10., .9, 1.3)], col=CREAM); fac(m, 'E', N1B, 9, 12.6, [H(1.2, 9.9, .9, 1.4), H(2.9, 9.9, .9, 1.4)], col=CREAM, far=1, **w); azotea(m, N1B, 11.8, .8); chimenea(m, -3.4, 11.8, -53.6, 1.7)
    # N2: casa de la cuesta con azotea
    fac(m, 'N', N2, -6.7, 6.2, [H(1.8, 2.6, 1., 2.1, sh=BLUE), H(4.2, 2.6, 1., 2.1, sc=BLUE), H(6.5, 2.6, 1., 2.1, sh=BLUE), H(1.6, -.6, .9, 1.4, reja=1), H(6.1, -.5, .9, 1.4, sh=BLUE), H(2.3, -4.05, 2.6, 2.5, 'p', dc=A(.35, .42, .5)), H(6.2, -3.1, 1.1, 2.2, 'p', dc=BLUE)], (-4.2, 0.), bot=-3.5, **w); fac(m, 'E', N2, -5.5, 6.2, [H(1.8, 3.42, 1., 2.1, 'p', dc=BLUE), H(4.6, 4.3, 1., 1.15, sh=BLUE)], **w); azotea(m, N2, 5.3, .9); tiesto(m, -11.3, 5.3, -61.4, .24)
    with face(m, 'N', N2) as W: balcon(m, 4.15, 2.55, 6.6, .8)
    fac(m, 'N', N2B, 5.2, 8.6, [H(1.4, 5.3, .9, 2.1, 'p', dc=GREEN), H(3.6, 6.2, 1., 1.2)]); fac(m, 'E', N2B, 5.2, 8.6, [H(2., 6.2, 1., 1.2, sh=GREEN)]); fac(m, 'S', N2B, 5.2, 8.6); agua(m, (-8.6, 8.6, -59.35), (-8.6, 8.6, -53.9), (-4.2, 9.4, -53.9), (-4.2, 9.4, -59.35), caps=False); pinon(m, ((-4.2, 8.5, -59), (-8.2, 8.5, -59), (-4.2, 9.3, -59)), (0, 0, -1))
    # N3: casa crema con tejado hacia el este
    fac(m, 'E', N3, 3.2, 8.8, [H(1.4, 5.8, 1., 1.6, sh=GREEN), H(4.0, 5.8, 1., 1.6, sh=GREEN)], col=CREAM, **w); fac(m, 'N', N3, 3.2, 8.8, [H(2., 6.2, 1., 1.6, sh=GREEN), H(6.6, 7.0, .8, 1.2)], col=CREAM, **w); fac(m, 'S', N3, 8, 8.8, col=CREAM)
    agua(m, (2.4, 8.8, -64.5), (-4.6, 8.8, -64.5), (-4.6, 11.4, -55), (2.4, 11.4, -55), caps=False); [pinon(m, ((x, 8.7, -64), (x, 8.7, -55), (x, 11.2, -55)), (s, 0, 0), col=CREAM) for x, s in ((-4.2, -1), (2, 1))]; chimenea(m, -1.6, 9.8, -58.6, 1.6)
    # N4: casa baja junto al agua, y N5 detras
    fac(m, 'N', N4, -.7, 3.9, [H(1.6, 1.3, 1., 1.4, sh=BLUE), H(4.4, 1.3, 1., 1.4, sh=BLUE), H(7., 1.3, 1., 1.4, sh=BLUE)], bot=0, **o); fac(m, 'E', N4, -.7, 3.9, [H(1.3, 1.1, 1., 1.4, sh=BLUE), H(3.9, .12, 1.2, 2.2, fc=BLUE, sill=0), H(6.5, 1.1, 1., 1.4, sh=BLUE)], bot=0, **o); azotea(m, N4, 3.4, .5); reja(m, [(-10.45, -62.2), (-10.45, -70.35), (-3.1, -70.35)], .55, 3.95, .8)
    with face(m, 'E', N4) as W: agua(m, (2.4, 2.3, 1.7), (5.4, 2.3, 1.7), (5.4, 2.95, .03), (2.4, 2.95, .03), .06, caps=False); [m.rod((x, .1, 1.55), (x, 2.25, 1.55), .05, m.q(5, 3), 'planks', col=WOOD, caps=False) for x in (2.55, 5.25)]; patch(m, 7.0, 3.2, .9, .6, 0)
    fac(m, 'E', N5, -.7, 7.6, [H(1.4, 4.4, 1., 2.1, sh=GREEN), H(4.4, 4.4, 1., 2.1, sh=GREEN), H(1.5, 1.1, 1., 1.4, sh=GREEN), H(4.5, .1, 1.1, 2.2, 'p', dc=GREEN)], bot=0, **w); fac(m, 'N', N5, -.7, 7.6, [H(1.6, 4.6, 1., 1.5, sh=GREEN), H(4.6, 4.6, 1., 1.5, sc=GREEN)], **w); fac(m, 'S', N5, 6, 7.6); fac(m, 'W', N5, 6, 7.6); azotea(m, N5, 6.8, .8)
    with face(m, 'E', N5) as W: balcon(m, 2.9, 4.35, 5.0, .9)
    if not m.lod:  # ropa tendida en la azotea
        [m.rod((x, 6.8, -69.5), (x, 8.7, -69.5), .025, 4, 'steel', caps=False) for x in (-2.2, 2.6)]; m.rod((-2.2, 8.65, -69.5), (2.6, 8.65, -69.5), .006, 3, 'canvas', caps=False)
        for i, (x, ww, hh, c) in enumerate(((-1.7, .9, 1.2, '#f4f1e8'), (-.6, .5, .8, '#3a6fb0'), (.1, 1.1, 1.3, '#f4f1e8'), (1.4, .45, .7, '#d8452e'), (2.0, .4, .8, '#f0b429'))): X = np.linspace(x, x + ww, 4); m.grid([[(a, 8.65 - hh * t, -69.5 + .06 * math.sin(a * 9 + i) * t) for a in X] for t in (0, 1)], 'terry', double=True, flip=True, col=hexc(c))
    # C1 y C2: fondo de la calle
    fac(m, 'E', C1, -.7, 9.0, [H(1.4, 5.6, 1., 1.6, sh=BLUE), H(3.6, 5.6, 1., 1.6, sh=BLUE), H(2.5, 1.4, 1.2, 1.4, sc=BLUE)], col=CREAM, bot=-.4, **w); fac(m, 'S', C1, 4, 9.0, [H(2., 6.4, .9, 1.4), H(4.6, 6.4, .9, 1.4, sh=BLUE)], col=CREAM, **w); fac(m, 'N', C1, 7, 9.0, col=CREAM); fac(m, 'W', C1, 8.8, 9, col=CREAM); hip(m, C1, 9, 1.7, .45, '')
    fac(m, 'W', C2, -.8, 5.6, [H(3.2, 0, 1.1, 2.3, 'p', a=.55, dc=GREEN), H(3.2, 3.4, .9, 1.2, sh=GREEN)], bot=0, **w); fac(m, 'E', C2, -.7, 5.6, [H(1.4, 1.6, 1., 1.5, sh=GREEN), H(3.5, 1.6, 1., 1.5, sh=GREEN)], bot=-.4, **w); fac(m, 'N', C2, -.7, 5.6, bot=-.4); fac(m, 'S', C2, -.7, 5.6); azotea(m, C2, 5.0, .6); reja(m, [(13.05, -66.2), (13.05, -74.85), (8.55, -74.85)], .5, 5.65, .8); antena(m, 9.2, 5.0, -68.2)
    # terrazas de muro de piedra en el borde
    for B, y, ss in ((P1, .1, 'NE'), (P2, .1, 'E')):  # a la cota de la plaza: el terreno llega llano hasta el borde
        for s in ss:
            with face(m, s, B) as W: skirt(m, W, -7.2 if s == 'E' else -6.7, y + .85, amp=0, bat=.55 if s == 'E' else 0.)
        azotea(m, B, y, .85, .3, A(1, .93, .8), cop=A(1, .95, .85), floor=A(.85, .85, .85), lados=ss)
    with face(m, 'E', P2) as W:  # contrafuertes, desague y restos de enlucido
        for u in (4.6, 10.6): P = np.array([[(u + s * .75, -7.2, 1.05), (u + s * .55, -.9, .12)] for s in (-1, 1)]); m.grid(P.transpose(1, 0, 2), 'masonry', uv=P.transpose(1, 0, 2)[..., :2] / 2, col=MAS * .97); [m.raw('U', [p[0], p[1], (p[0][0], -7.2, .3)], [(s, 0, 0)] * 3, [(q[2] / 2, q[1] / 2) for q in (p[0], p[1], (0, -7.2, .3))], [[0, 1, 2]] if s < 0 else [[0, 2, 1]], 'masonry', col=MAS * .8) for s, p in ((-1, P[0]), (1, P[1]))]
        with m.at(7.6, -5.6, .56, rx=-.075): pan(m, [(-.6, -1.2), (.6, -1.2), *arcp(-.6, .6, .5, .6, m.q(8, 4))[::-1]], .03, 'matte', A(.012, .011, .01))
    with face(m, 'N', P1) as W: pan(m, [(6., -5.5), (7.2, -5.5), *arcp(6., 7.2, -3.2, .5, m.q(6, 4))[::-1]], .13, 'planks', DWOOD); [blk(m, a, b, -5.6, -3.6, .06, .18, 'sand', OCH) for a, b in ((5.75, 6.), (7.2, 7.45))]
    tiesto(m, -1.8, .1, -75.3, .27)
def calle(m):
    """Empedrado de la calle y remate del paseo: suelo y pretil hasta la torre."""
    P = np.array([[(x, .02, z) for x in np.linspace(7.6, 14.5, m.q(4, 2))] for z in np.linspace(-44.5, -66.6, m.q(9, 2))]); col = A(.80, .76, .70); m.grid(P, 'masonry', N=np.broadcast_to(A(0, 1, 0), P.shape), uv=P[..., [0, 2]] / 2, col=col * (1 + .15 * nz(P))[..., None])
    m.quad((7.6, -.8, -44.5), (14.5, -.8, -44.5), (14.5, .02, -44.5), (7.6, .02, -44.5), layer='masonry', col=MAS, uv=((0, 0), (2.5, 0), (2.5, .4), (0, .4)))
    q = ((14.5, -45.9), (23.5, -45.9), (23.5, -49), (14.5, -49)); p = A(*[(x, .02, z) for x, z in q]); m.raw('U', p, [(0, 1, 0)] * 4, p[:, [0, 2]] / 2, [[0, 1, 2], [0, 2, 3]], 'masonry', col=col)
    for (xa, za), (xb, zb), alto in ((q[0], q[1], 0), (q[1], q[2], 1)):  # muro y pretil hasta el cuerpo bajo de la torre
        L = math.hypot(xb - xa, zb - za)
        with m.at(xa, 0, za, ry=math.atan2(-(zb - za), xb - xa)):
            skirt(m, L, -7.2, 1. if alto else -.05, amp=0, bat=.3 if alto else 0.)
            if alto: blk(m, -.02, L, .98, 1.1, -.34, .12, 'concrete', DADO, 'xXyYzZ'); m.quad((L, 0, -.3), (0, 0, -.3), (0, 1, -.3), (L, 1, -.3), layer='masonry', col=MAS, uv=((0, 0), (L / 2, 0), (L / 2, .5), (0, .5)))
def sg_maricel(m):
    calle(m); maricel(m); puente(m); mar(m); terra(m)
    with m.at(**CTP): torre(m)
    acaba(m)
MODELS = dict(sg_maricel=(sg_maricel, 2))
AO = dict(sg_maricel=dict(ao_dist=3., rays=28, ground=False, ao_min=.22))
