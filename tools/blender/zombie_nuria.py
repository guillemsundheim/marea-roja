"""Zombis de la vall de Nuria: esquiador, monitor, debutant, taula y trineu. Mismo escultor y misma piel que los demas (zombie_tipos.py);
aqui van sus cuerpos, sus esquis y, en pinta_*, sus ropas: saturadas, que se tienen que ver a 80 m sobre la nieve. Paquete aparte: models/zombies/nuria.
Los esquis, la tabla y el trineo son accesorios rigidos (accA, accB) de los pies o la cadera; los bastones van en las manos (zonas PALL y PALR)."""
import numpy as np
from zombie_sdf import *
from zombie_tipos import *
from zombie_tipos import _R, FOLD, MIR
from zombie_montserrat import D, N_, Q, MX, base, liso

PALL, PALR = 12, 13; MIR[PALL] = PALR
ICE = WOOD                                                                         # aqui nadie lleva madera: es el hielo de narices y barbas
LLISCA = lambda l: dict(half=[.058, .045, l], llisca=True)                           # caja plana, sin contar la punta levantada: caen planos y resbalan
SALIDA = dict(color=(768, 62), normal=(512, 60), mask=(384, 60))


def _ta(p): return (np.abs(p[:, 0]) - .185) * .669 - (p[:, 1] - 1.425) * .743      # metros a lo largo del brazo
def _es_brazo(p): return (np.abs(p[:, 0]) > .235) & (_ta(p) > .02)
def tubos(p, paso=.078):
    """Coordenada de los tubos del plumon: a lo largo del brazo o hacia arriba."""
    return np.where(_es_brazo(p), _ta(p) * .92, p[:, 1]) / paso
def plumon(amp, paso=.078, arruga=.0045): return lambda p: np.abs(np.sin(tubos(p, paso) * np.pi)) ** .55 * amp - amp * .6 + FOLD(p, 1.3, 5) * arruga
def punto(p): return np.sin(p[:, 1] * 420) * np.sin((p[:, 0] + p[:, 2]) * 420) * .0010 + FOLD(p, .8, 7) * .004   # lana
ROPA = {CL1: plumon(.011), CL2: liso(.0075, .9, 11), CL3: punto, SOCK: punto}


# ================================================================ piezas comunes
def frente(z, x, y, k=.003):
    zz = np.linspace(0, .40, 401); return float(zz[np.where(z.m.ev(np.stack([np.full(401, x), np.full(401, y), zz], 1).astype(F))[0] < 0)[0].max()]) + k


def aro(c, R, h, t):
    """Cuello alto: anillo de pared t y media altura h, abierto por dentro (no se come el pescuezo)."""
    c = V(*c); f = lambda p: (lambda q: np.sqrt((np.sqrt(q[:, 0] ** 2 + q[:, 2] ** 2) - R - q[:, 1] * .06) ** 2 + np.maximum(np.abs(q[:, 1]) - h, 0) ** 2) - t)(p - c); return fn(f, c - V(R + .05, h + t + .01, R + .05), c + V(R + .05, h + t + .01, R + .05))
def goma(z, y=.010, r=(.114, .138), R=None, t=.0062, z1=.040):
    """Cinta de la ventisca, por fuera del casco: solo los lados y la nuca."""
    f, a, b = torus(z.C + V(0, y, -.008) * z.hs, r[0] * z.hs, t, R, 1.0, r[1] / r[0], 2.6); return fn(lambda p: np.maximum(f(p), p[:, 2] - z.C[2] - z1 * z.hs), a, b)
def anorac(z, off=.036, y0=.86, puno=.052, cuello=.030, capucha=True, flare=1.04):
    """Chaqueta gorda: tronco, mangas hasta la muneca con puno elastico, cuello alto y capucha caida."""
    m, J = z.m, z.J; shirt(z, off=off, sl=1.78, sleeveW=1.0, y0=y0, flare=flare); S = J['uarm']; e = S + D * .512
    z.sym(torus(e, puno - .012, .0135, base(N_, D, Q), 1.0, 1.05, 1.5), DARK, ARML, .008); m.add(torus((0, y0 + .012, 0), .180 * z.w + z.belly * .03 + off * .6, .014, None, 1.04, .76 + z.belly * .18, 1.7), DARK, TORSO, .010)
    m.add(aro((0, 1.505, -.008), .083, .058, .013), CL1, TORSO, .012); m.add(aro((0, 1.562, -.008), .083, .004, .0085), CL3, TORSO, .004)
    if capucha: m.add(ell((0, 1.470, -.118), (.118, .070, .062), rot(x=24)), CL1, TORSO, .03); m.sub(ell((0, 1.528, -.136), (.078, .042, .034), rot(x=24)), CL3, .012)


def pantalo(z, off=.024, y1=.235, flare=1.22, top=1.0):
    shorts(z, y1=y1, flare=flare, off=off, top=top); z.sym(torus((.1155, y1 + .012, -.004), .074 * flare * .92, .010, None, 1, 1.05, 1.4), DARK, LEGL, .006)


def escarpa(z, mat=RUBBER, clip=METAL):
    """Bota de esqui: casco rigido inclinado hacia delante, cuatro ganchos y suela con labios para la fijacion."""
    A = z.J['foot']; z.sym(loft(A + V(-.002, -.036, -.088), A + V(.010, -.044, .170), [0, .15, .45, .75, .93, 1], [.038, .050, .051, .055, .050, .036], [.046, .058, .060, .046, .036, .024], [.030, .034, .032, .030, .030, .026], rr=.012), mat, LEGL, .012)
    z.sym(loft(A + V(0, -.03, -.016), V(A[0], .355, A[2] + .030), [0, .4, 1], [.054, .058, .068], [.060, .060, .070], [.058, .062, .066], rr=.012), mat, LEGL, .016); z.sym(loft(A + V(-.002, -.074, -.098), A + V(.010, -.074, .186), [0, .1, .45, .8, 1], [.032, .040, .038, .044, .034], .012, rr=.004), SOLE, LEGL, .001)
    for i, (y, w, s) in enumerate(((.062, .112, .044), (.098, .070, .046), (.190, .058, .050), (.275, .070, .056))): z.sym(cap((A[0] - .010, y + .016, A[2] + w), (A[0] + s + .006, y, A[2] + w - .040), .0072), clip, LEGL, .001); z.sym(box((A[0] + s * .72, y + .006, A[2] + w - .012), (.013, .010, .010), .004, rot(y=48)), clip, LEGL, .001)


def esqui(z, s, L0=-.80, L1=.94, w=.047, fix=True):
    """Un esqui con su fijacion, plano bajo la bota. s = 1 izquierdo, -1 derecho. Punta levantada, cintura estrecha."""
    a = Model(); A = z.J['foot']; cx, cz = A[0] * s, .03
    def f(p):
        x, t = np.abs(p[:, 0] - cx), p[:, 2] - cz; k = np.clip((L1 - t) / .15, 0, 1); an = (w - .008 + .013 * (t / .8) ** 2) * np.sqrt(k * (2 - k)); yc = -.0300 + .100 * np.clip((t - L1 + .27) / .27, 0, 1) ** 2 + .018 * np.clip((L0 + .12 - t) / .12, 0, 1) ** 2
        return np.maximum(np.maximum(x - an, np.abs(p[:, 1] - yc) - .0125), np.maximum(L0 - t, t - L1)) * .8
    tag = ACCA if s > 0 else ACCB; a.add(fn(f, (cx - .08, -.06, L0 + cz - .02), (cx + .08, .10, L1 + cz + .02)), FOAM, tag, 0)
    if fix: a.add(box((cx, -.012, .030), (.030, .010, .165), .004), DARK, tag, .001); a.add(box((cx, .008, .182), (.032, .024, .022), .008), RUB2, tag, .003); a.add(box((cx, .016, -.140), (.026, .034, .026), .008), RUB2, tag, .003)
    return a


