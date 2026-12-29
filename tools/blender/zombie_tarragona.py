"""Zombis de Tarragona: legionari, centurio, gladiador, senador, casteller y auriga. Gente disfrazada (reconstruccion de fin de semana), mismo escultor y
misma piel que los demas (zombie_tipos.py). El escudo va rigido en el antebrazo izquierdo y el pilum, el tridente y la vara en la mano derecha: sus marcos en
reposo salen de invertir la postura del ciclo donde han de quedar bien (marxa, testudo y esgrima en zombies/anim.js)."""
import numpy as np
from zombie_sdf import *
from zombie_tipos import *
from zombie_tipos import _R, FOLD, MIR
from zombie_montserrat import D, N_, Q, MX, base, liso
from zombie_nuria import frente, SALIDA, casc

ROPA = {CL1: liso(.0082), CL2: liso(.0088, .9, 11), CL3: liso(.005, 1, 17)}
LLISCA = lambda *h: dict(half=list(h), llisca=True)
M3 = lambda x, y, z: np.stack([V(*x), V(*y), V(*z)], 1)
ESCUT = V(.572, 1.073, -.188), M3((-.356, .856, -.375), (.271, .478, .835), (.894, .196, -.402))      # columnas: ancho, alto y frente del escudo
PILUM = V(-.590, .983, -.014), M3((.618, -.680, .395), (-.369, .193, .909), (-.694, -.708, -.132))    # columna Y: a lo largo del asta
TRIDENT = V(-.600, 1.016, .021), M3((-.395, .557, -.730), (-.754, .257, .605), (.525, .789, .319))
VARA = PILUM


# ================================================================ piezas comunes
def tunica(z, y0=.56, off=.020, sl=.62, vol=1.0, mat=CL1):
    """Tunica corta: cuerpo, mangas y falda con vuelo (zona SKIRT: sigue los muslos)."""
    shirt(z, off=off, y0=.90, sl=sl, mat=mat); w = z.w; b = z.belly; n = 14
    lo = loft((0, y0, 0), (0, 1.06, 0), [0, .45, .85, 1], np.array([.235 * vol, .212 * vol, .185, .165]) * w + b * .04, np.array([.175 * vol, .155 * vol, .125, .110]) + b * .10, np.array([.175 * vol, .160 * vol, .130, .110]), rr=.008)
    z.m.trim(lo, TORSO, y0, 1.0); z.m.add(lo, mat, SKIRT, .010)


def sandalies(z, mitjo=True):
    """Sandalias de tiras. mitjo: calcetin blanco de turista, que es lo que delata que el disfraz es alquilado."""
    A = z.J['foot']; z.flipflops(LEATHER, LEATHER)
    if mitjo: z.m.wear(fn(lambda p: np.maximum(p[:, 1] - .265, -p[:, 1] - .1), (-.3, -.05, -.3), (.3, .28, .35)), SOCK, t=.0055, soft=.002, only=[SKIN])
    for i, (y, r) in enumerate(((.108, .047), (.155, .045), (.205, .050))): z.sym(torus(V(A[0], y, A[2] + .004), r, .0075, rot(x=(9, -7, 8)[i]), 1.0, 1.08, 1.5), LEATHER, LEGL, .001)


def cuirassa(z, off=.0):
    """Lorica segmentata: tubo de chapas (los aros, en BANDES) y hombreras."""
    m, w = z.m, z.w; mu = z.muscle
    lo = loft((0, .965, 0), (0, 1.455, 0), [0, .3, .62, .86, 1], np.array([.196, .190, .208, .196, .120]) * w + mu * .02 + off, np.array([.142, .138, .152, .122, .080]) + mu * .014 + off, np.array([.146, .134, .140, .128, .085]) + off, rr=.010)
    m.trim(lo, TORSO, .97, 1.43); m.add(lo, METAL, TORSO, .004); S = z.J['uarm']
    for i in range(4): t = -.045 + i * .037; z.sym(torus(S + D * t + V(.004, .012 - i * .002, 0), (.074 + .003 * i) * z.limb + mu * .012, .017, base(N_, D, Q), 1.0, 1.10, 1.0 if i else 1.4), METAL, ARML if i > 1 else TORSO, .005)
    for s in (1, -1): m.add(box((s * .055, 1.425, .108), (.017, .030, .007), .004, rot(x=-24)), CREAM, TORSO, .001)      # hebillas doradas


def BANDES(p):
    """Aros de la coraza: canto redondeado cada 5,2 cm, solo en el pecho."""
    m = (np.abs(p[:, 0]) < .235) & (p[:, 1] > .955) & (p[:, 1] < 1.40); return np.where(m, np.abs(np.sin((p[:, 1] - .965) / .052 * np.pi)) ** .5 * .0075 - .005, 0) + fbm(p, 14, 2, 3) * .0016


def cinturo(z, tires=5):
    m = z.m; m.add(torus((0, .972, 0), .198 * z.w, .016, None, 1.0, .74, 1.9), LEATHER, TORSO, .003); m.add(box((0, .972, .152 + z.belly * .1), (.030, .024, .008), .005), CREAM, TORSO, .001)
    for i in range(tires): x = (i - (tires - 1) / 2) * .036; m.add(box((x, .845, .176 + z.belly * .06), (.0125, .118, .0055), .003, rot(x=5)), LEATHER, SKIRT, .001); m.add(ell((x, .730, .188 + z.belly * .06), (.015, .019, .009)), CREAM, SKIRT, .001)


