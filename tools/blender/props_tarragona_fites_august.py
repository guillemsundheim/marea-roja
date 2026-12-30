"""Augusto de Prima Porta en bronce, sobre pedestal de piedra clara: la copia que hay al pie de la torre del Arzobispo, en el Passeig Arqueologic.
La figura (2.05 m) se esculpe con el SDF de los zombis, se reduce con Blender y toma normales, patina y oclusion de la escultura fina. +Z = frente, +X = izquierda de la figura."""
from props_lib import *
from props_sitges_esglesia import quads, corre, fina, acaba
from props_tarragona_fites_peces import rotul, vell
import zombie_sdf as S, bpy
HX = lambda c: A(*hexc(c)); TAU = 2 * np.pi
PEDRA, BRONZE, FONDO, VERDET, FREC = HX('#efe4cd'), HX('#56705c'), HX('#141a16'), HX('#9ab89e'), HX('#a89a68')   # pedestal; bronce, su hueco, cardenillo y cantos gastados
CARN, CUIR, TELA, MANT, CABELL, MANIGA_D, MANIGA_E, CAIGUDA = range(8)
V, F = S.V, S.F
def gira(prim, R, c, e=1., d=(0, 0, 0)):
    """La primitiva girada con R y a escala e alrededor de c, y movida d."""
    f, lo, hi = prim; c = np.asarray(c, F); d = np.asarray(d, F); m = (lo + hi) / 2; r = float(np.linalg.norm(hi - lo)) / 2 * e; o = R @ (m - c) * F(e) + c + d; return (lambda p: f(((p - c - d) / F(e)) @ R + c) * F(e)), (o - r).astype(F), (o + r).astype(F)
