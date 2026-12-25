"""Sitges, piezas sueltas: escalinata de la Punta, farola de cuatro brazos, ayuntamiento, ermita de Sant Sebastia, cañon, monumento, sirena y balaustrada.
La escalinata va en el sistema comun de la iglesia (origen = centro de la fachada a ras de plaza, +Z hacia la playa); el resto, origen centro-base y frente a +Z."""
from props_lib import *
import zombie_sdf as Z3
TAU = 2 * math.pi; WHITE = hexc('#f4f1e8')
GRIS, BLANC = hexc('#9fb6c9'), hexc('#d3e0ea')  # hormigon pintado de la balaustrada
PEDRA, FERRO, NEGRE, VIDRE, FUSTA = hexc('#cfc8bb'), hexc('#3b3d3f'), hexc('#17191a'), hexc('#1a2126'), hexc('#6d4a33')
sh = lambda c, k: tuple(np.clip(np.asarray(c, float) * k, 0, 1))

# ---------------------------------------------------------------- piezas planas (normales vivas, UV en metros)
def pl(m, Q, layer='stucco', col=WHITE, us=1., vs=1., **k):
    """Cuadrilateros sueltos (n, 4, 3), antihorarios vistos desde fuera. col: color, (n, 3), (n, 4, 3) o funcion de la posicion."""
    Q = np.asarray(Q, float).reshape(-1, 4, 3); n = len(Q); N = nrm(np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1])); hz = np.hypot(N[:, 0], N[:, 2])
    tu = np.where((hz > .02)[:, None], np.stack([N[:, 2], 0 * hz, -N[:, 0]], 1) / np.maximum(hz, 1e-6)[:, None], A(1, 0, 0)); tv = np.cross(N, tu); T = TILE[layer]
    uv = np.stack([(Q * tu[:, None]).sum(-1) * us, (Q * tv[:, None]).sum(-1) * vs], -1) / T
    if isinstance(col, str): col = hexc(col)
    c = col(Q) if callable(col) else np.asarray(col, float); c = c[:, None] if np.ndim(c) == 2 else c; c = np.clip(np.broadcast_to(c, (n, 4, 3)), 0, 1)
    I = np.arange(n)[:, None] * 4; I2 = I[np.abs(Q[:, 2] - Q[:, 3]).max(1) > 1e-6]; m.raw('U', Q.reshape(-1, 3), np.repeat(N, 4, 0), uv.reshape(-1, 2), np.concatenate([I + [0, 1, 2], I2 + [0, 2, 3]]), layer, col=c.reshape(-1, 3), **k)
def bar(m, x, y, z, f='FBLRUD', layer='stucco', col=WHITE, **k):
    """Caja viva por limites x=(a, b)...; f = caras: F +z, B -z, R +x, L -x, U +y, D -y."""
    (a, b), (c, d), (e, g) = x, y, z
    S = dict(F=((a, c, g), (b, c, g), (b, d, g), (a, d, g)), B=((b, c, e), (a, c, e), (a, d, e), (b, d, e)), R=((b, c, g), (b, c, e), (b, d, e), (b, d, g)), L=((a, c, e), (a, c, g), (a, d, g), (a, d, e)), U=((a, d, g), (b, d, g), (b, d, e), (a, d, e)), D=((a, c, e), (b, c, e), (b, c, g), (a, c, g)))
    pl(m, [S[i] for i in f], layer, col, **k)
def ng(n, r, c=(0, 0)): r = max(r, .01) / math.cos(math.pi / n); return [(c[0] + r * math.sin((i + .5) * TAU / n), c[1] + r * math.cos((i + .5) * TAU / n)) for i in range(n)]
def rp(hx, hz, c=(0, 0)): return [(c[0] + a * hx, c[1] + b * hz) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
def motl(m, path, prof, layer='stucco', col=WHITE, closed=False, cap=False, ends=False, **k):
    """Moldura: perfil [(vuelo, y)] de abajo arriba a lo largo de una planta [(x, z)] recorrida de izquierda a derecha vista desde fuera, con ingletes."""
    P = np.asarray(path, float); n = len(P); d = nrm(np.roll(P, -1, 0) - P); no = np.stack([-d[:, 1], d[:, 0]], 1); of = np.zeros((n, 2))
    for i in range(n):
        a, b = no[i - 1], no[i]
        if not closed: a = no[0] if i == 0 else a; b = no[n - 2] if i == n - 1 else b
        of[i] = (a + b) / max(.2, 1 + a @ b)
    pt = lambda i, j: (P[i % n][0] + of[i % n][0] * prof[j][0], prof[j][1], P[i % n][1] + of[i % n][1] * prof[j][0]); Q = []
    for i in range(n if closed else n - 1): Q += [(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)) for j in range(len(prof) - 1)]
    J = len(prof) - 1
    if cap: c = (P[:, 0].mean(), prof[J][1], P[:, 1].mean()); Q += [(pt(i, J), pt(i + 1, J), c, c) for i in range(n)] if n != 4 else [[pt(i, J) for i in (3, 0, 1, 2)]]
    if ends:
        for i, s in ((0, 1), (n - 1, -1)): q = [pt(i, j) for j in range(len(prof))]; Q += [(q[0], q[j + 1], q[j], q[j]) if s > 0 else (q[0], q[j], q[j + 1], q[j + 1]) for j in range(1, J)]
    pl(m, Q, layer, col, **k)
def extr(m, poly, z0, z1, layer='stucco', col=WHITE, f='FBS', **k):
    """Poligono (x, y) convexo o en estrella desde su centro, antihorario, extruido entre z0 y z1."""
    q = np.asarray(poly, float); c = q.mean(0); n = len(q); Q = []
    for i in range(n):
        (a, b), (d, e) = q[i], q[(i + 1) % n]
        if 'S' in f: Q.append(((a, b, z1), (a, b, z0), (d, e, z0), (d, e, z1)))
        if n > 4: Q += ([((*c, z1), (a, b, z1), (d, e, z1), (d, e, z1))] if 'F' in f else []) + ([((*c, z0), (d, e, z0), (a, b, z0), (a, b, z0))] if 'B' in f else [])
    if n < 5: p = [*q, q[-1]][:4]; Q += ([[(x, y, z1) for x, y in p]] if 'F' in f else []) + ([[(p[i][0], p[i][1], z0) for i in ((3, 2, 1, 0) if n > 3 else (2, 1, 0, 0))]] if 'B' in f else [])
    pl(m, Q, layer, col, **k)
rombe = lambda x, y, r, s=1.: [(x + r * s, y), (x, y + r), (x - r * s, y), (x, y - r)]
def pano(m, xs, ys, holes=(), z=0., dep=.25, layer='stucco', col=WHITE, rcol=None, n=8, pane=VIDRE, pem=0, play=None, mg=.12, **k):
    """Pared en z = cte. hacia +Z con huecos (x0, x1, y0, y1[, 'a' arco de medio punto con y1 = arranque]): jambas y fondo oscuro a `dep`.
    El paño no recibe AO (los vertices junto a molduras ensuciarian caras enteras): lo sombrea su color, `patina`."""
    n = m.q(n, max(4, n // 2)); n += n % 2; H = []  # par: la clave ha de ser un vertice
    for h in holes: a = len(h) > 4; r = (h[1] - h[0]) / 2; H.append((*h[:4], a, h[3] + r + mg if a else h[3]))
    s = lambda v: sorted({round(float(i), 4) for i in v}); X = s([*xs, *(h[i] for h in H for i in (0, 1))]); Y = s([*ys, *(h[i] for h in H for i in (2, 3, 5))]); Q, R, P, G = [], [], [], []; w = z - dep
    for a, b in zip(X[:-1], X[1:]):
        for c, d in zip(Y[:-1], Y[1:]):
            u, v = (a + b) / 2, (c + d) / 2
            if not any(h[0] < u < h[1] and h[2] < v < h[5] for h in H): Q.append(((a, c, z), (b, c, z), (b, d, z), (a, d, z)))
    for x0, x1, y0, y1, a, yt in H:
        ry = [y0, *[y for y in Y if y0 < y < y1], y1]
        for c, d in zip(ry[:-1], ry[1:]): R += [((x0, c, z), (x0, c, w), (x0, d, w), (x0, d, z)), ((x1, c, w), (x1, c, z), (x1, d, z), (x1, d, w))]
        R.append(((x0, y0, w), (x0, y0, z), (x1, y0, z), (x1, y0, w))); P.append(((x0, y0, w), (x1, y0, w), (x1, y1, w), (x0, y1, w))); np_ = len(P) - 1; G += [(x0, x1, y0, yt)]
        if not a: R.append(((x0, y1, z), (x0, y1, w), (x1, y1, w), (x1, y1, z))); continue
        c, r = (x0 + x1) / 2, (x1 - x0) / 2; t = np.linspace(np.pi, 0, n + 1); q = [(c + r * math.cos(i), y1 + r * math.sin(i)) for i in t]
        for i in range(n):
            (e, f), (g, h) = q[i], q[i + 1]; co = (x0, yt, z) if i < n / 2 else (x1, yt, z); Q.append(((e, f, z), (g, h, z), co, co)); R.append(((g, h, z), (e, f, z), (e, f, w), (g, h, w))); P.append(((c, y1, w), (g, h, w), (e, f, w), (e, f, w))); G += [(x0, x1, y0, yt)]
        Q += [((c, y1 + r, z), (x1, yt, z), (x0, yt, z), (x0, yt, z))]
    pl(m, Q, layer, col, ao=False, **k)
    if R: pl(m, R, layer, rcol if rcol is not None else col, **k)
    if pane is not None and P:
        if play is None: play = 'matte'; p, g = np.array(P, float), np.array(G)[:, None]; pane = cel(pane, .62 * ((p[..., 1] - g[..., 2]) / (g[..., 3] - g[..., 2])) ** 1.4 + .16 * (p[..., 0] - g[..., 0]) / (g[..., 1] - g[..., 0]))
        pl(m, P, play, pane, em=pem)
def cel(c, t): t = np.clip(np.asarray(t, float), 0, 1)[..., None]; return np.asarray(c, float) * (1 - t) + np.asarray(hexc('#566873')) * t  # reflejo de cielo pintado en un cristal
def vid(m, x0, x1, y0, y1, z, c=VIDRE, k=.35): pl(m, [((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))], 'matte', np.array([cel(c, np.array([0, .1, 1., .6]) * k)]), ao=False)  # ventana plana de LOD1
def fusteria(m, x0, x1, y0, y1, z, nx=1, ny=2, t=.07, col=FUSTA, layer='planks'):  # marco y montantes delante del cristal
    if m.lod: return
    for i, x in enumerate((x0 + t / 2, x1 - t / 2, *[x0 + (x1 - x0) * (i + 1) / (nx + 1) for i in range(nx)])): bar(m, (x - t / 2, x + t / 2), (y0, y1), (z, z + .06), 'FLR' if i > 1 else 'F', layer, col)
    for y in (y0 + t / 2, y1 - t / 2, *[y0 + (y1 - y0) * (i + 1) / (ny + 1) for i in range(ny)]): bar(m, (x0, x1), (y - t / 2, y + t / 2), (z, z + .045), 'F', layer, col)
def taca(P, s=0., f=1.): x, y, z = P[..., 0] * f, P[..., 1] * f, P[..., 2] * f; return (np.sin(x * 1.7 + z * 1.3 + s) * np.sin(y * 1.9 - x * .6 + s * 2) + .6 * np.sin(x * 4.1 - z * 3.3 + y * 1.2 + s) * np.sin(y * 3.7 + z * 1.1)) / 1.6
def patina(c, tops=(), base=None, amp=.07, reg=.24, bc=(.80, .72, .62), s=0., bh=1.2, f=1.):
    """Color de muro: manchas suaves, churretones bajo las cornisas `tops` y base mas sucia y calida desde `base`."""
    c = np.asarray(hexc(c) if isinstance(c, str) else c, float)
    def g(P):
        y = P[..., 1]; k = 1 + amp * taca(P, s, f)
        for t in tops: d = t - y; k = k * (1 - reg * np.exp(-np.maximum(d, 0) / .55) * (d > -.03) * (.75 + .5 * np.abs(np.sin(P[..., 0] * 2.3 + P[..., 2] * 2.9 + s))))
        o = c * k[..., None]
        if base is not None: w = np.clip(1 - (y - base) / bh, 0, 1)[..., None]; o = o * (1 - w) + o * np.asarray(bc) * w
        return o
    return g
# ---------------------------------------------------------------- escultura por SDF (surface nets + colapso de aristas)
def esculpe(m, mdl, tris, layer, colf, h=.02, off=0., us=1., det=False):
    import bpy
    P, q = Z3.mesh(mdl, h, off); me = bpy.data.meshes.new('t'); me.from_pydata(P.tolist(), [], q.tolist()); ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob)
    mo = ob.modifiers.new('d', 'DECIMATE'); mo.ratio = min(1, tris / (2 * len(q))); mo.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', p); t = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', t); bpy.data.objects.remove(ob)
    p, t = p.reshape(-1, 3), t.reshape(-1, 3); n, _ = mdl.grad(p.astype(np.float32), e=h * .8, detail=det); n = np.asarray(n, float); fn_ = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); fv = np.zeros_like(p)
    for i in range(3): np.add.at(fv, t[:, i], fn_)
    fv = nrm(fv); flip = (fv * n).sum() < 0; t = t[:, ::-1] if flip else t; fv = -fv if flip else fv; bad = (n * fv).sum(1) < .3; n[bad] = fv[bad]; n = nrm(n * .7 + fv * .3); T = TILE[layer]
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); ax = np.argmax(np.abs(f), 1); c = np.clip(colf(p, n), 0, 1); u, v = np.array([2, 0, 0])[ax], np.array([1, 2, 1])[ax]; q = p[t]; I = np.arange(len(t))[:, None]; J = np.arange(3)[None]  # proyeccion por cara: sin estirones
    m.raw('U', q.reshape(-1, 3), n[t].reshape(-1, 3), (np.stack([q[I, J, u[:, None]], q[I, J, v[:, None]]], -1) * us / T).reshape(-1, 2), np.arange(3 * len(t)).reshape(-1, 3), layer, col=c[t].reshape(-1, 3))

