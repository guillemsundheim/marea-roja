"""Los seis bañistas zombi: escultura (SDF) y pintura procedural."""
import numpy as np
from types import SimpleNamespace
from zombie_sdf import *

# materiales
(SKIN, FLESH, BONE, MOUTH, TEETH, EYE, HAIR, CL1, CL2, CL3, RUBBER, RUB2, LEATHER, STRAW, METAL, DARK, FOAM, SOLE, SOCK, CREAM, GLASS, WOOD) = range(22)
CLOTHES = (CL1, CL2, CL3)
# etiquetas de zona (pesos y cortes)
TORSO, HEAD, ARML, ARMR, LEGL, LEGR, HANDL, HANDR, ACCA, ACCB, JAW, SKIRT = range(12)
MIR = {ARML: ARMR, LEGL: LEGR, HANDL: HANDR}
X = V(1, 0, 0)


def hexc(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)


def mirror(prim):
    f, a, b = prim; s = V(-1, 1, 1)
    return (lambda p: f(p * s)), V(-b[0], a[1], a[2]), V(-a[0], b[1], b[2])


class Z:
    """Un zombi en construccion. Medidas para 1,80 m; `scale` lo ajusta al exportar."""

    def __init__(s, name, **k):
        s.name = name; s.m = Model(); s.wounds = []; s.tint = {}; s.w = 1; s.limb = 1; s.leg = 1; s.belly = 0; s.sw = .185; s.scale = 1; s.hs = 1.14; s.neck = 1
        s.skin = '#8a9a72'; s.muscle = 0; s.accA = s.accB = None; s.pelo = s.pinta = s.malla = s.uvs = s.lods = s.salida = None; s.drool = 1; s.mugre = 1; s.disp = {}; s.keep = lambda p, M, G: np.zeros(len(p), bool); s.__dict__.update(k); s.J = s.joints()

    def joints(s):
        d = nrm(V(.669, -.743, 0)); S = V(s.sw, 1.425, -.012); E = S + d * .285; W = E + d * .255
        return dict(hips=V(0, .96, 0), spine=V(0, 1.09, -.005), chest=V(0, 1.26, -.012), neck=V(0, 1.485, -.018), head=V(0, 1.575, 0), jaw=V(0, 1.63, .025),
                    uarm=S, farm=E, hand=W, thigh=V(.098, .93, 0), shin=V(.112, .505, .01), foot=V(.12, .085, -.022), adir=d, apalm=V(-.743, -.669, 0))

    def sym(s, prim, mat, tag, k=.015): s.m.add(prim, mat, tag, k); s.m.add(mirror(prim), mat, MIR.get(tag, tag), k)
    def symwear(s, prim, mat, **k): s.m.wear(prim, mat, **k); s.m.wear(mirror(prim), mat, **k)

    # -------------------------------------------------------- cuerpo base
    def body(s, feet=True):
        m, J, w, l, g = s.m, s.J, s.w, s.limb, s.leg; b = s.belly; mu = s.muscle
        m.add(loft((0, .88, 0), (0, 1.50, 0), [0, .15, .38, .64, .84, .96, 1], [.15 * w, .168 * w, .142 * w + b * .045, .165 * w + mu * .02, .158 * w + mu * .028, .098 * w, .06],
                   [.085, .10 + b * .05, .092 + b * .13, .112 + b * .05 + mu * .015, .092 + mu * .012, .062, .05], [.10, .118, .085 + b * .02, .10, .10 + mu * .01, .075, .055]), SKIN, TORSO, .02)
        s.sym(ell((.075 * w, 1.345, .062 + mu * .012), (.078 * w + mu * .012, .058 + mu * .008, .045 + mu * .01), rot(x=-8, z=-12)), SKIN, TORSO, .03)  # pectoral
        s.sym(ell((.085 * w, 1.36, -.075), (.06, .085, .03), rot(z=14)), SKIN, TORSO, .03)  # omoplato
        s.sym(cap((.045, 1.485, -.03), (s.sw * .85, 1.44, -.02), .034 + mu * .01, .036), SKIN, TORSO, .035)  # trapecio
        s.sym(cap((.018, 1.455, .05), (s.sw * .82, 1.462, .012), .0105, .013), SKIN, TORSO, .02)  # clavicula
        s.sym(ell((.075 * w, .90, -.065), (.082 * w, .085, .07)), SKIN, TORSO, .04)
        if mu:
            for y, r in ((1.225, .034), (1.165, .034), (1.105, .036)): s.sym(ell((.034, y, .088), (.032, .027, .022)), SKIN, TORSO, .016)
        else:
            for i in range(4): s.sym(chain([(.03, 1.30 - i * .034, .10 - i * .003), (.10 * w, 1.29 - i * .036, .075), (.15 * w, 1.31 - i * .034, 0)], .0065), SKIN, TORSO, .018)  # costillas marcadas
        m.add(chain([(0, 1.42, -.02), (0, 1.50, -.022), (0, 1.58, -.002)], [.066 * s.neck, .056 * s.neck, .055 * s.neck]), SKIN, TORSO, .03)
        s.sym(cap((.02, 1.455, .035), (.05, 1.60, -.004), .010, .013), SKIN, TORSO, .018)
        m.add(ell((0, 1.545, .045), (.014, .02, .016)), SKIN, TORSO, .014)
        # brazos
        S, E, W, d, n = J['uarm'], J['farm'], J['hand'], J['adir'], J['apalm']; q = V(0, 0, 1)
        s.sym(loft(S - d * .02, E + d * .01, [0, .25, .6, 1], [.052 * l, (.052 + mu * .014) * l, (.044 + mu * .008) * l, .038 * l], [.055 * l, (.055 + mu * .016) * l, (.046 + mu * .01) * l, .038 * l], side=n, rr=.03), SKIN, ARML, .03)
        s.sym(ell(S + d * .045 + V(.006, .006, 0), ((.050 + mu * .016) * l, (.075 + mu * .012) * l, (.056 + mu * .016) * l), rot(z=42)), SKIN, ARML, .03)
        if mu: s.sym(ell(S + d * .16 + q * .026, (.034 * l, .068, .036 * l), rot(z=42)), SKIN, ARML, .02)
        s.sym(loft(E - d * .01, W + d * .005, [0, .28, .7, 1], [.037 * l, (.043 + mu * .008) * l, .030 * l, .024 * l], [.037 * l, (.045 + mu * .008) * l, .034 * l, .029 * l], side=n, rr=.02), SKIN, ARML, .02)
        s.sym(ell(E - n * .024 + d * .005, (.02, .022, .02)), SKIN, ARML, .02)
        s.hand()
        # piernas
        T, K, A = J['thigh'], J['shin'], J['foot']
        s.sym(loft(T + V(-.008, .03, 0), K, [0, .2, .6, .9, 1], [.078 * g, (.083 + mu * .01) * g, .066 * g, .05 * g, .05 * g], [.085 * g, (.088 + mu * .012) * g, .070 * g, .054 * g, .052 * g], [.088 * g, .09 * g, .066 * g, .05 * g, .048 * g], rr=.03), SKIN, LEGL, .03)
        s.sym(ell(K + V(0, .005, .036), (.034, .04, .026)), SKIN, LEGL, .02)
        s.sym(loft(K, A, [0, .25, .6, .92, 1], [.05 * g, (.053 + mu * .006) * g, .042 * g, .031 * g, .033], [.05 * g, .046 * g, .037 * g, .032 * g, .033], [.048 * g, (.064 + mu * .008) * g, .043 * g, .031 * g, .035], rr=.02), SKIN, LEGL, .02)
        s.sym(ell(A + V(.030, .003, 0), (.014, .016, .016)), SKIN, LEGL, .015); s.sym(ell(A + V(-.028, .010, .004), (.014, .017, .016)), SKIN, LEGL, .015)
        if feet:
            s.sym(ell(A + V(0, -.05, -.026), (.034, .036, .036)), SKIN, LEGL, .03)
            s.sym(loft(A + V(0, -.03, .0), A + V(.012, -.058, .125), [0, .5, 1], [.034, .043, .050], [.040, .026, .018], [.045, .027, .022], rr=.012), SKIN, LEGL, .025)
            for i, (x, z, r) in enumerate(((-.030, .172, .0165), (-.006, .176, .0125), (.014, .168, .012), (.032, .156, .0115), (.048, .142, .0105))):
                s.sym(chain([A + V(x * .85 + .01, -.056, .10), A + V(x + .012, -.054, z - .025), A + V(x + .014, -.067, z)], [r, r * 1.05, r]), SKIN, LEGL, .006)
                s.sym(ell(A + V(x + .014, -.060, z + r * .75), (r * .62, r * .30, r * .5), rot(x=30)), DARK, LEGL, .002)

    def hand(s, h=1.24):
        J = s.J; W, d, n = J['hand'], J['adir'], J['apalm']; q = V(0, 0, 1); at = lambda a, b, c: W + (d * a + n * b + q * c) * h; R = np.stack([n, d, q], 1).astype(F)
        s.sym(ell(at(.05, .002, 0), (.0165 * h, .048 * h, .043 * h), R), SKIN, HANDL, .02); s.sym(cap(at(-.01, 0, 0), at(.03, 0, 0), .022 * h, .024 * h), SKIN, HANDL, .02)
        s.sym(ell(at(.04, .012, .028), (.015 * h, .03 * h, .016 * h), R), SKIN, HANDL, .015)
        for i, (c, L, sp, cu) in enumerate(((.033, .078, .012, .3), (.011, .088, .003, .45), (-.011, .082, -.006, .6), (-.032, .066, -.016, .8))):
            a0 = at(.083 - abs(c) * .15, 0, c); ps = [a0]; an = .12 + cu * .15
            for f in (.42, .32, .26): v = d * np.cos(an) + n * np.sin(an) + q * (sp * 6); ps.append(ps[-1] + v * L * f * h); an += .35 + cu * .35
            s.sym(chain(ps, [.0108 * h, .0095 * h, .0092 * h, .0072 * h]), SKIN, HANDL, .007)
            s.sym(ell(ps[0], (.0125 * h,) * 3), SKIN, HANDL, .01); s.sym(ell(ps[1], (.0108 * h,) * 3), SKIN, HANDL, .006)
            v = nrm(ps[3] - ps[2]); s.sym(cap(ps[3] - v * .004 - n * .003, ps[3] + v * .013 + n * .002, .0062 * h, .0026 * h), DARK, HANDL, .002)
        t = [at(.018, .008, .032), at(.045, .018, .058), at(.075, .028, .068), at(.098, .040, .066)]
        s.sym(chain(t, [.015 * h, .0125 * h, .0115 * h, .0085 * h]), SKIN, HANDL, .012); v = nrm(t[3] - t[2]); s.sym(cap(t[3], t[3] + v * .012, .0065 * h, .003 * h), DARK, HANDL, .002)

    # -------------------------------------------------------- cabeza
    def head(s, open=.022, fat=0, nose=1, ears=True, eyeR=1.0, brow=1, jawW=1, eyes=True):
        m = s.m; h = s.hs; C = V(0, 1.672, .018); s.C = C
        P = lambda x, y, z: C + V(x, y, z) * h
        a = lambda prim, mat=SKIN, tag=HEAD, k=.012: m.add(prim, mat, tag, k * h)
        sy = lambda prim, mat=SKIN, tag=HEAD, k=.012: s.sym(prim, mat, tag, k * h)
        e = lambda x, y, z, rx, ry, rz, R=None: ell(P(x, y, z), V(rx, ry, rz) * h, R)
        a(e(0, .035, -.014, .079, .092, .099)); a(e(0, -.02, .03, .062 + fat * .012, .078, .058), k=.03); a(e(0, .052, .042, .064, .046, .048), k=.03)
        o = open; a(e(0, -.092 - o, .044, (.047 + fat * .018) * jawW, .030, .046), tag=JAW, k=.03); a(e(0, -.108 - o, .070, .022 * jawW, .016, .018), tag=JAW, k=.018)
        sy(chain([P(.066, -.03, -.005), P(.062 * jawW + fat * .01, -.072 - o * .6, .008), P(.036 * jawW, -.10 - o, .05)], np.array([.016, .017 + fat * .008, .014]) * h), tag=JAW, k=.022)
        if fat: a(e(0, -.105 - o, .012, .055, .03, .05), tag=JAW, k=.03); sy(e(.045, -.055, .045, .03, .034, .03), k=.03)
        sy(e(.050, -.024, .062, .021, .013, .021, rot(y=30, z=18)), k=.016)              # pomulo
        sy(ell(P(.055, -.058, .045), V(.02, .022, .018) * h), k=.014) if fat else m.sub(ell(P(.066, -.058, .05), V(.017, .024, .024) * h), SKIN, .02 * h)
        if not fat: m.sub(ell(P(-.066, -.058, .05), V(.017, .024, .024) * h), SKIN, .02 * h)
        a(chain([P(-.058, .030, .062), P(-.034, .034, .084), P(0, .020, .090), P(.034, .034, .084), P(.058, .030, .062)], np.array([.010, .0145, .012, .0145, .010]) * h * brow), k=.014)
        if eyes:
            for sg, r in ((1, 1.24 * eyeR), (-1, 1.24 / eyeR ** .5)):
                m.sub(ell(P(sg * .033, .004, .090), V(.0215, .0175, .022) * h * r), SKIN, .010 * h); er = .0172 * h * r; c = P(sg * .033, .003, .0745)
                m.add(ell(c, er), EYE, HEAD, 0); lid = lambda lo, tilt: fn(lambda p, c=c, er=er, lo=lo, tilt=tilt, sg=sg: np.maximum(np.abs(np.sqrt(((p - c) ** 2).sum(1)) - er - .0008) - .0022, lo * ((p[:, 1] - c[1]) - tilt * sg * (p[:, 0] - c[0]))), c - er - .005, c + er + .005)
                up = lid(-1, .34); m.add(fn(lambda p, f=up[0], c=c, er=er: np.maximum(f(p), -(p[:, 1] - c[1] - er * .42 - .34 * sg * (p[:, 0] - c[0]))), up[1], up[2]), SKIN, HEAD, .004)
                lw = lid(1, -.1); m.add(fn(lambda p, f=lw[0], c=c, er=er: np.maximum(f(p), (p[:, 1] - c[1] + er * .62)), lw[1], lw[2]), SKIN, HEAD, .004)
                m.add(chain([P(sg * .012, -.018, .080), P(sg * .031, -.028, .084), P(sg * .053, -.016, .070)], np.array([.004, .0062, .004]) * h), SKIN, HEAD, .008 * h)  # bolsas
        if nose:
            a(chain([P(0, .012, .086), P(0, -.012, .099), P(0, -.033, .112)], np.array([.0085, .0095, .0125 * nose]) * h), k=.010); sy(e(.0125 * nose, -.036, .099, .0095, .0085, .012), k=.007)
            for sg in (1, -1): m.sub(ell(P(sg * .0085 * nose, -.044, .104), V(.0048, .005, .008) * h), MOUTH, .003)
        else:
            a(chain([P(0, .012, .086), P(0, -.010, .096)], np.array([.0085, .008]) * h), k=.01)
            for sg in (1, -1): m.sub(ell(P(sg * .0075, -.030, .092), V(.0062, .014, .02) * h, rot(z=-sg * 14)), FLESH, .004)
        # boca abierta, labios comidos y dientes
        y = -.066 - o * .5; hy = .011 + o * .62; a(torus(P(0, y, .066), .031 * h, .0085 * h, rot(x=90), 1.12, (hy + .006) / .031), k=.012)
        m.sub(ell(P(0, y, .078), V(.032, hy, .045) * h), MOUTH, .004)
        for up in (1, -1):
            a(chain([P(x, y + up * (hy + .001), .083 - x * x * 22) for x in (-.03, -.015, 0, .015, .03)], .0062 * h), FLESH, HEAD if up > 0 else JAW, .003)
            for i in range(8):
                x = (i - 3.5) * .0074; r = _R(i + (9 if up > 0 else 30))
                if r[0] < .16: continue
                L = (.0088 + .0045 * r[1] + (.004 if i in (2, 5) else 0)); c = P(x, y + up * (hy - L * .45), .0815 - x * x * 24); a(ell(c, V(.0040, L, .0048) * h, rot(y=-x * 1100, z=(r[2] - .5) * 24)), TEETH, HEAD if up > 0 else JAW, 0)
        a(e(0, y - hy * .62, .058, .021, .009, .032, rot(x=14)), FLESH, JAW, .002)
        if ears:
            sy(ell(P(.083, -.004, -.006), V(.0085, .034, .021) * h, rot(y=-22, z=-8)), k=.008); sy(ell(P(.080, -.03, .0), V(.009, .012, .011) * h), k=.008)
            for sg in (1, -1): m.sub(ell(P(sg * .092, .001, .001), V(.007, .021, .0115) * h, rot(y=-22 * sg)), SKIN, .005)
        s.sym(cap(P(.02, .10, .02), P(.03, .06, .06), .002), SKIN, HEAD, .01)

    def hair(s, prims, k=.012):
        for p in prims: s.m.add(p, HAIR, HEAD, k)

    def wound(s, c, r, bones=(), depth=1.0, R=None):
        """Mordisco: hueco con carne viva; bones = lista de (a, b, radio) que asoman."""
        c = np.asarray(c, F); s.m.sub(ell(c, np.asarray(r, F), R), FLESH, .004); s.wounds.append((c, float(max(r))))
        for a, b, q in bones: s.m.add(cap(a, b, q), BONE, TORSO, .002)

    # -------------------------------------------------------- calzado
    def shoes(s, mat=LEATHER, sole=SOLE):
        A = s.J['foot']
        s.sym(loft(A + V(-.002, -.045, -.075), A + V(.016, -.052, .175), [0, .15, .45, .75, .93, 1], [.030, .041, .043, .054, .046, .03], [.03, .046, .05, .034, .026, .018], [.03, .04, .036, .034, .03, .02], rr=.015), mat, LEGL, .015)
        s.sym(loft(A + V(0, .035, -.012), A + V(0, -.06, -.02), [0, 1], .046, .05, rr=.01), mat, LEGL, .02)
        s.sym(loft(A + V(-.002, -.074, -.080), A + V(.017, -.074, .182), [0, .12, .45, .75, .93, 1], [.026, .043, .044, .057, .048, .03], .011, rr=.005), sole, LEGL, .001)

    def flipflops(s, mat, sole=FOAM):
        A = s.J['foot']; s.sym(loft(A + V(-.002, -.079, -.072), A + V(.018, -.079, .190), [0, .12, .45, .75, .93, 1], [.024, .041, .042, .057, .050, .03], .009, rr=.004), sole, LEGL, .001)
        s.sym(chain([A + V(-.036, -.066, .055), A + V(-.012, -.036, .10), A + V(-.012, -.055, .150)], .0065), mat, LEGL, .001); s.sym(chain([A + V(.054, -.066, .055), A + V(.024, -.034, .095), A + V(-.012, -.040, .135)], .0065), mat, LEGL, .001)


