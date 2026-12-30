// Muralla romana de Tarragona, de una pieza: al pie de las casas del Passeig de Sant Antoni (con su portal barroco), por la esquina nordeste y exenta sobre el
// Passeig Arqueologic hasta el portal del Roser, con las torres del Cabiscol, del Arquebisbe y de Minerva.
import { arcada, cami, capsa, muralla, pla, punt, torre } from './obra_roma.js';
import { xoc } from './obra_nuria_comu.js';
import { portal } from './obra_tarragona_portal.js';
import { L, MOVIL, T, V, cadena, clamp, cotaS, fbm, h1, lerp, obre, penjoll, pl, punts, salt, smoothstep, solat, vorera } from './obra_tarragona_comu.js';

/** Passeig de Sant Antoni: principio, fin, eje del portal y ejes de las torres (s). */
const A = 750, B = 1186, SG = 1053, TORRES = [846, 888, 930, 972, 1012, 1096, 1138];
const obra = (s) => obre(A, B + 60, s, 2.6, 13), eA = (s) => pl(s, -1) + obra(s);
/** Esquina nordeste y tramo exento (core/mapas/tarragona.js, que ahi no deja plantar ni edificar); eje del portal del Roser. */
const { NE, E0, E1, EX, GX } = T.LLOC.MURALLA, SR = 2431;
const GROC = [1.02, 1.0, 0.97], GRIS = [0.90, 0.92, 0.96];

export function build(M) { antoni(M); nordest(M); exenta(M); }

function antoni(M) {
  const W = vorera(-1, A, B, (s) => eA(s) + 1.2, 5), C = cami(W.pts), U = C.L / (B - A), S = (u) => A + u / U, u = (s) => (s - A) * U;
  solat(M, -1, A, 1204, (s) => pl(s, -1) + 0.1 + obra(s), { layer: L.concrete, tint: [1.12, 1.06, 0.95] });
  const alt = (s) => { const g = 1 - smoothstep(9.5, 11, Math.abs(s - SG)), H = salt(s, -1); return cotaS(s) + Math.min(1.6 + 0.35 * (s - A), 1.0 + 0.30 * (B + 4 - s), lerp(Math.max(3.4 + 0.5 * fbm(s / 7, 6, 2, 34), H + 0.75 + 0.7 * fbm(s / 13, 2, 3, 31)), 9.6, g)); };
  const y = cotaS(SG); muralla(M, C, { alt: (q) => alt(S(q)), peu: (q) => cotaS(S(q)), gruix: 2.4, ciclop: 2.5, id: 3, dos: false, menjat: 0.8, pedac: 0.35, buits: [{ u0: u(SG) - 2.05, u1: u(SG) + 2.05, y0: y - 1, y1: y + 5.75, arc: true }], to: GROC, sense: [[u(SG) - 9.6, u(SG) + 9.6]] });
  for (const s of TORRES) { const p = punts(s, -1, eA(s) + 1.12), q = T.sample(s, 0, {}), h = salt(s, -1) + 2.0 + 0.7 * h1(s); torre(M, { x: p.x, z: p.z, ux: q.tx, uz: q.tz, L: 3.9, W: 1.44, y1: p.y + h, peu: () => p.y, id: s % 17, ciclop: 2.9, menjat: 0.5, relleu: MOVIL ? 0.2 : 0.8, pedac: h1(s * 3) * 0.6, to: GROC, bomb: 0.10 }); }
  portal(M, C, u(SG), y, 1.2); if (!MOVIL) for (let i = 0; i < 16; i++) { const s = A + 60 + i * 23 + 9 * h1(i), n = C.at(u(s)); if (Math.abs(s - SG) > 13) penjoll(M, punt(C, u(s), 1.2, cotaS(s) + 2.9 + (salt(s, -1) - 2.6) * h1(i * 3)), V(n.fx, 0, n.fz), 0.35 + 0.5 * h1(i * 5), i + 30); }
  cadena(-1, A, B, (s) => eA(s) - 0.45 - 0.13 * (1 - smoothstep(6, 11, Math.abs(s - SG))), 3.4, 1.6);
}

const terreny = (x, z) => T.heightAt(x, z);
/** Choque de una torre: una caja a lo largo de su eje. */
const xocTorre = (x, z, ux, uz, L, W) => { const y = terreny(x, z); xoc([[x - ux * L, y, z - uz * L], [x + ux * L, y, z + uz * L]], 2 * W, -2, 9); };
/** De la ultima casa del paseo a la torre del Cabiscol y al Passeig Arqueologic: se ve de lejos, desde la esquina y al salir del barranco. */
function nordest(M) {
  const a = punts(B, -1, eA(B) + 1.2), b = punts(E0, -1, EX + GX / 2), C = cami([[a.x, a.z], ...NE, [b.x, b.z]]), peu = (u) => { const p = C.at(u); return Math.min(terreny(p.x, p.z), terreny(p.x + p.fx * 2.5, p.z + p.fz * 2.5)); };
  muralla(M, C, { alt: (u) => peu(u) + lerp(1.4, 7.2 + 1.8 * fbm(u / 17, 5, 3, 32), smoothstep(0, 26, u)), peu, gruix: 2.6, ciclop: 2.6, id: 11, dos: false, menjat: 1.2, pedac: 0.3, relleu: MOVIL ? 0 : 0.5, pas: 6, to: GROC });
  for (let q = 0, n = Math.ceil(C.L / 6); q < n; q++) { const [i, j] = [q, q + 1].map((k) => { const u = clamp((C.L * k) / n, 0.01, C.L - 0.01), p = C.at(u); return [p.x, peu(u), p.z]; }); xoc([i, j], 2.6, -1, 1.4 + 5.6 * smoothstep(0, 26, (C.L * q) / n)); }
  xocTorre(312, -570, -0.79, -0.61, 5.4, 4.4); torre(M, { x: 312, z: -570, ux: -0.79, uz: -0.61, L: 5.4, W: 4.4, y1: terreny(312, -570) + 12.5, peu: (x, z) => terreny(x, z) - 0.2, id: 6, ciclop: 4.2, menjat: 0.9, pedac: 0.7, to: GRIS, cicTo: [0.94, 0.98, 1.04] });
}

