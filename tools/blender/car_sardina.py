"""LA SARDINA: utilitario-huevo de los 60 con motor de avioneta detras, morro de lata abierta con llave y la baca hasta arriba."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *
import carlib as L

MATS.update({'tin': ((.66, .64, .58), .24, 1), 'lacquer': ((.72, .50, .20), .30, .9), 'oil': ((.30, .13, .012), .06, 0), 'scale': ((.60, .64, .68), .26, .75), 'back': ((.035, .10, .16), .25, .5), 'straw': ((.62, .43, .17), .85, 0),
             'denim': ((.05, .11, .25), .9, 0), 'cotton': ((.80, .79, .75), .9, 0), 'beret': ((.55, .015, .02), .9, 0), 'rope': ((.50, .38, .20), .9, 0), 'case1': ((.23, .085, .03), .5, 0), 'case2': ((.62, .33, .05), .5, 0), 'old': ((.60, .33, .22), .6, 0), 'lens': ((.55, .66, .68), .05, 0), 'nylon': ((.78, .77, .72), .3, 0)})


_finalize = L.finalize


def finalize(prims):
    """Redondea lo que viaja en el GLB (1/4 mm, normales a 1/256) y vacia las UV que nadie lee: el fichero comprimido baja un tercio sin que se vea."""
    o = _finalize(prims); rd = lambda v, k: np.round(v * k) / k
    for q, m in o.items(): m.p = rd(m.p, 4096); m.n = rd(m.n, 256); m.uv = rd(m.uv, 8192) if q in ('paint', 'tire', 'light') else m.uv * 0
    return o


L.finalize = finalize; L.LOD_TRIS.update(paint=4400, trim=4600, tire=1300)  # el equipaje y la estrella son la silueta: que aguanten de lejos


# ------------------------------------------------------------------ utileria
def fish(path, flank, w, h, hi=True, tail=.17, eyes=(1,)):
    """Sardina a lo largo de `path` (cabeza al final); `flank`: hacia donde mira el costado. w: alto del pez, h: grosor."""
    P = A(path, float); n, s = len(P), cnt(8, 5); T = nrm(np.gradient(P, axis=0)); U = nrm(A(flank, float) - T * (T @ A(flank, float))[:, None]); V = np.cross(U, T); t = np.linspace(0, 1, n)
    r = np.interp(t, [0, .10, .30, .62, .84, .95, 1], [.16, .34, .80, 1, .84, .46, .10]); a = np.arange(s) / s * 2 * PI + PI / s
    d = np.cos(a)[:, None, None] * V[None]; e = np.sin(a)[:, None, None] * U[None]
    g = grid(P[None] + d * (r * w / 2)[None, :, None] + e * (r * h / 2)[None, :, None], nrm(d / w + e / h + .35 * T[None] * np.gradient(-r)[None, :, None] / w), closed_u=True).mat('scale')
    k = np.repeat(np.cos(a), n); g.c[k > .3] = MATS['back'][0]; g.m[k > .3, 1] = .4; g.c[k < -.75] = MATS['white'][0]; g.m[k < -.75, 1] = .1; j = np.tile(t, s); g.c[(j > .80) & (j < .86)] *= .45
    L = tail * np.linalg.norm(P[-1] - P[0]) * 1.5; c = P[0] + T[0] * .004; q = [c, c - T[0] * L + V[0] * w * .55, c - T[0] * L * .45, c - T[0] * L - V[0] * w * .55]; f = Mesh(q, [U[0]] * 4, [(0, 1, 2), (0, 2, 3)]).fix()
    ms = [g, f.mat('back'), f.flip(.002).mat('back')]
    if hi:
        i = int(n * .86)
        for sg in eyes: p = P[i] + U[i] * sg * h * .5 * r[i] + V[i] * w * .10; ms += [lathe([(-.004, w * .17), (.004, w * .13), (.005, 0)], 8, 'z', mat='white').M(basis(U[i] * sg), p), lathe([(0, w * .085), (.0075, w * .05), (.008, 0)], 6, 'z', mat='gloss').M(basis(U[i] * sg), p)]
    return join(ms)


def suitcase(w, h, d, mat, hi, strap='leather'):
    ms = [rbox(w, h, d, .022, mat), rbox(w + .006, .010, d + .006, .003, 'brass').T((0, h * .12, 0))]
    for s in (-1, 1): ms.append(rbox(.036, h + .012, d + .012, .004, strap).T((s * w * .27, 0, 0)))
    if hi:
        for s in (-1, 1):
            for q in (-1, 1):
                for v in (-1, 1): ms.append(rbox(.052, .052, .052, .016, 'brass').T((s * (w / 2 - .020), v * (h / 2 - .020), q * (d / 2 - .020))))
            ms += [rbox(.034, .03, .012, .003, 'brass').T((s * w * .27, h * .10, -d / 2 - .008)), rbox(.034, .03, .012, .003, 'brass').T((s * w * .27, h * .10, d / 2 + .008))]
        for q in (-1, 1): ms.append(tube(smooth_path([(-.055, 0, q * d / 2), (-.055, 0, q * (d / 2 + .035)), (.055, 0, q * (d / 2 + .035)), (.055, 0, q * d / 2)], .02, 2), .009, 6, strap))
    return join(ms)


def swim_ring(R, r):
    """Flotador a gajos; eje Z."""
    ms = []
    for i in range(8):
        a = np.linspace(i, i + 1, cnt(4, 2) + 1) / 8 * 2 * PI; ms.append(tube(np.stack([np.cos(a) * R, np.sin(a) * R, 0 * a], -1), r, 10, 'red' if i % 2 else 'nylon', caps=False, up=(0, 0, 1)))
    return join(ms + [lathe([(0, .012), (.02, .010), (.022, 0)], 8, 'z', mat='nylon').T((R * .7, R * .7, r * .95))])


def parasol(L):
    """Sombrilla plegada a rayas a lo largo de Z, la punta en +Z."""
    ms = [tube([(0, 0, -L * .5), (0, 0, L * .5)], .013, 7, 'white'), spike(.10, .013, 7, 'steel', False).T((0, 0, L * .5 - .01)), lathe([(-.03, .012), (-.02, .022), (.02, .022), (.03, .012)], 8, 'z', mat='wood').T((0, 0, L * .43))]
    z = L * A([-.24, -.20, 0, .28, .40]); r = A([.052, .078, .066, .042, .014]); n = 10
    for i in range(n):
        a = (i + A([0, .5, 1])) / n * 2 * PI; k = A([.80, 1.12, .80]); P = np.stack([np.cos(a)[:, None] * k[:, None] * r, np.sin(a)[:, None] * k[:, None] * r, np.broadcast_to(z, (3, 5))], -1); q = a * .5 + a[1] * .5
        ms.append(grid(P, np.stack([np.repeat(np.cos(q)[:, None], 5, 1), np.repeat(np.sin(q)[:, None], 5, 1), np.full((3, 5), .1)], -1)).mat('red' if i % 2 else 'cotton'))
    return join(ms + [lathe([(-L * .238, .052), (-L * .238, 0)], 10, 'z', mat='cloth', inv=False), torus(.060, .008, 14, 5, 'z', 'cotton').T((0, 0, L * .10))])


def straw_mat(L, r):
    """Esterilla enrollada, eje X."""
    ms = []; xs = [-.5, -.40, -.36, -.30, -.26, .26, .30, .36, .40, .5]
    for i in range(9): k = r + .0025 * (i % 2); ms.append(lathe([(xs[i] * L, k), (xs[i + 1] * L, k)], 14, 'x', r=0, mat='red' if i in (1, 7) else 'back' if i in (3, 5) else 'straw'))
    for s in (-1, 1): ms += [lathe([(L / 2, r), (L / 2 - .012, r * .82), (L / 2, r * .66), (L / 2 - .012, r * .46), (L / 2, r * .28), (L / 2 - .02, 0)], 14, 'x', r=0, mat='straw').T(rot=(0, 0 if s > 0 else PI, 0)), torus(r + .004, .008, 14, 5, 'x', 'cotton').T((s * L * .15, 0, 0))]
    return join(ms)


def beach_chair(hi):
    """Silla de playa plegada: paquete en el plano Z-Y."""
    ms = []
    if not hi:
        for i in range(7):
            P = A([[(.030 + .006 * (i % 2), -.182 + (i + j) * .052, z) for z in (-.25, .25)] for j in (0, 1)]); g = grid(P, np.tile(A([1., 0, 0]), (2, 2, 1))).mat('blue' if i % 2 else 'cotton'); ms += [g, g.flip(.012)]
    for x, k in ((-.024, 1), (.024, .92)): ms.append(tube(smooth_path([(x, -.20 * k, -.27), (x, .20 * k, -.27), (x, .20 * k, .27), (x, -.20 * k, .27), (x, -.20 * k, -.26)], .05, 3), .0115, 6, 'alu'))
    for i in range(7 if hi else 0): ms.append(rbox(.010, .052, .47, .003, 'blue' if i % 2 else 'cotton').T((.030, -.156 + i * .052, 0)))
    if hi: ms += [soft(.03, .03, .20, .6, 8, 'nylon').T((0, .205, 0)), *[bolt(.012, .01, 'steel').M(basis([1, 0, 0]), (.036, 0, s * .27)) for s in (-1, 1)]]
    return join(ms)


def fins(y0, n, pitch, r0, r1, seg=12):
    """Cilindro con aletas (eje Y): dos conos por aleta, canto vivo."""
    s = cnt(seg, 6); a = np.arange(s) / s * 2 * PI; c = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); ms = []
    for i in range(n):
        y = A([0, y0 + i * pitch, 0]); mid, end = y + [0, pitch * .30, 0], y + [0, pitch, 0]
        for (p, ra), (q, rb), ny in (((y, r0), (mid, r1), -1.), ((mid, r1), (end, r0), 1.)): ms.append(grid(np.stack([p + c * ra, q + c * rb]), np.stack([nrm(c * .45 + [0, ny, 0])] * 2), closed_v=True))
    m = join(ms).mat('alu'); h = np.hypot(m.p[:, 0], m.p[:, 2]); m.c *= np.where(h < (r0 + r1) / 2, .22, 1.)[:, None]; return m


def radial(hi):
    """Motor de avioneta en estrella (hueco arriba para las trompetas). Eje +Z = morro del motor."""
    if not hi:
        one = join([lathe([(.10, .055), (.30, .062)], 7, 'y', r=0, mat='steel'), rbox(.14, .075, .13, .012, 'alu').T((0, .325, 0)), rbox(.11, .04, .085, .010, 'red').T((0, .372, .02))])
        return join([lathe([(-.12, .10), (.045, .135), (.095, .098), (.130, 0)], 10, 'z', r=0, mat='alu'), lathe([(.12, .040), (.183, 0)], 6, 'z', r=0, mat='brass'), rbox(.13, .17, .13, .02, 'iron').T((0, -.20, 0))] + [one.T(rot=(0, 0, q * a)) for q in (-1, 1) for a in (.449, 1.346, 2.244)])
    ms = [lathe([(-.12, 0), (-.12, .115), (-.02, .135), (.045, .135), (.055, .110), (.095, .098), (.125, .055), (.130, 0)], 22, 'z', r=.008, mat='alu'), lathe([(.125, .040), (.165, .034), (.180, .018), (.183, 0)], 12, 'z', r=.006, arc=2, mat='brass'),
          torus(.150, .010, 24, 6, 'z', 'brass').T((0, 0, .058)), torus(.245, .024, 26, 7, 'z', 'copper').T((0, 0, -.095))]
    if hi: ms += [bolt(.0085, .010, 'steel').T((math.cos(a) * .121, math.sin(a) * .121, .050)) for a in np.arange(12) / 12 * 2 * PI]
    cyl = [lathe([(.10, .062), (.145, .060), (.146, .048)], 12, 'y', r=0, mat='chrome'), fins(.145, 8, .0190, .047, .071, 13)]
    head = [rbox(.135, .042, .125, .010, 'chrome').T((0, .305, 0)), rbox(.125, .008, .140, .002, 'chrome').T((0, .336, 0)), rbox(.118, .008, .132, .002, 'chrome').T((0, .350, 0)), rbox(.05, .030, .06, .008, 'alu').T((0, .355, 0))]
    for s in (-1, 1): head += [rbox(.046, .040, .085, .014, 'red').T((s * .036, .368, .020), (0, 0, -s * .35)), tube([(s * .030, .125, .066), (s * .036, .345, .066)], .0075, 6, 'chrome', caps=False)]
    head += [tube(smooth_path([(.055, .10, -.07), (.085, .20, -.075), (.060, .315, -.030)], .06, 2), .0165, 7, 'chrome', caps=False), tube(smooth_path([(-.055, .31, -.03), (-.075, .28, -.09), (-.03, .245, -.095)], .03, 2), .018, 7, 'copper', caps=False)]
    if hi: head.append(tube(smooth_path([(0, .150, .060), (.0, .24, .098), (.0, .325, .070)], .05, 2), .0055, 4, 'yellow', caps=False))
    one = join(cyl + head)
    for q in (-1, 1): ms += [one.T(rot=(0, 0, q * a)) for a in (.449, 1.346, 2.244)]
    ms += [rbox(.13, .17, .13, .02, 'iron').T((0, -.20, 0)), bolt(.022, .02, 'brass').T((0, -.22, .064))]
    return join(ms)


# ------------------------------------------------------------------ carroceria: superelipsoide con exponentes por direccion
LA, LB, YC = 1.50, .715, .47


def egg(t, v):
    """t: vuelta (0..1, 0 = morro), v: 0 bajo .. 1 capo. Huevo de los 60."""
    th = np.linspace(0, 2 * PI, 6001); pn = np.where(np.cos(th) > 0, 3.5, 3.6); k = (np.abs(np.cos(th))**pn + np.abs(np.sin(th))**pn)**(-1 / pn); sz, sx = np.cos(th) * k, np.sin(th) * k
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(sz) * LA, np.diff(sx) * LB))]); L /= L[-1]; sz, sx = np.interp(t % 1, L, sz), np.interp(t % 1, L, sx)
    w = np.abs(sz)**3 / (np.abs(sz)**3 + np.abs(sx)**3); p = 3.3 * (1 - w) + np.where(sz > 0, 2.25, 2.10) * w
    ph = np.linspace(-1.02, 1.26, 2001); c, s = np.cos(ph)**(2 / 2.4), np.sign(ph) * np.abs(np.sin(ph))**(2 / 2.4); l = np.concatenate([[0], np.cumsum(np.hypot(np.diff(c) * 1.25, np.diff(s) * .44))]); l /= l[-1]; f = np.interp(v, l, ph)
    C_, S_ = np.cos(f)**(2 / p), np.sign(f) * np.abs(np.sin(f))**(2 / p); H = np.where(S_ > 0, np.where(sz > 0, .42, .44), .40)
    return np.stack([LB * sx * C_, YC + H * S_, LA * sz * C_], -1)


def shell_mesh():
    nu, nv = cnt(66, 34), cnt(16, 9); t = np.arange(nu) / nu; v = np.linspace(0, 1, nv + 1); T, V = np.meshgrid(t, v, indexing='ij'); e = 2e-3
    Vc = np.clip(V, e, 1 - e); P = egg(T, V); N = nrm(np.cross(egg(T + e, Vc) - egg(T - e, Vc), egg(T, Vc + e) - egg(T, Vc - e))); o = np.sign((N * (P - [0, .3, 0])).sum(-1, keepdims=True)); return grid(P, N * o, closed_u=True)


def flare(bv, az, R, Ra, xo, w, hi, front):
    """Aletin atornillado: de la chapa del coche a un labio que tapa la rueda. Lado izquierdo."""
    n = cnt(20, 12); a = np.linspace(-.16, PI + .16, n + 1); ca, sa = np.cos(a), np.sin(a); k = np.clip(sa, 0, 1)**.7; rb = Ra + .022 + w * k; xb = []
    for i in range(n + 1):
        h, _ = ray(bv, (1.6, R + sa[i] * rb[i], az + ca[i] * rb[i]), (-1, 0, 0)); xb.append(np.nan if h is None else h[0])
    xb = A(xb); ok = ~np.isnan(xb); xb = np.interp(a, a[ok], xb[ok]) - .004; Pt = lambda x, r: np.stack([np.broadcast_to(x, a.shape), R + sa * r, az + ca * r], -1); xo = xo - .055 * np.abs(ca)**4; dx = xo - xb
    pts = np.stack([Pt(xb, rb), Pt(xb + .012 + dx * .22, Ra + .020 + w * k * .84), Pt(xo - .045, Ra + .016 + w * k * .52), Pt(xo, Ra + .012 + w * k * .10), Pt(xo, Ra - .012), Pt(xo - .055, Ra - .012)], 1)
    P, Tv, _ = fillet(pts, [0, .10, .10, .035, .008, 0], [0] * 6, [1, cnt(2), cnt(2), cnt(2), 1, 1]); Tu = np.gradient(P, axis=0); N = nrm(np.cross(Tu, Tv)); c = P - A([0, 0, 0]); u = nrm(np.stack([0 * a + .6, sa, ca], -1))[:, None]; N *= np.sign((N[:, :-3] * u).sum())
    g = grid(P, N).mat('paint'); g.m[(g.p[:, 0] > xo.max() - .06) & (np.hypot(g.p[:, 1] - R, g.p[:, 2] - az) < Ra + .004), 2] = .55; q = [P[:, 0] + [.002, 0, 0]]; tr = [tube(q[0][thin(q[0], False, .003, .3)], .0065, 5, 'rubber', caps=False)]
    if hi:
        i0 = 2; path = P[:, i0]; tr.append(along(path, .115, lambda: bolt(.011, .007, 'steel'), nrm(N[:, i0])))
    return g, join(tr)


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF, RR = d.radiusF, d.radiusR; AF, AR = RF + .055, RR + .055; J = lambda *m: car.add('body', 'trim', *m)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); x, y, z = x.copy(), y.copy(), z.copy()
        k = np.exp(-(((ax - .46) / .15)**2 + ((y - .64) / .13)**2)) * sstep(.9, 1.15, z); z += .036 * k; x += np.sign(x) * .030 * k   # mofletes de los faros
        return np.stack([x, y, z], 1)
    shell = warp(shell_mesh(), W).mat('paint'); s0 = shell; sv = bvh_of(shell)

    # ---- cabina alta y estrecha
    base = [(0, .845, .74), (.570, .785, .55), (.575, .780, -.70), (0, .845, -.95), (-.575, .780, -.70), (-.570, .785, .55)]
    roof = [(0, 1.365, .29), (.435, 1.342, .17), (.425, 1.335, -.36), (0, 1.348, -.49), (-.425, 1.335, -.36), (-.435, 1.342, .17)]
    def windows(p, n):
        q = side(p); lat = (.38 - np.abs(n[:, 0])) * .3
        return dict(windshield=np.maximum(sd_poly(front(p), [(-.475, .905), (.475, .905), (.372, 1.292), (-.372, 1.292)], .075), (.22 - n[:, 2]) * .4),
                    rear=np.maximum(sd_poly(front(p), [(-.385, .965), (.385, .965), (.315, 1.270), (-.315, 1.270)], .075), (.25 + n[:, 2]) * .4),
                    L=np.maximum(sd_poly(q, [(.435, .872), (.165, 1.284), (-.255, 1.284), (-.330, .872)], .045), lat),
                    QL=np.maximum(sd_poly(q, [(-.395, .872), (-.318, 1.280), (-.375, 1.268), (-.660, .872)], .035), lat))
    cab = cabin(car, base, roof, [9, .14, .16, 9, .16, .14], [7, 15, 6, 6, 15, 7], windows, seat_on=shell, arc=3, crown=.052, roof_r=.10, belly=.022, rows=7, roof_rows=4)

    # ---- recortes
    if hi:   # vertices junto a la cabina y los faros: la sombra de contacto no se estira por el capo
        shell = refine(shell, np.maximum(sd_poly(top(shell.p), [(a[0], a[2]) for a in base]) - .012, .6 - shell.p[:, 1]), .050)
        shell = refine(shell, np.maximum(sd_circle(np.stack([np.abs(shell.p[:, 0]), shell.p[:, 1]], 1), (.472, .676), .150), .9 - shell.p[:, 2]), .060)
    shell = clip(shell, -np.maximum(sd_poly(top(shell.p), [(a[0] * .95, (a[2] + .1) * .955 - .1) for a in base]), .6 - shell.p[:, 1])); shell = join([shell, flange(shell, .004, .05, .3)])
    for az, R, Ra in ((ZF, RF, AF), (ZR, RR, AR)): shell = arch(shell, az, R, Ra, lip=.004, depth=.02, xmin=.25)
    # capo-lata: la tapa va enrollada con su llave y debajo quedan las sardinas en aceite
    hp = [(-.345, .80), (.345, .80), (.325, 1.20), (.22, 1.335), (-.22, 1.335), (-.325, 1.20)]; hf = lambda p: np.maximum(sd_poly(top(p), hp, .075), .55 - p[:, 1])
    shell, lid = cut_fn(shell, hf, .004, .006, .012)
    hole = clip(refine(s0, hf(s0.p), .09), hf(refine(s0, hf(s0.p), .09).p))
    wall = []
    for L_, cl in loops(hole, True, 8): P, N, T, B, k = frame(hole, L_, cl); wall.append(grid(np.stack([P, P - N * .085]), np.stack([-B, -B]), closed_v=cl).mat('lacquer'))
    J(*wall, hole.off(-.078).mat('oil'), loop_tube(hole, .0105, 6, .002, .004, 'tin'), loop_tube(hole, .0055, 4, -.016, -.006, 'lacquer'))
    hv = bvh_of(s0); hy = lambda x, z: ray(hv, (x, 2, z), (0, -1, 0))[0][1]
    for i in range(6):
        x = (i - 2.5) * .101; zs = np.linspace(.90 + .012 * (i % 2), 1.300 - .055 * (abs(i - 2.5) / 2.5)**2 - .010 * (i % 2), cnt(9, 6)); P = A([(x * (1 - .10 * sstep(1.05, 1.3, z)) + .010 * math.sin(z * 14 + i), hy(x, z) - .044, z) for z in zs]); J(fish(P, (0, 1, .35), .108, .062, hi, .12))
    zc = 1.005; flat = clip(lid, lid.p[:, 2] - zc); car.node('hood', (0, .85, .80)); add_panel(car, 'hood', flat, (0, .85, .80), .012, 'tin')
    xs = np.linspace(-.322, .322, cnt(8, 4) + 1); ns = cnt(30, 14); u = np.linspace(0, 1, ns + 1); ang = -PI / 2 + u * 2 * PI * 1.8; rr = .062 - .030 * u; roll = []   # rollo de hojalata
    edge = A([(x, hy(x, zc), zc) for x in xs]); ey = edge[:, 1] * .55 + edge[:, 1].min() * .45; Pz = zc + np.cos(ang) * rr; Py = np.sin(ang) * rr + .062
    P = np.stack([np.stack([np.full(ns + 1, x), y + Py, Pz], -1) for x, y in zip(xs, ey)]); N = np.stack([np.stack([0 * ang, np.sin(ang), np.cos(ang)], -1)] * len(xs)); g = grid(P, N).mat('tin'); g.m[:, 2] = .25; car.add('hood', 'trim', g, g.flip(.0035).mat('tin'))
    rim = [tube(P[i][: int(ns * .62)] , .0045, 4, 'tin', caps=False) for i in (0, -1)]; ky = ey.mean() + .062; car.add('hood', 'trim', *rim)
    car.add('hood', 'trim', tube([(-.385, ky, zc), (.47, ky, zc)], .0135, 8, 'steel'), tube(smooth_path([(.455, ky, zc), (.50, ky + .062, zc), (.585, ky + .062, zc), (.63, ky, zc), (.585, ky - .062, zc), (.50, ky - .062, zc), (.457, ky, zc)], .035, 3), .0135, 8, 'steel'), rbox(.05, .05, .018, .006, 'steel').T((.462, ky, zc)), ball(.021, seg=8, mat='steel').T((-.388, ky, zc)))

    # ---- tapa del motor: bisagra arriba, recortada a radial y apuntalada a medio abrir
    tf = lambda p: np.maximum(sd_poly(front(p), [(-.40, .40), (.40, .40), (.405, .72), (.35, 1.0), (-.35, 1.0), (-.405, .72)], .06), p[:, 2] + .965)
    shell, trunk = cut_fn(shell, tf, .006, .004, .025); trunk = clip(trunk, .655 - trunk.p[:, 1]); hy0 = -ray(hv, (0, 2, -.965), (0, -1, 0))[0][1]; hinge = A([0, -hy0, -.965]); Rl = euler((.87, 0, 0)); trunk = trunk.T(-hinge).M(Rl, hinge + [0, .022, 0]); trunk = join([trunk, flange(trunk, .003, .012, 1.)])
    tx = [(-.205, -1.13), (-.075, -1.13), (.075, -1.13), (.205, -1.13)]; hd = lambda m: np.minimum.reduce([sd_circle(top(m.p), c, .050) for c in tx]); trunk = refine(trunk, hd(trunk), .045); trunk = clip(trunk, -hd(trunk)); car.node('trunk', hinge); car.add('trunk', 'paint', trunk); car.add('trunk', 'trim', trunk.flip(.010).mat('tin'))
    if hi: car.add('trunk', 'trim', loop_tube(clip(trunk, hd(trunk) - .02), .007, 5, 0, .003, 'rubber', 6))
    tv = bvh_of(trunk)
    for s in (-1, 1):
        a = A([s * .425, .66, -1.33]); b = A([s * .375, 1.06, -1.40]); h, _ = ray(tv, (s * .33, .5, -1.38), (0, 1, 0)); b = b if h is None else h; J(tube([a, b], .0095, 7, 'chrome'), ball(.018, seg=8, mat='chrome').T(a)); car.add('trunk', 'trim', ball(.017, seg=7, mat='chrome').T(b), *[rbox(.05, .02, .07, .005, 'chrome').T(hinge + [s * .24, .012, 0])])

    # ---- puertas
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.505, 1.2), (.560, .60), (.520, .285), (-.300, .285), (-.420, .52), (-.372, 1.2)], .05), .35 - np.abs(p[:, 0])), .006, .004, .03)
    # boca triste: toma del radiador de aceite
    mo = lambda p: np.maximum((np.abs(p[:, 1] - (.555 - 1.5 * p[:, 0]**2)) - .036 * np.sqrt(np.clip(1.02 - (p[:, 0] / .20)**2, 0, 1))) * .8, np.maximum(np.abs(p[:, 0]) - .20, 1.0 - p[:, 2])); shell, bk = recess_fn(shell, mo, .06, .035, r=.008, mat='void', wear=.4); J(bk, loop_tube(clip(refine(s0, mo(s0.p), .035), -mo(refine(s0, mo(s0.p), .035).p)), .0095, 6, .002, .004, 'chrome'))
    if hi: J(*[rbox(.007, .075, .012, .002, 'steel').T((x, .553 - 1.5 * x * x, ray(hv, (x, .55, 3), (0, 0, -1))[0][2] - .022)) for x in np.linspace(-.15, .15, 9)])
    car.add('body', 'paint', shell); add_doors(car, doors, (.66, .52, .53), 'redleather', (.700, -.25), (.590, .47))

    # ---- aletines y pasos de rueda
    for az, R, Ra, xo, w, f in ((ZF, RF, AF, .818, .105, 1), (ZR, RR, AR, .868, .085, 0)):
        g, t = flare(sv, az, R, Ra, xo, w, hi, f); car.add('body', 'paint', g.both()); J(t.both() if hi else None); J(wheelwell(car, az, Ra + .006, R, .43 if f else .49, xo - .04)); fl = g if not f else None
    fv = bvh_of(fl)

    # ---- faros: ojos de pescado con parpado caido
    for s in (-1, 1):
        z = ray(sv, (s * .465, .665, 4), (0, 0, -1))[0][2] + .078; E = A([s * .472, .676, z]); R = euler((-.10, s * .16, 0)); tr, li = lean(1 if hi else .55, headlight, .118, .07); J(tr.M(R, E), lathe([(-.17, .085), (-.05, .125), (-.004, .133), (.010, .128)], 24, 'z', r=.01, mat='chrome').M(R, E)); car.add('body', 'light', *[m.M(R, E) for m in li]); car.empty('headlight_' + ('L' if s > 0 else 'R'), E + [0, 0, .03]); J(lathe([(.0165, .046), (.0255, .034), (.0275, 0)], 14, 'z', r=.004, mat='gloss').T((-s * .010, -.016, 0)).M(R, E), ball(.011, seg=7, mat='white').T((-s * .010 + .014, .004, .0225)).M(R, E))
        Rl = R @ euler((.30, 0, -s * .36)); car.add('body', 'paint', *[(lambda k: join([k, k.flip(.004)]))(ball(.139, .139, .092, 18, 'paint', .52).M(Rl, E + [0, -.006, -.018]))]); J(tube([Rl @ (A([math.sin(a) * .139 * .854, .139 * .52, math.cos(a) * .092 * .854])) + E + [0, -.006, -.018] for a in np.linspace(-1.50, 1.50, cnt(14, 8))], .0065, 5, 'chrome'))
        q = ray(sv, (s * .30, .47, 4), (0, 0, -1)); car.add('body', 'light', lamp(lathe([(0, .036), (.018, .030), (.026, 0)], 12, 'z', r=.008), 'orange', .66).M(basis(q[1]), q[0])); J(lathe([(-.01, .044), (.008, .042), (.010, .034)], 12, 'z', mat='chrome').M(basis(q[1]), q[0]))
        # pilotos sobre el aletin trasero
        for x, y, c, ty, r in ((s * .665, .585, 'red', .33, .050), (s * .775, .555, 'orange', .66, .034)):
            h, n = ray(fv, (abs(x), y, -4), (0, 0, 1))
            if h is None: continue
            h, n = h * [s, 1, 1], nrm(n * [s, 1, 1] + [0, 0, -.8]); J(lathe([(-.05, r * .8), (-.005, r * 1.18), (.014, r * 1.14), (.018, r * .98)], 16, 'z', r=.004, mat='chrome').M(basis(n), h + n * .012)); car.add('body', 'light', lamp(lathe([(.012, r), (.030, r * .75), (.042, 0)], 14, 'z', r=.01), c, ty).M(basis(n), h + n * .012))

    # ---- junquillos de cintura, limpias, antena
    def strip(z0, z1, node):
        for s in (-1, 1):
            q = [ray(sv, (s * 1.5, .752, z), (-s, 0, 0))[0] for z in np.linspace(z0, z1, max(2, int(abs(z1 - z0) / .1) + 1))]; car.add(node if node == 'body' else node + ('L' if s > 0 else 'R'), 'trim', tube(A(q) + [s * .002, 0, 0], .0095, 5, 'chrome', squash=1.25))
    strip(1.00, .575, 'body'); strip(.535, -.375, 'door_'); strip(-.415, -1.08, 'body')

    # ---- defensa delantera con los espetos
    car.node('bumper_F', (0, .39, 1.52)); F = lambda *m: car.add('bumper_F', 'trim', *m); x = np.linspace(-.70, .70, cnt(12, 6) + 1); path = np.stack([x, np.full(len(x), .385), 1.560 - .16 * (np.abs(x) / .70)**2.4], 1); path = np.concatenate([[path[0] + [-.05, 0, -.10]], path, [path[-1] + [.05, 0, -.10]]])
    F(sweep(path, [(.02, -.045), (-.012, -.040), (-.026, 0), (-.012, .040), (.02, .045)], .010, mat='chrome', arc=2))
    for s in (-1, 1): F(rbox(.045, .150, .045, .014, 'chrome').T((s * .50, .400, 1.525)), rbox(.05, .05, .24, .008, 'iron').T((s * .26, .38, 1.43)))
    F(tube([(-.44, .475, 1.585), (.44, .475, 1.585)], .017, 8, 'iron'), *[rbox(.03, .12, .035, .006, 'iron').T((s * .34, .43, 1.570)) for s in (-1, 1)])
    for i in range(7):
        u = (i - 3) / 3; D = nrm(A([u * .30, .13 + .05 * (i % 2), 1])); L = .42 - .05 * abs(u) + .04 * (i % 2); B = A([u * .40, .475, 1.585]); F(spike(L, .0135 if hi else .018, 7, 'steel', False).M(basis(D), B - D * .05))
        if hi: F(torus(.022, .0055, 10, 5, 'z', 'steel').M(basis(D) @ euler((0, PI / 2, 0)), B - D * .068), lathe([(-.018, .020), (.018, .020)], 8, 'z', mat='steel').M(basis(D), B))
        for k in ((.40, .62) if i in (1, 5) else (.52,) if i in (3,) else (.36,) if i in (0, 6) else ()):   # sardinas ensartadas
            up = nrm(A([.32 * math.sin(i * 2.1 + k * 5), 1, 0])); c = B + D * L * k; q = np.linspace(-.105, .095, cnt(8, 5)); F(fish([c + up * t + D * .012 * math.cos(t * 16) for t in q], D, .062, .036, hi, .15, (1, -1)))

    # ---- motor en estrella, trompetas y escapes
    ax = A([0, math.sin(.33), -math.cos(.33)]); EC = A([0, .645, -1.335]); J(lean(.92, radial, hi).M(basis(ax), EC)); car.empty('engine', (0, .92, -1.35), (0, 1, -.4))
    for x, z in tx: J(lathe([(0, .026), (.10, .026), (.19, .030), (.235, .040), (.252, .056), (.248, .058), (.225, .040), (.10, .020)] if hi else [(.05, .026), (.18, .028), (.252, .056), (.18, .02)], 14, 'y', r=.004 if hi else 0, mat='chrome').T((x, .965, z), (-.06, 0, 0)), disc(.024, 10, 'y', 'void').T((x, 1.10, z)))
    J(rbox(.54, .05, .10, .014, 'alu').T((0, .945, -1.13)), rbox(.40, .16, .09, .02, 'alu').T((0, .86, -1.12)), tube([(-.30, .955, -1.19), (.30, .955, -1.19)], .008, 6, 'red'))
    for s in (-1, 1):
        p = smooth_path([(s * .215, .50, -1.36), (s * .33, .435, -1.50), (s * .455, .435, -1.575), (s * .505, .60, -1.595)], .085, 4); J(tube(p, .031, 9, 'chrome', caps=False)); a = A([s * .490, .55, -1.588]); b = A([s * .550, .985, -1.700]); m = cnt(7, 4); t = np.linspace(0, 1, m); J(tube(a + (b - a) * t[:, None], np.interp(t, [0, .15, 1], [.034, .040, .066]), 14, 'chrome', hollow=True), *[torus(.050, .006, 14, 5, 'z', 'steel').M(basis(b - a), lerp(a, b, .45))]); car.empty('exhaust_' + ('L' if s > 0 else 'R'), b, b - a)
        J(rbox(.07, .02, .20, .004, 'iron').T((s * .42, .47, -1.46), (0, s * .5, 0)))
    # hueco del motor
    J(rbox(.92, .46, .02, .004, 'black').T((0, .60, -.985)), rbox(.94, .02, .52, .004, 'black').T((0, .335, -1.18)), *[plate([(.98, .77), (1.12, .69), (1.28, .57), (1.39, .44), (1.40, .33), (.98, .33)], .012, .003, 'black').T((s * .425, 0, 0), (0, PI / 2, 0)) for s in (-1, 1)])

    # ---- defensas traseras y matricula
    car.node('bumper_R', (0, .39, -1.50)); B = lambda *m: car.add('bumper_R', 'trim', *m); x = np.linspace(-.66, .66, cnt(12, 6) + 1); path = np.stack([-x, np.full(len(x), .335), -1.560 + .13 * (np.abs(x) / .66)**2.4], 1); B(sweep(path, [(.02, -.040), (-.012, -.036), (-.026, 0), (-.012, .036), (.02, .040)], .010, mat='chrome', arc=2))
    for s in (-1, 1): B(rbox(.045, .135, .045, .014, 'chrome').T((s * .33, .345, -1.575)), rbox(.05, .05, .22, .008, 'iron').T((s * .30, .33, -1.44)))
    car.add('bumper_R', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .345, -1.600)))

    # ---- baca y equipaje
    roofy, X, Z0, Z1 = 1.440, .445, -.60, .34; cv = bvh_of(cab); J(tube(smooth_path([(-X, roofy, Z0), (X, roofy, Z0), (X, roofy, Z1), (-X, roofy, Z1), (-X, roofy, Z0 + .02)], .07, 3), .0135, 7, 'chrome'), tube(smooth_path([(-X, roofy + .065, Z0), (X, roofy + .065, Z0), (X, roofy + .065, Z1), (-X, roofy + .065, Z1), (-X, roofy + .065, Z0 + .02)], .07, 3), .0105, 6, 'chrome'))
    for s in (-1, 1):
        for z in (.20, -.10, -.38): h, n = ray(cv, (s * .405, 2, z * .92), (0, -1, 0)); J(tube([(s * X, roofy + .065, z), (s * X, roofy, z), h + n * .012], .0095, 6, 'chrome'), rbox(.05, .05, .020, .006, 'black').M(basis(n), h + n * .006) if hi else None)
    for z in (.27, .12, -.03, -.18, -.33, -.50): J(rbox(2 * X, .014, .055, .003, 'wood').T((0, roofy + .006, z)))
    y0 = roofy + .014; J(straw_mat(.86, .070).T((.01, y0 + .070, .262), (0, .03, 0)))
    J(suitcase(.64, .185, .43, 'case1', hi).T((.02, y0 + .093, -.035), (0, -.03, 0))); J(suitcase(.47, .135, .32, 'case2', hi, 'case1').T((-.045, y0 + .254, -.015), (0, .16, 0)))
    # nevera de playa
    c = A([-.20, y0 + .125, -.435]); J(rbox(.40, .25, .285, .022, 'red').T(c), rbox(.42, .062, .305, .022, 'nylon').T(c + [0, .150, 0]), rbox(.404, .045, .289, .006, 'nylon').T(c + [0, -.035, 0]), tube(smooth_path([(-.205, .10, 0), (-.225, .215, 0), (.225, .215, 0), (.205, .10, 0)], .04, 3), .0125, 6, 'nylon').T(c, (-.5, 0, 0)))
    if hi: J(rbox(.12, .055, .012, .004, 'back').T(c + [0, .030, -.146]), *[rbox(.03, .05, .016, .004, 'chrome').T(c + [s * .12, .112, -.152]) for s in (-1, 1)])
    J(swim_ring(.150, .052).M(euler((-.30, .14, 0)), (.235, y0 + .200, -.395)))
    J(beach_chair(hi).M(euler((0, PI + .02, .10)), (-.430, y0 + .215, .03)))
    J(parasol(1.36).M(basis([-.10, -.012, 1]), (.10, y0 + .392, -.07)))
    # cuerdas
    R = lambda *p: J(tube(smooth_path(p, .035, 2), .0085, 5, 'rope', caps=False)); t = y0
    if not hi: R = lambda *p: None
    R((X, t, .06), (.355, t + .19, .06), (.175, t + .335, .05), (.10, t + .475, .05), (.01, t + .335, .05), (-.30, t + .335, .04), (-.475, t + .44, .03), (-X - .015, t, .02)); R((X, t, -.17), (.352, t + .185, -.17), (.14, t + .335, -.16), (.115, t + .478, -.16), (.03, t + .335, -.16), (-.29, t + .325, -.15), (-.475, t + .44, -.12), (-X - .015, t, -.13))
    R((-X, t, -.50), (-.425, t + .28, -.46), (-.40, t + .322, -.44), (.0, t + .322, -.44), (.095, t + .46, -.44), (.16, t + .40, -.44), (.235, t + .24, -.46), (.30, t + .10, -.50), (X, t, -.52)); R((-.25, t, Z1), (-.25, t + .10, .345), (-.25, t + .152, .25), (-.25, t + .02, .19)); R((.27, t, Z1), (.27, t + .10, .345), (.27, t + .152, .25), (.27, t + .02, .19))
    # tablilla trasera de la baca
    car.add('body', 'paint', plate([(-.445, -.068), (.445, -.068), (.445, .068), (-.445, .068)], .014, .004, 'paint', r=.025).T((0, 1.440, -.632), (-.10, 0, 0))); J(*[bolt(.012, .008, 'steel').T((s * .405, 1.440, -.640), (0, PI, 0)) for s in (-1, 1)])

    # ---- limpiaparabrisas y antena
    gv = bvh_of(car.nodes['glass_windshield']['prims']['glass'][0])
    if hi:
        for s in (-1, 1):
            q = [ray(gv, (x, y, 5), (0, 0, -1)) for x, y in ((s * .10 + .12, .925), (s * .10 - .12, 1.03))]
            if all(h[0] is not None for h in q): a, b = q[0][0] + q[0][1] * .012, q[1][0] + q[1][1] * .012; J(tube([a, b], .006, 5, 'chrome'), rbox(.012, .012, .22, .003, 'rubber').M(basis(b - a), lerp(a, b, .62) - q[1][1] * .004))
        J(tube([(.60, .775, .66), (.625, 1.42, .50)], np.array([.0045, .0025]), 5, 'chrome'), ball(.016, seg=7, mat='red').T((.625, 1.425, .50)))

    # ---- interior
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .3, -.1)); I(tub(.50, .27, .80, -.86, .62, 'cloth', .08)); I(dash(.98, .44, .60, .64, .835, 'cream', ((.25, 1),), 'darksteel'))
    for s in (-1, 1): I(lean(.7, seat, 'redleather', .36, .42, 'cream').T((s * .245, .29, -.20)) if hi else rbox(.42, .46, .12, .02, 'redleather').T((s * .245, .58, -.44), (-.2, 0, 0)))
    I(rbox(.92, .24, .12, .03, 'redleather').T((0, .60, -.74), (-.2, 0, 0)), rbox(.92, .10, .34, .03, 'redleather').T((0, .43, -.62)), plate([(-.50, .62), (.50, .62), (.34, .78), (-.34, .78)], .02, .004, 'cloth').T((0, .830, 0), (-PI / 2, 0, 0)))
    I(steering(.172, 'cream', 2, 'chrome').T((.245, .800, .235), (.50, 0, 0)))
    if hi: I(shifter((0, .40, .08), 'white'), rbox(.13, .040, .012, .010, 'gloss').T((0, 1.275, .20), (.25, 0, 0)))

    # ---- Avi Quimet
    def head(hy):
        o = [ball(.098, .070, .108, 14, 'beret', .05).T((0, hy + .035, -.004), (-.10, 0, 0)), torus(.0915, .017, 18, 6, 'y', 'black').T((0, hy + .040, -.002), (-.10, 0, 0), (1, .9, 1.12)),
             tube(smooth_path([(.02, hy + .070, -.02), (.0, hy + .135, -.03), (-.085, hy + .125, -.045), (-.135, hy + .035, -.05)], .05, 3), np.interp(np.arange(len(smooth_path([(.02, hy + .070, -.02), (.0, hy + .135, -.03), (-.085, hy + .125, -.045), (-.135, hy + .035, -.05)], .05, 3))), [0, 6, 12], [.082, .050, .026]), 9, 'beret')]
        for s in (-1, 1): o += [torus(.036, .0075, 14, 6, 'z', 'gloss').T((s * .041, hy + .006, .104)), lathe([(0, .034), (.010, .022), (.013, 0)], 12, 'z', r=.01, mat='lens').T((s * .041, hy + .006, .100)), ball(.0135, .0135, .006, 8, 'gloss').T((s * .036, hy + .002, .113)), soft(.080, .036, .034, .85, 9, 'cotton').T((s * .040, hy - .050, .108), (0, 0, -s * .32)), soft(.052, .018, .02, .8, 8, 'cotton').T((s * .042, hy + .052, .098), (0, 0, s * .12)), soft(.03, .07, .06, .8, 8, 'cotton').T((s * .084, hy + .005, -.025)), ball(.018, .034, .024, 8, 'old').T((s * .098, hy - .004, .0))]
        return o + [ball(.022, .026, .030, 9, 'old').T((0, hy - .018, .122)), rbox(.03, .006, .006, .002, 'gloss').T((0, hy + .012, .108))]
    car.node('driver', (.245, .50, -.22)); fg = lean(.74, figure, 'sardina', ((.125, .335, .45), (-.125, .335, .45)), 0., ('cotton', 'denim', 'old', 'old', 'old'), head) if hi else join([ball(.10, .085, .11, 8, 'beret').T((0, .67, -.01)), ball(.088, .115, .10, 8, 'old').T((0, .62, .01)), rbox(.15, .035, .04, .01, 'cotton').T((0, .57, .10)), rbox(.36, .46, .24, .06, 'cotton').T((0, .26, 0))]); car.add('driver', 'trim', fg.T((.245, .50, -.22), (.05, 0, 0), .93))

    J(underbody(car, .20, 1.30, -1.25, .42) if hi else rbox(.84, .06, 2.5, .01, 'black').T((0, .22, 0))); J(*[rbox(.05, .10, .98, .012, 'black').T((s * .545, .275, .02)) for s in (-1, 1)], rbox(1.06, .02, 1.40, .004, 'black').T((0, .25, .0)))

    # ---- ruedas: llanta crema, tapacubos cromado y banda blanca
    def wh(R, Wd, rim, dish):
        q = Wd / 2; x0 = q * .82; f = x0 - dish; ro = rim - .024; h = R - rim
        if not hi: return {'tire': [tire(R, Wd, rim, 30)], 'trim': [lathe([(x0 + .008, rim + .006), (x0 + .009, rim - .010), (f, ro)], 24, 'x', r=0, mat='chrome'), lathe([(f, ro), (f + .012, .062)], 20, 'x', r=0, mat='cream'), lathe([(f + .012, .072), (f + .040, .058), (f + .060, 0)], 14, 'x', r=0, mat='chrome'), lathe([(q + .016, rim), (q + .018, rim + h * .46)], 32, 'x', r=0, mat='cream', inv=True)]}
        T = [lathe([(x0 - .004, rim + .002), (x0 + .008, rim + .004), (x0 + .009, rim - .010), (x0 - .004, rim - .015), (f, ro), (f - .03, ro)], 32, 'x', r=.004, mat='chrome'), lathe([(-q * .82, rim + .004), (-q * .78, rim - .03), (-q * .4, rim - .04), (-q * .4, 0)], 18, 'x', r=0, mat='darksteel', inv=True),
             lathe([(f - .015, ro + .004), (f + .012, ro * .86), (f + .016, ro * .74), (f + .002, ro * .58), (f + .012, .05)], 22, 'x', r=.006, mat='cream'), lathe([(f + .002, .072), (f + .024, .070), (f + .048, .050), (f + .060, 0)], 22, 'x', r=.022, arc=2, mat='chrome'), torus(ro * .985, .0045, 24, 4, 'x', 'red').T((f + .002, 0, 0)),
             lathe([(q * .88, rim + h * .08), (q + .0045, rim + h * .26), (q + .0105, rim + h * .44), (q + .0085, rim + h * .46)], 32, 'x', r=.006, mat='cream', inv=True)]
        T[-1].m[:, 0] = .75; T[0].m[:, 2] = np.where(T[0].p[:, 0] > x0 - .003, .7, 0)
        if hi: T += [rbox(.010, .014, ro * .22, .003, 'void').T((f + .0125, 0, ro * .79)).T(rot=(i * PI / 5, 0, 0)) for i in range(10)]
        return {'tire': [tire(R, Wd, rim, 32)], 'trim': T}
    wheels4(car, wh(RF, d.widthF, .160, .030), wh(RR, d.widthR, .180, .070))
    if not hi:   # de lejos el desgaste de los cantos se comeria la matricula y el cartel
        for m in car.nodes['bumper_R']['prims']['paint'] + car.nodes['body']['prims']['paint'][-1:]: m.m[:, 2] = 0
    for n in car.nodes.values(): n['o'] = np.round(n['o'] * 4096) / 4096


if __name__ == '__main__': run('sardina', build)