def _R(i): return np.random.RandomState(i * 31 + 5).rand(4)


def FOLD(p, f=1.0, seed=3):
    q = p * V(12, 3.6, 12) * f + noise(p, 6, seed)[:, None] * 1.1; h = p * V(5, 13, 5) * f + noise(p, 5, seed + 4)[:, None] * .9
    return (.62 - np.abs(noise(q, 1, seed)) * 1.9) * .75 + (.5 - np.abs(noise(h, 1, seed + 2)) * 1.7) * .42 + fbm(q, 2.1, 2, seed + 1) * .35
WEAVE = lambda p: np.sin(p[:, 0] * 2400) * np.sin(p[:, 1] * 2400) * .00006
SKIN_D = lambda p: fbm(p, 22, 3, 5) * .0022 + np.maximum(ridge(p + noise(p, 9, 2)[:, None] * .02, 13, 2, 9) - .80, 0) * .010 - np.maximum(noise(p, 55, 4) - .35, 0) * .0035 + noise(p, 260, 1) * .00035
FLESH_D = lambda p: fbm(p * V(1, 1, 1), 60, 3, 8) * .004 + ridge(p, 45, 2, 3) * .0022
HAIR_D = lambda p: (np.sin((np.arctan2(p[:, 0], p[:, 2] - .0) * 26 + noise(p, 18, 3) * 5)) * .0028 + noise(p * V(1, .15, 1), 330, 4) * .0016 + fbm(p, 30, 2, 6) * .005)
cloth = lambda amp, f=1.0, seed=3: (lambda p: FOLD(p, f, seed) * amp + WEAVE(p))
BASE_DISP = {SKIN: SKIN_D, FLESH: FLESH_D, HAIR: HAIR_D, CL1: cloth(.0088), CL2: cloth(.0088, .9, 11), CL3: cloth(.005, 1, 17), BONE: lambda p: fbm(p, 60, 2) * .001, LEATHER: lambda p: fbm(p, 40, 3) * .0012, RUBBER: lambda p: fbm(p, 9, 2) * .003,
             STRAW: lambda p: np.sin(p[:, 1] * 900) * .0006, CREAM: lambda p: fbm(p, 55, 3, 2) * .0035, SOCK: lambda p: np.sin(np.arctan2(np.abs(p[:, 0]) - .118, p[:, 2] + .01) * 34) * .0009 + noise(p * V(6, 30, 6), 1, 3) * .002, FOAM: lambda p: noise(p, 160) * .0004}