/** Tramo del Passeig Arqueologic: exento, de 8 a 9 m, sobre dos o tres hiladas de megalitos. */
function exenta(M) {
  const W = vorera(-1, E0, E1, () => EX + GX / 2, 6), p0 = W.pts.at(-1), C = cami([...W.pts, [p0[0] + 5, p0[1] + 11]]), LL = C.L - Math.hypot(5, 11), k = LL / (E1 - E0), S = (u) => clamp(E0 + u / k, E0, E1), peu = (u) => { const s = S(u), p = C.at(Math.min(u, C.L - 0.01)); return Math.min(terreny(p.x, p.z), terreny(p.x + p.fx * 2.2, p.z + p.fz * 2.2)); }, u = (s) => (s - E0) * k;
  const yr = peu(u(SR)), port = [2118, 2268].map((s) => ({ u0: u(s) - 0.65, u1: u(s) + 0.65, y0: peu(u(s)) - 1, y1: peu(u(s)) + 2.1 }));
  muralla(M, C, { alt: (q) => peu(q) + 8.3 + 1.5 * fbm(q / 21, 9, 3, 33) - 1.4 * smoothstep(E1 - 30, E1, S(q)), peu, gruix: GX, ciclop: 3.1, id: 23, dos: true, menjat: 0.9, pedac: 0.4, to: GROC, buits: [...port, { u0: u(SR) - 1.6, u1: u(SR) + 1.6, y0: yr - 1, y1: yr + 4.3, arc: true }] });
  for (const o of port) { const y = o.y1, um = (o.u0 + o.u1) / 2, P = (q, l, h) => punt(C, q, l, h); pla(M, [P(o.u0 - 0.1, 0.2, o.y0), P(o.u1 + 0.1, 0.2, o.y0), P(o.u1 + 0.1, 0.2, y + 0.1), P(o.u0 - 0.1, 0.2, y + 0.1)], { layer: L.concrete, tint: [0.05, 0.045, 0.04] }); capsa(M, C, um - 1.5, um + 1.5, y, y + 0.95, GX / 2 - 0.3, GX / 2 + 0.36, { layer: L.rock, k: 0.93, tint: [1.40, 1.44, 1.46] }, { bisell: 0.10 }); for (const g of [-1, 1]) capsa(M, C, um + g * 1.08 - 0.42, um + g * 1.08 + 0.42, o.y0, y, GX / 2 - 0.3, GX / 2 + 0.30, { layer: L.rock, k: 0.93, tint: [1.30, 1.36, 1.40] }, { bisell: 0.08 }); }
  arcada(M, C, u(SR), yr + 4.3 - 1.6, 1.6, { off: GX / 2, dv: 0.75, n: 11, surt: 0.07, fons: GX, to: GROC }); arcada(M, C, u(SR), yr + 4.3 - 1.6, 1.6, { off: GX / 2, dv: 0.75, n: 11, surt: 0.07, fons: 0.1, to: GROC, sg: -1 });
  for (const [a, b] of [[E0, SR - 2.4], [SR + 2.4, E1]]) { const n = Math.ceil((b - a) / 6); xoc(Array.from({ length: n + 1 }, (_, i) => { const p = punts(lerp(a, b, i / n), -1, EX + GX / 2); return [p.x, terreny(p.x, p.z), p.z]; }), GX, -1, 7.5); }
  // torre del Arquebisbe: megalitos, faja de piedra menuda clara, silleria y matacanes de caja
  const t = (s, e, o) => { const p = punts(s, -1, e), q = T.sample(s, 0, {}), y = Math.min(...[-1, 1].map((g) => terreny(p.x + q.tx * g * 5, p.z + q.tz * g * 5))); xocTorre(p.x, p.z, q.tx, q.tz, o.L, o.W); return torre(M, { x: p.x, z: p.z, ux: q.tx, uz: q.tz, peu: () => y, ...o, y1: y + o.y1, banda: o.banda?.map((v) => y + v) }); };
  t(2165, 11.7, { L: 6.4, W: 4.4, y1: 18.6, id: 8, ciclop: 5.6, menjat: 0, merlets: 1, matacans: MOVIL ? 3 : 5, banda: [5.4, 8.6], relleu: MOVIL ? 0.2 : 0.6, to: GROC });
  t(2318, 11.6, { L: 5.4, W: 4.2, y1: 12.2, id: 9, ciclop: 6.2, menjat: 1.2, pedac: 0.3, to: GROC });
  if (!MOVIL) for (let i = 0; i < 18; i++) { const s = E0 + 12 + i * 20 + 9 * h1(i * 7), n = C.at(u(s)); penjoll(M, punt(C, u(s), GX / 2, peu(u(s)) + 3.4 + 4 * h1(i * 3)), V(n.fx, 0, n.fz), 0.4 + 0.7 * h1(i * 5), i + 60, i % 3 ? undefined : [0.27, 0.33, 0.17]); }
}
