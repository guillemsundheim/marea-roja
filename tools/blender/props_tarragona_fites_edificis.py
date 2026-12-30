"""Ayuntamiento, hotel en media luna y monumento a Roger de Lluria. Frente = +Z, base en y = 0. El jugador pasa a 15 m de los dos edificios y a 33 m de la estatua."""
from props_lib import *
from props_sitges_esglesia import ruido, tono, piedra, quads, malla, arco, tira, relleno, corre, fina, acaba, desgast
from props_tarragona_fites_peces import rotul, vell, sup, torn
from props_tarragona_fites_catedral import carcanyol, carreu, cercle, cinta, sant
TAU, HP = 2 * np.pi, math.pi / 2
HX = lambda c: A(*hexc(c))
VIDRE, FOSC, FERRO, BLANC = HX('#2f3c45'), HX('#191b1e'), HX('#24282b'), HX('#f0ede4')
quadre = lambda a, b, c, d, z: ((a, c, z), (b, c, z), (b, d, z), (a, d, z))
def mur(m, x0, x1, y0, y1, z, hu, lay, col, W=4., H=3.):
    """Pano recto con huecos rectangulares hu = (x0, x1, y0, y1), troceado para que la oclusion tenga donde caer."""
    X, Y = {x0, x1}, {y0, y1}
    for a, b, c, d in hu: X |= {a, b}; Y |= {c, d}
    def parts(S, p):
        S = sorted(S); o = [S[0]]
        for a, b in zip(S[:-1], S[1:]): n = max(1, round((b - a) / p)) if not m.lod else 1; o += [a + (b - a) * i / n for i in range(1, n + 1)]
        return o
    X, Y = parts(X, W), parts(Y, H); Q = [quadre(a, b, c, d, z) for a, b in zip(X[:-1], X[1:]) for c, d in zip(Y[:-1], Y[1:]) if b - a > 1e-4 and d - c > 1e-4 and not any(e < (a + b) / 2 < f and g < (c + d) / 2 < h for e, f, g, h in hu)]; quads(m, Q, lay, col)
def capsa(m, x0, x1, y0, y1, z0, z1, lay, col, cares='xXyYzZ', prima=False): (fina(M.box) if prima else M.box)(m, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), lay, ch=0, faces=cares, col=col)
def finestra(m, x0, x1, y0, y1, z, prof, col, marc=BLANC, tra=.68, n=2, vid=VIDRE):
    """Hueco con derrame, vidrio y carpinteria de n hojas con travesano. De lejos, solo el vidrio."""
    if m.lod: fina(quads)(m, [quadre(x0, x1, y0, y1, z + .02)], 'matte', vid * .9); return
    a, b = z, z - prof; quads(m, [((x0, y1, a), (x0, y0, a), (x0, y0, b), (x0, y1, b)), ((x1, y0, a), (x1, y1, a), (x1, y1, b), (x1, y0, b)), ((x1, y1, a), (x0, y1, a), (x0, y1, b), (x1, y1, b)), ((x0, y0, a), (x1, y0, a), (x1, y0, b), (x0, y0, b))], 'stucco', col); quads(m, [quadre(x0, x1, y0, y1, b)], 'gloss', vid)
    g = .055; Q = [quadre(x0 + (x1 - x0) * i / n - g * (i > 0), x0 + (x1 - x0) * i / n + g * (i < n), y0, y1, b + .05) for i in range(n + 1)]; Q += [quadre(x0, x1, y - g, y + g, b + .055) for y in ((y0 + g, y1 - g) + ((y0 + (y1 - y0) * tra,) if tra else ()))]; fina(quads)(m, Q, 'matte', marc)
def reixa(m, x0, x1, y0, h, z, col, pas=.16, costat=0., gr=.03, dues=False):
    """Barandilla de hierro: pasamanos y barrotes planos, por fuera o (dues) por las dos caras; con costat, tambien sus lados hasta el muro."""
    def tram(p, q):
        d = A(*q) - A(*p); l = float(np.linalg.norm(d)); n = max(2, round(l / pas)); u = d / l; Q = []
        P = lambda t, y: (p[0] + u[0] * t, y, p[1] + u[1] * t)
        for y, g in ((y0 + h, gr * 1.3), (y0 + .08, gr)): Q.append((P(0, y - g), P(l, y - g), P(l, y + g), P(0, y + g)))
        if not m.lod: Q += [(P((i + .5) * l / n - gr / 2, y0), P((i + .5) * l / n + gr / 2, y0), P((i + .5) * l / n + gr / 2, y0 + h), P((i + .5) * l / n - gr / 2, y0 + h)) for i in range(n)]
        fina(quads)(m, Q + [q[::-1] for q in Q if dues], 'matte', col)
    tram((x0, z), (x1, z))
    if costat: tram((x0, z - costat), (x0, z)); tram((x1, z), (x1, z - costat))
@fina
def balustres(m, x0, x1, y0, h, z, col, pas=.52):
    """Balaustrada de piedra: zocalo, pasamanos y balaustres panzudos de dos caras."""
    capsa(m, x0, x1, y0 + h - .16, y0 + h, z - .16, z + .16, 'stucco', col, 'yYzZ'); capsa(m, x0, x1, y0, y0 + .16, z - .14, z + .14, 'stucco', col, 'YzZ')
    if m.lod: quads(m, [quadre(x0, x1, y0 + .16, y0 + h - .16, z), quadre(x0, x1, y0 + .16, y0 + h - .16, z)[::-1]], 'stucco', np.asarray(col) * .72); return
    n = max(1, round((x1 - x0) / pas)); Q = []
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n; Y = [(0, .07), (.32, .15), (1, .06)]; Y = [(y0 + .16 + t * (h - .32), w) for t, w in Y]
        for (a, u), (b, v) in zip(Y[:-1], Y[1:]): Q += [((x - u, a, z), (x, a, z + u), (x, b, z + v), (x - v, b, z)), ((x, a, z + u), (x + u, a, z), (x + v, b, z), (x, b, z + v))]
    quads(m, Q, 'stucco', col)

