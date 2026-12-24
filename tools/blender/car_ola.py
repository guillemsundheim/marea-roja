"""OLA ASESINA: buggy de dunas. Banera de fibra, jaula tubular, boxer al aire y tabla rota en el techo."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carparts import *


def surfboard(hi):
    """Tabla con franjas por vertice, partida por la cola."""
    L, W = 2.05, .54; u = np.linspace(-1, 1, cnt(26, 9)); v = np.unique(np.concatenate([np.linspace(-1, 1, cnt(13, 7)), [-.62, -.60, -.42, -.40, -.05, -.03, .03, .05, .40, .42, .60, .62]]))
    w = W / 2 * (1 - np.abs(np.where(u > 0, u, u * .8))**2.6)**.62; rock = .10 * np.where(u > 0, u, 0)**2.4 + .03 * np.where(u < 0, -u, 0)**2; ms = []
    for s in (1, -1):
        t = np.sqrt(np.clip(1 - np.abs(v)**3, 0, 1)); P = np.stack([v[None] * w[:, None], rock[:, None] + s * .032 * t[None] * (1 - np.abs(u[:, None])**6), np.broadcast_to(u[:, None] * L / 2, (len(u), len(v)))], -1)
        N = np.stack([np.broadcast_to(v[None]**3 * .8, P.shape[:2]), np.full(P.shape[:2], s), np.zeros(P.shape[:2])], -1); m = grid(P, N).mat('white'); a = np.tile(np.abs(v), len(u))
        for lo, hi_, c in ((.40, .62, 'teal'), (-1, .04, 'red')): k = (a >= lo) & (a <= hi_); m.c[k] = MATS[c][0]
        ms.append(m)
    b = join(ms); zz = lambda p: -(p[:, 2] + .60 + .07 * np.abs(((p[:, 0] * 9 + .3) % 2) - 1) + p[:, 0] * .35)
    b = refine(b, zz(b.p), .04); b = clip(b, zz(b.p)); e = flange(b, .001, .03, 0).mat('bone'); return join([b, e] + [plate([(-.09, 0), (.06, 0), (.0, .10), (-.05, .13), (-.065, .06)], .012, .004, 'teal', r=.01).T((x, -.03, -.38), (0, -PI / 2, PI)) for x in (-.12, .12)])


def build(car):
    d, hi = car.d, car.hi; ZF, ZR = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; RF, RR = d.radiusF, d.radiusR; AF, AR = RF + .10, RR + .085
    E0, E1 = -1.20, 1.62
    lines = [
        ([(E0, .46), (E1, .34)], [(E0, .40), (-.6, .27), (.7, .27), (E1, .44)]),
        ([(E0, .54), (0, .60), (E1, .40)], [(E0, .43), (-.6, .30), (.7, .30), (E1, .46)]),
        ([(E0, .78), (-.75, .70), (0, .69), (.7, .68), (1.2, .74), (E1, .56)], [(E0, .62), (-.3, .46), (.5, .46), (1.2, .60), (E1, .52)]),
        ([(E0, .985), (-1.0, .965), (-.72, .84), (-.35, .755), (.35, .745), (.72, .80), (1.1, .915), (1.4, .89), (E1, .60)], [(E0, .90), (-.9, .90), (-.45, .70), (0, .665), (.45, .70), (.85, .80), (1.2, .845), (1.45, .78), (E1, .575)]),
        ([(E0, .80), (-.9, .78), (-.4, .69), (.35, .68), (.8, .68), (1.2, .70), (E1, .46)], [(E0, .955), (-.9, .955), (-.45, .755), (0, .72), (.45, .765), (.85, .855), (1.2, .885), (1.45, .82), (E1, .60)]),
        ([(E0, .52), (.5, .52), (1.2, .46), (E1, .30)], [(E0, .93), (-.85, .93), (-.45, .79), (0, .76), (.5, .84), (.85, .875), (1.2, .855), (1.45, .785), (E1, .605)]),
        (0, [(E0, .95), (-.85, .95), (0, .82), (.5, .905), (.85, .925), (1.2, .885), (1.45, .805), (E1, .615)]),
    ]
    radii = [0, .06, .35, [(E0, .05), (0, .06), (E1, .06)], .14, .25, .9]
    shell = loft(stations(E0, E1, .085), lines, radii, [0, 2, 2, 1, 2, 4, 0], [1, 1, 2, 2, 2, 1, 1], ends=(.02, .07), cap_rows=4, cap=(False, True))

    def W(p):
        x, y, z = p.T; ax = np.abs(x); we = sstep(1.0, 1.66, z); z = z - we * .30 * (ax / .6)**2 + we * .12 * (y - .52)
        y = y + .022 * sstep(.05, 0, np.abs(ax - .27)) * sstep(.55, .75, z) * sstep(1.36, 1.12, z) * sstep(.6, .75, y)     # nervios del capo: mueren antes del morro, donde la malla no los resuelve
        return np.stack([x, y, z], 1)
    shell = warp(shell, W).mat('paint')
    # habitaculo abierto con labio
    cock = lambda p: np.maximum(sd_poly(top(p), [(-.575, .50), (0, .585), (.575, .50), (.60, -.60), (.52, -.80), (-.52, -.80), (-.60, -.60)], .10), .5 - p[:, 1])
    shell = refine(shell, cock(shell.p), .08); shell = clip(shell, -cock(shell.p)); car.add('body', 'trim', loop_tube(shell, .016, 7, .002, .002, 'black')); shell = join([shell, flange(shell, .012, .07, .5)])
    shell = arch(shell, ZF, RF, AF, xmin=.60, lip=.012, depth=.035); shell = arch(shell, ZR, RR, AR, xmin=.62, lip=.012, depth=.035)
    shell, hood = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.40, .72), (.40, .72), (.33, 1.36), (-.33, 1.36)], .09), .6 - p[:, 1]), .006, .004, .02)
    shell, trunk = cut_fn(shell, lambda p: np.maximum(sd_poly(top(p), [(-.44, -.86), (.44, -.86), (.44, -1.13), (-.44, -1.13)], .05), .7 - p[:, 1]), .006, .004, .02)
    shell, doors = cut_fn(shell, lambda p: np.maximum(sd_poly(side(p), [(.40, 1.2), (.38, .40), (.30, .335), (-.42, .335), (-.50, .42), (-.56, 1.2)], .05), .4 - np.abs(p[:, 0])), .006, .004, .025)
    car.add('body', 'paint', shell); add_panel(car, 'hood', hood, (0, .92, .73)); add_panel(car, 'trunk', trunk, (0, .95, -.88)); add_doors(car, doors, (.72, .55, .37), 'black', None, None, .03, False)
    if hi: car.add('trunk', 'trim', *[rbox(.60, .012, .022, .004, 'black').T((0, .957, -.92 - i * .035), (.5, 0, 0)) for i in range(6)])
    # interior de aletas y suelo
    inner = shell.where((shell.m[:, 2] < .3) & (shell.c[:, 0] > .5)); car.add('body', 'trim', inner.flip(.012).mat('black'))
    dl = doors.where(doors.m[:, 2] < .5)
    for s, nm in ((1, 'door_L'), (-1, 'door_R')):
        car.add(nm, 'trim', armor(dl, lambda p: np.maximum(sd_poly(side(p), [(.33, .52), (.28, .38), (-.40, .38), (-.46, .52)], .02), .4 - p[:, 0] * s), mat='alu', riv=.08))

    # ---- jaula
    J = lambda *m: car.add('body', 'trim', *m); cg = 'teal'; r = .024
    J(tube(smooth_path([(.64, .36, -.62), (.62, .95, -.62), (.52, 1.52, -.60), (-.52, 1.52, -.60), (-.62, .95, -.62), (-.64, .36, -.62)], .13, 4), r, 9, cg))
    J(tube(smooth_path([(.64, .62, .60), (.60, .92, .50), (.50, 1.50, .16), (-.50, 1.50, .16), (-.60, .92, .50), (-.64, .62, .60)], .12, 4), r, 9, cg))
    for x in (.46, .0): J(T2([(x, 1.525, .17), (x, 1.54, -.2), (x, 1.53, -.60)], .020, cg, .5) if x else tube([(0, 1.525, .17), (0, 1.54, -.2), (0, 1.53, -.60)], .02, 8, cg))
    J(T2([(.50, 1.50, -.61), (.50, .98, -1.35), (.34, .56, -1.70)], .021, cg, .12)); J(T2([(.60, 1.10, -.62), (.60, .72, .42)], .018, cg)); J(tube([(.56, 1.38, -.62), (-.62, .72, -.62)], .017, 8, cg)); J(tube([(.49, .96, -1.36), (-.49, .96, -1.36)], .019, 8, cg))
    if hi:
        for s in (-1, 1): J(torus(.034, .008, 10, 5, 'y', 'steel').T((s * .60, 1.08, -.62)), rbox(.09, .012, .09, .004, 'steel').T((s * .60, .925, .50), (.3, 0, 0)))
        for z in (.10, -.30): J(rbox(.30, .10, .10, .035, 'black').T((.46 if z > 0 else -.46, 1.52, z), (0, PI / 2, 0)))
    # parabrisas bajo entre los montantes
    ws = plate([(-.53, 0), (.53, 0), (.475, .33), (-.475, .33)], .006, .002, 'black', r=.03).T((0, .945, .475), (-.535, 0, 0)); car.add('glass_windshield', 'glass', ws)
    J(tube([(-.475, 1.235, .315), (.475, 1.235, .315)], .012, 7, 'black'), tube([(-.55, .935, .50), (.55, .935, .50)], .012, 7, 'black'))
    # tabla de surf rota atada al techo
    sb = surfboard(hi).M(euler((-.045, .10, .03)), (.04, 1.625, -.02)); J(sb)
    for z in (-.42, .10): J(tube(smooth_path([(-.33, 1.52, z), (-.31, 1.66, z), (.38, 1.672, z), (.39, 1.52, z)], .05, 2), .009, 5, 'black', squash=1.))
    # focos del techo y faros sobre el capo
    for s in (-1, 1):
        t, l = spot(.078, (s * .30, 1.44, .235), (.06, 0, 0), 'yellow', 1., 'black'); J(t); car.add('body', 'light', l); J(rbox(.03, .07, .03, .006, 'black').T((s * .30, 1.50, .19)))
        z, y = 1.31, .985; tr, li = headlight(.098, .09); J(tr.T((s * .43, y, z))); car.add('body', 'light', *[m.T((s * .43, y, z)) for m in li])
        J(lathe([(-.19, 0), (-.17, .045), (-.07, .10), (.004, .108)], 20, 'z', r=.03, arc=2, mat='chrome').T((s * .43, y, z)), rbox(.05, .10, .06, .012, 'chrome').T((s * .43, y - .11, z - .05)))
        car.empty('headlight_' + ('L' if s > 0 else 'R'), (s * .43, y, z + .03))
        # pilotos redondos sobre las aletas traseras
        car.add('body', 'light', lamp(lathe([(0, .052), (.02, .045), (.032, 0)], 14, 'z', r=.01, mat='red'), 'red').T((s * .74, .80, -1.255), (0, PI, 0))); J(lathe([(-.05, .03), (-.02, .062), (.006, .062), (.010, .05)], 14, 'z', r=.004, mat='chrome').T((s * .74, .80, -1.255), (0, PI, 0)))

    # ---- motor y escapes
    ez = -1.38; J(boxer(1.0).T((0, .52, ez), (0, 0, 0))); car.empty('engine', (0, .80, ez), (0, 1, 0))
    for s in (-1, 1):
        ps = [smooth_path([(s * .36, .47, ez + dz), (s * .50, .40, ez + dz * .7), (s * .50, .52, -1.66), (s * .36, .82, -1.74)], .08, 3) for dz in (.10, -.10)]
        J(*[tube(p, .024, 8, 'chrome', caps=False) for p in ps])
        a = A([s * .36, .82, -1.74]); b = a + A([s * .02, .30, -.17]); n = 5; J(tube([a + (b - a) * t for t in np.linspace(0, 1, n)], np.linspace(.036, .066, n), 14, 'chrome', hollow=True)); car.empty('exhaust_' + ('L' if s > 0 else 'R'), b, b - a)
    J(rbox(.60, .035, 1.95, .01, 'black').T((0, .27, -.15)), rbox(.40, .16, .40, .03, 'iron').T((0, .44, -1.10)))
    for s in (-1, 1):   # suspension a la vista
        for z0, R_ in ((ZF, RF), (ZR, RR)):
            J(tube([(s * .30, .38, z0 + .12), (s * .70, R_, z0)], .021, 7, 'red'), tube([(s * .30, .38, z0 - .14), (s * .70, R_, z0)], .021, 7, 'red'), tube([(s * .26, .60, z0), (s * .70, R_ + .05, z0)], .018, 7, 'steel'))
            a, b = A([s * .66, R_ - .04, z0 + .04]), A([s * .44, .86 if z0 > 0 else .98, z0 + (.02 if z0 > 0 else .16)]); L_ = np.linalg.norm(b - a); M3 = basis(b - a); M3 = np.stack([M3[:, 0], M3[:, 2], -M3[:, 1]], 1)
            J(tube([a, b], .018, 7, 'chrome'), spring(.043, .0085, L_ * .62, 5, 'yellow', 5).M(M3, a + (b - a) * .30) if hi else None)
    J(tube([(-.66, RR, ZR), (.66, RR, ZR)], .028, 8, 'steel'))

    # ---- defensas tubulares
    car.node('bumper_F', (0, .5, 1.60)); F = lambda *m: car.add('bumper_F', 'trim', *m)
    F(tube(smooth_path([(-.62, .46, 1.36), (-.50, .46, 1.66), (.50, .46, 1.66), (.62, .46, 1.36)], .14, 4), .028, 9, 'chrome'), tube(smooth_path([(-.36, .47, 1.68), (-.30, .74, 1.74), (.30, .74, 1.74), (.36, .47, 1.68)], .10, 4), .022, 8, 'chrome'))
    F(T2([(.22, .47, 1.67), (.20, .74, 1.735)], .016, 'chrome'), T2([(.26, .46, 1.65), (.24, .36, 1.35)], .022, 'chrome'))
    sk = [(-.20, .10), (.20, .10), (.26, 0), (.16, -.13), (.0, -.155), (-.16, -.13), (-.26, 0)]; F(plate(sk, .012, .004, 'alu', r=.05).T((0, .36, 1.52), (-.95, 0, 0)))
    for x in (-.40, .0, .40): F(*[tube([(x, .46, 1.68), (x, .46, 1.84)], .014, 7, 'steel')] + [spike(.13, .02, 7, 'steel', False).T((x + q, .46, 1.80)) for q in (-.055, 0, .055)] + [tube([(x - .055, .46, 1.80), (x + .055, .46, 1.80)], .012, 6, 'steel')])
    car.node('bumper_R', (0, .5, -1.65)); B = lambda *m: car.add('bumper_R', 'trim', *m)
    B(tube(smooth_path([(-.56, .42, -1.20), (-.54, .42, -1.80), (.54, .42, -1.80), (.56, .42, -1.20)], .13, 4), .027, 9, 'chrome'), T2([(.50, .42, -1.79), (.40, .74, -1.70), (.40, .92, -1.40)], .020, 'chrome', .1), tube([(-.42, .70, -1.715), (.42, .70, -1.715)], .018, 8, 'chrome'))
    car.add('body', 'paint', plate([(-.17, -.055), (.17, -.055), (.17, .055), (-.17, .055)], .008, .003, 'paint', r=.012).T((0, .60, -1.735), (0, 0, 0)))

    # ---- interior
    I = lambda *m: car.add('interior', 'trim', *m); car.node('interior', (0, .3, -.1))
    I(tub(.56, .29, .62, -.80, .72, 'black', .09)); I(seat('teal', .56, .44, 'white').T((.29, .31, -.36)), seat('teal', .56, .44, 'white').T((-.29, .31, -.36))); I(dash(1.02, .34, .55, .62, .82, 'black', ((.29, 1), (0, 2))))
    I(steering(.155, 'white', 3, 'chrome').T((.29, .775, .22), (-.45, 0, 0)))
    if hi: I(shifter((0, .42, -.05), 'red'), lathe([(0, .07), (.30, .07), (.31, .03), (.33, .03), (.33, 0)], 14, 'y', r=.01, mat='red').T((-.02, .36, -.66)))
    car.node('driver', (.29, .46, -.40)); car.add('driver', 'trim', lean(0.8, figure, 'kahuna', ((.12, .27, .56), (-.12, .27, .56))).T((.29, .47, -.40), (0, 0, 0), .93))

    # ---- ruedas
    wheels4(car, wheel(RF, d.widthF, .19, style='slot', col='white', lip='chrome', dish=.04), wheel(RR, d.widthR, .20, style='slot', col='white', lip='chrome', dish=.10, knobs='paddle'))


if __name__ == '__main__': run('ola', build)