def pals(z, largo=1.04, mat=METAL):
    """Bastones: parte de cada mano. En reposo salen hacia atras; con el codo doblado quedan como deben."""
    g = z.J['hand'] + D * .095 + N_ * .030; u = nrm(Q * F(.87) + D * F(.5)); b = base(np.cross(u, V(0, 1, 0)), np.cross(u, np.cross(u, V(0, 1, 0))), u)
    z.sym(cap(g + u * .085, g - u * .075, .0185, .0165), DARK, PALL, .001); z.sym(ell(g + u * .092, .0215), DARK, PALL, .004); z.sym(cap(g - u * .07, g - u * largo, .0125, .0100), mat, PALL, .001); z.sym(ell(g - u * (largo - .075), (.048, .048, .009), b), DARK, PALL, .002)
    z.sym(chain([g + u * .080, g + u * .050 + N_ * .050 - D * .02, g - u * .02 + N_ * .055 - D * .05, z.J['hand'] + N_ * .034], .0062), DARK, PALL, .001)


def ulleres(z, dy=0, trenca=0, R=None, lente=GLASS, fora=1.0):
    """Gafas de ventisca pegadas a la cara. trenca: lado (1, -1) al que le falta el cristal: por ahi asoma el ojo."""
    g = z.hs * fora; C = z.C + V(0, dy, 0) * z.hs; R = np.eye(3, dtype=F) if R is None else R; q = lambda p: ((p - C) @ R) / g; el = lambda v, r: (np.sqrt((v[:, 0] / (.086 + r)) ** 2 + ((v[:, 2] + .004) / (.121 + r)) ** 2) - 1) * .1
    reg = lambda v, r: np.maximum(np.maximum(np.abs(v[:, 1] - .007) - (.036 + r) + np.clip(np.abs(v[:, 0]) - .050, 0, 1) * .35, np.abs(v[:, 0]) - .080 - r), np.maximum(.015 - v[:, 2], (.013 - np.abs(v[:, 0])) * .9 - (v[:, 1] + .031) * .8 - r * .4))
    z.m.add(fn(lambda p: (lambda v: np.maximum(np.maximum(el(v, .011), -el(v, -.020)), reg(v, .005)))(q(p)) * g * .8, C - .17, C + .17), RUB2, HEAD, 0)
    z.m.sub(fn(lambda p: (lambda v: np.maximum(np.maximum(el(v, .022), -el(v, .002)), reg(v, -.0045)))(q(p)) * g * .8, C - .17, C + .17), DARK, 0)
    f = lambda p: (lambda v: np.maximum(np.maximum(np.maximum(el(v, .0085), -el(v, .0005)), reg(v, -.003)), (v[:, 0] * trenca - .004 - .010 * np.sin(v[:, 1] * 190) - .006 * np.sin(v[:, 1] * 83 + 1)) if trenca else -1))(q(p)) * g * .8
    if trenca: z.m.sub(fn(lambda p: (lambda v: np.maximum(np.maximum(el(v, .012), -el(v, -.040)), np.maximum(reg(v, -.006), .006 - v[:, 0] * trenca)))(q(p)) * g * .8, C - .17, C + .17), DARK, 0)
    z.m.add(fn(f, C - .17, C + .17), lente, HEAD, 0)
    if trenca:                                                                     # el ojo se habia ido con el cristal: otra vez en su sitio
        r = .0172 * g * 1.24; c = z.C + V(trenca * .033, .003, .0800) * g; z.m.add(ell(c, r), EYE, HEAD, 0)


def casc(z, r=(.108, .112, .134), dy=.040, oreja=True, mat=CREAM, R=None, alto=.010):
    """Casco de esqui: cascara lisa hasta las cejas, orejeras y visera corta."""
    g = z.hs; C = z.C + V(0, dy, -.008) * g; R = rot(x=-5) if R is None else R; r = V(*r); q = lambda p: ((p - C) @ R) / g
    f = lambda p: (lambda v: np.maximum((np.sqrt((v / r * v / r).sum(1)) - 1) * r.min(), alto - v[:, 1] - np.clip(.05 - v[:, 2], 0, .10) * .65))(q(p)) * g * .9
    z.m.add(fn(f, C - .22, C + .22), mat, HEAD, 0); z.m.add(torus(C + R @ (V(0, alto - .018, .004) * g), (r[0] - .001) * g, .0050 * g, R @ rot(x=-14), 1.0, float(r[2] / r[0]) * .98, 1.3), DARK, HEAD, .004)
    if oreja: z.sym(ell(z.C + V(r[0] * .90, -.018, -.004) * g, V(.022, .052, .044) * g, rot(z=6)), DARK, HEAD, .010); z.sym(chain([z.C + V(.088, -.045, .012) * g, z.C + V(.060, -.118, .036) * g, z.C + V(0, -.146, .052) * g], .0058), DARK, HEAD, .002)


def carambols(z, pts, tag=HEAD):
    """Carambanos: [(x, y, z, largo)] en coordenadas de la cara."""
    for x, y, w, l in pts: a = z.C + V(x, y, w) * z.hs; z.m.add(cap(a, a + V(0, -l, .004), .0062, .0020), ICE, tag, .003)


def cabeza(z): return lambda x, y, w: z.C + V(x, y, w) * z.hs


# ================================================================ pintura comun
def glacat(k, cuanto=1.0):
    """Nieve pegada en lo que mira hacia arriba, y escarcha en las puntas."""
    up = sstep(.50, .86, k.n[:, 1] + k.n1 * .55 + k.n2 * .35); hombro = up * sstep(-.25, .30, fbm(k.p, 9, 3, 41) + .10); bajo = sstep(.40, .10, k.p[:, 1]) * sstep(-.05, .28, k.n2 + k.n1 * .4) * .8
    a = np.clip(np.maximum(hombro, bajo) * cuanto, 0, .92) * ~np.isin(k.M, (EYE, GLASS, METAL, MOUTH, FLESH, TEETH)) * (k.G < ACCA); k.c[:] = mix(k.c, k.H('#e9f1f8'), a[:, None])


def pell_gelada(k, mask=None):
    """Piel morada de frio en la nariz, las orejas y los dedos."""
    L = k.L; a = np.exp(-((L[:, 0] / .030) ** 2 + ((L[:, 1] + .030) / .030) ** 2 + ((L[:, 2] - .110) / .040) ** 2)) * .75 + (np.abs(L[:, 0]) > .080) * .6; a = np.where(k.hd, a, .25) * (k.M == SKIN); k.c[:] = mix(k.c, k.H('#6a3f86'), np.clip(a, 0, .8)[:, None])


def comuns(k, bota='#23272e', gancho='#d8dde2', fij='#1b1e22', suela='#15171a', palo='#dfe4e8'):
    H, n1, n2 = k.H, k.n1, k.n2; put, M, G = k.put, k.M, k.G
    put(M == RUBBER, H(bota) * (1 + n2 * .10)[:, None], .30); put((M == METAL) & (G < PALL), H(gancho) * (1 + n2 * .10)[:, None], .26); put((M == METAL) & (G >= PALL), H(palo) * (1 + n2 * .06)[:, None], .30); put(M == SOLE, H(suela) * (1 + n2 * .2)[:, None], .8)
    put(M == DARK, H('#1d2024') * (1 + n2 * .22)[:, None], .62); put(M == ICE, H('#d6ecf7') * (1 + n2 * .10)[:, None], .10); put(M == RUB2, H(fij) * (1 + n2 * .1)[:, None], .4)


