// Cabecera del circo, a la vista desde la horquilla: fachada en arco comida por arriba, con un tramo entero de arcos y pilastras, Porta Triumphalis,
// gradas curvas sobre bovedas, arena hundida con sus muros y la torre de les Monges. Medidas: LLOC.CIRC; angulo f desde el eje, positivo hacia levante.
import { MOVIL } from '../../core/device.js';
import { L } from './textures.js';
import { PORTAL_B, VAULT } from './layout.js';
import { xoc } from './obra_nuria_comu.js';
import { CAR, CIC, FOR, arcada, cami, capsa, h1, mata, megalits, muralla, pedra, pla, punt } from './obra_roma.js';
import { O, T, V, at, clamp, fbm, lerp, smoothstep } from './obra_tarragona_comu.js';
import { mira, nucli } from './obra_tarragona_circ_comu.js';
import { MEGT } from './obra_tarragona_circ_volta.js';

const C = O.CIRC, G = 2.6, RF = C.R - G / 2; // G: grueso de la fachada; RF: su eje
/** Punto del suelo a radio r y angulo f; y la direccion hacia fuera. */
const dirF = (f) => { const c = Math.cos(f), s = Math.sin(f); return [C.nx * c + C.nz * s, C.nz * c - C.nx * s]; };
const XZ = (r, f) => { const [a, b] = dirF(f); return [C.x + a * r, C.z + b * r]; }, PV = (r, f, y) => { const [x, z] = XZ(r, f); return V(x, y, z); };
const fW = (w, r) => Math.asin(clamp(w / r, -1, 1)); // angulo de un punto a w m del eje
const terra = (x, z) => T.heightAt(x, z);

/** Filas de grada: alto y fondo; podio; y donde acaban. */
const N = 9, HG = 0.44, EG = 0.92, PODI = 1.7, RT = C.r + N * EG, YT = C.y + PODI + (N - 1) * HG;
/** Lo que baja la grada k en el angulo f donde esta hundida (m). */
const enfonsa = (f, k) => { const n = fbm(f * 9, k / 5, 3, 341), z = smoothstep(0.14, 0.42, n + 0.055 * (k - 4)); return z * (0.5 + 0.30 * k); };

