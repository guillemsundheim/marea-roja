// Lo que comparten los muros de Tarragona: medidas junto a la calzada, materiales, faja extruida a lo largo del circuito con las hiladas a
// nivel, pretiles, barandilla de forja, balaustres, setos y cadenas de choque que salen de la misma linea que se dibuja.
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { V } from './obra_comu.js';
import { at } from './mesher.js';
import { curbHeight, groundAt } from './layout.js';
import { CADENES } from './obra_nuria_comu.js';
import { CAR, h1 } from './obra_roma.js';

export const O = T.LLOC, Z = T.ZONES, U1 = [1, 1, 1];
const _a = {}, _g = {};
export const hw = (s) => T.sample(s, 0, _a).hw, pl = (s, side) => O.vora(s, side).pl, salt = (s, side) => O.vora(s, side).H, cotaS = (s) => T.sample(s, 0, _a).y;
/** Ancho de acera y su cota sobre la calzada en s. */
export const acera = (s, side) => T.sidewalk(s)[side < 0 ? 0 : 1];
const zonaDe = (s) => (T.DEF.aceras.find(([z]) => T.inRange(s, Z[z])) ?? ['paseo'])[0];
export const vorada = (s) => curbHeight(T.wrapS(s), zonaDe(T.wrapS(s)));
/** Cota del terreno en (s, e) sobre la calzada en ese punto. e: m desde el borde de la calzada hacia fuera. */
export const terra = (s, side, e) => { const p = T.sample(s, side * (hw(s) + e), {}), y = p.y; return groundAt(p.x, p.z, _g) - y; };
export const punts = (s, side, e, h = 0) => at(s, side * (hw(s) + e), h);
/** Lo que se abre hacia fuera la punta de un muro, para que ningun canto quede de cara al trafico. Con INF en un extremo, ese no se abre: sigue otro muro. */
export const obre = (a, b, s, m = 1.6, l = 7) => m * Math.max(0, 1 - Math.min(s - a, b - s) / l) ** 1.7, INF = 1e9;

// ---------------------------------------------------------------- materiales. k: factor de UV
export const CARREU = { ...CAR, tint: U1 }, CARREU_G = { ...CAR, tint: [0.90, 0.97, 1.10] }, MAMP = { layer: L.masonry, k: 0.6, tint: [1.16, 1.02, 0.84] }, MAMP_B = { layer: L.masonry, k: 0.6, tint: [1.30, 1.24, 1.12] };
export const PEDRA = { layer: L.concrete, fx: 2, tint: [1.22, 1.12, 0.95] }, LLISA = { layer: L.concrete, tint: [1.20, 1.10, 0.93] }, MARBRE = { layer: L.concrete, tint: [1.42, 1.36, 1.22] }, FERRO = { layer: L.concrete, tint: [0.050, 0.085, 0.078] };
export const TERRA = { layer: L.dirt, tint: [0.80, 0.74, 0.66] }, HERBA = { layer: L.grass, tint: [0.92, 1.0, 0.80] }, CALC = { layer: L.concrete, tint: [1.36, 1.30, 1.18] };
export const per = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
/** Suciedad: pie oscuro, chorretones bajo el remate y manchas. h: m sobre el pie; d: m bajo el remate. */
export const brut = (s, y, h, d) => { const n = fbm(s / 9, y / 4, 3, 171), q = fbm(s / 23, y / 11, 2, 172), k = (1 + 0.30 * n) * (1 - 0.24 * smoothstep(1.1, 0, h)) * (1 - 0.13 * smoothstep(1.2, 0, d)); return [k * (1 + 0.07 * q), k, k * (1 - 0.08 * q)]; };
export const NET = () => U1;

/** Faja: perfil [[e, h], ...] desde la calzada hacia fuera (e: m desde el borde; h: sobre la calzada), extruido de s0 a s1. Cara vista: hacia la calzada al subir, hacia arriba
 *  al alejarse. Lo vertical lleva la v en cotas del mundo: hiladas a nivel aunque la calle suba. solid[j]: el segmento tambien choca. to(s, y, h, bajo el remate): tinte. */