def pinta_esqui(k, a, b, c, L0=-.77, L1=.97):
    """Grafica de los esquis: punta y cola de color, franjas al sesgo y suela oscura."""
    H, p, n = k.H, k.p, k.n; m = (k.M == FOAM) & np.isin(k.G, (ACCA, ACCB)); t = np.repeat(H(a)[None], len(p), 0); x = p[:, 0] - np.where(k.G == ACCA, 1, -1) * k.z.J['foot'][0]; u = p[:, 2] + x * 1.4
    t[(u > .45) & (u < .72)] = H(b); t[(u > .50) & (u < .53)] = H(c); t[(u > .60) & (u < .67) & (np.abs(x) < .024)] = H(c); t[u < -.45] = H(b); t[(u < -.42) & (u > -.45)] = H(c); t[(np.abs(x) > .040)] *= .55; t[n[:, 1] < -.4] = H('#17191d')
    k.put(m, t * (1 + k.n2 * .06)[:, None], .22)


def costuras(k, paso=.078):
    """Sombra en las costuras del plumon."""
    return 1 - .42 * (np.abs(np.sin(tubos(k.p, paso) * np.pi)) < .16)


# ================================================================ esquiador
def esquiador():
    """Correia por fuera de pista: casco, media ventisca rota, un baston que ya no va en la mano y el forfait todavia puesto."""
    z = Z('esquiador', w=.98, belly=.05, limb=1.0, leg=1.0, muscle=.2, scale=1.0, hs=1.10, skin='#8fa39a', neck=1.0, pelo='#4a3322', pinta=pinta_esquiador, disp=ROPA, malla=(6200, 300, 300), uvs=(.62, .62), lods=((1420, 110, 110), (300, 34, 34)), mugre=.25)
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.032, nose=1.05, eyeR=1.0, jawW=1.05, ears=False); z.salida = SALIDA; z.abre = True; P = cabeza(z)
    z.sym(chain([P(.074, -.018, .012), P(.064, -.080, .028), P(.036, -.124, .062), P(0, -.138, .076)], np.array([.008, .013, .015, .015]) * z.hs), HAIR, JAW, .010)
    anorac(z); pantalo(z); escarpa(z); pals(z)
    # tapeta, cremallera, forfait
    m.add(chain([(.0, y, frente(z, 0, y, .001)) for y in (.90, 1.02, 1.16, 1.30, 1.42)], .0075), CL2, TORSO, .003); m.add(box((.012, 1.405, frente(z, .0, 1.405) + .004), (.006, .016, .004), .002), METAL, TORSO, .001)
    c = V(-.150, .935, frente(z, -.150, .95) + .004); m.add(box(c, (.030, .042, .005), .004, rot(y=-34, z=9)), SOCK, TORSO, .001)
    ulleres(z, trenca=-1); casc(z); m.add(goma(z), SOCK, HEAD, .001)
    carambols(z, ((-.010, -.046, .110, .040), (.008, -.047, .111, .056), (.016, -.044, .106, .026), (-.030, -.128, .078, .040), (.006, -.150, .080, .052), (.034, -.126, .070, .032)))
    # el baston del otro: entra por la espalda y sale por el pecho, con la roseta puesta
    a, b = V(-.150, 1.300, -.05), nrm(V(.20, -.10, .97)); m.add(cap(a - b * .40, a + b * .56, .0125, .0100), METAL, TORSO, .002); m.add(ell(a + b * .47, (.046, .046, .009), base(np.cross(b, V(0, 1, 0)), np.cross(b, np.cross(b, V(0, 1, 0))), b)), SOLE, TORSO, .002); m.add(cap(a - b * .30, a - b * .46, .017, .019), DARK, TORSO, .002); z.wounds += [(a + b * .20, .050), (a - b * .12, .045)]
    z.wound((.150, .660, .075), (.052, .085, .045), [((.120, .735, .055), (.128, .585, .060), .0150)]); z.wound(J['uarm'] + D * .30 + V(.030, .030, .034), (.038, .046, .036))
    z.accA = (esqui(z, 1), 'footL', LLISCA(.87)); z.accB = (esqui(z, -1), 'footR', LLISCA(.87)); return z


def pinta_esquiador(k):
    put, M, G, p, n, H, fold, z = k.put, k.M, k.G, k.p, k.n, k.H, k.fold, k.z; N = len(p); ax = np.abs(p[:, 0]); y = p[:, 1]; comuns(k)
    t = np.repeat(H('#ff4a12')[None], N, 0); yo = (~k.arm & (y > 1.335 + ax * .20)) | (k.arm & (k.ta < .055)); t[yo] = H('#ffd21c'); t[~k.arm & (np.abs(y - 1.335 - ax * .20) < .011)] = H('#f4f4ee'); t[k.arm & (np.abs(k.ta - .30) < .030)] = H('#f4f4ee'); t[k.arm & (np.abs(k.ta - .30) < .014)] = H('#ffd21c'); put(M == CL1, t * fold * costuras(k)[:, None], .62, 1)
    c = np.repeat(H('#20304a')[None], N, 0); c[(np.abs(p[:, 2] + .004) < .016) & (ax > .13) & (y < .92)] = H('#ff4a12'); put(M == CL2, c * fold, .78, .5); put((M == CL2) & (G == TORSO) & (y > .9), H('#15181d') * 1.0, .5); put(M == CL3, H('#30343a') * fold, .9)
    h = np.repeat(H('#f2f3f0')[None], N, 0); L = k.L; h[np.abs(L[:, 0]) < .020] = H('#ff4a12'); h[np.abs(np.abs(L[:, 0]) - .030) < .004] = H('#1b1e24'); h[(L[:, 2] < -.045) & (L[:, 1] < .06)] = H('#1b1e24'); put(M == CREAM, h * (1 - sstep(.34, .46, noise(p * V(1, 1, .3), 80, 3) + k.n1 * .3) * .35)[:, None], .22, 1)
    v = L[:, 1] * 9 + L[:, 0] * 3; put(M == GLASS, mix(H('#ff6a00'), H('#ffd84a'), np.clip(v + .5, 0, 1)[:, None]), .06); put((M == RUB2) & (G == HEAD), H('#12151a') * 1.0, .45)
    f = np.repeat(H('#f6f7f2')[None], N, 0); f[(y > .955)] = H('#1677d8'); f[(np.abs(np.sin(p[:, 0] * 900)) > .55) & (y < .925)] = H('#22262c'); put(M == SOCK, f, .35); put((M == SOCK) & (G == HEAD), H('#ff4a12') * fold, .8, 1)
    g = np.isin(G, (HANDL,)) & (M == SKIN); put(g, H('#1c2026') * fold, .7, .5); pell_gelada(k); pinta_esqui(k, '#e8ff1a', '#0b1a2e', '#ff2f6a'); glacat(k)


