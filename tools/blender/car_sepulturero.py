"""SEPULTURERO: coche funebre de los 60 con aletas, ataud a la vista, costillar de acero y lanzas en los bujes."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *


def skull(k=1.):
    """Craneo mirando a +Z, ~22 cm de alto a escala 1."""
    ms = [ball(.075, .085, .095, 18, 'bone').T((0, .10, 0)), soft(.105, .075, .10, .6, 12, 'bone').T((0, .035, .035)), soft(.085, .035, .075, .6, 10, 'bone').T((0, -.018, .040))]
    for s in (-1, 1): ms += [ball(.024, .026, .018, 10, 'void').T((s * .032, .088, .082)), ball(.02, .016, .022, 8, 'bone').T((s * .055, .055, .058))]
    ms.append(plate([(-.012, 0), (.012, 0), (0, .028)], .02, .002, 'void').T((0, .045, .086)))
    for i in range(6): ms.append(rbox(.010, .024, .012, .003, 'white').T(((i - 2.5) * .0125, .008, .082 - abs(i - 2.5) * .003)))
    o = join(ms); o.p *= k
    return o


def coffin(L=1.95, W=.62, H=.40):
    out = [(-.16, -.5), (.16, -.5), (.5, .20), (.24, .5), (-.24, .5), (-.5, .20)]; sc = lambda k: [(x * W * k, z * L * (1 - (1 - k) * .3)) for x, z in out]
    a = plate(sc(1), H * .62, .012, 'wood').M(basis([0, -1, 0], (0, 0, 1)), (0, H * .31, 0)); b = plate(sc(1.06), .035, .012, 'wood').M(basis([0, -1, 0], (0, 0, 1)), (0, H * .64, 0)); c = plate(sc(.86), H * .24, .035, 'wood').M(basis([0, -1, 0], (0, 0, 1)), (0, H * .76, 0))
    ms = [a, b, c, rbox(.05, .012, .95, .004, 'gold').T((0, H * .885, .05)), rbox(.30, .012, .05, .004, 'gold').T((0, H * .885, .28))]
    for s in (-1, 1):
        for z in (-.45, .05, .5): w = np.interp(z, [-L / 2, L * .2, L / 2], [.16, .5, .24]) * W; ms.append(tube(smooth_path([(s * w, H * .36, z - .09), (s * (w + .045), H * .34, z - .08), (s * (w + .045), H * .34, z + .08), (s * w, H * .36, z + .09)], .02, 2), .009, 6, 'gold'))
    return join(ms)


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF, RR = d.radiusF, d.radiusR; AF, AR = RF + .06, RR + .055
    E0, E1 = -2.68, 2.66; J = lambda *m: car.add('body', 'trim', *m)
    lines = [
        ([(E0, .74), (0, .80), (E1, .70)], [(E0, .36), (-2.0, .28), (-1, .20), (1.2, .20), (E1, .30)]),
        ([(E0, .84), (0, .91), (E1, .80)], [(E0, .39), (-2.0, .31), (-1, .23), (1.2, .23), (E1, .33)]),
        ([(E0, .90), (0, .965), (1.8, .965), (E1, .87)], [(E0, .56), (E1, .55)]),
        ([(E0, .90), (-1.6, .955), (0, .955), (1.8, .955), (E1, .86)], [(E0, .77), (-1.6, .72), (0, .70), (1.8, .71), (E1, .70)]),
        # filo superior de la aleta: sube hacia atras
        ([(E0, .885), (-1.6, .925), (0, .915), (1.7, .92), (E1, .82)], [(E0, 1.17), (-2.3, 1.115), (-1.4, .985), (-.4, .905), (1.0, .895), (2.2, .875), (E1, .845)]),
        ([(E0, .80), (-1.6, .83), (0, .84), (1.7, .83), (E1, .74)], [(E0, 1.165), (-2.3, 1.11), (-1.4, .985), (-.4, .915), (1.0, .905), (2.2, .885), (E1, .855)]),
        ([(E0, .66), (-1.6, .72), (0, .74), (1.7, .62), (E1, .55)], [(E0, .92), (-1.6, .915), (0, .91), (1.0, .90), (2.0, .875), (E1, .845)]),
        ([(E0, .3), (E1, .3)], [(E0, .925), (-1.6, .925), (0, .92), (1.0, .945), (2.0, .925), (E1, .875)]),
        (0, [(E0, .93), (-1.6, .93), (0, .92), (1.0, .965), (2.0, .945), (E1, .885)]),
    ]
    radii = [0, .05, .3, .03, [(E0, .018), (-1.5, .03), (0, .06), (E1, .06)], [(E0, .02), (-1.5, .04), (0, .1), (E1, .1)], .12, .5, .9]
    shell = loft(stations(E0, E1, .115), lines, radii, [0, 1, 1, 2, 0, 1, 3, 2, 0], [1, 1, 1, 2, 2, 1, 1, 1, 1], ends=(.03, .06), cap_rows=5)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); x = x.copy()
        for az, R, Ra, amt in ((ZF, RF, AF, .028), (ZR, RR, AR, .035)):
            r = np.hypot(z - az, y - R); x += np.sign(x) * amt * np.where(r < Ra, 1, np.exp(-((r - Ra) / .09)**2)) * sstep(.6, .85, ax)
        we = sstep(2.0, 2.72, z); wr = sstep(-2.2, -2.72, z)
        z = z + we * (.16 * (y - .6) - .13 * (ax / .85)**2.4) - wr * (.34 * (y - .62) - .07 * (ax / .85)**3 + .06 * sstep(.6, .8, ax) * sstep(.9, 1.1, y))
        return np.stack([x, y, z], 1)
    shell = warp(shell, W).mat('paint')

    # ---- cabina larga con zona acristalada para el ataud
    base = [(0, .90, 1.03), (.775, .885, .80), (.80, .90, -2.18), (0, .90, -2.34), (-.80, .90, -2.18), (-.775, .885, .80)]
    roof = [(0, 1.545, .52), (.61, 1.53, .40), (.62, 1.525, -2.08), (0, 1.535, -2.20), (-.62, 1.525, -2.08), (-.61, 1.53, .40)]

    def windows(p, n):
        q = side(p); lat = (.4 - np.abs(n[:, 0])) * .3; f = lambda pts, r=.05: np.maximum(sd_poly(q, pts, r), lat)
        return dict(windshield=np.maximum(sd_poly(front(p), [(-.69, .955), (.69, .955), (.56, 1.485), (-.56, 1.485)], .08), (.25 - n[:, 2]) * .4),
                    rear=np.maximum(sd_poly(front(p), [(-.60, .99), (.60, .99), (.52, 1.46), (-.52, 1.46)], .09), (.4 + n[:, 2]) * .4),
                    L=f([(.62, .955), (.345, 1.465), (-.36, 1.465), (-.36, .955)]), BL=f([(-.50, .965), (-.50, 1.455), (-1.19, 1.455), (-1.19, .965)], .10), CL=f([(-1.41, .965), (-1.41, 1.455), (-1.99, 1.455), (-1.99, .965)], .10))
    cabin(car, base, roof, [9, .10, .09, 9, .09, .10], [7, 24, 7, 7, 24, 7], windows, tint='chrome', trim_r=.010, seat_on=shell, seal=.012, arc=3, crown=.055, roof_r=.10, belly=.012, rows=5, roof_rows=6)
    shell = clip(shell, -np.maximum(sd_poly(top(shell.p), [(a[0] * .95, (a[2] + .7) * .975 - .7) for a in base]), .6 - shell.p[:, 1])); shell = join([shell, flange(shell, .004, .05, .3)])
    for az, R, Ra in ((ZF, RF, AF), (ZR, RR, AR)): shell = arch(shell, az, R, Ra, lip=.012, xmin=.55)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.70, 1.10), (0, 1.16), (.70, 1.10), (.60, 2.50), (0, 2.60), (-.60, 2.50)], .05), .7 - p[:, 1]), .006, .004, .025)
    lid = lambda p, g=0.: np.maximum(sd_box(front(p), (0, .74), .55 + g, .165 + g, .04), p[:, 2] + 2.4)
    J(clip(shell, lid(shell.p, .035)).off(-.040).mat('void'))   # fondo ciego: por la junta del porton se veia el ataud
    shell, trunk = cut_fn(shell, lid, .007, .004, .03)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.80, 1.4), (.80, .40), (.72, .27), (-.40, .27), (-.44, .40), (-.44, 1.4)], .05), .4 - np.abs(p[:, 0])), .007, .004, .03)
    # boca: costillar de acero
    gr = lambda p: np.maximum(sd_poly(front(p), [(-.50, .74), (.50, .74), (.42, .42), (-.42, .42)], .06), 2.2 - p[:, 2]); shell, bk = recess_fn(shell, gr, .14, .06, r=.012, mat='void', wear=.5); J(bk)
    for s in (-1, 1): shell, _ = recess_fn(shell, lambda p: np.maximum(sd_box(front(p), (s * .665, .71), .125, .070, .065), 2.0 - p[:, 2]), .08, .04, r=.008, mat='void', wear=.5, back=False)
    car.add('body', 'paint', shell); add_panel(car, 'hood', hood, (0, .96, 1.13)); add_panel(car, 'trunk', trunk, (0, .90, -2.72)); add_doors(car, doors, (.93, .60, .77), 'satin', (.80, -.28), (.86, .66), .05)
    sv = bvh_of(shell, hood); sd = bvh_of(shell, doors); fz = lambda x, y: (lambda h: h[2] if h is not None else 2.62)(ray(sv, (x, y, 5), (0, 0, -1))[0]); fb = lambda x, y: (lambda h: h[2] if h is not None else -2.70)(ray(sv, (x, y, -5), (0, 0, 1))[0])
    zt, zb = fz(0, .78), fz(0, .39)
    J(tube(smooth_path([(-.50, .75, fz(-.5, .77) + .002), (0, .755, zt + .004), (.50, .75, fz(.5, .77) + .002), (.42, .41, fz(.42, .39) + .002), (0, .405, zb + .004), (-.42, .41, fz(-.42, .39) + .002)], .05, 2), .016, 7, 'chrome', closed=True))
    J(tube([(0, .76, zt + .03), (0, .40, zb + .03)], .024, 8, 'steel'), *[ball(.034, .020, .034, 8, 'steel').T((0, .74 - i * .055, lerp(zt, zb, i / 6) + .035)) for i in range(7)])
    for s in (-1, 1):   # costillas
        for i in range(6): y = .715 - i * .052; w = lerp(.46, .36, i / 5); z0 = lerp(zt, zb, i / 5.5); J(tube(smooth_path([(0, y, z0 + .02), (s * w * .55, y + .012, z0 + .075), (s * w * .95, y - .012, z0 + .015), (s * w * 1.0, y - .045, z0 - .07)], .10, 4), .0135, 7, 'steel'))
        for q in (-.058, .058):   # faros dobles
            x = s * (.665 + q); z = fz(x, .795) - .022; R = euler((0, s * .12, 0)); tr, li = headlight(.054, .05); J(tr.M(R, (x, .71, z))); car.add('body', 'light', *[m.M(R, (x, .71, z)) for m in li])
        car.empty('headlight_' + ('L' if s > 0 else 'R'), (s * .665, .71, fz(s * .665, .80)))
        J(sweep([(s * x, .80, fz(s * x, .80) + .0) for x in (np.linspace(.53, .80, 5) if s < 0 else np.linspace(.80, .53, 5))], [(-.02, -.012), (.05, -.006), (.05, .006), (-.02, .012)], .004, mat='chrome'))
        # moldura lateral cromada y aleta
        ml = lambda z: np.interp(z, [-2.6, -1.6, 0, 2.45], [.775, .722, .702, .705]); da = lambda z: min(math.hypot(z - ZF, ml(z) - RF) - AF, math.hypot(z - ZR, ml(z) - RR) - AR)
        for nd, z0, z1 in (('body', -2.66, -.47), ('door_L' if s > 0 else 'door_R', -.42, .78), ('body', .83, 2.42)):
            L_ = [ray(sd, (s * 1.6, ml(z), z), (-s, 0, 0))[0] for z in np.linspace(z0, z1, 12) if da(z) > .02]; car.add(nd, 'trim', tube([q for q in L_ if q is not None], .012, 6, 'chrome', squash=1.5))
        fl = [ray(sv, (s * .872, 2, z), (0, -1, 0))[0] for z in np.linspace(-2.70, -1.0, 9)]; J(tube([q + [0, .004, 0] for q in fl if q is not None], .010, 5, 'chrome'))
        # pilotos bala en la punta de la aleta y daga cromada
        zz = fb(s * .845, .985) - .055; J(lathe([(-.05, .06), (.0, .062), (.02, .056), (.02, .045)], 16, 'z', r=.006, mat='chrome').T((s * .845, .985, zz + .06), (0, PI, 0))); car.add('body', 'light', lamp(lathe([(.0, .048), (.05, .040), (.13, .010), (.135, 0)], 16, 'z', r=.02, arc=2), 'red').T((s * .845, .985, zz + .045), (0, PI, 0)), lamp(lathe([(.0, .048), (.05, .040), (.10, .012), (.105, 0)], 16, 'z', r=.02, arc=2), 'red').T((s * .845, .855, fb(s * .845, .855) - .0), (0, PI, 0)))
        J(lathe([(-.05, .06), (.0, .062), (.02, .056), (.02, .045)], 16, 'z', r=.006, mat='chrome').T((s * .845, .855, fb(s * .845, .855) + .012), (0, PI, 0)))
    # adorno del capo: craneo alado
    h0 = ray(sv, (0, 3, 2.42), (0, -1, 0))[0]; car.add('hood', 'trim', skull(.62).T(h0 + [0, .012, 0]))
    for s in (-1, 1): car.add('hood', 'trim', plate([(0, 0), (-.20, .10), (-.27, .055), (-.21, .045), (-.24, .0), (-.17, .005), (-.18, -.03), (0, -.035)], .008, .003, 'chrome').T(h0 + [s * .045, .06, .0], (0, -PI / 2 + s * .35, 0)))
    if hi:
        L_ = [ray(sv, (0, 3, z), (0, -1, 0))[0] for z in np.linspace(1.2, 2.36, 7)]; car.add('hood', 'trim', tube([q for q in L_ if q is not None], .010, 5, 'chrome'))

    # ---- techo: corona, barras landau, faroles y candelabros
    for s in (-1, 1):
        rail = smooth_path([(s * .52, 1.56, .22), (s * .52, 1.655, .16), (s * .53, 1.655, -1.96), (s * .53, 1.56, -2.03)], .05, 3); J(tube(rail, .012, 7, 'chrome'))
        for i in range(6): z = .02 - i * .38; J(tube([(s * .525, 1.56, z), (s * .525, 1.65, z)], .009, 5, 'chrome'), spike(.10, .016, 6, 'chrome').T((s * .525, 1.665, z), (-PI / 2, 0, 0)))
        # landau en S en el pilar trasero
        t = np.linspace(-1, 1, 15); xs = lambda y: s * lerp(.835, .655, (y - .90) / .63); y = 1.21 + t * .20; J(tube(np.stack([xs(y) + s * .012, y, -.43 - .030 * np.sin(t * 2.6)], -1), .010, 6, 'chrome'), ball(.022, mat='chrome', seg=8).T((xs(1.21) + s * .012, 1.21, -.43)))
        # farol de carruaje
        px = xs(1.30) + s * .075; J(tube([(px - s * .075, 1.21, -1.30), (px, 1.19, -1.30)], .012, 6, 'brass'), lathe([(1.13, .0), (1.15, .035), (1.17, .045), (1.18, .045)], 6, 'y', mat='brass').T((px, 0, -1.30)), lathe([(1.30, .045), (1.31, .05), (1.36, .018), (1.385, .012), (1.40, .0)], 6, 'y', mat='brass').T((px, 0, -1.30)))
        for a in range(6): J(tube([(px + math.cos(a * PI / 3) * .043, 1.18, -1.30 + math.sin(a * PI / 3) * .043), (px + math.cos(a * PI / 3) * .043, 1.30, -1.30 + math.sin(a * PI / 3) * .043)], .004, 4, 'brass', caps=False))
        car.add('body', 'light', lamp(ball(.026, .045, .026, 8).T((px, 1.24, -1.30)), 'orange', .66))
        # antorchas-tubo de escape laterales
        p = smooth_path([(s * .72, .20, .9), (s * .90, .185, .55), (s * .93, .185, -.95), (s * 1.02, .185, -1.10)], .08, 3); J(tube(p, .040, 10, 'chrome', hollow=True)); car.empty('exhaust_' + ('L' if s > 0 else 'R'), p[-1], (s * .6, 0, -.8))
        for i in range(5 if hi else 0): J(spike(.09, .016, 6, 'steel').M(basis([s, -.1, 0]), [s * .965, .19, .35 - i * .26]))

    # ---- parachoques con balas
    car.node('bumper_F', (0, .42, 2.62)); F = lambda *m: car.add('bumper_F', 'trim', *m); xs = np.linspace(-.80, .80, 11); zz = 2.755 - .15 * (np.abs(xs) / .85)**2.4
    F(sweep(smooth_path(np.concatenate([[(-.99, .385, 2.25)], np.stack([xs, np.full(11, .385), zz], 1), [(.99, .385, 2.25)]]), .08, 2), [(.02, -.09), (-.03, -.065), (-.045, -.01), (-.035, .03), (.02, .055)], .012, mat='chrome'))
    for s in (-1, 1): F(lathe([(-.05, .085), (.02, .085), (.09, .060), (.12, .042)], 18, 'z', r=.03, arc=2, mat='chrome').T((s * .47, .43, 2.745)), spike(.10, .036, 10, 'steel').T((s * .47, .43, 2.86)), rbox(.08, .08, .34, .01, 'iron').T((s * .42, .37, 2.56)), rbox(.05, .16, .05, .014, 'chrome').T((s * .22, .39, 2.80)))
    for i in range(7 if hi else 0): x = (i - 3) * .085; F(spike(.10 + .03 * (i % 2), .013, 6, 'steel').T((x, .37, 2.795)))
    car.node('bumper_R', (0, .43, -2.72)); B = lambda *m: car.add('bumper_R', 'trim', *m); zz = -2.80 + .09 * (np.abs(xs) / .85)**2.4
    B(sweep(smooth_path(np.concatenate([[(-.97, .43, -2.25)], np.stack([xs, np.full(11, .43), zz], 1), [(.97, .43, -2.25)]]), .08, 2), [(-.02, -.08), (.03, -.055), (.045, 0), (.03, .05), (-.02, .07)], .012, mat='chrome'))
    for s in (-1, 1): B(lathe([(-.03, .07), (.02, .07), (.10, .035), (.13, 0)], 16, 'z', r=.03, arc=2, mat='chrome').T((s * .50, .45, -2.83), (0, PI, 0)), rbox(.08, .08, .30, .01, 'iron').T((s * .42, .42, -2.62)))
    car.add('trunk', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .70, fb(0, .55) - .055), (-.30, 0, 0))); car.add('trunk', 'trim', tube(smooth_path([(-.09, .85, fb(.6, .85) - .0), (-.09, .85, fb(.6, .85) - .05), (.09, .85, fb(.6, .85) - .05), (.09, .85, fb(.6, .85) - .0)], .02, 2), .010, 6, 'chrome'))

    # ---- ataud, cortinas y flores
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .3, -.6))
    I(rbox(1.42, .03, 1.86, .008, 'wood').T((0, .80, -1.38)), lean(.6, coffin, 1.80, .66, .40).T((0, .83, -1.38)))
    for s in (-1, 1):
        I(tube([(s * .36, .835, -2.2), (s * .36, .835, -.60)], .010, 5, 'chrome'))
        for z0, z1 in ((-.52, -.74), (-1.17, -.97), (-1.43, -1.63), (-1.97, -1.77)):   # cortinas recogidas
            n = cnt(13, 6); t = np.linspace(0, 1, n); yy = np.linspace(1.46, .95, cnt(7, 4)); g = []
            for y in yy: k = 1 - .55 * math.exp(-((y - 1.13) / .10)**2); g.append(np.stack([s * (lerp(.795, .625, (y - .90) / .63) - .035 + .012 * np.sin(t * 22)), np.full(n, y), z0 + (z1 - z0) * t * k], -1))
            P = np.stack(g); N = np.stack([np.full(P.shape[:2], s * 1.), 0 * P[..., 0], .55 * np.cos(np.broadcast_to(t * 22, P.shape[:2])) * -np.sign(z1 - z0)], -1); m = grid(P, N).mat('satin'); I(m, m.flip(.002), torus(.05, .008, 10, 5, 'y', 'gold').T((s * .715, 1.13, z0 + (z1 - z0) * .22), scale=(.5, 1, 1)))
    if hi:
        for i in range(16): a = i / 16 * 2 * PI; I(ball(.045, .035, .045, 5, ('white', 'satin', 'pink')[i % 3]).T((math.sin(a) * .15, 1.215, -1.95 + math.cos(a) * .15)), ball(.05, .02, .05, 6, 'green').T((math.sin(a + .2) * .19, 1.20, -1.95 + math.cos(a + .2) * .19)))
    I(tub(.80, .22, .86, -.50, .88, 'black', .10), rbox(1.45, .60, .04, .01, 'satin').T((0, 1.05, -.48)), soft(1.36, .18, .52, .3, 12, 'satin').T((0, .40, -.06)), soft(1.36, .60, .15, .3, 12, 'satin').T((0, .68, -.34), (-.15, 0, 0)), dash(1.42, .52, .82, .66, .885, 'wood', ((.38, 2), (0, 1))), steering(.20, 'bone', 3, 'chrome').T((.38, .84, .38), (-.45, 0, 0)))
    car.node('driver', (.38, .5, -.1)); car.add('driver', 'trim', lean(0.72, figure, 'padre', ((.13, .33, .50), (-.13, .33, .50))).T((.38, .50, -.10), (0, 0, 0), .97))

    # ---- motor y bajos
    J(lean(.66, v8, .95, False, None, 'gunmetal', hi).T((0, .55, 1.68)), lathe([(0, .16), (.09, .16), (.09, 0)], 18, 'y', r=.01, mat='chrome').T((0, .76, 1.68))); car.empty('engine', (0, .85, 1.7), (0, 1, 0))
    J(rbox(1.3, .02, 1.6, .004, 'black').T((0, .26, 1.80)), rbox(1.3, .5, .02, .004, 'black').T((0, .60, 1.05)), rbox(1.1, .34, .03, .006, 'iron').T((0, .56, 2.40)), rbox(1.2, .02, .5, .004, 'black').T((0, .40, -2.45)))
    for s in (-1, 1): J(rbox(.02, .5, 1.5, .004, 'black').T((s * .56, .60, 1.75)), rbox(.02, .5, .36, .004, 'black').T((s * .84, .55, 1.0)), rbox(.02, .5, .70, .004, 'black').T((s * .84, .55, -.82)))
    J(underbody(car, .19, 1.3, -2.5, .72), wheelwell(car, ZF, AF + .012, RF, .56, .90), wheelwell(car, ZR, AR + .012, RR, .52, .89))

    # ---- ruedas con lanza en el buje
    def lance(W, dish, rim):
        w = lean(.85, wheel, *W, rim, style='wire', lip='chrome', dish=dish); x0 = W[1] / 2 * .82 - dish
        w['trim'].append(spike(.26, .030, 10, 'steel').M(basis([1, 0, 0]), [x0 + .06, 0, 0])); 
        for i in range(4): w['trim'].append(rbox(.05, .10, .005, .002, 'steel').T((x0 + .13, 0, 0)).M(euler((i * PI / 4, 0, 0))))
        w['trim'].append(torus((rim + W[0]) / 2 - .012, .020, 40, 5, 'x', 'white').T((W[1] / 2 + .004, 0, 0), scale=(.35, 1, 1)))
        return w
    wheels4(car, lance((RF, d.widthF), .04, .20), lance((RR, d.widthR), .07, .205))


if __name__ == '__main__': run('sepulturero', build, q=.95)