export function faixa(M, side, s0, s1, prof, mats, { step = MOVIL ? 5 : 2.5, solid = null, caps = [1, 1], to = brut, du = 0 } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / step)), sp = [], si = []; let A = null;
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n, p = prof(s), P = p.map(([e, h]) => punts(s, side, e, h)), peu = p[0][1], cim = Math.max(...p.map((q) => q[1])), C = { s, p, P, t: p.map(([, h], j) => to(s, P[j].y, h - Math.max(peu, -0.1), cim - h)) };
    if (A) { const B = M.bucket(A.s); for (let j = 0; j < p.length - 1; j++) {
      const m = typeof mats[j] === 'function' ? mats[j]((A.s + s) / 2) : mats[j], q = [A.P[j], A.P[j + 1], C.P[j], C.P[j + 1]];
      if (m) { const N = V().subVectors(q[1], q[0]).cross(V().subVectors(q[2], q[0])); if (N.lengthSq() < 1e-9) N.subVectors(q[3], q[1]).cross(V().subVectors(q[2], q[3])).negate(); N.normalize().multiplyScalar(side); const de = Math.abs(p[j + 1][0] - p[j][0]), dh = Math.abs(p[j + 1][1] - p[j][1]), k = m.k ?? 1, dret = dh > de, id = [[A, j], [A, j + 1], [C, j], [C, j + 1]].map(([r, l]) => B.v(r.P[l], N, (r.s + du) * k, (dret ? r.P[l].y : r.p[l][0]) * k, { ...m, tint: per(m.tint ?? U1, r.t[l]) })); side > 0 ? B.idx.push(id[0], id[1], id[2], id[1], id[3], id[2]) : B.idx.push(id[0], id[2], id[1], id[1], id[2], id[3]); }
      if (solid?.[j]) { const k = sp.length; sp.push(...q); side > 0 ? si.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : si.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
    if (caps && (i === 0 && caps[0] || i === n && caps[1])) tapa(M, side, C, i ? 1 : -1, mats);
    A = C;
  }
  if (sp.length) M.addSolid(sp, si);
}
/** Cierra la punta de una faja: triangulos desde el centro de la base. */
function tapa(M, side, C, d, mats) {
  const m0 = mats.find((m) => m) ?? LLISA, m = typeof m0 === 'function' ? m0(C.s) : m0, B = M.bucket(C.s - (d > 0 ? 0.01 : 0)), q = T.sample(C.s, 0, {}), N = V(q.tx * d, 0, q.tz * d), k = m.k ?? 1, e0 = (C.p[0][0] + C.p.at(-1)[0]) / 2, h0 = Math.min(C.p[0][1], C.p.at(-1)[1]), c = B.v(punts(C.s, side, e0, h0), N, e0 * k, h0 * k, m), id = C.P.map((p, i) => B.v(p, N, C.p[i][0] * k, p.y * k, { ...m, tint: per(m.tint ?? U1, C.t[i]) }));
  for (let i = 0; i < id.length - 1; i++) side * d > 0 ? B.idx.push(c, id[i], id[i + 1]) : B.idx.push(c, id[i + 1], id[i]);
}
/** Muro que sigue la calzada: cara en e(s), grueso g, remate a top(s), albardilla de cop m de alto que vuela v. Detras baja a back(s). */
export const perfil = (e, g, top, { peu = -0.3, cop = 0.14, v = 0.05, back = () => -0.4, desplom = 0 } = {}) => (s) => { const a = e(s), h = top(s), q = a + desplom * h; return [[a, peu], [q, h - cop], [q - v, h - cop + 0.02], [q - v, h - 0.02], [q - v + 0.03, h], [a + g + v - 0.03, h], [a + g + v, h - 0.02], [a + g + v, h - cop + 0.02], [a + g, h - cop], [a + g, back(s)]]; };
export const mats = (m, c = PEDRA, d = m) => [m, c, c, c, c, c, c, c, d];
/** Solado entre la acera y el pie del muro, a la cota de la acera. */
export function solat(M, side, s0, s1, fins, m, { des = null, solid = true, h = null } = {}) { faixa(M, side, s0, s1, (s) => { const y = h ? h(s) : vorada(s) - 0.004; return [[des ? des(s) : acera(s, side) - 0.03, y], [fins(s), y]]; }, [m], { solid: solid && [1], caps: null, to: NET }); }
/** Choque a lo largo de la calzada con la cara en e(s). */
export const cadena = (side, s0, s1, e, alt, gruix = 0.7, { baix = -0.5, step = 4, tipus = 'wall' } = {}) => CADENES.push([s0, s1, side, (s) => hw(s) + e(s), baix, alt, gruix, tipus, step]);

/** Camino en planta para cami() (obra_roma.js), a e(s) m del borde: por la izquierda avanza con s y por la derecha al reves, asi la cara vista mira siempre a la calzada. S: s de cada punto. */
export function vorera(side, s0, s1, e, pas = 6) { const n = Math.max(1, Math.ceil((s1 - s0) / pas)), S = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n); if (side > 0) S.reverse(); return { S, pts: S.map((s) => { const p = punts(s, side, e(s)); return [p.x, p.z]; }) }; }

