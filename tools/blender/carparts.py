"""Piezas reutilizables: asientos, salpicadero, volante, pilotos, motores, jaulas, bajos."""
from carlib import *


def seat(mat='leather', back=.62, w=.50, trim='red'):
    ms = [soft(w, .17, .52, .4, 10, mat).T((0, .085, 0)), soft(w * .94, back, .15, .4, 10, mat).T((0, .12 + back / 2, -.27), (-.22, 0, 0)),
          soft(w * .5, .17, .11, .5, 8, mat).T((0, .16 + back, -.375), (-.2, 0, 0))]
    for s in (-1, 1):
        ms += [soft(.10, .13, .46, .5, 8, mat).T((s * w * .45, .155, 0)), soft(.09, back * .7, .13, .5, 8, mat).T((s * w * .43, .10 + back * .45, -.20), (-.22, 0, 0))]
        ms.append(rbox(.045, back * .75, .006, .002, trim).T((s * .085, .2 + back * .45, -.185), (-.22, 0, 0)))
    return join(ms)


def steering(R=.175, mat='leather', spokes=3, col='alu'):
    """Volante con eje en Z local (mira a -Z, hacia el piloto)."""
    ms = [torus(R, .0145, 28, 8, 'z', mat), lathe([(-.02, .045), (.012, .04), (.016, 0)], 12, 'z', r=.006, mat='gloss')]
    for i in range(spokes):
        a = i / spokes * 2 * PI - PI / 2; ms.append(rbox(R * .95, .024, .006, .002, col).T((math.cos(a) * R * .5, math.sin(a) * R * .5, 0), (0, 0, a)))
    ms.append(tube([(0, 0, 0), (0, 0, .38)], .017, 8, 'black'))
    return join(ms)


def dash(w, z0, z1, y0, y1, mat='black', gauges=((.36, 2), (0, 3)), face='darksteel'):
    """Salpicadero: perfil barrido en X; relojes con aro cromado mirando a -Z."""
    prof = [(z1, y1), (z0 + .03, y1), (z0, y1 - .04), (z0 + .035, y0 + .05), (z0 + .08, y0), (z1, y0)]
    m = sweep([(w / 2, 0, 0), (-w / 2, 0, 0)], [(-z, y) for z, y in prof], .02, mat=mat, arc=3)
    # sweep: fuera = T x up = (-1,0,0)x(0,1,0) = (0,0,-1)
    ms = [m]; yy, zz = (y0 + y1) / 2 + .02, z0 + .013
    for cx, n in gauges:
        for i in range(n):
            x = cx + (i - (n - 1) / 2) * .105; r = .046
            ms += [lathe([(0, r + .006), (.012, r + .004), (.012, r - .003), (.004, r - .004)], 16, 'z', mat='chrome').T((x, yy, zz), (PI - .16, 0, 0)), lathe([(0, r), (.004, r - .004), (.004, 0)], 16, 'z', mat='white').T((x, yy, zz), (PI - .16, 0, 0)),
                   rbox(.004, r * 1.2, .002, .0008, 'red').T((x + .006, yy + .008, zz - .0065), (-.16, 0, .7 - i * .8))]
    return join(ms)


def tub(x, y0, y1, z0, z1, mat='cloth', tunnel=.11):
    """Habitaculo: suelo, tunel, mamparos y costados vistos desde dentro."""
    ms = [rbox(2 * x, .02, z1 - z0, .004, mat).T((0, y0, (z0 + z1) / 2)), rbox(2 * x, y1 - y0, .02, .004, mat).T((0, (y0 + y1) / 2, z1)), rbox(2 * x, y1 - y0, .02, .004, mat).T((0, (y0 + y1) / 2, z0))]
    if tunnel: ms.append(sweep([(0, 0, z0), (0, 0, z1)], [(-tunnel, y0), (-tunnel * .7, y0 + .16), (tunnel * .7, y0 + .16), (tunnel, y0)], .03, mat=mat, arc=2))
    return join(ms)


def shifter(p, knob='white'):
    return join([tube([p, A(p) + [0, .10, -.01], A(p) + [0, .2, -.045]], .007, 6, 'chrome'), ball(.024, mat=knob, seg=10).T(A(p) + [0, .215, -.05]), soft(.12, .05, .16, .5, 8, 'leather').T(p)])