def galea(z, a, tag, mat=METAL, cresta=None):
    """Casco romano sobre el modelo `a` (el cuerpo o un accesorio): cascara, visera de cejas, cubrenuca y carrilleras. cresta: 'llarg' (de delante a atras) o 'ample' (de lado a lado)."""
    g = z.hs; C = z.C + V(0, .038, -.010) * g; r = V(.104, .110, .128); P = lambda x, y, w: z.C + V(x, y, w) * g
    f = lambda p: (lambda v: np.maximum(np.maximum((np.sqrt((v / r * v / r).sum(1)) - 1) * r.min(), -((np.sqrt((v / (r - .007) * v / (r - .007)).sum(1)) - 1) * r.min())), .004 - v[:, 1] - np.clip(.03 - v[:, 2], 0, .10) * .75))((p - C) / g) * g * .85
    a.add(fn(f, C - .24, C + .24), mat, tag, 0); a.add(torus(C + V(0, .004, .010) * g, .108 * g, .0075 * g, rot(x=-6), 1.0, 1.20, 1.4), CREAM, tag, .002)
    a.add(fn(lambda p: (lambda v: np.maximum(np.maximum((np.sqrt((v[:, 0] / .125) ** 2 + ((v[:, 2] + .085) / .100) ** 2) - 1) * .1, v[:, 2] + .070), np.abs(v[:, 1] + .070 - (v[:, 2] + .085) * .45) - .006))((p - C) / g) * g * .8, C - .26, C + .20), mat, tag, .008)
    for s in (1, -1): a.add(ell(P(s * .084, -.052, .030), V(.010, .060, .040) * g, rot(y=s * 14, z=-s * 9)), mat, tag, .004); a.add(ell(P(s * .078, -.098, .046), V(.009, .026, .026) * g, rot(y=s * 20, z=-s * 14)), mat, tag, .006)
    if cresta:
        t = C + V(0, .110, 0) * g; a.add(cap(t - V(0, .01, 0), t + V(0, .030, 0) * g, .011 * g, .014 * g), CREAM, tag, .003); q = (lambda v: v) if cresta == 'llarg' else (lambda v: np.stack([v[:, 2], v[:, 1], v[:, 0]], 1))
        ra, rb, ex = (.118, .192, .82) if cresta == 'llarg' else (.112, .205, 1.0)
        def pel(p):
            v = q((p - C) / g); l = np.hypot(v[:, 2] * ex, v[:, 1]); an = np.arctan2(v[:, 2] * ex, v[:, 1]); l = l - np.sin(an * 62) * .0035 - np.sin(an * 23 + 1) * .004; return np.maximum(np.maximum(ra - l, l - rb), np.maximum(np.abs(v[:, 0]) - .017 - .008 * (l - ra) / .08, np.abs(an) - 1.45)) * g * .75
        a.add(fn(pel, C - .30, C + .30), RUB2, tag, 0)


def escut(z):
    """Scutum curvo: 66 x 102 cm, canto y umbo de laton. Marco propio: q = (ancho, alto, frente)."""
    a = Model(); c, R = ESCUT; q = lambda p: (p - c) @ R; z.escut = q
    def f(p): v = q(p); w = v[:, 2] + .62 * v[:, 0] ** 2; e = np.sqrt(np.maximum(np.abs(v[:, 0]) - .30, 0) ** 2 + np.maximum(np.abs(v[:, 1]) - .48, 0) ** 2) - .03; return np.maximum(np.abs(w) - .0125, np.maximum(e, np.maximum(np.abs(v[:, 0]) - .33, np.abs(v[:, 1]) - .51))) * .75
    def vora(p): v = q(p); w = v[:, 2] + .62 * v[:, 0] ** 2; e = np.maximum(np.abs(v[:, 0]) - .325, np.abs(v[:, 1]) - .505); return (np.sqrt(e ** 2 + w ** 2) - .0165) * .75
    a.add(fn(f, c - .66, c + .66), FOAM, ACCA, 0); a.add(fn(vora, c - .66, c + .66), CREAM, ACCA, .001); a.add(ell(c + R @ V(0, 0, .012), (.088, .088, .050), R), CREAM, ACCA, .006); a.add(ell(c + R @ V(0, 0, .040), (.045, .045, .046), R), METAL, ACCA, .006)
    a.add(cap(c + R @ V(-.13, .02, -.040), c + R @ V(.13, -.02, -.040), .011), LEATHER, ACCA, .004); return a


