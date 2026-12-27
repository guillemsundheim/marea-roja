"""Santuari de Nuria bajo la nieve: hotel en U, iglesia de granito con su torre y porche corrido, en modelos con un UNICO origen.
Origen: centro de la puerta de la iglesia a ras de suelo = punto (0, 109.8, 0) del mapa, sin giro: +X al este por la fachada, +Z al lago.
Plantas y alturas: lidar y ortofoto (x = u, z = -v del informe); huecos, por proporcion en fotos. El suelo baja a -2.6 en el ala de poniente y a -3.8 en la de levante.
  nu_cos      cuerpo principal (x -58.6..58.7, z -23.5..-9.6, alero 12.8, cumbrera 16.2) con sus dos pabellones y garitas de esquina
  nu_ala_o    ala de poniente (x -57..-45, hasta z 22, alero 10, cumbrera 13), con el mirador de escalera en el testero
  nu_ala_e    ala de levante (x 44.6..57.6, hasta z 50, alero 10.8, cumbrera 13.8), con el mirador redondo
  nu_esgl     frente de granito (x -10.4..10.4), torre de 22.5 m, portico y carillon de acero con su mastil
  nu_nau      nave (x -9.7..9.7, hasta z -50.4) y cuerpos bajos de detras
  nu_porxo    cubierta del porche corrido, galeria y remates; nu_tram: un tramo de 5 m con postes, baranda y galeria encendida (se repite)
  nu_fr nu_fa nu_fg   ventanas sueltas sobre el muro: rectangular, de arco y grande de abanico; origen en el suelo del cuarto, a ras de muro
La nieve gruesa es geometria (neu): placas de canto ondulado que cuelgan del alero. La pizarra lleva la normal tumbada (pissarra) para que
el material no la tape sola de nieve: asi asoma donde no hay placa."""
from props_lib import *
from props_sitges_esglesia import ruido, tono, piedra, quads, malla, lineas, arco, tira, relleno, corre, fina, acaba, caixa
TAU, HP = 2 * np.pi, math.pi / 2
HX = lambda c: A(*hexc(c))
OCRE, OCREF = HX('#ab967b'), HX('#9d886e')
GRANIT, GRANITC, JUNTA = HX('#d2d1cf'), HX('#e4e2df'), HX('#64625f')
PISS, FUSTA, FUSTAC = HX('#4d525b'), HX('#4a3226'), HX('#7a5a42')
METALL, ACER, ACERF, BRONZE = HX('#85868f'), HX('#7d8890'), HX('#3b4248'), HX('#4d5144')
BLANC, NEUC, VIDRE, FOSC = HX('#f4f2ec'), A(.97, 1, 1), HX('#34444b'), HX('#14171b')
PEDRA = HX('#aeb2b8')
SOCOL, ROVELL, CREMA = HX('#8d8f8c'), HX('#5a3a2c'), HX('#e3d3b4')
oest = lambda m, x: m.at(x, 0, 0, ry=-HP)       # x local = +z
est = lambda m, x: m.at(x, 0, 0, ry=HP)         # x local = -z
sud = lambda m, z: m.at(0, 0, z)                # x local = +x
nord = lambda m, z: m.at(0, 0, z, ry=math.pi)   # x local = -x
SEC = nrm(A(0, .45, .89))   # normal tumbada: bajo techo no cuaja la nieve del material
quadre = lambda a, b, c, d, z: ((a, c, z), (b, c, z), (b, d, z), (a, d, z))
def bru(u, e, s=0.): u = np.asarray(u, float); return ruido(np.stack([u, 0 * u, 0 * u], -1), e, s)   # ruido de una variable, -1..1
def suaus(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- muros
def tint(base, y1, y0=0.):
    """Tinte de fachada de onda larga (los panos tienen vertices cada 3 m): algo mas oscuro bajo el alero y humedo al pie."""
    def f(P):
        k = 1 + .045 * ruido(P, 17., 2) + .02 * ruido(P, 8., 4); t = ruido(P, 23., 7); k = k - .1 * np.exp(-np.maximum(0, y1 - P[:, 1]) / 1.3) - .1 * np.exp(-np.maximum(0, P[:, 1] - y0) / 1.2)
        return np.clip(np.asarray(base) * np.stack([1 + 0 * t, 1 - .02 * t, 1 - .05 * t], -1) * k[:, None], 0, 1)
    return f
def revoc(m, x0, x1, y0, y1, col, pw=3.2, ph=2.6, cim=None):
    """Revoco liso en z = 0. cim(x): borde de arriba, para los hastiales."""
    X = lineas(x0, x1, pw if not m.lod else 14, ()); Y = lineas(y0, y1, ph if not m.lod else 7, ())
    G = np.array([[(x, y if cim is None else y0 + (y - y0) / (y1 - y0) * (cim(x) - y0), 0) for x in X] for y in Y]); Q = malla(G); quads(m, Q, 'stucco', col, uvs=Q[..., :2] / .8 + .3 * np.sin(Q[..., 1::-1] / 9.1), ao=False)   # sin oclusion: en vertices tan separados sale a manchas; el alero ya va en el tinte
def tambor(m, r, ys, k, lay, col, tile):
    """Pared redonda (media vuelta, mira a +z) con el dibujo a su tamano."""
    a = np.linspace(-HP, HP, k + 1); P = np.array([[(r * math.sin(t), y, max(0., r * math.cos(t))) for t in a] for y in ys]); N = np.array([[(math.sin(t), 0, math.cos(t)) for t in a] for _ in ys]); uv = np.array([[(t * r / tile, y / tile) for t in a] for y in ys]); m.grid(P, lay, N=N, uv=uv, col=np.broadcast_to(col, P.shape), ao=False)
def gorra(m, pts, y, v=.35, gr=.22, g=.3):
    """Tejadillo plano de un mirador: losa oscura que sigue la planta pts (de izquierda a derecha, abierta al muro) y cojin de nieve."""
    c = np.mean(pts, 0); O = [A(x + v * np.sign(x - c[0]) * (1 if abs(x - c[0]) > .3 else 0), y, z + (v if z > pts[0][1] + .1 else 0)) for x, z in pts]; d = A(0, gr, 0); n = len(O)
    for i in range(n - 1): quads(m, [(O[i], O[i + 1], O[i + 1] + d, O[i] + d)], 'matte', FUSTA)
    quads(m, [(O[0], O[3], O[2], O[1])], 'matte', FUSTA * .7); C = (O[0] + O[-1]) / 2; R = [[p + d + A(0, h, 0) if k == 1 else p * k + C * (1 - k) + d + A(0, h, 0) + (p - C) * A(e, 0, e) for p in O] for k, h, e in ((1, -.04, 0), (1, .5 * g, 0), (.93, .92 * g, 0), (.5, 1.15 * g, 0), (0, 1.2 * g, 0))]
    P = np.array(R); g_ = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); m.grid(P, 'matte', N=nrm(nrm(g_ + 1e-9) + A(0, .4, 0)), col=np.broadcast_to(NEUC, P.shape))
def bossa(m, x0, x1, y0, y1, hu=(), cim=None, h=.31, w=.8, col=GRANIT, z=0.):
    """Silleria de granito almohadillado: un quad por sillar, con las normales abiertas en las esquinas para que cada uno coja la luz como un cojin, y la junta oscura detras."""
    r = m.rng
    if m.lod:
        X = lineas(x0, x1, 2.6, [v for k in hu for v in k[:2]] if cim is None else ()); Y = lineas(y0, y1, 3.2, [v for k in hu for v in k[2:4]] if cim is None else ())
        G = np.array([[(x, y if cim is None else y0 + (y - y0) / (y1 - y0) * (cim(x) - y0), z) for x in X] for y in Y]); quads(m, malla(G), 'concrete', piedra(col * .62, .16, 1.1)); return   # la media de sillares y juntas, para que la torre no aclare al cambiar de nivel
    X, Y = lineas(x0, x1, 2.2, ()), lineas(y0, y1, 2.4, ()); G = np.array([[(x, y if cim is None else y0 + (y - y0) / (y1 - y0) * (cim(x) - y0), z - .035) for x in X] for y in Y]); Q = malla(G); c = Q.mean(1)
    dins = lambda q: any(a - .01 < q[:, 0].min() and q[:, 0].max() < b + .01 and e - .01 < q[:, 1].min() and q[:, 1].max() < f + .01 for a, b, e, f in hu)
    if not hu: quads(m, Q, 'matte', JUNTA)
    else:
        Xs, Ys = lineas(x0, x1, 9, [v for k in hu for v in k[:2]]), lineas(y0, y1, 9, [v for k in hu for v in k[2:4]]); G = np.array([[(x, y if cim is None else min(y, max(cim(x), y0)), z - .035) for x in Xs] for y in Ys]); quads(m, [q for q in malla(G) if not dins(q)], 'matte', JUNTA)
    n = max(1, round((y1 - y0) / h)); h = (y1 - y0) / n; P, N, C, U = [], [], [], []
    for j in range(n):
        a, b = y0 + j * h, y0 + (j + 1) * h; t = [x0]
        for u, v in sorted((k[0], k[1]) for k in hu if k[2] < (a + b) / 2 < k[3]): t += [max(u, x0), min(v, x1)]
        t.append(x1)
        for u, v in zip(t[::2], t[1::2]):
            if v - u < .06: continue
            k = max(1, round((v - u) / w)); e = np.linspace(u, v, k + 1); e[1:-1] += (v - u) / k * (r.uniform(-.22, .22, k - 1) + (.25 if j % 2 else -.25))
            for p, q in zip(e[:-1], e[1:]):
                ya = yb = b
                if cim is not None: ya, yb = min(b, float(cim(p))), min(b, float(cim(q)))
                if max(ya, yb) < a + .04: continue
                g, s = .014, z + r.uniform(0, .03); P.append([(p + g, a + g, s), (q - g, a + g, s), (q - g, max(a + .02, yb - g), s), (p + g, max(a + .02, ya - g), s)])
                k1 = r.uniform(.2, .75, 4); N.append([(-k1[0], -k1[1], 1), (k1[2], -k1[1], 1), (k1[2], k1[3], 1), (-k1[0], k1[3], 1)])
                c = col * r.choice([.68, .82, .93, 1, 1.07, 1.16], p=[.09, .2, .26, .24, .14, .07]) * A(1, r.uniform(.98, 1.01), r.uniform(.94, 1.03)); e4 = r.uniform(.62, .92, 2); C.append([c * e4[0], c * e4[1], c * r.uniform(.98, 1.1), c * r.uniform(.98, 1.1)]); o = r.random(2); U.append([(o[0] + (x - p) / 2.5, o[1] + (y - a) / 2.5) for x, y, _ in P[-1]])
    P, N, C, U = np.array(P), np.array(N), np.array(C), np.array(U); W = (P.reshape(-1, 3) @ m.R.T + m.t); k = (1 + .1 * ruido(W, 2.6) + .06 * ruido(W, .8, 3))[:, None]; o = np.arange(len(P))[:, None] * 4
    m.raw('U', P.reshape(-1, 3), N.reshape(-1, 3), U.reshape(-1, 2), np.concatenate([o + [0, 1, 2], o + [0, 2, 3]], 1), 'concrete', col=np.clip(C.reshape(-1, 3) * k, 0, 1))
def cos_(m, x0, x1, y0, y1, z0, z1, lay, col, cares='xXyYzZ', **k): m.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), lay, ch=0, faces=cares, col=col, **k)
pega = fina(cos_)
@fina
def dents(m, x0, x1, y, n, w=.17, h=.26, v=.14, col=GRANITC, banda=.16):
    """Friso de canecillos: listel y n dientes que echan sombra."""
    if m.lod: cos_(m, x0, x1, y - h * .7, y + banda, 0, v, 'matte', col * .5, 'yYZ'); return
    cos_(m, x0, x1, y, y + banda, 0, v + .04, 'concrete', col, 'xXyYZ')
    for i in range(n): c = x0 + (x1 - x0) * (i + .5) / n; cos_(m, c - w / 2, c + w / 2, y - h, y, 0, v, 'concrete', col * m.rng.uniform(.82, 1), 'xXyZ')