/** Grada: contrahuellas y huellas de sillar gastado; donde falta, el hormigon del nucleo. */
function grades(M, f0, f1) {
  const n = Math.max(4, Math.round(((f1 - f0) * C.r) / (MOVIL ? 3.6 : 1.8))), Y = (k, f) => C.y + PODI + (k - 1) * HG - enfonsa(f, k);
  for (let i = 0; i < n; i++) { const a = lerp(f0, f1, i / n), b = lerp(f0, f1, (i + 1) / n), m = (a + b) / 2, [dx, dz] = dirF(m), cap = V(-dx, 0, -dz);
    mira(M, [PV(C.r, a, C.y - 0.3), PV(C.r, b, C.y - 0.3), PV(C.r, b, Y(1, m)), PV(C.r, a, Y(1, m))], cap, CAR, 0.95);
    for (let k = 1; k <= N; k++) { const y = Y(k, m), r0 = C.r + (k - 1) * EG, r1 = r0 + EG, ro = enfonsa(m, k) > 0.12, mt = ro ? CIC : CAR, g = 0.84 + 0.30 * h1(i * 3.1 + k * 7.7), up = k < N ? Y(k + 1, m) : y; mira(M, [PV(r0, a, y), PV(r0, b, y), PV(r1, b, y), PV(r1, a, y)], V(0, 1, 0), mt, g * (ro ? 0.85 : 1.06)); if (Math.abs(up - y) > 0.02) mira(M, [PV(r1, a, y), PV(r1, b, y), PV(r1, b, up), PV(r1, a, up)], up > y ? cap : V(dx, 0, dz), mt, g * 0.92);
      if (i) { const z = Y(k, (lerp(f0, f1, (i - 1) / n) + a) / 2); if (Math.abs(z - y) > 0.03) mira(M, [PV(r0, a, y), PV(r1, a, y), PV(r1, a, z), PV(r0, a, z)], V(C.nz, 0, -C.nx).multiplyScalar(z > y ? 1 : -1), CIC, 0.8); } } }
  // andito de arriba, hasta la fachada, con escombro
  for (let i = 0; i < n; i++) { const a = lerp(f0, f1, i / n), b = lerp(f0, f1, (i + 1) / n), y = (f, r) => YT - enfonsa(f, N) + 0.5 * fbm(f * 30, r / 3, 2, 343) * (r > RT + 1 ? 1 : 0), R = [RT, (RT + C.rt) / 2, C.rt + 0.4], m = (a + b) / 2; for (let j = 0; j < 2; j++) mira(M, [PV(R[j], a, y(m, R[j])), PV(R[j], b, y(m, R[j])), PV(R[j + 1], b, y(m, R[j + 1])), PV(R[j + 1], a, y(m, R[j + 1]))], V(0, 1, 0), { layer: L.dirt, k: 1 }, 0.9); }
}
/** Corte de las gradas en el angulo f, mirando hacia sg (+1: levante): el perfil escalonado y las bocas de las bovedas que las aguantaban. */
function seccio(M, f, sg, boques) {
  const [dx, dz] = dirF(f), cap = V(-dz * -sg, 0, dx * -sg), top = (o) => { const k = clamp(Math.floor(o / EG) + 1, 1, N); return C.y + PODI + (k - 1) * HG - enfonsa(f + sg * -0.012, k); }, pas = MOVIL ? 0.92 : 0.46, n = Math.round((C.rt + 0.4 - C.r) / pas);
  const buit = (o) => { for (const [c, r, ys] of boques) if (Math.abs(o - c) < r) return C.y + ys + Math.sqrt(r * r - (o - c) ** 2); return C.y - 0.3; };
  for (let i = 0; i < n; i++) { const a = i * pas, b = a + pas, m = (a + b) / 2, q = (o, y) => PV(C.r + o, f, y), y1 = top(m), hi = Math.min(y1, C.y + 2.4); for (const [p, r, mt] of [[0, 1, CAR], [1, 0, CIC]]) { const lo = [buit(a), buit(b)], A = p ? lo.map((v) => Math.max(v, hi)) : lo, B = p ? y1 : hi; if (B - Math.min(...A) > 0.05) mira(M, [q(a, Math.min(A[0], B)), q(b, Math.min(A[1], B)), q(b, B), q(a, B)], cap, mt, (r ? 0.95 : 0.85)); } }
  const l = 5.5 / C.r; for (const [c, r, ys] of boques) { const k = MOVIL ? 6 : 10, A = [[c - r, -0.3], ...Array.from({ length: k + 1 }, (_, i) => { const t = Math.PI * (1 - i / k); return [c + r * Math.cos(t), ys + r * Math.sin(t)]; }), [c + r, -0.3]], q = ([o, h], e) => PV(C.r + o, f - sg * e * l, C.y + h), eix = PV(C.r + c, f - sg * 0.4 * l, C.y + ys); // hacia dentro del macizo
    for (let i = 0; i < A.length - 1; i++) for (let e = 0; e < 2; e++) { const Q = [q(A[i], e / 2), q(A[i + 1], e / 2), q(A[i + 1], (e + 1) / 2), q(A[i], (e + 1) / 2)]; mira(M, Q, V().subVectors(eix, Q[0]), FOR, e ? 0.28 : 0.62); } mira(M, [q([c - r, -0.3], 1), q([c + r, -0.3], 1), q([c + r, ys + r], 1), q([c - r, ys + r], 1)], cap, CIC, 0.14);
    for (let i = 0; i < 9; i++) { const t = (Math.PI * i) / 9, u = (Math.PI * (i + 1)) / 9, p = (t, g) => { const v = PV(C.r + c - (r + g) * Math.cos(t), f, C.y + ys + (r + g) * Math.sin(t)); return v.addScaledVector(cap, 0.06); }; mira(M, [p(t, 0), p(u, 0), p(u, 0.55), p(t, 0.55)], cap, CAR, 0.95 + 0.2 * h1(i * 3 + c)); } }
}