def v8(s=1., blower=True, scoop='bug', cover='red', headers=True):
    """V8 con sobrealimentador. Origen: centro del bloque, eje del cigueñal en Z, delante +Z."""
    ms = [rbox(.34, .26, .52, .03, 'iron').T((0, -.05, 0)), rbox(.26, .14, .44, .02, 'iron').T((0, -.24, -.02))]
    for q in (-1, 1):
        ms += [rbox(.17, .13, .50, .018, 'iron').T((q * .19, .10, 0), (0, 0, -q * .70)), soft(.155, .085, .49, .35, 10, cover).T((q * .255, .165, 0), (0, 0, -q * .70))]
        for i in range(3): ms.append(rbox(.012, .012, .44, .004, 'chrome').T((q * (.255 + (i - 1) * .034), .205 - (i - 1) * .030, 0), (0, 0, -q * .70)))
        for i in range(4):
            z = (i - 1.5) * .115
            if headers: ms.append(tube(smooth_path([(q * .24, .06, z), (q * .34, .03, z), (q * .37, -.10, z - .03), (q * .37, -.28, z * .5 - .15)], .05, 2), .021, 6, 'copper'))
            ms.append(tube(smooth_path([(q * .30, .12, z), (q * .345, .17, z), (q * .20, .25, z + .02), (q * .06, .235, .18)], .03, 1), .0045, 4, 'red', caps=False))
    ms += [lathe([(.27, 0), (.27, .085), (.285, .09), (.285, .07), (.30, .09), (.30, 0)], 18, 'z', mat='darksteel').T((0, -.14, 0)), lathe([(.28, 0), (.28, .05), (.31, .05), (.31, 0)], 14, 'z', mat='alu').T((.16, .0, 0)), lathe([(.28, 0), (.28, .05), (.31, .05), (.31, 0)], 14, 'z', mat='alu').T((-.16, .03, 0))]
    if blower:
        ms += [rbox(.26, .09, .46, .015, 'alu').T((0, .19, 0)), soft(.30, .19, .46, .5, 14, 'alu').T((0, .325, 0))]
        for i in range(9): ms.append(rbox(.305, .175, .009, .003, 'alu').T((0, .325, (i - 4) * .046)))
        for y, r in ((.325, .095), (-.14, .075)):
            ms.append(lathe([(.30, 0), (.30, r + .012), (.306, r + .012), (.306, r), (.372, r), (.372, r + .012), (.378, r + .012), (.378, r * .4), (.36, r * .35), (.36, 0)], 22, 'z', r=.001, mat='alu').T((0, y, 0)))
        # correa dentada
        t = np.linspace(0, PI, 9); top_ = [(math.cos(a) * .099, .325 + math.sin(a) * .099, .339) for a in t]; bot = [(-math.cos(a) * .079, -.14 - math.sin(a) * .079, .339) for a in t]
        ms.append(sweep(top_ + bot, [(-.004, -.030), (.004, -.030), (.004, .030), (-.004, .030)], .001, up=(0, 0, 1), mat='rubber', closed=True))
        ms.append(lathe([(.30, 0), (.30, .035), (.375, .035), (.375, 0)], 12, 'z', mat='chrome').T((.115, .10, 0)))
        if scoop == 'bug':
            ms.append(rbox(.27, .035, .36, .008, 'gunmetal').T((0, .435, 0)))
            prof = [(-.17, .45), (.17, .45), (.215, .60), (.17, .625), (-.09, .625), (-.17, .54)]
            ms.append(sweep([(-.15, 0, 0), (.15, 0, 0)], [(z, y) for z, y in prof], .02, mat='chrome', arc=3))
            # boca con tres mariposas
            for i in range(3):
                x = (i - 1) * .094
                ms += [lathe([(0, .044), (.018, .044), (.018, .037), (.004, .036)], 16, 'z', mat='red').T((x, .532, .196), (-.30, 0, 0)), lathe([(.004, .038), (.006, 0)], 16, 'z', mat='void').T((x, .532, .196), (-.30, 0, 0)), rbox(.072, .005, .004, .001, 'brass').T((x, .532, .207), (-.30, 0, 0))]
            ms.append(tube([(-.16, .60, .10), (-.18, .60, .02), (-.18, .5, -.1)], .005, 5, 'steel'))
    o = join(ms); o.p *= s
    return o


