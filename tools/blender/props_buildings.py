"""Modulos de fachada. Panel de 3.6 x 3.1 m, origen abajo-centro, plano z = 0, mira a +Z. Tinte = color de pared."""
from props_lib import *
from props_vegetation import PX, puv, UP, curve, shade, shrub
from props_beach import WHITE, TAU, canopy
W, H = 3.6, 3.1
FR = hexc('#e9e6dd'); DK = hexc('#2b2f31'); WOOD = hexc('#6b4a30')
def wq(m, a, b, c, d, lay='stucco', tint=1, col=WHITE, **k): m.quad(a, b, c, d, uv=[(0, 0)] * 4, layer=lay, tint=tint, col=col, **k)
def hole(m, x0, x1, y0, y1, dep=.18, lay='stucco', w=W, h=H, tint=1, rev=True):
    X, Y = w / 2, h
    for a, b, c, d in ((-X, x0, 0, Y), (x1, X, 0, Y), (x0, x1, 0, y0), (x0, x1, y1, Y)):
        if b - a > .001 and d - c > .001: wq(m, (a, c, 0), (b, c, 0), (b, d, 0), (a, d, 0), lay, tint)
    if rev:
        z = -dep; wq(m, (x0, y0, 0), (x0, y0, z), (x0, y1, z), (x0, y1, 0), lay, tint); wq(m, (x1, y0, z), (x1, y0, 0), (x1, y1, 0), (x1, y1, z), lay, tint); wq(m, (x0, y1, 0), (x0, y1, z), (x1, y1, z), (x1, y1, 0), lay, tint); wq(m, (x0, y0, z), (x0, y0, 0), (x1, y0, 0), (x1, y0, z), 'concrete', 0)
def glass(m, x0, x1, y0, y1, z, kind=0): m.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), mat='W', layer=kind, ao=False)
def frame(m, x0, x1, y0, y1, z, mull=1, rail=0, t=.055, col=FR, lay='paintmetal'):
    if m.lod: return
    for x in (x0 + t / 2, x1 - t / 2): m.box((x, (y0 + y1) / 2, z), (t, y1 - y0, .06), lay, ch=.004, col=col)
    for y in (y0 + t / 2, y1 - t / 2): m.box(((x0 + x1) / 2, y, z), (x1 - x0, t, .055), lay, ch=.004, col=col)
    for i in range(mull): m.box((x0 + (x1 - x0) * (i + 1) / (mull + 1), (y0 + y1) / 2, z), (t * 1.2, y1 - y0, .06), lay, ch=.004, col=col)
    for i in range(rail): m.box(((x0 + x1) / 2, y0 + (y1 - y0) * (i + 1) / (rail + 1), z), (x1 - x0, t * .7, .05), lay, ch=.004, col=col)
def p_plain(m): wq(m, (-W / 2, 0, 0), (W / 2, 0, 0), (W / 2, H, 0), (-W / 2, H, 0))
def p_win(m):
    x0, x1, y0, y1 = -.75, .75, .95, 2.35; hole(m, x0, x1, y0, y1); glass(m, x0, x1, y0, y1, -.15); frame(m, x0, x1, y0, y1, -.13); m.box((0, y0 - .03, .03), (1.7, .06, .16), 'concrete', ch=.008, col=WHITE)
def p_door(m):
    x0, x1, y0, y1 = -1.15, 1.15, .04, 2.35; hole(m, x0, x1, y0, y1); glass(m, x0, x1, y0, y1, -.15); frame(m, x0, x1, y0, y1, -.13)
def p_glass(m):  # moderno, de lado a lado
    x0, x1, y0, y1 = -1.7, 1.7, .04, 2.62; hole(m, x0, x1, y0, y1, .3); glass(m, x0, x1, y0, y1, -.27); frame(m, x0, x1, y0, y1, -.25, 2, col=DK)