# ================================================================ monitor
def monitor():
    """El monitor: rojo con banda blanca, bronceado de ventisca, silbato, gorro de borla. Sigue dando clase."""
    z = Z('monitor', w=1.04, belly=.0, limb=1.04, leg=1.02, muscle=.55, sw=.196, scale=1.045, hs=1.10, skin='#a0764a', neck=1.1, pelo='#d8c48c', pinta=pinta_monitor, disp={**ROPA, CL1: liso(.0085)}, malla=(6200, 300, 300), uvs=(.62, .62), lods=((1420, 110, 110), (300, 34, 34)), mugre=.15)
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.036, nose=1.15, eyeR=1.08, jawW=1.20, brow=1.1); z.salida = SALIDA; z.abre = True; P = cabeza(z)
    z.sym(chain([P(.003, -.048, .114), P(.028, -.054, .107), P(.052, -.072, .084), P(.056, -.094, .070)], np.array([.010, .0125, .009, .004]) * z.hs), HAIR, HEAD, .004); z.sym(ell(P(.078, .000, -.030), V(.016, .050, .050) * z.hs, rot(z=-8)), HAIR, HEAD, .01); m.add(ell(P(0, .0, -.085), V(.074, .062, .034) * z.hs), HAIR, HEAD, .02)
    anorac(z, off=.026, capucha=False); pantalo(z, off=.020, flare=1.10); escarpa(z); pals(z, 1.10)
    m.add(chain([(0, y, frente(z, 0, y, .001)) for y in (.90, 1.02, 1.16, 1.30, 1.42)], .0070), CL2, TORSO, .003)
    # silbato con su cordon
    f0 = frente(z, 0, 1.270) + .014; z.sym(chain([(.010, 1.285, f0), (.052, 1.375, frente(z, .052, 1.375) + .004), (.082, 1.480, .070), (.088, 1.535, .0)], .0056), RUB2, TORSO, .001); m.add(cap((-.014, 1.268, f0), (.024, 1.262, f0 + .002), .0165), METAL, TORSO, .002); m.add(cap((.020, 1.270, f0 + .002), (.054, 1.272, f0 + .004), .0085), METAL, TORSO, .001)
    # gorro de lana con vuelta y borla, y las gafas de sol subidas
    C = P(0, .050, -.010); R = rot(x=-14, z=4); g = z.hs; w = lambda x, y, zz: C + R @ (V(x, y, zz) * g)
    m.add(loft(w(0, -.022, 0), w(0, .118, -.010), [0, .35, .75, 1], np.array([.092, .094, .070, .030]) * g, np.array([.106, .108, .080, .034]) * g, np.array([.112, .114, .086, .034]) * g, rr=.02), CL3, HEAD, .006); m.add(torus(w(0, -.010, 0), .094 * g, .0165 * g, R, 1.0, 1.16, 1.8), SOCK, HEAD, .004)
    for i in range(16): r = _R(i + 700); an = i * 2.4; e = r[0] * 2 - 1; q = np.sqrt(1 - e * e); m.add(ell(w(0, .150, -.014) + V(np.cos(an) * q, e, np.sin(an) * q) * .024, .017), SOCK, HEAD, .004)
    for sg in (1, -1): m.add(ell(w(sg * .040, .034, .101), V(.036, .024, .010) * g, R @ rot(y=sg * 20, x=-20)), GLASS, HEAD, 0); m.add(torus(w(sg * .040, .034, .100), .031 * g, .0050 * g, R @ rot(y=sg * 20, x=-20) @ rot(x=90), 1.14, .78), RUB2, HEAD, .001)
    m.add(cap(w(-.010, .040, .112), w(.010, .040, .112), .0052 * g), RUB2, HEAD, .002)
    carambols(z, ((-.034, -.066, .100, .042), (-.018, -.060, .108, .030), (.020, -.060, .108, .044), (.036, -.068, .098, .034), (.050, -.090, .080, .028)))
    z.wound((.135, 1.115, .115), (.060, .058, .055), [((.190, 1.140, .04), (.055, 1.128, .150), .0090), ((.190, 1.104, .045), (.055, 1.092, .150), .0090)]); z.wound(J['farm'] * MX + D * MX * .10 + V(-.028, .020, .040), (.034, .050, .034))
    z.accA = (esqui(z, 1), 'footL', LLISCA(.87)); z.accB = (esqui(z, -1), 'footR', LLISCA(.87)); return z


def pinta_monitor(k):
    put, M, G, p, n, H, fold = k.put, k.M, k.G, k.p, k.n, k.H, k.fold; N = len(p); ax = np.abs(p[:, 0]); y = p[:, 1]; L = k.L; comuns(k, bota='#e9ebe8', gancho='#d4161e', palo='#d4161e')
    t = np.repeat(H('#e0101c')[None], N, 0); t[~k.arm & (y > 1.205) & (y < 1.285)] = H('#f6f5f0'); t[k.arm & (k.ta > .135) & (k.ta < .205)] = H('#f6f5f0'); t[~k.arm & ((np.abs(y - 1.198) < .006) | (np.abs(y - 1.292) < .006))] = H('#161a22'); t[~k.arm & (y > 1.44)] = H('#161a22'); put(M == CL1, t * fold, .58, .5)
    # escudo en la manga: estrella de nieve
    q = np.stack([p[:, 2] - .010, k.ta - .070], 1); r = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 1], q[:, 0]); m = (M == CL1) & k.arm & (n[:, 0] * np.sign(p[:, 0]) > .2); put(m & (r < .036), H('#f6f5f0') * 1.0, .5); put(m & (r < .030) & (np.abs(np.sin(a * 3)) * r < .0045), H('#1677d8') * 1.0, .5)
    put(M == CL2, H('#161a22') * fold, .76, .5); lat = (np.abs(p[:, 2] + .004) < .014) & (ax > .13) & (y < .92); put((M == CL2) & lat, H('#e0101c') * fold, .7, .5)
    z_ = np.sin(y * 330 + np.abs(np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11)) * 3.2) > .1; put(M == CL3, np.where(z_[:, None], H('#e0101c'), H('#f6f5f0')) * fold, .94, .5); put(M == SOCK, H('#f6f5f0') * fold, .95); put((M == CL3) & (G == TORSO), H('#30343a') * fold, .9)
    put(M == RUB2, H('#f0c21c') * 1.0, .4); put((M == RUB2) & (G == HEAD), H('#14161a') * 1.0, .25); put(M == GLASS, mix(H('#1a2a7a'), H('#ff3f8a'), np.clip(L[:, 0] * 8 + .5, 0, 1)[:, None]), .05); put((M == METAL) & (G == TORSO), H('#ffd21c') * 1.0, .3)
    # moreno de esquiador: cara tostada y las gafas en blanco
    cara = k.hd & (M == SKIN); gaf = np.maximum(np.abs(L[:, 1] - .005) - .032 + np.clip(np.abs(L[:, 0]) - .045, 0, 1) * .35, .02 - L[:, 2]); a = sstep(.004, -.003, gaf + k.n2 * .002) * cara; b = cara * sstep(-.02, .06, L[:, 2] + .02); k.c[:] = mix(k.c, H('#a4481f'), (b * .72)[:, None]); k.c[:] = mix(k.c, H('#ead9c2'), (a * .90)[:, None])
    la = (np.abs(L[:, 1] + .074) < .030) & (np.abs(L[:, 0]) < .045) & (L[:, 2] > .07) & cara; k.c[:] = mix(k.c, H('#f2efe8'), (la * .7 * sstep(-.3, .3, k.n2))[:, None])
    put(np.isin(G, (HANDL, HANDR)) & (M == SKIN), H('#15181d') * fold, .7, .5); pinta_esqui(k, '#e0101c', '#f6f5f0', '#161a22'); glacat(k, .8)


