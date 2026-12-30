// Arco romano de la cantonada, a imagen del de Bera (12 m de alto y de ancho, un vano de 4,9): pedestales de dos cuerpos sobre penascos, pilastras corintias
// estriadas y pareadas, imposta, arquivolta, inscripcion en el friso y la cornisa rota en el centro. Va sobre dos gradas enlosadas junto a la calzada, no encima.
// Ejes: a, a lo ancho; d, hacia quien llega; h, sobre el enlosado.
import { MOVIL } from '../../core/device.js';
import { L } from './textures.js';
import { SOLERES, xoc } from './obra_nuria_comu.js';
import { CAR, FOR, arcada, cami, capsa, cara, h1, megalits, punt } from './obra_roma.js';
import { T, V, clamp, fbm, lerp, per, smoothstep } from './obra_tarragona_comu.js';
import { mira } from './obra_tarragona_circ_comu.js';

const A = T.LLOC.ARC, xz = (a, d) => [A.x + A.ux * a - A.uz * d, A.z + A.uz * a + A.ux * d], UP = V(0, 1, 0);
const BW = 5.3, BD = 1.65, R = 2.43, SPR = 7.45, H0 = 2.62, H1 = 10.5, OR = [1.16, 1.09, 0.96], N = MOVIL ? 9 : 17; // medio ancho y medio fondo del cuerpo, radio del vano, arranque, pie y cabeza de las pilastras
let Y0 = 0; const P = (a, d, h) => { const [x, z] = xz(a, d); return V(x, Y0 + h, z); }, dir = (a, d) => V(A.ux * a - A.uz * d, 0, A.uz * a + A.ux * d);
/** Las cuatro caras, con la vista hacia fuera; en la de delante u = a + BW. */
const FR = cami([xz(-BW, BD), xz(BW, BD)]), DR = cami([xz(BW, BD), xz(BW, -BD)]), PO = cami([xz(BW, -BD), xz(-BW, -BD)]), ES = cami([xz(-BW, -BD), xz(-BW, BD)]);
/** Lavado oscuro de abajo arriba y chorreos bajo la imposta y la cornisa. */
const taca = (u, y) => { const h = y - Y0, c = smoothstep(-0.05, 0.45, fbm(u / 1.5, h / 5.5, 3, 391) + 0.55 * smoothstep(8.5, 2.4, h) - 0.12), r = smoothstep(-0.05, 0.4, fbm(u / 0.55, h / 14, 2, 392)) * Math.exp(-Math.max(0, H1 - h) / 2.2), k = (1 - 0.46 * c) * (1 - 0.36 * r); return [k * (1 + 0.05 * c), k, k * (1 - 0.10 * c)]; };