def boxer(s=1.):
    """Motor boxer refrigerado por aire, trasero. Delante +Z."""
    ms = [rbox(.30, .30, .40, .03, 'alu'), lathe([(-.09, .06), (-.09, .20), (.09, .20), (.09, .06)], 22, 'z', r=.02, arc=2, mat='red').T((0, .27, .05)), torus(.13, .012, 18, 5, 'z', 'chrome').T((0, .27, -.05))]
    for i in range(9): a = i / 9 * 2 * PI; ms.append(rbox(.03, .115, .004, .001, 'steel').T((math.cos(a) * .075, .27 + math.sin(a) * .075, -.035), (0, .5, a - PI / 2)))
    ms += [lathe([(-.03, 0), (-.03, .085), (0, .06), (.03, .085), (.03, 0)], 18, 'z', mat='alu').T((0, -.02, -.24)), sweep([(math.cos(a) * .072, (-.02 if a > PI else .30) + math.sin(a) * .072, -.24) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], [(-.004, -.01), (.006, -.007), (.006, .007), (-.004, .01)], .001, up=(0, 0, 1), mat='rubber', closed=True)]
    for q in (-1, 1):
        for i in (-1, 1):
            for k in range(7): ms.append(rbox(.007, .19, .165, .003, 'alu').T((q * (.17 + k * .021), 0, i * .10)))
            ms.append(rbox(.14, .13, .12, .02, 'iron').T((q * .23, 0, i * .10)))
        ms += [soft(.09, .17, .36, .35, 12, 'chrome').T((q * .345, 0, 0)), lathe([(0, .035), (.02, .05), (.10, .042), (.13, .05)], 14, 'y', r=.008, arc=2, mat='chrome').T((q * .17, .22, -.05))]
        ms.append(ball(.055, .04, .055, 12, 'chrome').T((q * .17, .36, -.05)))
    o = join(ms); o.p *= s
    return o


def limb(a, b, c, r0, r1, r2, mat):
    """Brazo/pierna doblado por el codo b."""
    P = smooth_path([a, b, c], .07, 4); n = len(P); t = np.linspace(0, 1, n)
    return tube(P, np.where(t < .5, lerp(r0, r1, t * 2), lerp(r1, r2, t * 2 - 1)), 9, mat)