# ================================================================ balaustrada
def balustres(m, x, z0, z1, y0, y1, k, step, r=1.):
    """Fila a lo largo de Z: balustres torneados de 4 caras en rombo cuyas panzas casi se tocan (calado de rombos). y0, y1 sobre la rasante y(z) = -k (z - 14)."""
    n = max(1, round((z1 - z0) / step)); d = (z1 - z0) / n; prof = [(.085, 0), (.128, .34), (.05, .68), (.092, 1)] if not m.lod else [(0, -.22), (.145, .30), (0, 1.2)]; g = 4 if not m.lod else 3; th = np.arange(g + 1) * TAU / g  # LOD1: huso de tres caras con las puntas metidas en zocalo y pasamanos
    P, N, UV, F, C = [], [], [], [], []
    for i in range(n):
        zc = z0 + d * (i + .5); o = len(P); v = 1 + .05 * math.sin(i * 2.4 + x)
        for j, (rr, t) in enumerate(prof):
            for a in th:
                sx, sz = math.sin(a) * rr * .82, math.cos(a) * rr * r * d / .27; P.append((x + sx, y0 + (y1 - y0) * t - k * (zc + sz - 14), zc + sz)); N.append((math.sin(a), [.0, .1, -.1, 0][j] if not m.lod else 0, math.cos(a))); UV.append((a / TAU, t)); C.append(sh(GRIS, v * (.86 + .14 * t)))
        w = g + 1
        for j in range(len(prof) - 1):
            for a in range(g): b = o + j * w + a; F += [(b, b + 1, b + w + 1), (b, b + w + 1, b + w)] if not m.lod else [(b, b + w + 1, b + w)] if j == 0 else [(b, b + 1, b + w)]
    m.raw('U', P, N, UV, F, 'matte', col=np.array(C) * m.q(1, .85), ao=not m.lod)
def tirada(m, x, prof, z0, z1, k, col, n=1, closed=True, layer='stucco', **kw):
    """Perfil (dx, dy) antihorario visto desde +Z barrido en la rasante."""
    zs = np.linspace(z0, z1, n + 1); y = lambda z: -k * (z - 14); q = [*prof, prof[0]] if closed else prof; Q = []
    for a, b in zip(zs[:-1], zs[1:]): Q += [((x + p[0], p[1] + y(a), a), (x + r[0], r[1] + y(a), a), (x + r[0], r[1] + y(b), b), (x + p[0], p[1] + y(b), b)) for p, r in zip(q[:-1], q[1:])]
    pl(m, Q, layer, col, **kw)
CURB = [(.20, -.28), (.20, .10), (.165, .15), (-.165, .15), (-.20, .10), (-.20, -.28)]; CURB1 = [(.20, -.28), (.20, .15), (-.20, .15), (-.20, -.28)]
PASS = [(.13, .80), (.13, .84), (.22, .875), (.22, .945), (.15, 1.0), (-.15, 1.0), (-.22, .945), (-.22, .875), (-.13, .84), (-.13, .80)]; PASS1 = [(.20, .82), (.20, .99), (-.20, .99), (-.20, .82)]
def tram(m, x, z0, z1, k, step):  # zocalo + balustres + pasamanos
    n = m.q(2, 1); vc = lambda P: np.asarray(GRIS) * (1 + .05 * taca(P, x))[..., None]; vb = lambda P: np.asarray(BLANC) * (1 + .05 * taca(P, x + 2))[..., None]
    tirada(m, x, m.q(CURB, CURB1), z0, z1, k, vc, n, False, ao=not m.lod); tirada(m, x, m.q(PASS, PASS1), z0, z1, k, vb, n, ao=not m.lod);  # en LOD1 la AO de los extremos tiznaba el tramo entero
    balustres(m, x, z0, z1, .14, .83, k, step)
def pilar(m, x, z, y, h=1.12, lo=-.6, r=.25, col=GRIS):  # pilar cuadrado con basa y capitel; devuelve la cota de asiento
    e = r + .055
    p = [(e, lo), (e, .20), (r, .27), (r, h), (e, h + .05), (r + .115, h + .13), (r + .115, h + .21), (r - .02, h + .31)] if not m.lod else [(r + .02, lo), (r + .02, h + .03), (r + .115, h + .15), (r - .02, h + .31)]
    with m.at(x, y, z): motl(m, ng(4, 0), p, col=lambda P: np.asarray(col) * (np.where(P[..., 1] > h + .1, 1.13, 1.) * (1 + .05 * taca(P, x + z)))[..., None], closed=True, cap=True)
    if not m.lod:  # plafon en relieve
        with m.at(x, y, z):
            for i in range(4):
                with m.at(ry=i * math.pi / 2): bar(m, (-r * .62, r * .62), (.40, h - .14), (r - .01, r + .025), 'FLRUD', col=sh(BLANC, .97))
    return y + h + .31
def columna(m, x, y, z, H=2.75):  # fuste blanco con globo
    n = m.q(10, 5); t = lambda a: .16 + (H - .55 - .16) * a
    with m.at(x, y, z):
        if m.lod: m.lathe([(.18, -.02), (.115, H - .02)], n, 'matte', col=sh(BLANC, .95), ao=False); m.lathe([(.06, H - .04), (.21, H + .2), (.15, H + .44), (0, H + .56)], n, 'gloss', col=hexc('#fff3dc'), em=3, ao=False); return
        m.lathe([(.215, -.02), (.215, .07), (.165, .11), (.20, .17), (.20, .23), (.15, .29), (.165, .36), (.118, H - .28), (.15, H - .24), (.15, H - .19), (.105, H - .15), (.10, H - .05), (.15, H), (.15, H + .04), (.08, H + .05)], n, 'matte', col=BLANC)
        m.lathe([(.09, H + .04), (.185, H + .15), (.215, H + .28), (.17, H + .43), (.07, H + .53), (.028, H + .57), (0, H + .66)], n, 'gloss', col=hexc('#fff3dc'), em=3, ao=False)
def bola(m, x, y, z):  # remate de jarron y bola
    with m.at(x, y, z):
        if m.lod: m.lathe([(.12, -.02), (.06, .10), (.19, .30), (0, .52)], 5, 'matte', col=GRIS); return
        m.lathe([(.17, -.02), (.17, .04), (.07, .10), (.09, .15), (.185, .24), (.20, .34), (.15, .46), (.05, .52), (.045, .57), (0, .60)], 10, 'matte', col=BLANC)
def escala(m):
    K = 8.9 / 27; n = 52; dz, h = 27 / n, 8.9 / n; yr = lambda z: -K * (z - 14); X = m.q([6.9, 8.3, 12.7, 14.1], [6.9, 14.1]); T, R = [], []; ct, cr = [], []
    P0, P1 = hexc('#dcd2c1'), hexc('#b3a593')
    for i in range(n):
        z0, z1 = 14 + dz * i, 14 + dz * (i + 1); y = -h * (i + .5); yn = y - h if i < n - 1 else -11; v = 1 + .07 * math.sin(i * 1.9) * math.cos(i * .7)
        for j, (a, b) in enumerate(zip(X[:-1], X[1:])):
            e = lambda x: (.86 if min(x - 6.9, 14.1 - x) < .1 else 1.) * v; c = [sh(P0, e(a)), sh(P0, e(b)), sh(P0, e(b) * .86), sh(P0, e(a) * .86)]; w = .03 if not m.lod else 0
            T.append(((a, y, z1 + w), (b, y, z1 + w), (b, y, z0), (a, y, z0))); ct.append(c)
            if not m.lod: T.append(((a, y - .055, z1 + w), (b, y - .055, z1 + w), (b, y, z1 + w), (a, y, z1 + w))); ct.append([sh(P0, .97 * v)] * 4); R.append(((a, y - .055, z1), (b, y - .055, z1), (b, y - .055, z1 + w), (a, y - .055, z1 + w))); cr.append([sh(P1, .6)] * 4)
            R.append(((a, yn, z1), (b, yn, z1), (b, y - (.055 if not m.lod else 0), z1), (a, y - (.055 if not m.lod else 0), z1))); cr.append([sh(P1, .92 * v)] * 2 + [sh(P1, .78 * v)] * 2 if not m.lod else [sh(P1, .72 * v)] * 2 + [sh(P0, 1.05 * v)] * 2)
    for j, (a, b) in enumerate(zip(X[:-1], X[1:])): R.append(((a, -h / 2, 14), (b, -h / 2, 14), (b, 0, 14), (a, 0, 14))); cr.append([P1] * 4)
    pl(m, T, 'stucco', np.array(ct) * m.q(1, .94), ao=not m.lod); pl(m, R, 'stucco', np.array(cr) * m.q(1, .74), ao=not m.lod)
    # muros laterales: sillares bajo la rampa, mamposteria basta abajo
    ye, ze = -6.2, 14 + 6.2 / K
    for sx in (-1, 1):
        with m.at(10.5 + sx * 4.1, 0, 0, ry=sx * math.pi / 2):  # x local = -sx * z
            zz = lambda a, b, n: [-sx * z for z in np.linspace(a, b, n + 1)][::-sx if sx > 0 else 1]; Q, S = [], []; top = lambda x: yr(-sx * x) - .04; zb = lambda x: yr(-sx * x)
            L = zz(13.98, ze, m.q(6, 2)); L = sorted(L); nr = m.q(3, 1)
            for a, b in zip(L[:-1], L[1:]): Q += [((a, ye + (top(a) - ye) * i / nr, -.07), (b, ye + (top(b) - ye) * i / nr, -.07), (b, ye + (top(b) - ye) * (i + 1) / nr, -.07), (a, ye + (top(a) - ye) * (i + 1) / nr, -.07)) for i in range(nr)]
            pl(m, Q, 'tilefloor', lambda P: (A(.76, .95, .99) * (.95 + .09 * taca(P, 1) - .20 * np.exp(-np.maximum(top(P[..., 0]) - P[..., 1], 0) / .5))[..., None]), us=.66, vs=1.1, ao=False)  # hiladas de sillares, tenidas hacia el gris de la piedra
            L = sorted(zz(13.98, ze, m.q(5, 2)) + zz(ze, 41, m.q(3, 1))[0 if sx > 0 else 1:None if sx < 0 else -1]); L = sorted({round(a, 3) for a in L}); tp = lambda x: min(ye, yr(-sx * x) - .04); rows = m.q([0, .35, .7, 1], [0, 1])
            for a, b in zip(L[:-1], L[1:]): S += [((a, -11 + (tp(a) + 11) * i, 0), (b, -11 + (tp(b) + 11) * i, 0), (b, -11 + (tp(b) + 11) * j, 0), (a, -11 + (tp(a) + 11) * j, 0)) for i, j in zip(rows[:-1], rows[1:])]
            pl(m, S, 'masonry', patina((.93, .88, .755), base=-8.9, amp=.10, bh=1.6))
            a, b = sorted((-sx * 13.98, -sx * ze)); bar(m, (a, b), (ye - .02, ye + .09), (-.08, .0), 'FU', 'rock', sh(WHITE, .95))
    bar(m, (6.4, 14.6), (-11, 0), (13.98, 14), 'B', 'masonry', (.93, .88, .755)); [bar(m, x, (-11, -8.88), (40.8, 41.0), 'F', 'masonry', (.93, .88, .755)) for x in ((6.4, 6.95), (14.05, 14.6))]
    # balaustradas en tres tiradas
    st = .27 if not m.lod else .62
    for x in (6.70, 14.30):
        for a, b in ((14.62, 22.25), (23.35, 31.25), (31.85, 40.36)): tram(m, x, a, b, K, st)
        t = pilar(m, x, 14.32, 0, lo=-.9); columna(m, x, t, 14.32); t = pilar(m, x, 40.66, -8.9, lo=-.4); columna(m, x, t, 40.66); t = pilar(m, x, 31.55, yr(31.55), h=1.18, lo=-.5); bola(m, x, t, 31.55)
        with m.at(x, yr(22.8), 22.8):  # plafon ciego entre tiradas
            motl(m, rp(.25, .55), [(.03, -.45), (.03, .0), (0, .05), (0, 1.12), (.04, 1.16), (.04, 1.26), (-.04, 1.33)] if not m.lod else [(.02, -.45), (.02, 1.3)], col=GRIS, closed=True, cap=True, ao=False)
            if not m.lod:
                for s in (-1, 1): bar(m, (-.275, .275), (.0, 1.17), (s * .48 - .07, s * .48 + .07), 'LRFB', col=BLANC, ao=False)
                with m.at(ry=math.pi / 2): [bar(m, (-.32, .32), (.30, .95), sorted((s * .24, s * .272)), 'FLRUD' if s > 0 else 'BLRUD', col=sh(hexc('#e2d5bd'), 1)) for s in (-1, 1)]