def obertura(m, xc, w, y0, ys, an=(.2, .18), pas=.16, n=8, vid=HX('#4c5a5e'), fons=True, col=GRANITC):
    """Hueco de medio punto con arquivoltas escalonadas. Devuelve nada; su rectangulo lo da rect()."""
    if m.lod:
        h, _ = arco(xc, w + an[0] * .7, y0, ys, 4); fina(relleno)(m, h, .02, 'concrete', col * .62); h, _ = arco(xc, w, y0, ys, 4); fina(relleno)(m, h, .05, 'matte', vid * .55); return
    Ro = w + sum(an); X0, X1, Y1 = xc - Ro, xc + Ro, ys + Ro; H, t = arco(xc, Ro, y0, ys, n, [math.pi / 4, 3 * math.pi / 4])
    R = np.array([(X0, y0)] + [(xc + math.cos(g) * k, ys + math.sin(g) * k) for g in t for k in [Ro / max(abs(math.cos(g)), abs(math.sin(g)))]] + [(X1, y0)]); quads(m, tira(H, R, 0, 0), 'concrete', piedra(col * .85, .12, .6)); r, z = Ro, 0.
    for a in an:
        M, _ = arco(xc, r, y0, ys, n, [math.pi / 4, 3 * math.pi / 4]); r -= a; I, _ = arco(xc, r, y0, ys, n, [math.pi / 4, 3 * math.pi / 4]); Q = tira(I, M, z + .02, z + .02); C = np.repeat([col * m.rng.uniform(.78, 1.08) for _ in Q], 4, 0); quads(m, Q, 'concrete', lambda P: np.clip(C, 0, 1))
        z -= pas; quads(m, [((*I[i + 1], z + pas + .02), (*I[i], z + pas + .02), (*I[i], z), (*I[i + 1], z)) for i in range(len(I) - 1)], 'concrete', col * .7)
    if fons: relleno(m, I, z, 'gloss', vid)
rect = lambda xc, w, y0, ys, an=(.2, .18): (xc - w - sum(an), xc + w + sum(an), y0, ys + w + sum(an))
@fina
def ull(m, x, y, r, col=GRANITC):
    """Oculo: aro de dovelas y cristal hundido."""
    n = m.q(12, 6); c = lambda k, z: [(x + k * math.cos(a), y + k * math.sin(a), z) for a in np.linspace(TAU, 0, n + 1)]
    if m.lod: relleno(m, np.array(c(r * .5, 0))[:-1, :2], .05, 'matte', FOSC); return
    a, b, d = c(r, .03), c(r * .68, .06), c(r * .42, -.1); quads(m, [(b[i], a[i], a[i + 1], b[i + 1])[::-1] for i in range(n)], 'concrete', piedra(col, .14, .3)); quads(m, [(d[i], b[i], b[i + 1], d[i + 1])[::-1] for i in range(n)], 'concrete', col * .5); relleno(m, np.array(d)[:-1, :2], -.1, 'gloss', VIDRE * .7)
@fina
def espitllera(m, x, w, y0, ys, col=GRANITC, vid=VIDRE):
    """Ventanita de arco pegada a la silleria: cerco y cristal oscuro."""
    n = m.q(6, 3)
    if not m.lod: h, _ = arco(x, w + .1, y0 - .05, ys, n); relleno(m, h, .045, 'concrete', col * .8)
    h, _ = arco(x, w, y0, ys, n); relleno(m, h, .05, 'gloss' if not m.lod else 'matte', vid * .6)

# ---------------------------------------------------------------- cubiertas y nieve
class Aigua:
    """Faldon: a, b = alero de izquierda a derecha visto desde fuera; c, d = arriba, derecha e izquierda."""
    def __init__(s, a, b, c, d):
        s.a, s.b, s.c, s.d = (A(*p) for p in (a, b, c, d)); s.U = nrm(s.b - s.a); n = np.cross(s.b - s.a, s.d - s.a if np.linalg.norm(np.cross(s.b - s.a, s.d - s.a)) > 1e-6 else s.c - s.a); s.N = nrm(n); s.V = np.cross(s.N, s.U)
        s.W, s.L = float(np.linalg.norm(s.b - s.a)), float(max((s.c - s.a) @ s.V, (s.d - s.a) @ s.V))
        s.ud, s.uc = float((s.d - s.a) @ s.U), float((s.c - s.a) @ s.U)
    def P(s, u, v, h=0.): return s.a + s.U * u + s.V * v + s.N * h
    def lim(s, v): t = v / s.L; return s.ud * t, s.W + (s.uc - s.W) * t   # extremos en u a la altura v
def pissarra(m, f, col=PISS, py=.40, pas=3.4):
    """Pizarra en hiladas. Normal tumbada: con N.y = py la capa de nieve del material no llega a cuajar."""
    h = nrm(A(f.N[0], 0, f.N[2])); n = nrm(h * math.sqrt(1 - py * py) + A(0, py, 0)); nu, nv = (max(1, round(f.W / pas)), max(1, round(f.L / 2.4))) if not m.lod else (max(1, round(f.W / 16)), 1); Q, C = [], []
    for j in range(nv):
        (a0, a1), (b0, b1) = f.lim(f.L * j / nv), f.lim(f.L * (j + 1) / nv)
        for i in range(nu): u = lambda e0, e1, k: e0 + (e1 - e0) * k / nu; Q.append([f.P(u(a0, a1, i), f.L * j / nv), f.P(u(a0, a1, i + 1), f.L * j / nv), f.P(u(b0, b1, i + 1), f.L * (j + 1) / nv), f.P(u(b0, b1, i), f.L * (j + 1) / nv)]); C.append(m.rng.uniform(.86, 1.1))
    Q = np.array(Q); L = np.linalg.norm(np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1]), axis=1) > 1e-6; Q, C = Q[L], np.array(C)[L]; uv = np.stack([(Q - f.a) @ f.U / 1.7, (Q - f.a) @ f.V / 1.7], -1); K = np.repeat(C, 4)[:, None]
    quads(m, Q, 'louver', lambda P: np.clip(col * K * (1 + .16 * ruido(P, 1.7, 8))[:, None], 0, 1), suau=n, uvs=uv)
def trencat(m, u, pas=(1.4, 4.2), amp=1.):
    """Ruido a escalones de ancho irregular, -amp..amp: por donde se ha partido la placa."""
    t = np.cumsum(m.rng.uniform(*pas, 90)) + u[0] - 2; v = m.rng.uniform(-amp, amp, 92); return v[np.searchsorted(t, u)]
def neu(m, f, u0, u1, v0=-.35, v1=None, g=.4, amp=.3, llavor=0., cim=False, du=.95, py=.62, viu=(.9, .9)):
    """Placa de nieve sobre un faldon, de u0 a u1 y de v0 (negativo: cuelga del alero) a v1. Canto ondulado y redondo, vuelta por debajo y extremos que mueren a cero. cim: pasa por la cumbrera."""
    du = du if not m.lod else 4.2; n = max(3, round((u1 - u0) / du)); u = np.linspace(u0, u1, n + 1); u[1:-1] += m.rng.uniform(-.25, .25, n - 1) * (u1 - u0) / n; v1 = f.L if v1 is None or cim else v1
    e = np.minimum(*((d / v if v else 0 * u + 9) for d, v in ((u - u0, viu[0]), (u1 - u, viu[1])))); cap = np.sqrt(np.clip(e, 0, 1)); q = (u1 - u0) / 2.6; tall = lambda: np.power(np.clip(np.minimum((u - u0) / min(q, m.rng.uniform(.3, 4.6)) + 9 * (viu[0] < .5), (u1 - u) / min(q, m.rng.uniform(.3, 4.6)) + 9 * (viu[1] < .5)), 0, 1), .8); cl, ch = tall(), tall(); s = llavor * 17.3 + f.a[0] * .13 + f.a[2] * .07
    lo = v0 + amp * (bru(u + s, 4.6) + .8 * bru(u + s, 1.3, 2) + .55 * trencat(m, u)) * cap; hi = v1 + (0 if cim else 1) * amp * 1.5 * (.8 * bru(u + s, 5.2, 4) + .4 * bru(u + s, 1.4, 5) + .9 * trencat(m, u)); mig = (lo + hi) / 2; lo, hi = mig + (lo - mig) * (.12 + .88 * cl), mig + (hi - mig) * (.12 + .88 * ch) if not cim else hi
    if v0 >= 0: lo = np.maximum(lo, .05)
    hi = np.maximum(hi, lo + .3); G = g * (1 + .45 * bru(u + s, 2.6, 7)) * (.12 + .88 * cap); cau = np.where(lo < 0, .3 * np.clip(-lo / .5, 0, 1.6) ** 2, 0)
    files = [(0, None, -.03), (0, .06, -.14), (0, .0, .12), (0, .06, .55), (0, .28, .93), (.18, 0, 1.06), (.42, 0, .96), (.72, 0, .84), (1, -.22, .5), (1, 0, -.04)] if not m.lod else [(0, .05, -.12), (0, .02, .5), (.25, 0, 1), (1, -.2, .45), (1, 0, -.04)]
    if cim: files = files[:-2] + [(1, 0, .62)]
    P = []
    for t, d, h in files:
        v = np.maximum(lo, .05) if d is None else lo + (hi - lo) * t + d; hh = G * h * (1 + (.3 * bru(u + s + 9 * t, 1.5, 11) + .16 * bru(u + s + 5 * t, .7, 13) if .1 < t < .95 else 0)); w = np.where(v < .15, 1 - np.clip((v - lo) / .4, 0, 1), 0) * cau * (d is not None)
        q = f.a + f.U * u[:, None] + f.V * v[:, None] + f.N * hh[:, None] - A(0, 1, 0) * w[:, None]
        if cim and t == 1: q = f.a + f.U * u[:, None] + f.V * f.L + A(0, 1, 0) * hh[:, None]
        P.append(q)
    P = np.array(P); a, b = f.lim(0), f.lim(f.L);  k = np.clip(((P - f.a) @ f.V) / f.L, 0, 1); lu = (P - f.a) @ f.U; P = P + f.U * (np.clip(lu, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k) - lu)[..., None]
    gu, gv = np.gradient(P, axis=1), np.gradient(P, axis=0); N = nrm(np.cross(gu, gv)); N = nrm(N + A(0, 1, 0) * np.clip(py - N[..., 1:2], 0, 1.3)); m.grid(P, 'matte', N=N, col=np.broadcast_to(NEUC, P.shape), uv=np.stack([(P - f.a) @ f.U, (P - f.a) @ f.V], -1))
@fina
def caramells(m, f, trams, long=.7):
    """Carambanos del alero, en racimos."""
    if m.lod: return
    P, r = [], m.rng
    for a, b in trams:
        u = a
        while u < b:
            u += r.uniform(.12, .5) if r.random() > .16 else r.uniform(.9, 2.4); l = long * r.uniform(.25, 1) ** 1.6 + .08; w = .022 + .03 * l; c = f.P(u, -.05) - A(0, .1, 0); T = [c + A(w * math.cos(k * TAU / 3 + u), 0, w * math.sin(k * TAU / 3 + u)) for k in range(3)]; p = c - A(0, l, 0); P += [(T[k], T[(k + 1) % 3], p, p) for k in range(3)]
    quads(m, P, 'gloss', HX('#cfe0ea'))