def figure(kind, hands=((.16, .42, .52), (-.16, .42, .52)), lean=0., look=None, head=None):
    """Piloto sentado. Origen: cadera. Mira a +Z. Alto de cabeza ~ .62 sobre la cadera.
    Piloto a medida: look = (torso, piernas, manos, mangas, piel) y head(hy) -> [mallas] con lo suyo (pelo, sombrero, gafas...)."""
    cl = look[:3] if look else dict(marea=('red', 'black', 'cream'), kahuna=('orange', 'tan', 'skin2'), chelo=('purple', 'white', 'skin'), sal=('white', 'teal', 'pale'), cucurucho=('white', 'pink', 'white'), padre=('black', 'black', 'pale'))[kind]
    top_, leg, hand = cl; sleeves = look[3] if look else 'skin2' if kind == 'kahuna' else top_
    ms = [soft(.36, .30, .25, .7, 14, top_).T((0, .34, -.03)), soft(.33, .34, .24, .75, 14, top_).T((0, .14, 0)), limb((.15, .44, -.02), (.25, .24, .16), hands[0], .062, .048, .036, sleeves), limb((-.15, .44, -.02), (-.25, .24, .16), hands[1], .062, .048, .036, sleeves)]
    for s in (-1, 1): ms.append(limb((s * .10, .0, .02), (s * .13, .10, .42), (s * .10, -.22, .66), .085, .068, .05, leg)); ms.append(ball(.066, mat=top_, seg=10).T((s * .165, .43, -.02)))
    for h in hands: ms.append(soft(.075, .085, .09, .7, 8, 'black' if kind in ('marea', 'padre') else hand).T(h))
    H = []; hy = .62
    H.append(tube([(0, .44, -.01), (0, .54, 0)], .052, 10, look[4] if look else 'skin' if kind != 'marea' else 'black'))
    skin = look[4] if look else {'kahuna': 'skin2', 'chelo': 'skin', 'sal': 'pale', 'cucurucho': 'white', 'padre': 'pale', 'marea': 'skin'}[kind]
    if kind != 'marea':
        H += [ball(.086, .115, .098, 16, skin).T((0, hy, .01)), ball(.018, .022, .026, 8, 'red' if kind == 'cucurucho' else skin).T((0, hy - .01, .108))]
        H.append(soft(.10, .05, .06, .8, 10, skin).T((0, hy - .085, .045)))
        for s in (-1, 1): H.append(ball(.014, .026, .018, 8, skin).T((s * .088, hy, .005)))
    if kind == 'marea':  # casco integral con aleta de tiburon
        hb = ball(.128, .145, .150, 24, 'red').T((0, hy + .01, 0)); q = hb.p - [0, hy, 0]; ang = np.abs(np.arctan2(q[:, 0], q[:, 2]))
        vis = lambda p: np.maximum(np.abs(p[:, 1] - hy - .028 + .02 * np.abs(p[:, 0]) / .13) - .042, .035 - p[:, 2]); V = refine(hb, vis(hb.p), .014)
        H += [clip(V, -vis(V.p)), clip(V, vis(V.p) - .003).off(.004).mat('gloss')]
        jw = lambda p: np.maximum(p[:, 1] - hy + .045, .05 - p[:, 2]); H.append(clip(V, jw(V.p)).off(.007).mat('cream'))
        H.append(plate([(-.13, 0), (.10, 0), (.03, .04), (-.055, .12), (-.10, .125), (-.085, .05)], .022, .006, 'cream', r=.01).T((0, hy + .135, -.01), (0, -PI / 2, 0)))
        for i in range(5): H.append(spike(.026, .008, 4, 'white', False).T((-.05 + i * .025, hy - .050, .152 - abs(i - 2) * .009), (PI / 2 + .1, 0, 0)))
    if kind == 'kahuna':  # sombrero de paja, gafas, zinc
        H += [lathe([(-.01, .215), (.0, .20), (.012, .10), (.09, .088), (.105, .05), (.106, 0)], 22, 'y', r=[0, .02, .02, .03, .03, 0], arc=2, mat='wafer').T((0, hy + .06, 0), (-.08, 0, 0)), lathe([(.012, .108), (.04, .104)], 22, 'y', mat='teal').T((0, hy + .06, 0), (-.08, 0, 0))]
        for s in (-1, 1): H.append(soft(.075, .046, .02, .6, 10, 'gloss').T((s * .042, hy + .022, .095)))
        H += [rbox(.17, .008, .008, .002, 'gloss').T((0, hy + .038, .092)), ball(.02, .02, .02, 8, 'white').T((0, hy - .008, .112)), torus(.10, .02, 16, 7, 'y', 'red').T((0, .47, .01), (.25, 0, 0))]
        for i in range(9): a = i / 9 * 2 * PI; H.append(ball(.026, seg=7, mat=('pink', 'yellow', 'white')[i % 3]).T((math.sin(a) * .105, .465 + .02 * math.cos(a), .01 + math.cos(a) * .10)))
    if kind == 'chelo':  # rulos, gafas de mariposa, collar de perlas
        H.append(ball(.095, .115, .105, 14, 'gray').T((0, hy + .022, -.018)))
        for j, (yy, zz) in enumerate(((.125, .035), (.135, -.03), (.09, -.09), (.02, -.11))):
            for x in (-.062, 0, .062): H.append(lathe([(-.03, .012), (-.03, .024), (.03, .024), (.03, .012)], 9, 'x', r=.006, mat='pink').T((x, hy + yy - abs(x) * .4, zz)))
        for s in (-1, 1):
            H += [torus(.031, .006, 14, 5, 'z', 'red').T((s * .042, hy + .012, .098), scale=(1.15, .85, 1)), lathe([(0, .03), (.003, 0)], 12, 'z', mat='gloss').T((s * .042, hy + .012, .096)), rbox(.034, .012, .008, .003, 'red').T((s * .082, hy + .036, .092), (0, 0, s * .5))]
        for i in range(11): a = (i / 10 - .5) * 2.6; H.append(ball(.013, seg=6, mat='white').T((math.sin(a) * .085, .455 - .03 * math.cos(a), math.cos(a) * .095)))
        H.append(soft(.05, .016, .02, .8, 8, 'red').T((0, hy - .06, .098)))
    if kind == 'sal':  # melena turquesa, gafas de buceo, tubo
        H += [ball(.105, .125, .115, 16, 'teal').T((0, hy + .02, -.022)), soft(.20, .26, .10, .8, 12, 'teal').T((0, hy - .10, -.075)), soft(.165, .085, .05, .5, 14, 'black').T((0, hy + .012, .088)), soft(.14, .062, .02, .5, 12, 'blue').T((0, hy + .012, .108)), torus(.103, .010, 18, 5, 'y', 'black').T((0, hy + .012, .0)),
              tube(smooth_path([(.09, hy - .07, .10), (.125, hy - .06, .05), (.125, hy + .22, -.03)], .03, 3), .012, 7, 'yellow', hollow=True), plate([(-.05, .16), (.05, .16), (.012, -.02), (-.012, -.02)], .006, .002, 'teal').T((0, .33, .105))]
        for s in (-1, 1): H.append(plate([(0, .18), (s * .07, .15), (s * .03, -.04), (0, -.02)], .010, .003, 'white').T((s * .02, .32, .11), (0, s * .2, 0)))
    if kind == 'cucurucho':  # payaso heladero: gorro, pelo rosa, sonrisa
        for s in (-1, 1):
            for q in range(4): H.append(ball(.055, seg=9, mat='pink').T((s * (.10 + .012 * (q % 2)), hy + .05 - q * .038, -.03 - .01 * q)))
            H += [ball(.022, .028, .010, 8, 'black').T((s * .038, hy + .022, .098)), ball(.008, .010, .006, 6, 'yellow').T((s * .038, hy + .02, .108)), spike(.09, .012, 4, 'black', False).T((s * .038, hy + .03, .10), (-PI / 2, 0, 0), (1, 1, .55))]
        H += [soft(.125, .036, .03, .9, 12, 'red').T((0, hy - .05, .088)), rbox(.09, .014, .01, .003, 'yellow').T((0, hy - .05, .103)), sweep([(0, 0, -.12), (0, 0, .12)], [(-.075, 0), (-.062, .075), (0, .09), (.062, .075), (.075, 0)], .01, mat='white').T((0, hy + .10, 0), (-.1, 0, .12)), rbox(.012, .02, .245, .003, 'pink').T((.075, hy + .115, 0), (-.1, 0, .12)), rbox(.012, .02, .245, .003, 'pink').T((-.075, hy + .10, 0), (-.1, 0, .12))]
        for s in (-1, 1): H.append(plate([(0, 0), (.055, .03), (.055, -.03)], .02, .006, 'red', r=.01).T((s * .004, .485, .115), (0, 0, 0 if s > 0 else PI)))
    if kind == 'padre':  # teja de cura, alzacuellos, gafas redondas, barba
        H += [lathe([(-.004, .235), (.006, .235), (.012, .11), (.085, .10), (.10, .06), (.102, 0)], 24, 'y', r=[0, .003, .02, .03, .03, 0], arc=2, mat='black').T((0, hy + .075, 0), (-.06, 0, 0)), lathe([(.012, .114), (.034, .109)], 20, 'y', mat='satin').T((0, hy + .075, 0), (-.06, 0, 0)), lathe([(-.02, .062), (.022, .060)], 14, 'y', mat='white').T((0, .488, .0)), soft(.13, .17, .07, .9, 12, 'gray').T((0, hy - .125, .062)), ball(.09, .10, .09, 12, 'gray').T((0, hy + .01, -.022))]
        for s in (-1, 1): H += [torus(.026, .004, 12, 5, 'z', 'gold').T((s * .038, hy + .018, .100)), lathe([(0, .025), (.003, 0)], 12, 'z', mat='gloss').T((s * .038, hy + .018, .099))]
        H += [rbox(.014, .10, .008, .002, 'gold').T((0, .27, .115)), rbox(.06, .014, .008, .002, 'gold').T((0, .29, .115))]
    if head: H += head(hy)
    ms += H
    for s in (-1, 1): ms.append(sweep([(s * .09, .45, .02), (s * .085, .36, .105), (s * .05, .12, .13)], [(-.022, -.002), (.022, -.002), (.022, .002), (-.022, .002)], .001, up=(0, .3, 1), mat='yellow' if kind != 'padre' else 'gray'))  # arnes
    return join(ms)