def balustre(m):  # modulo horizontal de 3 m a lo largo de X
    with m.at(ry=math.pi / 2):
        if m.lod:
            for a, b, c, d, f, co in ((-1.5, 1.5, .86, 1.05, 'LRUFB', BLANC), (-1.5, 1.5, 0, .17, 'LRUFB', sh(GRIS, .95))): w = .22 if c > .5 else .2; bar(m, (-w, w), (c, d), (a, b), f, col=co, ao=False)
            [bar(m, (-.17, .17), (.17, .86), z, 'LR', col=sh(GRIS, .92), ao=False) for z in ((-1.5, -1.34), (1.34, 1.5))]
            Q = []; c = [sh(GRIS, k) for k in (.78, .78, 1., 1.)]  # seis balustres en punta, cada uno un triangulo por cara
            for i in range(6): z = -1.34 + .447 * (i + .5); Q += [((.05, .12, z + .19), (.05, .12, z - .19), (.02, 1.0, z), (.02, 1.0, z)), ((-.05, .12, z - .19), (-.05, .12, z + .19), (-.02, 1.0, z), (-.02, 1.0, z))]
            pl(m, Q, 'matte', np.array([c] * 12), ao=False); return
        with m.at(0, 0, -14):
            y = .05; tirada(m, 0, [(a, b + y if b > 0 else 0) for a, b in CURB], 12.66, 15.34, 0, GRIS, 2, False); tirada(m, 0, [(a, b + y) for a, b in PASS], 12.66, 15.34, 0, BLANC, 2); balustres(m, 0, 12.66, 15.34, .18, .88, 0, .27)
        for s in (-1, 1): motl(m, rp(.21, .085, (0, s * 1.395)), [(.02, 0), (.02, .17), (-.02, .21), (-.02, .86), (.02, .91), (.02, 1.0), (-.02, 1.05)], col=GRIS, closed=True, cap=True)

# ================================================================ farola del Passeig
def llum(m):
    """Colgante de una luz: el origen es el pomo del brazo."""
    if m.lod: m.lathe([(.225, -.54), (.285, -.37), (0, -.26)], 4, 'matte', col=hexc('#45484a'), sharp=9); m.lathe([(0, -.92), (.150, -.84), (.195, -.50)], 4, 'gloss', col=hexc('#ffe9c4'), em=5, ao=False, sharp=9); return
    n = 12; m.lathe([(.0, -.05), (.042, .01), (0, .07)], 4, 'matte', col=FERRO, sharp=9); m.tube([(0, 0, 0), (0, -.26, 0)], .021, 3, 'matte', caps=False, col=hexc('#5a4236')); m.lathe([(.022, -.29), (.066, -.205), (0, -.24)], 5, 'matte', col=hexc('#2b2725'))
    for pr, c, r in (([(.17, -.55), (.225, -.55), (.262, -.475)], '#363839', .5), ([(.262, -.475), (.245, -.425)], '#54575a', 9), ([(.235, -.43), (.05, -.27)], '#8d7f6b', 9)): m.lathe(pr, n, 'matte', col=hexc(c), sharp=r)
    Q, C = [], []; h = lambda i: (.105, .060, .078, .060)[i % 4]; K = lambda i: (1.45, .62, 1.05, .62)[i % 4]  # cresta calada: florones claros y huecos oscuros alternos
    for i in range(n):
        p = [A(math.sin(t * TAU / n) * r, y, math.cos(t * TAU / n) * r) for t, r, y in ((i, .240, -.445), (i + 1, .240, -.445), (i + 1, .280, -.435 + h(i + 1)), (i, .280, -.435 + h(i)))]; c = [sh(hexc('#606366'), k) for k in (.30, .30, K(i + 1), K(i))]; Q += [p, p[::-1]]; C += [c, c[::-1]]
    pl(m, Q, 'matte', np.array(C)); m.lathe([(0, -.93), (.105, -.905), (.175, -.82), (.195, -.70), (.19, -.53)], 12, 'gloss', col=hexc('#ffe9c4'), em=5, ao=False, sharp=9)
ARMS = ((0, 5.18, 1.02), (math.pi, 5.18, 1.02), (math.pi / 2 + .35, 4.42, .94), (-math.pi / 2 + .35, 4.42, .94))  # azimut desde +X, cota, vuelo
def fanal(m):
    c = FERRO; k = dict(layer='matte')
    if m.lod: m.lathe([(.25, 0), (.17, .5), (.155, 2.66), (.22, 2.80), (.15, 2.94), (.145, 4.0), (.21, 4.12), (.14, 4.25), (.12, 5.5), (0, 5.62)], 4, col=c, sharp=9, **k)
    else:
        n = 10; co = lambda f: sh(c, f)
        m.lathe([(.27, 0), (.27, .10), (.20, .18), (.225, .50), (.17, .60)], n, col=co(.85), **k)
        def estries(y0, y1, r0, r1, q=18):  # fuste acanalado: aristas claras y surcos hondos
            t = np.arange(q + 1) * TAU / q; p = lambda j, r, y: (r * (1 - .13 * (j % 2)) * math.sin(t[j]), y, r * (1 - .13 * (j % 2)) * math.cos(t[j]))
            pl(m, [(p(j, r0, y0), p(j + 1, r0, y0), p(j + 1, r1, y1), p(j, r1, y1)) for j in range(q)], 'matte', np.array([[co(.75 if i % 2 else 1.3) for i in (j, j + 1, j + 1, j)] for j in range(q)]))
        llis = lambda a, b, r0, r1: m.lathe([(r0, a), (r1, b)], n, col=co(1.), **k)
        def anella(y, r, r0): m.lathe([(r0, y - .125), (r * .96, y - .06), (r * .96, y + .06), (r0 * .9, y + .12)], n, col=co(1.25), sharp=9, **k)
        llis(.60, 1.42, .172, .168); anella(1.50, .235, .168); estries(1.58, 2.72, .178, .168); anella(2.80, .225, .16); estries(2.88, 4.02, .165, .155); anella(4.12, .215, .148); llis(4.2, 5.44, .165, .155)
        m.lathe([(.155, 5.44), (.10, 5.56), (0, 5.62)], n, col=co(1.), **k)

    for a, y, L in ARMS:
        with m.at(0, y, 0, ry=a):
            q = A(m.q(.11, .05), 0, 0), A(L, .16, 0)
            if m.lod: m.tube([q[0], q[1], (L, -.12, 0)], .032, 3, caps=False, col=c, ao=False, **k)
            else: m.tube([q[0] * (1 - i) + q[1] * i for i in (0, .12, 1)], [.060, .036, .036], 4, caps=False, col=co(1.1), **k)
            with m.at(L, .16, 0): llum(m)

# ================================================================ ayuntamiento
SAL, SALM, OCRE = hexc('#ecba95'), hexc('#d39c78'), hexc('#d6b45c')
def torreta(m, x, z, r, y0, y1, az, rings=(5.27, 6.06), cor=12.3):
    """Torreta octogonal: abajo solo las caras que asoman (centradas en el azimut az, en octavos), arriba entera y con corona."""
    n = 8 if not m.lod else 5; p = [(r, y0)]; q = ng(n, .01, (x, z)); co = patina(sh(SAL, .97), (cor,), .9 if y0 < 1 else None, amp=.05, reg=.16, s=x)
    if not m.lod:
        for y, a, b in zip(rings, (.12, .06), (.08, .05)): p += [(r, y - a), (r + b, y), (r, y + a)]
    if m.lod: motl(m, q, [*p, (r, cor), (r + .1, cor + .25), (r - .07, cor + .4), (r + .02, y1)], col=co, closed=True, cap=True); return
    # caras: la i va del vertice i al i+1 y mira al octavo i+1
    motl(m, [q[(az - 3 + i) % 8] for i in range(6)], [*p, (r, cor - .05), (r + .14, cor + .22)], col=co); y0 < 1 and motl(m, [q[(az - 3 + i) % 8] for i in range(6)], [(r + .09, 0), (r + .09, .86), (r - .01, .97)], col=PEDRA); motl(m, q, [(r + .14, cor + .22), (r + .14, cor + .36), (r - .07, cor + .42), (r - .07, y1 - .38), (r + .07, y1 - .2), (r + .07, y1 - .02), (r - .1, y1 + .06)], col=lambda P: co(P) * 1.02, closed=True, cap=True)
    if r != .40:  # en esquina saliente se ven 270 grados: cierra las medias caras hasta los dos muros
        c = lambda i, r: (x + r / (1 if i % 1 == 0 else math.cos(TAU / 16)) * math.sin(i * TAU / 8), z + r / (1 if i % 1 == 0 else math.cos(TAU / 16)) * math.cos(i * TAU / 8))
        for r_, a0, a1, co_ in ([(r, .9, cor + .1, co), (r + .09, 0, .9, PEDRA)] if y0 < 1 else [(r, y0, cor + .1, co)]):
            pl(m, [((c(a, r_)[0], a0, c(a, r_)[1]), (c(b, r_)[0], a0, c(b, r_)[1]), (c(b, r_)[0], a1, c(b, r_)[1]), (c(a, r_)[0], a1, c(a, r_)[1])) for a, b in ((az + 2, az + 2.5), (az + 2.5, az + 3), (az - 3, az - 2.5), (az - 2.5, az - 2))], col=co_, ao=False)
