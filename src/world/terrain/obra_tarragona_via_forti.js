// Forti de Sant Jordi, en la punta: recinto bajo de mamposteria ocre en talud, con garitas en las esquinas del mar, puerta entre dos pilares
// y un cuerpo de guardia. Se ve desde la salida, al otro lado de la bahia. Con el, lo demas que cierra la vista por poniente: la escollera
// con su baliza y el anden de la estacion.
import { MOVIL } from '../../core/device.js';
import { fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { V, caixa, cinta, sAt } from './obra_comu.js';
import { CAR } from './obra_roma.js';
import { O, SOLERES, tronc, xoc } from './obra_nuria_comu.js';

const F = O.FORTI, k = CAR.k, S = F ? sAt(F.x, F.z) : 0, H = 7.6, TAL = 1.1, GR = 1.5;
/** Punto del solar: a lo largo (el mar, +) y a lo ancho, y alto sobre su suelo. */
const P = (a, b, h = 0) => V(F.x + F.ux * a - F.uz * b, F.y + h, F.z + F.uz * a + F.ux * b);
const ocre = (p, f = 1) => { const n = fbm((p.x + p.z) / 7, p.y / 3, 3, 201), q = fbm((p.x - p.z) / 19, p.y / 8, 2, 202), g = f * (1 + 0.34 * n) * (1 - 0.2 * smoothstep(1.4, 0, p.y - F.y)); return { layer: L.masonry, tint: [1.72 * g * (1 + 0.08 * q), 1.42 * g, 1.04 * g * (1 - 0.1 * q)] }; };
const sill = (f = 1) => ({ ...CAR, tint: [1.0 * f, 0.93 * f, 0.80 * f] });

export function forti(M) {
  if (!F) return; const a = F.L / 2, b = F.W / 2, c = 5, B = M.bucket(S);
  // planta antihoraria vista desde arriba: las dos esquinas del mar, ochavadas
  const Q = [[-a, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a, b]], n = Q.length, off = (d) => Q.map((_, i) => { const p = Q[(i + n - 1) % n], q = Q[i], r = Q[(i + 1) % n], e = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; }, m = e(p, q), o = e(q, r), s = 1 / (1 + m[0] * o[0] + m[1] * o[1]); return [q[0] + (m[0] + o[0]) * s * d, q[1] + (m[1] + o[1]) * s * d]; });
  const pany = (R0, R1, h0, h1, mat, i, t0 = 0, t1 = 1) => { const j = (i + 1) % n, X = (R, q, t) => [lerp(R[i][0], R[j][0], t), lerp(R[i][1], R[j][1], t)], q = [[X(R0, 0, t1), h0], [X(R0, 0, t0), h0], [X(R1, 0, t0), h1], [X(R1, 0, t1), h1]].map(([p, h]) => P(p[0], p[1], h)), N = V().crossVectors(V().subVectors(q[1], q[0]), V().subVectors(q[3], q[0])).normalize(), l = q[0].distanceTo(q[1]); const id = q.map((p, e) => { const m = typeof mat === 'function' ? mat(p) : mat, g = m.layer === CAR.layer ? k : 1; return B.v(p, N, (e === 0 || e === 3 ? l : 0) * g, (Math.abs(N.y) > 0.7 ? (e > 1 ? 1.2 : 0) : p.y) * g, m); }); B.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]); };
  const E0 = off(TAL), E1 = off(0), C0 = off(0.16), I = off(-GR), pt = 5, g = [0.5 - 1.9 / F.W, 0.5 + 1.9 / F.W]; // la puerta, en el lado de tierra (ultimo tramo)
  for (let i = 0; i < n; i++) {
    const m = MOVIL ? 1 : i === pt ? 1 : 4, T = i === pt ? [[0, g[0]], [g[1], 1]] : Array.from({ length: m }, (_, j) => [j / m, (j + 1) / m]);
    for (const [u, v] of T) { pany(E0, E1, -2.5, H - 0.5, ocre, i, u, v); pany(C0, C0, H - 0.5, H - 0.18, sill(1.02), i, u, v); pany(E1, C0, H - 0.5, H - 0.5, sill(0.5), i, u, v); pany(C0, I, H - 0.18, H, sill(1.08), i, u, v); }
    for (const [u, v] of T) { const j = (i + 1) % n, X = (t) => [lerp(I[i][0], I[j][0], t), lerp(I[i][1], I[j][1], t)], q = [[X(u), 0], [X(v), 0], [X(v), H], [X(u), H]].map(([p, h]) => P(p[0], p[1], h)), N = V().crossVectors(V().subVectors(q[1], q[0]), V().subVectors(q[3], q[0])).normalize(), id = q.map((p, e) => B.v(p, N, e === 1 || e === 2 ? 8 : 0, p.y, ocre(p, 0.92))); B.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
  }
  // cadenas de sillares en las esquinas, puerta con sus pilares y dintel, garitas y cuerpo de guardia
  const cx = (a0, b0, l, w, y0, y1, m) => caixa(M, S, P(a0, b0), F.ux, F.uz, l, w, y0, y1, m);
  for (const s of [-1, 1]) { cx(-a + 0.1, s * 2.4, 2.6, 1.25, -1, H + 0.9, sill(1.0)); cx(-a + 0.1, s * 2.4, 2.9, 1.55, H + 0.9, H + 1.2, sill(1.08)); cx(-a + 0.1, s * 2.4, 1.0, 1.0, H + 1.2, H + 1.9, sill(1.02)); } cx(-a + 0.4, 0, 1.0, 3.7, H - 1.4, H - 0.2, sill(1.0));
  for (const s of [-1, 1]) { const q = P(a - c / 2 + 0.2, s * (b - c / 2 + 0.2)), e = MOVIL ? 6 : 10, t = (y0, y1, r0, r1, m) => tronc(M, S, V(q.x, F.y + y0, q.z), V(q.x, F.y + y1, q.z), r0, m, { k: e, r2: r1 }); t(H - 1.7, H - 0.2, 0.25, 1.15, sill(0.8)); t(H - 0.2, H + 2.3, 1.1, 1.1, ocre(q, 1.05)); t(H + 2.3, H + 2.5, 1.3, 1.3, sill(1.05)); t(H + 2.5, H + 3.5, 1.3, 0.05, sill(0.95)); }
  cx(-2, b - 5.2, 14, 6, -0.5, 9.4, ocre(P(0, 0, 3), 1.08)); { const A = [[-9.4, b - 8.6], [5.4, b - 8.6], [5.4, b - 1.8], [-9.4, b - 1.8]].map(([u, v]) => P(u, v, 9.4)), r0 = P(-9.4, b - 5.2, 11.3), r1 = P(5.4, b - 5.2, 11.3), t = { layer: L.paving, tint: [0.82, 0.42, 0.25] }; M.quad(S, A[1], A[0], r0, r1, t); M.quad(S, A[3], A[2], r1, r0, t); M.quad(S, A[0], A[1], r1, r0, t); M.quad(S, A[2], A[3], r0, r1, t); }
  for (let i = 0; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n], A = P(p[0], p[1]), Z = P(q[0], q[1]); if (i === pt) { const m0 = A.clone().lerp(Z, g[0]), m1 = A.clone().lerp(Z, g[1]); xoc([[A.x, A.y, A.z], [m0.x, m0.y, m0.z]], 2.2, 2, H); xoc([[m1.x, m1.y, m1.z], [Z.x, Z.y, Z.z]], 2.2, 2, H); } else xoc([[A.x, A.y, A.z], [Z.x, Z.y, Z.z]], 2.2, 2, H); }
}
/** Anden entre la estacion y la via. */
export function andana(M) {
  const e = O.ESTACIO; if (!e) return; const l = O.via(e.x, e.z).l, pts = Array.from({ length: 9 }, (_, i) => { const v = O.viaAt(l - 46 + i * 11.5); return [v.x, v.y, v.z]; }), side = O.via(e.x, e.z).side, q = (p) => (side > 0 ? p : p.map(([o, h]) => [-o, h]).reverse());
  const g = { layer: L.concrete, tint: [1.02, 0.96, 0.86] }, m = [g, { layer: L.concrete, tint: [1.5, 1.45, 1.3] }, { layer: L.paving, tint: [0.9, 0.86, 0.8] }]; cinta(M, pts, q([[1.72, -0.6], [1.72, 0.62], [2.1, 0.62], [9.5, 0.60]]).map((p) => p), side > 0 ? m : m.reverse(), { caps: null });
}