def underbody(car, y, zf, zr, x=.62, mat='iron'):
    """Bajos: bandejas, ejes, transmision, escape y brazos."""
    d = car.d; zf0, zr0 = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; h = d.track / 2; ms = []
    ms.append(rbox(2 * x, .04, zf - zr, .01, 'black').T((0, y + .03, (zf + zr) / 2)))
    for s in (-1, 1): ms.append(rbox(.09, .08, zf - zr, .012, mat).T((s * x * .62, y, (zf + zr) / 2)))
    ms += [tube([(-h + .1, d.radiusR, zr0), (h - .1, d.radiusR, zr0)], .042, 10, mat), ball(.13, .12, .15, 12, mat).T((0, d.radiusR, zr0)), tube([(0, d.radiusR, zr0 + .1), (0, y + .06, zf0 - .7)], .033, 8, 'steel'), rbox(.34, .08, .46, .02, mat).T((0, y - .02, zf0 - .1))]
    for s in (-1, 1): ms += [tube([(s * .22, y + .04, zf0 + .1), (s * (h - .12), d.radiusF - .05, zf0), (s * .22, y + .04, zf0 - .2)], .02, 7, mat), tube([(s * (h - .30), d.radiusR + .24, zr0 + .12), (s * (h - .28), d.radiusR - .04, zr0 + .02)], .026, 8, 'yellow'), tube([(s * (h - .28), d.radiusF + .26, zf0), (s * (h - .24), d.radiusF - .02, zf0)], .026, 8, 'yellow')]
    return join(ms)


