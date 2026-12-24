"""Texturas PBR en mosaico del terreno (numpy dentro de Blender).

blender -b --factory-startup -P tools/blender/terrain_textures.py -- SALIDA [capa ...] [--prev DIR]
Por capa: NOMBRE_col.webp (sRGB), NOMBRE_nrm.webp (OpenGL, +Y) y NOMBRE_orm.webp (R=AO, G=rugosidad, B=altura).
Todo el ruido es espectral o de celdas en un toro, asi que las teselas casan sin costuras.
"""
import bpy, sys, os, time
import numpy as np

args = sys.argv[sys.argv.index("--") + 1:]
PREV = None
if "--prev" in args:
    i = args.index("--prev"); PREV = args[i + 1]; del args[i:i + 2]
OUT, WANT = os.path.abspath(args[0]), args[1:]
N = 1024
rs = np.random.RandomState


# ------------------------------------------------------------ utilidades
def freqs(n):
    f = np.fft.fftfreq(n) * n
    return np.meshgrid(f, np.fft.rfftfreq(n) * n, indexing="ij")


def spec(seed, beta=2.0, lo=1, hi=1e9, n=N, aniso=(1, 1)):
    """Ruido con espectro 1/f^beta limitado en banda (ciclos por tesela). Media 0, desviacion 1."""
    fy, fx = freqs(n); r = np.hypot(fy * aniso[0], fx * aniso[1]); r[0, 0] = 1
    a = r ** (-beta / 2) / (1 + (r / hi) ** 6) / (1 + (lo / r) ** 6); a[0, 0] = 0
    g = np.fft.rfft2(rs(seed).standard_normal((n, n))) * a
    x = np.fft.irfft2(g, s=(n, n)); return (x - x.mean()) / x.std()


def blur(a, px):
    n = a.shape[0]; fy, fx = freqs(n)
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * px / n) ** 2 * (fy * fy + fx * fx)), s=a.shape)


def warp(a, dx, dy):
    """Muestreo bilineal periodico desplazado (px)."""
    n = a.shape[0]; y, x = np.mgrid[0:n, 0:n]; x = x + dx; y = y + dy
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - x0, y - y0
    x0 %= n; y0 %= n; x1, y1 = (x0 + 1) % n, (y0 + 1) % n
    return (a[y0, x0] * (1 - fx) + a[y0, x1] * fx) * (1 - fy) + (a[y1, x0] * (1 - fx) + a[y1, x1] * fx) * fy


def worley(cells, seed, jit=0.95, n=N, dx=0, dy=0):
    """F1, F2 (en celdas) e identificador del punto mas cercano."""
    r = rs(seed); px, py = r.rand(cells, cells) * jit + (1 - jit) / 2, r.rand(cells, cells) * jit + (1 - jit) / 2
    y, x = np.mgrid[0:n, 0:n]; x = (x + 0.5 + dx) * cells / n; y = (y + 0.5 + dy) * cells / n
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    f1 = np.full((n, n), 9.0); f2 = f1.copy(); idd = np.zeros((n, n), int)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            cx, cy = ix + ox, iy + oy; mx, my = cx % cells, cy % cells
            d = np.hypot(cx + px[my, mx] - x, cy + py[my, mx] - y); m = d < f1
            f2 = np.where(m, f1, np.minimum(f2, d)); idd = np.where(m, my * cells + mx, idd); f1 = np.where(m, d, f1)
    return f1, f2, idd


def bricks(rows, cols, seed, jitw=0.25, dx=0, dy=0, n=N, jith=0.0):
    """Aparejo de piezas: distancia al borde en px, id y centro (0..1)."""
    r = rs(seed); y, x = np.mgrid[0:n, 0:n]; x = np.mod(x + 0.5 + dx, n) / n; y = np.mod(y + 0.5 + dy, n) / n
    hs = 1 + (r.rand(rows) - 0.5) * 2 * jith; ye = np.concatenate([[0], np.cumsum(hs / hs.sum())]); ye[-1] = 1.0
    row = np.clip(np.searchsorted(ye, y.ravel(), "right").reshape(n, n) - 1, 0, rows - 1)
    d = np.zeros((n, n)); idd = np.zeros((n, n), int); cx = np.zeros((n, n))
    for i in range(rows):
        m = row == i; w = 1 + (r.rand(cols) - 0.5) * 2 * jitw; e = np.concatenate([[0], np.cumsum(w / w.sum())]); e[-1] = 1.0
        off = r.rand() if cols > 1 else 0; u = np.mod(x[m] + off, 1); k = np.clip(np.searchsorted(e, u, "right") - 1, 0, cols - 1)
        d[m] = np.minimum(u - e[k], e[k + 1] - u); idd[m] = i * cols + k; cx[m] = np.mod((e[k] + e[k + 1]) / 2 - off, 1)
    dy_ = np.minimum(y - ye[row], ye[row + 1] - y); cy = (ye[row] + ye[row + 1]) / 2
    return d * n, dy_ * n, idd, cx, cy


sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
col = lambda r, g, b: np.array([r, g, b], float) / 255
tint = lambda c, v: np.asarray(c)[None, None, :] * v[..., None] if np.ndim(v) == 2 else c * v


def over(base, c, m):
    return base * (1 - m[..., None]) + np.asarray(c) * m[..., None]


def ramp(v, stops):
    """Rampa de color: v 0..1, stops [(pos, col)]."""
    p = [s[0] for s in stops]; return np.stack([np.interp(v, p, [s[1][k] for s in stops]) for k in range(3)], -1)


def ao_of(h, tile, k=1.0):
    """Oclusion aproximada multiescala (h en metros)."""
    o = 0
    for px in (2, 6, 18):
        o = o + np.clip((blur(h, px) - h) / (px * tile / N), 0, 2)
    return np.clip(1 - o * 0.55 * k, 0.12, 1)


def normal(h, tile):
    s = N / tile / 2
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    l = np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx / l, -gy / l, 1 / l], -1) * 0.5 + 0.5


def save(name, a, q):
    """a[fila 0] = abajo (v = 0), igual que Blender y que GL con flipY."""
    h, w = a.shape[:2]; px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(a, 0, 1)
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False); im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(px.ravel()); im.filepath_raw = os.path.join(OUT, name + ".webp"); im.file_format = "WEBP"; im.save(quality=q)
    bpy.data.images.remove(im)


def emit(name, c, rough, h, tile, aok=1.0):
    nrm = normal(h, tile); ao = ao_of(h, tile, aok); lo, hi = np.percentile(h, [0.2, 99.8]); hh = np.clip((h - lo) / (hi - lo), 0, 1)
    save(name + "_col", c, 90); save(name + "_nrm", nrm, 92); save(name + "_orm", np.stack([ao, np.clip(rough, 0.04, 1), hh], -1), 88)
    if PREV:
        global OUT
        n = nrm * 2 - 1; L = np.array([0.62, 0.45, 0.6]); L /= np.linalg.norm(L)
        lit = np.clip((n * L).sum(-1), 0, 1)[..., None] * np.array([2.4, 2.0, 1.55]) + np.array([.45, .55, .75]) * ao[..., None]
        p = (np.clip(c, 0, 1) ** 2.2) * lit; p = (p / (1 + p * 0.35)) ** (1 / 2.2)
        o, OUT = OUT, PREV; save("prev_" + name, p, 90); OUT = o


# ------------------------------------------------------------ capas
def sand():
    T = 3.0
    # rizaduras de viento: ruido de banda estrecha y direccional -> se bifurcan solas
    fy, fx = freqs(N); r = np.hypot(fy, fx) + 1e-6; ang = np.arctan2(fx, np.abs(fy))
    a = np.exp(-((r - 23) / 3.4) ** 2 - (ang / 0.23) ** 2)
    w = np.fft.irfft2(np.fft.rfft2(rs(1).standard_normal((N, N))) * a, s=(N, N)); w /= w.std()
    w = warp(w, spec(2, 3, 1, 6) * 9, spec(3, 3, 1, 6) * 9)
    rip = np.tanh(w * 0.9); rip = warp(rip, 0, rip * 3.0)            # cresta asimetrica
    amp = 0.55 + 0.45 * sm(-1.0, 0.9, spec(4, 3, 1, 5))
    lump = spec(5, 3.0, 1, 24); grain = spec(6, 0.3, 90, 600); mid = spec(7, 1.6, 20, 200)
    h = rip * amp * 0.0062 + lump * 0.004 + mid * 0.0006 + grain * 0.00042
    c = ramp(sm(-2.2, 2.2, rip * amp * 0.9 + mid * 0.45 + lump * 0.3), [(0, col(170, 139, 100)), (0.45, col(198, 168, 126)), (1, col(221, 194, 153))])
    c *= (1 + 0.055 * grain + 0.02 * mid)[..., None]
    g = rs(8).rand(N, N); g2 = blur((g > 0.9965).astype(float), 0.7) * 5; c = over(c, col(96, 72, 52), np.clip(g2, 0, 0.6))
    g3 = blur((g < 0.003).astype(float), 0.7) * 5; c = over(c, col(246, 232, 208), np.clip(g3, 0, 0.7))
    # conchas y piedrecitas
    f1, f2, i = worley(26, 9, dx=spec(13, 1.4, 20, 200) * 2.6, dy=spec(14, 1.4, 20, 200) * 2.6); rr = rs(10).rand(26 * 26); keep = rr[i] < 0.05; rad = 0.05 + 0.10 * rs(11).rand(26 * 26)[i]
    b = np.where(keep, np.clip(1 - (f1 / rad) ** 2, 0, 1), 0); h = h + np.sqrt(b) * 0.006
    pc = np.stack([rs(12).choice(v, 26 * 26)[i] for v in ([.86, .55, .72, .42], [.79, .45, .62, .39], [.68, .37, .52, .36])], -1)
    c = np.where((b > 0.02)[..., None], pc * (0.8 + 0.25 * b[..., None]), c)
    emit("sand", c, 0.93 - 0.05 * grain * 0.3 - 0.35 * (b > 0.02), h, T)