# ---------------------------------------------------------------- Ayuntamiento
def ajuntament(m):
    """Fachada neoclasica de 44 m: planta baja de silleria clara, planta noble amarilla con balcones, cuerpo central con nichos, friso, fronton con reloj y balaustrada con jarrones."""
    L = m.lod; PB, GROC, PED = HX('#eaddc3'), HX('#f3dfa8'), HX('#ece4d2'); W, C, Zc, D = 22., 7.3, .7, -21.
    cb, cg, cp = tono(PB, .1, 6, .14, 1.2, .2), tono(GROC, .07, 15, .24, 1.6, .05, 7), piedra(PED, .1, 1.4); X = [9.4, 13.1, 16.8, 20.4]; Y1, Y2, Y3 = 6.0, 13.9, 15.3
    def baix(x0, x1, hu, talla=None): mur(m, x0, x1, 0, Y1, 0, hu, 'stucco', cb if L else tono(PB * .6, .1, 6, .1, 1.2, .2)); carreu(m, x0, x1, .75, 5.92, cb, hu, talla, h=.57, w=1.2, z=.025, junta=.035, to=.045, lay='stucco')     # sillares grandes: con hiladas de 20 cm parecia ladrillo
    for s in (-1, 1):   # alas
        x0, x1 = sorted((s * C, s * W)); hb = [(s * x - .62, s * x + .62, 1.9, 4.5) for x in X]; hn = [(s * x - .66, s * x + .66, 7.0, 10.3) for x in X]; ha = [(s * x - .55, s * x + .55, 11.9, 12.9) for x in X]
        baix(x0, x1, [] if L else hb); mur(m, x0, x1, Y1, Y2, 0, [] if L else hn + ha, 'stucco', cg, W=4)
        for h in hb: finestra(m, *h, 0, .4, PB * .85, tra=.7); L or (capsa(m, h[0] - .16, h[1] + .16, h[2] - .16, h[2], 0, .12, 'stucco', PB, 'xXyYZ', True), fina(quads)(m, [quadre(h[0] + (h[1] - h[0]) * (i + .5) / 5 - .015, h[0] + (h[1] - h[0]) * (i + .5) / 5 + .015, h[2], h[3], -.08) for i in range(5)], 'matte', FERRO))
        for i, h in enumerate(hn):
            finestra(m, *h, 0, .45, PED * .9, tra=.72); a, b = h[0], h[1]; e = .24
            if not L: fina(quads)(m, [quadre(a - e, a, 6.5, 10.3, .06), quadre(b, b + e, 6.5, 10.3, .06), quadre(a - e, b + e, 10.3, 10.62, .06)], 'stucco', PED)
            capsa(m, a - .42, b + .42, 10.95, 11.15, 0, .42, 'stucco', PED, 'xXyYZ', True)
            if L: continue
            if i % 2 == 0: c = (a + b) / 2; fina(quads)(m, [((a - .42, 11.15, .4), (b + .42, 11.15, .4), (c, 11.72, .4), (c, 11.72, .4)), ((b + .42, 11.15, .4), (b + .42, 11.15, 0), (c, 11.74, 0), (c, 11.74, .4)), ((a - .42, 11.15, 0), (a - .42, 11.15, .4), (c, 11.74, .4), (c, 11.74, 0))], 'stucco', PED)
            [capsa(m, x - .09, x + .09, 10.5, 10.95, 0, .3, 'stucco', PED * .92, 'xXyZ', True) for x in (a - .28, b + .28)]
        for h in hn: capsa(m, h[0] - .55, h[1] + .55, 6.4, 6.62, 0, .85, 'stucco', PED, 'xXyYZ'); reixa(m, h[0] - .5, h[1] + .5, 6.62, 1.02, .8, FERRO, .24, .78); L or [capsa(m, x - .1, x + .1, 5.95, 6.4, 0, .6, 'stucco', PED * .9, 'xXyZ', True) for x in (h[0] - .3, h[1] + .3)]
        for h in ha: finestra(m, *h, 0, .25, PED * .9, tra=0, n=1, vid=GROC * .52); L or cinta(m, [(h[0] - .1, h[2] - .1), (h[1] + .1, h[2] - .1), (h[1] + .1, h[3] + .1), (h[0] - .1, h[3] + .1), (h[0] - .1, h[2] - .1)], .16, .04, PED)
        for x in ((s * (W - .45)),): mur(m, x - .45, x + .45, Y1 + .4, Y2, .12, [], 'stucco', cp); capsa(m, x - .55, x + .55, Y2 - .35, Y2, 0, .22, 'stucco', PED, 'xXyYZ', True)
        capsa(m, x0, x1, 0, .75, 0, .16, 'stucco', PB * .82, 'xXYZ'); capsa(m, x0, x1, Y1 - .08, Y1 + .3, 0, .28, 'stucco', PB, 'xXyYZ')
        q = [(s * C, 0), (s * W, 0), (s * W, D)]; corre(m, q if s > 0 else q[::-1], [(0, Y2), (.16, Y2 + .06), (.16, Y2 + .5), (.1, Y2 + .52), (.1, Y2 + 1.0), (.55, Y2 + 1.2), (.62, Y3), (0, Y3 + .06)] if not L else [(.12, Y2), (.12, Y2 + 1.), (.6, Y2 + 1.2), (.6, Y3)], 'stucco', PED)
        # costados y patio de atras, lisos
        with m.at(s * W, 0, 0, ry=s * HP): a, b = (0, -D) if s > 0 else (D, 0); mur(m, a, b, 0, Y1, 0, [], 'stucco', cb, W=6); mur(m, a, b, Y1, Y2, 0, [], 'stucco', cg, W=6); [fina(quads)(m, [quadre(x - .6, x + .6, y, y + 2.2, .02)], 'matte', HX('#8c9a86')) for x in (np.arange(3) + .5) * (b - a) / 3 + a for y in (2, 7.6)]
    # cuerpo central, adelantado
    hc = [(-1.0, 1.0, 7.0, 10.9)]; hl = [(s * 5.0 - .62, s * 5.0 + .62, 1.9, 4.5) for s in (-1, 1)]; w, ys = 1.75, 3.5; P = arco(0, w, 0, ys, m.q(12, 6))[0]
    with m.at(0, 0, Zc): baix(-C, C, [(-w, w, 0, ys + w)] + ([] if L else hl), lambda a, b: [(-c - .3, c + .3) for c in ([w] if a < ys else [math.sqrt(max(0, w * w - (a - ys) ** 2))] if a < ys + w + .3 else [])])
    H = np.array([p for p in P if p[1] >= ys - 1e-3]); H = H[np.argsort(H[:, 0])]; quads(m, [((*a, Zc), (*b, Zc), (b[0], ys + w, Zc), (a[0], ys + w, Zc)) for a, b in zip(H[:-1], H[1:])], 'stucco', cb); fina(quads)(m, tira(P, arco(0, w + .5, 0, ys, m.q(12, 6))[0], Zc + .06, Zc + .06), 'stucco', PB * 1.04); O = np.array(P); O = O if O[0][0] < O[-1][0] else O[::-1]
    quads(m, [((*b, Zc), (*a, Zc), (*a, Zc - 2.2), (*b, Zc - 2.2)) for a, b in zip(O[:-1], O[1:])], 'stucco', PB * .8); relleno(m, P, Zc - 2.2, 'matte', FOSC); L or (reixa(m, -w, w, 0, 3.4, Zc - 1.2, FERRO, .22, gr=.045), capsa(m, -.24, .24, ys + w - .1, ys + w + .6, Zc, Zc + .2, 'stucco', PB, 'xXyYZ', True))
    [finestra(m, *h, Zc, .4, PB * .85, tra=.7) for h in hl]; capsa(m, -C, C, 0, .75, Zc, Zc + .16, 'stucco', PB * .82, 'xXYZ') if L else [capsa(m, *sorted((s * (w + .5), s * C)), 0, .75, Zc, Zc + .16, 'stucco', PB * .82, 'xXYZ') for s in (-1, 1)]
    hn = [(s * 3.55 - .62, s * 3.55 + .62, 7.4, 10.4) for s in (-1, 1)]; mur(m, -C, C, Y1, Y2, Zc, [] if L else hc + hn, 'stucco', cg, W=3); finestra(m, *hc[0], Zc, .5, PED * .9, tra=.72)
    for s, h in zip((-1, 1), hn):   # nichos con figura
        if L: fina(quads)(m, [quadre(*h, Zc + .02)], 'stucco', PED * .55); fina(quads)(m, [quadre(h[0] + .3, h[1] - .3, 7.6, 9.8, Zc + .06)], 'stucco', PED); continue
        c = (h[0] + h[1]) / 2; t = np.linspace(-HP, HP, 7); m.grid([[(c + .62 * math.sin(a), y, Zc - .5 * math.cos(a)) for a in t[::1]] for y in (7.4, 10.4)], 'stucco', col=PED * .8, flip=False); quads(m, [quadre(h[0], h[1], 9.98, 10.4, Zc - .02)], 'stucco', PED * .9)
        sant(m, c, 7.55, Zc - .12, 2.25, PED * 1.04, True); capsa(m, h[0] - .15, h[1] + .15, 7.15, 7.4, Zc, Zc + .28, 'stucco', PED, 'xXyYZ', True); capsa(m, h[0] - .2, h[1] + .2, 10.4, 10.62, Zc, Zc + .22, 'stucco', PED, 'xXyYZ', True)
    for x in (-6.55, -5.35, -2.05, 2.05, 5.35, 6.55):   # pilastras jonicas
        mur(m, x - .38, x + .38, Y1 + .55, Y2 - .6, Zc + .2, [], 'stucco', cp, H=2.5); L or quads(m, [((x + s * .38, y0, Zc), (x + s * .38, y0, Zc + .2), (x + s * .38, y1, Zc + .2), (x + s * .38, y1, Zc))[::-s] for s in (-1, 1) for y0, y1 in ((Y1 + .55, Y2 - .6),)], 'stucco', PED * .85); capsa(m, x - .5, x + .5, Y1 + .3, Y1 + .75, Zc, Zc + .32, 'stucco', PED, 'xXYZ', True); capsa(m, x - .52, x + .52, Y2 - .6, Y2, Zc, Zc + .36, 'stucco', PED, 'xXyYZ', True); L or [m.ball((x + s * .4, Y2 - .32, Zc + .34), .16, 6, 4, 'stucco', col=PED * .95) for s in (-1, 1)]
    for s in (-1, 1): a, b = Zc, 0; quads(m, [((s * C, y0, 0), (s * C, y0, Zc), (s * C, y1, Zc), (s * C, y1, 0))[::-s] for y0, y1 in ((0, Y1), (Y1, Y2))], 'stucco', PED * .92)
    corre(m, [(-C, 0), (-C, Zc), (C, Zc), (C, 0)][::-1][::-1], [(.2, Y2), (.2, Y2 + 1.0), (.62, Y2 + 1.2), (.68, Y3 + .02), (0, Y3 + .1)], 'stucco', PED); rotul(m, 'AJUNTAMENT', 0, Y2 + .24, Zc + .215, .52, HX('#5b5346'), .75, .07); L and fina(quads)(m, [quadre(-3.4, 3.4, Y2 + .35, Y2 + .7, Zc + .24)], 'matte', PED * .72)
    capsa(m, -C, C, Y1 + .1, Y1 + .5, Zc, Zc + 1.35, 'stucco', PED, 'xXyYZ'); reixa(m, -C + .1, C - .1, Y1 + .5, 1.08, Zc + 1.28, FERRO, .24, 1.25); L or [capsa(m, x - .14, x + .14, Y1 - .5, Y1 + .1, Zc, Zc + 1.0, 'stucco', PED * .9, 'xXyZ', True) for x in (-6.8, -4.1, -2.5, 2.5, 4.1, 6.8)]
    # atico con reloj
    a, z = 5.6, Zc - .1; mur(m, -a, a, Y3, 18.0, z, [], 'stucco', cp, W=3); [quads(m, [((s * a, Y3, -2), (s * a, Y3, z), (s * a, 18, z), (s * a, 18, -2))[::-s]], 'stucco', PED * .9) for s in (-1, 1)]; capsa(m, -a - .3, a + .3, 17.85, 18.15, -2, z + .35, 'stucco', PED, 'xXyYZ')
    for s in (-1, 1):
        L or fina(quads)(m, [quadre(s * 3.7 - 1.1, s * 3.7 + 1.1, 16.2, 17.4, z + .03)], 'stucco', GROC); quads(m, [((s * (a + .3), 18.15, z + .3), (0, 20.35, z + .3), (0, 20.7, z + .3), (s * (a + .3), 18.5, z + .3))[::-s], ((s * (a + .3), 18.5, z + .3), (0, 20.7, z + .3), (0, 20.7, -2), (s * (a + .3), 18.5, -2))[::-s], ((s * (a + .3), 18.15, z), (0, 20.35, z), (0, 20.35, z + .3), (s * (a + .3), 18.15, z + .3))[::-s]], 'stucco', PED)
        b = [(s * a, Y3), (s * (a + 2.4), Y3), (s * (a + 1.7), Y3 + .6), (s * (a + .5), Y3 + 1.1), (s * a, 17.8)]; quads(m, [tuple((*p, zz) for p in (b[0], b[i], b[i + 1], b[i + 1]))[::s * k] for i in range(1, 4) for zz, k in ((z - .1, 1), (z - .5, -1))], 'stucco', PED * .95)   # voluta de enlace
    quads(m, [((-a - .3, 18.15, z), (a + .3, 18.15, z), (0, 20.35, z), (0, 20.35, z)), ((a + .3, 18.15, -2), (-a - .3, 18.15, -2), (0, 20.7, -2), (0, 20.7, -2))], 'stucco', GROC); disc = lambda r, zz, l, c, n=20: fina(relleno)(m, np.array(cercle(0, 18.95 if r else 0, r, n)[::-1][:-1]), zz, l, c)
    disc(.92, z + .08, 'stucco', PED * .8, m.q(20, 10)); disc(.76, z + .12, 'gloss', HX('#f6f4ec'), m.q(20, 10)); fina(quads)(m, [quadre(-.04, .04, 18.95, 19.5, z + .15), ((-.03, 18.9, z + .15), (.02, 18.85, z + .15), (.42, 19.1, z + .15), (.38, 19.16, z + .15))], 'matte', FOSC); L or fina(quads)(m, [((.6 * math.sin(t) - .03, 18.95 + .6 * math.cos(t) - .05, z + .14), (.6 * math.sin(t) + .03, 18.95 + .6 * math.cos(t) - .05, z + .14), (.6 * math.sin(t) + .03, 18.95 + .6 * math.cos(t) + .05, z + .14), (.6 * math.sin(t) - .03, 18.95 + .6 * math.cos(t) + .05, z + .14)) for t in np.arange(12) * TAU / 12], 'matte', FOSC)
    capsa(m, -.55, .55, 20.4, 21.2, -1.0, z, 'stucco', PED, 'xXYzZ')
    # balaustrada con jarrones
    for s in (-1, 1):
        N = [a + 2.6, 11.2, 15.0, 18.6, W - .3]
        for p, q in zip(N[:-1], N[1:]): balustres(m, *sorted((s * (p + .28), s * (q - .28))), Y3 + .05, 1.15, .1, PED * .98)
        for x in N:
            capsa(m, s * x - .3, s * x + .3, Y3, Y3 + 1.3, -.2, .4, 'stucco', PED, 'xXYzZ'); k = m.q(7, 4)
            with m.at(s * x, Y3 + 1.3, .1): m.lathe([(.2, 0), (.09, .16), (.3, .42), (.31, .66), (.15, .8), (.25, .95), (0, 1.12)] if not L else [(.12, 0), (.32, .5), (0, 1.1)], k, 'stucco', sharp=1.6, col=PED * .97)
    quads(m, [((-W, Y3, 0), (W, Y3, 0), (W, Y3 + .6, D), (-W, Y3 + .6, D))], 'stucco', HX('#c9a383')); quads(m, [((W, 0, D), (-W, 0, D), (-W, Y3 + .6, D), (W, Y3 + .6, D))], 'stucco', GROC * .9)
    capsa(m, -2.6, 2.6, 0, .14, Zc, Zc + .5, 'stucco', PB * .95, 'xXYZ')   # umbral: un solo peldano, que no estorbe a quien roce la fachada
    for s in (-1, 1):   # faroles a los lados de la puerta
        x = s * 2.95; fina(M.tube)(m, [(x, 4.2, Zc), (x, 4.35, Zc + .45), (x, 4.15, Zc + .6)], .035, m.q(4, 3), 'matte', caps=False, col=FERRO); capsa(m, x - .16, x + .16, 3.4, 4.0, Zc + .42, Zc + .74, 'gloss', HX('#efe2b8'), 'xXyZ', True); capsa(m, x - .2, x + .2, 4.0, 4.15, Zc + .38, Zc + .78, 'matte', FERRO, 'xXyYZ', True)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- hotel