def wheelwell(car, z, r, R, x0, x1, mat='black'):
    """Guardabarros interior: media tolva cerrada por dentro. x0 < x1 (lado izquierdo)."""
    n = 14; a = np.linspace(-.08, PI + .08, cnt(n, 6) + 1); P = np.stack([np.stack([np.full(len(a), x), R + np.sin(a) * r, z + np.cos(a) * r], -1) for x in (x0, x1)]); N = np.stack([np.zeros(len(a)), -np.sin(a), -np.cos(a)], -1)
    g = grid(P, np.stack([N, N])).mat(mat); c = Mesh(np.concatenate([P[0], [[x0, R, z]]]), np.tile([1., 0, 0], (len(a) + 1, 1)), [(i, i + 1, len(a)) for i in range(len(a) - 1)]).fix().mat(mat)
    return join([g, c]).both()


def wheels4(car, F, Rr):
    """Coloca las cuatro ruedas. F, Rr: dicts de wheel(). Las derechas van giradas 180 grados."""
    d = car.d; zf, zr = d.axleOffset + d.wheelbase / 2, d.axleOffset - d.wheelbase / 2; h = d.track / 2
    for name, x, y, z, W in (('wheel_FL', h, d.radiusF, zf, F), ('wheel_FR', -h, d.radiusF, zf, F), ('wheel_RL', h, d.radiusR, zr, Rr), ('wheel_RR', -h, d.radiusR, zr, Rr)):
        car.node(name, (x, y, z)); rot = (0, 0 if x > 0 else PI, 0)
        for k, ms in W.items(): car.add(name, k, join(ms).T((x, y, z), rot))


def headlight(R, depth=.07, kind=0, lens=True, ring='chrome'):
    """Faro mirando a +Z, borde en z=0: aro, reflector, bombilla (trim) y lente (light)."""
    tr = [lathe([(-.02, R * 1.12), (.010, R * 1.10), (.014, R * 1.02), (.004, R * .97)], 24, 'z', r=.004, arc=2, mat=ring)]
    a = np.linspace(0, 1, 6); tr.append(lathe([(-depth * (1 - t * t), max(1e-4, R * t)) for t in a], 22, 'z', r=.01, mat='chrome')); tr[-1].n *= np.where((tr[-1].n[:, 2] < 0)[:, None], -1, 1); tr[-1].fix()
    li = [ball(R * .16, seg=8).T((0, 0, -depth * .55)).mat('white', type=kind)]
    if lens: li.append(lathe([(.002, R * .98), (R * .10, R * .72), (R * .17, R * .38), (R * .19, 0)], 24, 'z', r=.1, mat='white')); li[-1].mat('white', type=kind)
    return join(tr), li


