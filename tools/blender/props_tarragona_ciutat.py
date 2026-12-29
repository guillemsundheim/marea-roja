"""Moduls de facana de Tarragona. Panel de 3.0 m de ancho, origen abajo-centro, plano z = 0, mira a +Z. Plantas de 3.1 m; bajos (p_t*0) de 3.9 m.
Tinte = color de la pared; la piedra dorada, la madera y el hierro llevan el suyo. p_ = panel, b_ = lo que sale de la pared (instancer.js los distingue por el prefijo)."""
from props_lib import *
W, H, H0 = 3.0, 3.1, 3.9; X = W / 2
PED = hexc('#d2b88e'); PED2 = hexc('#bda37c'); PEDC = hexc('#dccaa8'); CREMA = hexc('#e6dac2'); FUSTA = hexc('#6a4327'); FUSTA2 = hexc('#55351f'); FERRO = hexc('#1c1f1f'); FOSC = hexc('#17120e'); BLANC = hexc('#e8e2d4')
def rect(m, x0, x1, y0, y1, z=0, lay='stucco', tint=1, col=(1, 1, 1), T=None, **k):
    T = T or TILE[lay]; m.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), uv=((x0 / T, y0 / T), (x1 / T, y0 / T), (x1 / T, y1 / T), (x0 / T, y1 / T)), layer=lay, tint=tint, col=col, **k)
def side(m, x, y0, y1, za, zb, right, lay='sillar', tint=0, col=PED, T=2.4):  # cara vertical en x = cte; right: mira a +x
    q = ((x, y0, za), (x, y0, zb), (x, y1, zb), (x, y1, za)); uv = ((za / T, y0 / T), (zb / T, y0 / T), (zb / T, y1 / T), (za / T, y1 / T)); s = (za > zb) == right
    m.quad(*(q if s else q[::-1]), uv=uv if s else uv[::-1], layer=lay, tint=tint, col=col)
def flat(m, x0, x1, y, za, zb, up, lay='sillar', tint=0, col=PED, T=2.4):
    z0, z1 = min(za, zb), max(za, zb); q = ((x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)); uv = ((x0 / T, z1 / T), (x1 / T, z1 / T), (x1 / T, z0 / T), (x0 / T, z0 / T))
    m.quad(*(q if up else q[::-1]), uv=uv if up else uv[::-1], layer=lay, tint=tint, col=col)
def wall(m, h, x0, x1, y0, y1, lay='stucco', tint=1, col=(1, 1, 1), T=None):  # pared con un hueco rectangular
    for a, b, c, d in ((-X, x0, 0, h), (x1, X, 0, h), (x0, x1, 0, y0), (x0, x1, y1, h)):
        if b - a > .001 and d - c > .001: rect(m, a, b, c, d, 0, lay, tint, col, T)
def reveal(m, x0, x1, y0, y1, dep, lay='stucco', tint=1, col=(1, 1, 1), sill=True):
    side(m, x0, y0, y1, 0, -dep, True, lay, tint, col); side(m, x1, y0, y1, 0, -dep, False, lay, tint, col); flat(m, x0, x1, y1, 0, -dep, False, lay, tint, col)
    if sill: flat(m, x0, x1, y0, 0, -dep, True, 'sillar', 0, PEDC)
def glass(m, x0, x1, y0, y1, z, kind=0): m.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), mat='W', layer=kind, ao=False)
def band(m, x0, x1, y0, y1, t=.17, z=.025, col=PED, bottom=False, lay='sillar', T=2.4):  # recercat de pedra al voltant d'un buit
    rect(m, x0 - t, x0, y0, y1 + t, z, lay, 0, col, T); rect(m, x1, x1 + t, y0, y1 + t, z, lay, 0, col, T); rect(m, x0, x1, y1, y1 + t, z, lay, 0, col, T)
    if bottom: rect(m, x0 - t, x1 + t, y0 - t, y0, z, lay, 0, col, T)
    if not m.lod: side(m, x0 - t, y0, y1 + t, z, 0, False, lay, 0, col); side(m, x1 + t, y0, y1 + t, z, 0, True, lay, 0, col); flat(m, x0 - t, x1 + t, y1 + t, z, 0, True, lay, 0, col)