def ampit(m, x0, x1, y, z, h=.82, u=.62):
    """Antepecho calado de aspas con flor central, entre x0 y x1, en z; dos caras."""
    n = max(1, round((x1 - x0) / (u if not m.lod else u * 3))); w = (x1 - x0) / n; c0, c1 = y + .13, y + h - .13; t = .055
    bar(m, (x0, x1), (y, c0), (z - .09, z + .09), 'FBU' if not m.lod else 'FB', col=SALM); bar(m, (x0, x1), (c1, y + h), (z - .11, z + .11), 'FBUD' if not m.lod else 'FBU', col=sh(SALM, 1.08))
    for i in range(n):
        a, b = x0 + w * i, x0 + w * (i + 1); Q = []
        for (xa, ya, xb, yb) in ((a, c0, b, c1), (b, c0, a, c1)):
            d = nrm(A(xb - xa, yb - ya)); o = A(-d[1], d[0]) * (t if not m.lod else .10); p = [A(xa, ya) - o, A(xb, yb) - o, A(xb, yb) + o, A(xa, ya) + o]
            for s in (1, -1): Q.append([(*k_, z + s * .05) for k_ in (p if s > 0 else p[::-1])])
            if not m.lod: Q += [((*p[3], z + .05), (*p[2], z + .05), (*p[2], z - .05), (*p[3], z - .05))]
        pl(m, Q, 'stucco', sh(SALM, 1.02))
        if not m.lod: extr(m, rombe((a + b) / 2, (c0 + c1) / 2, .15), z - .065, z + .065, col=sh(SAL, 1.04), f='FB')
    if not m.lod: [bar(m, (x0 + (x1 - x0) * i - .06, x0 + (x1 - x0) * i + .06), (c0, c1), (z - .08, z + .08), 'FBLR', col=SAL) for i in ((0, .5, 1) if x1 - x0 > 3 else (0, 1))]
def fris(m, x0, x1, y0, y1, z, u=.58, col=SALM):
    """Arquillos ciegos: banda que vuela .09 con el borde inferior en arcos apuntados."""
    n = max(1, round((x1 - x0) / u)); w = (x1 - x0) / n; v = .09
    if m.lod: bar(m, (x0, x1), ((y0 + y1) / 2 + .04, y1), (z, z + v), 'FD', col=sh(col, .97)); return
    Q, S = [], []; h = y1 - y0; pts = [(.13, 0), (.17, .42), (.5, .78), (.83, .42), (.87, 0)]
    for i in range(n):
        q = [(x0 + w * (i + a), y0 + h * b) for a, b in pts]; a, b = x0 + w * i, x0 + w * (i + 1); f = lambda *p: [(*k_, z + v) for k_ in p]
        Q += [f((a, y0), q[0], q[1], (a, y1)), f(q[1], q[2], ((a + b) / 2, y1), (a, y1)), f(q[2], q[3], (b, y1), ((a + b) / 2, y1)), f(q[4], (b, y0), (b, y1), q[3])]
        S += [((*q[j + 1], z + v), (*q[j], z + v), (*q[j], z), (*q[j + 1], z)) for j in (0, 1, 2, 3)]

    pl(m, Q, 'stucco', lambda P: np.asarray(col) * (1 + .05 * taca(P))[..., None]); pl(m, S, 'stucco', sh(col, .8))
def guardapols(m, x, y, w, z, d=.62, flor=True):
    """Guardapolvo quebrado: barra con conopio en el centro, bajantes con ménsula y rombo encima."""
    c = sh(SALM, 1.0); h = w / 2
    if m.lod: bar(m, (x - h, x + h), (y, y + .12), (z, z + .07), 'FU', col=c); [bar(m, (x + s * h - .06, x + s * h + .06), (y - d, y), (z, z + .05), 'F', col=c) for s in (-1, 1)]; return
    [bar(m, sorted((x + s * h, x + s * .26)), (y, y + .11), (z, z + .11), 'FUD', col=c) for s in (-1, 1)]; v = z + .11; T = [(x - .27, y), (x - .27, y + .11), (x, y + .27), (x, y + .42), (x + .27, y), (x + .27, y + .11)]  # conopio
    pl(m, [((*T[0], v), (*T[2], v), (*T[3], v), (*T[1], v)), ((*T[2], v), (*T[4], v), (*T[5], v), (*T[3], v)), ((*T[1], v), (*T[3], v), (*T[3], z), (*T[1], z)), ((*T[3], v), (*T[5], v), (*T[5], z), (*T[3], z)), ((*T[0], z), (*T[2], z), (*T[2], v), (*T[0], v)), ((*T[2], z), (*T[4], z), (*T[4], v), (*T[2], v))], col=c)
    for s in (-1, 1): a = x + s * h; bar(m, (a - .055, a + .055), (y - d, y), (z, z + .08), 'FLR', col=c); extr(m, rombe(a, y - d - .03, .12, .8), z, z + .12, col=sh(c, 1.05), f='FS')
    if flor: extr(m, rombe(x, y + .66, .20), z, z + .07, col=sh(c, 1.06), f='FS'); extr(m, rombe(x, y + .66, .09), z + .07, z + .072, col=sh(c, .72), f='F')
def finestra(m, x, y0, y1, w, z, nx=1, ny=2, dep=.26, sill=True, em=0, rec=True):  # marco de estuco, carpinteria y alfeizar de un hueco ya abierto
    a, b = x - w / 2, x + w / 2; fusteria(m, a, b, y0, y1, z - dep + .01, nx, ny)
    if m.lod: return
    if rec: [bar(m, sorted((x + s * w / 2, x + s * (w / 2 + .09))), (y0, y1), (z, z + .05), 'FR' if s > 0 else 'FL', col=SALM) for s in (-1, 1)]; bar(m, (a - .09, b + .09), (y1, y1 + .10), (z, z + .05), 'FUD', col=SALM)
    if sill: bar(m, (a - .14, b + .14), (y0 - .09, y0), (z, z + .12), 'FUD', col=sh(SALM, 1.05))
