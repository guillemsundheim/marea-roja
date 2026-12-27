"""TRAMONTANA: compacto cuadrado de rallies de los 80, con aletas de cajon, aleron enorme y el asiento del copiloto vacio."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *
import carlib as L


def flare(zc, R, r, base, out, xb, xo, rad, seg, vents=()):
    """Aleta de cajon atornillada (lado izquierdo): contornos (z, y) abiertos por abajo, del pie trasero al delantero.
    xb: pegada a la carroceria; xo: cara exterior. vents: distancias fn(p) que se hunden."""
    B, _, _ = fillet(A(base, float), rad, [cnt(s) for s in seg], cnt(2)); O, T, _ = fillet(A(out, float), rad, [cnt(s) for s in seg], cnt(2)); n = len(O); b = .013
    nz = np.stack([-T[:, 1], T[:, 0]], -1); nz *= np.sign(((O - [zc, R]) * nz).sum(1).mean())      # normal 2D hacia fuera
    P3 = lambda q, x: np.stack([np.full(n, x), q[:, 1], q[:, 0]], -1); I = O - nz * b
    a = np.arctan2(I[:, 1] - R, I[:, 0] - zc); C_ = np.where((I[:, 1] > R)[:, None], np.stack([zc + np.cos(a) * r, R + np.sin(a) * r], -1), np.stack([zc + np.sign(I[:, 0] - zc) * r, I[:, 1]], -1))
    d3 = P3(O, xo - b) - P3(B, xb); t3 = np.stack([0 * T[:, 0], T[:, 1], T[:, 0]], -1); n1 = nrm(np.cross(d3, t3)); n1 *= np.sign((n1[:, 1] * nz[:, 1] + n1[:, 2] * nz[:, 0]).sum()); X = np.tile([1., 0, 0], (n, 1))
    mid = (P3(B, xb) + P3(O, xo - b)) / 2; ms = [grid(np.stack([P3(B, xb), mid, P3(O, xo - b)]), np.stack([n1] * 3)), grid(np.stack([P3(O, xo - b), P3(I, xo)]), np.stack([n1, X]))]; ms[1].m[:, 2] = .75
    ms.append(grid(np.stack([P3(I, xo), P3((I + C_) / 2, xo + .004), P3(C_, xo)]), np.stack([X] * 3)))
    ci = nrm(A([zc, R]) - C_); ci[C_[:, 1] <= R] = nrm(ci[C_[:, 1] <= R] * [1, 0]); nc = np.stack([0 * a, ci[:, 1], ci[:, 0]], -1); e = P3(C_, xo) + nc * .012 - X * .012   # labio
    ms.append(grid(np.stack([P3(C_, xo), P3(C_, xo) + nc * .008 - X * .003, e, e - X * .10]), nrm(np.stack([X, X * .6 + nc * .8, nc, nc])))); ms[-1].m[:, 2] = np.repeat([.7, .9, .7, 0], n); ms[-1].c[3 * n:] = .05
    m = join(ms).mat('paint'); m = join([m])
    bk = []
    for fn in vents: m, k = recess_fn(m, fn, .05, .042, r=.006, mat='void', wear=.6); bk.append(k)
    return m, join(bk) if bk else None


def sq(m, hx, hy, k=9.):
    """Convierte una pieza torneada de radio 1 en rectangular redondeada (conserva el uv polar que pide el faro)."""
    o = m.copy(); r = np.hypot(o.p[:, 0], o.p[:, 1]); u = o.p[:, :2] / np.maximum(r, 1e-6)[:, None]; f = np.maximum(np.abs(u[:, 0])**k + np.abs(u[:, 1])**k, 1e-3)**(-1 / k)
    o.p[:, 0] *= f * hx; o.p[:, 1] *= f * hy
    return o


def bars(poly, step, ang):
    """Segmentos paralelos recortados a un poligono convexo 2D."""
    v = A(poly, float); d = A([math.cos(ang), math.sin(ang)]); n = A([-d[1], d[0]]); h = v @ n; out = []
    for t in np.arange(h.min() + step * .6, h.max() - step * .2, step):
        c = []
        for i in range(len(v)):
            a, b = v[i - 1], v[i]; ha, hb = a @ n - t, b @ n - t
            if ha * hb < 0: c.append(a + (b - a) * ha / (ha - hb))
        if len(c) == 2 and np.linalg.norm(c[0] - c[1]) > .03: out.append(c)
    return out


def rita(hy):
    """Casco jet blanco con franja azul, gafas, micro, chicle y coleta al viento."""
    hb = ball(.122, .138, .142, 22, 'white').T((0, hy + .022, -.006))
    face = lambda p: np.maximum.reduce([p[:, 1] - hy - .052, .035 - p[:, 2], np.abs(p[:, 0]) - .092]); V = refine(hb, face(hb.p), .018)
    sh = clip(V, np.maximum(-face(V.p), hy - .085 - V.p[:, 1])); st = lambda p: np.abs(p[:, 0]) - .026; S = refine(sh, st(sh.p), .03)
    H = [sh, clip(S, st(S.p)).off(.0025).mat('blue'), loop_tube(sh, .006, 5, 0, .001, 'black')]
    H += [soft(.20, .020, .085, .6, 10, 'blue').T((0, hy + .072, .120), (.22, 0, 0)), soft(.158, .060, .045, .5, 12, 'black').T((0, hy + .016, .086)), soft(.138, .044, .020, .6, 12, 'gloss').T((0, hy + .016, .108))]    # visera y gafas
    for s in (-1, 1): H.append(lathe([(0, .036), (.012, .034), (.016, .02), (.016, 0)], 12, 'x', r=.003, mat='yellow' if s > 0 else 'red').T((s * .118, hy + .0, -.002), (0, 0 if s > 0 else PI, 0)))
    H += [tube(smooth_path([(.120, hy - .03, .02), (.112, hy - .075, .085), (.040, hy - .070, .122)], .03, 3), .0045, 5, 'black'), ball(.013, mat='black', seg=7).T((.034, hy - .068, .124)), ball(.031, seg=12, mat='pink').T((-.004, hy - .046, .136)), soft(.044, .016, .02, .8, 8, 'red').T((0, hy - .046, .103))]
    # coleta: sale por debajo del casco y la levanta el viento
    t = np.linspace(0, 1, 9); P = np.stack([-.02 - .10 * t - .03 * np.sin(t * 5), hy - .085 - .02 * np.sin(t * 3.2) - .05 * t, -.115 - .27 * t], -1); H += [tube(P, .040 * np.sqrt(np.sin(np.clip(t * .82 + .16, 0, 1) * PI)) + .004, 8, 'gloss'), torus(.030, .010, 10, 5, 'z', 'red').T(P[1] + [0, 0, .005])]
    # parches y cremallera del mono
    H += [rbox(.010, .30, .008, .002, 'yellow').T((0, .27, .108)), rbox(.075, .045, .010, .003, 'white').T((-.088, .375, .094), (-.10, -.15, 0)), rbox(.055, .030, .010, .003, 'red').T((.090, .375, .094), (-.10, .15, 0))]
    return H


def suelda(m):
    """Une vertices repetidos (misma posicion, normal y desgaste)."""
    _, i, inv = np.unique(np.round(np.c_[m.p * 1e4, m.n * 50, m.c[:, :1] * 50, m.m[:, 2:3] * 50]).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return Mesh(m.p[i], m.n[i], inv.reshape(-1)[m.f], m.c[i], m.m[i], m.uv[i]).fix()


def knob(sx, sy, sz, k=.74):
    """Taco de neumatico de 8 vertices."""
    P = A([(x * sx / 2 * (k if z else 1), y * sy / 2 * (k if z else 1), z * sz - sz / 2) for z in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); F = [(4, 5, 6), (4, 6, 7)] + [t for i in range(4) for j in [(i + 1) % 4] for t in ((i, j, j + 4), (i, j + 4, i + 4))]
    return Mesh(P, nrm(P * [1 / sx, 1 / sy, 0] + [0, 0, .25]) , F).fix().mat('rubber')


def turbo4():
    """Cuatro en linea con turbo: tapa roja, trompetas y codos. Origen: centro del bloque, transversal en X."""
    ms = [rbox(.52, .30, .24, .02, 'iron').T((0, -.06, 0)), rbox(.50, .10, .22, .018, 'alu').T((0, .13, 0)), rbox(.48, .055, .16, .02, 'red').T((0, .205, 0)), rbox(.44, .012, .05, .004, 'gloss').T((0, .235, 0))]
    for i in range(4):
        x = (i - 1.5) * .115; ms += [tube(smooth_path([(x, .12, .10), (x, .14, .17), (x, .10, .24)], .04, 2), .022, 7, 'alu'), lathe([(0, .024), (.05, .028), (.075, .042), (.076, .036), (.03, .02)], 12, 'z', r=.002, mat='chrome').T((x, .10, .235)),
                                         tube(smooth_path([(x, .10, -.10), (x, .08, -.17), (x * .5 + .06, .0, -.20)], .04, 2), .019, 6, 'copper'), tube([(x, .235, 0), (x, .27, 0), (x + .03, .28, -.05)], .006, 4, 'blue', caps=False)]
    ms += [lathe([(-.05, .0), (-.05, .055), (-.02, .085), (.02, .085), (.05, .055), (.05, .035), (.09, .035), (.09, 0)], 16, 'x', r=.012, arc=2, mat='alu').T((.12, .02, -.22)), tube(smooth_path([(.20, .02, -.22), (.34, .02, -.20), (.36, .10, .05), (.33, .16, .24)], .08, 4), .034, 9, 'blue'), torus(.036, .007, 10, 4, 'x', 'steel').T((.215, .02, -.22)),
           rbox(.16, .15, .20, .012, 'gloss').T((-.40, .02, .02)), rbox(.05, .02, .03, .004, 'red').T((-.44, .10, .05)), rbox(.05, .02, .03, .004, 'steel').T((-.36, .10, .05)), lathe([(0, .055), (.16, .055), (.17, .03), (.19, .03), (.19, 0)], 14, 'y', r=.006, mat='yellow').T((.42, -.02, -.02))]
    return join(ms)


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; R = d.radiusF; AF = R + .058
    E0, E1 = -1.84, 1.80; J = lambda *m: car.add('body', 'trim', *m); PT = lambda *m: car.add('body', 'paint', *m); LI = lambda n, *m: car.add(n, 'light', *m)
    # ---- caja: costados planos con dos filos, capo con abultamiento
    lines = [
        ([(E0, .66), (E1, .62)], [(E0, .29), (-1.2, .225), (1.2, .225), (E1, .27)]),
        ([(E0, .755), (0, .785), (E1, .735)], [(E0, .305), (-1.2, .24), (1.2, .24), (E1, .285)]),
        ([(E0, .785), (0, .812), (E1, .765)], [(E0, .43), (E1, .42)]),
        ([(E0, .80), (0, .828), (1.0, .825), (E1, .775)], [(E0, .675), (E1, .645)]),
        ([(E0, .775), (-1.2, .80), (.7, .80), (E1, .752)], [(E0, .888), (-1.0, .886), (.7, .872), (1.2, .85), (E1, .795)]),
        ([(E0, .74), (.7, .765), (E1, .717)], [(E0, .904), (-1.0, .902), (.7, .888), (1.2, .866), (E1, .809)]),
        ([(E0, .45), (.7, .45), (E1, .43)], [(E0, .909), (.7, .899), (1.2, .876), (E1, .817)]),
        ([(E0, .40), (.7, .41), (E1, .39)], [(E0, .910), (.7, .902), (.95, .912), (1.2, .900), (E1, .838)]),
        (0, [(E0, .912), (.7, .905), (.95, .918), (1.2, .906), (E1, .842)]),
    ]
    shell = loft(stations(E0, E1, .17), lines, [0, .03, .2, .006, .014, .016, .02, .02, .9], [0, 1, 1, 1, 0, 2, 0, 2, 0], [1] * 9, ends=(.028, .028), cap_rows=3)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); we = sstep(1.45, 1.82, z); wr = sstep(-1.50, -1.86, z)
        z = z + we * (.13 * (y - .50) - .055 * (ax / .8)**2.6) + wr * (.31 * np.maximum(y - .56, 0) + .045 * (ax / .8)**2.6)
        return np.stack([x, y, z], 1)
    shell = warp(shell, W).mat('paint')

    # ---- cabina de tres puertas con porton casi vertical
    base = [(0, .875, .85), (.735, .865, .67), (.745, .88, -1.62), (0, .885, -1.725), (-.745, .88, -1.62), (-.735, .865, .67)]
    roof = [(0, 1.310, .33), (.610, 1.292, .22), (.610, 1.292, -1.34), (0, 1.304, -1.41), (-.610, 1.292, -1.34), (-.610, 1.292, .22)]
    WQ = [(-.585, .925), (-.585, 1.235), (-1.17, 1.232), (-1.36, .932)]
    windows = lambda p, n: dict(windshield=np.maximum(sd_poly(front(p), [(-.665, .918), (.665, .918), (.555, 1.222), (-.555, 1.222)], .035), (.22 - n[:, 2]) * .4),
                                rear=np.maximum(sd_poly(front(p), [(-.525, .945), (.525, .945), (.465, 1.20), (-.465, 1.20)], .035), (.25 + n[:, 2]) * .4),
                                L=np.maximum(sd_poly(side(p), [(.555, .910), (.195, 1.243), (-.465, 1.243), (-.465, .910)], .035), (.35 - np.abs(n[:, 0])) * .3),
                                QL=np.maximum(sd_poly(side(p), WQ, .035), (.35 - np.abs(n[:, 0])) * .3))
    c0, h0 = L.clip, L.greenhouse; L.clip = lambda m, d, snap=.08: c0(m, d, snap)      # ventanas con el contorno exacto
    def casa(*a, **k):      # el pilar central es mas estrecho que los triangulos: se afina con la distancia real en cada pasada
        m = h0(*a, **k)
        for t in (.12, .08, .05):
            dw = np.minimum.reduce(list(windows(m.p, m.n).values())); m = refine(m, np.where(((np.abs(m.p[:, 2] + .545) < .19) | (np.abs(m.p[:, 2] - .48) < .13) & (m.p[:, 1] < 1.0)) & (np.abs(m.p[:, 0]) > .5), dw, 9.), t * max(L.Q, .3))
        return m
    L.greenhouse = casa
    g = lean(.95, cabin, car, base, roof, [9, .06, .065, 9, .065, .06], [3, 6, 3, 3, 6, 3], windows, tint='black', trim_r=.0085, arc=2, crown=.034, roof_r=.045, belly=.004, rows=2, roof_rows=3); L.clip, L.greenhouse = c0, h0
    # porton: corta a la vez la cabina y la cola
    hat = lambda p: np.maximum(sd_poly(front(p), [(-.53, .555), (.53, .555), (.53, .86), (.592, .925), (.533, 1.252), (-.533, 1.252), (-.592, .925), (-.53, .86)], .025), p[:, 2] + 1.15)
    bv = bvh_of(shell); pil = join(car.nodes['body']['prims'].pop('paint')); bur = lambda q: (lambda h: h[1] - q[1] - .002 if h is not None else -1.)(ray(bv, (q[0], q[1] + .6, q[2]), (0, -1, 0))[0]) if q[1] < .97 else -1.
    pil = clip(pil, A([bur(q) for q in pil.p]))      # sin el pie enterrado: ensuciaba la oclusion
    anillo = lambda m, d: suelda(join([clip(m, d, 0.), clip(m, -d, 0.)]))      # corta un anillo de vertices sin separar piezas
    pil = anillo(pil, np.minimum.reduce(list(windows(pil.p, pil.n).values())) - .013); pil = anillo(pil, A([bur(q) for q in pil.p]) + .014)      # la sombra de las gomas no pasa de ahi
    pil, t1 = cut_fn(pil, hat, .006, .004, .025, .12, .6)
    wr = lambda m: windows(m.p, m.n)['rear']; k = clip(g, wr(g) - .034); k = refine(k, wr(k), .1); k = clip(k, -wr(k) - .002).off(-.030).mat('black'); J(k, k.flip(.004))   # marco interior: sujeta la luneta si falta el porton
    # goma de union cabina-carroceria; el tramo del porton se va con el
    pts = []
    for a, r in zip(*(fillet(A(q, float), [9, .06, .065, 9, .065, .06], cnt(6), cnt(3), True)[0] for q in (base, roof))):
        prev = a
        for t in np.linspace(.4, -.12, 50):
            q = a + (r - a) * t; h, _ = ray(bv, (q[0], q[1] + .6, q[2]), (0, -1, 0))
            if h is not None and q[1] <= h[1]: prev = q; break
        pts.append(prev)
    pts = A(pts); i0 = int(np.argmin(np.abs(pts[:, 0]) + 9 * (pts[:, 2] > 0))); pts = np.roll(pts, -i0, 0); inh = (np.abs(pts[:, 0]) < .56) & (pts[:, 2] < -1.4); a_ = np.nonzero(~inh)[0]
    J(tube(pts[a_[0]:a_[-1] + 1], .009, 5, 'rubber')); tr_seal = tube(np.concatenate([pts[a_[-1] + 1:], pts[:a_[0]]]), .009, 5, 'rubber')

    # ---- recortes de la caja
    shell = clip(shell, -np.maximum(sd_poly(top(shell.p), [(a[0] * .955, (a[2] + .4) * .965 - .4) for a in base]), .6 - shell.p[:, 1])); shell = join([shell, flange(shell, .004, .04, .3)])
    for az in (ZF, ZR): shell = clip(shell, -np.maximum(np.minimum(sd_circle(side(shell.p), (az, R), AF + .025), sd_box(side(shell.p), (az, R - .3), AF + .025, .3)), .55 - np.abs(shell.p[:, 0])))   # lo tapa la aleta
    shell, t2 = cut_fn(shell, hat, .006, .004, .025, .12, .6)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.665, .79), (0, .93), (.665, .79), (.625, 1.735), (-.625, 1.735)], .03), .7 - p[:, 1]), .006, .004, .025, .12, .6)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.61, 1.2), (.64, .78), (.64, .285), (-.40, .285), (-.47, .42), (-.495, 1.2)], .035), .4 - np.abs(p[:, 0])), .006, .004, .03, .12, .6)
    band = lambda p: np.maximum(sd_box(front(p), (0, .652), .715, .078, .02), 1.6 - p[:, 2]); L.clip = lambda m, d, snap=.05: c0(m, d, snap); shell, bk = recess_fn(shell, band, .075, .09, r=.008, mat='void', wear=.5); L.clip = c0; J(bk)      # franja negra de faros (sin ajuste: abria la junta de la chapa)
    tl = lambda p: np.maximum(sd_box(np.stack([np.abs(p[:, 0]), p[:, 1]], 1), (.655, .705), .098, .118, .015), p[:, 2] + 1.6); shell, tb = recess_fn(shell, tl, .04, .075, r=.006, mat='black', wear=.4); J(tb)
    rad = lambda p: np.maximum(sd_box(front(p), (0, .405), .47, .085, .02), 1.6 - p[:, 2]); shell, bk = recess_fn(shell, rad, .05, .10, r=.006, mat='iron', wear=.5); J(bk)     # hueco del radiador, detras del paragolpes
    limpia = lambda m: m.m.__setitem__((slice(None), 2), np.where((m.m[:, 2] > .2) & (m.m[:, 2] < .5), .16, m.m[:, 2]))      # el desgaste se queda en el canto
    for m in (shell, pil, t1, t2, hood, doors): limpia(m)
    PT(shell, pil)
    # boquete en la puerta del copiloto, con la chapa abierta hacia fuera
    HZ, HY = .375, .615; na = 13; ha = np.arange(na) / na * 2 * PI; hr = A([.115, .085, .125, .075, .11, .13, .08, .12, .09, .125, .08, .105, .075]); star = [(HZ + math.cos(a) * r * 1.15, HY + math.sin(a) * r) for a, r in zip(ha, hr)]
    hole = lambda p: np.maximum(sd_poly(side(p), star), p[:, 0]); doors = refine(doors, hole(doors.p), .04); doors = clip(doors, -hole(doors.p)); doors = join([doors, flange(doors, .003, .012, 1.)])
    add_doors(car, doors, (.82, .58, .60), 'black', (.80, -.36), None, .045, False)
    add_panel(car, 'trunk', join([t1, t2]), (0, 1.25, -1.38)); add_panel(car, 'hood', hood, (0, .90, .85)); car.add('trunk', 'trim', tr_seal)
    sd = bvh_of(shell, doors); pet = []
    for i in range(na):   # petalos de chapa
        a0, a1 = ha[i], ha[(i + 1) % na]; q = [A([HZ + math.cos(a) * r * 1.15, HY + math.sin(a) * r]) for a, r in ((a0, hr[i]), (a1, hr[(i + 1) % na]))]; am = a0 + PI / na; tip = A([HZ + math.cos(am) * .165, HY + math.sin(am) * .15]) + rng.normal(0, .012, 2); o = .045 + .035 * rng.random()
        xx = [ray(sd, (-1.6, w[1], w[0] + math.cos(am) * .01), (1, 0, 0))[0] for w in q]; xs_ = min(x[0] if x is not None else -.82 for x in xx); P = A([(xs_ - .002, q[0][1], q[0][0]), (xs_ - .002, q[1][1], q[1][0]), (xs_ - o, tip[1], tip[0])]); nn = nrm(np.cross(P[1] - P[0], P[2] - P[0])); nn = nn if nn[0] < 0 else -nn
        m = Mesh(P, np.tile(nn, (3, 1)), [(0, 1, 2)]).fix().mat('steel'); m.m[:, 2] = [.4, .4, 1]; pet += [m, m.flip(.002)]
    car.add('door_R', 'trim', *pet)

    # ---- aletas de cajon
    f1 = lambda p: np.maximum.reduce([sd_box(front(p), (.872, .50), .045, .165, .012), p[:, 2] - .82])                    # salida tras la rueda delantera
    f2 = lambda p: np.maximum.reduce([sd_box(front(p), (.872, .52), .045, .185, .012), -.70 - p[:, 2]])                    # toma ante la trasera
    f3 = lambda p: np.maximum.reduce([sd_box(front(p), (.872, .63), .045, .075, .012), p[:, 2] + 1.68])                    # salida de atras
    fl, bk = flare(ZF, R, AF, [(.70, .20), (.715, .69), (.84, .845), (1.60, .825), (1.80, .68), (1.815, .20)], [(.765, .20), (.785, .67), (.885, .800), (1.575, .790), (1.755, .655), (1.775, .20)], .765, .972, [0, .06, .05, .05, .06, 0], [2, 2, 7, 2, 2], (f1,)); PT(fl.both()); J(bk.both())
    fl, bk = flare(ZR, R, AF, [(-1.80, .28), (-1.795, .72), (-1.68, .872), (-.80, .872), (-.575, .70), (-.545, .20)], [(-1.755, .28), (-1.745, .70), (-1.645, .825), (-.835, .825), (-.655, .68), (-.625, .20)], .765, .978, [0, .06, .05, .05, .06, 0], [2, 2, 7, 2, 2], (f2, f3)); PT(fl.both()); J(bk.both())
    for y in np.linspace(.375, .635, 5): PT(rbox(.105, .010, .035, .003, 'paint').T((.872, y, .745), (.5, -.35, 0)).both())
    for y in np.linspace(.36, .68, 5): J(rbox(.10, .010, .04, .003, 'gunmetal').T((.872, y, -.605), (-.3, .30, 0)).both())
    for y in (.590, .630, .670): J(rbox(.10, .009, .03, .003, 'gunmetal').T((.872, y, -1.765), (.4, .2, 0)).both())
    if hi:   # tornillos y rendijas sobre las aletas
        for zc, xo in ((ZF, .972), (ZR, .978)):
            for a in np.linspace(.42, PI - .42, 7): J(rivet(.010, 'steel').M(basis([1, 0, 0]), (xo + .001, R + math.sin(a) * (AF + .030), zc + math.cos(a) * (AF + .030))).both())
        for i in range(5): J(rbox(.085, .006, .022, .002, 'void').T((.875, .8205, ZF - .20 + i * .075), (0, 0, -.20)).both())
    # faldones con la quilla
    PT(sweep([(0, 0, .84), (0, 0, .15), (0, 0, -.70)], [(.70, .315), (.90, .305), (.940, .285), (.945, .170), (.925, .150), (.70, .150)], .010, mat='paint', arc=2).both()); J(sweep([(0, 0, .80), (0, 0, -.66)], [(.80, .150), (.965, .152), (.968, .140), (.80, .132)], .002, mat='gunmetal').both())

    # ---- frente: faros, parrilla y parrilla de cuatro auxiliares sobre el capo
    sv = bvh_of(shell, hood); fz = lambda x, y: (lambda h: h[2] if h is not None else 1.84)(ray(sv, (x, y, 5), (0, 0, -1))[0]); ty = lambda x, z: (lambda h: h[1] if h is not None else .85)(ray(sv, (x, 3, z), (0, -1, 0))[0])
    zb = fz(.45, .78) - .012
    for s in (-1, 1):
        x = s * .555; z = fz(x, .77) - .018; Rm = euler((-.05, s * .10, 0)); pos = A([x, .652, z])
        J(*[sq(m, .128, .066).M(Rm, pos) for m in (lathe([(-.05, 1.06), (.006, 1.05), (.010, .99), (-.004, .94)], 24, 'z', r=.003, mat='chrome'), lathe([(-.045, 0), (-.040, .5), (-.004, .95)], 20, 'z', r=.01, mat='chrome', inv=True))])
        LI('body', sq(lathe([(.000, .95), (.012, .72), (.020, .38), (.022, 0)], 24, 'z', r=.02, mat='white'), .128, .066).mat('white', type=0).M(Rm, pos)); car.empty('headlight_' + ('L' if s > 0 else 'R'), pos + [0, 0, .04])
        J(plate([(-.155, .040), (.150, .018), (.160, .062), (.05, .095), (-.150, .088)], .050, .006, 'iron', r=.008).T(scale=(s, 1, 1)).fix().M(Rm, pos + [0, 0, .030]))   # ceja de chapa
        LI('body', lamp(rbox(.055, .110, .05, .010), 'orange', .66).T((s * .735, .652, fz(s * .70, .77) - .035), (0, s * .55, 0)))
    for i in range(4): J(rbox(.80, .012, .03, .003, 'gunmetal').T((0, .600 + i * .034, fz(0, .77) - .045), (.3, 0, 0)))
    HD = lambda *m: car.add('hood', 'trim', *m)
    car.add('hood', 'paint', sweep([(.485, 0, 0), (0, 0, 0), (-.485, 0, 0)], [(-1.44, .84), (-1.70, .955), (-1.79, .955), (-1.815, .930), (-1.815, .775), (-1.70, .76), (-1.44, .80)], .012, mat='paint', arc=2)); HD(rbox(.93, .155, .02, .006, 'black').T((0, .855, 1.815)))
    for i in range(4):
        x = (i - 1.5) * .236; z = 1.838; HD(lathe([(-.03, .094), (.030, .102), (.052, .104), (.056, .098), (.050, .092)], 22, 'z', r=.004, mat='chrome').T((x, .857, z)))
        if i in (1, 2): car.add('hood', 'light', lamp(lathe([(.044, .094), (.058, .066), (.066, .034), (.068, 0)], 20, 'z', r=.03), 'yellow', .66).T((x, .857, z))); HD(*[rbox(.19, .006, .006, .002, 'black').T((x, .857 + q * .034, z + .072)) for q in (-1, 0, 1)])
        else: HD(lathe([(.040, .095), (.064, .092), (.074, .060), (.077, 0)], 20, 'z', r=.008, arc=2, mat='yellow').T((x, .857, z)), *[rbox(.165, .024, .004, .001, 'black').T((x, .857, z + .0775), (0, 0, q * PI / 4)) for q in (-1, 1)])     # tapas amarillas con cinta
    if hi:
        for s in (-1, 1):
            for i in range(6):   # persianas del capo
                z = .985 + i * .072; y = ty(s * .535, z); HD(rbox(.150, .004, .046, .001, 'void').T((s * .535, y + .002, z), (.08, 0, 0))); car.add('hood', 'paint', rbox(.158, .008, .050, .003, 'paint').T((s * .535, y + .013, z - .006), (-.24, 0, 0)))
            for x, z in ((.545, 1.66), (.58, .87)): y = ty(s * x, z); HD(lathe([(0, .026), (.005, .024), (.007, .008), (.026, .007), (.030, 0)], 10, 'y', mat='chrome').T((s * x, y, z)), tube([(s * x - .026, y + .020, z), (s * x + .026, y + .020, z)], .003, 4, 'red'))
            gv = bvh_of(g); w = [ray(gv, (x, y, 3), (0, 0, -1))[0] for x, y in ((s * .12 - .06, .932), (s * .12 + .17, 1.02), (s * .12 + .33, 1.085))]; J(tube([q + [0, .006, .012] for q in w], .006, 5, 'black'), tube([w[0] + [0, .004, .010], w[0] + [0, -.045, .045]], .009, 5, 'black'))      # limpias

    # ---- paragolpes delantero: faldon profundo, defensa con pinchos y panel de curva arrancado
    car.node('bumper_F', (0, .33, 1.86)); F = lambda *m: car.add('bumper_F', 'trim', *m)
    pth = smooth_path([(-.955, 0, 1.775), (-.950, 0, 1.850), (-.845, 0, 1.925), (0, 0, 1.965), (.845, 0, 1.925), (.950, 0, 1.850), (.955, 0, 1.775)], .03, 2); pth = np.concatenate([[a + (b - a) * t for t in np.arange(k) / k] for a, b in zip(pth[:-1], pth[1:]) for k in [max(1, int(np.linalg.norm(b - a) / .30))]] + [pth[-1:]])
    dam = sweep(pth, [(-.16, .515), (-.012, .515), (.0, .50), (.006, .385), (-.014, .365), (-.022, .185), (.012, .155), (-.16, .155)], .005, mat='paint', arc=1)
    for fn in (lambda p: np.maximum(sd_box(front(p), (0, .275), .385, .062, .02), 1.8 - p[:, 2]), lambda p: np.maximum(sd_box(np.stack([np.abs(p[:, 0]), p[:, 1]], 1), (.600, .275), .115, .055, .02), 1.8 - p[:, 2])):
        dam, bk = recess_fn(dam, fn, .07, .085, r=.007, mat='void', wear=.7); F(bk)
    car.add('bumper_F', 'paint', dam); F(sweep(pth, [(-.10, .152), (.045, .150), (.050, .140), (-.10, .134)], .002, mat='gunmetal'))
    for i in range(3): F(rbox(.76, .008, .03, .002, 'iron').T((0, .245 + i * .03, 1.925), (.3, 0, 0)))
    T_ = lambda p, r=.026, m='darksteel', b=.07: tube(smooth_path(p, b, 4), r, 9, m)
    F(T_([(.385, .31, 1.90), (.385, .325, 2.015), (.36, .735, 2.035), (-.36, .735, 2.035), (-.385, .325, 2.015), (-.385, .31, 1.90)]), T_([(.93, .455, 1.86), (.90, .450, 2.000), (.40, .445, 2.040), (-.40, .445, 2.040), (-.90, .450, 2.000), (-.93, .455, 1.86)]))
    for s in (-1, 1):
        F(tube([(s * .372, .60, 2.025), (s * .46, .60, 1.86)], .017, 7, 'darksteel'), T_([(s * .72, .452, 2.018), (s * .72, .575, 2.018), (s * .84, .575, 1.985), (s * .84, .452, 2.004)], .017, 'darksteel', .04))
        for x in (.50, .635, .78): F(spike(.15, .024, 8, 'steel').M(basis([s * (x - .4) * .5, 0, 1]), [s * x, .449, 2.052 - (x - .4) * .085]))
        for x in (.12, .28): F(spike(.10, .018, 7, 'steel').M(basis([s * .1, .35, 1]), [s * x, .742, 2.052]))
        if hi: F(*[torus(.029, .007, 9, 4, 'y', 'iron').T((s * .373, y, 2.03)) for y in (.40, .50)])
    F(tube(smooth_path([(-.47, .345, 1.93), (-.47, .335, 2.045), (-.55, .335, 2.045), (-.55, .345, 1.93)], .035, 3), .014, 7, 'red'))    # gancho de remolque
    # panel direccional de curva, abollado, atado a la defensa
    sg = [plate([(-.335, -.105), (.335, -.105), (.335, .105), (-.335, .105)], .010, .003, 'yellow', r=.02)] + [plate([(-.07, -.092), (0, -.092), (.065, 0), (0, .092), (-.07, .092), (-.005, 0)], .003, .001, 'gloss').T((-.235 + i * .158, 0, .0065)) for i in range(4)] + [bolt(.011, .008, 'steel').T((x, y, .006)) for x in (-.31, .31) for y in (-.08, .08)]
    sg = join(sg); sg = refine(sg, sg.p[:, 0] * 0 + .02, .10); B1 = lambda p: np.stack([p[:, 0], p[:, 1], p[:, 2] - .035 * (p[:, 0] / .33)**2 + .020 * np.sin(p[:, 0] * 11 + p[:, 1] * 9)], 1)
    F(warp(sg, B1).T((.015, .590, 2.082), (-.03, 0, -.10)), *[torus(.031, .006, 9, 4, 'z', 'steel').T((s * .30, .590 - s * .03, 2.05), (0, PI / 2, 0)) for s in (-1, 1)])

    # ---- zaga: pilotos, paragolpes, escape central y ganchos
    zr_ = lambda x, y: (lambda h: h[2] if h is not None else -1.80)(ray(bvh_t, (x, y, -5), (0, 0, 1))[0]); bvh_t = bvh_of(join([t1, t2]), shell, tb)
    for s in (-1, 1):
        for i in range(3):
            for j in range(2): x = s * (.608 + j * .094); y = .782 - i * .077; c, t = (('red', .33), ('orange', .66) if j else ('red', .33), ('red', .33) if j else ('white', .66))[i]; LI('body', lamp(rbox(.086, .068, .045, .009), c, t).T((x, y, zr_(x, y) - .012), (-.30 if y > .6 else 0, -s * .10, 0)))
    car.node('bumper_R', (0, .42, -1.86)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    pr = smooth_path([(.955, 0, -1.735), (.950, 0, -1.825), (.870, 0, -1.895), (0, 0, -1.930), (-.870, 0, -1.895), (-.950, 0, -1.825), (-.955, 0, -1.735)], .03, 2); pr = np.concatenate([[a + (b - a) * t for t in np.arange(k) / k] for a, b in zip(pr[:-1], pr[1:]) for k in [max(1, int(np.linalg.norm(b - a) / .30))]] + [pr[-1:]])
    rb = sweep(pr, [(-.14, .540), (-.012, .540), (.0, .525), (.004, .455), (-.012, .445), (-.012, .425), (.004, .415), (-.004, .285), (-.14, .285)], .005, mat='paint', arc=1)
    nt = lambda p: np.maximum(sd_box(front(p), (0, .27), .125, .185, .06), p[:, 2] + 1.6); rb = refine(rb, nt(rb.p), .09); rb = clip(rb, -nt(rb.p)); car.add('bumper_R', 'paint', rb, flange(rb, .007, .05, .8))
    for i in range(6): B(plate([(-.16, 0), (.12, .0), (.12, .16), (.03, .16)], .010, .003, 'gunmetal').T(((-.62, -.44, -.26, .26, .44, .62)[i], .150, -1.80), (0, PI / 2, 0)))
    B(sweep([(.72, 0, 0), (-.72, 0, 0)], [(1.60, .19), (1.90, .295), (1.905, .28), (1.60, .175)], .003, mat='gunmetal'), tube(smooth_path([(.43, .34, -1.90), (.43, .33, -2.00), (.52, .33, -2.00), (.52, .34, -1.90)], .035, 3), .014, 7, 'red'))
    for s in (-1, 1): B(spike(.12, .022, 8, 'steel').M(basis([s * .35, 0, -1]), [s * .74, .47, -1.905]), rbox(.07, .07, .22, .01, 'iron').T((s * .42, .44, -1.76)))
    ex = [(0, .30, -.9), (0, .30, -1.45), (0, .355, -1.62), (0, .355, -2.05)]; J(tube(smooth_path(ex, .08, 4), .080, 18, 'copper', hollow=True), lathe([(-.03, .082), (-.03, .094), (.045, .098), (.052, .092), (.052, .080)], 22, 'z', r=.004, mat='darksteel').T((0, .355, -2.05)), torus(.084, .008, 16, 5, 'z', 'iron').T((0, .355, -1.90))); car.empty('exhaust_L', (0, .355, -2.06), (0, 0, -1))
    B(plate([(-.19, .0), (-.15, .115), (.15, .115), (.19, .0), (.13, .0), (.105, .062), (-.105, .062), (-.13, .0)], .010, .003, 'steel', r=.012).T((0, .385, -1.945)), *[rivet(.010, 'steel').T((x, .478, -1.951), (0, PI, 0)) for x in (-.11, 0, .11)])
    J(soft(.52, .17, .30, .35, 14, 'iron').T((0, .33, -1.62)), rbox(1.30, .10, .05, .01, 'iron').T((0, .44, -1.80)), rbox(1.44, .30, .02, .004, 'black').T((0, .42, -1.775)))
    for s in (-1, 1):   # faldillas rojas
        for z, y0, x, w in ((ZF - AF - .055, .10, .84, .27), (ZR - AF - .055, .075, .845, .29)): J(rbox(w, .30, .012, .004, 'red').T((s * x, y0 + .15, z), (.12 if z > 0 else .10, 0, 0)), rbox(w, .025, .022, .004, 'steel').T((s * x, y0 + .285, z + .025)))

    # ---- aleron de dos planos sobre el porton
    TR = lambda m, *x: car.add('trunk', m, *x); ws = np.linspace(.79, -.79, 5); wp = np.stack([ws, np.full(5, 1.352), np.full(5, -1.605)], 1)
    TR('paint', sweep(wp, [(-.205, -.004), (-.17, .014), (-.08, .028), (.05, .024), (.150, .046), (.152, .034), (.05, .002), (-.08, -.012), (-.19, -.016)], .004, mat='paint'), sweep(wp, [(.148, .060), (.236, .172), (.248, .170), (.166, .048)], .003, mat='paint'))
    for s in (-1, 1):
        TR('paint', plate([(1.355, 1.290), (1.355, 1.385), (1.45, 1.455), (1.845, 1.545), (1.885, 1.530), (1.870, 1.255), (1.56, 1.215)], .020, .006, 'paint', r=.018).M(A([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), (s * .80, 0, 0)))
        TR('paint', plate([(1.615, 1.035), (1.490, 1.195), (1.440, 1.230), (1.480, 1.355), (1.700, 1.370), (1.665, 1.26), (1.690, 1.080)], .020, .005, 'paint', r=.012).M(A([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), (s * .530, 0, 0)))
        TR('trim', rbox(.05, .012, .24, .003, 'steel').T((s * .530, 1.135, -1.555), (-.90, 0, 0)), *[bolt(.011, .009, 'steel').T((s * (.530 + q * .017), 1.135 + dy, -1.565 + dy * .78), (PI + .65, 0, 0)) for q in (-1, 1) for dy in (-.06, .06)] if hi else [])
        TR('trim', *[bolt(.012, .006, 'steel').M(basis([s, 0, 0]), (s * .811, 1.358, z)) for z in (-1.50, -1.70)])
    TR('paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .632, zr_(0, .632) - .010), (-.10, 0, 0))); TR('trim', rbox(.38, .022, .035, .006, 'gloss').T((0, .702, zr_(0, .70) - .018)), tube(smooth_path([(-.05, .885, zr_(0, .87) + .01), (-.05, .895, zr_(0, .87) - .035), (.05, .895, zr_(0, .87) - .035), (.05, .885, zr_(0, .87) + .01)], .012, 2), .008, 5, 'black'))

    zl = lambda y: lerp(-1.725, -1.41, (y - .885) / .415) - .012; TR('trim', tube(smooth_path([(.02, .915, zl(.915)), (.06, .955, zl(.955) - .012), (.30, 1.10, zl(1.10) - .004)], .03, 2), .006, 5, 'black'), ball(.020, mat='black', seg=8).T((.02, .915, zl(.915) + .004)))
    for s in (-1, 1): TR('trim', rbox(.030, .075, .016, .004, 'red').T((s * .485, .615, zr_(s * .48, .615) - .008)), lathe([(0, .016), (.018, .014), (.020, 0)], 8, 'z', r=.002, mat='chrome').T((s * .485, .635, zr_(s * .48, .615) - .012), (0, PI, 0)))
    # el guante del copiloto sigue agarrado al tirador
    if hi:
        gx, gy, gz = -.862, .800, -.345; G = [soft(.050, .062, .085, .7, 9, 'black').T((gx - .020, gy + .016, gz)), limb((gx - .018, gy + .012, gz - .02), (gx - .045, gy - .06, gz - .10), (gx - .030, gy - .15, gz - .15), .026, .034, .046, 'blue'), lathe([(-.012, .040), (.016, .043), (.018, .034)], 9, 'y', mat='red').T((gx - .036, gy - .040, gz - .078), (-.7, 0, .3))]
        for i in range(4): z = gz + .032 - i * .020; G.append(tube(smooth_path([(gx - .030, gy + .036, z), (gx + .012, gy + .040, z), (gx + .016, gy + .004, z), (gx - .012, gy - .014, z)], .018, 2), .0105, 6, 'black'))
        a = np.arange(9) / 9 * 2 * PI; o = A([gx - .030, gy - .15, gz - .15]); G += [spike(.035 + .02 * (i % 2), .012, 4, 'blue', False).M(basis([math.sin(t) * .4, -1, math.cos(t) * .4 - .5]), o + [math.sin(t) * .034, .006, math.cos(t) * .034]) for i, t in enumerate(a)]
        car.add('door_R', 'trim', *G)

    # ---- techo: toma de aire, antenas y manga de viento
    rs = bvh_of(pil); ry = lambda x, z: (lambda h: h[1] if h is not None else 1.31)(ray(rs, (x, 3, z), (0, -1, 0))[0])
    sc = sweep([(.225, 0, 0), (-.225, 0, 0)], [(-.02, 1.30), (-.055, 1.418), (-.02, 1.432), (.18, 1.424), (.50, 1.330), (.50, 1.30)], .008, mat='paint', arc=1)
    sc, bk = recess_fn(sc, lambda p: np.maximum(sd_box(np.stack([np.abs(p[:, 0]), p[:, 1]], 1), (.106, 1.375), .092, .030, .012), -p[:, 2]), .06, .035, r=.005, mat='void', wear=.7); PT(sc); J(bk)
    for s in (-1, 1):
        q = A([s * .43, ry(s * .43, -1.10), -1.10]); tp = q + [s * .015, .50 if s > 0 else .42, -.17]; J(lathe([(-.005, .024), (.012, .022), (.04, .010), (.05, .006)], 10, 'y', r=.003, mat='black').T(q), tube([q + [0, .03, 0], (q + tp) / 2 + [0, .02, .02], tp], [.0055, .0045, .003], 5, 'black'))
        if s > 0:   # manga: siempre sopla tramontana
            for i in range(4): r0, r1 = .046 - i * .0065, .046 - (i + 1) * .0065; m = lathe([(i * .062, r0), ((i + 1) * .062, r1)], 12, 'z', mat='red' if i % 2 == 0 else 'white').T(tp + [0, -.012, -.030], (0, PI, 0)); w = lambda p: p + np.stack([0 * p[:, 0], -.35 * np.minimum(p[:, 2] - tp[2], 0)**2 * 1.2, 0 * p[:, 0]], 1); m = warp(m, w); J(m, m.flip(.001))
            J(torus(.046, .004, 14, 4, 'z', 'steel').T(tp + [0, -.012, -.030]))
        else: J(ball(.012, mat='yellow', seg=7).T(tp))
    # retrovisores cuadrados
    for s, nm in ((1, 'door_L'), (-1, 'door_R')): m = [soft(.15, .095, .075, .35, 12, 'paint').T((s * .885, .955, .475), (0, s * .12, 0))]; m[0].c[:] = 1; car.add(nm, 'paint', *m); car.add(nm, 'trim', rbox(.10, .025, .05, .006, 'black').T((s * .80, .915, .475), (0, 0, s * .35)), rbox(.125, .072, .006, .002, 'chrome').T((s * .888, .955, .436), (0, s * .12, 0)))
    # malla en las ventanillas traseras
    xw = lambda y: lerp(.745, .605, (y - .88) / .408) + .013
    for ang in ((.85, -.85) if hi else ()):
        for a, b in bars(fillet(A(WQ), .05, 0, 1, True)[0], .062, ang): J(tube([(xw(a[1]), a[1], a[0]), (xw(b[1]), b[1], b[0])], .0042, 5, 'steel', caps=False).both())
    # chapa remachada en la puerta de Rita y parches
    dl = doors.where((doors.m[:, 2] < .5) & (doors.p[:, 0] > 0)); car.add('door_L', 'trim', armor(dl, lambda p: sd_poly(side(p), [(.585, .325), (.60, .475), (.10, .455), (-.38, .500), (-.36, .325)], .015), mat='iron', riv=.11, size=.16))

    # ---- motor, bajos y lo que se ve al perder piezas
    J(lean(.62, turbo4).T((0, .60, 1.28))); car.empty('engine', (0, .82, 1.28), (0, 1, 0))
    J(rbox(1.26, .02, 1.05, .004, 'black').T((0, .30, 1.28)), rbox(1.30, .55, .02, .004, 'black').T((0, .60, .80)), rbox(1.10, .30, .05, .008, 'iron').T((0, .56, 1.70)), rbox(.72, .22, .04, .006, 'alu').T((0, .33, 1.755)), rbox(1.10, .07, .05, .010, 'iron').T((0, .44, 1.795)))
    for s in (-1, 1): J(rbox(.02, .50, 1.0, .004, 'black').T((s * .50, .56, 1.28)), rbox(.17, .03, .92, .006, 'black').T((s * .60, .775, 1.28)), rbox(.02, .54, .20, .004, 'black').T((s * .72, .57, .72)), rbox(.02, .40, 1.18, .004, 'cloth').T((s * .70, .70, -1.09)), tube(smooth_path([(s * .50, .80, 1.62), (s * .50, .80, 1.0)], .02), .018, 6, 'yellow'))
    J(underbody(car, .20, 1.70, -1.70, .66), wheelwell(car, ZF, AF + .012, R, .50, .93), wheelwell(car, ZR, AF + .012, R, .60, .93))

    # ---- interior: jaula, asiento vacio con las notas atadas y carga
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .3, -.3))
    I(tub(.76, .23, .80, -.62, .64, 'cloth', .10), rbox(1.44, .02, 1.12, .004, 'cloth').T((0, .50, -1.17)), lean(.5, dash, 1.36, .34, .72, .62, .868, 'black', ((.36, 2), (0, 3)))); st = lean(.65, seat, 'blue', .60, .50, 'yellow'); I(st.T((.36, .25, -.30)), lean(.65, seat, 'redleather', .60, .50, 'yellow').T((-.36, .25, -.30)))
    I(steering(.165, 'black', 3, 'yellow').T((.36, .800, .20), (-.42, 0, 0)), shifter((.03, .39, .02), 'red'))
    nb = [rbox(.32, .23, .010, .003, 'red')] + [rbox(.150, .215, .014, .003, 'white').T((s * .078, 0, .012), (0, -s * .16, 0)) for s in (-1, 1)] + [rbox((.10, .07, .11, .05, .09)[i], .008, .002, .0006, 'black' if i != 2 else 'red').T((s * .078, .075 - i * .036, .021), (0, -s * .16, (0, .1, 0, -.1, 0)[i])) for s in (-1, 1) for i in range(5 if hi else 0)]
    I(join(nb).T((-.36, .735, -.475), (-.24, 0, .06)), *[rbox(.40, .035, .006, .002, 'yellow').T((-.36, .735 + s * .085, -.450 - s * .02), (-.24, 0, s * .22)) for s in (-1, 1)])
    if hi:
        cg = lambda p, r=.021, b=.08: I(tube(smooth_path(p, b, 3), r, 8, 'white'))
        cg([(.66, .26, -.56), (.66, .88, -.56), (.555, 1.245, -.56), (-.555, 1.245, -.56), (-.66, .88, -.56), (-.66, .26, -.56)]); cg([(.63, .50, -.57), (-.555, 1.20, -.57)], .017); cg([(-.63, .50, -.57), (.555, 1.20, -.57)], .017)
        for s in (-1, 1): cg([(s * .555, 1.24, -.56), (s * .555, 1.245, .08), (s * .675, .90, .58), (s * .68, .30, .60)], .019, .06); cg([(s * .56, 1.21, -.58), (s * .60, .62, -1.60)], .017); cg([(s * .68, .36, .58), (s * .68, .64, -.54)], .016)
        cg([(.555, 1.245, .08), (-.555, 1.245, .08)], .017)
        # rueda de repuesto de pie tras los asientos, bidon y extintor
        sw = lean(.42, wheel, R * .92, .20, .19, style='five', col='white', lip='white', dish=.03); y0 = .515 + R * .92; car.add('interior', 'tire', join(sw['tire']).T((.17, y0, -1.18), (0, PI / 2, 0)).T()); I(join(sw['trim']).T((.17, y0, -1.18), (0, PI / 2, 0)))
        I(rbox(.05, .012, .30, .003, 'red').T((.17, y0 + R * .92 + .004, -1.18)), rbox(.05, .66, .008, .003, 'red').T((.17, y0, -1.30)))
        I(soft(.30, .40, .17, .30, 12, 'red').T((-.33, .71, -1.20)), rbox(.05, .30, .008, .003, 'black').T((-.33, .70, -1.288), (0, 0, .6)), rbox(.05, .30, .008, .003, 'black').T((-.33, .70, -1.288), (0, 0, -.6)), tube(smooth_path([(-.42, .90, -1.20), (-.42, .945, -1.20), (-.26, .945, -1.20), (-.26, .90, -1.20)], .02, 2), .010, 6, 'red'), lathe([(0, .026), (.03, .026), (.03, 0)], 10, 'y', mat='black').T((-.22, .90, -1.20)))
    car.node('driver', (.36, .44, -.34)); car.add('driver', 'trim', lean(.72, figure, 'tramontana', ((.135, .36, .52), (-.125, .37, .52)), look=('blue', 'blue', 'black', 'blue', 'skin'), head=rita).T((.36, .405, -.33), (0, 0, 0), .93))

    # ---- ruedas blancas de tierra
    def rw(R, W, dish):
        w = lean(.78, wheel, R - .020, W, .205, style='five', col='white', lip='white', seg=38, dish=dish); T = w['trim']; b = T[0]; b.c[b.p[:, 0] < W * .41 - .012] = MATS['gunmetal'][0]; del T[4]   # fondo oscuro: destacan los radios
        for i in range(24 if car.hi else 0):   # tacos de tierra
            a = i / 24 * 2 * PI; u = A([0, math.cos(a), math.sin(a)]); s = 1 if i % 2 else -1; k = join([knob(W * .34, .060, .034).T((s * W * .15, 0, 0), (0, 0, s * .30)), knob(W * .24, .050, .038).T((W * .41, 0, -.007), (0, .5, 0)), knob(W * .24, .050, .038).T((-W * .41, 0, -.007), (0, -.5, 0))]).M(np.stack([[1, 0, 0], np.cross(u, [1, 0, 0]), u], 1), u * (R - .015)); k.uv[:] = [.01, .5]; w['tire'].append(k)
        return w
    wheels4(car, rw(R, d.widthF, .035), rw(d.radiusR, d.widthR, .060))


def aligera(cid):
    """Redondea los decimales que no se ven (posicion a 0,12 mm, normal a 1/256, uv a 1/8 de texel): el fichero comprime casi a la mitad."""
    f = os.path.join(ROOT, f'public/models/car_{cid}.glb'); d = bytearray(open(f, 'rb').read()); n = struct.unpack_from('<I', d, 12)[0]; J = json.loads(d[20:20 + n]); o = 28 + n
    for m in J['meshes']:
        for p in m['primitives']:
            for k, s in (('POSITION', 4096), ('NORMAL', 256), ('TEXCOORD_0', 8192)):
                a = J['accessors'][p['attributes'][k]]; v = J['bufferViews'][a['bufferView']]; i = o + v['byteOffset']; q = np.frombuffer(bytes(d[i:i + v['byteLength']]), '<f4'); q = (np.round(q * s) / s + 0.).astype('<f4'); d[i:i + v['byteLength']] = q.tobytes()
                if k == 'POSITION': q = q.reshape(-1, 3); a['min'], a['max'] = q.min(0).tolist(), q.max(0).tolist()
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); b = bytes(d[o:])
    open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(b)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(b), 0x004E4942) + b)


if __name__ == '__main__': run('tramontana', build, q=.93); aligera('tramontana')
