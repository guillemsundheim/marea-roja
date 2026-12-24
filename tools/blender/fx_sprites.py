# Atlas de liquidos (chorros balisticos con ligamentos) y calcomanias. blender -b --factory-startup -P fx_sprites.py -- <dir_salida> [liquid] [decals]
# Formato: R,G = normal xy, B = espesor.
import sys, os, numpy as np, OpenImageIO as oiio
a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; WHAT = a[1:] or ['liquid', 'decals']


def save(name, im, q='webp:88'):
    im = np.ascontiguousarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)); p = os.path.join(OUT, name)
    o = oiio.ImageOutput.create(p); sp = oiio.ImageSpec(im.shape[1], im.shape[0], im.shape[2], 'uint8'); sp.attribute('Compression', q); o.open(p, sp); o.write_image(im); o.close(); print(name, im.shape, os.path.getsize(p) // 1024, 'KB')


def splat(F, x, y, r, w, dx=None, dy=None, st=None):
    """Suma gotas gaussianas (elipses estiradas en la direccion dx,dy con factor st) al campo F. x,y,r en pixeles."""
    H, W = F.shape; st = np.ones_like(r) if st is None else st; dx = np.ones_like(r) if dx is None else dx; dy = np.zeros_like(r) if dy is None else dy
    for i in range(len(x)):
        R = r[i] * max(st[i], 1) * 2.2 + 1; x0, x1, y0, y1 = int(max(0, x[i] - R)), int(min(W, x[i] + R + 2)), int(max(0, y[i] - R)), int(min(H, y[i] + R + 2))
        if x1 <= x0 or y1 <= y0: continue
        X = np.arange(x0, x1) - x[i]; Y = (np.arange(y0, y1) - y[i])[:, None]; u = (X * dx[i] + Y * dy[i]) / (r[i] * st[i]); v = (-X * dy[i] + Y * dx[i]) / r[i]
        F[y0:y1, x0:x1] += w[i] * np.exp(-1.6 * (u * u + v * v))


def down(F, k): h, w = F.shape; return F.reshape(h // k, k, w // k, k).mean((1, 3))


def blur(F, s):
    n = int(s * 3) + 1; k = np.exp(-0.5 * (np.arange(-n, n + 1) / s) ** 2); k /= k.sum()
    F = np.apply_along_axis(lambda m: np.convolve(m, k, 'same'), 0, F); return np.apply_along_axis(lambda m: np.convolve(m, k, 'same'), 1, F)


def noise(n, cells, rs):
    g = rs.random((cells + 1, cells + 1)); g[-1] = g[0]; g[:, -1] = g[:, 0]; t = np.linspace(0, cells, n, endpoint=False); i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
    A = g[i][:, i] * (1 - f) + g[i][:, i + 1] * f; B = g[i + 1][:, i] * (1 - f) + g[i + 1][:, i + 1] * f; return A * (1 - f[:, None]) + B * f[:, None]


def fbm(n, c, o, rs): return sum(noise(n, c * 2 ** k, rs) * 0.5 ** k for k in range(o)) / sum(0.5 ** k for k in range(o))


def encode(T, nstr, edge=6):
    """espesor -> normales por gradiente + espesor, con margen vacio en el borde de la celda"""
    n = T.shape[0]; r = np.minimum(np.arange(n), np.arange(n)[::-1]) / edge; m = np.clip(np.minimum(r[:, None], r[None]), 0, 1); T = T * m
    S = blur(T, 0.8); gy, gx = np.gradient(S); nx = np.clip(-gx * nstr, -1, 1); ny = np.clip(gy * nstr, -1, 1); return np.stack([nx * .5 + .5, ny * .5 + .5, T], -1)


def burst(kind, frames, seed, N=256, ss=2):
    """Rafaga: chorros continuos que se rompen en gotas. Fila 0 arriba."""
    rs = np.random.default_rng(seed); n = N * ss; out = []; parts = []
    P = dict(water=dict(j=120, m=120, r=(0.0016, 0.0062), v=(0.7, 2.25), spread=0.62, g=2.6, T=1.2, br=.05), blood=dict(j=64, m=100, r=(0.0018, 0.0085), v=(0.6, 2.4), spread=1.15, g=1.7, T=0.95, br=.035),
             sand=dict(j=110, m=130, r=(0.0016, 0.0050), v=(0.5, 2.3), spread=0.72, g=2.3, T=1.2, br=.09))[kind]
    for j in range(P['j']):
        ang = rs.normal(0, P['spread']) if kind != 'water' else np.arcsin(rs.uniform(-1, 1)) * 0.62; v0 = rs.uniform(*P['v']) * (1 - 0.25 * abs(ang)); m = P['m']; s = np.linspace(0, 1, m)
        wob = np.cumsum(rs.normal(0, 0.022, m)); v = v0 * (1 - 0.72 * s) * (1 + rs.normal(0, .035, m)); an = ang + wob * 0.5 + rs.normal(0, 0.02, m)
        t0 = s * rs.uniform(0.06, 0.16); r = np.interp(s, [0, .1, .6, 1], [1.2, .8, .8, .4]) * rs.uniform(*P['r']) * (1 + rs.normal(0, .3, m)).clip(.3, 2)
        parts.append(np.stack([np.sin(an) * v, np.cos(an) * v, t0, r, np.full(m, rs.uniform(-.05, .05))], 1))
    p = np.concatenate(parts); vx, vy, t0, r, x0 = p.T; jx, jy = rs.normal(0, P['br'], (2, len(vx)))  # las gotas se separan al volar: el chorro se rompe
    for f in range(frames):
        t = (f + 0.6) / frames * P['T']; tt = t - t0; ok = tt > 0; dr = 1.1; d = (1 - np.exp(-dr * tt)) / dr
        X = x0 + (vx + jx) * d * 0.74; Y = -0.44 + (vy + jy) * d * 0.95 - 0.5 * P['g'] * tt ** 2 * 0.58; VX = vx * np.exp(-dr * tt) * .62; VY = vy * np.exp(-dr * tt) * .86 - P['g'] * tt * .55
        ok &= (Y > -0.47) & (abs(X) < .49) & (Y < .49); sp = np.hypot(VX, VY) + 1e-6; F = np.zeros((n, n)); age = f / frames
        shrink = 1 - 0.45 * age
        splat(F, (X[ok] + .5) * n, (.5 - Y[ok]) * n, np.maximum(r[ok] * n * shrink, .7), np.full(ok.sum(), 1.15 if kind != 'sand' else .8), VX[ok] / sp[ok], -VY[ok] / sp[ok], 1 + np.minimum(sp[ok] * (3.2 if kind != 'sand' else 2.2), 5.5) * (1 - .6 * age))
        if kind == 'water': T = np.clip((1 - np.exp(-F * 1.0) - .16) * 1.25, 0, 1); B = blur(down(F, 4), 5).repeat(4, 0).repeat(4, 1); T = np.maximum(T * .95, .42 * (1 - np.exp(-B * 1.5)) * fb(n, seed, f))
        elif kind == 'blood': T = np.clip((1 - np.exp(-F * 1.3) - .2) * 1.3, 0, 1)
        else: B = blur(down(F, 4), 6).repeat(4, 0).repeat(4, 1); T = np.clip(1 - np.exp(-F * .7), 0, 1) * .85 + .5 * (1 - np.exp(-B * 1.1)) * fb(n, seed, f)
        out.append(encode(down(T, ss), 5.0 if kind != 'sand' else 3.0))
    return out


_fb = {}
def fb(n, seed, f):
    if seed not in _fb: _fb[seed] = fbm(n, 5, 5, np.random.default_rng(seed + 100))
    return np.clip(np.roll(_fb[seed], f * 6, 0) * 2.2 - .45, 0, 1)


def cluster(kind, seed, N=256, ss=2):
    rs = np.random.default_rng(seed); n = N * ss; F = np.zeros((n, n)); m = 1500 if kind == 'mist' else 260
    a = rs.uniform(0, 6.283, m); q = np.abs(rs.normal(0, .17, m)).clip(0, .46); r = rs.gamma(1.3, .0013 if kind == 'mist' else .0036, m).clip(.0012, .03) * (1 - q)
    an = a + rs.normal(0, .3, m); splat(F, (.5 + np.cos(a) * q) * n, (.5 + np.sin(a) * q) * n, np.maximum(r * n, .7), np.full(m, 1.2), np.cos(an), np.sin(an), 1 + rs.random(m) * 3.5)
    T = np.clip((1 - np.exp(-F * 1.2) - .12) * 1.2, 0, 1)
    if kind == 'mist': y, x = np.mgrid[0:n, 0:n] / n - .5; T = np.maximum(T * .9, .5 * np.exp(-(x * x + y * y) * 17) * np.clip(fbm(n, 4, 5, rs) * 2.4 - .7, 0, 1))
    return encode(down(T, ss), 4.5)


def decal(kind, seed, N=512, ss=2):
    rs = np.random.default_rng(seed); n = N * ss; y, x = np.mgrid[0:n, 0:n] / n - .5; rad = np.hypot(x, y); th = np.arctan2(y, x)
    if kind in ('blood', 'smear'):
        F = np.zeros((n, n)); m = 34; a = rs.uniform(0, 6.283, m); q = np.abs(rs.normal(0, .075, m)); splat(F, (.5 + np.cos(a) * q) * n, (.5 + np.sin(a) * q) * n, rs.uniform(.018, .06, m) * n, np.full(m, 1.1))
        for j in range(46):  # salpicones radiales con cola
            a = rs.uniform(0, 6.283); L = rs.uniform(.12, .45) * rs.uniform(.6, 1); k = 26; s = np.linspace(.12, 1, k) ** rs.uniform(.6, 1.3); wob = np.cumsum(rs.normal(0, .006, k)); w = rs.uniform(.0028, .0085) * (1.5 - s) ; keep = rs.random(k) < (1.15 - s * .75)
            X = .5 + np.cos(a + wob) * L * s; Y = .5 + np.sin(a + wob) * L * s; splat(F, X[keep] * n, Y[keep] * n, w[keep] * n, np.full(keep.sum(), 1.2), np.full(keep.sum(), np.cos(a)), np.full(keep.sum(), np.sin(a)), np.full(keep.sum(), 2.6))
            if rs.random() < .75: e = L * rs.uniform(1.0, 1.12); splat(F, np.array([.5 + np.cos(a + wob[-1]) * e]) * n, np.array([.5 + np.sin(a + wob[-1]) * e]) * n, np.array([rs.uniform(.004, .013)]) * n, np.array([1.6]), np.array([np.cos(a)]), np.array([np.sin(a)]), np.array([1.5]))
        m = 240; a = rs.uniform(0, 6.283, m); q = rs.beta(1.6, 2.2, m) * .48; splat(F, (.5 + np.cos(a) * q) * n, (.5 + np.sin(a) * q) * n, rs.gamma(1.5, .0017, m).clip(.001, .012) * n, np.full(m, 1.4))
        T = 1 - np.exp(-F * 1.5); T = np.clip((T - .3) / .22, 0, 1) * (.5 + .5 * np.clip((T - .3) / .7, 0, 1)) * (.82 + .3 * fbm(n, 6, 4, rs)); rim = np.clip(1 - np.abs(T - .45) * 5, 0, 1) * .15
        return encode(down(np.clip(T + rim, 0, 1), ss), 7.0)
    if kind == 'scorch':
        f1 = fbm(n, 5, 6, rs); ang = np.zeros_like(x)
        for k in range(26): a = rs.uniform(-3.1416, 3.1416); dd = np.abs((th - a + np.pi) % (2 * np.pi) - np.pi); ang += np.exp(-(dd / rs.uniform(.02, .07)) ** 2) * rs.uniform(.3, 1)
        R = .25 + .1 * (f1 - .5) + .13 * np.clip(ang, 0, 1.3); T = np.clip(1 - rad / R, 0, 1) ** .55 * (.5 + .9 * f1); T = np.maximum(T, np.clip(.8 - rad * 2.6, 0, 1) * .75) * np.clip((.49 - rad) / .1, 0, 1)
        return encode(down(np.clip(T, 0, 1), ss), 2.0)
    if kind == 'oil':
        F = np.zeros((n, n)); m = 26; a = rs.uniform(0, 6.283, m); q = rs.uniform(0, .2, m); splat(F, (.5 + np.cos(a) * q) * n, (.5 + np.sin(a) * q) * n, rs.uniform(.04, .1, m) * n, np.full(m, .9)); m = 40; a = rs.uniform(0, 6.283, m); q = rs.uniform(.2, .44, m); splat(F, (.5 + np.cos(a) * q) * n, (.5 + np.sin(a) * q) * n, rs.uniform(.003, .016, m) * n, np.full(m, 1.5))
        T = 1 - np.exp(-F * 1.4); return encode(down(np.clip((T - .3) / .12, 0, 1) * (.75 + .25 * T), ss), 5.0)


def grid(cells, cols): rows = [np.concatenate(cells[i:i + cols], 1) for i in range(0, len(cells), cols)]; return np.concatenate(rows, 0)


if 'liquid' in WHAT: save('liquido.webp', grid(burst('water', 16, 3) + burst('blood', 16, 5) + burst('sand', 16, 8) + [cluster('mist', 20 + i) for i in range(8)] + [cluster('gob', 40 + i) for i in range(8)], 8))
if 'decals' in WHAT: save('calcos.webp', grid([decal('blood', 1), decal('blood', 2), decal('blood', 3), decal('blood', 4), decal('scorch', 5), decal('scorch', 6), decal('oil', 7), decal('oil', 8)], 4), 'webp:92')