/** Fachada: de la portada de la boveda al Pretori. Entera cerca de la boveda y de la puerta; baja y rota hacia levante. */
const F0 = fW(-35.6, C.R), F1 = fW(45, C.R), LF = (F1 - F0) * RF, uF = (f) => (f - F0) * RF;
const U0 = uF(0) - 6.5, U1 = uF(0) + 23.2; // tramo de la Porta y los arcos: ahi el remate no baja de 8,7 m, o los vacios de abajo subirian hasta el aire
const altF = (u) => { const h = 9.6 + 1.5 * fbm(u / 6.5, 4, 3, 351) - 3.6 * smoothstep(5.5, 0, Math.abs(u - 21)) + 1.3 * smoothstep(3, 0, Math.abs(u - 30.5)) - 5.6 * smoothstep(U1 + 1, U1 + 17, u); return C.peu + (u > U0 && u < U1 ? Math.max(8.8, h) : h); };
function facana(M) {
  const n = MOVIL ? 14 : 28, cam = cami(Array.from({ length: n + 1 }, (_, i) => XZ(RF, lerp(F0, F1, i / n)))), y = C.peu, uP = uF(0), peu = (u) => { const q = cam.at(u); return Math.max(y - 1.2, terra(q.x + q.nx * (G / 2 + 0.8), q.z + q.nz * (G / 2 + 0.8))); };
  const RP = C.porta, YP = 4.1, arcs = [8.6, 13.7, 18.8].map((d) => uP + d), RA = 1.75, YA = 3.3; // Porta Triumphalis y tramo con arcos
  const buits = [{ u0: uP - RP - 0.42, u1: uP + RP + 0.42, y0: y - 3, y1: y + YP + RP + 0.45, arc: 1 }, ...arcs.map((u) => ({ u0: u - RA - 0.35, u1: u + RA + 0.35, y0: y + 0.1, y1: y + YA + RA + 0.4, arc: 1 }))]; // holgura: las hiladas cortan a escalones y la rosca los tapa
  for (const [a, b] of [[0, U0], [U0, U1], [U1, cam.L]]) muralla(M, { L: b - a, cants: [], at: (u) => cam.at(clamp(u + a, 0, cam.L)) }, { alt: (u) => altF(u + a), peu: (u) => peu(u + a), gruix: G, id: 51 + a, menjat: 1.2, pedac: 0.95, buits: buits.map((q) => ({ ...q, u0: q.u0 - a, u1: q.u1 - a })), relleu: MOVIL ? 0.3 : 0.75 });
  const lliure = [{ u0: uP - RP - 1, u1: arcs[2] + RA + 1.6, y0: 0, y1: 99 }]; megalits(M, cam, { peu, alt: 1.6, off: G / 2, id: 52, buits: lliure, bomb: 0.40, to: MEGT }); nucli(M, cam, altF, G, 54, { h: 1.0 }); megalits(M, cam, { peu: () => C.peu - 0.2, alt: 1.2, off: -G / 2 - 0.02, id: 53, to: MEGT, buits: [{ u0: MOVIL ? 0 : uP - RP - 0.6, u1: MOVIL ? cam.L : uP + RP + 0.6, y0: 0, y1: 99 }] });
  // Porta Triumphalis: rosca doble, impostas y la boveda corta de paso
  arcada(M, cam, uP, y + YP, RP, { off: G / 2, dv: 0.95, n: 15, surt: 0.12, fons: G + 0.1, clau: 0.25 }); arcada(M, cam, uP, y + YP, RP + 0.95, { off: G / 2, dv: 0.42, n: 21, surt: 0.20, fons: 0.3 }); arcada(M, cam, uP, y + YP, RP, { off: G / 2, dv: 0.8, n: 15, surt: 0.08, fons: 0.2, sg: -1 });
  for (const sg of [-1, 1]) { const a = uP + sg * RP, q = [punt(cam, a, G / 2, y - 1.4), punt(cam, a, -G / 2, y - 1.4), punt(cam, a, -G / 2, y + YP), punt(cam, a, G / 2, y + YP)], p = cam.at(uP); mira(M, q, V(-p.dx * sg, 0, -p.dz * sg), CAR, 0.8); const u0 = sg > 0 ? a : a - 1.15, u1 = u0 + 1.15; capsa(M, cam, u0, u1, y - 0.6, y + YP, G / 2 - 0.02, G / 2 + 0.34, CAR, { f: 1.02 }); capsa(M, cam, u0 - 0.12, u1 + 0.12, y - 0.6, y + 0.55, G / 2 - 0.02, G / 2 + 0.5, CAR, { f: 0.92 }); capsa(M, cam, u0 - 0.1, u1 + 0.1, y + YP - 0.02, y + YP + 0.36, G / 2 - 0.02, G / 2 + 0.5, CAR, { f: 1.08 }); }
  // tramo entero: arcos entre pilastras toscanas y su entablamento, como el que queda en pie
  for (const u of arcs) { arcada(M, cam, u, y + YA, RA, { off: G / 2, dv: 0.6, n: MOVIL ? 7 : 11, surt: 0.07, fons: 1.4, clau: 0.14 }); const p = cam.at(u), cap = V(p.nx, 0, p.nz), q = (a, b, o, c, d) => [punt(cam, a, o, y + c), punt(cam, b, o, y + c), punt(cam, b, o, y + d), punt(cam, a, o, y + d)]; mira(M, q(u - RA - 0.2, u + RA + 0.2, G / 2 - 1.35, 0, YA + RA + 0.1), cap, CIC, 0.60); mira(M, q(u - RA - 0.7, u + RA + 0.7, -G / 2 - 0.02, -1, YA + RA + 0.7), cap.clone().negate(), CAR, 0.92); for (const sg of [-1, 1]) mira(M, [punt(cam, u + sg * RA, G / 2, y - 0.2), punt(cam, u + sg * RA, G / 2 - 1.4, y - 0.2), punt(cam, u + sg * RA, G / 2 - 1.4, y + YA), punt(cam, u + sg * RA, G / 2, y + YA)], V(-p.dx * sg, 0, -p.dz * sg), CAR, 0.75); }
  for (let i = 0; i < 4; i++) { const u = arcs[0] - 2.55 + i * 5.1, p = 0.42; capsa(M, cam, u - p - 0.1, u + p + 0.1, y - 0.3, y + 0.5, G / 2 - 0.02, G / 2 + 0.34, CAR, { f: 0.92 }); capsa(M, cam, u - p, u + p, y + 0.5, y + 6.1, G / 2 - 0.02, G / 2 + 0.22, CAR, { f: 1.03 }); capsa(M, cam, u - p - 0.12, u + p + 0.12, y + 6.1, y + 6.42, G / 2 - 0.02, G / 2 + 0.36, CAR, { f: 1.07 }); } capsa(M, cam, arcs[0] - 3.1, arcs[2] + 3.1, y + 6.42, y + 6.95, G / 2 - 0.02, G / 2 + 0.26, CAR, { f: 1.02 }); capsa(M, cam, arcs[0] - 3.2, arcs[2] + 3.2, y + 6.95, y + 7.2, G / 2 - 0.02, G / 2 + 0.44, CAR, { f: 1.08 });
  if (!MOVIL) for (let i = 0; i < 14; i++) { const u = 3 + (cam.L - 6) * h1(i * 7.3), p = cam.at(u); if (u > uP - 4 && u < arcs[2] + 3) continue; mata(M, punt(cam, u, G / 2 + 0.03, altF(u) - 1.2 - 2.6 * h1(i * 3.9)), V(p.fx, 0, p.fz), 0.35 + 0.6 * h1(i * 5.1), { id: i + 60, cau: 1.5, to: i % 3 ? [0.34, 0.52, 0.24] : [0.50, 0.58, 0.30] }); }
  // choques: la linea del pie, partida en la puerta
  const linia3 = (a, b) => { const k = Math.ceil((b - a) / 6), P = []; for (let i = 0; i <= k; i++) { const q = cam.at(lerp(a, b, i / k)); P.push([q.x + q.nx * 0.12, y, q.z + q.nz * 0.12]); } return P; }; xoc(linia3(0, uP - RP), G + 0.6, 1.4, 7); xoc(linia3(uP + RP, cam.L), G + 0.6, 1.4, 4);
}