# ================================================================ debutant
def debutant():
    """Primer dia: mono hinchado, casco de alquiler dos tallas grande, dorsal con un caracol y un guante colgando."""
    z = Z('debutant', w=1.10, belly=.55, limb=1.02, leg=1.04, scale=.94, hs=1.16, skin='#a3a88a', neck=.95, pelo='#6b4a2a', pinta=pinta_debutant, disp={**ROPA, CL1: plumon(.016, .098, .004), CL2: plumon(.014, .098, .004)}, malla=(6000, 280, 280), uvs=(.62, .62), lods=((1420, 110, 110), (300, 34, 34)), mugre=.2)
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.044, fat=.8, nose=1.2, eyeR=1.26, brow=.9, ears=False); z.salida = SALIDA; z.abre = True; P = cabeza(z)
    anorac(z, off=.050, y0=.88, puno=.060, capucha=False, flare=1.06); pantalo(z, off=.030, flare=1.08, top=1.0); escarpa(z); pals(z, .96)
    # dorsal: peto por delante y por detras, con sus cintas
    m.wear(fn(lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - .150, np.maximum(1.035 - p[:, 1], p[:, 1] - 1.375)), .03 - np.abs(p[:, 2])), (-.16, 1.02, -.36), (.16, 1.39, .40)), SOCK, t=.007, soft=.002, only=[CL1]); z.sym(chain([(.120, 1.365, frente(z, .12, 1.365) - .004), (.140, 1.470, .060), (.140, 1.485, -.040), (.120, 1.370, -.150)], .011), SOCK, TORSO, .003)
    casc(z, r=(.124, .130, .150), dy=.050, R=rot(x=9, z=-9)); m.add(goma(z, .066, (.127, .155), rot(x=-10, z=-9)), RUB2, HEAD, .001)
    # ventisca subida al casco, del reves
    ulleres(z, dy=.080, R=rot(x=-27, z=-9), fora=1.17); z.sym(chain([P(.030, -.060, .104), P(.044, -.062, .096)], .004), FLESH, HEAD, .002)
    carambols(z, ((-.009, -.050, .114, .050), (.010, -.050, .114, .034), (-.024, -.150, .070, .030), (.018, -.154, .072, .044)))
    # el guante que cuelga de su cordon
    e = J['uarm'] + D * .50; h = e + V(.02, -.235, .02); m.add(chain([e + N_ * -.050, e + V(.045, -.07, .01), h + V(0, .07, 0)], .0060), RUB2, ARML, .002); m.add(ell(h, (.040, .062, .024)), CL3, ARML, .004); m.add(ell(h + V(.0, .062, .0), (.034, .018, .026)), DARK, ARML, .004); m.add(cap(h + V(.030, .01, .004), h + V(.052, -.024, .008), .0155), CL3, ARML, .006)
    z.wound((.125, .480, .095), (.042, .062, .040)); z.wounds.append((V(-.05, .99, .20), .05)); z.sym(ell(P(.052, -.022, .078), (.022, .018, .014)), SKIN, HEAD, .008)
    z.accA = (esqui(z, 1, -.62, .74, .050), 'footL', LLISCA(.64)); z.accB = (esqui(z, -1, -.62, .74, .050), 'footR', LLISCA(.64)); return z


def pinta_debutant(k):
    put, M, G, p, n, H, fold = k.put, k.M, k.G, k.p, k.n, k.H, k.fold; N = len(p); ax = np.abs(p[:, 0]); y = p[:, 1]; L = k.L; comuns(k, bota='#3a5fd0', gancho='#f0f0ea', palo='#f0c21c')
    t = np.repeat(H('#ff2f8e')[None], N, 0); t[k.arm & (k.ta > .24)] = H('#18c8c0'); t[~k.arm & (ax > .185)] = H('#18c8c0'); put(M == CL1, t * fold * costuras(k, .098)[:, None], .56, 1); u = np.repeat(H('#ff2f8e')[None], N, 0); u[(y < .52)] = H('#18c8c0'); put(M == CL2, u * fold * (1 - .4 * (np.abs(np.sin(y / .098 * np.pi)) < .16))[:, None], .56, 1)
    # dorsal amarillo con el caracol
    b = np.repeat(H('#ffe21a')[None], N, 0); s = np.sign(p[:, 2]); x, v = p[:, 0] * s, y - 1.205; bo = (np.abs(p[:, 0]) > .138) | (y > 1.362) | (y < 1.050); b[bo] = H('#17191d')
    cx, cy = x + .018, v - .018; r, a = np.hypot(cx, cy), np.arctan2(cy, cx); cr = r < .070; esp = np.sin((r / .0215 - a / 6.2832) * 6.2832) > .10; b[cr] = H('#17191d'); b[cr & esp & (r < .064)] = H('#ffe21a'); cos = (v < -.030) & (v > -.074 + np.abs(x) * .10) & (x > -.105) & (x < .105) & ~cr; b[cos] = H('#17191d'); cap_ = (np.hypot(x - .088, v + .036) < .026); b[cap_] = H('#17191d')
    for o in (.080, .102): b[(np.abs(x - o - (v + .02) * .22) < .0055) & (v > -.02) & (v < .035)] = H('#17191d'); b[np.hypot(x - o - .013, v - .036) < .010] = H('#17191d')
    put(M == SOCK, b * fold, .7, .5); put((M == SOCK) & (y > 1.376), H('#ffe21a') * fold, .7, .5); put(M == CL3, H('#18c8c0') * fold, .8, 1); put((M == CL3) & (G == TORSO), H('#30343a') * fold, .9)
    h = np.repeat(H('#2a6fe8')[None], N, 0); d_, r_ = cells(np.stack([np.arctan2(L[:, 0], L[:, 2]) * .11, L[:, 1]], 1) / .050, 3); h[(np.hypot(d_[:, 0], d_[:, 1]) < .30)] = H('#ffe21a'); put(M == CREAM, h, .24, .5); put(M == GLASS, mix(H('#0a7d8a'), H('#b8ff5a'), np.clip(L[:, 0] * 6 + .5, 0, 1)[:, None]), .06); put((M == RUB2) & (G == HEAD), H('#ff2f8e') * 1.0, .45, .5)
    pell_gelada(k); sus = k.hd & (M == SKIN); k.c[:] = mix(k.c, H('#cfd2c0'), (sus * .25)[:, None]); pinta_esqui(k, '#ffe21a', '#2a6fe8', '#ff2f8e'); glacat(k, 1.05)


