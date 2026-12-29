// Muro del hotel y del Balco del Mediterrani sobre la bajada: zocalo, pilastras, uno o dos ordenes de arcos ciegos, escalera tras la reja y, en lo alto, la
// barandilla de forja del Balco (1889). Acaba en la roca, antes del viaducto.
import { arcada, cami, capsa, cara, CAR, CIC, mata, pla, punt } from './obra_roma.js';
import { sAt } from './obra_comu.js';
import { CALC, L, MARBRE, MOVIL, PEDRA, T, U1, V, acera, cadena, clamp, cotaS, fbm, h1, hw, lerp, per, pl, punts, salt, smoothstep, solat, vareta, vorada, vorera } from './obra_tarragona_comu.js';

const A = 2874, B = 3107, BAL = 2948, N = 29, OR = [0.95, 1.04, 1.20], ESC = [23, 21].map((i) => 3107 - (i * (3107 - 2874)) / 29); // principio y fin del muro, principio de la barandilla del Balco, pilastras y escalera (s)
const um0 = (a, b) => (a + b) / 2 > ESC[0] && (a + b) / 2 < ESC[1], e = (s) => pl(s, 1) + 0.9 * Math.max(0, 1 - (s - A) / 8) ** 1.7 * 0, cim = (s) => cotaS(s) + Math.max(1.1, salt(s, 1) + 0.05), VERD = { layer: L.concrete, tint: [0.055, 0.088, 0.080] };

