"""EL NAUFRAGIO: llaut de pesca atornillado a un chasis de camion, con ancla, arpones y espolon."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carlib
from carparts import *

# posiciones y normales redondeadas: no se nota y el GLB comprime casi a la mitad
_fin = carlib.finalize
def _round(prims):
    out = _fin(prims)
    for k, m in out.items():
        m.p = np.round(m.p * 4096) / 4096; m.n = np.round(m.n * (256 if k == 'paint' else 96)) / (256 if k == 'paint' else 96); m.uv = np.round(m.uv * 8192) / 8192 if k != 'trim' else m.uv * 0
    return out
carlib.finalize = _round
carlib.LOD_TRIS.update(paint=4400, trim=3400)   # el casco lejano necesita algo mas de chapa que de herrajes

# ------------------------------------------------------------------ formas del casco
# s = z a la altura de la regala (popa W0 .. roda W1); t = 0 quilla .. 1 regala
W0, W1 = -2.46, 2.42
KEEL = C([(W0, .66), (-1.9, .56), (-1.2, .52), (1.2, .52), (1.8, .56), (W1, .66)], .15)
SHEER = C([(W0, 1.38), (-1.6, 1.215), (-.6, 1.13), (.3, 1.15), (1.1, 1.32), (1.8, 1.57), (W1, 1.86)], .22)
BEAM = C([(W0, .77), (-1.7, .87), (-.7, .905), (.3, .89), (1.0, .79), (1.6, .575), (2.1, .285), (W1, .034)], .15)
MID = C([(0, 0), (.06, .40), (.14, .62), (.28, .83), (.45, .945), (.65, .99), (.85, 1.0), (1, .985)], .03)
BOW = C([(0, 0), (.1, .12), (.25, .29), (.45, .50), (.7, .75), (.88, .92), (1, 1)], .03)
STN = C([(0, .0), (.08, .16), (.2, .46), (.35, .74), (.5, .90), (.7, .985), (.85, 1), (1, .97)], .03)
ZB = C([(0, 1.72), (.15, 1.94), (.4, 2.14), (.7, 2.30), (1, W1)], .05)
ZS = lambda t: -2.30 - .16 * t
TS = (0, .05, .13, .23, .34, .45, .56, .67, .79, 1.)   # costuras de las tracas; la ultima es la cinta crema
RUB = .79


def hull(s, t, off=0.):
    """Punto y normal del costado de babor."""
    s, t = np.broadcast_arrays(A(s, float), A(t, float)); e = 1e-3

    def f(s, t):
        k = (s - W0) / (W1 - W0); wb = sstep(.15, 2.1, s); ws = sstep(-1.1, W0, s); yk = KEEL(s)
        return np.stack([np.maximum(BEAM(s), .01) * (MID(t) * (1 - wb - ws) + BOW(t) * wb + STN(t) * ws), yk + (SHEER(s) - yk) * t, ZS(t) + (ZB(t) - ZS(t)) * k], -1)
    P = f(s, t); N = nrm(np.cross(f(s, t + e) - f(s, t - e), f(s + e, t) - f(s - e, t)))
    return P + N * off, N


def at(z, y, off=0.):
    """Punto y normal del costado a una altura y un largo reales."""
    s = A(z, float)
    for _ in range(8): t = np.clip((y - KEEL(s)) / (SHEER(s) - KEEL(s)), 0, 1.02); s = W0 + (z - ZS(t)) / (ZB(t) - ZS(t)) * (W1 - W0)
    return hull(s, t, off)


def deck_y(z):
    return SHEER(z) - .13


def skin(P, ref=None, cu=False, cv=False, mat='paint', up=None):
    """Superficie suave a partir de una rejilla de puntos; las normales se alejan de ref (punto o lista de puntos)."""
    g = lambda a, ax, c: (np.roll(a, -1, ax) - np.roll(a, 1, ax)) if c else np.gradient(a, axis=ax)
    N = nrm(np.cross(g(P, 0, cu), g(P, 1, cv))); r = P.mean((0, 1)) if ref is None else A(ref, float)
    if ((P - r) * N).sum() < 0: N = -N
    if up is not None: N = nrm(N * (1 - up[:, None, None]) + A([0, 1., 0]) * up[:, None, None])
    return grid(P, N, closed_u=cu, closed_v=cv).mat(mat)


def cord(P, r=.004, mat='tan', **k):
    """Cabo fino: tubo de tres caras."""
    P = A(P, float); T = nrm(np.gradient(P, axis=0)); u = np.where(np.abs(T[:, 1:2]) < .9, A([[0, 1., 0]]), A([[1., 0, 0]])); U = nrm(np.cross(T, u)); V = np.cross(T, U); a = np.arange(3) * 2 * PI / 3
    d = np.cos(a)[:, None, None] * U[None] + np.sin(a)[:, None, None] * V[None]
    return grid(P[None] + d * r, d, closed_u=True).mat(mat, **k)


def sag(a, b, h, n=7):
    t = np.linspace(0, 1, n)[:, None]; return A(a) * (1 - t) + A(b) * t - A([0, h, 0]) * (4 * t * (1 - t))


ROPE = dict(color=(.42, .29, .14), rough=.95)


def planking(ss):
    """Casco de tingladillo: cada traca monta sobre la de abajo y deja su sombra."""
    ms, h = [], .012
    if carlib.Q < .7: return grid(*hull(ss[:, None], A([0, .1, .23, .42, .62, .79, .9, 1.])[None]))
    for i, (a, b) in enumerate(zip(TS[:-1], TS[1:])):
        ts = A([.79, .83, .895, .965, 1.]) if i == 8 else np.linspace(a, b, 3 if i < 4 else 2); P, N = hull(ss[:, None], ts[None]); L = np.linalg.norm(P[:, -1] - P[:, 0], axis=1)[:, None, None]; T = nrm(P[:, -1:] - P[:, :1])
        m = grid(P + N * (h * (b - ts) / (b - a))[None, :, None], nrm(N + T * h / np.maximum(L, .03))); m.m[:, 2] = np.repeat([[.30] + [.08] * (len(ts) - 1)], len(ss), 0).ravel(); ms.append(m)
        if i:
            Q0 = np.stack([P[:, 0] + N[:, 0] * h, P[:, 0] - N[:, 0] * .001], 1); st = grid(Q0, np.broadcast_to(nrm(N[:, :1] * .5 - T), Q0.shape)); st.c = np.tile([[.45] * 3, [.08] * 3], (len(ss), 1)); ms.append(st)
    return join(ms).fix()


def anchor():
    """Ancla de almirantazgo en el plano XY; origen en la cruz, cana hacia +Y. Alto ~ .84."""
    ms = [tube([(0, 0, 0), (0, .40, 0), (0, .80, 0)], [.036, .030, .026], 8, 'iron'), torus(.062, .013, 14, 6, 'z', 'iron').T((0, .845, 0)), tube([(-.27, .69, 0), (0, .69, 0), (.27, .69, 0)], [.018, .030, .018], 8, 'wood')]
    for s in (-1, 1):
        ms += [torus(.025, .008, 8, 5, 'x', 'iron').T((s * .13, .69, 0)), ball(.026, seg=8, mat='iron').T((s * .28, .69, 0))]
        a = np.linspace(0, 1.22, 8); P = np.stack([s * np.sin(a) * .34, .30 - np.cos(a) * .34, 0 * a], -1); ms.append(tube(P, np.linspace(.038, .020, 8), 8, 'iron'))
        ms.append(plate([(-.085, -.075), (0, .13), (.085, -.075), (0, -.045)], .026, .007, 'iron').T((s * .322, .215, .0), (0, 0, -s * .33)))
    return join(ms)


def harpoon(L=1.0):
    """Arpon a lo largo de +Z; origen en la punta del asta."""
    ms = [tube([(0, 0, -L), (0, 0, -L * .5), (0, 0, 0)], .019, 7, 'wood'), lathe([(-.05, .021), (.05, .024), (.07, .014), (.20, .011), (.205, 0)], 8, 'z', r=.004, mat='steel'),
          plate([(0, .20), (.045, .03), (.014, .055), (-.014, .055), (-.045, .03)], .012, .004, 'steel').T((0, 0, .17), (PI / 2, 0, 0))]
    ms += [torus(.021, .006, 8, 4, 'z', 'tan').T((0, 0, -.09 - .012 * i)).mat('tan', **ROPE) for i in range(4)] if carlib.Q > .7 else []
    return join(ms)


def fish(L=.26, mat='alu', bend=0.):
    m = ball(L * .085, L * .13, L * .40, 9, mat); m.m[:, 0] = .22; m.c = np.where((m.p[:, 1] > L * .03)[:, None], m.c * [.25, .34, .42], m.c); m.p[:, 0] += bend * m.p[:, 2]**2 / L
    t = plate([(-.02, 0), (-L * .16, -L * .22), (0, -L * .15), (L * .16, -L * .22), (.02, 0)], .006, .002, 'steel').T((bend * L * .16, 0, -L * .36), (PI / 2, 0, 0)).T(rot=(0, 0, PI / 2))
    return join([m, t, ball(L * .02, seg=6, mat='gloss').T((L * .068, L * .03, L * .28)), ball(L * .02, seg=6, mat='gloss').T((-L * .068, L * .03, L * .28))])


def crate(w, h, l, slats=2, mat='wood', col=(.42, .27, .13)):
    """Caja de listones abierta por arriba, origen en el fondo."""
    ms = [rbox(w, .012, l, .003, mat).T((0, .008, 0))]; hh = h / slats
    for i in range(slats):
        y = hh * (i + .5)
        for s in (-1, 1): ms += [rbox(w, hh * .84, .014, .004, mat).T((0, y, s * l / 2)), rbox(.014, hh * .84, l, .004, mat).T((s * w / 2, y, 0))]
    for a in (-1, 1):
        for b in (-1, 1): ms.append(rbox(.028, h, .028, .004, mat).T((a * (w / 2 - .02), h / 2, b * (l / 2 - .02))))
    return join(ms).mat(mat, color=col)


def ice(w, l, seed=1):
    """Lecho de hielo picado."""
    r = np.random.default_rng(seed); n, k = 9, 7; x, z = np.meshgrid(np.linspace(-w / 2, w / 2, n), np.linspace(-l / 2, l / 2, k), indexing='ij'); y = r.random((n, k)) * .035
    P = np.stack([x + r.random((n, k)) * .012, y, z], -1); f = grid(P, np.zeros_like(P) + [0, 1., 0]); q = f.p[f.f]; nn = nrm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])); nn *= np.sign(nn[:, 1:2])   # facetas vivas
    return Mesh(q.reshape(-1, 3), np.repeat(nn, 3, 0), np.arange(len(q) * 3)).fix().mat('white', color=(.72, .82, .86), rough=.16)


def coil(R=.15, n=4, r=.021):
    """Adujada de cabo."""
    k = cnt(n * 15, 16); a = np.linspace(0, n * 2 * PI, k); rr = R - .012 * np.sin(a * .5)
    return tube(np.stack([np.cos(a) * rr, r + a / (2 * PI) * r * 1.55, np.sin(a) * rr], -1), r, 6, 'tan').mat('tan', **ROPE)


def net(S, U, V, cell=.085, r=.0042):
    """Red: mallas en rombo sobre la superficie S(u, v), con u, v en metros."""
    out = []; c = cell * 1.414
    for sg in (1, -1):
        for q in np.arange(-V if sg > 0 else 0, U if sg > 0 else U + V, c):
            v = np.linspace(0, V, max(3, int(V / .055))); u = q + v if sg > 0 else q - v; ok = (u >= -.02) & (u <= U + .02)
            if ok.sum() > 1: out.append(cord(S(u[ok], v[ok]), r))
    return join(out).mat('tan', color=(.62, .33, .08), rough=.9)


def buoy(r=.13, mat='orange'):
    return join([ball(r, r * 1.08, r, 16, mat).T((0, -r * 1.1, 0)), lathe([(-.03, r * .34), (.015, r * .24), (.05, r * .2), (.055, 0)], 9, 'y', r=.008, mat='black').T((0, -.02, 0)), torus(r * .17, .008, 9, 5, 'x', 'black').T((0, .045, 0))])


def lifering(R=.152, r=.042):
    m = join([tube([(math.cos(a) * R, math.sin(a) * R, 0) for a in np.linspace(q, q + w, cnt(5, 3))], r, 9, c, caps=False) for i in range(4) for q, w, c in ((i * PI / 2 - .30, .60, 'red'), (i * PI / 2 + .30, PI / 2 - .60, 'white'))]); m.p[:, 2] *= .75
    n = 28; b = np.arange(n) / n * 2 * PI; rr = R + r + .006 + .012 * np.cos(b * 4)
    return join([m, tube(np.stack([np.cos(b) * rr, np.sin(b) * rr, 0 * b + .01], -1), .006, 5, 'tan', closed=True).mat('tan', **ROPE)])


def shipwheel(R=.150):
    """Rueda de timon con cabillas. Eje Z local, mira a -Z."""
    ms = [torus(R, .013, 24, 7, 'z', 'wood'), torus(R - .016, .004, 20, 4, 'z', 'brass').T((0, 0, -.012)), lathe([(-.03, 0), (-.03, .022), (-.012, .034), (.014, .034), (.02, 0)], 12, 'z', r=.005, mat='brass'), tube([(0, 0, 0), (0, 0, .28)], .016, 7, 'brass')]
    for i in range(8):
        c, s = math.cos(i * PI / 4 + .2), math.sin(i * PI / 4 + .2); ms.append(tube([(c * q, s * q, 0) for q in (.025, R * .7, R + .012, R + .030, R + .058, R + .072)], [.008, .007, .008, .0125, .012, .007], 5, 'wood'))
    return join(ms)


def lantern():
    """Farol de laton colgado del origen. Devuelve (trim, luz)."""
    tr = [torus(.028, .004, 10, 4, 'x', 'brass').T((0, -.02, 0)), lathe([(-.115, .052), (-.095, .058), (-.06, .028), (-.045, .028), (-.04, 0)], 12, 'y', r=.004, mat='brass'), lathe([(-.255, 0), (-.255, .056), (-.225, .056), (-.215, .046)], 12, 'y', r=.004, mat='brass')]
    for i in range(4): a = i * PI / 2 + .4; tr.append(tube([(math.cos(a) * .052, -.22, math.sin(a) * .052), (math.cos(a) * .054, -.10, math.sin(a) * .054)], .004, 4, 'brass', caps=False))
    return join(tr), lamp(lathe([(-.216, .036), (-.19, .045), (-.14, .044), (-.112, .032)], 12, 'y', r=.01), 'yellow', .66)


def cowl(h=.13, r=.045, R=.095, mat='white'):
    """Manguerote de ventilacion mirando a +Z."""
    P = smooth_path([(0, 0, 0), (0, h, 0), (0, h + .075, .025), (0, h + .085, .10)], .06, 4); k = np.linspace(0, 1, len(P)); q = tube(P, r + (R - r) * sstep(.45, 1, k), 14, mat, caps=False)
    return join([q, torus(R, .007, 18, 5, 'z', 'brass').T((0, h + .087, .10)), lathe([(-.07, .02), (-.03, R * .62), (.0, R * .985)], 16, 'z', r=.02, mat='red', inv=False).flip().T((0, h + .087, .10)), lathe([(-.071, 0), (-.0705, .05)], 10, 'z', mat='void').flip().T((0, h + .087, .10)), lathe([(0, r * 1.5), (.015, r * 1.45), (.02, r)], 14, 'y', mat='brass')])


def gull():
    """Gaviota posada mirando a +Z; origen entre las patas."""
    b = ball(.052, .050, .115, 11, 'white').T((0, .125, -.01), (-.22, 0, 0)); ms = [b, ball(.036, .038, .042, 10, 'white').T((0, .205, .085)), tube([(0, .15, .06), (0, .20, .08)], [.040, .032], 8, 'white'), lathe([(0, .014), (.035, .011), (.058, .003), (.06, 0)], 6, 'z', mat='orange').T((0, .20, .118), (.2, 0, 0)), plate([(-.035, 0), (.035, 0), (.025, -.10), (-.025, -.10)], .008, .003, 'gloss').T((0, .115, -.10), (PI / 2 + .2, 0, 0))]
    for s in (-1, 1): ms += [ball(.018, .036, .105, 9, 'gray').T((s * .043, .135, -.025), (-.18, s * .10, 0)), cord([(s * .022, .09, 0), (s * .022, .0, .0)], .005, 'orange'), plate([(0, -.01), (.018, .04), (-.018, .04)], .005, .002, 'orange').T((s * .022, .004, 0), (PI / 2, 0, 0)), ball(.007, seg=6, mat='gloss').T((s * .030, .215, .103))]
    return join(ms)


def captain(hy):
    """Capitan Percebe: gorra blanca, barba gris, pipa y un percebe de recuerdo."""
    G = dict(color=(.36, .36, .37), rough=.95); ms = [lathe([(-.005, .100), (.030, .103)], 20, 'y', mat='black').T((0, hy + .050, -.004), (-.10, 0, 0)), lathe([(.028, .102), (.055, .118), (.082, .136), (.100, .125), (.108, .06), (.109, 0)], 22, 'y', r=.012, arc=2, mat='white').T((0, hy + .050, -.004), (-.13, 0, 0))]
    a = np.linspace(-1.15, 1.15, 11); vis = np.stack([np.stack([np.sin(a) * r, hy + .052 + dy + .03 * np.cos(a) * (r > .11) * -1, np.cos(a) * r], -1) for r, dy in ((.098, .010), (.125, .008), (.150, .0))]); v = skin(vis, (0, hy - .3, 0), mat='gloss'); ms += [v, v.flip(.004)]
    ms += [ball(.017, .020, .008, 9, 'gold').T((0, hy + .092, .108)), tube([(math.sin(q) * .106, hy + .062, math.cos(q) * .106) for q in np.linspace(-1, 1, 9)], .0045, 4, 'gold')]
    ms += [m.mat('gray', **G) for m in (soft(.19, .17, .13, .85, 14, 'gray').T((0, hy - .095, .045)), soft(.14, .17, .09, .9, 12, 'gray').T((0, hy - .185, .075)), soft(.125, .036, .05, .9, 10, 'gray').T((0, hy - .040, .098)), ball(.094, .085, .085, 12, 'gray').T((0, hy + .005, -.022)))]
    for s in (-1, 1): ms += [soft(.045, .016, .02, .8, 8, 'gray').mat('gray', **G).T((s * .037, hy + .038, .095), (0, 0, -s * .25)), ball(.010, seg=7, mat='gloss').T((s * .035, hy + .016, .092))]
    ms += [tube(smooth_path([(.022, hy - .058, .112), (.050, hy - .075, .165), (.056, hy - .055, .185)], .02, 2), .006, 6, 'gloss'), lathe([(0, .012), (.008, .020), (.045, .021), (.045, .014), (.035, .0)], 10, 'y', r=.003, mat='wood').T((.056, hy - .072, .188)), ball(.012, .006, .012, 7, 'orange').T((.056, hy - .034, .188))]
    ms += [barnacle(.020).M(basis((.6, .75, .25)), (.078, hy + .125, .055)), barnacle(.013).M(basis((.8, .5, .3)), (.110, hy + .105, .050))]
    for s in (-1, 1): ms += [ball(.012, seg=7, mat='gold').T((s * .055, y, z)) for y, z in ((.32, .105), (.24, .108), (.16, .118))]
    return ms


def barnacle(r):
    """Percebe/balano: cono truncado de seis placas a lo largo de +Z."""
    a = np.arange(7) / 6 * 2 * PI; R = lambda q, z: np.stack([np.cos(a) * q, np.sin(a) * q, 0 * a + z], -1); n = lambda z: np.stack([np.cos(a), np.sin(a), 0 * a + z], -1)
    o = grid(np.stack([R(r, 0), R(r * .52, r * .85)]), nrm(np.stack([n(.5)] * 2))).mat('bone'); o.c *= np.where(np.arange(14) % 2, 1., .72)[:, None]
    i = grid(np.stack([R(r * .52, r * .85), R(r * .1, r * .35)]), nrm(np.stack([-n(-1.)] * 2))).mat('void'); return join([o, i])


def growth(car):
    """Obra viva: balanos, mejillones y algas repartidos en corros."""
    r = np.random.default_rng(11); out = []
    for s in (-1, 1):
        for z0, y0, n in ((-.72, .66, 7), (-.28, .72, 8), (.18, .64, 7), (.62, .70, 9), (.88, .62, 5), (1.80, .84, 6), (1.68, .74, 5), (-2.16, .74, 6)):
            for _ in range(n):
                z, y = z0 + r.normal() * .075, y0 + r.normal() * .035
                if y > .55 + (.10 if abs(z) > 1.8 else 0): P, N = at(z, y, .004); m = barnacle(.012 + .013 * r.random()).M(basis(N), P); out.append(m if s > 0 else m.mx())
        for z0, y0 in ((-.50, .62), (.42, .63), (1.78, .90)):
            for _ in range(6): P, N = at(z0 + r.normal() * .045, y0 + r.normal() * .02, .008); m = ball(.012, .011, .026, 6, 'gloss').mat('gloss', color=(.012, .016, .05)).M(basis(N, r.normal(size=3)) @ euler((r.random(), r.random() * 3, 0)), P); out.append(m if s > 0 else m.mx())
        for z0, y0, L in ((-.80, .74, .20), (-.12, .70, .16), (-.06, .72, .22), (.33, .72, .18), (.74, .74, .20), (.80, .72, .15), (1.86, 1.0, .22), (-2.12, .84, .18)):
            t = np.linspace(0, 1, 5); P, N = at(z0 + .02 * np.sin(t * 7 + z0 * 9), y0 - L * t, .010); drop = np.maximum(.60 - (y0 - L * t), 0); w = .013 * (1 - t * .8); Z = A([[0, 0, 1.]])
            G = np.stack([P - Z * w[:, None], P + Z * w[:, None]], 1); m = grid(G, np.stack([N, N], 1)).mat('green', color=(.05, .13, .02) if L > .17 else (.12, .14, .02), rough=.35); m = join([m, m.flip(.001)]); out.append(m if s > 0 else m.mx())
    return join(out)


# ------------------------------------------------------------------ coche
def build(car):
    d, hi = car.d, car.hi; ZF, ZR, RF, RR, H = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2, d.radiusF, d.radiusR, d.track / 2
    J = lambda *m: car.add('body', 'trim', *m); X_ = 1.055   # canto exterior de las aletas

    # ---- casco, pasos de rueda y espejo de popa
    sk = planking(stations(W0, W1, .105)); AF, AR = RF + .10, RR + .10
    for z, y, r, xm in ((ZF, RF, AF, .44), (ZR, RR, AR, .48)):
        fn = lambda p: np.maximum(sd_circle(side(p), (z, y), r), xm - p[:, 0]); sk = refine(sk, fn(sk.p), .07); sk = clip(sk, -fn(sk.p))
    car.add('body', 'paint', sk.both())
    n = 9; ts = np.linspace(0, 1, n); u = np.linspace(-1, 1, 9); Pt = hull(W0, ts)[0]; tr = []
    TR = lambda t, u: np.stack([hull(W0, t)[0][..., 0] * u, hull(W0, t)[0][..., 1], ZS(t) - .055 * (1 - u * u)], -1)
    for i, (a, b) in enumerate(zip((0, .18, .36, .54, .72), (.18, .36, .54, .72, 1.0))):
        G = np.stack([TR(np.full(9, a), u) - [0, 0, .009], TR(np.full(9, b), u)]); N = nrm(np.stack([u * .13, 0 * u + .04, 0 * u - 1], -1)); m = grid(G, np.stack([N, N])); m.m[:, 2] = .12; tr.append(m)
        if i: S0 = np.stack([G[0], G[0] + [0, 0, .010]]); m = grid(S0, np.broadcast_to(nrm(A([0, -1., -.5])), S0.shape)); m.c = np.repeat([[.45] * 3, [.08] * 3], 9, 0); tr.append(m)
    car.add('body', 'paint', *tr)

    # ---- maderas: roda, quilla, regala, cinton y marco del espejo
    ss = stations(W0, W1, .19); t = np.linspace(0, 1, 9); yb = KEEL(W1) + (SHEER(W1) - KEEL(W1)) * t
    st = [(-1.58, .452), (-1.72, .475)] + [(-(ZB(a) + .062), y) for a, y in zip(t, yb)] + [(-2.505, 1.95), (-2.515, 2.04), (-2.48, 2.085), (-2.41, 2.075), (-2.375, 1.99), (-2.36, 1.88)] + [(-(ZB(a) - .05), y) for a, y in zip(t[::-1], yb[::-1])] + [(-1.58, .56)]
    J(plate(st, .092, .014, 'wood').T(rot=(0, PI / 2, 0)), rbox(.09, .10, 3.90, .012, 'wood').T((0, .505, -.35)))
    J(lathe([(-.055, 0), (-.055, .020), (.055, .020), (.055, 0)], 10, 'x', mat='brass').T((0, 1.99, 2.45)))
    cap = [(-.034, -.004), (.066, -.004), (.066, .026), (.058, .034), (-.026, .034), (-.034, .026)]
    P1, N1 = hull(ss, 1.); J(sweep(P1, cap, .002, mat='wood').both())
    X0 = P1[0][0] + .02; J(sweep([(X0 * a, P1[0][1], ZS(1) - .055 * (1 - a * a)) for a in np.linspace(1, -1, 7)], cap, .002, mat='wood'))
    J(tube(hull(ss, RUB, .012)[0], .023, 7, 'wood', squash=1.25).both())
    J(tube(np.concatenate([TR(ts, np.full(n, 1.))[::-1], TR(ts, np.full(n, -1.))[1:]]) + [0, 0, -.004], .024, 6, 'wood'))
    # amurada por dentro y barraganetes
    si = stations(W0 + .03, 2.22, .24); G, N = hull(si[:, None], np.stack([(deck_y(si) - .02 - KEEL(si)) / (SHEER(si) - KEEL(si)), np.ones(len(si))], 1)); m = grid(G - N * .036, -N).mat('white'); m.m[:, 2] = .5; J(m.both())
    G = np.stack([TR(np.full(9, q), u) * [.96, 1, 1] + [0, 0, .035] for q in (.70, .85, 1.)]); J(skin(G, (0, 1.2, -4), mat='white'))
    if hi:
        for z in np.arange(-2.2, 1.9, .29):
            P, N = at(z, SHEER(z) - .065, -.052); J(lug(.036, .13, .034, .9, 'white').M(np.stack([np.cross([0, 1, 0], -N * [1, 0, 1]), [0, 1, 0], nrm(-N * [1, 0, 1])], 1), P).both())

    # ---- cubierta de tablas con los huecos de capo, bodega y caseta
    H0, H1 = (.90, .30, .36), (-1.95, .30, .26)   # centro z, medio ancho, medio largo de las bocas de capo y bodega
    zz = np.linspace(-2.40, 2.18, cnt(20, 8)); bw = .095; xin = lambda z: at(z, deck_y(z), -.036)[0][:, 0]
    yd = lambda x, z: deck_y(z) + .022 * (1 - (x / .9)**2); rr = np.random.default_rng(5); B = []
    for i in range(-10, 10):
        for x0, x1, c in ((i * bw + .004, (i + 1) * bw - .004, A([.30, .185, .095]) * (.72 + .5 * rr.random())), ((i + 1) * bw - .004, (i + 1) * bw + .004, A([.03, .022, .016]))):
            xx = A([x0, x1]); G = np.stack([np.broadcast_to(xx, (len(zz), 2)), yd(xx[None], zz[:, None]), np.repeat(zz[:, None], 2, 1)], -1); B.append(grid(G, np.zeros_like(G) + [0, 1., 0]).mat('wood', color=c, rough=.72))
    B = join(B); dk = lambda p: np.maximum.reduce([np.abs(p[:, 0]) - xin(p[:, 2])] + [-sd_box(top(p), (0, zc), w, l) for zc, w, l in (H0, H1, (-.45, .50, .56))])
    J(clip(B, dk(B.p), .1))

    # ---- caseta: paredes de tabla, ventanas y puertas
    ring = [(0, .25), (.26, .225), (.545, .0), (.545, -1.09), (0, -1.09), (-.545, -1.09), (-.545, .0), (-.26, .225)]; rad = [9, .07, .09, .07, 9, .07, .09, .07]
    yw = np.linspace(.97, 1.90, 5); tp = lambda x, z, y: (x * (1 - .05 * (y - .97)), y, z + (.05 if z > .1 else -.02 if z < -1 else 0) * (y - .97))
    R3 = np.stack([fillet(A([tp(x, z, y) for x, z in ring]), rad, [2, 2, 6, 3, 3, 6, 2, 2], cnt(4, 2), True)[0] for y in yw]); wl = skin(R3, cv=True)
    r_ = lambda p, c, a, b, r=.055: sd_box(p, c, a, b, r) - (0 if hi else .03); lat = lambda n: (.75 - np.abs(n[:, 0])) * .3
    WS = lambda p, n: np.maximum(np.minimum(r_(front(p), (0, 1.61), .185, .185), r_(np.stack([np.abs(p[:, 0]), p[:, 1]], 1), (.388, 1.61), .092, .185, .04)), (.4 - n[:, 2]) * .4)
    WL = lambda p, n: np.maximum(r_(side(p), (-.825, 1.61), .150, .185), lat(n)); WB = lambda p, n: np.maximum(r_(front(p), (.215, 1.60), .205, .165), (.7 + n[:, 2]) * .3)
    al = lambda m: np.minimum.reduce([w(m.p, m.n) for w in (WS, WL, WB)]); w0 = wl; wl = refine(wl, al(wl), .042); wl = clip(wl, -al(wl)); J(loop_tube(wl, .012, 5, .001, .004, 'wood', flat=.9)); wl = join([wl, flange(wl, .006, .03, .5) if hi else None])
    for nm, w in (('windshield', WS), ('rear', WB)): car.add('glass_' + nm, 'glass', clip(w0, w(w0.p, w0.n) - .004).off(-.010))
    k = clip(w0, WL(w0.p, w0.n) - .004).off(-.010); car.add('glass_L', 'glass', k.where(k.p[:, 0] > 0)); car.add('glass_R', 'glass', k.where(k.p[:, 0] < 0))
    DR = lambda p: np.maximum(sd_box(side(p), (-.285, 1.455), .245, .395, .05), .45 - np.abs(p[:, 0])); WD = lambda p: np.maximum(r_(side(p), (-.285, 1.61), .172, .185), .3 - np.abs(p[:, 0]))
    wl, dr = cut_fn(wl, DR, .007, .004, .026); dr = refine(dr, WD(dr.p), .042); dr = clip(dr, -WD(dr.p)); fr = loop_tube(dr, .012, 5, .001, .004, 'wood', flat=.9); dr = join([dr, flange(dr, .006, .03, .5) if hi else None]); car.add('body', 'paint', wl)
    q = lambda p: np.maximum(DR(p) + .014, .012 - WD(p)); db = refine(w0, q(w0.p), .12); db = clip(db, q(db.p)).flip(.027).mat('white'); k = clip(w0, WD(w0.p) - .004).off(-.010)
    for s, nm in ((1, 'door_L'), (-1, 'door_R')):
        W_ = lambda m: m.where(m.p[:, 0] * s > 0); car.node(nm); car.nodes[nm]['o'] = A([s * .545, 1.45, -.04]); x = s * .555
        car.add(nm, 'paint', W_(dr)); car.add(nm, 'trim', W_(fr), W_(db), tube(smooth_path([(x - s * .02, 1.345, -.40), (x + s * .022, 1.345, -.41), (x + s * .022, 1.345, -.49), (x - s * .02, 1.345, -.50)], .02, 2), .009, 6, 'brass'), *[tube([(x, y, -.045), (x, y + .07, -.045)], .011, 6, 'brass') for y in (1.22, 1.66)]); car.add(nm, 'glass', W_(k))
    li = lambda m: np.minimum(al(m), np.maximum(sd_box(side(m.p), (-.285, 1.455), .245, .395, .05), .45 - np.abs(m.p[:, 0]))) - .012; q = refine(w0, li(w0), .12); J(clip(q, -li(q)).flip(.024 if hi else .06).mat('wood', color=(.34, .20, .09)))
    b0 = R3[0] * [1.0, 0, 1.0]; J(sweep(b0[::-1] if np.cross(b0[1] - b0[0], b0[2] - b0[1]).sum() < 0 else b0, [(q * .5, y) for q, y in ((-.03, .98), (.034, .98), (.034, 1.09), (.018, 1.115), (-.03, 1.115))], .003, mat='wood', closed=True))
    # techo abombado con alero
    T_ = R3[-1]; tn = nrm(np.gradient(np.concatenate([T_[-1:], T_, T_[:1]]), axis=0)[1:-1]); O = np.stack([tn[:, 2], 0 * tn[:, 0], -tn[:, 0]], -1); O *= np.sign((O * (T_ - T_.mean(0))).sum()); O[:, 2] *= np.where(T_[:, 2] > .05, 1.6, 1)
    med = T_ * [0, 1, 0] + [0, 0, 1] * np.clip(T_, -.75, -.10); rw = lambda k, o, y: (T_ + (med - T_) * k + O * o) * [1, 0, 1] + A([0, y, 0])
    rf = np.stack([rw(0, .072, 1.888), rw(0, .086, 1.895), rw(0, .090, 1.915), rw(0, .080, 1.934), rw(.12, .06, 1.952), rw(.45, 0, 1.988), rw(.75, 0, 2.008), rw(1, 0, 2.014)]); rf = skin(rf, (0, 1.2, -.4), cv=True, up=A([0, 0, 0, 0, .1, .75, .95, 1])); rf.m[:, 2] = np.where(rf.p[:, 1] < 1.93, .55, .1); car.add('body', 'paint', rf)
    J(skin(np.stack([rw(0, .075, 1.889), rw(0, -.03, 1.889)]), (0, 9, 0), cv=True, mat='wood'), skin(np.stack([rw(0, -.02, 1.885), rw(1, 0, 1.90)]), (0, 9, 0), cv=True, mat='white'))

    # ---- techo: barandillas, palo con farol y luces, bocina, foco y gaviota
    for s in (-1, 1):   # tableros de la pescaderia
        car.add('body', 'paint', plate([(-.475, -.054), (.475, -.054), (.475, .054), (-.475, .054)], .020, .005, 'paint', r=.02).T((s * .465, 2.026, -.50), (0, PI / 2, 0))); J(*[rbox(.026, .15, .026, .005, 'wood').T((s * .445, 2.0, z)) for z in (-.86, -.14)])
    M0 = A([0, 0, -.62]); J(tube([M0 + [0, 1.98, 0], M0 + [0, 2.35, 0], M0 + [0, 2.61, 0]], [.030, .025, .018], 8, 'wood'), ball(.026, seg=9, mat='brass').T(M0 + [0, 2.62, 0]), lathe([(0, .055), (.03, .05), (.035, .03)], 12, 'y', mat='brass').T(M0 + [0, 2.0, 0]), tube([M0 + [-.27, 2.34, .02], M0 + [0, 2.35, .02], M0 + [.27, 2.34, .02]], [.012, .017, .012], 7, 'wood'))
    for s, c in ((1, 'red'), (-1, 'green')):
        q = M0 + [s * .23, 2.355, .02]; J(lathe([(0, .036), (.012, .036)], 10, 'y', mat='brass').T(q), lathe([(.066, .034), (.075, .036), (.095, .012), (.10, 0)], 10, 'y', r=.004, mat='brass').T(q)); car.add('body', 'light', lamp(lathe([(.010, .028), (.038, .034), (.068, .028)], 10, 'y', r=.012), c, .66).T(q) if c == 'red' else lathe([(.010, .028), (.038, .034), (.068, .028)], 10, 'y', r=.012).mat('green', color=(.02, .62, .12), type=.66).T(q))
    J(tube([M0 + [0, 2.50, 0], M0 + [0, 2.515, -.14]], .009, 6, 'iron')); a, b = lantern(); J(a.T(M0 + [0, 2.515, -.13])); car.add('body', 'light', b.T(M0 + [0, 2.515, -.13]))
    for q, w in (((0, 2.03, 2.40), 9), ((.70, 1.42, -2.36), 7), ((-.70, 1.42, -2.36), 7)): J(cord(sag(M0 + [0, 2.57, 0], q, .015 if q[2] < 0 else .05, w), .0055, 'steel'))
    fs = sag(M0 + [0, 2.57, 0], (0, 2.03, 2.40), .05, 33)   # banderines de la procesion
    for i in range(8): p, e = fs[9 + i * 3], fs[11 + i * 3]; q = (p + e) / 2 + [.02 * math.sin(i * 2.1), -.115, 0]; J(*[Mesh([p, e, q], np.tile([k_, 0, 0], (3, 1)), [(0, 1, 2)]).fix().mat(('red', 'yellow', 'white', 'teal')[i % 4], rough=.9) for k_ in (1, -1)])
    J(lathe([(-.12, 0), (-.115, .020), (0, .018), (.09, .030), (.15, .062), (.165, .078), (.170, .076), (.15, .055), (.05, .0)], 14, 'z', r=.002, mat='brass').T((-.24, 2.07, .14)), rbox(.03, .09, .04, .006, 'iron').T((-.24, 2.01, .10)))
    a, l = spot(.075, (.24, 2.075, .16), (.05, .0, 0), 'white', 1., 'brass'); J(a, rbox(.03, .08, .04, .006, 'iron').T((.24, 2.0, .12))); car.add('body', 'light', l)
    if hi: J(gull().T((-.28, 1.985, -.86), (0, 2.5, 0), .95))

    # ---- chimenea de estufa y salvavidas
    cx, cz = -.665, -.88; pth = smooth_path([(cx, .98, cz), (cx, 2.10, cz), (cx, 2.30, cz - .16)], .12, 4); J(tube(pth, .058, 13, 'gunmetal', hollow=True), torus(.061, .012, 14, 6, 'y', 'brass').T((cx, 1.45, cz)), torus(.061, .012, 14, 6, 'y', 'brass').T((cx, 2.0, cz)), lathe([(0, .10), (.02, .095), (.05, .062)], 14, 'y', mat='iron').T((cx, 1.02, cz)), rbox(.09, .022, .03, .005, 'iron').T((cx + .08, 1.72, cz)))
    car.empty('exhaust_R', pth[-1], pth[-1] - pth[-2])
    J(lathe([(1.16, .070), (1.18, .076), (1.62, .076), (1.64, .070)], 12, 'y', r=.005, mat='iron').T((cx, 0, cz)))
    J(rbox(1.06, .20, .13, .01, 'wood').T((0, 1.13, -1.16)), rbox(1.12, .025, .17, .008, 'wood').T((0, 1.245, -1.165)))   # banco
    J(lifering().T((-.285, 1.668, -1.150), (.02, 0, .2)), rbox(.03, .03, .05, .006, 'wood').T((-.285, 1.82, -1.13)))

    # ---- capo: escotilla de proa con manguerotes; motor de camion debajo
    def hatch(node, zc, w, l, org):
        a = math.atan2(float(deck_y(zc + l) - deck_y(zc - l)), 2 * l); y = float(deck_y(zc)); R = euler((-a, 0, 0)); fl = lambda h, *m: [q.M(R, (0, y + h, zc)) for q in m]; car.node(node); car.nodes[node]['o'] = A(org, float)
        J(*fl(.045, *[rbox(.03, .11, 2 * l + .06, .006, 'wood').T((s * (w + .012), 0, 0)) for s in (-1, 1)], *[rbox(2 * w + .05, .11, .03, .006, 'wood').T((0, 0, s * (l + .012))) for s in (-1, 1)]))
        L = 2 * (w + .04) / 5
        car.add(node, 'paint', *fl(.12, *[plate([(-L / 2 + .002, -l - .05), (L / 2 - .002, -l - .05), (L / 2 - .002, l + .05), (-L / 2 + .002, l + .05)], .034, .006, 'paint').T(((i - 2) * L, 0, 0), (-PI / 2, 0, 0)) for i in range(5)], *[rbox(2 * w + .02, .02, .05, .005, 'paint').T((0, .026, s * l * .72)) for s in (-1, 1)]))
        car.add(node, 'trim', *fl(.098, rbox(2 * w + .02, .012, 2 * l + .02, .003, 'wood')), *fl(.150, *[tube(smooth_path([(s * (w * .7), -.01, -.06), (s * (w * .7), .028, -.05), (s * (w * .7), .028, .05), (s * (w * .7), -.01, .06)], .015, 2), .008, 5, 'brass') for s in (-1, 1)]))
        return lambda h, *m: fl(h, *m)
    fl = hatch('hood', *H0, (0, 1.17, .52)); car.add('hood', 'trim', *fl(.135, cowl().T((.15, 0, -.18)), cowl().T((-.15, 0, -.18))))
    fl = hatch('trunk', *H1, (0, 1.20, -1.70)); car.add('trunk', 'trim', *fl(.150, torus(.045, .008, 12, 5, 'y', 'brass')))
    if hi: J(lean(.62, v8, .88, False, None, 'red', hi).T((0, .92, .88)), lathe([(0, .13), (.07, .13), (.075, .0)], 16, 'y', r=.01, mat='chrome').T((0, 1.115, .88))); car.empty('engine', (0, 1.25, 1.0), (0, 1, 0))
    for s in (-1, 1): J(rbox(.02, .56, .80, .003, 'black').T((s * .345, .85, .90)))
    J(rbox(.70, .54, .02, .003, 'black').T((0, .83, .51)), rbox(.70, .62, .02, .003, 'black').T((0, .90, 1.30)), rbox(.70, .02, .80, .003, 'black').T((0, .58, .90)))
    # bodega: pescado en hielo
    J(*[rbox(.02, .40, .60, .003, 'wood').T((s * .325, .97, -1.95)) for s in (-1, 1)], *[rbox(.66, .40, .02, .003, 'wood').T((0, .97, -1.95 + s * .29)) for s in (-1, 1)], ice(.64, .58, 3).T((0, 1.00, -1.95), (-.08, 0, 0)))
    for i in range(5 if hi else 0): J(fish(.34, ('alu', 'steel', 'alu')[i % 3], (-1)**i * .5).T((-.20 + i * .10, 1.045 + .01 * (i % 2), -1.95 + .05 * math.sin(i * 2)), (0, .25 * math.sin(i * 3.1), 1.35)))

    # ---- carga de cubierta
    cy = float(deck_y(-1.40)) + .02; K = lambda *m: J(*[q.T((.40, cy, -1.42), (-.13, -.10, 0)) for q in m]); K(crate(.52, .17, .36), ice(.50, .34, 1).T((0, .135, 0)))
    if hi:
        for i in range(6): K(fish(.30 - .02 * (i % 3), ('alu', 'steel')[i % 2], (-1)**i * .4).T((-.19 + i * .072, .188 + .012 * (i % 2), .02 * math.sin(i * 2.4)), (.06, .3 * math.sin(i * 2.7), 1.25)))
        # lo que tambien cayo en la red: una mano
        K(tube([(.20, .10, -.10), (.205, .22, -.10), (.215, .27, -.095)], [.026, .021, .024], 7, 'pale'), soft(.062, .075, .032, .7, 8, 'pale').T((.217, .315, -.093), (0, .3, -.1)), *[cord([(.192 + i * .017, .34, -.095), (.186 + i * .021, .385 + .012 * (i % 3), -.088), (.184 + i * .022, .405 + .014 * (i % 3), -.070)], .0085, 'pale') for i in range(4)], cord([(.245, .30, -.09), (.272, .325, -.08), (.280, .35, -.075)], .009, 'pale'))
    if hi: J(coil(.135, 4).T((-.40, cy + .0, -1.38), (-.13, 0, 0)), coil(.10, 3, .017).T((.25, float(deck_y(1.62)) + .02, 1.60), (-.32, 0, 0)))
    if hi: J(tube(smooth_path([(-.28, cy + .03, -1.40), (-.10, cy + .025, -1.30), (.08, cy + .03, -1.46), (.02, cy + .05, -1.62)], .08, 3), .017, 5, 'tan').mat('tan', **ROPE))
    # molinete de proa y bitas
    y = float(deck_y(1.62)); hi and J(lathe([(-.17, 0), (-.17, .045), (-.12, .055), (-.10, .035), (.10, .035), (.12, .055), (.17, .045), (.17, 0)], 10, 'x', r=.008, mat='wood').T((0, y + .13, 1.70)), *[rbox(.03, .20, .07, .008, 'iron').T((s * .085, y + .09, 1.70)) for s in (-1, 1)])
    for z in (-1.15, 1.15) if hi else (): P, _ = at(z, SHEER(z), .0); J(join([tube([P + [-.016, .03, -.0], P + [-.016, .085, 0]], .017, 7, 'brass'), tube([P + [-.016, .075, -.075], P + [-.016, .085, 0], P + [-.016, .075, .075]], [.009, .014, .009], 6, 'brass')]).both())
    # remos en el costado de estribor de la caseta
    if hi:
        for i in range(2): J(tube([(.68 + i * .055, 1.055 + i * .01, -1.20), (.69 + i * .045, 1.065, .22)], .017, 6, 'wood'), plate([(-.018, 0), (-.052, .12), (-.055, .42), (.055, .42), (.052, .12), (.018, 0)], .016, .005, 'cream').T((.69 + i * .045, 1.065 + .012 * i, .20), (PI / 2 - .13, 0, 0)))

    # ---- red de popa con corchos
    kz = A([(-1.98, 1.235), (-2.20, 1.275), (-2.34, 1.36), (-2.43, 1.424), (-2.53, 1.424), (-2.562, 1.36), (-2.566, 1.30), (-2.562, 1.238)]); kl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(kz, axis=0), axis=1))]); V = kl[-1]; U = .66
    def S(u, v):
        x = -.74 + u + .020 * np.sin(v * 13 + u * 5); f = v * (1 - .10 * (np.sin(u * 8 + 1) + 1) * np.clip(v / V, 0, 1)); z = np.interp(f, kl, kz[:, 0]); y = np.interp(f, kl, kz[:, 1]); b = .055 * (1 - (x / .77)**2)
        return np.stack([x, y + .012 * np.sin(u * 17) * (v < .3) + .006, z - np.where(f > .45, b, 0) + .010 * np.sin(u * 21) * (v > .5)], -1)
    if hi:
        J(net(S, U, V)); e = np.linspace(0, U, 15); J(cord(S(e, np.full(15, V)), .008).mat('tan', **ROPE), cord(S(np.full(12, 0.), np.linspace(0, V, 12)), .007).mat('tan', **ROPE), cord(S(np.full(12, U), np.linspace(0, V, 12)), .007).mat('tan', **ROPE))
        for i in range(8): J(ball(.026, .024, .036, 8, 'wafer').mat('wafer', color=(.50, .27, .11)).T(S(A([.045 + i * .082]), A([V]))[0] + [0, 0, -.012], (0, PI / 2, .15 * math.sin(i * 3))))
        for i in range(3): J(ball(.07, seg=11, mat=('orange', 'white', 'orange')[i]).T((-.60 + i * .085, 1.30 + .02 * (i % 2), -2.05 - .10 * (i % 2))))
    else: e = np.linspace(0, U, 6); J(skin(np.stack([S(e, np.full(6, v)) for v in (.02, .3, .55, V)]), (0, .9, -2.2), mat='tan').mat('tan', color=(.62, .33, .08)))

    # ---- defensas: neumaticos viejos y boyas colgados del costado
    for s in (-1, 1):
        for i, z in enumerate((-.62, .50)):
            y = float(SHEER(z)) - .335 - .02 * i; P, N = at(z, y + .02, .068); q = basis(N); tq = tire(.195, .115, .105, 20).M(q @ euler((0, -PI / 2, 0)), P); car.add('body', 'tire', tq if s > 0 else tq.T(rot=(0, PI, 0)).T((0, 0, 2 * P[2]))); top_ = hull(z, 1., .045)[0]
            c = cord([P + [0, .20, 0], (P + top_) / 2 + [.02, .10, 0], top_ + [0, .035, 0], top_ + [-.09, .035, 0]], .010).mat('tan', **ROPE); J(c if s > 0 else c.mx())
        z = -.04; top_ = hull(z, 1., .05)[0]; P = top_ + [.020, -.10, 0]; b = join([buoy(.115).T(P), cord([P + [0, .04, 0], top_ + [.01, .035, 0], top_ + [-.09, .035, 0]], .009).mat('tan', **ROPE)]); J(b if s > 0 else b.mx())
    P = hull(-2.05, 1., .05)[0]; J(buoy(.115, 'orange').T(P + [.05, -.11, 0]), buoy(.095, 'white').T(P + [.02, -.17, -.21]), cord([P + [.05, -.07, 0], P + [0, .035, 0], P + [-.1, .035, 0]], .008).mat('tan', **ROPE), cord([P + [.02, -.13, -.21], P + [-.02, .05, -.21], P + [-.1, .05, -.21]], .008).mat('tan', **ROPE))

    # ---- aletas de camion, pozos de rueda y faros
    for z, y, r, a0, a1, x0 in ((ZF, RF, AF + .012, .10, PI + .32, .47), (ZR, RR, AR + .012, -.18, PI + .10, .60)):
        pr = A([(x0, -.03), (x0 + .05, .006), (.80, .018), (.925, .016), (.935, .030), (.965, .030), (.975, .012), (1.03, -.012), (X_, -.050)]); a = np.linspace(a0, a1, cnt(22, 8)); k = np.maximum(a - PI, 0) * .55
        G = np.stack([np.stack([np.full(len(a), x), y + np.sin(a) * (r + e), z + np.cos(a) * (r + e + k * .5)], -1) for x, e in fillet(pr, [0, .02, .02, .004, .004, .004, .004, .02, 0], 0, 1)[0]], 1); f = skin(G, (.8, y, z)); f.m[:, 2] = np.where(f.p[:, 0] > 1.0, .75, .15); car.add('body', 'paint', f.both()); J(f.flip(.012).mat('black').both())
        J(tube(G[:, -1], .013, 6, 'iron').both(), *[tube(G[i], .009, 5, 'iron').both() for i in (0, -1)])
        J(wheelwell(car, z, r - .004, y, x0 - .005, x0 + .22)); c = wheelwell(car, z, r - .004, y, x0 - .006, x0 - .005); J(c.where(np.abs(np.abs(c.p[:, 0]) - x0) < .02).flip(.004).mat('iron'))
    for s in (-1, 1):
        pos = A([s * .745, 1.03, 1.80]); R = euler((0, s * .06, 0)); tr, li = headlight(.108, .08, ring='brass'); J(tr.M(R, pos), lathe([(-.17, 0), (-.165, .022), (-.13, .070), (-.05, .112), (-.012, .118)], 16, 'z', r=.02, arc=1, mat='brass').M(R, pos), tube([pos + [0, -.08, -.05], (s * .745, .82, 1.79)], .026, 8, 'iron')); car.add('body', 'light', *[m.M(R, pos) for m in li]); car.empty('headlight_' + ('L' if s > 0 else 'R'), pos + [0, 0, .04])
        J(*[tube([(q * .055, -math.sqrt(.108**2 - (q * .055)**2), .012), (q * .058, 0, .036), (q * .055, math.sqrt(.108**2 - (q * .055)**2), .012)], .0055, 4, 'iron').M(R, pos) for q in (-1, 0, 1)] if hi else [])
        # pilotos de mamparo en el espejo
        q = A([s * .585, .985, -2.462 + .03]); car.add('body', 'light', lamp(lathe([(0, .050), (.022, .044), (.036, 0)], 14, 'z', r=.012), 'red').T(q, (0, PI, 0))); J(lathe([(-.03, .068), (.006, .066), (.010, .050)], 14, 'z', mat='brass').T(q, (0, PI, 0)), *([tube([(0, -.056, .0), (0, -.03, .040), (0, .03, .040), (0, .056, .0)], .005, 4, 'brass').T(q, (0, PI, k * PI / 2)) for k in (0, 1)] if hi else []))

    # ---- zunchos de hierro que atornillan el casco al chasis
    for z in (-.88, .885):
        t = np.linspace(.03, .77, 9); P, N = hull(z, t, .020); G = np.stack([P - [0, 0, .030], P + [0, 0, .030]], 1); m = grid(G, np.stack([N, N], 1)).mat('iron'); m.m[:, 2] = .4; J(join([m] + [grid(np.stack([G[:, i], G[:, i] - N * .022], 1), np.zeros((9, 2, 3)) + [0, 0, q]).mat('iron') for i, q in ((0, -1), (1, 1))]).both())
        if hi: J(*[bolt(.013, .010, 'steel').M(basis(N[i]), P[i]).both() for i in (3, 5, 8)])

    # ---- chasis de escalera, ballestas, ejes y propulsion
    for s in (-1, 1):
        J(rbox(.065, .115, 4.35, .008, 'iron').T((s * .36, .425, -.10)))
        for z, R in ((ZF, RF), (ZR, RR)):
            if not hi: continue
            for i, L in enumerate((.46, .36, .25, .14)): q = np.linspace(-L, L, 7); J(sweep([(s * .455, .335 - i * .016 + .55 * v * v, z + v) for v in q], [(-.03, -.007), (.03, -.007), (.03, .007), (-.03, .007)], .001, mat='steel'))
            J(rbox(.085, .10, .07, .008, 'iron').T((s * .455, .335, z)), tube([(s * .455, .335 + .55 * .46**2, z + .46), (s * .36, .44, z + .46)], .016, 6, 'steel'), tube([(s * .455, .335 + .55 * .46**2, z - .46), (s * .36, .44, z - .46)], .016, 6, 'steel'), tube([(s * .50, .34, z + .06), (s * .40, .60, z + .20)], .024, 7, 'iron'))
        J(rbox(.10, .10, .26, .012, 'wood').T((s * .56, .55, -.62)), rbox(.10, .10, .26, .012, 'wood').T((s * .56, .55, .55)))
    J(*[rbox(1.24, .085, .10, .01, 'wood').T((0, .50, z)) for z in (-.62, .55)], *[rbox(.70, .07, .06, .008, 'iron').T((0, .42, z)) for z in (-2.2, -1.1, 0., 1.0, 2.02)])
    J(rbox(1.42, .075, .07, .012, 'iron').T((0, .36, ZF)), tube([(-.70, RR, ZR), (.70, RR, ZR)], .048, 9, 'iron'), ball(.135, .13, .15, 12, 'iron').T((0, RR, ZR)), tube([(0, RR, ZR + .1), (0, .47, .55)], .030, 7, 'steel'), rbox(.30, .16, .48, .02, 'iron').T((0, .46, .72)), tube([(-.62, .36, ZF - .15), (.62, .36, ZF - .15)], .016, 6, 'steel'))
    J(lathe([(-.30, 0), (-.30, .115), (-.285, .125), (-.10, .118), (-.09, .125), (.09, .125), (.10, .118), (.285, .125), (.30, .115), (.30, 0)], 14, 'z', r=.004, mat='blue').T((.60, .40, -.05)), *[torus(.127, .009, 14, 4, 'z', 'iron').T((.60, .40, -.05 + q * .19)) for q in (-1, 1)])
    J(rbox(.22, .20, .46, .012, 'wood').T((-.60, .41, .0)), *[rbox(.235, .21, .025, .004, 'iron').T((-.60, .41, q * .15)) for q in (-1, 1)])
    if hi: J(growth(car))

    # ---- frente: defensa, espolon, ancla y arpones
    car.node('bumper_F', (0, .55, 2.05)); F = lambda *m: car.add('bumper_F', 'trim', *m); bx = A([-1.0, -.80, -.45, 0, .45, .80, 1.0]); bz = 2.19 - .16 * np.abs(bx)**1.7
    F(sweep(np.stack([bx, 0 * bx + .47, bz], 1), [(.03, -.075), (-.035, -.075), (-.045, -.05), (-.045, .05), (-.035, .075), (.03, .075)], .008, mat='iron')); F(*[tube([(s * 1.0, .47, 2.03), (s * 1.005, .47, 2.01)], .078, 8, 'iron') for s in (-1, 1)], *[rbox(.075, .10, .22, .01, 'iron').T((s * .36, .44, 2.09)) for s in (-1, 1)])
    # espolon de galera: cuna de chapa remachada con dos nervios y punta de acero
    ZT, bw_ = 2.84, .180; hw = lambda z: bw_ * (1 - (z - 2.0) / (ZT + .06 - 2.0)); yl = lambda z: lerp(.385, .610, (z - 2.) / (ZT - 2.)); yh = lambda z: lerp(.93, .700, ((z - 2.) / (ZT - 2.))**.65)
    zs = np.linspace(2.0, ZT, 6); C4 = lambda z, g=0.: A([(-hw(z) - g, yl(z) - g, z), (hw(z) + g, yl(z) - g, z), (hw(z) + g, yh(z) + g, z), (-hw(z) - g, yh(z) + g, z)])
    def shell(zs, g, mat, wear):
        G = np.stack([C4(z, g) for z in zs]); ms = []
        for k in range(4):
            q = np.stack([G[:, k], G[:, (k + 1) % 4]], 1); m = skin(q, (0, .65, 2.3), mat=mat); m.m[:, 2] = wear; ms.append(m)
        return join(ms + [Mesh(G[-1], np.tile([0, 0, 1.], (4, 1)), [(0, 1, 2), (0, 2, 3)]).fix().mat(mat)])
    F(shell(zs, 0., 'iron', .25), shell(A([2.64, 2.74, ZT + .012]), .009, 'darksteel', .6 if hi else .3), *[shell(A([z, z + .045]), .011, 'gunmetal', .8) for z in (2.03, 2.33)])
    for y0, y1, L in ((.55, .625, .70), (.745, .66, .70)):
        for s in (-1, 1): F(tube([(s * (hw(z) + .004), lerp(y0, y1, (z - 2.) / L), z) for z in (2.08, 2.35, 2.62)], [.020, .018, .010], 6, 'steel'))
    if hi:
        for s in (-1, 1): F(*[rivet(.0125, 'steel').M(basis((s, 0, .2)), (s * (hw(z) + (.011 if z < 2.4 and z not in (2.18, 2.26) else .001)), lerp(yl(z), yh(z), t), z)) for z in (2.052, 2.352) for t in (.10, .42, .62, .90)], *[rivet(.0125, 'steel').M(basis((s, 0, .2)), (s * hw(z), lerp(yl(z), yh(z), t), z)) for z in (2.14, 2.24, 2.44, 2.53) for t in (.07, .93)])
    for s in (-1, 1):   # carrilleras remachadas sobre la roda
        m = skin(np.stack([at(np.linspace(1.74, 2.05 + (y - .8) * .5, 5), y, .022)[0] for y in (.80, .90, 1.0)]), (0, .9, 1.7), mat='iron'); F(m if s > 0 else m.mx())
        if hi:
            for y in (.825, .975): F(*[(lambda b: b if s > 0 else b.mx())(rivet(.012, 'steel').M(basis(at(z, y)[1]), at(z, y, .021)[0])) for z in (1.77, 1.87, 1.97)])
    an = anchor().T((0, .90, 2.235), (.46, 0, 0), .93); F(an)
    if hi:   # cadena de la argolla al rolete de la roda y bajando a la defensa
        lk = lambda P: along(P, .050, lambda: torus(.021, .0065, 8, 4, 'x', 'steel').T(scale=(1, 1, 1.35)), np.gradient(A(P), axis=0))
        for s in (-1, 1): F(lk(smooth_path([(0, 1.60, 2.575), (s * .11, 1.40, 2.50), (s * .20, 1.02, 2.38), (s * .27, .56, 2.23)], .3, 5)))
        F(cord([(0, 1.60, 2.575), (0, 1.80, 2.56), (0, 1.99, 2.50), (0, 1.99, 2.42)], .012).mat('tan', **ROPE))
    for s in (-1, 1): F(harpoon(1.02).T((s * .345, .78, 2.62), (-.12, -s * .09, 0)), rbox(.05, .16, .05, .008, 'iron').T((s * .388, .62, 2.12)), torus(.030, .010, 10, 5, 'z', 'iron').T((s * .390, .718, 2.12)), torus(.030, .010, 10, 5, 'z', 'iron').T((s * .414, .688, 1.86)), rbox(.04, .26, .03, .006, 'iron').T((s * .414, .56, 1.86)), rbox(.10, .05, .03, .006, 'iron').T((s * .39, .45, 1.86)))

    # ---- trasera: travesano, helice de bronce y timon
    car.node('bumper_R', (0, .55, -2.42)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    B(rbox(1.56, .13, .075, .012, 'iron').T((0, .56, -2.47)), *[rbox(.07, .09, .26, .01, 'iron').T((s * .36, .47, -2.35)) for s in (-1, 1)], *[torus(.045, .014, 12, 6, 'x', 'steel').T((s * .58, .56, -2.53)) for s in (-1, 1)], *[plate([(-.05, -.09), (.05, -.09), (.05, .12), (-.05, .12)], .02, .005, 'iron').T((s * .78, .56, -2.47), (0, PI / 2, 0)) for s in (-1, 1)])
    hub = A([0, .485, -2.57]); B(tube([(0, .485, -2.28), hub], .034, 9, 'steel'), lathe([(-.02, 0), (0, .035), (.06, .052), (.12, .050), (.13, 0)], 14, 'z', r=.012, arc=2, mat='brass').T(hub + [0, 0, -.07]), rbox(.12, .14, .14, .02, 'iron').T((0, .49, -2.43)))
    for i in range(4):   # palas: hoja ancha con paso
        c, r_n = cnt(5, 3), cnt(7, 4); ra = np.linspace(.035, .27, r_n); w = .105 * np.sin(np.clip((ra - .01) / .275, 0, 1)**.72 * PI * .93 + .12)**.7; pt = np.arctan2(.17, 2 * PI * ra * .52); e = np.linspace(-1, 1, c)
        G = np.stack([np.stack([e * wi * math.cos(p) + .015, np.full(c, rj), e * wi * math.sin(p) - .012 * (1 - e * e)], -1) for rj, wi, p in zip(ra, w, pt)]); m = skin(G, (0, .2, 9), mat='brass').mat('brass', color=(.78, .44, .13), rough=.2); m.m[:, 2] = .3; m = join([m, m.flip(.009)]); B(m.T(hub + [0, 0, -.015], (0, 0, i * PI / 2 + .35)))
    ru = plate([(0, .30), (.17, .28), (.185, .42), (.15, .70), (.03, .72), (0, .60)], .034, .010, 'red', r=.03).mat('red', color=(.30, .02, .015), rough=.6).T((0, -.02, -2.655), (0, PI / 2, 0)); B(ru, tube([(0, .24, -2.66), (0, .80, -2.66)], .019, 7, 'brass'), rbox(.05, .06, .20, .01, 'iron').T((0, .77, -2.57)), tube(smooth_path([(0, .26, -2.66), (0, .24, -2.5), (0, .40, -2.30)], .05, 2), .018, 6, 'iron'))
    car.add('body', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .845, -2.418), (-.0, 0, 0)))

    # ---- interior: puesto de gobierno
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .8, 0))
    I(rbox(1.02, .02, 1.22, .004, 'wood').T((0, .80, -.44)), *[rbox(.02, .36, 1.20, .004, 'wood').T((s * .51, .93, -.44)) for s in (-1, 1)], rbox(1.0, .40, .02, .004, 'wood').T((0, .95, -.03)), rbox(1.0, .40, .02, .004, 'wood').T((0, .95, -1.05)))
    if not hi: I(rbox(.40, .45, .30, .02, 'black').T((.21, 1.2, -.60)))
    else: I(soft(.42, .13, .40, .4, 10, 'redleather').T((.21, 1.0, -.53)), soft(.40, .40, .10, .4, 10, 'redleather').T((.21, 1.20, -.74), (-.12, 0, 0)), tube([(.21, .80, -.53), (.21, .96, -.53)], .035, 8, 'iron'))
    if hi: I(plate([(-.49, -.035), (.49, -.035), (.49, -.02), (.25, .165), (-.25, .165), (-.49, -.02)], .09, .010, 'wood').T((0, 1.335, 0), (PI / 2 + .12, 0, 0), (1, 1, 1)), rbox(.16, .50, .14, .012, 'wood').T((.21, 1.06, .05)), shipwheel().T((.21, 1.335, -.070), (-.16, 0, 0)))
    if hi: I(lathe([(0, .075), (.05, .070), (.065, .055), (.066, 0)], 14, 'y', r=.006, mat='brass').T((-.14, 1.39, .02)), ball(.055, .03, .055, 12, 'gloss').T((-.14, 1.45, .02)), lathe([(0, .035), (.075, .035), (.078, .03), (.02, .028), (.02, 0)], 10, 'y', r=.002, mat='white').T((.42, 1.375, .03)), tube(smooth_path([(-.33, .80, -.10), (-.33, 1.42, -.10), (-.33, 1.45, -.18)], .02, 2), .012, 6, 'brass'), ball(.022, seg=8, mat='red').T((-.33, 1.455, -.19)))
    car.node('driver', (.21, 1.05, -.53)); f = lean(.8 if hi else .5, figure, 'naufragio', ((.150, .325, .425), (-.150, .325, .425)), 0., ('blue', 'black', 'skin', 'blue', 'skin'), captain)
    for a, b in (('blue', (.010, .018, .060)), ('yellow', (.015, .015, .018))): f.c[np.abs(f.c - MATS[a][0]).max(1) < 1e-6] = b   # azul marino y arnes negro
    car.add('driver', 'trim', f.T((.21, 1.06, -.53), (0, 0, 0), .94))
    for nd in car.nodes.values():   # madera de verdad: menos naranja, con vetas a lo largo
        for m in nd['prims'].get('trim', []):
            w = np.abs(m.c - MATS['wood'][0]).max(1) < 1e-6; q = m.p[w]
            if len(q): m.c[w] = A([.155, .076, .036]) * (.95 + .30 * np.sin(q[:, 2] * 5.1 + q[:, 0] * 9) * np.sin(q[:, 2] * 2.3 + q[:, 1] * 11 + 1))[:, None]; m.m[w, 0] = .62
    kw = dict(style='steelie', col='red', lip='steel', dish=.045, knobs='mud', cap='brass'); wheels4(car, lean(.80, wheel, RF, d.widthF, .225, **kw), lean(.80, wheel, RR, d.widthR, .225, **kw))


if __name__ == '__main__': run('naufragio', build)
