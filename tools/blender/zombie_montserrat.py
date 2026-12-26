"""Zombis de Montserrat: excursionista, boletaire y escalador. Mismo escultor y misma pintura de piel que los de Sitges
(zombie_tipos.py); aqui van sus cuerpos y, en pinta_*, sus ropas. Se construyen y empaquetan aparte (public/models/zombies/montserrat)."""
import numpy as np
from zombie_sdf import *
from zombie_tipos import *
from zombie_tipos import _R, FOLD

D = V(.669, -.743, 0); N_ = V(-.743, -.669, 0); Q = V(0, 0, 1); MX = V(-1, 1, 1)   # mano izquierda en reposo: dedos, palma y pulgar
liso = lambda amp, f=1.0, seed=3: (lambda p: FOLD(p, f, seed) * amp)               # tela sin trama: a 768 px solo seria ruido
SALIDA = dict(color=(768, 73), normal=(512, 76), mask=(384, 72))                  # lado y calidad de cada textura (se hornean al doble; sin copia de movil)
ROPA = {CL1: liso(.0082), CL2: liso(.0088, .9, 11), CL3: liso(.004, 1, 17)}


def base(*ejes): return np.stack([nrm(np.asarray(e, F)) for e in ejes], 1).astype(F)


def bota(z, alto=.20, mat=LEATHER, sole=SOLE, lazo=RUB2):
    """Bota de montana: zapato, cana acolchada, puntera de goma, suela gruesa y cordones."""
    A = z.J['foot']; z.shoes(mat, sole)
    z.sym(loft(A + V(0, -.03, -.016), V(A[0], alto, A[2] - .006), [0, .45, .8, 1], [.046, .046, .052, .050], [.058, .052, .056, .053], [.052, .050, .056, .053], rr=.010), mat, LEGL, .02)
    z.sym(torus(V(A[0], alto - .012, A[2] - .006), .046, .013, None, 1.0, 1.06, 1.1), DARK, LEGL, .006)
    z.sym(ell(A + V(.016, -.052, .150), (.047, .026, .040)), sole, LEGL, .006)
    z.sym(loft(A + V(-.002, -.080, -.084), A + V(.017, -.080, .188), [0, .12, .45, .75, .93, 1], [.028, .046, .047, .060, .051, .032], .013, rr=.004), sole, LEGL, .001)
    for i in range(5):
        y, zz = A[1] - .016 + i * .024, A[2] + (.108 - i * .019 if i < 3 else .062 - (i - 3) * .006); s = 1 if i % 2 else -1
        z.sym(cap(V(A[0] - .026 + .008, y - .006 * s, zz), V(A[0] + .026 + .008, y + .006 * s, zz), .0048), lazo, LEGL, .001)


def baston(z, m, tag, sube, baja, ang=45):
    """Eje de un baston cogido con la mano derecha: (agarre, direccion hacia arriba)."""
    d, n = D * MX, N_ * MX; g = z.J['hand'] * MX + d * .095 + n * .030; a = np.radians(ang); return g, nrm(Q * F(np.cos(a)) - d * F(np.sin(a)) + n * F(.08))