# ================================================================ taula
def taula():
    """Snowboarder: chaqueta enorme, gorro caido, cascos de musica, palo de selfie. A la tabla le falta un bocado; a el, dos."""
    z = Z('taula', w=1.0, belly=.05, limb=1.02, leg=1.04, sw=.190, scale=1.0, hs=1.11, skin='#93a184', neck=.95, pelo='#5ad02a', pinta=pinta_taula, disp={**ROPA, CL1: liso(.0100, .85, 5), CL2: liso(.0105, .8, 11)}, malla=(6000, 560, 260), uvs=(.70, .60), lods=((1420, 200, 90), (290, 60, 26)), mugre=.25)
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.026, nose=.95, eyeR=1.12, jawW=.95); z.salida = SALIDA; z.abre = True; P = cabeza(z); A = J['foot']
    # flequillo, perilla y melena verde
    for i, (x, l) in enumerate(((-.060, .085), (-.040, .062), (-.020, .040), (.052, .075), (.066, .090))): m.add(chain([P(x, .062, .070), P(x * 1.06, .062 - l * .5, .098 - abs(x) * .35), P(x * 1.12, .062 - l, .092 - abs(x) * .45)], np.array([.010, .009, .003]) * z.hs), HAIR, HEAD, .004)
    for i in range(12): r = _R(i + 800); an = np.radians(75 + i * 210 / 11); sx, cx = np.sin(an), np.cos(an); m.add(chain([P(sx * .080, .030, -.012 + cx * .090), P(sx * .092, -.040, -.014 + cx * .102), P(sx * (.090 + .015 * r[0]), -.105 - .04 * r[1], -.02 + cx * .104)], np.array([.015, .014, .006]) * z.hs), HAIR, HEAD, .005)
    m.add(chain([P(0, -.128, .086), P(.002, -.158, .088), P(.004, -.182, .080)], np.array([.012, .010, .004]) * z.hs), HAIR, JAW, .004)
    anorac(z, off=.048, y0=.87, puno=.056, flare=1.08); pantalo(z, off=.026, y1=.185, flare=1.06, top=.93)
    m.add(chain([(0, y, frente(z, 0, y, .001)) for y in (.84, .95, 1.10, 1.26, 1.42)], .0075), DARK, TORSO, .003); z.sym(box((.100, .950, frente(z, .10, .950)), (.050, .050, .009), .008, rot(y=16)), CL1, TORSO, .003); z.sym(chain([(.030, 1.440, .112), (.034, 1.360, frente(z, .034, 1.36) + .003), (.030, 1.290, frente(z, .03, 1.29) + .003)], .0052), SOCK, TORSO, .001)
    # botas blandas
    z.sym(loft(A + V(-.002, -.038, -.082), A + V(.010, -.044, .168), [0, .15, .45, .75, .93, 1], [.040, .052, .054, .060, .054, .040], [.048, .062, .064, .050, .040, .028], [.032, .036, .034, .032, .030, .026], rr=.016), LEATHER, LEGL, .014); z.sym(loft(A + V(0, -.03, -.014), V(A[0], .300, A[2] + .010), [0, .5, 1], [.056, .060, .066], [.062, .062, .068], rr=.014), LEATHER, LEGL, .018)
    z.sym(loft(A + V(-.002, -.074, -.090), A + V(.010, -.074, .176), [0, .1, .45, .8, 1], [.034, .043, .042, .050, .038], .011, rr=.004), SOLE, LEGL, .001)
    # gorro caido y auriculares
    C = P(0, .046, -.012); R = rot(x=-16, z=-5); g = z.hs; w = lambda x, y, zz: C + R @ (V(x, y, zz) * g)
    m.add(loft(w(0, -.024, 0), w(0, .098, -.018), [0, .4, .8, 1], np.array([.092, .098, .086, .050]) * g, np.array([.106, .110, .090, .050]) * g, np.array([.114, .126, .112, .060]) * g, rr=.02), CL3, HEAD, .006); m.add(ell(w(0, .070, -.092), V(.062, .046, .062) * g, R), CL3, HEAD, .03); m.add(torus(w(0, -.014, 0), .0935 * g, .0150 * g, R, 1.0, 1.17, 1.9), CL3, HEAD, .003)
    for sg in (1, -1): m.add(ell(P(sg * .104, -.004, -.004), V(.024, .040, .040) * g), RUB2, HEAD, .002); m.add(ell(P(sg * .122, -.004, -.004), V(.010, .026, .026) * g), METAL, HEAD, .001)
    m.add(chain([P(-.108, .020, -.006), P(-.096, .098, -.016), P(-.052, .150, -.026), P(0, .166, -.030), P(.052, .150, -.026), P(.096, .098, -.016), P(.108, .020, -.006)], .0095 * g), RUB2, HEAD, .001)
    carambols(z, ((.009, -.046, .106, .036), (-.007, -.046, .106, .024), (.004, -.186, .078, .034))); m.add(torus(P(-.018, -.030, .104), .008, .0022, rot(x=70)), METAL, HEAD, 0)
    z.wound((-.150, 1.090, .110), (.070, .070, .062), [((-.200, 1.120, .04), (-.070, 1.108, .150), .0095), ((-.200, 1.080, .045), (-.070, 1.068, .155), .0095), ((-.195, 1.042, .045), (-.070, 1.030, .150), .0090)]); z.wound((.150, .560, .085), (.048, .066, .044))
    # ---- tabla (A): bajo los dos pies cuando estos se abren; en reposo queda corrida hacia la derecha
    a = Model(); cx = A[0] - .255; bo = [(cx + .80, .0, .125), (cx + .690, .060, .050), (cx + .672, -.034, .046)]
    def f(p):
        x, w_ = p[:, 0] - cx, p[:, 2] - .022; t = np.abs(x); k = np.clip((.80 - t) / .22, 0, 1); an = (.126 + .020 * (t / .6) ** 2) * np.sqrt(np.clip(k * (2 - k), 0, 1)); yc = -.0290 + .085 * np.clip((t - .58) / .22, 0, 1) ** 2; return np.maximum(np.maximum(np.abs(w_) - an, np.abs(p[:, 1] - yc) - .0125), t - .80) * .8
    a.add(fn(f, (cx - .82, -.06, -.16), (cx + .82, .10, .20)), FOAM, ACCA, 0)
    for x, w_, r in bo: a.sub(ell((x + .02, .03, w_), (r, .12, r)), DARK, .002)
    for s in (1, -1):
        c = V(cx + s * .255, -.004, .022); a.add(box(c, (.056, .013, .125), .010), DARK, ACCA, .002); a.add(loft(c + V(0, .0, -.098), c + V(0, .150, -.128), [0, 1], [.050, .040], .012, side=X, rr=.006), RUB2, ACCA, .006)
        for zz, h in ((.075, .062), (.012, .108)): a.add(chain([c + V(-.064, .010, zz), c + V(-.054, h * .8, zz + .010), c + V(0, h, zz + .014), c + V(.054, h * .8, zz + .010), c + V(.064, .010, zz)], .0095), RUB2, ACCA, .003)
    z.accA = (a, 'footL', dict(half=[.78, .045, .15], llisca=True))
    # ---- palo de selfie con el telefono (B)
    a = Model(); W = J['hand'] * MX; dd = D * MX; n_ = N_ * MX; h = W + dd * .095 + n_ * .030; u = nrm(Q * F(.90) + dd * F(.30)); a.add(cap(h - u * .10, h + u * .07, .0165), DARK, ACCB, .001); a.add(cap(h + u * .07, h + u * .62, .0095, .0080), METAL, ACCB, .001); q = h + u * .665; B_ = base(np.cross(V(0, 1, 0), u), V(0, 1, 0), np.cross(np.cross(V(0, 1, 0), u), V(0, 1, 0))); a.add(box(q, (.082, .042, .0095), .006, B_), DARK, ACCB, .002); a.add(box(q - B_[:, 2] * .008, (.074, .036, .0035), .002, B_), GLASS, ACCB, 0); a.add(box(q, (.018, .050, .014), .005, B_), RUB2, ACCB, .002)
    z.accB = (a, 'handR'); return z


