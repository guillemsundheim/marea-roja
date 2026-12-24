"""Biblioteca comun de modelado de coches (numpy + BVH de Blender).

Todo se modela ya en ejes de three: +X izquierda, +Y arriba, +Z delante, metros, origen en el suelo.
Las carrocerias son superficies lofteadas con normales exactas; los paneles (puertas, capo, maletero)
se recortan de la MISMA superficie con distancias con signo, asi el reflejo es continuo y las lineas
de panel son huecos reales con canto redondeado y pestana interior.

Datos por vertice que consume src/vehicle/carModel.js:
  COLOR_0 = albedo^(1/2) + AO      _PBR = rugosidad, metal, desgaste, tipo
"""
import json, math, os, struct, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils.geometry import delaunay_2d_cdt

A = np.asarray
PI = math.pi
rng = np.random.default_rng(7)
Q = 1.0  # multiplicador de densidad (el LOD lejano baja a ~0.4)


def set_quality(q):
    global Q
    Q = q


def lean(q, f, *a, **k):
    """Llama a f con menos segmentos: para piezas pequenas o medio ocultas (motor, piloto)."""
    q0 = Q; set_quality(q0 * q)
    try: return f(*a, **k)
    finally: set_quality(q0)


def cnt(n, lo=1):
    return max(lo, int(round(n * Q)))


def nrm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ------------------------------------------------------------------ materiales de "trim": color, rugosidad, metal
MATS = {
    'paint': ((1, 1, 1), .3, .0),
    'chrome': ((.80, .81, .84), .07, 1), 'steel': ((.42, .41, .40), .36, 1), 'darksteel': ((.13, .13, .135), .42, 1),
    'iron': ((.20, .19, .185), .58, .9), 'rust': ((.23, .095, .04), .9, .15), 'alu': ((.62, .63, .65), .28, 1),
    'gunmetal': ((.09, .095, .10), .30, 1), 'brass': ((.70, .46, .16), .28, 1), 'copper': ((.62, .27, .14), .35, 1),
    'black': ((.012, .012, .013), .55, 0), 'gloss': ((.01, .01, .011), .12, 0), 'plastic': ((.03, .03, .032), .62, 0), 'void': ((.004, .004, .005), .95, 0),
    'rubber': ((.016, .016, .017), .85, 0), 'leather': ((.035, .022, .017), .48, 0), 'redleather': ((.24, .015, .015), .45, 0),
    'tan': ((.36, .20, .09), .55, 0), 'cloth': ((.10, .10, .11), .92, 0), 'white': ((.80, .78, .73), .38, 0), 'cream': ((.78, .70, .52), .42, 0),
    'red': ((.50, .012, .012), .3, 0), 'yellow': ((.80, .50, .03), .42, 0), 'orange': ((.85, .20, .01), .4, 0), 'teal': ((.01, .34, .33), .35, 0),
    'pink': ((.80, .27, .42), .4, 0), 'blue': ((.02, .10, .36), .35, 0), 'green': ((.05, .22, .05), .5, 0), 'purple': ((.17, .03, .50), .35, 0),
    'skin': ((.56, .29, .18), .55, 0), 'skin2': ((.40, .19, .10), .55, 0), 'pale': ((.55, .47, .40), .6, 0),
    'wood': ((.20, .085, .035), .5, 0), 'gold': ((.80, .52, .15), .22, 1), 'bone': ((.66, .57, .42), .6, 0), 'satin': ((.28, .02, .05), .35, 0),
    'wafer': ((.55, .28, .09), .7, 0), 'choco': ((.07, .025, .012), .35, 0), 'gray': ((.18, .18, .19), .6, 0),
}


class Mesh:
    """Malla triangular con atributos por vertice. m = rugosidad, metal, desgaste, tipo."""

    def __init__(s, p, n, f, c=None, m=None, uv=None, tag=None):
        s.p = A(p, float).reshape(-1, 3); s.n = nrm(A(n, float).reshape(-1, 3)); s.f = A(f, np.int64).reshape(-1, 3); k = len(s.p)
        s.c = np.ones((k, 3)) if c is None else c
        s.m = np.tile([.4, 0., 0., 0.], (k, 1)) if m is None else m
        s.uv = np.zeros((k, 2)) if uv is None else uv
        s.tag = np.zeros(k, bool) if tag is None else tag

    def copy(s):
        return Mesh(s.p.copy(), s.n.copy(), s.f.copy(), s.c.copy(), s.m.copy(), s.uv.copy(), s.tag.copy())

    def fix(s):
        """Orienta cada triangulo segun sus normales y quita degenerados."""
        if not len(s.f): return s
        a, b, c = s.p[s.f[:, 0]], s.p[s.f[:, 1]], s.p[s.f[:, 2]]
        fn = np.cross(b - a, c - a); d = (fn * s.n[s.f].sum(1)).sum(1)
        s.f = np.where((d < 0)[:, None], s.f[:, [0, 2, 1]], s.f)
        s.f = s.f[np.linalg.norm(fn, axis=1) > 1e-10]
        return s

    def mat(s, name, wear=None, **k):
        col, r, me = MATS[name]
        s.c[:] = k.get('color', col); s.m[:, 0] = k.get('rough', r); s.m[:, 1] = k.get('metal', me)
        if wear is not None: s.m[:, 2] = np.maximum(s.m[:, 2], wear)
        if 'type' in k: s.m[:, 3] = k['type']
        return s

    def T(s, pos=(0, 0, 0), rot=(0, 0, 0), scale=1):
        """Escala, gira (euler XYZ intrinseco: Rx*Ry*Rz) y traslada. Devuelve copia."""
        o = s.copy(); sc = np.broadcast_to(A(scale, float), 3); R = euler(rot)
        o.p = (o.p * sc) @ R.T + A(pos, float); o.n = nrm((o.n / sc) @ R.T)
        if np.prod(sc) < 0: o.f = o.f[:, [0, 2, 1]]
        return o

    def M(s, R, pos=(0, 0, 0)):
        o = s.copy(); o.p = o.p @ A(R).T + A(pos, float); o.n = o.n @ A(R).T
        return o

    def mx(s):
        """Espejo izquierda/derecha."""
        o = s.copy(); o.p[:, 0] *= -1; o.n[:, 0] *= -1; o.f = o.f[:, [0, 2, 1]]
        return o

    def both(s):
        return join([s, s.mx()])

    def flip(s, off=0.):
        """Piel interior: misma malla mirando hacia dentro, desplazada `off` hacia el interior."""
        o = s.copy(); o.p = o.p - o.n * off; o.n = -o.n; o.f = o.f[:, [0, 2, 1]]
        return o

    def off(s, d):
        o = s.copy(); o.p = o.p + o.n * d
        return o

    def where(s, mask):
        """Submalla con los triangulos cuyos tres vertices cumplen la mascara."""
        return compact(Mesh(s.p, s.n, s.f[mask[s.f].all(1)], s.c, s.m, s.uv, s.tag))