# ================================================================ personajes
def shirt(z, k=1.0, off=.016, y0=.90, sl=.62, mat=CL1, flare=1.0, sleeveW=1.0, open_v=True):
    m, J, w, b = z.m, z.J, z.w, z.belly; mu = z.muscle
    lo = loft((0, y0, 0), (0, 1.50, 0), [0, .22, .5, .76, .91, 1], np.array([.176 * w * flare + b * .03, .168 * w + b * .045, .168 * w + b * .035, .175 * w + mu * .02, .155 * w + mu * .02, .085]) + off,
               np.array([.115 + b * .10, .108 + b * .135, .112 + b * .09, .115 + b * .03 + mu * .012, .085, .055]) + off, np.array([.128, .112, .10, .105, .095, .065]) + off, rr=.008); m.trim(lo, TORSO, y0 + .008, 1.42); m.add(lo, mat, TORSO, .012)
    z.sym(chain([(.052, 1.482, -.030), (z.sw * .62, 1.462, -.024), (z.sw + .012, 1.432, -.014)], [.043 + mu * .01, .049 + mu * .01, .052 * z.limb + off * .5]), mat, TORSO, .03)
    S, d, n = J['uarm'], J['adir'], J['apalm']; L = .285 * sl; l = z.limb
    z.sym(loft(S - d * .004, S + d * L, [0, .3, 1], np.array([.057, .064 + mu * .012, .066 * sleeveW]) * l + off * .6, np.array([.060, .068 + mu * .012, .070 * sleeveW]) * l + off * .6, side=n, rr=.006), mat, ARML, .045)


def shorts(z, mat=CL2, y1=.52, off=.016, flare=1.2, top=1.0):
    m, J, w, b, g = z.m, z.J, z.w, z.belly, z.leg; T, K = J['thigh'], J['shin']; t = (T[1] + .03 - y1) / (T[1] + .03 - K[1])
    lo = loft((0, .80, 0), (0, top, 0), [0, .45, 1], np.array([.15, .172, .165]) * w + b * .025 + off * .7, np.array([.075, .098 + b * .04, .098 + b * .07]) + off * .7, np.array([.09, .13, .118]) + off * .7, rr=.02); m.trim(lo, TORSO, .80, top - .012)
    D = K - (T + V(-.008, .03, 0)); a = T + V(-.004, .03, 0)
    lg = loft(a, a + D * t, [0, .35, 1], np.array([.082, .084, .072 * flare]) * g + off, np.array([.088, .09, .078 * flare]) * g + off, np.array([.094, .092, .074 * flare]) * g + off, rr=.006); m.trim(lg, LEGL, y1 + .01, .97); m.trim(mirror(lg), LEGR, y1 + .01, .97)
    m.add(lo, mat, TORSO, .02); z.sym(lg, mat, LEGL, .035)


def turista():
    z = Z('turista', w=1.14, belly=.85, limb=1.08, leg=1.08, scale=.985, hs=1.16, skin='#93a077', neck=1.15); m, J = z.m, z.J; z.body(feet=False); z.head(open=.024, fat=1, nose=1.35, eyeR=1.1)
    P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs
    z.sym(ell(P(.080, .0, -.035), V(.016, .045, .045) * z.hs, rot(z=-8)), HAIR, HEAD, .01); m.add(ell(P(0, .0, -.085), V(.072, .055, .030) * z.hs), HAIR, HEAD, .02)
    z.sym(chain([P(.004, -.050, .112), P(.022, -.056, .106), P(.040, -.074, .088)], np.array([.0085, .0095, .0035]) * z.hs), HAIR, HEAD, .004)
    shirt(z, off=.018, sl=.72, sleeveW=1.22, flare=1.05)
    m.add(ell((0, 1.045, .150), (.135, .125, .108)), SKIN, TORSO, .012); m.sub(ell((0, 1.022, .268), (.009, .012, .014)), SKIN, .008)   # panza que asoma
    m.wear(fn(lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) * .9 - (p[:, 1] - 1.30) * .36, 1.30 - p[:, 1]), .02 - p[:, 2]), (-.1, 1.28, 0), (.1, 1.52, .25)), SKIN, t=-.012, soft=.003, only=[CL1])
    z.sym(chain([(.012, 1.30, .148), (.045, 1.385, .128), (.075, 1.475, .060), (.055, 1.515, -.045), (0, 1.520, -.075)], [.010, .016, .017, .015, .015]), CL1, TORSO, .006)  # cuello
    for y in (1.27, 1.19): m.add(ell((0.012, y, .163 + (1.27 - y) * .35), (.0085, .0085, .005)), BONE, TORSO, .001)
    shorts(z, y1=.53, flare=1.30, top=.985); z.sym(box((.200, .66, .005), (.014, .062, .05), .01, rot(z=3)), CL2, LEGL, .004); z.sym(box((.207, .705, .005), (.013, .018, .053), .006, rot(z=3)), CL2, LEGL, .002)
    # riñonera
    m.add(torus((0, .985, .035), .20, .012, None, 1.12, 1.02, 1.7), RUBBER, TORSO, .002); m.add(box((.095, .965, .245), (.088, .050, .032), .024, rot(y=24, x=8)), RUBBER, TORSO, .004); m.add(box((.100, .955, .272), (.060, .028, .018), .014, rot(y=24, x=8)), RUB2, TORSO, .003)
    m.add(cap((.03, .998, .285), (.17, .998, .228), .0035), METAL, TORSO, .001)
    A = J['foot']; z.symwear(fn(lambda p: p[:, 1] - .30 - noise(p, 20) * .012, (0, 0, -.2), (.25, .32, .3)), SOCK, t=.006)
    z.sym(loft(A + V(-.002, -.045, -.068), A + V(.014, -.050, .158), [0, .15, .45, .75, .93, 1], [.026, .036, .038, .048, .042, .028], [.03, .046, .05, .032, .024, .018], [.03, .04, .036, .034, .03, .02], rr=.015), SOCK, LEGL, .015); z.sym(loft(A + V(0, .035, -.012), A + V(0, -.06, -.02), [0, 1], .040, .044, rr=.01), SOCK, LEGL, .02)
    z.sym(loft(A + V(-.002, -.076, -.080), A + V(.017, -.076, .185), [0, .12, .45, .75, .93, 1], [.026, .044, .046, .059, .050, .03], .0125, rr=.005), SOLE, LEGL, .001)
    for t, r in ((.035, .058), (.115, .055)): z.sym(torus(A + V(.008, -.055 - t * .06, t), .047, .010, rot(x=78), 1.05, .95, 1.7), LEATHER, LEGL, .002)
    z.wound((-.155, 1.18, .125), (.055, .062, .05), [((-.20, 1.215, .07), (-.095, 1.205, .15), .0085), ((-.20, 1.180, .075), (-.09, 1.172, .158), .0085), ((-.20, 1.145, .08), (-.09, 1.138, .165), .0085)])
    # sombrero de pescador (accesorio A) y camara (accesorio B)
    a = Model(); C = P(0, .062, -.010); R = rot(x=-9, z=5); a.add(loft(C + R @ V(0, -.030, 0), C + R @ V(0, .082, 0), [0, .7, 1], [.106, .092, .080], [.122, .106, .092], rr=.022), CL3, ACCA, .004)
    a.add(fn(lambda p, C=C, R=R: (lambda q: np.maximum(np.abs(q[:, 1] + .010 + np.maximum(np.sqrt((q[:, 0] / .92) ** 2 + (q[:, 2] / 1.05) ** 2) - .1, 0) * .62 + np.sin(np.arctan2(q[:, 0], q[:, 2]) * 3) * .004) - .0085, np.sqrt((q[:, 0] / .92) ** 2 + (q[:, 2] / 1.05) ** 2) - .178))((p - C) @ R) * .85, C - .2, C + .2), CL3, ACCA, .006)
    a.add(torus(C + R @ V(0, .008, 0), .102, .006, R, .98, 1.14, 2.4), RUB2, ACCA, .001); z.accA = (a, 'head')
    a = Model(); c = V(-.035, 1.225, .235); R = rot(x=-14, z=7); at = lambda x, y, zz: c + R @ V(x, y, zz)
    a.add(box(c, (.068, .044, .027), .010, R), DARK, ACCB, .001); a.add(box(at(0, .046, 0), (.026, .016, .022), .008, R), DARK, ACCB, .003); a.add(loft(at(0, 0, .02), at(0, 0, .072), [0, .6, 1], [.034, .034, .031], .034, side=X, rr=.004), DARK, ACCB, .001); a.add(torus(at(0, 0, .072), .0285, .004, R @ rot(x=90)), METAL, ACCB, 0); a.add(ell(at(0, 0, .066), (.026, .026, .012), R), GLASS, ACCB, 0); a.add(cap(at(.045, .046, 0), at(.045, .053, 0), .009), METAL, ACCB, 0)
    a.add(box(at(0, .020, .002), (.0695, .010, .0275), .004, R), LEATHER, ACCB, 0); z.accB = (a, 'chest')
    z.sym(chain([(.045, 1.262, .215), (.085, 1.38, .155), (.075, 1.50, .03), (0.02, 1.53, -.08)], .0065), DARK, TORSO, .001)
    return z