def p_shop(m):
    x0, x1, y0, y1 = -1.6, 1.6, .02, 2.45; hole(m, x0, x1, y0, y1, .25); glass(m, x0, x1, y0, y1, -.22, 1); frame(m, x0, x1, y0, y1, -.2, 2, col=DK, t=.07); m.box((0, .2, -.17), (3.2, .4, .08), 'paintmetal', ch=.01, col=DK)
def p_entrance(m):
    x0, x1, y0, y1 = -1.3, 1.3, .02, 2.55; hole(m, x0, x1, y0, y1, .5); glass(m, x0, x1, y0, y1, -.45, 2); frame(m, x0, x1, y0, y1, -.43, 1, col=hexc('#8a6a2c'), t=.09); m.box((0, 2.85, .75), (3.3, .16, 1.6), 'concrete', ch=.02, col=WHITE); m.box((0, 2.76, .75), (2.6, .02, 1.1), 'matte', ch=.002, col=hexc('#ffd9a0'), em=1.6)
    for x in (-1.5, 1.5): m.box((x, .3, .45), (.42, .6, .42), 'terracotta', ch=.03) ; 
    for x in (-1.5, 1.5):
        with m.at(x, .55, .45): shrub(m, PX['bush'], .9, .8, 6, 3, .7)
def p_arch(m):  # soportal: arco de medio punto con hueco oscuro y fondo de tienda
    r_ = 1.35; yc = 1.45; n = m.q(12, 6); a = np.linspace(0, np.pi, n + 1); ar = [(-r_ * math.cos(t), yc + r_ * math.sin(t)) for t in a]; dep = .55
    wq(m, (-W / 2, 0, 0), (-r_, 0, 0), (-r_, yc, 0), (-W / 2, yc, 0)); wq(m, (r_, 0, 0), (W / 2, 0, 0), (W / 2, yc, 0), (r_, yc, 0))
    for (xa, ya), (xb, yb) in zip(ar[:-1], ar[1:]):
        ta, tb = xa / r_, xb / r_; wq(m, (xa, ya, 0), (xb, yb, 0), (xb, H, 0), (xa, H, 0)); wq(m, (xb, yb, 0), (xa, ya, 0), (xa, ya, -dep), (xb, yb, -dep))
        if not m.lod: k = 1.09; q = [A(x * k, yc + (y - yc) * k, .03) for x, y in ((xa, ya), (xb, yb))]; m.quad((xa, ya, .03), (xb, yb, .03), q[1], q[0], layer='masonry', col=WHITE)
    for s in (-1, 1): wq(m, *(((s * r_, 0, 0), (s * r_, 0, -dep), (s * r_, yc, -dep), (s * r_, yc, 0)) if s < 0 else ((s * r_, 0, -dep), (s * r_, 0, 0), (s * r_, yc, 0), (s * r_, yc, -dep)))); wq(m, (-W / 2, yc, 0), (-r_, yc, 0), (-r_, H, 0), (-W / 2, H, 0)) if s < 0 else wq(m, (r_, yc, 0), (W / 2, yc, 0), (W / 2, H, 0), (r_, H, 0))
    glass(m, -r_, r_, 0, yc + r_, -dep, 1); frame(m, -r_, r_, 0, yc + .75, -dep + .02, 1, 0, .08, DK)
def p_village(m):  # ventana honda con reja
    x0, x1, y0, y1 = -.55, .55, 1.0, 2.3; hole(m, x0, x1, y0, y1, .32); glass(m, x0, x1, y0, y1, -.28); frame(m, x0, x1, y0, y1, -.25, 1, 1, .06, WOOD, 'planks'); m.box((0, y0 - .05, .06), (1.4, .1, .24), 'terracotta', ch=.02)
def p_grille(m):
    p_village(m); k = dict(layer='paintmetal', col=hexc('#141414'))
    for i in range(m.q(7, 4)): x = -.6 + i * 1.2 / m.q(6, 3); m.rod((x, .97, .17), (x, 2.36, .17), .011, 4, caps=False, **k)
    for y in (.97, 1.65, 2.36): m.tube([(-.62, y, .0), (-.62, y, .17), (.62, y, .17), (.62, y, 0)], .013, 4, caps=False, **k)