def beach():
    """Arena pisoteada: huellas, montoncitos y restos."""
    T = 4.0; r = rs(20); y, x = np.mgrid[0:N, 0:N]; px = N / T
    h = spec(21, 2.6, 2, 60) * 0.0085 + spec(22, 1.5, 30, 300) * 0.0014 + spec(23, 0.3, 90, 600) * 0.0005; dark = np.zeros((N, N))
    def dab(cx, cy, a, rx, ry, depth, rim):
        nonlocal h, dark
        dx = (x - cx + N / 2) % N - N / 2; dy = (y - cy + N / 2) % N - N / 2; ca, sa = np.cos(a), np.sin(a)
        u, v = (dx * ca + dy * sa) / rx, (-dx * sa + dy * ca) / ry; q = np.sqrt(u * u + v * v)
        inn = 1 - sm(0.72, 1.02, q); h = mix(h, h * 0.35 - depth, inn); h = h + rim * np.exp(-((q - 1.18) / 0.16) ** 2); dark = np.maximum(dark, inn * 0.5)
    for _ in range(13):                                             # rastros de pasos
        cx, cy, a = r.rand() * N, r.rand() * N, r.rand() * 6.28; L = 0.62 * px; side = 1; a2 = a
        for k in range(r.randint(3, 7)):
            ox, oy = cx - np.sin(a2) * side * 0.10 * px, cy + np.cos(a2) * side * 0.10 * px; aa = a2 + side * 0.13 + r.randn() * 0.08; d = 0.014 + r.rand() * 0.012
            dab(ox, oy, aa, .135 * px, .047 * px, d * .8, .004); dab(ox + np.cos(aa) * .06 * px, oy + np.sin(aa) * .06 * px, aa, .068 * px, .050 * px, d * .45, .001)
            dab(ox - np.cos(aa) * .085 * px, oy - np.sin(aa) * .085 * px, aa, .045 * px, .038 * px, d * .5, .001)
            cx += np.cos(a2) * L; cy += np.sin(a2) * L; a2 += r.randn() * 0.12; side = -side
    grain = spec(24, 0.3, 90, 600); mid = spec(25, 1.8, 6, 200)
    c = ramp(sm(-2.4, 2.4, mid + h * 60), [(0, col(168, 137, 98)), (0.5, col(199, 169, 127)), (1, col(219, 192, 150))]) * (1 + 0.06 * grain)[..., None]
    c = c * (1 - 0.16 * dark)[..., None]
    f1, f2, i = worley(30, 26, dx=spec(18, 1.4, 20, 200) * 2.6, dy=spec(19, 1.4, 20, 200) * 2.6); keep = rs(27).rand(900)[i] < 0.07; rad = 0.05 + 0.13 * rs(28).rand(900)[i]
    b = np.where(keep, np.clip(1 - (f1 / rad) ** 2, 0, 1), 0); h = h + np.sqrt(b) * 0.007
    pc = np.stack([rs(29).choice(v, 900)[i] for v in ([.88, .30, .72, .45], [.82, .22, .62, .40], [.72, .15, .50, .36])], -1)
    c = np.where((b > 0.02)[..., None], pc * (0.75 + 0.3 * b[..., None]), c)
    emit("beach", c, 0.94 - 0.3 * (b > 0.02), h, T)


