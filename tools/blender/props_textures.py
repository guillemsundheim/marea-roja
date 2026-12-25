"""Biblioteca de materiales de props: 32 capas PBR tileables de 512 px (numpy puro).
Salida: public/models/props/mat_a{0,1}.webp (albedo sRGB) y mat_b{0,1}.webp (normal XY + rugosidad), rejilla 4x4.
En el juego se cargan como DataArrayTexture (src/world/props/assets.js). Uso: blender -b --factory-startup -P este.py
"""
import bpy, numpy as np, os
N = 512
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'props')
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7)
V, U = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N, indexing='ij')  # v hacia arriba
fx, fy = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N)

def noise(lo=1, hi=256, p=1.6, sx=1., sy=1.):
    """fBm tileable espectral, normalizado a media 0 y desviacion 1. sx/sy < 1 estira en ese eje."""
    f = np.sqrt((fx / sx) ** 2 + (fy / sy) ** 2); f[0, 0] = 1e9
    a = np.where((f >= lo) & (f <= hi), f ** -p, 0)
    h = np.fft.ifft2(np.fft.fft2(R.standard_normal((N, N))) * a).real
    return h / h.std()
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(h, s): return np.fft.ifft2(np.fft.fft2(h) * np.exp(-2 * (np.pi * s / N) ** 2 * (fx ** 2 + fy ** 2))).real
def worley(n, k=1, sx=1., sy=1.):
    p = R.random((n, 2)); d = np.full((N, N, k + 1), 9.); idx = np.zeros((N, N), int)
    for i, (a, b) in enumerate(p):
        du = np.abs(U - a); du = np.minimum(du, 1 - du) * sx; dv = np.abs(V - b); dv = np.minimum(dv, 1 - dv) * sy
        q = np.hypot(du, dv); idx = np.where(q < d[..., 0], i, idx)
        d = np.sort(np.concatenate([d, q[..., None]], -1), -1)[..., :k + 1]
    return d, idx
