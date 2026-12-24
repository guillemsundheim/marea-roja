"""MEDUSA: cuna de los 80. Faros escamoteables, branquias laterales, aleron alto y cuchillas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF, RR = d.radiusF, d.radiusR; AF, AR = RF + .045, RR + .06
    E0, E1 = -2.05, 2.10; J = lambda *m: car.add('body', 'trim', *m)
    lines = [
        ([(E0, .72), (-1, .80), (1, .78), (E1, .66)], [(E0, .30), (-1.6, .20), (-1, .15), (1, .15), (E1, .20)]),
        ([(E0, .80), (-1, .90), (0, .88), (1, .87), (E1, .74)], [(E0, .33), (-1.6, .23), (-1, .18), (1, .18), (E1, .225)]),
        ([(E0, .90), (-1.2, .975), (-.5, .95), (.3, .90), (1.2, .92), (E1, .78)], [(E0, .56), (-1, .50), (.5, .44), (1.3, .40), (E1, .335)]),
        ([(E0, .86), (-1.2, .935), (-.5, .90), (.3, .855), (1.2, .875), (E1, .75)], [(E0, .80), (-1.3, .815), (-.4, .765), (.4, .69), (1.25, .64), (1.7, .53), (E1, .40)]),
        ([(E0, .74), (-1.2, .80), (.3, .74), (1.2, .74), (E1, .62)], [(E0, .835), (-1.3, .845), (-.4, .80), (.4, .715), (1.25, .645), (1.7, .535), (E1, .405)]),
        ([(E0, .38), (E1, .34)], [(E0, .84), (-1.3, .855), (-.4, .81), (.4, .735), (1.25, .615), (1.7, .515), (E1, .408)]),
        (0, [(E0, .84), (-1.3, .855), (-.4, .81), (.4, .745), (1.25, .605), (1.7, .51), (E1, .41)]),
    ]
    radii = [0, .03, .035, .035, .08, .6, .9]
    shell = loft(stations(E0, E1, .088), lines, radii, [0, 2, 3, 1, 3, 4, 0], [1, 1, 2, 2, 1, 1, 1], ends=(.02, .035), cap_rows=4)

    def W(p):
        x, y, z = p.T; ax = np.abs(x); x = x.copy(); y = y.copy()
        for az, R, Ra, amt in ((ZF, RF, AF, .050), (ZR, RR, AR, .045)):
            r = np.hypot(z - az, y - R); x += np.sign(x) * amt * np.where(r < Ra, 1, np.exp(-((r - Ra) / .13)**2)) * sstep(.6, .82, ax); y += (.125 if az > 0 else .045) * np.exp(-((z - az) / .36)**2) * sstep(.50, .74, ax) * sstep(.48, .62, y)
        we = sstep(1.50, 2.12, z); wr = sstep(-1.8, -2.06, z); z = z - we * .34 * (ax / .85)**2.2 + wr * .06 * (ax / .9)**3 - wr * .30 * (y - .55)
        return np.stack([x, y, z], 1)
    # el ensanche de las aletas es mas fino que las estaciones: sin este refinado la chapa sale plegada sobre las ruedas
    for az, R, Ra in ((ZF, RF, AF), (ZR, RR, AR)): shell = refine(shell, np.where((np.abs(np.hypot(shell.p[:, 2] - az, shell.p[:, 1] - R) - Ra - .04) < .16) & (np.abs(shell.n[:, 0]) > .5), 0., 9.), .045)
    shell = warp(shell, W).mat('paint')
    # cabina: parabrisas muy tumbado, techo corto
    base = [(0, .665, 1.05), (.735, .66, .66), (.765, .765, -.56), (0, .80, -.70), (-.765, .765, -.56), (-.735, .66, .66)]
    roof = [(0, 1.085, .06), (.535, 1.072, -.06), (.515, 1.066, -.58), (0, 1.078, -.64), (-.515, 1.066, -.58), (-.535, 1.072, -.06)]

    def windows(p, n):
        q = side(p); lat = (.35 - np.abs(n[:, 0])) * .3
        return dict(windshield=np.maximum(sd_poly(front(p), [(-.665, .705), (.665, .705), (.475, 1.052), (-.475, 1.052)], .05), (.15 - n[:, 2]) * .4),
                    rear=np.maximum(sd_poly(front(p), [(-.55, .87), (.55, .87), (.44, 1.04), (-.44, 1.04)], .03), (.25 + n[:, 2]) * .4),
                    L=np.maximum(sd_poly(q, [(.50, .735), (-.075, 1.035), (-.40, 1.03), (-.50, .805)], .03), lat))
    cabin(car, base, roof, [9, .07, .06, 9, .06, .07], [8, 14, 7, 7, 14, 8], windows, tint='black', trim_r=.007, seat_on=shell, seal=.008, arc=3, crown=.030, roof_r=.05, belly=.006, rows=4, roof_rows=4)
    shell = clip(shell, -np.maximum(sd_poly(top(shell.p), [(a[0] * .95, (a[2] - .1) * (.90 if a[2] > 0 else .96) + .1) for a in base]), .5 - shell.p[:, 1])); shell = join([shell, flange(shell, .004, .04, .3)])
    for az, R, Ra in ((ZF, RF, AF), (ZR, RR, AR)): shell = arch(shell, az, R, Ra, lip=.010, xmin=.76 if az > 0 else .62)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.56, 1.12), (0, 1.20), (.56, 1.12), (.50, 1.86), (0, 1.94), (-.50, 1.86)], .04), .36 - p[:, 1]), .006, .004, .02)
    shell, trunk = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.62, -.78), (.62, -.78), (.62, -1.93), (-.62, -1.93)], .04), .7 - p[:, 1]), .006, .004, .02)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.62, 1.1), (.60, .42), (.52, .235), (-.42, .235), (-.50, .42), (-.46, 1.1)], .04), .4 - np.abs(p[:, 0])), .006, .004, .03)
    # toma lateral: branquias horizontales hasta la rueda trasera
    tk = lambda p: np.maximum(sd_poly(side(p), [(-.52, .36), (-.52, .70), (-.80, .69), (-.875, .52), (-.875, .36)], .02), .5 - np.abs(p[:, 0])); shell, bk = recess_fn(shell, tk, .11, .05, r=.007, mat='void', wear=.4); J(bk)
    # rejilla delantera baja y trasera
    g1 = lambda p: np.maximum(sd_box(front(p), (0, .275), .50, .035, .02), 1.6 - p[:, 2]); shell, bk = recess_fn(shell, g1, .10, .04, r=.006, mat='void', wear=.4); J(bk)
    g2 = lambda p: np.maximum(sd_box(front(p), (0, .665), .76, .085, .02), p[:, 2] + 1.8); shell, tb = recess_fn(shell, g2, .07, .06, r=.006, mat='black', wear=.4); J(tb)
    car.add('body', 'paint', shell); add_panel(car, 'hood', hood, (0, .62, 1.15)); add_panel(car, 'trunk', trunk, (0, .83, -.80)); add_doors(car, doors, (.90, .48, .58), 'black', None, None, .05)
    sv = bvh_of(shell, *([doors]))
    for s, nm in ((1, 'door_L'), (-1, 'door_R')):
        # aletas horizontales que cruzan la puerta
        for i in range(5):
            y = .395 + i * .062
            pts = [ray(sv, (s * 1.8, y, z), (-s, 0, 0))[0] for z in np.linspace(.18 - i * .05, -.40, 6)]; pts = [q for q in pts if q is not None]
            if len(pts) > 2: L_ = np.array(pts); L_[:, 0] += s * np.linspace(-.012, .016, len(L_)); car.add(nm, 'trim', sweep(L_ if s < 0 else L_[::-1], [(-.02, -.010), (.012, -.006), (.012, .006), (-.02, .010)], .003, mat='gloss'))
            J(rbox(.03, .016, .37, .005, 'gloss').T((s * .945, y, -.685), (0, -s * .03, 0)))
        # cuchillas del faldon
        J(rbox(.10, .03, 1.42, .008, 'gunmetal').T((s * .925, .165, 0)))
        for i in range(8): z = .60 - i * .172; b = plate([(-.075, 0), (.075, 0), (-.055, .135)], .010, .004, 'steel'); b.m[:, 2] = np.where(b.p[:, 1] > .06, 1, .3); J(b.M(np.stack([[0, 0, 1.], [s * 1., 0, 0], [0, 1., 0]], 1), (s * .965, .165, z)).fix())
        # faros escamoteables abiertos
        x, z, y = s * .53, 1.56, .640
        bx = rbox(.255, .125, .17, .02, 'paint'); bx.c[:] = 1; car.add('body', 'paint', bx.T((x, y, z), (-.10, 0, 0))); J(rbox(.215, .092, .03, .008, 'black').T((x, y - .002, z + .083), (-.10, 0, 0)))
        for q in (-1, 1): t, l = headlight(.036, .02, ring='black'); J(t.T((x + q * .051, y, z + .100))); car.add('body', 'light', *[m.T((x + q * .051, y, z + .100)) for m in l])
        car.empty('headlight_' + ('L' if s > 0 else 'R'), (x, y, z + .12))
        # retrovisor
        J(tube([(s * .72, .74, .46), (s * .88, .80, .48)], .010, 6, 'black'), rbox(.13, .075, .06, .018, 'gloss').T((s * .93, .815, .47), (0, s * .15, 0)))
        # luz de posicion
        car.add('body', 'light', lamp(rbox(.15, .028, .02, .006), 'orange', .66).T((s * .60, .335, 1.955), (0, s * .42, 0)))
    # persianas del capo motor
    if hi:
        for i in range(8): z = -.90 - i * .115; y = .862 - .0 * i; car.add('trunk', 'trim', rbox(.98, .014, .085, .005, 'gloss').T((0, y + .010, z), (-.30, 0, 0)))
        for s in (-1, 1): car.add('trunk', 'trim', rbox(.02, .022, .98, .005, 'gloss').T((s * .50, .872, -1.30)))
    # trasera: pilotos tras lamas
    bz = bvh_of(tb); zt = ray(bz, (.3, .665, -4), (0, 0, 1))[0][2]
    for s in (-1, 1): car.add('body', 'light', lamp(rbox(.44, .115, .03, .006), 'red').T((s * .49, .665, zt - .02), (.0, s * .02, 0)), lamp(rbox(.10, .115, .03, .006), 'orange', .66).T((s * .20, .665, zt - .02)))
    for i in range(5): J(rbox(1.50, .010, .05, .003, 'gloss').T((0, .598 + i * .033, zt - .045), (.2, 0, 0)))
    car.add('body', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .50, -2.085)))
    # aleron alto
    car.add('trunk', 'trim', *[plate([(-.13, 0), (.10, 0), (-.05, .29), (-.20, .29)], .018, .005, 'gloss').T((s * .52, .845, -1.78), (0, -PI / 2, 0)) for s in (-1, 1)])
    af = [(-.17, 0), (-.05, .030), (.08, .026), (.19, .050), (.195, .062), (.07, .048), (-.06, .052), (-.175, .014)]; xs = np.linspace(-.94, .94, 9)
    car.add('trunk', 'paint', sweep(np.stack([xs, np.full(9, 1.125), -1.92 + .10 * (np.abs(xs) / .94)**2], 1), af, .006, mat='paint'))
    for s in (-1, 1): car.add('trunk', 'paint', plate([(-.22, -.06), (.18, -.09), (.22, .05), (.15, .10), (-.20, .05)], .016, .005, 'paint', r=.02).T((s * .945, 1.145, -1.82), (0, PI / 2, 0)))
    # splitter con cuchillas
    car.node('bumper_F', (0, .22, 1.95)); F = lambda *m: car.add('bumper_F', 'trim', *m); xs = np.linspace(-.86, .86, 13); zz = 2.155 - .34 * (np.abs(xs) / .85)**2.2
    pth = np.concatenate([[(-.955, .185, 1.44)], np.stack([xs, np.full(13, .185), zz], 1), [(.955, .185, 1.44)]]); F(sweep(pth, [(.10, -.012), (-.035, -.012), (-.045, 0), (-.02, .014), (.10, .012)], .004, mat='gunmetal'))
    F(sweep(pth[1:-1] + [0, .05, -.02], [(.03, -.03), (-.012, -.02), (-.012, .02), (.03, .035)], .005, mat='gloss'))
    for i in range(9): x = (i - 4) * .19; z = 2.155 - .34 * (abs(x) / .85)**2.2; a = math.atan(.34 * 2.2 / .85 * (abs(x) / .85)**1.2) * np.sign(x); b = plate([(-.05, 0), (.05, 0), (.03 * np.sign(x), .15 - .008 * abs(i - 4))], .012, .005, 'steel'); b.m[:, 2] = np.where(b.p[:, 1] > .06, 1, .3); F(b.M(euler((PI / 2, 0, 0)), (0, 0, 0)).M(euler((0, a, 0)), (x, .19, z + .03)).fix())
    # difusor y escapes
    car.node('bumper_R', (0, .3, -2.05)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    B(rbox(1.62, .15, .10, .03, 'gloss').T((0, .40, -2.09)), sweep([(.80, 0, 0), (-.80, 0, 0)], [(1.75, .15), (2.10, .29), (2.12, .275), (1.76, .13)], .003, mat='gunmetal'))
    for i in range(7): B(plate([(-.18, 0), (.16, .0), (.16, .15), (.10, .15)], .010, .003, 'gunmetal').T(((i - 3) * .23, .145, -1.96), (0, PI / 2, 0)))
    for i, x in enumerate((-.21, -.07, .07, .21)):
        p = [(x, .335, -1.90), (x, .335, -2.19)]; B(tube(p, .048, 14, 'chrome', hollow=True))
        if i in (0, 3): car.empty('exhaust_' + ('L' if x > 0 else 'R'), p[1], (0, 0, -1))
    # motor central, bajos e interior
    J(lean(.66, v8, .86, False, None, 'teal', False).T((0, .50, -1.18), (0, PI, 0))); car.empty('engine', (0, .80, -1.2), (0, 1, 0)); J(rbox(1.2, .02, 1.25, .004, 'black').T((0, .24, -1.35)), rbox(1.2, .5, .02, .004, 'black').T((0, .50, -.76)), rbox(1.0, .16, .50, .02, 'black').T((0, .34, 1.50)))
    for s in (-1, 1): J(rbox(.02, .42, 1.2, .004, 'black').T((s * .60, .48, -1.38)), rbox(.02, .4, .5, .004, 'black').T((s * .80, .42, .80)), rbox(.02, .42, .36, .004, 'black').T((s * .80, .45, -.68)))
    J(underbody(car, .135, 1.7, -1.9, .72)); J(wheelwell(car, ZF, AF + .006, RF, .67, .88), wheelwell(car, ZR, AR + .012, RR, .52, .90))
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .2, 0))
    I(tub(.74, .19, .50, -.68, .92, 'black', .13), seat('white', .54, .48, 'teal').T((.35, .17, -.20), (.02, 0, 0), .92), seat('white', .54, .48, 'teal').T((-.35, .17, -.20), (.02, 0, 0), .92), dash(1.22, .34, .64, .46, .67, 'black', ((.35, 2), (0, 2))))
    I(steering(.16, 'black', 2, 'gunmetal').T((.35, .66, .22), (-.35, 0, 0)))
    car.node('driver', (.35, .33, -.34)); car.add('driver', 'trim', lean(0.8, figure, 'sal', ((.13, .30, .54), (-.13, .30, .54))).T((.35, .305, -.28), (-.10, 0, 0), .84))
    kw = dict(style='mesh', col='gold', lip='alu'); wheels4(car, wheel(RF, d.widthF, .22, dish=.035, **kw), wheel(RR, d.widthR, .235, dish=.08, **kw))


if __name__ == '__main__': run('medusa', build)