/** Paso de la Porta Triumphalis entre las gradas: paredes de sillar y restos de su boveda. */
function pas(M) {
  const w = C.porta + 0.25, n = MOVIL ? 6 : 12; for (const sg of [-1, 1]) { const P = [], q = (r, y) => PV(r, sg * fW(w, r), y); for (let i = 0; i < n; i++) { const a = lerp(C.r, C.rt, i / n), b = lerp(C.r, C.rt, (i + 1) / n), m = (a + b) / 2, k = clamp(Math.floor((m - C.r) / EG) + 1, 1, N), h = C.y + PODI + (k - 1) * HG + 0.12; mira(M, [q(a, C.y - 0.4), q(b, C.y - 0.4), q(b, h), q(a, h)], V(-C.nz * sg, 0, C.nx * sg), CAR, 0.9); mira(M, [q(a, h), q(b, h), PV(b, sg * fW(w + 0.9, b), h), PV(a, sg * fW(w + 0.9, a), h)], V(0, 1, 0), CAR, 0.95); }
    mira(M, [q(C.r, C.y - 0.4), PV(C.r, sg * fW(w + 1.0, C.r), C.y - 0.4), PV(C.r, sg * fW(w + 1.0, C.r), C.y + PODI + 0.12), q(C.r, C.y + PODI + 0.12)], V(-C.nx, 0, -C.nz), CAR, 0.95);
    for (const r of [C.r - 0.1, (C.r + C.R) / 2, C.rt]) { const p = q(r, lerp(C.y, C.peu, (r - C.r) / (C.R - C.r))), [dx, dz] = [C.nz * sg, -C.nx * sg]; P.push([p.x + dx * 0.55, p.y, p.z + dz * 0.55]); } xoc(P, 1.2, 0.8, 2.2); }
  const f0 = 0, cam = cami([[...XZ(C.r + 3.2, 0)].map((v, i) => v - (i ? -C.nx : C.nz) * (w + 1.2)), [...XZ(C.r + 3.2, 0)].map((v, i) => v + (i ? -C.nx : C.nz) * (w + 1.2))]); arcada(M, cam, cam.L / 2, C.y + 4.0, w, { off: 0.8, dv: 0.8, n: 15, surt: 0.05, fons: 1.6 }); arcada(M, cam, cam.L / 2, C.y + 4.0, w, { off: 0.8, dv: 0.8, n: 15, surt: 0.05, fons: 0.1, sg: -1 }); // arco suelto que queda de la boveda
  { const R = w + 0.8, m = MOVIL ? 8 : 15, p = cam.at(cam.L / 2), X = (i, o) => { const t = (Math.PI * i) / m; return punt(cam, cam.L / 2 - R * Math.cos(t), o, C.y + 4.0 + R * Math.sin(t)); }; for (let i = 0; i < m; i++) { const t = (Math.PI * (i + 0.5)) / m; mira(M, [X(i, -0.85), X(i + 1, -0.85), X(i + 1, 0.85), X(i, 0.85)], V(-p.dx * Math.cos(t), Math.sin(t), -p.dz * Math.cos(t)), CAR, 0.85 + 0.2 * h1(i * 3.3)); } }
  for (const sg of [-1, 1]) { const u = cam.L / 2 + sg * (w + 0.6), s = 1.2; for (const [o, k] of [[0.85, 1], [-0.85, -1]]) { const q = [punt(cam, u - s / 2, o, C.y - 0.4), punt(cam, u + s / 2, o, C.y - 0.4), punt(cam, u + s / 2, o, C.y + 4.05), punt(cam, u - s / 2, o, C.y + 4.05)], p = cam.at(u); mira(M, q, V(p.nx * k, 0, p.nz * k), CAR, 0.95); } for (const e of [-1, 1]) { const p = cam.at(u); mira(M, [punt(cam, u + e * s / 2, -0.85, C.y - 0.4), punt(cam, u + e * s / 2, 0.85, C.y - 0.4), punt(cam, u + e * s / 2, 0.85, C.y + 4.05), punt(cam, u + e * s / 2, -0.85, C.y + 4.05)], V(p.dx * e, 0, p.dz * e), CAR, 0.85); } }
}