export function build(M) {
  const W = vorera(1, A, B, e, 4), n = W.S.length - 1, p = W.pts, GR = 3.2; // el camino empieza abajo, junto al viaducto, y sube; la punta se cierra con el grueso del muro
  const q = T.sample(B, 0, {}), dins = (k) => [p[0][0] + q.rx * k, p[0][1] + q.rz * k], C = cami([dins(GR), ...p]), u0 = GR, S = (u) => (u < u0 ? B : W.S[0] + ((W.S[n] - W.S[0]) * (u - u0)) / (C.L - u0)), U = (s) => u0 + ((B - s) * (C.L - u0)) / (B - A);
  solat(M, 1, A - 4, B + 6, (s) => e(s) + 0.08, { layer: L.concrete, tint: [1.0, 0.97, 0.92] });
  // punta: lienzo liso de cara al viaducto y, por si asoma sobre la roca, el trasdos
  { const y0 = cotaS(B) - 1.5, y1 = cim(B); cara(M, C, 0, GR, y0, y1 - 0.5, 0.001, CAR, { peu: cotaS(B), cim: y1, to: OR }); capsa(M, C, -0.1, GR + 0.12, y1 - 0.55, y1 + 0.02, -0.6, 0.14, PEDRA); capsa(M, C, 0, GR + 0.1, y0, y0 + 2.45, -0.1, 0.12, PEDRA); for (let u = GR; u < GR + 24; u += 4) cara(M, C, u, u + 4, cim(S(u)) - 9, [cim(S(u + 0.01)), cim(S(u + 4))], -GR, CIC, { peu: 0, cim: y1 + 4, to: [1.1, 0.98, 0.82] }); }
  const G = MOVIL ? 1.0 : 0.9; for (let i = 0; i < N; i++) {
    const s1 = lerp(B, A, i / N), s0 = lerp(B, A, (i + 1) / N), a = U(s1), b = U(s0), ya = cotaS(s1), yb = cotaS(s0), hi = Math.max(ya, yb), lo = Math.min(ya, yb) - 0.4, t0 = cim(s1), t1 = cim(s0), top = Math.min(t0, t1) - 0.55, um = (a + b) / 2, esc = um0(s0, s1); if (esc) continue;
    const pan = (u0, u1, y0, y1, o = 0.001, m = CAR, x = {}) => cara(M, C, u0, u1, y0, y1, o, m, { peu: hi - 0.2, cim: top + 0.5, to: OR, ...x });
    let y = lo; for (let k = 0; k < 2; k++) { // ordenes de arcos ciegos
      const y0 = k ? y + 0.55 : hi + 1.0, R = 1.95, ys = y0 + (k ? 1.75 : 1.45), yc = ys + R + 0.85; if (yc + 0.3 > top) break; const c0 = um - R, c1 = um + R, seg = MOVIL ? 6 : 10;
      pan(a, b, y, y0); pan(a, c0, y0, ys); pan(c1, b, y0, ys); capsa(M, C, c0 - 0.15, c1 + 0.15, y0 - 0.16, y0, -0.4, 0.10, PEDRA); // antepecho
      let px = c0, py = ys; pan(a, c0, ys, yc); pan(c1, b, ys, yc); for (let j = 1; j <= seg; j++) { const t = Math.PI * (1 - j / seg), x = um + (R + 0.55) * Math.cos(t), z = ys + (R + 0.55) * Math.sin(t), x0 = clamp(px, c0, c1), x1 = clamp(x, c0, c1); if (x1 - x0 > 0.01) pan(x0, x1, [j === 1 ? ys : py, z], yc); px = x; py = z; }
      const m = { layer: L.masonry, k: 0.6 }; pan(c0 - 0.02, c1 + 0.02, y0, ys + R, -G * (k ? 0.5 : 0.8), m, { to: [0.92, 0.84, 0.72], f: 0.85, sg: 1 }); arcada(M, C, um, ys, R, { off: 0, dv: 0.62, n: MOVIL ? 9 : 13, surt: 0.05, fons: G * (k ? 0.5 : 0.8), to: OR, clau: 0.18 });
      for (const [x, g] of [[c0, 1], [c1, -1]]) { const P = (o, h) => punt(C, x, o, h), z = G * (k ? 0.5 : 0.8); pla(M, g > 0 ? [P(0, y0), P(-z, y0), P(-z, ys), P(0, ys)] : [P(-z, y0), P(0, y0), P(0, ys), P(-z, ys)], CAR, 0.72, OR); }
      capsa(M, C, a, b, yc, yc + 0.22, -0.1, 0.13, PEDRA); y = yc + 0.22;
    }
    pan(a, b, y, [t0 - 0.5, t1 - 0.5]); if (top - y > 2.6) { for (const x of [0.3, 0.7]) { const z = lerp(a, b, x), h = lerp(y, top, 0.55); capsa(M, C, z - 0.09, z + 0.09, h - 0.12, h + 0.12, -0.05, 0.02, { layer: L.concrete, tint: [0.10, 0.09, 0.08] }); } }
    if (!MOVIL && h1(i * 7) < 0.5) { const x = lerp(a, b, 0.15 + 0.7 * h1(i * 3)), g = C.at(x); mata(M, punt(C, x, 0.02, lerp(y, top, 0.2 + 0.6 * h1(i * 11))), V(g.fx, 0, g.fz), 0.4 + 0.5 * h1(i * 13), { id: i, cau: 1.2 }); }
  }
  for (let i = 0; i <= N; i++) { const s = lerp(B, A, i / N), u = clamp(U(s), u0 + 0.35, C.L - 0.35); if (s > ESC[0] + 1 && s < ESC[1] - 1) continue; const y = cotaS(s), t = cim(s) - 0.55; if (t - y < 1.2) continue; capsa(M, C, u - 0.42, u + 0.42, y - 0.5, t, -0.1, 0.17, CAR, { to: [0.92, 1.01, 1.18] }); capsa(M, C, u - 0.50, u + 0.50, y - 0.5, y + 0.95, -0.1, 0.25, PEDRA); }
  // zocalo y cornisa seguidos
  for (let u = u0; u < C.L - 0.05; u += 4) { const v = Math.min(C.L, u + 4), sa = S(u + 0.01), sb = S(v), k = clamp(U((ESC[0] + ESC[1]) / 2), u, v); const ya = cotaS(sa), yb = cotaS(sb), ta = cim(sa), tb = cim(sb), f = (y0, y1, z0, z1, o0, o1, m) => { const P = (q, o, h) => punt(C, q, o, h); pla(M, [P(u, o1, y0), P(v, o1, y1), P(v, o1, z1), P(u, o1, z0)], m); pla(M, [P(u, o1, z0), P(v, o1, z1), P(v, o0, z1), P(u, o0, z0)], m); if (y0 > ya + 1.5) pla(M, [P(v, o1, y1), P(u, o1, y0), P(u, o0, y0), P(v, o0, y1)], m, 0.7); }; void k;
    if (!(sb < ESC[1] && sa > ESC[0])) f(ya - 0.5, yb - 0.5, ya + 0.75, yb + 0.75, -0.05, 0.12, PEDRA); f(ta - 0.55, tb - 0.55, ta - 0.30, tb - 0.30, -0.05, 0.14, PEDRA); f(ta - 0.30, tb - 0.30, ta + 0.02, tb + 0.02, -3.2, 0.30, PEDRA); if (sb < BAL) f(ta, tb, ta + 0.78, tb + 0.78, -0.42, 0.02, { ...CAR, tint: OR }); }
  escala(M, C, U); baranaBalco(M, C, U, u0);
  cadena(1, A, B, (s) => e(s) - 0.27, 3.4, 1.4);
}

