"""Monasterio y basilica de Montserrat en seis modelos con un UNICO origen.
Origen: centro de la fachada exterior a ras de plaza = punto (-58, 129, -92) del mapa. Ejes del modelo = ejes del juego, sin giro: +X entra en la
iglesia (noreste), +Z va a la carretera y al valle (sureste), +Y arriba. Todos se colocan en ese mismo punto con ry = 0. La carretera queda en y = -9
y los cuerpos que la tocan bajan hasta B = -9.6. Plantas y alturas: lidar y ortofoto (x = u, z = v del informe); huecos, por proporcion en fotos.
  mt_facana     fachada exterior (x 0..13, z -15..16, alero 25.7), torreon ochavado del norte, zaguan abierto hasta el atrio y sus galerias (x 21) y ala de detras del claustro
  mt_torre      torre cuadrada (x -2..13, z 16..30, coronacion 43.3) hasta la carretera
  mt_ala        cuerpo de celdas (x 13..53, z 15..29, alero 23.3) hasta la carretera
  mt_atri       patio (x 21..53, z -10..10), galerias, fachada interior de la iglesia (x 53) y campanario ochavado (32, -21) con aguja de acero
  mt_basilica   nave (x 53..118, z -15..16), terraza con arbotantes, cubierta de zinc, linterna y abside dorado
  mt_escolania  ala larga (x 120..187, z -30..-12), bloque del extremo (x 187..200, z -40..-11) y bancal del jardin (x 118..200, z -12..14, y -4.6)
Cajas de choque, alcances y lista de nombres: src/world/props/mapas/montserrat_cossos.js (mismo marco). COLLIDERS = {
  mt_facana: pilares x 0..1.4 en z -20.9..-14.9, -10.9..-9.1, -5.1..-2, 2..5.1, 9.1..10.9 y 14.9..16 (los cinco arcos se cruzan en coche, 4 m libres),
             costados del zaguan z -15 y 16, seis pilares interiores de .9 en x 6.2, 11.2, 16.2 y z -10, 10, y el ala del claustro x 1.2..15, z -46..-20.5
  mt_torre: contorno x -2..13, z 16..30, y -9.6..43      mt_ala: caras z 29 y x 53, y -9.6..24
  mt_atri: arcos del zaguan en x 19.9..21 (tres de 4 m al patio y dos de 3.7 m a las galerias), pilares de las galerias en z -11.1..-10 y 10..11.1, fondos z -15 y 15, fachada interior x 51.9..53.9
  mt_basilica: caras z 16.35 (zocalo) y x 118, y -9.6..22.6, abside en tres cajas      mt_escolania: cara z -12, bloque del extremo y bancal macizo z -12..14, y -9.6..-4.6 }
Los muros van en trozos de 8 m como mucho; de los arcos para arriba no hay caja: zombis e IA miran las cajas en planta y taparian el paso."""
from props_lib import *
from props_sitges_esglesia import ruido, tono, piedra, quads, malla, lineas, arco, tira, relleno, corre, fina, acaba, desgast, caixa
TAU, HP, B = 2 * np.pi, math.pi / 2, -9.6
HX = lambda c: A(*hexc(c))
FACANA, TORRE, ALA, ESGL = HX('#dcc3b6'), HX('#e1d9cd'), HX('#e9d9cd'), HX('#e5d9c9')   # muros: palidos y de poco color, el sol ya los dora
ABSIS, ROSA, CREMA, ESCO = HX('#e6c69c'), HX('#e8c8b6'), HX('#ecdfc6'), HX('#dfc6ad')
GRIS, GRISF, MARB, PEDRA = HX('#b9b3a8'), HX('#8d8982'), HX('#e9e5dc'), HX('#d8c9af')     # recercados, molduras sucias, marmol, piedra de cornisa
FOSC, VIDRE, VIDREB, CORT = HX('#14171b'), HX('#2a3138'), HX('#5b7f98'), HX('#8d959a')    # huecos, cristal, vidriera azul, cristal con visillo
VERM, MARRO, FERRO, ACER = HX('#6f3a38'), HX('#5d4436'), HX('#1d1f21'), HX('#cdd3d6')     # postigos de la torre, persianas, forja, aguja
COLM, FRIS = HX('#d2ad98'), HX('#d3c6b2')   # granito rosado de las columnas; piedra clara de los relieves de fuera
PORTA, OLIVA, SGCR, SGVM, OCRE = HX('#6f858c'), HX('#bfae76'), HX('#f0dbac'), HX('#9c4f3c'), HX('#d8a562')
TEULA, PERNA = piedra((1, .93, .86), .16, 2.6), piedra((.98, .98, .93), .2, 2.2)           # teja nueva y teja con liquenes

# ---------------------------------------------------------------- marcos de cada cara: x local a la derecha segun se mira de frente, z local hacia fuera
oest = lambda m, x: m.at(x, 0, 0, ry=-HP)       # x local = +z
est = lambda m, x: m.at(x, 0, 0, ry=HP)         # x local = -z
sud = lambda m, z: m.at(0, 0, z)                # x local = +x
nord = lambda m, z: m.at(0, 0, z, ry=math.pi)   # x local = -x

# ---------------------------------------------------------------- muros
def sil(m, Q, col, esc=2., lay='obra0', tl=False, **k):
    """Quads con hiladas de 20 cm x esc proyectadas en seguido (o losetas de 40 x 80 con tl), para arcos y piezas sueltas."""
    Q = np.asarray(Q, float).reshape(-1, 4, 3); n = np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1]); L = np.linalg.norm(n, axis=1); Q, n = Q[L > 1e-6], n[L > 1e-6] / L[L > 1e-6][:, None]
    if not len(Q): return
    W = Q @ m.R.T + m.t; w = nrm(n @ m.R.T); u = np.cross(A(0, 1, 0), w); u[np.abs(w[:, 1]) > .985] = A(1, 0, 0); u = nrm(u); v = np.cross(w, u); a, b = np.einsum('nij,nj->ni', W, u), np.einsum('nij,nj->ni', W, v)
    quads(m, Q, 'tilefloor' if tl else lay, col, uvs=np.stack([a / 2.4, b / 1.2], -1) if tl else np.stack([b / (1.2 * esc), a / (2.3 * esc)], -1), **k)
def pany(m, x0, x1, y0, y1, col, hu=(), H=2.4, W=4.2, to=.035, esc=2., lod=9., pla=.3):
    """Muro en z = 0. De cerca, trozos de silleria con su tono y su pedazo de textura, cortados en los huecos (x0, x1, y0, y1); de lejos, reticula
    ancha sin huecos. pla = parte de trozos lisos (solo tono): la capa 'sillar' en todo el muro cansa."""
    if m.lod: X, Y = lineas(x0, x1, lod, ()), lineas(y0, y1, lod, ()); sil(m, malla(np.stack(np.broadcast_arrays(X[None], Y[:, None], 0.), -1)), col, esc); return
    r, P, K, T, S = m.rng, [], [], [], []; Y = lineas(y0, y1, H, [v for h in hu for v in h[2:4]])
    for a, b in zip(Y[:-1], Y[1:]):
        t = [x0]
        for u, v in sorted((h[0], h[1]) for h in hu if h[2] < (a + b) / 2 < h[3]): t += [u, v]
        t.append(x1); n = max(1, round((b - a) / (.2 * esc)))
        for u, v in zip(t[::2], t[1::2]):
            if v - u < .02: continue
            c = max(1, round((v - u) / W)); X = np.linspace(u, v, c + 1); X[1:-1] += r.uniform(-.28, .28, c - 1) * (v - u) / c
            for p, q in zip(X[:-1], X[1:]):
                P.append([(p, a, 0), (q, a, 0), (q, b, 0), (p, b, 0)]); j, o, s = r.integers(6) / 6, r.random(), r.choice([-1, 1]); T.append([(j + (y - a) / (b - a) * n / 6, o + s * (x - p) / (2.3 * esc)) for x, y, _ in P[-1]])
                K.append((1 + np.clip(r.normal(0, to), -.09, .07)) * A(1, r.uniform(.99, 1.005), r.uniform(.97, 1.02))); S.append(r.random() < pla)
    P, K, T, S = np.array(P), np.array(K), np.array(T), np.array(S)
    for g, l in ((S, 'stucco'), (~S, 'obra0')):
        if g.any(): k = np.repeat(K[g], 4, 0); quads(m, P[g], l, lambda P: np.clip(col(P) * k, 0, 1), uvs=T[g])
@fina
def pedres(m, x0, x1, y0, y1, n, col, hu=(), tons=((.80, 1, .97, .92), (.88, 1, .95, .9), (1.07, 1, 1, 1), (.9, 1.04, .93, .88)), h=.4, z=.014):
    """Sillares sueltos de otro tono: rompen la repeticion. tons = (brillo, r, g, b)"""
    r, P, K = m.rng, [], []
    y1 -= 1.2  # junto a la cornisa el muro va manchado y el sillar claro cantaria
    for _ in range(int(n * .36)):
        w, x, y = r.uniform(.5, 1.15), r.uniform(x0, x1), y0 + math.floor(r.uniform(0, (y1 - y0) / h)) * h + .012
        if x + w > x1 or y + h > y1 or any(a < x + w and x < b and c < y + h and y < d for a, b, c, d in hu): continue
        t = tons[r.integers(len(tons))]; P.append([(x, y, z), (x + w, y, z), (x + w, y + h - .024, z), (x, y + h - .024, z)]); K.append(t[0] * A(*t[1:]) * r.uniform(.96, 1.03))
    if P: k = np.repeat(np.array(K), 4, 0); quads(m, P, 'stucco', lambda P: np.clip(col(P) * k, 0, 1))
@fina
def plors(m, L, col, z=.02, hu=()):
    """Chorretones: (x, y, largo, medio ancho, fuerza), mancha que se deshace hacia los bordes. Nunca llegan al hueco de debajo."""
    for x, y, l, w, f in L:
        l = min([l] + [y - d - .25 for a, b, c, d in hu if a - w - .2 < x < b + w + .2 and d < y - .05])
        if l < .5: continue
        c = col(np.array([[x, y, 0]]) @ m.R.T + m.t)[0]; m.raw('U', [(x - w, y, z), (x, y + .02, z), (x + w, y, z), (x + w * .1, y - l, z)], [(0, 0, 1)] * 4, [(0, 0)] * 4, [[0, 3, 1], [1, 3, 2]], 'stucco', col=np.clip([c, c * (1 - f), c, c], 0, 1))
# ---------------------------------------------------------------- huecos
def quadre(a, b, c, d, z): return ((a, c, z), (b, c, z), (b, d, z), (a, d, z))
def forat(m, a, b, c, d, prof, col, baix=False):
    """Derrame de un hueco rectangular: jambas y dintel de una pieza (ocho vertices) y, si se ve desde arriba, alfeizar."""
    m.grid([[(x, y, 0) for x, y in ((b, c), (b, d), (a, d), (a, c))], [(x, y, -prof) for x, y in ((b, c), (b, d), (a, d), (a, c))]], 'stucco', col=col if not callable(col) else col(np.array([[(a + b) / 2, d, 0]]) @ m.R.T + m.t)[0])
    if baix: quads(m, [((a, c, 0), (b, c, 0), (b, c, -prof), (a, c, -prof))], 'stucco', col)
def volta(m, x, y, z, w, h, v, lay, col):
    """Frente y costados de un cuerpo saliente (centro x, base y, vuelo z..v) con cuatro aristas."""
    m.grid([[(x + a * w / 2, b, c) for a, c in ((-1, z), (-1, v), (1, v), (1, z))] for b in (y, y + h)], lay, col=col)
def anell(a, b, c, d, w, z, baix=True):
    """Marco a inglete: las cuatro piezas comparten vertices."""
    o, i = [(a - w, c - w * baix), (b + w, c - w * baix), (b + w, d + w), (a - w, d + w)], [(a, c), (b, c), (b, d), (a, d)]; return [((*o[k], z), (*o[(k + 1) % 4], z), (*i[(k + 1) % 4], z), (*i[k], z)) for k in range(4) if k or baix]