def euler(r):
    cx, sx, cy, sy, cz, sz = math.cos(r[0]), math.sin(r[0]), math.cos(r[1]), math.sin(r[1]), math.cos(r[2]), math.sin(r[2])
    return A([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ A([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ A([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def basis(z, up=(0, 1, 0)):
    """Matriz cuyo eje Z local apunta a z."""
    z = nrm(A(z, float)); up = A(up, float)
    if abs(z @ nrm(up)) > .98: up = A([0, 0, 1.]) if abs(z[1]) > .5 else A([0, 1., 0])
    x = nrm(np.cross(up, z)); y = np.cross(z, x)
    return np.stack([x, y, z], 1)


def compact(m):
    u, inv = np.unique(m.f, return_inverse=True)
    return Mesh(m.p[u], m.n[u], inv.reshape(-1, 3), m.c[u], m.m[u], m.uv[u], m.tag[u])


def join(ms):
    ms = [m for m in ms if m is not None and len(m.f)]
    if not ms: return Mesh(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int))
    o, fs = 0, []
    for m in ms: fs.append(m.f + o); o += len(m.p)
    return Mesh(*[np.concatenate(x) for x in ([m.p for m in ms], [m.n for m in ms], fs, [m.c for m in ms], [m.m for m in ms], [m.uv for m in ms], [m.tag for m in ms])])


# ------------------------------------------------------------------ curvas
class C:
    """Curva suave por claves (PCHIP + suavizado gaussiano). C([(z, v), ...])"""

    def __init__(s, keys, smooth=.05):
        k = A(sorted(keys), float)
        if len(k) == 1: k = A([k[0], k[0] + [1, 0]])
        x, y = k[:, 0], k[:, 1]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
        for i in range(1, len(x) - 1):
            if d[i - 1] * d[i] > 0:
                w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
        m[0], m[-1] = d[0], d[-1]
        X = np.linspace(x[0], x[-1], 600); i = np.clip(np.searchsorted(x, X) - 1, 0, len(h) - 1); t = (X - x[i]) / h[i]
        Y = (2 * t**3 - 3 * t**2 + 1) * y[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (-2 * t**3 + 3 * t**2) * y[i + 1] + (t**3 - t**2) * h[i] * m[i + 1]
        dx = X[1] - X[0]; r = int(3 * smooth / dx)
        if r > 1:
            g = np.exp(-.5 * (np.arange(-r, r + 1) * dx / smooth)**2); g /= g.sum()
            P = np.concatenate([2 * Y[0] - Y[r:0:-1], Y, 2 * Y[-1] - Y[-2:-r - 2:-1]]); Y = np.convolve(P, g, 'valid')
        s.X, s.Y = X, Y

    def __call__(s, z):
        z = A(z, float); y = np.interp(z, s.X, s.Y)
        # fuera del rango extrapola en linea recta
        a = (s.Y[1] - s.Y[0]) / (s.X[1] - s.X[0]); b = (s.Y[-1] - s.Y[-2]) / (s.X[-1] - s.X[-2])
        return np.where(z < s.X[0], s.Y[0] + (z - s.X[0]) * a, np.where(z > s.X[-1], s.Y[-1] + (z - s.X[-1]) * b, y))


def curve(v):
    if callable(v): return v
    return C(v) if isinstance(v, (list, tuple)) else (lambda z: np.full(np.shape(z), float(v)))


def fillet(pts, rad, seg, arc, closed=False):
    """Polilinea con esquinas redondeadas, vectorizada. pts (..., K, D), rad (..., K) o (K,).
    seg: puntos interiores por tramo; arc: divisiones por arco. Devuelve P, T (..., M, D) y los indices de tramo."""
    pts = A(pts, float); K = pts.shape[-2]; rad = np.broadcast_to(A(rad, float), pts.shape[:-1])
    seg = [seg] * K if np.isscalar(seg) else list(seg); arc = [arc] * K if np.isscalar(arc) else list(arc)
    nxt = np.roll(pts, -1, -2) - pts; L = np.maximum(np.linalg.norm(nxt, axis=-1), 1e-9); D = nxt / L[..., None]
    Dp = np.roll(D, 1, -2); Lp = np.roll(L, 1, -1)
    ct = np.clip((D * Dp).sum(-1), -1, 1); th = np.arccos(ct)
    ln = np.minimum(np.maximum(rad, 1e-5) * np.tan(np.minimum(th, 2.9) / 2) + 1e-6, .43 * np.minimum(L, Lp))
    w = np.cos(th / 2)[..., None]
    Pa = pts - Dp * ln[..., None]; Pc = pts + D * ln[..., None]
    out, tan, ids = [], [], []
    rngk = range(K) if closed else range(K)
    for k in rngk:
        end = (not closed) and k in (0, K - 1)
        if end:
            P0 = pts[..., k, :]; t0 = D[..., k, :] if k == 0 else Dp[..., k, :]
            out.append(P0); tan.append(t0); ids.append(k)
        else:
            for j in range(arc[k] + 1):
                t = j / arc[k]; a, b, c, ww = Pa[..., k, :], pts[..., k, :], Pc[..., k, :], w[..., k, :]
                den = (1 - t)**2 + 2 * t * (1 - t) * ww + t * t
                num = (1 - t)**2 * a + 2 * t * (1 - t) * ww * b + t * t * c
                dn = 2 * (1 - t) * (ww * b - a) + 2 * t * (c - ww * b); dd = 2 * (1 - t) * (ww - 1) + 2 * t * (1 - ww)
                out.append(num / den); tan.append(nrm((dn * den - num * dd) / den**2) if 0 < j < arc[k] else (Dp if j == 0 else D)[..., k, :]); ids.append(k)
        if k < K - 1 or closed:
            k2 = (k + 1) % K
            a = pts[..., k, :] if end else Pc[..., k, :]
            b = pts[..., k2, :] if (not closed and k2 == K - 1) else Pa[..., k2, :]
            for j in range(1, seg[k] + 1):
                t = j / (seg[k] + 1); out.append(a + (b - a) * t); tan.append(D[..., k, :]); ids.append(k)
    return np.stack(out, -2), nrm(np.stack(tan, -2)), A(ids)


# ------------------------------------------------------------------ superficies
def grid(P, N, closed_u=False, closed_v=False, uv=None):
    """P, N: (U, V, 3)."""
    U, V = P.shape[:2]; i = np.arange(U * V).reshape(U, V)
    if closed_u: i = np.concatenate([i, i[:1]], 0)
    if closed_v: i = np.concatenate([i, i[:, :1]], 1)
    a, b, c, d = i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]
    p = P.reshape(-1, 3)
    s = (np.linalg.norm(p[a] - p[c], axis=-1) <= np.linalg.norm(p[b] - p[d], axis=-1))[..., None]
    f1 = np.where(s, np.stack([a, b, c], -1), np.stack([a, b, d], -1)); f2 = np.where(s, np.stack([a, c, d], -1), np.stack([b, c, d], -1))
    m = Mesh(p, N, np.concatenate([f1.reshape(-1, 3), f2.reshape(-1, 3)]), uv=None if uv is None else uv.reshape(-1, 2))
    return m.fix()


def stations(z0, z1, step, extra=()):
    n = max(2, int(math.ceil((z1 - z0) / (step / max(Q, .3)))))
    return np.unique(np.concatenate([np.linspace(z0, z1, n + 1), A(list(extra), float)]))


def loft(zs, lines, radii, seg, arc=2, ends=(.04, .04), cap_rows=6, cap=(True, True), bottom=None):
    """Carroceria: `lines` = [(x(z), y(z)), ...] desde el bajo izquierdo hasta el centro superior (x=0).
    Se refleja a la derecha y se cierra por delante y por detras con tapas redondeadas."""
    fx = [curve(a) for a, _ in lines]; fy = [curve(b) for _, b in lines]; K = len(lines); R = [curve(r) for r in radii]
    seg = [cnt(s, 0) if s else 0 for s in seg]; arc = [arc] * K if np.isscalar(arc) else arc; arc = [cnt(a) for a in arc]

    def section(z):
        x = np.stack([f(z) for f in fx], -1); y = np.stack([f(z) for f in fy], -1); r = np.stack([f(z) for f in R], -1)
        x = np.concatenate([x, -x[:, -2::-1]], 1); y = np.concatenate([y, y[:, -2::-1]], 1); r = np.concatenate([r, r[:, -2::-1]], 1)
        pts = np.stack([x, y, np.broadcast_to(z[:, None], x.shape)], -1)
        P, T, ids = fillet(pts, r, seg + seg[::-1], arc + arc[-2::-1])
        return P, T
    e = 1e-3
    P, Tv = section(zs); Tu = section(zs + e)[0] - section(zs - e)[0]
    N = nrm(np.cross(Tu, Tv)); up = np.where(np.abs(P[..., 0]) < .01, N[..., 1], N[..., 0] * np.sign(P[..., 0]))
    N *= np.where(np.sum(up) < 0, -1, 1)
    rows, nors, caps = [P], [N], []
    for side, r in ((0, ends[0]), (-1, ends[1])):
        if r <= 0: continue
        E = A([0, 0, -1. if side == 0 else 1.]); n2 = nrm(N[side] * [1, 1, 0]); na = cnt(3, 1)
        rr, nn = [], []
        for j in range(1, na + 1):
            a = j / na * PI / 2; rr.append(P[side] - n2 * r * (1 - math.cos(a)) + E * r * math.sin(a)); nn.append(nrm(N[side] * math.cos(a) + E * math.sin(a)))
        if side == 0: rows.insert(0, np.stack(rr[::-1])); nors.insert(0, np.stack(nn[::-1]))
        else: rows.append(np.stack(rr)); nors.append(np.stack(nn))
        if cap[side]: caps.append(face_cap(rr[-1], E, cnt(cap_rows, 2)))
    body = grid(np.concatenate(rows), np.concatenate(nors))
    return join([body] + caps)


def face_cap(ring, E, rows):
    """Tapa plana de una seccion abierta por abajo: contrae el contorno hacia su eje medial."""
    a, b = ring[-1], ring[0]; nb = max(3, int(abs(b[0] - a[0]) / .08 * max(Q, .4)))
    R = np.concatenate([ring, a + (b - a) * np.linspace(0, 1, nb + 2)[1:-1, None]])
    x0, x1, y0, y1 = R[:, 0].min(), R[:, 0].max(), R[:, 1].min(), R[:, 1].max(); h = (y1 - y0) / 2; cx = (x0 + x1) / 2
    M = np.stack([cx + np.clip(R[:, 0] - cx, -(x1 - x0) / 2 + h, (x1 - x0) / 2 - h) if (x1 - x0) / 2 > h else np.full(len(R), cx), np.full(len(R), (y0 + y1) / 2), R[:, 2]], -1)
    t = np.linspace(0, 1, rows + 1)[:, None, None]
    P = R[None] * (1 - t) + M[None] * t
    return grid(P, np.broadcast_to(E, P.shape).copy(), closed_v=True)


def warp(m, W, e=2e-4):
    """Deforma posiciones con W (R3->R3) y transforma las normales exactamente."""
    n = m.n; h = np.where(np.abs(n[:, :1]) < .7, A([[1., 0, 0]]), A([[0, 1., 0]])); t1 = nrm(np.cross(n, h)); t2 = np.cross(n, t1)
    d1 = W(m.p + e * t1) - W(m.p - e * t1); d2 = W(m.p + e * t2) - W(m.p - e * t2)
    o = m.copy(); o.p = W(m.p); o.n = nrm(np.cross(d1, d2))
    return o


# ------------------------------------------------------------------ distancias con signo (2D)
def sd_circle(q, c, r):
    return np.hypot(q[..., 0] - c[0], q[..., 1] - c[1]) - r


def sd_box(q, c, hx, hy, r=0.):
    d = np.abs(q - A(c)) - A([hx - r, hy - r])
    return np.hypot(np.maximum(d[..., 0], 0), np.maximum(d[..., 1], 0)) + np.minimum(d.max(-1), 0) - r


def sd_poly(q, pts, r=0.):
    """Distancia a poligono (negativa dentro). r > 0 redondea las esquinas sin cambiar el tamano."""
    v = A(pts, float)
    if r > 0: v = inset(v, r)
    d = np.full(q.shape[:-1], 1e9); s = np.ones(q.shape[:-1])
    for i in range(len(v)):
        a, b = v[i], v[i - 1]; e = b - a; w = q - a
        t = np.clip((w @ e) / (e @ e), 0, 1); d = np.minimum(d, ((w - t[..., None] * e)**2).sum(-1))
        c1 = q[..., 1] >= a[1]; c2 = q[..., 1] < b[1]; c3 = e[0] * w[..., 1] > e[1] * w[..., 0]
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d) - r


def inset(v, r):
    """Encoge un poligono r metros (offset de aristas)."""
    ar = .5 * np.sum(v[:, 0] * np.roll(v[:, 1], -1) - np.roll(v[:, 0], -1) * v[:, 1]); s = 1 if ar > 0 else -1; out = []
    for i in range(len(v)):
        d0 = nrm(v[i] - v[i - 1]); d1 = nrm(v[(i + 1) % len(v)] - v[i]); n0, n1 = s * A([-d0[1], d0[0]]), s * A([-d1[1], d1[0]])
        b = n0 + n1; out.append(v[i] + b * r / max(.25, 1 + n0 @ n1))
    return A(out)


def side(p):
    """Proyeccion lateral (z, y)."""
    return p[:, [2, 1]]


def top(p):
    return p[:, [0, 2]]


def front(p):
    return p[:, [0, 1]]


# ------------------------------------------------------------------ recortes
def clip(m, d, snap=.28):
    """Conserva d < 0. Ajusta vertices cercanos al borde para evitar astillas; el corte queda en tag."""
    m = m.copy(); d = d.astype(float).copy(); d0 = d.copy(); m.tag[:] = False
    if (d < 0).all(): return m
    e = np.sort(np.concatenate([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]), 1); e = np.unique(e, axis=0)
    a, b = e[:, 0], e[:, 1]; cr = (d[a] < 0) != (d[b] < 0); a, b = a[cr], b[cr]; t = d[a] / (d[a] - d[b])
    L = np.linalg.norm(m.p[a] - m.p[b], axis=1)
    cand = [(t[i] * L[i], a[i], b[i], t[i]) for i in np.nonzero(t < snap)[0]] + [((1 - t[i]) * L[i], b[i], a[i], 1 - t[i]) for i in np.nonzero(t > 1 - snap)[0]]
    cand.sort(key=lambda c: c[0]); on = np.zeros(len(d), bool); src = {k: getattr(m, k).copy() for k in ('p', 'n', 'c', 'm', 'uv')}
    for _, v, w, tt in cand:
        if on[v]: continue
        on[v] = True
        for k in src: getattr(m, k)[v] = src[k][v] * (1 - tt) + src[k][w] * tt
    d[on] = 0; s = np.where(on, 0, np.where(d < 0, -1, 1)); S = s[m.f]
    mean0 = d0[m.f].mean(1)
    keep = (S <= 0).all(1) & ((S < 0).any(1) | (mean0 < 0)); cut = (S < 0).any(1) & (S > 0).any(1)
    F = [m.f[keep]]; new, idx = [], {}; nv = len(m.p)

    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in idx: idx[k] = nv + len(new); tt = d[i] / (d[i] - d[j]); new.append((i, j, tt))
        return idx[k]
    ex = []
    for f in m.f[cut]:
        poly = []
        for q in range(3):
            i, j = f[q], f[(q + 1) % 3]
            if s[i] <= 0: poly.append(i)
            if s[i] * s[j] < 0: poly.append(mid(i, j))
        for q in range(1, len(poly) - 1): ex.append((poly[0], poly[q], poly[q + 1]))
    if ex: F.append(A(ex))
    out = Mesh(m.p, m.n, np.concatenate(F), m.c, m.m, m.uv, on)
    if new:
        i, j, tt = A([x[0] for x in new]), A([x[1] for x in new]), A([x[2] for x in new])[:, None]
        mix = lambda x: np.concatenate([x, x[i] * (1 - tt) + x[j] * tt])
        out = Mesh(mix(m.p), mix(m.n), out.f, mix(m.c), mix(m.m), mix(m.uv), np.concatenate([on, np.ones(len(new), bool)]))
    return compact(out).fix()


def refine(m, d, size=.02):
    """Subdivide (conforme y siguiendo la curvatura) los triangulos cercanos a d = 0 hasta aristas de ~size."""
    for _ in range(5):
        e = np.concatenate([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]); u, inv = np.unique(np.sort(e, 1), axis=0, return_inverse=True); inv = inv.reshape(3, -1).T
        a, b = u[:, 0], u[:, 1]; ln = np.linalg.norm(m.p[a] - m.p[b], axis=1); mark = (ln > size * 1.45 / max(Q, .3)) & (np.minimum(np.abs(d[a]), np.abs(d[b])) < ln * .75)
        if not mark.any(): break
        # la arista mas larga de cada triangulo afectado tambien se parte: evita agujas
        lm = inv[np.arange(len(m.f)), ln[inv].argmax(1)]
        for _ in range(8):
            need = mark[inv].any(1) & ~mark[lm]
            if not need.any(): break
            mark[lm[need]] = True
        i, j = a[mark], b[mark]; id_ = np.full(len(u), -1); id_[mark] = len(m.p) + np.arange(mark.sum())
        q = (m.p[i] + m.p[j]) / 2; qa = q - ((q - m.p[i]) * m.n[i]).sum(1)[:, None] * m.n[i]; qb = q - ((q - m.p[j]) * m.n[j]).sum(1)[:, None] * m.n[j]
        soft_ = ((m.n[i] * m.n[j]).sum(1) > .5)[:, None]; q = np.where(soft_, q * .25 + (qa + qb) * .375, q)
        F = []
        for f, l, en in zip(m.f.tolist(), lm.tolist(), inv.tolist()):
            k = [id_[x] for x in en]
            if max(k) < 0: F.append(f); continue
            r = en.index(l); A_, B_, C_ = f[r], f[(r + 1) % 3], f[(r + 2) % 3]; M_ = k[r]; bc, ca = k[(r + 1) % 3], k[(r + 2) % 3]
            F += [[A_, M_, C_]] if ca < 0 else [[A_, M_, ca], [ca, M_, C_]]
            F += [[M_, B_, C_]] if bc < 0 else [[M_, B_, bc], [M_, bc, C_]]
        mx = lambda x: np.concatenate([x, (x[i] + x[j]) / 2]); d = mx(d)
        m = Mesh(np.concatenate([m.p, q]), mx(m.n), F, mx(m.c), mx(m.m), mx(m.uv), np.concatenate([m.tag, np.zeros(len(i), bool)])).fix()
    return m


def loops(m, tagged=True, minlen=4):
    """Bucles de borde ordenados (interior a la izquierda vistos desde fuera). [(indices, cerrado)]"""
    e = np.concatenate([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]); S = set(map(tuple, e.tolist())); nx = {}
    for a, b in S:
        if (b, a) not in S and (not tagged or (m.tag[a] and m.tag[b])): nx.setdefault(a, []).append(b)
    starts = set(nx) - {b for v in nx.values() for b in v}; out = []
    while nx:
        a = starts.pop() if starts else next(iter(nx)); L = [a]
        while a in nx:
            b = nx[a].pop()
            if not nx[a]: del nx[a]
            if b == L[0]: break
            L.append(b); a = b
        else:
            if len(L) >= 2 and len(L) >= minlen: out.append((A(L), False))
            continue
        if len(L) >= minlen: out.append((A(L), True))
    return out


def frame(m, L, closed):
    """Tangente y direccion hacia fuera del borde, por vertice del bucle."""
    P, N = m.p[L], nrm(m.n[L])
    if closed: a, b = nrm(P - np.roll(P, 1, 0)), nrm(np.roll(P, -1, 0) - P)
    else:
        d = nrm(np.diff(P, axis=0)); a, b = np.concatenate([d[:1], d]), np.concatenate([d, d[-1:]])
    Ba, Bb = nrm(np.cross(a, N)), nrm(np.cross(b, N)); B = nrm(Ba + Bb); k = 1 / np.clip((B * Ba).sum(1), .6, 1)
    return P, N, nrm(a + b), B, k[:, None]


def flange(m, r=.004, depth=.022, wear=1., inward=None, arc=1, minlen=4):
    """Canto redondeado + pestana hacia dentro en todos los bordes recortados."""
    out = []; arc = cnt(arc)
    for L, cl in loops(m, True, minlen):
        P, N, T, B, k = frame(m, L, cl); D = -N if inward is None else np.broadcast_to(nrm(A(inward, float)), N.shape)
        rows, nn, w = [], [], []
        for j in range(arc + 1):
            a = j / arc * PI / 2; rows.append(P + B * k * r * math.sin(a) - N * r * (1 - math.cos(a))); nn.append(N * math.cos(a) + B * math.sin(a)); w.append(1.)
        rows.append(rows[-1] + D * depth); nn.append(B); w.append(0)
        g = grid(np.stack(rows), nrm(np.stack(nn)), closed_v=cl); n = len(L)
        g.c = np.concatenate([m.c[L] * k_ for k_ in [1.] * (len(rows) - 2) + [.30, .02]]);  g.m = np.concatenate([m.m[L]] * len(rows)); g.m[:, 2] = np.repeat(w, n) * wear
        out.append(g)
    m.m[m.tag, 2] = np.maximum(m.m[m.tag, 2], wear * .75)
    return join(out)


def cut(m, d, gap=.006, r=.004, depth=.022, wear=1.):
    """Separa m en (fuera, dentro) con hueco real. Ambas partes salen con canto y pestana."""
    o = clip(m, -d + gap); i = clip(m, d + gap); o.tag &= True
    return join([o, flange(o, r, depth, wear)]), join([i, flange(i, r, depth, wear)])


def recess_fn(m, fn, depth, size=.02, **k):
    """Como recess, con d = fn(posiciones) y refinado local previo."""
    m = refine(m, fn(m.p), size)
    return recess(m, fn(m.p), depth, **k)


def recess(m, d, depth, r=.008, mat='black', wear=1., back=True, back_off=None):
    """Hunde la zona d<0: canto + paredes + fondo de otro material. Devuelve (exterior con canto, fondo)."""
    o = clip(m, -d); f = flange(o, r, depth, wear)
    b = None
    if back: b = clip(m, d - r * .5); b.p = b.p - b.n * (back_off or depth * .97); b.mat(mat)
    return join([o, f]), b


def thin(P, closed, tol=.0012, maxd=.16):
    """Indices de los puntos que hacen falta para no desviarse mas de tol (los tramos rectos quedan largos)."""
    keep = [0]; i = 0; n = len(P)
    while i < n - 1:
        j = i + 1
        while j + 1 < n:
            a, b = P[i], P[j + 1]; ab = b - a; l = np.linalg.norm(ab)
            if l > maxd or l < 1e-6: break
            q = P[i + 1:j + 1] - a; t = np.clip(q @ ab / (l * l), 0, 1)[:, None]
            if np.linalg.norm(q - t * ab, axis=1).max() > tol: break
            j += 1
        keep.append(j); i = j
    if closed and len(keep) > 3 and np.linalg.norm(P[keep[-1]] - P[0]) < .01: keep.pop()
    return A(keep)


def loop_tube(m, r, seg=5, out=0., lift=0., mat='chrome', minlen=8, flat=1.):
    """Junquillo/goma a lo largo de los bordes recortados. flat<1 aplana el perfil sobre la superficie."""
    res = []
    for L, cl in loops(m, True, minlen):
        P, N, T, B, k = frame(m, L, cl); C0 = P + B * k * out + N * lift; ix = thin(C0, cl, .0018 / Q); C0, B, N = C0[ix], B[ix], N[ix]; s = cnt(seg, 4); a = np.arange(s) / s * 2 * PI
        ring = np.cos(a)[:, None, None] * B[None] * r + np.sin(a)[:, None, None] * N[None] * r * flat
        nn = np.cos(a)[:, None, None] * B[None] * flat + np.sin(a)[:, None, None] * N[None]
        res.append(grid(C0[None] + ring, nrm(nn), closed_u=True, closed_v=cl))
    return join(res).mat(mat) if res else None


# ------------------------------------------------------------------ primitivas con bisel
def rbox(sx, sy, sz, b=.006, mat='steel', taper=1.):
    """Caja biselada centrada (medidas totales). taper: escala en X/Y de la cara +Z."""
    h = A([sx, sy, sz]) / 2; b = min(b, h.min() * .9); P, N, F = [], [], []
    ix = {}
    for ax in range(3):
        for s in (-1, 1):
            for u in (-1, 1):
                for v in (-1, 1):
                    q = np.zeros(3); q[ax] = s * h[ax]; q[(ax + 1) % 3] = u * (h[(ax + 1) % 3] - b); q[(ax + 2) % 3] = v * (h[(ax + 2) % 3] - b)
                    n = np.zeros(3); n[ax] = s; c = [0, 0, 0]; c[ax] = s; c[(ax + 1) % 3] = u; c[(ax + 2) % 3] = v
                    ix[(ax, tuple(c))] = len(P); P.append(q); N.append(n)
    for ax in range(3):
        a1, a2 = (ax + 1) % 3, (ax + 2) % 3
        for s in (-1, 1):
            def c(u, v):
                q = [0, 0, 0]; q[ax] = s; q[a1] = u; q[a2] = v; return ix[(ax, tuple(q))]
            F += [(c(-1, -1), c(1, -1), c(1, 1)), (c(-1, -1), c(1, 1), c(-1, 1))]
            for t in (-1, 1):  # arista entre la cara ax y la a1
                def e(k, w):
                    q = [0, 0, 0]; q[ax] = s; q[a1] = t; q[a2] = w; return ix[(k, tuple(q))]
                F += [(e(ax, -1), e(ax, 1), e(a1, 1)), (e(ax, -1), e(a1, 1), e(a1, -1))]
    for s in np.ndindex(2, 2, 2):
        q = tuple(2 * x - 1 for x in s); F.append((ix[(0, q)], ix[(1, q)], ix[(2, q)]))
    m = Mesh(P, N, F).fix(); m.m[:, 2] = .55
    if taper != 1.:
        k = 1 + (taper - 1) * (m.p[:, 2] / sz + .5); m.p[:, :2] *= k[:, None]
    return m.mat(mat)


def lathe(prof, seg=24, axis='x', r=.003, arc=1, mat='steel', closed=False, phase=0., inv=False):
    """Revolucion de un perfil [(axial, radio)] alrededor de x/y/z. r = redondeo de esquinas (escalar o lista).
    Con el axial creciente la cara mira hacia fuera (inv la invierte)."""
    pr = A(prof, float); s = cnt(seg, 6)
    P, T, _ = fillet(pr, r, 0, arc, closed)
    a = np.arange(s + 1) / s * 2 * PI + phase; ca, sa = np.cos(a), np.sin(a)
    X = np.broadcast_to(P[None, :, 0], (s + 1, len(P))); Y = ca[:, None] * P[:, 1]; Z = sa[:, None] * P[:, 1]
    n2 = np.stack([-T[:, 1], T[:, 0]], -1)  # normal del perfil
    sg = -1. if inv else 1.
    NX = np.broadcast_to(n2[None, :, 0], X.shape); NY = ca[:, None] * n2[:, 1]; NZ = sa[:, None] * n2[:, 1]
    p, n = np.stack([X, Y, Z], -1), np.stack([NX, NY, NZ], -1) * sg
    if axis == 'y': p, n = p[..., [2, 0, 1]], n[..., [2, 0, 1]]
    if axis == 'z': p, n = p[..., [1, 2, 0]], n[..., [1, 2, 0]]
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); L /= max(L[-1], 1e-9)
    uv = np.stack(np.broadcast_arrays((np.arange(s + 1) / s)[:, None], L[None]), -1)
    return grid(p, n, closed_v=closed, uv=uv).mat(mat)


def disc(r, seg=24, axis='z', mat='steel', bulge=0.):
    return lathe([(bulge, 0), (0, r)], seg, axis, mat=mat) if bulge else lathe([(0, r), (0, 1e-5)], seg, axis, mat=mat)


def ball(rx, ry=None, rz=None, seg=14, mat='steel', lo=-1., hi=1.):
    """Elipsoide; lo/hi recortan en y (-1..1)."""
    ry = ry or rx; rz = rz or rx; a = np.linspace(math.asin(lo), math.asin(hi), cnt(seg * .6, 4) + 1)
    s = cnt(seg, 6); b = np.arange(s) / s * 2 * PI
    n = np.stack([np.cos(a)[:, None] * np.sin(b), np.broadcast_to(np.sin(a)[:, None], (len(a), s)), np.cos(a)[:, None] * np.cos(b)], -1)
    return grid(n * [rx, ry, rz], nrm(n / [rx, ry, rz]), closed_v=True).mat(mat)


def smooth_path(pts, r, arc=5):
    """Trayectoria con curvas de radio r (tubo doblado)."""
    P, _, _ = fillet(A(pts, float), r, 0, arc); keep = np.concatenate([[True], np.linalg.norm(np.diff(P, axis=0), axis=1) > 1e-4])
    return P[keep]


def tube(path, r, seg=10, mat='steel', caps=True, closed=False, squash=1., up=None, hollow=False):
    """Barrido de un circulo por la trayectoria. r escalar o por punto. hollow: boca hueca al final."""
    P = A(path, float); n = len(P); s = cnt(seg, 5); r = np.broadcast_to(A(r, float), n)
    T = nrm((np.roll(P, -1, 0) - np.roll(P, 1, 0))) if closed else nrm(np.gradient(P, axis=0))
    u = A(up if up is not None else ([0, 1., 0] if abs(T[0][1]) < .9 else [1., 0, 0]), float); U = []
    for t in T:
        u = nrm(u - t * (u @ t)); U.append(u)
    U = A(U); V = np.cross(T, U); a = np.arange(s) / s * 2 * PI
    d = np.cos(a)[:, None, None] * U[None] * squash + np.sin(a)[:, None, None] * V[None]
    nd = np.cos(a)[:, None, None] * U[None] / squash + np.sin(a)[:, None, None] * V[None]
    ms = [grid(P[None] + d * r[None, :, None], nrm(nd), closed_u=True, closed_v=closed)]
    if caps and not closed:
        for i, sg in ((0, -1), (-1, 1)):
            if hollow and i == -1:
                pp, q = P[-1], T[-1]; R0 = d[:, -1] * r[-1]; w = min(.004, r[-1] * .15)
                rows = np.stack([pp + R0, pp + R0 * (1 - w / r[-1]), pp + R0 * (1 - w / r[-1]) - q * r[-1] * 2.5])
                ms.append(grid(rows[:2], np.broadcast_to(q, rows[:2].shape).copy(), closed_v=True))
                g = grid(rows[1:], np.stack([-d[:, -1]] * 2), closed_v=True).mat('void'); b = Mesh(np.concatenate([rows[2], [pp - q * r[-1] * 2.5]]), np.tile(q, (s + 1, 1)), [(k, (k + 1) % s, s) for k in range(s)]).fix().mat('void')
                m0 = join(ms).mat(mat); return join([m0, g, b])
            c = P[i] + T[i] * sg * r[i] * .25; ring = P[i] + d[:, i] * r[i]
            ms.append(Mesh(np.concatenate([ring, [c]]), np.concatenate([nrm(d[:, i] * .5 + T[i] * sg), [T[i] * sg]]), [(k, (k + 1) % s, s) for k in range(s)]).fix())
    return join(ms).mat(mat)


def plate(poly, thick, b=.004, mat='steel', r=0., holes=(), arc=2):
    """Chapa: poligono 2D (x, y) extruido en z centrado, con cantos biselados y esquinas de radio r."""
    pts = A(poly, float); ar = .5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
    if ar < 0: pts = pts[::-1]
    O = fillet(pts, r, 0, cnt(arc), True)[0] if r > 0 else pts
    keep = np.linalg.norm(O - np.roll(O, 1, 0), axis=1) > 1e-5; O = O[keep]; b = min(b, thick * .45)
    I = inset(O, b); h = thick / 2; n = len(O)
    d = np.roll(O, -1, 0) - O; en = nrm(np.stack([d[:, 1], -d[:, 0]], -1))  # normal exterior de cada arista
    ms = []
    P, N, F = [], [], []
    for i in range(n):  # paredes con normal por arista (canto vivo) o suave si es arco
        j = (i + 1) % n; na = nrm(en[i - 1] + en[i]) if en[i - 1] @ en[i] > .8 else en[i]; nb = nrm(en[j] + en[i]) if en[j] @ en[i] > .8 else en[i]
        k = len(P)
        for z, sg in ((-h + b, -1), (h - b, 1)):
            P += [(*O[i], z), (*O[j], z)]; N += [(*na, .35 * sg), (*nb, .35 * sg)]
        for z in (-h, h):
            P += [(*I[i], z), (*I[j], z)]; N += [(0, 0, np.sign(z))] * 2
        F += [(k, k + 1, k + 3), (k, k + 3, k + 2), (k + 2, k + 3, k + 7), (k + 2, k + 7, k + 6), (k, k + 1, k + 5), (k, k + 5, k + 4)]
    w = Mesh(P, N, F).fix(); w.m[:, 2] = .7; ms.append(w)
    vs = [Vector(q) for q in I]; ed = [(i, (i + 1) % n) for i in range(n)]
    for H in holes:
        o = len(vs); vs += [Vector(q) for q in H]; ed += [(o + i, o + (i + 1) % len(H)) for i in range(len(H))]
    v, _, f, _, _, _ = delaunay_2d_cdt(vs, ed, [], 1, 1e-6)
    v = A([tuple(q) for q in v]); f = [t for t in f]
    if holes:
        f = [t for t in f if all(sd_poly(v[list(t)].mean(0)[None], A(H))[0] > 0 for H in holes)]
    for z in (-h, h): ms.append(Mesh(np.c_[v, np.full(len(v), z)], np.tile([0, 0, np.sign(z)], (len(v), 1)), f).fix())
    for H in holes:
        H = A(H, float); g = np.stack([np.c_[H, np.full(len(H), -h)], np.c_[H, np.full(len(H), h)]]); c = H.mean(0)
        ms.append(grid(g, np.stack([np.c_[c - H, np.zeros(len(H))]] * 2), closed_v=True))
    return join(ms).mat(mat)


def sweep(path, prof, r=.004, up=(0, 1, 0), mat='steel', arc=1, caps=True, closed=False, miter=True):
    """Barre un perfil 2D cerrado [(fuera, arriba)] por una trayectoria; fuera = tangente x arriba."""
    P = A(path, float); pr = A(prof, float)
    ar = .5 * np.sum(pr[:, 0] * np.roll(pr[:, 1], -1) - np.roll(pr[:, 0], -1) * pr[:, 1])
    if ar < 0: pr = pr[::-1]
    O, Tn, _ = fillet(pr, r, 0, cnt(arc), True); n2 = np.stack([Tn[:, 1], -Tn[:, 0]], -1)
    d = nrm(np.diff(P, axis=0)); ta = np.concatenate([d[-1:] if closed else d[:1], d]); tb = np.concatenate([d, d[:1] if closed else d[-1:]])
    if closed: d2 = nrm(np.roll(P, -1, 0) - P); ta, tb = np.roll(d2, 1, 0), d2
    T = nrm(ta + tb); U = A(up, float); out = nrm(np.cross(T, U)); U2 = np.cross(out, T); k = 1 / np.clip((T * ta).sum(1), .5, 1) if miter else np.ones(len(P))
    pos = P[:, None] + O[None, :, :1] * (out * k[:, None])[:, None] + O[None, :, 1:] * U2[:, None]
    nn = n2[None, :, :1] * out[:, None] + n2[None, :, 1:] * U2[:, None]
    ms = [grid(pos, nn, closed_u=closed, closed_v=True)]; ms[0].m[:, 2] = .5
    if caps and not closed:
        _, _, f, _, _, _ = delaunay_2d_cdt([Vector(q) for q in O], [(i, (i + 1) % len(O)) for i in range(len(O))], [], 1, 1e-7)
        for i, sg in ((0, -1), (-1, 1)): ms.append(Mesh(pos[i], np.tile(T[i] * sg, (len(O), 1)), [t for t in f if max(t) < len(O)]).fix())
    return join(ms).mat(mat)


def soft(sx, sy, sz, e=.45, seg=16, mat='leather'):
    """Supercuadrica (cojin): medidas totales, e pequeno = mas cuadrada."""
    a = np.linspace(-PI / 2, PI / 2, cnt(seg * .6, 4) + 1); s = cnt(seg, 8); b = np.arange(s) / s * 2 * PI; pw = lambda x, k: np.sign(x) * np.abs(x)**k
    ca, sa, cb, sb = np.cos(a)[:, None], np.sin(a)[:, None], np.cos(b)[None], np.sin(b)[None]; one = np.ones_like(sb)
    P = np.stack([pw(ca, e) * pw(sb, e) * sx / 2, pw(sa, e) * one * sy / 2, pw(ca, e) * pw(cb, e) * sz / 2], -1)
    k = 2 - e; N = np.stack([pw(ca, k) * pw(sb, k) / sx, pw(sa, k) * one / sy, pw(ca, k) * pw(cb, k) / sz], -1)
    return grid(P, nrm(N + 1e-9), closed_v=True).mat(mat)


def groove(m, d, gap=.005, r=.004, depth=.02, wear=.8):
    """Linea de panel sin separar piezas."""
    a, b = cut(m, d, gap, r, depth, wear)
    return join([a, b])


def spike(L, r, seg=8, mat='steel', base=True):
    """Pincho a lo largo de +Z con la base en el origen."""
    prof = [(-.002, r * 1.45), (L * .07, r * 1.45), (L * .10, r), (L, r * .06), (L * 1.01, 0)] if base else [(0, r), (L, r * .05), (L * 1.01, 0)]
    m = lathe(prof, seg, 'z', r=.002, mat=mat); m.m[:, 2] = np.where(m.p[:, 2] > L * .7, 1, .4)
    return m


def bolt(r=.008, h=.006, mat='steel', sides=6):
    m = lathe([(0, r), (h, r), (h, 0)], sides / Q, 'z', r=[0, r * .18, 0], mat=mat); m.m[:, 2] = .5
    return m


def rivet(r=.007, mat='steel'):
    m = lathe([(0, r), (r * .55, r * .62), (r * .56, 0)], 5 / Q, 'z', r=0, mat=mat); m.m[:, 2] = .5
    return m


def torus(R, r, seg=24, sides=8, axis='z', mat='steel'):
    a = np.arange(cnt(seg, 8)) / cnt(seg, 8) * 2 * PI
    p = np.stack([np.cos(a) * R, np.sin(a) * R, 0 * a], -1)
    if axis == 'x': p = p[:, [2, 0, 1]]
    if axis == 'y': p = p[:, [1, 2, 0]]
    return tube(p, r, sides, mat, closed=True)


def spring(R, r, h, turns=6, mat='steel', seg=6):
    n = cnt(turns * 10, 12); a = np.linspace(0, turns * 2 * PI, n)
    return tube(np.stack([np.cos(a) * R, np.linspace(0, h, n), np.sin(a) * R], -1), r, seg, mat)


def along(path, step, fn, normal=None):
    """Repite fn() cada `step` metros por la trayectoria; el eje Z local mira a `normal` (fija o por punto)."""
    P = A(path, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = max(1, int(L[-1] / step)); base = fn(); out = []
    for s in (np.arange(n) + .5) * L[-1] / n:
        q = A([np.interp(s, L, P[:, k]) for k in range(3)]); nn = A([np.interp(s, L, normal[:, k]) for k in range(3)]) if np.ndim(normal) == 2 else normal
        out.append(base.M(basis(nn), q))
    return join(out)


def weld_bead(path, r=.007, mat='steel'):
    """Cordon de soldadura: tubo irregular."""
    P = A(path, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = max(4, int(L[-1] / .026 * Q))
    s = np.linspace(0, L[-1], n); q = np.stack([np.interp(s, L, P[:, k]) for k in range(3)], -1)
    m = tube(q, r * (.8 + .35 * (np.arange(n) % 2)), 5, mat); m.m[:, 0] = .5; m.c *= .7
    return m


# ------------------------------------------------------------------ cabina
def greenhouse(base, roof, radii, seg, arc=4, crown=.05, y_base=None, roof_r=.07, belly=.0, rows=7, roof_rows=6, top_z=None):
    """Cabina por anillos: contorno cerrado de la base y del techo (listas (x, y, z), mismas esquinas)
    -> cristales/pilares -> techo abombado. Devuelve malla."""
    B, tB, _ = fillet(A(base, float), radii, [cnt(s, 0) for s in seg], cnt(arc, 1), True); R, tR, _ = fillet(A(roof, float), radii, [cnt(s, 0) for s in seg], cnt(arc, 1), True)
    hw, hl = np.abs(R[:, 0]).max(), (R[:, 2].max() - R[:, 2].min()) / 2; zc = (R[:, 2].max() + R[:, 2].min()) / 2

    def prof(b, t):
        med = t.copy(); lim = max(hl - hw * .8, 0.); med[:, 0] = 0; med[:, 2] = zc + np.clip(t[:, 2] - zc, -lim, lim); med[:, 1] = t[:, 1] + crown
        q = t + (med - t) * .5; q[:, 1] = t[:, 1] + crown
        o = b + (t - b) * .5; h = nrm((b - [0, 0, zc]) * [1, 0, .6]); o = o + h * belly
        return fillet(np.stack([b, o, t, q, med], 1), [0, 9, roof_r, 9, 0], [cnt(rows // 2, 1), cnt(rows // 2, 1), cnt(roof_rows // 2, 1), cnt(roof_rows // 2, 0)], [1, 2, cnt(4), 2, 1])[:2]
    e = 1e-3; P, Tv = prof(B, R); Tu = prof(B + tB * e, R + tR * e)[0] - prof(B - tB * e, R - tR * e)[0]
    # en el centro del techo el tangente u degenera
    N = np.cross(Tu, Tv); bad = np.linalg.norm(Tu, axis=-1) < 2e-5; N = nrm(N)
    if N[:, P.shape[1] // 2, 1].mean() < 0: N = -N
    N[bad] = [0, 1, 0]; roofm = P[..., 1] > R[:, 1].mean() + crown * .35; N[roofm & (N[..., 1] < 0)] *= -1
    w = (1 - sstep(.10, .60, np.linalg.norm((P - P[:, -1:]) * [1, 0, 1], axis=-1) / np.linalg.norm((R - P[:, -1]) * [1, 0, 1], axis=-1)[:, None]))[..., None]; N = nrm(N * (1 - w) + A([0, 1., 0]) * w)  # sin pellizco en el centro
    c = P - [0, P[..., 1].mean(), zc]; flipm = ((N * c).sum(-1) < 0) & ~roofm; N[flipm] *= -1
    return grid(P, N, closed_u=True)


def cabin(car, base, roof, radii, seg, windows, tint='chrome', trim_r=.0085, seat_on=None, liner=True, seal=.010, gap_r=.006, **kw):
    """Cabina completa: pilares y techo (paint), junquillos, forro interior, cristales y goma de union.
    windows(p, n) -> {nombre: distancia}; los nombres en 'L' se reparten en L/R por el signo de x."""
    g = greenhouse(base, roof, radii, seg, **kw).mat('paint'); D = lambda m: np.minimum.reduce(list(windows(m.p, m.n).values()))
    g0 = g; g = refine(g, D(g), .1); pil = clip(g, -D(g)); car.add('body', 'paint', pil, flange(pil, gap_r, .02, .5))
    if trim_r: car.add('body', 'trim', loop_tube(pil, trim_r, 5, .001, .003, tint))
    if liner:
        q = Q; set_quality(q * .5); c = greenhouse(base, roof, radii, seg, **kw); set_quality(q); car.add('body', 'trim', clip(c, -D(c) + .004).flip(.022).mat('cloth'))
    for nm in windows(g.p, g.n):
        w = lambda m: windows(m.p, m.n)[nm]; k = clip(g0, w(g0) - .004).off(-.007)
        if nm.endswith('L'): car.add('glass_' + nm, 'glass', k.where(k.p[:, 0] > 0)); car.add('glass_' + nm[:-1] + 'R', 'glass', k.where(k.p[:, 0] < 0))
        else: car.add('glass_' + nm, 'glass', k)
    if seat_on is not None:
        bv = BVHTree.FromPolygons(seat_on.p.tolist(), seat_on.f.tolist()); pts = []  # interseccion real cabina-carroceria, generatriz a generatriz
        for a, r in zip(*(fillet(A(q, float), radii, cnt(6), cnt(3), True)[0] for q in (base, roof))):
            prev = a
            for t in np.linspace(.45, -.12, 58):
                q = a + (r - a) * t; h, _ = ray(bv, (q[0], q[1] + .6, q[2]), (0, -1, 0))
                if h is not None and q[1] <= h[1]: prev = q; break
            pts.append(prev)
        pts = A(pts); pts = pts[thin(pts, True, .002, .3)]
        car.add('body', 'trim', tube(pts, seal, 5, 'rubber', closed=True))
    return g


def armor(m, fn, thick=.007, mat='steel', riv=.09, rr=.008, size=.09, gap=.0):
    """Chapa soldada/remachada que sigue la superficie de m en la zona fn < 0."""
    m = refine(m, fn(m.p), size); k = clip(m, fn(m.p)); k = k.off(thick); k.mat(mat); o = [k, flange(k, .003, thick * 1.6, 1., arc=1)]
    if riv and Q > .7:
        q = clip(m, fn(m.p) + .022).off(thick)
        for L, cl in loops(q, True, 6):
            P, N = q.p[L], nrm(q.n[L])
            if cl: P, N = np.concatenate([P, P[:1]]), np.concatenate([N, N[:1]])
            o.append(along(P, riv, lambda: rivet(rr, mat), N))
    return join(o)


def cut_fn(m, fn, gap=.006, r=.004, depth=.022, size=.095, wear=1.):
    """cut() con refinado local alrededor de la linea."""
    m = refine(m, fn(m.p), size)
    return cut(m, fn(m.p), gap, r, depth, wear)


def arch(m, z, y, r, lip=.014, depth=.05, xmin=.5, drop=.3, size=.08):
    """Paso de rueda circular abierto por abajo, en ambos lados."""
    fn = lambda p: np.maximum(np.minimum(sd_circle(side(p), (z, y), r), sd_box(side(p), (z, y - drop), r, drop)), xmin - np.abs(p[:, 0]))
    m = refine(m, fn(m.p), size); o = clip(m, -fn(m.p))
    return join([o, flange(o, lip, depth, .9, arc=3)])


def lug(sx, sy, sz, k=.72, mat='rubber'):
    """Taco de neumatico: caja abierta por abajo con la cara superior mas pequena (10 triangulos)."""
    x, y, z = sx / 2, sy / 2, sz / 2; B = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z)]; T = [(a * (1 - (1 - k) * min(1, sz / sx)), b * k, z) for a, b, _ in B]; P, N, F = [], [], []
    for i in range(4):
        j = (i + 1) % 4; q = A([B[i], B[j], T[j], T[i]]); n = nrm(np.cross(q[1] - q[0], q[3] - q[0])); o = len(P); P += list(q); N += [n] * 4; F += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    o = len(P); P += T; N += [(0, 0, 1)] * 4; F += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    return Mesh(P, N, F).fix().mat(mat)


# ------------------------------------------------------------------ rueda
def tire(R, W, rim, seg=44, bulge=.012, tread_v=(.30, .70), uv_rep=1.):
    """Neumatico: eje X, cara exterior en +X. uv.x = vuelta, uv.y = 0 talon ext. -> .5 centro banda -> 1 talon int."""
    w = W / 2; s = .82
    pr = [(w * s, rim), (w + bulge * .3, rim + (R - rim) * .28), (w + bulge, rim + (R - rim) * .62), (w * .93, R - .010), (w * .72, R - .002), (0, R), (-w * .72, R - .002), (-w * .93, R - .010), (-w - bulge, rim + (R - rim) * .62), (-w - bulge * .3, rim + (R - rim) * .28), (-w * s, rim)]
    m = lathe(pr, seg, 'x', r=[0, .03, .03, .018, .2, .5, .2, .018, .03, .03, 0], arc=1, mat='rubber', inv=True)
    # uv.y por zonas: flanco exterior 0-.3, banda .3-.7, flanco interior .7-1
    x, rr = m.p[:, 0], np.hypot(m.p[:, 1], m.p[:, 2]); e = w * .93
    sw = np.clip((rr - rim) / (R - rim), 0, 1) * tread_v[0]
    band = tread_v[0] + (e - x) / (2 * e) * (tread_v[1] - tread_v[0]); isb = rr > R - .0125
    m.uv[:, 1] = np.where(isb, band, np.where(x > 0, sw, 1 - sw)); m.uv[:, 0] *= uv_rep
    return m


def wheel(R, W, rim, style='five', col='alu', lip='chrome', dish=.055, seg=40, knobs=None, cap=None):
    """Rueda completa (mitad izquierda: cara exterior +X). Devuelve {'tire':[...], 'trim':[...]}"""
    w = W / 2; T = []; x0 = w * .82; f = x0 - dish  # f: plano de los radios
    T.append(lathe([(x0 - .004, rim + .002), (x0 + .008, rim + .004), (x0 + .009, rim - .012), (x0 - .004, rim - .018), (f, rim - .03), (f - .05, rim - .045), (-w * .75, rim - .035), (-w * .82, rim + .004)], 36, 'x', r=.005, arc=1, mat=lip))
    T[-1].m[:, 2] = np.where(T[-1].p[:, 0] > x0 - .003, .7, 0)
    br = rim * .80
    T.append(lathe([(f - .097, .05), (f - .097, br), (f - .075, br), (f - .075, .05)], 22, 'x', r=.002, mat='steel'))  # disco de freno
    T.append(lathe([(f - .10, br * .98), (-w * .7, rim - .06)], 20, 'x', mat='void')); T.append(lathe([(f - .1, br), (f - .098, 0)], 20, 'x', mat='darksteel'))
    T.append(lathe([(f - .073, br * .55), (f - .04, br * .52), (f - .04, .04)], 16, 'x', mat='darksteel'))
    ro = rim - .028

    def spokes(n, fn, ph=0.):
        b = fn()
        for i in range(n): T.append(b.T(rot=(i / n * 2 * PI + ph, 0, 0)))
    def bar(w0, w1, th, r0, r1, dx0=0., dx1=0., b=.005, mat=col):
        """Radio trapezoidal de r0 a r1 en +Y."""
        m = rbox(th, w0, r1 - r0, b, mat, 1.)
        t = m.p[:, 2] / (r1 - r0) + .5; m.p[:, 1] *= 1 + (w1 / w0 - 1) * t; m.p[:, 0] += dx0 + (dx1 - dx0) * t; m.p[:, 2] += (r0 + r1) / 2
        q = m.copy(); q.p = m.p[:, [0, 2, 1]] * [1, 1, -1]; q.n = m.n[:, [0, 2, 1]] * [1, 1, -1]
        return q.fix()
    hub = .072
    if style == 'five':  # cinco radios gruesos tipo torq
        spokes(5, lambda: join([bar(.062, .10, .030, hub * .6, ro * .97, .010, -.004, .009), bar(.018, .03, .012, hub, ro * .9, .028, .013, .004, 'gunmetal')]))
        T.append(lathe([(f - .03, hub), (f + .018, hub * .98), (f + .022, hub * .55), (f + .022, 0)], 20, 'x', r=.006, arc=2, mat=col))
        for i in range(5): T.append(bolt(.011, .018, 'chrome').M(basis([1, 0, 0]), [f + .016, *(A([math.cos(i * 2 * PI / 5 + PI / 5), math.sin(i * 2 * PI / 5 + PI / 5)]) * hub * .72)]))
    elif style == 'mesh':  # calada de los 80
        for s in (-1, 1): spokes(14, lambda: bar(.016, .02, .016, hub * .8, ro, .012, -.004, .003).T(rot=(s * .13, 0, 0)))
        T.append(lathe([(f - .02, hub), (f + .022, hub * .92), (f + .026, .03), (f + .04, .02), (f + .04, 0)], 16, 'x', r=.006, mat=col))
        for i in range(24): T.append(rivet(.006, 'chrome').M(basis([1, 0, 0]), [x0 - .006, *(A([math.cos(i * PI / 12), math.sin(i * PI / 12)]) * (rim - .022))]))
    elif style == 'steelie':  # llanta de acero con ventanas ovaladas
        ho = []
        for i in range(8):
            a = i * PI / 4; c = A([math.cos(a), math.sin(a)]) * ro * .72; t = np.arange(10) / 10 * 2 * PI; u = A([math.cos(a), math.sin(a)]); v = A([-u[1], u[0]])
            ho.append([tuple(c + u * math.cos(x) * ro * .10 + v * math.sin(x) * ro * .17) for x in t])
        t = np.arange(cnt(40, 16)) / cnt(40, 16) * 2 * PI
        d = plate(np.stack([np.cos(t) * ro, np.sin(t) * ro], -1), .012, .003, col, holes=ho if Q > .5 else ()).M(basis([1, 0, 0]), [f, 0, 0]); rr = np.hypot(d.p[:, 1], d.p[:, 2]); d.p[:, 0] += .03 * np.cos(np.clip(rr / ro, 0, 1) * PI) + .012; T.append(d)
        T.append(lathe([(f + .02, .085), (f + .055, .078), (f + .068, .05), (f + .07, 0)], 20, 'x', r=.012, arc=3, mat='chrome' if cap is None else cap))
        for i in range(6): T.append(bolt(.012, .02, 'steel').M(basis([1, 0, 0]), [f + .03, *(A([math.cos(i * PI / 3), math.sin(i * PI / 3)]) * .115)]))
    elif style == 'wire':  # radios de alambre
        for s in (-1, 1): spokes(18, lambda: tube([(f + .035, .03, s * .02), (f - .012, ro, s * .0)], .0035, 4, 'chrome', caps=False), .05 * s)
        T.append(lathe([(f - .03, .05), (f + .05, .04), (f + .07, .02), (f + .075, 0)], 14, 'x', r=.008, arc=2, mat='chrome'))
    elif style == 'slot':  # disco macizo con ranuras
        T.append(lathe([(f - .004, ro), (f + .02, ro * .62), (f + .012, ro * .3), (f + .03, .05), (f + .034, 0)], 28, 'x', r=.02, arc=3, mat=col))
        spokes(8, lambda: rbox(.012, .034, ro * .30, .004, 'void').T((f + .0145, 0, ro * .72), (0, .07, 0)))
        T.append(lathe([(f + .02, .055), (f + .05, .05), (f + .055, 0)], 16, 'x', r=.008, arc=2, mat='chrome'))
    tr = [tire(R, W, rim, seg)] if knobs is None else [tire(R - .022, W, rim, seg)]
    if knobs == 'paddle':  # tacos altos de duna
        n = 22; b = join([lug(W * .52, .034, .036).T((W * .24, 0, 0), (0, .28, .0)), lug(W * .52, .034, .036).T((-W * .24, 0, 0), (0, -.28, 0))])
        if Q > .5:
            for i in range(n):
                a = i / n * 2 * PI; u = A([0, math.cos(a), math.sin(a)])
                bb = b.M(np.stack([[1, 0, 0], np.cross(u, [1, 0, 0]), u], 1), u * (R - .014)); bb.uv[:] = [.01, .5]; tr.append(bb)
    elif knobs == 'mud':
        n = 26
        if Q > .5:
            for i in range(n):
                a = i / n * 2 * PI; u = A([0, math.cos(a), math.sin(a)]); B3 = np.stack([[1, 0, 0], np.cross(u, [1, 0, 0]), u], 1); s = 1 if i % 2 else -1
                b = join([lug(W * .32, .062, .032).T((s * W * .13, 0, 0), (0, 0, s * .35)), lug(W * .22, .048, .036).T((W * .42, 0, -.006), (0, .5, 0)), lug(W * .22, .048, .036).T((-W * .42, 0, -.006), (0, -.5, 0))]).M(B3, u * (R - .013)); b.uv[:] = [.01, .5]; tr.append(b)
    return {'tire': tr, 'trim': T}


# ------------------------------------------------------------------ coche
ATLAS = 2048
ATLAS_LEN = 5.9  # metros que cubre el ancho del atlas de pintura (igual en carModel.js)


def atlas_uv(p, n):
    """Region del atlas por orientacion: 0 lateral izq., 1 lateral dcho., 2 planta, 3 frente, 4 trasera."""
    a = np.abs(n); r = np.where(n[:, 1] > np.maximum(a[:, 0], a[:, 2]) * .95, 2, np.where(a[:, 0] >= a[:, 2] * .8, np.where(n[:, 0] > 0, 0, 1), np.where(n[:, 2] > 0, 3, 4)))
    return r


ATLAS_H = 1.45  # altura (m) que cubren los laterales; la fija run() segun la ficha: max(1.45, alto + .12)


def atlas_map(p, reg):
    x, y, z = p.T; S = ATLAS_LEN; t = np.clip(y / ATLAS_H, .003, .997)
    u = np.select([reg == 0, reg == 1, reg == 2, reg == 3, reg == 4], [S / 2 - z, S / 2 + z, S / 2 - z, 1.15 + x, 3.45 - x])
    v = np.select([reg == 0, reg == 1, reg == 2, reg >= 3], [1.45 - t * 1.45, 2.95 - t * 1.45, 4.05 - x, 5.88 - t * .72])
    return np.stack([u / S, v / S], -1)


class Car:
    def __init__(s, d):
        s.d = d; s.nodes = {}; s.empties = {}; s.hi = True

    def node(s, name, origin=(0, 0, 0), parent=None):
        s.nodes.setdefault(name, dict(o=A(origin, float), parent=parent, prims={}))
        return name

    def add(s, node, mat, *ms):
        if node not in s.nodes: s.node(node)
        if os.environ.get('CARDBG') and s.hi:
            fr = sys._getframe(1); n = sum(len(m.f) for m in ms if m is not None)
            if n > 500: print('   +', node, mat, n, os.path.basename(fr.f_code.co_filename), fr.f_lineno)
        s.nodes[node]['prims'].setdefault(mat, []).extend([m for m in ms if m is not None and len(m.f)])

    def empty(s, name, pos, z=(0, 0, 1)):
        s.empties[name] = (A(pos, float), basis(z))

    def bvh(s, node='body', mat='paint'):
        m = join(s.nodes[node]['prims'][mat]); return BVHTree.FromPolygons(m.p.tolist(), m.f.tolist()), m


def ray(bvh, o, d):
    h = bvh.ray_cast(Vector(o), Vector(d).normalized())
    return (None, None) if h[0] is None else (A(h[0]), A(h[1]))


def quat(R):
    t = np.trace(R)
    if t > 0:
        s = math.sqrt(t + 1) * 2; q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(0, R[i, i] - R[j, j] - R[k, k] + 1)) * 2; q = [0] * 4
        q[i] = s / 4; q[3] = (R[k, j] - R[j, k]) / s; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s
    return [float(x) for x in q]


def bake_ao(P, N, bvh, rays=48, dist=.9, ground=True):
    """AO por vertice con rayos coseno; el suelo cuenta como oclusor suave."""
    g = (np.arange(rays) + .5) / rays; ph = np.arange(rays) * PI * (3 - math.sqrt(5)); r = np.sqrt(g)
    H = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - g)], -1)
    ao = np.ones(len(P)); cast = bvh.ray_cast
    h = np.where(np.abs(N[:, :1]) < .7, A([[1., 0, 0]]), A([[0, 1., 0]])); t = nrm(np.cross(N, h)); b = np.cross(N, t)
    for i in range(len(P)):
        a = rng.random() * 2 * PI; ca, sa = math.cos(a), math.sin(a); tt, bb = t[i] * ca + b[i] * sa, b[i] * ca - t[i] * sa
        D = H[:, :1] * tt + H[:, 1:2] * bb + H[:, 2:] * N[i]; o = Vector(P[i] + N[i] * .004); s = 0.
        for d in D.tolist():
            hit = cast(o, d, dist)[3]
            if hit is None:
                if ground and d[1] < -.05: s += .45 * min(1, max(0, (P[i, 1] / -d[1]) / 1.6)) + .25
                else: s += 1
            else: s += (hit / dist)**1.5 * .8
        ao[i] = s / rays
    return ao


def finalize(prims):
    """Une las mallas de cada material; en 'paint' asigna UV de atlas duplicando vertices en las costuras."""
    out = {}
    for mat, ms in prims.items():
        m = join(ms)
        if not len(m.f): continue
        m = compact(m.fix())
        if mat == 'paint':
            fn = nrm(m.n[m.f].sum(1)); reg = atlas_uv(None, fn); key = m.f * 5 + reg[:, None]
            u, inv = np.unique(key, return_inverse=True); vi, rg = u // 5, u % 5
            m = Mesh(m.p[vi], m.n[vi], inv.reshape(-1, 3), m.c[vi], m.m[vi], None, m.tag[vi]); m.uv = atlas_map(m.p, rg); m.m[:, 3] = np.clip(m.p[:, 1] / 2.5, 0, 1)  # altura en reposo para suciedad y oxido
        out[mat] = m
    return out


def decimate(m, target):
    """Reduce con el modificador Decimate y recupera los atributos del vertice original mas cercano."""
    import bpy
    if len(m.f) <= target: return m
    me = bpy.data.meshes.new('t'); key = np.round(m.p / 5e-4).astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[m.f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; me.from_pydata(m.p[fi].tolist(), [], f.tolist()); me.validate(); ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob)
    mo = ob.modifiers.new('d', 'DECIMATE'); mo.ratio = target / len(me.polygons); mo.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', p); t = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', t)
    p = p.reshape(-1, 3); t = t.reshape(-1, 3); fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); n = np.zeros_like(p)
    for k in range(3): np.add.at(n, t[:, k], fn)
    kd = KDTree(len(m.p))
    for i, q in enumerate(m.p.tolist()): kd.insert(q, i)
    kd.balance(); n = nrm(n); w = []
    for q, nq in zip(p.tolist(), n):  # entre los cercanos, el de normal mas parecida
        c = kd.find_n(q, 4); w.append(min(c, key=lambda h: h[2] * 20 - nq @ m.n[h[1]])[1])
    bpy.data.objects.remove(ob); o = Mesh(p, n, t, m.c[w], m.m[w], m.uv[w]); o.ao = m.ao[w] if hasattr(m, 'ao') else None
    return o


LOD_TRIS = dict(paint=3600, trim=3600, tire=1100, glass=260, light=160)


def export(path, near, lod=None, ao_rays=48):
    """Escribe el GLB: nodos por pieza (una primitiva por material), vacios y el nodo 'lod' fundido."""
    J = dict(asset=dict(version='2.0', generator='marea-roja carlib'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='car', children=[])], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
    blob = bytearray(); mats = {}

    def acc(arr, typ, comp, norm=False, target=34962, mm=False):
        while len(blob) % 4: blob.append(0)
        b = arr.tobytes(); J['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b), target=target)); blob.extend(b)
        a = dict(bufferView=len(J['bufferViews']) - 1, componentType=comp, count=len(arr), type=typ)
        if norm: a['normalized'] = True
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        J['accessors'].append(a); return len(J['accessors']) - 1

    def mesh(name, prims, o):
        pr = []
        for mat, m in prims.items():
            if mat not in mats: mats[mat] = len(J['materials']); J['materials'].append(dict(name=mat, pbrMetallicRoughness=dict(baseColorFactor=[.8, .8, .8, 1])))
            col = np.concatenate([np.sqrt(np.clip(m.c, 0, 1)), m.ao[:, None]], 1); u8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype(np.uint8)
            at = dict(POSITION=acc((m.p - o).astype('<f4'), 'VEC3', 5126, mm=True), NORMAL=acc(m.n.astype('<f4'), 'VEC3', 5126), TEXCOORD_0=acc(m.uv.astype('<f4'), 'VEC2', 5126),
                      COLOR_0=acc(u8(col), 'VEC4', 5121, True), _PBR=acc(u8(m.m), 'VEC4', 5121, True))
            big = len(m.p) > 65535
            pr.append(dict(attributes=at, indices=acc(m.f.ravel().astype('<u4' if big else '<u2'), 'SCALAR', 5125 if big else 5123, target=34963), material=mats[mat]))
        J['meshes'].append(dict(name=name, primitives=pr)); return len(J['meshes']) - 1

    # AO del coche montado (sin cristales); las ruedas giran: se oclusionan solo a si mismas
    fin = {k: finalize(v['prims']) for k, v in near.nodes.items()}
    occ = join([m for k, v in fin.items() if not k.startswith('wheel') for q, m in v.items() if q != 'glass'])
    bv = BVHTree.FromPolygons(occ.p.tolist(), occ.f.tolist()); bw = {}
    P, C4 = [], []
    for k, v in fin.items():
        if k.startswith('wheel'):
            w = join(list(v.values())); b, gr = BVHTree.FromPolygons(w.p.tolist(), w.f.tolist()), False
        else: b, gr = bv, True
        for q, m in v.items(): m.ao = np.ones(len(m.p)) if q == 'glass' else bake_ao(m.p, m.n, b, ao_rays, .9 if gr else .3, gr)
    if lod is not None:
        L = {}
        for v in lod.nodes.values():
            for q, ms in v['prims'].items(): L.setdefault(q, []).extend(ms)
        L = finalize({q: [decimate(join(ms), LOD_TRIS.get(q, 500))] for q, ms in L.items()}); allp = np.concatenate([m.p + m.n * .02 for v in fin.values() for m in v.values()]); alla = np.concatenate([m.ao for v in fin.values() for m in v.values()])
        kd = KDTree(len(allp))
        for i, q in enumerate(allp.tolist()): kd.insert(q, i)
        kd.balance()
        for m in L.values(): m.ao = A([np.mean([alla[i] for _, i, _ in kd.find_n(q, 3)]) for q in (m.p + m.n * .02).tolist()])
        fin['lod'] = L; near.nodes['lod'] = dict(o=np.zeros(3), parent=None, prims={})
    ids = {}; tri = {}
    for k, v in fin.items():
        nd = near.nodes[k]; d = dict(name=k)
        par = nd['parent']; o = nd['o']; rel = o - (near.nodes[par]['o'] if par else 0)
        if np.any(rel): d['translation'] = [float(x) for x in rel]
        if v: d['mesh'] = mesh(k, v, o)
        J['nodes'].append(d); ids[k] = len(J['nodes']) - 1; tri[k] = sum(len(m.f) for m in v.values())
        (J['nodes'][ids[par]].setdefault('children', []) if par else J['nodes'][0]['children']).append(ids[k])
    for k, (p, R) in near.empties.items():
        J['nodes'].append(dict(name=k, translation=[float(x) for x in p], rotation=quat(R))); J['nodes'][0]['children'].append(len(J['nodes']) - 1)
    while len(blob) % 4: blob.append(0)
    J['buffers'] = [dict(byteLength=len(blob))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True); tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob))); f.write(struct.pack('<II', len(js), 0x4E4F534A) + js); f.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    os.replace(tmp, path)
    T = sum(v for k, v in tri.items() if k != 'lod'); b = np.concatenate([m.p for k, v in fin.items() if k != 'lod' for m in v.values()])
    print(f'[car] {os.path.basename(path)} {os.path.getsize(path) / 1e6:.2f} MB  tris={T} lod={tri.get("lod", 0)}  caja {b.min(0).round(2)} {b.max(0).round(2)}'); print('      ', tri); [print('      ', k, {q: len(m.f) for q, m in fin[k].items()}) for k in ('body', 'wheel_FL', 'interior') if k in fin]


ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def car_def(cid):
    """Lee la ficha de carDefs.js (solo numeros) para no duplicar medidas."""
    import re
    src = open(os.path.join(ROOT, 'src/vehicle/carDefs.js'), encoding='utf8').read(); blk = src[src.index(f"id: '{cid}'"):]; blk = blk[:blk.index('design:')]
    return type('Def', (), {k: float(v) for k, v in re.findall(r'(\w+): (-?[\d.]+)[,\s]', blk)})


def run(cid, build, rays=48, q=1.):
    """Construye el coche en alta y en LOD y lo exporta. args: --fast = AO con pocos rayos."""
    global ATLAS_H
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; d = car_def(cid); ATLAS_H = max(1.45, d.height + .12)
    set_quality(q); hi = Car(d); build(hi); set_quality(.5); lo = Car(d); lo.hi = False; build(lo); set_quality(1.)
    export(os.path.join(ROOT, f'public/models/car_{cid}.glb'), hi, lo, 12 if '--fast' in args else rays)