canal = lambda t: 1 - np.abs(np.sin(t))     # pliegue de tela: lomo ancho y surco estrecho, de 0 a 1
def escultura():
    m = S.Model(); add = lambda p, mat, k=.015: m.add(p, mat, 0, k); ell, cap, chain, box, loft, torus, rot = S.ell, S.cap, S.chain, S.box, S.loft, S.torus, S.rot
    # faldellin de la tunica, macizo: una tela hueca y fina se agujerea al reducir
    falda = loft((0, .70, 0), (0, 1.12, 0), [0, .4, 1], [.232, .200, .158], [.212, .176, .128], [.185, .165, .128], rr=.006); add(falda, TELA, 0)
    # piernas: carga en la derecha y la izquierda atras, con el talon en alto
    add(chain([(-.098, 1.06, .0), (-.115, .82, .018), (-.122, .60, .03)], [.098, .086, .061]), CARN, .01); add(ell((-.123, .565, .042), (.05, .058, .05)), CARN, .03); add(chain([(-.122, .55, .022), (-.13, .40, -.008), (-.132, .22, -.012), (-.132, .09, -.005)], [.054, .056, .04, .037]), CARN, .03); add(ell((-.128, .41, -.04), (.047, .105, .042)), CARN, .03)
    add(ell((-.146, .043, .075), (.047, .038, .118), rot(y=-10)), CARN, .03); add(ell((-.133, .045, -.03), (.037, .045, .045)), CARN, .025); [add(ell((-.128 - i * .0165, .024, .185 - i * .013), (.0105, .017, .026)), CARN, .006) for i in range(5)]
    add(chain([(.098, 1.05, .01), (.125, .82, .065), (.145, .60, .098)], [.098, .086, .062]), CARN, .01); add(ell((.147, .57, .112), (.05, .058, .05)), CARN, .03); add(chain([(.147, .555, .085), (.158, .41, -.005), (.166, .28, -.085), (.17, .165, -.152)], [.054, .056, .042, .036]), CARN, .03); add(ell((.158, .425, -.04), (.047, .10, .044), rot(x=32)), CARN, .03)
    add(chain([(.171, .15, -.165), (.18, .085, -.10), (.187, .042, -.035)], [.036, .038, .031]), CARN, .025); add(ell((.187, .032, -.005), (.044, .026, .048)), CARN, .02); [add(ell((.170 + i * .0165, .024, .047 - i * .012), (.0105, .016, .024)), CARN, .006) for i in range(5)]
    # coraza musculada, con el borde de abajo en curva, hombreras y tiras de cuero
    tors = loft((0, 1.03, 0), (0, 1.67, 0), [0, .18, .42, .7, .88, 1], [.166, .158, .176, .205, .185, .10], [.128, .122, .135, .152, .115, .07], [.122, .112, .122, .138, .115, .07], rr=.014); add(tors, CUIR, .006)
    for s in (-1, 1):
        add(ell((s * .083, 1.495, .108), (.088, .066, .056), rot(z=s * 14)), CUIR, .018); add(ell((s * .10, 1.47, -.09), (.085, .12, .045)), CUIR, .04)
        for y, z, h in ((1.355, .121, .036), (1.275, .117, .035), (1.195, .114, .037)): add(ell((s * .042, y, z), (.038, h, .026)), CUIR, .009)
        add(ell((s * .125, 1.30, .07), (.05, .10, .05), rot(z=-s * 12)), CUIR, .03); add(chain([(s * .115, 1.525, .138), (s * .128, 1.625, .085), (s * .135, 1.672, 0), (s * .125, 1.60, -.10)], [.026, .030, .032, .028]), CUIR, .008); add(ell((s * .114, 1.515, .150), (.017, .017, .011)), CUIR, .003)
    add(chain([(-.16, 1.09, .03), (-.11, 1.055, .112), (0, 1.03, .138), (.11, 1.055, .112), (.16, 1.09, .03)], [.012] * 5), CUIR, .008); add(ell((0, 1.425, .142), (.028, .036, .014)), CUIR, .006); add(torus((0, 1.655, 0), .078, .017, None, 1.05, .95), CUIR, .012)
    for i in range(20):   # pteruges
        t = (i + .5) * TAU / 20; c, s = math.cos(t), math.sin(t); R = rot(y=math.degrees(t)) @ rot(x=-7); add(box((s * .180, .955, c * .150), (.0215, .085, .007), .006, R), CUIR, .002); add(ell((s * .190, .868, c * .160), (.0225, .02, .010), R), CUIR, .002)
    # brazo derecho en alto, senalando; el izquierdo, doblado con el cetro
    D0, D1, D2 = (-.205, 1.605, .0), (-.475, 1.685, .125), (-.690, 1.835, .255); E0, E1, E2 = (.208, 1.575, -.01), (.325, 1.305, -.055), (.335, 1.275, .185)
    add(chain([D0, tuple(np.mean([D0, D1], 0) + A(0, .004, 0)), D1], [.074, .062, .048]), CARN, .03); add(ell(D0, (.082, .074, .078)), CARN, .03); add(chain([D1, tuple(np.mean([D1, D2], 0) + A(-.008, -.006, 0)), D2], [.049, .047, .030]), CARN, .02)
    add(chain([E0, tuple(np.mean([E0, E1], 0) + A(.008, 0, 0)), E1], [.074, .062, .048]), CARN, .03); add(ell(E0, (.08, .076, .078)), CARN, .03); add(chain([E1, tuple(np.mean([E1, E2], 0)), E2], [.049, .046, .031]), CARN, .02)
    d = S.nrm(V(*D2) - V(*D1)); n = S.nrm(np.cross(d, V(0, 1, 0))); u = np.cross(n, d); H = V(*D2) + d * .055; add(ell(H, (.040, .026, .052), np.stack([n, u, d], 1)), CARN, .02)   # mano que senala: indice estirado, los otros a medio cerrar
    for i, (l, q) in enumerate(((.105, .012), (.072, -.045), (.060, -.055), (.050, -.055))): a = H + d * .035 + n * (.030 - .0205 * i); add(chain([a, a + d * l * .6 + u * q * .2, a + d * l * (1.0 if i == 0 else .75) + u * q], [.0125, .0115, .0095]), CARN, .006)
    add(chain([H - d * .02 + n * .03, H + d * .015 + n * .062 + u * .008, H + d * .05 + n * .066 + u * .016], [.016, .0125, .0105]), CARN, .008)
    G = V(*E2) + V(0, 0, .052); add(ell(G, (.036, .046, .042)), CARN, .02); [add(chain([G + V(-.018, .032 - i * .021, .030), G + V(.022, .032 - i * .021, .040), G + V(.040, .032 - i * .021, .010)], [.0125] * 3), CARN, .004) for i in range(4)]
    # mangas de tiras: conos abiertos por los que sale el brazo
    for s, a, b, mat in ((-1, D0, D1, MANIGA_D), (1, E0, E1, MANIGA_E)): a, b = V(*a), V(*b); q = loft(a, b, [-.10, .28, .62], [.080, .090, .100], [.084, .093, .102], rr=.006); MAN[mat] = q[0].coord; add(q, mat, .004); m.cut(loft(a + (b - a) * .5, a + (b - a) * .8, [0, 1], .088, .090, rr=.003), .003); add(cap(a + (b - a) * .4, a + (b - a) * .85, .062, .053), CARN, .004)
    # cabeza algo vuelta hacia la mano: cara joven, orejas y flequillo de mechones
    add(cap((0, 1.60, -.014), (-.002, 1.77, .008), .074, .064), CARN, .03); [add(cap((s * .03, 1.70, -.03), (s * .155, 1.625, -.02), .040, .046), CUIR, .03) for s in (-1, 1)]; R, c = rot(y=-16, z=3), (0, 1.80, .0); K = []; g = lambda p, k=.012, mat=CARN: K.append((p, mat, k))
    g(ell((0, 1.925, -.008), (.074, .098, .094)), 0); g(ell((0, 1.882, .034), (.068, .084, .067)), .03); g(ell((0, 1.826, .056), (.047, .034, .040)), .035); g(chain([(-.048, 1.918, .082), (0, 1.922, .098), (.048, 1.918, .082)], [.012, .013, .012]), .014)
    g(cap((0, 1.914, .098), (0, 1.874, .116), .012, .0175), .008); [g(ell((s * .013, 1.870, .106), (.010, .009, .011)), .005) for s in (-1, 1)]; [g(ell((s * .040, 1.862, .070), (.029, .027, .024)), .025) for s in (-1, 1)]; [g(ell((s * .029, 1.898, .083), (.0165, .0095, .011)), .002) for s in (-1, 1)]
    g(chain([(-.022, 1.843, .090), (0, 1.846, .100), (.022, 1.843, .090)], [.006, .0085, .006]), .012); g(chain([(-.018, 1.834, .090), (0, 1.833, .100), (.018, 1.834, .090)], [.006, .009, .006]), .012); [g(ell((s * .077, 1.892, .004), (.011, .031, .019), rot(x=-12)), .006) for s in (-1, 1)]
    pel = ell((0, 1.930, -.010), (.083, .108, .103)); front = lambda p: np.maximum(pel[0](p), np.minimum(p[:, 2] - .028 - .55 * np.maximum(0, p[:, 1] - 1.945), 1.945 + .010 * np.sin(p[:, 0] * 95) - p[:, 1])); g((lambda p: np.maximum(front(p), 1.842 - p[:, 1]), pel[1], pel[2]), .004, CABELL)
    for p, mat, k in K: add(gira(p, R, c, 1.13, (0, -.062, .012)), mat, k)
    # manto: rollo cruzado de la cadera derecha al antebrazo izquierdo, vuelo detras y la caida del brazo
    P0 = [(-.10, 1.02, .135), (-.185, 1.03, .06), (-.19, 1.05, -.06), (-.09, 1.075, -.155), (.06, 1.115, -.165), (.185, 1.18, -.12), (.29, 1.27, -.06), (.375, 1.315, .03)]; P1 = [(-.17, 1.015, .10), (-.06, 1.02, .175), (.07, 1.075, .185), (.18, 1.165, .155), (.28, 1.255, .11), (.375, 1.325, .06)]
    for P in (P0, P1): [add(chain([(x * f, y + dy, z * f) for x, y, z in P], [r * .8] + [r] * (len(P) - 2) + [r * .9]), MANT, .012) for dy, f, r in ((.030, 1.0, .030), (-.012, 1.06, .033), (-.055, 1.04, .030))]
    vol = loft((0, .66, 0), (0, 1.12, 0), [0, .5, 1], [.262, .232, .198], [.200, .188, .172], [.262, .222, .172], rr=.008); lim = lambda p: .795 + .16 * S.sstep(-.02, .20, p[:, 2]) - .32 * p[:, 0] * S.sstep(.10, -.05, p[:, 2]) - .10 * S.sstep(.05, -.2, p[:, 2]) + .10 * S.sstep(-.05, -.2, p[:, 0]) - p[:, 1]
    add((lambda p: np.maximum(vol[0](p), lim(p) * .8), vol[1], vol[2]), MANT, .010);
    cai = loft((.375, .50, .035), (.385, 1.335, .035), [0, .3, .75, 1], [.066, .062, .058, .045], [.112, .102, .088, .062], rr=.008); add((lambda p: np.maximum(cai[0](p), .50 + .10 * np.abs((p[:, 2] - .035) / .055 % 2 - 1) - p[:, 1]), cai[1], cai[2]), CAIGUDA, .010); MAN[CAIGUDA] = cai[0].coord
    m.disp = {TELA: lambda p: canal(np.arctan2(p[:, 0], p[:, 2]) * 9 + .6 * np.sin(p[:, 1] * 14)) * -.013 + .004, MANT: lambda p: S.sstep(1.10, .98, p[:, 1]) * (canal((p[:, 1] - .34 * p[:, 0] + .11 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 2)) / .058 * np.pi + .7 * S.noise(p, 9)) * -.017 + .006) + canal((p[:, 1] * .9 - .3 * p[:, 0]) / .03 * np.pi) * -.004,
              CAIGUDA: lambda p: canal(MAN[CAIGUDA](p)[1] * 4 + .8 * np.sin(p[:, 1] * 9)) * -.016 + .006, CABELL: lambda p: S.ridge(p * V(1, .7, 1), 26, 2, 3) * .0065 - .002, MANIGA_D: lambda p: canal(MAN[MANIGA_D](p)[1] * 6) * -.011 + .003, MANIGA_E: lambda p: canal(MAN[MANIGA_E](p)[1] * 6) * -.011 + .003}
    return m