def grass():
    """Hierba seca costera vista desde arriba: miles de briznas dibujadas a 2x."""
    T = 2.4; M = 2 * N; r = rs(30); px = M / T
    soil = spec(31, 2.2, 2, 300, n=M); c = ramp(sm(-2, 2, soil), [(0, col(92, 71, 48)), (1, col(150, 121, 84))]); H = blur(soil, 1.5) * 0.003
    dens = sm(-1.5, 0.7, blur(spec(32, 2.6, 2, 14, n=M), 2)); shades = np.array([col(196, 172, 112), col(168, 146, 88), col(214, 193, 138), col(133, 125, 70), col(110, 112, 58), col(152, 118, 74), col(226, 209, 165)])
    clumps = r.rand(620, 2) * M; cc = r.randint(0, 7, 620)
    for b in range(150):
        n = 330; k = r.randint(0, 620, n); base = clumps[k] + r.randn(n, 2) * 0.052 * px; free = r.rand(n) < 0.3; base[free] = r.rand(free.sum(), 2) * M
        ok = r.rand(n) < 0.12 + dens[base[:, 0].astype(int) % M, base[:, 1].astype(int) % M]; base, k = base[ok], k[ok]; n = len(base)
        if not n: continue
        out = base - clumps[k]; out = (out + M / 2) % M - M / 2; ang = np.arctan2(out[:, 0], out[:, 1]) + r.randn(n) * 0.9; L = (0.05 + 0.13 * r.rand(n) ** 1.5) * px; curv = r.randn(n) * 1.1
        t = np.linspace(0, 1, 170)[None]; a = ang[:, None] + curv[:, None] * t; st = L[:, None] / 170
        X = base[:, 1:2] + np.cumsum(np.cos(a) * st, 1); Y = base[:, 0:1] + np.cumsum(np.sin(a) * st, 1); w = (0.0022 + 0.0022 * r.rand(n)) * px / 2
        kind = np.where(r.rand(n) < 0.6, cc[k], r.randint(0, 7, n)); cb = shades[kind] * (0.78 + 0.4 * r.rand(n))[:, None]; lift = 0.004 + 0.022 * (b / 150)
        for o in (-1, -0.5, 0, 0.5, 1):
            ww = w[:, None] * (1 - t ** 3) * o; xi = np.floor(X - np.sin(a) * ww).astype(int) % M; yi = np.floor(Y + np.cos(a) * ww).astype(int) % M
            sh = (0.58 + 0.42 * np.sin(np.pi * np.clip(t * 0.9 + 0.12, 0, 1))) * (1 - 0.16 * abs(o)); c[yi, xi] = cb[:, None, :] * sh[..., None]
            H[yi, xi] = lift + 0.012 * np.sin(np.pi * t * 0.8) * 1.0 - abs(o) * 0.0012
    dn = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
    c = np.stack([dn(c[..., k]) for k in range(3)], -1); h = dn(H); c = c * (0.62 + 0.5 * sm(-0.004, 0.026, h))[..., None]
    emit("grass", c, 0.9 - 0.12 * sm(0.01, 0.03, h), blur(h, 0.6) * 0.8, T, 0.8)


def stones(h, c, cells, seed, prob, hgt, pal, rmin=0.22, rmax=0.5):
    """Siembra de piedras facetadas de una escala sobre h y c."""
    f1, f2, i = worley(cells, seed, dx=spec(seed + 1, 1.5, cells, cells * 5) * N / cells * 0.05, dy=spec(seed + 2, 1.5, cells, cells * 5) * N / cells * 0.05); m = cells * cells; r = rs(seed + 3)
    keep = r.rand(m)[i] < prob; rad = (rmin + (rmax - rmin) * r.rand(m) ** 2)[i]; e = np.minimum(1 - f1 / rad, (f2 - f1) * 1.6)
    dome = np.where(keep, np.clip(e * 2.4, 0, 1) ** 0.55, 0); gx, gy = (r.randn(m) * 0.25)[i], (r.randn(m) * 0.25)[i]; mask = sm(0.02, 0.25, dome)
    hs = dome * hgt * (0.5 + rad) * (1 + gx * np.sin(f1 * 6 + gy * 9)); p = np.array(pal)[r.randint(0, len(pal), m)][i] * (0.8 + 0.4 * r.rand(m))[i][..., None]
    p = p * (1 + 0.07 * spec(seed + 4, 1.0, 40, 400) + 0.0 * gx)[..., None] * (0.72 + 0.33 * dome)[..., None]
    return np.maximum(h, h * 0.5 + hs), over(c, p, mask) if False else c * (1 - mask[..., None]) + p * mask[..., None], mask


def dirt():
    T = 2.6; base = spec(40, 2.2, 2, 400); fine = spec(41, 0.6, 60, 600); mid = spec(42, 1.6, 10, 200)
    h = base * 0.005 + mid * 0.0012 + fine * 0.0006
    c = ramp(sm(-2.3, 2.3, base * 0.5 + mid * 0.8), [(0, col(112, 84, 58)), (0.5, col(154, 121, 86)), (1, col(184, 153, 113))]) * (1 + 0.07 * fine)[..., None]
    P = [col(168, 150, 126), col(142, 124, 104), col(188, 172, 148), col(118, 102, 88), col(160, 128, 98), col(200, 188, 168)]
    for cells, pr, hg in ((110, 0.5, 0.004), (58, 0.33, 0.009), (27, 0.2, 0.018), (13, 0.10, 0.030)): h, c, _ = stones(h, c, cells, 43 + cells, pr, hg, P)
    # briznas y ramitas sueltas
    emit("dirt", c, 0.93 - 0.05 * fine * 0.3, h, T)