def flotador():
    z = Z('flotador', w=.88, limb=.86, leg=.88, scale=1.03, hs=1.13, skin='#8fa58a', neck=.85, sw=.172); m, J = z.m, z.J; z.body(); z.head(open=.030, nose=1.15, eyeR=1.22, jawW=.88, brow=.9)
    P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs
    z.hair([chain([P(-.05 + i * .02, .115 - abs(i - 2.5) * .006, .02), P(-.052 + i * .021, .125 - abs(i - 2.5) * .007, -.04), P(-.05 + i * .02, .085 - abs(i - 2.5) * .006, -.10), P(-.055 + i * .022, .03, -.115)], [.004, .009, .010, .004]) for i in range(6)], .008)
    # bañador retro de cuerpo entero a rayas
    f = lambda p: np.maximum(np.maximum(p[:, 1] - 1.47, .70 - p[:, 1] - noise(p, 14) * .012), np.maximum(-(np.sqrt((np.abs(p[:, 0]) - .188) ** 2 + ((p[:, 1] - 1.40)) ** 2) - .074), -(np.sqrt((p[:, 0] / 1.0) ** 2 + ((p[:, 1] - 1.455) / 1.15) ** 2) - .062)))
    m.wear(fn(f, (-.23, .69, -.25), (.23, 1.49, .25)), CL1, t=.0065, soft=.002, tags=[TORSO, LEGL, LEGR])
    z.sym(torus((.105, .705, .0), .078, .006, None, 1, 1.05, 1.6), CL2, LEGL, .003)
    z.wound((.115, 1.27, .085), (.05, .045, .045), [((.155, 1.295, .03), (.05, 1.285, .115), .0075), ((.155, 1.262, .03), (.05, 1.250, .115), .0075)]); z.wound((-.135, .60, .075), (.03, .055, .03))
    d = J['adir']; z.wound(J['farm'] * V(-1, 1, 1) + V(-.07, -.09, .035), (.03, .035, .03))
    # flotador de pato (A)
    a = Model(); c = V(0, 1.015, .03); a.add(torus(c, .235, .088, None, 1.0, 1.04, .95), RUBBER, ACCA, .01); q = lambda x, y, zz: c + V(x, y, zz)
    a.add(chain([q(0, .02, .27), q(0, .115, .315), q(0, .185, .305)], [.075, .055, .05]), RUBBER, ACCA, .05); a.add(ell(q(0, .225, .318), (.072, .068, .078)), RUBBER, ACCA, .018)
    a.add(ell(q(0, .212, .402), (.042, .013, .048), rot(x=-6)), RUB2, ACCA, .006); a.add(ell(q(0, .194, .392), (.034, .010, .036), rot(x=14)), RUB2, ACCA, .003)
    for sg in (1, -1): a.add(ell(q(sg * .046, .247, .368), (.017, .021, .016)), TEETH, ACCA, 0); a.add(ell(q(sg * .050, .249, .379), (.0085, .011, .009)), DARK, ACCA, 0); a.add(ell(q(sg * .285, .075, -.03), (.030, .055, .12), rot(x=-18, z=-sg * 24)), RUBBER, ACCA, .02)
    a.add(ell(q(0, .085, -.29), (.05, .075, .05), rot(x=-38)), RUBBER, ACCA, .03); a.add(cap(q(.17, .078, -.18), q(.178, .108, -.185), .011, .009), RUB2, ACCA, .003); z.accA = (a, 'hips')
    # gafas y tubo de buceo en la frente (B)
    a = Model(); R = rot(x=-24); c = P(0, .070, .070); at = lambda x, y, zz: c + (R @ V(x, y, zz)) * z.hs
    a.add(box(at(0, 0, .012), V(.064, .034, .019) * z.hs, .014, R), RUBBER, ACCB, 0); a.ops[-1] = (*a.ops[-1][:4], RUB2, *a.ops[-1][5:]); a.sub(box(at(0, .002, .034), V(.055, .026, .012) * z.hs, .012, R), DARK, .002)
    for sg in (1, -1): a.add(box(at(sg * .028, .002, .022), V(.024, .023, .003) * z.hs, .002, R), GLASS, ACCB, 0)
    a.add(torus(P(0, .058, -.012), .094 * z.hs, .005, rot(x=-12), .92, 1.08, 2.6), DARK, ACCB, .002); a.add(chain([P(-.085, -.05, .085), P(-.108, -.01, .05), P(-.108, .10, .0), P(-.104, .215, -.045)], .0105 * z.hs), RUB2, ACCB, .002); a.add(chain([P(-.104, .185, -.034), P(-.1035, .22, -.047)], .0125 * z.hs), RUBBER, ACCB, .001); z.accB = (a, 'head')
    return z


def socorrista():
    z = Z('socorrista', w=1.14, limb=1.22, leg=1.10, muscle=1.35, sw=.232, scale=1.06, hs=1.06, skin='#8f9c6a', neck=1.35, keep=lambda p, M, G: (M == CL1) & (np.abs(p[:, 1] - 1.19) < .05) & (np.abs(p[:, 0]) < .17)); m, J = z.m, z.J; z.body(); z.head(open=.020, nose=1.0, jawW=1.32, eyeR=1.05, brow=1.2)
    P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs
    z.hair([loft(P(0, .045, -.015), P(0, .140, -.004), [0, .55, 1], np.array([.084, .082, .070]) * z.hs, np.array([.085, .098, .090]) * z.hs, np.array([.104, .10, .085]) * z.hs, rr=.012), ell(P(0, .02, -.066), V(.079, .085, .050) * z.hs)], .014)
    z.sym(ell(P(.079, .02, .012), V(.007, .035, .016) * z.hs), HAIR, HEAD, .004)
    tank = lambda p: np.maximum(np.maximum(p[:, 1] - 1.50, .97 - p[:, 1] + ridge(p, 22, 2, 3) * .035), np.maximum(-(np.sqrt(((np.abs(p[:, 0]) - .235)) ** 2 + ((p[:, 1] - 1.40) * .8) ** 2) - .098), -(np.sqrt((p[:, 0] / 1.1) ** 2 + ((p[:, 1] - 1.49) / 1.25) ** 2) - .088)))
    m.wear(fn(tank, (-.27, .93, -.25), (.27, 1.52, .28)), CL1, t=.007, soft=.002, tags=[TORSO])
    shorts(z, y1=.62, flare=1.22, top=1.02, off=.014); m.add(torus((0, 1.005, .0), .178, .010, None, 1.09, .66, 2.0), CL3, TORSO, .004)
    m.add(chain([(.012, 1.0, .125), (.022, .955, .150), (.018, .90, .152)], .005), CL3, TORSO, .001); m.add(chain([(-.008, 1.0, .125), (-.03, .965, .148), (-.028, .925, .15)], .005), CL3, TORSO, .001)
    z.wound((-.115, 1.095, .105), (.058, .046, .048), [((-.175, 1.120, .05), (-.05, 1.108, .128), .009), ((-.175, 1.086, .05), (-.05, 1.072, .122), .008)]); z.wound(J['uarm'] + J['adir'] * .10 + V(.055, .045, .02), (.04, .045, .04))
    z.wound((.13, .40, .055), (.03, .05, .028))
    zz = np.linspace(0, .3, 301); front = lambda x, y: float(zz[np.where(m.ev(np.stack([np.full(301, x), np.full(301, y), zz], 1).astype(F))[0] < 0)[0].max()])  # el silbato cuelga sobre el pecho, por encima del letrero
    z.sym(chain([(.012, 1.318, front(.012, 1.318) + .006), (.058, 1.400, front(.058, 1.40) + .003), (.092, 1.495, .02), (.05, 1.525, -.065), (0, 1.53, -.08)], .0045), CL3, TORSO, .001); f0 = front(.0, 1.300) + .010
    m.add(cap((-.012, 1.303, f0), (.024, 1.298, f0 + .002), .013), METAL, TORSO, .002); m.add(cap((.024, 1.304, f0 + .004), (.048, 1.306, f0 + .006), .007), METAL, TORSO, .001)
    # boya torpedo en la mano derecha (A)
    a = Model(); W = J['hand'] * V(-1, 1, 1); d = J['adir'] * V(-1, 1, 1); c = W + d * .10 + V(.0, -.012, 0); u = V(0, 0, 1)
    a.add(loft(c + V(-.055, -.075, -.30), c + V(-.055, -.075, .30), [0, .1, .3, .7, .9, 1], [.022, .058, .078, .078, .058, .022], [.022, .058, .078, .078, .058, .022], side=X, rr=.012), RUBBER, ACCA, .004)
    for zz in (-.15, .15): a.add(cap(c + V(-.055, .0, zz), c + V(-.02, .035, zz * .55), .012), RUB2, ACCA, .006)
    a.add(cap(c + V(-.02, .035, -.085), c + V(-.02, .035, .085), .0125), RUB2, ACCA, .004); a.add(chain([c + V(-.055, -.075, -.31), c + V(-.04, -.12, -.37), c + V(-.08, -.22, -.36), c + V(-.05, -.30, -.42)], .006), CL3, ACCA, .002); z.accA = (a, 'handR')
    return z


