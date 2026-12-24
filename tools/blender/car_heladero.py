"""EL HELADERO: furgoneta de helados de los 60 con cucurucho siniestro y ariete."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *


def cone_monster():
    """Cucurucho gigante con cara. Origen en la punta del barquillo, eje +Y. Alto ~ .95."""
    ms = [lathe([(0, .015), (.02, .05), (.46, .185), (.475, .205), (.515, .205), (.52, .17)], 24, 'y', r=.006, mat='wafer')]
    for s in (-1, 1):   # reticula del barquillo
        for i in range(9 if Q > .7 else 0): a = i / 9 * 2 * PI; t = np.linspace(0, 1, 7); ms.append(tube(np.stack([np.sin(a + s * t * 1.5) * (.05 + .137 * t), .02 + .44 * t, np.cos(a + s * t * 1.5) * (.05 + .137 * t)], -1), .0075, 4, 'wafer', caps=False))
    # bola con goterones
    n, k = cnt(26, 12), cnt(15, 8); a = np.arange(n) / n * 2 * PI; b = np.linspace(-.62, PI / 2, k + 1); R = .245
    dr = .05 * np.sin(a * 5 + .6) + .035 * np.sin(a * 3 + 2) ; P = []
    for bb in b:
        w = sstep(.1, -.62, bb); P.append(np.stack([np.sin(a) * math.cos(bb) * R * (1 + .02 * np.sin(a * 7 + bb * 5)), .66 + math.sin(bb) * R * .95 - w * (.05 + dr), np.cos(a) * math.cos(bb) * R * (1 + .02 * np.sin(a * 7 + bb * 5))], -1))
    P = np.stack(P); N = nrm(P - [0, .64, 0]); m = grid(P, N, closed_v=True).mat('pink', rough=.28); ms.append(m)
    ms += [ball(.17, .155, .17, 18, 'cream').T((0, .89, -.01)), lathe([(-.02, .19), (0, .20), (.05, .165)], 20, 'y', r=.02, arc=2, mat='choco').T((0, .955, -.01)), ball(.168, .12, .168, 18, 'choco', -.05).T((0, .945, -.01)), ball(.052, mat='red', seg=12).T((.02, 1.09, 0)), tube(smooth_path([(.02, 1.13, 0), (.03, 1.20, .01), (.07, 1.24, .02)], .05, 3), .006, 5, 'green')]
    if Q > .7:
        for i in range(22): t = rng.random(3); a_, b_ = t[0] * 6.28, .35 + t[1] * 1.0; q = A([math.sin(a_) * math.cos(b_), math.sin(b_), math.cos(a_) * math.cos(b_)]); ms.append(rbox(.010, .010, .036, .003, ('yellow', 'teal', 'white', 'red')[i % 4]).M(basis(np.cross(q, t - .5)), q * [.171, .123, .171] + [0, .945, -.01]))
    # cara: ojos desiguales, ceno y boca dentada
    for s, r in ((1, .062), (-1, .050)): c = A([s * .088, .715, .205]); ms += [ball(r, seg=14, mat='white').T(c), ball(r * .55, r * .55, r * .3, 10, 'red').T(c + [-s * .008, -.004, r * .80]), ball(r * .30, r * .30, r * .2, 8, 'gloss').T(c + [-s * .008, -.004, r * 1.0]), soft(.15, .04, .06, .7, 10, 'choco').T(c + [0, r + .012, .015], (0, 0, s * .45))]
    q = lambda t, dy, o: A([math.sin(t) * (.205 + o), .600 + .075 * (abs(t) / .95)**2 - .045 + dy, math.cos(t) * (.232 + o)])   # sonrisa: comisuras arriba
    tt = np.linspace(-.95, .95, 13); ms.append(tube([q(t, 0, -.012) for t in tt], .052 * np.sqrt(np.maximum(1 - (tt / .97)**4, .02)), 8, 'void')); ms.append(tube([q(t, .050 * math.sqrt(max(1 - (t / .97)**4, .02)), .012) for t in tt], .009, 5, 'red')); ms.append(tube([q(t, -.050 * math.sqrt(max(1 - (t / .97)**4, .02)), .010) for t in tt], .011, 5, 'red'))
    for i in range(9):
        t = -.80 + i * .20; h = .050 * math.sqrt(1 - (t / .97)**4); ms.append(spike(.055 if i % 4 else .072, .017, 5, 'white', False).T(q(t, h - .004, .026), (PI / 2, 0, 0)))
        if i < 8: ms.append(spike(.042, .015, 5, 'white', False).T(q(t + .10, -h + .004, .024), (-PI / 2, 0, 0)))
    return join(ms)


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF, AF = d.radiusF, d.radiusF + .065
    E0, E1 = -2.27, 2.13; J = lambda *m: car.add('body', 'trim', *m)
    lines = [
        ([(E0, .80), (E1, .68)], [(E0, .36), (-1, .30), (1, .30), (E1, .36)]),
        ([(E0, .92), (1.4, .92), (E1, .80)], [(E0, .39), (-1, .33), (1, .33), (E1, .39)]),
        ([(E0, .955), (1.4, .965), (E1, .845)], [(E0, .72), (E1, .72)]),
        ([(E0, .955), (1.4, .96), (E1, .84)], [(E0, 1.06), (E1, 1.06)]),
        ([(E0, .945), (1.3, .945), (E1, .82)], [(E0, 1.10), (E1, 1.09)]),
        ([(E0, .885), (1.0, .885), (1.6, .86), (E1, .74)], [(E0, 1.72), (1.0, 1.73), (1.7, 1.70), (E1, 1.62)]),
        ([(E0, .60), (1.0, .60), (E1, .48)], [(E0, 1.82), (1.0, 1.83), (1.7, 1.80), (E1, 1.70)]),
        (0, [(E0, 1.845), (1.0, 1.86), (1.7, 1.83), (E1, 1.72)]),
    ]
    shell = loft(stations(E0, E1, .105), lines, [0, .05, .3, .02, .02, .13, .5, .9], [0, 2, 2, 0, 5, 1, 3, 0], [1, 1, 1, 1, 1, 3, 1, 1], ends=(.05, .11), cap_rows=8)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); x = x.copy()
        for az, amt in ((ZF, .055), (ZR, .055)):
            r = np.hypot(z - az, y - RF); x += np.sign(x) * amt * np.where(r < AF, 1, np.exp(-((r - AF) / .06)**2)) * sstep(.6, .9, ax)
        we = sstep(1.1, 2.2, z); z = z - we * (.24 * (ax / .85)**2.6 + .56 * np.maximum(y - 1.10, 0)**1.25 + .10 * sstep(.62, .36, y)) + we * .05 * np.exp(-((y - .86) / .22)**2)
        return np.stack([x, y, z], 1)
    shell = warp(shell, W).mat('paint')

    # ---- ventanas recortadas en la propia carroceria
    def wins(p, n):
        q = side(p); lat = (.5 - np.abs(n[:, 0])) * .3; fr = (.3 - n[:, 2]) * .4
        return dict(windshieldL=np.maximum(sd_poly(front(p), [(.035, 1.15), (.735, 1.15), (.665, 1.625), (.035, 1.655)], .08), fr), windshieldR=np.maximum(sd_poly(front(p), [(-.035, 1.15), (-.735, 1.15), (-.665, 1.625), (-.035, 1.655)], .08), fr),
                    L=np.maximum(sd_poly(q, [(1.52, 1.15), (1.30, 1.63), (.86, 1.63), (.86, 1.15)], .07), lat),
                    rearL=np.maximum(np.maximum(sd_poly(front(p), [(.09, 1.18), (.66, 1.18), (.62, 1.60), (.09, 1.60)], .07), (.4 + n[:, 2]) * .4), -p[:, 0]), rearR=np.maximum(np.maximum(sd_poly(front(p), [(-.09, 1.18), (-.66, 1.18), (-.62, 1.60), (-.09, 1.60)], .07), (.4 + n[:, 2]) * .4), p[:, 0]))
    D = lambda m: np.minimum.reduce(list(wins(m.p, m.n).values())); s0 = shell; shell = refine(shell, D(shell), .06); shell = clip(shell, -D(shell)); J(loop_tube(shell, .013, 5, .001, .003, 'rubber')); shell = join([shell, flange(shell, .007, .03, .5)])
    for nm in ('windshieldL', 'windshieldR', 'L', 'rearL', 'rearR'):
        k = clip(s0, wins(s0.p, s0.n)[nm] - .004).off(-.008); car.add('glass_' + nm, 'glass', k.where(k.p[:, 0] > 0) if nm == 'L' else k)
        if nm == 'L': car.add('glass_R', 'glass', k.where(k.p[:, 0] < 0))
    # ventanilla de venta (lado derecho) y panel de anuncios (izquierdo)
    sell = lambda p: np.maximum(sd_box(side(p), (-.52, 1.36), .62, .255, .05), .5 + p[:, 0]); shell = refine(shell, sell(shell.p), .10); shell = clip(shell, -sell(shell.p)); J(loop_tube(shell, .015, 5, 0, .004, 'chrome')); shell = join([shell, flange(shell, .008, .06, .7)])
    for z in (ZF, ZR): shell = arch(shell, z, RF, AF, xmin=.6, lip=.012, depth=.05)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_box(front(p), (0, .84), .50, .145, .05), 1.6 - p[:, 2]), .006, .004, .025)
    shell, trunk = cut_fn(shell, lambda p: np.maximum(sd_box(front(p), (0, 1.07), .74, .60, .06), p[:, 2] + 2.0), .007, .004, .03)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(1.60, 1.10), (1.33, 1.67), (.80, 1.67), (.80, .48), (.90, .40), (1.0, .40), (1.62, .84)], .05), .5 - np.abs(p[:, 0])), .007, .004, .03)
    gr = lambda p: np.maximum(sd_box(front(p), (0, .575), .40, .065, .05), 1.6 - p[:, 2]); shell, bk = recess_fn(shell, gr, .08, .05, r=.012, mat='void'); J(bk)
    for s in (-1, 1): shell, _ = recess_fn(shell, lambda p: np.maximum(sd_circle(front(p), (s * .625, .82), .112), 1.5 - p[:, 2]), .08, .045, r=.010, mat='void', back=False)
    car.add('body', 'paint', shell); add_panel(car, 'hood', hood, (0, .985, 2.05)); add_panel(car, 'trunk', trunk, (0, 1.67, -2.28)); add_doors(car, doors, (.95, .85, 1.55), 'cream', (.98, .92), None, .04, False)
    sk = shell.where(shell.m[:, 2] < .2); J(clip(sk, np.maximum(.95 - sk.p[:, 1], sk.p[:, 2] - .80)).flip(.022).mat('cream'))
    # junquillo cromado de cintura
    sv = bvh_of(s0)
    for s in (-1, 1):
        L_ = [ray(sv, (s * 1.6, 1.08, z), (-s, 0, 0))[0] for z in np.linspace(-2.18, 1.70, 14)]; L_ = [q for q in L_ if q is not None]; J(tube(L_, .013, 5, 'chrome', squash=1.3))
    fz = lambda x, y: ray(sv, (x, y, 5), (0, 0, -1))[0][2]
    J(tube([(x, 1.08, fz(x, 1.08)) for x in np.linspace(-.74, .74, 11)], .013, 5, 'chrome')); J(sweep([(0, y, fz(0, y) + .004) for y in np.linspace(1.12, 1.67, 5)], [(-.022, -.006), (.022, -.006), (.018, .008), (-.018, .008)], .003, up=(0, .4, 1), mat='chrome'))
    for i in range(3): y = .545 + i * .032; J(tube([(x, y, fz(x, .66) - .012) for x in np.linspace(-.37, .37, 7)], .009, 6, 'chrome'))
    for s in (-1, 1):
        z = fz(s * .625, .82 + .115) + .012; R = euler((-.02, s * .26, 0)); tr, li = headlight(.098, .07); pos = A([s * .625, .82, z]); J(tr.M(R, pos), lathe([(-.13, .121), (-.012, .121), (.006, .114), (.008, .104)], 24, 'z', r=.004, mat='chrome').M(R, pos), soft(.24, .05, .07, .6, 10, 'chrome').M(R, pos + [0, .105, .01])); car.add('body', 'light', *[m.M(R, pos) for m in li]); car.empty('headlight_' + ('L' if s > 0 else 'R'), pos + [0, 0, .03])
        zz = fz(s * .66, .66); car.add('body', 'light', lamp(lathe([(0, .042), (.02, .036), (.03, 0)], 12, 'z', r=.01), 'orange', .66).M(R, (s * .64, .655, zz + .005)))
        car.add('body', 'light', lamp(lathe([(0, .055), (.025, .045), (.035, 0)], 14, 'z', r=.01), 'red').T((s * .83, .92, -2.305), (0, PI, 0)), lamp(lathe([(0, .04), (.02, .034), (.03, 0)], 12, 'z', r=.01), 'orange', .66).T((s * .83, .80, -2.305), (0, PI, 0)))
        J(lathe([(-.01, .066), (.012, .062), (.012, .052)], 16, 'z', mat='chrome').T((s * .83, .92, -2.30), (0, PI, 0)))
        J(tube(smooth_path([(s * .90, 1.12, 1.66), (s * 1.02, 1.20, 1.74), (s * 1.02, 1.46, 1.70), (s * .86, 1.55, 1.50)], .04, 3), .010, 6, 'chrome'), rbox(.13, .20, .025, .012, 'chrome').T((s * 1.03, 1.34, 1.72)))
        gz = bvh_of(clip(s0, wins(s0.p, s0.n)['windshieldL' if s > 0 else 'windshieldR'] - .02)); wp = [ray(gz, (x, y, 5), (0, 0, -1))[0] for x, y in ((s * .12, 1.145), (s * .30, 1.24), (s * .52, 1.36))]; J(tube([q + [0, 0, .014] for q in wp if q is not None], .007, 5, 'black'))

    # ---- toldo, mostrador y rotulo del techo
    aw = []; n = 11
    for i in range(n):
        z0, z1 = -1.17 + i * 1.30 / n, -1.17 + (i + 1) * 1.30 / n; c = 'pink' if i % 2 else 'cream'; pr = [(-.925, 1.665), (-1.20, 1.585), (-1.32, 1.50), (-1.32, 1.435)]
        P = A([[(x, y, z) for z in (z0, z1)] for x, y in pr]); P[3, :, 1] += [-.012, -.012]; mid = A([[(x, y, z) for z in (z0, (z0 + z1) / 2, z1)] for x, y in pr]); mid[3, 1, 1] -= .035; nn = nrm(np.stack([np.broadcast_to(A(v), (3, 3)) for v in ((-.3, 1, 0), (-.4, 1, 0), (-1, .5, 0), (-1, 0, 0))])); g = grid(mid, nn).mat(c); aw += [g, g.flip(.004)]
    J(*aw); J(tube([(-1.31, 1.505, -1.17), (-1.31, 1.505, .13)], .010, 6, 'chrome'), *[tube([(-1.31, 1.50, z), (-.94, 1.33, z)], .008, 5, 'chrome') for z in (-1.15, .11)])
    J(rbox(.24, .03, 1.28, .01, 'alu').T((-1.03, 1.085, -.52)), rbox(.50, .035, 1.24, .008, 'alu').T((-.68, 1.07, -.52)))
    if hi:
        for i in range(4): J(lathe([(0, .008), (.13, .032), (.135, .036), (.14, .036)], 10, 'y', mat='wafer').T((-1.05, 1.105, -.95 + i * .085)), ball(.04, seg=10, mat=('pink', 'cream', 'choco', 'teal')[i]).T((-1.05, 1.26, -.95 + i * .085)))
        for i, c in enumerate(('red', 'yellow', 'choco')): J(lathe([(0, .03), (.12, .03), (.15, .012), (.18, .010), (.18, 0)], 10, 'y', r=.006, mat=c).T((-.98, 1.10, -.18 + i * .08)))
    top_y = lambda x, z: ray(sv, (x, 4, z), (0, -1, 0))[0][1]
    for s in (-1, 1):
        bd = plate([(-.78, 0), (.78, 0), (.74, .27), (.40, .33), (-.40, .33), (-.74, .27)], .03, .008, 'paint', r=.05); car.add('body', 'paint', bd.T((s * .60, 1.80, -1.15), (0, s * PI / 2, 0))); J(*[tube([(s * .60, 1.80, z), (s * .28, 1.84, z)], .012, 5, 'chrome') for z in (-1.7, -.6)])
    cm = cone_monster(); J(cm.T((0, 1.64, .40), (.14, 0, 0), .82)); J(torus(.165, .022, 20, 7, 'y', 'chrome').T((0, 1.965, .45), (.1, 0, 0)), *[tube([(s * .17, 1.98, .45 + t * .12), (s * .38, 1.84, .45 + t * .35)], .013, 6, 'chrome') for s in (-1, 1) for t in (-1, 1)])
    for s in (-1, 1): J(lathe([(0, .03), (.10, .05), (.17, .085), (.22, .13), (.224, .128), (.17, .078), (.10, .0)], 16, 'z', r=.002, mat='chrome').T((s * .52, 1.90, 1.02), (0, s * .15, 0)), rbox(.04, .08, .06, .01, 'black').T((s * .52, 1.86, 1.06)))   # bocinas

    # ---- ariete-cucurucho y defensas
    car.node('bumper_F', (0, .45, 2.15)); F = lambda *m: car.add('bumper_F', 'trim', *m); xs = np.linspace(-.80, .80, 11); zz = 2.215 - .24 * (np.abs(xs) / .85)**2.6
    F(sweep(smooth_path(np.concatenate([[(-.99, .44, 1.75)], np.stack([xs, np.full(11, .44), zz], 1), [(.99, .44, 1.75)]]), .08, 2), [(.02, -.08), (-.03, -.06), (-.045, 0), (-.03, .06), (.02, .08)], .012, mat='chrome'))
    L_ = .52; F(lathe([(-.05, .15), (-.02, .165), (.02, .165), (.03, .145), (L_, .012), (L_ + .01, 0)], 20, 'z', r=.004, mat='gold').T((0, .47, 2.24)), rbox(.30, .22, .10, .015, 'iron').T((0, .46, 2.19)))
    for s in (-1, 1):
        for i in range(8 if hi else 0): a = i / 8 * 2 * PI; t = np.linspace(0, 1, 7); rr = .147 * (1 - t) + .014 * t; F(tube(np.stack([np.sin(a + s * t * 2.2) * rr, .47 + np.cos(a + s * t * 2.2) * rr, 2.27 + (L_ - .03) * t], -1), .0065, 4, 'brass', caps=False))
        for x in (.36, .60): z = 2.215 - .24 * (x / .85)**2.6; F(spike(.16, .026, 8, 'steel').M(basis([s * x * .4, 0, 1]), [s * x, .44, z + .035]))
        F(rbox(.07, .08, .30, .01, 'iron').T((s * .42, .43, 2.02)))
    for i in range(9 if hi else 0): a = i / 9 * 2 * PI; F(bolt(.013, .01, 'steel').T((math.sin(a) * .155, .47 + math.cos(a) * .155, 2.262)))
    car.node('bumper_R', (0, .45, -2.33)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    B(sweep(smooth_path([(-.98, .44, -2.05), (-.92, .44, -2.355), (.92, .44, -2.355), (.98, .44, -2.05)], .08, 2), [(-.02, -.07), (.03, -.05), (.042, 0), (.03, .05), (-.02, .07)], .012, mat='chrome'), rbox(.80, .03, .22, .008, 'iron').T((0, .37, -2.42)))
    for s in (-1, 1): B(rbox(.06, .15, .06, .014, 'chrome').T((s * .45, .45, -2.40)), rbox(.07, .07, .24, .01, 'iron').T((s * .42, .42, -2.22)))
    car.add('trunk', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .66, -2.325)))
    car.add('trunk', 'trim', tube([(.0, .53, -2.322), (.0, 1.62, -2.322)], .006, 4, 'rubber'), tube(smooth_path([(-.08, .95, -2.32), (-.08, .95, -2.37), (-.08, 1.12, -2.37), (-.08, 1.12, -2.32)], .02, 2), .010, 6, 'chrome'), *[rbox(.10, .035, .02, .005, 'chrome').T((s * .71, y, -2.325)) for s in (-1, 1) for y in (.70, 1.10, 1.50)])
    # parches de chapa
    sh = shell.where(shell.m[:, 2] < .3)
    J(armor(sh, lambda p: np.maximum(sd_poly(side(p), [(.70, .95), (.72, .45), (.30, .42), (.28, .92)], .02), .4 - p[:, 0]), .006, 'rust', .08), armor(sh, lambda p: np.maximum(sd_poly(side(p), [(-1.95, .90), (-1.95, .48), (-2.2, .50), (-2.2, .98)], .02), .4 + p[:, 0]), .006, 'iron', .08))

    # ---- mecanica, interior de venta y cabina
    J(lean(.66, v8, .8, False, None, 'red', hi).T((0, .72, 1.62))); car.empty('engine', (0, .95, 1.95), (0, .6, .8))
    for s in (-1, 1):
        p = smooth_path([(s * .60, .27, .6), (s * .74, .25, -.1), (s * .74, .25, -.75), (s * 1.0, .25, -.90)], .06, 3); J(tube(p, .036, 9, 'iron', hollow=True)); car.empty('exhaust_' + ('L' if s > 0 else 'R'), p[-1], (s, 0, -.3)); J(rbox(.02, .5, .20, .004, 'black').T((s * .70, .60, 1.66)), rbox(.02, .55, .36, .004, 'black').T((s * .84, .62, .62)))
    J(underbody(car, .27, 1.8, -2.15, .66), wheelwell(car, ZF, AF + .012, RF, .58, .90), wheelwell(car, ZR, AF + .012, RF, .56, .90)); J(rbox(1.7, .02, 3.05, .004, 'gray').T((0, .50, -.72)), rbox(1.7, .02, .95, .004, 'black').T((0, .42, 1.35)))
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .5, 0))
    I(rbox(.50, .58, 1.5, .02, 'alu').T((-.55, .78, -.50)), rbox(.42, 1.1, .60, .03, 'white').T((.60, 1.05, -1.6)), rbox(.40, .72, .9, .02, 'cream').T((.62, .87, -.5)), *[lathe([(0, .10), (.03, .10), (.04, .05), (.07, .03), (.075, 0)], 14, 'y', r=.006, mat='chrome').T((-.50, 1.075, -.95 + i * .26)) for i in range(4)])
    I(seat('redleather', .55, .48, 'cream').T((.42, .62, .82)), seat('redleather', .55, .48, 'cream').T((-.42, .62, .82)), dash(1.36, 1.38, 1.68, .86, 1.07, 'pink', ((.42, 1),)), steering(.21, 'cream', 2, 'chrome').T((.42, 1.10, 1.36), (-.95, 0, 0)))
    car.node('driver', (.42, .75, .78)); car.add('driver', 'trim', lean(0.75, figure, 'cucurucho', ((.15, .30, .50), (-.15, .30, .50))).T((.42, .76, .78), (0, 0, 0), .97))
    kw = dict(style='steelie', col='pink', lip='chrome', dish=.025); wheels4(car, wheel(RF, d.widthF, .20, **kw), wheel(RF, d.widthR, .20, **kw))


if __name__ == '__main__': run('heladero', build)