# ================================================================ excursionista
def excursionista():
    """Domingo de montana: mochila con esterilla, baston, gorra de legionario y el pantalon desmontable a medio desmontar."""
    z = Z('excursionista', w=1.0, belly=.22, limb=.98, leg=1.0, scale=1.01, hs=1.13, skin='#97a07a', neck=1.0, pelo='#6b5a48', pinta=pinta_excursionista, disp=ROPA, malla=(5600, 1500, 300), uvs=(.62, .8), lods=((1400, 420, 90), (260, 110, 24)))
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.026, nose=1.2, eyeR=1.05, jawW=.98); P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs; z.salida = SALIDA
    # barba de tres dias que ya son tres semanas
    z.sym(chain([P(.070, -.030, .012), P(.060, -.082, .030), P(.034, -.122, .066), P(0, -.134, .078)], np.array([.010, .015, .016, .015]) * z.hs), HAIR, JAW, .012)
    z.sym(chain([P(.004, -.049, .112), P(.024, -.054, .105), P(.040, -.070, .090)], np.array([.006, .007, .003]) * z.hs), HAIR, HEAD, .003)
    z.sym(ell(P(.079, -.005, -.030), V(.014, .045, .045) * z.hs, rot(z=-8)), HAIR, HEAD, .01)
    # camiseta tecnica y pantalon desmontable: la pernera derecha se la quito el (o se la quitaron)
    shirt(z, off=.015, sl=.74, sleeveW=1.12, y0=.92, flare=1.02); z.sym(torus(V(0, 1.492, -.018), .070, .008, rot(x=14), 1.0, .92, 1.4), CL3, TORSO, .004)
    shorts(z, y1=.505, flare=1.12, off=.016, top=1.0); K, A = J['shin'], J['foot']
    z.sym(torus(V(.113, .505, .006), .083, .0055, None, .98, 1.02, 1.4), DARK, LEGL, .002); z.sym(box((.196, .70, .0), (.014, .060, .05), .010, rot(z=3)), CL2, LEGL, .004); z.sym(box((.202, .745, .0), (.013, .017, .053), .006, rot(z=3)), CL2, LEGL, .002)
    m.add(loft(K + V(0, .0, 0), A + V(0, .050, .0), [0, .3, .75, 1], [.079, .076, .074, .078], [.081, .073, .072, .078], [.081, .084, .078, .080], rr=.006), CL2, LEGL, .006)
    bota(z, .215); z.sym(torus(V(A[0], .225, A[2] - .006), .040, .013, None, 1.0, 1.05, 1.9), SOCK, LEGL, .006)
    # la espinilla del lado corto, roida hasta el hueso
    c = V(-.114, .375, .012); m.sub(ell(c + V(-.004, 0, .040), (.075, .105, .062)), FLESH, .006); m.sub(ell(c + V(-.050, -.01, -.005), (.040, .070, .055)), FLESH, .006); z.wounds.append((c + V(0, .10, .02), .034))
    for a, b, r in ((V(.004, .135, .004), V(-.002, -.13, .002), .0160), (V(-.027, .12, -.012), V(-.024, -.12, -.012), .0085)): m.add(cap(c + a, c + b, r), BONE, LEGR, .002)
    z.wound((.10, 1.10, .118), (.05, .042, .045), [((.155, 1.12, .06), (.045, 1.108, .148), .008), ((.155, 1.088, .06), (.045, 1.075, .148), .008)])
    # correas de la mochila, cinturon y cierre del pecho
    zz = np.linspace(0, .32, 321); front = lambda x, y, k=.004: float(zz[np.where(m.ev(np.stack([np.full(321, x), np.full(321, y), zz], 1).astype(F))[0] < 0)[0].max()]) + k
    z.sym(chain([(.150, 1.10, .06), (.128, 1.18, front(.128, 1.18)), (.112, 1.30, front(.112, 1.30)), (.112, 1.41, front(.112, 1.41)), (.118, 1.492, .030), (.118, 1.485, -.075), (.115, 1.40, -.135)], [.012, .016, .021, .021, .019, .019, .018]), DARK, TORSO, .003)
    m.add(cap((-.112, 1.335, front(.112, 1.335) + .010), (.112, 1.335, front(.112, 1.335) + .010), .0085), RUB2, TORSO, .002); m.add(box((0, 1.335, front(0, 1.335) + .012), (.022, .014, .009), .005), DARK, TORSO, .001)
    m.add(torus((0, 1.015, .002), .176, .011, None, 1.06, .80, 2.0), DARK, TORSO, .003)
    # el otro baston lo lleva puesto: entra por la espalda y sale por la tripa
    a, b = V(-.115, 1.235, .02), nrm(V(.12, -.42, .90)); m.add(cap(a, a + b * .47, .0085, .0075), METAL, TORSO, .002); m.add(ell(a + b * .40, (.030, .030, .009), base(np.cross(b, V(0, 1, 0)), np.cross(b, np.cross(b, V(0, 1, 0))), b)), SOLE, TORSO, .003); m.add(cap(a + b * .47, a + b * .51, .0055, .003), METAL, TORSO, .001); z.wounds.append((a + b * .13, .036))
    # gorra con faldon
    C = P(0, .060, -.006); R = rot(x=-10, z=-4); k = lambda x, y, w: C + R @ V(x, y, w)
    m.add(loft(k(0, -.035, 0), k(0, .078, 0), [0, .55, .85, 1], [.103, .096, .078, .045], [.120, .110, .090, .05], [.118, .108, .088, .05], rr=.02), CL3, HEAD, .004)
    vis = lambda p, R=R: (lambda q: np.maximum(np.abs(q[:, 1] + .022 + (q[:, 0] / .10) ** 2 * .020 + (q[:, 2] - .10) * .16) - .0055, np.maximum(np.sqrt((q[:, 0] / .088) ** 2 + ((q[:, 2] - .085) / .118) ** 2) * .09 - .09, .03 - q[:, 2])))((p - C) @ R) * .85
    m.add(fn(vis, C - .24, C + .24), RUB2, HEAD, .003); m.add(ell(k(0, .082, 0), (.010, .007, .010)), RUB2, HEAD, .002)
    fal = lambda p, R=R: (lambda q: np.maximum(np.maximum(np.abs(np.sqrt((q[:, 0] / .97) ** 2 + (q[:, 2] / 1.13) ** 2) - .104 - np.clip(-q[:, 1], 0, .3) * .20 - np.sin(np.arctan2(q[:, 0], -q[:, 2]) * 7) * .10 * np.clip(-q[:, 1] - .03, 0, .2)) - .0052, np.maximum(q[:, 1] + .02, -.185 - q[:, 1] + np.abs(q[:, 0]) * .25)), q[:, 2] - .012))((p - C) @ R) * .8
    m.add(fn(fal, C - .26, C + .26), CL3, HEAD, .003)
    # ---- mochila (A): saco, tapa, bolsillo, cantimplora, esterilla y un antebrazo ajeno donde iria la otra botella
    a = Model(); R = rot(x=-4); c = V(0, 1.285, -.262); k = lambda x, y, w: c + R @ V(x, y, w)
    a.add(box(c, (.155, .235, .100), .055, R), CL1, ACCA, .01); a.add(box(k(0, .235, -.004), (.150, .052, .108), .040, R), CL1, ACCA, .006); a.add(box(k(0, -.075, -.110), (.112, .115, .040), .030, R), CL1, ACCA, .008); a.add(box(k(0, .045, -.136), (.105, .010, .016), .006, R), DARK, ACCA, .003)
    for sg in (1, -1): a.add(box(k(sg * .066, .10, -.106), (.012, .170, .010), .005, R), RUB2, ACCA, .001); a.add(box(k(sg * .066, .165, -.116), (.017, .014, .008), .004, R), DARK, ACCA, .001)
    for sg in (1, -1): a.add(loft(k(sg * .165, -.215, 0), k(sg * .172, -.045, 0), [0, 1], [.042, .050], [.055, .062], rr=.012), DARK, ACCA, .006)
    a.add(cap(k(.176, -.13, 0), k(.180, .055, 0), .036), RUBBER, ACCA, .002); a.add(cap(k(.180, .085, 0), k(.181, .115, 0), .018), DARK, ACCA, .002)
    e = k(-.172, -.16, 0); u = nrm(V(-.30, 1, -.10)); w = e + u * .26; a.add(loft(e, w, [0, .4, 1], [.034, .040, .025], [.034, .042, .029], rr=.01), SKIN, ACCA, .004)
    a.add(ell(w + u * .055, (.020, .048, .044), base(V(1, .1, 0), u, V(0, .05, 1))), SKIN, ACCA, .015)
    for i, (o, L, f) in enumerate(((.033, .066, .030), (.011, .080, .012), (-.011, .076, .034), (-.032, .060, .046))): b0 = w + u * .088 + V(0, 0, o); a.add(chain([b0, b0 + u * L * .55 + V(-f * .5, 0, o * .15), b0 + u * L * .9 + V(-f * 1.7, 0, o * .2)], [.0118, .0108, .0085]), SKIN, ACCA, .006)
    a.add(chain([w + u * .02 + V(0, 0, .03), w + u * .055 + V(-.012, 0, .062), w + u * .092 + V(-.024, 0, .070)], [.015, .0125, .009]), SKIN, ACCA, .010)
    e = k(0, .345, -.020); a.add(loft(e - X * .275, e + X * .275, [0, 1], .074, .074, side=V(0, 1, 0), rr=.012), FOAM, ACCA, .004)
    for sg in (1, -1): a.add(torus(e + X * sg * .150, .073, .0075, rot(z=90), 1, 1, 1.9), DARK, ACCA, .002)
    e = k(.115, -.225, -.115); a.add(loft(e, e + V(.005, -.085, 0), [0, 1], [.040, .036], rr=.005, rf=[.040, .036]), METAL, ACCA, .001); a.add(torus(e + V(.046, -.045, 0), .020, .0055, rot(x=90)), METAL, ACCA, .002); a.add(cap(e + V(-.02, .03, .02), e + V(0, -.005, 0), .006), DARK, ACCA, .001)
    z.accA = (a, 'chest'); z.mat = (k(0, .345, -.020),)
    # ---- baston (B)
    a = Model(); g, u = baston(z, a, ACCB, .1, .9); a.add(cap(g - u * .06, g + u * .075, .0165, .019), DARK, ACCB, .002); a.add(ell(g + u * .085, (.024, .024, .024)), DARK, ACCB, .008)
    a.add(cap(g - u * .06, g - u * .45, .0095), RUB2, ACCB, .001); a.add(cap(g - u * .45, g - u * .84, .0075), METAL, ACCB, .001); a.add(ell(g - u * .78, (.034, .034, .009), base(np.cross(u, V(0, 0, 1)), np.cross(u, np.cross(u, V(0, 0, 1))), u)), DARK, ACCB, .003); z.accB = (a, 'handR')
    return z