@fina
def rafec(m, f, gr=.2, ample=.7, col=FUSTA, llis=False):
    """Canto del alero (tabla oscura) y sofito hasta el muro."""
    a, b = f.a, f.b; d = A(0, -gr, 0); o = nrm(A(f.N[0], 0, f.N[2])) * -ample; n = max(1, round(f.W / 9)) if not m.lod else 1
    for i in range(n): p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; quads(m, [(p + d, q + d, q, p)], 'planks' if not llis else 'matte', col); quads(m, [(p + d + o, q + d + o, q + d, p + d)], 'matte', col * .8)
@fina
def tester(m, pts, gr=.24, fons=.7, col=FUSTA, llista=None):
    """Canto del tejado en un hastial (z local 0 = muro, mira a +z): pts del alero izquierdo a la cumbrera y al derecho."""
    P = [A(x, y, fons) for x, y in pts]; d = A(0, -gr, 0)
    for p, q in zip(P[:-1], P[1:]):
        quads(m, [(p + d, q + d, q, p)], 'matte', col); quads(m, [(p + d - A(0, 0, fons), q + d - A(0, 0, fons), q + d, p + d)], 'matte', col * .7)
        if llista is not None and not m.lod: quads(m, [(p + d * 1.0 + A(0, -.09, -.02), q + d * 1.0 + A(0, -.09, -.02), q + d + A(0, 0, .01), p + d + A(0, 0, .01))], 'matte', llista)
def cresta(m, a, b, col=PISS * .8, r=.12):
    if not m.lod: m.tube([a, b], r, 5, 'matte', caps=False, col=col)
def piramide(m, x, y, z, r, h, k, col, lay='louver', sharp=.3):
    with m.at(x, y, z): m.lathe([(r, 0), (r * .06, h)], k, lay, sharp=sharp, col=col)

# ---------------------------------------------------------------- cuerpo principal
YA, YC, BX0, BX1, BZ0, BZ1, BM = 12.8, 16.2, -58.6, 58.7, -9.6, -23.5, -16.6
def garita(m, x, z, y=9.7):
    """Garita de esquina: mensula conica, cuerpo y caperuza de pizarra bajo el alero."""
    k = m.q(10, 6)
    with m.at(x, 0, z):
        m.lathe([(.12, y - 5.0), (.55, y - 4.2), (1.0, y - 3.3)], k, 'stucco', sharp=2, col=OCREF * .92); m.lathe([(1.0, y - 3.3), (1.0, y)], k, 'stucco', col=OCRE); m.lathe([(1.22, y - .06), (.2, y + 2.9)], k, 'louver', col=PISS * .85)
        if not m.lod: m.lathe([(1.2, y - .12), (1.22, y - .06)], k, 'matte', col=FUSTA)
def cos(m):
    L = m.lod; col = tint(OCRE, YA); o = .7; ye = YA - o * (YC - YA) / 7
    with sud(m, BZ0): revoc(m, -45, -10.3, 3.2, YA, col); revoc(m, 10.3, 44.6, 3.2, YA, col)
    with nord(m, BZ1): revoc(m, -BX1, -9.6, -.6, YA, col); revoc(m, 9.6, -BX0, -.6, YA, col)
    with oest(m, BX0): revoc(m, BZ1, BZ0, -2.2, YA, col)
    with est(m, BX1): revoc(m, -BZ0, -BZ1, -2.2, YA, col)
    for a, b, c, s in ((BX0, -45, -51.5, -1), (44.6, BX1, 52, 1)):   # testeros que asoman sobre las alas
        with sud(m, BZ0): revoc(m, a, c, 8.5, YC, col, cim=lambda x: YA + (YC - YA) * (1 - abs(x - c) / abs(a - c))); revoc(m, c, b, 8.5, YC, col, cim=lambda x: YA + (YC - YA) * (1 - abs(x - c) / abs(b - c))); tester(m, [(a - o, ye), (c, YC), (b + o, ye)], fons=.7, llista=CREMA)
    zs, zn = BZ0 + o, BZ1 - o; S = Aigua((-44.3, ye, zs), (43.9, ye, zs), (52, YC, BM), (-51.5, YC, BM)); N = Aigua((BX1 + o, ye, zn), (BX0 - o, ye, zn), (-51.5, YC, BM), (52, YC, BM))
    W = Aigua((BX0 - o, ye, zn), (BX0 - o, ye, zs), (-51.5, YC, zs), (-51.5, YC, BM)); E = Aigua((BX1 + o, ye, zs), (BX1 + o, ye, zn), (52, YC, BM), (52, YC, zs)); T1 = Aigua((-44.3, ye, zs), (-44.3, ye, zs - .01), (-51.5, YC, BM), (-51.5, YC, zs)); T2 = Aigua((43.9, ye, zs - .01), (43.9, ye, zs), (52, YC, zs), (52, YC, BM))
    for f in (S, N, W, E): pissarra(m, f)
    for q in (((-44.3, ye, zs), (-51.5, YC, BM), (-51.5, YC, zs)), ((43.9, ye, zs), (52, YC, zs), (52, YC, BM))): n = nrm(np.cross(A(*q[1]) - A(*q[0]), A(*q[2]) - A(*q[0]))); quads(m, [(*q, q[2])], 'louver', PISS, suau=nrm(A(n[0] * 2, .4, 0)))
    rafec(m, S); rafec(m, N); rafec(m, W); rafec(m, E)
    # la nieve: tapada casi toda la cara norte; a mediodia, placas rotas con la pizarra a la vista
    k = 7.7   # u de la iglesia en el faldon sur: -44.3 + u
    neu(m, S, .5, 16.5, -.35, 6.1, .4, .45, 1); neu(m, S, 14.8, 34.4, .9, 7.2, .38, .45, 2, viu=(.9, .3)); neu(m, S, 23, 32, -.3, .75, .24, .25, 3); neu(m, S, 55, 73.5, -.35, 7.3, .42, .4, 4, viu=(.3, .9)); neu(m, S, 72, 87.4, -.35, 3.4, .36, .45, 5)
    neu(m, N, 1, 48.6, -.4, 6.6, .6, .45, 7); neu(m, N, 69.5, 101, -.4, 5.8, .6, .6, 8); neu(m, N, 99, 118, -.4, 7.4, .55, .5, 9)
    neu(m, W, .8, 14.8, -.35, 5.4, .4, .5, 10); neu(m, E, .5, 15, -.35, 6.4, .4, .5, 11)
    caramells(m, S, [(2, 12), (25, 33), (68, 86)]); caramells(m, N, [(3, 30), (72, 96)], .9); caramells(m, W, [(2, 12)])
    cresta(m, (-51.5, YC, BM), (52, YC, BM)); cresta(m, (-51.5, YC, BM), (-51.5, YC, zs)); cresta(m, (52, YC, BM), (52, YC, zs)); cresta(m, (BX0 - o, ye, zn), (-51.5, YC, BM)); cresta(m, (BX1 + o, ye, zn), (52, YC, BM))
    for x, z in ((BX0, BZ1), (BX0, BZ0 - .6), (BX1, BZ1), (BX1, BZ0 - .6)): garita(m, x, z)
    for z, h in ((-11.4, 1.9), (-13.2, 1.5)):   # chimeneas blancas gemelas
        y = ye + (zs - z) * .486; cos_(m, 28.6, 29.4, y - .4, y + h, z - .4, z + .4, 'matte', BLANC, 'xXzZ'); cos_(m, 28.45, 29.55, y + h, y + h + .16, z - .55, z + .55, 'matte', BLANC, 'xXyYzZ')
    cos_(m, -53.6, -52.7, 14.6, 17.4, -12.6, -11.7, 'matte', METALL, 'xXYzZ'); cos_(m, -51.2, -49.9, 15, 16.9, -11.9, -10.8, 'matte', METALL * .8, 'xXzZ'); cos_(m, -51.6, -49.5, 17.1, 17.25, -12.3, -10.4, 'matte', METALL * .7, 'xXyYzZ')
    for i in range(m.q(11, 0)):   # lucernarios de la vertiente norte
        with m.at(*(N.P(6 + 3.4 * i, 5.6 if i % 2 else 5.4, 0))): pass
    acaba(m)

# ---------------------------------------------------------------- alas
def ala_o(m):
    L = m.lod; x0, x1, c, z1, ya, yc, y0 = -57, -45, -51, 22, 10., 13., -3.4; col = tint(OCRE, ya, -1); o = .7; ye = ya - o * .5; sc = lambda P: np.broadcast_to(SOCOL, P.shape) * (1 + .1 * ruido(P, 1.3, 4))[:, None]; YS = -.9
    with oest(m, x0): revoc(m, BZ0 - .3, z1, YS, ya, col); revoc(m, BZ0 - .3, z1, y0, YS, sc)
    with est(m, x1): revoc(m, -z1, -3.9, YS, ya, col); revoc(m, -z1, -3.9, y0, YS, sc); revoc(m, -3.9, -BZ0, 3, ya, col)
    with sud(m, z1):
        pu = lambda x: ya + (yc - ya) * (1 - abs(x - c) / 6); revoc(m, x0, c, YS, yc, col, cim=pu); revoc(m, c, x1, YS, yc, col, cim=pu); revoc(m, x0, x1, y0, YS, sc); tester(m, [(x0 - o, ye), (c, yc), (x1 + o, ye)], llista=CREMA)
    # mirador de la escalera: medio hexagono con la tira acristalada
    H = [(-53.3, z1), (-52.0, z1 + 2.6), (-50.0, z1 + 2.6), (-48.7, z1)]; Y = [y0, YS, 3, 6.6, 10.] if not L else [y0, YS, 10.]
    for (ax, az), (bx, bz) in zip(H[:-1], H[1:]):
        l = math.hypot(bx - ax, bz - az)
        with m.at(ax, 0, az, ry=-math.atan2(bz - az, bx - ax)): quads(m, malla([[(x, y, 0) for x in np.linspace(0, l, 2)] for y in Y[1:]]), 'stucco', col); quads(m, [quadre(0, l, y0, YS, 0)], 'stucco', sc)
    gorra(m, H, 9.95)
    vidriera(m, -51, z1 + 2.62, 1.0, .5, 9.8, 9)
    W = Aigua((x0 - o, ye, BZ0 + .2), (x0 - o, ye, z1 + o), (c, yc, z1 + o), (c, yc, BZ0 + .2)); E = Aigua((x1 + o, ye, z1 + o), (x1 + o, ye, BZ0 + .2), (c, yc, BZ0 + .2), (c, yc, z1 + o))
    for q in (W, E): pissarra(m, q); rafec(m, q)
    neu(m, W, .3, 17, -.35, 6.4, .4, .4, 22, viu=(.3, .9)); neu(m, W, 15.4, 32.2, -.35, 4.4, .38, .45, 24); neu(m, E, .3, 18.6, -.35, 6.3, .4, .4, 25, viu=(.4, .9)); neu(m, E, 17.4, 31.8, -.3, 3.5, .36, .45, 26)
    caramells(m, W, [(1, 11), (21, 30)]); caramells(m, E, [(1, 13), (18, 30)]); cresta(m, (c, yc, BZ0 + .2), (c, yc, z1 + o)); acaba(m)