def p_vdoor(m):  # puerta de madera con recercado de azulejo
    x0, x1, y0, y1 = -.62, .62, 0, 2.25; hole(m, x0, x1, y0, y1, .3)
    for s in (-1, 1): m.box((s * .31, 1.12, -.25), (.61, 2.24, .06), 'paintwood', ch=.012, tint=0, col=[hexc('#1d5f8a'), hexc('#1d5f8a')][0]); m.box((s * .72, 1.17, .015), (.18, 2.34, .03), 'azulejo', ch=.005); [m.box((s * .31, y, -.21), (.44, .6, .03), 'paintwood', ch=.015, col=hexc('#174b6e')) for y in (.5, 1.25)] if not m.lod else 0
    m.box((0, 2.34, .015), (1.62, .18, .03), 'azulejo', ch=.005); m.box((0, .05, .2), (1.7, .12, .5), 'terracotta', ch=.02); m.ball((.08, 1.1, -.2), .035, 6, 4, 'steel', col=hexc('#c9a44a')) if not m.lod else 0
def flowerbox(m):  # jardinera colgada: el origen es el borde superior del antepecho o la barandilla
    m.box((0, -.09, 0), (1.05, .2, .2), 'terracotta', ch=.015); [m.box((x, -.02, -.1), (.03, .1, .06), 'steel', ch=.003) for x in (-.4, .4)] if not m.lod else 0
    for x in (-.36, 0, .36):
        with m.at(x + m.rng.uniform(-.04, .04), -.03, .02, ry=m.rng.uniform(0, 6)): shrub(m, PX['geranium'], .40, .46, m.q(5, 3), 2, 1.35)
def p_garage(m):
    hole(m, -1.3, 1.3, 0, 2.4, .2); m.deco([[(x, y, -.16) for x in (-1.3, 1.3)] for y in (.02, 2.4)], 4); m.box((0, .0, .12), (2.9, .09, .62), 'concrete', ch=.01, col=(.8, .78, .74)); m.box((0, 2.43, .02), (2.84, .16, .10), 'concrete', ch=.012, col=(.9, .88, .84)); [m.box((s * 1.36, 1.2, .01), (.12, 2.4, .05), 'stucco', ch=.008, col=(.85, .83, .78)) for s in (-1, 1)]; [m.box((s * .75, .055, .2), (.2, .012, .5), 'matte', ch=.002, col=(.035, .032, .03)) for s in (-1, 1)]
# --- balcones (ancho de panel, vuelo 1.25)
def slab(m, w=W - .1, d=1.25): m.box((0, -.09, d / 2), (w, .18, d), 'stucco', ch=.015, tint=1, col=WHITE)
def b_rail(m):
    slab(m); w, d = W / 2 - .1, 1.2; k = dict(layer='paintmetal', col=hexc('#23292b')); m.tube([(-w, 1.0, 0), (-w, 1.0, d), (w, 1.0, d), (w, 1.0, 0)], .024, m.q(6, 4), caps=False, **k); m.tube([(-w, .08, 0), (-w, .08, d), (w, .08, d), (w, .08, 0)], .014, 4, caps=False, **k)
    n = m.q(24, 9)
    for i in range(n): x = -w + 2 * w * i / (n - 1); m.rod((x, .08, d), (x, 1, d), .009 if not m.lod else .013, 3 if not m.lod else 3, caps=False, **k)
    for s in (-1, 1): [m.rod((s * w, .08, z), (s * w, 1, z), .009, 3, caps=False, **k) for z in np.linspace(.12, d, m.q(8, 3), endpoint=False)]
def b_glass(m):
    slab(m); w, d = W / 2 - .08, 1.2; g = dict(layer='gloss', col=hexc('#5d8f94')); m.box((0, .52, d), (2 * w, .86, .02), ch=.003, **g); [m.box((s * w, .52, d / 2), (.02, .86, d), ch=.003, **g) for s in (-1, 1)]; m.tube([(-w, 1.0, 0), (-w, 1.0, d), (w, 1.0, d), (w, 1.0, 0)], .028, m.q(6, 4), 'steel', caps=False)
    for x in (-w, 0, w): m.box((x, .5, d + .02), (.05, 1.0, .03), 'steel', ch=.004)