def pinta_excursionista(k):
    put, M, G, p, n, H, fold, n1, n2, z = k.put, k.M, k.G, k.p, k.n, k.H, k.fold, k.n1, k.n2, k.z; N = len(p); acc = G == ACCA
    t = np.repeat(H('#ff7a1a')[None], N, 0); ax = np.abs(p[:, 0]); y = p[:, 1]; hombro = (y > 1.375 + ax * .10) & ~k.arm; t[hombro | (k.arm & (k.ta < .035))] = H('#343a40'); t[np.abs(y - 1.369 - ax * .10) < .005] = H('#d8e23c'); t[k.arm & (np.abs(k.ta - .192) < .006)] = H('#343a40'); sud = sstep(.06, .30, fbm(p, 7, 3, 52) + .22 - np.abs(y - 1.36) * 2.0) * (~k.arm); t = t * (1 - .28 * sud)[:, None]; put((M == CL1) & ~acc, t * fold, .72, 1)
    c = np.repeat(H('#b39a6c')[None], N, 0); c[k.stitch(.520) | k.stitch(.490) | k.stitch(.528)] *= .55; rod = sstep(.05, .0, np.abs(y - .56) - .03) * (p[:, 2] > 0); c = mix(c, H('#6e5836'), (rod * .55 * sstep(-.2, .4, n1 + .2))[:, None]); put(M == CL2, c * fold, .86); put(M == CL3, H('#e9e3d0') * fold, .88)
    # mochila: azul con costuras; la hoja de la camiseta manda el mismo material
    b = np.repeat(H('#1f63c4')[None], N, 0); b[y > 1.468 - (p[:, 2] + .26) * .07] = H('#17427f'); b[(p[:, 2] < -.375) & (y > 1.05)] = H('#2a76dc'); b[np.abs(y - 1.468 + (p[:, 2] + .26) * .07) < .004] = H('#0e2646'); put((M == CL1) & acc, b * fold, .70, 1)
    lz = np.arctan2(p[:, 1] - z.mat[0][1], p[:, 2] - z.mat[0][2]); rr = np.hypot(p[:, 1] - z.mat[0][1], p[:, 2] - z.mat[0][2]); f = np.repeat(H('#b7d334')[None], N, 0); end = np.abs(p[:, 0]) > .262; esp = np.sin((rr / .0145 - lz / 6.2832) * 6.2832) > .25; f[end & esp] = H('#4c5b16'); f *= (1 + n1 * .07 + np.sin(p[:, 0] * 210) * .035 * ~end)[:, None]; put(M == FOAM, f, .85)
    put(M == RUBBER, H('#c9ced2') * (1 + n2 * .10)[:, None], .32); put(M == RUB2, H('#d8e23c') * (1 + n2 * .10)[:, None], .55); put((M == RUB2) & (y < .25), H('#c8281e') * 1.0, .8); put((M == RUB2) & (y > 1.55), H('#ff7a1a') * fold, .8); put(M == METAL, H('#c4c8cc') * (1 + n2 * .16)[:, None], .30)
    put(M == LEATHER, mix(H('#6d4a2c'), H('#8a6a48'), sstep(-.2, .4, n1)[:, None]) * (1 + n2 * .22)[:, None], .72); put(M == SOLE, H('#26221f') * (1 + n2 * .25)[:, None], .82); put(M == SOCK, H('#b9b2a2') * fold, .92); put(M == DARK, H('#24272b') * (1 + n2 * .22)[:, None], .66)
    hu = M == SKIN; put(hu & acc, mix(H('#8d9a86'), H('#5d4a58'), sstep(-.1, .45, n1 + n2 * .3)[:, None]) * (1 + n2 * .2)[:, None], .6, 0); put(hu & acc & (y < 1.27), H('#6e1216') * (1 + n2 * .3)[:, None], .3)