def asta(marc, l0, l1, r=.013, mat=WOOD, punta=None):
    """Palo a lo largo de la columna Y de su marco, con la punta que toque."""
    a = Model(); c, R = marc; y = R[:, 1]; at = lambda x, k, w=0: c + R @ V(x, k, w); a.add(cap(at(0, l0), at(0, l1), r), mat, ACCB, 0)
    if punta == 'pilum': a.add(cap(at(0, l1), at(0, l1 + .46), .0085, .0075), METAL, ACCB, .004); a.add(ell(at(0, l1 + .48), (.014, .050, .014), R), METAL, ACCB, .002); a.add(ell(at(0, l1 + .01), (.026, .036, .026), R), LEATHER, ACCB, .004)
    if punta == 'trident':
        a.add(cap(at(-.115, l1), at(.115, l1), .015), CREAM, ACCB, .003); a.add(ell(at(0, l1), (.030, .030, .026), R), CREAM, ACCB, .004)
        for x in (-.115, 0, .115): a.add(cap(at(x, l1), at(x, l1 + (.30 if x else .36)), .0135, .0085), CREAM, ACCB, .003); a.add(ell(at(x, l1 + (.30 if x else .36)), (.026, .040, .011), R), CREAM, ACCB, .002)
    return a


def capa(z, y1=.42):
    """Capa por la espalda, prendida en los hombros."""
    m = z.m; f = lambda p: (lambda w, u: np.maximum(np.maximum(np.abs(p[:, 2] + .150 + (1.44 - p[:, 1]) * .115 + np.sin(p[:, 0] * 46 + noise(p * V(1, .3, 1), 5) * 2) * .012 * u - .34 * p[:, 0] ** 2 * (1 - u * .6)) - .009, np.abs(p[:, 0]) - w), np.maximum(y1 - p[:, 1] + np.sin(p[:, 0] * 31) * .010, p[:, 1] - 1.455)))(.195 + .085 * np.clip((1.40 - p[:, 1]) / .9, 0, 1), np.clip((1.40 - p[:, 1]) / .9, 0, 1)) * .7
    m.add(fn(f, (-.36, y1 - .03, -.46), (.36, 1.48, .10)), CL3, SKIRT, .003); z.sym(chain([(.175, 1.440, -.115), (.180, 1.480, -.02), (.140, 1.455, .085)], [.030, .032, .024]), CL3, TORSO, .010); z.sym(ell((.138, 1.450, .102), (.026, .026, .012)), CREAM, TORSO, .001)


# ================================================================ pintura comun
def comuns(k, cuir='#6b3c1c', or_='#d9a326', ferro='#aeb4b8', fusta='#8a5a2c'):
    H, n1, n2, put, M = k.H, k.n1, k.n2, k.put, k.M
    put(M == LEATHER, H(cuir) * (1 + n2 * .28 + k.cav * .4)[:, None], .62); put(M == CREAM, H(or_) * (1 + n2 * .16 + k.cav * .5)[:, None], .30); put(M == METAL, H(ferro) * (1 + n2 * .16 + np.clip(k.cav, -.7, .4) * .9)[:, None], .30 + np.clip(n1, 0, 1) * .25)
    put(M == WOOD, H(fusta) * (1 + noise(k.p * V(8, 1, 8), 30, 3) * .22)[:, None], .72); put(M == SOCK, H('#eef0ea') * k.fold, .92); m = (M == SOCK) & ((np.abs(k.p[:, 1] - .238) < .008) | (np.abs(k.p[:, 1] - .214) < .006)); put(m, H('#d01c24') * k.fold, .92)


def pinta_escut(k, fons='#c4141c', ala='#f6c21c', raig='#f4f1e4'):
    """Rojo con alas y rayos amarillos, legible a 80 m; por detras, madera y el sello del alquiler."""
    H = k.H; m = (k.M == FOAM) & (k.G == ACCA); v = k.z.escut(k.p); x, y = np.abs(v[:, 0]), np.abs(v[:, 1]); t = np.repeat(H(fons)[None], len(v), 0)
    t[(np.abs(y - .20 - x * .55) < .028) & (x > .03) & (x < .27)] = H(ala); t[(np.abs(y - .13 - x * .42) < .020) & (x > .09) & (x < .27)] = H(ala); t[(x < .013) & (y < .43)] = H(raig); t[(np.abs(x - .020 - .020 * np.sign(np.sin(y * 42))) < .010) & (y > .11) & (y < .44)] = H(raig)
    t[(x > .285) | (y > .465)] = H('#7a0b12'); t *= (1 + k.n2 * .10 - sstep(.28, .5, fbm(k.p, 26, 3, 5)) * .35)[:, None]; k.put(m, t, .50); k.put(m & (k.n @ ESCUT[1][:, 2] < -.2), H('#9a6a36') * (1 + k.n2 * .2)[:, None], .8)