def b_solid(m):
    slab(m); d = 1.2; m.box((0, .42, d - .02), (W - .1, .95, .12), 'stucco', ch=.02, tint=1, col=WHITE); [m.box((s * (W / 2 - .11), .42, d / 2 - .04), (.12, .95, d - .1), 'stucco', ch=.02, tint=1, col=WHITE) for s in (-1, 1)]; m.box((0, .92, d - .02), (W - .04, .06, .18), 'concrete', ch=.012, col=WHITE); m.tube([(-W / 2 + .12, 1.08, d - .02), (W / 2 - .12, 1.08, d - .02)], .022, 5, 'steel')
def b_village(m):
    m.box((0, -.07, .3), (1.9, .12, .65), 'terracotta', ch=.02); k = dict(layer='paintmetal', col=hexc('#141414')); w = .88; m.tube([(-w, .95, 0), (-w, .95, .56), (w, .95, .56), (w, .95, 0)], .018, 4, caps=False, **k)
    n = m.q(15, 7)
    for i in range(n): x = -w + 2 * w * i / (n - 1); m.tube([(x, 0, .56), (x, .3, .62), (x, .95, .56)] if not m.lod else [(x, 0, .56), (x, .95, .56)], .009, 3, caps=False, **k)
    for x in (-.5, .1, .55):
        with m.at(x, .55, .66): m.lathe([(.07, 0), (.11, .18), (.09, .18), (0, .16)], 7, 'terracotta'); shrub(m, PX['geranium'], .42, .5, m.q(5, 3), 2, 1.2)
# --- extras (tinte propio)
def shutter(m):
    for s in (-1, 1): m.box((s * 1.03, 1.65, .035), (.54, 1.42, .045), 'louver', ch=.008, tint=1, col=WHITE); [m.box((s * 1.03 + x, 1.65, .065), (.06, 1.42, .02), 'paintwood', ch=.004, tint=1, col=WHITE) for x in (-.24, .24)] if not m.lod else 0
def shutter_v(m):
    for s in (-1, 1): m.box((s * .84, 1.65, .035), (.52, 1.34, .045), 'paintwood', ch=.008, tint=1, col=WHITE); [m.box((s * .84, y, .065), (.5, .08, .02), 'paintwood', ch=.004, tint=1, col=(.8, .8, .8)) for y in (1.2, 1.65, 2.1)] if not m.lod else 0