# ================================================================ boletaire
def boletaire():
    """Buscador de setas: cesta con rovellons (y algo mas), baston de rama, gorra plana, botas de agua... y ya le crecen encima."""
    z = Z('boletaire', w=1.08, belly=.55, limb=1.02, leg=1.04, scale=.965, hs=1.17, skin='#8f9a74', neck=1.05, pelo='#a9a49a', pinta=pinta_boletaire, disp={**ROPA, STRAW: lambda p: 0 * p[:, 0]}, malla=(5700, 1500, 380), uvs=(.80, .75), lods=((1400, 420, 110), (270, 110, 30)))
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.020, fat=.45, nose=1.45, eyeR=.95, brow=1.25); P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs; z.salida = dict(SALIDA, color=(768, 60), normal=(512, 60))
    # bigotazo, patillas y cejas canosas
    z.sym(chain([P(.003, -.048, .114), P(.026, -.054, .108), P(.050, -.074, .086), P(.062, -.098, .070)], np.array([.011, .0135, .010, .004]) * z.hs), HAIR, HEAD, .004)
    z.sym(chain([P(.074, .010, .018), P(.071, -.035, .026), P(.060, -.070, .040)], np.array([.012, .015, .008]) * z.hs), HAIR, HEAD, .010); z.sym(chain([P(.014, .037, .094), P(.036, .043, .088), P(.056, .034, .070)], np.array([.006, .0075, .004]) * z.hs), HAIR, HEAD, .004)
    z.sym(ell(P(.079, .010, -.034), V(.016, .045, .050) * z.hs, rot(z=-8)), HAIR, HEAD, .01); m.add(ell(P(0, .010, -.082), V(.074, .060, .034) * z.hs), HAIR, HEAD, .02)
    # camisa de cuadros remangada, tirantes y panuelo
    shirt(z, off=.018, sl=1.02, sleeveW=1.10, y0=.90, flare=1.03); S = J['uarm']; e = S + D * .285; z.sym(torus(e, .054, .013, base(N_, D, Q), 1, 1.05, 1.6), CL1, ARML, .008)
    z.sym(chain([(.012, 1.395, .128), (.052, 1.450, .096), (.078, 1.500, .020), (.052, 1.525, -.050), (0, 1.53, -.075)], [.012, .017, .017, .015, .015]), CL1, TORSO, .005)
    m.add(torus((0, 1.500, -.012), .072, .016, rot(x=18), 1.0, .98, 1.1), CL3, TORSO, .008); m.add(chain([(0, 1.470, .070), (.010, 1.425, .118), (.018, 1.36, .140)], [.018, .026, .008]), CL3, TORSO, .006); m.add(chain([(0, 1.470, .070), (-.022, 1.430, .112), (-.040, 1.385, .128)], [.018, .022, .007]), CL3, TORSO, .006)
    shorts(z, y1=.33, flare=1.12, off=.018, top=1.03); K, A = J['shin'], J['foot']
    zz = np.linspace(0, .36, 361); front = lambda x, y, k=.003: float(zz[np.where(m.ev(np.stack([np.full(361, x), np.full(361, y), zz], 1).astype(F))[0] < 0)[0].max()]) + k
    z.sym(chain([(.088, 1.02, front(.088, 1.02)), (.092, 1.12, front(.092, 1.12)), (.094, 1.26, front(.094, 1.26)), (.096, 1.38, front(.096, 1.38)), (.100, 1.485, .030), (.098, 1.48, -.070), (.070, 1.30, -.125), (.035, 1.05, -.135)], [.0095, .0105, .0105, .0105, .0105, .0105, .0105, .0095]), RUB2, TORSO, .001)
    for y, w in ((1.28, 0), (1.20, 0), (1.12, 0)): m.add(ell((0, y, front(0, y, 0)), (.0085, .0085, .005)), BONE, TORSO, .001)
    # botas de agua
    z.sym(loft(V(.115, .40, .004), A + V(0, .0, -.006), [0, .35, .8, 1], [.077, .071, .055, .054], [.079, .069, .056, .060], [.081, .077, .058, .058], rr=.006), RUBBER, LEGL, .004); z.sym(torus(V(.115, .395, .004), .072, .008, None, 1, 1.03, 1.5), RUBBER, LEGL, .003); z.shoes(RUBBER, SOLE); z.sym(ell(A + V(.014, -.045, .095), (.053, .036, .080)), RUBBER, LEGL, .02)
    z.wound((-.125, 1.17, .150), (.052, .055, .050), [((-.18, 1.20, .09), (-.07, 1.19, .175), .008), ((-.18, 1.165, .09), (-.07, 1.155, .178), .008)]); z.wound((.122, .60, .085), (.040, .060, .035))
    # gorra plana, comida por un lado
    C = P(0, .086, .000); R = rot(x=9, z=6); k = lambda x, y, w: C + R @ V(x, y, w)
    m.add(ell(k(0, .004, .002), (.116, .054, .142), R), FOAM, HEAD, .004); m.add(loft(k(0, -.046, -.006), k(0, .004, -.004), [0, 1], [.099, .108], [.119, .130], rr=.01), FOAM, HEAD, .006); m.add(ell(k(0, -.020, .128), (.074, .0095, .050), R @ rot(x=14)), FOAM, HEAD, .004); m.add(ell(k(0, .058, .0), (.010, .006, .010)), FOAM, HEAD, .002)
    # setas que le han salido a el: hombro, nuca, gorra y oreja
    def seta(M_, tag, c, u, r, h=.8, mat=CREAM):
        u = nrm(np.asarray(u, F)); c = np.asarray(c, F); a = np.cross(u, V(.31, .2, .93)); a = nrm(a); B_ = base(a, u, np.cross(a, u)); t = c + u * r * h; M_.add(cap(c - u * r * .2, t, r * .30, r * .26), BONE, tag, .003)
        f = lambda q: (lambda v: np.maximum(np.sqrt((v[:, 0] / 1.0) ** 2 + (v[:, 2] / 1.0) ** 2 + ((v[:, 1] - .10 * r) / .42) ** 2) - r, -(np.sqrt(v[:, 0] ** 2 + v[:, 2] ** 2 + (v[:, 1] - r * .92) ** 2) - r * .66)))((q - t) @ B_) * .5
        M_.add(fn(f, t - r * 1.2, t + r * 1.2), mat, tag, .002)
    for c, u, r in (((-.135, 1.500, -.010), (-.35, 1, .25), .050), ((-.190, 1.488, .020), (-.8, 1, .45), .034), ((-.105, 1.515, -.065), (.05, 1, -.4), .032), ((-.215, 1.462, -.030), (-1, .75, -.2), .026)): seta(m, TORSO, c, u, r)
    for c, u, r in ((k(-.062, .042, -.020), (-.45, 1, -.1), .036), (k(-.030, .048, -.062), (-.05, 1, -.5), .027), (P(-.092, -.028, -.012), (-1, .35, .1), .021)): seta(m, HEAD, c, u, r)
    for i, (x, y, w, r) in enumerate(((.060, 1.30, -.118, .062), (.095, 1.235, -.112, .050), (.040, 1.205, -.124, .044))): m.add(ell((x, y, w - .016), (r, r * .20, r * .82), rot(x=-8 + i * 6, z=6 - i * 7)), WOOD, TORSO, .003)
    # ---- cesta (A)
    a = Model(); W = J['hand']; an = np.radians(58); ab = nrm(D * F(np.cos(an)) - Q * F(np.sin(an))); up = -ab; l = nrm(np.cross(up, N_)); B_ = base(l, up, np.cross(l, up)); c = W + D * .085 + N_ * .020 + ab * .262; k = lambda x, y, w: c + B_ @ V(x, y, w); z.cesta = (c, B_)
    pared = lambda p, c=c, B_=B_: (lambda v: (lambda r: np.maximum(np.maximum(np.abs(r - (.128 + (v[:, 1] + .075) * .22 - np.clip(-.045 - v[:, 1], 0, .1) * .6)) - .0075, v[:, 1] - .078), -.078 - v[:, 1]))(np.sqrt((v[:, 0] / 1.28) ** 2 + (v[:, 2] / .92) ** 2)))((p - c) @ B_) * .85
    a.add(fn(pared, c - .24, c + .24), STRAW, ACCA, 0); a.add(ell(k(0, -.066, 0), (.150, .016, .108), B_), STRAW, ACCA, .004); a.add(torus(k(0, .078, 0), .161, .0115, B_, 1.28, .92, 1.0), STRAW, ACCA, .003)
    a.add(chain([k(0, .06, -.150), k(0, .165, -.138), k(0, .243, -.070), k(0, .262, 0), k(0, .243, .070), k(0, .165, .138), k(0, .06, .150)], .0115), STRAW, ACCA, .004); a.add(ell(k(0, .020, 0), (.172, .040, .122), B_), DARK, ACCA, 0)
    for x, w, r, tx, tz in ((-.115, .035, .056, -.4, .2), (-.030, -.055, .060, .1, -.4), (.060, .050, .062, .2, .4), (.130, -.030, .050, .5, -.2), (.030, .000, .040, -.1, 0), (-.070, .085, .038, -.2, .6)): seta(a, ACCA, k(x, .036, w), B_ @ V(tx, 1, tz), r, .5)
    e = k(-.045, .085, .012); a.add(ell(e, .023), TEETH, ACCA, 0); z.ojo = (e, nrm(B_ @ V(-.5, .72, .5)))
    for i in range(3): b0 = k(.095 + i * .021, .060, .082 - i * .010); a.add(chain([b0, b0 + B_ @ V(.004, .050, .012), b0 + B_ @ V(.006, .082, .034)], [.0115, .0108, .0085]), SKIN, ACCA, .002)
    z.accA = (a, 'handL')
    # ---- baston de rama (B)
    a = Model(); g, u = baston(z, a, ACCB, .3, .8); s1 = nrm(np.cross(u, V(.2, .1, 1))); pt = lambda t, o: g + u * t + s1 * o
    a.add(chain([pt(.20, .018), pt(.08, .004), pt(-.10, -.006), pt(-.32, .010), pt(-.55, -.006), pt(-.82, .004)], [.0165, .0150, .0150, .0140, .0125, .0110]), WOOD, ACCB, .002); a.add(chain([pt(.17, .014), pt(.25, -.020), pt(.31, -.045)], [.0135, .0110, .0075]), WOOD, ACCB, .006); a.add(chain([pt(.19, .017), pt(.27, .042), pt(.33, .050)], [.0140, .0110, .0070]), WOOD, ACCB, .006)
    a.add(cap(pt(-.30, .010), pt(-.27, .040), .0095, .006), WOOD, ACCB, .004); z.accB = (a, 'handR')
    return z


