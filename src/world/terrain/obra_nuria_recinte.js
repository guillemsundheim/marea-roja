// Muros de nieve de la quitanieves, escalinatas y muros delante del santuario, anden del cremallera y boca del torrente.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { V, caixa, cinta, linia, sAt } from './obra_comu.js';
import { CADENES, CARREU, FORMIGO, GRANIT, NEGRE, O, OMBRA, ROVELL, granit, hwAt, mirall, solera, terraH, xoc } from './obra_nuria_comu.js';
import { portada } from './obra_nuria_tunel.js';

// ---------------------------------------------------------------- muros de nieve
const { cara: CARA, minim: MIN, gruix: GRUIX } = O.MUR, BAIX = 0.74;
/** Tramos con corte a plomo, por lado: [s0, s1]. */
const trams = (side) => { const o = [], n = Math.floor(T.LENGTH); let a = -1; for (let s = 0; s <= n; s++) { const on = s < n && O.murAt(s, side) > BAIX; if (on && a < 0) a = s; if (!on && a >= 0) { if (s - a > 8) o.push([a, s - 1]); a = -1; } } return o; };
const ple = (s, side) => smoothstep(BAIX, MIN, O.murAt(s, side)), ALA = 16, peu = (s, side, a) => hwAt(s) + CARA + (s - a < ALA ? 4.4 * (1 - (s - a) / ALA) ** 1.5 : 1.1 * (1 - ple(s, side))); // el arranque nace abierto: nadie se clava de frente
/** Hiladas del corte: fraccion de altura y tinte. La fresa deja la nieve de cada nevada en su banda: vieja y azul abajo, polvo arriba. */
const FILES = [[0, 0], [0.08, 0.06], [0.21, 0.03], [0.29, 0.08], [0.55, 0.05], [0.62, 0.10], [0.89, 0.07], [0.97, 0.15]], TINT = [[0.70, 0.72, 0.74], [0.80, 0.88, 0.97], [0.86, 0.93, 1.01], [0.88, 0.95, 1.03], [0.80, 0.90, 1.01], [0.92, 0.97, 1.04], [1.0, 1.02, 1.06]];
export function murs(M) {
  const st = MOVIL ? 3 : 1.1, tint = (j, side) => (s) => { const k = 1 + 0.13 * fbm(s / 3.3 + j * 11, side * 7 + j, 3, 251), t = TINT[j]; return { layer: j === 1 || j === 4 ? L.beach : L.sand, tint: [t[0] * k, t[1] * k, t[2] * k] }; }, alt = { layer: L.sand, tint: [1.02, 1.03, 1.05] };
  for (const side of [-1, 1]) for (const [a, b] of trams(side)) {
    const m = [L.beach, ...TINT.map((_, j) => tint(j, side)), alt, alt, alt]; m[0] = { layer: L.beach, tint: [0.80, 0.81, 0.83] };
    M.ribbon(a, b, (s) => {
      const q = ple(s, side), c = peu(s, side, a), T0 = O.murAt(s, side), g = terraH(s, side * (c + 0.35)), top = lerp(Math.max(g, 0.1), T0, q) + q * (0.10 * fbm(s / 0.9, side, 2, 252) + 0.06), g0 = Math.min(0.02, terraH(s, side * (c - 0.6))), P = [[c - 0.62 - 0.25 * fbm(s / 1.7, side + 3, 2, 253), g0 - 0.03]];
      FILES.forEach(([f, d], j) => P.push([c + 0.13 * top * f + q * (d + 0.055 * fbm(s / 1.4 + j * 5, j * 3 + side, 2, 254)), Math.max(g0 + (j ? 0.02 : 0.11 + 0.10 * fbm(s / 0.8, side + 5, 2, 255)), top * (f + (j > 1 && j < 7 ? 0.055 * fbm(s / 11 + j * 7, side * 3 + j, 2, 257) : 0)))]));
      const e = c + 0.13 * top; P.push([e + 0.32 + 0.12 * fbm(s / 1.1, side + 9, 2, 256), top + 0.02], [e + 1.2, lerp(top, terraH(s, side * (e + 1.2)) + 0.12 * q, 0.6)], [Math.max(hwAt(s) + CARA + GRUIX + 0.5, e + 1.7), terraH(s, side * Math.max(hwAt(s) + CARA + GRUIX + 0.5, e + 1.7)) - 0.10]);
      return mirall(side, P);
    }, side > 0 ? m : m.slice().reverse(), { step: st, smooth: true });
    CADENES.push([a + 0.2, b - 0.5, side, (s) => peu(s, side, a) + 0.02, -0.3, (s) => Math.max(0.9, O.murAt(s, side) * ple(s, side) + 0.35), 1.3, 'wall', 3]);
  }
}