/** Muros de la arena por el norte y por levante, con el terreno de la ciudad detras. */
function arena(M) {
  const v = C.v0, P2 = (w, v_) => [C.x + v_ * C.nx + w * C.nz, C.z + v_ * C.nz - w * C.nx], fe = fW(C.w1, C.r), e = 0.45, w0 = -32.05; // hasta meterse en la pared de la boveda, sin asomar por dentro
  const pts = [P2(w0, v - e), P2(C.w1 + e, v - e), XZ(C.r + 1.5, fW(C.w1 + e, C.r + 1.5))], cam = cami(pts.slice().reverse()), peu = () => C.y, alt = (u) => { const q = cam.at(u); return Math.max(C.y + 2.6, terra(q.x - q.nx * 2.2, q.z - q.nz * 2.2) + 0.95) + 0.25 * fbm(u / 4, 3, 2, 361); };
  muralla(M, cam, { alt, peu, gruix: 0.9, id: 55, menjat: 0.35, pedac: 1.1, relleu: MOVIL ? 0 : 0.6, pas: 6 }); { const Q = pts.map(([x, z]) => [x, C.y, z]); xoc([Q[0], Q[1]], 1.1, 0.5, 4.2); xoc([Q[1], Q[2]], 1.1, 0.5, 4.2); }
  // hileras de cimientos en la arena, a ras: la barrera de los carros y los muros medievales
  const fil = (a, b, l) => { const D = cami([P2(...a), P2(...b)]); for (let u = 0; u < D.L - 0.6; ) { const w = 0.5 + 0.9 * h1(u * 3.7 + a[0]), h = 0.05 + 0.10 * h1(u * 1.9); if (h1(u * 5.3) > 0.16) { const y = C.y, q = [punt(D, u, -l, y + h), punt(D, u, l, y + h), punt(D, u + w - 0.05, l, y + h), punt(D, u + w - 0.05, -l, y + h)]; mira(M, q, V(0, 1, 0), FOR, 1.1 + 0.25 * h1(u)); const p = D.at(u); for (const sg of [-1, 1]) mira(M, [punt(D, u, sg * l, y - 0.1), punt(D, u + w - 0.05, sg * l, y - 0.1), punt(D, u + w - 0.05, sg * l, y + h), punt(D, u, sg * l, y + h)], V(p.nx * sg, 0, p.nz * sg), CAR, 0.8); } u += w; } };
  if (!MOVIL) { fil([-20, 27], [14, 30], 0.35); fil([-20, 31.5], [14, 34.5], 0.35); fil([6, 20], [7, 50], 0.3); } return fe;
}