def ajuntament(m):
    XB, ZL, ZC, ZB = 10., 4.2, 5.0, -5.; Y1, Y2, YC = 5.27, 6.06, 12.3; w0 = patina(SAL, (Y1 - .1, YC - .6), .9, amp=.05, reg=.16, s=1); hi = m.lod == 0; dark = [VIDRE, hexc('#232a2c'), hexc('#2c2a26')]
    ys = [0, 1.0, 4.75, 5.2, 5.45, 6.0, 11.2, 11.65, 12.35] if hi else [0, 5.15, 12.35]
    imp = [(0, Y1 - .13), (.10, Y1 - .05), (.10, Y1 + .06), (0, Y1 + .12)] if hi else [(0, Y1 - .12), (.09, Y1), (0, Y1 + .1)]; imp2 = [(0, Y2 - .05), (.07, Y2), (.07, Y2 + .05), (0, Y2 + .09)] if hi else None
    corn = [(0, YC - .06), (.12, YC + .0), (.14, YC + .12), (.26, YC + .20), (.26, YC + .32), (-.12, YC + .42)] if hi else [(0, YC - .05), (.24, YC + .2), (.24, YC + .32), (-.12, YC + .42)]
    # --- cuerpos laterales del frente
    for s in (-1, 1):
        cx = s * 7.3; X = [cx - 2.75, cx + 2.75]
        with m.at(0, 0, ZL):
            H = [(cx - .62, cx + .62, 1.25, 3.85), (cx - .62, cx + .62, Y2 + .09, 8.75), (cx - .5, cx + .5, 10.3, 11.25)]; pano(m, X, ys, H, col=w0, rcol=sh(SAL, .86), dep=.26, pane=dark[s])
            for (a, b, c, d), nx, ny in zip(H, (1, 2, 1), (3, 3, 0)): finestra(m, cx, c, d, b - a, 0, 1, ny, sill=c < 5 or c > 9)
            bar(m, (cx - .56, cx + .56), (1.32, 3.78), (-.245, -.235), 'F', 'canvas', (.80, .78, .72)); hi or [bar(m, a, b, (-.235, -.23), 'F', 'matte', sh(FUSTA, .35)) for a, b in (((cx - .04, cx + .04), (1.32, 3.78)), ((cx - .56, cx + .56), (2.9, 2.98)))]  # visillos
            guardapols(m, cx, 4.18, 2.0, 0); guardapols(m, cx, 9.05, 2.0, 0)
            if hi: bar(m, (cx - .62, cx + .62), (5.40, 6.0), (0, .012), 'F', 'gloss', sh(SALM, .35))
            ampit(m, cx - .62, cx + .62, 5.36, .05, .72, .62)
            fris(m, X[0] + (.62 if s < 0 else .1), X[1] - (.62 if s > 0 else .1), 11.62, YC - .04, 0)
            ampit(m, cx - 2.2 - s * .1, cx + 2.2 - s * .1, YC + .40, -.12)
    P = [(XB - 5.45, ZL), (XB, ZL), (XB, ZB), (-XB, ZB), (-XB, ZL), (5.45 - XB, ZL)]; motl(m, P, imp, col=SALM); motl(m, P, corn, col=sh(SALM, 1.05)); imp2 and motl(m, P, imp2, col=SALM); motl(m, P, [(.10, 0), (.10, .82), (0, .92)], 'stucco', col=PEDRA)  # impostas, cornisa y zocalo de una vez
    # --- flancos: tramo noble con arquillos y tramo de servicio
    for s in (-1, 1):
        with m.at(s * XB, 0, 0, ry=s * math.pi / 2):  # x local = -s z
            f = lambda z: -s * z; a, c, b = sorted((f(ZL), f(.4), f(ZB))); X = [a, c, b]; H = []
            for zc in (-1.4, -3.6): x = f(zc); H += [(x - .5, x + .5, 1.3, 3.6), (x - .5, x + .5, Y2 + .3, 8.5), (x - .4, x + .4, 10.3, 11.25)]
            pano(m, X, [0, 1.0, 4.75, 5.2, 5.45, 11.65, 12.35] if hi else ys, H if hi else [], col=patina(SAL, (Y1 - .1, YC - .6), .9, amp=.05, reg=.16, s=3 + s), rcol=sh(SAL, .84), dep=.24, pane=dark[1])
            for h in H: finestra(m, (h[0] + h[1]) / 2, h[2], h[3], h[1] - h[0], 0, 1, 2 if h[2] < 9 else 0, dep=.24) if hi else vid(m, *h, .03)
            for zc in (-1.4, -3.6): guardapols(m, f(zc), 8.85, 1.6, 0, .55, False)
            n = sorted((f(ZL - .6), f(.4 + .5))); r = sorted((f(.4 - .5), f(ZB + .1))); fris(m, *n, 11.62, YC - .04, 0); fris(m, *r, 11.62, YC - .04, 0); ampit(m, *n, YC + .40, -.12)
            bar(m, r, (YC + .38, YC + .75), (-.3, -.02), 'FBU', col=SAL, ao=False)
        torreta(m, s * XB, ZL, .62, 0, 14.45, s % 8); torreta(m, s * XB, .4, .40, 0, 13.95, 2 * s % 8)
    # --- trasera
    with m.at(0, 0, ZB, ry=math.pi):
        H = [(x - .55, x + .55, a, b) for x in (-6.6, -2.2, 2.2, 6.6) for a, b in ((1.4, 3.5), (6.35, 8.4), (10.3, 11.25))]; pano(m, [-XB, XB], [0, 1.0, 4.75, 5.2, 11.65, 12.35] if hi else [0, 12.35], H if hi else [], col=patina(SAL, (YC - .1,), .9, s=7), rcol=sh(SAL, .84), dep=.2, pane=dark[2])
        for i, h in enumerate(H):  # persianas enrollables a media altura, cada una a la suya
            y = h[2] + (h[3] - h[2]) * (.0, .55, .35, .62, 1, .30, 0, .5, .7, .45, .62, .2)[i]
            if hi: finestra(m, (h[0] + h[1]) / 2, h[2], h[3], 1.1, 0, 1, 1, dep=.2, rec=False)
            elif y > h[2]: vid(m, h[0], h[1], h[2], y, .03)
            if y < h[3]: bar(m, h[:2], (y, h[3]), (-.13, -.12) if hi else (0, .03), 'F', 'louver', hexc('#8f6d52'), ao=False)
        bar(m, (-XB, XB), (YC + .38, YC + .75), (-.3, -.02), 'FBUR', col=SAL, ao=False)
    bar(m, (-XB, XB), (12, 12.6), (ZB, ZL), 'U', 'tilefloor', (.9, .85, .8))  # azotea
    # --- cuerpo central
    XC, YA, YT = 4.75, 11.75, 12.95; ax = (-2.75, 0, 2.75); wc = patina(sh(SAL, 1.02), (4.95, 10.55, 12.7), .9, amp=.05, reg=.15, s=5); aw = (-3.3, -1.65, 0, 1.65, 3.3)
    with m.at(0, 0, ZC):
        pano(m, [-XC, XC], [.07, 4.2, 5.2], [(x - 1.12, x + 1.12, .07, 2.8, 'a') for x in ax], col=patina(sh(SAL, 1.02), (5.1,), .9, amp=.05, reg=.42, s=5), rcol=sh(OCRE, .95), dep=.55, pane=None, n=12)
        H = [(x - .58, x + .58, 5.32, 8.15) for x in ax]; G = [(x - .40, x + .40, 10.75, 11.72, 'a') for x in aw]
        pano(m, [-XC, XC], [5.2, 9.9, 10.6] if hi else [5.2, 10.6], H, col=wc, rcol=sh(SAL, .85), dep=.28, pane=dark[0]); hi or [extr(m, [(x + .4, 10.75), (x + .4, 11.72), (x + .24, 12.05), (x - .24, 12.05), (x - .4, 11.72), (x - .4, 10.75)], 0, .03, 'matte', lambda P: cel(VIDRE, (P[..., 1] - 10.75) / 1.37 * .28), f='F', ao=False) for x in aw]; pano(m, [-XC, XC], [10.6, 12.4, 13.0] if hi else [10.6, 13.0], G if hi else [], col=wc, rcol=sh(SAL, .8), dep=.28, pane=dark[1], n=8)
        for x in ax: finestra(m, x, 5.32, 8.15, 1.16, 0, 1, 2, .28, False); guardapols(m, x, 8.45, 1.9, 0, .7, False)
        for x in aw:
            finestra(m, x, 10.75, 11.72, .8, 0, 1, 1, .28, False, rec=False)
            if hi: t = np.linspace(0, np.pi, 7); m.tube([(x + .47 * math.cos(i), 11.72 + .47 * math.sin(i), .02) for i in t], .055, 4, 'stucco', caps=False, col=SALM)
        # placa con el escudo en rombo y dos rombos en relieve
        bar(m, (-.92, .92), (9.15, 10.12), (0, .07), 'FLRUD', col=SALM); bar(m, (-.80, .80), (9.26, 10.01), (.06, .095), 'FLRUD' if hi else 'F', 'stucco', hexc('#f0ece2')); extr(m, rombe(0, 9.635, .36), .08, .13, col=hexc('#d9a62e'), f='FS' if hi else 'F')
        if hi:
            [bar(m, (a - .03, a + .03), (9.635 - .24 + abs(a), 9.635 + .24 - abs(a)), (.12, .145), 'F', col=hexc('#b3202a')) for a in (-.14, 0, .14)]; [bar(m, (a - .22, a + .22), (9.6 + b, 9.66 + b), (.09, .102), 'F', col=hexc('#33506e')) for a in (-.52, .52) for b in (-.08, .08)]
            [extr(m, rombe(a, b, .13), 0, .10, col=sh(SALM, 1.06), f='FS') for a, b in ((-1.0, 9.15), (1.0, 9.15), (-1.0, 10.12), (1.0, 10.12), (0, 10.30), (-.45, 10.18), (.45, 10.18), (0, 9.0))]
        for x in (-2.35, 2.35):
            extr(m, rombe(x, 9.72, .46), 0, .08, col=SALM, f='FS' if hi else 'F')
            if hi: extr(m, rombe(x, 9.72, .32), .08, .115, col=sh(SALM, .78), f='FS'); extr(m, rombe(x, 9.72, .14), .10, .15, col=SAL, f='FS'); [extr(m, rombe(x + a, 9.72 + b, .10), 0, .09, col=sh(SALM, 1.06), f='FS') for a, b in ((.53, 0), (-.53, 0), (0, .53), (0, -.53))]
        P = [(-XC, 0), (XC, 0)]; motl(m, P, [(0, 10.45), (.10, 10.52), (.10, 10.60), (0, 10.66)] if hi else [(0, 10.45), (.09, 10.55), (0, 10.66)], col=SALM); fris(m, -XC + .4, XC - .4, 12.42, 12.78, 0, .44)
        motl(m, P, [(0, 12.76), (.12, 12.84), (.12, 12.96), (0, 13.02)], col=sh(SALM, 1.06))
        # cresteria escalonada
        def tros(a, b, y): bar(m, (a, b), (12.9, y), (-.34, -.02), 'FB', col=lambda P: np.asarray(SAL) * (1 + .06 * taca(P))[..., None]); bar(m, (a - .03, b + .03), (y if hi else y - .06, y + .09), (-.38, .03), 'FBLRUD' if hi else 'FBU', col=SALM)
        tros(-XC + .3, -2.6, 13.38); tros(2.6, XC - .3, 13.38); tros(-2.6, -.86, 13.72); tros(.86, 2.6, 13.72)
        for s in (-1, 1): bar(m, sorted((s * 2.6, s * 2.601)), (13.38, 13.74), (-.34, -.02), 'R' if s > 0 else 'L', col=SAL)
        C = [(.88, 12.9), (.88, 14.35), (.72, 14.62), (.40, 14.78), (.34, 15.0), (0, 15.16), (-.34, 15.0), (-.40, 14.78), (-.72, 14.62), (-.88, 14.35), (-.88, 12.9)] if hi else [(.88, 12.9), (.88, 14.35), (.4, 14.8), (0, 15.16), (-.4, 14.8), (-.88, 14.35), (-.88, 12.9)]; extr(m, C, -.42, .04, col=sh(SAL, 1.02))
        with m.at(0, 14.02, .04, rx=math.pi / 2):
            m.lathe([(.50, 0), (.50, .06), (.42, .10), (.38, .04)], m.q(16, 8), 'stucco', col=SALM) if hi else 0; m.lathe([(.44, .035), (0, .036)], m.q(16, 8), 'stucco', col=hexc('#efe3cc'), sharp=9)
            if hi: [m.box((math.sin(i * TAU / 12) * .31, .045, math.cos(i * TAU / 12) * .31), (.045, .012, .045), 'matte', ch=0, faces='Y', col=NEGRE) for i in range(0, 12, 3)]; m.rod((0, .055, 0), (.14, .055, -.10), .012, 3, 'matte', caps=False, col=NEGRE); m.rod((0, .055, 0), (-.05, .055, -.26), .010, 3, 'matte', caps=False, col=NEGRE)
        for x, y in ((-4.0, 13.47), (-3.25, 13.47), (-1.8, 13.81), (1.8, 13.81), (3.25, 13.47), (4.0, 13.47)):  # merlones
            h = .62 if abs(x) in (1.8, 3.25) else .36
            if not hi: h > .5 and bar(m, (x - .16, x + .16), (y, y + h * .9), (-.30, -.06), 'FBU', col=SALM); continue
            extr(m, [(x + .17, y), (x + .17, y + h * .7), (x, y + h), (x - .17, y + h * .7), (x - .17, y)], -.30, -.06, col=sh(SALM, 1.08), f='FBS')
        # balcon corrido sobre mensulas
        bar(m, (-4.72, 4.72), (5.02, 5.10), (0, 1.36), 'D', 'concrete', (.75, .70, .64)); motl(m, [(-4.72, 0), (-4.72, 1.36), (4.72, 1.36), (4.72, 0)], [(0, 5.02), (.06, 5.10), (.06, 5.22), (.0, 5.30), (-.25, 5.30)] if hi else [(0, 5.02), (.05, 5.16), (0, 5.30), (-.3, 5.30)], col=sh(SALM, 1.04)); bar(m, (-4.72, 4.72), (5.2, 5.29), (0, 1.36), 'U', 'tilefloor')
        ampit(m, -4.55, 4.55, 5.30, 1.22, .95, .70)
        for s in (-1, 1):
            with m.at(s * 4.58, 0, 0, ry=math.pi / 2): ampit(m, -1.18, -.05, 5.30, 0, .95, .62)
        for x in (-4.2, -1.38, 1.38, 4.2):
            with m.at(x, 0, 0, ry=-math.pi / 2): extr(m, [(0, 3.95), (.20, 4.05), (.24, 4.30), (.50, 4.42), (.54, 4.66), (.98, 4.76), (1.04, 5.03), (0, 5.03)] if hi else [(0, 4.0), (.5, 4.45), (1.04, 5.03), (0, 5.03)], -.17, .17, col=sh(SALM, 1.03))
        # porche: pilares de piedra, arquivoltas ocres, rejas y fondo
        for x, w in ((-4.31, .44), (-1.375, .26), (1.375, .26), (4.31, .44)):
            motl(m, rp(w, .30, (x, -.28)), [(.06, 0), (.06, .32), (.01, .38), (.01, 2.52), (.07, 2.58), (.07, 2.72), (.02, 2.82)] if hi else [(.02, 0), (.03, 2.8)], col=patina(PEDRA, (2.55,), .1, amp=.08, bc=(.86, .82, .76), bh=.6, f=2.), closed=True, cap=hi)
        for x in ax:
            n = m.q(12, 6); t = np.linspace(0, np.pi, n + 1)
            for a, b in zip(t[:-1], t[1:]): p = lambda r, i, z: (x + r * math.cos(i), 2.8 + r * math.sin(i), z); ro = 1.38; pl(m, [(p(1.12, a, .05), p(ro, a, .05), p(ro, b, .05), p(1.12, b, .05)), *([(p(ro, a, .05), p(ro, a, 0), p(ro, b, 0), p(ro, b, .05)), (p(1.12, a, 0), p(1.12, a, .05), p(1.12, b, .05), p(1.12, b, 0))] if hi else [])], 'stucco', OCRE)
            nb = m.q(9, 4); k = dict(layer='paintmetal', col=NEGRE, caps=False)
            for i in range(nb): u = -1.0 + 2.0 * i / (nb - 1); yt = 3.05 + .45 * (1 - abs(u)); m.rod((x + u, .1, -.36), (x + u, yt, -.36), .018, 3, r2=.004, **k) if hi else bar(m, (x + u - .025, x + u + .025), (.1, yt), (-.37, -.36), 'F', 'paintmetal', NEGRE)
            for y in m.q((.22, 1.25, 2.75), (.22, 2.75)): bar(m, (x - 1.1, x + 1.1), (y, y + .05), (-.38, -.34), 'FBUD' if hi else 'F', 'paintmetal', NEGRE)
        B = [((-4.6, .1, -2.7), (4.6, .1, -2.7), (4.6, 4.9, -2.7), (-4.6, 4.9, -2.7)), ((-4.6, .1, -.5), (-4.6, .1, -2.7), (-4.6, 4.9, -2.7), (-4.6, 4.9, -.5)), ((4.6, .1, -2.7), (4.6, .1, -.5), (4.6, 4.9, -.5), (4.6, 4.9, -2.7)), ((-4.6, 4.2, -2.7), (4.6, 4.2, -2.7), (4.6, 4.2, -.4), (-4.6, 4.2, -.4))]
        pl(m, B, 'stucco', sh(OCRE, .5)); bar(m, (-4.6, 4.6), (0, .1), (-2.7, .14), 'UF', 'tilefloor', (.9, .88, .85)); [bar(m, (x - .75, x + .75), (.1, 3.0), (-2.70, -2.62), 'FLRU' if hi else 'F', 'planks', sh(FUSTA, .7)) for x in ax]
        with m.at(0, 3.62, -1.4): m.lathe([(0, -.16), (.13, -.08), (.13, .08), (0, .18)], m.q(6, 3), 'gloss', col=hexc('#ffd9a0'), em=4, ao=False)
        for s in (-1, 1):  # faroles de pared
            with m.at(s * 4.28, 3.42, .06):
                if hi: m.tube([(0, 0, .0), (0, -.12, .28), (0, .05, .42)], .02, 4, 'paintmetal', col=NEGRE)
                m.lathe([(.03, .05), (.15, .40)], 4, 'gloss', col=hexc('#ffe2b0'), em=2.5, ao=False) if not hi else 0
                if hi:
                    with m.at(0, 0, .42): m.lathe([(.05, .05), (.115, .33)], 6, 'gloss', col=hexc('#ffe2b0'), em=2.5, ao=False); m.lathe([(.15, .33), (.05, .47), (0, .55)], 6, 'paintmetal', col=NEGRE)
    for s in (-1, 1): q = ((s * XC, 0, ZL), (s * XC, 0, ZC), (s * XC, 13.0, ZC), (s * XC, 13.0, ZL)); pl(m, [q if s < 0 else (q[1], q[0], q[3], q[2])], col=wc); torreta(m, s * XC, ZC - .05, .36, 5.3, 14.5, s % 8, rings=(6.06, 10.55), cor=12.72)
    motl(m, [(-XC, ZL), (-XC, ZC), (XC, ZC), (XC, ZL)], [(.10, 0), (.10, .10), (0, .10)], 'stucco', col=PEDRA) if hi else 0
    bar(m, (-XC, XC), (12.2, 13.0), (.8, ZC - .3), 'UBLR', 'stucco', sh(SAL, .92))
    # mastil con bandera y antenas
    m.rod((0, 15.1, ZC - .2), (0, 18.6, ZC - .2), .035, m.q(5, 3), 'steel', col=WHITE); m.ball((0, 18.64, ZC - .2), .07, 5, 3, 'gloss', col=hexc('#d9a62e')) if hi else 0
    nc, r = m.q(4, 1), hexc('#c2202c'); g = hexc('#f2b61e')
    for i in range(9):
        y0, y1 = 17.2 + i * .14, 17.2 + (i + 1) * .14; X = np.linspace(0, 1.75, nc + 1); w = np.array([[x / 1.75 * .9 for x in X]] * 2); G = [[(.04 + x * .92, y - x * .16, ZC - .2 + .10 * math.sin(x * 3.4)) for x in X] for y in (y0, y1)]
        m.grid(G, 'canvas', double=True, col=r if i % 2 else g, wind=w, ao=False)
    if hi: [m.rod((x, 12.6, z), (x, 12.6 + h, z), .02, 3, 'steel', caps=False) for x, z, h in ((-1.6, 1.4, 3.6), (6.4, 1.0, 4.8), (7.2, -1.5, 3.2))]; bar(m, (2.4, 4.6), (12.6, 14.1), (-3.8, -1.8), 'FBLRU', col=sh(SAL, .95))