/** Escalera de la calle a la terraza, metida en el grueso del muro: antepecho inclinado, peldanos y verja abajo. */
function escala(M, C, U) {
  const a = U(ESC[1]), b = U(ESC[0]), y0 = cotaS(ESC[0]) + 0.1, y1 = cim(ESC[1]), n = Math.round((y1 - y0) / 0.175), h = (y1 - y0) / n, z = 1.45, up = (u) => clamp((b - 1.7 - u) / (b - 1.7 - a - 1.2), 0, 1), lin = (u) => y0 + (y1 - y0) * up(u), P = (u, o, y) => punt(C, u, o, y); // sube de b hacia a
  const K = 8; for (let i = 0; i < K; i++) { const p = lerp(a, b, i / K), q = lerp(a, b, (i + 1) / K), g = (u) => Math.min(lin(u) + 0.95, cim(lerp(ESC[1], ESC[0], (u - a) / (b - a)))); const bs = Math.min(cotaS(ESC[1]), cotaS(ESC[0])) - 0.5, sm = lerp(ESC[1], ESC[0], (i + 0.5) / K);
    cara(M, C, p, q, bs, Math.max(cim(ESC[0]), cim(ESC[1])) - 0.3, -z, CIC, { peu: y0, cim: y1 + 1, to: [1.10, 0.98, 0.82], sg: 1 }); if (i === K - 1) continue;
    cara(M, C, p, q, bs, [g(p), g(q)], 0.001, CAR, { peu: cotaS(sm), cim: y1, to: OR }); for (const [o0, o1, d] of [[-0.34, 0.08, 0]]) { pla(M, [P(p, o1, g(p) - 0.02), P(q, o1, g(q) - 0.02), P(q, o1, g(q) + 0.13), P(p, o1, g(p) + 0.13)], PEDRA); pla(M, [P(p, o1, g(p) + 0.13), P(q, o1, g(q) + 0.13), P(q, o0, g(q) + 0.13), P(p, o0, g(p) + 0.13)], PEDRA); void d; } pla(M, [P(q, -0.34, g(q) - 2), P(p, -0.34, g(p) - 2), P(p, -0.34, g(p) + 0.13), P(q, -0.34, g(q) + 0.13)], CAR, 0.85, OR); }
  for (let i = 0; i < n; i++) { const u = b - 1.7 - (i * (b - a - 2.9)) / n, w = (b - a - 2.9) / n; capsa(M, C, u - w, u, y0 + h * i - 0.1, y0 + h * (i + 1), -z, -0.33, CALC, { baix: false }); }
  const s = ESC[0] + 0.8, q0 = b - 1.72, q1 = b - 0.35; for (const u of [q0, q1]) capsa(M, C, u - 0.2, u + 0.2, y0 - 0.5, y0 + 2.7, -0.5, 0.12, CAR, { to: OR }); capsa(M, C, q0 - 0.3, q1 + 0.3, y0 + 2.7, y0 + 2.95, -0.5, 0.2, PEDRA); for (let i = 1; i < (MOVIL ? 4 : 8); i++) { const u = lerp(q0 + 0.2, q1 - 0.2, i / (MOVIL ? 4 : 8)); vareta(M, s, P(u, -0.1, y0), P(u, -0.1, y0 + 2.45), 0.03, 0.03, VERD); } for (const y of [0.3, 1.2, 2.4]) vareta(M, s, P(q0 + 0.2, -0.1, y0 + y), P(q1 - 0.2, -0.1, y0 + y), 0.05, 0.05, VERD);
  capsa(M, C, q1 + 0.2, b + 0.02, y0 - 0.5, cim(ESC[0]) - 0.5, -z, 0.001, CAR, { to: OR });
}

