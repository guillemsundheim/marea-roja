"""Escultor SDF en numpy: primitivas, evaluacion por bloques, surface nets y horneado analitico.
Ejes del modelo = ejes del juego: +Y arriba, +Z delante, +X izquierda del personaje. Metros."""
import numpy as np, os
from concurrent.futures import ThreadPoolExecutor

F = np.float32
POOL = ThreadPoolExecutor(max(4, min(10, (os.cpu_count() or 8) - 4)))
np.seterr(all='ignore')
V = lambda *a: np.array(a, F)
nrm = lambda v: v / max(1e-9, float(np.linalg.norm(v)))
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t

# ---------------------------------------------------------------- ruido
_R = np.random.RandomState(7)
_P = np.concatenate([_R.permutation(256)] * 3).astype(np.int32)
_G = _R.randn(256, 3).astype(F); _G /= np.linalg.norm(_G, axis=1, keepdims=True)
_H = _R.rand(256, 3).astype(F)


def noise(p, f=1.0, seed=0):
    """Perlin 3D aprox. en [-1, 1]."""
    q = p * F(f) + F(seed * 17.31 + 100); i = np.floor(q).astype(np.int32); w = (q - i).astype(F); i &= 255
    u = w * w * w * (w * (w * 6 - 15) + 10); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            h0 = _P[_P[i[:, 0] + dx] + i[:, 1] + dy]
            for dz in (0, 1):
                g = _G[_P[h0 + i[:, 2] + dz]]
                d = g[:, 0] * (w[:, 0] - dx) + g[:, 1] * (w[:, 1] - dy) + g[:, 2] * (w[:, 2] - dz)
                out = out + d * (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
    return out * F(1.5)


def fbm(p, f=1.0, o=4, seed=0, g=0.5):
    s, a, n = 0, 1.0, 0
    for k in range(o):
        s = s + a * noise(p, f * 2.03 ** k, seed + k); n += a; a *= g
    return s / F(n)


def ridge(p, f, o=3, seed=0):
    s, a, n = 0, 1.0, 0
    for k in range(o):
        s = s + a * (1 - np.abs(noise(p, f * 2.1 ** k, seed + k)) * 2); n += a; a *= .5
    return s / F(n)


def cells(uv, seed=0):
    """Celdas 2D con jitter: para cada punto, vecina mas cercana -> (dx, dy, id aleatorio(3))."""
    b = np.floor(uv).astype(np.int32); best = np.full(len(uv), 9e9, F); D = np.zeros((len(uv), 2), F); I = np.zeros((len(uv), 3), F)
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            c = b + np.array([ox, oy]); h = _P[(_P[(c[:, 0] + seed * 13) & 255] + c[:, 1]) & 255]; r = _H[h]
            d = uv - (c + .5 + (r[:, :2] - .5) * .75); m = (d ** 2).sum(1); w = m < best
            best[w] = m[w]; D[w] = d[w]; I[w] = _H[(h[w] + 91) & 255]
    return D, I


# ---------------------------------------------------------------- primitivas: devuelven (fn, bbox_min, bbox_max)
def ell(c, r, R=None):
    c = np.asarray(c, F); r = np.asarray(r if np.ndim(r) else [r] * 3, F)
    if np.ptp(r) == 0:
        return (lambda p: np.sqrt(((p - c) ** 2).sum(1)) - r[0]), c - r, c + r

    def f(p):
        q = p - c
        if R is not None: q = q @ R
        q = q / r; k0 = np.sqrt((q * q).sum(1)); q = q / r; k1 = np.sqrt((q * q).sum(1))
        return np.where(k1 < 1e-4, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
    m = r if R is None else np.full(3, r.max(), F)
    return f, c - m, c + m


def rot(x=0, y=0, z=0):
    """Matriz cuyas columnas son los ejes locales (grados, orden Y·X·Z)."""
    x, y, z = np.radians([x, y, z]); c, s = np.cos, np.sin
    Rx = np.array([[1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)]]); Ry = np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]])
    Rz = np.array([[c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]])
    return (Ry @ Rx @ Rz).astype(F)