# ================================================================ legionari
def legionari():
    """Legionario de reconstruccion: scutum rojo, casco con cepillo y calcetines blancos con sandalias."""
    z = Z('legionari', w=1.0, limb=1.0, leg=1.0, muscle=.3, scale=1.0, hs=1.10, skin='#8f9a70', neck=1.0, pelo='#3a2a1c', pinta=pinta_legionari, disp={**ROPA, METAL: BANDES}, malla=(5400, 620, 260), uvs=(.80, .55), lods=((1400, 170, 90), (300, 48, 28)), mugre=.6)
    m, J = z.m, z.J; z.body(); z.head(open=.034, nose=1.15, eyeR=1.05, jawW=1.05, ears=False); z.salida = SALIDA; z.abre = True
    tunica(z); cuirassa(z); cinturo(z); sandalies(z); galea(z, m, HEAD, cresta='llarg')
    m.add(chain([(.085, 1.475, .055), (.03, 1.452, .098), (-.05, 1.462, .092), (-.095, 1.485, .03), (-.06, 1.50, -.07), (.06, 1.50, -.07), (.085, 1.475, .055)], .022), CL3, TORSO, .010)      # pañuelo
    z.wound((.130, .690, .150), (.060, .070, .050)); z.wound(J['uarm'] * MX + D * MX * .24 + V(-.02, .03, .034), (.032, .050, .032), [(J['uarm'] * MX + D * MX * .18, J['uarm'] * MX + D * MX * .30, .013)])
    z.accA = (escut(z), 'farmL', LLISCA(.33, .06, .51)); z.accB = (asta(PILUM, -.62, .42, .0145, WOOD, 'pilum'), 'handR'); return z


def pinta_legionari(k):
    comuns(k); H, M, fold = k.H, k.M, k.fold; k.put(M == CL1, H('#b3151c') * fold, .86, .5); k.put((M == CL1) & (np.abs(k.p[:, 1] - .585) < .010), H('#f0c23a') * fold, .8, .5); k.put(M == CL3, H('#e8b81e') * fold, .88); k.put(M == RUB2, H('#e01219') * (1 + k.n3 * .35 + k.cav * .6)[:, None], .8); pinta_escut(k)


# ================================================================ centurio
def centurio():
    """El que manda: cresta de lado a lado, capa roja, coraza dorada, barriga y la vara de sarmiento. Marcha de espaldas, gritando."""
    z = Z('centurio', w=1.08, belly=.42, limb=1.06, leg=1.03, muscle=.4, sw=.196, scale=1.07, hs=1.12, skin='#a07a52', neck=1.15, pelo='#8a8a84', pinta=pinta_centurio, disp={**ROPA, METAL: BANDES}, malla=(6000, 900, 180), uvs=(.80, .55), lods=((1420, 200, 50), (310, 60, 20)), mugre=.4)
    m, J = z.m, z.J; z.body(); z.head(open=.046, fat=.7, nose=1.3, eyeR=1.10, jawW=1.15, brow=1.3, ears=False); z.salida = SALIDA; z.abre = True
    tunica(z, y0=.54, vol=1.06); cuirassa(z, off=z.belly * .055); cinturo(z, 7); sandalies(z); capa(z); a = Model(); galea(z, a, ACCA, cresta='ample')
    for x, y in ((-.07, 1.30), (.07, 1.30), (0, 1.205), (-.095, 1.19), (.095, 1.19)): m.add(ell((x, y, frente(z, x, y, .004)), (.034, .034, .010)), CREAM, TORSO, .002)      # faleras
    for i in range(9): r = _R(i + 340); m.add(ell(z.C + V((r[0] - .5) * .05, -.056 + r[1] * .006, .104) * z.hs, (.016, .011, .010)), HAIR, HEAD, .004)
    z.wound((.150, .650, .110), (.050, .060, .040)); z.accA = (a, 'head'); z.accB = (asta(VARA, -.14, .72, .0175, WOOD), 'handR'); return z


def pinta_centurio(k):
    comuns(k, ferro='#d8a02a', or_='#f2d060'); H, M, fold = k.H, k.M, k.fold; k.put(M == CL1, H('#f0e8d2') * fold, .86, .5); k.put((M == CL1) & (np.abs(k.p[:, 1] - .570) < .014), H('#a01218') * fold, .8, .5); k.put(M == CL3, H('#c01018') * fold, .84); k.put(M == RUB2, H('#f01820') * (1 + k.n3 * .35 + k.cav * .6)[:, None], .8)