/** Torre de les Monges: octogono liso de sillarejo, con contrafuerte y saeteras, delante de la boca de la boveda. */
function monges(M) {
  const s = PORTAL_B + 5.2, c = at(s, 14.6, 0), R = 3.75, y0 = Math.min(...[0, 1, 2, 3].map((i) => terra(c.x + 3 * Math.cos(i * 1.57), c.z + 3 * Math.sin(i * 1.57)))), y1 = y0 + 16.5, k = 8, pt = (i, r = R) => [c.x + r * Math.cos(0.39 + (i / k) * 6.2832), c.z + r * Math.sin(0.39 + (i / k) * 6.2832)], cam = cami(Array.from({ length: k + 1 }, (_, i) => pt(k - i))), peu = () => y0;
  muralla(M, cam, { alt: () => y1, peu, gruix: 0, id: 57, dos: false, menjat: 0.12, relleu: MOVIL ? 0 : 0.2, caps: false, to: [1.10, 1.06, 0.98], mat: { layer: CAR.layer, k: 1.05 } }); megalits(M, cam, { peu, alt: 1.2, off: 0, id: 58, bomb: 0.22, to: MEGT }); const l = cam.L / k; for (let i = 0; i < k; i++) pla(M, [V(pt(i + 1)[0], y1 - 0.5, pt(i + 1)[1]), V(pt(i)[0], y1 - 0.5, pt(i)[1]), V(c.x, y1 - 0.5, c.z), V(c.x, y1 - 0.5, c.z)], FOR);
  capsa(M, cam, 0, cam.L - 0.001, y1 - 0.35, y1 - 0.05, -0.2, 0.10, CAR, { f: 1.06 }); const NEG = { layer: L.concrete, tint: [0.03, 0.026, 0.022] }; for (let i = 0; i < k; i++) { const u = (i + 0.5) * l; if (i % 2) capsa(M, cam, u - 0.07, u + 0.07, y0 + 5 + (i % 3) * 3.4, y0 + 6.3 + (i % 3) * 3.4, 0, 0.012, NEG); }
  const ub = 2.5 * l; capsa(M, cam, ub - 0.75, ub + 0.75, y0 - 0.4, y0 + 11.4, -0.05, 1.25, CAR, { f: 0.98, bisell: 0 }); capsa(M, cam, ub - 0.75, ub + 0.75, y0 + 11.4, y0 + 12.0, -0.05, 0.7, CAR, { f: 1.05 });
  const q = [0, 2, 4, 6].map((i) => pt(i, R * 0.92)); for (let i = 0; i < 2; i++) xoc([[...q[i]], [...q[i + 2]]].map(([x, z]) => [x, y0, z]), 5.6, 1, 8);
}