@fina
def vidriera(m, x, z, w, y0, y1, n, cel=True):
    """Tira vertical acristalada de escalera: marco blanco y cristales, alguno encendido. Mira a +z."""
    a, b = x - w / 2, x + w / 2
    if m.lod: cos_(m, a - .1, b + .1, y0, y1, z, z + .06, 'matte', BLANC, 'xXZ'); quads(m, [quadre(a, b, y0 + (y1 - y0) * (i + .08) / 4, y0 + (y1 - y0) * (i + .92) / 4, z + .09) for i in range(4)], 'matte', VIDRE * .8); return
    cos_(m, a - .12, b + .12, y0 - .12, y1 + .1, z - .05, z + .05, 'matte', BLANC, 'xXyYZ'); h = (y1 - y0) / n
    for i in range(n):
        for j in range(2): u = a + j * w / 2; quads(m, [quadre(u + .035, u + w / 2 - .035, y0 + i * h + .05, y0 + (i + 1) * h - (.05 if i % 3 != 2 else .28), z + .065)], 'gloss', *((VIDRE * m.rng.uniform(.7, 1.3),) if i not in (n // 3, n // 3 + 1) else (HX('#b98a52') * m.rng.uniform(.8, 1),)))
def ala_e(m):
    L = m.lod; x0, x1, c, z1, ya, yc, y0 = 44.6, 57.6, 51.1, 50, 10.8, 13.8, -4.6; col = tint(OCRE, ya, -2.2); o = .7; ye = ya - o * .4615; YS = -2.2; sc = lambda P: np.clip(PEDRA * (1 + .1 * ruido(P, 1.3, 4))[:, None], 0, 1)
    def cara(a, b): revoc(m, a, b, YS, ya, col); X, Y = lineas(a, b, 3.4 if not L else 20, ()), [y0, YS]; quads(m, malla([[(x, y, .0) for x in X] for y in Y]), 'masonry', sc)
    with oest(m, x0): cara(3.9, z1); revoc(m, BZ0 - .3, 3.9, 3, ya, col)
    with est(m, x1): cara(-z1, -BZ0 + .3)
    with sud(m, z1): pu = lambda x: ya + (yc - ya) * (1 - abs(x - c) / 6.5); revoc(m, x0, c, YS, yc, col, cim=pu); revoc(m, c, x1, YS, yc, col, cim=pu); quads(m, [quadre(x0, x1, y0, YS, 0)], 'masonry', sc); tester(m, [(x0 - o, ye), (c, yc), (x1 + o, ye)], llista=CREMA)
    # mirador redondo de la punta, con la tira acristalada hacia levante
    with m.at(c + .3, 0, z1 - .1):
        k = m.q(12, 6); Y = [YS, 1, 4.2, 7.4, 9.8] if not L else [YS, 9.8]; tambor(m, 3.45, Y, k, 'stucco', OCRE, .8); tambor(m, 3.5, [y0, YS], k, 'masonry', PEDRA, TILE['masonry']); m.lathe([(3.95, 9.75), (3.95, 9.95)], k, 'matte', a0=-HP, a1=HP, col=FUSTA)
        m.lathe([(3.45, 9.75), (3.95, 9.75)], k, 'matte', a0=-HP, a1=HP, sharp=3, col=FUSTA * .8); th = np.linspace(-HP, HP, k + 1); P = [[(r * math.sin(a), y, max(0, r * math.cos(a))) for a in th] for r, y in ((3.95, 9.95), (.6, 10.7))]; quads(m, malla(P), 'louver', PISS, suau=(0, .4, .92))
        S = np.array([[(r * math.sin(a), y + .12 * bru(a * 2.3, .7) * (i in (1, 2)), max(.0, r * math.cos(a))) for a in th] for i, (r, y) in enumerate(((3.9, 9.92), (4.12, 9.9), (4.1, 10.25), (3.7, 10.5), (2.2, 10.85), (.5, 11.05)))]); g = np.cross(np.gradient(S, axis=1), np.gradient(S, axis=0)); m.grid(S, 'matte', N=nrm(nrm(g) + A(0, .55, 0)), col=np.broadcast_to(NEUC, S.shape))
        with m.at(0, 0, 0, ry=.72): vidriera(m, 0, 3.42, 1.25, -1.6, 9.6, 12)
    W = Aigua((x0 - o, ye, BZ0 + .2), (x0 - o, ye, z1 + o), (c, yc, z1 + o), (c, yc, BZ0 + .2)); E = Aigua((x1 + o, ye, z1 + o), (x1 + o, ye, BZ0 + .2), (c, yc, BZ0 + .2), (c, yc, z1 + o))
    for q in (W, E): pissarra(m, q); rafec(m, q)
    neu(m, W, .6, 23.5, -.35, 4.7, .4, .45, 31); neu(m, W, 22, 44.5, .8, 6.5, .38, .5, 33); neu(m, W, 30, 39, -.3, .6, .22, .25, 32); neu(m, W, 43, 60.4, -.35, 4.3, .4, .45, 34); neu(m, E, .5, 27, -.4, 6.6, .55, .5, 35); neu(m, E, 25.6, 59, -.4, 5.4, .55, .6, 36)
    for i in range(m.q(17, 0)):   # claraboyas, a pares, en lo alto de las dos aguas
        for q in (W, E):
            u = 3 + i * 3.4; P = [q.P(u + a, v, .07) for a, v in ((-.36, 5.0), (.36, 5.0), (.36, 6.0), (-.36, 6.0))]; fina(quads)(m, [P], 'gloss', VIDRE * .8, suau=nrm(q.N * A(1, .3, 1)))
    caramells(m, W, [(3, 15), (22, 32), (45, 58)]); caramells(m, E, [(2, 25), (30, 56)], .9); cresta(m, (c, yc, BZ0 + .2), (c, yc, z1 + o)); acaba(m)

# ---------------------------------------------------------------- iglesia
TW, TD = 2.625, 6.0     # medio ancho de la torre arriba y fondo
def cara_torre(m, hw, davant, y0=0.):
    """Una cara de la torre, centrada en x = 0, mirando a +z. davant: con reloj y cruz."""
    L = m.lod; p = 1.12; an = (.24, .2); fi = (0, .66, 8.6, 12.9)   # ventanal: medio ancho, base y arranque
    niv = [(y0, 9.0, .30), (9.0, 17.7, .16), (17.7, 22.5, 0.)]
    for a, b, e in niv:   # machones de esquina, con dos retallos
        if b <= y0: continue
        a = max(a, y0)
        for s in (-1, 1): u, v = sorted((s * (hw - p), s * (hw + e))); bossa(m, u, v, a, b, w=.72, z=e)
        if e and not L: quads(m, [((-hw - e, b, e), (hw + e, b, e), (hw, b + .16, .0), (-hw, b + .16, .0))] if False else [((s * (hw - p) if s < 0 else hw - p, b, e), (hw + e if s > 0 else -(hw - p), b, e), (hw + e if s > 0 else -(hw - p), b + .1, 0), (hw - p if s > 0 else -hw - e, b + .1, 0)) for s in (1,)], 'concrete', GRANITC)
    q = hw - p; hu = [rect(0, *fi[1:], an)] if y0 < 8 else []; b0 = 2.9 if davant and not L else y0; bossa(m, -q, q, b0, 22.5, hu, w=.72, z=-.12)
    if not L:
        for s in (-1, 1): quads(m, [((s * q, y, e) if s < 0 else (s * q, y, -.16), (s * q, y, -.16) if s < 0 else (s * q, y, e), (s * q, y1, -.16) if s < 0 else (s * q, y1, e), (s * q, y1, e) if s < 0 else (s * q, y1, -.16)) for y, y1, e in ((max(a, y0), b, e) for a, b, e in niv if b > y0)], 'concrete', GRANIT * .7)
    with m.at(0, 0, -.12):
        if hu: obertura(m, *fi, an, vid=HX('#5a6a6e')); L or [pega(m, -.03, .03, 8.6, 12.2, -.3, -.2, 'matte', FOSC, 'xXZ'), pega(m, -.66, .66, 10.3, 10.34, -.3, -.24, 'matte', FOSC, 'YZ')]; pega(m, -q, q, 8.0, 8.3, 0, .34, 'concrete', GRANITC); dents(m, -q, q, 7.95, 9, .14, .3, .2)
        if hu: [espitllera(m, x, .19, 5.5, 6.75) for x in (-.62, 0, .62)]; dents(m, -q, q, 4.7, 9)
        dents(m, -q, q, 14.9, 10, .13, .3, .2, banda=.3)
        for s in (-1, 1): espitllera(m, s * .33, .26, 18.5, 19.8)
        if not L: pega(m, -.08, .08, 18.5, 19.9, 0, .1, 'concrete', GRANITC, 'xXZ')
        for i in range(m.q(5, 0)): x = (i - 2) * .58; h, _ = arco(x, .2, 20.7, 21.25, 5); fina(relleno)(m, h, .04, 'concrete', JUNTA * .7)
        dents(m, -q, q, 22.05, 12, .1, .3, .12, banda=.12)
        if L: pega(m, -q, q, 20.9, 21.4, 0, .05, 'matte', JUNTA, 'Z')
        if davant:
            rellotge(m, 0, 12.95, .2 if not L else .14); creu(m, 0, 16.75, .12)
@fina
def rellotge(m, x, y, z, r=.74):
    n = m.q(24, 10); c = lambda k: np.array([(x + k * math.cos(a), y + k * math.sin(a)) for a in np.linspace(TAU, 0, n, endpoint=False)])
    if not m.lod: m.tube([(x + r * math.cos(a), y + r * math.sin(a), z) for a in np.linspace(0, TAU, n + 1)], .07, 5, 'matte', caps=False, col=FOSC * 2)
    relleno(m, c(r), z, 'matte', BLANC)
    if m.lod: quads(m, [quadre(x - .04, x + .04, y, y + .5, z + .03), quadre(x - .4, x, y - .04, y + .04, z + .03)], 'matte', FOSC); return
    for i in range(12):   # cifras como trazos
        a = i * TAU / 12; u, v = A(math.sin(a), math.cos(a)), A(math.cos(a), -math.sin(a)); w = .05 if i % 3 else .075; P = [A(x, y) + u * k + v * s for k, s in ((.46, -w), (.46, w), (.68, w), (.68, -w))]; quads(m, [[(*p, z + .015) for p in P]], 'matte', FOSC)
    for a, l, w in ((math.radians(-52), .36, .045), (math.radians(150), .54, .032)): u, v = A(math.sin(a), math.cos(a)), A(math.cos(a), -math.sin(a)); quads(m, [[(*(A(x, y) + u * k + v * s), z + .03) for k, s in ((-.1, -w), (-.1, w), (l, w * .5), (l, -w * .5))]], 'matte', FOSC)
@fina
def creu(m, x, y, v, r=.95):
    """Cruz patada de piedra clara, en relieve."""
    a, b, t = .15, .36, .16
    for i in range(4):
        g = i * HP; R = lambda p: (x + p[0] * math.cos(g) - p[1] * math.sin(g), y + p[0] * math.sin(g) + p[1] * math.cos(g)); C = [(-a, 0), (a, 0), (b, r), (-b, r)]; F = [(*R(p), v + t) for p in C]; B = [(*R(p), v) for p in C]
        quads(m, [F], 'concrete', np.clip(GRANITC * 1.25, 0, 1)); m.lod or quads(m, [(B[j], B[(j + 1) % 4], F[(j + 1) % 4], F[j]) for j in (1, 2, 3)], 'concrete', GRANITC * .8)
def campana(m, x, y, z, r):
    """Campana colgada de y."""
    with m.at(x, y - 2.1 * r, z): m.lathe([(r, 0), (r * .8, r * .3), (r * .56, r * .9), (r * .5, r * 1.6), (r * .3, r * 1.95), (0, r * 2.05)] if not m.lod else [(r, 0), (r * .52, r * .9), (r * .4, r * 1.9)], m.q(9, 4), 'matte', sharp=2, col=BRONZE)
def carillo(m):
    """Marco de acero abierto con las seis campanas, el mastil y las antenas; baranda de vigas en la coronacion."""
    y, h, cz, d, e = 22.5, 7.0, -3., .62, .1 if not m.lod else .16; k = dict(lay='matte', col=ACER if not m.lod else ACER * .7)   # de lejos, mas grueso y oscuro: es la silueta de la torre
    for sx in (-1, 1):
        for sz in (-1, 1): cos_(m, sx * d - e, sx * d + e, y, y + h, cz + sz * d - e, cz + sz * d + e, cares='xXYzZ', **k)
    N = [28.55, 27.15, 25.8, 24.6, 23.5]
    for i, q in enumerate(N):
        t = .24 if i == 0 else .13
        for sg in (-1, 1):
            with m.at(0, q, cz, ry=sg * math.pi / 4): cos_(m, -d * 1.36, d * 1.36, -t, t, -.05, .05, cares='yYzZ', **k)
    cos_(m, -e, e, y + h - 1.1, 34.2, cz - e, cz + e, cares='xXYzZ', **k); cos_(m, -.035, .035, 34.2, 35.0, cz - .035, cz + .035, cares='xXzZ', **k)
    m.lod or cos_(m, -.22, .22, 34.25, 34.31, cz - .03, cz + .03, cares='xXyYzZ', **k)
    for q, r, x in ((28.3, .46, 0), (26.98, .42, 0), (25.65, .36, 0), (24.45, .27, -.3), (24.45, .27, .3), (23.35, .26, .28)): campana(m, x, q, cz, r)
    t = TW + .06; f = TD / 2 + .06
    for a, b in (((-t, f), (t, f)), ((t, f), (t, -f)), ((t, -f), (-t, -f)), ((-t, -f), (-t, f))):   # baranda de vigas
        A_, B_ = A(a[0], y + .42, cz + a[1]), A(b[0], y + .42, cz + b[1]); l = np.linalg.norm(B_ - A_)
        with m.at(*A_, ry=-math.atan2(B_[2] - A_[2], B_[0] - A_[0])): cos_(m, -.12, l + .12, -.12, .12, -.12, .12, 'matte', ACERF, 'yYzZ'); m.lod or [cos_(m, l * u - .06, l * u + .06, -.42, -.1, -.06, .06, 'matte', ACERF, 'xXzZ') for u in (0, .33, .67)]
    if not m.lod:
        for x, z, h2 in ((-1.95, -.7, 3.6), (-1.75, -.9, 2.1), (1.85, -.9, 3.3)): m.rod((x, y, z), (x, y + h2, z), .035, 5, 'matte', col=BLANC)
def esgl(m):
    L = m.lod; cz = -TD / 2
    with sud(m, 0): cara_torre(m, TW, True)
    with m.at(-TW, 0, cz, ry=-HP): cara_torre(m, TD / 2, False)
    with m.at(TW, 0, cz, ry=HP): cara_torre(m, TD / 2, False)
    with nord(m, -TD): cara_torre(m, TW, False, 15)
    cos_(m, -TW, TW, 22.3, 22.52, -TD, 0, 'concrete', GRANIT, 'Y'); carillo(m)
    # cuerpo que une la torre con el hastial
    for s in (-1, 1):
        with (est if s > 0 else oest)(m, s * (TW + .3)): quads(m, [quadre(*sorted((s * 6.0 * (1 if s > 0 else 1), s * 7.4)), 0, 15.8, 0)] if s > 0 else [quadre(-7.4, -6.0, 0, 15.8, 0)], 'concrete', GRANIT * .8)
    ZG = -7.4; pend = lambda x: 13.3 + (17.7 - 13.3) * (1 - abs(x) / 7.1)
    with sud(m, ZG):
        for s in (-1, 1):
            a, b = (2.6, 7.1) if s > 0 else (-7.1, -2.6); F1, F2 = (s * 3.95, .3, 8.7, 11.1), (s * 6.2, .24, 8.7, 10.05); an = (.2, .16); bossa(m, a, b, 0, 17.7, [rect(*F1, an), rect(*F2, an)], cim=lambda x: pend(x) - .05)
            obertura(m, *F1, an, .14, 6); obertura(m, *F2, an, .14, 6); ull(m, s * 3.95, 13.35, .7); ull(m, s * 6.2, 12.0, .5)
            for x in (s * 3.75, s * 4.25, s * 6.2): espitllera(m, x, .16, 5.3, 6.4)
            dents(m, a, b, 7.85, 12, .14, .3, .2, banda=.3); dents(m, a, b, 4.5, 12); [pega(m, s * 5.1 - .16, s * 5.1 + .16, 4, pend(5.1) - .3, 0, .12, 'concrete', GRANITC * .95, 'xXZ')]
            for i in range(m.q(6, 0)): x = s * (3.0 + .72 * i); y = pend(x) - .85; h, _ = arco(x, .2, y - .62, y, 5); fina(relleno)(m, h, .045, 'concrete', JUNTA * .7)   # arquitos ciegos en escalera
            p, q = (A(s * 2.7, pend(2.7), 0), A(s * 7.2, pend(7.2), 0)); P = [p, q] if s > 0 else [q, p]; d = A(0, .16, 0); fz = A(0, 0, .3)
            quads(m, [(P[0] + fz, P[1] + fz, P[1] + d + fz, P[0] + d + fz)], 'matte', ACERF * 1.6); quads(m, [(P[0] + d + fz, P[1] + d + fz, P[1] + d - fz, P[0] + d - fz)], 'matte', ACER * .8)
    # bloques laterales de coronacion en pendiente
    for s in (-1, 1):
        a, b = (7.1, 10.4) if s > 0 else (-10.4, -7.1); tp = lambda x: 14.35 - .17 * (abs(x) - 7.1)
        with sud(m, -4.9): bossa(m, a, b, 0, 14.4, cim=tp); [pega(m, (a + b) / 2 - .05, (a + b) / 2 + .05, y, y + 1.3, -.04, .035, 'matte', FOSC * 2, 'Z') for y in (11.2, 8.2, 5.2)]
        with (est if s > 0 else oest)(m, s * 10.4): u, v = (4.9, 9.8) if s > 0 else (-9.8, -4.9); bossa(m, u, v, 0, 13.8); [pega(m, (u + v) / 2 - .05, (u + v) / 2 + .05, y, y + 1.3, -.04, .035, 'matte', FOSC * 2, 'Z') for y in (10.2, 6.8)]
        with (oest if s > 0 else est)(m, s * 7.1): u, v = (-9.8, -4.9) if s > 0 else (4.9, 9.8); bossa(m, u, v, 4, 14.35)
        with nord(m, -9.8): bossa(m, -b, -a, 11, 14.4, cim=tp)
        f = Aigua((a, tp(a) - .02, -4.9), (b, tp(b) - .02, -4.9), (b, tp(b) - .01, -9.8), (a, tp(a) - .01, -9.8)); neu(m, f, .1, 3.2, .1, 4.7, .22, .05, 41 + s, du=.8)
        for z in (-4.95, -9.7): cos_(m, a - .05, b + .05, 14.72, 14.86, z - .08, z + .08, 'matte', ACERF, 'xXyYzZ')
        if not L: cos_(m, a if s < 0 else b - .12, a + .12 if s < 0 else b, 14.72, 14.86, -9.7, -4.9, 'matte', ACERF, 'xXyYzZ'); [cos_(m, x - .06, x + .06, 13.7, 14.74, z - .06, z + .06, 'matte', ACERF, 'xXzZ') for x in (a + .1, b - .1) for z in (-5, -9.6)]
    # cuerpo bajo tras el porche: arcos ciegos y puerta mayor
    with sud(m, -.9):
        for s in (-1, 1):
            a, b = (2.9, 10.4) if s > 0 else (-10.4, -2.9); D = (s * 4.75, .75, 0, 1.55); bossa(m, a, b, -.2, 4.1, [rect(*D, (.25, .2))] if not L else ()); obertura(m, *D, (.25, .2), .12, 6, vid=HX('#2a2522'))
    llosa(m, -10.4, 10.4, -.9, -7.4, 4.1, 44)
    portal(m)
    # portico: tejado a dos aguas sobre postes dobles
    portic(m, 0, 3.5, 5.05, 4.05, 4.9, -.2, 45, dobles=True); acaba(m)
def llosa(m, x0, x1, z0, z1, y, ll, g=.4):
    """Azotea cubierta de nieve: un cojin continuo."""
    X, Z = np.linspace(x0, x1, m.q(max(3, round((x1 - x0) / 2.2)), max(2, round((x1 - x0) / 8))) + 1), np.linspace(z0, z1, m.q(max(3, round(abs(z1 - z0) / 2)), 2) + 1); P = np.array([[(x, 0, z) for x in X] for z in Z], float); k = np.minimum(np.minimum(P[..., 0] - x0, x1 - P[..., 0]), np.minimum(z0 - P[..., 2], P[..., 2] - z1))
    P[..., 1] = y + g * (.35 + .65 * suaus(0, 1.6, k)) * (1 + .35 * ruido(P, 3.3, ll)); g_ = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); m.grid(P, 'matte', N=nrm(g_), col=np.broadcast_to(NEUC, P.shape), uv=P[..., [0, 2]])
def portal(m):
    """Puerta mayor: arco de granito de gran dovelaje, hueco profundo en penumbra y luz calida al fondo."""
    L = m.lod; w, ys = 1.3, 1.6; r = m.rng
    with sud(m, .0):
        if L: fina(relleno)(m, arco(0, 2.1, 0, ys, 5)[0], .34, 'concrete', GRANIT * .7); fina(relleno)(m, arco(0, w, 0, ys, 5)[0], .4, 'matte', FOSC); return
        with m.at(0, 0, .3):
            I, _ = arco(0, w, 0, ys, 11); O, _ = arco(0, w + .85, 0, ys, 11); Q = tira(I, O, 0, 0); C = np.repeat([GRANIT * r.uniform(.78, 1.1) for _ in Q], 4, 0); quads(m, Q, 'concrete', lambda P: np.clip(C, 0, 1)); quads(m, [((*I[i + 1], 0), (*I[i], 0), (*I[i], -1.6), (*I[i + 1], -1.6)) for i in range(len(I) - 1)], 'concrete', GRANIT * .55)
            H = [((*O[i], 0), (*O[i + 1], 0), (O[i + 1][0], O[i + 1][1], -.3), (O[i][0], O[i][1], -.3)) for i in range(len(O) - 1)]; quads(m, H, 'concrete', GRANIT * .8); relleno(m, I, -1.6, 'matte', HX('#2a1a10')); relleno(m, arco(0, .85, .1, 1.5, 8)[0], -1.56, 'gloss', HX('#7a4a22'), em=.35)
            for x in (-.02, ): pega(m, x, x + .05, 0, 2.6, -1.56, -1.5, 'matte', HX('#1a100a'), 'xXZ')
def portic(m, x, hw, yc, ya, z1, z0, ll, dobles=False):
    """Portico a dos aguas que vuela hacia +z sobre postes metalicos con cartelas."""
    L = m.lod; o = .35; pe = (yc - ya) / hw; a, b = Aigua((x - hw - o, ya - pe * o, z0), (x - hw - o, ya - pe * o, z1), (x, yc, z1), (x, yc, z0)), Aigua((x + hw + o, ya - pe * o, z1), (x + hw + o, ya - pe * o, z0), (x, yc, z0), (x, yc, z1))
    for f in (a, b): pissarra(m, f, pas=2.6); quads(m, [(f.b - A(0, .1, 0), f.a - A(0, .1, 0), f.d - A(0, .1, 0), f.c - A(0, .1, 0))], 'planks', FUSTAC * .8)
    neu(m, a, .2, a.W + .1, -.2, None, .36, .16, ll, cim=True, du=.6, viu=(.5, .16)); neu(m, b, -.1, b.W - .2, -.2, None, .36, .16, ll + .5, cim=True, du=.6, viu=(.16, .5))
    with sud(m, z1): fina(quads)(m, [((x - hw - o, ya - pe * o - .26, .02), (x, yc - .3, .02), (x, yc + .02, .02), (x - hw - o, ya - pe * o, .02)), ((x, yc - .3, .02), (x + hw + o, ya - pe * o - .26, .02), (x + hw + o, ya - pe * o, .02), (x, yc + .02, .02))], 'planks', FUSTA)
    X = [s * (hw - e) for s in (-1, 1) for e in ((.15, 1.05) if dobles else (.15,))]
    for u in X:
        for z in ((z1 - .35, z0 + 1.9) if not L else (z1 - .35,)): cos_(m, x + u - .075, x + u + .075, 0, ya + pe * (hw - abs(u)) - .15, z - .075, z + .075, 'matte', METALL, 'xXzZ')
    cos_(m, x - hw, x + hw, ya - .34, ya - .16, z1 - .45, z1 - .28, 'matte', FUSTA, 'xXyYzZ')

# ---------------------------------------------------------------- nave y cuerpos de detras
def nau(m):
    L = m.lod; hw, ya, yc, z1 = 9.7, 11.6, 16.4, -50.4; col = tint(OCRE, ya); o = .7; tg = (yc - ya) / hw; ye = ya - o * tg
    with oest(m, -hw): revoc(m, z1, BZ1, -.6, ya, col)
    with est(m, hw): revoc(m, -BZ1, -z1, -.6, ya, col)
    with nord(m, z1): pu = lambda x: ya + (yc - ya) * (1 - abs(x) / hw); revoc(m, -hw, 0, -.6, yc, col, cim=pu); revoc(m, 0, hw, -.6, yc, col, cim=pu); tester(m, [(-hw - o, ye), (0, yc), (hw + o, ye)], llista=CREMA)
    W, E = Aigua((-hw - o, ye, z1 - o), (-hw - o, ye, -14.5), (0, yc, -14.5), (0, yc, z1 - o)), Aigua((hw + o, ye, -14.5), (hw + o, ye, z1 - o), (0, yc, z1 - o), (0, yc, -14.5))
    for f in (W, E): pissarra(m, f, pas=5); rafec(m, f)
    neu(m, W, -.1, 36.4, -.4, None, .6, .35, 51, cim=True, du=1.4); neu(m, E, .4, 37, -.4, None, .6, .35, 52, cim=True, du=1.4)
    # tejado alto del crucero, tras el hastial de piedra
    a, b = Aigua((-7.7, 12.95, -17.5), (-7.7, 12.95, -7.3), (0, 17.75, -7.3), (0, 17.75, -17.5)), Aigua((7.7, 12.95, -7.3), (7.7, 12.95, -17.5), (0, 17.75, -17.5), (0, 17.75, -7.3))
    for f in (a, b): pissarra(m, f, pas=4)
    neu(m, a, .3, 9.6, .3, 7.4, .4, .5, 53); neu(m, b, 1.0, 10, .2, 8.4, .4, .4, 54)
    with oest(m, -hw):   # ventanal de poniente y contrafuerte
        if not L: obertura(m, -29, 1.5, 4.6, 8.0, (.25,), .3, 8, col=OCREF)
        else: fina(relleno)(m, arco(-29, 1.5, 4.6, 8.0, 5)[0], .05, 'matte', FOSC)
    cos_(m, -11.6, -9.6, -.6, 12.9, -25.6, -23.4, 'stucco', OCREF, 'xXzZ'); piramide(m, -10.6, 12.9, -24.5, 1.5, 1.2, 4, NEUC, 'matte')
    # sala semienterrada: azotea nevada, tira de cristal y muro de chapa oxidada a poniente
    y = 4.6; cos_(m, -57.6, -9.7, -.6, y, -52, -34, 'masonry', PEDRA * .85, 'zZ'); llosa(m, -58, -9.7, -33.6, -52.4, y, 55, .5); X = lineas(-52.4, -34, 2.6 if not L else 20, ()); 
    with oest(m, -58): quads(m, malla([[(z, q, 0) for z in X] for q in (-1.6, 1.6, y + .35)]), 'matte', lambda P: np.clip(np.broadcast_to(HX('#54352a'), P.shape) * (1 + .22 * ruido(P, 6., 3) + .16 * ruido(P, 2.2, 5))[:, None], 0, 1)); L or [pega(m, z - .02, z + .02, -1.6, y + .35, 0, .03, 'matte', HX('#2a1a15'), 'xXZ') for z in np.arange(-49.8, -34, 2.6)]
    quads(m, [((-50, .8, -31.6), (-13, .8, -31.6), (-13, y - .1, -34), (-50, y - .1, -34))[::-1]], 'gloss', VIDRE * .5); cos_(m, -57.6, -12, -.6, 3.4, -31.6, -24, 'masonry', PEDRA * .85, 'xXz'); llosa(m, -58, -11.6, -23.6, -32.2, 3.4, 56, .5)
    # talud de nieve que baja de la azotea hacia el norte
    Z = np.linspace(-52.2, -58.6, m.q(6, 3)); X = np.linspace(-57.6, -9.9, m.q(18, 6)); P = np.array([[(x, 0, z) for x in X] for z in Z], float); t = (-52.2 - P[..., 2]) / 6.4; P[..., 1] = (y + .3) * (1 - suaus(0, 1, t)) * suaus(-.8, 5.5, np.minimum(P[..., 0] + 57.6, -9.9 - P[..., 0]) * (1 + .3 * ruido(P, 5., 61))) - .25 * t + .22 * ruido(P, 3.1, 57) * np.sin(t * math.pi) - .3 * (t > .99); g_ = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); m.grid(P, 'matte', N=nrm(g_), col=np.broadcast_to(NEUC, P.shape), uv=P[..., [0, 2]])
    for i in range(5):
        x = -50 + i * 8.2; cos_(m, x - 1.5, x + 1.5, y, y + .95, -44.6, -42.6, 'matte', METALL * .7, 'xXzZ'); fina(quads)(m, [((x - 1.35, y + .5, -42.55), (x + 1.35, y + .5, -42.55), (x + 1.35, y + .88, -42.55), (x - 1.35, y + .88, -42.55)), ((x + 1.35, y + .5, -44.65), (x - 1.35, y + .5, -44.65), (x - 1.35, y + .88, -44.65), (x + 1.35, y + .88, -44.65))], 'gloss', VIDRE); llosa(m, x - 1.75, x + 1.75, -42.4, -44.8, y + .95, 60 + i, .28)
    for x, z in ((-16, -38), (-29.5, -36.5)): cos_(m, x - .4, x + .4, y, y + 1.7, z - .4, z + .4, 'matte', BLANC * .8, 'xXzZ'); cos_(m, x - .55, x + .55, y + 1.7, y + 1.95, z - .55, z + .55, 'matte', NEUC, 'xXyYzZ')
    # cuerpo de levante: azotea clara y tejado bajo plegado
    cos_(m, 9.7, 24, -.6, 3.6, -46, -23.5, 'stucco', CREMA, 'xXzZ'); llosa(m, 9.7, 24.2, -23.5, -46.2, 3.6, 58, .4); cos_(m, 24, 56.6, -.6, 3.7, -47, -27, 'masonry', PEDRA * .85, 'xXzZ')
    m.lod or [pega(m, 26 + i * 5.2, 29.8 + i * 5.2, 1.0, 3.1, -47.05, -46.9, 'gloss', VIDRE * .7, 'z') for i in range(6)]
    a, b, c_, d, p1, p2, q = (57.3, 3.5, -47.7), (23.3, 3.5, -47.7), (23.3, 3.5, -26.3), (57.3, 3.5, -26.3), (47, 7.0, -39), (33.6, 7.0, -39), (40.3, 5.6, -33.5)
    for f in (Aigua(a, b, p2, p1), Aigua(b, c_, p2, p2), Aigua(d, a, p1, p1)): pissarra(m, f, pas=5); neu(m, f, .5, f.W - .5, -.35, f.L * .82, .5, .4, 60 + f.W)
    f = Aigua(c_, d, p1, p2); pissarra(m, f, pas=5); neu(m, f, .5, f.W - .5, -.35, f.L * .9, .5, .4, 66)
    # pabellones bajos de piedra a poniente, en hilera
    for i, z in enumerate((-4.2, -14.6, -25.0)):
        x0, x1, zc = -76, -61, z - 4.7; y1, yt = 2.6 - .15 * i, 4.6 - .15 * i; C = PEDRA * .95
        cos_(m, x0, x1, -2.6, y1, zc - 4.7, zc + 4.7, 'masonry', C, 'xXzZ')
        with oest(m, x0): quads(m, [((zc - 4.7, y1, 0), (zc, yt, 0), (zc, yt, 0), (zc - 4.7, y1, 0)), ((zc - 4.7, y1, 0), (zc + 4.7, y1, 0), (zc, yt, 0), (zc, yt, 0))], 'masonry', C); pega(m, zc - 1, zc + 1, -.6, 1.6, 0, .04, 'planks', FUSTA, 'Z')
        with sud(m, zc + 4.7): [pega(m, x - .5, x + .5, .3, 1.5, 0, .05, 'gloss', VIDRE, 'Z') for x in (-73, -69.5, -66)] if i == 0 else 0
        s, n = Aigua((x0 - .5, y1 - .2, zc + 5.2), (x1, y1 - .2, zc + 5.2), (x1, yt, zc), (x0 - .5, yt, zc)), Aigua((x1, y1 - .2, zc - 5.2), (x0 - .5, y1 - .2, zc - 5.2), (x0 - .5, yt, zc), (x1, yt, zc))
        for f in (s, n): pissarra(m, f, pas=5); neu(m, f, -.1, f.W, -.3, None, .55, .25, 70 + i + f.a[2], cim=True, du=1.6)
    cos_(m, -61, -57, -2.4, 2.2, -5.2, -4.6, 'masonry', PEDRA * .95, 'xXzZY')
    acaba(m)

# ---------------------------------------------------------------- porche
PE, PT, PZ, PR = 2.95, 4.3, 4.2, -1.0    # alero, cima, z del alero y z de la cima
def porxo(m):
    L = m.lod; T = [(-38, -33), (-28, -3.3), (3.3, 25.5), (30.5, 39.6)]; k = 0
    for a, b in ((-38, -3.2), (3.2, 39.8)):
        f = Aigua((a, PE, PZ), (b, PE, PZ), (b, PT, PR), (a, PT, PR)); pissarra(m, f, pas=4); fina(quads)(m, [((a, PE - .22, PZ), (b, PE - .22, PZ), (b, PE, PZ), (a, PE, PZ))], 'planks', FUSTA)
        quads(m, malla([[(x, y, z) for x in lineas(a, b, 5, ())] for y, z in ((PT - .16, PR), (PE - .16, PZ))]), 'planks', FUSTAC * .8)
        for u0, u1, v0, v1, vi in ((0, 13.5, -.3, None, (.3, .9)), (12.6, 21.5, .9, None, (.9, .9)), (19.6, b - a, -.3, None, (.9, 0))) if a < 0 else ((0, 16, -.3, None, (0, .9)), (15, 24.5, 1.1, None, (.9, .9)), (22.8, b - a, -.3, None, (.9, .3))): neu(m, f, u0, u1, v0, v1, .34, .32, 80 + a + u0, cim=True, viu=vi)
        caramells(m, f, [(1, 8), (17, 25), (28, b - a - 1)], .5); llosa(m, a, b if a < 0 else 44.6, PR, BZ0, PT - .25, 85 + a, .42)
    for x in (-30.5, 28): portic(m, x, 2.5, 5.1, 3.75, 5.0, -.8, 90 + x)
    for x0, x1 in ((-33, -28), (25.5, 30.5)):   # puertas de la galeria bajo los porticos: hojas de madera con cristal, umbral seco
        xc, z = (x0 + x1) / 2, -1.0; quads(m, [quadre(x0, x1, 0, PT, z)], 'planks', FUSTA * 1.3); quads(m, [((x0, .03, 3.9), (x1, .03, 3.9), (x1, .03, z), (x0, .03, z))], 'concrete', HX('#a49d92') if not L else HX('#5b544b'), suau=SEC)
        with sud(m, z):
            for i in range(4): u = x0 + .3 + i * 1.1; pega(m, u, u + 1.05, .02, 2.5, 0, .06, 'planks' if not L else 'matte', FUSTAC, 'xXYZ' if not L else 'Z'); fina(quads)(m, [quadre(u + .16, u + .89, .95, 2.3, .08)], 'gloss' if not L else 'matte', HX('#c98a4c') if i in (1, 2) else VIDRE * .5, em=.3 if i in (1, 2) else 0)
            L or pega(m, x0 + .2, x1 - .2, 2.7, 3.2, 0, .05, 'matte', HX('#2f4a3a'), 'xXyYZ')
    for x in (-33, -28, 25.5, 30.5):   # costados de la galeria
        for c in (est, oest):
            with c(m, x + (.02 if c is est else -.02)): quads(m, [quadre(*((1, 6.5) if c is est else (-6.5, -1)), 0, 3.6, 0)], 'matte', HX('#33261b') * .7, ao=False)
    for x in (-33, -28, -3.2, 3.2, 25.5, 30.5):
        for y in (.98, .14): cos_(m, x - .025, x + .025, y - .025, y + .025, -1, 3.5, 'matte', METALL, 'xXyY')
        L or [cos_(m, x - .02, x + .02, .1, 1.0, z - .02, z + .02, 'matte', METALL, 'xXzZ') for z in np.arange(-.6, 3.4, .5)]
    for a, b, y in ((-45.1, -43.85, -3), (42.85, 44.7, -4.2)):   # del muro de la terraza a la pared del ala
        with sud(m, 8.1): bossa(m, a, b, y, .02)
        quads(m, [((a, .03, 8.12), (b, .03, 8.12), (b, .03, 7), (a, .03, 7))], 'concrete', GRANIT)
    for x, y, yc, ya in ((-30.5, -2.6, 2.2, 1.65), (28, -3.8, 3.3, 2.45)):   # entradas bajas, en el muro de la terraza sobre los patios
        with m.at(0, y, 0):
            portic(m, x, 1.75, yc, ya, 10.3, 8.0, 100 + x)
            with sud(m, 8.12): fina(relleno)(m, arco(x, 1.15, 0, ya - 1.25, m.q(8, 4))[0], .02, 'matte', BLANC); fina(relleno)(m, arco(x, 1.02, .08, ya - 1.25, m.q(8, 4))[0], .05, 'gloss', VIDRE * .6); m.lod or [pega(m, x + a - .035, x + a + .035, 0, ya - .4, .05, .09, 'matte', BLANC, 'xXZ') for a in (-.5, 0, .5)]; m.lod or pega(m, x - 1, x + 1, ya - 1.3, ya - 1.22, .05, .09, 'matte', BLANC, 'yYZ')
    X = np.linspace(-37.5, 39.3, m.q(52, 14)); Z = [5.35, 5.0, 4.3, 3.5]; P = np.array([[(x, .035 - .1 * (j == 0), z + (.22 * bru(x, 2.1, j) if j < 2 else 0)) for x in X] for j, z in enumerate(Z)]); t = np.clip(.45 + .5 * ruido(P, 1.7, 31) - .5 * (P[..., 2:] > 4.9)[..., 0], 0, 1)[..., None]; m.grid(P, 'concrete', N=np.broadcast_to(SEC, P.shape), col=np.clip(HX('#b9b3a8') * t + HX('#eef2f6') * (1 - t), 0, 1), uv=P[..., [0, 2]] / 2.5)   # paso despejado al pie del porche
    # remates ocres: bloque de enlace a poniente y casita a levante
    col = tint(OCREF, 3.6)
    for a, b, n in ((-45, -38, 0), (39.8, 44.6, 1)):
        with sud(m, 3.9): revoc(m, a, b, -.4, 3.7, col); m.lod or pega(m, a, b, -.4, .5, 0, .08, 'concrete', GRANIT, 'YZ')
        with (est(m, b) if n == 0 else oest(m, a)): revoc(m, *((-3.9, 9.6) if n == 0 else (-9.6, 3.9)), -.4, 3.7, col)
        f = Aigua((a - (.3 if n else 0), 3.55, 4.4), (b + (.3 if n == 0 else 0), 3.55, 4.4), (b - (1.6 if n == 0 else 0), 5.0, -.6), (a + (1.6 if n else 0), 5.0, -.6)); pissarra(m, f); rafec(m, f, .2, .5); neu(m, f, .2, f.W - .2, -.25, 4.2, .42, .25, 95 + a); llosa(m, a, b, -.6, BZ0, 4.4, 96 + a, .4)
        e = Aigua((b + .3, 3.55, 4.4), (b + .3, 3.55, -.6), (b - 1.6, 5.0, -.6), (b - 1.6, 5.0, -.6)) if n == 0 else Aigua((a - .3, 3.55, -.6), (a - .3, 3.55, 4.4), (a + 1.6, 5.0, -.6), (a + 1.6, 5.0, -.6)); pissarra(m, e)
    acaba(m)
def tram(m):
    """Tramo de porche de 5 m (x -2.5..2.5): poste con cartelas curvas, baranda de aspas y galeria acristalada con fondo y lamparas."""
    L = m.lod; zp, zg, h = 3.5, -1.0, PE - .2; k = dict(lay='matte', col=METALL)
    if L:
        cos_(m, -2.57, -2.43, 0, h, zp - .07, zp + .07, 'matte', METALL, 'xXZ'); quads(m, [quadre(-2.5, 2.5, 0, 3.4, -6.5), ((-2.5, 3.4, -6.5), (2.5, 3.4, -6.5), (2.5, 3.4, zg), (-2.5, 3.4, zg)), ((-2.5, .03, zg), (2.5, .03, zg), (2.5, .03, -6.5), (-2.5, .03, -6.5))], 'matte', HX('#33261b') * .75, em=.03, ao=False, suau=SEC); fina(quads)(m, [quadre(x - .4, x + .4, .15, 2.1, -6.4) for x in (-1.5, 1.1)], 'matte', HX('#c98a4c'), em=.42); fina(quads)(m, [quadre(x - .15, x + .15, 2.15, 2.45, -2.4) for x in (-1.25, 1.25)], 'matte', HX('#ffc98a'), em=1.8); fina(quads)(m, [quadre(-2.45, 2.45, .92, 1.0, zp), quadre(-2.45, 2.45, .1, .17, zp)], 'matte', METALL); quads(m, [((-2.5, .03, zp + .3), (2.5, .03, zp + .3), (2.5, .03, zg), (-2.5, .03, zg))], 'matte', HX('#5b544b'), suau=SEC); return
    cos_(m, -2.57, -2.43, 0, h, zp - .07, zp + .07, cares='xXzZ', **k); cos_(m, -2.5, 2.5, h - .02, h + .12, zp - .06, zp + .06, 'matte', FUSTA, 'yYzZ'); cos_(m, -2.56, -2.44, h, PT - .5, zg + .02, zg + .14, cares='xXZ', **k)
    for s in (-1, 1):   # cartelas
        c = s * 2.43; P = [(c, h - .75), (c - s * .07, h - .42), (c - s * .28, h - .16), (c - s * .62, h - .02)]; Q = [(c, h - .5), (c, h - .02)]; fina(quads)(m, [((*P[i], zp), (*P[i + 1], zp), (c, h, zp), (c, h, zp)) if s < 0 else ((*P[i + 1], zp), (*P[i], zp), (c, h, zp), (c, h, zp)) for i in range(3)], 'matte', METALL)
    for y in (.98, .14): cos_(m, -2.45, 2.45, y - .025, y + .025, zp - .025, zp + .025, cares='yYzZ', **k)
    for i in range(4):   # aspas y barrotes
        a, b = -2.45 + i * 1.225, -2.45 + (i + 1) * 1.225; g = .016; cos_(m, b - .02, b + .02, .1, 1.0, zp - .02, zp + .02, cares='xXZ', **k) if i < 3 else 0
        fina(quads)(m, [((a, .16, zp), (a + 2 * g, .16, zp), (b, .96, zp), (b - 2 * g, .96, zp)), ((a, .96, zp), (b - 2 * g, .16, zp), (b, .16, zp), (a + 2 * g, .96, zp))], 'matte', METALL)
    quads(m, malla([[(x, .03, z) for x in (-2.5, 0, 2.5)] for z in (zp + .35, 1.4, zg)]), 'concrete', HX('#a49d92'), suau=SEC)   # suelo del porche: enlosado seco
    # galeria: montantes claros y, detras, sala en penumbra con el fondo calido
    for i in range(5): x = -2.5 + i * 1.25; cos_(m, x - .04, x + .04, 0, 3.55, zg - .05, zg + .05, 'matte', METALL * 1.25, 'xXZ')
    for y in (.45, 2.55): cos_(m, -2.5, 2.5, y - .035, y + .035, zg - .04, zg + .04, 'matte', METALL * 1.25, 'yYZ')
    quads(m, [quadre(-2.5, 2.5, 0, .45, zg - .02)], 'matte', FUSTA); z = -6.5; grad = lambda P: HX('#33261b') * (.3 + .7 * np.clip(P[:, 1] / 2.6, 0, 1) ** 1.5)[:, None]
    quads(m, malla([[(x, y, z) for x in (-2.5, 0, 2.5)] for y in (0, 1.3, 2.6, 3.4)]), 'matte', grad, em=.03, ao=False); fina(quads)(m, [quadre(x + a, x + a + .36, y0, y1, z + .04) for x in (-1.5, 1.1) for a in (-.42, .06) for y0, y1 in ((.15, 1.15), (1.23, 2.1))], 'matte', HX('#c98a4c'), em=.42); quads(m, [((-2.5, .04, zg), (2.5, .04, zg), (2.5, .04, z), (-2.5, .04, z))], 'planks', HX('#4a382b') * .6, em=.02, suau=SEC); quads(m, [((-2.5, 3.4, z), (2.5, 3.4, z), (2.5, 3.4, zg), (-2.5, 3.4, zg))], 'matte', HX('#4a3b2e'), em=.03)
    for x, q in ((-1.25, -2.4), (1.25, -2.4), (0, -4.4)):
        with m.at(x, 2.3, q): m.lathe([(.03, -.17), (.17, -.02), (.12, .13), (.02, .17)], 6, 'matte', sharp=3, col=HX('#ffc98a'), em=2.2)
        cos_(m, x - .012, x + .012, 2.45, 3.4, q - .012, q + .012, 'matte', FOSC, 'xZ')
    for x, q, c in ((-1.4, -3.2, '#3d2a1d'), (.7, -2.4, '#4a3324'), (1.7, -4.4, '#3a2618')): cos_(m, x - .45, x + .45, .7, .78, q - .45, q + .45, 'planks', HX(c), 'xXyzZ'); quads(m, [((x - .45, .78, q + .45), (x + .45, .78, q + .45), (x + .45, .78, q - .45), (x - .45, .78, q - .45))], 'planks', HX(c) * 1.6, suau=SEC); cos_(m, x - .05, x + .05, 0, .7, q - .05, q + .05, 'matte', FOSC, 'xXzZ')

# ---------------------------------------------------------------- ventanas sueltas
def vidre(m, P, x0, x1, y0, y1, z=.02):
    """Cristal con la habitacion simulada del material W; P: [(x, y)] en orden, uv 0..1 en el hueco."""
    P = np.array(P); n = len(P); m.raw('W', np.c_[P, np.full(n, z)], [(0, 0, 1)] * n, np.c_[(P[:, 0] - x0) / (x1 - x0), (P[:, 1] - y0) / (y1 - y0)], [[0, i, i + 1] for i in range(1, n - 1)], 0, ao=False)
def fulla(m, w, y0, y1, ys, files, t=.1, v=.06, arc=True, ampit=.12):
    """Marco blanco de dos hojas con cuarterones, enrasado en el muro. ys: arranque del arco (o None)."""
    n = 0 if ys is None else m.q(8, 4); H = [(-w, y0), (w, y0), (w, y1), (-w, y1)] if ys is None else [(-w, y0), (w, y0)] + [(w * math.cos(a), ys + w * math.sin(a)) for a in np.linspace(0, math.pi, n + 1)]
    c = A(0, (y0 + (ys if ys else y1)) / 2); e = lambda k: [(p[0] + k * np.sign(p[0]) * (abs(p[0]) > w * .99), p[1] - k) if p[1] <= y0 + 1e-6 else ((p[0] + k * np.sign(p[0]), p[1] + k) if ys is None else (p[0] * (w + k) / w, ys + (p[1] - ys) * (w + k) / w)) for p in H]
    O = e(t); k = len(H); b = 'matte'
    if m.lod:
        quads(m, [((*O[0], .08), (*O[1], .08), (*O[2], .08), (*O[-1], .08))], b, BLANC); ys and quads(m, [((*O[i], .08), (*O[i + 1], .08), (*O[-1 - (i - 2)], .08), (*O[-1 - (i - 2)], .08)) for i in range(2, k // 2 + 1)], b, BLANC)
        g, q, d = .065, w - .05, y0 + .05; a, c_ = (y1 - .05, y1 - .05) if ys is None else (ys + w * .25, ys + w * .92)   # marco algo mas ancho que el real: de lejos la ventana de Nuria se lee blanca
        for p in ([(-q, d), (-g, d), (-g, c_), (-q, a)], [(g, d), (q, d), (q, a), (g, c_)]): vidre(m, p, -w, w, y0, y1, .17)   # despegados: a 400 m la profundidad no distingue un centimetro
        return
    quads(m, [((*O[i], v), (*O[(i + 1) % k], v), (*H[(i + 1) % k], v), (*H[i], v)) for i in range(k)], b, BLANC); quads(m, [((*O[(i + 1) % k], v), (*O[i], v), (*O[i], 0), (*O[(i + 1) % k], 0))[::1] for i in range(k)], b, BLANC * .9)
    quads(m, [((*H[i], v), (*H[(i + 1) % k], v), (*H[(i + 1) % k], .015), (*H[i], .015)) for i in range(k)], b, BLANC * .8); g = .05; quads(m, [quadre(-g, g, y0, y1 - .02, .045)], b, BLANC)
    for i in range(1, files): y = y0 + (y1 - y0 if ys is None else ys - y0) * i / (files if ys is None else files - 1); quads(m, [quadre(-w, w, y - .022, y + .022, .04)], b, BLANC)
    if ampit: cos_(m, -w - t - .05, w + t + .05, y0 - t - .07, y0 - t, 0, ampit, 'concrete', GRANITC, 'xXyYZ')
    vidre(m, H if ys is None else H, -w, w, y0, y1)
def fr(m): fulla(m, .43, 1.0, 2.4, None, 3)
def fa(m): fulla(m, .43, 1.0, 2.4, 1.97, 3)
def fg(m): fulla(m, .92, .45, 2.75, 1.83, 3, .11)

# ---------------------------------------------------------------- muebles de la terraza
def fanal(m):
    """Farola de hierro con linterna cuadrada, gorro de nieve y cuello nevado al pie."""
    k = m.q(8, 5); C = HX('#2e3236'); m.lathe([(.16, 0), (.16, .5), (.09, .62), (.055, .8), (.045, 3.1), (.09, 3.16)], k, 'paintmetal', sharp=.6, col=C); m.box((0, 3.44, 0), (.3, .44, .3), 'gloss', ch=0, col=HX('#ffd9a0'), em=1.5)
    for s in (-1, 1):
        for t in (-1, 1): m.lod or m.box((s * .16, 3.44, t * .16), (.035, .5, .035), 'matte', ch=0, faces='xXzZ', col=C)
    m.lathe([(.29, 3.67), (.29, 3.72), (.07, 3.95)], 4, 'matte', sharp=.4, col=C, a0=math.pi / 4, a1=math.pi / 4 + TAU) if False else m.lathe([(.27, 3.67), (.27, 3.72), (.07, 3.92)], k, 'matte', sharp=.4, col=C)
    m.lathe([(.28, 3.72), (.27, 3.82), (.17, 3.98), (0, 4.04)], k, 'matte', sharp=3, col=NEUC); m.lathe([(.62, -.06), (.45, .1), (.2, .24), (.1, .27)], k, 'matte', sharp=3, col=NEUC)
def banc(m):
    """Banco de madera con un palmo de nieve en el asiento."""
    for s in (-1, 1): m.box((s * .72, .21, 0), (.1, .42, .44), 'planks', ch=0, col=FUSTAC); m.box((s * .72, .66, -.27), (.08, .56, .07), 'planks', ch=0, col=FUSTAC)
    m.box((0, .45, 0), (1.8, .06, .46), 'planks', ch=0, col=FUSTAC * 1.15)
    for y in ((.68, .86) if not m.lod else (.77,)): m.box((0, y, -.25 - (y - .6) * .16), (1.8, .13 if not m.lod else .3, .045), 'planks', ch=0, col=FUSTAC * 1.15)
    X, Z = np.linspace(-.9, .9, m.q(10, 4)), np.linspace(.26, -.24, m.q(6, 3)); P = np.array([[(x, 0, z) for x in X] for z in Z], float); k = np.minimum(1, np.minimum(.9 - abs(P[..., 0]), .25 - abs(P[..., 2] - .01)) / .12); P[..., 1] = .47 + .2 * np.sqrt(np.clip(k, 0, 1)) * (1 + .35 * ruido(P, .5, 3)); g = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); m.grid(P, 'matte', N=nrm(g), col=np.broadcast_to(NEUC, P.shape)); m.box((0, .97, -.31), (1.84, .1, .1), 'matte', ch=.03 if not m.lod else 0, col=NEUC)
def esquiera(m):
    """Esquiera que cierra el portico (4.7 m): dos barras sobre pies en aspa y esquis clavados de pie, con la punta curva."""
    k = m.q(6, 4); r = m.rng; C = [HX(c) for c in ('#c8392e', '#1f5f9a', '#e8b52c', '#2c2f33', '#2f8f5b', '#e9e7e0', '#d8652a', '#7a3f8f')]
    for y, z in ((.92, 0), (.34, .26), (.34, -.26)): m.rod((-2.3, y, z), (2.3, y, z), .03, k, 'matte', caps=False, col=METALL)
    for x in (-2.1, 0, 2.1):
        for s in (-1, 1): m.rod((x, 0, s * .36), (x, .95, 0), .028, k, 'matte', caps=False, col=METALL)
    for i in range(m.q(13, 7)):
        x = -2.0 + 4.0 * (i + .5) / m.q(13, 7) + r.uniform(-.07, .07); c = C[int(r.integers(len(C)))]; h = r.uniform(1.55, 1.85); g = r.uniform(-.06, .06)
        for e in ((-.055, .055) if not m.lod else (0,)):
            P = [(x + e, 0, .05), (x + e + g * .5, h * .55, .03), (x + e + g, h - .16, .05), (x + e + g * 1.1, h, .13)]; w = .042 if not m.lod else .09
            for z, sg in ((.012, 1), (-.012, -1)): quads(m, [tuple(A(*p) + A(q * w, 0, z) for p, q in (((a, -1), (a, 1), (b, 1), (b, -1)) if sg > 0 else ((a, 1), (a, -1), (b, -1), (b, 1)))) for a, b in zip(P[:-1], P[1:])], 'gloss', c)
    P = [(-2.35, -.03, .5), (2.35, -.03, .5)]; X = np.linspace(-2.4, 2.4, m.q(12, 5)); Z = np.linspace(.52, -.52, m.q(5, 3)); P = np.array([[(x, 0, z) for x in X] for z in Z], float); P[..., 1] = -.03 + .2 * np.cos(P[..., 2] / .52 * HP) * np.clip((2.4 - abs(P[..., 0])) * 3, 0, 1) * (1 + .5 * ruido(P, .7, 21)); g_ = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); m.grid(P, 'matte', N=nrm(g_), col=np.broadcast_to(NEUC, P.shape))
def cami(m):
    """Tramo de camino (2.4 x 1.9 m): nieve prensada y gris, con el borde hundido en la nieve. El dibujo se repite en z para que los tramos empalmen; se inclina con la ladera (cae)."""
    X, Z = np.linspace(-1.2, 1.2, m.q(12, 6)), np.linspace(1.0, -1.0, m.q(9, 4)); P = np.array([[(x, 0, z) for x in X] for z in Z], float); f = P[..., 2] * math.pi
    v = .12 * np.sin(f + 1) + .05 * np.sin(2 * f); k = np.clip((1.05 - abs(P[..., 0] - v)) / .45, 0, 1); k = k * k * (3 - 2 * k); r = np.exp(-((abs(P[..., 0] - v) - .3) / .2) ** 2)   # dos roderas de pisadas
    P[..., 1] = .05 * k - .11 * (1 - k) - .018 * r; t = np.clip(k * (.5 + .3 * r + .1 * np.sin(f + 4 * P[..., 0]) * np.cos(3 * P[..., 0])), 0, 1)[..., None]
    m.grid(P, 'matte', N=nrm(A(0, 1, 0) * (1 - t) + SEC * t), col=HX('#bab8b6') * t + HX('#e9eef4') * (1 - t), uv=P[..., [0, 2]] / 2.5)
def munt(m):
    """Monton de nieve apartada con la pala."""
    k, n = m.q(16, 8), m.q(6, 3); T, Q = np.linspace(TAU, 0, k + 1), np.linspace(0, 1, n + 1); P = np.array([[((1.35 * q) * math.cos(t), 0, 1.1 * q * math.sin(t)) for t in T] for q in Q[::-1]]); q = np.broadcast_to(Q[::-1][:, None], P.shape[:2]); P[..., 1] = .7 * np.cos(np.clip(q, 0, 1) * HP) ** 1.2 - .1 * q; P += np.stack([.2 * ruido(P, 1.1, 5) * q, .13 * ruido(P, .8, 9) * (1 - q ** 3), .2 * ruido(P, 1.1, 13) * q], -1); P[:, -1] = P[:, 0]; g = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); g[-1] = (0, 1, 0); m.grid(P, 'matte', N=nrm(g), col=np.broadcast_to(NEUC, P.shape))

MODELS = dict(nu_cos=(cos, 2), nu_ala_o=(ala_o, 2), nu_ala_e=(ala_e, 2), nu_esgl=(esgl, 2), nu_nau=(nau, 2), nu_porxo=(porxo, 2), nu_tram=(tram, 2), nu_fr=(fr, 2), nu_fa=(fa, 2), nu_fg=(fg, 2), ne_fanal=(fanal, 2), ne_banc=(banc, 2), ne_munt=(munt, 2), ne_esquiera_p=(esquiera, 2), ne_cami=(cami, 2))
_r = dict(ao_dist=3.2, ao_min=.2, rays=24); AO = {k: dict(_r) for k in MODELS}
for k in ('nu_fr', 'nu_fa', 'nu_fg'): AO[k] = dict(ao_dist=.6, ao_min=.5, rays=16)
AO['nu_ala_e'].update(ground=False); AO['nu_ala_o'].update(ground=False)