def cap(a, b, ra, rb=None):
    a = np.asarray(a, F); b = np.asarray(b, F); rb = ra if rb is None else rb; ab = b - a; L = F(max(1e-9, ab @ ab)); m = max(ra, rb)

    def f(p):
        q = p - a; t = np.clip((q @ ab) / L, 0, 1)
        return np.sqrt(((q - t[:, None] * ab) ** 2).sum(1)) - (ra + (rb - ra) * t)
    return f, np.minimum(a, b) - m, np.maximum(a, b) + m


def chain(pts, rs):
    """Tubo por una polilinea (suavizada con Catmull-Rom)."""
    P = np.asarray(pts, F); n = len(P); rs = np.full(n, rs, F) if np.ndim(rs) == 0 else np.asarray(rs, F); Q, RR = [], []
    for i in range(n - 1):
        k = [max(0, i - 1), i, i + 1, min(n - 1, i + 2)]
        for t in np.linspace(0, 1, 5)[:-1]:
            w = .5 * np.array([-t + 2 * t * t - t ** 3, 2 - 5 * t * t + 3 * t ** 3, t + 4 * t * t - 3 * t ** 3, -t * t + t ** 3])
            Q.append(w @ P[k]); RR.append(mix(rs[i], rs[i + 1], t))
    Q.append(P[-1]); RR.append(rs[-1]); segs = [cap(Q[i], Q[i + 1], RR[i], RR[i + 1])[0] for i in range(len(Q) - 1)]
    Q = np.array(Q); m = max(RR)
    return (lambda p: np.minimum.reduce([s(p) for s in segs])), (Q.min(0) - m).astype(F), (Q.max(0) + m).astype(F)


def box(c, h, r=0.0, R=None):
    c = np.asarray(c, F); h = np.asarray(h, F)

    def f(p):
        q = p - c
        if R is not None: q = q @ R
        q = np.abs(q) - (h - r)
        return np.sqrt((np.maximum(q, 0) ** 2).sum(1)) + np.minimum(q.max(1), 0) - r
    m = h if R is None else np.abs(R) @ h
    return f, c - m, c + m


def torus(c, Rr, r, R=None, sx=1.0, sz=1.0, fy=1.0):
    """Toro alrededor del eje Y local; sx, sz ovalan el anillo; fy aplasta la seccion."""
    c = np.asarray(c, F)

    def f(p):
        q = p - c
        if R is not None: q = q @ R
        x, z = q[:, 0] / sx, q[:, 2] / sz; l = np.sqrt(x * x + z * z) - Rr
        return (np.sqrt(l * l + (q[:, 1] / fy) ** 2) - r) * min(sx, sz, 1, fy)
    m = np.full(3, (Rr + r) * max(sx, sz, 1), F)
    return f, c - m, c + m


def _lut(ts, v, n=256):
    ts = np.asarray(ts, float); v = np.full(len(ts), v, float) if np.ndim(v) == 0 else np.asarray(v, float)
    m = np.gradient(v, ts) if len(ts) > 2 else np.full(len(ts), (v[-1] - v[0]) / (ts[-1] - ts[0]))
    x = np.linspace(ts[0], ts[-1], n); i = np.clip(np.searchsorted(ts, x) - 1, 0, len(ts) - 2)
    h = ts[i + 1] - ts[i]; t = (x - ts[i]) / h
    return ((2 * t ** 3 - 3 * t * t + 1) * v[i] + (t ** 3 - 2 * t * t + t) * h * m[i] + (-2 * t ** 3 + 3 * t * t) * v[i + 1] + (t ** 3 - t * t) * h * m[i + 1]).astype(F)