/** Restos sueltos en el cesped: hiladas bajas del muro de delante y bloques caidos. */
function restes(M) {
  const bloc = (x, z, i) => { const y = terra(x, z), h = (k) => h1(i * 7.9 + k * 3.3), l = 0.6 + 0.9 * h(1), w = 0.5 + 0.4 * h(2), a = 0.35 + 0.35 * h(3), g = h(4) * 6.28, t = 0.86 + 0.3 * h(5), c = []; for (const e of [-0.2, a]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(V(x + (Math.cos(g) * u * l - Math.sin(g) * v * w) / 2, y + e + (e > 0 ? 0.10 * u * (h(6) - 0.5) : 0), z + (Math.sin(g) * u * l + Math.cos(g) * v * w) / 2)); M.hexa(T.project(x, z, {}).s, c, { layer: CAR.layer, tint: [t * 1.04, t, t * 0.94] }); };
  const n = MOVIL ? 10 : 30; for (let i = 0; i < n; i++) { const f = lerp(F0 + 0.10, F1 - 0.06, h1(i * 5.7 + 2)); if (Math.abs(f * C.R) < 5) continue; const [x, z] = XZ(C.R + 1.2 + 3.2 * h1(i * 9.1) ** 2, f); bloc(x, z, i); } if (!MOVIL) for (let i = 0; i < 16; i++) { const f = lerp(-0.42, 0.42, h1(i * 3.7 + 9)), [x, z] = XZ(C.r - 0.8 - 3 * h1(i * 4.1) ** 2, f); if (Math.abs(f * C.r) > 4) bloc(x, z, i + 50); }
}

export function build(M) {
  const g = fW(C.porta + 1.05, C.r), f0 = fW(C.tall, C.r), f1 = fW(C.w1 + 0.3, C.r); grades(M, f0, -g); grades(M, g, f1); seccio(M, f0, -1, [[4.6, 1.5, 1.25], [10.9, 1.75, 2.0]]); facana(M); pas(M); arena(M); monges(M); restes(M);
  const pod = (a, b) => xoc(Array.from({ length: 5 }, (_, i) => { const [x, z] = XZ(C.r + 0.55, lerp(a, b, i / 4)); return [x, C.y, z]; }), 1.0, 0.5, 2.4); pod(f0, -g); pod(g, f1); { const a = XZ(C.r + 0.4, f0 + 0.008), b = XZ(C.rt + 0.6, f0 + 0.008); xoc([[a[0], C.y, a[1]], [b[0], C.y, b[1]]], 1.0, 0.5, 4); }
}
