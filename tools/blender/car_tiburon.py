"""EL TIBURON: muscle car con mandibula de acero, blower y escapes laterales."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *
import carlib as L


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2
    RF, RR = d.radiusF, d.radiusR; AF, AR = RF + .065, RR + .07
    E0, E1 = -2.33, 2.33
    # ---- carroceria: lineas maestras (x(z), y(z)) del bajo al centro del capo
    lines = [
        ([(E0, .70), (-1.9, .74), (1.9, .74), (E1, .60)], [(E0, .36), (-1.9, .27), (-1.0, .205), (1.0, .205), (1.9, .25), (E1, .29)]),
        ([(E0, .78), (-1.9, .86), (0, .87), (1.9, .85), (E1, .70)], [(E0, .39), (-1.9, .30), (-1.0, .235), (1.0, .235), (1.9, .28), (E1, .32)]),
        ([(E0, .82), (-1.9, .915), (0, .905), (1.9, .905), (E1, .745)], [(E0, .52), (-1, .42), (1, .42), (E1, .45)]),
        ([(E0, .84), (-1.95, .93), (-1.2, .945), (0, .915), (1.0, .93), (1.9, .92), (E1, .77)], [(E0, .69), (-1, .625), (1, .61), (E1, .60)]),
        ([(E0, .80), (-1.95, .885), (-1.2, .895), (0, .865), (1.0, .885), (1.9, .885), (E1, .75)], [(E0, .875), (-1.8, .905), (-1.25, .915), (-.45, .855), (.5, .845), (1.41, .855), (2.0, .825), (E1, .775)]),
        ([(E0, .62), (-1.2, .73), (0, .72), (1.4, .735), (E1, .60)], [(E0, .90), (-1.8, .93), (-1.2, .93), (0, .885), (.6, .885), (1.4, .875), (2.0, .838), (E1, .792)]),
        ([(E0, .32), (0, .38), (E1, .32)], [(E0, .91), (-1.6, .935), (0, .90), (.7, .905), (1.4, .895), (2.0, .855), (E1, .805)]),
        (0, [(E0, .915), (-1.6, .94), (0, .905), (.7, .915), (1.4, .905), (2.0, .865), (E1, .81)]),
    ]
    radii = [0, .05, .3, [(E0, .05), (-1, .09), (1, .09), (E1, .05)], [(E0, .05), (-1.3, .10), (.5, .07), (E1, .045)], .25, .9, .9]
    zs = stations(E0, E1, .105)
    shell = loft(zs, lines, radii, [0, 2, 2, 2, 1, 3, 4, 0], [1, 1, 1, 2, 2, 1, 1, 1], ends=(.05, .045), cap_rows=5)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); x, y, z = x.copy(), y.copy(), z.copy()
        for az, R, Ra, amt in ((ZF, RF, AF, .058), (ZR, RR, AR, .068)):
            r = np.hypot(z - az, (y - R)); f = np.where(r < Ra, 1, np.exp(-((r - Ra) / .15)**2)) * sstep(.62, .84, ax) * sstep(.15, .3, y)
            x += np.sign(x) * amt * f; y += .030 * np.exp(-((z - az) / .36)**2) * sstep(.62, .84, ax) * sstep(.70, .88, y)
        we = sstep(1.55, 2.38, z); wr = sstep(-1.75, -2.38, z)
        y += .035 * sstep(.36, .25, ax) * sstep(.62, .80, z) * sstep(2.30, 1.95, z) * sstep(.7, .8, y)      # joroba del capo
        y += .012 * sstep(.05, .0, np.abs(ax - .52)) * sstep(.7, .9, z) * sstep(2.3, 2.1, z) * sstep(.7, .8, y)
        z += we * (.38 * (y - .55) - .17 * (ax / .85)**2.4) - wr * (.25 * (y - .62) - .10 * (ax / .85)**2.4)
        return np.stack([x, y, z], 1)
    shell = warp(shell, W).mat('paint')

    # ---- cabina
    base = [(0, .875, .70), (.735, .865, .45), (.735, .875, -1.24), (0, .90, -1.52), (-.735, .875, -1.24), (-.735, .865, .45)]
    roof = [(0, 1.262, .04), (.555, 1.245, -.07), (.535, 1.225, -.76), (0, 1.245, -.90), (-.535, 1.225, -.76), (-.555, 1.245, -.07)]
    def windows(p, n):
        q = side(p); lat = (.35 - np.abs(n[:, 0])) * .3
        return dict(windshield=np.maximum(sd_poly(front(p), [(-.635, .925), (.635, .925), (.475, 1.218), (-.475, 1.218)], .05), (.22 - n[:, 2]) * .4),
                    rear=np.maximum(sd_poly(front(p), [(-.54, .965), (.54, .965), (.41, 1.195), (-.41, 1.195)], .06), (.25 + n[:, 2]) * .4),
                    L=np.maximum(sd_poly(q, [(.335, .918), (-.10, 1.20), (-.57, 1.192), (-.635, .918)], .03), lat),
                    QL=np.maximum(sd_poly(q, [(-.70, .950), (-.64, 1.187), (-.80, 1.172), (-1.08, .958)], .04), lat))
    cabin(car, base, roof, [9, .11, .15, 9, .15, .11], [7, 18, 6, 6, 18, 7], windows, seat_on=shell, arc=3, crown=.048, roof_r=.075, belly=.012, rows=5, roof_rows=5)

    # ---- recortes de la carroceria
    shell = clip(shell, -np.maximum(sd_poly(top(shell.p), [(a[0] * .955, (a[2] + .4) * .965 - .4) for a in base]), .6 - shell.p[:, 1])); shell = join([shell, flange(shell, .004, .05, .3)])
    for az, R, Ra in ((ZF, RF, AF), (ZR, RR, AR)): shell = arch(shell, az, R, Ra)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.655, .765), (0, .80), (.655, .765), (.60, 2.235), (0, 2.40), (-.60, 2.235)], .05), .68 - p[:, 1]), .0065, .004, .025)
    shell, trunk = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.63, -1.56), (0, -1.60), (.63, -1.56), (.60, -2.245), (-.60, -2.245)], .05), .72 - p[:, 1]), .0065, .004, .025)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.50, 1.2), (.455, .60), (.50, .275), (-.60, .275), (-.70, .55), (-.67, 1.2)], .045), .4 - np.abs(p[:, 0])), .0065, .004, .03)
    # branquias
    for i in range(3):
        def dg(p, i=i):
            q = side(p); c = (.835 - i * .098, .60 - i * .004); t = .30; u, v = q[:, 0] - c[0], q[:, 1] - c[1]
            return np.maximum(sd_box(np.stack([u * math.cos(t) - v * math.sin(t), u * math.sin(t) + v * math.cos(t)], 1), (0, 0), .024, .125 - i * .012, .022), .5 - np.abs(p[:, 0]))
        shell, bk = recess_fn(shell, dg, .05, .022, r=.007, mat='void', wear=.45); car.add('body', 'trim', bk)
    # boca de tiburon y ojos
    def d_mouth(p, g=0.):
        ax = np.abs(p[:, 0]); up = .628 - .20 * (ax / .72)**2.2; lo = .315 + .035 * (ax / .72)**2
        return np.maximum.reduce([(p[:, 1] - up) * .88, (lo - p[:, 1]) * .95, (ax - .70), (1.95 - p[:, 2])]) - g
    shell, bk = recess_fn(shell, d_mouth, .20, .055, r=.016, mat='void', wear=.8)
    eye = (.595, .665, .078)
    for s in (-1, 1):
        shell, _ = recess_fn(shell, lambda p: np.maximum(sd_circle(front(p), (s * eye[0], eye[1]), eye[2] + .012), 1.9 - p[:, 2]), .09, .02, r=.008, mat='void', wear=.6, back=False)
    # pilotos
    shell, tb = recess_fn(shell, lambda p: np.maximum(sd_box(np.stack([np.abs(p[:, 0]), p[:, 1]], 1), (.485, .715), .275, .062, .02), p[:, 2] + 2.0), .045, .03, r=.007, mat='black'); car.add('body', 'trim', bk, tb)
    # chapas de batalla remachadas
    pq = lambda p, poly, sd: np.maximum(sd_poly(side(p), poly, .02), .4 - p[:, 0] * sd)
    car.add('body', 'trim', armor(shell, lambda p: pq(p, [(-1.98, .80), (-1.90, .56), (-2.22, .50), (-2.27, .79)], -1), mat='iron'))
    dl = doors.where(doors.m[:, 2] < .5); car.node('door_L', (.90, .55, .47)); car.node('door_R', (-.90, .55, .47))
    for s, nm in ((1, 'door_L'), (-1, 'door_R')): car.add(nm, 'trim', armor(dl, lambda p: pq(p, [(.42, .42), (.44, .30), (-.55, .30), (-.63, .44)], s), mat='iron', riv=.11))
    car.add('body', 'paint', shell)
    add_panel(car, 'hood', hood, (0, .90, .78)); add_panel(car, 'trunk', trunk, (0, .93, -1.58)); add_doors(car, doors, (.90, .55, .47), 'leather', (.755, -.52), (.84, .34))
    # piel interior de la carroceria (tapa huecos vistos desde dentro)
    for s in (-1, 1): car.add('body', 'trim', rbox(.02, .5, .30, .004, 'black').T((s * .80, .56, .66)), rbox(.02, .5, .22, .004, 'black').T((s * .80, .56, -.80)))
    for az, R, Ra, W_ in ((ZF, RF, AF, d.widthF), (ZR, RR, AR, d.widthR)): car.add('body', 'trim', wheelwell(car, az, Ra + .012, R, d.track / 2 - W_ / 2 - .10, .90))

    # ---- mandibula: paragolpes delantero y dientes
    ring_z = lambda x, y: 2.375 + .38 * (y - .55) - .17 * (np.abs(x) / .85)**2.4
    def jaw(out, y, n=13, xm=.80, back=1.94):
        x = np.linspace(-xm, xm, n); z = ring_z(x, y) + out
        front_ = np.stack([x, np.full(n, y), z], 1); s0 = A([[xm + out + .045, y, back]]); s1 = A([[xm + out + .10, y, 1.90]])
        return smooth_path(np.concatenate([s0 * [-1, 1, 1], front_, s0]), .07, 3)
    pj = jaw(.045, .285); prof = [(-.03, -.075), (.035, -.055), (.045, .0), (.03, .050), (-.03, .058)]
    car.node('bumper_F', (0, .29, 2.25)); F = lambda *m: car.add('bumper_F', 'trim', *m)
    F(sweep(pj, [(-a, b) for a, b in prof], .010, mat='iron', arc=1))
    F(sweep(jaw(.082, .285), [(-.006, -.030), (.008, -.028), (.008, .028), (-.006, .030)], .003, mat='steel'))
    Lp = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pj, axis=0), axis=1))])
    def at(path, Ls, s): return A([np.interp(s, Ls, path[:, k]) for k in range(3)])
    if hi:
        for s in np.linspace(.30, Lp[-1] - .30, 15): a, b = at(pj, Lp, s - .01), at(pj, Lp, s + .01); o = nrm(np.cross(A([0, 1, 0]), b - a)); F(bolt(.013, .010, 'steel').M(basis(o), (a + b) / 2 + o * .048 + [0, -.0, 0]))
        F(weld_bead(jaw(.068, .334), .007, 'iron'))
    nt = 13
    for i in range(nt):   # dientes inferiores
        s = Lp[-1] * (.17 + .66 * i / (nt - 1)); a, b = at(pj, Lp, s - .01), at(pj, Lp, s + .01); o = nrm(np.cross(A([0, 1, 0]), b - a)); c = (a + b) / 2; k = 1 - .42 * abs(i - 6) / 6
        t = plate([(-.052 * k, 0), (.052 * k, 0), (.012 * k, .125 * k), (0, .155 * k), (-.012 * k, .125 * k)], .020, .008, 'steel'); t.m[:, 2] = np.where(t.p[:, 1] > .08, 1, .5)
        F(t.M(basis(nrm(o + [0, -.18, 0])) @ euler((0, 0, (-1)**i * .06)), c + o * .030 + [0, .035, 0]))
    for s in (-1, 1):
        F(spike(.17, .030, 10, 'steel').M(basis([s * .45, .0, 1]), [s * .66, .275, ring_z(.66, .285) + .085]), spike(.12, .024, 9, 'steel').M(basis([s * 1, .0, .25]), [s * .92, .285, 2.06]))
        F(tube(smooth_path([(s * .34, .245, 2.29), (s * .34, .232, 2.40), (s * .27, .232, 2.40), (s * .27, .245, 2.29)], .025, 3), .012, 8, 'red'))
        F(rbox(.07, .07, .35, .01, 'iron').T((s * .42, .30, 2.10)))
    nu = 13
    bb, _ = car.bvh()
    for i in range(nu):   # dientes superiores, siguen el labio
        x = (i - (nu - 1) / 2) / ((nu - 1) / 2) * .63; yl = .628 - .20 * (abs(x) / .72)**2.2; sl = -.20 * 2.2 / .72 * (abs(x) / .72)**1.2 * np.sign(x) * .55
        k = 1 - .30 * abs(i - 6) / 6; t = plate([(-.050 * k, .03), (.050 * k, .03), (.012 * k, -.115 * k), (0, -.145 * k), (-.012 * k, -.115 * k)], .020, .008, 'steel'); t.m[:, 2] = np.where(t.p[:, 1] < -.06, 1, .4)
        nx = nrm(A([-(-.17 * 2.4 / .85 * (abs(x) / .85)**1.4) * np.sign(x), 0, 1])); car.add('body', 'trim', t.M(basis(nx) @ euler((-.12, 0, math.atan(sl))), [x, yl + .006, ring_z(x, yl) - .020]))
    # garganta: parrilla y encia
    lip = []
    for i in np.linspace(0, 2 * PI, cnt(56, 24), endpoint=False):
        x = .69 * math.cos(i); up = .628 - .20 * (abs(x) / .72)**2.2; lo = .315 + .035 * (abs(x) / .72)**2; t = math.sin(i); y = (up + lo) / 2 + (up - lo) / 2 * np.sign(t) * min(1, abs(t)**.5 * 1.02); lip.append((x, y, ring_z(x, y) + .003))
    car.add('body', 'trim', tube(lip, .013, 7, 'darksteel', closed=True))
    if hi:
        for i in range(9): x = (i - 4) * .15; car.add('body', 'trim', rbox(.010, .30, .012, .003, 'iron').T((x, .47, 2.16)))
        for i in range(6): car.add('body', 'trim', rbox(1.30, .006, .03, .002, 'iron').T((0, .36 + i * .045, 2.15), (.4, 0, 0)))
        car.add('body', 'trim', rbox(1.25, .32, .03, .006, 'satin').T((0, .47, 2.11)))
    for s in (-1, 1):   # ojos-faro con ceja de acero
        z = ring_z(eye[0], eye[1]) - .012; R = euler((-.06, s * .17, 0)); tr, li = headlight(eye[2], .07); car.add('body', 'trim', tr.M(R, (s * eye[0], eye[1], z))); car.add('body', 'light', *[m.M(R, (s * eye[0], eye[1], z)) for m in li])
        car.empty('headlight_' + ('L' if s > 0 else 'R'), (s * eye[0], eye[1], z + .03))
        br = plate([(-.125, -.030), (-.06, .012), (.02, .050), (.112, .078), (.125, .118), (.02, .098), (-.085, .058), (-.135, .010)], .085, .010, 'iron', r=.008)
        car.add('body', 'trim', br.T(scale=(s, 1, 1)).fix().M(R, (s * eye[0], eye[1] + .012, z + .030)), *[bolt(.010, .008, 'steel').T((s * bx, by, .043)).M(R, (s * eye[0], eye[1] + .012, z + .030)) for bx, by in ((-.085, .028), (.02, .074), (.10, .098))])

    # ---- trasera
    tbv = BVHTree.FromPolygons(tb.p.tolist(), tb.f.tolist())
    for s in (-1, 1):
        for i in range(5):   # cinco branquias rojas por lado
            x = s * (.262 + i * .110); a, _ = ray(tbv, (x - .02, .715, -3), (0, 0, 1)); b_, _ = ray(tbv, (x + .02, .715, -3), (0, 0, 1)); ry = -math.atan2(b_[2] - a[2], .04); q = (a + b_) / 2
            car.add('body', 'light', lamp(rbox(.086, .098, .05, .014), 'red').T(q + [0, 0, -.012], (-.25, ry, 0)))
    car.node('bumper_R', (0, .47, -2.30)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    x = np.linspace(-.80, .80, 17); z = -2.375 - .25 * (.47 - .62) + .10 * (np.abs(x) / .85)**2.4 - .045; pr = np.concatenate([[(-.915, .47, -2.02)], np.stack([x, np.full(17, .47), z], 1), [(.915, .47, -2.02)]])
    B(sweep(smooth_path(pr, .08, 3), [(-.02, -.065), (.022, -.05), (.036, 0), (.022, .05), (-.02, .065)], .012, mat='chrome', arc=2))
    for s in (-1, 1): B(rbox(.055, .17, .045, .014, 'chrome').T((s * .36, .47, -2.445)), rbox(.06, .05, .30, .008, 'iron').T((s * .42, .46, -2.24)), spike(.13, .026, 9, 'steel').M(basis([s * .55, 0, -1]), [s * .74, .47, -2.37]))
    B(tube(smooth_path([(-.13, .36, -2.36), (-.13, .33, -2.46), (.13, .33, -2.46), (.13, .36, -2.36)], .04, 3), .018, 8, 'iron'))
    pl = plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012); car.add('body', 'paint', pl.T((0, .715, -2.42), (-.25, 0, 0)))
    # aleron de cola y aleta dorsal
    af = [(-.12, 0), (-.05, .022), (.05, .020), (.13, .045), (.135, .058), (.04, .040), (-.05, .042), (-.125, .012)]
    xs = np.linspace(-.80, .80, 13); wp = np.stack([xs, 1.030 - .015 * (np.abs(xs) / .8)**2, -2.20 + .06 * (np.abs(xs) / .8)**2], 1)
    car.add('trunk', 'paint', sweep(wp, [(a, b) for a, b in af], .006, mat='paint', arc=2))
    for s in (-1, 1): car.add('trunk', 'paint', plate([(-.15, -.05), (.10, -.03), (.13, .035), (-.16, .085)], .016, .005, 'paint', r=.02).T((s * .80, 1.03, -2.18), (0, PI / 2, 0))); car.add('trunk', 'trim', plate([(-.09, -.14), (.05, -.14), (.07, .02), (-.05, .02)], .018, .005, 'iron').T((s * .45, 1.025, -2.18), (0, PI / 2, 0)))
    fin = plate([(-.02, 0), (.46, 0), (.40, .05), (.30, .20), (.19, .31), (.08, .355), (.04, .34), (.09, .22), (.07, .10)], .022, .008, 'steel', r=.015); car.add('trunk', 'trim', fin.T((0, .925, -2.08), (0, -PI / 2, 0)))
    if hi:
        for s in (-1, 1): car.add('trunk', 'trim', weld_bead([(s * .014, .938, -2.08), (s * .014, .942, -1.63)], .008, 'iron')); car.add('trunk', 'trim', *[bolt(.012, .01, 'steel').T((s * .05, .940, -2.02 + i * .17), (-PI / 2, 0, 0)) for i in range(3)], rbox(.07, .008, .44, .003, 'steel').T((s * .04, .937, -1.86)))

    # ---- motor, escapes, bajos
    hz = 1.24; eng = lean(.66, v8, 1.0, True, 'bug', 'red', hi).T((0, .60, hz)); car.add('body', 'trim', eng); car.empty('engine', (0, .95, hz), (0, 1, 0))
    car.add('body', 'trim', rbox(1.30, .02, 1.5, .004, 'black').T((0, .30, 1.35)), rbox(1.25, .42, .02, .004, 'black').T((0, .60, .72)), rbox(1.20, .34, .02, .004, 'black').T((0, .56, 2.05)))
    for s in (-1, 1): car.add('body', 'trim', rbox(.02, .40, 1.3, .004, 'black').T((s * .50, .56, 1.40)), rbox(.17, .16, .24, .012, 'gloss').T((.36 * s, .62, 1.86)) if s > 0 else None)
    dh = lambda m: np.maximum(sd_box(top(m.p), (0, hz + .02), .185, .30, .03), .7 - m.p[:, 1])
    hd = join(car.nodes['hood']['prims']['paint']); hd = clip(hd, -dh(hd)); car.nodes['hood']['prims']['paint'] = [hd, flange(hd, .006, .035, .9)]; car.add('hood', 'trim', loop_tube(hd, .011, 6, -.004, .004, 'rubber'))
    hs = car.nodes['hood']['prims']['trim'][0]; car.nodes['hood']['prims']['trim'][0] = clip(hs, -dh(hs))
    if hi:
        hb = BVHTree.FromPolygons(hd.p.tolist(), hd.f.tolist())
        for s in (-1, 1):
            for z0 in (2.02, 1.0): h, hn = ray(hb, (s * .50, 1.5, z0), (0, -1, 0)); car.add('hood', 'trim', lathe([(0, .028), (.005, .026), (.007, .008), (.03, .007), (.034, 0)], 12, 'z', mat='chrome').M(basis(hn), h), tube([h + hn * .02 + [-.03, 0, 0], h + hn * .02 + [.03, 0, 0]], .003, 5, 'steel'))
    for s in (-1, 1):
        for i in range(4):
            z0 = .93 - i * .10; pth = smooth_path([(s * .80, .40, z0), (s * .915, .37, z0 - .02), (s * .955, .235, z0 - .10), (s * .955, .235, z0 - .25)], .07, 4); car.add('body', 'trim', tube(pth, .028, 9, 'chrome', caps=False))
        pp = smooth_path([(s * .955, .235, .82), (s * .955, .235, -.70), (s * 1.015, .235, -.85)], .10, 4); m = tube(pp, .052, 12, 'chrome', hollow=True); car.add('body', 'trim', m)
        sh = np.linspace(-.6, .55, 3); car.add('body', 'trim', sweep([(s * .955, .235, .50 if s > 0 else -.62), (s * .955, .235, -.62 if s > 0 else .50)], [(.040 * s * s, -.048), (.068, -.02), (.068, .035), (.040, .058), (.036, .055), (.060, .033), (.060, -.018), (.036, -.044)] if s > 0 else [(.040, -.048), (.068, -.02), (.068, .035), (.040, .058), (.036, .055), (.060, .033), (.060, -.018), (.036, -.044)], .004, mat='gunmetal'))
        if hi:
            for i in range(14): car.add('body', 'trim', rbox(.006, .034, .038, .003, 'void').T((s * 1.022, .243, .43 - i * .075)))
        car.empty('exhaust_' + ('L' if s > 0 else 'R'), pp[-1], (s * .5, 0, -.87))
    car.add('body', 'trim', underbody(car, .19, 1.0, -.95, .70))
    car.add('body', 'trim', rbox(1.1, .20, .55, .03, 'black').T((0, .38, -2.0)))

    # ---- interior y piloto
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .3, -.3))
    I(tub(.80, .24, .84, -1.15, .56)); I(seat('leather', .60, .50, 'red').T((.37, .27, -.30)), seat('leather', .60, .50, 'red').T((-.37, .27, -.30))); I(dash(1.34, .28, .60, .60, .862, 'leather', ((.37, 2), (0, 3))))
    sw = steering(.17, 'wood', 3, 'chrome').T((.37, .795, .16), (-.42, 0, 0)); I(sw)
    if hi:
        I(shifter((0, .40, -.02), 'white')); I(rbox(1.30, .03, .30, .012, 'cloth').T((0, .885, -1.20)))
        for s in (-1, 1): I(tube(smooth_path([(s * .66, .26, -.62), (s * .60, .90, -.66), (s * .50, 1.205, -.66), (0, 1.235, -.66)], .10, 4), .021, 8, 'iron')); I(tube([(s * .60, .86, -.66), (s * .58, .32, -1.05)], .018, 7, 'iron'))
        I(tube([(.62, .34, -.63), (-.52, 1.17, -.66)], .018, 7, 'iron')); I(rbox(.17, .045, .012, .012, 'gloss').T((0, 1.20, -.08), (.1, 0, 0)))
    car.node('driver', (.37, .44, -.36)); car.add('driver', 'trim', lean(0.75, figure, 'marea', ((.13, .33, .50), (-.13, .33, .50))).T((.37, .42, -.36), (0, 0, 0), .93))

    # ---- ruedas
    kw = dict(style='five', col='alu', lip='chrome'); wheels4(car, wheel(RF, d.widthF, .205, dish=.045, **kw), wheel(RR, d.widthR, .215, dish=.085, **kw))


if __name__ == '__main__': run('tiburon', build, q=.9)