def pamela():
    z = Z('pamela', w=1.10, belly=.45, limb=1.02, leg=1.02, sw=.178, scale=.94, hs=1.15, skin='#98a487', neck=.95, keep=lambda p, M, G: (G == SKIRT) & (p[:, 1] > 1.27)); m, J = z.m, z.J; z.body(); z.head(open=.022, fat=.6, nose=1.05, eyeR=1.0, jawW=.92, brow=.75)
    P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs
    curls = []
    for i in range(26):
        r = _R(i + 100); an = np.radians(65 + i * 230 / 25); y = -.055 + .085 * r[0]; curls.append(ell(P(np.sin(an) * (.086 + .012 * r[1]), y, -.012 + np.cos(an) * .098), V(.026, .026, .026) * z.hs * (.8 + .5 * r[2])))
    z.hair(curls + [ell(P(0, .04, -.02), V(.086, .092, .100) * z.hs)], .012); z.sym(ell(P(.070, .055, .052), V(.022, .02, .022) * z.hs), HAIR, HEAD, .01)
    off = .014; w = z.w
    lo = loft((0, .50, 0), (0, 1.50, 0), [0, .15, .38, .52, .64, .80, .90, .945], np.array([.250, .222, .196, .188, .176, .190, .176, .150]) * w, np.array([.195, .185, .176, .172, .160, .164, .126, .092]), np.array([.205, .190, .180, .150, .122, .124, .118, .105]), rr=.012)
    m.trim(lo, TORSO, .52, 1.33); m.add(lo, CL1, SKIRT, .006)
    neck = lambda p: np.maximum(np.maximum(1.33 - p[:, 1], -p[:, 2]), np.sqrt((p[:, 0] / 1.0) ** 2 + ((p[:, 1] - 1.47) / 1.3) ** 2) - .092); m.wear(fn(neck, (-.12, 1.32, 0), (.12, 1.6, .3)), SKIN, t=-.010, soft=.004, only=[CL1])
    z.sym(chain([(.085, 1.36, .118), (.125, 1.445, .075), (.12, 1.485, -.01), (.10, 1.44, -.085)], [.018, .020, .020, .018]), CL1, SKIRT, .008)
    m.add(torus((0, 1.185, .006), .160, .010, None, 1.10, .83, 2.8), CL2, SKIRT, .004); m.add(torus((0, .505, -.004), .232, .009, None, 1.17, .86, 1.4), CL2, SKIRT, .004)
    for i in range(23):
        an = np.radians(-150 + i * 300 / 22); m.add(ell((np.sin(an) * .078, 1.478 - (np.cos(an) + 1) * .030, -.012 + np.cos(an) * .088 + .012), .0118), TEETH, TORSO, .001)
    g = z.hs    # gafas enormes, un cristal roto
    for sg in (1, -1): m.add(torus(P(sg * .036, -.002, .099), .0285 * g, .0048 * g, rot(x=90, y=0) @ rot(z=-sg * 14), 1.10, .95), RUB2, HEAD, .001)
    m.add(ell(P(.036, -.002, .097), V(.030, .027, .0035) * g, rot(y=14)), GLASS, HEAD, 0); m.add(cap(P(-.01, .004, .103), P(.01, .004, .103), .004 * g), RUB2, HEAD, .002); z.sym(cap(P(.066, .004, .088), P(.086, .004, -.005), .0042 * g), RUB2, HEAD, .001)
    z.wound((-.10, .80, .165), (.05, .07, .04)); d = J['adir']; z.wound(J['farm'] + d * .10 + V(.02, .012, .03), (.028, .035, .03), [])
    z.flipflops(RUB2)
    a = Model(); C = P(0, .068, -.018); R = rot(x=-21, z=-7); q = lambda p: (p - C) @ R
    a.add(loft(C, C + R @ V(0, .105, 0), [0, .6, 1], [.108, .100, .082], [.124, .114, .094], rr=.03), STRAW, ACCA, .006)
    def brim(p):
        v = q(p); r = np.sqrt(v[:, 0] ** 2 + v[:, 2] ** 2); an = np.arctan2(v[:, 0], v[:, 2]); return np.maximum(np.abs(v[:, 1] - .004 + np.maximum(r - .12, 0) ** 1.4 * (.36 - .24 * np.cos(an)) + np.sin(an * 3 + .6) * .085 * np.maximum(r - .12, 0)) - .0085, r - .325 - np.sin(an * 2) * .008) * .8
    a.add(fn(brim, C - .36, C + .36), STRAW, ACCA, .01); a.add(torus(C + R @ V(0, .022, 0), .1115, .008, R, .98, 1.12, 2.6), CL2, ACCA, .002)
    for i in range(6): an = i * np.pi / 3; a.add(ell(C + R @ V(.106 + .012 * np.cos(an) * .3, .034 + .026 * np.sin(an), .045 + .026 * np.cos(an)), (.011, .017, .017), R), CL2, ACCA, .002)
    a.add(ell(C + R @ V(.118, .034, .045), (.011,) * 3), RUBBER, ACCA, .001); z.accA = (a, 'head')
    a = Model(); W = J['hand']; c = W + d * .085 + V(.012, -.21, 0)
    a.add(loft(c + V(0, -.115, 0), c + V(0, .105, 0), [0, .1, 1], [.030, .055, .040], [.105, .125, .150], rr=.02), STRAW, ACCB, .004); a.add(loft(c + V(0, .07, 0), c + V(0, .108, 0), [0, 1], [.049, .046], [.147, .154], rr=.006), CL2, ACCB, .001)
    for xx in (-.028, .028): a.add(chain([c + V(xx, .09, -.085), c + V(xx * .7, .19, -.055), c + V(xx * .4, .222, 0), c + V(xx * .7, .19, .055), c + V(xx, .09, .085)], .0075), LEATHER, ACCB, .002)
    a.add(chain([c + V(.0, .08, .04), c + V(.01, .155, .055), c + V(.015, .205, .07)], [.026, .024, .02]), RUBBER, ACCB, .002); a.add(ell(c + V(0, .12, -.05), (.03, .045, .03)), FOAM, ACCB, .003); z.accB = (a, 'handL')
    return z


def surfista():
    # neopreno: arrugas finas, no pliegues de tela; hombros con malla de sobra
    z = Z('surfista', w=1.0, limb=1.0, leg=1.0, muscle=.75, sw=.20, scale=1.05, hs=1.11, skin='#84998a', neck=1.1, disp={CL1: cloth(.0026)}, keep=lambda p, M, G: (M == CL1) & (p[:, 1] > 1.27) & (np.abs(p[:, 0]) > .09)); m, J = z.m, z.J; z.body(); z.head(open=.034, nose=0, jawW=1.05, eyeR=1.15)
    P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs
    S, d = J['uarm'], J['adir']; z.hair([ell(P(0, .042, -.024), V(.086, .092, .100) * z.hs)], .01)
    for i in range(24):   # rastas mojadas
        r = _R(i + 50); an = np.radians(48 + i * 264 / 23); sx, cx = np.sin(an), np.cos(an); L = .20 + .13 * r[0]; h0 = P(sx * .070, .085, -.02 + cx * .078)
        z.m.add(chain([h0, P(sx * .097, .02, -.018 + cx * .108), P(sx * (.103 + .02 * r[1]), -.06, -.022 + cx * .112), P(sx * (.112 + .02 * r[2]), -.02 - L * .8, -.028 + cx * .115)], np.array([.012, .0125, .0115, .007]) * z.hs * 1.1), HAIR, HEAD, .004)
    arm = lambda p: np.where((np.abs(p[:, 0]) > .27) & (p[:, 1] > .74), (np.abs(p[:, 0]) - S[0]) * d[0] + (p[:, 1] - S[1]) * d[1], 0)
    suit = lambda p: np.maximum(np.maximum(p[:, 1] - 1.515 - noise(p, 25) * .008, arm(p) - .43 + ridge(p, 26, 2, 3) * .03), .36 - p[:, 1] + ridge(p, 24, 2, 5) * .05)
    m.wear(fn(suit, (-.7, .18, -.3), (.7, 1.53, .3)), CL1, t=.0075, soft=.002, only=[SKIN])
    m.add(cap((0, 1.02, -.135), (0, 1.47, -.112), .0055), METAL, TORSO, .003); m.add(chain([(0, 1.47, -.115), (.012, 1.40, -.135), (.008, 1.30, -.142)], .0045), CL3, TORSO, .001)
    # mordisco de tiburon en el costado
    c = V(.175, 1.13, .02); s = V(1, 1, 1); z.wound(c, (.085, .115, .115), [((.02, 1.20, .055), (.155, 1.195, .03), .010), ((.02, 1.155, .06), (.15, 1.148, .03), .010), ((.02, 1.110, .055), (.14, 1.100, .03), .010), ((.0, 1.06, -.02), (.0, 1.24, -.035), .020)])
    for i in range(11): an = i * 2 * np.pi / 11; z.m.sub(ell(c + V(-.02 - .03 * abs(np.cos(an)), np.cos(an) * .112, np.sin(an) * .108), (.03, .017, .017)), FLESH, .003)
    z.wound((-.115, .66, .075), (.045, .07, .035)); z.wound(V(-1, 1, 1) * (S + d * .20) + V(-.03, .03, .025), (.032, .05, .032))
    z.sym(torus(J['foot'] + V(0, .055, .002), .040, .012, None, 1, 1, 1.8), CL3, LEGL, .001)
    # media tabla atravesada (B)
    a = Model(); c = V(-.035, 1.23, .0); ax = nrm(V(-.30, .80, -.52)); sd = nrm(np.cross(V(0, 0, 1), ax)); a0, a1 = c - ax * .34, c + ax * .82
    base = loft(a0, a1, [0, .06, .2, .42, .7, 1], [.012, .045, .088, .145, .185, .195], [.006, .016, .022, .027, .029, .029], side=sd, rr=.006)
    a.add(base, FOAM, ACCB, 0); up = nrm(np.cross(sd, ax))
    for i in range(7): x = (i - 3) * .062; a.sub(ell(a1 + sd * x + ax * (-.012 + .05 * abs(i - 3.4) * .35), (.036, .036, .05)), WOOD, .002)
    a.add(chain([a0 + ax * .06 + up * .017, c + up * .026, a1 - ax * .06 + up * .027], .004), WOOD, ACCB, .002); z.accB = (a, 'chest'); s_ = z; z.board = (c, ax, sd, up)
    z.wounds += [(V(.02, 1.09, .13), .05), (V(-.06, 1.27, -.12), .05)]
    return z