def loft(a, b, ts, rx, rf, rb=None, ox=0, oz=0, side=None, rr=0.012):
    """Secciones elipticas a lo largo de a->b (ts en 0..1). rf/rb = radio delante/detras. `side` = eje lateral."""
    a = np.asarray(a, F); b = np.asarray(b, F); L = float(np.linalg.norm(b - a)); ax = nrm(b - a)
    side = V(1, 0, 0) if side is None else np.asarray(side, F); side = nrm(side - ax * (side @ ax))
    front = np.cross(side, ax); front = nrm(front if front[2] >= -1e-6 or abs(front[2]) < .3 and front.sum() > 0 else -front)
    n = 256; T = (np.asarray(ts, float)); t0, t1 = T[0], T[-1]
    lx, lf = _lut(T, rx), _lut(T, rf); lb = lf if rb is None else _lut(T, rb); lox, loz = _lut(T, ox), _lut(T, oz)

    def f(p):
        q = p - a; t = q @ ax / L; w = np.clip((t - t0) / (t1 - t0), 0, 1) * (n - 1); i = np.minimum(w.astype(np.int32), n - 2); w = w - i
        g = lambda l: l[i] + (l[i + 1] - l[i]) * w
        u = q @ side - g(lox); v = q @ front - g(loz); X = g(lx); Z = np.where(v > 0, g(lf), g(lb))
        uu, vv = u / X, v / Z; r = np.sqrt(uu * uu + vv * vv); k1 = np.sqrt((uu / X) ** 2 + (vv / Z) ** 2)
        d = np.where(k1 < 1e-3, -np.minimum(X, Z), r * (r - 1) / np.maximum(k1, 1e-6))
        e = np.maximum(t0 - t, t - t1) * L; d = d + rr; e = e + rr
        return np.sqrt(np.maximum(d, 0) ** 2 + np.maximum(e, 0) ** 2) + np.minimum(np.maximum(d, e), 0) - rr
    m = float(max(lx.max(), lf.max(), lb.max()) + max(np.abs(lox).max(), np.abs(loz).max())); e0, e1 = a + ax * t0 * L, a + ax * t1 * L
    f.coord = lambda p: ((p - a) @ ax, np.arctan2((p - a) @ side, (p - a) @ front))
    return f, np.minimum(e0, e1) - m, np.maximum(e0, e1) + m


def fn(f, lo, hi): return f, np.asarray(lo, F), np.asarray(hi, F)


# ---------------------------------------------------------------- modelo
class Model:
    """Lista ordenada de operaciones. disp[mat] = desplazamiento fino hacia fuera (m)."""
    FAR = 0.30

    def __init__(self): self.ops = []; self.disp = {}

    def add(self, prim, mat, tag, k=0.015): self.ops.append(('u', *prim, mat, tag, k))
    def sub(self, prim, mat, k=0.006): self.ops.append(('s', *prim, mat, -1, k))
    def cut(self, prim, k=0.0): self.ops.append(('c', *prim, -1, -1, k))
    def trim(self, prim, tag, y0=-9, y1=9, gap=.005):
        """Recorta la piel que asomaria por fuera de una prenda (solo la zona `tag` entre y0 e y1)."""
        self.ops.append(('t', *prim, -1, tag, (gap, y0, y1)))

    def wear(self, prim, mat, t=0.004, soft=0.004, only=None, tags=None):
        """Prenda ajustada: infla el cuerpo dentro de la region y cambia el material."""
        self.ops.append(('w', *prim, mat, only, (t, soft, tags)))

    def _ev(self, p, detail, reach):
        n = len(p); D = np.full(n, reach, F); M = np.zeros(n, np.int16); G = np.zeros(n, np.int16); lo, hi = p.min(0), p.max(0)
        for op, f, a, b, mat, tag, k in self.ops:
            gap = np.maximum(np.maximum(a - hi, lo - b), 0); far = (gap * gap).sum() > (reach if op == 'u' else .20 if op == 't' else .04) ** 2
            if far: continue
            d = f(p).astype(F)
            if op == 't':
                w = (G == tag) & (p[:, 1] > k[1]) & (p[:, 1] < k[2]); D[w] = np.maximum(D[w], d[w] + k[0]); continue
            if op == 'u':
                w = d < D; M[w] = mat; G[w] = tag
                if k > 0: h = np.maximum(k - np.abs(D - d), 0) / k; D = np.minimum(D, d) - h * h * k * .25
                else: D = np.minimum(D, d)
            elif op == 's':
                w = -d > D; M[np.where((w | (-d > D - k * .4)) & (d < .012))[0]] = mat
                h = np.maximum(k - np.abs(D + d), 0) / k if k > 0 else 0; D = np.maximum(D, -d) + h * h * k * .25
            elif op == 'c': D = np.maximum(D, -d)
            else:
                t, soft, tags = k; ok = np.ones(n, bool)
                if tag is not None: ok &= np.isin(M, tag)
                if tags is not None: ok &= np.isin(G, tags)
                d = np.where(ok, d, 1); w = d < 0
                M[w] = mat; D = D - t * sstep(soft, -soft, d)
        if detail:
            for m in np.unique(M):
                if m in self.disp:
                    w = np.where((M == m) & (np.abs(D) < .04))[0]
                    if len(w): D[w] -= self.disp[m](p[w])
        return D, M, G

    def ev(self, p, detail=True, reach=0.06, order=None):
        """Evalua N puntos (en orden espacial) por bloques y en paralelo."""
        n = len(p); D = np.empty(n, F); M = np.empty(n, np.int16); G = np.empty(n, np.int16); S = 4096
        def job(i): D[i:i + S], M[i:i + S], G[i:i + S] = self._ev(p[i:i + S], detail, reach)
        list(POOL.map(job, range(0, n, S)))
        return D, M, G

    def grad(self, p, e=0.0015, detail=True):
        g = np.zeros_like(p)
        for s in ((1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1)):
            s = V(*s); g += s * self.ev(p + s * F(e), detail)[0][:, None]
        l = np.sqrt((g * g).sum(1, keepdims=True)); return g / np.maximum(l, 1e-9), l[:, 0] / (4 * e)

    def bbox(self):
        A = [o for o in self.ops if o[0] == 'u']; return np.min([o[2] for o in A], 0) - .02, np.max([o[3] for o in A], 0) + .02


