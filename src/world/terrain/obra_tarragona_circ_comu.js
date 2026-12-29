// Piezas que comparten la boveda, la cabecera y el Pretori.
import { MOVIL } from '../../core/device.js';
import { L } from './textures.js';
import { CAR, JUNTS, h1, mata, pla, punt } from './obra_roma.js';
import { T } from './obra_tarragona_comu.js';
import { V, clamp, fbm, lerp, smoothstep } from './obra_tarragona_comu.js';

const _u = V(), _v = V(), _p = {};
/** Cuadrilatero que mira hacia `cap`, sea cual sea el orden en que se le den las esquinas. */
export function mira(M, q, cap, m, f = 1, to) { _u.subVectors(q[1], q[0]); _v.subVectors(q[3], q[0]); if (_v.lengthSq() < 1e-6) _v.subVectors(q[2], q[0]); _u.cross(_v); pla(M, _u.dot(cap) < 0 ? [q[0], q[3], q[2], q[1]] : q, m, f, to); }

/** Dovela: q = [a, b, b', a'], de a a b por el arco y hacia fuera en radio; un sillar de la textura por dovela, con su largo en el radio. */
export function dovela(M, q, cap, i, f = 1, to = [1, 1, 1]) {
  _u.subVectors(q[1], q[0]); _v.subVectors(q[3], q[0]); const alt = Math.min(1.05, _v.length()), n = Math.abs(i) % 6, o = JUNTS[n][(i >> 1) & 1] + 0.05, uv = [o, 0.05, o, 0.55, o + alt, 0.55, o + alt, 0.05].map((v, j) => (v + (j % 2 ? 0.6 * n : 0)) * CAR.k), m = { layer: CAR.layer, tint: [f * 1.02 * to[0], f * to[1], f * 0.97 * to[2]] }, s = T.project(q[0].x, q[0].z, _p).s;
  _u.cross(_v).dot(cap) < 0 ? M.quad(s, q[0], q[3], q[2], q[1], m, [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]) : M.quad(s, ...q, m, uv);
}

/** Nucleo de hormigon y cascotes que asoma por encima de los sillares del remate: sin el, la ruina se queda en escalones de caja. alt(u): cota ideal del muro. */
export const NUCLI = { layer: L.masonry, k: 0.62, tint: [1.34, 1.10, 0.82] };
export function nucli(M, C, alt, gruix, id, { u0 = 0.4, u1 = C.L - 0.4, h = 0.75, pas = MOVIL ? 2.4 : 0.8, mates = !MOVIL } = {}) {
  const n = Math.max(2, Math.round((u1 - u0) / pas)), W = gruix / 2 - 0.28, F = (i) => { const u = lerp(u0, u1, i / n), e = smoothstep(0, 1.6, Math.min(u - u0, u1 - u)), a = alt(u), r = (k, s) => fbm(u / 1.7 + k * 7.1, k * 3.7, 3, id) * s, y = a - 0.9 + (0.75 + h * 0.6 + r(1, 1.5 * h)) * e; return [[-W + r(2, 0.22), a - 2.6], [-W + 0.10 + r(3, 0.25), y - 0.42], [-W * 0.45 + r(4, 0.3), y + r(5, 0.35)], [W * 0.40 + r(6, 0.3), y + r(7, 0.40) - 0.05], [W - 0.10 + r(8, 0.25), y - 0.50], [W + r(9, 0.22), a - 2.6]].map(([o, v]) => punt(C, u, o, v)); };
  let A = F(0); const p0 = C.at(u0), T0 = V(-p0.dx, 0, -p0.dz); mira(M, [A[0], A[1], A[4], A[5]], T0, NUCLI, 0.9); mira(M, [A[1], A[2], A[3], A[4]], T0, NUCLI, 0.9);
  for (let i = 1; i <= n; i++) { const B = F(i), q = C.at(lerp(u0, u1, (i - 0.5) / n)); for (let j = 0; j < 5; j++) mira(M, [A[j], B[j], B[j + 1], A[j + 1]], j === 0 ? V(-q.nx, 0, -q.nz) : j === 4 ? V(q.nx, 0, q.nz) : V((j - 2) * 0.5 * q.nx, 1, (j - 2) * 0.5 * q.nz), NUCLI, 0.80 + 0.36 * h1(i * 1.7 + j * 5.3 + id));
    if (mates && h1(i * 3.3 + id) > 0.80) mata(M, V().lerpVectors(B[2], B[3], 0.7), V(q.nx * 0.5, 0.86, q.nz * 0.5), 0.35 + 0.45 * h1(i * 5.7), { id: i + id, fulles: 22, cau: 0.2, to: i % 2 ? [0.72, 0.82, 0.36] : [0.52, 0.76, 0.34] }); A = B; }
  const p1 = C.at(u1), T1 = V(p1.dx, 0, p1.dz); mira(M, [A[0], A[1], A[4], A[5]], T1, NUCLI, 0.9); mira(M, [A[1], A[2], A[3], A[4]], T1, NUCLI, 0.9);
}