def bx(m, c, s, lay='paintmetal', faces='xXyYZ', col=(1, 1, 1), tint=0, **k): m.box(c, s, lay, ch=0, faces=faces, col=col, tint=tint, **k)
def fram(m, x0, x1, y0, y1, z, mull=1, rails=(), t=.06, col=FUSTA, lay='paintwood'):
    if m.lod: return
    for x in (x0 + t / 2, x1 - t / 2): bx(m, (x, (y0 + y1) / 2, z), (t, y1 - y0, .06), lay, 'xXZ', col)
    for y in (y0 + t / 2, y1 - t / 2): bx(m, ((x0 + x1) / 2, y, z), (x1 - x0, t, .055), lay, 'yYZ', col)
    for i in range(mull): bx(m, (x0 + (x1 - x0) * (i + 1) / (mull + 1), (y0 + y1) / 2, z), (t * 1.3, y1 - y0, .07), lay, 'xXZ', col)
    for y in rails: bx(m, ((x0 + x1) / 2, y, z), (x1 - x0, t * .8, .05), lay, 'yYZ', col)
def arcpts(r, yc, n, k=1.): t = np.linspace(0, np.pi, n + 1); return [(-r * math.cos(a), yc + r * k * math.sin(a)) for a in t]
def archwall(m, h, r, yc, dep, n, k=1., lay='stucco', tint=1, col=(1, 1, 1), T=None, rl='sillar', rt=0, rc=PED):  # pared con hueco de arco; devuelve los puntos
    P = arcpts(r, yc, n, k); T = T or TILE[lay]
    rect(m, -X, -r, 0, h, 0, lay, tint, col, T); rect(m, r, X, 0, h, 0, lay, tint, col, T)
    for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
        m.quad((xa, ya, 0), (xb, yb, 0), (xb, h, 0), (xa, h, 0), uv=((xa / T, ya / T), (xb / T, yb / T), (xb / T, h / T), (xa / T, h / T)), layer=lay, tint=tint, col=col)
        m.quad((xb, yb, 0), (xa, ya, 0), (xa, ya, -dep), (xb, yb, -dep), uv=((0, 0), (.1, 0), (.1, .2), (0, .2)), layer=rl, tint=rt, col=rc)
    side(m, -r, 0, yc, 0, -dep, True, rl, rt, rc); side(m, r, 0, yc, 0, -dep, False, rl, rt, rc); return P