# ================================================================ ermita de Sant Sebastia
CAL, CALB, TEU = hexc('#fdfcf8'), hexc('#b9c1c8'), A(.50, .37, .25)
def teulada(m, xr, yr, xe, ye, z0, z1, gr=.12, over=0.):
    """Vertiente de teja vieja, tostada, del caballete (xr, yr) al alero (xe, ye), entre z0 (detras) y z1; con canto y reverso."""
    s = 1 if xe > xr else -1; n = m.q(3, 1); Q = []; zs = np.linspace(z0, z1, n + 1); g = A(0, -gr, 0); e, r = (lambda z: A(xe, ye, z)), (lambda z: A(xr, yr, z))
    for a, b in zip(zs[:-1], zs[1:]): q = (e(b), e(a), r(a), r(b)); Q.append(q if s > 0 else (e(a), e(b), r(b), r(a)))
    pl(m, Q, 'planks', lambda P: A(1., .93, .88) * (m.q(.62, .98) * (1 + .10 * taca(P, 2, 1.7)))[..., None], us=.78); a, b = z0, z1
    if not m.lod:  # cobijas en relieve, tres hiladas que montan una sobre otra, cada una de su tono
        o = .425; d = r(0) - e(0); up = nrm(A(-d[1] * s, d[0] * s, 0)); up = up if up[1] > 0 else -up; u = nrm(d); w = .085; t = np.linspace(0, np.pi, 4); N = [[up * math.sin(q) + A(0, 0, math.cos(q)) for q in t]] * 2
        for i in range(math.ceil(a / o), math.floor(b / o) + 1):
            z = min(b - .1, max(a + .1, i * o))
            T = [0, 1 / 3 + .09 * math.sin(i * 5.1 + xe), 2 / 3 + .09 * math.sin(i * 7.7 + xe), 1]
            for h in range(3):
                P = [[c + up * w * math.sin(q) * k_ + A(0, 0, w * math.cos(q)) * k_ for q in t] for c, k_ in ((e(z) + d * (T[h] - .02), 1.22), (e(z) + d * min(1, T[h + 1] + .01), .86))]; v = .5 + .5 * math.sin(i * 12.9 + h * 4.7 + xe); col = TEU * (.80 + .34 * v) * A(1, 1 - .10 * (v > .8), 1 - .16 * (v > .8))
                m.grid(P, 'stucco_worn', N=N, flip=np.cross(P[0][1] - P[0][0], P[1][0] - P[0][0]) @ up < 0, col=col)
                if h == 0: pl(m, [[P[0][j] for j in ((0, 1, 2, 3) if s > 0 else (3, 2, 1, 0))]], 'stucco_worn', col * .55)
    C = [(e(b) + g, e(a) + g, e(a), e(b)), (e(b) + g, e(b), r(b), r(b) + g), (e(a) + g, r(a) + g, r(a), e(a)), (e(a) + g, e(b) + g, r(b) + g, r(a) + g)]; pl(m, C if s > 0 else [c[::-1] for c in C], 'stucco_worn', TEU * .8)
def cos_blanc(m, x, y, z, f, top=True):  # volumen encalado; f = caras (F, B, R, L)
    ys = [y[0], 0, .9, y[1] - .6, y[1]] if m.lod == 0 else y; c = patina(CAL, (y[1],) if top else (), -.4, amp=.03, reg=.26, bc=(.93, .89, .82), bh=1.3) if m.lod == 0 else sh(CAL, .97)
    for k_, ry, a, b, d in (('F', 0, x[0], x[1], z[1]), ('B', math.pi, -x[1], -x[0], -z[0]), ('R', math.pi / 2, -z[1], -z[0], x[1]), ('L', -math.pi / 2, z[0], z[1], -x[0])):
        if k_ in f:
            with m.at(ry=ry): pano(m, [a, b], ys, z=d, col=c)