/** Cordones de nieve apilada que apartan de lo que va clavado junto a la calzada: [s final, lado, a cuanto del asfalto acaba, cuanto se abre, largo]. */
const CORDONS = [[T.START_S - 0.4, 1, 1.6, 10.4, 24], [T.START_S - 0.4, -1, 1.6, 9, 22], [341, 1, 2.5, 7, 20], [845.5, -1, 2.5, 7, 20], [2103.8, 1, 2.5, 9, 22]];
export function cordons(M) {
  const m = { layer: L.sand, tint: [0.98, 0.99, 1.02] }, b0 = { layer: L.beach, tint: [0.88, 0.90, 0.93] };
  for (const [b, side, fi, obre, llarg] of CORDONS) {
    const a = b - llarg, c = (s) => hwAt(s) + fi + obre * clamp((b - s) / llarg, 0, 1) ** 1.6, alt = (s) => lerp(0.2, 1.05, smoothstep(a, a + 6, s)), g = (s, l) => terraH(s, side * l);
    M.ribbon(a, b, (s) => { const o = c(s), h = alt(s) * (1 + 0.16 * fbm(s / 1.6, 5 + side, 2, 261)), n = 0.14 * fbm(s / 0.9, 9 + side, 2, 262); return mirall(side, [[o - 0.55, g(s, o - 0.55) - 0.12], [o - 0.12 + n, g(s, o) + 0.50 * h], [o + 0.30 + n, g(s, o + 0.3) + 0.92 * h], [o + 0.85, g(s, o + 0.85) + h], [o + 1.45 - n, g(s, o + 1.45) + 0.55 * h], [o + 2.1, g(s, o + 2.1) - 0.12]]); }, side > 0 ? [b0, m, m, m, m] : [m, m, m, m, b0], { step: 1.1, smooth: true });
    CADENES.push([a + 0.3, b, side, (s) => c(s) - 0.05, -0.3, (s) => g(s, c(s) + 0.5) + Math.max(0.9, alt(s)), 1.0, 'wall', 2.5]);
  }
}