def pinta_boletaire(k):
    put, M, G, p, n, H, fold, n1, n2, z = k.put, k.M, k.G, k.p, k.n, k.H, k.fold, k.n1, k.n2, k.z; N = len(p); acc = G == ACCA; y = p[:, 1]
    # camisa de lenador
    u, w = k.uv[:, 0], k.uv[:, 1]; P_ = .062; a, b = np.sin(u / P_ * 2 * np.pi) > 0, np.sin(w / P_ * 2 * np.pi) > 0; t = np.repeat(H('#c3201c')[None], N, 0); t[a ^ b] = H('#6d1214'); t[a & b] = H('#191314'); fina = (np.abs(((u / P_) % 1) - .25) < .035) | (np.abs(((w / P_) % 1) - .25) < .035); t[fina & ~(a & b)] = H('#e2c9a4'); put(M == CL1, t * fold, .88, 1)
    pana = 1 + .16 * np.sin(np.arctan2(np.abs(p[:, 0]) - .11, p[:, 2]) * 58) * (np.abs(n[:, 1]) < .8); put(M == CL2, H('#6e5532') * fold * pana[:, None], .92); put(M == CL3, np.where(((np.sin(p[:, 0] * 260) > .55) & (np.sin(y * 260) > .55))[:, None], H('#f0e6d0'), H('#1f4f9e')) * fold, .8)
    esp = np.sin((np.abs(((p[:, 0] * 38) % 1) - .5) * 2 + p[:, 2] * 60) * 6.28) > 0; put(M == FOAM, np.where(esp[:, None], H('#4b4a44'), H('#77736a')) * fold, .94)
    put(M == RUBBER, H('#2f5a34') * (1 + n1 * .12 + n2 * .08)[:, None], .34); put(M == RUB2, H('#8f1f22') * fold, .7); put(M == SOLE, H('#1c211b') * (1 + n2 * .2)[:, None], .8)
    # rovellons: anillos naranja y manchas verdes; yesca en la espalda; madera del baston
    an = np.sin(fbm(p, 16, 2, 5) * 9 + np.hypot(p[:, 0] * 7, p[:, 2] * 7) * 16 + y * 60) * .5 + .5; r = mix(H('#c8551a'), H('#f39a3c'), an[:, None]); r = mix(r, H('#5f7a3c'), (sstep(.18, .42, fbm(p, 26, 3, 9)) * .75)[:, None]); r = r * (1 + np.clip(k.cav, -.6, .5) * .5)[:, None]; put(M == CREAM, r, .52)
    yes = (M == WOOD) & (G == TORSO); put(M == WOOD, mix(H('#5d422a'), H('#9a7a50'), sstep(-.35, .45, noise(p * V(1, .35, 1), 90, 4) + n2 * .4)[:, None]) * (1 + n1 * .15)[:, None], .85); zz = np.sin((p[:, 2] + np.abs(p[:, 0] - .06) * .4) * 330) * .5 + .5; put(yes, mix(H('#4a2c1a'), H('#d8b07a'), zz[:, None]) * (1 + n2 * .15)[:, None], .75)
    # mimbre: varas trenzadas en el sistema de la cesta
    c, B_ = z.cesta; v = (p - c) @ B_; fi = np.arctan2(v[:, 0] / 1.28, v[:, 2] / .92); asa = v[:, 1] > .092; fila = v[:, 1] / .0165; tr = np.sin(fi * 22 + np.pi * np.floor(fila)); s = np.abs((fila % 1) - .5) * 2; s = np.where(asa, np.abs(np.sin((v[:, 1] + v[:, 2] * .8) * 190)), s); q = mix(H('#d9a860'), H('#8a5a28'), (s ** 2 * .75 + (1 - (tr * .5 + .5)) * .30)[:, None]) * (1 + noise(p, 70, 6) * .16)[:, None]; put(M == STRAW, np.clip(q, 0, 1), .78); put((M == DARK) & acc, H('#2c3a1c') * (1 + n2 * .5)[:, None], .9)
    e, d = z.ojo; q = p - e; q = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6); a = np.arccos(np.clip(q @ d, -1, 1)); o = np.repeat(H('#efe6cf')[None], N, 0); o = mix(o, H('#b02818'), (sstep(.45, .8, ridge(q, 5, 3, 3)) * sstep(.6, 1.4, a))[:, None]); o[a < .62] = H('#5a86a8'); o[a < .28] = H('#120a08'); put((M == TEETH) & acc, o, .12)
    put((M == SKIN) & acc, mix(H('#a7a288'), H('#5d4a58'), sstep(-.1, .5, n1 + n2 * .3)[:, None]), .6, 0)