def C(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255
def mix(a, b, t): t = np.asarray(t)[..., None] if np.ndim(t) == 2 else t; return a * (1 - t) + b * t
def flat(c): return np.ones((N, N, 1)) * (C(c) if isinstance(c, str) else np.asarray(c))
def cells(nu, nv, off=0.):
    """Rejilla: u,v locales 0..1 e indices, con contrapeado."""
    b = np.floor(V * nv).astype(int) % nv; uu = U * nu + off * (b % 2); a = np.floor(uu).astype(int) % nu
    return uu - np.floor(uu), V * nv - np.floor(V * nv), a, b
def rnd(a, b, na, nb): return R.random((nb, na))[b, a]

L = []
def add(name, alb, h, rough, strength=1.):
    """h en 'pixeles' de relieve."""
    h = h * strength
    nx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .5; ny = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5
    l = np.sqrt(nx * nx + ny * ny + 1)
    rough = np.broadcast_to(rough, (N, N))
    L.append((name, np.clip(alb, 0, 1), np.stack([nx / l * .5 + .5, ny / l * .5 + .5, np.clip(rough, .03, 1)], -1)))
    print(len(L) - 1, name, flush=True)

# 0 estuco
g = noise(2, 200, 1.3); big = noise(1, 6, 1.5); streak = noise(3, 60, 1.2, 1, .12)
alb = flat('#e9e6df') * (1 + .022 * g + .03 * big - .014 * np.clip(streak, 0, 3))[..., None]
add('stucco', alb, noise(20, 256, .7) * .35 + noise(6, 40, 1.2) * .5, .88 + .03 * g)
# 1 estuco viejo con desconchones
m = ss(1.0, 1.25, noise(2, 60, 1.5)); cr = ss(.035, .0, np.abs(noise(2, 70, 1.7))) * ss(.5, 1.1, noise(2, 8))
under = mix(flat('#b9a58c'), flat('#9c8f7f'), ss(-1, 1, noise(4, 120, 1)))
alb = mix(flat('#e6e1d6') * (1 + .04 * noise(2, 100, 1.3) - .06 * np.clip(noise(3, 60, 1.2, 1, .12), 0, 3))[..., None], under, m)
alb = alb * (1 - .55 * cr)[..., None] * (1 - .25 * ss(.6, 1.0, blur(m, 3)) * (1 - m))[..., None]
add('stucco_worn', alb, noise(20, 256, .7) * .45 - blur(m, 1.2) * 5 - cr * 2 + noise(30, 256, .6) * m, .9)
# 2 hormigon
g = noise(2, 256, 1.1); pits = ss(.006, .002, worley(110)[0][..., 0])
alb = flat('#a9a59c') * (1 + .06 * g + .05 * noise(1, 8, 1.5) - .1 * np.clip(noise(3, 50, 1.2, 1, .1), 0, 3) * .5)[..., None]
add('concrete', alb * (1 - .3 * pits)[..., None], g * .5 - pits * 3, .86 + .05 * noise(3, 40))
def planks(n, tone, gap=.03):
    u, v, a, _ = cells(n, 1); seed = R.random(n)[a]
    grain = noise(3, 256, 1.0, 1., .06); warp = noise(2, 20, 1.6, 1, .25)
    rings = np.sin((U * n * 9 + warp * 1.1 + seed * 50)) * .5 + .5
    edge = np.minimum(u, 1 - u); gp = ss(gap, gap * .35, edge)
    j = (V + seed) % 1; joint = ss(.004, .0015, np.minimum(j, 1 - j)); gp = np.maximum(gp, joint)
    nail = ss(.05, .03, np.hypot(np.minimum(np.abs(u - .25), np.abs(u - .75)), (np.minimum(np.abs(j - .02), np.abs(j - .98))) * n))
    return u, seed, grain, rings, edge, gp, nail
# 3 tablas envejecidas
u, seed, grain, rings, edge, gp, nail = planks(6, 0)
alb = mix(flat('#8d7355'), flat('#b39b7a'), ss(-1.5, 1.5, grain)) * (.82 + .3 * seed + .10 * (rings - .5))[..., None]
alb = mix(alb, flat('#8f8a80') * (.9 + .15 * grain[..., None] * .4), .35 * ss(-.5, 1, noise(1, 12)))
add('planks', alb * (1 - .85 * gp)[..., None] * (1 - .5 * nail)[..., None], grain * .55 + rings * .5 - gp * 8 + ss(0, .12, edge) * 1.5, .82 - .05 * grain)
# 4 madera pintada neutra
u, seed, grain, rings, edge, gp, nail = planks(6, 0, .022)
chip = ss(1.25, 1.45, noise(4, 160, 1.1, 1, .35) + .5 * ss(.12, .0, edge))
alb = mix(flat('#efece4') * (.93 + .06 * seed + .025 * grain)[..., None], flat('#8a6f52') * (1 + .12 * grain)[..., None], chip)
add('paintwood', alb * (1 - .75 * gp)[..., None], grain * .22 - gp * 7 - blur(chip, .8) * 2 + ss(0, .1, edge), .55 + .3 * chip + .04 * grain)
# 5 metal pintado neutro
scr = sum(ss(2.6, 3.4, noise(4, 256, .5, 1, .03) if i else noise(4, 256, .5, .03, 1)) for i in range(2)); ch = ss(2.0, 2.2, noise(3, 90, 1.1))
alb = mix(flat('#ecebe6') * (1 + .02 * noise(1, 30))[..., None], flat('#77462a') * (1 + .15 * noise(8, 200, .8))[..., None], ch)
add('paintmetal', mix(alb, flat('#c9c7c0'), np.clip(scr, 0, .5)), noise(3, 30, 1.5) * .25 - blur(ch, .8) * 2, .38 + .4 * ch + .05 * noise(2, 80))
# 6 oxido
g = noise(2, 256, 1.1); g2 = noise(2, 120, 1.3)
alb = mix(mix(flat('#5a2f1c'), flat('#a5562a'), ss(-1, 1, g)), flat('#3a2a24'), ss(.4, 1.6, g2))
add('rust', alb, g * .8 + noise(40, 256, .5) * .4, .82 + .08 * g2)
# 7 acero galvanizado
d, i = worley(140); sp = R.random(140)[i]
add('steel', flat('#b7babb') * (.86 + .14 * sp + .02 * noise(2, 200, .8))[..., None], noise(6, 60, 1.4) * .15, .36 + .12 * sp + .04 * noise(2, 60))
# 8 chapa ondulada neutra (ondas a lo largo de u)
w = np.sin(U * 2 * np.pi * 10); st = np.clip(noise(3, 80, 1.1, 1, .08), 0, 3); r = ss(1.6, 2.2, noise(2, 90, 1.2, 1, .3))
alb = mix(flat('#dcdad3') * (.9 + .08 * w - .05 * st)[..., None], flat('#8a4b28') * (1 + .15 * noise(8, 200, .8))[..., None], r * .8)
add('corrugated', alb, w * 7 + noise(4, 60) * .2, .45 + .35 * r)
# 9 teja arabe
nu, nv = 8, 5; b = np.floor(V * nv).astype(int); vv = V * nv - b; uu = U * nu; a = np.floor(uu).astype(int); uf = uu - a
tapa = np.abs(uf - .5) < .31; prof = np.where(tapa, np.sqrt(np.clip(1 - ((uf - .5) / .33) ** 2, 0, 1)), -.55 * np.sqrt(np.clip(1 - ((np.minimum(uf, 1 - uf)) / .24) ** 2, 0, 1)))
rn = R.random((nv, nu))[b, a] * .6 + R.random((nv, nu))[b, (a + (uf > .5)) % nu] * .4
alb = mix(flat('#b5623c'), flat('#d79a6a'), rn) * (1 + .08 * noise(3, 200, 1.0))[..., None]
alb = mix(alb, flat('#8d8a72'), .45 * ss(.5, 1.8, noise(2, 60, 1.3))); shade = .62 + .38 * ss(-.5, .5, prof)
alb = alb * (shade * (1 - .45 * ss(.12, 0, vv)))[..., None]
add('teja', alb, prof * 11 - vv * 7 + noise(20, 256, .7) * .4, .85)
# 10 goma
u, v, a, b = cells(8, 8, .5); tr = ss(.06, .12, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))
add('rubber', flat('#2b2a2a') * (.7 + .4 * tr + .12 * noise(1, 100))[..., None] + .05 * ss(0, 2, noise(1, 20))[..., None], tr * 4 + noise(30, 256, .7) * .2, .84)
# 11 plastico liso neutro
add('plastic', flat('#f0efec') * (1 + .015 * noise(1, 60))[..., None], noise(4, 40, 1.5) * .08, .34 + .05 * noise(2, 100))
# 12 lona neutra
we = np.sin(U * 2 * np.pi * 128) * np.sin(V * 2 * np.pi * 128); fold = noise(1, 10, 1.8, 1, .4)
add('canvas', flat('#f7f4ec') * (1 + .03 * we + .01 * fold - .012 * np.clip(noise(2, 40), 0, 3))[..., None], we * .35 + fold * .35, .9)
# 13 brezo / paja
s1 = noise(6, 256, .55, 1, .05); s2 = noise(10, 256, .4, 1, .09); s = np.maximum(s1, s2)
u, v, a, b = cells(1, 5); lay = ss(0, .25, v)
alb = mix(flat('#4b3a26'), flat('#b99f6d'), ss(-.6, 2.0, s)) * (.65 + .35 * lay)[..., None] * (1 + .08 * noise(1, 20))[..., None]
add('straw', alb, s * 1.6 - v * 6, .95)
# 14 tronco palmera (anillos)
wb = noise(1, 14, 1.6) * .012; vv = (V + wb) * 9; r = vv - np.floor(vv); fib = noise(6, 256, .7, 1, .10)
alb = mix(flat('#7c6d5c'), flat('#a8967c'), ss(-1.2, 1.4, fib)) * (.55 + .45 * ss(0, .22, r) * ss(1.0, .88, r))[..., None]
add('palmtrunk', alb * (1 + .08 * noise(1, 20))[..., None], ss(0, .3, r) * 3 - r * 4 + fib * .7, .92)
# 15 tronco datilera (rombos de peciolos cortados)
u, v, a, b = cells(9, 9, .5); d1 = np.abs(u - .5) * 1.0 + np.abs(v - .45) * .95; dm = ss(.52, .30, d1); rn = R.random((9, 9))[b, a]
fib = noise(6, 256, .7, 1, .12)
alb = mix(flat('#4c3d2f'), mix(flat('#8c7254'), flat('#b59a72'), rn), dm) * (1 + .1 * fib)[..., None]
alb *= (1 - .35 * ss(.35, .2, v) * dm)[..., None]
add('palmdate', alb, dm * 7 + (1 - v) * dm * 5 + fib * .8, .92)
# 16 corteza de pino
d, i = worley(70, 1, 2.2, 1.0); e = d[..., 1] - d[..., 0]; pl = ss(.004, .045, e); rn = R.random(70)[i]
alb = mix(flat('#4a352a'), mix(flat('#8a5e45'), flat('#a98068'), rn), pl) * (1 + .14 * noise(8, 256, .8, 1, .3))[..., None]
add('bark', alb, pl * 9 + noise(10, 256, .8, 1, .4) * 1.0, .93)
# 17 roca
h = noise(1, 256, 1.55); d, i = worley(16); f = (R.random(16)[i] - .5); crk = ss(.02, 0, np.abs(noise(2, 80, 1.6)) * .12)
alb = mix(flat('#8c7a65'), flat('#c2ab8c'), ss(-1.4, 1.6, h)) * (1 + .07 * noise(20, 256, .7) - .35 * crk)[..., None]
add('rock', alb, h * 7 + f * 6 - crk * 4 + noise(30, 256, .8) * .7, .93)
# 18 terracota
g = noise(2, 256, 1.2); add('terracotta', flat('#bd6d46') * (1 + .06 * g)[..., None] + .12 * ss(.6, 2, noise(1, 40))[..., None], g * .4, .85)
# 19 azulejo andaluz
n = 4; u, v, a, b = cells(n, n); x, y = u - .5, v - .5; rr = np.hypot(x, y); th = np.arctan2(y, x)
gro = ss(.03, .015, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))
star = ss(.02, -.02, rr - (.25 + .10 * np.cos(8 * th))); ring = ss(.03, .015, np.abs(rr - .40)); cor = ss(.02, 0, np.hypot(np.abs(x) - .5, np.abs(y) - .5) - .2)
cen = ss(.02, 0, rr - .11)
alb = flat('#eee9dc'); alb = mix(alb, flat('#1d4e89'), star); alb = mix(alb, flat('#e0a030'), cen); alb = mix(alb, flat('#2f7f86'), ring); alb = mix(alb, flat('#1d4e89'), cor)
alb = mix(alb * (.93 + .1 * R.random((n, n))[b, a])[..., None], flat('#9b958a'), gro)
add('azulejo', alb, -gro * 3 + noise(2, 20) * .2, .22 + .6 * gro)
# 20 mamposteria
d, i = worley(48, 1, 1.0, 1.7); e = d[..., 1] - d[..., 0]; st = ss(.012, .035, e); rn = R.random(48)[i]
alb = mix(flat('#b3a58c'), mix(flat('#8f7f69'), flat('#cbb795'), rn) * (1 + .08 * noise(6, 200, 1))[..., None], st)
add('masonry', alb, ss(0, .09, e) * 8 + noise(6, 256, 1) * 1.0, .92)
# 21 chapa quemada
g = noise(1, 200, 1.3); q = noise(1, 100, 1.4)
alb = mix(mix(flat('#1d1a19'), flat('#4b443f'), ss(-.6, 1.4, g)), flat('#8a4726') * (1 + .2 * noise(6, 256, .8))[..., None], ss(.15, 1.1, q))
alb = mix(alb, flat('#b8b0a6'), .7 * ss(1.4, 2.4, g))
add('burnt', alb, g * .9 + noise(30, 256, .6) * .5, .85)
# 22 persiana de lamas neutra
u, v, a, b = cells(1, 12); add('louver', flat('#ebe8e0') * ((.5 + .5 * ss(0, .3, v)) * (1 + .02 * noise(2, 60)))[..., None], -v * 9 + ss(0, .16, v) * 9, .5)
# 23 arena compacta
g = noise(2, 256, .9); add('sand', flat('#cda976') * (1 + .07 * g + .05 * noise(60, 256, .2))[..., None], g * 1.0 + noise(60, 256, .2) * .5, .97)
# 24 baldosa de barro / terraza
u, v, a, b = cells(3, 3, .5); gro = ss(.025, .012, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))
alb = mix(flat('#b98d6c') * (.85 + .28 * R.random((3, 3))[b, a] + .05 * noise(2, 200))[..., None], flat('#93897c'), gro)
add('tilefloor', alb, -gro * 4 + noise(4, 200) * .3, .62 + .25 * gro)
# 25 grava de azotea
d, i = worley(300); rn = R.random(300)[i]
add('gravel', mix(flat('#8d857b'), flat('#c4baa9'), rn) * (.6 + .4 * ss(.05, .0, d[..., 0]))[..., None], ss(.05, 0, d[..., 0]) * 5, .95)
# 26 rizo de toalla / colada
t = noise(60, 256, .1); add('terry', flat('#efece6') * (1 + .06 * t + .03 * noise(1, 10))[..., None], t * .9 + noise(1, 8, 1.8) * 2.2, .97)
# 27 mimbre
n = 16; u, v, a, b = cells(n, n); odd = (a + b) % 2; hh = np.where(odd, np.sin(u * np.pi) * .5 + np.sin(v * np.pi), np.sin(v * np.pi) * .5 + np.sin(u * np.pi))
add('wicker', mix(flat('#5b4025'), flat('#c39c63'), ss(.3, 1.4, hh)) * (1 + .1 * noise(2, 200, .8))[..., None], hh * 4, .75)
# 28 paja de bala
s = np.maximum(noise(8, 256, .5, 1, .08), np.maximum(noise(8, 256, .5, .1, 1), noise(12, 256, .4, .5, .12)))
add('hay', mix(flat('#6b4f23'), flat('#dcbb6c'), ss(-.4, 2.2, s)), s * 1.8, .96)
# 29 silleria menuda: seis hiladas de 20 cm (en U, como las tablas) por 2,1 m de largo (en V), con restos de revoco que tapan juntas
_R = R; R = np.random.default_rng(29)  # con su propio azar, para no mover las demas capas
wu = U + .0035 * noise(2, 14, 1.2); b = np.floor(wu * 6).astype(int) % 6; u = (wu * 6) % 1; ev = np.full((N, N), 9.); tone = np.ones((N, N, 3)); face = np.zeros((N, N))
for k in range(6):
    n = R.integers(4, 7); c = (np.cumsum(R.uniform(.6, 1.5, n)) / n + R.random()) % 1; c.sort(); vv = (V + .004 * noise(3, 20, 1.2)) % 1; d = (vv[..., None] - c) % 1; i = d.argmin(-1); w = (np.roll(c, -1) - c) % 1; a = d.min(-1); m = b == k
    ev[m] = np.minimum(a, w[i] - a)[m]; t = R.normal(1, .055, n)[:, None] * np.stack([np.ones(n), R.uniform(.955, 1.01, n), R.uniform(.88, 1.02, n)], 1); tone[m] = t[i][m]; face[m] = R.uniform(-1, 1, n)[i][m]