def ermita(m):
    hi = m.lod == 0; ZF = 5.; PV = hexc('#c9c3b6'); f = lambda x: 6.0 + 2.3 * np.clip((4.05 - abs(x)) / 3.4, 0, 1) ** 1.12; HT = 3.6; cal = patina(CAL, base=-.4, amp=.03, reg=.12, bc=(.93, .89, .82), bh=1.3) if hi else sh(CAL, .97); cx = [0, .65, 1.4, 2.4, 3.3, 4.05, 4.5] if hi else [0, .65, 2.2, 4.05, 4.5]; X = sorted({-x for x in cx} | set(cx))
    # fachada con remate curvo
    with m.at(0, 0, ZF):
        h = [(-.85, .85, .0, 2.25, 'a')]; pano(m, X, [-3, 0, 1.0, 6.0] if hi else [-3, 6.0], h, col=cal, rcol=hexc('#d9cdb6'), dep=.32, pane=A(.40, .40, .40), play='planks', n=10); X2 = sorted({*X, -.85, .85})
        T = [((a, 6.0, 0), (b, 6.0, 0), (b, f(b), 0), (a, f(a), 0)) for a, b in zip(X2[:-1], X2[1:])]; pl(m, T, col=cal, ao=False); pl(m, [((b, 0, -.5), (a, 0, -.5), (a, f(a), -.5), (b, f(b), -.5)) for a, b in zip(X[:-1], X[1:])], col=sh(CAL, .94), ao=False)
        pr = m.q([(.0, -.02), (.10, .0), (.10, .10), (.03, .16), (-.53, .16), (-.60, .10), (-.60, 0), (-.5, -.02)], [(-.01, -.04), (.08, -.04), (.08, .14), (-.57, .14), (-.57, -.02)]); pl(m, [((a, f(a) + p[1], p[0]), (b, f(b) + p[1], p[0]), (b, f(b) + q[1], q[0]), (a, f(a) + q[1], q[0])) for a, b in zip(X[:-1], X[1:]) for p, q in zip(pr[:-1], pr[1:])], col=sh(CAL, .93))
        for s in (-1, 1): bar(m, sorted((s * 4.49, s * 4.5)), (-3, 6.16), (-.5, 0), 'R' if s > 0 else 'L', col=cal); bar(m, (s * 2.05 - .06, s * 2.05 + .06), (0, f(2.1) - .02), (0, .05), 'FLR' if hi else 'F', col=CALB, ao=hi)
        if hi:
            for s in (-1, 1): [bar(m, sorted((s * 4.53, s * (4.0 + .16 * (i % 2)))), (.9 + i * .425, .9 + i * .425 + .40), (-.02, .045), 'FLRUD', col=sh(CALB, .97 + .05 * (i % 3))) for i in range(12)]
            [bar(m, (a - .06, a + .06), (b, b + .10), (-.05, .008), 'F', 'matte', NEGRE) for a in (-3.0, 3.0) for b in (2.4, 4.6)]
        else: [bar(m, sorted((s * 4.5, s * 4.1)), (0, 6.0), (0, .04), 'F', col=sh(CALB, 1.05), ao=False) for s in (-1, 1)]
        for a, b in ((-4.6, -1.08), (1.08, 4.6)): bar(m, (a, b), (-3, .85), (0, .09), 'FULR', 'masonry', A(.80, .84, .92))
        e = m.q(.10, .03); t = np.linspace(0, np.pi, m.q(11, 6)); p = lambda r, i, z: (r * math.cos(i), 2.25 + r * math.sin(i), z)  # recercado de la puerta
        Q = [(p(.85, a, e), p(1.10, a, e), p(1.10, b, e), p(.85, b, e)) for a, b in zip(t[:-1], t[1:])] + ([(p(1.10, a, e), p(1.10, a, 0), p(1.10, b, 0), p(1.10, b, e)) for a, b in zip(t[:-1], t[1:])] if hi else []); pl(m, Q, 'stucco', PV); [bar(m, sorted((s * .85, s * 1.10)), (-.05, 2.25), (0, e), 'FLR' if hi else 'F', 'stucco', PV) for s in (-1, 1)]
        if hi: bar(m, (-.02, .02), (0, 3.09), (-.315, -.30), 'F', 'matte', NEGRE); [bar(m, (-.84, .84), (y, y + .07), (-.32, -.29), 'FUD', 'paintmetal', hexc('#2a2422')) for y in (.5, 1.4, 2.25)]; bar(m, (-1.5, 1.5), (-.3, .07), (.0, .8), 'FLRU', 'stucco', PV)
        with m.at(0, 6.4, 0, rx=math.pi / 2):  # oculo
            m.lathe([(.92, .0), (.92, .08), (.84, .13), (.68, .12), (.62, .02)], m.q(20, 10), 'stucco', col=PV) if hi else m.lathe([(.92, .0), (.90, .09), (.62, .06)], 8, 'stucco', col=PV); m.lathe([(.66, .025), (0, .026)], m.q(20, 8), 'matte', col=sh(VIDRE, .8), sharp=9)
            if hi: [m.rod((-math.sqrt(.4 - a * a), .05, a), (math.sqrt(.4 - a * a), .05, a), .014, 3, 'paintmetal', caps=False, col=NEGRE) for a in (-.4, -.13, .13, .4)]; [m.rod((a, .05, -math.sqrt(.4 - a * a)), (a, .05, math.sqrt(.4 - a * a)), .014, 3, 'paintmetal', caps=False, col=NEGRE) for a in (-.4, -.13, .13, .4)]
        # espadaña
        with m.at(0, 8.40, -.25):
            for r in (0, math.pi):
                with m.at(ry=r): pano(m, [-.58, .58], [-.0, 1.62], [(-.27, .27, .45, .98, 'a')], z=.27, dep=.54, col=cal, rcol=sh(CAL, .9), pane=None, n=6, mg=.1)
            for s in (-1, 1): bar(m, sorted((s * .57, s * .58)), (0, 1.62), (-.27, .27), 'R' if s > 0 else 'L', col=sh(CAL, .97), ao=False)
            motl(m, rp(.58, .27), [(0, 1.56), (.08, 1.62), (.08, 1.72), (-.10, 1.80), (-.24, 2.02)] if hi else [(0, 1.56), (.07, 1.7), (-.24, 2.0)], col=sh(CAL, .96), closed=True, cap=True)
            m.lathe([(.05, 2.0), (.13, 2.12), (.10, 2.24), (0, 2.30)], m.q(8, 4), 'matte', col=CAL, sharp=9); m.lathe([(.20, .58), (.17, .66), (.12, .90), (0, 1.0)] if hi else [(.20, .56), (0, 1.02)], m.q(8, 4), 'steel', col=hexc('#8a7a4a'))
    # nave
    cos_blanc(m, (-4.25, 4.25), (-3, 5.6), (-5, ZF - .4), 'LRB'); teulada(m, 0, 7.8, 4.48, 5.6, -5.1, ZF - .45); teulada(m, 0, 7.8, -4.48, 5.6, -5.1, ZF - .45); m.rod((0, 7.83, -5.1), (0, 7.83, ZF - .45), .13, m.q(6, 4), 'stucco_worn', col=TEU)
    extr(m, [(-4.25, 5.6), (4.25, 5.6), (0, 7.75)], -5, -4.9, col=CAL, f='B')
    # cuerpo alto detras, girado a la derecha, y cobertizo a la izquierda
    cos_blanc(m, (-1.1, 5.5), (-3, 6.9), (-9.4, -4.4), 'LR'); cos_blanc(m, (-1.1, 5.5), (-3, 6.9), (-9.4, -4.4), 'FB', False); extr(m, [(-1.1, 6.9), (5.5, 6.9), (2.2, 8.6)], -9.4, -4.4, col=sh(CAL, .97), f='FB', ao=False); teulada(m, 2.2, 8.65, 5.85, 6.8, -9.6, -4.15); teulada(m, 2.2, 8.65, -1.45, 6.8, -9.6, -4.15); m.rod((2.2, 8.68, -9.6), (2.2, 8.68, -4.15), .13, m.q(6, 4), 'stucco_worn', col=TEU)
    with m.at(5.5, 0, -6.9, ry=math.pi / 2): vid(m, -.45, .45, 3.7, 5.5, .03); bar(m, (-.55, .55), (3.6, 3.7), (0, .12), 'FLRUD' if hi else 'F', col=sh(CAL, .9))
    cos_blanc(m, (-7.6, -4.2), (-3, 3.2), (-7.4, -1.2), 'L'); cos_blanc(m, (-7.6, -4.2), (-3, 3.2), (-7.4, -1.2), 'FB', False); bar(m, (-4.22, -4.2), (-3, 4.15), (-7.4, -5), 'R', col=sh(CAL, .94), ao=False); teulada(m, -4.2, 4.2, -7.95, 3.15, -7.65, -.95); pl(m, [((-7.6, 3.2, z), (-4.2, 3.2, z), (-4.2, 4.15, z), (-4.2, 4.15, z))[::1 if s > 0 else -1] for z, s in ((-1.2, 1), (-7.4, -1))], col=sh(CAL, .97), ao=False)
    if hi: bar(m, (-6.4, -5.5), (0, 2.1), (-1.22, -1.17), 'FLRU', 'planks', FUSTA)
    # torre de las campanas con chapitel vidriado verde
    with m.at(.9, 0, -3.3):
        for i in range(4):
            with m.at(ry=i * math.pi / 2): pano(m, [-1.0, 1.0], [5.4, 10.6], [(-.36, .36, 8.4, 9.75, 'a')], z=1.18, dep=.3, col=patina(CAL, (10.6,), amp=.03), rcol=sh(CAL, .88), pane=hexc('#2a2824'), play='matte', n=6, mg=.1); pl(m, [((1.0, 5.4, 1.18), (1.18, 5.4, 1.0), (1.18, 10.6, 1.0), (1.0, 10.6, 1.18))], col=sh(CAL, .97), ao=False); (bar(m, (-.36, .36), (8.78, 8.86), (1.0, 1.05), 'FU', 'paintmetal', NEGRE), m.lathe([(.26, 9.05), (.20, 9.2), (.14, 9.48), (0, 9.55)], 7, 'steel', col=hexc('#6d6a4a')) if i == 0 else 0) if hi else 0
        motl(m, rp(1.14, 1.14), [(0, 10.5), (.16, 10.6), (.16, 10.74), (.05, 10.78)] if hi else [(0, 10.5), (.16, 10.7), (.05, 10.78)], col=sh(CAL, .94), closed=True)
        q = 1.24; ya, yb = 10.76, 13.5; V = [((-q, ya, q), (q, ya, q), (0, yb, 0), (0, yb, 0))]
        for i in range(4):
            with m.at(ry=i * math.pi / 2): pl(m, V, 'louver', lambda P: np.asarray(hexc('#757f55')) * (1 + .22 * taca(P, i, 2.) + .12 * (P[..., 1] - 10.7) / 2.8)[..., None], us=.35, vs=.35)
        m.lathe([(.07, 13.4), (.12, 13.52), (.05, 13.65), (0, 13.9)], m.q(6, 4), 'matte', col=hexc('#b9a552'), sharp=9)
    # tapia del cementerio: 13 m a cada lado y vuelta corta hacia atras
    for s in (-1, 1):
        a, b = sorted((s * 4.4, s * 17.4)); xs = np.linspace(a, b, m.q(5, 1) + 1)
        with m.at(0, 0, ZF - .5): pano(m, xs, [-3, 0, 1.1, HT - .1] if hi else [-3, HT - .1], col=patina(CAL, (HT - .1,), -.4, amp=.045, reg=.08, bc=(.90, .85, .76), bh=1.3) if hi else sh(CAL, .95)); bar(m, (a, b), (-3, HT - .1), (-.36, -.35), 'B', col=sh(CAL, .95), ao=False); bar(m, (a - .05, b + .05), (HT - (.1 if hi else .16), HT), (-.42, .06), 'FBLRUD' if hi else 'FBU', col=sh(CAL, .9))
        with m.at(s * 17.4, 0, 0, ry=s * math.pi / 2): c, d = sorted((-s * (ZF - .5), s * 1.5)); bar(m, (c, d), (-3, HT - .1), (-.35, 0), 'FBLR', col=sh(CAL, .95), ao=False); bar(m, (c, d), (HT - (.1 if hi else .16), HT), (-.41, .06), 'FBLRUD' if hi else 'FBU', col=sh(CAL, .9))
        if hi: [bar(m, (x - .17, x + .17), (-3, HT - .1), (ZF - .5, ZF - .36), 'FLR', col=sh(CAL, .98)) for x in (s * 8.7, s * 13.05, s * 17.2)]

# ================================================================ cañon de la plaza
def rueda(m):  # pentagono cerrado por las dos caras, para LOD1
    p = lambda i, y: (.20 * math.sin(i * TAU / 5), y, .20 * math.cos(i * TAU / 5)); m.lathe([(.20, -.06), (.20, .06)], 5, 'planks', col=A(.24, .27, .30)); pl(m, [[p(i, y) for i in I] for y, I in ((.06, (0, 1, 2, 3)), (.06, (0, 3, 4, 4)), (-.06, (3, 2, 1, 0)), (-.06, (4, 3, 0, 0)))], 'planks', A(.24, .27, .30))
def cano(m):  # boca a +Z; 2.5 m de largo
    n = m.q(10, 6); fe = hexc('#2b2c2d')
    with m.at(0, .80, .05, rx=math.pi / 2 - .07):  # +Y local = boca
        m.lathe([(0, -1.02), (.075, -.95), (.045, -.88), (.13, -.84), (.215, -.78), (.215, -.70), (.18, -.65), (.17, -.20), (.195, -.17), (.195, -.09), (.165, -.06), (.125, 1.02), (.170, 1.18), (.155, 1.26), (.085, 1.27), (.075, .95)] if not m.lod else [(0, -.98), (.20, -.76), (.125, 1.02), (.16, 1.25)], n, 'paintmetal', col=fe, sharp=.75)
        if m.lod: m.lathe([(.16, 1.25), (0, .60)], n, 'matte', col=(.012, .012, .013), sharp=9)
        if not m.lod: m.lathe([(.08, 1.05), (0, 1.051)], 8, 'matte', col=(.01, .01, .01), sharp=9); m.rod((-.36, -.02, .02), (.36, -.02, .02), .055, 7, 'paintmetal', col=fe)
    fu = lambda P: np.asarray(A(.30, .34, .38)) * (1 + .15 * taca(P, 1, 3.))[..., None]
    for s in (-1, 1):  # gualderas escalonadas
        x = sorted((s * .20, s * .32))
        if m.lod: bar(m, x, (.22, .72), (-.35, .62), 'FBLRU', 'planks', fu); bar(m, x, (.22, .48), (-.95, -.35), 'BLRU', 'planks', fu)
        else: bar(m, x, (.20, .74), (-.08, .66), 'FBLRUD', 'planks', fu); bar(m, x, (.20, .58), (-.45, -.08), 'BLRUD', 'planks', fu); bar(m, x, (.20, .42), (-.95, -.45), 'BLRUD', 'planks', fu); [m.box((s * .328, y, z), (.02, .06, .05), 'steel', ch=0, faces='xXyYZz', col=fe) for y, z in ((.62, .1), (.62, .52))]
        for z in (.42, -.70):
            with m.at(s * .43, .20, z, rz=-s * math.pi / 2): rueda(m) if m.lod else m.lathe([(0, -.071), (.20, -.07), (.20, .06), (.14, .075), (.0, .08)], 9, 'planks', col=A(.24, .27, .30))
    for z in (.42, -.70): bar(m, (-.52, .52), (.14, .26), (z - .06, z + .06), 'FBLRUD' if not m.lod else 'F' if z > 0 else 'B', 'planks', A(.20, .22, .25))
    if not m.lod: bar(m, (-.2, .2), (.50, .60), (-.62, -.34), 'FBUD', 'planks', A(.24, .27, .30))
    bar(m, (-.75, .75), (-.1, .06), (-1.15, .95), 'FBLRU', 'stucco', PEDRA)

# ================================================================ monumento
def cap_marbre(coll=True):  # cabeza con barba
    s = Z3.Model(); a = lambda p, k=.03: s.add(p, 0, 0, k)
    coll and a(Z3.cap((0, 1.08, -.08), (0, 1.28, -.03), .080)); a(Z3.ell((0, 1.41, -.01), (.108, .145, .130))); a(Z3.ell((0, 1.30, .07), (.078, .10, .062)), .03); a(Z3.ell((0, 1.445, .105), (.075, .022, .03)), .02); a(Z3.ell((0, 1.395, .125), (.021, .045, .035)), .015); a(Z3.ell((0, 1.345, .118), (.055, .018, .025)), .012)
    for x in (-1, 1): s.sub(Z3.ell((x * .042, 1.418, .125), (.026, .018, .022)), 0, .012); a(Z3.ell((x * .110, 1.39, .0), (.018, .038, .028)), .01)
    a(Z3.ell((0, 1.47, -.04), (.122, .105, .13)), .015); return s
def figura():  # patricio sentado, manto sobre las rodillas
    s = Z3.Model(); a = lambda p, k=.05: s.add(p, 0, 0, k)
    a(Z3.box((0, .27, -.16), (.36, .27, .27), .05)); a(Z3.box((0, .60, -.38), (.30, .36, .07), .05)); a(Z3.loft((0, .45, -.10), (0, 1.16, -.10), [0, .35, .75, 1], [.25, .225, .26, .15], [.20, .19, .18, .12], [.18, .17, .16, .12]), .08)
    a(Z3.loft((0, .02, .28), (0, .60, .24), [0, .4, 1], [.345, .30, .27], [.20, .16, .14], [.2, .2, .2]), .06)  # faldon del manto
    for x in (-1, 1):
        a(Z3.chain([(x * .13, .60, -.05), (x * .16, .61, .26), (x * .16, .36, .33)], [.145, .125, .10]), .07); a(Z3.ell((x * .15, .04, .46), (.065, .055, .13)), .03)
        a(Z3.chain([(x * .23, 1.07, -.10), (x * .34, .84, -.04), (x * .15, .75, .21)], [.095, .085, .07]), .05); a(Z3.ell((x * .08, .75, .25), (.06, .045, .07)), .03)
    a(Z3.chain([(-.24, 1.08, .0), (.0, .86, .13), (.22, .60, .14)], [.07, .09, .10]), .09); a(Z3.ell((0, .60, .12), (.17, .11, .20)), .06); a(Z3.ell((0, .745, .24), (.105, .055, .08)), .03); a(Z3.ell((0, 1.13, -.09), (.215, .075, .115)), .07)
    s.disp[0] = lambda p: np.where((p[:, 2] > .05) & (p[:, 1] < .66), .020 * np.sin(p[:, 0] * 46 + p[:, 1] * 3) * Z3.sstep(.66, .45, p[:, 1]), np.where((p[:, 1] > .8) & (p[:, 1] < 1.14) & (p[:, 2] > -.05), .010 * np.sin((p[:, 0] - p[:, 1] * 1.3) * 44), 0)); return s  # pliegues