MAN = {}

_malla, KL = {}, 2.9
def lupa(p, k):
    """Agranda (1 / k: devuelve a su sitio) lo que pasa de los hombros: asi el diezmado guarda mas triangulos en la cabeza y la mano alzada."""
    h = p[:, 1] - 1.735; w = h > 0; t = np.clip((h if k > 1 else h * k) / .05, 0, 1); q = 1 + (max(k, 1 / k) - 1) * t; q = q if k > 1 else 1 / q
    p[w, 0] *= q[w]; p[w, 2] *= q[w]; p[w, 1] = 1.735 + h[w] * k; return p
def figura(n):
    """Escultura reducida a n triangulos: posiciones, normales, color y caras."""
    m = escultura()
    if 'q' not in _malla: _malla['q'] = S.mesh(m, .0062)
    p, q = _malla['q']; me = bpy.data.meshes.new('august'); me.from_pydata(p.tolist(), [], q.tolist()); ob = bpy.data.objects.new('august', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    d = ob.modifiers.new('r', 'REMESH'); d.mode = 'VOXEL'; d.voxel_size = .0065; bpy.ops.object.modifier_apply(modifier=d.name); me = ob.data; p = np.array([v.co[:] for v in me.vertices], F)     # cerrada y sin aristas dobles: asi el diezmado llega hasta n
    lupa(p, KL); me.vertices.foreach_set('co', p.ravel())
    for _ in range(6):
        t = sum(len(f.vertices) - 2 for f in me.polygons)
        if t <= n * 1.02: break
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = n / t; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier=d.name); me = ob.data
    me.calc_loop_triangles(); P = lupa(np.array([v.co[:] for v in me.vertices], F), 1 / KL); T = np.array([t.vertices[:] for t in me.loop_triangles]); bpy.data.objects.remove(ob)
    N = m.grad(P, .006 if n > 2000 else .016)[0]; o = np.clip(S.ao(m, P, N), 0, 1); M = m.ev(P)[1]; o = np.where((P[:, 1] > 1.74) & (M == CARN), .45 + .55 * o, o); x = np.clip((m.ev((P - N * F(.018)).astype(F))[0] + .018) / .018, 0, 1); f = S.fbm(P, 5, 3, 4)
    # patina: huecos casi negros, cardenillo donde escurre el agua (caras altas y chorretones) y cantos rozados
    k = np.clip((o - .25) / .6, 0, 1)[:, None]; g = np.clip(N[:, 1] * .55 + .25 + 1.1 * f + .35 * S.noise(P * V(1, .12, 1), 22, 7), 0, 1)[:, None] * .55; c = BRONZE * (1 + .25 * f[:, None]); c = c * (1 - g) + VERDET * g; c = FONDO * (1 - k) + c * k; e = (x ** 2 * .35)[:, None]; c = c * (1 - e) + FREC * e; c = c * np.where(M == CABELL, .62, np.where(M == CUIR, 1.12, 1.))[:, None]
    return P, N, np.clip(c, 0, 1), T