/** Cuerpo de cuatro caras, de h0 a h1; e0, e1: lo que vuela abajo y arriba. ca, cb: si vuela tambien por las puntas de a. */
function cos(M, a0, a1, h0, h1_, e0 = 0, e1 = e0, { f = 1, dalt = true, baix = true, ca = 1, cb = 1, m = CAR, d0 = -BD, d1 = BD, to = OR } = {}) {
  const c = (h, e) => [P(a0 - e * ca, d1 + e, h), P(a1 + e * cb, d1 + e, h), P(a1 + e * cb, d0 - e, h), P(a0 - e * ca, d0 - e, h)], B = c(h0, e0), S = c(h1_, e1);
  [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach((n, i) => { const j = (i + 1) % 4; mira(M, [B[i], B[j], S[j], S[i]], dir(...n), m, f, to); });
  if (dalt) mira(M, S, UP, m, f * 1.04, to); if (baix) mira(M, B, V(0, -1, 0), m, f * 0.62, to);
}
/** Pano liso de una cara, partido para que el lavado tenga donde caer. */
function pany(M, C, u0, u1, h0, h1_, f = 1) { const nx = MOVIL ? 1 : Math.max(1, Math.round((u1 - u0) / 1.0)), ny = Math.max(1, Math.round((h1_ - h0) / (MOVIL ? 4 : 1.3))); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cara(M, C, lerp(u0, u1, i / nx), lerp(u0, u1, (i + 1) / nx), Y0 + lerp(h0, h1_, j / ny), Y0 + lerp(h0, h1_, (j + 1) / ny), 0, CAR, { peu: Y0, cim: Y0 + 14, f, to: OR, taca }); }

/** Pilastra: basa, fuste estriado (los de delante y detras; en el movil, solo delante) y capitel de dos coronas de hojas con sus volutas. */
function pilastra(M, C, u, fina) {
  const w = 0.30, o = 0.15, c = (a, b, h0, h1_, o1, f = 1) => capsa(M, C, u + a, u + b, Y0 + h0, Y0 + h1_, -0.01, o1, CAR, { f, to: OR, baix: !MOVIL }), h0 = H0 + 0.30, h1_ = H1 - 0.95, B = M.bucket(sB);
  c(-w - 0.09, w + 0.09, H0, H0 + 0.16, o + 0.10); c(-w - 0.045, w + 0.045, H0 + 0.16, h0, o + 0.05, 1.05);
  if (!fina) c(-w, w, h0, h1_, o); else { const n = MOVIL ? 3 : 5, p = [[-w, 0], [-w, o]], g = (2 * w) / (n * 3 + 1); for (let i = 0; i < n; i++) p.push([-w + g * (1 + 3 * i), o], [-w + g * (2 + 3 * i), o - 0.075], [-w + g * (3 + 3 * i), o]); p.push([w, o], [w, 0]);
    const nv = MOVIL ? 1 : 3, q = C.at(u), k = 2.4 / 3.6; let vora = u + 1.35; for (let j = 0; j < p.length - 1; j++) { // vora: la u de la textura va por el contorno, que los cantos no se queden sin ancho
      const [x0, d0] = p[j], [x1, d1] = p[j + 1], l = Math.hypot(x1 - x0, d1 - d0), nx = -(d1 - d0) / l, nd = (x1 - x0) / l, nn = V(q.dx * nx + q.fx * nd, 0, q.dz * nx + q.fz * nd); let ant = null; const U = [vora, (vora += l)];
      for (let i = 0; i <= nv; i++) { const h = lerp(h0, h1_, i / nv), t = taca(u, Y0 + h), id = [[x0, d0], [x1, d1]].map(([x, d], e) => { const s = d < o - 0.05 && d > 0 ? 0.55 : 1.04; return B.v(punt(C, u + x, d, Y0 + h), nn, U[e] * k, (Y0 + h) * k, { layer: CAR.layer, tint: per(OR, t.map((v) => v * s)) }); }); if (ant) B.idx.push(ant[0], ant[1], id[1], ant[0], id[1], id[0]); ant = id; } } }
  // capitel
  const y = Y0 + h1_, X = (x, d, h) => punt(C, u + x, d, y + h), q = C.at(u), cap = V(q.fx, 0, q.fz), lat = V(q.dx, 0, q.dz), b = [[-w, o - 0.02, 0], [w, o - 0.02, 0], [w + 0.07, o + 0.10, 0.74], [-w - 0.07, o + 0.10, 0.74]].map((v) => X(...v)), z = [X(-w, 0, 0), X(w, 0, 0), X(w + 0.07, 0, 0.74), X(-w - 0.07, 0, 0.74)], fo = MOVIL ? 0.86 : 0.58;
  mira(M, b, cap, CAR, fo, OR); mira(M, [b[1], z[1], z[2], b[2]], lat, CAR, fo, OR); mira(M, [z[0], b[0], b[3], z[3]], lat.clone().negate(), CAR, fo, OR); c(-w - 0.13, w + 0.13, H1 - 0.21, H1, o + 0.19, 1.08);
  if (MOVIL) return; const fulla = (x, g, a, d, h0, h1_) => { const m = lerp(h0, h1_, 0.72), v = [X(x - g, d, h0), X(x + g, d, h0), X(x + g * 0.9, d + 0.04, m), X(x - g * 0.9, d + 0.04, m), X(x + g * 0.45, d + a, h1_), X(x - g * 0.45, d + a, h1_)]; mira(M, [v[0], v[1], v[2], v[3]], cap, CAR, 1.0, OR); mira(M, [v[3], v[2], v[4], v[5]], cap, CAR, 1.22, OR); };
  for (const x of [-0.21, 0, 0.21]) fulla(x, 0.095, 0.10, o + 0.03, 0, 0.32); for (const x of [-0.31, -0.105, 0.105, 0.31]) fulla(x, 0.09, 0.12, o + 0.045, 0.22, 0.56);
  for (const sg of [-1, 1]) capsa(M, C, u + sg * 0.33 - 0.085, u + sg * 0.33 + 0.085, y + 0.54, y + 0.72, 0.05, o + 0.24, CAR, { f: 1.12, to: OR }); capsa(M, C, u - 0.07, u + 0.07, y + 0.60, y + 0.80, 0.05, o + 0.22, CAR, { f: 1.12, to: OR });
}

/** Letras capitales por trazos: [x, y] de 0 a 1. Texto del arco de Bera, que Licinio Sura mando en su testamento. */
const O_ = [[0.45, 1], [0.12, 0.82], [0, 0.5], [0.12, 0.18], [0.45, 0], [0.78, 0.18], [0.9, 0.5], [0.78, 0.82], [0.45, 1]], C_ = [[0.75, 0.85], [0.45, 1], [0.12, 0.82], [0, 0.5], [0.12, 0.18], [0.45, 0], [0.75, 0.15]];
const LLETRA = { E: [[[0, 0], [0, 1]], [[0, 1], [0.6, 1]], [[0, 0.52], [0.5, 0.52]], [[0, 0], [0.6, 0]]], F: [[[0, 0], [0, 1]], [[0, 1], [0.6, 1]], [[0, 0.52], [0.5, 0.52]]], X: [[[0, 0], [0.8, 1]], [[0, 1], [0.8, 0]]], T: [[[0, 1], [0.8, 1]], [[0.4, 0], [0.4, 1]]], S: [[[0.6, 0.86], [0.32, 1], [0.04, 0.78], [0.58, 0.26], [0.3, 0], [0, 0.14]]], A: [[[0, 0], [0.42, 1], [0.84, 0]], [[0.16, 0.36], [0.68, 0.36]]], M: [[[0, 0], [0.12, 1], [0.5, 0.2], [0.88, 1], [1, 0]]], N: [[[0, 0], [0, 1], [0.8, 0], [0.8, 1]]], O: [O_], C: [C_], G: [C_, [[0.75, 0.15], [0.75, 0.46], [0.5, 0.46]]], L: [[[0, 1], [0, 0], [0.58, 0]]], I: [[[0, 0], [0, 1]]], R: [[[0, 0], [0, 1], [0.45, 0.96], [0.56, 0.74], [0.42, 0.52], [0, 0.48]], [[0.3, 0.5], [0.68, 0]]], V: [[[0, 1], [0.42, 0], [0.84, 1]]] };
function inscripcio(M, C, text, o, h, alt) {
  const am = [...text].map((c) => (c === '.' ? 0.30 : Math.max(...LLETRA[c].flat().map((p) => p[0])) * 0.72 + 0.30)), k = Math.min(alt, (2 * BW - 0.7) / am.reduce((a, b) => a + b, 0)), q = C.at(1), cap = V(q.fx, 0, q.fz), m = { layer: L.concrete, tint: [0.20, 0.13, 0.075] }, g = 0.026; let u = BW - (am.reduce((a, b) => a + b, 0) * k) / 2 + 0.1 * k;
  const tros = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * g, ny = ((x1 - x0) / l) * g; mira(M, [punt(C, x0 + nx, o, Y0 + y0 + ny), punt(C, x1 + nx, o, Y0 + y1 + ny), punt(C, x1 - nx, o, Y0 + y1 - ny), punt(C, x0 - nx, o, Y0 + y0 - ny)], cap, m); };
  [...text].forEach((c, i) => { if (c === '.') tros(u, h + alt * 0.5, u + 0.05, h + alt * 0.5); else for (const l of LLETRA[c]) for (let j = 0; j < l.length - 1; j++) tros(u + l[j][0] * 0.72 * k, h + l[j][1] * alt, u + l[j + 1][0] * 0.72 * k, h + l[j + 1][1] * alt); u += am[i] * k; });
}