def heladero():
    z = Z('heladero', w=1.06, belly=.40, limb=1.0, leg=1.0, scale=1.0, hs=1.15, skin='#8c9d80'); m, J = z.m, z.J; z.body(feet=False); z.head(open=.024, fat=.25, nose=1.25, eyeR=.92, jawW=1.0)
    P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs
    z.sym(ell(P(.078, .012, -.030), V(.016, .05, .055) * z.hs, rot(z=-8)), HAIR, HEAD, .01); m.add(ell(P(0, .015, -.082), V(.072, .065, .034) * z.hs), HAIR, HEAD, .02)
    z.sym(chain([P(.003, -.050, .113), P(.024, -.053, .108), P(.045, -.052, .092), P(.062, -.036, .082), P(.060, -.024, .082)], np.array([.007, .0085, .0065, .0042, .002]) * z.hs), HAIR, HEAD, .003)
    shirt(z, off=.017, sl=1.36, sleeveW=1.05, y0=.86, flare=1.10); z.sym(chain([(.010, 1.385, .125), (.055, 1.455, .085), (.072, 1.505, .010), (.045, 1.525, -.055), (0, 1.53, -.075)], [.012, .015, .014, .014, .014]), CL1, TORSO, .004)
    z.sym(ell((.032, 1.432, .112), (.034, .020, .012), rot(z=10)), CL3, TORSO, .003); m.add(ell((0, 1.432, .118), (.011, .013, .012)), CL3, TORSO, .002)
    for y in (1.335, 1.255, 1.175): m.add(ell((0, y, .152 + (1.335 - y) * .22), (.010, .010, .006)), METAL, TORSO, .001)
    shorts(z, mat=CL2, y1=.13, flare=1.0, off=.016, top=1.0)
    K, A = J['shin'], J['foot']; z.sym(loft(K + V(0, .09, 0), A + V(0, .015, .005), [0, .3, .8, 1], [.066, .066, .058, .064], [.068, .064, .056, .066], [.066, .072, .062, .066], rr=.006), CL2, LEGL, .02); z.shoes(DARK)
    z.wound((.105, 1.27, .125), (.045, .05, .045), [((.155, 1.295, .07), (.05, 1.285, .15), .008), ((.155, 1.260, .07), (.05, 1.250, .155), .008)]); z.wound(V(-1, 1, 1) * (J['uarm'] + J['adir'] * .33) + V(-.02, .02, .035), (.034, .045, .034)); z.wound((-.115, .42, .06), (.035, .055, .03))
    a = Model(); C = P(0, .070, -.004); R = rot(x=-7, z=-9); at = lambda x, y, zz: C + R @ V(x, y, zz)
    hat = lambda p: (lambda q: np.maximum((np.sqrt((q[:, 0] / .094) ** 2 + (np.abs(q[:, 2]) / .138) ** 2.2) - 1) * .07 + np.clip(q[:, 1], 0, .1) * .25, np.maximum(-q[:, 1], q[:, 1] - .072 - (q[:, 2] / .138) ** 2 * .022 + np.exp(-(q[:, 0] / .022) ** 2) * .030)))((p - C) @ R)
    a.add(fn(lambda p: hat(p) * .8, C - .17, C + .17), CL2, ACCA, 0); a.add(fn(lambda p: np.maximum((np.abs(hat(p) + .001) - .005) * .8, ((p - C) @ R)[:, 1] - .036 - (((p - C) @ R)[:, 2] / .138) ** 2 * .02), C - .17, C + .17), CL3, ACCA, .001); z.accA = (a, 'head')
    # bandeja-nevera con cucuruchos (B)
    a = Model(); c = V(0, 1.015, .315); R = rot(x=7); at = lambda x, y, zz: c + R @ V(x, y, zz)
    a.add(box(c, (.185, .058, .105), .012, R), CL1, ACCB, .001); a.ops[-1] = (*a.ops[-1][:4], RUBBER, *a.ops[-1][5:]); a.add(box(at(0, .056, 0), (.192, .010, .112), .006, R), RUB2, ACCB, .001); a.add(box(at(0, -.056, 0), (.190, .008, .110), .006, R), RUB2, ACCB, .001)
    for i, (x, zz, tl) in enumerate(((-.125, .03, 7), (-.045, -.02, -5), (.045, .035, 3), (.125, -.01, -9))):
        b = at(x, .05, zz); u = R @ V(np.sin(np.radians(tl)), 1, .06); a.add(cap(b, b + u * .075, .012, .030), WOOD, ACCB, .001); a.add(ell(b + u * .105, (.038, .034, .038)), CREAM, ACCB, .004); a.add(ell(b + u * .145 + V(.006, 0, 0), (.031, .029, .031)), CREAM, ACCB, .004)
        a.add(cap(b + u * .10 + V(.027, 0, .018), b + u * .055 + V(.027, 0, .024), .0075, .005), CREAM, ACCB, .006)
    z.accB = (a, 'chest'); z.sym(chain([(.165, 1.035, .245), (.150, 1.25, .175), (.115, 1.47, .055), (.07, 1.51, -.06), (0, 1.505, -.11)], [.009, .010, .010, .010, .010]), LEATHER, TORSO, .001)
    return z


TYPES = [turista, flotador, socorrista, pamela, surfista, heladero]

# ================================================================ pintura
GLY = dict(S='0111010000011100000101110', O='0111010001100011000101110', C='0111110000100001000001111', R='1111010001111101001010001', I='0111000100001000010001110', T='1111100100001000010000100', A='0111010001111111000110001',
           H='1000110001111111000110001', E='1111110000111101000011111', L='1000010000100001000011111', D='1111010001100011000111110',
           F='1111110000111101000010000', G='0111110000101111000101111', U='1000110001100011000101110', M='1000111011101011000110001', Z='1111100010001000100011111', K='1000110010111001001010001', X='1000101010001000101010001',
           N='1000111001101011001110001', P='1111010001111101000010000', V='1000110001100010101000100', B='1111010001111101000111110', Y='1000101010001000010000100', **{' ': '0' * 25})
ROTULO = dict(socorrista='SOCORRISTA', heladero='HELADOS')  # zombie_ropa.py los cambia para las demas lenguas


def text(u, v, t, w, h):
    """1 dentro de las letras. u centrado, v hacia arriba, ancho total w y alto h."""
    n = len(t); cw = w / n; x = u / cw + n / 2; i = np.floor(x).astype(int); y = v / h + .5; ok = (i >= 0) & (i < n) & (y > 0) & (y < 1); gx = np.clip(((x - i) * 1.22 - .11) * 5, -1, 5.01); gy = (1 - y) * 5; ok &= (gx >= 0) & (gx < 5)
    A = np.array([[int(c) for c in GLY[ch]] for ch in t]).reshape(n, 5, 5); r = np.zeros(len(u), bool); r[ok] = A[i[ok], np.clip(gy[ok].astype(int), 0, 4), gx[ok].astype(int)] > 0
    return r


def ancho(t, w, n0):
    """Ancho para t en el hueco w, pensado para n0 letras: las palabras cortas no se estiran mas de un 10 %."""
    return min(w, w / n0 * 1.1 * len(t))