@fina
def ampit(m, a, b, y, v, col, g=.15): m.grid([[(a, y - g, v), (b, y - g, v)], [(a, y + .02, .01), (b, y + .02, .01)]], 'stucco', col=col)   # alfeizar
def fin(m, x, y, w, h, vid=VIDRE, prof=.34, col=None, marc=0., mcol=GRIS, amp=.05, creu=False, lay='gloss', baix=False, vola=0.):
    """Ventana rectangular (centro x, base y). marc = ancho del recercado; creu = montante claro; vola = vuelo del alfeizar."""
    a, b, c, d = x - w / 2, x + w / 2, y, y + h
    if m.lod:
        fina(quads)(m, [quadre(a, b, c, d, .13)], 'matte', vid * .75, suau=(0, -1, 0) if vid.max() < .2 else None); return
    forat(m, a, b, c, d, prof, col if marc == 0 else mcol * .9, baix)
    quads(m, [quadre(a, b, c, d, -prof)], lay, vid * m.rng.uniform(.75, 1.25))
    if marc: fina(quads)(m, anell(a, b, c, d, marc, amp), 'stucco', mcol)
    if creu: fina(quads)(m, [quadre(x - .035, x + .035, c, d, -prof + .03)] + [quadre(a, b, d - h * .3 - .03, d - h * .3 + .03, -prof + .035)] * (w > 1.3), 'matte', np.minimum(vid * .3 + A(.05, .045, .04), 1))
    if vola: ampit(m, a - .13, b + .13, c, vola, mcol)
def arcs(m, xs, w, y0, ys, X0, X1, Y1, prof, col, rcol=None, marc=0., mcol=GRIS, n=8, llis=False):
    """Muro con arcos iguales de medio punto: pano, recercado y derrame. y0 = suelo de los arcos."""
    n = m.q(n, 4); e = [X0, *[(a + b) / 2 for a, b in zip(xs[:-1], xs[1:])], X1]; rcol = rcol if rcol is not None else col; marc = 0 if m.lod else marc
    for xc, a, b in zip(xs, e[:-1], e[1:]):
        s = marc * .6; t = [math.atan2(Y1 - ys, b - xc), math.atan2(Y1 - ys, a - xc)]; H, T = arco(xc, w + s, y0, ys, n, t); R = np.array([(a, y0)] + [(xc + math.cos(g) * k, ys + math.sin(g) * k) for g in T for k in [min((b - xc) / max(math.cos(g), 1e-9) if math.cos(g) > 0 else (a - xc) / min(math.cos(g), -1e-9), (Y1 - ys) / max(math.sin(g), 1e-9))]] + [(b, y0)])
        (quads(m, tira(H, R, 0, 0), 'stucco', col) if llis else sil(m, tira(H, R, 0, 0), col)); h, _ = arco(xc, w, y0, ys, n)
        if marc: M, _ = arco(xc, w + marc, y0, ys, n); fina(quads)(m, tira(h, M, .05, .05), 'stucco', mcol)
        if prof: m.grid([[(*p, -prof) for p in h], [(*p, .05 * (marc > 0)) for p in h]], 'stucco', col=(rcol(np.array([(*p, 0) for p in h] * 2) @ m.R.T + m.t).reshape(2, len(h), 3) if callable(rcol) else rcol))
def barana(m, x0, x1, y, z, h=.95, n=8, col=GRIS, g=.16):
    """Balaustrada de piedra vista de frente (+z)."""
    c = (x0 + x1) / 2; L = x1 - x0
    if m.lod: quads(m, [quadre(x0, x1, y, y + h, z)], 'matte', col * .72); return
    m.grid([[(x0, y + h - .14, z - g), (x1, y + h - .14, z - g)], [(x0, y + h - .14, z + .03), (x1, y + h - .14, z + .03)], [(x0, y + h, z + .03), (x1, y + h, z + .03)], [(x0, y + h, z - g), (x1, y + h, z - g)]], 'stucco', col=col); quads(m, [quadre(x0, x1, y, y + .12, z + .02)], 'stucco', col * .9)
    for i in range(n):
        x = x0 + .1 + (L - .2) * (i + .5) / n; r = [(.05, .1), (.09, .32), (.045, h - .14)]; m.grid([[(x + a * math.sin(s), y + b, z - .08 + a * math.cos(s)) for s in (-1.35, 0, 1.35)] for a, b in r], 'stucco', col=col)
def balco(m, x, y, w, v=.95, n=9, col=GRIS, mens=4):
    """Balcon de piedra: losa, mensulas y balaustrada."""
    m.box((x, y - .14, v / 2), (w, .28, v), 'stucco', ch=0, faces='xXyZ', col=col)
    if m.lod: barana(m, x - w / 2, x + w / 2, y, v, .95, 0, col); return
    quads(m, [((x - w / 2, y, v), (x + w / 2, y, v), (x + w / 2, y, 0), (x - w / 2, y, 0))], 'stucco', col * .8)
    for i in range(mens): m.box((x + (i / (mens - 1) - .5) * (w - .5), y - .5, .34), (.26, .5, .68), 'stucco', ch=0, faces='xXyZ', col=col * .92)
    barana(m, x - w / 2 + .05, x + w / 2 - .05, y, v - .06, n=n, col=col)
    for s in (-1, 1):
        with m.at(x + s * w / 2, 0, v / 2, ry=s * HP): barana(m, -v / 2, v / 2 - .1, y, -.06, n=1, col=col)
@fina
def ferro(m, x, y, w, v=.55, h=.95, n=3, col=FERRO):
    """Balcon de forja sobre losa: barrotes de un solo triangulo."""
    if m.lod: quads(m, [quadre(x - w / 2, x + w / 2, y - .16, y + .06, v)], 'matte', GRIS * .7); return
    volta(m, x, y - .16, 0, w, .16, v, 'stucco', GRIS * .95); quads(m, [((x - w / 2, y - .16, 0), (x + w / 2, y - .16, 0), (x + w / 2, y - .16, v), (x - w / 2, y - .16, v))], 'stucco', GRIS * .8); k = dict(layer='paintmetal', col=col); a, b = x - w / 2 + .04, x + w / 2 - .04; z = v - .04
    for i in range(n + 1): t = a + (b - a) * i / n; m.raw('U', [(t - .03, y, z), (t + .03, y, z), (t + .016, y + h, z)], [(0, 0, 1)] * 3, [(0, 0), (.02, 0), (.01, 1)], [[0, 1, 2]], **k)
    volta(m, x, y + h - .035, 0, b - a, .07, z, 'paintmetal', col)