def spatial(p, s=.04):
    q = np.floor(p / s).astype(np.int64); return np.lexsort((q[:, 2], q[:, 1], q[:, 0]))


# ---------------------------------------------------------------- surface nets
def mesh(m, h=0.005, off=0.0):
    """Malla de quads; off > 0 engorda la superficie (para niveles lejanos)."""
    lo, hi = m.bbox(); B = 8; nb = np.ceil((hi - lo) / (h * B)).astype(int); n = nb * B
    ix = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    c = (lo + (ix * B + B / 2 - .5) * h).astype(F); D = m.ev(c, False, reach=max(.12, h * B))[0] - off
    act = np.abs(D) < h * B * .87 * 1.25 + .012
    A = np.empty(tuple(n), F); A.reshape(nb[0], B, nb[1], B, nb[2], B)[...] = np.where(D < 0, -1, 1).reshape(nb)[:, None, :, None, :, None]
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3); K = ix[act]
    P = (K[:, None] * B + o[None]).reshape(-1, 3); val = m.ev((lo + P * h).astype(F), off == 0, reach=max(.06, h * 3))[0] - off
    A[P[:, 0], P[:, 1], P[:, 2]] = val
    S = A < 0; x = [slice(None, -1), slice(1, None)]
    cnt = sum(S[x[a], x[b], x[d]].astype(np.int8) for a in (0, 1) for b in (0, 1) for d in (0, 1))
    C = np.argwhere((cnt > 0) & (cnt < 8)); pos = np.zeros((len(C), 3)); w = np.zeros(len(C))
    cor = [(a, b, d) for a in (0, 1) for b in (0, 1) for d in (0, 1)]
    for u in cor:
        for ax in range(3):
            if u[ax]: continue
            v = list(u); v[ax] = 1; a = A[tuple((C + u).T)]; b = A[tuple((C + v).T)]; s = (a < 0) != (b < 0)
            t = np.clip(a / np.where(s, a - b, 1), 0, 1); q = np.repeat(np.array(u, float)[None], len(C), 0); q[:, ax] = t
            pos[s] += q[s]; w += s
    pos = lo + (C + pos / w[:, None]) * h
    idx = np.full(np.array(A.shape) - 1, -1, np.int32); idx[tuple(C.T)] = np.arange(len(C)); quads = []
    for ax in range(3):
        a1, a2 = (ax + 1) % 3, (ax + 2) % 3; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[ax] = slice(None, -1); s1[ax] = slice(1, None)
        E = np.argwhere(S[tuple(s0)] != S[tuple(s1)]); E = E[(E[:, a1] > 0) & (E[:, a2] > 0) & (E[:, a1] < A.shape[a1] - 1) & (E[:, a2] < A.shape[a2] - 1)]
        inside = S[tuple(E.T)]; o1 = np.zeros(3, int); o1[a1] = 1; o2 = np.zeros(3, int); o2[a2] = 1
        g = lambda e: idx[tuple(e.T)]
        Q = np.stack([g(E - o1 - o2), g(E - o2), g(E), g(E - o1)], 1); Q[~inside] = Q[~inside][:, ::-1]; quads.append(Q)
    return pos.astype(F), np.concatenate(quads)