def stripes(m, x0, x1, n, f, val=.18):
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; T = 1 if i % 2 == 0 else 0; m.grid([[(x, *f(t)) for x in (a, b)] for t in np.linspace(0, 1, m.q(4, 2))], 'canvas', double=True, flip=True, tint=T, col=WHITE); y, z = f(1); m.grid([[(x, y, z) for x in (a, b)], [(x, y - val * (.7 if x == a or x == b else 1), z + .01) for x in (a, b)]], 'canvas', double=True, flip=True, tint=T, col=WHITE)
def awning(m): stripes(m, -1.65, 1.65, m.q(12, 6), lambda t: (2.75 - .85 * t + .10 * t * t, .06 + 1.2 * t)); m.rod((-1.65, 2.72, .08), (1.65, 2.72, .08), .05, 6, 'paintmetal', col=WHITE); [m.rod((s * 1.6, 2.0, .05), (s * 1.6, 1.98, 1.25), .015, 4, 'steel') for s in (-1, 1)]
def awning_shop(m): stripes(m, -1.75, 1.75, m.q(14, 7), lambda t: (2.95 - .55 * t, .05 + 1.7 * t), .26); [m.rod((s * 1.7, 2.35, .05), (s * 1.7, 2.4, 1.7), .015, 4, 'steel') for s in (-1, 1)]
def ac(m): m.box((0, .3, .2), (.8, .56, .32), 'paintmetal', ch=.02, col=WHITE); m.lathe([(0, 0), (.2, .0)], 10, 'plastic') if False else 0; m.box((-.12, .3, .362), (.46, .46, .01), 'louver', ch=.002, col=(.35, .35, .36)); [m.box((x, .0, .2), (.04, .04, .4), 'steel', ch=.004) for x in (-.3, .3)]
def laundry(m):
    r = m.rng; [m.rod((s * 1.5, .9, 0), (s * 1.5, .9, .62), .012, 4, 'steel') for s in (-1, 1)]; m.rod((-1.5, .9, .55), (1.5, .9, .55), .005, 3, 'canvas', caps=False); cols = ['#f4f1e8', '#d8452e', '#3a6fb0', '#f0b429', '#e07aa0', '#5a8f6a', '#f4f1e8', '#22313f']; x = -1.4; i = 0
    while x < 1.2:
        w = r.uniform(.28, .62); h = r.uniform(.45, .95); X = np.linspace(x, x + w, m.q(5, 3)); m.grid([[(a, .9 - h * t, .55 + .04 * math.sin(a * 14 + i) * t) for a in X] for t in (0, .5, 1)], 'terry', double=True, flip=True, col=hexc(cols[(i * 3 + 1) % 8]), wind=np.array([[t * .5] * len(X) for t in (0, .5, 1)])); x += w + .06; i += 1
def shopsign(m): m.box((0, 0, .06), (3.5, .62, .12), 'paintmetal', ch=.015, col=DK); m.sign((0, 0, .125), 3.4, .53, (0, 1696, 512, 80), table=2, em=.5)
def roofsign(m):
    m.box((0, 1.55, .1), (10.4, 1.75, .14), 'steel', ch=.02); m.sign((0, 1.55, .18), 10.2, 1.6, (0, 1696, 512, 80), table=2, em=1.1); [m.rod((x, 0, -.8), (x, 2.2, 0), .05, 5, 'steel') or m.rod((x, 0, .0), (x, 2.3, 0), .05, 5, 'steel') for x in (-4.5, -1.5, 1.5, 4.5)]
def tank(m): m.lathe([(.55, .3), (.6, .35), (.6, 1.5), (.5, 1.65), (.15, 1.72), (0, 1.72)], m.q(14, 8), 'plastic', col=hexc('#cfd4d2')); [m.box((x, .15, z), (.08, .3, .08), 'steel') for x in (-.4, .4) for z in (-.4, .4)]
def antenna(m):
    m.rod((0, 0, 0), (0, 2.6, 0), .02, 5, 'steel'); m.rod((-.7, 2.4, 0), (.7, 2.4, 0), .012, 4, 'steel'); [m.rod((-.65 + i * .18, 2.4, -.35 + i * .02), (-.65 + i * .18, 2.4, .35 - i * .02), .006, 3, 'steel', caps=False) for i in range(8)]
    with m.at(.05, 1.3, .1, rx=.9): m.lathe([(0, 0), (.25, .05), (.42, .16)], m.q(14, 8), 'plastic', col=WHITE); m.lathe([(.42, .165), (.25, .055), (0, .005)], m.q(14, 8), 'plastic', col=WHITE)