eu = np.minimum(u, 1 - u) * .2; ev = ev * 2.1; e = np.minimum(eu, ev) - .012 * np.clip(1 - np.hypot(eu, ev) / .03, 0, 1) + .0035 * noise(8, 90, 1.1)  # metros hasta la junta, con las esquinas romas
st = ss(.004, .0125, e); rev = ss(.2, 1.1, noise(1, 14, 1.35)); pit = ss(1.7, 2.5, noise(14, 200, .9)) * st
alb = mix(flat('#d9cfbf'), flat('#e8dfd2') * tone * (1 + .035 * noise(3, 200, 1.1) - .05 * np.clip(noise(2, 40, 1.3), 0, 3))[..., None], st) * (1 - .3 * pit)[..., None] * (1 - .16 * ss(.02, .006, e) * st)[..., None]
alb = mix(alb, flat('#ebe5da') * (1 + .02 * noise(2, 120, 1.3))[..., None], .82 * rev)
add('sillar', alb, (ss(.002, .02, e) * 4.2 + face * 1.1 * st + noise(8, 220, .9) * .55 * st - pit * 2) * (1 - .8 * rev) + noise(20, 256, .7) * .35, .9)
R = _R
# 30 vidrio / brillo neutro
add('gloss', flat('#f2f2f2'), noise(2, 12) * .04, .08 + .02 * noise(2, 60))
# 31 emisivo / blanco mate
add('matte', flat('#f4f2ee'), noise(3, 60) * .05, .7)
assert len(L) == 32

def save(name, k):
    for part in range(2):
        img = np.zeros((2048, 2048, 4), np.float32); img[..., 3] = 1
        for j in range(16):
            y, x = j // 4, j % 4; img[y * N:(y + 1) * N, x * N:(x + 1) * N, :3] = L[part * 16 + j][k]
        # fila 0 del array = abajo en Blender: capa j en (x, y) contando desde ABAJO
        im = bpy.data.images.new(name, 2048, 2048, alpha=False, float_buffer=False)
        im.colorspace_settings.name = 'Non-Color'
        im.pixels.foreach_set(img.ravel()); im.file_format = 'WEBP'; im.filepath_raw = os.path.join(OUT, f'{name}{part}.webp')
        im.save(quality=88 if k == 1 else 93)
save('mat_a', 1); save('mat_b', 2)
print('NOMBRES', [l[0] for l in L])
print('MEDIAS', [[round(float(c), 2) for c in l[1].mean((0, 1))] for l in L])