# ================================================================ gladiador
def gladiador():
    """Pecho al aire, yelmo dorado de ala ancha con rejilla, manica acolchada y tridente."""
    z = Z('gladiador', w=1.08, limb=1.12, leg=1.05, muscle=1.0, sw=.205, scale=1.05, hs=1.06, skin='#7f9c62', neck=1.3, pelo='#2a1c14', pinta=pinta_gladiador, disp=ROPA, malla=(5600, 900, 420), uvs=(.80, .60), lods=((1400, 220, 120), (300, 70, 40)), mugre=.5)
    m, J = z.m, z.J; z.body(); z.head(open=.034, nose=1.0, eyeR=1.0, jawW=1.1, ears=False); z.salida = SALIDA; z.abre = True; g = z.hs
    lo = loft((0, .70, 0), (0, 1.00, 0), [0, .5, 1], np.array([.215, .205, .185]) * z.w, [.150, .140, .125], [.150, .148, .130], rr=.012); m.trim(lo, TORSO, .72, .99); m.add(lo, CL1, SKIRT, .008); m.add(box((0, .70, .150), (.085, .150, .010), .008, rot(x=4)), CL1, SKIRT, .006)
    m.add(torus((0, .985, 0), .192 * z.w, .021, None, 1.0, .73, 2.6), CREAM, TORSO, .003); m.add(ell((0, .985, .160), (.050, .042, .016)), METAL, TORSO, .002)
    S = J['uarm'] * MX; d = D * MX
    for i in range(8): m.add(torus(S + d * (.03 + i * .062), .066 - i * .0032 + (.004 if i < 3 else 0), .021, base(N_ * MX, d, Q), 1.0, 1.05, 1.3), CL2, ARMR, .006)      # manica
    m.add(ell(S + V(-.004, .030, 0), (.090, .062, .094), rot(z=-30)), CREAM, TORSO, .004); sandalies(z, False); z.sym(loft(V(.118, .135, -.012), V(.112, .50, .012), [0, .3, .75, 1], [.044, .056, .064, .062], [.052, .060, .068, .074], [.010, .012, .014, .014], rr=.010), CREAM, LEGL, .004)      # grebas
    a = Model(); C = z.C + V(0, .036, .0) * g; r = V(.112, .118, .132); q = lambda p: (p - C) / g
    f = lambda p: (lambda v: np.maximum(np.maximum((np.sqrt((v / r * v / r).sum(1)) - 1) * r.min(), -((np.sqrt((v / (r - .008) * v / (r - .008)).sum(1)) - 1) * r.min())), -v[:, 1] - .150 + np.clip(v[:, 2], 0, .2) * .1))(q(p)) * g * .85
    a.add(fn(f, C - .26, C + .26), CREAM, ACCA, 0); a.add(ell(C + V(0, .012, .006) * g, V(.205, .012, .225) * g), CREAM, ACCA, .010)      # ala
    for sx in (1, -1): a.sub(ell(C + V(sx * .045, -.050, .118) * g, V(.033, .028, .040) * g), DARK, .003)
    for sx in (1, -1):
        for i in (-1, 0, 1): x = sx * .045 + i * .016; zz = .128 * np.sqrt(1 - (x / .112) ** 2 - .18) + .002; a.add(cap(C + V(x, -.022, zz) * g, C + V(x, -.080, zz - .010) * g, .0040 * g), METAL, ACCA, .001)
    a.add(fn(lambda p: (lambda v: np.maximum(np.maximum(.108 - np.hypot(v[:, 1], v[:, 2] * .9), np.hypot(v[:, 1], v[:, 2] * .9) - .215 + np.sin(np.arctan2(v[:, 2], v[:, 1]) * 40) * .005), np.maximum(np.abs(v[:, 0]) - .014, np.abs(np.arctan2(v[:, 2], v[:, 1])) - 1.35)))(q(p)) * g * .75, C - .28, C + .28), RUB2, ACCA, 0)
    z.wound((-.09, 1.20, .115), (.050, .070, .045), [((-.15, 1.215, .06), (-.03, 1.21, .13), .009), ((-.15, 1.175, .06), (-.03, 1.17, .13), .009)]); z.wound((.150, .700, .080), (.045, .070, .040))
    z.accA = (a, 'head'); z.accB = (asta(TRIDENT, -.52, .52, .0165, WOOD, 'trident'), 'handR'); return z


def pinta_gladiador(k):
    comuns(k, or_='#e8a91c', ferro='#c8ccd0'); H, M, fold = k.H, k.M, k.fold; k.put(M == CL1, H('#1f56c8') * fold, .84, .5); k.put((M == CL1) & (np.abs(k.p[:, 0]) > .055) & (np.abs(k.p[:, 0]) < .072) & (k.p[:, 2] > .13), H('#f4d23a') * fold, .84, .5)
    k.put(M == CL2, H('#e9dcc0') * fold, .9); k.put(M == RUB2, H('#20a0ff') * (1 + k.n3 * .3 + k.cav * .6)[:, None], .8)


# ================================================================ senador
def senador():
    """Toga blanca con franja morada hasta los tobillos, corona de laurel dorado, barriga, chanclas y un racimo de uva."""
    z = Z('senador', w=1.06, belly=.62, limb=1.0, leg=1.0, scale=1.0, hs=1.14, skin='#a8a184', neck=1.05, pelo='#d8d4c8', pinta=pinta_senador, disp={**ROPA, CL1: liso(.0115, .85, 5), CL2: liso(.0115, .85, 9)}, malla=(6200, 420, 420), uvs=(.70, .60), lods=((1450, 110, 120), (310, 40, 40)), mugre=.35)
    m, J = z.m, z.J; z.body(); z.head(open=.030, fat=1.0, nose=1.35, eyeR=1.15, jawW=1.05); z.salida = SALIDA; z.abre = True; g = z.hs; P = lambda x, y, w: z.C + V(x, y, w) * g
    tunica(z, y0=.16, vol=1.02, sl=.70)
    # vuelta de la toga: del hombro izquierdo a la cadera derecha, y el brazo izquierdo cargado
    for i, (r, y) in enumerate(((.040, 0), (.046, -.075), (.044, -.150))): m.add(chain([(.150, 1.475 + y * .15, -.045), (.130, 1.420 + y * .5, .115), (.020, 1.235 + y, .185 + z.belly * .075), (-.130, 1.060 + y, .160 + z.belly * .03), (-.200, .985 + y, .010), (-.120, 1.02 + y, -.150), (.040, 1.190 + y, -.165), (.150, 1.400 + y * .5, -.120)], r), CL2 if i == 0 else CL1, SKIRT, .020)
    z.flipflops(RUB2); m.add(ell(P(0, .012, -.050), V(.090, .050, .072) * g), HAIR, HEAD, .010)
    a = Model()
    for s in (1, -1):
        for i in range(8): an = np.radians(20 + i * 20); c = P(s * np.sin(an) * .096, .060 - .012 * i * .5, np.cos(an) * .116 - .010); a.add(ell(c, V(.010, .030, .017) * g, rot(y=s * np.degrees(an), x=-28, z=-s * 34)), CREAM, ACCA, .001)
    a.add(torus(P(0, .040, -.008), .096 * g, .0065 * g, rot(x=10), 1.0, 1.19), CREAM, ACCA, .001)
    b = Model(); h = J['hand'] * MX + D * MX * .10 + N_ * MX * .035; u = nrm(Q * F(.55) + D * MX * F(.84)); b.add(cap(h - u * .05, h + u * .03, .008), LEATHER, ACCB, 0)
    for i in range(26): r = _R(i + 220); t = i / 25; w = .062 * np.sin(np.pi * min(1, .25 + t * .75)); an = i * 2.4; e1, e2 = N_ * MX, nrm(np.cross(u, N_ * MX)); b.add(ell(h + u * (.03 + t * .20) + (e1 * np.cos(an) + e2 * np.sin(an)) * w * (.6 + .4 * r[0]), .024), RUBBER, ACCB, .002)
    z.wound((-.06, 1.33, .13), (.05, .05, .04)); z.accA = (a, 'head'); z.accB = (b, 'handR'); return z


