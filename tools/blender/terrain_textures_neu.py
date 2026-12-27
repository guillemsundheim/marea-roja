"""Capas del mapa nevado: neu (venteada, 3 m), neu_trepitjada (pisada y rodada, 4 m) y neu_pissarra (esquisto, 7 m).

blender -b --factory-startup -P tools/blender/terrain_textures_neu.py -- SALIDA [capa ...] [--prev DIR]
Usa el ruido y la salida de terrain_textures.py. Despues hay que rehacer las copias de movil (movil_texturas.py)."""
import os
_f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "terrain_textures.py")
_s = open(_f, encoding="utf8").read(); exec(_s[:_s.index("# ------------------------------------------------------------ capas")])


def dirn(seed, f0, w, a):
    """Ruido de banda estrecha y direccional: crestas largas en x."""
    fy, fx = freqs(N); r = np.hypot(fy, fx) + 1e-6; ang = np.arctan2(fx, np.abs(fy))
    g = np.fft.irfft2(np.fft.rfft2(rs(seed).standard_normal((N, N))) * np.exp(-((r - f0) / w) ** 2 - (ang / a) ** 2), s=(N, N)); return g / g.std()


def neu():
    """Sastrugis: crestas de viento largas y asimetricas. Casi sin contraste en el color: la lectura la da la normal."""
    T = 3.0
    big = dirn(41, 5, 2.2, 0.55); big = warp(big, spec(42, 3, 1, 6) * 14, spec(43, 3, 1, 6) * 14); big = np.tanh(big * 0.8); big = warp(big, 0, big * 14)
    rip = dirn(44, 17, 4.5, 0.34); rip = warp(rip, spec(45, 3, 1, 6) * 10, spec(46, 3, 1, 6) * 10); rip = np.tanh(rip); rip = warp(rip, 0, rip * 4)
    amp = sm(-0.4, 1.4, spec(47, 3, 1, 5)); lump = spec(48, 3.2, 1, 20); mid = spec(49, 1.8, 24, 160); grain = spec(50, 0.2, 140, 700)
    h = big * 0.0125 + rip * amp * 0.0045 + lump * 0.0055 + mid * 0.0007 + grain * 0.00026
    v = sm(-2.4, 2.4, big * 0.5 + rip * amp * 0.5 + lump * 0.8)
    c = ramp(v, [(0, col(226, 234, 243)), (0.5, col(238, 242, 247)), (1, col(248, 249, 250))]) * (1 + 0.012 * grain)[..., None]
    emit("neu", c, 0.80 - 0.06 * sm(-1, 2, big) + 0.03 * grain, h, T, 0.8)


def neu_trepitjada():
    """Pisada y rodada: placas raspadas por la cuchilla, terrones, huellas blandas y algo de gravilla."""
    T = 4.0; r = rs(60); px = N / T
    base = spec(61, 2.4, 2, 50) * 0.0055 + spec(62, 1.6, 30, 260) * 0.0014; h = base.copy(); pack = np.zeros((N, N))
    pl = sm(0.0, 0.7, spec(72, 2.6, 2, 24)); h = mix(h, 0.002 + base * 0.25 + 0.0008 * dirn(73, 60, 14, 0.10), pl); pack = np.maximum(pack, pl * 0.45)   # placas lisas con las rayas de la cuchilla
    y, x = np.mgrid[0:N, 0:N]
    for _ in range(26):                                            # huellas ya medio borradas
        cx, cy, a, rx, ry, d = r.rand() * N, r.rand() * N, r.rand() * 6.28, (0.07 + 0.10 * r.rand()) * px, (0.05 + 0.06 * r.rand()) * px, 0.004 + 0.008 * r.rand()
        dx = (x - cx + N / 2) % N - N / 2; dy = (y - cy + N / 2) % N - N / 2; q = np.hypot((dx * np.cos(a) + dy * np.sin(a)) / rx, (-dx * np.sin(a) + dy * np.cos(a)) / ry) + 0.16 * spec(74, 2, 6, 60); inn = 1 - sm(0.35, 1.15, q)
        h = h - d * inn; pack = np.maximum(pack, inn * 0.6)
    f1, f2, i = worley(34, 63, dx=spec(64, 1.6, 10, 120) * 5, dy=spec(65, 1.6, 10, 120) * 5); rr = rs(66).rand(34 * 34); cl = sm(0.2, 1.4, spec(75, 2.4, 1, 10)); keep = rr[i] < 0.08 + 0.42 * cl; rad = 0.12 + 0.32 * rs(67).rand(34 * 34)[i]
    clod = np.where(keep, np.clip(1 - (f1 / rad) ** 2, 0, 1), 0) * (1 - 0.8 * pack); h = h + np.sqrt(clod) * 0.011
    grain = spec(68, 0.25, 120, 700); lump = spec(69, 2.6, 1, 16)
    c = ramp(sm(-2.4, 2.4, base * 120 + lump * 0.5), [(0, col(208, 215, 223)), (0.5, col(225, 230, 236)), (1, col(240, 242, 245))])
    c = c * (1 - 0.10 * pack + 0.015 * grain)[..., None]; dirt = sm(0.5, 2.2, spec(70, 1.7, 3, 90)) * 0.26; c = over(c, col(152, 143, 130), dirt * (0.35 + 0.65 * pack))
    g = blur((rs(71).rand(N, N) > 0.9988).astype(float), 0.7) * 5 * sm(-0.2, 1.2, spec(76, 2.2, 1, 12)); c = over(c, col(74, 66, 58), np.clip(g, 0, 0.7))
    emit("neu_trepitjada", c, 0.78 - 0.24 * pack + 0.03 * grain, h, T, 1.0)