def august(m):
    """Estatua y pedestal: 3.9 m hasta la coronilla y 4 hasta la punta del dedo."""
    L = m.lod; cp = vell(PEDRA, .12, .45, .28); q = lambda a: [(-a, a), (a, a), (a, -a), (-a, -a)]; H = 1.70
    corre(m, q(.62), [(.16, 0), (.16, .16), (.10, .16), (.10, .26), (.03, .33), (0, .36), (0, 1.40), (.03, 1.43), (.10, 1.52), (.12, 1.55), (.12, 1.66), (.0, H)] if not L else [(.16, 0), (.12, .24), (0, .36), (0, 1.42), (.12, 1.54), (.12, 1.66), (0, H)], 'concrete', cp, True); quads(m, [((-.62, H, .62), (.62, H, .62), (.62, H, -.62), (-.62, H, -.62))], 'concrete', cp)
    if not L:
        for i in range(4):
            with m.at(ry=i * TAU / 4): fina(quads)(m, [((a, c, .622), (b, c, .622), (b, d, .622), (a, d, .622)) for a, b, c, d in ((-.50, .50, .46, .485), (-.50, .50, 1.295, 1.32), (-.50, -.475, .485, 1.295), (.475, .50, .485, 1.295))], 'concrete', PEDRA * .55)
        for r in (0, math.pi / 2, -math.pi / 2):
            with m.at(ry=r): rotul(m, 'AVGVSTVS', 0, .93, .628, .17, PEDRA * .1, .22, .075); rotul(m, 'TARRACO', 0, .68, .628, .12, PEDRA * .1, .26, .08)
    m.box((0, H + .075, .0), (1.02, .15, .92), 'matte', ch=0, faces='xXYzZ', col=BRONZE * .62)
    with m.at(0, H + .15, 0):
        P, N, c, T = figura(5400 if not L else 640); m.raw('U', P, N, P[:, :2], T, 'matte', col=c)
        a, b = A(.30, .92, .46), A(.40, 2.22, -.19); m.tube([a, b], [.0145, .0145], m.q(6, 3), 'matte', col=BRONZE * .9); L or [m.ball(tuple(z), .026, 6, 4, 'matte', col=BRONZE) for z in (a, b)]
    acaba(m)

MODELS = dict(tg_august=(august, 2))
AO = dict(tg_august=dict(ao_dist=.7, ao_min=.22, rays=26))