def lamp(m, color='red', t=.33):
    """Marca una malla como luz. Tipos: 0 faro, .33 piloto/freno, .66 ambar/galibo, 1 foco extra."""
    return m.mat(color, type=t)


# ------------------------------------------------------------------ montaje comun
def add_panel(car, node, mesh, origin, off=.022, mat='black'):
    """Panel desmontable: chapa pintada + piel interior, con el origen en la bisagra."""
    car.node(node); car.nodes[node]['o'] = A(origin, float); car.add(node, 'paint', mesh)
    car.add(node, 'trim', mesh.where(mesh.m[:, 2] < .4).flip(off).mat(mat))


def add_doors(car, doors, hinge, skin='leather', handle=None, mirror=None, off=.05, arm=True):
    """Reparte el recorte en door_L/door_R. handle, mirror: (y, z) y (x, z) de tirador y retrovisor."""
    for s, nm in ((1, 'door_L'), (-1, 'door_R')):
        k = doors.where(doors.p[:, 0] * s > 0); add_panel(car, nm, k, (s * hinge[0], hinge[1], hinge[2]), off, skin)
        if not car.hi: continue
        bv = BVHTree.FromPolygons(k.p.tolist(), k.f.tolist())
        if handle:
            h, _ = ray(bv, (s * 1.6, *handle), (-s, 0, 0))
            if h is not None: car.add(nm, 'trim', tube(smooth_path([h + [0, 0, .07], h + [s * .035, 0, .06], h + [s * .035, 0, -.06], h + [0, 0, -.07]], .02, 2), .010, 6, 'chrome'))
        if arm:
            zc, yc = (k.p[:, 2].min() + k.p[:, 2].max()) / 2, lerp(k.p[:, 1].min(), k.p[:, 1].max(), .62); xi = np.abs(k.p[:, 0]).max() - off - .045
            car.add(nm, 'trim', rbox(.045, .05, .34, .012, skin).T((s * xi, yc, zc)))
        if mirror:
            m0, _ = ray(bv, (s * mirror[0], 2.2, mirror[1]), (0, -1, 0))
            if m0 is not None: car.add(nm, 'trim', mirror_pod(s, m0))


def mirror_pod(s, m0, k=1.):
    return join([tube(smooth_path([m0, m0 + [s * .02, .06 * k, .0], m0 + [s * .06, .085 * k, 0]], .03, 2), .009, 6, 'chrome'),
                 lathe([(-.028, 0), (-.026, .052), (0, .056), (.05, .03), (.062, 0)], 14, 'z', r=.02, arc=1, mat='chrome').T(m0 + [s * .085, .095 * k, 0], (0, s * .12, 0), (1.25 * k, .85 * k, k)),
                 disc(.048, 14, 'z', 'gloss').T(m0 + [s * .085, .095 * k, -.029 * k], (PI, 0, 0), (1.25 * k, .85 * k, 1))])


def T2(path, r, mat='steel', bend=.06, seg=8, arc=3, **k):
    """Tubo doblado y su simetrico."""
    return tube(smooth_path(path, bend, arc), r, seg, mat, **k).both()


def spot(R, pos, rot=(0, 0, 0), color='white', kind=1., body='black'):
    """Foco auxiliar completo. Devuelve (trim, light)."""
    Rm = euler(rot); b = lathe([(-R * .95, 0), (-R * .9, R * .45), (-R * .1, R * 1.08), (R * .12, R * 1.10), (R * .12, R * .98)], 18, 'z', r=.012, arc=1, mat=body)
    l = lathe([(.0, R * .99), (R * .12, R * .7), (R * .18, 0)], 18, 'z', r=.05, mat='white').mat(color, type=kind)
    return b.M(Rm, pos), l.M(Rm, pos)


def bvh_of(*ms):
    m = join(list(ms)); return BVHTree.FromPolygons(m.p.tolist(), m.f.tolist())