const _d = V(), _r = V(), _u = V();
/** Barra de 4 caras sin tapas entre dos puntos (forja). */
export function vareta(M, s, A, B, w, h, m) {
  _d.subVectors(B, A).normalize(); _r.set(-_d.z, 0, _d.x); if (_r.lengthSq() < 1e-4) { const p = T.sample(s, 0, _a); _r.set(p.tx, 0, p.tz); } _r.normalize(); _u.crossVectors(_r, _d).normalize();
  const b = M.bucket(s), Q = [[1, 1], [-1, 1], [-1, -1], [1, -1]], P = (p, [x, y]) => V().copy(p).addScaledVector(_r, x * w / 2).addScaledVector(_u, y * h / 2), l = A.distanceTo(B);
  for (let k = 0; k < 4; k++) { const q = Q[k], r = Q[(k + 1) % 4], n = V().addScaledVector(_r, (q[0] + r[0]) / 2).addScaledVector(_u, (q[1] + r[1]) / 2), i = [b.v(P(A, q), n, 0, 0, m), b.v(P(A, r), n, w, 0, m), b.v(P(B, q), n, 0, l, m), b.v(P(B, r), n, w, l, m)]; b.idx.push(i[0], i[2], i[1], i[1], i[2], i[3]); }
}
/** Cuerpo de revolucion de k caras: prof [[r, h], ...] sobre p. */
export function torn(M, s, p, prof, m, k = MOVIL ? 4 : 6, gir = 0.785) {
  const b = M.bucket(s), id = []; for (let i = 0; i < prof.length; i++) { const [r, h] = prof[i], a = prof[Math.max(0, i - 1)], c = prof[Math.min(prof.length - 1, i + 1)], dr = c[0] - a[0], dh = c[1] - a[1], l = Math.hypot(dr, dh) || 1; for (let j = 0; j <= k; j++) { const t = gir + (j / k) * 6.2832, x = Math.cos(t), z = Math.sin(t); id.push(b.v(V(p.x + x * r, p.y + h, p.z + z * r), V((x * dh) / l, -dr / l, (z * dh) / l), (j / k) * 6.28 * Math.max(0.1, prof[1][0]), h, m)); } }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < k; j++) { const a = id[i * (k + 1) + j], c = id[i * (k + 1) + j + 1], d = id[(i + 1) * (k + 1) + j], e = id[(i + 1) * (k + 1) + j + 1]; b.idx.push(a, d, c, c, d, e); }
}
/** Seto: masa verde de seccion redondeada, con el borde movido por ruido. h0, h1: cotas sobre la calzada. */
export function tanca(M, side, s0, s1, e, w, h0, h1_, { to = [0.50, 0.78, 0.36], step = MOVIL ? 3 : 1.2, id = 1 } = {}) {
  const m = { layer: L.grass, k: 2.2, tint: to }, q = (s, k) => 0.16 * fbm(s / 0.9, k * 3.1, 2, 180 + id) + 0.10 * fbm(s / 3.7, k, 2, 190 + id);
  faixa(M, side, s0, s1, (s) => { const a = e(s), b = h0(s), h = h1_(s) + q(s, 1), p = 0.5 * Math.min(1, Math.min(s - s0, s1 - s) / 0.8 + 0.3), c = a + w / 2; return [[c - w * (p - 0.04), b], [c - w * p + q(s, 2) * 0.6, lerp(b, h, 0.45)], [c - w * p * 0.72, h - 0.12 + q(s, 3) * 0.5], [c + w * p * 0.6, h + q(s, 4) * 0.4], [c + w * p, lerp(b, h, 0.4)]]; }, [m, m, m, m], { step, to: (s, y, h) => { const k = (0.62 + 0.55 * smoothstep(0, 0.8, h)) * (1 + 0.5 * fbm(s / 0.7, y * 2, 2, 199)); return [k * 1.02, k, k * 0.9]; } });
}
export { CADENES, V, at, clamp, fbm, h1, lerp, smoothstep, MOVIL, T, L };
