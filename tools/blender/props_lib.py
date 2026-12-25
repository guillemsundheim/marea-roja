"""Mini-biblioteca de modelado de props: primitivas con normales, UV en repeticiones de material, AO por rayos (BVH de
Blender) y escritura GLB. Ejes del juego directamente: +Y arriba, frente = +Z, metros.
Materiales: U (uber, capas PBR), F (follaje), S (carteles), W (cristal con interior falso), T (telas y cierres del atlas deco).
Atributos: POSITION, NORMAL, TEXCOORD_0, COLOR_0 (rgb + AO en alfa), _DATA u8x4 (capa, mascara de tinte, emision*16, viento).
"""
import numpy as np, json, struct, math, zlib
from contextlib import contextmanager
from mathutils.bvhtree import BVHTree
from mathutils import Vector
LAYERS = 'stucco stucco_worn concrete planks paintwood paintmetal rust steel corrugated teja rubber plastic canvas straw palmtrunk palmdate bark rock terracotta azulejo masonry burnt louver sand tilefloor gravel terry wicker hay sillar gloss matte'.split()
TILE = dict(zip(LAYERS, [2.5, 3, 2.5, 1, 1, 1.2, 1, 1.2, 1, 1.7, .5, 1, .5, 1, 1, 1, 1, 2.2, .6, .6, 2, 1.3, .6, .6, 1.2, 1.2, .5, .3, .8, 1.2, 1, 1]))
DIR = {'planks', 'paintwood', 'straw', 'bark', 'corrugated'}
A = lambda *a: np.array(a, float)
def hexc(h): h = h.lstrip('#'); return tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4))  # a lineal
def nrm(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def rotm(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    return A([cy, 0, sy], [0, 1, 0], [-sy, 0, cy]) @ A([1, 0, 0], [0, cx, -sx], [0, sx, cx]) @ A([cz, -sz, 0], [sz, cz, 0], [0, 0, 1])
def arc(a, b, n): return np.linspace(a, b, n)

class M:
    def __init__(s, name, lod=0):
        s.name, s.lod, s.parts = name, lod, []
        s.R, s.t = np.eye(3), np.zeros(3); s.rng = np.random.default_rng(zlib.crc32(name.encode()))
    def q(s, hi, lo): return hi if s.lod == 0 else lo
    @contextmanager
    def at(s, x=0, y=0, z=0, rx=0, ry=0, rz=0, sc=1.):
        R, t = s.R, s.t; s.t = s.R @ A(x, y, z) + s.t; s.R = s.R @ rotm(rx, ry, rz) * sc
        try: yield
        finally: s.R, s.t = R, t
    def raw(s, mat, P, N, UV, F, layer=0, col=(1, 1, 1), tint=0, em=0, wind=0, ao=True):
        P = np.asarray(P, float); n = len(P); N = nrm(np.asarray(N, float) @ s.R.T)
        if isinstance(col, str): col = hexc(col)
        col = np.broadcast_to(np.asarray(col, float), (n, 3)); D = np.zeros((n, 4)); D[:, 0] = LAYERS.index(layer) if isinstance(layer, str) else layer
        D[:, 1] = tint * 255; D[:, 2] = min(em * 16, 255); D[:, 3] = np.clip(np.broadcast_to(wind, (n,)), 0, 1) * 255
        s.parts.append([mat, P @ s.R.T + s.t, N, np.asarray(UV, float), col.copy(), D, np.asarray(F, int).reshape(-1, 3), ao])
    # --- primitivas
    def box(s, c, size, layer='plastic', ch=.012, along=None, uvo=None, faces='xXyYzZ', **k):
        """Caja achaflanada (44 tris): las normales de cada cara mayor redondean los cantos."""
        h = A(*size) / 2; ch = min(ch, h.min() * .6); T = TILE[layer]; o = s.rng.random(2) if uvo is None else A(*uvo); c = A(*c)
        P, N, UV, F = [], [], [], []; idx = {}
        dirax = along if along is not None else int(np.argmax(size)) if layer in DIR else 1
        for ax in range(3):
            a, b = [i for i in range(3) if i != ax]
            for sg in (-1, 1):
                n = np.zeros(3); n[ax] = sg
                vax = dirax if dirax != ax else b if b != ax else a; uax = a if vax == b else b
                for sa in (-1, 1):
                    for sb in (-1, 1):
                        p = np.zeros(3); p[ax] = sg * h[ax]; p[a] = sa * (h[a] - ch); p[b] = sb * (h[b] - ch)
                        key = [0, 0, 0]; key[ax] = sg; key[a] = sa; key[b] = sb; idx[(ax, *key)] = len(P)
                        P.append(p + c); N.append(n); UV.append([p[uax] / T + o[0], p[vax] / T + o[1]])
        def quad(i, j, k2, l):
            q = [np.array(P[x]) for x in (i, j, k2, l)]; nn = np.cross(q[1] - q[0], q[2] - q[0])
            if nn @ (sum(q) / 4 - c) < 0: j, l = l, j
            F.extend([[i, j, k2], [i, k2, l]])
        names = 'xXyYzZ'
        for ax in range(3):
            a, b = [i for i in range(3) if i != ax]
            for sg in (-1, 1):
                if names[ax * 2 + (sg > 0)] not in faces: continue
                def K(sa, sb): k3 = [0, 0, 0]; k3[ax] = sg; k3[a] = sa; k3[b] = sb; return idx[(ax, *k3)]
                quad(K(-1, -1), K(1, -1), K(1, 1), K(-1, 1))
        if ch > .0005 and s.lod == 0 and len(faces) == 6:
            for ax in range(3):  # aristas paralelas a ax
                a, b = [i for i in range(3) if i != ax]
                for sa in (-1, 1):
                    for sb in (-1, 1):
                        def K(face, e): k3 = [0, 0, 0]; k3[ax] = e; k3[a] = sa; k3[b] = sb; return idx[(face, *k3)]
                        quad(K(a, -1), K(a, 1), K(b, 1), K(b, -1))
            for k3 in np.ndindex(2, 2, 2):
                k3 = tuple(int(x) * 2 - 1 for x in k3); i, j, l = (idx[(ax, *k3)] for ax in range(3)); q = [np.array(P[x]) for x in (i, j, l)]
                if np.cross(q[1] - q[0], q[2] - q[0]) @ (sum(q) / 3 - c) < 0: j, l = l, j
                F.append([i, j, l])
        elif s.lod:  # sin chaflan: estira a la caja completa
            P = [c + np.sign(p - c) * h for p in map(np.array, P)]
        s.raw('U', P, N, UV, F, layer, **k)
    def grid(s, P, layer='canvas', closeu=False, flip=False, double=False, uv=None, mat='U', N=None, uvs=1., swap=False, **k):
        """Malla (n filas, m columnas). Normal = d/dcol x d/dfila (o al reves con flip)."""
        P = np.asarray(P, float); n, m = P.shape[:2]
        if N is None:
            du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
            if closeu: du[:, 0] = du[:, -1] = (P[:, 1] - P[:, -2]) / 2
            N = np.cross(du, dv); bad = np.linalg.norm(N, axis=-1) < 1e-9
            if bad.any():
                for i, j in np.argwhere(bad): N[i, j] = N[max(0, min(n - 1, i + (1 if i == 0 else -1))), j]
            N = nrm(N) * (-1 if flip else 1)
        else: N = np.asarray(N, float); 
        if uv is None:
            T = TILE.get(layer, 1) / uvs
            U = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=-1), 1)], 1); U = np.broadcast_to(U[np.argmax(U[:, -1])], (n, m))
            V = np.concatenate([np.zeros((1, m)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)], 0); V = np.broadcast_to(V.mean(1)[:, None], (n, m))
            if closeu: U = U / U[0, -1] * max(1, round(U[0, -1] / T)) * T
            uv = np.stack([V, U] if swap else [U, V], -1) / T
        for kk in ('col', 'wind'):
            if kk in k and np.ndim(k[kk]) >= (3 if kk == 'col' else 2): k[kk] = np.asarray(k[kk]).reshape((-1, 3) if kk == 'col' else (-1,))
        I = np.arange(n * m).reshape(n, m); a, b, c, d = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, 1:].ravel(), I[1:, :-1].ravel()
        F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]);  F = F[:, ::-1] if flip else F
        p = P.reshape(-1, 3); e = np.cross(p[F[:, 1]] - p[F[:, 0]], p[F[:, 2]] - p[F[:, 0]]); F = F[np.linalg.norm(e, axis=1) > 1e-10]
        s.raw(mat, p, N.reshape(-1, 3), np.asarray(uv).reshape(-1, 2), F, layer, **k)
        if double:
            off = N.reshape(-1, 3) * -.004; s.raw(mat, p + off, -N.reshape(-1, 3), np.asarray(uv).reshape(-1, 2), F[:, ::-1], layer, **k)
    def tube(s, pts, r, seg=8, layer='steel', caps=True, uvu=None, **k):
        pts = np.asarray(pts, float); n = len(pts); r = np.broadcast_to(r, (n,)); t = nrm(np.gradient(pts, axis=0))
        ref = A(0, 0, 1) if abs(t[0] @ A(0, 1, 0)) > .9 else A(0, 1, 0); a = nrm(np.cross(ref, t[0])); rings, norms = [], []
        th = np.linspace(0, 2 * np.pi, seg + 1)
        for i in range(n):
            a = nrm(a - t[i] * (a @ t[i])); b = np.cross(t[i], a); d = np.cos(th)[:, None] * a + np.sin(th)[:, None] * b; rings.append(pts[i] + d * r[i]); norms.append(d)
        T = TILE.get(layer, 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]) / T
        ru = uvu or max(1, round(2 * np.pi * r.max() / T)) if 2 * np.pi * r.max() > .3 * T else 2 * np.pi * r.max() / T
        uv = np.stack(np.broadcast_arrays(th[None] / (2 * np.pi) * ru, L[:, None]), -1)
        if 'col' in k and np.ndim(k['col']) == 2: k['col'] = np.repeat(np.asarray(k['col'])[:, None], seg + 1, 1)
        if 'wind' in k and np.ndim(k['wind']) == 1: k['wind'] = np.repeat(np.asarray(k['wind'])[:, None], seg + 1, 1)
        s.grid(rings, layer, uv=uv, N=norms, **k)
        if caps:
            for i, sg in ((0, -1), (n - 1, 1)):
                if r[i] < .004: continue
                P = np.concatenate([[pts[i]], rings[i][:-1]]); F = [[0, 1 + j, 1 + (j + 1) % seg] if sg > 0 else [0, 1 + (j + 1) % seg, 1 + j] for j in range(seg)]
                kk = {x: y for x, y in k.items() if x not in ('wind', 'col')}; c = k.get('col', (1, 1, 1))
                if np.ndim(c) == 3: c = c[i, 0]
                d = np.concatenate([[[0, 0]], np.stack([np.cos(th[:-1]), np.sin(th[:-1])], 1) * r[i]]) / T
                s.raw('U', P, np.tile(t[i] * sg, (seg + 1, 1)), d, F, layer, col=c, wind=(k['wind'][i, 0] if 'wind' in k and np.ndim(k['wind']) == 2 else k.get('wind', 0)), **kk)
    def rod(s, a, b, r=.02, seg=6, layer='steel', r2=None, **k): s.tube([a, b], [r, r if r2 is None else r2], seg, layer, **k)
    def lathe(s, prof, seg=16, layer='plastic', a0=0, a1=2 * np.pi, sharp=.6, **k):
        """Perfil [(r, y)...] de abajo arriba (exterior a la derecha). Parte aristas vivas."""
        prof = [A(*p) for p in prof]; run = [prof[0]]; runs = []
        for i in range(1, len(prof)):
            run.append(prof[i])
            if i < len(prof) - 1:
                u, v = nrm(prof[i] - prof[i - 1]), nrm(prof[i + 1] - prof[i])
                if u @ v < math.cos(sharp): runs.append(run); run = [prof[i]]
        runs.append(run); th = np.linspace(a0, a1, seg + 1); T = TILE[layer]; y0 = 0
        rm = max(p[0] for p in prof); ru = max(1, round(rm * (a1 - a0) / T))
        for rn in runs:
            q = np.array(rn); tg = nrm(np.gradient(q, axis=0)); nr, ny = tg[:, 1], -tg[:, 0]
            P = np.stack([q[:, 0:1] * np.sin(th), np.broadcast_to(q[:, 1:2], (len(q), seg + 1)), q[:, 0:1] * np.cos(th)], -1)
            N = np.stack([nr[:, None] * np.sin(th), np.broadcast_to(ny[:, None], (len(q), seg + 1)), nr[:, None] * np.cos(th)], -1)
            L = y0 + np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); y0 = L[-1]
            s.grid(P, layer, uv=np.stack(np.broadcast_arrays(th[None] / (2 * np.pi) * ru, L[:, None] / T), -1), N=N, **k)
    def ball(s, c, r, seg=12, rows=8, layer='plastic', sq=(1, 1, 1), **k):
        with s.at(*c):
            a = np.linspace(-np.pi / 2, np.pi / 2, rows + 1); th = np.linspace(0, 2 * np.pi, seg + 1)
            n = np.stack(np.broadcast_arrays(np.cos(a)[:, None] * np.sin(th), np.sin(a)[:, None], np.cos(a)[:, None] * np.cos(th)), -1); sq = A(*sq)
            s.grid(n * r * sq, layer, N=nrm(n / sq), uv=np.stack(np.broadcast_arrays(th[None] / 6.283 * max(1, round(6.28 * r / TILE[layer])), a[:, None] * r / TILE[layer]), -1), **k)
    def torus(s, c, R, r, seg=20, sec=8, layer='rubber', a0=0, a1=2 * np.pi, sq=1., **k):
        """Eje Y."""
        th = np.linspace(a0, a1, seg + 1); ph = np.linspace(0, 2 * np.pi, sec + 1)
        P = np.stack([(R + r * np.cos(ph)[None]) * np.sin(th)[:, None], np.broadcast_to(r * sq * np.sin(ph)[None], (seg + 1, sec + 1)), (R + r * np.cos(ph)[None]) * np.cos(th)[:, None]], -1) + A(*c)
        N = np.stack([np.cos(ph)[None] * np.sin(th)[:, None], np.broadcast_to(np.sin(ph)[None], (seg + 1, sec + 1)), np.cos(ph)[None] * np.cos(th)[:, None]], -1)
        T = TILE[layer]; s.grid(P, layer, N=N, flip=True, uv=np.stack(np.broadcast_arrays(ph[None] / 6.283 * max(1, round(6.28 * r / T)), th[:, None] * R / T), -1), **k)
    def quad(s, a, b, c, d, uv=((0, 0), (1, 0), (1, 1), (0, 1)), mat='U', layer='matte', double=False, **k):
        P = A(a, b, c, d); n = nrm(np.cross(P[1] - P[0], P[2] - P[0])); s.raw(mat, P, [n] * 4, uv, [[0, 1, 2], [0, 2, 3]], layer, **k)
        if double: s.raw(mat, P - n * .003, [-n] * 4, uv, [[0, 2, 1], [0, 3, 2]], layer, **k)
    def sign(s, c, w, h, px, ry=0, back=True, table=0, em=0, **k):
        """Panel de cartel mirando a +Z. px = (x, y, ancho, alto) en el atlas (y hacia abajo)."""
        x, y, pw, ph = px; u0, u1, v1, v0 = (x + 1) / 2048, (x + pw - 1) / 2048, 1 - (y + 1) / 2048, 1 - (y + ph - 1) / 2048
        with s.at(*c, ry=ry): s.quad((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0), ((u0, v0), (u1, v0), (u1, v1), (u0, v1)), 'S', table, em=em, **k)
    def deco(s, P, cell, wind=0, torn=0, u=(0, 1), v=(0, 1), N=None, **k):
        """Rejilla (filas de abajo arriba, columnas en +u) con una celda del atlas deco. cell: 1 bandera, 2 banderola, 3 pancarta, 4 cierre."""
        x, y, w, h = {1: (0, 1152, 512, 320), 2: (0, 1472, 512, 144), 3: (0, 1760, 512, 144), 4: (512, 768, 512, 256)}[cell]; P = np.asarray(P, float); n, m = P.shape[:2]
        U = np.linspace(u[0], u[1], m)[None].repeat(n, 0); V = np.linspace(v[0], v[1], n)[:, None].repeat(m, 1); uv = np.stack([(x + 2 + (w - 4) * U) / 2048, 1 - (y + h - 2 - (h - 4) * V) / 2048], -1)
        if cell == 2: uv = np.stack([(x + 2 + (w - 4) * V) / 2048, 1 - (y + 2 + (h - 4) * U) / 2048], -1)  # la u del atlas sube por el palo
        s.grid(P, cell, mat='T', uv=uv, N=N, wind=np.broadcast_to(wind, (n, m)), tint=torn, ao=False, **k)
    def card(s, base, up, side, h, w, cell, n=None, bend=0., seg=1, wind=(.1, 1), col=(1, 1, 1), fold=0.):
        """Tarjeta de follaje: base centro-inferior, crece hacia 'up'. cell = px del atlas."""
        x, y, pw, ph = cell; base, up, side = A(*base), nrm(up), nrm(side); f = np.cross(side, up); rows = []; uvs = []; ws = []
        cols = 3 if fold else 2
        for i in range(seg + 1):
            t = i / seg; ang = bend * t; p = base + (up * math.sin(bend * t + 1e-6) / (bend + 1e-6) + f * (1 - math.cos(bend * t)) / (bend + 1e-6)) * h if abs(bend) > 1e-3 else base + up * h * t
            xs = np.linspace(-1, 1, cols); rows.append([p + side * w / 2 * xx + f * fold * w * abs(xx) for xx in xs])
            uvs.append([[(x + 2 + (pw - 4) * (xx * .5 + .5)) / 2048, 1 - (y + ph - 1 - (ph - 3) * t) / 2048] for xx in xs]); ws.append([wind[0] + (wind[1] - wind[0]) * t] * cols)
        P = np.array(rows); N = None
        if n is not None: N = np.broadcast_to(nrm(np.asarray(n, float)), P.shape) if np.ndim(n) == 1 else nrm(n(P))
        s.grid(P, 0, mat='F', uv=np.array(uvs), N=N, wind=np.array(ws), col=np.broadcast_to(hexc(col) if isinstance(col, str) else col, P.shape), ao=False)
    # --- salida
    def finish(s, ao_dist=2.5, rays=40, ground=True, ao_min=.18):
        V, F, o = [], [], 0
        for p in s.parts:
            if p[0] != 'F' or True: V.append(p[1]); F.append(p[6] + o); o += len(p[1])
        V, F = np.concatenate(V), np.concatenate(F); tree = BVHTree.FromPolygons([Vector(v) for v in V], F.tolist(), epsilon=0.)
        i = np.arange(rays) + .5; ph = np.arccos(1 - i / rays); th = np.pi * (1 + 5 ** .5) * i; hemi = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
        cache = {}
        for p in s.parts:
            n = len(p[1]); ao = np.ones(n)
            if p[7]:
                for j in range(n):
                    P, N = p[1][j], p[2][j]; key = (*np.round(P, 3), *np.round(N, 1))
                    if key not in cache:
                        a = nrm(np.cross(N, A(0, 1, 0) if abs(N[1]) < .9 else A(1, 0, 0))); b = np.cross(N, a); O = P + N * .012; acc = 0.; wt = 0.
                        for h in hemi:
                            d = a * h[0] + b * h[1] + N * h[2]; w = h[2] + .15; wt += w
                            dist = tree.ray_cast(Vector(O), Vector(d), ao_dist)[3]
                            if ground and d[1] < -1e-3 and O[1] > 0: g = O[1] / -d[1]; dist = min(dist if dist is not None else 9e9, g) if g < ao_dist else dist
                            acc += w * (1. if dist is None else min(1., dist / ao_dist) ** .7)
                        cache[key] = max(ao_min, acc / wt)
                    ao[j] = cache[key]
            p.append(ao)
        out = {}
        for mat in 'UFSWT':
            q = [p for p in s.parts if p[0] == mat]
            if not q: continue
            P, N, UV, C, D, AO = (np.concatenate([p[i] for p in q]) for i in (1, 2, 3, 4, 5, 8)); F = []; o = 0
            for p in q: F.append(p[6] + o); o += len(p[1])
            rec = np.concatenate([P.round(4), N.round(2), UV.round(4), C.round(3), D, AO[:, None].round(2)], 1); F = np.concatenate(F)
            u, inv = np.unique(rec, axis=0, return_inverse=True); F = inv.reshape(-1)[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
            # orden de vertices por primer uso
            seen, first = np.unique(F.ravel(), return_index=True); order = seen[np.argsort(first)]; rem = np.zeros(len(u), int); rem[order] = np.arange(len(order)); u = u[order]; F = rem[F]
            out[mat] = (u[:, :3], u[:, 3:6], u[:, 6:8], np.concatenate([np.clip(u[:, 8:11], 0, 1), u[:, 15:16]], 1), u[:, 11:15], F)
        s.out = out; s.tris = sum(len(o[5]) for o in out.values()); return s

def write_glb(path, models):
    buf = bytearray(); views, accs, meshes, nodes = [], [], [], []
    def put(arr, target, ctype, typ, norm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        b = arr.tobytes(); views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(b), target=target)); buf.extend(b)
        a = dict(bufferView=len(views) - 1, componentType=ctype, count=len(arr) if arr.ndim > 1 else arr.size, type=typ)
        if norm: a['normalized'] = True
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    mats = 'UFSWT'
    for m in models:
        prims = []
        for mat, (P, N, UV, C, D, F) in m.out.items():
            n8 = np.zeros((len(N), 4), np.int8); n8[:, :3] = np.round(nrm(N) * 127)
            prims.append(dict(material=mats.index(mat), indices=put(F.astype(np.uint16 if len(P) < 65536 else np.uint32).ravel(), 34963, 5123 if len(P) < 65536 else 5125, 'SCALAR'), attributes=dict(
                POSITION=put(P.astype(np.float32), 34962, 5126, 'VEC3', mm=True), NORMAL=put(n8, 34962, 5120, 'VEC4', True), TEXCOORD_0=put(UV.astype(np.float32), 34962, 5126, 'VEC2'),
                COLOR_0=put(np.round(np.concatenate([C[:, :3] ** (1 / 2.2), C[:, 3:]], 1) * 255).astype(np.uint8), 34962, 5121, 'VEC4', True), _DATA=put(D.astype(np.uint8), 34962, 5121, 'VEC4'))))
        meshes.append(dict(name=m.name, primitives=prims)); nodes.append(dict(mesh=len(meshes) - 1, name=m.name))
    while len(buf) % 4: buf.append(0)
    js = json.dumps(dict(asset=dict(version='2.0', generator='marea-roja props'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, materials=[dict(name=c) for c in mats], accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))]), separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + buf)