def flowers(uv, base, cols, leaf, centre, seed=0, size=.46, petals=5):
    """Estampado: hojas detras, flores delante."""
    c = np.repeat(base[None], len(uv), 0)
    for lay in range(2):
        d, r = cells(uv * 1.25 + lay * 7.3, seed + 5 + lay); a = np.arctan2(d[:, 1], d[:, 0]) + r[:, 0] * 6.28; l = np.hypot(d[:, 0], d[:, 1])
        x, y = l * np.cos(a), l * np.sin(a); w = .17 * np.clip(1 - (x / .5) ** 2, 0, 1) * (1 + .25 * np.sin(x * 60 + np.abs(y) * 40)); m = np.abs(y) < w; c[m] = (leaf[lay] * (.85 + .3 * r[:, 1:2]))[m]; m2 = m & (np.abs(y) < .012); c[m2] = (leaf[lay] * 1.35)[None]
    d, r = cells(uv, seed); a = np.arctan2(d[:, 1], d[:, 0]) + r[:, 0] * 6.28; l = np.hypot(d[:, 0], d[:, 1]) / (size * (.75 + .4 * r[:, 1])); e = .62 + .38 * np.abs(np.cos(a * petals / 2)) ** .6; m = l < e
    C = np.array(cols)[(r[:, 2] * len(cols)).astype(int) % len(cols)]; f = np.clip(l / e, 0, 1)[:, None]; col = C * (.62 + .42 * f) + (1 - f) ** 3 * .1; ed = f[:, 0] > .90; col[ed] = np.clip(C * 1.15 + .14, 0, 1)[ed]; c[m] = col[m]; c[l < .17] = centre
    return c


