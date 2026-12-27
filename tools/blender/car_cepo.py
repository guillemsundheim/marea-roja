"""EL CEPO: grua municipal de los 70, cabina chata con rejas, pluma de celosia y ariete de mandibulas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *
import carlib as L

# colores propios de este coche
MATS.update(celeste=((.26, .44, .66), .6, 0), fluo=((.62, .78, .02), .55, 0), marino=((.010, .028, .085), .5, 0), senal=((.90, .55, .015), .36, 0), espejo=((.62, .70, .80), .05, 1))


def quad(w, h, mat, n=(0, 0, 1)):
    """Papel o letra: dos triangulos mirando a +Z."""
    return Mesh([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [n] * 4, [(0, 1, 2), (0, 2, 3)]).mat(mat)


def cj(sx, sy, sz, mat):
    """Caja sin bisel (12 triangulos) para piezas menudas."""
    m = rbox(sx, sy, sz, 1e-4, mat); P, N, F = [], [], []; h = A([sx, sy, sz]) / 2
    for ax in range(3):
        for s in (-1, 1):
            u, v = np.eye(3)[(ax + 1) % 3], np.eye(3)[(ax + 2) % 3]; n = np.eye(3)[ax] * s; k = len(P); P += [(n + a * u + b * v) * h for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; N += [n] * 4; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    m = Mesh(P, N, F).fix().mat(mat); m.m[:, 2] = .45
    return m


def simetrica(m):
    """Mitad izquierda reflejada y soldada en x = 0: loft() reparte distinto los puntos a cada lado."""
    h = clip(m, -m.p[:, 0]); c = np.abs(h.p[:, 0]) < 1e-5; h.p[c, 0] = 0; h.n[c, 0] = 0; h.n = nrm(h.n); o = join([h, h.mx()]); n = len(h.p); ix = np.arange(2 * n); ix[n:][c] = np.nonzero(c)[0]
    return soldada(compact(Mesh(o.p, o.n, ix[o.f], o.c, o.m, o.uv)).fix())


def soldada(m):
    """Une vertices en el mismo sitio con la misma normal (tapa y costado de loft): si no, los recortes se parten."""
    k = np.round(np.concatenate([m.p * 2e4, m.n * 4], 1)).astype(int); _, a, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); f = a[inv.ravel()][m.f]
    return compact(Mesh(m.p, m.n, f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])], m.c, m.m, m.uv)).fix()


def centro_x(m):
    """x media de la pieza conexa a la que pertenece cada vertice."""
    b = np.arange(len(m.p))
    while True:
        a = b.copy(); np.minimum.at(b, m.f.ravel(), np.repeat(b[m.f].min(1), 3)); b = b[b]
        if (a == b).all(): break
    return (np.bincount(b, m.p[:, 0], len(b)) / np.maximum(np.bincount(b, None, len(b)), 1))[b]


def liso(m):
    """Sin desgaste: que se lea la matricula."""
    m.m[:, 2] = 0
    return m


def bands(path, r, n, cols, seg=8):
    """Tubo a franjas de colores: n tramos seguidos."""
    P = A(path, float); k = (len(P) - 1) / n; r = np.broadcast_to(A(r, float), len(P)); ms = []
    for i in range(n): a, b = int(round(i * k)), int(round((i + 1) * k)); ms.append(tube(P[a:b + 1], r[a:b + 1], seg, cols[i % len(cols)], caps=i in (0, n - 1)))
    return join(ms)


def boot():
    """Cepo de rueda mirando a +Z, ~.45 m: triangulo amarillo, disco rojo, garras y argolla."""
    tri = [(math.cos(a) * .315, math.sin(a) * .315) for a in (PI / 2, PI * 7 / 6, PI * 11 / 6)]
    ms = [plate(tri, .024, .006, 'senal', r=.06), lathe([(.010, .150), (.026, .146), (.028, .120)], 16, 'z', r=.002, mat='white') if L.Q > .7 else None, lathe([(.018, .122), (.036, .108), (.054, 0)], 16, 'z', r=.01, mat='red')]
    ms += [rbox(.075, .055, .05, .010, 'steel').T((0, -.005, .062)), quad(.012, .026, 'void').T((0, -.008, .0875))]
    for s in (-1, 1): ms += [rbox(.075, .05, .13, .010, 'black').T((s * .175, -.125, -.045), (0, 0, -s * .5)), rivet(.019, 'steel').T((s * .165, -.095, .012))]
    ms += [rivet(.019, 'steel').T((0, .185, .012)), torus(.034, .009, 10, 5, 'z', 'steel').T((0, .262, 0))]
    return join(ms)


def cone_stack(n=4):
    """Pila de conos de obra."""
    ms = []
    for i in range(n):
        y = i * .085; k = 1 if i == n - 1 else .45; ms.append(rbox(.31, .028, .31, .008, 'black').T((0, y + .014, 0), (0, i * .13, 0)))
        ms.append(lathe([(y + .026, .125), (y + .026 + .42 * k * .30, .125 - .098 * .30 * k)], 14, 'y', mat='orange'))
        if i == n - 1: ms += [lathe([(y + .15, .098), (y + .25, .074)], 14, 'y', mat='white'), lathe([(y + .25, .074), (y + .31, .060)], 14, 'y', mat='orange'), lathe([(y + .31, .060), (y + .37, .046)], 14, 'y', mat='white'), lathe([(y + .37, .046), (y + .455, .026), (y + .455, 0)], 14, 'y', r=.004, mat='orange')]
    return join(ms)


def trike():
    """Triciclo de nino retirado de la via publica, con su cepo y su multa. Origen en el suelo, mira a +Z."""
    ms = [torus(.115, .019, 20, 6, 'x', 'black').T((0, .134, .19)), lathe([(-.012, 0), (-.012, .10), (.012, .10), (.012, 0)], 14, 'x', mat='white').T((0, .134, .19)), tube([(-.17, .085, -.17), (.17, .085, -.17)], .010, 5, 'steel')]
    for s in (-1, 1): ms += [torus(.068, .017, 16, 6, 'x', 'black').T((s * .16, .085, -.17)), lathe([(0, .056), (.012, .05), (.014, 0)], 12, 'x', mat='white').T((s * .162, .085, -.17), (0, 0 if s > 0 else PI, 0)), tube([(s * .030, .134, .19), (s * .030, .28, .165)], .009, 5, 'chrome'), tube([(s * .10, .425, .10), (s * .17, .42, .075)], .016, 7, 'white')]
    ms += [tube(smooth_path([(0, .31, .160), (0, .20, .05), (0, .10, -.16)], .10, 3), .020, 7, 'red'), rbox(.10, .018, .035, .005, 'red').T((0, .285, .165)), tube([(0, .28, .165), (0, .42, .135)], .012, 6, 'chrome'), tube(smooth_path([(-.17, .42, .075), (-.08, .43, .125), (.08, .43, .125), (.17, .42, .075)], .04, 2), .010, 5, 'chrome')]
    ms += [soft(.15, .050, .17, .7, 10, 'black').T((0, .245, -.07)), tube([(0, .15, -.06), (0, .23, -.07)], .012, 5, 'chrome'), quad(.085, .12, 'white').T((.0, .272, -.07), (-PI / 2, .3, 0)), quad(.085, .03, 'senal').T((-.013, .273, -.112), (-PI / 2, .3, 0))]
    return join(ms + [lean(.7, boot).T((.055, .125, .19), (0, PI / 2, .12), .60)])


def hook_block():
    """Moton con gancho de seguridad. Origen: entrada del cable; cuelga hacia -Y, la C se ve desde atras."""
    ms = [lathe([(-.026, 0), (-.026, .070), (-.012, .062), (.012, .062), (.026, .070), (.026, 0)], 16, 'z', mat='steel').T((0, -.10, 0))]
    for q in (-1, 1):
        ms += [plate([(-.085, -.22), (.085, -.22), (.105, -.10), (.065, 0), (-.065, 0), (-.105, -.10)], .016, .004, 'senal', r=.025).T((0, 0, q * .042)), bolt(.024, .014, 'steel').T((0, -.10, q * .050), (0, 0 if q > 0 else PI, 0))]
        for x in (-.052, .012): ms.append(plate([(x - .022, -.205), (x + .010, -.205), (x + .052, -.150), (x + .020, -.150)], .004, .001, 'black').T((0, 0, q * .051)))
    a = np.radians(np.linspace(62, -205, 22)); R = .118; c = A([0, -.475]); P = np.concatenate([[(0, -.20, 0), (0, -.27, 0), (.012, -.315, 0), (.034, -.345, 0)], np.stack([c[0] + np.cos(a) * R, c[1] + np.sin(a) * R, 0 * a], -1)])
    t = np.linspace(0, 1, len(P)); r = np.interp(t, [0, .15, .30, .62, .85, 1], [.026, .028, .036, .050, .034, .012])
    ms += [bands(P, r, 7, ('senal', 'black'), 9), lathe([(-.262, .044), (-.232, .044), (-.232, 0)], 10, 'y', r=.004, mat='steel')]
    ms.append(tube([(.045, -.352, 0), (-.098, -.418, 0)], .009, 5, 'steel'))
    return join(ms)


def trophy():
    """Medio parachoques cromado con su matricula colgando: recuerdo de la ultima retirada."""
    x = np.linspace(-.42, .46, 9); P = np.stack([x, -.05 * (x / .4)**2, -.10 * np.abs(x / .4)**2.2], -1); P[-1] += [-.05, .09, .03]
    ms = [sweep(P, [(-.018, -.062), (.026, -.048), (.040, 0), (.026, .048), (-.018, .062)], .010, mat='chrome'), rbox(.05, .15, .05, .014, 'chrome').T((-.20, -.01, .035)), plate([(-.11, -.06), (.06, -.045), (.02, .07), (-.05, .02), (-.12, .09)], .008, .002, 'pink').T((-.43, -.05, -.09), (.2, .5, .4))]
    ms += [tube([(.12, -.03, .04), (.13, -.10, .045)], .004, 4, 'iron'), tube([(.24, -.03, .03), (.20, -.115, .045)], .004, 4, 'iron'), rbox(.21, .085, .008, .003, 'white').T((.17, -.155, .05), (0, 0, -.18))]
    for i in range(5 if L.Q > .7 else 0): ms.append(quad(.020, .045, 'black').T((.17 + (i - 2) * .036 * math.cos(.18), -.155 - (i - 2) * .036 * math.sin(.18), .0548), (0, 0, -.18)))
    return join(ms)


def head_(hy):
    """Agente: gorra de plato ajedrezada, gafas de espejo, bigotillo, silbato y boligrafo en la oreja."""
    H = [ball(.092, .10, .098, 12, 'black').T((0, hy + .022, -.020))]
    H += [lathe([(-.004, .104), (.046, .108)], 18, 'y', mat='marino').T((0, hy + .062, 0), (-.10, 0, 0)), lathe([(.046, .108), (.085, .150), (.104, .140), (.116, 0)], 18, 'y', r=[0, .012, .02, 0], arc=2, mat='marino').T((0, hy + .062, -.004), (-.14, 0, 0), (1, 1, 1.02))]
    n = 16
    for i in range(n):   # cinta ajedrezada
        for j in (0, 1): a = (i + .5) / n * 2 * PI; H.append(quad(.0425, .020, 'fluo' if (i + j) % 2 else 'marino').T((math.sin(a) * .1085, hy + .076 + j * .020, math.cos(a) * .1085 - (.014 + j * .020) * .10), (0, a, 0)))
    t = np.linspace(-1.15, 1.15, 9); O = [(math.sin(a) * .108, math.cos(a) * .108) for a in t] + [(math.sin(a) * .112, .035 + math.cos(a) * .128) for a in t[::-1]]
    H += [plate(O, .010, .003, 'gloss').T((0, hy + .060, .002), (PI / 2 + .22, 0, 0), (1, 1, 1)), ball(.020, .024, .010, 7, 'gold').T((0, hy + .128, .128), (-.4, 0, 0))]
    for s in (-1, 1): H += [soft(.074, .050, .018, .75, 10, 'espejo').T((s * .041, hy + .014, .098), (0, s * .16, -s * .10)), tube([(s * .078, hy + .028, .090), (s * .092, hy + .022, .0)], .004, 4, 'gold'), tube([(s * .004, hy - .046, .112), (s * .030, hy - .044, .106), (s * .062, hy - .058, .090)], [.008, .007, .003], 5, 'black')]
    H += [rbox(.060, .007, .008, .002, 'gold').T((0, hy + .030, .102)), tube([(-.094, hy + .050, .075), (-.098, hy + .010, -.075)], .0065, 5, 'red'), tube([(-.092, hy + .062, .115), (-.094, hy + .050, .075)], .005, 5, 'gold')]
    # camisa y corbata, chaleco abierto con bandas reflectantes, silbato
    H += [soft(.385, .40, .275, .72, 14, 'fluo').T((0, .30, -.012)), plate([(-.085, .205), (.085, .205), (.035, -.10), (-.035, -.10)], .012, .003, 'celeste').T((0, .29, .118), (-.10, 0, 0)), plate([(-.018, .19), (.018, .19), (.032, -.06), (0, -.10), (-.032, -.06)], .010, .003, 'marino').T((0, .29, .130), (-.10, 0, 0))]
    for y in (.20, .30): H.append(soft(.396, .045, .288, .72, 14, 'white').T((0, y, -.012)))
    for s in (-1, 1): H += [plate([(0, 0), (s * .075, .012), (s * .055, -.045)], .010, .003, 'celeste').T((s * .012, .478, .088), (-.5, 0, 0)), tube([(s * .055, .47, .075), (0, .30, .150)], .005, 4, 'red')]
    H += [rbox(.022, .026, .050, .006, 'chrome').T((0, .285, .158)), lathe([(-.012, 0), (-.012, .019), (.012, .019), (.012, 0)], 10, 'x', r=.003, mat='chrome').T((0, .280, .185))]
    return H


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF, RR = d.radiusF, d.radiusR; AF = RF + .075
    J = lambda *m: car.add('body', 'trim', *m); JP = lambda *m: car.add('body', 'paint', *m); JL = lambda *m: car.add('body', 'light', *m)
    side_ = lambda m: m.both()

    # ================================================================ cabina chata: una sola piel de abajo al techo
    E0, E1 = .84, 2.24
    lines = [
        ([(E0, .86), (1.6, .86), (E1, .80)], [(E0, .55), (E1, .56)]),
        ([(E0, .945), (1.6, .95), (E1, .885)], [(E0, .575), (E1, .585)]),
        ([(E0, .965), (1.6, .97), (E1, .905)], [(E0, .98), (E1, .98)]),
        ([(E0, .965), (1.6, .97), (E1, .905)], [(E0, 1.315), (E1, 1.315)]),
        ([(E0, .945), (1.45, .949), (1.95, .934), (E1, .900)], [(E0, 1.345), (E1, 1.345)]),
        ([(E0, .870), (1.6, .872), (E1, .805)], [(E0, 1.935), (1.7, 1.935), (E1, 1.915)]),
        ([(E0, .55), (E1, .50)], [(E0, 2.005), (1.7, 2.01), (E1, 1.98)]),
        (0, [(E0, 2.025), (1.7, 2.035), (E1, 2.00)]),
    ]

    def cab(step):
        m = loft(stations(E0, E1, step), lines, [0, .05, .3, .015, .015, .13, .5, .9], [0, 2, 2, 0, 5, 1, 2, 0], [1, 1, 1, 1, 1, 3, 1, 1], ends=(.05, .13), cap_rows=7)

        def W(p):
            x, y, z = p.T; ax = np.abs(x)
            we = sstep(1.55, 2.34, z); z = z - we * (.17 * (ax / .85)**3 + .23 * np.maximum(y - 1.335, 0) + .10 * sstep(.75, .55, y))
            return np.stack([x, y, z], 1)
        return warp(simetrica(m), W).mat('paint')
    s0 = shell = cab(.13); sv = bvh_of(s0); fz = lambda x, y: max(ray(sv, (x + e, y + e * .7, 5), (0, 0, -1))[0][2] for e in (0, 2e-4, -2e-4))   # tres rayos: uno solo se cuela por las juntas

    def wins(p, n):
        q = side(p); lat = (.5 - np.abs(n[:, 0])) * .3
        return dict(windshield=np.maximum(sd_poly(front(p), [(-.765, 1.385), (.765, 1.385), (.715, 1.865), (-.715, 1.865)], .10), (.28 - n[:, 2]) * .4),
                    L=np.maximum(sd_poly(q, [(2.035, 1.395), (1.955, 1.865), (1.13, 1.865), (1.13, 1.395)], .06), lat),
                    rear=np.maximum(sd_box(front(p), (0, 1.75), .52, .105, .06), (.4 + n[:, 2]) * .4))
    D = lambda m: np.minimum.reduce(list(wins(m.p, m.n).values()))
    shell = refine(shell, D(shell), .042); shell = clip(shell, -D(shell)); gm = loop_tube(shell, .013, 4, .001, .003, 'rubber'); lat = np.abs(centro_x(gm)) > .5; J(gm.where(~lat)); gm = gm.where(lat); shell = join([shell, flange(shell, .007, .03, .5)])
    for nm in ('windshield', 'L', 'rear'):
        k = clip(s0, wins(s0.p, s0.n)[nm] - .004).off(-.008); car.add('glass_' + nm, 'glass', k.where(k.p[:, 0] > 0) if nm == 'L' else k)
        if nm == 'L': car.add('glass_R', 'glass', k.where(k.p[:, 0] < 0))
    q_ = L.Q; set_quality(q_ * .5); ln = cab(.2); set_quality(q_); J(clip(ln, np.maximum(-D(ln) + .004, 1.0 - ln.p[:, 1])).flip(.022).mat('cloth'))
    shell = arch(shell, ZF, RF, AF, xmin=.6, lip=.012, depth=.05)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_box(front(p), (0, 1.17), .575, .128, .04), 1.9 - p[:, 2]), .007, .004, .03, .075)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(2.10, 1.40), (2.01, 1.915), (1.075, 1.915), (1.075, 1.03), (2.10, 1.03)], .05), .5 - np.abs(p[:, 0])), .007, .004, .03, .075)
    mk = lambda p: np.maximum(sd_box(front(p), (0, .925), .795, .080, .055), 1.8 - p[:, 2]); shell, bk = recess_fn(shell, mk, .05, .07, r=.012, mat='gloss'); J(bk)   # antifaz de los faros
    for s in (-1, 1): shell, b_ = recess_fn(shell, lambda p: np.maximum(sd_box(side(p), (.965, .735), .085, .055, .02), .5 - p[:, 0] * s), .08, .08, r=.008, mat='void'); J(b_)   # estribo encastrado
    JP(shell); add_panel(car, 'hood', hood, (0, 1.30, 2.36), .02); add_doors(car, doors, (.95, 1.4, 2.08), 'black', (1.12, 1.17), None, .045, False)
    for s, nm in ((1, 'door_L'), (-1, 'door_R')): car.add(nm, 'trim', gm.where(gm.p[:, 0] * s > 0))   # la goma se va con la puerta

    # ---- cara: faros en el antifaz, ceno, rejilla, limpiaparabrisas, reja del parabrisas, visera y rotulo
    for s in (-1, 1):
        for x in (.485, .665):
            z = fz(s * x, .925); R = euler((0, s * (.05 if x < .6 else .20), 0)); tr, li = lean(.72, headlight, .073, .055); pos = A([s * x, .925, z + .004]); J(tr.M(R, pos), lathe([(-.05, .084), (.006, .080)], 16, 'z', mat='chrome').M(R, pos)); JL(*[m.M(R, pos) for m in li])
        car.empty('headlight_' + ('L' if s > 0 else 'R'), A([s * .575, .925, fz(s * .575, .925) + .03]))
        bw = [A([s * x, y, fz(s * x, y) + .012]) for x, y in ((.845, 1.050), (.70, 1.036), (.52, 1.008), (.355, .966))]; J(sweep(bw if s < 0 else bw[::-1], [(-.03, -.018), (.075, -.030), (.080, -.012), (-.03, .022)], .004, mat='darksteel'))   # ceno fruncido
        zl = fz(s * .80, .735); JL(lamp(soft(.10, .075, .05, .5, 10).T((s * .775, .735, zl + .010), (0, s * .35, 0)), 'orange', .66)); J(soft(.125, .098, .04, .5, 10, 'chrome').T((s * .775, .735, zl), (0, s * .35, 0)))
    for i in range(4): y = .882 + i * .029; J(sweep([(x, y, fz(x, y) - .012) for x in np.linspace(-.375, .375, 4)], [(-.02, -.008), (.018, -.006), (.018, .006), (-.02, .008)], .003, mat='chrome'))
    gx = lambda x, y, o=.055: A([x, y, fz(x, y) + o])
    if hi:
        for i in range(7): x = (i - 3) * .222; J(tube([gx(x, 1.365, .030), gx(x, 1.385), gx(x * .95, 1.62), gx(x * .935, 1.86), gx(x * .93, 1.89, .02)], .0115, 5, 'darksteel', caps=False))
        for y, w in ((1.385, .70), (1.53, .69), (1.865, .655)): J(tube([gx(x, y, .060) for x in np.linspace(-w, w, 7)], .0115, 5, 'darksteel'))
        for s in (-1, 1): J(tube([gx(s * .06, 1.375, .018), gx(s * .16, 1.44, .016), gx(s * .40, 1.60, .016)], .009, 4, 'black'))
        t_ = quad(.085, .15, 'white'); J(t_.T(gx(-.30, 1.50, .024), (-.25, 0, .35)), quad(.085, .035, 'senal').T(gx(-.33, 1.555, .028), (-.25, 0, .35)))   # se ha multado a si mismo
    zr = fz(0, 1.90); vs = [(x, 1.895 - .02 * (abs(x) / .7)**2, zr + .01 - .17 * (abs(x) / .85)**3) for x in np.linspace(-.80, .80, 9)]
    JP(sweep(vs, [(-.02, .0), (-.02, .022), (.150, -.040), (.158, -.075), (.146, -.075), (.140, -.055)], .004, mat='paint'))   # visera
    JP(plate([(-.60, -.085), (.60, -.085), (.60, .060), (.55, .088), (-.55, .088), (-.60, .060)], .030, .006, 'paint', r=.012).T((0, 1.995, zr + .012), (-.10, 0, 0))); J(*[rbox(.03, .13, .10, .006, 'darksteel').T((s * .42, 1.98, zr - .045)) for s in (-1, 1)])
    if hi: JL(*[lamp(ball(.026, .018, .022, 7).T((x, 2.098, zr + .01)), 'orange', .66) for x in (-.5, 0, .5)])

    # ---- puente de luces: dos rotativos ambar y bocina de sirena
    zb, yb = 1.62, 2.085; J(rbox(1.36, .045, .17, .012, 'darksteel').T((0, yb, zb)), *[rbox(.05, .09, .12, .008, 'steel').T((s * .56, yb - .05, zb)) for s in (-1, 1)])
    for s in (-1, 1):
        J(lathe([(0, .098), (.028, .098), (.036, .084)], 18, 'y', r=.004, mat='chrome').T((s * .52, yb + .020, zb)), rbox(.09, .10, .014, .004, 'chrome').T((s * .52, yb + .10, zb), (0, s * .7, 0)))
        JL(lamp(lathe([(.034, .083), (.120, .078), (.162, .055), (.176, 0)], 18, 'y', r=[0, .02, .03, 0], arc=2).T((s * .52, yb + .020, zb)), 'orange', .66))
        J(lathe([(-.10, .020), (-.02, .030), (.06, .055), (.115, .092), (.120, .090), (.06, .046), (.0, .0)], 16, 'z', r=.002, mat='chrome').T((s * .115, yb + .115, zb + .03)), lathe([(-.15, 0), (-.15, .035), (-.09, .035), (-.09, 0)], 12, 'z', r=.006, mat='red').T((s * .115, yb + .115, zb + .03)))
    J(rbox(.30, .035, .05, .008, 'darksteel').T((0, yb + .045, zb - .06)), *[rbox(.03, .08, .04, .006, 'darksteel').T((s * .115, yb + .06, zb - .04)) for s in (-1, 1)])

    # ---- costados de la cabina: aletas negras, estribos, asideros y espejos grandes
    J(guard(ZF, RF, AF + .004, .90, 1.066, .02, PI - .02).both())
    for s in (-1, 1):
        J(rbox(.20, .030, .29, .008, 'steel').T((s * .935, .425, .985)), rbox(.012, .19, .27, .004, 'black').T((s * .86, .50, .985)), *[cj(.17, .010, .018, 'alu').T((s * .94, .443, .985 + (i - 2) * .055)) for i in range(5 if hi else 0)])
        mx_, mz = s * .985, 2.235; J(rbox(.150, .33, .045, .018, 'black').T((mx_, 1.62, mz), (0, -s * .18, 0)), quad(.125, .30, 'espejo', (0, 0, 1)).T((mx_ - s * .004, 1.62, mz - .0235), (0, PI - s * .18, 0)))
        J(tube(smooth_path([(s * .875, 1.36, 2.12), (mx_, 1.40, mz + .035), (mx_, 1.84, mz + .035), (s * .81, 1.88, 2.06)], .06, 4), .012, 6, 'chrome'))

    # ================================================================ plataforma baja con laterales de chapa
    B0, B1, YD = -2.36, .50, 1.045
    bl = [([(B0, .90), (B1, .90)], 1.00), (.99, 1.005), (1.005, 1.17), (.99, 1.335), (.945, 1.350), (0, 1.350)]
    bed = loft(stations(B0, B1, .24), bl, [0, .025, .4, .02, .02, .9], [0, 1, 1, 0, 1, 0], [1, 2, 1, 2, 1, 1], ends=(.022, .022), cap_rows=3); bed = simetrica(bed).mat('paint')
    op = lambda p: np.maximum(sd_box(top(p), (0, (B0 + B1) / 2), .935, (B1 - B0) / 2 - .028, .02), 1.1 - p[:, 1]); bed = refine(bed, op(bed.p), .24); bed = clip(bed, -op(bed.p)); bed = join([bed, flange(bed, .008, .04, 1.)])
    bed, trunk = cut_fn(bed, lambda p: np.maximum(sd_box(front(p), (0, 1.22), .845, .185, .02), p[:, 2] + 2.29), .007, .005, .02, .10); JP(bed); add_panel(car, 'trunk', trunk, (0, 1.04, B0), .024, 'black')
    xs, zs = np.meshgrid(np.linspace(-.94, .94, 11), np.linspace(B0 + .01, B1 - .01, 17 if hi else 9), indexing='ij'); pl = np.stack([xs, 0 * xs + YD, zs], -1); J(grid(pl, np.broadcast_to(A([0., 1, 0]), pl.shape).copy()).mat('iron'),   # suelo en cuadricula: recoge las sombras de la carga
      rbox(1.86, .28, .014, .003, 'iron').T((0, 1.19, B1 - .02)))
    for s in (-1, 1):
        J(rbox(.014, .29, B1 - B0 - .05, .003, 'iron').T((s * .930, 1.19, (B0 + B1) / 2)), *[cj(.10, .012, B1 - B0 - .12, 'alu').T((s * x, YD + .003, (B0 + B1) / 2)) for x in (.62, .80)])
        J(tube(smooth_path([(s * .965, 1.33, .42), (s * .965, 1.395, .40), (s * .965, 1.395, -2.24), (s * .965, 1.33, -2.27)], .03, 1), .016, 6, 'chrome'))
        for i in range(5 if hi else 0): J(cj(.026, .055, .030, 'steel').T((s * .965, 1.365, .05 - i * .52)))
    for i in range(8 if hi else 0): J(cj(1.84, .014, .030, 'steel').T((0, YD + .004, .25 - i * .34)))

    # ---- bajos: largueros, fondo oscuro, aletas negras, barra de cepos y defensa lateral
    J(underbody(car, .56, 2.1, -2.30, .60), cj(1.70, .10, 2.80, 'black').T((0, .95, -.92)) if hi else None)
    J(wheelwell(car, ZF, AF + .004, RF, .52, .93))
    for s in (-1, 1):
        J(rbox(.022, .50, 1.50, .004, 'black').T((s * .66, .70, -.22)), rbox(.30, .50, .016, .004, 'black').T((s * .80, .74, .53)))
        J(tube([(s * .985, .955, .46), (s * .985, .955, -1.00)], .015, 6, 'steel'), *[cj(.10, .025, .025, 'steel').T((s * .94, .955, z)) for z in (.42, -.27, -.96)])
        for i in range(3): J(lean(.95, boot).T((s * 1.000, .665, .235 - i * .495), (0, s * PI / 2, (.05, -.04, .03)[i]), (1.0, 1.0, .95)))
        for y in (.33, .44): J(tube(smooth_path([(s * .72, y, .50), (s * .965, y, .47), (s * .965, y, -.97), (s * .72, y, -1.0)], .04, 1), .018, 6, 'steel'))
        for z in (.10, -.60): J(rbox(.035, .45, .035, .006, 'iron').T((s * .93, .60, z)))
        J(guard(ZR, RR, RR + .078, .66, 1.068, -.10, PI + .02).M(np.eye(3) if s > 0 else np.diag([-1., 1, 1])).fix() if s > 0 else guard(ZR, RR, RR + .078, .66, 1.068, -.10, PI + .02).mx())
        J(rbox(.38, .40, .014, .004, 'rubber').T((s * .865, .30, ZR - .575), (.10, 0, 0)))
        # cajon trasero con ranura para monedas
        JP(rbox(.32, .37, .235, .018, 'paint').T((s * .825, .800, -2.255))); J(rbox(.010, .012, .15, .003, 'black').T((s * .986, .955, -2.255)))
        J(rbox(.014, .105, .075, .005, 'steel').T((s * .988, .815, -2.255)), rbox(.010, .052, .010, .002, 'void').T((s * .9945, .825, -2.255)), rbox(.022, .024, .04, .005, 'brass').T((s * .990, .765, -2.255)))

    # ================================================================ grua: torreta, pluma de celosia, cilindros, cabrestante y cable
    P0, P1 = A([0, 1.385, -.68]), A([0, 2.205, -2.425]); dv = P1 - P0; Lb = float(np.linalg.norm(dv)); RB = basis(dv); W3 = lambda q: RB @ A(q, float) + P0   # local: +Z hacia la punta, +Y arriba
    w_ = lambda u: lerp(.215, .098, np.clip(u / Lb, 0, 1)); vt = lambda u: np.interp(u, [-.2, .30, Lb], [.14, .195, .105]); vb = lambda u: -np.interp(u, [-.2, .45, Lb], [.02, .185, .100])
    out = [(-.12, -.06), (-.12, .12), (.05, .172), (.30, .195), (Lb - .02, .105), (Lb + .09, .075), (Lb + .115, -.02), (Lb + .06, -.095), (Lb - .05, -.102), (.45, -.185), (.05, -.08)]
    ho = []; n = 6; us = np.linspace(.24, Lb - .17, n + 1); m_ = .034
    for i in range(n):
        a, b = us[i] - .100, us[i + 1] + .100; T_, B_ = (lambda u: vt(u) - m_), (lambda u: vb(u) + m_); c = (a + b) / 2
        tri = [(a + .035, B_(a + .035)), (b - .035, B_(b - .035)), (c, T_(c))] if i % 2 else [(a + .035, T_(a + .035)), (c, B_(c)), (b - .035, T_(b - .035))]
        v = inset(A(tri), .010); ho.append([tuple(q) for q in (fillet(v, .018, 0, 2, True)[0] if hi else v)])
    sp = plate(out, .026, .006, 'paint', r=.03, holes=ho); RP = A([[0, 0, -1.], [0, 1, 0], [1, 0, 0]]); sp = sp.M(RP); G = []
    for s in (-1, 1):
        k = sp.copy(); k.p[:, 0] += s * w_(k.p[:, 2]); G.append(k)
        for vf, sg in ((vt, 1), (vb, -1)):
            pth = [(s * w_(u), vf(u) + sg * .004, u) for u in (.02, .30, .8, 1.3, Lb - .06)]; G.append(sweep(pth, [(-.042, -.011), (.042, -.011), (.042, .011), (-.042, .011)], .004, mat='paint'))
    JP(join(G).M(RB, P0)); T = []
    for i in range(n + 1):   # travesanos y aspas entre las dos caras
        u = us[i]; w = w_(u); T.append(cj(2 * w, .020, .045, 'darksteel').T((0, vt(u) - .004, u))); T.append(cj(2 * w, .020, .045, 'darksteel').T((0, vb(u) + .004, u)))
        if i < n and hi: u2 = us[i + 1]; T.append(tube([(-w + .02, vt(u) - .012, u), (w_(u2) - .02, vt(u2) - .012, u2)] if i % 2 else [(w - .02, vt(u) - .012, u), (-w_(u2) + .02, vt(u2) - .012, u2)], .011, 5, 'darksteel', caps=False))
    she = lathe([(-.028, 0), (-.028, .118), (-.018, .118), (-.007, .098), (.007, .098), (.018, .118), (.028, .118), (.028, 0)], 20, 'x', r=.003, mat='steel'); T += [she.T((0, .03, Lb)), rbox(.26, .05, .05, .012, 'chrome').T((0, .03, Lb))]
    for s in (-1, 1): T += [lathe([(0, .052), (.022, .046), (.026, 0)], 12, 'x', r=.004, mat='red').T((s * .112, .03, Lb), (0, 0 if s > 0 else PI, 0)), lathe([(0, .075), (.026, .070), (.030, 0)], 14, 'x', r=.004, mat='steel').T((s * .232, 0, 0), (0, 0 if s > 0 else PI, 0))]
    T.append(lathe([(-.09, 0), (-.09, .045), (-.02, .032), (.02, .032), (.09, .045), (.09, 0)], 14, 'x', r=.003, mat='steel').T((0, vt(.75) + .035, .75)))
    J(join(T).M(RB, P0))
    # torreta
    J(lathe([(0, .335), (.045, .335), (.050, .29), (.075, .29), (.075, 0)], 22, 'y', r=.004, mat='iron').T((0, YD, -.54)), *[rivet(.018, 'steel').M(basis([0, 1, 0]), (math.sin(a) * .312, YD + .046, -.54 + math.cos(a) * .312)) for a in np.arange(10 if hi else 0) / 10 * 2 * PI])
    J(rbox(.52, .12, .56, .018, 'darksteel').T((0, YD + .130, -.50)))
    for s in (-1, 1): J(plate([(-.26, 0), (.26, 0), (.10, .33), (.0, .37), (-.10, .33)], .030, .006, 'darksteel', r=.04).M(A([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), (s * .262, YD + .08, -.68)))
    # cabrestante con el cable enrollado
    dz, dy = -.225, 1.43; rp = [(-.215, 0), (-.215, .165), (-.195, .165), (-.195, .105)]
    for i in range(6): rp += [(-.195 + .0325 * (2 * i + 1), .122), (-.195 + .0325 * (2 * i + 2) if i < 5 else .195, .104)]
    J(lathe(rp + [(.195, .165), (.215, .165), (.215, 0)], 16, 'x', r=.002, mat='steel').T((0, dy, dz)), lathe([(.215, 0), (.215, .062), (.36, .062), (.36, .045), (.40, .045), (.40, 0)], 14, 'x', r=.005, mat='red').T((0, dy, dz)))
    for s in (-1, 1): J(plate([(-.15, 0), (.13, 0), (.055, .32), (-.055, .32)], .022, .005, 'darksteel', r=.02).M(A([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), (s * .245, YD + .07, dz)))
    ca = [(0, dy + .115, dz - .02), W3((0, vt(.75) + .072, .75)), W3((0, .03 + .108, Lb - .02))]; cc = W3((0, .03, Lb)); an = math.atan2(ca[2][1] - cc[1], ca[2][2] - cc[2]); ca += [(0, cc[1] + math.sin(a) * .105, cc[2] + math.cos(a) * .105) for a in np.linspace(an + .3, PI, 6)]
    yh = 2.025; ca.append((0, yh - .02, cc[2] - .105)); J(tube(ca, .0095, 5, 'steel'))
    zh = cc[2] - .105; J(hook_block().T((0, yh, zh), (0, .14, 0), .88)); J(trophy().T((-.02, 1.537, zh + .005), (0, PI + .10, .13), .92))
    # cilindros hidraulicos
    for s in (-1, 1):
        a, b = A([s * .36, YD + .055, -1.02]), W3((s * w_(1.22), vb(1.22) - .035, 1.22)); m = a + (b - a) * .62; J(tube([a, m], .052, 12, 'darksteel'), tube([m - (b - a) * .02, b], .028, 10, 'chrome'), tube([a + (b - a) * .56, m + (b - a) * .012], .060, 12, 'red'))
        J(rbox(.11, .07, .16, .012, 'iron').T(a - [0, .015, 0]), rbox(.075, .075, .085, .012, 'steel').T(b), tube(smooth_path([a + [0, .05, .05], a + [s * .02, .16, .22], (s * .30, YD + .12, -.70)], .06, 2), .012, 5, 'rubber', caps=False))
    # palancas de mando
    J(rbox(.10, .16, .34, .010, 'iron').T((.79, YD + .08, -.66)))
    for i in range(4): z = -.54 - i * .08; J(tube([(.79, YD + .15, z), (.80, YD + .36, z + (.03, -.05, .02, .04)[i])], .008, 5, 'chrome'), ball(.021, seg=8, mat=('red', 'black', 'red', 'black')[i]).T((.80, YD + .375, z + (.03, -.05, .02, .04)[i])))

    # ---- mampara tras la cabina con el muro de matriculas; escape vertical
    zk = .455; J(rbox(1.66, .315, .018, .004, 'iron').T((0, 1.495, zk)), tube(smooth_path([(-.88, 1.20, zk), (-.88, 1.93, zk), (.88, 1.93, zk), (.88, 1.20, zk)], .07, 3), .026, 8, 'darksteel'))
    for i in range(9 if hi else 0): J(tube([((i - 4) * .19, 1.64, zk), ((i - 4) * .19, 1.92, zk)], .011, 5, 'darksteel', caps=False))
    for x, y, r in PLATES: JP(liso(cj(.30, .098, .008, 'paint')).T((-x, y, zk - .016), (0, 0, r))); J(*[quad(.012, .012, 'black').T((-x + q * .128, y + q * .128 * r, zk - .0205), (PI, 0, 0)) for q in (-1, 1)] if hi else [])
    for s in (-1, 1): t, l = lean(.8, spot, .075, (s * .62, 2.015, zk - .02), (.30, PI, 0), 'white'); J(t, rbox(.03, .06, .03, .006, 'darksteel').T((s * .62, 1.95, zk))); JL(l)
    st = smooth_path([(-.80, .62, .655), (-.80, 2.12, .655), (-.86, 2.30, .565)], .08, 3); J(tube(st, .050, 12, 'chrome', hollow=True), lathe([(1.12, .064), (1.14, .072), (1.84, .072), (1.86, .064)], 14, 'y', r=.005, mat='gunmetal').T((-.80, 0, .655))); car.empty('exhaust_R', st[-1], st[-1] - st[-2])
    if hi:
        for k in range(6):
            for a in (PI, -2.2, 2.2, -1.2, 1.2): J(quad(.017, .062, 'void').T((-.80 + math.sin(a) * .0726, 1.21 + k * .115, .655 + math.cos(a) * .0726), (0, a, 0)))
    J(cj(1.70, 1.085, .014, 'darksteel').T((0, 1.113, .788)))   # chapa tras la cabina
    # ---- carga: conos, caja de herramientas, repuesto, papeleo pinchado y cadena
    J(cone_stack(5).T((.735, YD + .012, -2.09)))
    J(rbox(.34, .20, .60, .012, 'red').T((-.72, YD + .11, -.62)), rbox(.35, .06, .61, .014, 'red').T((-.72, YD + .24, -.62)), tube(smooth_path([(-.72, YD + .26, -.80), (-.72, YD + .32, -.78), (-.72, YD + .32, -.46), (-.72, YD + .26, -.44)], .03, 2), .011, 5, 'chrome'), *[rbox(.02, .05, .035, .005, 'chrome').T((-.545, YD + .20, z)) for z in (-.80, -.44)])
    if hi:
        car.add('body', 'tire', lean(.55, tire, .37, .22, .20, 32).T((-.52, YD + .13, .12), (0, 0, PI / 2))); J(lathe([(-.02, .20), (.03, .19), (.02, .10), (.05, .07), (.055, 0)], 16, 'y', r=.008, mat='cream').T((-.52, YD + .14, .12)))
        t = np.linspace(0, 9.5, 60); J(along(np.stack([-.60 + np.sin(t) * (.17 - t * .006), YD + .035 + t * .004, -1.52 + np.cos(t) * (.20 - t * .006)], -1), .060, lambda: torus(.027, .009, 8, 4, 'x', 'steel'), A([.0, .5, 1.])))   # cadena
        J(trike().T((.36, YD + .005, .12), (0, -.75, 0), 1.12))
        J(tube([(.77, YD, .27), (.77, YD + .36, .27)], .006, 5, 'steel'), lathe([(0, .085), (.02, .085), (.02, 0)], 12, 'y', mat='wood').T((.77, YD, .27)))   # pincho de multas
        for i in range(16): a = rng.random(3); J(cj(.13, .004, .19, ('white', 'senal', 'white', 'pink', 'white')[i % 5]).T((.77 + (a[0] - .5) * .03, YD + .035 + i * .0165, .27 + (a[1] - .5) * .03), ((a[1] - .5) * .24, a[2] * 1.3, (a[0] - .5) * .24)))

    # ================================================================ ariete: mandibulas de cepo para osos
    car.node('bumper_F', (0, .53, 2.36)); F = lambda *m: car.add('bumper_F', 'trim', *m); FP = lambda *m: car.add('bumper_F', 'paint', *m)
    ZJ = 2.36
    F(rbox(1.90, .13, .07, .012, 'darksteel').T((0, .53, ZJ + .045)), plate([(math.sin(a) * .93, math.cos(a) * .205) for a in np.linspace(0, 2 * PI, 24, endpoint=False)], .016, .004, 'black').T((0, .53, ZJ + .09)))
    for s in (-1, 1): F(rbox(.11, .13, .34, .012, 'iron').T((s * .46, .53, 2.20)), lathe([(-.055, 0), (-.055, .088), (.055, .088), (.055, .045), (.075, .040), (.075, 0)], 16, 'x', r=.008, mat='steel').T((s * .985, .53, ZJ), (0, 0 if s > 0 else PI, 0)))
    def jaw(t, s): c = np.cos(t); return np.stack([.985 * np.sin(t), .53 + s * .235 * c**.8, ZJ + .285 * c**.55], -1)
    for s in (-1, 1):
        t = np.linspace(-PI / 2 + 1e-4, PI / 2 - 1e-4, 19 if hi else 11); FP(sweep(jaw(t, s), [(-.022, -.068), (.016, -.068), (.030, -.05), (.030, .05), (.016, .068), (-.022, .068)], .006, mat='paint'))
        nt = 11 if s > 0 else 10
        for i in range(nt):
            x = (i - (nt - 1) / 2) / (nt / 2) * .90; a = math.asin(x); q = jaw(a, s); T_ = nrm(jaw(a + .03, s) - jaw(a - .03, s)); fw = nrm(np.cross(T_, [0, 1., 0])); u = nrm(A([0, -s, 0]) + fw * .42); u = nrm(u - T_ * (u @ T_)); h = .165 * (1 - .28 * abs(x)**2)
            F(plate([(-.062, -.03), (.062, -.03), (.048, .02), (0, h), (-.048, .02)], .030, .009, 'steel').M(np.stack([T_, u, np.cross(T_, u)], 1), q + [0, -s * .055, 0]))
    # platillo-cebo: senal de prohibido parar
    F(rbox(.07, .07, .14, .01, 'iron').T((0, .53, ZJ + .13)), lathe([(-.012, 0), (-.012, .150), (.004, .150), (.006, .118)], 24, 'z', r=.002, mat='red').T((0, .53, ZJ + .215)), lathe([(.0055, .120), (.006, 0)], 24, 'z', mat='blue').T((0, .53, ZJ + .215)), *[rbox(.235, .030, .006, .002, 'red').T((0, .53, ZJ + .222), (0, 0, s * PI / 4)) for s in (-1, 1)])
    for s in (-1, 1): F(lean(.7, spring, .045, .011, .17, 4, 'red', 5).T((s * .86, .445, ZJ + .10)))

    # ================================================================ trasera: viga a franjas, pilotos y horquilla
    car.node('bumper_R', (0, .56, -2.40)); BP = lambda *m: car.add('bumper_R', 'paint', *m); B = lambda *m: car.add('bumper_R', 'trim', *m)
    BP(rbox(2.04, .20, .075, .014, 'paint').T((0, .555, -2.425))); B(*[rbox(.09, .12, .22, .010, 'iron').T((s * .45, .58, -2.31)) for s in (-1, 1)])
    for s in (-1, 1):
        for x, c, t in ((.93, 'red', .33), (.80, 'red', .33), (.67, 'orange', .66)): car.add('bumper_R', 'light', lamp(lathe([(0, .050), (.018, .043), (.026, 0)], 14, 'z', r=.008), c, t).T((s * x, .555, -2.468), (0, PI, 0))); B(lathe([(-.01, .060), (.010, .058), (.012, .050)], 14, 'z', mat='chrome').T((s * x, .555, -2.464), (0, PI, 0)))
        JL(lamp(rbox(.055, .20, .030, .010), 'red').T((s * .925, 1.17, -2.385)))
        # horquilla elevadora plegada
        B(rbox(.075, .42, .060, .010, 'steel').T((s * .56, .545, -2.655)), rbox(.075, .055, .10, .010, 'steel').T((s * .56, .735, -2.640)), rbox(.095, .10, .085, .010, 'senal').T((s * .56, .335, -2.625)))
    B(rbox(1.42, .085, .085, .012, 'darksteel').T((0, .335, -2.600)), rbox(.15, .13, .32, .012, 'darksteel').T((0, .345, -2.44)), rbox(.10, .30, .06, .010, 'iron').T((0, .44, -2.49)), tube([(0, .60, -2.44), (0, .385, -2.585)], .026, 8, 'chrome'))
    BP(liso(rbox(.36, .125, .014, .004, 'paint')).T((0, .765, -2.44))); B(rbox(.28, .16, .02, .005, 'iron').T((0, .73, -2.425)))

    # ================================================================ mecanica tras el panel, interior y agente
    J(cj(1.20, .30, .02, 'black').T((0, 1.17, 2.125)), *[cj(1.20, .02, .14, 'black').T((0, y, 2.19)) for y in (1.03, 1.31)], *[cj(.02, .29, .12, 'black').T((s * .59, 1.17, 2.18)) for s in (-1, 1)])
    J(rbox(.84, .20, .05, .010, 'steel').T((0, 1.145, 2.255)), rbox(.88, .045, .075, .012, 'cream').T((0, 1.262, 2.262)), *[cj(.82, .009, .012, 'cream').T((0, 1.062 + i * .021, 2.285)) for i in range(9 if hi else 0)], *[cj(.016, .20, .018, 'senal').T((x, 1.145, 2.286)) for x in (-.415, -.21, 0, .21, .415)], lathe([(0, .035), (.03, .035), (.035, 0)], 12, 'y', r=.004, mat='red').T((-.30, 1.27, 2.272)), tube(smooth_path([(.38, 1.262, 2.265), (.51, 1.24, 2.265), (.515, 1.07, 2.24)], .05, 2), .027, 8, 'red'), tube([(-.50, 1.06, 2.25), (-.50, 1.25, 2.25)], .040, 10, 'blue'))
    car.empty('engine', (0, 1.18, 2.24), (0, .8, .6))
    car.node('interior', (0, .9, 1.5)); I = lambda *m: car.add('interior', 'trim', *m)
    I(rbox(1.06, .02, 1.26, .004, 'black').T((0, .86, 1.48)), rbox(.36, .34, .95, .05, 'gray').T((0, 1.02, 1.42)), rbox(1.74, .40, .02, .004, 'cloth').T((0, 1.18, .885)))
    I(lean(.55, seat, 'leather', .50, .46, 'cream').T((.42, 1.00, 1.32)), lean(.55, seat, 'leather', .50, .46, 'cream').T((-.42, 1.00, 1.32)), lean(.7, dash, 1.66, 1.87, 2.10, 1.13, 1.365, 'darksteel', ((.42, 2),)))
    I(lean(.75, steering, .205, 'black', 2, 'chrome').T((.42, 1.435, 1.80), (-.95, 0, 0)))
    if hi: I(rbox(.13, .035, .19, .004, 'senal').T((.08, 1.385, 1.98), (0, .3, 0)), rbox(.12, .012, .18, .002, 'white').T((.08, 1.408, 1.98), (0, .3, 0)), tube([(.05, 1.42, 1.93), (.13, 1.425, 2.02)], .005, 4, 'red'), rbox(.22, .05, .16, .01, 'white').T((-.45, 1.39, 1.98), (0, -.2, 0)))
    car.node('driver', (.42, 1.13, 1.32)); car.add('driver', 'trim', lean(.74, figure, 'cepo', ((.165, .33, .46), (-.165, .33, .46)), look=('celeste', 'marino', 'skin', 'celeste', 'skin'), head=head_).T((.42, 1.115, 1.34), (0, 0, 0), .97))

    # ================================================================ ruedas: delante sencillas, detras gemelas de cubo hundido
    fr = lean(.92, wheel, RF, d.widthF, .235, style='steelie', col='cream', lip='steel', dish=.02, cap='red'); del fr['trim'][4], fr['trim'][1]   # freno: no se ve
    w2 = d.widthR / 2 - .004; re = lean(.92, wheel, RR, w2, .235, style='steelie', col='cream', lip='steel', dish=.085, cap='red'); o = d.widthR / 4 + .002; del re['trim'][4], re['trim'][1]
    re = {'tire': [m.T((o, 0, 0)) for m in re['tire']] + [lean(.56, tire, RR, w2, .235, 40).T((-o, 0, 0))], 'trim': [m.T((o, 0, 0)) for m in re['trim']] + [lathe([(-o + w2 * .4, .236), (-o - w2 * .4, .236), (-o - w2 * .4, 0)], 18, 'x', mat='darksteel', inv=True)]}
    wheels4(car, fr, re)
    for n in car.nodes.values(): n['o'] = np.round(n['o'] * 4096) / 4096


# matriculas-trofeo en la mampara: (x visto desde atras, y, giro); el texto lo pinta la decoracion
PLATES = ((-.62, 1.585, .05), (-.24, 1.575, -.07), (.16, 1.590, .03), (.58, 1.572, -.05), (-.44, 1.435, -.04), (-.04, 1.440, .06), (.38, 1.432, .02))


def guard(z, y, r, x0, x1, a0, a1, mat='black', th=.014, lip=.040):
    """Guardabarros: arco con ala doblada (lado izquierdo). Angulos desde el frente (0) por arriba hasta detras (pi)."""
    a = np.linspace(a1, a0, L.cnt(21, 8)); P = np.stack([0 * a, y + np.sin(a) * r, z + np.cos(a) * r], -1)
    return sweep(P, [(0, x0), (0, x1), (-lip, x1), (-lip, x1 - .012), (-th, x1 - .012), (-th, x0)], .004, up=(1, 0, 0), mat=mat)


def afina(f):
    """Redondea posicion (1/4 mm), normal y uv ya montadas: no se nota y el fichero comprimido baja un tercio."""
    def g(prims):
        o = f(prims)
        for m in o.values(): m.p = np.round(m.p * 4096) / 4096; m.n = np.round(nrm(m.n) * 1024) / 1024; m.uv = np.round(m.uv * 16384) / 16384
        return o
    return g


if __name__ == '__main__': L.finalize = afina(L.finalize); run('cepo', build)