let sB = 0;
export function build(M) {
  const pts = []; for (let a = -7.7; a < 7.8; a += 2.2) for (const d of [-4.5, 0, 4.5]) pts.push(T.heightAt(...xz(a, d))); const lo = Math.min(...pts); Y0 = Math.max(...pts) + 0.24; sB = T.project(A.x, A.z, {}).s;
  // gradas enlosadas y, delante, un tramo de via empedrada
  const llosa = { layer: CAR.layer, k: CAR.k, tint: [0.92, 0.95, 0.98] }, fons = lo - Y0 - 0.4; for (const [a, d, h, b] of [[7.7, 4.5, -0.17, fons], [7.15, 3.95, 0, -0.3]]) { const S = [P(-a, d, h), P(a, d, h), P(a, -d, h), P(-a, -d, h)], B = [P(-a, d, b), P(a, d, b), P(a, -d, b), P(-a, -d, b)]; mira(M, S, UP, llosa); [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach((n, i) => { const j = (i + 1) % 4; mira(M, [B[i], B[j], S[j], S[i]], dir(...n), CAR, 0.96, OR); }); }
  for (const [d0, d1] of [[4.5, 8.6], [-8.2, -4.5]]) for (let i = 0; i < 3; i++) { const t = [lerp(d0, d1, i / 3), lerp(d0, d1, (i + 1) / 3)], q = [[-1.9, t[0]], [1.9, t[0]], [1.9, t[1]], [-1.9, t[1]]].map(([a, d]) => { const [x, z] = xz(a, d); return V(x, T.heightAt(x, z) + 0.05, z); }); mira(M, q, UP, { layer: L.cobble, tint: [1.7, 1.55, 1.3] }); }
  // pilas
  for (const sg of [-1, 1]) { const a0 = sg > 0 ? R : -BW, a1 = sg > 0 ? BW : -R, e = 0.42, peu = cami([[a0 - e, BD + e], [a1 + e, BD + e], [a1 + e, -BD - e], [a0 - e, -BD - e], [a0 - e, BD + e]].map((q) => xz(...q)));
    cos(M, a0, a1, 0, 0.9, 0.34, 0.34, { f: 0.5, dalt: false, baix: false }); megalits(M, peu, { peu: () => Y0, alt: 0.86, off: -0.06, id: 401 + sg, bomb: 0.20, nu: MOVIL ? 2 : 4, nv: MOVIL ? 2 : 3, to: [1.02, 0.93, 0.80] });
    cos(M, a0, a1, 0.80, 1.44, 0.36, 0.36, { f: 0.66, baix: false }); cos(M, a0, a1, 1.44, 2.12, 0.33, 0.33, { f: 0.78, dalt: false, baix: false }); cos(M, a0, a1, 2.12, 2.26, 0.35, 0.50, { f: 0.95, dalt: false, baix: false }); cos(M, a0, a1, 2.26, 2.42, 0.53, 0.53, { f: 1.0 }); cos(M, a0, a1, 2.42, H0, 0.34, 0.22, { f: 0.9, baix: false });
    pany(M, FR, a0 + BW, a1 + BW, H0, H1); pany(M, PO, BW - a1, BW - a0, H0, H1); const din = sg > 0 ? cami([xz(R, -BD), xz(R, BD)]) : cami([xz(-R, BD), xz(-R, -BD)]); pany(M, din, 0, 2 * BD, H0, SPR, 0.86); const C = sg > 0 ? DR : ES; pany(M, C, 0, 2 * BD, H0, H1);
    for (const k of [3.35, 4.95]) { pilastra(M, FR, BW + sg * k, true); pilastra(M, PO, BW + sg * k, !MOVIL); } for (const k of [-1.27, 1.27]) pilastra(M, C, BD + k, !MOVIL);
    const i0 = sg > 0 ? R : -R - 0.42, i1 = sg > 0 ? R + 0.42 : -R; for (const [h0, h, e0, e1] of MOVIL ? [[SPR - 0.32, SPR, 0.10, 0.17]] : [[SPR - 0.34, SPR - 0.24, 0.05, 0.09], [SPR - 0.24, SPR - 0.12, 0.11, 0.15], [SPR - 0.12, SPR, 0.20, 0.20]]) cos(M, i0, i1, h0, h, e0, e1, { f: 1.04, ca: sg > 0 ? 1 : 0, cb: sg > 0 ? 0 : 1 });
    xoc([sg * (R - 0.42), sg * (BW + 0.5)].map((a) => { const q = P(a, 0, 0); return [q.x, q.y, q.z]; }), 2 * (BD + 0.5), 1, 9); }
  // arco: enjutas, arquivolta de dos fajas e intrados
  for (const C of [FR, PO]) { for (let i = 0; i < N; i++) { const t0 = (Math.PI * i) / N, t1 = (Math.PI * (i + 1)) / N; cara(M, C, BW - R * Math.cos(t0), BW - R * Math.cos(t1), [Y0 + SPR + R * Math.sin(t0), Y0 + SPR + R * Math.sin(t1)], Y0 + H1, 0, CAR, { peu: Y0, cim: Y0 + 14, to: OR, taca }); }
    arcada(M, C, BW, Y0 + SPR, R, { dv: 0.40, n: N, surt: 0.07, fons: BD, to: OR, ombra: 0.80 }); arcada(M, C, BW, Y0 + SPR, R + 0.40, { dv: 0.17, n: N, surt: 0.15, fons: 0, to: per(OR, [1.08, 1.08, 1.08]) }); }
  // entablamento: arquitrabe de dos fajas, friso con la inscripcion, denticulos, corona y cimacio, roto en el centro
  const E = (h0, h1_, e0, e1, o) => cos(M, -BW, BW, H1 + h0, H1 + h1_, e0, e1, o); E(0, 0.20, 0.17, 0.17, { dalt: false }); E(0.20, 0.42, 0.21, 0.21, { dalt: false, baix: !MOVIL, f: 1.03 }); E(0.42, 0.50, 0.21, 0.29, { baix: false, f: 1.08 }); E(0.50, 1.02, 0.17, 0.17, { dalt: false, baix: false, f: 1.10 }); E(1.02, 1.14, 0.17, 0.30, { dalt: false, baix: false, f: 0.95 }); E(1.14, 1.28, 0.30, 0.30, { dalt: false, baix: false, f: 0.72 });
  const h = H1 + 1.28; for (const [a0, a1, ca, cb] of [[-BW, -0.95, 1, 0], [1.25, BW, 0, 1]]) { cos(M, a0, a1, h, h + 0.20, 0.62, 0.62, { ca, cb, f: 1.05 }); cos(M, a0, a1, h + 0.20, h + 0.46, 0.64, 0.84, { ca, cb, f: 1.12, baix: false }); } cos(M, -0.95, 1.25, h, h + 0.17, 0.40, 0.34, { ca: 0, cb: 0, f: 0.62, m: FOR });
  if (!MOVIL) { inscripcio(M, FR, 'EX.TESTAMENTO.L.LICINI.L.F.SERG.SVRAE.CONSACRATVM', 0.185, H1 + 0.60, 0.32);
    for (const [C, l] of [[FR, 2 * BW], [DR, 2 * BD], [PO, 2 * BW], [ES, 2 * BD]]) { const n = Math.round((l + 0.5) / 0.34); for (let i = 0; i < n; i++) { const u = -0.25 + ((l + 0.5) * (i + 0.5)) / n; if (h1(i * 5.3 + l) < 0.06) continue; const c = C.at(clamp(u, 0, l)), X = (du, o, y) => { const p = punt(C, clamp(u, 0, l), o, y); const x = u + du - clamp(u, 0, l); return V(p.x + c.dx * x, p.y, p.z + c.dz * x); }, q = [X(-0.09, 0.47, Y0 + h - 0.15), X(0.09, 0.47, Y0 + h - 0.15), X(0.09, 0.47, Y0 + h), X(-0.09, 0.47, Y0 + h)], z = [X(-0.09, 0.29, Y0 + h - 0.15), X(0.09, 0.29, Y0 + h - 0.15), X(0.09, 0.29, Y0 + h), X(-0.09, 0.29, Y0 + h)], cap = V(c.fx, 0, c.fz), lat = V(c.dx, 0, c.dz); mira(M, q, cap, CAR, 1.10, OR); mira(M, [z[0], z[1], q[1], q[0]], V(0, -1, 0), CAR, 0.7, OR); mira(M, [q[1], z[1], z[2], q[2]], lat, CAR, 0.95, OR); mira(M, [z[0], q[0], q[3], z[3]], lat.clone().negate(), CAR, 0.95, OR); } } }
  // las gradas chocan como una rampa suave: el escalon no para a nadie, y por el vano cabe un coche
  SOLERES.push([[7.0, 3.8, -0.02], [8.9, 5.7, fons + 0.1]].flatMap(([a, d, y]) => [[-a, d], [a, d], [a, -d], [-a, -d]].flatMap(([u, v]) => { const p = P(u, v, y); return [p.x, p.y, p.z]; })));
}