XH, YB, FH, NF = 38., 7.4, 3.15, 6     # semilargo, techo de las dos plantas bajas, alto de planta, plantas de habitaciones
ZH = lambda x: 1.2 + 7.4 * (x / XH) ** 2      # frente concavo hacia el mar
B_, R_, PV_ = HX('#f6f4ee'), HX('#f6dcb8'), HX('#42525d')
def passos(x0, x1, n):
    """Cortes de x0 a x1 en n tramos de igual largo sobre el frente curvo (la misma cuenta que en tarragona_fites.js)."""
    x = np.linspace(x0, x1, 2001); s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(ZH(x))))]; return np.interp(np.linspace(0, s[-1], n + 1), s, x), s[-1] / n
WD, WE = passos(5.6, XH, 9)[1], passos(-XH, -5.6, 8)[1]
YP = [YB + i * FH for i in range(NF + 1)]
def crugia_d(m):
    """Crujia del ala derecha, una habitacion de ancho y seis plantas: cajon blanco con fondo ocre, vidrio y barandilla. Va de x = 0 a x = WD."""
    L, B, R, PV, Y, YT, w, r = m.lod, B_, R_, PV_, YP, YP[-1], WD, m.rng; P = 1.65; g = .16; cb = tono(B, .05, YT, .12, 2.6, .05, YB)
    if L:
        for j in range(NF): quads(m, [quadre(0, w, Y[j] + .3, Y[j + 1], -.5)], 'stucco', R * .74); fina(quads)(m, [quadre(w * .3, w * .72, Y[j] + .4, Y[j + 1] - .55, -.45)], 'matte', PV); quads(m, [quadre(0, w, Y[j] - .02, Y[j] + .3, 0), ((0, Y[j] + .3, 0), (w, Y[j] + .3, 0), (w, Y[j] + .3, -.5), (0, Y[j] + .3, -.5)), ((0, Y[j], -.5), (w, Y[j], -.5), (w, Y[j], 0), (0, Y[j], 0))], 'stucco', B); fina(quads)(m, [quadre(g, w - g, Y[j] + 1.18, Y[j] + 1.3, -.05)], 'matte', B * .95)
        quads(m, [quadre(-g, g, YB, YT, .02), ((-g, YB, -.5), (-g, YB, .02), (-g, YT, .02), (-g, YT, -.5)), ((g, YB, .02), (g, YB, -.5), (g, YT, -.5), (g, YT, .02))], 'stucco', B); return
    for j in range(NF):
        a, b = Y[j] + .24, Y[j + 1]; f = r.uniform(.94, 1.03); z = -P; u0, u1 = w * .5 - 1.05, w * .5 + 1.05
        quads(m, [quadre(g, u0, a, b, z), quadre(u1, w - g, a, b, z), quadre(u0, u1, b - .55, b, z)], 'stucco', R * f); quads(m, [quadre(u0, u1, a, b - .55, z - .06)], 'gloss', PV * r.uniform(.8, 1.5)); c = r.uniform(); d = u0 + (u1 - u0) * r.uniform(.2, .5); c < .55 and fina(quads)(m, [quadre(u0, d, a, b - .55, z - .03)], 'matte', HX('#cfc6b4') * r.uniform(.8, 1)); fina(quads)(m, [quadre(x - .04, x + .04, a, b - .55, z) for x in (u0 + .04, w * .5, u1 - .04)] + [quadre(u0, u1, b - .63, b - .55, z)], 'matte', B)
        quads(m, [((g, a, z), (g, a, 0), (g, b, 0), (g, b, z))[::-1][::-1], ((w - g, a, 0), (w - g, a, z), (w - g, b, z), (w - g, b, 0)), ((g, a, 0), (w - g, a, 0), (w - g, a, z), (g, a, z)), ((g, b, z), (w - g, b, z), (w - g, b, 0), (g, b, 0))], 'stucco', B * f)
        reixa(m, g, w - g, a, 1.0, -.08, B * .96, .3)
        quads(m, [quadre(0, w, Y[j], a, .0)], 'stucco', cb)
    quads(m, [quadre(-g, g, y0, y1, .03) for y0, y1 in zip(Y[:-1], Y[1:])] + [] + [((s * g, YB, 0), (s * g, YB, .03), (s * g, YT, .03), (s * g, YT, 0))[::-s] for s in (-1, 1)], 'stucco', cb)
    acaba(m)