/** Cinta plana de forja por una polilinea [[u, y], ...]: dos caras. */
function fleix(M, C, P, o, w, m, s) { for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w / 2, ny = (dx / l) * w / 2, q = [punt(C, a[0] - nx, o, a[1] - ny), punt(C, b[0] - nx, o, b[1] - ny), punt(C, b[0] + nx, o, b[1] + ny), punt(C, a[0] + nx, o, a[1] + ny)]; M.quad(s, q[0], q[1], q[2], q[3], m); M.quad(s, q[1], q[0], q[3], q[2], m); } }
/** Barandilla del Balco del Mediterrani: modulo de 3,5 m con balaustres finos de collarin y hojas en V, arcos en U entre ellos y pie grueso con volutas. */
function baranaBalco(M, C, U, u0) {
  const a = 0.25, b = U(BAL), n = Math.round((b - a) / 3.5), k = (b - a) / n, o = 0.02, yT = (u) => cim(u < u0 ? B : lerp(B, A, (u - u0) / (C.L - u0))) + 0.02;
  for (let i = 0; i < n; i++) { const p = a + i * k, q = p + k, y0 = yT(p), y1 = yT(q), y = (u) => lerp(y0, y1, (u - p) / k), s = sAt(C.at(p + 0.1).x, C.at(p + 0.1).z), P = (u, h) => punt(C, u, o, y(u) + h);
    { const f = (l, h) => [punt(C, p, l, y0 + h), punt(C, q, l, y1 + h)], [A0, A1] = f(0.18, 0), [B0, B1] = f(0.18, 0.25), [D0, D1] = f(-0.2, 0.25); pla(M, [A0, A1, B1, B0], MARBRE); pla(M, [B0, B1, D1, D0], MARBRE); }
    for (const [h, w] of [[1.30, 0.075], [0.37, 0.045]]) vareta(M, s, P(p, h), P(q, h), w, w * 0.7, VERD); if (MOVIL) { for (let j = 0; j < 4; j++) { const u = p + (j * k) / 4; vareta(M, s, P(u, 0.25), P(u, 1.3), j ? 0.05 : 0.11, j ? 0.05 : 0.11, VERD); } continue; }
    vareta(M, s, P(p, 0.2), P(p, 1.56), 0.10, 0.10, VERD); for (const [h, w, z] of [[0.62, 0.16, 0.06], [1.30, 0.16, 0.08], [1.56, 0.15, 0.10]]) capsa(M, C, p - w / 2, p + w / 2, y(p) + h, y(p) + h + z, o - w / 2, o + w / 2, VERD);
    for (const g of [-1, 1]) { const Q = []; for (let j = 0; j <= 7; j++) { const t = j / 7, r = 0.21 * (1 - 0.62 * t), f = 3.5 - t * 6.6; Q.push([p + g * (0.27 + Math.cos(f) * r), y(p) + 1.03 + Math.sin(f) * r]); } Q.unshift([p + g * 0.055, y(p) + 0.45]); fleix(M, C, Q, o, 0.042, VERD, s); }
    for (let j = 1; j < 7; j++) { const u = p + (j * k) / 7; vareta(M, s, P(u, 0.25), P(u, 1.28), 0.034, 0.034, VERD); capsa(M, C, u - 0.045, u + 0.045, y(u) + 0.66, y(u) + 0.72, o - 0.045, o + 0.045, VERD); for (const g of [-1, 1]) fleix(M, C, [[u, y(u) + 0.70], [u + g * 0.035, y(u) + 0.86], [u + g * 0.105, y(u) + 0.98]], o, 0.05, VERD, s); if (j < 6) { const w = k / 7, Q = []; for (let t = 0; t <= 4; t++) Q.push([u + w * (0.5 - 0.5 * Math.cos((t / 4) * Math.PI)), y(u) + 0.66 - 0.22 * Math.sin((t / 4) * Math.PI)]); fleix(M, C, Q, o, 0.026, VERD, s); } } }
}