def facets(cx, cy, seed, tilt, dx, dy):
    """Bloques angulosos: cada celda es un plano inclinado al azar. Devuelve altura (celdas), borde y numero al azar."""
    r = rs(seed); px, py = r.rand(cy, cx) * 0.9 + 0.05, r.rand(cy, cx) * 0.9 + 0.05; ta, tb, to = (r.randn(cy, cx) * tilt for _ in range(3))
    y, x = np.mgrid[0:N, 0:N]; x = (x + 0.5 + dx) * cx / N; y = (y + 0.5 + dy) * cy / N; ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    f1 = np.full((N, N), 9.0); f2 = f1.copy(); h = np.zeros((N, N)); q = np.zeros((N, N)); rnd = r.rand(cy, cx)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            mx, my = (ix + ox) % cx, (iy + oy) % cy; ux, uy = ix + ox + px[my, mx] - x, iy + oy + py[my, mx] - y; d = np.maximum(np.hypot(ux, uy), 1.25 * np.maximum(abs(ux), abs(uy))); m = d < f1
            f2 = np.where(m, f1, np.minimum(f2, d)); f1 = np.where(m, d, f1); h = np.where(m, ta[my, mx] * ux + tb[my, mx] * uy + to[my, mx], h); q = np.where(m, rnd[my, mx], q)
    return h, f2 - f1, q


def rock():
    """Arenisca estratificada: el eje v es la vertical del mundo. Bloques angulosos + lajas finas."""
    T = 7.0; y = (np.mgrid[0:N, 0:N][0] + 0.5) / N; r = rs(52)
    W = lambda s, a, lo=2, hi=60: spec(s, 2.4, lo, hi) * a
    h1, e1, q1 = facets(4, 7, 53, 0.5, W(54, 16), W(55, 12)); h2, e2, q2 = facets(9, 17, 56, 0.55, W(57, 9, 4), W(58, 6, 4)); h3, e3, q3 = facets(26, 44, 59, 0.6, W(60, 4, 8, 120), W(61, 3, 8, 120))
    rough = spec(63, 1.8, 6, 500); grain = spec(64, 0.5, 90, 600); low = spec(65, 2.6, 1, 8); wv = spec(50, 3.0, 1, 8) * 0.007 + h1 * 0.006 + rough * 0.0006
    v = np.mod(y + wv, 1); n = 34; e = np.concatenate([[0], np.cumsum(0.25 + r.rand(n) ** 2 * 1.6)]); e /= e[-1]
    k = np.clip(np.searchsorted(e, v.ravel(), "right").reshape(N, N) - 1, 0, n - 1); t = (v - e[k]) / (e[k + 1] - e[k]); hard = r.rand(n)[k]
    bed = sm(0.0, 0.16, t) * sm(1.0, 0.9, t) * hard; lam = blur(np.sin(v * 2 * np.pi * 90 + 3 * low) * sm(-0.2, 1.0, spec(66, 2, 2, 16)), 1)
    h = h1 * 0.15 + h2 * 0.055 + h3 * 0.016 + bed * 0.075 + lam * 0.0035 + rough * 0.008 + grain * 0.0012
    h = h - sm(0.05, 0, e1) * 0.05 - sm(0.06, 0, e2) * 0.02 - sm(0.08, 0, e3) * 0.006; h = blur(h, 0.8)
    tone = 0.5 + 0.17 * low + 0.16 * (q1 - 0.5) + 0.26 * (q2 - 0.5) + 0.24 * (blur(r.rand(n)[k], 3) - 0.5) + 0.05 * rough + 0.03 * lam
    c = ramp(np.clip(tone, 0, 1), [(0, col(118, 90, 66)), (0.3, col(153, 122, 91)), (0.52, col(178, 149, 115)), (0.75, col(196, 172, 139)), (1, col(212, 194, 165))])
    gris = sm(0.0, 1.6, spec(67, 2.2, 1, 40)); c = over(c, col(142, 134, 122), 0.5 * gris); c *= (1 + 0.04 * grain + 0.045 * rough)[..., None]
    cav = np.clip((blur(h, 12) - h) / 0.04, -1, 1.5); c *= (1 - 0.24 * np.clip(cav, 0, 1.5) + 0.12 * np.clip(-cav, 0, 1))[..., None]
    streak = sm(0.5, 2.1, spec(68, 1.6, 2, 300, aniso=(1, 0.16))); c = over(c, col(88, 72, 60), 0.36 * streak)
    lich = sm(1.2, 2.0, spec(69, 1.5, 8, 200)) * sm(-0.5, 0.8, rough); c = over(c, col(186, 152, 84), 0.4 * lich)
    emit("rock", c, 0.88 - 0.02 * rough, h, T, 0.8)