def crugia_e(m):
    """Crujia del ala izquierda, en diente de sierra: pantalla ciega y, en el canto, la terraza de cada planta. Va de x = 0 a x = WE."""
    L, B, PV, Y, YT, w, r = m.lod, B_, PV_, YP, YP[-1], WE, m.rng; cb = tono(B, .05, YT, .12, 2.6, .05, YB)
    q = 1.7; p0, p1, p2 = A(0, 0.), A(w * .62, q), A(w, 0.)     # pantalla ciega de p0 a p1 y ventana de p1 a p2
    for j in range(NF if not L else 1):
        y0, y1 = (Y[j], Y[j + 1]) if not L else (YB, YT); quads(m, [((p0[0], y0, p0[1]), (p1[0], y0, p1[1]), (p1[0], y1, p1[1]), (p0[0], y1, p0[1]))], 'stucco', cb)
        if not L: quads(m, [((p1[0], y0, p1[1]), (p2[0], y0, p2[1]), (p2[0], y1, p2[1]), (p1[0], y1, p1[1]))], 'stucco', B * .97)
    if L: quads(m, [((p1[0], YB, p1[1]), (p2[0], YB, p2[1]), (p2[0], YT, p2[1]), (p1[0], YT, p1[1]))], 'stucco', B * .9)
    t = p2 - p1; l = float(np.linalg.norm(t)); 
    with m.at(p1[0], 0, p1[1], ry=-math.atan2(t[1], t[0])):
        for j in range(NF):
            a = Y[j] + .24; fina(quads)(m, [quadre(.28, l - .25, a, a + 2.25, .02)], 'gloss' if not L else 'matte', PV * r.uniform(.8, 1.4))
            if L: fina(quads)(m, [quadre(0, l, a - .24, a + .05, .5), quadre(0, l, a + .85, a + 1.0, .5)], 'matte', B * .95); continue
            fina(quads)(m, [quadre(x - .035, x + .035, a, a + 2.25, .04) for x in (.28, l * .52, l - .25)] + [quadre(.28, l - .25, a + 2.18, a + 2.25, .04)], 'matte', B); capsa(m, .02, l - .05, a - .22, a, 0, 1.15, 'stucco', B * .98, 'xXyYZ'); reixa(m, .06, l - .09, a, 1.0, 1.1, B * .5, .26, 1.08)
    acaba(m)