def pinta_senador(k):
    comuns(k, or_='#f0b820'); H, M, fold, p = k.H, k.M, k.fold, k.p; k.put(M == CL1, H('#f7f3e8') * fold, .88, .5); k.put((M == CL1) & (p[:, 1] < .235) & (p[:, 1] > .175) & (k.G == SKIRT), H('#8a1c7c') * fold, .86, .5); k.put(M == CL2, H('#8a1c7c') * fold, .86, .5); k.put(M == RUB2, H('#22b8d8') * 1.0, .4); k.put(M == RUBBER, H('#5a1f86') * (1 + k.n2 * .25 + k.cav * .5)[:, None], .22)


# ================================================================ casteller
def casteller():
    """Camisa de flores (ninguna colla la lleva asi: es la colla dels guiris), pantalon blanco, faixa negra que se le deshace, pañuelo de topos y alpargatas."""
    z = Z('casteller', w=1.02, belly=.12, limb=1.04, leg=1.0, muscle=.25, sw=.188, scale=1.0, hs=1.11, skin='#93a06e', neck=1.05, pelo='#2c2018', pinta=pinta_casteller, disp=ROPA, malla=(6100, 420, 60), uvs=(.80, .6), lods=((1450, 110, 30), (320, 40, 10)), mugre=.35)
    m, J = z.m, z.J; z.body(feet=False); z.head(open=.030, nose=1.1, eyeR=1.15, jawW=1.05); z.salida = SALIDA; z.abre = True; g = z.hs; P = lambda x, y, w: z.C + V(x, y, w) * g
    shirt(z, off=.022, y0=.94, sl=1.10); shorts(z, y1=.13, flare=1.0, off=.014, top=1.02); z.shoes(FOAM, STRAW)
    lo = loft((0, .925, 0), (0, 1.165, 0), [0, .25, .7, 1], np.array([.204, .212, .206, .196]), [.146, .154, .148, .138], [.152, .158, .146, .134], rr=.016); m.add(lo, CL3, TORSO, .003)
    for s in (1, -1): m.add(cap((s * .064, 1.474, .058), (s * .018, 1.436, .102), .016, .010), CL1, TORSO, .006)
    # pañuelo en la cabeza, con el nudo detras
    f = lambda p: (lambda v: np.maximum((np.sqrt((v / V(.091, .100, .113) * v / V(.091, .100, .113)).sum(1)) - 1) * .09, .010 - v[:, 1] - np.clip(.05 - v[:, 2], 0, .1) * .55))((p - P(0, .034, -.012)) / g) * g * .85
    m.add(fn(f, z.C - .2, z.C + .24), CL2, HEAD, .002); m.add(ell(P(0, -.010, -.128), V(.024, .018, .018) * g), CL2, HEAD, .004); z.sym(chain([P(.006, -.010, -.128), P(.030, -.045, -.150), P(.040, -.090, -.146)], np.array([.012, .017, .010]) * g), CL2, HEAD, .003)
    a = Model(); a.add(fn(lambda p: np.maximum(np.maximum(np.abs(p[:, 2] + .185 + np.sin(p[:, 1] * 11) * .035) - .008, np.abs(p[:, 0] + .10 + np.sin(p[:, 1] * 7) * .02) - .060), np.maximum(.26 - p[:, 1], p[:, 1] - 1.05)) * .7, (-.22, .24, -.26), (.02, 1.07, -.10)), CL3, ACCA, 0)
    z.wound((.150, .620, .060), (.050, .070, .045)); z.wound(J['farm'] + D * .10 + V(.020, .024, .026), (.030, .045, .030)); z.accA = (a, 'hips', LLISCA(.07, .03, .40)); return z