def dovelles(m, r, yc, n, w, z=.045, k=1., col=PED, clau=0.):  # anillo de dovelas, cada una con su tono
    t = np.linspace(0, np.pi, n + 1); g = m.rng
    for i in range(n):
        a, b = t[i] + .012, t[i + 1] - .012; W2 = w * (1 + (clau if i == n // 2 else 0)); q = lambda A_, R_: (-R_ * math.cos(A_), yc + R_ * k * math.sin(A_))
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = q(a, r), q(b, r), q(b, r + W2), q(a, r + W2); c = np.array(col) * g.uniform(.84, 1.08); u, v = g.uniform(0, 1, 2)
        m.quad((x0, y0, z), (x1, y1, z), (x2, y2, z), (x3, y3, z), uv=((u, v), (u + .2, v), (u + .2, v + .22), (u, v + .22)), layer='stucco', col=c)
        if not m.lod: m.quad((x3, y3, z), (x2, y2, z), (x2, y2, 0), (x3, y3, 0), uv=((0, 0), (.2, 0), (.2, .05), (0, .05)), layer='stucco', col=c)
def brancals(m, r, y1, w, n, z=.045, col=PED):  # jambas de sillares alternos
    g = m.rng
    for s in (-1, 1):
        for i in range(n):
            a, b = y1 * i / n + .01, y1 * (i + 1) / n - .01; w2 = w * (1.22 if i % 2 else .9); c = np.array(col) * g.uniform(.84, 1.08); x0, x1 = (r, r + w2) if s > 0 else (-r - w2, -r); rect(m, x0, x1, a, b, z, 'stucco', 0, c, 2.2)
            if not m.lod: side(m, r + w2 if s > 0 else -r - w2, a, b, z, 0, s > 0, 'stucco', 0, c)
def fan(m, r, yc, z, n, k=1., mat='U', layer='planks', col=FUSTA, kind=0, y0=None):  # medio disco macizo
    P = arcpts(r, yc, n, k); y0 = yc if y0 is None else y0
    for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
        if mat == 'W': m.quad((xa, y0, z), (xb, y0, z), (xb, yb, z), (xa, ya, z), mat='W', layer=kind, ao=False)
        else: m.quad((xa, y0, z), (xb, y0, z), (xb, yb, z), (xa, ya, z), uv=((xa, y0), (xb, y0), (xb, yb), (xa, ya)), layer=layer, col=col)
def fulla(m, x0, x1, y0, y1, z, col=FUSTA, plafons=3):  # hoja de puerta con cuarterones
    rect(m, x0, x1, y0, y1, z, 'planks', 0, col, 1.4)
    if m.lod: return
    w, g = x1 - x0, .09
    for i in range(plafons): a = y0 + (y1 - y0) * i / plafons + g; b = y0 + (y1 - y0) * (i + 1) / plafons - g * .3; bx(m, ((x0 + x1) / 2, (a + b) / 2, z + .02), (w - 2 * g, b - a, .04), 'planks', 'xXyYZ', np.array(col) * 1.18)
SILL = dict(lay='sillar', tint=.28, col=hexc('#dcc094'), T=2.4)

# ---------------------------------------------------------------- bajos (3.9 m)
def p_tporta(m):  # portal adovellado de piedra
    r, yc = .92, 1.55; archwall(m, H0, r, yc, .34, m.q(12, 5), **SILL); dovelles(m, r, yc, m.q(11, 5), .62, clau=.16); brancals(m, r, yc, .46, m.q(4, 1))
    for s in (-1, 1): fulla(m, min(0, s * r), max(0, s * r), .06, yc + .1, -.28, FUSTA, 3)
    fan(m, r, yc, -.29, m.q(10, 5), layer='planks', col=FUSTA2); bx(m, (0, .04, -.05), (2 * r + .1, .1, .55), 'stucco', 'YZ', PEDC)
    if not m.lod:
        bx(m, (0, yc + .1, -.25), (2 * r, .1, .07), 'planks', 'yYZ', FUSTA2); bx(m, (0, yc / 2, -.25), (.07, yc, .06), 'planks', 'xXZ', FUSTA2); m.ball((.13, 1.1, -.2), .045, 6, 4, 'steel', col=hexc('#a98a4a'))
        for i in range(1, 6): a = math.pi * i / 6; m.rod((0, yc + .14, -.24), (-r * .95 * math.cos(a), yc + r * .95 * math.sin(a), -.24), .012, 3, 'paintmetal', col=FERRO, caps=False)
def p_tarc(m):  # tienda de arco rebajado
    r, yc, k = 1.12, 2.3, .55; archwall(m, H0, r, yc, .3, m.q(10, 4), k); dovelles(m, r, yc, m.q(9, 3), .34, k=k, clau=.2); brancals(m, r, yc, .26, m.q(5, 1))
    fan(m, r, yc, -.27, m.q(8, 4), k, 'W', kind=1, y0=.42); rect(m, -r, r, .02, .42, -.25, 'planks', 0, FUSTA2, 1.2); fram(m, -r, r, .4, yc, -.24, 2, (), .07, FUSTA2)
    if not m.lod: rect(m, -X, X, 0, .5, .012, 'stucco', 0, PED2, 2.2)
def p_treixa(m):  # zocalo de piedra y ventanuco con reja
    x0, x1, y0, y1 = -.42, .42, 1.55, 2.55; wall(m, H0, x0, x1, y0, y1); reveal(m, x0, x1, y0, y1, .26); band(m, x0, x1, y0, y1, .16, bottom=True); glass(m, x0, x1, y0, y1, -.24)
    rect(m, -X, X, 0, 1.12, .03, 'sillar', .28, PED, 2.4); flat(m, -X, X, 1.12, .03, 0, True)
    if m.lod: return
    fram(m, x0, x1, y0, y1, -.21, 1, ((y0 + y1) / 2,), .05)
    for i in range(5): x = x0 + .02 + (x1 - x0 - .04) * i / 4; bx(m, (x, (y0 + y1) / 2, .03), (.022, y1 - y0, .022), 'paintmetal', 'xXZ', FERRO)
    for y in (y0 + .2, y0 + .5, y0 + .8): bx(m, (0, y, .035), (x1 - x0, .025, .02), 'paintmetal', 'yYZ', FERRO)
def p_tbotiga(m):  # tienda del ensanche entre pilastras
    x0, x1, y0, y1 = -1.18, 1.18, .02, 3.05; wall(m, H0, x0, x1, y0, y1, **SILL); reveal(m, x0, x1, y0, y1, .32, 'sillar', 0, PEDC, False); glass(m, x0, x1, .45, y1, -.28, 1); rect(m, x0, x1, y0, .45, -.26, 'paintwood', 0, FUSTA2, 1)
    fram(m, x0, x1, .43, y1, -.24, 1, (2.45,), .075, FUSTA2); bx(m, (0, 3.42, .09), (W, .16, .18), 'stucco', 'yYZ', PEDC)
    if not m.lod:
        for s in (-1, 1): bx(m, (s * 1.36, 1.6, .035), (.2, 3.2, .07), 'stucco', 'xXYZ', PEDC); bx(m, (s * 1.36, .22, .05), (.26, .44, .1), 'stucco', 'xXYZ', PED2); bx(m, (s * 1.36, 3.12, .05), (.27, .14, .1), 'stucco', 'xXyYZ', PEDC)
        bx(m, (0, 3.57, .13), (W, .08, .26), 'stucco', 'yYZ', PEDC)
def p_tportal(m):  # portal de escalera, con reja y tarja
    r, yc = .74, 2.35; archwall(m, H0, r, yc, .4, m.q(10, 5), **SILL); dovelles(m, r, yc, m.q(9, 5), .3, .06, clau=.55, col=PEDC); brancals(m, r, yc, .27, m.q(4, 1), .06, PEDC)
    rect(m, -r, r, .04, .9, -.36, 'planks', 0, FUSTA2, 1.4); glass(m, -r, r, .9, 2.35, -.37, 2); fan(m, r, yc, -.37, m.q(8, 4), 1, 'W', kind=2)
    if m.lod: return
    fram(m, -r, r, .05, yc, -.33, 1, (.9,), .1, FUSTA2)
    for x in np.linspace(-.6, .6, 9): bx(m, (x, 1.6, -.32), (.02, 1.4, .02), 'paintmetal', 'xXZ', FERRO)
    for i in range(1, 8): a = math.pi * i / 8; m.rod((0, yc + .05, -.33), (-r * .96 * math.cos(a), yc + r * .96 * math.sin(a), -.33), .012, 3, 'paintmetal', col=FERRO, caps=False)
    bx(m, (0, 3.42, .09), (W, .16, .18), 'stucco', 'yYZ', PEDC); bx(m, (0, 3.57, .13), (W, .08, .26), 'stucco', 'yYZ', PEDC); bx(m, (0, .03, .1), (1.9, .1, .7), 'stucco', 'xXYZ', PEDC)

# ---------------------------------------------------------------- plantas (3.1 m)
def p_tbalc(m):  # puerta de balcon con recercado de piedra
    x0, x1, y0, y1 = -.52, .52, .05, 2.42; wall(m, H, x0, x1, y0, y1); reveal(m, x0, x1, y0, y1, .2, sill=False); band(m, x0, x1, 0, y1, .15); glass(m, x0, x1, .62, y1, -.17); rect(m, x0, x1, y0, .62, -.155, 'paintwood', 0, FUSTA, 1); fram(m, x0, x1, y0, y1, -.145, 1, (.64, 1.85), .07)
def p_tfin(m):  # ventana menor
    x0, x1, y0, y1 = -.42, .42, .95, 2.15; wall(m, H, x0, x1, y0, y1); reveal(m, x0, x1, y0, y1, .22); band(m, x0, x1, y0, y1, .13); glass(m, x0, x1, y0, y1, -.19); fram(m, x0, x1, y0, y1, -.165, 1, (1.55,), .055)
    bx(m, (0, y0 - .045, .05), (1.22, .09, .16), 'stucco', 'xXyYZ', PED)
def p_tgem(m):  # ventana gotica geminada en pared de sillar
    r, yc, y0, dx = .27, 1.75, .75, .34
    rect(m, -X, -dx - r, 0, H, 0, 'sillar', .28, PED, 2.4); rect(m, dx + r, X, 0, H, 0, 'sillar', .28, PED, 2.4); rect(m, -dx - r, dx + r, 0, y0, 0, 'sillar', .28, PED, 2.4); rect(m, -dx + r, dx - r, y0, H, 0, 'stucco', 0, PEDC, 2.4)
    for s in (-1, 1):
        P = arcpts(r, yc, m.q(8, 4), 1.25)
        for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
            xa += s * dx; xb += s * dx; m.quad((xa, ya, 0), (xb, yb, 0), (xb, H, 0), (xa, H, 0), uv=((xa / 2.4, ya / 2.4), (xb / 2.4, yb / 2.4), (xb / 2.4, H / 2.4), (xa / 2.4, H / 2.4)), layer='sillar', tint=.28, col=PED)
            if not m.lod: m.quad((xb, yb, 0), (xa, ya, 0), (xa, ya, -.26), (xb, yb, -.26), layer='stucco', col=PEDC)
        if not m.lod: side(m, s * dx - r, y0, yc, 0, -.26, True, 'stucco', 0, PEDC); side(m, s * dx + r, y0, yc, 0, -.26, False, 'stucco', 0, PEDC)
    flat(m, -dx - r, dx + r, y0, 0, -.26, True, 'stucco', 0, PEDC); glass(m, -dx - r, dx + r, y0, yc + r * 1.25, -.25); bx(m, (0, y0 - .05, .05), (1.5, .1, .16), 'stucco', 'xXyYZ', PEDC)
    if not m.lod: m.lathe([(.075, y0), (.075, y0 + .06), (.045, y0 + .1), (.045, yc - .1), (.085, yc)], 7, 'stucco', col=PEDC); bx(m, (0, yc + .9, .05), (1.62, .09, .14), 'stucco', 'xXyYZ', PEDC); [bx(m, (sx * .77, yc + .45, .05), (.09, .9, .12), 'stucco', 'xXyZ', PEDC) for sx in (-1, 1)]
def p_tgal(m):  # galeria de arquitos bajo el tejado
    r, yc, y0, n = .36, 1.62, .95, m.q(6, 3)
    rect(m, -X, X, 0, y0, 0)
    for i in (-1, 0, 1):
        P = arcpts(r, yc, n); c = i * .98
        for (xa, ya), (xb, yb) in zip(P[:-1], P[1:]):
            m.quad((xa + c, ya, 0), (xb + c, yb, 0), (xb + c, H, 0), (xa + c, H, 0), uv=[(0, 0)] * 4, layer='stucco', tint=1)
            if not m.lod: m.quad((xb + c, yb, 0), (xa + c, ya, 0), (xa + c, ya, -.3), (xb + c, yb, -.3), uv=[(0, 0)] * 4, layer='stucco', tint=1)
        if not m.lod: side(m, c - r, y0, yc, 0, -.3, True, 'stucco', 1, (1, 1, 1)); side(m, c + r, y0, yc, 0, -.3, False, 'stucco', 1, (1, 1, 1))
    for a, b in ((-X, -.98 - r), (-.98 + r, -r), (r, .98 - r), (.98 + r, X)): rect(m, a, b, y0, H, 0)
    rect(m, -.98 - r, .98 + r, y0, yc + r, -.34, 'matte', 0, FOSC); bx(m, (0, y0 - .02, .04), (W, .1, .12), 'stucco', 'yYZ', PED); flat(m, -.98 - r, .98 + r, y0 + .03, 0, -.34, True, 'stucco', 0, PED)
def p_tfran(m):  # ventana francesa del ensanche, con guardapolvo
    x0, x1, y0, y1 = -.55, .55, .05, 2.45; wall(m, H, x0, x1, y0, y1); reveal(m, x0, x1, y0, y1, .22, sill=False); band(m, x0, x1, 0, y1, .2, .04, CREMA, lay='stucco'); glass(m, x0, x1, .6, y1, -.19); rect(m, x0, x1, y0, .6, -.175, 'paintwood', 0, FUSTA2, 1); fram(m, x0, x1, y0, y1, -.16, 1, (.62, 1.95), .07, FUSTA2)
    bx(m, (0, 2.78, .1), (1.86, .1, .2), 'stucco', 'xXyYZ', CREMA)
    if not m.lod: bx(m, (0, 2.87, .13), (2.0, .07, .27), 'stucco', 'xXyYZ', CREMA); [bx(m, (s * .8, 2.6, .07), (.13, .28, .14), 'stucco', 'xXyZ', CREMA) for s in (-1, 1)]; bx(m, (0, 2.6, .05), (.22, .22, .06), 'stucco', 'xXyYZ', CREMA)

# ---------------------------------------------------------------- lo que sale de la pared
def b_tporti(m):  # porticones de librillo abiertos contra la pared (tinte: color de la madera)
    for s in (-1, 1):
        m.box((s * .82, 1.25, .05), (.5, 2.36, .045), 'louver', ch=0, faces='xXyYZ', tint=1)
        if not m.lod: [bx(m, (s * .82 + x, 1.25, .077), (.055, 2.36, .02), 'paintwood', 'xXZ', tint=1) for x in (-.225, .225)]; [bx(m, (s * .82, y, .077), (.45, .07, .02), 'paintwood', 'yYZ', tint=1) for y in (.1, 1.2, 2.4)]
def baranes(m, w, d, y1=1.0, n=15, nl=6, ends=True, bol=True):  # barandilla de hierro: barrotes, pasamanos y pletinas
    k = dict(lay='paintmetal', col=FERRO); bx(m, (0, y1, d), (2 * w + .04, .045, .05), faces='yYZz', **k); bx(m, (0, .1, d), (2 * w, .028, .03), faces='yYZ', **k)
    if ends: [bx(m, (s * w, y1, d / 2), (.045, .04, d), faces='xXyY', **k) for s in (-1, 1)]; [bx(m, (s * w, .1, d / 2), (.026, .026, d), faces='xXyY', **k) for s in (-1, 1)] if not m.lod else 0
    q = m.q(n, nl); t = m.q(.018, .034)
    for i in range(q): x = -w + 2 * w * i / (q - 1 if ends else q) + (0 if ends else w / q); bx(m, (x, (y1 + .1) / 2, d), (t, y1 - .1, t), faces=m.q('xXZz', 'Zz'), **k)
    if ends:
        for s in (-1, 1): [bx(m, (s * w, (y1 + .1) / 2, z), (t, y1 - .1, t), faces=m.q('xXZ', 'xX'), **k) for z in np.linspace(.1, d, m.q(5, 1), endpoint=False)]
    if bol and not m.lod: [bx(m, (-w + 2 * w * (i + .5) / 4, .86, d + .006), (2 * w / 4 * .9, .012, .02), faces='yYZ', **k) for i in range(4)]
def llosa(m, w, d, t=.13, col=PEDC): bx(m, (0, -t / 2, d / 2), (w, t, d), 'stucco', 'xXyYZ', col); (bx(m, (0, -t - .035, d / 2 - .06), (w - .16, .07, d - .12), 'stucco', 'xXyZ', col) if not m.lod else 0)
def b_tforj(m):  # balcon de un hueco
    llosa(m, 2.02, .66); baranes(m, .95, .6)
    if not m.lod: [m.tube([(s * .62, -.62, .02), (s * .62, -.6, .16), (s * .62, -.42, .3), (s * .62, -.2, .42), (s * .62, -.14, .54)], .017, 4, 'paintmetal', col=FERRO, caps=False) for s in (-1, 1)]
def b_tcorr(m): llosa(m, W, .78); baranes(m, W / 2, .72, n=20, nl=8, ends=False); [bx(m, (s * .9, -.24, .24), (.14, .22, .44), 'stucco', 'xXyZ', PEDC) for s in (-1, 1)] if not m.lod else 0
def b_tcap(m):  # costado que cierra un balcon corrido, en x = 0
    k = dict(lay='paintmetal', col=FERRO); bx(m, (0, 1.0, .36), (.045, .045, .74), faces='xXyY', **k); bx(m, (0, .1, .36), (.026, .026, .72), faces='xXyY', **k); [bx(m, (0, .55, z), (.02 + .012 * m.lod, .9, .02), faces='xX', **k) for z in np.linspace(.1, .72, m.q(6, 3))]
def b_ttrib(m):  # tribuna acristalada
    w, d = 1.12, .82; llosa(m, 2.44, .92, .16, CREMA); c = BLANC
    for s in (-1, 1): bx(m, (s * w, .35, d / 2), (.06, .7, d), 'paintwood', 'xX', c)
    bx(m, (0, .35, d), (2 * w + .06, .7, .06), 'paintwood', 'Z', c); m.quad((-w, .7, d), (w, .7, d), (w, 2.7, d), (-w, 2.7, d), mat='W', layer=0, ao=False)
    for s in (-1, 1): q = ((s * w, .7, d), (s * w, .7, 0), (s * w, 2.7, 0), (s * w, 2.7, d)); m.quad(*(q if s > 0 else (q[1], q[0], q[3], q[2])), mat='W', layer=0, ao=False)
    bx(m, (0, 2.85, d / 2), (2.44, .3, .94), 'paintwood', 'xXyYZ', c); bx(m, (0, 3.03, d / 2), (2.6, .08, 1.06), 'stucco', 'xXyYZ', CREMA)
    if not m.lod:
        for x in np.linspace(-w, w, 5): bx(m, (x, 1.7, d + .02), (.07, 2.0, .06), 'paintwood', 'xXZ', c)
        bx(m, (0, 2.15, d + .02), (2 * w, .05, .05), 'paintwood', 'yYZ', c); [bx(m, (x, .36, d + .035), (.42, .46, .02), 'paintwood', 'xXyYZ', c) for x in (-.84, -.28, .28, .84)]; [bx(m, (s * w, 1.7, d / 2), (.07, 2.0, .06), 'paintwood', 'xX', c) for s in (-1, 1)]; [bx(m, (s * .8, -.35, .3), (.16, .4, .56), 'stucco', 'xXyZ', CREMA) for s in (-1, 1)]
def b_tcorn(m):  # cornisa con modillones; y = 0, coronacion de la pared
    bx(m, (0, .04, .3), (W, .1, .62), 'stucco', 'yYZ', CREMA); bx(m, (0, -.14, .1), (W, .26, .2), 'stucco', 'yZ', CREMA)
    if not m.lod: bx(m, (0, .12, .33), (W, .07, .7), 'stucco', 'yYZ', CREMA); [bx(m, (-X + .15 + .3 * i, -.1, .3), (.11, .17, .34), 'stucco', 'xXyZ', CREMA) for i in range(10)]; bx(m, (0, -.34, .04), (W, .06, .08), 'stucco', 'yYZ', CREMA)
def b_tbal(m):  # balaustrada de azotea
    bx(m, (0, .07, 0), (W, .14, .3), 'stucco', 'YZz', CREMA); bx(m, (0, .92, 0), (W, .13, .32), 'stucco', 'yYZz', CREMA); bx(m, (-X + .17, .5, 0), (.34, .74, .28), 'stucco', 'xXZz', CREMA)
    for i in range(m.q(8, 5)):
        x = -X + .52 + (W - .7) * i / (m.q(8, 5) - 1) * .98
        if m.lod: bx(m, (x, .5, 0), (.15, .74, .1), 'stucco', 'Zz', CREMA)
        else:
            with m.at(x, 0, 0): m.lathe([(.07, .14), (.05, .22), (.095, .42), (.05, .68), (.075, .86)], 6, 'stucco', col=CREMA)
def b_tvela(m):  # toldo liso de terraza (tinte)
    f = lambda t: (2.95 - .62 * t, .06 + 2.5 * t); Y = np.linspace(0, 1, m.q(4, 2)); xs = np.linspace(-1.47, 1.47, m.q(5, 2)); m.grid([[(x, f(t)[0] - .05 * math.sin(t * 3.14) * (1 if m.lod == 0 else 0), f(t)[1]) for x in xs] for t in Y], 'canvas', double=True, flip=True, tint=1); y, z = f(1)
    n = m.q(9, 1)
    for i in range(n): a, b = -1.47 + 2.94 * i / n, -1.47 + 2.94 * (i + 1) / n; m.quad((a, y - .3, z), (b, y - .3, z), (b, y, z), (a, y, z), uv=((a, 0), (b, 0), (b, .3), (a, .3)), layer='canvas', tint=1, col=(1, 1, 1) if i % 2 == 0 or n == 1 else (.86, .86, .86), double=True)
    if not m.lod: [bx(m, (s * 1.42, 2.32, 1.3), (.03, .03, 2.45), 'steel', 'xXyY') for s in (-1, 1)]; bx(m, (0, 2.97, .07), (3.0, .14, .14), 'paintmetal', 'yYZ', BLANC)
def b_tpersi(m):  # persiana de canyis tirada per sobre la barana (tinte)
    m.grid([[(x, 2.45 - 1.35 * t, .02 + .62 * t ** 1.5) for x in (-.55, .55)] for t in np.linspace(0, 1, m.q(4, 2))], 'louver', double=True, flip=True, tint=1); m.grid([[(x, 1.1 - .55 * t, .66) for x in (-.55, .55)] for t in (0, 1)], 'louver', double=True, flip=True, tint=1)
def b_tsen(m):  # senyera colgada de la barandilla: nueve franjas iguales
    g, r = hexc('#f2c21a'), hexc('#c8141c'); w = 1.55
    for i in range(9): a, b = -w / 2 + w * i / 9, -w / 2 + w * (i + 1) / 9; [m.quad((a, y0, z0), (b, y0, z0), (b, y1, z1), (a, y1, z1), uv=((a, y0), (b, y0), (b, y1), (a, y1)), layer='canvas', col=r if i % 2 else g, double=False) for y0, y1, z0, z1 in ((-.12, .95, .69, .665),)]
MODELS = {k: (globals()[k], 2) for k in 'p_tporta p_tarc p_treixa p_tbotiga p_tportal p_tbalc p_tfin p_tgem p_tgal p_tfran b_tporti b_tforj b_tcorr b_tcap b_ttrib b_tcorn b_tbal b_tvela b_tpersi b_tsen'.split()}
AO = {k: dict(ao_dist=.5 if k[0] == 'p' else .8, ground=False) for k in MODELS}
