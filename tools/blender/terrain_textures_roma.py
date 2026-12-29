"""Capas de Tarragona: roma_carreu (sillares de piedra del Medol, 3.6 m: 6 hiladas de 0.6) y roma_saulo (tierra batida dorada, 2.6 m).

blender -b --factory-startup -P tools/blender/terrain_textures_roma.py -- SALIDA [capa ...] [--prev DIR]
Usa el ruido y la salida de terrain_textures.py. Despues hay que rehacer las copias de movil (movil_texturas.py)."""
import os
_f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "terrain_textures.py")
_s = open(_f, encoding="utf8").read(); exec(_s[:_s.index("# ------------------------------------------------------------ capas")])
_save = save; save = lambda name, a, q: _save(name, a, q - 7)  # el grano fino pesa mucho y no se ve


def roma_carreu():
    T = 3.6; px = N / T; r = rs(301)
    wx, wy = spec(302, 2.2, 3, 60) * 2.6, spec(303, 2.2, 3, 60) * 2.0
    dx, dy, i, cx, cy = bricks(6, 3, 304, 0.20, wx, wy); m = 18
    f, mid, low, g = spec(305, 1.5, 14, 300), spec(306, 1.8, 6, 200), spec(307, 2.6, 1, 14), spec(308, 0.4, 90, 700)
    # borde comido: radio de canto por sillar (2-7 cm) y mordiscos
    R = (0.022 + 0.05 * r.rand(m) ** 1.6)[i] * px; bite = sm(0.7, 2.2, spec(309, 2.0, 5, 60)) * 0.05 * px
    d = np.minimum(dx, dy) - 0.006 * px - bite - f * 1.4; round_ = np.clip(d / R, 0, 1); st = 1 - (1 - round_) ** 2
    hb = (r.randn(m) * 0.009)[i]; tilt = ((r.rand(m) - .5) * 0.02)[i] * ((np.mgrid[0:N, 0:N][0] / N - cy) * T)
    # alveolos (tafoni): crecen donde la piedra es blanda
    f1, f2, k = worley(46, 310, dx=spec(311, 2, 6, 120) * 9, dy=spec(312, 2, 6, 120) * 9); soft = sm(0.1, 1.5, low + (r.randn(m) * 0.9)[i]); pr = rs(313).rand(46 * 46)[k]
    pit = np.clip(1 - f1 / (0.16 + 0.42 * pr), 0, 1) ** 0.6 * (pr > 1 - 0.75 * soft) * st
    f1b, _, kb = worley(150, 314, dx=f * 2, dy=mid * 2); por = np.clip(1 - f1b / 0.42, 0, 1) * (rs(315).rand(150 * 150)[kb] > 0.62) * st   # conchas y poros de la calcarenita
    bed = np.sin((np.mgrid[0:N, 0:N][0] / N * T * 2 * np.pi / 0.075) + 2.4 * mid + (r.rand(m) * 6.28)[i]) * 0.5
    h = st * 0.034 + (hb + tilt) * st + mid * 0.0030 + f * 0.0016 + g * 0.0004 + bed * 0.0011 * st - pit * 0.020 - por * 0.0045
    v = np.clip(r.rand(m)[i] * 0.8 + 0.1 + 0.09 * low + 0.07 * mid, 0, 1)
    c = ramp(v, [(0, col(168, 124, 74)), (0.3, col(192, 150, 96)), (0.6, col(208, 170, 116)), (0.85, col(219, 188, 140)), (1, col(190, 164, 128))]) * (1 + 0.05 * f + 0.035 * g + 0.035 * bed)[..., None]
    c = c * (1 - 0.42 * pit - 0.30 * por)[..., None]
    jo = ramp(sm(-2, 2, mid), [(0, col(96, 76, 52)), (1, col(142, 116, 80))]); e = sm(0.02, 0.5, st); c = jo * (1 - e[..., None]) + c * e[..., None]
    cr = sm(0.55, 1.9, spec(316, 1.8, 2, 240, aniso=(1, 0.16)) + 0.35 * low); c = over(c, col(74, 66, 56), 0.42 * cr)                     # costra negra por donde chorrea
    li = sm(1.1, 1.7, spec(317, 1.7, 8, 300)); c = over(c, col(196, 190, 160), 0.30 * li)
    emit("roma_carreu", c, 0.93 + 0.02 * mid - 0.05 * cr, h, T)


def roma_saulo():
    T = 2.6; base, fine, mid, low = spec(360, 2.3, 2, 400), spec(361, 0.7, 60, 500), spec(362, 1.7, 8, 160), spec(363, 2.6, 1, 6)
    h = base * 0.0035 + mid * 0.0010 + fine * 0.0004
    c = ramp(sm(-2.3, 2.3, base * 0.4 + mid * 0.5 + low * 0.6), [(0, col(176, 143, 104)), (0.45, col(204, 173, 131)), (0.8, col(219, 192, 153)), (1, col(228, 206, 171))]) * (1 + 0.045 * fine)[..., None]
    P = [col(206, 188, 158), col(186, 160, 126), col(222, 208, 182), col(168, 142, 110), col(198, 160, 120)]
    for cells, pr, hg in ((120, 0.34, 0.0028), (60, 0.16, 0.0055), (26, 0.07, 0.010)):
        f1, f2, i = worley(cells, 364 + cells); m = cells * cells; r = rs(365 + cells); keep = r.rand(m)[i] < pr; rad = (0.20 + 0.22 * r.rand(m) ** 2)[i]
        d = np.where(keep, np.clip((1 - f1 / rad) * 2.2, 0, 1) ** 0.6, 0); k = sm(0.02, 0.3, d); h = h + d * hg * (0.5 + rad); c = c * (1 - k[..., None]) + (np.array(P)[r.randint(0, len(P), m)][i] * (0.86 + 0.24 * r.rand(m))[i][..., None] * (0.78 + 0.26 * d)[..., None]) * k[..., None]
    emit("roma_saulo", c, 0.95 - 0.01 * fine, h, T)


for fn in (roma_carreu, roma_saulo):
    if WANT and fn.__name__ not in WANT: continue
    t = time.time(); fn(); print("[tex]", fn.__name__, round(time.time() - t, 1), "s", flush=True)