# ---------------------------------------------------------------- cubiertas, bolas y figuras
def aigua(m, a, b, c, d, nu, nv, col=TEULA, lay='teja'):
    """Faldon a, b (alero, de izquierda a derecha visto desde fuera), c, d (cumbrera)."""
    a, b, c, d = (A(*p) for p in (a, b, c, d)); nu, nv = m.q(nu, max(1, nu // 4)), m.q(nv, 1); quads(m, malla([[(a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v for u in np.linspace(0, 1, nu + 1)] for v in np.linspace(0, 1, nv + 1)]), lay, col)
def llosa(m, x0, x1, z0, z1, y, lay, col, paso=6., baix=False):
    """Losa horizontal vista desde arriba (o desde abajo)."""
    X, Z = lineas(x0, x1, paso, ()), lineas(z0, z1, paso, ()); G = [[(x, y, z) for x in X] for z in (Z if baix else Z[::-1])]; quads(m, malla(G), lay, col)
def bola(m, x, y, z, r=.42, col=PEDRA):
    p = [(r * 1.1, 0), (r * 1.1, r * .7), (r * .45, r * 1.2), (r, r * 2.1), (r * .72, r * 2.9), (0, r * 3.2)] if not m.lod else [(r * 1.1, 0), (r * .5, r * 1.2), (r, r * 2.2), (0, r * 3.2)]
    with m.at(x, y, z): m.lathe(p, m.q(7, 4), 'stucco', sharp=1.6, col=col)
def figura(m, x, y, z, h=2.4, col=MARB, k=1., bra=True, amp=1.):
    """Figura generica de pie con tunica hasta los pies: medio torno con pliegues, cabeza y antebrazo."""
    R = [(0, .17, .14), (.35, .15, .12), (.62, .145, .12), (.77, .165, .115), (.835, .075, .065), (.868, .05, .055), (.93, .07, .08), (1., .02, .025)] if k >= 1 else [(0, .185, .14), (.62, .15, .12), (.78, .165, .11), (.86, .052, .05), (.93, .072, .075), (1., .02, .02)]; n = 7 if k >= 1 else 5; t = np.linspace(-1.75, 1.75, n); f = m.rng.uniform(0, 6.28); g = 1 + .13 * np.cos(t * 3.4 + f)
    if m.lod: m.raw('U', [(x + a * h * amp, y + b * h, z + c * h) for a, b, c in ((-.19, 0, .05), (.19, 0, .05), (.17, .8, .05), (.04, 1, .05), (-.04, 1, .05), (-.17, .8, .05))], [(-.5, 0, 1), (.5, 0, 1), (.5, 0, 1), (.3, .3, 1), (-.3, .3, 1), (-.5, 0, 1)], [(0, 0)] * 6, [[0, 1, 2], [0, 2, 5], [5, 2, 3], [5, 3, 4]], 'stucco', col=col); return
    m.grid([[(x + math.sin(s) * a * h * amp * (g[j] if b < .7 else 1), y + b * h, z + math.cos(s) * c * h * (g[j] if b < .7 else 1)) for j, s in enumerate(t)] for b, a, c in R], 'stucco', col=lambda_ruido(m, x, y, z, col, len(R), n))
    if bra: s = m.rng.choice([-1, 1]); m.tube([(x + s * .135 * h * amp, y + .75 * h, z + .02 * h), (x + s * .15 * h * amp, y + .575 * h, z + .075 * h), (x + s * .02 * h, y + .65 * h, z + .125 * h)], np.array([.05, .055, .035]) * h, 3, 'stucco', caps=False, col=col * .9)
def ombra(m, *Q):
    """Tapas escondidas dentro del macizo, de espaldas al sol: el mapa de sombras deja pasar un hilo de luz por las juntas de los muros de una sola cara."""
    quads(m, Q, 'matte', FOSC)
def lambda_ruido(m, x, y, z, col, a, b): return np.clip(np.asarray(col) * m.rng.uniform(.88, 1.04, (a, b))[..., None], 0, 1)
def fanal(m, x, y, z=0, k=1.):
    """Farol de pared (mira a +z)."""
    with m.at(x, y, z, sc=k):
        if m.lod: m.box((0, .3, .4), (.3, .5, .3), 'gloss', ch=0, faces='xXZ', col=HX('#ffc070'), em=2.2); return
        m.rod((0, -.1, 0), (0, -.02, .42), .025, 4, 'paintmetal', caps=False, col=FERRO)
        with m.at(0, 0, .42, ry=math.pi / 4): m.lathe([(.1, .0), (.2, .5)], 4, 'gloss', col=HX('#ffb869'), em=3); m.lathe([(.27, .5), (.12, .68), (.02, .85)], 4, 'paintmetal', sharp=.3, col=FERRO)

# ---------------------------------------------------------------- torre cuadrada
def torre(m):
    L = m.lod; col = tono(TORRE, .06, 42.8, .2, 2.2, .1, B); r = m.rng; Y = 33.4; C3 = (-3.55, 0, 3.55); FIL = (30.4, 26.7, 23.0, 19.2, 15.4)
    ped = dict(tons=((.84, 1, .97, .92), (.9, 1, .97, .93), (1.05, 1, 1, .99), (.78, 1, .96, .9)))
    f = lambda x, y, w=1.05, h=1.65, **k: fin(m, x, y, w, h, prof=.3, marc=.16, mcol=GRIS * .92, creu=not L, **{'vid': r.choice([0, 1, 2], p=[.45, .3, .25]), **k})
    def finestres(xc, quines, extra):
        out = [(xc + d, y, 1.05, 1.65) for y in quines for d in (C3 if y != FIL[4] or extra == 3 else (C3[0], C3[2]))]; return out
    def cara(xc, hw, y0, V, big=(), baixes=()):
        H = [(x - w / 2, x + w / 2, y, y + h) for x, y, w, h in [*V, *big, *baixes]]; HB = H + [(x - 5.1, x + 5.1, y - .8, y) for x, y, _, _ in big]; pany(m, xc - hw, xc + hw, y0, Y, col, H)
        for x, y, w, h in V: fin(m, x, y, w, h, vid=(VIDRE, CORT, FOSC)[r.choice(3, p=[.4, .35, .25])], prof=.3, marc=.16, mcol=GRIS * .92, creu=True)
        for x, y, w, h in big:
            fin(m, x, y, w, h, vid=VERM, prof=.16, marc=.2, mcol=GRIS * .92, lay='louver')
            if not L: quads(m, [quadre(x - .03, x + .03, y, y + h, -.14)], 'matte', VERM * .4)
        for x, y, w, h in baixes: fin(m, x, y, w, h, vid=(VIDRE, FOSC)[r.integers(2)], prof=.3, marc=.14 if h > 1 else 0, col=col, mcol=GRIS * .92)
        if not L: pedres(m, xc - hw, xc + hw, y0, Y, int(hw * 2 * (Y - y0) / 6.5), col, [(a - .3, b + .3, c - .5, d + .3) for a, b, c, d in H], **ped); plors(m, [(x + r.uniform(-.4, .4), y - .16, r.uniform(1, 2.6), r.uniform(.25, .5), r.uniform(.1, .22)) for x, y, w, h in V if r.random() < .7], col, hu=HB)
    with oest(m, -2):
        cara(23, 7, -1, finestres(23, FIL, 2), [(19.45, 10.0, 1.7, 2.7), (26.55, 10.0, 1.7, 2.7)], [(19.45, 7.2, 1.15, 1.6), (26.55, 7.2, 1.15, 1.6), (19.45, 3.9, .5, .85), (26.55, 3.9, .5, .85)])
        for x in (19.45, 26.55): balco(m, x, 9.7, 3., .95, 6, mens=3)
    with sud(m, 30):
        cara(5.5, 7.5, B, finestres(5.5, FIL, 3), [(5.5 + d, 10.0, 1.7, 2.7) for d in (-3.3, 0, 3.3)], [(5.5 + d, y, 1.0, 1.6) for y, D in ((7.0, (-3.55, 0, 3.55)), (3.4, (-3.55, 3.55)), (-.4, (-3.55, 3.55)), (-4.2, (-3.55, 3.55))) for d in D])
        balco(m, 5.5, 9.7, 9.9, 1.15, 16, mens=6)
    with nord(m, 16): pany(m, 0, 2, -1, 25.5, col, W=2.2); cara(-5.5, 7.5, 24.5, [(-5.5 + d, y, 1.05, 1.65) for y in FIL[:1] for d in C3])
    with est(m, 13): cara(-23, 7, 22, [(-23 + d, y, 1.05, 1.65) for y in FIL[:2] for d in C3])
    # cuerpo de campanas falso: tres arcos abiertos por cara, se ve el cielo a traves
    R = [(-2, 16), (-2, 30), (13, 30), (13, 16)]; g = .9; ys = 40.1; W = 1.1
    for f, d, xc, hw in ((oest, -2, 23, 7), (sud, 30, 5.5, 7.5), (est, 13, -23, 7), (nord, 16, -5.5, 7.5)):
        with f(m, d):
            q = [xc + e * (3.55 if hw < 7.2 else 3.8) for e in (-1, 0, 1)]; arcs(m, q, W, 34.5, ys, xc - hw, xc + hw, 43.0, g, col, col, marc=.16, mcol=TORRE * .97, n=8)
            sil(m, [quadre(xc - hw, xc + hw, Y, 34.5, 0)] if L else [quadre(a, b, Y, 34.5, 0) for a, b in zip(np.linspace(xc - hw, xc + hw, 6)[:-1], np.linspace(xc - hw, xc + hw, 6)[1:])], col)
            quads(m, [((x + W, 34.5, -g), (x - W, 34.5, -g), (x - W, 34.5, 0), (x + W, 34.5, 0))[::-1] for x in q], 'stucco', TORRE * .8)
            if L: continue  # de lejos, el fondo sin cara interior deja ver el cielo
            with m.at(xc, 0, -g, ry=math.pi): arcs(m, [-(x - xc) for x in q[::-1]], W, 34.5, ys, -hw + g, hw - g, 43.0, 0, lambda P: col(P) * .62, n=5)
    llosa(m, -1.1, 12.1, 16.9, 29.1, 34.45, 'stucco', TORRE * .42, 14); llosa(m, -1.1, 12.1, 16.9, 29.1, 42.6, 'stucco', TORRE * .45, 14, True)
    if not L: [m.box((x, 41.9, 23), (.5, 1.2, 12), 'stucco', ch=0, faces='xXy', col=TORRE * .5) for x in (3.2, 7.8)]
    corre(m, R, [(0, Y - .1), (.14, Y + .02), (.14, Y + .2), (0, Y + .32)] if not L else [(0, Y - .1), (.14, Y + .1), (0, Y + .3)], 'stucco', piedra(PEDRA * .86, .1, .8), True, 99)
    corre(m, R, [(0, 42.55), (.12, 42.6), (.5, 42.86), (.5, 43.2), (.44, 43.3), (-.3, 43.3), (-.3, 42.9)] if not L else [(0, 42.55), (.5, 42.86), (.5, 43.3), (-.3, 43.3)], 'stucco', piedra(PEDRA * .82, .12, .9), True, 5 if not L else 99)
    llosa(m, -1.7, 12.7, 16.3, 29.7, 42.95 if not L else 43.28, 'concrete', (1, .97, .92), 14)
    m.box((11.6, 43.9, 28.6), (1.9, 1.9, 1.9), 'stucco', ch=0, faces='xXzZY', col=TORRE * .92)
    if not L:  # antepechos oscuros al fondo de los arcos, como persianas bajas
        for f, d, q in ((oest, -1.35, (19.45, 23, 26.55)), (sud, 29.35, (1.7, 5.5, 9.3))):
            with f(m, d): quads(m, [quadre(x - 1.1, x + 1.1, 34.5, 36.1, 0) for x in q], 'louver', MARRO * .8)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- fachada exterior y zaguan
PORTES, PW, PS = (-12.9, -7.1, 0., 7.1, 12.9), 2.0, 3.45     # ejes de los arcos, medio ancho y arranque: 4 m libres, clave a 5.45
GX, GW, DP = 13.05, 1.85, 19.9                               # paso del zaguan a las galerias (eje y medio ancho) y cara de poniente del muro del patio
quadre2 = lambda a, b, c, d, z: ((b, c, z), (a, c, z), (a, d, z), (b, d, z))   # como quadre, pero mirando a -z
def relleu(m, xc, y, w, h, z, n):
    """Friso de marmol con figuras de pie, muy planas."""
    quads(m, [quadre(xc - w, xc + w, y, y + h, z)], 'stucco', FRIS * .8)
    if m.lod: fina(quads)(m, [quadre(xc - w + (i + .15) * 2 * w / 5, xc - w + (i + .85) * 2 * w / 5, y + .15, y + h * .85, z + .08) for i in range(5)], 'matte', FRIS); return
    for i in range(n): figura(m, xc - w + 2 * w * (i + .5) / n + m.rng.uniform(-.06, .06), y + .04, z, h * m.rng.uniform(.82, .98), FRIS, .5, i % 3 == 0, 1.12)
def ninxol(m, xc, col, centre):
    """Hornacina gigante: puerta vidriada, friso de figuras y boveda de silleria lisa."""
    L = m.lod; w, y0, ys, pr = 2.3, 9.75, 19.1, 1.0; cg = tono(GRIS, .06, None, pie=0); fo = tono(A(*FACANA) * A(.98, 1.02, 1.05), .07, 21.4, .25, 2.5, 0)
    if L:
        h, _ = arco(xc, w, y0, ys, 8); M, _ = arco(xc, w + .34, y0, ys, 8); fina(relleno)(m, M, .06, 'matte', GRIS * .85); fina(relleno)(m, h, .1, 'matte', FACANA * .62)
        fina(quads)(m, [quadre(xc - w, xc + w, 15.2, 17.6, .16)], 'matte', FRIS * .82); fina(quads)(m, [quadre(xc - .85, xc + .85, y0, 14.4, .16)], 'matte', VIDREB * .4); return
    sil(m, [((a[0], a[1], -pr), (b[0], b[1], -pr), (d[0], d[1], -pr), (c[0], c[1], -pr)) for h in [arco(xc, w, 17.6, ys, 12)[0]] for a, b, c, d in [(h[i], h[-1 - i], h[i + 1], h[-2 - i]) for i in range(len(h) // 2)]], fo)
    with m.at(0, 0, -pr):
        d = (xc - .85, xc + .85, y0, 14.3); quads(m, [quadre(xc - w, d[0], y0, 15.1, 0), quadre(d[1], xc + w, y0, 15.1, 0), quadre(d[0], d[1], 14.3, 15.1, 0)], 'stucco', PEDRA * .8)
        fin(m, xc, y0, 1.7, 4.55, vid=VIDREB * .55, prof=.35, marc=.3, mcol=GRIS, amp=.1, creu=True); caixa(m, (xc, 14.75, .1), (2.6, .22, .3), 'stucco', ch=0, faces='xXyYZ', col=GRIS); caixa(m, (xc, 15.12, .12), (2 * w, .16, .26), 'stucco', ch=0, faces='yYZ', col=GRIS)
        for s in (-1, 1): quads(m, [quadre(*sorted((xc + s * 1.4, xc + s * 2.1)), y, y + 1.9, .03) for y in (10.1, 12.4)], 'stucco', PEDRA * .95)
        relleu(m, xc, 15.2, w, 2.4, .05, 7)
        if centre: [(figura(m, xc + e, 18.35 + .15 * (e == 0), .1, 2.05, FRIS, .5, True), m.box((xc + e, 18.2 + .15 * (e == 0), .15), (.62, .3, .4), 'stucco', ch=0, faces='xXyZ', col=GRIS)) for e in (-1.35, 0, 1.35)]
def teulada_facana(m):
    aigua(m, (-.55, 25.95, -15.6), (-.55, 25.95, 16.0), (6.5, 28.1, 16.0), (6.5, 28.1, -13.2), 9, 2, PERNA); aigua(m, (13.5, 25.95, 16), (13.5, 25.95, -15.6), (6.5, 28.1, -13.2), (6.5, 28.1, 16), 6, 2, TEULA); aigua(m, (13.5, 25.95, -15.6), (-.55, 25.95, -15.6), (6.5, 28.1, -13.2), (6.5, 28.1, -13.2), 4, 3, PERNA)
    if not m.lod: m.tube([(6.5, 28.12, 16), (6.5, 28.12, -13.2)], .14, 5, 'terracotta', caps=False, col=(.95, .85, .78))
def torreo(m):
    """Torreon ochavado del norte, de silleria mas dorada."""
    with sud(m, -14.9): quads(m, [quadre(-.35, .6, -1, 26, 0)], 'stucco', HX('#c9b390'))   # canto que asoma sobre la fachada
    L = m.lod; P = [(-.35, -14.9), (-.35, -18.4), (1.9, -20.8), (6.6, -20.8), (6.6, -15.0)][::-1]; cg = tono(HX('#d9c39c'), .07, 26.2, .22, 2, .12); P = P[::-1]
    for i, (a, b) in enumerate(zip(P[:3], P[1:4])):
        a, b = A(*a), A(*b); d = b - a; l = np.linalg.norm(d); c = (a + b) / 2; t = math.atan2(d[1], -d[0])
        with m.at(c[0], 0, c[1], ry=t):  # visto desde fuera, el contorno va de derecha a izquierda
            H = [(-.42, .42, y, y + 1.5) for y in (5.2, 10.6, 15.6, 19.6)] if i < 2 else []; pany(m, -l / 2, l / 2, -1, 26.2, cg, H, W=2.4, to=.05); [fin(m, 0, h[2], .84, 1.5, col=cg, vid=FOSC * 1.5, prof=.32) for h in H]
            if not L: pedres(m, -l / 2, l / 2, 0, 25.5, 26, cg, H)
    corre(m, P[::-1], [(0, 25.9), (.3, 26.15), (.3, 26.5), (-.2, 26.6)], 'stucco', piedra(PEDRA * .78, .1, .8)); c = (3.2, 26.75, -17.5); quads(m, [((*(q := (a[0], 26.55, a[1])),), (b[0], 26.55, b[1]), c, c) for a, b in zip(P[::-1], P[::-1][1:] + P[::-1][:1])], 'stucco', PEDRA * .9)
def rerefons(m):
    """Ala del monasterio tras el claustro gotico: cierra la plaza por el norte, con dos filas de ventanitas."""
    L = m.lod; col = tono(HX('#e2d6bf'), .07, 17.4, .2, 1.8, .1); xs = np.arange(-44.2, -21, 3.1)
    with oest(m, 1.2): H = [(x - .42, x + .42, y, y + 1.1) for x in xs for y in (14.4, 10.6)] + [(x - .5, x + .5, 6.2, 7.8) for x in xs]; pany(m, -46, -20.5, -1, 17.4, col, H, W=3.4); [fin(m, (h[0] + h[1]) / 2, h[2], h[1] - h[0], h[3] - h[2], col=col, vid=FOSC * 1.4) for h in H]
    with nord(m, -46): pany(m, -15, -1.2, -1, 17.4, col, W=5, H=2.4)
    quads(m, [((1.2, 17.3, -46), (.6, 17.25, -46.5), (.6, 17.25, -20), (1.2, 17.3, -20))[::-1]], 'planks', MARRO); aigua(m, (.6, 17.5, -46.5), (.6, 17.5, -20), (8, 20.2, -20), (8, 20.2, -40), 8, 3, PERNA); aigua(m, (15.4, 17.5, -20), (15.4, 17.5, -46.5), (8, 20.2, -40), (8, 20.2, -20), 8, 3, TEULA); aigua(m, (15.4, 17.5, -46.5), (.6, 17.5, -46.5), (8, 20.2, -40), (8, 20.2, -40), 4, 3, PERNA)
    corre(m, [(1.2, -20), (1.2, -46), (15, -46)][::-1], [(.6, 17.22), (.62, 17.5)], 'terracotta', A(.8, .62, .52))
    with sud(m, -20.6): sil(m, [quadre(1.2, 15, 17, 17.4, 0)], col)
def facana(m):
    L = m.lod; r = m.rng; col = tono(FACANA, .07, 25.3, .22, 2.4, .12, taques=[(x, 8.6, 2.6, 1.2, .16, FACANA * .62) for x in ()]); cg = piedra(GRIS, .09, .8)
    with oest(m, 0):
        arcs(m, PORTES, PW, 0, PS, -15, 16, 6.4, 1.4, col, GRIS * .72, .3, GRIS * .94, n=10)
        SQ = [(x, 7.35, 1.4, 1.65) for x in PORTES]; AL = [(s * 13.05, 10.35, 1.75, 3.1) for s in (-1, 1)]; AD = [(s * 13.05, 16.1, 1.15, 1.7) for s in (-1, 1)]; NX = (-7.15, 0, 7.15); NR = [(x - 2.95, x + 2.95, 9.6, 22.4) for x in NX]
        H = [(x - w / 2, x + w / 2, y, y + h) for x, y, w, h in SQ + AL + AD]; pany(m, -15, 16, 6.4, 25.3, col, H + NR, H=2.4, W=3.6, to=.03, pla=.15)
        for x, y, w, h in SQ: fin(m, x, y, w, h, vid=MARRO * .8 if x in (PORTES[0], PORTES[-1]) else FOSC * 1.6, prof=.28, marc=.16, mcol=GRIS * .85, lay='louver' if x in (PORTES[0], PORTES[-1]) and not L else 'gloss')
        for x, y, w, h in AL: fin(m, x, y, w, h, vid=VIDREB * .4, prof=.4, marc=.2, mcol=GRIS * .92, creu=True); barana(m, x - w / 2, x + w / 2, y, -.03 if not L else .16, .95, 6)
        for x, y, w, h in AD: fin(m, x, y, w, h, prof=.3, marc=.14, mcol=GRIS * .92, creu=True)
        for i, x in enumerate(NX):
            if not L: arcs(m, [x], 2.3, 9.6, 19.1, x - 2.95, x + 2.95, 22.4, 1.0, col, GRIS * .8, .34, GRIS * .94, n=10)
            ninxol(m, x, col, i == 1); balco(m, x, 9.75, 5.5, 1.0, 11, mens=4)
        q = [-15, *[x + s * 2.75 for x in NX for s in (-1, 1)], 16]; [caixa(m, ((a + b) / 2, 9.55, .06), (b - a, .22, .16), 'stucco', ch=0, faces='xXyYZ', col=GRIS * .9) for a, b in zip(q[::2], q[1::2])]
        for x in (-3.55, 3.55): fanal(m, x, 5.5)
        if not L: pedres(m, -15, 16, 0, 25, 170, col, [(a - .3, b + .3, c - .3, d + .3) for a, b, c, d in H + [(x - 2.75, x + 2.75, 9.3, 22) for x in NX] + [(x - 2.4, x + 2.4, -.1, 5.8) for x in PORTES]]); plors(m, [(x + r.uniform(-1.5, 1.5), 9.4, r.uniform(1.2, 2.4), r.uniform(.4, .8), r.uniform(.08, .16)) for x in (*NX, *NX, *NX)], col, hu=H + NR)
    corre(m, [(0, -15.4), (0, 16)], [(0, 25.0), (.14, 25.2), (.5, 25.5), (.55, 25.95)] if not L else [(0, 25.0), (.5, 25.5), (.6, 25.95)], 'stucco', piedra(PEDRA * .95, .1, 1.), seg=4 if not L else 99)
    teulada_facana(m); torreo(m); rerefons(m)
    # cuerpo bajo hasta el atrio, cubierta plana
    llosa(m, 13, 21.6, -15, 15, 24.6, 'terracotta', A(.75, .5, .42), 5 if not L else 20)
    with est(m, 13): sil(m, [quadre(-15, 15, 24.4, 26, 0)], col)
    with nord(m, -15): pany(m, -21.5, -6.5, -1, 25.9, col, W=5, H=2.4)
    if L: return desgast(m), acaba(m)
    # zaguan en penumbra: techo con vigas, paredes y losas
    pen = lambda c: (lambda P: np.asarray(c) * (.22 + .55 * np.exp(-np.abs(P[:, 0] - 1.4) / 3.2) + .4 * np.exp(-np.abs(19.9 - P[:, 0]) / 3))[:, None])
    X = [1.4, 3.5, 7, 11, 15, 18, DP]; G = lambda f, X=X: malla([[f(x, t) for x in X] for t in np.linspace(0, 1, 5)])
    quads(m, G(lambda x, t: (x, 6.35, -15 + 31 * t)), 'stucco', pen(PEDRA * .55)); quads(m, G(lambda x, t: (x, .05, 16 - 31 * t), [*X, 21]), 'tilefloor', pen(A(1, .9, .74)))
    quads(m, malla([[(x, 6.35 * t, -15) for x in X] for t in (0, .5, 1)]), 'stucco', pen(PEDRA * .8)); quads(m, malla([[(x, 6.35 * t, 16) for x in X[::-1]] for t in (0, .5, 1)]), 'stucco', pen(PEDRA * .8))
    with est(m, 1.4): arcs(m, [-x for x in PORTES[::-1]], PW, 0, PS, -16, 15, 6.35, 0, pen(PEDRA * .75), n=10, llis=True)
    with oest(m, DP):
        arcs(m, [-7.1, 0, 7.1], PW, 0, PS, -10.1, 10.1, 6.35, 0, pen(PEDRA * .75), n=10, llis=True)
        for x, a, b in ((-GX, -15, -10.1), (GX, 10.1, 16)): arcs(m, [x], GW, 0, 3.35, a, b, 6.35, 21 - DP, pen(PEDRA * .75), n=10, llis=True)
    ombra(m, quadre2(-1.6, 12.7, -1, 25.4, 16.35), quadre2(12.7, 21.4, -1, 7, 16.35), ((.8, 6.72, -15.4), (21.4, 6.72, -15.4), (21.4, 6.72, 16.4), (.8, 6.72, 16.4)))
    for x in (6.2, 11.2, 16.2):
        m.box((x, 6.1, .5), (.7, .5, 31), 'stucco', ch=0, faces='xXy', col=PEDRA * .3)
        for z in (-10, 10): m.box((x, 3.0, z), (.9, 6.0, .9), 'stucco', ch=0, faces='xXzZ', col=PEDRA * .34)
    for z in (-3.55, 3.55):
        for x in (4.2, 13.2): m.rod((x, 6.3, z), (x, 4.9, z), .02, 3, 'paintmetal', caps=False, col=FERRO); m.box((x, 4.6, z), (.34, .6, .34), 'gloss', ch=.02, faces='xXyYzZ', col=HX('#ffb768'), em=5)
    desgast(m); acaba(m)

# ---------------------------------------------------------------- cuerpo de celdas
def ala(m):
    """Ocho plantas de ventanas iguales: las cuatro de arriba, con balconcito de forja; las de abajo, saeteras."""
    L = m.lod; r = m.rng; col = tono(ALA, .07, 23.0, .16, 2.4, .12, B); ped = dict(tons=((.9, 1.03, .92, .86), (.86, 1, .95, .9), (1.05, 1, 1, 1), (.94, 1.05, .93, .88)))
    F = [(19.7, 1.05, 2.15), (15.9, 1.05, 2.15), (12.1, 1.05, 2.15), (8.3, 1.05, 2.15), (4.5, 1., 1.8), (.8, 1., 1.8), (-2.9, .9, 1.7), (-6.3, .7, 1.5)]
    def cara(x0, x1, xs, bal):
        H = [(x - w / 2, x + w / 2, y, y + h) for y, w, h in F for x in xs]; pany(m, x0, x1, B, 23.0, col, H, W=3.6, to=.045, pla=.3)
        for i, (y, w, h) in enumerate(F):
            for x in xs:
                o = r.random(); fin(m, x, y, w, h, vid=(FOSC * 1.3, VIDRE, CORT, MARRO)[r.choice(4, p=[.35, .3, .15, .2])], prof=.42, col=ALA * .86, creu=o < .4 and i < 5)
                if bal and i < 4: ferro(m, x, y, 1.7)
                elif not L: ampit(m, x - w / 2 - .15, x + w / 2 + .15, y, .1, GRIS)
        if not L: pedres(m, x0, x1, B, 22.8, int((x1 - x0) * 32 / 6), col, [(a - .2, b + .2, c - .3, d + .2) for a, b, c, d in H], **ped); plors(m, [(x + r.uniform(-.5, .5), y - .18, r.uniform(1, 2.2), r.uniform(.25, .5), r.uniform(.08, .18)) for y, _, _ in F for x in xs if r.random() < .5], col, hu=H)
        for y in (7.25, -7.0): caixa(m, ((x0 + x1) / 2, y, .05), (x1 - x0, .26, .16), 'stucco', ch=0, faces='xXyYZ', col=PEDRA * .88)
    with sud(m, 29): cara(13, 53, [15.75 + i * 4.93 for i in range(8)], True)
    with est(m, 53): cara(-29, -15, [-26.3, -22.2, -18.1], False)
    corre(m, [(13, 29), (53, 29), (53, 15)], [(0, 22.7), (.1, 22.8), (.16, 23.0), (.5, 23.15), (.55, 23.35)] if not L else [(0, 22.7), (.55, 23.3)], 'stucco', piedra(PEDRA * .8, .1, 1.), seg=6 if not L else 99)
    e = 23.35; aigua(m, (13, e, 29.6), (53.6, e, 29.6), (46.6, 25.9, 22), (13, 25.9, 22), 10, 3, PERNA); aigua(m, (53.6, e, 29.6), (53.6, e, 14.4), (46.6, 25.9, 22), (46.6, 25.9, 22), 5, 3, PERNA); aigua(m, (53.6, e, 14.4), (13, e, 14.4), (13, 25.9, 22), (46.6, 25.9, 22), 10, 3, PERNA)
    for z in (28.9, 15.4): bola(m, 53.1, 23.4, z, .34)
    if not L: m.tube([(13, 25.95, 22), (46.6, 25.95, 22), (53.5, 23.45, 29.5)], .14, 5, 'terracotta', caps=False, col=(.95, .85, .78))
    desgast(m); acaba(m)

# ---------------------------------------------------------------- atrio
PEDRO = HX('#dcc097')   # piedra dorada de las galerias
def esgrafiat(m, x0, x1, p):
    """Panel esgrafiado entre dos ventanas: abajo, recuadro rojo; arriba, tarjeta con aro crema. p = planta."""
    c, w = (x0 + x1) / 2, (x1 - x0) / 2 - .32; f = fina(quads)
    y0, y1 = 7.6 + 3.9 * p, 10.1 + 3.9 * p; z = .012; d = lambda q, k, z: fina(relleno)(m, np.array([(c + q * math.cos(a), (y0 + y1) / 2 + q * 1.15 * math.sin(a)) for a in np.arange(8)[::-1] * TAU / 8]), z, 'stucco', k)
    if p == 0: f(m, anell(c - w + .09, c + w - .09, y0 + .09, y1 - .09, .09, z), 'stucco', SGVM); f(m, [quadre(c - w + .28, c + w - .28, y0 + .28, y1 - .28, z)], 'stucco', OLIVA)
    else: f(m, [quadre(c - w * .8, c + w * .8, y0 - .1, y1 + .1, z), quadre(c - w * 1.08, c + w * 1.08, (y0 + y1) / 2 - .35, (y0 + y1) / 2 + .35, z * 1.5)], 'stucco', OLIVA)
    if w > .6: d(.7, SGCR if p != 1 else OCRE * .9 + SGCR * .1, z * 4)
def costat(m, xs, w, ys, x0, x1, cua=0):
    """Lado del patio: arcos sobre pilares, tres plantas de balcones con esgrafiados y atico ocre."""
    L = m.lod; cp = tono(PEDRO, .07, 6.7, .15, 1.5, .1); cw = tono(SGCR, .06, 18.4, .1, 2, 0); r = m.rng; e = [x0, *[(a + b) / 2 for a, b in zip(xs[:-1], xs[1:])], x1]
    if L: pany(m, x0, x1, 0, 6.7, cp); fina(quads)(m, [quadre(x - w * .92, x + w * .92, 0, ys + w * .75, .06) for x in xs], 'matte', PEDRO * .16)   # de lejos los arcos solo son sombra
    else: arcs(m, xs, w, 0, ys, x0, x1, 6.7, 1.1, cp, PEDRO * .62, .26, PEDRO * .93, n=10)
    H = [(x - .62, x + .62, 7.1 + 3.9 * p, 9.8 + 3.9 * p) for p in range(3) for x in xs]; pany(m, x0, x1, 6.7, 18.4, cw, H, H=4, W=5, to=.02, pla=1); K = [(x - .5, x + .5, 19.2, 20.8) for x in xs]; pany(m, x0, x1, 18.4, 22.6, tono(OCRE, .08, 22.5, .25, 1.2, 0), K, H=5, W=6, to=.02, pla=1)
    for h in H: fin(m, (h[0] + h[1]) / 2, h[2], 1.24, 2.7, vid=VIDRE * 1.4, prof=.3, marc=.2, mcol=PEDRO * .95, creu=h[2] < 12); ferro(m, (h[0] + h[1]) / 2, h[2], 2.1, .6)
    for h in K: fin(m, (h[0] + h[1]) / 2, h[2], 1., 1.6, prof=.3, marc=.13, mcol=PEDRO)
    if L: fina(quads)(m, [quadre(x0 + .6, x1 - .6, 8.3 + 3.9 * p, 9.6 + 3.9 * p, .05) for p in range(3)], 'matte', OLIVA * .5 + SGCR * .5)
    for p in range(m.q(3, 0)):
        for a, b in zip([x0 - .9, *xs], [*xs, x1 + .9]):
            if b - a > 2.6: esgrafiat(m, a + .85, b - .85, p)
    if not L:
        for a in e[1:-1]: caixa(m, (a, ys - .1, .05), (xs[1] - xs[0] - 2 * w + .1, .22, .16), 'stucco', ch=0, faces='xXyZ', col=PEDRO * .9)
        for a in e[1:-1:2]: fanal(m, a, 5.1, 0, .8)
    for y, h, v in ((6.75, .34, .22), (18.4, .3, .2)): caixa(m, ((x0 + x1) / 2, y, v / 2), (x1 - x0, h, v), 'stucco', ch=0, faces='yYZ', col=PEDRO * .92)
    quads(m, [((x0, 22.75, 1.1), (x0, 22.5, 0), (x1, 22.5, 0), (x1, 22.75, 1.1))], 'planks', MARRO * .8); quads(m, [quadre(x0, x1, 22.75, 23.0, 1.1)], 'terracotta', A(.8, .6, .5))
def columna(m, x, z, y0, y1, r=.3, col=ROSA, cap=PEDRA, nua=False):
    k = m.q(6 if r > .22 else 5, 3); h = y1 - y0
    with m.at(x, y0, z): m.lathe([(r * 1.3, 0), (r, .22), (r * .88, h - .72)] if r > .22 and not m.lod else [(r, 0), (r * .9, h - .5)], k, 'stucco', sharp=2, col=col); nua or m.lathe([(r * .9, h - .72), (r * 1.15, h - .35), (r * 1.6, h - .1), (r * 1.6, h)] if r > .22 and not m.lod else [(r * .9, h - .5), (r * 1.5, h)], k, 'stucco', sharp=2, col=cap)
def pinacle(m, x, y, z, h, r, col, n=5):
    p = [(r, 0), (r * .5, h * .2), (r * .9, h * .45), (r * .45, h * .6), (r * .95, h * .74), (0, h)]; p = p if n > 4 else [p[i] for i in (1, 2, 3, 4, 5)]
    with m.at(x, y, z): m.lathe(p if not m.lod else [(r, 0), (r * .8, h * .7), (0, h)], m.q(n, 3), 'stucco', sharp=2, col=col)
def cim(x):
    """Perfil del muro rosa: hombros con voluta y curva concava."""
    x = abs(x)
    if x <= 5.3: return 29.6
    if x <= 9.9: return 29.3 - 3.1 * ((x - 5.3) / 4.6) ** .85
    return 22.0 + 3.0 * max(0, 1 - (x - 9.9) / 2.5) ** 1.9
def disc(m, x, y, z, r, lay, col, n=16): fina(relleno)(m, np.array([(x + r * math.cos(a), y + r * math.sin(a)) for a in np.linspace(TAU, 0, n, endpoint=False)]), z, lay, col)
def anella(m, x, y, z, P, col, n=20):
    with m.at(x, y, z, rx=HP): [m.lathe([a, b], n, 'stucco', col=col * (1 if a[1] >= b[1] - .01 else .86)) for a, b in zip(P[:-1], P[1:])]
def interior(m):
    """Fachada interior de la iglesia: silleria rosa y centro labrado. Mira a -x; x local = +z."""
    L = m.lod; cr = tono(ROSA, .07, 29, .12, 3, .1); cc = piedra(CREMA, .07, .9); ce = lambda P: piedra(CREMA, .07, .9)(P) * np.where(P[:, 1] < 16.2, .92, 1)[:, None] * np.where(P[:, 1] < 10, .9, 1)[:, None]; cor = piedra(PEDRA * .68, .14, .7)
    X = np.array(sorted({*np.linspace(-12.4, -9.9, m.q(6, 3)), *np.linspace(9.9, 12.4, m.q(6, 3)), *np.linspace(-9.9, 9.9, m.q(9, 5)), -5.3, 5.3, -4.2, 4.2} if not L else {-12.4, -11.2, -9.9, -5.3, 5.3, 9.9, 11.2, 12.4})); Q = []
    for a, b in zip(X[:-1], X[1:]):
        ta, tb = cim(a + 1e-6), cim(b - 1e-6); lo = min(ta, tb); Y = lineas(0, lo - .3, 4.4 if not L else 12, ())
        for c, d in zip(Y[:-1], Y[1:]):
            if not L and a >= -4.21 and b <= 4.21 and c > 9 and d < 29: continue
            Q.append(quadre(a, b, c, d, 0))
        Q.append(((a, lo - .3, 0), (b, lo - .3, 0), (b, tb, 0), (a, ta, 0)))
    sil(m, Q, cr, 1.75)
    XC = [x for x in X if abs(x) >= 5.29]; cp = piedra(PEDRA * .82, .1, .8)
    for S in ([x for x in XC if x < 0], [x for x in XC if x > 0]):
        T = [(x, cim(x + (1e-6 if x < 0 else -1e-6) * (1 if abs(x) > 9.95 or abs(x) < 9.85 else 1))) for x in S]; quads(m, malla([[(x, y - .42, .02) for x, y in T], [(x, y - .3, .24) for x, y in T], [(x, y + .06, .24) for x, y in T], [(x, y + .1, -.95) for x, y in T]]), 'stucco', cp)
    with m.at(0, 0, -.9, ry=math.pi): quads(m, [((-b, 20, 0), (-a, 20, 0), (-a, cim(a + 1e-6), 0), (-b, cim(b - 1e-6), 0)) for a, b in zip(X[:-1], X[1:])], 'stucco', tono(ROSA, .08, 29, .2, 2, 0))  # trasdos, a la vista desde levante
    for s in (-1, 1): bola(m, s * 9.35, 26.7, -.4, .46, PEDRA * .85); disc(m, s * 10.0, 25.45, .26, .5, 'stucco', PEDRA * .92, 8) if not L else 0
    # cuerpo bajo: tres puertas, columnas pareadas y cornisa quebrada
    for x, w, h, q in ((0, 1.5, 4.5, 1.5), (-6.9, 1.05, 4.1, 1.05), (6.9, 1.05, 4.1, 1.05)):
        z = .3 if not L else .12; b = x - w - .55, x + w + .55
        quads(m, [quadre(b[0], x - w, 0, 8.5, z), quadre(x + w, b[1], 0, 8.5, z), quadre(x - w, x + w, h, 8.5, z)] if not L else [quadre(b[0], b[1], 0, 8.5, z)], 'stucco', ce)
        with m.at(0, 0, z): fin(m, x, 0, 2 * w, h, vid=PORTA, prof=z - .02, lay='paintmetal', col=PEDRA * .6)
        ar, _ = arco(x, q, h + .55, h + .56, m.q(10, 6)); a2, _ = arco(x, q + .3, h + .5, h + .56, m.q(10, 6)); fina(relleno)(m, a2, z + .05, 'stucco', PEDRA * .8); fina(relleno)(m, ar, z + .1, 'stucco', MARB)
        if not L:
            fina(quads)(m, tira(ar, a2, z + .1, z + .18), 'stucco', PEDRA * .9); caixa(m, (x, h + .25, z + .08), (2 * w + .7, .3, .26), 'stucco', ch=0, faces='xXyYZ', col=PEDRA * .85); fina(quads)(m, [quadre(x - .03, x + .03, 0, h, .05)], 'paintmetal', PORTA * .4)
            fina(quads)(m, [quadre(x - w + .08, x + w - .08, y, y + .08, .035) for y in np.arange(.5, h, .8)], 'paintmetal', PORTA * .62)
            for e in (-.35, .3): figura(m, x + e * w, h + .62, z + .08, q * .8, MARB * .95, .5, False, 1.)
    P = [(-10, .3), (-9.65, .3), (-9.65, 1.0), (-7.85, 1.0), (-7.85, .45), (-6.0, .45), (-6.0, 1.05), (-1.85, 1.05), (-1.85, .6)]; P = P + [(-x, z) for x, z in P[::-1]]
    PC = [-9.2, -8.3, -5.6, -4.85, -3.25, -2.35]
    for x0, x1 in ((-9.65, -7.85), (-6.0, -4.45), (-3.65, -1.95)):
        for s in (1, -1): m.box((s * (x0 + x1) / 2, 1.1, .5), (x1 - x0, 2.2, 1.0), 'stucco', ch=0, faces='xXYZ', col=PEDRA * .84); volta(m, s * (x0 + x1) / 2, 2.05, 0, x1 - x0 + .14, .24, 1.1, 'stucco', PEDRA * .85) if not L else 0
    for x in PC:
        for s in (1, -1): columna(m, s * x, .62, 2.3, 8.5, .28, COLM, PEDRA, L)
    if not L:
        for s in (1, -1):  # paneles labrados entre columnas
            quads(m, [quadre(*sorted((s * 3.7, s * 4.4)), 2.4, 8.4, .3)], 'stucco', PEDRA * .78); [disc(m, s * 4.05, y, .33, .27, 'stucco', PEDRA * .87, 8) for y in (3.7, 7.1)]; fina(quads)(m, [quadre(*sorted((s * 3.85, s * 4.25)), 4.4, 6.4, .33)], 'stucco', PEDRA * .87)
    corre(m, P, [(0, 8.5), (.08, 9.05), (.46, 9.5), (.5, 9.74), (-1.1, 9.9)] if not L else [(0, 8.6), (.5, 9.7), (-1.1, 9.9)], 'stucco', cor)
    # antepecho labrado a los lados
    for s in (1, -1):
        quads(m, [quadre(*sorted((s * 5.2, s * 9.7)), 9.9, 11.9, .25)], 'stucco', PEDRA * .72)
        for i in range(m.q(6, 0)): pinacle(m, s * (5.55 + i * .76), 9.9, .5, 2.7 if i < 5 else 4.2, .2 if i < 5 else .3, PEDRA * .95, 4 if i < 5 else 5)
    # Cristo y los apostoles
    m.box((0, 13.05, .3), (10.3, 6.3, .6), 'stucco', ch=0, faces='xXYZ', col=PEDRA * .82); q = [-4.8, -4.05, -3.2, -2.42, -1.63, -.83, 0]; q = q + [-x for x in q[-2::-1]]
    for i, x in enumerate(q if not L else ()):
        cen, out = i == 6, .3 * (abs(abs(x) - 4.05) < .1); z, h = .82 + out, 2.75 if cen else 2.42
        columna(m, x, z, 9.9, 12.4, .15 if not out else .2, ROSA, nua=True); volta(m, x, 12.12, z - .28, .66, .2, z + .28, 'stucco', PEDRA * .9)
        figura(m, x, 12.3, z - .06, h, CREMA * .97, 1., True, 1.05); d = 15.2 + .25 * cen + .1 * (out > 0)
        with m.at(x, d, z - .05): m.lathe([(.41, 0), (.4, .4), (.26, .55), (.24, 1.), (0, 1.8)], 6, 'stucco', sharp=2, col=PEDRA * (.78 if not cen else .88))
    # ventanal redondo en su cuadro labrado
    yc, ri, hw = 19.7, 2.6, 3.55; z = .32; n = m.q(22, 12)
    if not L:
        t = np.linspace(0, TAU, 25); c, s = np.cos(t), np.sin(t); k = 3.35 / np.maximum(np.abs(c), np.abs(s)); quads(m, malla([[(a * ((ri + .5) + (b - ri - .5) * u), yc + d * ((ri + .5) + (b - ri - .5) * u), z) for a, d, b in zip(c, s, k)] for u in (0, 1)])[:, ::-1], 'stucco', cc); quads(m, [quadre(-3.35, 3.35, 23.05, 24.7, z), quadre(-3.35, 3.35, 16.2, 16.35, z)], 'stucco', cc)
        anella(m, 0, yc, 0, [(3.22, z), (3.18, z + .2), (2.85, z + .22), (2.74, z + .06), (ri, z + .04), (ri, -.05)], CREMA, n)
        [fina(quads)(m, [quadre(a - .03, a + .03, yc - h, yc + h, .06), quadre(-h, h, yc + a - .03, yc + a + .03, .07)], 'matte', HX('#4a5258')) for a in (-1.7, -1.02, -.34, .34, 1.02, 1.7) for h in [math.sqrt(2.55 ** 2 - a * a)]]
        for x, y, q in ((-2.95, 16.95, .5), (2.95, 16.95, .5), (-1.55, 23.9, .62), (1.55, 23.9, .62)): anella(m, x, y, 0, [(q, z), (q * .8, z + .14), (0, z + .04)], CREMA * .94, 9); disc(m, x, y, z + .16, .2, 'stucco', CREMA * .8, 6)
        figura(m, 0, 23.25, z, 1.3, CREMA, .5)
        quads(m, [quadre(-3.3 + i * .6, -2.95 + i * .6, 24.4, 24.62, z + .02) for i in range(12)], 'stucco', CREMA * .78)
    else: quads(m, [quadre(-3.4, 3.4, 16.2, 24.7, .3)], 'stucco', cc); disc(m, 0, yc, .36, 3.15, 'matte', CREMA * .8, 12)
    disc(m, 0, yc, -.03 if not L else .42, ri + .02, 'gloss', VIDREB * (1 if not L else .8), n)
    for s in (-1, 1):
        m.box((s * 4.0, 20.4, .25), (1.3, 8.6, .5), 'stucco', ch=0, faces='xXYZ', col=PEDRA * .93)
        if L: continue
        caixa(m, (s * 4.0, 20.35, .55), (1.5, .4, 1.0), 'stucco', ch=0, faces='xXyYZ', col=PEDRA * .72)
        for x, a, b in ((3.65, 16.3, 20.2), (4.35, 16.3, 20.2), (4.0, 20.5, 24.6)): columna(m, s * x, .72, a, b, .19 if a < 20 else .27, CREMA, CREMA * .92)
        figura(m, s * 4.0, 21.6, .85, 1.7, CREMA, .5)
    corre(m, [(-5.0, 0), (-5.0, .7), (-3.2, .7), (-3.2, .5), (3.2, .5), (3.2, .7), (5.0, .7), (5.0, 0)], [(0, 24.6), (.05, 24.9), (.35, 25.2), (.4, 25.4), (-.8, 25.5)], 'stucco', cor)
    # reloj, segunda cornisa y fronton curvo
    m.box((0, 27.4, .2), (6.6, 4.1, .4), 'stucco', ch=0, faces='xXZ', col=CREMA * .97)
    if not L: anella(m, 0, 27.5, 0, [(1.42, .4), (1.36, .6), (1.08, .46)], CREMA * .92, 16)
    disc(m, 0, 27.5, .47, 1.1, 'matte', A(.95, .94, .9), 14)
    for a, l, w in ((-62, .55, .09), (178, .85, .07)):
        with m.at(0, 27.5, .5, rz=math.radians(a)): fina(quads)(m, [quadre(-w / 2, w / 2, -.12, l, 0)], 'matte', FOSC)
    if not L:
        fina(quads)(m, [quadre(p - .045, p + .045, q - .045, q + .045, .49) for a in np.arange(12) * TAU / 12 for p, q in [(.92 * math.sin(a), 27.5 + .92 * math.cos(a))]], 'matte', FOSC)
        for s in (-1, 1): [columna(m, s * x, .62, 25.5, 29.3, .17, CREMA, CREMA * .92) for x in (2.25, 2.95)]
    for s in (-1, 1): pinacle(m, s * 4.55, 25.4, .25, 2.9, .42, CREMA * .9)
    corre(m, [(-5.5, 0), (-5.5, .45), (-3.4, .45), (-3.4, .8), (3.4, .8), (3.4, .45), (5.5, .45), (5.5, 0)], [(0, 29.2), (.05, 29.45), (.36, 29.75), (.4, 29.95), (-1.5, 30.05)], 'stucco', cor)
    R, y0 = 4.85, 29.5; T = np.linspace(math.pi - .47, .47, m.q(12, 7)); a = np.array([(-R * .94, 30.0)] + [(R * math.cos(t), y0 + R * math.sin(t)) for t in T] + [(R * .94, 30.0)]); relleno(m, a, 0, 'obra0', cr)
    with m.at(0, 0, -.9, ry=math.pi): relleno(m, a, 0, 'stucco', ROSA)
    U = [np.array([(R * k * math.cos(t), y0 + R * k * math.sin(t)) for t in T]) for k in (.9, .93, 1.05, 1.07)]; quads(m, [q for i, (z0, z1) in enumerate(((0, .45), (.45, .6), (.6, .5))) for q in tira(U[i], U[i + 1], z0, z1)] + tira(U[3], U[3], .5, -.95), 'stucco', cp)
    for s in (-1, 1): e = R * math.cos(.47), y0 + R * math.sin(.47); disc(m, s * e[0], e[1] - .1, .66, .62, 'stucco', PEDRA * .95, 10); [pinacle(m, s * x, 30.05, .55, h, q, CREMA * .95) for x, h, q in ((1.35, 1.9, .48), (3.1, 2.6, .24))]
    m.box((0, 32.1, .4), (.42, 3.2, .3), 'stucco', ch=0, faces='xXYZ', col=CREMA); m.box((0, 32.5, .4), (1.9, .42, .28), 'stucco', ch=0, faces='xXyYZ', col=CREMA); m.box((0, 30.45, .5), (1.3, .8, .5), 'stucco', ch=0, faces='xXYZ', col=CREMA * .95)
    m.box((0, 34.7, -.2), (1.1, .9, .9), 'stucco', ch=0, faces='xXzZY', col=PEDRA * .8); bola(m, 0, 35.1, -.2, .42, PEDRA * .85)
def pedra_terra(m):
    """Suelo del patio (siempre a la sombra: tonos calidos, o el cielo lo tine de azul): marmol claro con una red de cintas curvas alrededor de un medallon."""
    cx = 37.; mar = piedra(HX('#f0dcba'), .06, 1.6); llosa(m, 21, 53, -10, 10, .05, 'stucco', mar, 3.5)
    if m.lod: return
    c = HX('#86674a'); N = 16
    for k in range(N):
        for s in (-1, 1):
            t0 = k * TAU / N; R = np.linspace(4.3, 17, 6); th = t0 + s * (R - 4.3) / 17 * 1.75; P = np.stack([cx + R * np.sin(th), R * np.cos(th)], 1); i = 1
            while i < len(P) and 21.2 < P[i][0] < 52.8 and abs(P[i][1]) < 9.9: i += 1
            if i < len(P): a, b = P[i - 1], P[i]; q = min([(21.2 - a[0]) / (b[0] - a[0]) if b[0] < 21.2 else 1, (52.8 - a[0]) / (b[0] - a[0]) if b[0] > 52.8 else 1, (math.copysign(9.9, b[1]) - a[1]) / (b[1] - a[1]) if abs(b[1]) > 9.9 else 1]); P = np.array([*P[:i], a + (b - a) * q])
            if len(P) < 2: continue
            d = nrm(np.gradient(P, axis=0)); o = np.stack([-d[:, 1], d[:, 0]], 1) * .13; quads(m, [((p[0] + u[0], .075, p[1] + u[1]), (q[0] + v[0], .075, q[1] + v[1]), (q[0] - v[0], .075, q[1] - v[1]), (p[0] - u[0], .075, p[1] - u[1]))[::1] for p, q, u, v in zip(P[:-1], P[1:], o[:-1], o[1:])], 'stucco', c)
    with m.at(cx, .08, 0):
        for a, b, k in ((4.4, 3.95, HX('#efdab6')), (3.95, 3.75, c), (3.75, 1.5, HX('#7a6449')), (1.5, 1.3, HX('#efdab6')), (1.3, 0, HX('#66543f'))): m.lathe([(a, 0), (b, 0)], 20, 'stucco', sharp=9, col=k)
        for i in range(20):
            r, t, w, q = 1.9 + (i % 3) * .72 + m.rng.uniform(-.1, .1), i * TAU / 20, m.rng.uniform(.22, .4), m.rng.uniform(0, 3)
            with m.at(r * math.sin(t), .015, r * math.cos(t), ry=q): m.raw('U', [(-w, 0, 0), (0, 0, w * .4), (w, 0, .05), (0, 0, -w * .4)], [(0, 1, 0)] * 4, [(0, 0)] * 4, [[0, 1, 2], [0, 2, 3]], 'stucco', col=HX('#efdab6'))
def galeria(m, z0, z1, s):
    """Interior de una galeria lateral: fondo, techo y suelo en penumbra. De lejos, una tapa oscura detras de su arco del zaguan."""
    if m.lod:
        with oest(m, 21.3): fina(quads)(m, [quadre(z0, z1, 0, 6.4, 0)], 'matte', PEDRO * .07)
        return
    with (sud(m, z0 + 1.1) if s < 0 else nord(m, z1 - 1.1)): q = [21 + 32 / 6 * (i + .5) for i in range(6)]; arcs(m, q if s < 0 else [-x for x in q[::-1]], 1.85, 0, 3.35, *((21, 53) if s < 0 else (-53, -21)), 6.4, 0, lambda P: np.tile(PEDRO * .4, (len(P), 1)), n=10, llis=True)   # dorso de los pilares
    X = lineas(21, 53, 5.4, ()); f = lambda k: (lambda P: PEDRO * (k * (.75 + .25 * np.sin(P[:, 0] * 1.178) ** 2))[:, None]); zi, zo = (z1, z0) if s > 0 else (z0, z1); W = [[(x, y, zo) for x in (X if s > 0 else X[::-1])] for y in (0, 3, 6.4)]; quads(m, malla(W), 'stucco', f(.42)); llosa(m, 21, 53, z0, z1, 6.4, 'stucco', PEDRO * .3, 6, True); llosa(m, 21, 53, z0, z1, .05, 'tilefloor', A(.66, .58, .46), 6)
    quads(m, [((52.98, 0, z0), (52.98, 0, z1), (52.98, 6.4, z1), (52.98, 6.4, z0))], 'stucco', PEDRO * .4)
    with est(m, 21): arcs(m, [-GX if s < 0 else GX], GW, 0, 3.35, -z1, -z0, 6.4, 0, lambda P: np.tile(PEDRO * .4, (len(P), 1)), n=10, llis=True)   # se sale al zaguan
    ombra(m, ((20.6, 6.72, z0 - .4), (53.4, 6.72, z0 - .4), (53.4, 6.72, z1 + .4), (20.6, 6.72, z1 + .4)), *([quadre2(21.4, 53.4, -1, 7, z1 + .35)] if s < 0 else []))
def campanar(m):
    """Campanario ochavado con corona conica de tubo de acero."""
    L = m.lod; cx, cz, a = 32., -21., 5.; col = tono(HX('#dccbb0'), .08, 31.8, .24, 1.6, .1, 20); O = [(cx + a / math.cos(math.pi / 8) * math.sin(t), cz + a / math.cos(math.pi / 8) * math.cos(t)) for t in (np.arange(8) * 2 - 1) * math.pi / 8]; h = a * math.tan(math.pi / 8)
    for i in range(8):
        with m.at(cx, 0, cz, ry=i * math.pi / 4):
            with m.at(0, 0, a):
                sil(m, [quadre(-h, h, 19, 24.6, 0)], col); arcs(m, [0], .92, 24.6, 28.7, -h, h, 32.0, .7, col, PEDRA * .7, .2 * (i not in (3, 4, 5)), PEDRA * .92, n=7); caixa(m, (0, 24.5, .05), (2 * h, .24, .18), 'stucco', ch=0, faces='yYZ', col=PEDRA * .85)
                if not L:
                  with m.at(0, 0, -.7, ry=math.pi): arcs(m, [0], .92, 24.6, 28.7, -h + .29, h - .29, 32, 0, PEDRA * .4, n=4)
                if not L: quads(m, [quadre(s * h - (.3 if s > 0 else 0), s * h + (.3 if s < 0 else 0), 24.7, 31.6, .06) for s in (-1, 1)], 'stucco', PEDRA * .95)
    with m.at(cx, 0, cz): m.lathe([(5.2, 24.6), (0, 24.7)], 8, 'stucco', a0=math.pi / 8, a1=TAU + math.pi / 8, col=PEDRA * .4); m.lathe([(0, 31.7), (5.2, 31.7)], 8, 'stucco', a0=math.pi / 8, a1=TAU + math.pi / 8, col=PEDRA * .35)
    corre(m, O, [(0, 31.8), (.12, 31.9), (.2, 32.1), (.55, 32.4), (.55, 32.65), (-.4, 32.7)] if not L else [(0, 31.8), (.55, 32.4), (.55, 32.65), (-.4, 32.7)], 'stucco', piedra(PEDRA * .82, .1, .8), True); 
    with m.at(cx, 0, cz): m.lathe([(5.1, 32.68), (0, 32.75)], 8, 'concrete', a0=math.pi / 8, a1=TAU + math.pi / 8, col=(.8, .78, .74))
    for i in range(1 if L else 3):
        with m.at(cx + (0, 2.6, -2.2)[i], 25.4 + .3 * (i > 0), cz + (0, 1.4, 1.8)[i], sc=(1.25, .85, .85)[i]): m.lathe([(.95, 0), (.8, .25), (.55, 1.0), (.45, 1.5), (0, 1.75)], m.q(9, 5), 'steel', col=HX('#5d5a48'))
    k = dict(layer='paintmetal', caps=False, col=ACER); V = lambda r, y, t: (cx + r * math.sin(t), y, cz + r * math.cos(t)); G = [(4.7, 32.7), (4.15, 36.4), (2.35, 40.6), (1.15, 43.6), (.12, 47.0)]; G = G if not L else [G[0], G[2], G[4]]; w = .075 if not L else .26   # de lejos, tubo mas grueso: la aguja blanca se reconoce desde todo el circuito
    for i in range(8):
        t = i * math.pi / 4 + math.pi / 8; t2 = t + math.pi / 4; m.tube([V(r, y, t) for r, y in G], np.array([1, 1, .9, .8, .6][:len(G)]) * w, 3, **k)
        for r, y in G[1:4] if not L else [(4.15, 36.4), (2.35, 40.6)]: m.rod(V(r, y, t), V(r, y, t2), w * .75, 3, **k)
        if L: continue
        m.rod(V(5.1, 32.7, t), V(5.1, 33.75, t), .035, 3, **k); m.rod(V(5.1, 33.75, t), V(5.1, 33.75, t2), .035, 3, **k)
        m.rod(V(4.7, 32.7, t), V(4.15, 36.4, t2), .04, 3, **k); m.rod(V(4.15, 36.4, t2), V(2.35, 40.6, t), .035, 3, **k); m.rod(V(2.9, 32.7, t), V(1.0, 39.2, t), .045, 3, **k)
    m.rod((cx, 32.7, cz), (cx, 48.6, cz), .09, 4, r2=.03, **k)
    if not L: m.rod((cx - .4, 47.9, cz), (cx + .4, 47.9, cz), .03, 3, **k)
def atri(m):
    L = m.lod; bay = [21 + 32 / 6 * (i + .5) for i in range(6)]
    with nord(m, 10): costat(m, [-x for x in bay[::-1]], 1.85, 3.35, -53, -21)     # lado del valle, mira al norte
    with sud(m, -10): costat(m, bay, 1.85, 3.35, 21, 53)
    with est(m, 21): costat(m, [-7.1, 0, 7.1], PW, PS, -10, 10)
    galeria(m, -15, -10, 1); galeria(m, 10, 15, -1); pedra_terra(m)
    if not L: ombra(m, quadre2(20.6, 53.4, 7, 22.4, 10.75), ((20.25, 7, 10.4), (20.25, 7, -10.4), (20.25, 22.4, -10.4), (20.25, 22.4, 10.4)))   # detras de las ventanas del patio que miran a la sombra
    with oest(m, 53): interior(m)
    # cubiertas planas rojizas alrededor del patio y cuerpo norte bajo el campanario
    rj = piedra(A(1, .86, .82), .1, 2.); e = 23.0
    for a, b, c, d in ((21.6, 53, 8.9, 15), (21.6, 53, -15, -8.9), (13, 22.1, -15, 15)): llosa(m, a, b, c, d, e if a > 20 else 23.05, 'terracotta', rj, 8 if not L else 40)
    with sud(m, 15): sil(m, [quadre(13, 53, 22, 23, 0)], PEDRA * .9)
    cn = tono(HX('#dfd0b6'), .08, 19.6, .2, 2, .1)
    with est(m, 53.0): pany(m, 15, 27, B, 19.6, cn, W=6, H=4)
    with nord(m, -27): pany(m, -53, -15.4, B, 19.6, cn, W=7, H=5)
    with sud(m, -15): pany(m, 21, 53, 19.6, 23, cn, W=7, H=4)
    with oest(m, 15): pany(m, -27, -15, B, 19.6, cn, W=8, H=6)
    aigua(m, (15, 19.7, -14.9), (53.4, 19.7, -14.9), (47, 22.2, -21), (15, 22.2, -21), 9, 2, TEULA); aigua(m, (53.4, 19.7, -27.5), (15, 19.7, -27.5), (15, 22.2, -21), (47, 22.2, -21), 9, 2, PERNA); aigua(m, (53.4, 19.7, -14.9), (53.4, 19.7, -27.5), (47, 22.2, -21), (47, 22.2, -21), 3, 2, TEULA)
    campanar(m); desgast(m); acaba(m)

# ---------------------------------------------------------------- basilica
ZINC = (HX('#7d898b'), HX('#a3adae'))
def finestra_romanica(m, w, y0, ys, col, gran):
    """Vano del abside: arco con dos luces y roseta."""
    L = m.lod
    if L: h, _ = arco(0, w, y0, ys, 4); fina(relleno)(m, h, .1, 'matte', VIDREB * .4); return
    h, _ = arco(0, w, y0, ys, 6 if gran else 4); H2, _ = arco(0, w + .28, y0 - .05, ys, 6 if gran else 4); m.grid([[(*p, .08) for p in h], [(*p, -.3) for p in h]], 'stucco', col=col * .7); fina(quads)(m, tira(h, H2, .08, .08), 'stucco', col * 1.02); relleno(m, h, -.3, 'gloss', VIDREB * .8)
    if gran:
        z = -.12; quads(m, [quadre(-.09, .09, y0, ys - .1, z), quadre(-w, w, ys - .22, ys, z)], 'stucco', col * .95)
        with m.at(0, ys + w * .4, z, rx=HP): m.lathe([(w * .62, .03), (w * .47, .03)], 10, 'stucco', sharp=9, col=col)
        for a in np.arange(4) * math.pi / 4:
            with m.at(0, ys + w * .4, z, rz=a): quads(m, [quadre(-w * .5, w * .5, -.035, .035, .02)], 'stucco', col * .95)
def tambor(m, cx, cz, R, y0, y1, T, col, vent):
    """Muro curvo facetado mirando a +x. T = angulos de las aristas; vent = [(y0, ys, w, gran)] en las caras pares."""
    for i, (a0, a1) in enumerate(zip(T[:-1], T[1:])):
        with m.at(cx, 0, cz, ry=(a0 + a1) / 2 + HP):
            with m.at(0, 0, R * math.cos((a1 - a0) / 2)):
                w2 = R * math.sin((a1 - a0) / 2); V = vent if i % 2 == 0 else []; e = y0; X = (-w2, w2)
                if m.lod: sil(m, malla([[(x, y, 0) for x in X] for y in np.linspace(y0, y1, 4)]), col, 1.6)
                else:
                    for a, b, w, g in V: sil(m, malla([[(x, y, 0) for x in X] for y in np.linspace(e, a, max(2, round((a - e) / 3) + 1))]), col, 1.6); e = b + w + .5; arcs(m, [0], w, a, b, *X, e, 0, col, n=6 if g else 4)
                    sil(m, malla([[(x, y, 0) for x in X] for y in np.linspace(e, y1, max(2, round((y1 - e) / 4) + 1))]), col, 1.6)
                for a, b, w, g in V: finestra_romanica(m, w, a, b, ABSIS, g)
def arquets(m, cx, cz, R, y, n, col, s=.42, a0=-HP, a1=HP):
    """Friso de arquillos ciegos: ladrillo corrido y mensulas."""
    if m.lod: return
    for t in np.linspace(a0, a1, n) + HP:
        with m.at(cx, 0, cz, ry=t): volta(m, 0, y - .28, R - .05, s * .42, .55, R + .25, 'stucco', col)
def cornisa(m, cx, cz, R, prof, n, lay, col):
    """Cornisa en media vuelta mirando a +x, con normales suaves."""
    with m.at(cx, 0, cz): m.lathe([(R + a, y) for a, y in prof], n, lay, a0=0, a1=math.pi, sharp=.9, col=col)
def absis(m):
    L = m.lod; cx, cz, R = 118.6, .6, 7.3; col = tono(ABSIS, .08, 17, .22, 1.6, .16, B); g = math.radians
    T = np.cumsum([-90] + [25, 13.75] * 4 + [25]); T = [g(a) for a in T]; tambor(m, cx, cz, R, B, 16.6, T, col, [(-1.4, 1.2, .62, False), (6.0, 10.8, 1.22, True)])
    for y0, d in ((3.6, .34), (16.4, .62)): cornisa(m, cx, cz, R, [(-.1, y0 - .15), (d, y0 + .35), (d, y0 + .65), (-.1, y0 + .8)] if not L else [(-.1, y0 - .1), (d, y0 + .4), (-.1, y0 + .8)], m.q(16, 7), 'stucco', ABSIS * .76)
    arquets(m, cx, cz, R, 15.9, 21, ABSIS * .9); arquets(m, cx, cz, R, 3.1, 17, ABSIS * .85)
    for t in np.radians([-58.1, -19.4, 19.4, 58.1]):  # contrafuertes
        with m.at(cx, 0, cz, ry=t + HP): z = R * .988; m.box((0, 1.1, z + .06), (1.1, 21.4, .5), 'stucco', ch=0, faces='xXZ', col=ABSIS * .95); quads(m, [((-.55, 11.8, z + .31), (.55, 11.8, z + .31), (.4, 12.7, z), (-.4, 12.7, z))], 'stucco', ABSIS * .8)
    with m.at(cx, 0, cz): m.lathe([(R + .65, 17.15), (R * .55, 18.5), (0, 19.2)], m.q(18, 8), 'stucco', a0=0, a1=math.pi, sharp=2, col=HX('#6b5f58'))
    for s in (-1, 1):  # torrecillas laterales
        x, z, r = 118.2, cz + s * 10.2, 2.9; tambor(m, x, z, r, B, 10.4, np.linspace(-HP, HP, 6 if not L else 5), col, [(5.6, 7.6, .42, False)] if not L else []); cornisa(m, x, z, r, [(-.1, 10.15), (.36, 10.6), (.36, 10.86)], m.q(9, 4), 'stucco', ABSIS * .76); arquets(m, x, z, r, 9.9, 9, ABSIS * .9, .36)
        with m.at(x, 0, z): m.lathe([(r + .38, 10.85), (0, 12.2)], m.q(8, 5), 'stucco', a0=0, a1=math.pi, sharp=2, col=HX('#6b5f58'))
def basilica(m):
    L = m.lod; r = m.rng; col = tono(ESGL, .06, 22.3, .16, 2.6, .12, B); T = 22.5; g = [(57.3 + i * 7.95, 2.0, 1.55, 2.5) for i in range(8)]; p = [(56 + i * 6.55, 10.2, 1.05, 1.1) for i in range(10)]
    with sud(m, 16):
        H = [(x - w / 2, x + w / 2, y, y + h) for x, y, w, h in g + p]; pany(m, 53, 118, -3.0, T, col, H, W=5.4, to=.032, pla=.25); 
        for x, y, w, h in g + p: fin(m, x, y, w, h, vid=(FOSC * 1.5, VIDRE)[r.integers(2)], prof=.5, marc=.14, mcol=GRIS * .95, creu=h > 2)
        if not L:
            pedres(m, 53, 118, -2.6, T - .5, 210, col, [(a - .3, b + .3, c - .3, d + .3) for a, b, c, d in H], tons=((.9, 1.02, .95, .9), (.86, 1, .97, .92), (1.05, 1, 1, 1), (.93, 1, .98, .95))); plors(m, [(x, 18.9, r.uniform(2, 5), r.uniform(.3, .6), r.uniform(.08, .16)) for x in np.linspace(57, 114, 9)] + [(x + r.uniform(-.5, .5), y - .15, r.uniform(1, 2.5), r.uniform(.3, .6), r.uniform(.08, .16)) for x, y, _, _ in g + p], col, hu=H)
            for x in np.linspace(57, 114, 9): m.box((x, 19.1, .3), (.26, .22, .8), 'stucco', ch=0, faces='xXyYZ', col=GRISF * .8)
    cz = tono(ESGL * A(.80, .79, .78), .1, -3, .3, 1.5, .14, B)
    with sud(m, 16.35):
        pany(m, 53, 118.35, B, -3.0, cz, W=4, to=.05, pla=.2); caixa(m, (85.75, -2.85, -.05), (65.6, .42, .6), 'stucco', ch=0, faces='xXyYZ', col=GRIS * .82)
        if not L: pedres(m, 53, 118, B, -2, 60, cz)
    with est(m, 118.35): pany(m, -16.35, -13.6, B, -3.0, cz, W=3, pla=.2); caixa(m, (-15.1, -2.85, -.05), (3.0, .42, .6), 'stucco', ch=0, faces='xXyYZ', col=GRIS * .82)
    with est(m, 118):
        pany(m, -16, 15, B, T, col, W=4.6, pla=.25)
        for x in (12.4, -12.6): disc(m, x, 17.2, .05, .95, 'stucco', GRIS, 10); disc(m, x, 17.2, .09, .7, 'gloss', VIDRE, 10)
        if not L: pedres(m, -16, 15, 5, T, 70, col)
    with nord(m, -15): pany(m, -118, -53, B, T, col, W=14, H=11)
    # terraza, pretil y arbotantes
    llosa(m, 53, 118, -15, 16, T - .5, 'concrete', (1, .97, .88), 7 if not L else 30); corre(m, [(53, 16), (118, 16), (118, -15), (53, -15)], [(0, T - .3), (.14, T - .2), (.14, T + .1), (-.5, T + .1), (-.5, T - .5)] if not L else [(0, T - .3), (.14, T + .1), (-.5, T + .1), (-.5, T - .5)], 'stucco', piedra(PEDRA * .95, .08, 1.2), seg=9 if not L else 99)
    zc, hw = .6, 8.2; E = [(55, zc + hw), (105.5, zc + hw), (110.8, zc + 5.6), (113, zc), (110.8, zc - 5.6), (105.5, zc - hw), (55, zc - hw)]
    corre(m, E, [(0, T - .5), (0, 24.7), (.35, 24.8), (.35, 25.0)] if not L else [(0, T - .5), (.35, 25.0)], 'stucco', tono(GRIS * .78, .06, 24.9, .2, 1, 0), seg=8 if not L else 99)
    n = 12 if not L else 4; X = np.linspace(55, 105.5, n + 1)  # bandas de zinc de dos grises
    for i, (a, b) in enumerate(zip(X[:-1], X[1:])):
        for s in (1, -1): q = ((a, 25.0, zc + s * (hw + .35)), (b, 25.0, zc + s * (hw + .35)), (b, 26.5, zc), (a, 26.5, zc)); quads(m, [q if s > 0 else (q[1], q[0], q[3], q[2])], 'stucco', ZINC[i % 2])
    for i, (a, b) in enumerate(zip(E[1:-2], E[2:-1])):
        for j in range(m.q(3, 1)): k = m.q(3, 1); u, v = A(*a) + (A(*b) - A(*a)) * j / k, A(*a) + (A(*b) - A(*a)) * (j + 1) / k; quads(m, [((u[0], 25., u[1]), (v[0], 25., v[1]), (105.5, 26.5, zc), (105.5, 26.5, zc))], 'stucco', ZINC[(i * 3 + j) % 2])
    for i in range(7):  # aletas triangulares con el intrados curvo
        x = 59.6 + i * 7.6; c = np.linspace(0, 1, m.q(5, 2))
        for s in (1, -1):
            if s < 0: c = c[[0, -1]]  # las del monte no se ven nunca de cerca
            zz = lambda u: zc + s * (15.1 - 6.8 * u); up, lo = [(zz(u), T + .1 + 2.3 * u) for u in c], [(zz(u), T - .5 + 2.2 * math.sin(u * HP) ** 1.0 * (u > 0)) for u in c]; w = .28; G = ESGL * 1.0
            for e in (-1, 1): q = [((x + e * w, a[1], a[0]), (x + e * w, b[1], b[0]), (x + e * w, d[1], d[0]), (x + e * w, k[1], k[0])) for a, b, k, d in zip(lo[:-1], lo[1:], up[:-1], up[1:])]; quads(m, q if e * s > 0 else [z[::-1] for z in q], 'stucco', G * .97)
            m.grid([[(x - s * w, b, a), (x + s * w, b, a)] for a, b in (up[0], up[-1])], 'stucco', col=G)
            if not L: m.grid([[(x + s * w, b, a), (x - s * w, b, a)] for a, b in lo], 'stucco', col=G * .9)
    o = dict(a0=math.pi / 8, a1=TAU + math.pi / 8)
    with m.at(95, 0, zc): m.lathe([(4.9, 25.2), (4.9, 27.1), (5.3, 27.15), (5.3, 27.4)], 8, 'stucco', sharp=.3, col=ESGL * .92, **o); m.lathe([(5.3, 27.4), (0, 28.6)], 8, 'stucco', col=ZINC[1], **o); m.rod((0, 28.5, 0), (0, 30.2, 0), .07, 4, 'paintmetal', col=ACER)
    if not L:
        for i in range(8):
            with m.at(95, 0, zc, ry=i * math.pi / 4): quads(m, [quadre(-1.4, 1.4, 25.8, 26.8, 4.56)], 'gloss', VIDREB * .5)
    for p_ in ((117.6, 15.6), (117.6, -14.6), (117.6, 7.6), (117.6, -6.4)): bola(m, p_[0], T + .1, p_[1], .42)
    absis(m); desgast(m); acaba(m)

# ---------------------------------------------------------------- Escolania
def escolania(m):
    L = m.lod; r = m.rng; Z0 = -12; col = tono(ESCO, .08, 15.4, .16, 2, .12, B); cb = tono(HX('#e0c8a4'), .09, 24.5, .16, 2, .12, B); ped = dict(tons=((.88, 1.05, .92, .86), (.84, 1, .95, .9), (1.06, 1, 1, .98), (.93, 1.06, .9, .84)))
    FY = [12.2, 8.6, 5.0, 1.4, -2.2]; xs = [122.6 + i * 4.3 for i in range(15)]
    def cara(x0, x1, y1, xs, F, c, w=.95, h=1.8):
        H = [(x - w / 2, x + w / 2, y, y + h) for y in F for x in xs]; pany(m, x0, x1, B, y1, c, H, W=4.4, to=.05, pla=.25)
        for a, b, y, d in H: fin(m, (a + b) / 2, y, w, h, vid=(FOSC * 1.4, VIDRE, CORT, VIDREB * .6)[r.choice(4, p=[.4, .3, .15, .15])], prof=.36, col=ESCO * .85, creu=r.random() < .3)
        if not L:
            for a, b, y, d in H: ampit(m, a - .1, b + .1, y, .1, GRIS)
            pedres(m, x0, x1, B, y1 - .2, int((x1 - x0) * (y1 - B) / 8), c, [(a - .2, b + .2, y - .2, d + .2) for a, b, y, d in H], **ped)
    with sud(m, Z0):
        cara(120, 187, 15.4, xs, FY, col)
        for y in (7.6, -3.2): caixa(m, (153.5, y, .04), (67, .2, .14), 'stucco', ch=0, faces='yYZ', col=PEDRA * .85)
        quads(m, [quadre(a, b, 15.4, 16.7, -.15) for a, b in zip(np.linspace(120, 187, m.q(8, 2))[:-1], np.linspace(120, 187, m.q(8, 2))[1:])], 'stucco', HX('#e6cb7e'))  # franja amarilla del atico
        for i in range(m.q(15, 0)): quads(m, [quadre(xs[i] - .75, xs[i] + .75, 15.6, 16.35, -.12)], 'matte', FOSC * 2.2); fina(quads)(m, anell(xs[i] - .7, xs[i] + .7, 15.65, 16.3, .08, -.1), 'matte', PEDRA)
    quads(m, [((120, 16.75, -10.9), (120, 16.6, Z0), (187, 16.6, Z0), (187, 16.75, -10.9))], 'planks', MARRO * .8); quads(m, [((119.9, 16.75, -10.9), (187, 16.75, -10.9), (187, 17.0, -10.9), (119.9, 17.0, -10.9))], 'paintmetal', ZINC[0] * .6)
    for i, (a, b) in enumerate(zip(np.linspace(119.9, 187, m.q(9, 3))[:-1], np.linspace(119.9, 187, m.q(9, 3))[1:])): quads(m, [((a, 17., -10.9), (b, 17., -10.9), (b, 18.6, -21), (a, 18.6, -21)), ((b, 17, -31), (a, 17, -31), (a, 18.6, -21), (b, 18.6, -21))], 'stucco', ZINC[0] * (.95 if i % 2 else 1.04))
    with oest(m, 120): pany(m, -30, Z0, B, 16.8, col, W=5, H=4); quads(m, [((-30.9, 17, 0), (Z0 + 1, 17, 0), (-21, 18.6, 0), (-21, 18.6, 0))], 'stucco', col)
    with nord(m, -30): pany(m, -187, -120, B, 17, col, W=14, H=14)
    # bloque del extremo
    BY = [20.6, 17.0, 13.4, 9.6, 5.8, 1.8, -2.2]
    with sud(m, -11): cara(187, 200, 24.3, [190.4, 196.6], BY, cb)
    with est(m, 200): cara(11, 40, 24.3, [14.2 + i * 3.9 for i in range(7)], BY[:3], cb) if L else None
    if not L:
        with est(m, 200):
            H = [(x - .5, x + .5, y, y + 1.8) for y in BY for i, x in enumerate([14.2 + i * 3.9 for i in range(7)]) if y > 10 or i in (0, 3) or (i == 5 and y < 8)]; pany(m, 11, 40, B, 24.3, cb, H, W=4.4, to=.06, pla=.25); [fin(m, (a + b) / 2, y, 1., 1.8, vid=(FOSC * 1.4, VIDRE, CORT, VIDREB * .7)[r.integers(4)], prof=.36, col=ESCO * .85) for a, b, y, d in H]; pedres(m, 11, 40, B, 24, 170, cb, [(a - .2, b + .2, y - .2, d + .2) for a, b, y, d in H], **ped)
    with oest(m, 187): pany(m, -40, -11, 14, 24.3, cb, W=5, H=3); pany(m, -40, -29.5, B, 14, cb, W=6, H=8); fin(m, -14.5, 20.6, 1, 1.8, col=ESCO) if not L else 0
    with nord(m, -40): pany(m, -200, -187, B, 24.3, cb, W=7, H=9)
    corre(m, [(187, -40), (187, -11), (200, -11), (200, -40)], [(0, 12.35), (.12, 12.4), (.12, 12.6), (0, 12.7)], 'stucco', PEDRA * .88, True) if not L else 0
    corre(m, [(187, -40), (187, -11), (200, -11), (200, -40)], [(0, 23.9), (.14, 24.1), (.6, 24.3), (.65, 24.55)] if not L else [(0, 23.9), (.65, 24.5)], 'stucco', PEDRA * .8, True)
    y, t = 24.55, 27.0; c0, c1 = (193.5, t, -17.8), (193.5, t, -33.2); a, b, c, d = (186.3, y, -10.3), (200.7, y, -10.3), (200.7, y, -40.7), (186.3, y, -40.7); aigua(m, a, b, c0, c0, 4, 2, TEULA); aigua(m, b, c, c1, c0, 7, 2, TEULA); aigua(m, c, d, c1, c1, 4, 2, TEULA); aigua(m, d, a, c0, c1, 7, 2, TEULA)
    # bancal del jardin: mamposteria, a cota -4.6
    J = -4.6; mam = tono((1, .90, .80), .14, J, .2, .8, .15, B)
    with sud(m, 14):
        X = lineas(118, 200, 2.6 if not L else 9, ()); quads(m, malla([[(x, y, 0) for x in X] for y in (np.linspace(B, J, 4) if not L else (B, J))]), 'masonry', mam); m.box((159, J + .1, -.2), (82, .3, .7), 'stucco', ch=0, faces='xXyYZ', col=PEDRA * .85)
    with est(m, 200): quads(m, malla([[(x, y, 0) for x in np.linspace(-14, 11, m.q(9, 3))] for y in (B, -7.1, J)]), 'masonry', mam)
    llosa(m, 118, 200, -12, 14, J, 'sand', piedra(A(.50, .52, .40), .3, .5), 6 if not L else 30)
    desgast(m); acaba(m)

MODELS = dict(mt_facana=(facana, 2), mt_torre=(torre, 2), mt_ala=(ala, 2), mt_atri=(atri, 2), mt_basilica=(basilica, 2), mt_escolania=(escolania, 2))
AO = {k: dict(ao_dist=2.6, rays=24, ao_min=.2, ground=False) for k in MODELS}