def asphalt():
    T = 2.4
    f1, f2, i = worley(300, 70, 0.9); r = rs(71); m = 90000; top = sm(0.10, 0.5, f2 - f1); hg = r.rand(m)[i]
    g1, g2, j = worley(150, 72, 0.9); big = np.where(rs(73).rand(22500)[j] < 0.30, sm(0.05, 0.4, g2 - g1), 0); bh = rs(74).rand(22500)[j]
    low = spec(75, 2.4, 1, 30); mid = spec(76, 1.4, 20, 160)
    h = top * hg * 0.0016 + big * (0.5 + bh) * 0.0016 + low * 0.0009 + mid * 0.0003
    pores = sm(1.5, 2.6, spec(77, 0.8, 40, 260)); h = h - pores * 0.0028
    tone = 0.5 * top * hg + 0.62 * big * bh; c = ramp(np.clip(tone, 0, 1), [(0, col(52, 51, 52)), (0.35, col(84, 82, 81)), (0.7, col(122, 118, 113)), (1, col(166, 159, 149))])
    hue = rs(78).rand(m)[i][..., None]; c = c * (1 + (hue - 0.5) * np.array([0.22, 0.05, -0.14])); c *= (1 + 0.07 * low + 0.05 * mid - 0.45 * pores)[..., None]
    emit("asphalt", c, 0.86 - 0.10 * big * bh + 0.05 * pores, h, T, 0.7)


def paving():
    """Paseo: mosaico de teselas con olas crema y almagre."""
    T = 4.0; wx, wy = spec(80, 2, 4, 120) * 1.3, spec(81, 2, 4, 120) * 1.3; R = 60
    dx, dy, i, cx, cy = bricks(R, R, 82, 0.28, wx, wy, jith=0.14); m = R * R; r = rs(83)
    d = np.minimum(dx, dy); d = np.where((dx < 5) & (dy < 5), 5 - np.hypot(5 - np.minimum(dx, 5), 5 - np.minimum(dy, 5)), d); st = sm(0.8, 4.2, d)
    # patron evaluado en el centro de cada tesela
    a = 0.115 * np.sin(2 * np.pi * cx) + 0.03 * np.sin(4 * np.pi * cx + 0.6); q = np.mod((cy + a) * 2, 1); band = (q < 0.40) | ((q > 0.62) & (q < 0.70)) | ((q > 0.83) & (q < 0.87))
    flip = r.rand(m)[i] < 0.012; band = band ^ flip
    v = r.rand(m)[i]; red = ramp(v, [(0, col(116, 48, 38)), (0.5, col(146, 66, 50)), (1, col(172, 92, 70))]); cream = ramp(v, [(0, col(188, 170, 142)), (0.5, col(214, 199, 172)), (1, col(231, 220, 198))])
    c = np.where(band[..., None], red, cream); fine = spec(84, 0.8, 40, 500); dirtm = spec(85, 2.4, 2, 60)
    c = c * (1 + 0.045 * fine + 0.05 * dirtm)[..., None]; jo = ramp(sm(-2, 2, fine + dirtm), [(0, col(104, 86, 64)), (1, col(172, 146, 108))]); c = c * st[..., None] + jo * (1 - st[..., None])
    h = st * 0.0045 + r.randn(m)[i] * 0.0009 * st + fine * 0.00025 + dirtm * 0.0011
    emit("paving", c, mix(0.95, 0.52 + 0.1 * v, st) + 0.05 * dirtm, h, T)


def cobble():
    """Adoquin del pueblo, gastado y abombado."""
    T = 2.4; wx, wy = spec(90, 2, 3, 60) * 3.0, spec(91, 2, 3, 60) * 3.0; dx, dy, i, cx, cy = bricks(20, 13, 92, 0.22, wx, wy, jith=0.16); m = 260; r = rs(93)
    R = 15; ix, iy = np.minimum(dx, R), np.minimum(dy, R); d = R - np.hypot(R - ix, R - iy); st = sm(2.2, 7.5, d + spec(94, 1.6, 20, 200) * 0.8); dome = np.clip((d - 2) / (R - 2), 0, 1) ** 0.5
    fine = spec(95, 1.2, 20, 500); g = spec(96, 0.4, 90, 600); low = spec(97, 2.2, 2, 40)
    h = dome * 0.017 + r.randn(m)[i] * 0.003 * st + fine * 0.0009 + g * 0.0003
    v = r.rand(m)[i]; c = ramp(v, [(0, col(112, 104, 97)), (0.35, col(140, 130, 119)), (0.65, col(163, 149, 131)), (0.85, col(128, 112, 98)), (1, col(182, 170, 152))]) * (1 + 0.05 * fine + 0.05 * g + 0.05 * low)[..., None]
    c *= (0.72 + 0.34 * dome)[..., None]; jo = ramp(sm(-2, 2, fine + g), [(0, col(66, 54, 41)), (1, col(128, 106, 78))]); moss = sm(0.6, 1.6, low); jo = over(jo, col(88, 92, 48), moss * 0.6)
    c = c * st[..., None] + jo * (1 - st[..., None])
    emit("cobble", c, mix(0.95, 0.58 + 0.08 * v, st), h, T)


