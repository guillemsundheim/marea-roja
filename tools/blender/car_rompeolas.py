"""ROMPEOLAS: pickup de los 50 elevada y blindada, con quitanieves de pinchos y chimeneas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF = d.radiusF; AF = RF + .085
    E0, E1 = -2.55, 2.20; J = lambda *m: car.add('body', 'trim', *m)
    # aletas delanteras abombadas + capo alto + cabina + caja: una sola superficie
    lines = [
        ([(E0, .84), (1.4, .84), (E1, .70)], [(E0, .60), (-1.0, .50), (1.0, .50), (E1, .62)]),
        ([(E0, .93), (1.4, .94), (E1, .80)], [(E0, .63), (-1.0, .53), (1.0, .53), (E1, .65)]),
        ([(E0, .97), (-.5, .98), (.7, .97), (1.6, .99), (E1, .86)], [(E0, .86), (E1, .84)]),
        ([(E0, .965), (-.5, .97), (.5, .955), (1.1, .97), (1.7, .965), (E1, .80)], [(E0, 1.14), (-.5, 1.15), (.45, 1.13), (1.0, 1.10), (1.6, 1.085), (1.95, 1.04), (E1, .98)]),
        ([(E0, .90), (-.5, .90), (.45, .88), (.9, .82), (1.6, .76), (E1, .66)], [(E0, 1.165), (-.5, 1.18), (.45, 1.17), (.9, 1.13), (1.6, 1.13), (1.95, 1.09), (E1, 1.02)]),
        ([(E0, .72), (-.4, .72), (.5, .68), (.9, .60), (1.6, .53), (E1, .47)], [(E0, 1.17), (-.5, 1.19), (.5, 1.18), (.9, 1.12), (1.6, 1.10), (E1, 1.04)]),
        ([(E0, .50), (-.4, .55), (.5, .56), (.9, .54), (1.6, .47), (E1, .41)], [(E0, 1.17), (-.5, 1.19), (.5, 1.22), (.9, 1.29), (1.6, 1.27), (2.0, 1.23), (E1, 1.17)]),
        ([(E0, .25), (E1, .20)], [(E0, 1.17), (-.5, 1.19), (.5, 1.25), (.9, 1.335), (1.6, 1.32), (2.0, 1.275), (E1, 1.215)]),
        (0, [(E0, 1.17), (-.5, 1.19), (.5, 1.26), (.9, 1.35), (1.6, 1.335), (2.0, 1.29), (E1, 1.225)]),
    ]
    radii = [0, .05, .35, [(E0, .035), (-.5, .05), (.4, .10), (1.2, .16), (E1, .13)], [(E0, .03), (-.5, .05), (.4, .12), (1.2, .2), (E1, .12)], [(E0, .1), (.6, .1), (1.0, .05), (E1, .05)], [(E0, .1), (.5, .1), (1., .11), (E1, .09)], .5, .9]
    shell = loft(stations(E0, E1, .112), lines, radii, [0, 2, 3, 1, 1, 1, 2, 1, 0], [1, 1, 1, 3, 2, 1, 2, 1, 1], ends=(.02, .10), cap_rows=6)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); x = x.copy()
        for az, amt in ((ZF, .075), (ZR, .075)):
            r = np.hypot(z - az, y - RF); x += np.sign(x) * amt * np.where(r < AF, 1, np.exp(-((r - AF) / .13)**2)) * sstep(.6, .9, ax) * sstep(1.17, 1.04, y)
        we = sstep(1.6, 2.28, z); z = z - we * (.22 * (np.abs(x) / .9)**2.6 - .10 * sstep(.62, .40, ax) * sstep(.9, 1.1, y)) + we * .10 * (y - 1.0)
        y = y + .02 * sstep(.045, 0, ax) * sstep(.85, .98, z) * sstep(1.2, 1.25, y)      # nervio central del capo
        return np.stack([x, y, z], 1)
    shell = warp(shell, W).mat('paint')

    # ---- cabina redondeada de los 50
    base = [(0, 1.20, .62), (.86, 1.165, .40), (.88, 1.165, -.44), (0, 1.17, -.50), (-.88, 1.165, -.44), (-.86, 1.165, .40)]
    roof = [(0, 1.855, .34), (.70, 1.84, .22), (.71, 1.835, -.38), (0, 1.85, -.43), (-.71, 1.835, -.38), (-.70, 1.84, .22)]

    def windows(p, n):
        q = side(p); lat = (.45 - np.abs(n[:, 0])) * .3
        return dict(windshield=np.maximum(sd_poly(front(p), [(-.74, 1.265), (.74, 1.265), (.615, 1.775), (-.615, 1.775)], .11), (.35 - n[:, 2]) * .4),
                    rear=np.maximum(sd_poly(front(p), [(-.58, 1.30), (.58, 1.30), (.52, 1.72), (-.52, 1.72)], .13), (.35 + n[:, 2]) * .4),
                    L=np.maximum(sd_poly(q, [(.31, 1.235), (.155, 1.755), (-.29, 1.75), (-.345, 1.235)], .06), lat))
    cabin(car, base, roof, [9, .17, .17, 9, .17, .17], [8, 8, 8, 8, 8, 8], windows, tint='chrome', trim_r=.011, seat_on=shell, seal=.013, arc=3, crown=.055, roof_r=.13, belly=.02, rows=5, roof_rows=5)
    J(sweep(smooth_path([(-.80, 1.80, -.05), (-.70, 1.80, .30), (0, 1.80, .455), (.70, 1.80, .30), (.80, 1.80, -.05)], .2, 4), [(-.10, .0), (.10, -.03), (.105, -.015), (-.10, .025)], .004, mat='iron')) # visera
    shell = clip(shell, -np.maximum(sd_poly(top(shell.p), [(a[0] * .955, (a[2]) * .94) for a in base]), .9 - shell.p[:, 1])); shell = join([shell, flange(shell, .004, .05, .3)])

    # ---- caja abierta
    bx = lambda p: np.maximum(sd_box(top(p), (0, -1.52), .815, .955, .03), .9 - p[:, 1]); shell = refine(shell, bx(shell.p), .10); shell = clip(shell, -bx(shell.p)); shell = join([shell, flange(shell, .010, .05, 1.)])
    J(tube(smooth_path([(s_ * .885, 1.215, z) for s_, z in ((1, -.60), (1, -2.44))], .1), .022, 8, 'chrome').both())
    for s in (-1, 1):
        J(rbox(.02, .50, 1.92, .004, 'iron').T((s * .825, .92, -1.52)), rbox(.17, .28, .92, .05, 'iron').T((s * .745, .74, ZR)))
        for z in (-.75, -1.55, -2.30): J(tube(smooth_path([(s * .885, 1.14, z), (s * .885, 1.22, z)], .01, 1), .016, 6, 'chrome'))
    J(rbox(1.66, .02, 1.92, .004, 'iron').T((0, .66, -1.52)), rbox(1.66, .50, .02, .004, 'iron').T((0, .92, -.565)), rbox(1.60, .46, .015, .004, 'iron').T((0, .90, -2.465)))
    for i in range(7): J(rbox(.195, .02, 1.86, .005, 'wood').T(((i - 3) * .225, .682, -1.52)))
    # carga: ancla, bidones, rueda de repuesto y cadena
    an = join([tube([(0, 0, 0), (0, .82, 0)], .034, 8, 'iron'), torus(.075, .02, 14, 6, 'z', 'iron').T((0, .89, 0)), tube([(-.22, .70, 0), (.22, .70, 0)], .024, 7, 'iron'), tube([(math.sin(a) * .36, .34 - math.cos(a) * .34, 0) for a in np.linspace(-1.25, 1.25, 11)], .034, 8, 'iron')] + [plate([(-.09, -.05), (0, .14), (.09, -.05)], .03, .008, 'iron').T((s * .345, .235, 0), (0, 0, -s * .35)) for s in (-1, 1)])
    J(an.T((.12, .78, -.80), (-.30, .18, .10), 1.0))
    if hi:
        for x, z, c in ((-.52, -.98, 'red'), (-.50, -1.62, 'blue')): J(lathe([(0, .0), (0, .27), (.03, .285), (.24, .27), (.27, .285), (.30, .27), (.53, .27), (.56, .285), (.80, .27), (.80, .25), (.785, .24), (.785, 0)], 20, 'y', r=.008, mat=c).T((x, .69, z), (0, 0, 0), (.92, .92, .92)))
        t = tire(.40, .27, .20, 22).T((.40, .84, -1.95), (0, 0, PI / 2 + .08)); car.add('body', 'tire', t); J(lathe([(-.05, .20), (.02, .15), (.02, .05), (.04, 0)], 18, 'y', r=.01, mat='iron').T((.40, .87, -1.95), (0, 0, .08)))
        J(along(smooth_path([(.75, 1.20, -1.2), (.30, .98, -1.35), (-.1, 1.0, -1.3), (-.60, 1.22, -1.4)], .2, 4), .062, lambda: torus(.026, .008, 8, 4, 'x', 'steel'), None if False else A([0, 0, 1.])))

    for az in (ZF, ZR): shell = arch(shell, az, RF, AF, xmin=.6, lip=.022, depth=.06)
    # junta cabina-caja y capo, porton, puertas
    gl = lambda p: np.abs(p[:, 2] + .535) - .004
    shell = refine(shell, gl(shell.p), .09); a_, b_ = clip(shell, -(shell.p[:, 2] + .535) + .007), clip(shell, shell.p[:, 2] + .535 + .007); shell = join([a_, flange(a_, .004, .03, .6), b_, flange(b_, .004, .03, .6)])
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.475, .74), (0, .80), (.475, .74), (.42, 1.6), (.36, 2.12), (-.36, 2.12), (-.42, 1.6)], .06), 1.0 - p[:, 1]), .007, .005, .03)
    shell, trunk = cut_fn(shell, lambda p: np.maximum(sd_box(front(p), (0, 1.0), .80, .245, .02), p[:, 2] + 2.45), .007, .005, .03)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.42, 1.6), (.44, .80), (.36, .585), (-.36, .585), (-.42, .70), (-.40, 1.6)], .06), .5 - np.abs(p[:, 0])), .007, .005, .035)
    # frente: parrilla y faros
    gr = lambda p: np.maximum(sd_box(front(p), (0, .98), .40, .135, .06), 1.9 - p[:, 2]); shell, bk = recess_fn(shell, gr, .10, .05, r=.02, mat='void'); J(bk)
    for s in (-1, 1): shell, _ = recess_fn(shell, lambda p: np.maximum(sd_circle(front(p), (s * .665, .885), .112), 1.8 - p[:, 2]), .10, .04, r=.012, mat='void', back=False)
    car.add('body', 'paint', shell); add_panel(car, 'hood', hood, (0, 1.33, .74), .025); add_panel(car, 'trunk', trunk, (0, .76, -2.55), .025); add_doors(car, doors, (.95, .85, .41), 'black', (1.05, -.30), None, .05)
    bv = bvh_of(shell); fz = lambda x, y: (lambda h: h[2] if h is not None else 2.2)(ray(bv, (x, y, 4), (0, 0, -1))[0])
    zg = fz(0, 1.16)
    for i in range(5): y = .875 + i * .052; J(sweep([(x, y, zg - .035 - .22 * (abs(x) / .9)**2.6) for x in np.linspace(.40, -.40, 5)], [(-.02, -.013), (.02, -.013), (.028, 0), (.02, .013), (-.02, .013)], .005, mat='chrome'))
    for x in (-.2, 0, .2): J(rbox(.02, .26, .03, .006, 'chrome').T((x, .98, zg - .05)))
    for s in (-1, 1):
        z = fz(s * .665, 1.02) + .012; R = euler((0, s * .16, 0)); tr, li = headlight(.10, .08); pos = (s * .665, .885, z); J(tr.M(R, pos), *[tube(g_, .007, 5, 'iron').M(R, pos) for g_ in ([(-.10, y, .05), (.10, y, .05)] for y in (-.05, 0, .05))]); car.add('body', 'light', *[m.M(R, pos) for m in li])
        J(torus(.108, .012, 20, 6, 'z', 'iron').M(R, A(pos) + [0, 0, .03])); car.empty('headlight_' + ('L' if s > 0 else 'R'), A(pos) + [0, 0, .03])
        J(lathe([(-.10, 0), (-.06, .038), (.02, .03), (.05, 0)], 12, 'z', r=.02, arc=2, mat='chrome').T((s * .70, 1.115, 1.93))); car.add('body', 'light', lamp(ball(.026, .02, .03, 8).T((s * .70, 1.13, 1.96)), 'orange', .66))
        # pilotos
        car.add('body', 'light', lamp(rbox(.085, .20, .05, .014), 'red').T((s * .885, .90, -2.565))); J(rbox(.11, .225, .035, .010, 'chrome').T((s * .885, .90, -2.56)))
    hv = bvh_of(hood); m0, m1 = ray(hv, (0, 3, 1.82), (0, -1, 0))[0], ray(hv, (0, 3, 2.08), (0, -1, 0))[0]
    car.add('hood', 'trim', tube([m0 - [0, .01, 0], (m0 + m1) / 2 + [0, .03, 0], m1 + [0, .035, 0], m1 + [0, .06, .10]], [.012, .022, .026, .004], 8, 'chrome'), plate([(-.10, 0), (.10, 0), (-.13, .085)], .012, .004, 'chrome').T((0, m0[1] + .01, 1.93), (0, -PI / 2, 0)))   # mascaron

    # ---- blindaje
    dl = doors.where(doors.m[:, 2] < .5); sh = shell.where(shell.m[:, 2] < .3)
    for s, nm in ((1, 'door_L'), (-1, 'door_R')):
        car.add(nm, 'trim', armor(dl, lambda p: np.maximum(sd_poly(side(p), [(.36, .98), (.34, .64), (-.33, .64), (-.35, .98)], .03), .4 - p[:, 0] * s), .012, 'iron', .085, .011))
        # reja de la ventanilla
        g = [tube([(s * lerp(.905, .775, t), 1.225 + t * .53, lerp(.33, .19, t)), (s * lerp(.905, .775, t), 1.225 + t * .53, lerp(-.36, -.32, t))], .0085, 5, 'iron') for t in np.linspace(.06, .94, 6)] + [tube([(s * .915, 1.225, z), (s * .785, 1.76, z * .82 - .01)], .0085, 5, 'iron') for z in np.linspace(-.34, .30, 6)]
        car.add(nm, 'trim', *g)
        J(armor(sh, lambda p: np.maximum(sd_poly(side(p), [(-.68, 1.05), (-.66, .62), (-1.0, .62), (-1.12, .88), (-1.12, 1.05)], .02), .4 - p[:, 0] * s), .012, 'iron', .085, .011))
        J(armor(sh, lambda p: np.maximum(sd_poly(side(p), [(1.0, .98), (.98, .60), (.55, .60), (.53, 1.0)], .02), .4 - p[:, 0] * s), .012, 'rust', .085, .011))
        # estribos y chimeneas
        J(rbox(.17, .035, 1.32, .01, 'iron').T((s * .99, .50, .05)), *[rbox(.15, .008, .02, .003, 'steel').T((s * .99, .521, .05 + (i - 5) * .11)) for i in range(11 if hi else 0)])
        st = smooth_path([(s * .80, .60, -.62), (s * .80, 1.95, -.62), (s * .86, 2.14, -.74)], .09, 4); J(tube(st, .058, 14, 'chrome', hollow=True)); car.empty('exhaust_' + ('L' if s > 0 else 'R'), st[-1], st[-1] - st[-2])
        J(lathe([(1.18, .072), (1.20, .080), (1.80, .080), (1.82, .072)], 14, 'y', r=.006, mat='gunmetal').T((s * .80, 0, -.62)))
        if hi:
            for k in range(6):
                for a in (0, 1.1, -1.1, 2.2, -2.2): J(rbox(.018, .055, .006, .002, 'void').T((s * .80 + math.cos(a) * .080 * s, 1.27 + k * .092, -.62 + math.sin(a) * .080), (0, PI / 2 - a if s > 0 else -PI / 2 + a, 0)))
        for y in (1.30, 1.72): J(rbox(.17, .025, .03, .006, 'steel').T((s * .72, y, -.56), (0, s * .5, 0)))
    # reja del parabrisas
    if hi:
        for i in range(7): x = (i - 3) * .19; J(tube([(x, 1.27, .625 - .25 * (abs(x) / .86)**2.2), (x * .84, 1.775, .425 - .16 * (abs(x) / .86)**2.2)], .0085, 5, 'iron'))
        for t in (.30, .68): J(tube([(x * (1 - .16 * t), 1.27 + t * .505, .63 - .20 * t - (.25 - .09 * t) * (abs(x) / .86)**2.2) for x in np.linspace(-.72, .72, 7)], .0085, 5, 'iron'))
    # barra de focos
    J(tube(smooth_path([(-.62, 1.86, .06), (-.62, 1.985, .08), (.62, 1.985, .08), (.62, 1.86, .06)], .06, 3), .022, 8, 'iron'))
    for i in range(5): t, l = spot(.082, ((i - 2) * .235, 2.02, .12), (.05, 0, 0), 'white' if i % 4 else 'yellow'); J(t); car.add('body', 'light', l)

    # ---- quitanieves en cuna
    car.node('bumper_F', (0, .5, 2.25)); F = lambda *m: car.add('bumper_F', 'trim', *m); ya, yb = .17, .84
    zc = lambda y: .10 * ((y - .5) / .34)**2; ys_ = np.linspace(ya, yb, 7)
    prof = [(zc(y), y) for y in ys_] + [(zc(y) - .028, y) for y in ys_[::-1]]
    pth = [(1.09, 0, 2.21), (.55, 0, 2.355), (0, 0, 2.50), (-.55, 0, 2.355), (-1.09, 0, 2.21)]
    # fuera = T x arriba: recorriendo hacia -X, fuera = -Z -> perfil con signo cambiado
    n_ = 7; P = []
    for a, b in zip(pth[:-1], pth[1:]): P += [A(a) + (A(b) - A(a)) * t for t in np.linspace(0, 1, 5)[:-1]]
    blade = sweep(P + [A(pth[-1])], [(-a, b) for a, b in prof], .004, mat='paint'); blade.m[:, 2] = np.where((np.abs(blade.p[:, 1] - ya) < .06) | (np.abs(blade.p[:, 1] - yb) < .03), 1, .35); car.add('bumper_F', 'paint', blade)
    for s in (-1, 1):
        e0, e1 = A([s * 1.10, 0, 2.215]), A([0, 0, 2.512]); u = nrm(e1 - e0); nn = A([-u[2] * -s, 0, 0]) ; nn = nrm(np.cross(u, [0, 1, 0]) * -s)
        F(tube([e0 + [0, ya + .01, .10], e1 + [0, ya + .01, .10]], .026, 8, 'steel'), tube([e0 + [0, yb, .085], e1 + [0, yb, .085]], .022, 8, 'iron'))
        for t in (.08, .36, .64, .92): c = e0 + (e1 - e0) * t; F(rbox(.035, .62, .06, .008, 'iron').T(c - [0, 0, .06] + [0, .5, 0], (0, -s * .4, 0)))
        for t in np.linspace(.10, .92, 5): c = e0 + (e1 - e0) * t; F(spike(.19, .032, 8, 'steel').M(basis(nn + [0, .02, 0]), c + [0, .30, 0] + nn * .03)); F(spike(.15, .027, 8, 'steel').M(basis(nn + [0, .25, 0]), c + [0, .80, 0] + nn * .08)) if hi else None
        F(rbox(.10, .12, .62, .012, 'iron').T((s * .45, .56, 2.02)), tube([(s * .45, .72, 1.85), (s * .45, .72, 2.38)], .030, 8, 'yellow'), tube([(s * .45, .72, 2.1), (s * .45, .72, 2.42)], .018, 8, 'chrome'))
        F(plate([(-.12, 0), (.12, 0), (.03, .40), (-.03, .40)], .02, .005, 'iron').T((s * 1.10, .45, 2.21), (0, PI / 2 - s * .0, 0)))
    F(plate([(-.05, -.42), (.05, -.42), (.05, .32), (0, .42), (-.05, .32)], .03, .008, 'steel').T((0, .52, 2.575)), spike(.20, .045, 10, 'steel').T((0, .40, 2.58)))
    # trasera
    car.node('bumper_R', (0, .55, -2.6)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    B(rbox(2.02, .16, .09, .018, 'iron').T((0, .54, -2.64)), rbox(.12, .12, .16, .015, 'steel').T((0, .50, -2.70)), ball(.04, mat='chrome', seg=12).T((0, .60, -2.74)), tube([(0, .52, -2.74), (0, .60, -2.74)], .018, 7, 'steel'))
    for s in (-1, 1): B(rbox(.09, .12, .28, .01, 'iron').T((s * .5, .54, -2.50)), torus(.05, .015, 14, 6, 'x', 'red').T((s * .62, .50, -2.71)), *[bolt(.016, .012, 'steel').T((s * x, .56, -2.685), (PI, 0, 0)) for x in (.30, .42, .80, .92)])
    car.add('trunk', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .84, -2.578)))

    # ---- mecanica, bajos e interior
    e = lean(.66, v8, 1.0, False, None, 'teal', hi).T((0, .82, 1.42)); J(e, lathe([(0, .17), (.09, .17), (.09, .0)], 18, 'y', r=.01, mat='chrome').T((0, 1.05, 1.42))); car.empty('engine', (0, 1.15, 1.4), (0, 1, 0))
    J(rbox(1.20, .02, 1.5, .004, 'black').T((0, .56, 1.42)), rbox(1.16, .60, .02, .004, 'black').T((0, .85, .72)), rbox(.90, .46, .05, .01, 'iron').T((0, .86, 2.0)))
    for s in (-1, 1): J(rbox(.02, .50, 1.35, .004, 'black').T((s * .58, .80, 1.40)), rbox(.02, .5, .35, .004, 'black').T((s * .86, .80, .68)))
    J(underbody(car, .46, 1.95, -2.4, .62), wheelwell(car, ZF, AF + .012, RF, .60, .93), wheelwell(car, ZR, AF + .012, RF, .60, .93))
    for z in (ZF, ZR):
        J(tube([(-.70, RF, z), (.70, RF, z)], .055, 9, 'iron'), ball(.15, .14, .16, 12, 'iron').T((.12, RF, z)))
        for s in (-1, 1): J(spring(.075, .014, .34, 4, 'yellow', 5).T((s * .52, RF + .05, z)) if hi else None)
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .6, 0))
    I(tub(.84, .58, 1.14, -.46, .60, 'black', .10), soft(1.40, .20, .50, .3, 14, 'tan').T((0, .80, -.18)), soft(1.40, .56, .16, .3, 14, 'tan').T((0, 1.10, -.38), (-.12, 0, 0)), dash(1.62, .36, .60, .98, 1.17, 'iron', ((.40, 2),)))
    I(steering(.20, 'black', 3, 'chrome').T((.40, 1.13, .18), (-.70, 0, 0)))
    if hi: I(tube(smooth_path([(.05, .66, .15), (.02, 1.0, .10), (.06, 1.10, .02)], .1, 3), .009, 6, 'chrome'), ball(.028, mat='red', seg=10).T((.06, 1.115, .01)))
    car.node('driver', (.40, .92, -.2)); car.add('driver', 'trim', lean(0.7, figure, 'chelo', ((.14, .30, .42), (-.14, .30, .42))).T((.40, .90, -.20), (0, 0, 0), .95))
    kw = dict(style='steelie', col='cream', lip='steel', dish=.05, knobs='mud'); w = lean(.85, wheel, RF, d.widthF, .225, **kw); wheels4(car, w, w)


if __name__ == '__main__': run('rompeolas', build, q=.88)