def hotel(m):
    """Hotel de los sesenta en media luna: ala de cajones con terrazas a la derecha, ala en dientes de sierra a la izquierda, cuerpo central de piedra ocre y terraza con piscina."""
    L = m.lod; B, R, O, MB = HX('#f3f1eb'), HX('#e8c79f'), HX('#ecce9e'), HX('#a08c74'); Y = [YB + i * FH for i in range(NF + 1)]; YT = Y[-1]; D = 12.5
    cb = tono(B, .05, YT, .12, 2.6, .05, YB); cm = tono(MB, .12, YB, .2, 1.4, .14); r = m.rng; PV = HX('#42525d')
    def marc(xa, xb):
        """Marco local de un tramo: origen en (xa, ZH(xa)), X hacia xb, Z hacia fuera."""
        za, zb = ZH(xa), ZH(xb); return m.at(xa, 0, za, ry=-math.atan2(zb - za, xb - xa)), math.hypot(xb - xa, zb - za)
    # cuerpo central
    c, zc = 5.7, 3.1; y2 = YT + 2.4; ca = piedra(O, .12, 1.1); xs = np.linspace(-c + .75, c - .75, 4)
    for s in (-1, 1):
        x0, x1 = sorted((s * (c - .75), s * c)); mur(m, x0, x1, YB, y2, zc, [], 'stucco', ca, H=3.2)
        with m.at(s * c, 0, 0, ry=s * HP): a, b = sorted((-s * zc, -s * -2.5)); mur(m, a, b, YB, y2, 0, [], 'stucco', ca, H=3.2)
        quads(m, [((s * (c - .75), YB, zc - 1.4), (s * (c - .75), YB, zc), (s * (c - .75), y2, zc), (s * (c - .75), y2, zc - 1.4))[::s]], 'stucco', O * .8)
    for j in range(NF):
        a = Y[j] + .24; b = Y[j + 1]
        for x0, x1 in zip(xs[:-1], xs[1:]):
            quads(m, [quadre(x0, x1, a, b, zc - 1.4)], 'stucco', O * .92); fina(quads)(m, [quadre(x0 + .55, x1 - .55, a, b - .6, zc - 1.36)], 'gloss' if not L else 'matte', PV * r.uniform(.8, 1.3)); L or fina(quads)(m, [quadre(x - .04, x + .04, a, b - .6, zc - 1.33) for x in (x0 + .55, (x0 + x1) / 2, x1 - .55)], 'matte', B)
        capsa(m, xs[0], xs[-1], Y[j], a, zc - 1.4, zc + .35, 'stucco', B, 'yYZ'); reixa(m, xs[0], xs[-1], a, 1.0, zc + .28, B * .55, .42)
    quads(m, [quadre(xs[0], xs[-1], YT, y2, zc - 1.4)], 'stucco', O * .85); capsa(m, -c - .7, c + .7, y2, y2 + .35, -3.5, zc + 1.2, 'stucco', B, 'xXyYzZ'); capsa(m, -c + .5, c - .5, y2 + .35, y2 + .8, zc - 1.6, zc - 1.2, 'matte', FERRO, 'xXzZ')
    capsa(m, -c + .1, c - .1, y2 + .75, y2 + 3.0, zc - 1.6, zc - 1.25, 'stucco', B, 'xXyYzZ'); rotul(m, 'HOTEL', 0, y2 + 1.15, zc - 1.23, 1.45, HX('#23587c'), .35, .09); L and fina(quads)(m, [quadre(x - .5, x + .5, y2 + 1.2, y2 + 2.6, zc - 1.2) for x in np.linspace(-3.3, 3.3, 5)], 'matte', HX('#23587c'))
    with m.at(0, 0, zc - 1.6, ry=math.pi): L or rotul(m, 'HOTEL', 0, y2 + 1.15, .02, 1.45, HX('#23587c'), .35, .09)
    # dos plantas bajas: piedra parda y vidrieras corridas
    n = m.q(16, 8); X = np.linspace(-XH, XH, n + 1)
    for i in range(n):
        ctx, w = marc(X[i], X[i + 1])
        with ctx:
            for y0, y1, z, l, co in ((0, .7, -.7, 'stucco', cm), (.7, 3.1, -.75, 'gloss', PV), (3.1, 4.3, -.7, 'stucco', cm), (4.3, 6.6, -.75, 'gloss', PV * 1.15), (6.6, YB, -.7, 'stucco', cm)): quads(m, [quadre(0, w, y0, y1, z)], l, co)
            quads(m, [((0, YB, -.75), (w, YB, -.75), (w, YB, 0), (0, YB, 0)), quadre(0, w, YB - .0, YB + .02, 0)], 'stucco', B * .92); k = m.q(4, 1); fina(quads)(m, [quadre(u - .06, u + .06, .7, 6.6, -.7) for u in (np.arange(k) + .5) * w / k], 'matte', B * .9 if i % 2 else MB)
            if i % 2 == 0: capsa(m, -.3, .3, 0, YB, -.75, .02, 'stucco', MB * 1.1, 'xXZ')
    # pabellon de entrada, marquesina
    capsa(m, -6.5, 6.5, 0, 4.4, 2, 9.0, 'gloss', PV, 'xXZ'); capsa(m, -7.6, 7.6, 4.4, 4.95, 2, 10.4, 'stucco', B, 'xXyYZ'); fina(quads)(m, [quadre(x - .07, x + .07, 0, 4.4, 9.04) for x in np.linspace(-6.4, 6.4, m.q(9, 4))], 'matte', B); [capsa(m, s * 6.5 - .35, s * 6.5 + .35, 0, 4.4, 8.5, 9.2, 'stucco', O, 'xXZ') for s in (-1, 1)]
    # testeros, trasera y azotea
    zf, zb = ZH(XH), ZH(XH) - D; hw = [(u - .55, u + .55, y + .95, y + 2.1) for u in (4.3, 6.9) for y in Y[1:-0 or None][:5]]
    for s in (-1, 1):
        with m.at(s * XH, 0, 0, ry=s * HP):
            a, b = sorted((-s * zf, -s * zb)); H = [((a + b) / 2 + (e - 5.6), (a + b) / 2 + (f - 5.6), y0 - FH + .1, y1 - FH + .1) for e, f, y0, y1 in hw]; mur(m, a, b, YB, YT + .75, 0, [] if L else H, 'stucco', cb, W=4.5); [finestra(m, *h, 0, .3, B, tra=0, vid=PV * .8) for h in H]
            mur(m, a, b, 0, YB, -.25, [], 'stucco', cm); fina(quads)(m, [quadre(a + .8, b - .8, 4.4, 5.6, -.22)], 'gloss', PV); quads(m, [((a, YB, -.25), (b, YB, -.25), (b, YB, 0), (a, YB, 0))], 'stucco', B * .9)
    n = m.q(12, 6); X = np.linspace(XH, -XH, n + 1); ZB = lambda x: ZH(x) - D
    for x0, x1 in zip(X[:-1], X[1:]):
        w = math.hypot(x1 - x0, ZB(x1) - ZB(x0)); 
        with m.at(x0, 0, ZB(x0), ry=math.pi + math.atan2(ZB(x1) - ZB(x0), x0 - x1)):
            mur(m, 0, w, YB, YT + .75, 0, [], 'stucco', cb, W=7, H=5); mur(m, 0, w, 0, YB, 0, [], 'stucco', cm, W=7, H=8); k = 2 if not L else 1
            for j in range(NF): fina(quads)(m, [quadre((i + .5) * w / k - (.95 if not L else 2), (i + .5) * w / k + (.95 if not L else 2), Y[j] + 1.0, Y[j] + 2.35, .03) for i in range(k)], 'gloss' if not L else 'matte', PV); L or fina(quads)(m, [quadre((i + .5) * w / k - 1.1, (i + .5) * w / k + 1.1, Y[j] + .85, Y[j] + 1.0, .1) for i in range(k)], 'stucco', B * .8)
            fina(quads)(m, [quadre(w * .15, w * .85, 4.4, 5.8, .03)], 'gloss' if not L else 'matte', PV)
    X = np.linspace(-XH, XH, m.q(16, 8) + 1)
    for x0, x1 in zip(X[:-1], X[1:]):
        a, b, c1, d = (x0, ZH(x0)), (x1, ZH(x1)), (x1, ZB(x1)), (x0, ZB(x0)); quads(m, [((a[0], YT, a[1]), (b[0], YT, b[1]), (c1[0], YT, c1[1]), (d[0], YT, d[1]))], 'stucco', HX('#b9aa98'))
        if not -5.7 < (x0 + x1) / 2 < 5.7: quads(m, [((a[0], YT, a[1] + .12), (b[0], YT, b[1] + .12), (b[0], YT + .75, b[1] + .12), (a[0], YT + .75, a[1] + .12)), ((a[0], YT + .75, a[1] + .12), (b[0], YT + .75, b[1] + .12), (b[0], YT + .75, b[1] - .2), (a[0], YT + .75, a[1] - .2)), ((b[0], YT, b[1] - .2), (a[0], YT, a[1] - .2), (a[0], YT + .75, a[1] - .2), (b[0], YT + .75, b[1] - .2))], 'stucco', B); quads(m, [((c1[0], YT, c1[1]), (d[0], YT, d[1]), (d[0], YT + .75, d[1]), (c1[0], YT + .75, c1[1]))[::-1]], 'stucco', B * .9)
    capsa(m, -9.5, -c, YT, YT + 3.0, -8.5, -2.4, 'stucco', B * .95, 'xXYzZ'); capsa(m, c, 13, YT, YT + 2.2, -6.5, -1.4, 'stucco', B * .92, 'xXYzZ')
    # terraza: solera, piscina, sombrillas y tumbonas que asoman por el borde
    quads(m, malla([[(x, .05, z) for x in np.linspace(-XH, XH, m.q(9, 3))] for z in (17, 12, 1)]), 'tilefloor', HX('#d8cbb8')); quads(m, [((-29, .1, 14.4), (-13, .1, 14.4), (-13, .1, 10.2), (-29, .1, 10.2))], 'gloss', HX('#3fb6c6')); 
    for a, b, c0, d in ((-29.4, -12.6, 14.4, 14.8), (-29.4, -12.6, 9.8, 10.2), (-29.4, -29, 10.2, 14.4), (-13, -12.6, 10.2, 14.4)): capsa(m, a, b, 0, .18, c0, d, 'stucco', B, 'xXYzZ')
    for i, (x, z) in enumerate(((-33, 14.6), (-9.5, 14.8), (14, 14.6), (20.5, 15), (27, 14.4), (33.5, 15))):
        with m.at(x, 0, z): m.rod((0, 0, 0), (0, 2.6, 0), .035, m.q(5, 3), 'matte', caps=False, col=B); k = 8 if not L else 5; m.lathe([(1.55, 2.12), (1.5, 2.2), (.75, 2.55), (0, 2.78)] if not L else [(1.5, 2.15), (0, 2.78)], k, 'canvas', sharp=2, col=[B, HX('#d9a13c'), HX('#2f7f8f')][i % 3]); m.lathe([(0, 2.7), (1.5, 2.14)], k, 'canvas', col=B * .55)
        L or [(capsa(m, x + s * .9 - .33, x + s * .9 + .33, .28, .36, z - 1.0, z + .7, 'stucco', B, 'xXyYzZ'), quads(m, [((x + s * .9 - .33, .36, z - .98), (x + s * .9 + .33, .36, z - .98), (x + s * .9 + .33, .95, z - 1.5), (x + s * .9 - .33, .95, z - 1.5)), ((x + s * .9 + .33, .34, z - 1.0), (x + s * .9 - .33, .34, z - 1.0), (x + s * .9 - .33, .93, z - 1.52), (x + s * .9 + .33, .93, z - 1.52))], 'stucco', HX('#3a5c86'))) for s in (-1, 1)]
    desgast(m); acaba(m)