def monument(m):
    hi = m.lod == 0; c = '#cfd3d6'; ston = patina(c, (3.3,), .0, amp=.09, reg=.3, bh=.8, s=2, f=2.2)
    motl(m, ng(4, 0), [(1.35, -.3), (1.35, .20), (1.05, .20), (1.05, .42), (.80, .42), (.80, .80), (.74, .88), (.60, 1.12), (.56, 1.17), (.505, 1.20)] if hi else [(1.35, -.3), (1.35, .20), (1.05, .20), (1.05, .42), (.80, .42), (.78, .85), (.53, 1.21)], 'stucco', ston, closed=True)
    if hi:
        bar(m, (-.485, .485), (1.12, 2.86), (-.485, .485), 'FBLR', 'stucco', ston)  # nucleo: tapa la luz que se cuela por las juntas
        for i in range(4): y = 1.20 + i * .40; motl(m, ng(4, 0), [(.505, y), (.545, y + .03), (.545, y + .37), (.505, y + .40)], 'stucco', patina(sh(hexc(c), (.93, 1.02, .97, 1.)[i]), amp=.12, s=i * 2.1, f=2.), closed=True)
    else: motl(m, ng(4, 0), [(.54, 1.2), (.54, 2.8)], 'stucco', ston, closed=True)
    motl(m, ng(4, 0), [(.50, 2.80), (.56, 2.86), (.56, 2.96), (.64, 3.04), (.72, 3.10), (.72, 3.22), (.60, 3.27), (.60, 3.36)] if hi else [(.54, 2.8), (.72, 3.05), (.72, 3.22), (.60, 3.36)], 'stucco', ston, closed=True, cap=True)
    if hi: bar(m, (-.36, .36), (1.75, 2.45), (.54, .575), 'FLRUD', 'gloss', hexc('#dcdcda')); [bar(m, (-.26 + .04 * (i % 2), .26 - .06 * (i % 2)), (2.28 - i * .13, 2.32 - i * .13), (.57, .58), 'F', 'matte', hexc('#6d6a62')) for i in range(4)]
    mar = lambda p, n: np.asarray(hexc('#f7f5f0')) * (.90 + .10 * np.clip(n[:, 1] + .5, 0, 1) - .22 * np.clip(-n[:, 1], 0, 1) + .05 * Z3.fbm(p.astype(np.float32), 5., 2, 2))[:, None]
    with m.at(0, 3.35, 0, sc=1.14): esculpe(m, figura(), 720 if hi else 105, 'matte', mar, .016 if hi else .035, 0 if hi else .006, det=hi)
    if not hi: m.rod((0, 4.45, -.07), (0, 4.90, .0), .105, 5, 'matte', caps=False, ao=False, col=hexc('#cfc9be'))  # cuello aparte: diezmado se abria
    with m.at(0, 3.105, .02, sc=1.31): esculpe(m, cap_marbre(hi), 230 if hi else 36, 'matte', lambda p, n: mar(p, n) * (1 - .20 * np.clip((p[:, 1] - 1.47 - .25 * (p[:, 2] + .02)) / .02, 0, 1) - .16 * np.clip((1.355 - p[:, 1]) / .02, 0, 1) * (p[:, 2] > .03) - .45 * sum(np.exp(-(((p - A(x, 1.418, .11)) / A(.02, .014, .04)) ** 2).sum(1)) for x in (-.042, .042)))[:, None], .012 if hi else .02)

# ================================================================ sirena
def eix(y, z):  # columnas = ejes locales, con +Y a lo largo de y
    y = nrm(A(*y)); x = nrm(np.cross(y, A(*z))); return np.stack([x, y, np.cross(x, y)], 1).astype(np.float32)
def cos_sirena():
    s = Z3.Model(); a = lambda p, k=.03: s.add(p, 0, 0, k)
    a(Z3.loft((0, .90, -.10), (0, 1.47, -.06), [0, .18, .42, .72, .92, 1], [.165, .16, .115, .15, .165, .07], [.12, .115, .085, .115, .09, .06], [.13, .115, .075, .095, .085, .06]), .05)
    for x in (-1, 1): a(Z3.ell((x * .068, 1.315, .035), (.060, .060, .055)), .03)
    a(Z3.chain([(0, .93, -.08), (.09, .95, .20), (.17, .84, .47), (.13, .56, .62), (-.08, .33, .67), (-.36, .26, .60), (-.60, .36, .50), (-.68, .52, .45)], [.165, .158, .135, .110, .086, .062, .044, .038]), .06)  # cola
    e = A(-.685, .53, .45)
    for d, l in (((-.80, .62, .05), .19), ((.30, .95, .02), .19)): d = nrm(A(*d)); a(Z3.ell(e + d * l, (.085, .235, .020), eix(d, (.15, 0, 1))), .05)  # aleta

    a(Z3.chain([(.155, 1.42, -.07), (.27, 1.20, -.17), (.33, .97, -.25)], [.050, .040, .030]), .03); a(Z3.ell((.34, .94, -.23), (.045, .025, .065)), .02)  # brazo apoyado en la roca
    a(Z3.chain([(-.155, 1.42, -.06), (-.255, 1.21, .06), (-.09, 1.07, .22)], [.050, .040, .030]), .03); a(Z3.ell((-.05, 1.055, .25), (.055, .022, .04)), .02); a(Z3.cap((0, 1.44, -.05), (0, 1.60, -.02), .044), .02); return s
def cara_sirena():
    s = Z3.Model(); a = lambda p, k=.02: s.add(p, 0, 0, k)
    a(Z3.ell((0, 1.665, .0), (.074, .102, .088))); a(Z3.ell((0, 1.592, .055), (.034, .030, .034)), .025); a(Z3.ell((0, 1.655, .090), (.013, .032, .026)), .010); a(Z3.ell((0, 1.612, .086), (.024, .011, .014)), .006)
    for x in (-1, 1): s.sub(Z3.ell((x * .031, 1.682, .092), (.021, .015, .022)), 0, .008)
    return s
def melena():  # cae por la espalda y enmarca la cara
    s = Z3.Model(); a = lambda p, k=.03: s.add(p, 0, 0, k)
    a(Z3.ell((0, 1.700, -.035), (.100, .096, .098))); a(Z3.chain([(.0, 1.71, -.09), (.03, 1.54, -.145), (.06, 1.34, -.19), (.01, 1.16, -.225), (.06, 1.00, -.235), (.12, .90, -.20)], [.080, .098, .105, .095, .065, .03]))
    for x in (.075, -.075): a(Z3.chain([(x, 1.72, -.035), (x * 1.25, 1.58, -.05), (x * 1.3, 1.45, -.08), (x * 1.6, 1.30, -.12)], [.045, .050, .050, .02]))
    s.disp[0] = lambda p: .007 * np.sin(np.arctan2(p[:, 0], .10 - p[:, 2]) * 13 + np.sin(p[:, 1] * 9) * 1.6); return s
def roca():
    s = Z3.Model(); a = lambda p, k=.10: s.add(p, 0, 0, k)
    a(Z3.ell((0, .26, -.08), (.64, .60, .54))); a(Z3.ell((.42, .18, .10), (.42, .38, .44))); a(Z3.ell((-.42, .12, .16), (.46, .30, .42))); a(Z3.ell((.10, .10, .48), (.50, .26, .30))); a(Z3.ell((.26, .52, -.30), (.38, .42, .28))); a(Z3.ell((.36, .68, -.25), (.24, .27, .21)), .08); base = [o[1] for o in s.ops]
    def f(p): d = np.stack([g(p) for g in base]); k = .10; return -k * np.log(np.exp(-d / k).sum(0)) + Z3.ridge(p, 1.9, 2, 3) * .07 + Z3.fbm(p, 4., 2, 9) * .06
    t = Z3.Model(); t.add(Z3.fn(f, (-1.0, -.12, -.80), (1.0, 1.1, .9)), 0, 0, 0); return t
def sirena(m):
    hi = m.lod == 0; v0, v1, v2 = (np.asarray(hexc(c)) for c in ('#2b3a30', '#58917b', '#a9d2c0'))
    def br(p, n):  # bronce: patina clara en lo alto, oscura en los repliegues; escamas en la cola
        q = np.clip(.42 + .38 * n[:, 1] + .55 * Z3.fbm(p.astype(np.float32), 5., 3, 2), 0, 1)[:, None]; c = v0 * (1 - q) + v1 * q; w = np.clip(n[:, 1] * 1.4 - .5 + Z3.fbm(p.astype(np.float32), 9., 2, 4), 0, 1)[:, None] * .45; c = c * (1 - w) + v2 * w; t = (p[:, 2] > .12) | (p[:, 1] < .85); c[t] *= (.84 + .30 * np.sin(p[t][:, 0] * 60 + p[t][:, 1] * 24) * np.sin(p[t][:, 1] * 55 + p[t][:, 2] * 30))[:, None]; return c * 1.1
    ro = lambda p, n: np.asarray(A(.66, .84, .92)) * (.80 + .34 * np.clip(n[:, 1], 0, 1) + .20 * Z3.fbm(p.astype(np.float32), 2.5, 3, 1) - .25 * np.clip(.18 - p[:, 1], 0, .18) / .18)[:, None]
    esculpe(m, roca(), 520 if hi else 95, 'rock', ro, .03 if hi else .05); esculpe(m, cos_sirena(), 1180 if hi else 190, 'paintmetal', br, .010 if hi else .016, 0 if hi else .004, us=1.8); esculpe(m, cara_sirena(), 330 if hi else 34, 'paintmetal', lambda p, n: (v1 * .55 + v2 * .35) * (1 + .25 * n[:, 1:2]) * (1 - .55 * sum(np.exp(-(((p - A(*e)) / A(.017, .010, .03)) ** 2).sum(1)) for e in ((.031, 1.682, .085), (-.031, 1.682, .085))) - .30 * np.exp(-(((p - A(0, 1.612, .098)) / A(.022, .008, .03)) ** 2).sum(1)))[:, None], .005 if hi else .014, us=1.8)
    esculpe(m, melena(), 440 if hi else 66, 'paintmetal', lambda p, n: (v0 * .75 + (v1 - v0 * .75) * np.clip(.35 + .5 * np.sin(np.arctan2(p[:, 0], .10 - p[:, 2]) * 13 + np.sin(p[:, 1] * 9) * 1.6) + .25 * n[:, 1], 0, 1)[:, None]) * 1.1, .009 if hi else .016, 0 if hi else .003, us=1.8, det=hi)

MODELS = dict(sg_escala=(escala, 2), sg_fanal=(fanal, 2), sg_ajuntament=(ajuntament, 2), sg_ermita=(ermita, 2), sg_cano=(cano, 2), sg_monument=(monument, 2), sg_sirena=(sirena, 2), sg_balustre=(balustre, 2))
AO = dict(sg_escala=dict(ao_dist=1.6, rays=22, ground=False), sg_fanal=dict(ao_dist=.6, rays=16, ground=False), sg_ajuntament=dict(ao_dist=2.4, rays=22), sg_ermita=dict(ao_dist=2.6, rays=24, ground=False), sg_cano=dict(ao_dist=.9, rays=28), sg_monument=dict(ao_dist=1.0, rays=26), sg_sirena=dict(ao_dist=.5, rays=28), sg_balustre=dict(ao_dist=.5, rays=24))