def chimney(m): m.box((0, .7, 0), (.6, 1.4, .5), 'stucco', ch=.02, tint=1, col=WHITE); m.box((0, 1.45, 0), (.75, .1, .65), 'terracotta', ch=.02); [m.box((x, 1.6, 0), (.08, .24, .4), 'terracotta') for x in (-.22, 0, .22)]; m.box((0, 1.76, 0), (.7, .08, .6), 'terracotta', ch=.02)
def arch_street(m):  # arco sobre la calle: luz 14 m, clave 6.6 m, fondo 1.6
    R0, Xo, Ht, D = 6.9, 9.2, 9.0, 1.7; yc = 0; n = m.q(22, 12); a = np.linspace(0, np.pi, n + 1); ys = 6.6 / R0; ar = [(-R0 * math.cos(t), yc + R0 * ys * math.sin(t) ** .62) for t in a]
    for s, z in ((1, D / 2), (-1, -D / 2)):
        for (xa, ya), (xb, yb) in zip(ar[:-1], ar[1:]): q = ((xa, ya, z), (xb, yb, z), (xb, Ht, z), (xa, Ht, z)); wq(m, *(q if s > 0 else q[::-1]), lay='stucco', tint=0); k = A(0, .0, .05 * s); e = [A(x + math.copysign(.5, x) * min(1, abs(x) / 3), y + .55, z) for x, y in ((xa, ya), (xb, yb))]; q = (A(xa, ya, z) + k, A(xb, yb, z) + k, e[1] + k, e[0] + k); m.quad(*(q if s > 0 else q[::-1]), layer='masonry', uv=((0, 0), (.4, 0), (.4, .28), (0, .28)))
        for sx in (-1, 1): q = ((sx * R0, -2, z), (sx * Xo, -2, z), (sx * Xo, Ht, z), (sx * R0, Ht, z)); wq(m, *(q if (s * sx) > 0 else q[::-1]), lay='stucco', tint=0)
    for (xa, ya), (xb, yb) in zip(ar[:-1], ar[1:]): wq(m, (xb, yb, D / 2), (xa, ya, D / 2), (xa, ya, -D / 2), (xb, yb, -D / 2), tint=0)
    for sx in (-1, 1): q = ((sx * R0, -2, D / 2), (sx * R0, -2, -D / 2), (sx * R0, .01, -D / 2), (sx * R0, .01, D / 2)); m.quad(*(q if sx < 0 else q[::-1]), layer='masonry', uv=((0, 0), (.8, 0), (.8, 1), (0, 1))); q = ((sx * Xo, -2, D / 2), (sx * Xo, -2, -D / 2), (sx * Xo, Ht, -D / 2), (sx * Xo, Ht, D / 2)); wq(m, *(q if sx > 0 else q[::-1]), tint=0)
    m.box((0, Ht + .06, 0), (2 * Xo + .5, .16, D + .4), 'terracotta', ch=.03)
    for s in (1, -1): m.quad(*(((-Xo - .3, Ht + .1, D / 2 + .3), (Xo + .3, Ht + .1, D / 2 + .3), (Xo + .3, Ht + .75, 0), (-Xo - .3, Ht + .75, 0)) if s > 0 else ((Xo + .3, Ht + .1, -D / 2 - .3), (-Xo - .3, Ht + .1, -D / 2 - .3), (-Xo - .3, Ht + .75, 0), (Xo + .3, Ht + .75, 0))), uv=((0, 0), (11, 0), (11, .75), (0, .75)), layer='teja')
    for x in (-3.2, 0, 3.2): m.box((x, 7.95, D / 2 + .01), (1.0, 1.0, .06), 'azulejo', ch=.01); m.box((x, 7.95, -D / 2 - .01), (1.0, 1.0, .06), 'azulejo', ch=.01)
    m.quad((-R0, 0, 0), (-R0, 0, 0), (-R0, 0, 0), (-R0, 0, 0)) if False else 0
MODELS = {k: (globals()[k], l) for k, l in dict(p_plain=1, p_win=2, p_door=2, p_glass=2, p_shop=2, p_entrance=2, p_arch=2, p_village=2, p_grille=2, p_vdoor=2, p_garage=1, flowerbox=2, b_rail=2, b_glass=2, b_solid=2, b_village=2, shutter=2, shutter_v=2, awning=2, awning_shop=2, ac=2, laundry=2, shopsign=2, roofsign=2, tank=2, antenna=2, chimney=2, arch_street=2).items()}
AO = {k: dict(ao_dist=1.2, ground=False) for k in MODELS}; AO['arch_street'] = dict(ao_dist=3); AO.update({k: dict(ao_dist=.32, ground=False) for k in MODELS if k[:2] == 'p_' and k != 'p_arch'})