def pinta_taula(k):
    put, M, G, p, n, H, fold, z = k.put, k.M, k.G, k.p, k.n, k.H, k.fold, k.z; N = len(p); ax = np.abs(p[:, 0]); y = p[:, 1]; L = k.L; comuns(k)
    t = np.repeat(H('#12d64a')[None], N, 0); lado = np.where(p[:, 0] > 0, 1, 0); t[~k.arm & (y > 1.225 + p[:, 0] * .5)] = H('#8a2be2'); t[k.arm & (p[:, 0] < 0)] = H('#8a2be2'); t[k.arm & (p[:, 0] < 0) & (k.ta > .24)] = H('#ff7a00'); t[~k.arm & (np.abs(y - 1.225 - p[:, 0] * .5) < .012)] = H('#101216'); sal = (~k.arm) & (y < 1.02) & (noise(p, 42, 12) > .32); t[sal] = H('#f6f31a'); put(M == CL1, t * fold, .72, 1)
    # pantalon de camuflaje de colores
    c = np.repeat(H('#3b3f49')[None], N, 0); q = fbm(p, 10, 3, 8); c[q > .10] = H('#6b7282'); c[q > .26] = H('#ff7a00'); c[q < -.24] = H('#1c1f26'); put(M == CL2, c * fold, .82, .5); ra = np.sin(y * 300 + L[:, 0] * 0) > 0; put(M == CL3, np.where(((y * 24) % 1 < .5)[:, None], H('#ff7a00'), H('#ffd000')) * fold * np.where(ra, 1, .86)[:, None], .95, .5); put((M == CL3) & (G == TORSO), H('#30343a') * fold, .9)
    put(M == SOCK, H('#f4f4ee') * fold, .8); put(M == LEATHER, H('#e8e2d2') * (1 + k.n2 * .14)[:, None], .55); put((M == LEATHER) & (np.sin(y * 210) > .72) & (p[:, 2] > .0), H('#8a2be2') * 1.0, .6); put((M == RUB2) & (G == HEAD), H('#f4f4ee') * 1.0, .28); put((M == METAL) & (G == HEAD), H('#ff2f6a') * 1.0, .3); put(M == RUB2, H('#8a2be2') * 1.0, .4) if False else None
    f = (M == RUB2) & (G == ACCA); put(f, H('#f6f31a') * (1 + k.n2 * .08)[:, None], .42)
    # tabla: calavera de cristal de hielo sobre fondo a dos colores
    m = (M == FOAM) & (G == ACCA); x, w = p[:, 0] - (z.J['foot'][0] - .255), p[:, 2] - .022; b = np.where((np.sin(x * 9 + w * 14) > 0)[:, None], H('#ff1f7a'), H('#ffb000')); ll = np.sin((np.abs(w) * 5 + np.abs(x) * 2.2) * 9); b[ll > .82] = H('#101216'); b[n[:, 1] < -.4] = H('#12c8ff'); b[(n[:, 1] < -.4) & (np.sin((x + w) * 40) > .3)] = H('#101216'); b[np.abs(n[:, 1]) < .5] = H('#101216'); put(m, b * (1 + k.n2 * .06)[:, None], .20)
    put((M == GLASS) & (G == ACCB), H('#9fe8ff') * 1.0, .12); put((M == RUB2) & (G == ACCB), H('#ff2f6a') * 1.0, .4); put(np.isin(G, (HANDL,)) & (M == SKIN), H('#ff7a00') * fold, .7, .5); pell_gelada(k); glacat(k)


# ================================================================ trineu
def trineu():
    """Cunado de excursion: jersey de renos, bufanda, gorro de borla y un trineo de plastico que le va pequeno."""
    z = Z('trineu', w=1.16, belly=.95, limb=1.06, leg=1.06, scale=.97, hs=1.16, skin='#a5a183', neck=1.15, pelo='#7a4a22', pinta=pinta_trineu, disp={**ROPA, CL1: lambda p: punto(p) + FOLD(p, .9, 3) * .004}, malla=(5900, 420, 260), uvs=(.70, .8), lods=((1420, 150, 90), (290, 50, 26)), mugre=.3)
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.040, fat=1, nose=1.4, eyeR=1.08, brow=1.1, ears=False); z.salida = SALIDA; z.abre = True; P = cabeza(z); A = J['foot']
    # barba cerrada, blanca de escarcha
    z.sym(chain([P(.078, -.010, .010), P(.070, -.075, .026), P(.040, -.126, .062), P(0, -.142, .080)], np.array([.014, .022, .026, .028]) * z.hs), HAIR, JAW, .014); z.sym(chain([P(.003, -.050, .114), P(.026, -.056, .108), P(.050, -.076, .086)], np.array([.011, .013, .008]) * z.hs), HAIR, HEAD, .004)
    shirt(z, off=.026, sl=1.76, sleeveW=1.0, y0=.90, flare=1.02); e = J['uarm'] + D * .505; z.sym(torus(e, .040, .0145, base(N_, D, Q), 1, 1.05, 1.6), CL3, ARML, .008); m.add(torus((0, .915, .040), .205, .018, None, 1.04, 1.0, 1.6), CL3, TORSO, .010)
    m.add(ell((0, .985, .165), (.120, .070, .098)), SKIN, TORSO, .012); m.sub(ell((0, .975, .270), (.010, .012, .014)), SKIN, .006)
    # vaqueros empapados y botas de luna
    shorts(z, y1=.27, flare=1.06, off=.017, top=.985); z.sym(loft(A + V(0, -.040, -.012), V(A[0], .330, A[2]), [0, .3, .8, 1], [.066, .074, .078, .072], [.074, .076, .080, .074], rr=.02), CREAM, LEGL, .02); z.sym(loft(A + V(0, -.032, -.080), A + V(.010, -.036, .160), [0, .2, .6, .9, 1], [.052, .068, .072, .062, .044], [.060, .070, .066, .046, .034], [.040, .044, .042, .038, .034], rr=.02), CREAM, LEGL, .016)
    z.sym(loft(A + V(0, -.074, -.092), A + V(.010, -.074, .176), [0, .1, .5, .85, 1], [.044, .058, .062, .058, .042], .011, rr=.004), SOLE, LEGL, .001); z.sym(torus((A[0], .318, A[2]), .074, .012, None, 1, 1.02, 1.4), SOCK, LEGL, .004)
    for y in (.13, .19, .25): z.sym(cap((A[0] - .034, y - .012, A[2] + .078), (A[0] + .034, y + .012, A[2] + .078), .0070), SOCK, LEGL, .002)
    # bufanda: dos vueltas y una punta al viento
    m.add(torus((0, 1.512, -.006), .090, .030, rot(x=10), 1.0, 1.02, 1.0), CL3, TORSO, .008); m.add(torus((0, 1.548, .000), .084, .026, rot(x=16, z=6), 1.0, 1.04, 1.0), CL3, TORSO, .006); m.add(loft((.070, 1.500, .075), (.098, 1.150, .185), [0, .2, 1], [.026, .036, .046], [.016, .015, .014], side=X, rr=.008), CL3, TORSO, .010)
    m.add(chain([(-.050, 1.525, -.090), (-.090, 1.490, -.200), (-.110, 1.500, -.330), (-.070, 1.455, -.450)], [.024, .030, .033, .031]), CL3, TORSO, .010); z.keep = lambda p, M, G: (p[:, 2] < -.20) & (p[:, 1] > 1.34)   # la punta al viento, sin adelgazar
    for i in range(5): m.add(cap((.062 + i * .017, 1.152, .186 - i * .002), (.060 + i * .018, 1.115, .190), .0062), CL3, TORSO, .002)
    z.wound((-.180, 1.200, .130), (.058, .066, .055), [((-.235, 1.228, .06), (-.110, 1.216, .165), .0095), ((-.235, 1.190, .065), (-.110, 1.178, .172), .0095)]); z.wound((.140, .600, .085), (.044, .060, .040)); z.wounds.append((V(.05, 1.05, .20), .045))
    carambols(z, ((-.012, -.052, .120, .052), (.010, -.052, .121, .038), (-.030, -.146, .092, .044), (-.008, -.166, .100, .060), (.020, -.160, .098, .040), (.044, -.138, .080, .032)), HEAD)
    # ---- trineo (A): cubeta con morro levantado, asas y frenos. Modelado sobre la cadera y girado: el ciclo la echa atras 14 grados
    a = Model(); H0 = J['hips']; R = rot(x=14); g = lambda x, y, w: H0 + R @ V(x, y, w); q = lambda p: (p - H0) @ R
    def f(p, k=0.0):
        v = q(p); w = v[:, 2]; t = np.clip((w - .40) / .34, 0, 1); yb = -.246 + .23 * t ** 2; an = .245 * np.sqrt(np.clip(1 - t ** 3 * .55, 0, 1)) * np.clip(1 - np.clip(-w - .34, 0, 1) * .8, .3, 1); al = .115 + .030 * np.clip(-w - .20, 0, .3) * 3
        ex = np.maximum(np.maximum(np.abs(v[:, 0]) - an - np.clip(v[:, 1] - yb, 0, .2) * .22, np.maximum(yb - v[:, 1], v[:, 1] - yb - al)), np.maximum(-.43 - w, w - .74)); ins = np.maximum(np.maximum(np.abs(v[:, 0]) - an + .020 - np.clip(v[:, 1] - yb, 0, .2) * .22, yb + .020 - v[:, 1]), np.maximum(-.410 - w, w - .72)); return np.maximum(ex, -ins) * .75
    a.add(fn(f, H0 + V(-.36, -.52, -.62), H0 + V(.36, .30, .86)), FOAM, ACCA, 0)
    rim = [g(sx * .272, -.128 + yy, w) for sx, yy, w in ((1, .02, -.42), (1, .0, -.10), (1, .0, .25), (1, .035, .50), (.80, .14, .70), (0, .165, .745), (-.80, .14, .70), (-1, .035, .50), (-1, .0, .25), (-1, .0, -.10), (-1, .02, -.42))]; a.add(chain(rim, .0170), FOAM, ACCA, .004); a.add(cap(g(-.262, -.108, -.420), g(.262, -.108, -.420), .0170), FOAM, ACCA, .006)
    for sg in (1, -1): a.add(cap(g(sg * .292, -.150, .08), g(sg * .315, .060, .010), .0140), RUB2, ACCA, .002); a.add(ell(g(sg * .316, .075, .006), .024), RUB2, ACCA, .004); a.add(box(g(sg * .285, -.205, .100), (.020, .050, .060), .008, R), RUB2, ACCA, .004)
    for sg in (1, -1): a.add(cap(g(sg * .110, -.254, -.36), g(sg * .110, -.254, .42), .0130), FOAM, ACCA, .006)
    a.add(chain([g(.10, -.030, .735), g(.05, -.05, .86), g(-.05, -.06, .87), g(-.10, -.030, .735)], .0085), RUB2, ACCA, .002); z.accA = (a, 'hips', dict(half=[.27, .10, .56], llisca=True))
    # ---- gorro de borla (B)
    a = Model(); C = P(0, .046, -.010); R2 = rot(x=-12, z=7); gg = z.hs; w = lambda x, y, zz: C + R2 @ (V(x, y, zz) * gg)
    a.add(loft(w(0, -.036, 0), w(0, .110, -.006), [0, .35, .75, 1], np.array([.094, .096, .070, .030]) * gg, np.array([.110, .112, .084, .034]) * gg, np.array([.116, .116, .086, .034]) * gg, rr=.02), CL1, ACCB, .006); a.add(torus(w(0, -.022, 0), .0960 * gg, .0180 * gg, R2, 1.0, 1.17, 1.8), CL3, ACCB, .004)
    z.sym(ell(P(.096, -.040, .000), V(.016, .044, .034) * gg), HAIR, HEAD, .01); [a.add(ell(P(sg * .100, -.050, .002), V(.014, .042, .036) * gg), CL1, ACCB, .01) for sg in (1, -1)]
    for i in range(18): r = _R(i + 900); an = i * 2.4; e = r[0] * 2 - 1; s = np.sqrt(1 - e * e); a.add(ell(w(0, .152, -.010) + V(np.cos(an) * s, e, np.sin(an) * s) * .030, .020), SOCK, ACCB, .005)
    z.accB = (a, 'head'); return z