# ---------------------------------------------------------------- Roger de Lluria
def lluria(m):
    """Almirante de bronce de 3.4 m con el brazo derecho en alto sobre pedestal escalonado de piedra rosada: 11.8 m en total."""
    L = m.lod; P = HX('#e6cdaf'); cp = vell(P, .1, .5, .2); q = lambda a: [(-a, a), (a, a), (a, -a), (-a, -a)]
    def cos(a, prof): corre(m, q(a), prof, 'stucco', cp, True)
    for i, a in enumerate((4.2, 3.75, 3.3)): cos(a, [(0, i * .28), (0, (i + 1) * .28), (-.5, (i + 1) * .28)])
    cos(2.35, [(.25, .84), (.25, 1.15), (.08, 1.3), (0, 1.4), (0, 3.5), (.1, 3.6), (.42, 3.86), (.46, 4.12), (-.05, 4.2)] if not L else [(.2, .84), (0, 1.3), (0, 3.6), (.44, 3.9), (.44, 4.12), (-.05, 4.2)])
    cos(1.85, [(.0, 4.15), (0, 4.75), (.12, 4.85), (.12, 5.0), (-.05, 5.05)]); cos(1.45, [(.0, 5.0), (0, 5.3), (-.1, 5.35)]); cos(1.05, [(.1, 5.3), (0, 5.45), (0, 7.1), (.12, 7.2), (.42, 7.45), (.45, 7.65), (-.1, 7.72)] if not L else [(0, 5.3), (0, 7.1), (.43, 7.45), (.43, 7.65), (-.1, 7.72)]); cos(.92, [(0, 7.7), (0, 8.1), (-.92, 8.1)])
    for i in range(4):
        with m.at(ry=i * HP):
            k = m.q(9, 0)
            for j in range(k): x = -2.45 + 4.9 * (j + .5) / 9; capsa(m, x - .13, x + .13, 3.62, 3.86, 2.35, 2.7, 'stucco', P * .88, 'xXyZ', True)
            fina(quads)(m, [((-.55, 4.75, 2.12), (0, 4.15, 2.3), (.55, 4.75, 2.12), (0, 5.4, 1.98))], 'stucco', P * .8); L or fina(quads)(m, [((-.36, 4.75, 2.16), (0, 4.36, 2.3), (.36, 4.75, 2.16), (0, 5.15, 2.06))], 'stucco', P * 1.05)
            if not L:
                fina(relleno)(m, np.array([(-.4, 7.35), (0, 7.42), (.4, 7.35), (.36, 6.7), (0, 6.25), (-.36, 6.7)]), 1.3 - .1, 'stucco', P * 1.06); fina(quads)(m, [quadre(-1.5, 1.5, 1.75, 3.1, 2.37)], 'stucco', P * .9); rotul(m, 'ROGER' if i % 2 == 0 else 'TARRACO', 0, 2.55, 2.39, .3, HX('#6b5a48'), .3, .08); rotul(m, 'DE LLURIA' if i % 2 == 0 else 'AL MAR', 0, 2.0, 2.39, .3, HX('#6b5a48'), .3, .08)
        with m.at(1.12 * (1 if i in (0, 1) else -1), 5.45, 1.12 * (1 if i in (0, 3) else -1)): m.lathe([(.18, 0), (.13, .14), (.115, 1.4), (.2, 1.62)], m.q(8, 4), 'stucco', sharp=1, col=P * 1.02)
    # figura (alto util 3.0 m hasta la coronilla): todo en unidades de h
    b0 = HX('#6a7264'); cb = lambda Q: np.clip(b0 * (1 + .22 * ruido(Q, .5, 4) + .16 * ruido(Q, .16, 5))[:, None] * np.where((ruido(Q, .35, 9) > .55)[:, None], A(1.05, 1.32, 1.22), 1.), 0, 1); T = lambda pts, r, k=8, **o: _tub(m, pts, r, m.q(k, max(3, k // 2)), cb, **o)
    with m.at(0, 8.1, 0, sc=1.0):
        capsa(m, -.75, .75, 0, .16, -.7, .7, 'matte', b0 * .7, 'xXYzZ'); y = .16
        for s, x, z in ((-1, -.27, .1), (1, .3, -.08)):   # piernas
            T([(x, y + .08, z + .02), (x * 1.0, y + .5, z), (x * .92, y + .85, z + .03), (x * .7, y + 1.45, z * .4)], [.1, .15, .13, .2], 8); T([(x, y + .05, z - .12), (x * 1.08, y + .07, z + .12), (x * 1.15, y + .05, z + .3)], [.1, .1, .06], 6)
        t = np.linspace(0, TAU, m.q(16, 8) + 1); F = [(1.0, .5, .36, .10), (1.18, .47, .33, .08), (1.5, .37, .26, .03), (1.62, .39, .27, 0), (1.95, .46, .3, 0), (2.2, .48, .28, 0), (2.36, .3, .2, 0), (2.45, .13, .13, 0)]   # tunica y peto
        G = np.array([[(a * math.sin(u) * (1 + p * math.sin(8 * u)), y + h, c * math.cos(u) * (1 + p * math.sin(8 * u))) for u in t] for h, a, c, p in F]); sup(m, G, 'matte', cb, closeu=True); quads(m, [((0, y + 1.25, 0), G[0][i + 1], G[0][i], G[0][i]) for i in range(len(t) - 1)], 'matte', b0 * .4)
        L or [m.torus((0, y + h, 0), r, .035, 12, 4, 'matte', col=b0 * .75) for h, r in ((1.55, .345),)]
        K = [(2.42, .15, .16, 0), (2.52, .19, .2, .0), (2.66, .175, .2, .01), (2.8, .165, .19, 0), (2.92, .1, .12, 0), (2.98, .0, .0, 0)]; u = np.linspace(0, TAU, m.q(12, 6) + 1); sup(m, [[(a * math.sin(v), y + h, .02 + c * math.cos(v)) for v in u] for h, a, c, _ in K], 'matte', cb, closeu=True)
        if not L: fina(quads)(m, [((-.09, y + 2.58, .215), (.09, y + 2.58, .215), (.1, y + 2.78, .205), (-.1, y + 2.78, .205))], 'matte', b0 * 1.12); T([(0, y + 2.74, .21), (0, y + 2.66, .25)], [.02, .03], 4); fina(quads)(m, [((s * .055 - .025, y + 2.7, .222), (s * .055 + .025, y + 2.7, .222), (s * .055 + .025, y + 2.73, .22), (s * .055 - .025, y + 2.73, .22)) for s in (-1, 1)], 'matte', b0 * .4); T([(-.07, y + 2.6, .2), (0, y + 2.52, .22), (.07, y + 2.6, .2)], [.03, .045, .03], 4)
        # brazo derecho (izquierda de quien mira) en alto con el baston; el otro, sobre el pomo de la espada
        T([(-.42, y + 2.2, 0), (-.72, y + 2.28, .04), (-.8, y + 2.72, .1), (-.76, y + 2.95, .14)], [.15, .13, .1, .075], 8); m.ball((-.76, y + 3.02, .15), .085, m.q(7, 4), m.q(5, 3), 'matte', col=b0); m.rod((-.86, y + 2.78, .3), (-.6, y + 3.5, -.12), .045, m.q(6, 4), 'matte', col=b0 * .9)
        T([(.42, y + 2.2, 0), (.62, y + 1.92, .06), (.58, y + 1.62, .2), (.38, y + 1.55, .36)], [.15, .12, .1, .075], 8); m.ball((.36, y + 1.55, .38), .085, m.q(7, 4), m.q(5, 3), 'matte', col=b0)
        m.box((.36, y + .78, .42), (.12, 1.42, .05), 'matte', ch=0, col=b0 * 1.1); m.box((.36, y + 1.45, .42), (.42, .06, .07), 'matte', ch=0, col=b0); 
        # manto: cae de los hombros por detras hasta los pies y recoge en el brazo izquierdo
        n = m.q(14, 6); a = np.linspace(1.75, TAU - 1.75, n + 1); M_ = []
        for h, rx, rz, o in ((2.32, .4, .27, 0), (2.1, .56, .36, .02), (1.5, .62, .44, .05), (.8, .68, .52, .08), (.1, .74, .6, .1)): M_.append([(rx * math.sin(v) * (1 + o * math.sin(7 * v)), y + h, rz * math.cos(v) * (1 + o * math.sin(7 * v)) - .03) for v in a])
        M_ = np.array(M_[::-1]); sup(m, M_, 'matte', cb); sup(m, M_ * A(.97, 1, .95), 'matte', lambda Q: cb(Q) * .55, flip=True)
        L or T([(-.46, y + 2.3, .1), (0, y + 2.18, .3), (.44, y + 2.3, .1)], [.07, .06, .07], 6); T([(.62, y + 1.9, -.05), (.7, y + 1.4, .1), (.64, y + .7, .12)], [.13, .16, .05], 6)
        capsa(m, -.72, -.42, y, y + .5, -.05, .35, 'matte', b0 * .85, 'xXYzZ'); L or m.torus((-.57, y + .5, .15), .15, .05, 8, 4, 'matte', col=b0)
    acaba(m)
def _tub(m, pts, r, k, col, **o):
    n0 = len(m.parts); m.tube(pts, r, k, 'matte', **o)
    for q in m.parts[n0:]: q[4] = col(q[1])

MODELS = dict(tg_ajuntament=(ajuntament, 2), tg_hotel=(hotel, 2), tg_hotel_d=(crugia_d, 2), tg_hotel_e=(crugia_e, 2), tg_lluria=(lluria, 2))
AO = dict(tg_ajuntament=dict(ao_dist=2.2, ao_min=.25, rays=24), tg_hotel=dict(ao_dist=2.6, ao_min=.25, rays=22), tg_hotel_d=dict(ao_dist=1.6, ao_min=.5, rays=24, ground=False), tg_hotel_e=dict(ao_dist=1.6, ao_min=.5, rays=24, ground=False), tg_lluria=dict(ao_dist=1.4, ao_min=.25, rays=28))