# ================================================================ escalador
def escalador():
    """Escalador con el casco partido por la piedra que se llevo de recuerdo y la cuerda que se rompio."""
    keep = lambda p, M, G: np.isin(M, (METAL,)) & (G != HANDR)
    z = Z('escalador', w=.98, limb=1.06, leg=.98, muscle=.85, sw=.205, scale=1.02, hs=1.09, skin='#8d9b7c', neck=1.12, pelo='#7a3f1c', pinta=pinta_escalador, keep=keep, disp=ROPA, malla=(6200, 640, 1150), uvs=(.85, .62), lods=((1450, 170, 340), (270, 60, 90)))
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.028, nose=1.0, eyeR=1.12, jawW=1.05); P = lambda x, y, zz: z.C + V(x, y, zz) * z.hs; z.salida = dict(color=(768, 50), normal=(512, 50), mask=(384, 52))
    # barba y cola de caballo por debajo del casco
    z.sym(chain([P(.072, .000, .016), P(.064, -.065, .026), P(.040, -.118, .060), P(0, -.136, .076)], np.array([.010, .017, .019, .021]) * z.hs), HAIR, JAW, .012); z.sym(chain([P(.003, -.048, .110), P(.026, -.054, .103), P(.046, -.082, .082)], np.array([.007, .009, .005]) * z.hs), HAIR, HEAD, .004)
    m.add(ell(P(0, .010, -.070), V(.076, .070, .045) * z.hs), HAIR, HEAD, .02); m.add(chain([P(0, -.01, -.105), P(.010, -.06, -.150), P(.022, -.14, -.160), P(.018, -.22, -.140)], np.array([.018, .028, .024, .008]) * z.hs), HAIR, HEAD, .01)
    # camiseta de tirantes, pantalon elastico y pies de gato
    tank = lambda p: np.maximum(np.maximum(p[:, 1] - 1.50, .97 - p[:, 1] + ridge(p, 22, 2, 3) * .02), np.maximum(-(np.sqrt(((np.abs(p[:, 0]) - .222)) ** 2 + ((p[:, 1] - 1.40) * .8) ** 2) - .092), -(np.sqrt((p[:, 0] / 1.1) ** 2 + ((p[:, 1] - 1.49) / 1.25) ** 2) - .084)))
    m.wear(fn(tank, (-.27, .93, -.25), (.27, 1.52, .28)), CL1, t=.008, soft=.002, tags=[TORSO])
    shorts(z, y1=.30, flare=.98, off=.013, top=1.01); K, A = J['shin'], J['foot']; z.sym(loft(K + V(0, .06, 0), A + V(0, .165, .0), [0, .4, 1], [.064, .066, .060], [.066, .062, .058], [.066, .074, .062], rr=.006), CL2, LEGL, .02); z.sym(torus(V(.1165, .262, -.002), .056, .010, None, 1, 1.03, 1.3), CL2, LEGL, .006)
    z.sym(loft(A + V(-.002, -.048, -.070), A + V(.010, -.056, .160), [0, .15, .45, .75, .93, 1], [.027, .037, .038, .047, .036, .020], [.03, .046, .046, .030, .022, .014], [.03, .036, .030, .026, .022, .014], rr=.012), RUBBER, LEGL, .015); z.sym(loft(A + V(0, .020, -.012), A + V(0, -.06, -.02), [0, 1], .041, .045, rr=.01), RUBBER, LEGL, .02)
    z.sym(loft(A + V(-.002, -.074, -.074), A + V(.011, -.074, .166), [0, .12, .45, .75, .93, 1], [.024, .038, .039, .050, .040, .022], .011, rr=.005), SOLE, LEGL, .001)
    for w in (.045, .085): z.sym(torus(A + V(.005, -.042 - w * .10, w), .041, .0085, rot(x=74), 1.02, .92, 1.9), RUB2, LEGL, .002)
    # arnes: cinturon, perneras, anillo ventral y portamaterial con mosquetones y cintas
    m.add(torus((0, 1.000, .002), .176, .0135, None, 1.04, .76, 2.3), RUB2, TORSO, .003); m.add(box((.030, 1.000, .150), (.022, .017, .008), .004), METAL, TORSO, .001)
    z.sym(torus((.106, .800, .004), .096, .0115, rot(z=7), .98, 1.04, 2.2), RUB2, LEGL, .003); m.add(chain([(0, .995, .148), (0, .955, .166), (0, .905, .150)], [.011, .012, .011]), CL3, TORSO, .002); z.sym(chain([(.012, .905, .148), (.050, .862, .130), (.075, .822, .108)], .0095), RUB2, TORSO, .002)
    def mosq(c, R, h=.036):
        q = lambda x, y: c + R @ V(x, y, 0); m.add(chain([q(-.012, h), q(-.019, 0), q(-.015, -h), q(0, -h - .012), q(.017, -h), q(.020, 0), q(.013, h), q(0, h + .011), q(-.012, h)], .0052), METAL, TORSO, .001)
    for sg in (1, -1):
        for i, (w, L, col) in enumerate(((.075, .075, 0), (.020, .115, 1), (-.040, .080, 0), (-.090, .10, 1))):
            x = sg * (.190 - abs(w - .0) * .22); c = V(x + sg * .010, .955 - .030, w); R = rot(y=sg * 78 + i * 9, z=sg * 5); mosq(c, R); b = c + V(sg * .004, -.045 - L, 0); m.add(cap(c + V(0, -.045, 0), b, .0088), CL3 if col else RUBBER, TORSO, .001); mosq(b + V(sg * .002, -.032, 0), rot(y=sg * 60 - i * 13, z=sg * 8))
    # bolsa de magnesio
    m.add(loft((0, .985, -.158), (0, .855, -.172), [0, .8, 1], [.050, .052, .038], [.044, .046, .034], rr=.014), CL3, TORSO, .004); m.add(torus((0, .985, -.158), .043, .013, None, 1.08, .95), FOAM, TORSO, .003)
    # la cuerda rota: sale del anillo y se acaba en una barba de hilos
    cu = [(0, .960, .172), (.006, .925, .186), (-.004, .845, .190), (.016, .760, .182), (.012, .700, .176)]; m.add(chain(cu, .0098), CREAM, TORSO, .002); m.add(ell((0, .945, .176), (.021, .024, .018)), CREAM, TORSO, .006)
    for i in range(6): r = _R(i + 200); an = i * 1.05; m.add(chain([(.012, .703, .176), (.012 + np.sin(an) * .014, .675, .176 + np.cos(an) * .014), (.012 + np.sin(an) * .026, .642 + r[0] * .015, .176 + np.cos(an) * .026)], [.0052, .0046, .0032]), CREAM, TORSO, .001)
    # caida: costillas al aire, tibia fuera y cuello torcido
    z.wound((.108, 1.18, .100), (.056, .070, .048), [((.160, 1.215, .04), (.045, 1.205, .125), .0085), ((.160, 1.180, .045), (.045, 1.168, .128), .0085), ((.158, 1.145, .045), (.05, 1.133, .122), .008)]); z.wound(J['uarm'] + D * .13 + V(.035, .03, .030), (.032, .050, .032))
    c = V(-.118, .400, .070); z.wound(c, (.040, .055, .034)); m.add(cap(c + V(.004, .07, -.055), c + V(-.022, -.012, .052), .0145, .0125), BONE, LEGR, .004); m.add(ell(c + V(-.024, -.018, .060), (.012, .010, .011)), FLESH, LEGR, .003)
    # presa de conglomerado: sigue agarrado a ella
    d, n = D * MX, N_ * MX; h = J['hand'] * MX + d * .105 + n * .052; m.add(ell(h, (.066, .052, .072), base(d, n, Q)), WOOD, HANDR, .004)
    for i in range(13): r = _R(i + 300); an = i * 2.4; v = V(np.cos(an) * np.sqrt(1 - (r[1] * 1.6 - .8) ** 2), r[1] * 1.6 - .8, np.sin(an) * np.sqrt(1 - (r[1] * 1.6 - .8) ** 2)); m.add(ell(h + v * V(.060, .053, .064), .012 + .011 * r[2]), WOOD, HANDR, .004)
    # barboquejo
    z.sym(chain([P(.088, .040, .030), P(.080, -.040, .030), P(.052, -.118, .052), P(0, -.142, .064)], .0052), DARK, HEAD, .001); z.sym(chain([P(.088, .035, -.035), P(.082, -.045, .022)], .0050), DARK, HEAD, .001)
    # ---- casco (A), con la piedra dentro
    a = Model(); C = P(0, .048, -.006); R = rot(x=-7, z=5); g = z.hs; k = lambda x, y, w: C + R @ (V(x, y, w) * g)
    cas = lambda p, R=R: (lambda q: np.maximum((np.sqrt((q[:, 0] / .113) ** 2 + (q[:, 1] / .108) ** 2 + (q[:, 2] / .138) ** 2) - 1) * .108, -.022 - q[:, 1] - np.clip(-q[:, 2], 0, .2) * .22))(((p - C) @ R) / g) * g * .9
    a.add(fn(cas, C - .2, C + .2), CL1, ACCA, 0); a.add(torus(k(0, -.020, .000), .1105 * g, .0052 * g, R, 1.0, 1.21, 1.9), RUB2, ACCA, .003); a.add(ell(k(0, -.014, .134), V(.058, .0065, .026) * g, R @ rot(x=14)), CL1, ACCA, .006)
    for sg in (1, -1):
        for x, w, L in ((.040, .062, .030), (.074, .010, .034), (.040, -.052, .034)): y = .108 * np.sqrt(max(0, 1 - (x / .113) ** 2 - (w / .138) ** 2)); a.sub(ell(k(sg * x, y + .002, w), V(.0085, .012, L * .62) * g, R @ rot(z=-sg * 32)), DARK, .003)
    e = k(-.030, .088, .036); a.sub(ell(e, V(.054, .030, .056) * g, R), FLESH, .004); z.golpe = e
    for v, q in ((V(-.004, .014, .002), V(.046, .044, .043)), (V(-.026, .030, -.014), V(.030, .030, .028)), (V(.020, .028, .012), V(.026, .024, .028))): a.add(ell(e + v, q * g, rot(x=20, z=25)), WOOD, ACCA, .008)
    for i in range(9): r = _R(i + 500); an = i * 2.4; a.add(ell(e + V(-.004 + np.cos(an) * .036, .026 + r[1] * .026, np.sin(an) * .036), .009 + .009 * r[2]), WOOD, ACCA, .003)
    z.accA = (a, 'head')
    # ---- cuerda en bandolera (B)
    a = Model(); u = nrm(V(.60, .80, 0)); R = base(u, np.cross(Q, u), Q); c = V(-.030, 1.215, -.004)
    for v in (-.030, 0, .030): a.add(torus(c + R @ V(0, v, 0), .258, .0195, R, 1.30, .80), CREAM, ACCB, .004) # alma: sin huecos entre vueltas la malla se puede reducir
    for i in range(8): r = _R(i + 400); a.add(torus(c + R @ V(r[0] * .02 - .01, (i - 3.5) * .0125, r[1] * .012 - .006), .264 + .012 * r[2] - (i % 2) * .018, .0140, R @ rot(x=(r[1] - .5) * 7, z=(r[0] - .5) * 8), 1.30, .80), CREAM, ACCB, .003)
    e = c + R @ V(-.335, 0, .03); a.add(torus(c + R @ V(-.300, 0, .085), .050, .016, R @ rot(y=0) @ base(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)), 1.1, .80, 1.8), CREAM, ACCB, .006); z.accB = (a, 'chest'); z.rope = (c, R)
    return z