# ---------------------------------------------------------------- horneado
def raster(uv, tri, N):
    """Por texel: triangulo y baricentricas. uv en [0,1], v hacia ABAJO en la imagen."""
    T = np.full((N, N), -1, np.int32); W = np.zeros((N, N, 3), F); U = uv[tri] * N - .5; over = 0
    for i, (a, b, c) in enumerate(U):
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, N - 1), min(y1, N - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9: continue
        w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; w2 = 1 - w0 - w1
        e = 0.6 / np.sqrt(abs(den)); s = np.minimum(np.minimum(w0, w1), w2); sub = T[y0:y1 + 1, x0:x1 + 1]
        full = s >= 0; over += int((full & (sub >= 0) & (W[y0:y1 + 1, x0:x1 + 1].min(-1) > .02) & (s > .02)).sum())
        m = full | ((s > -min(e, .5)) & (sub < 0)); sub[m] = i
        W[y0:y1 + 1, x0:x1 + 1][m] = np.clip(np.stack([w0, w1, w2], -1)[m], 0, 1)
    W /= np.maximum(W.sum(-1, keepdims=True), 1e-6)
    return T, W, over


def dilate(img, mask, n=10):
    img = img.copy(); mask = mask.copy()
    for _ in range(n):
        acc = np.zeros_like(img); c = np.zeros(mask.shape, F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            r = np.roll(mask, (dy, dx), (0, 1)); acc += np.roll(img, (dy, dx), (0, 1)) * r[..., None]; c += r
        n_ = (~mask) & (c > 0); img[n_] = acc[n_] / c[n_][:, None]; mask |= n_
    return img


def cot_frame(P, UV, tri):
    """Base (T, B) por triangulo identica a la que usa three sin tangentes (gradientes de uv en el plano)."""
    p0, p1, p2 = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]; u0, u1, u2 = UV[tri[:, 0]], UV[tri[:, 1]], UV[tri[:, 2]]
    e1, e2 = p1 - p0, p2 - p0; n = np.cross(e1, e2); A = np.maximum((n * n).sum(1, keepdims=True), 1e-20)
    c1, c2 = np.cross(e2, n) / A, np.cross(n, e1) / A; d1, d2 = u1 - u0, u2 - u0
    return c1 * d1[:, :1] + c2 * d2[:, :1], c1 * d1[:, 1:] + c2 * d2[:, 1:]


def project(m, p, n, out=0.012, depth=0.03):
    """Desde la malla ligera hasta la superficie de detalle, a lo largo de la normal."""
    q = p + n * F(out); d = m.ev(q)[0]; bad = d < 0; q = np.where(bad[:, None], p, q); s = np.where(bad, 0, out)
    for i in range(9):
        d = m.ev(q, i > 5)[0]; st = np.clip(d * .85, -.01, .02); q = q - n * st[:, None]; s = s - st
    lost = (np.abs(d) > .0015) | (s < -depth); q[lost] = p[lost]
    for _ in range(3):
        g, l = m.grad(q[lost]); q[lost] -= g * np.clip(m.ev(q[lost])[0] / np.maximum(l, .4), -.01, .01)[:, None]
    return q


def ao(m, p, n):
    """Oclusion por conos sobre el SDF: contacto (2 cm) y media distancia (18 cm)."""
    t = np.cross(n, V(.3, .9, .2)); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6); b = np.cross(n, t); occ = 0; k = 5
    for i in range(k + 1):
        a = i * 2 * np.pi / k; d = n if i == k else n * .55 + (t * np.cos(a) + b * np.sin(a)) * .83; vis = 1.0
        for s in (.010, .035, .09, .19):
            vis = np.minimum(vis, np.clip(m.ev((p + d * s).astype(F), False, reach=.2)[0] / (s * .55) + .08, 0, 1))
        occ = occ + vis * (1.6 if i == k else 1)
    return (occ / (k + 1.6)).astype(F)