// ---------------------------------------------------------------- delante del santuario
/** Barandilla de hierro color de oxido: montantes cada 2 m, pasamanos y una barra. */
function barana(M, pts, alt = 1.0) {
  const tub = (y, w, h) => cinta(M, pts, [[-w, y], [-w, y + h], [w, y + h], [w, y], [-w, y]], [ROVELL, ROVELL, ROVELL, ROVELL]); tub(alt - 0.05, 0.035, 0.06); tub(alt * 0.52, 0.02, 0.04);
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l, n = Math.max(1, Math.round(l / 2)), s = sAt(a[0], a[2]); for (let j = 0; j < n + (i === pts.length - 2 ? 1 : 0); j++) { const t = j / n; caixa(M, s, V(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)), dx, dz, 0.06, 0.06, -0.1, alt - 0.04, ROVELL); } }
}
const GRAO = { layer: L.paving, tint: [0.86, 0.90, 1.0] };
export function recinte(M) {
  const y = O.TERRASSA.y, z0 = O.TERRASSA.z1;
  for (const g of O.GRADES) { // peldaños a la vista; las ruedas, por una rampa lisa a media huella
    const n = Math.round((y - g.y) / 0.165), dz = (g.z1 - g.z0) / n, dy = (y - g.y) / n, s = sAt((g.x0 + g.x1) / 2, g.z1), X = [g.x0, g.x1];
    for (let i = 0; i < n; i++) { const z = g.z0 + i * dz, h = y - (i + 1) * dy, u = i * 3.7; M.quad(s, V(X[0], h, z), V(X[1], h, z), V(X[1], h + dy, z), V(X[0], h + dy, z), FORMIGO, [X[0], u, X[1], u, X[1], u + dy, X[0], u + dy]); M.quad(s, V(X[0], h, z + dz), V(X[1], h, z + dz), V(X[1], h, z), V(X[0], h, z), GRAO, [X[0], u + dz, X[1], u + dz, X[1], u, X[0], u]); }
    const R = [V(X[0], g.y + 0.02, g.z1), V(X[1], g.y + 0.02, g.z1), V(X[1], y, g.z0), V(X[0], y, g.z0)]; M.addSolid(R, [0, 1, 2, 0, 2, 3]); solera(R, 1.2);
    for (const x of [X[0] - 0.2, X[1] + 0.2, (X[0] + X[1]) / 2]) { const mig = x > X[0] && x < X[1], P = [[x, y, z0 + 0.15], [x, g.y + 0.04, g.z1]]; barana(M, [[x, y, z0 - 1.1], ...P, [x, g.y + 0.04, g.z1 + 0.8]]); if (mig) { xoc(P, 0.16, 0.2, 1.0, 'rail'); continue; }
      const c = []; for (const f of [0, 1]) for (const [xx, zz] of [[x - 0.22, z0], [x + 0.22, z0], [x + 0.22, g.z1 + 0.3], [x - 0.22, g.z1 + 0.3]]) c.push(V(xx, f ? lerp(y, g.y, clamp((zz - g.z0) / (g.z1 - g.z0), 0, 1)) + 0.16 : g.y - 0.8, zz)); M.hexa(s, c, GRANIT); xoc(P, 0.44, 0.6, 1.05, 'rail'); }
  }
  for (const p of O.PATIS) { // muro de la terraza sobre cada patio, con su barandilla; se abre donde baja la escalinata
    const P = linia([p.x1, z0 + 0.06], [p.x0, z0 + 0.06], y, 3); cinta(M, P.slice().reverse(), [[-0.45, 0.06], [0.10, 0.06], [0.10, -0.16], [0, -0.20], [0, p.y - y - 0.6]], [CARREU, CARREU, CARREU, granit]); const Q = P.map(([x, h]) => [x, h + 0.05, z0 - 0.18]); barana(M, Q); xoc(Q, 0.4, y - p.y + 0.4, 1.05, 'wall');
    const za = z0 - 2.2, zb = z0 + 0.02, k = Math.ceil((p.x1 - p.x0) / 4); // acera nevada sobre el hueco que deja el terreno tras el muro
    for (let i = 0; i < k; i++) { const a = lerp(p.x0, p.x1, i / k), b = lerp(p.x0, p.x1, (i + 1) / k); M.quad(sAt(a, 40), V(a, y + 0.02, zb), V(b, y + 0.02, zb), V(b, y + 0.02, za), V(a, y + 0.02, za), { layer: L.beach, tint: [0.97, 0.98, 1.0] }, [a, -zb, b, -zb, b, -za, a, -za]); }
    solera([V(p.x0, y + 0.02, zb), V(p.x1, y + 0.02, zb), V(p.x1, y + 0.02, za), V(p.x0, y + 0.02, za)], 0.5);
  }
  { // enlosado limpio de nieve junto a los porches
    const a = -44, b = 44, n = 16, m = [{ layer: L.paving, tint: [0.80, 0.83, 0.92] }, { layer: L.paving, tint: [0.72, 0.75, 0.84] }]; for (let i = 0; i < n; i++) { const x0 = lerp(a, b, i / n), x1 = lerp(a, b, (i + 1) / n); M.quad(sAt(x0, 40), V(x0, y + 0.03, 3.4), V(x1, y + 0.03, 3.4), V(x1, y + 0.03, 0.6), V(x0, y + 0.03, 0.6), m[i & 1], [x0, -3.4, x1, -3.4, x1, -0.6, x0, -0.6]); } }
}
/** Anden bajo de la estacion, del lado del edificio. */
export function andana(M) {
  const A = O.ANDANA, n = 12, P = Array.from({ length: n + 1 }, (_, i) => { const v = O.viaAt(lerp(A.l0, A.l1, i / n)); return [v.x, v.y, v.z]; }), h = A.h, c = [[A.o0, -0.5], [A.o0, h - 0.10], [A.o0 - 0.06, h - 0.10], [A.o0 - 0.06, h], [A.o0 + 0.42, h], [A.o1, h], [A.o1 + 1.5, -0.35]];
  cinta(M, P, c, [GRANIT, OMBRA, CARREU, CARREU, { layer: L.paving, tint: [0.80, 0.82, 0.88] }, FORMIGO], { solid: true, caps: FORMIGO });
  for (let i = 0; i < 4; i++) { const R = (t, o) => { const v = O.viaAt(lerp(A.l0, A.l1, t)); return V(v.x - v.tz * o, v.y + h, v.z + v.tx * o); }; solera([R(i / 4, A.o0), R(i / 4, A.o1), R((i + 1) / 4, A.o1), R((i + 1) / 4, A.o0)], 0.8); }
  for (const e of [0, 1]) { const v = O.viaAt(e ? A.l1 : A.l0), d = e ? 2.2 : -2.2, B = [[A.o0, h], [A.o1, h], [A.o1, -0.35], [A.o0, -0.35]].map(([o, y], k) => { const w = k > 1 ? d : 0; return V(v.x - v.tz * o + v.tx * w, v.y + y, v.z + v.tx * o + v.tz * w); }); const s = sAt(v.x, v.z); e ? M.quad(s, B[0], B[1], B[2], B[3], FORMIGO, undefined, true) : M.quad(s, B[3], B[2], B[1], B[0], FORMIGO, undefined, true); }
}
/** Alcantarilla por la que el torrente sale de debajo de la calzada. */
export function claveguera(M) {
  const P = O.RIERA.pts, [a, b] = [P[0], P[2]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, F = (o, h, d) => V(a[0] - tz * o + tx * d, a[2] + h, a[1] + tx * o + tz * d), k = MOVIL ? 6 : 10, w = 1.25, arc = [[w, -0.7], [w, 0.55]], s = sAt(a[0], a[1]);
  for (let i = 1; i < k; i++) { const t = (Math.PI * i) / k; arc.push([w * Math.cos(t), 0.55 + 1.0 * Math.sin(t)]); } arc.push([-w, 0.55], [-w, -0.7]);
  portada(M, s, F, V(tx, 0, tz), false, arc, 3.6, 2.75, 0.55, { fons: 0.3, vou: 0.42, id: 'tren', neu: 0.4 }); M.quad(s, F(w, -0.7, -0.34), F(-w, -0.7, -0.34), F(-w, 1.6, -0.34), F(w, 1.6, -0.34), NEGRE); M.quad(s, F(-w, -0.7, -0.34), F(w, -0.7, -0.34), F(w, 1.6, -0.34), F(-w, 1.6, -0.34), NEGRE);
  { const A = F(-3.6, 0, 0), B = F(3.6, 0, 0); xoc([[A.x, A.y, A.z], [B.x, B.y, B.z]], 0.7, 0.8, 2.9); }
}