def pinta_escalador(k):
    put, M, G, p, n, H, fold, n1, n2, z = k.put, k.M, k.G, k.p, k.n, k.H, k.fold, k.n1, k.n2, k.z; N = len(p); y = p[:, 1]; acc = G == ACCA
    t = np.repeat(H('#5a2a8c')[None], N, 0); t[(y > 1.24) & (y < 1.30)] = H('#e6e0d2'); t[(y > 1.262) & (y < 1.278)] = H('#ff4f7a'); put((M == CL1) & ~acc, t * fold, .80, 1)
    tiza = np.clip(sstep(.0, .35, fbm(p, 13, 3, 61) + .30 - np.abs(np.hypot(np.abs(p[:, 0]) - .150, y - .72) - .02) * 5) * (y > .52) * (y < .90), 0, 1); c = np.repeat(H('#5f7384')[None], N, 0); rod = (np.abs(y - .53) < .062) & (p[:, 2] > .03); c[rod] = H('#3b4650'); put(M == CL2, mix(c * fold, H('#e9e7e0'), (tiza * .72)[:, None]), .86)
    put(M == CL3, H('#19b0b8') * fold, .72); put(M == RUB2, H('#c92a22') * (1 + n2 * .10)[:, None], .62); put((M == RUB2) & acc, H('#22262a') * 1.0, .5); put(M == RUBBER, H('#f0c21c') * (1 + n2 * .10)[:, None], .48); put(M == SOLE, H('#171717') * (1 + n2 * .2)[:, None], .78); put(M == METAL, H('#c9ccd0') * (1 + n2 * .10)[:, None], .22); put((M == METAL) & (np.sin(p[:, 2] * 60) > .2), H('#3f86d8') * 1.0, .28); put(M == FOAM, H('#ece9e2') * (1 + n2 * .08)[:, None], .95)
    # casco: amarillo con franja, rozaduras y sangre alrededor de la piedra
    s = np.repeat(H('#ffc61a')[None], N, 0); s[np.abs(p[:, 0]) < .012] = H('#26292d'); s = mix(s, H('#8d8468'), (sstep(.30, .42, noise(p * V(1, 1, .35), 90, 3) + n1 * .4) * .8)[:, None]); q = p - z.golpe; ra = np.arctan2(q[:, 0], q[:, 2]); rr = np.hypot(q[:, 0], q[:, 2]) + np.abs(q[:, 1]) * .3; gr = np.zeros(N, F)
    for a0, L in ((.4, .15), (1.7, .10), (2.9, .17), (4.4, .09), (5.4, .12)): gr = np.maximum(gr, (np.abs((ra - a0 - np.sin(rr * 160 + a0 * 9) * .10 + np.pi) % (2 * np.pi) - np.pi) * rr < .0022 * (1.3 - rr / L)) * (rr < L))
    s = mix(s, H('#1a1512'), gr[:, None]); s = mix(s, H('#5a0a0c'), (sstep(.085, .055, rr + n2 * .03) * .85)[:, None]); put((M == CL1) & acc, s * (1 + np.clip(k.cav, -.5, .3) * .4)[:, None], .30, .5)
    # conglomerado: cantos en pasta rosada
    d_, r_ = cells(np.stack([p[:, 0] + p[:, 1] * .37, p[:, 2] + p[:, 1] * .61], 1) / .017, 4); l = np.hypot(d_[:, 0], d_[:, 1]); st = np.array([H('#8c8478'), H('#c9b7a0'), H('#6f665f'), H('#b08a74')])[(r_[:, 0] * 4).astype(int) % 4]; put(M == WOOD, np.where((l < .40)[:, None], st, H('#b59a86') * .78) * (1 + n2 * .2 + np.clip(k.cav, -.5, .4) * .5)[:, None], .9)
    # cuerda: trenza a dos colores
    cc, R = z.rope; v = (p - cc) @ R; a = np.arctan2(v[:, 0] / 1.3, v[:, 2] / .8); w = np.where(G == ACCB, a * .27, y); q = np.sin(w * 330 + (v[:, 1] - np.hypot(v[:, 0] / 1.3, v[:, 2] / .8)) * 260); c = np.where((q > -.45)[:, None], H('#f0287c'), H('#f7e65a')); put(M == CREAM, c * (1 + np.clip(k.cav, -.7, .4) * .55)[:, None], .72, .5); put((M == CREAM) & (y < .700) & (G != ACCB), H('#f1ede2') * (1 + n2 * .15)[:, None], .9)
    # manos blancas de magnesio
    k.c[:] = mix(k.c, H('#e8e6de'), (np.isin(G, (HANDL, HANDR)) * (M == SKIN) * sstep(-.25, .25, fbm(p, 20, 3, 77)) * .55)[:, None])


MONTANA = [excursionista, boletaire, escalador]