def concrete():
    T = 3.2; low, mid, fine, g = spec(100, 2.6, 1, 30), spec(101, 1.8, 6, 300), spec(102, 0.8, 60, 600), spec(103, 0.2, 200, 700)
    por = np.zeros((N, N))
    for cells, p in ((70, 0.22), (34, 0.12)):
        f1, f2, i = worley(cells, 104 + cells); q = rs(105 + cells).rand(cells * cells)[i]; por = np.maximum(por, np.where(q < p, sm(0.2, 0.05, f1 / (0.4 + q * 5)), 0))
    f1, f2, i = worley(5, 107, dx=spec(108, 2, 2, 90) * 30, dy=spec(109, 2, 2, 90) * 30); crack = sm(0.022, 0.002, f2 - f1) * sm(0.2, 1.2, spec(110, 2.5, 1, 6))
    h = low * 0.0016 + mid * 0.0009 + fine * 0.00025 - por * 0.004 - crack * 0.006
    c = ramp(sm(-2.4, 2.4, low * 0.7 + mid * 0.7), [(0, col(134, 125, 112)), (0.5, col(168, 159, 145)), (1, col(194, 186, 171))]) * (1 + 0.03 * fine + 0.03 * g)[..., None]
    st = sm(0.7, 2.2, spec(111, 1.8, 2, 200, aniso=(1, 0.14))); c = over(c, col(98, 88, 74), 0.4 * st); rust = sm(1.7, 2.6, spec(112, 1.9, 3, 200, aniso=(1, 0.2))); c = over(c, col(140, 84, 48), 0.5 * rust)
    c *= (1 - 0.5 * np.maximum(por, crack))[..., None]
    emit("concrete", c, 0.84 + 0.05 * mid * 0.5, h, T)


def masonry():
    """Silleria de caliza."""
    T = 3.0; wx, wy = spec(120, 2, 3, 90) * 2.2, spec(121, 2, 3, 90) * 2.2; dx, dy, i, cx, cy = bricks(8, 5, 122, 0.3, wx, wy, jith=0.14); r = rs(123); m = 40
    d = 12 - np.hypot(12 - np.minimum(dx, 12), 12 - np.minimum(dy, 12)); st = sm(2.5, 7, d + spec(124, 1.4, 20, 300) * 0.9)
    f1, f2, k = worley(26, 125, dx=spec(126, 2, 6, 90) * 8, dy=spec(127, 2, 6, 90) * 8); chip = rs(128).randn(676)[k] * 0.003 + sm(0, .2, f2 - f1) * 0.002
    mid, g, low = spec(129, 1.7, 8, 400), spec(130, 0.4, 90, 600), spec(131, 2.4, 1, 20)
    h = st * 0.028 + (r.randn(m)[i] * 0.006 + chip + mid * 0.0022) * st + (1 - st) * mid * 0.0012 + g * 0.0004
    v = r.rand(m)[i]; c = ramp(v, [(0, col(158, 134, 102)), (0.4, col(186, 164, 130)), (0.75, col(203, 185, 153)), (1, col(172, 158, 136))]) * (1 + 0.06 * mid + 0.035 * g + 0.05 * low)[..., None]
    jo = ramp(sm(-2, 2, mid), [(0, col(120, 104, 82)), (1, col(168, 150, 122))]); c = c * st[..., None] + jo * (1 - st[..., None])
    sk = sm(0.5, 2.0, spec(132, 1.7, 2, 200, aniso=(1, 0.15))); c = over(c, col(84, 74, 62), 0.38 * sk)
    emit("masonry", c, 0.88 + 0.03 * mid, h, T)