def cells(u, v, cu, cv, m, seed, jit=0.9):
    """Celdas en coordenadas inclinadas, periodicas segun (1, m) y (0, 3): F1, F2, identificador."""
    r = rs(seed); pu, pv = r.rand(3 * cv, cu) * jit + (1 - jit) / 2, r.rand(3 * cv, cu) * jit + (1 - jit) / 2; X, Y = u * cu, v * cv; ix, iy = np.floor(X).astype(int), np.floor(Y).astype(int)
    f1 = np.full(u.shape, 9.0); f2 = f1.copy(); idd = np.zeros(u.shape, int)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            cx, cy = ix + ox, iy + oy; mx, my = cx % cu, (cy - (cx // cu) * m * cv) % (3 * cv); d = np.hypot(cx + pu[my, mx] - X, cy + pv[my, mx] - Y); n = d < f1
            f2 = np.where(n, f1, np.minimum(f2, d)); idd = np.where(n, my * cu + mx, idd); f1 = np.where(n, d, f1)
    return f1, f2, idd


def neu_pissarra():
    """Esquisto de Nuria: lajas casi de pie (72 grados), partidas en astillas, gris pardo oscuro con oxido y liquen palido. El eje v es la vertical."""
    T = 7.0; y, x = (np.mgrid[0:N, 0:N] + 0.5) / N; W = lambda s, a, lo=1, hi=40: spec(s, 2.6, lo, hi) * a
    u = 3 * x + y + W(80, 0.030, 1, 4) + W(81, 0.0022, 8, 60); v = y + W(82, 0.020, 1, 6)
    f1, f2, a = cells(u, v, 3, 2, 1, 83); g1, g2, b = cells(u + W(84, 0.0014, 12, 120), v + u, 9, 5, 2, 85); k1, k2, d = cells(u + W(86, 0.0008, 20, 200), v - u + W(87, 0.003, 10, 90), 30, 14, 0, 88)
    q = lambda s, n, i: rs(s).rand(n)[i]
    # cada astilla es un plano algo girado: escalones entre lajas
    fu = np.mod(u * 9, 1) - 0.5; tw = (q(90, 135, b) - 0.5) * fu
    fol = np.sin(2 * np.pi * (u * 60 + 0.8 * spec(91, 2.6, 1, 8))) * sm(-0.6, 1.0, spec(92, 2.2, 2, 24)); fin = np.sin(2 * np.pi * (u * 150 + 1.0 * spec(93, 2.6, 1, 10))) * sm(-0.3, 1.2, spec(94, 2.0, 3, 30))
    rough = spec(95, 1.8, 6, 500); grain = spec(96, 0.5, 90, 600); low = spec(97, 2.6, 1, 7)
    h = q(98, 18, a) * 0.15 + q(99, 135, b) * 0.085 + tw * 0.06 + q(100, 1260, d) * 0.026 + fol * 0.0045 + fin * 0.0016 + rough * 0.004 + grain * 0.0010
    h = h - sm(0.05, 0, f2 - f1) * 0.04 - sm(0.06, 0, g2 - g1) * 0.018 - sm(0.08, 0, k2 - k1) * 0.005; h = blur(h, 0.7)
    tone = 0.46 + 0.10 * low + 0.20 * (q(101, 18, a) - 0.5) + 0.36 * (q(102, 135, b) - 0.5) + 0.34 * (q(103, 1260, d) - 0.5) + 0.05 * rough + 0.022 * fol + 0.01 * fin
    c = ramp(np.clip(tone, 0, 1), [(0, col(44, 42, 44)), (0.3, col(70, 64, 60)), (0.5, col(91, 83, 75)), (0.75, col(117, 109, 99)), (1, col(148, 141, 130))])
    blau = sm(0.52, 0.80, q(104, 135, b)); c = over(c, col(82, 86, 92), 0.42 * blau)                                     # lajas grises con brillo de mica
    c *= (1 + 0.05 * grain + 0.05 * rough)[..., None]; cav = np.clip((blur(h, 10) - h) / 0.03, -1, 1.5); c *= (1 - 0.34 * np.clip(cav, 0, 1.5) + 0.20 * np.clip(-cav, 0, 1))[..., None]
    ox = sm(0.7, 2.0, spec(105, 1.8, 2, 200, aniso=(1, 0.3)) + 0.5 * (q(106, 135, b) - 0.5)); c = over(c, col(116, 78, 48), 0.34 * ox)
    li = sm(1.3, 2.1, spec(107, 1.8, 10, 200) + 0.9 * sm(0.2, 1.8, spec(108, 2.4, 1, 6)) - 0.3) * np.clip(1 - cav, 0, 1); c = over(c, col(150, 152, 128), 0.5 * li)
    emit("neu_pissarra", c, 0.80 - 0.14 * blau * sm(0.4, -0.4, cav) + 0.03 * rough, h, T, 0.9)


for fn in (neu, neu_trepitjada, neu_pissarra):
    if WANT and fn.__name__ not in WANT: continue
    t = time.time(); fn(); print("[tex]", fn.__name__, round(time.time() - t, 1), "s", flush=True)