// ---------------------------------------------------------------- escollera
/** De la orilla mar adentro: arranque, rumbo, largo; coronacion y pie del talud. */
const ES = { x: -196, z: 133, ux: -0.36, uz: 0.933, l: 54, y: 2.35, peu: 8.5, fons: -4.2 };
export function escullera(M) {
  const { x, z, ux, uz, l, y, peu, fons } = ES, P0 = (a, b, h) => V(x + ux * a - uz * b, h, z + uz * a + ux * b), s0 = sAt(x, z), h1 = (n) => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
  const roca = (h, q) => { const m = smoothstep(1.3, 0.2, h), g = (0.86 + 0.34 * q) * lerp(1, 0.42, m); return { layer: L.concrete, tint: [1.26 * g, 1.16 * g, 1.00 * g * (1 - 0.12 * m)] }; };
  const pts = Array.from({ length: 10 }, (_, i) => { const p = P0((l * i) / 9, 0, 0); return [p.x, p.y, p.z]; }), form = { layer: L.concrete, tint: [1.22, 1.15, 1.02] };
  cinta(M, pts, [[-peu, fons], [-2.3, y - 0.5], [-1.9, y - 0.02], [1.9, y - 0.02], [2.3, y - 0.5], [peu, fons]], [roca(0, 0.2), roca(2, 0.3), form, roca(2, 0.3), roca(0, 0.2)], { caps: roca(0, 0.2) });
  cinta(M, pts.slice(1), [[1.25, y - 0.1], [1.25, y + 0.95], [1.85, y + 0.95], [1.85, y - 0.3]], [form, form, form], { caps: form }); // espaldon del lado de poniente
  // bloques: a tresbolillo por los dos taludes y en abanico por la punta
  const bloc = (p, g, id) => { const a = h1(id) * 3.1, b = (h1(id + 1) - 0.5) * 0.9, c = (h1(id + 2) - 0.5) * 0.9, u = V(Math.cos(a), b * 0.6, Math.sin(a)).normalize(), w = V(c * 0.6, 1, b * 0.5), v = V().crossVectors(u, w).normalize(); w.crossVectors(v, u); const hx = g * (0.75 + 0.5 * h1(id + 3)), hy = g * (0.5 + 0.3 * h1(id + 4)), hz = g * (0.6 + 0.4 * h1(id + 5)), C = []; for (const e of [-1, 1]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = 0.80 + 0.28 * h1(id + 6 + i + j * 2 + e * 5); C.push(p.clone().addScaledVector(u, i * hx * k).addScaledVector(v, j * hz * k).addScaledVector(w, e * hy * k)); } M.hexa(s0, C, roca(p.y, h1(id + 9))); };
  const pas = MOVIL ? 3.0 : 1.9, G = MOVIL ? 1.45 : 1.0, F = MOVIL ? 3 : 4; let id = 1;
  for (let f = 0; f < F; f++) { const t = (f + 0.35) / F, d = lerp(2.5, 7.0, t), h = lerp(y - 0.35, -2.2, t); for (const e of [-1, 1]) for (let a = (f & 1) * pas * 0.5; a < l; a += pas) { id += 13; if (a < 7 && f > 1) continue; bloc(P0(a + (h1(id) - 0.5) * 0.7, e * (d + (h1(id + 7) - 0.5) * 0.7), h + (h1(id + 8) - 0.5) * 0.5), G * (0.95 + 0.45 * h1(id + 11)), id); } const n = Math.round((Math.PI * d) / pas); for (let i = 0; i <= n; i++) { id += 13; const q = -Math.PI / 2 + (Math.PI * i) / n; bloc(P0(l + Math.cos(q) * d, Math.sin(q) * d, h + (h1(id + 8) - 0.5) * 0.5), G * (0.95 + 0.45 * h1(id + 11)), id); } }
  // baliza verde de la punta
  { const c = P0(l - 1.6, 0, 0), k = MOVIL ? 6 : 10, t = (a, b, r0, r1, m, tapa) => tronc(M, s0, V(c.x, y + a, c.z), V(c.x, y + b, c.z), r0, m, { k, r2: r1, tapa }), verd = { layer: L.concrete, tint: [0.10, 0.42, 0.20] }; t(-0.1, 0.7, 1.15, 1.05, form, true); t(0.7, 4.6, 0.62, 0.46, verd); t(4.6, 4.78, 0.8, 0.8, verd, true); t(4.78, 5.4, 0.26, 0.26, { layer: L.concrete, fx: 4, tint: [0.35, 1.0, 0.55], glow: 3 }); t(5.4, 5.75, 0.34, 0.04, verd); }
  const n = 7; for (let i = 0; i < n; i++) { const a = (l * i) / n, b = (l * (i + 1)) / n + (i === n - 1 ? 3 : 0), q = []; for (const u of [a, b]) for (const [o, h] of [[-peu + 0.8, fons], [-2.6, y - 0.1], [2.6, y - 0.1], [peu - 0.8, fons]]) { const p = P0(u, o, h); q.push(p.x, p.y, p.z); } SOLERES.push(q); }
}