def pinta_casteller(k):
    comuns(k); H, M, fold, p = k.H, k.M, k.fold, k.p; k.put(M == CL1, flowers(k.uv / .150, H('#c4f01c'), [H('#ff2f8e'), H('#ff2f8e'), H('#ff8a1c')], [H('#4fb81c'), H('#8fd81c')], H('#fff6c0'), 11, .44, 5) * fold, .85, .5); k.put(M == CL2, H('#f4f1e6') * fold, .88, .5); k.put(M == CL3, H('#121216') * k.fold * (1 + .5 * (np.abs(np.sin(p[:, 1] * 150)) < .16))[:, None], .85); m = (M == CL2) & (k.G == HEAD)
    L = k.L * 34; o = np.hypot((L[:, 0] + L[:, 1]) % 1.6 - .8, (L[:, 1] - L[:, 0] + L[:, 2] * 1.2) % 1.6 - .8) < .36; t = np.repeat(H('#e0121c')[None], len(p), 0); t[o] = H('#ffffff'); k.put(m, t * fold, .85); k.put(M == FOAM, H('#f2f0e8') * fold, .9); k.put(M == STRAW, H('#c89a50') * (1 + k.n2 * .2)[:, None], .9)


# ================================================================ auriga
RODA_Y, RODA_R = .420, .420                                                       # 2,64 m de perimetro: una vuelta por ciclo (dist 2,7)


def auriga():
    """Carro de cartero: el corre por dentro del carro sin suelo, y los dos caballos son de carton con faldon, como los cavallets de las fiestas. Color de equipo por tinte."""
    z = Z('auriga', w=1.0, limb=1.02, leg=1.0, muscle=.4, scale=1.0, hs=1.08, skin='#93a06e', neck=1.0, pelo='#4a2e18', pinta=pinta_auriga, disp={**ROPA, FOAM: lambda p: fbm(p, 16, 2, 4) * .003, CL3: liso(.0012)}, malla=(3600, 3700, 900), uvs=(.42, .40), lods=((900, 1000, 260), (200, 330, 90)), mugre=.4)
    m, J = z.m, z.J; z.body(); z.head(open=.040, nose=1.15, eyeR=1.15, jawW=1.0, ears=False); z.salida = SALIDA; z.abre = True; z.gra = (1, 1.7, 1); g = z.hs      # gra: malla mas gruesa en los 3,4 m de carro, que a 4,5 mm son 1,7 M de vertices
    tunica(z, y0=.62, off=.018, sl=.45); sandalies(z, False); casc(z, r=(.098, .106, .122), dy=.036, oreja=True, mat=LEATHER); z.sym(torus((.0, 0, 0), .001, .001), DARK, TORSO, 0)
    for y in (1.02, 1.08, 1.14, 1.20): m.add(torus((0, y, 0), .186 * z.w, .013, rot(z=(3, -3)[int(y * 100) % 4 > 1]), 1.0, .74, 1.2), LEATHER, TORSO, .003)      # correas del pecho
    a = Model(); A = lambda prim, mat, k=.004: a.add(prim, mat, ACCA, k)
    # ---- caja del carro: baranda curva por delante, abierta por detras y por abajo
    f = lambda p: (lambda l: np.maximum(np.maximum(np.abs(l - .47) - .014, np.maximum(.56 - p[:, 1], p[:, 1] - .98 - .10 * sstep(.1, .45, p[:, 2]))), -.30 - p[:, 2]))(np.sqrt((p[:, 0] / .92) ** 2 + p[:, 2] ** 2 * 1.02)) * .8
    A(fn(f, (-.48, .54, -.32), (.48, 1.12, .50)), RUBBER, 0); r_ = lambda y0: fn(lambda p: (np.sqrt((np.sqrt((p[:, 0] / .92) ** 2 + p[:, 2] ** 2 * 1.02) - .47) ** 2 + (p[:, 1] - y0 - .10 * sstep(.1, .45, p[:, 2]) * (y0 > .8)) ** 2) - .024) * .85 if y0 else 0, (-.50, y0 - .04, -.30), (.50, y0 + .15, .52))
    for y in (.985, .565): q = r_(y); A((lambda p, f=q[0]: np.maximum(f(p), -.30 - p[:, 2]), q[1], q[2]), CREAM, .003)
    A(chain([(0, .60, .46), (0, .70, .90), (0, .98, 1.35), (0, 1.02, 2.10)], .030), WOOD); A(cap((-.52, 1.12, 1.98), (.52, 1.12, 1.98), .026), WOOD, .01); A(cap((0, 1.0, 1.98), (0, 1.14, 1.98), .022), WOOD, .01)
    # ---- caballos de carton con faldon
    for s in (1, -1):
        x = s * .37; c = V(x, 1.17, 1.55); A(loft((x, 1.17, .92), (x, 1.19, 2.12), [0, .12, .5, .86, 1], [.10, .185, .170, .180, .10], [.12, .20, .185, .20, .12], rr=.03), FOAM, .02)
        A(chain([(x, 1.26, 1.98), (x, 1.50, 2.20), (x, 1.70, 2.30)], [.135, .105, .085]), FOAM, .05); A(loft((x, 1.74, 2.26), (x, 1.56, 2.66), [0, .3, .75, 1], [.075, .080, .058, .055], [.085, .085, .060, .058], rr=.02), FOAM, .035)
        A(chain([(x, 1.845, 2.24), (x, 1.70, 2.12), (x, 1.50, 2.00), (x, 1.36, 1.86)], [.030, .045, .048, .030]), RUB2, .008); A(chain([(x, 1.27, .92), (x, 1.22, .76), (x, .92, .70), (x, .68, .74)], [.040, .055, .055, .020]), RUB2, .010)
        for e in (1, -1): A(cap((x + e * .042, 1.80, 2.26), (x + e * .058, 1.90, 2.25), .024, .006), FOAM, .006); A(ell((x + e * .070, 1.715, 2.38), (.018, .030, .030)), CREAM if e else CREAM, .002); A(ell((x + e * .082, 1.712, 2.385), (.010, .016, .016)), DARK, .001); A(ell((x + e * .035, 1.585, 2.652), (.014, .016, .012)), DARK, .001)
        A(chain([(x - .040, 1.545, 2.655), (x, 1.530, 2.69), (x + .040, 1.545, 2.655)], .008), DARK, .001); A(torus((x, 1.60, 2.55), .066, .010, rot(x=66), 1.0, 1.0), LEATHER, .002); A(torus((x, 1.33, 2.02), .150, .022, rot(x=38), 1.0, 1.15, 1.2), LEATHER, .004)
        A(fn(lambda p, x=x: (lambda u, h: np.maximum(np.abs(np.sqrt((u / .20) ** 2 + ((p[:, 2] - 1.52) / .66) ** 2) - 1 - (1.12 - p[:, 1]) * .16 - np.sin(np.arctan2(u * 3.3, p[:, 2] - 1.52) * 15) * .055 * h) * .17 - .017, np.maximum(.16 - p[:, 1] + np.sin(p[:, 2] * 24 + u * 24) * .012, p[:, 1] - 1.14)))(p[:, 0] - x, np.clip((1.1 - p[:, 1]) / .8, 0, 1)) * .7, (x - .34, .13, .70), (x + .34, 1.16, 2.38)), CL3, .006)
        A(chain([(x - s * .06, 1.60, 2.50), (x - s * .15, 1.46, 1.90), (s * .20, 1.32, 1.10), (s * .10, 1.20, .50)], .0085), LEATHER, .001)      # riendas
    # ---- eje y ruedas: van en accB, que da una vuelta por ciclo
    b = Model(); Bd = lambda prim, mat, k=.003: b.add(prim, mat, ACCB, k); Bd(cap((-.60, RODA_Y, 0), (.60, RODA_Y, 0), .024), WOOD)
    for s in (1, -1):
        w = V(s * .555, RODA_Y, 0); Bd(torus(w, RODA_R - .030, .030, rot(z=90), 1.0, 1.0), CREAM); Bd(cap(w - V(.055, 0, 0), w + V(.055, 0, 0), .052), CREAM, .006)
        for i in range(8): t = i * np.pi / 4; Bd(cap(w, w + V(0, np.cos(t), np.sin(t)) * (RODA_R - .03), .0185), RUBBER, .006)
    z.wound((.130, .700, .110), (.050, .060, .040)); z.accA = (a, 'hips', LLISCA(.60, .45, 1.55)); z.accB = (b, 'hips', LLISCA(.60, .40, .40)); return z