def paint(z, p, n, M, G, cav, occ):
    """-> (rgb sRGB, rugosidad, clase de tinte 0 piel / .5 nada / 1 ropa). cav > 0 = arista, < 0 = hueco."""
    N = len(p); c = np.zeros((N, 3), F); R = np.full(N, .8, F); K = np.full(N, .5, F); nm = z.name; H = hexc
    n1, n2, n3 = fbm(p, 6, 4, 1), fbm(p, 24, 4, 2), noise(p, 130, 3); C, hs = z.C, z.hs; L = (p - C) / hs
    def put(m, col, r, k=.5): c[m] = col[m] if np.ndim(col) == 2 else col; R[m] = r[m] if np.ndim(r) else r; K[m] = k
    # --- piel podrida
    s = np.repeat(H(z.skin)[None], N, 0); s = mix(s, H('#6d7f5e'), sstep(-.1, .5, n1)[:, None] * .75); s = mix(s, H('#b7ae86'), sstep(.1, .55, fbm(p, 9, 3, 21))[:, None] * .55)
    s = mix(s, H('#5d3d50'), sstep(.10, .42, fbm(p, 7, 4, 31))[:, None] * .72); s = mix(s, H('#3b3a26'), sstep(.16, .46, fbm(p, 11, 4, 37))[:, None] * .6); v = ridge(p + n1[:, None] * .03, 11, 3, 44); s = mix(s, H('#2f3d49'), sstep(.70, .88, v)[:, None] * .72)
    s *= (1 + n2 * .22 + n3 * .10)[:, None]; pox = sstep(.42, .60, noise(p, 48, 60)); s = mix(s, H('#7d3b30'), pox[:, None] * .7); s = mix(s, H('#c9b46a'), sstep(.62, .75, noise(p, 48, 60))[:, None] * .8)
    hd = np.isin(G, (HEAD, JAW)); eye = np.minimum(np.hypot(L[:, 0] - .033, (L[:, 1] - .001) * 1.15), np.hypot(L[:, 0] + .033, (L[:, 1] - .001) * 1.15)); s = mix(s, H('#40283a'), (hd & (L[:, 2] > .03))[:, None] * sstep(.040, .017, eye)[:, None] * .82)
    ext = np.isin(G, (HANDL, HANDR)) | (np.isin(G, (LEGL, LEGR)) & (p[:, 1] < .12)); s = mix(s, H('#4a4048'), ext[:, None] * .38)
    if nm == 'turista':  # quemadura de sol: arriba y delante, con la marca de la ropa
        b = np.clip(n[:, 1] * .7 + n[:, 2] * .45 + .35, 0, 1) * (hd | np.isin(G, (ARML, ARMR, HANDL, HANDR)) | (G == LEGL) | (G == LEGR) | (p[:, 1] > 1.28)) * (.75 + .5 * n1); s = mix(s, H('#c4513f'), np.clip(b, 0, .82)[:, None]); s = mix(s, H('#e0c3a0'), (sstep(.30, .42, fbm(p, 34, 3, 71)) * (b > .3))[:, None] * .75)
        t = np.hypot(p[:, 0] * 1.0, p[:, 1] - 1.045); s = mix(s, H('#a9b394'), ((G == TORSO) & (p[:, 1] < 1.2))[:, None] * .5)
    s *= (1 + np.clip(cav, -.6, .5) * .75)[:, None]; put(M == SKIN, s, np.clip(.62 + n2 * .16 - pox * .25 + (n1 > .2) * .05, .3, .9), 0)
    fl = mix(H('#6e1216'), H('#b23a30'), sstep(-.3, .5, n2)[:, None]); fl = mix(fl, H('#d9a274'), (sstep(.25, .5, fbm(p, 50, 3, 81)) * .6)[:, None]); fl = mix(fl, H('#2a0508'), sstep(.0, -.5, cav + n2 * .3)[:, None] * .8); put(M == FLESH, fl, np.clip(.26 + n2 * .2, .14, .6))
    put(M == BONE, H('#d8c9a0') * (1 + n2 * .25 + cav * .4)[:, None] - np.array([.0, .25, .28]) * sstep(-.05, .45, fbm(p, 30, 3, 15))[:, None], .48); put(M == MOUTH, H('#2a070a') * (1 + n2 * .4)[:, None], .3)
    ty = np.abs(L[:, 1] + .075); put(M == TEETH, H('#d6c48a') * (1 + n2 * .3)[:, None] * mix(1, .55, sstep(.1, .5, n1))[:, None], .34)
    # ojos: iris encendido; la emision sale de un atributo de vertice
    er = V(0, 0, 0); ex = np.where(L[:, 0] > 0, .033, -.033); q = np.stack([L[:, 0] - ex, L[:, 1] - .003, L[:, 2] - .0745], 1); q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6); a = np.arccos(np.clip(q @ nrm(V(0, -.05, 1)), -1, 1))
    ec = np.repeat(H('#e6dba0')[None], N, 0); ec = mix(ec, H('#b02818'), (sstep(.55, .8, ridge(q, 5, 3, 3)) * sstep(.4, 1.1, a))[:, None] * .9); ec = mix(ec, H('#ffb21e'), sstep(.72, .62, a)[:, None]); ec = mix(ec, H('#ff5a08'), sstep(.46, .62, a)[:, None] * sstep(.74, .64, a)[:, None]); ec[a < .19] = H('#180602'); put(M == EYE, ec, .12)
    hc = dict(turista='#38261b', flotador='#4a2a16', socorrista='#c79a45', pamela='#b9b2b0', surfista='#b08a4a', heladero='#2c2220').get(nm, z.pelo); hairm = M == HAIR; put(hairm, H(hc) * (1 + noise(p * V(1, .12, 1), 300, 8) * .55 + cav * .9 + n2 * .2)[:, None], .55)
    # --- ropa
    fold = (1 + np.clip(cav, -.7, .5) * .55 + n2 * .06)[:, None]; an = np.arctan2(p[:, 0], p[:, 2]); arm = np.isin(G, (ARML, ARMR)); J = z.J; d, S = J['adir'], J['uarm']
    q = p * V(1, 1, 1); q[:, 0] = np.abs(q[:, 0]); ta = (q - S) @ d; aa = np.arctan2(p[:, 2] - S[2], (q - S) @ J['apalm'])
    U = np.where(arm, aa * .078, an * .19); W_ = np.where(arm, ta + .4, p[:, 1]); top = (~arm) & (np.abs(n[:, 1]) > .72); U = np.where(top, p[:, 0], U); W_ = np.where(top, p[:, 2] + 1.4, W_); uv = np.stack([U, W_], 1).astype(F); red, whi, cream = H('#c4161c'), H('#ece6d6'), H('#efe3c4')
    hem = lambda y, t=.012: np.abs(p[:, 1] - y) < t
    stitch = lambda y: (np.abs(p[:, 1] - y) < .0013) & (np.sin(an * .19 * 1400) > -.3)
    if nm == 'turista':
        f = flowers(uv / .098, H('#0f8f97'), [H('#ff5a3c'), H('#ff9a1f'), H('#f6e6c8'), H('#ff3f7a')], [H('#0a5a58'), H('#2fae5e')], H('#ffd84a'), 3); put(M == CL1, f * fold, .82, 1)
        k = np.repeat(H('#b59a68')[None], N, 0); k[stitch(.545) | stitch(.553)] *= .6; put(M == CL2, k * fold, .88, .5); put(M == CL3, H('#e9e2cf') * fold, .9); put(M == RUBBER, H('#e0218a') * (1 + n2 * .08)[:, None], .42); put(M == RUB2, H('#17b5c4') * (1 + n2 * .08)[:, None], .42)
        so = np.repeat(H('#e4dfd0')[None], N, 0); so[(np.abs(p[:, 1] - .268) < .007) | (np.abs(p[:, 1] - .243) < .007)] = H('#c22a2a'); put(M == SOCK, so * fold, .92); put(M == LEATHER, H('#6b4426') * (1 + n2 * .3)[:, None], .55); put(M == SOLE, H('#3a2a1e') * (1 + n2 * .2)[:, None], .8)
    if nm == 'flotador':
        st = np.sin((p[:, 1] + n1 * .006) * 2 * np.pi / .092) > 0; put(M == CL1, np.where(st[:, None], H('#b8231f'), cream) * fold, .85, .5); put(M == CL2, H('#23356b') * fold, .85, .5)
        y = H('#ffc414') * (1 + n1 * .10)[:, None]; seam = np.abs(p[:, 1] - 1.015) < .0022; y[seam & (np.hypot(p[:, 0], p[:, 2] - .03) > .30)] *= .72; put(M == RUBBER, y, .24 + np.clip(n2, 0, 1) * .3); put(M == RUB2, H('#ff6a12') * (1 + n2 * .08)[:, None], .28); m = (M == RUB2) & (p[:, 1] > 1.45); put(m, H('#1f7fd0') * (1 + n2 * .08)[:, None], .3); put((M == RUBBER) & (p[:, 1] > 1.6), H('#ffd21a'), .3)
    if nm == 'socorrista':
        t = np.repeat(red[None], N, 0); fr = text(p[:, 0] * np.sign(p[:, 2]), p[:, 1] - 1.192 - .10 * (p[:, 2] < 0), ROTULO[nm], ancho(ROTULO[nm], .292, 10), .058); fr |= text(p[:, 0] * np.sign(p[:, 2]), p[:, 1] - 1.215, 'SOS', .16, .085) & (p[:, 2] < 0); wear_ = fbm(p, 60, 2, 5) < .46; t[fr & wear_] = whi; put(M == CL1, t * fold, .85, .5)
        sh = np.repeat(H('#c8181c')[None], N, 0); sd = (np.abs(p[:, 0]) > .165) & (np.abs(p[:, 2] + .004) < .022); sh[sd] = whi; sh[hem(.64, .010)] = whi; put(M == CL2, sh * fold, .7, .5); put(M == CL3, whi * fold, .8)
        b = np.repeat(H('#e02414')[None], N, 0); b[np.abs(np.abs(p[:, 2] - z.J['hand'][2]) - .20) < .03] = H('#f2ead8'); put(M == RUBBER, b * (1 + n2 * .1)[:, None], .3); put(M == RUB2, H('#1c1c20'), .45)
    if nm == 'pamela':
        f = flowers(uv * V(1.25, 1) / .135, H('#5b2a86'), [H('#ff7fb0'), H('#ffd23f'), H('#ff5a4a')], [H('#2f8f6a'), H('#8f5ac8')], H('#fff2c0'), 9, .5, 6); put(M == CL1, f * fold, .8, 1); put(M == CL2, H('#e8327a') * fold, .75, .5); put(M == RUB2, H('#e6f0ee') * 1.0, .3); m = (M == RUB2) & (p[:, 1] < .3); put(m, H('#ff4f9a') * 1.0, .4); put(M == RUBBER, H('#2fb7c9') * fold, .7); put(M == FOAM, H('#e8d9b0') * fold, .9)
    if nm == 'surfista':
        t = np.repeat(H('#1b1e24')[None], N, 0); ax = np.abs(p[:, 0]); pan = (ax > .108 + .05 * np.sin((p[:, 1] - .95) * 7)) & (p[:, 1] < 1.36) & (~arm); t[pan] = H('#0fa3a8'); ch = (p[:, 1] > 1.215 + ax * .5) & (p[:, 1] < 1.262 + ax * .5) & (~arm) & (p[:, 2] > 0); t[ch] = H('#ff7a18'); t[arm & (np.abs(ta - .19) < .022)] = H('#ff7a18'); t[(p[:, 1] < .505) & (p[:, 1] > .455)] = H('#ff7a18')
        ed = np.abs(ax - (.108 + .05 * np.sin((p[:, 1] - .95) * 7))) < .0022; t[ed & (p[:, 1] < 1.36) & (~arm)] = H('#0a0b0d'); put(M == CL1, t * (1 + np.clip(cav, -.7, .5) * .5 + n3 * .05)[:, None], np.clip(.80 + n2 * .12, .68, .92), .5); put(M == CL3, H('#ff7a18') * 1.0, .6)
        bc, bx, bs, bu = z.board; u, w = (p - bc) @ bs, (p - bc) @ bx; b = np.repeat(H('#f1e9d6')[None], N, 0); rr = np.abs(u); b[(rr > .075) & (rr < .100)] = H('#e23a22'); b[(rr > .108) & (rr < .120)] = H('#f2a51e'); sun = np.hypot(u, w - .46) < .075; b[sun] = H('#12a3a0'); b *= (1 + n1 * .06 - sstep(.1, .5, fbm(p, 18, 3, 5)) * .12)[:, None]; put(M == FOAM, b, .28); put(M == WOOD, H('#d8b878') * (1 + n2 * .25)[:, None], .85)
    if nm == 'heladero':
        st = np.sin(np.where(arm, aa * 6, an * 13.0)) > .15; t = np.where(st[:, None], H('#f3a0bf'), H('#f4eede')); put(M == CL1, t * fold, .85, 1); put(M == CL2, H('#ece6d6') * fold, .88); put(M == CL3, H('#d6246a') * fold, .75, .5); put(M == LEATHER, H('#d6246a') * (1 + n2 * .15)[:, None], .55); put(M == SOLE, H('#1a1514') * 1.0, .7)
        b = np.repeat(H('#fbf3e0')[None], N, 0); R7 = rot(x=7); lq = (p - V(0, 1.015, .315)) @ R7; tx = text(lq[:, 0], lq[:, 1] + .004, ROTULO[nm], ancho(ROTULO[nm], .27, 7), .052) & (lq[:, 2] > .09); b[(np.sin(lq[:, 0] * 160) > 0) & (np.abs(lq[:, 1]) > .036)] = H('#f08fb2'); b[tx] = H('#c81f5c'); put(M == RUBBER, b * (1 + n2 * .06)[:, None], .45); put(M == RUB2, H('#43b8b0') * (1 + n2 * .06)[:, None], .4)
        w = (np.abs(np.sin((p[:, 0] + p[:, 1]) * 260)) < .28) | (np.abs(np.sin((p[:, 0] - p[:, 1]) * 260)) < .28); put(M == WOOD, np.where(w[:, None], H('#9c6428'), H('#d99a4a')), .8); ic = np.array([H('#ff8fb4'), H('#8fe0c0'), H('#6b3a22'), H('#fff0c8')])[np.clip(((p[:, 0] + .165) / .083).astype(int), 0, 3)]; put(M == CREAM, ic * (1 + n2 * .12 + cav * .3)[:, None], .32)
    sb = np.sin(np.arctan2(p[:, 0], p[:, 2] - C[2]) * 160) * .5 + .5; put(M == STRAW, mix(H('#b98a45'), H('#e8c987'), (sb * .5 + (np.sin(p[:, 1] * 900) * .5 + .5) * .5)[:, None]) * (1 + n2 * .15)[:, None], .82)
    if nm == 'pamela': put(M == LEATHER, H('#8a5526') * (1 + n2 * .3)[:, None], .55)
    put(M == METAL, H('#b9b6ae') * (1 + n2 * .25)[:, None], .28); m = M == DARK; put(m, mix(H('#221c1a'), H('#5a4a34'), (np.isin(G, (HANDL, HANDR, LEGL, LEGR)) * (.6 if nm != 'heladero' else .0))[:, None]) * (1 + n2 * .4)[:, None], .45)
    put(M == GLASS, H('#0d1418') * (1 + n1 * .5)[:, None], .06)
    if z.pinta: z.pinta(SimpleNamespace(**locals()))  # la ropa de los tipos de otros ficheros (zombie_montserrat.py)
    # --- mugre, arena y sangre
    leg = sstep(.42, .02, p[:, 1]); g = sstep(.05, .5, n1 * .6 + n2 * .5 + leg * .55 - .10) * .55 * np.where(hairm, .25, 1); c = mix(c, H('#8c7450'), (g * z.mugre * (M != EYE))[:, None]); stain = np.clip(sstep(.02, .5, fbm(p, 5, 4, 91)) * .55 + sstep(-.05, -.5, cav + n2 * .3) * .35, 0, .7) * np.isin(M, (CL1, CL2, CL3, SOCK)); c = mix(c, H('#4c3f22'), (stain * z.mugre)[:, None])
    bl = np.zeros(N, F)
    for wc, r in z.wounds: q = p - wc; q = q * V(1, np.where(1, 1, 1), 1); dn = np.sqrt(q[:, 0] ** 2 + q[:, 2] ** 2 + np.where(q[:, 1] < 0, q[:, 1] * .42, q[:, 1]) ** 2); bl = np.maximum(bl, sstep(r * 2.3, r * .75, dn + noise(p * V(1, .35, 1), 38, 7) * .035 + n2 * .02))
    mo = p - (C + V(0, -.085, .085) * hs); dn = np.sqrt((mo[:, 0] * 1.25) ** 2 + np.where(mo[:, 1] < 0, mo[:, 1] * .24, mo[:, 1] * 1.9) ** 2 + (mo[:, 2] * .8) ** 2); bl = np.maximum(bl, sstep(.060, .040, dn + noise(p * V(1, .10, 1), 85, 5) * .042 + n2 * .012) * z.drool * (p[:, 2] > 0))
    hd_ = np.isin(G, (HANDL, HANDR)); bl = np.maximum(bl, hd_ * sstep(-.05, .30, fbm(p, 14, 3, 66) + (ta - .58) * 1.6)); sp = sstep(.60, .70, noise(p, 38, 99)) * sstep(.05, .35, fbm(p, 4, 2, 12)); bl = np.maximum(bl, sp)
    bl = bl * ~np.isin(M, (EYE, MOUTH)); bl[np.isin(M, (TEETH, BONE, GLASS))] *= .45; bc = mix(H('#7c0d10'), H('#33060a'), sstep(-.2, .5, n2 + (1 - bl) * .3)[:, None]); c = mix(c, bc, np.clip(bl * 1.05, 0, .96)[:, None]); R = mix(R, .30 + n2 * .08, bl * .85); K = np.where(bl > .5, .5, K)
    c *= mix(.70, 1, occ)[:, None]
    return np.clip(c, .012, .96), np.clip(R, .05, 1), K