def pinta_trineu(k):
    put, M, G, p, n, H, fold = k.put, k.M, k.G, k.p, k.n, k.H, k.fold; N = len(p); ax = np.abs(p[:, 0]); y = p[:, 1]; comuns(k)
    # jersey: fondo, grecas y una fila de renos pixelados (con las patas arriba)
    u = np.where(k.arm, np.arctan2(p[:, 2], ax - .2) * .07, np.arctan2(p[:, 0], p[:, 2]) * .20); w = np.where(k.arm, k.ta + .9, y); red, whi, gre = H('#d8101c'), H('#f6f2e4'), H('#0f7a3a'); t = np.repeat(red[None], N, 0); cu = lambda q, s: np.floor(q / s).astype(int); s = .0088
    i, j = cu(u, s), cu(w, s); t[(np.abs(((j * s) % .115) - .020) < .012) & ((i + j) % 2 == 0)] = whi; t[np.abs(((j * s) % .115) - .055) < .0065] = gre; zg = np.abs((i % 8) - 4) == (j % 5); t[(np.abs(((j * s) % .230) - .195) < .024) & zg] = whi
    REN = ('0100000010', '1101000011', '0111000110', '0011111100', '0011111100', '0011111110', '0010110010', '0010010010', '0010010010'); R_ = np.array([[int(c) for c in l] for l in REN]); ban = (~k.arm) & (y > 1.175) & (y < 1.175 + 9 * .0125); t[(~k.arm) & (y > 1.160) & (y < 1.302)] = red * .55; ii = np.floor((u + 5) / .0125).astype(int) % 13; jj = np.clip(np.floor((y - 1.175) / .0125).astype(int), 0, 8); ok = ban & (ii < 10); r = np.zeros(N, bool); r[ok] = R_[jj[ok], ii[ok]] > 0; t[r] = whi
    put(M == CL1, t * fold * (1 - .16 * (np.sin(w * 900) > .3))[:, None], .95, 1); ru = np.sin(np.where(G == TORSO, p[:, 0] * 0 + y * 0 + np.where(p[:, 2] < -.10, p[:, 2] * 1.0, y), y) * 74) > 0; put(M == CL3, np.where(ru[:, None], H('#ffd21c'), H('#1259c4')) * fold, .95, .5)
    te = np.repeat(H('#2f5a94')[None], N, 0); mo = sstep(.62, .30, y + k.n1 * .10); te = mix(te, H('#182c4a'), mo[:, None]); put(M == CL2, te * fold, .85); put(M == CREAM, mix(H('#eef0f2'), H('#c9d2da'), sstep(-.2, .4, k.n1)[:, None]) * fold, .5); put((M == CREAM) & (np.abs(y - .085) < .018), H('#d8101c') * 1.0, .5); put(M == SOCK, H('#f6f2e4') * fold, .95)
    # trineo de plastico, fosforito, rayado por abajo
    f = np.repeat(H('#f6f31a')[None], N, 0); f = mix(f, H('#c9b800'), sstep(.20, .5, noise(p * V(1, 1, .12), 120, 3) + k.n1 * .4)[:, None]); put(M == FOAM, f * (1 + k.n2 * .05)[:, None], .26, 1); put(M == RUB2, H('#17191d') * 1.0, .4)
    ba = (M == HAIR) & (sstep(-.05, .3, k.n2 + (1.60 - y) * 2) > .5); put(ba, H('#e4edf3') * 1.0, .5); pell_gelada(k); no = k.hd & (M == SKIN); k.c[:] = mix(k.c, H('#c23a34'), (np.exp(-((k.L[:, 0] / .035) ** 2 + ((k.L[:, 1] + .032) / .028) ** 2 + ((k.L[:, 2] - .110) / .040) ** 2)) * no * .85)[:, None]); put(np.isin(G, (HANDL, HANDR)) & (M == SKIN), H('#0f7a3a') * fold, .9, .5); glacat(k, .9)


NIEVE_T = [esquiador, monitor, debutant, taula, trineu]