def pinta_auriga(k):
    comuns(k, or_='#e9b224', cuir='#5a3218', fusta='#7a4c22'); H, M, fold, p = k.H, k.M, k.fold, k.p; acc = k.G == ACCA
    t = np.repeat(H('#f4efe2')[None], len(p), 0); k.put(np.isin(M, (CL1, CL3)), t * fold, .85, 1); v = (M == CL3) & acc & ((np.abs(p[:, 1] - .235) < .030) | (np.abs(p[:, 1] - 1.085) < .022)); k.put(v, H('#f2c21e') * fold, .8, .5)      # el blanco se tine: color de equipo
    x = np.sign(p[:, 0]); c = np.where((x > 0)[:, None], H('#f2ece0'), H('#7a4526')); s = sstep(.10, .30, fbm(p, 5, 3, 23)); c = mix(c, np.where((x > 0)[:, None], H('#8d8f94'), H('#e8dcc6')), (s * .8)[:, None]); m = (M == FOAM) & acc; k.put(m, c * (1 + k.n2 * .10 + k.cav * .4)[:, None], .72)
    k.put(m & (np.hypot(p[:, 1] - 1.55, p[:, 2] - 2.67) < .075), H('#d98a86') * 1.0, .7); k.put(M == RUB2, H('#1c1714') * (1 + k.n3 * .4)[:, None], .8); u = np.arctan2(p[:, 0], p[:, 2]); k.put((M == RUBBER) & acc, np.where((np.abs(np.sin(u * 5)) < .14)[:, None], H('#f0bc2a'), H('#a8121c')) * (1 + k.n2 * .10)[:, None], .45, .5); k.put((M == RUBBER) & (k.G == ACCB), H('#c01a20') * (1 + k.n2 * .10)[:, None], .5)


ROMANS = [legionari, centurio, gladiador, senador, casteller, auriga]