def steel():
    """Pintura almagre sobre acero, desconchada y con oxido."""
    T = 2.4; low, mid, g, f = spec(140, 2.4, 1, 30), spec(141, 1.7, 6, 300), spec(142, 0.4, 90, 600), spec(143, 1.2, 20, 500)
    fl = sm(1.15, 1.35, low * 0.55 + mid * 0.75 + f * 0.25); halo = sm(0.4, 1.3, low * 0.55 + mid * 0.75); dr = sm(0.9, 2.2, spec(144, 1.7, 2, 200, aniso=(1, 0.12)))
    c = ramp(sm(-2, 2, low * 0.6 + mid * 0.5), [(0, col(134, 44, 32)), (0.5, col(160, 58, 41)), (1, col(181, 82, 60))]) * (1 + 0.025 * g)[..., None]
    c = over(c, col(98, 50, 28), 0.45 * dr + 0.35 * halo * (1 - dr)); ru = ramp(sm(-2, 2, f + g * 0.6), [(0, col(62, 34, 22)), (0.5, col(116, 62, 33)), (1, col(164, 98, 52))]); c = c * (1 - fl[..., None]) + ru * fl[..., None]
    h = -fl * 0.0014 + fl * f * 0.0006 + low * 0.0012 + mid * 0.0002 + g * 0.00006
    emit("steel", c, mix(0.46 + 0.08 * mid * 0.4 + 0.2 * dr, 0.92, fl), h, T)


def galva():
    """Acero galvanizado viejo (quitamiedos)."""
    T = 1.6; f1, f2, i = worley(44, 150, dx=spec(151, 2, 4, 90) * 5, dy=spec(152, 2, 4, 90) * 5); v = rs(153).rand(44 * 44)[i]; low, mid, g = spec(154, 2.4, 1, 30), spec(155, 1.8, 6, 300), spec(156, 0.4, 90, 600)
    c = ramp(np.clip(v * 0.5 + 0.25 + mid * 0.09, 0, 1), [(0, col(122, 125, 126)), (1, col(178, 180, 178))]) * (1 + 0.02 * g)[..., None]
    dr = sm(1.0, 2.2, spec(157, 1.8, 2, 240, aniso=(1, 0.13)) + low * 0.4); c = over(c, col(128, 76, 44), 0.75 * dr); gr = sm(0.2, 2, low); c = over(c, col(104, 94, 80), 0.35 * gr)
    h = low * 0.001 + mid * 0.0003 + g * 0.00005 + dr * 0.0003 * g
    emit("galva", c, np.clip(0.42 + 0.1 * v + 0.38 * dr + 0.2 * gr, 0, 1), h, T)


def roadwear():
    """R = grietas, G = sellados de brea, B = manchas de aceite. Tesela de 12 m a 2048."""
    global N
    N0, N = N, 2048
    def cells(c, seed, w, wob, lo=6): f1, f2, i = worley(c, seed, n=N, dx=spec(seed + 1, 2, lo, 500, n=N) * wob, dy=spec(seed + 2, 2, lo, 500, n=N) * wob); return f2 - f1
    e = cells(5, 160, 0, 60); br = sm(-0.6, 0.9, spec(163, 2, 2, 20, n=N)); R = sm(0.021, 0.004, e) * br
    e = cells(38, 164, 0, 14, 12); al = sm(1.0, 2.1, spec(167, 2.2, 1, 9, n=N)); R = np.maximum(R, sm(0.055, 0.012, e) * al * 0.8)
    e = cells(11, 168, 0, 34); R = np.maximum(R, sm(0.026, 0.004, e) * sm(0.4, 1.0, spec(171, 2, 2, 14, n=N)) * 0.8)
    e = cells(3, 172, 0, 90); wd = 0.020 + 0.006 * spec(175, 2, 10, 120, n=N); G = sm(wd, wd * 0.72, e) * sm(-0.3, 0.1, spec(176, 2, 1, 7, n=N))
    B = np.zeros((N, N)); r = rs(177); y, x = np.mgrid[0:N, 0:N]; wob = spec(178, 2, 6, 200, n=N)
    for _ in range(46):
        cx, cy, q = r.rand() * N, r.rand() * N, (0.03 + 0.28 * r.rand() ** 3) * N / 12
        d = np.hypot((x - cx + N / 2) % N - N / 2, ((y - cy + N / 2) % N - N / 2) * (0.5 + 0.5 * r.rand())); B = np.maximum(B, sm(1.25, 0.35, d / q + wob * 0.16) * (0.35 + 0.65 * r.rand()))
    B = B * (0.75 + 0.2 * spec(179, 1.2, 40, 600, n=N)); a = np.clip(np.stack([blur(R, 0.6), blur(G, 0.7), B], -1), 0, 1)
    save("roadwear", a, 86)
    if PREV:
        global OUT
        o, OUT = OUT, PREV; save("prev_roadwear", a[::2, ::2], 90); OUT = o
    N = N0


ALL = [sand, beach, grass, dirt, rock, asphalt, paving, cobble, concrete, masonry, steel, galva, roadwear]
for fn in ALL:
    if WANT and fn.__name__ not in WANT: continue
    t = time.time(); fn(); print("[tex]", fn.__name__, round(time.time() - t, 1), "s", flush=True)
