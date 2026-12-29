// Anfiteatro de Tarragona, lo comun: la curva de la arena, el corte del atajo por las gradas, los materiales y un Mesher propio que
// parte la obra en pocas mallas por zonas (el del terreno la trocea por metros de circuito, que aqui no dicen nada).
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { groundAt } from './layout.js';
import { V, UP } from './obra_comu.js';
import { Mesher } from './mesher.js';
import { CAR, JUNTS, h1 } from './obra_roma.js';

export { MOVIL, clamp, fbm, lerp, smoothstep, L, V, UP, CAR, JUNTS, h1, T };
export const O = T.LLOC, A = O.ARENA, Q = O.dreceres.find((d) => d.id === 'arena'), PI = Math.PI;
const _g = {}; export const terra = (x, z) => groundAt(x, z, _g);
/** Cota de la huella de la fila k; su frente esta a A.repla + k m del podio. */
export const huella = (k) => A.y + A.podi + (k + 1) * A.alt, REPLA = A.y + A.podi;

// ---------------------------------------------------------------- mallas
class Peces extends Mesher { part = 0; bucket() { return super.bucket(this.part * 288 + 1); } }
export const P = new Peces();
/** Trozos de la obra: cada uno, una malla. */
export const PART = { nord: 0, sud: 1, facana: 2, arena: 3, cami: 4, voltant: 5 };
export const tria = (k) => { P.part = PART[k]; };

// ---------------------------------------------------------------- la curva
/** Punto a d m del borde de la arena en el parametro t (0: levante, PI/2: mar), cota y. */
export const PE = (t, d, y, out = V()) => { const c = Math.cos(t), s = Math.sin(t), nx = c / A.a, nz = s / A.b, l = Math.hypot(nx, nz); return out.set(A.a * c + (nx / l) * d, y, A.b * s + (nz / l) * d); };
/** Direccion hacia fuera en t. */
export const NE = (t) => { const nx = Math.cos(t) / A.a, nz = Math.sin(t) / A.b, l = Math.hypot(nx, nz); return V(nx / l, 0, nz / l); };
export const nFiles = (t) => O.files(Math.cos(t), Math.sin(t)), Rt = (t) => A.repla + nFiles(t) * A.fila, cimT = (t) => O.cim(nFiles(t)), facT = (t) => O.facana(Math.cos(t), Math.sin(t));
/** Largo de la curva a d m entre t0 y t1. */
export const llarg = (t0, t1, d) => { let l = 0; const n = 24, a = V(), b = V(); PE(t0, d, 0, a); for (let i = 1; i <= n; i++) { PE(lerp(t0, t1, i / n), d, 0, b); l += a.distanceTo(b); a.copy(b); } return l; };

// ---------------------------------------------------------------- el corte del atajo
/** Donde cae un punto respecto al eje del atajo: { o: m a la derecha de la marcha, y: cota del suelo, u: indice }. */
export function eix(x, z, a = 40, b = Q.pts.length - 2) {
  let m = 1e9, r = null; for (let i = a; i <= b; i++) { const p = Q.pts[i], q = Q.pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l2, 0, 1), ex = x - p[0] - dx * t, ez = z - p[1] - dz * t, d = ex * ex + ez * ez; if (d < m) { m = d; r = { o: (ex * -dz + ez * dx) / Math.sqrt(l2), y: lerp(p[2], q[2], t), u: i + t }; } }
  return r;
}
/** Punto del eje a u (indice con decimales), o m a la derecha. */
export function PX(u, o, y) { const i = clamp(Math.floor(u), 0, Q.pts.length - 2), t = u - i, p = Q.pts[i], q = Q.pts[i + 1], a = Q.pts[Math.max(0, i - 1)], b = Q.pts[Math.min(Q.pts.length - 1, i + 2)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), Y = lerp(p[2], q[2], t); return V(lerp(p[0], q[0], t) - (dz / l) * o, y === undefined ? Y : y, lerp(p[1], q[1], t) + (dx / l) * o); }
export const MARGE = { nord: 0.45, sud: 0.55 };
/** Angulos de los cuatro cantos del corte segun d: [no (poniente del corte del monte), ne, se (levante del corte del mar), so]. */
const PAS = 0.5, D0 = -1, DN = 60, TALLS = (() => {
  const cerca = (nord, d) => { let m = 1e9, u = 0; for (let i = nord ? 60 : 104; i < (nord ? 105 : 150); i++) { const p = Q.pts[i], e = Math.abs(O.elip(p[0], p[1]).d - d); if (e < m) { m = e; u = i; } } const p = Q.pts[u], e = O.elip(p[0], p[1]); return Math.atan2(e.s, e.c); };
  const out = [[], [], [], []], p = V();
  for (let j = 0; j < DN; j++) { const d = D0 + j * PAS;
    for (const nord of [true, false]) { const tc = cerca(nord, d), W = Q.half + (nord ? MARGE.nord : MARGE.sud + O.embut(0, 1, d)), fora = (t) => { PE(t, d, 0, p); return Math.abs(eix(p.x, p.z, nord ? 55 : 100, nord ? 106 : 150).o) > W; };
      const canto = (sg) => { let a = 0, b = 0.02; while (b < 1.2 && !fora(tc + sg * b)) { a = b; b += 0.03; } for (let i = 0; i < 12; i++) { const m = (a + b) / 2; fora(tc + sg * m) ? (b = m) : (a = m); } return tc + sg * b; };
      const t0 = canto(-1), t1 = canto(1); if (nord) { out[0].push(t0); out[1].push(t1); } else { out[2].push(t0); out[3].push(t1); } } }
  return out;
})();
const tall = (k, d) => { const f = clamp((d - D0) / PAS, 0, DN - 1.001), i = f | 0; return lerp(TALLS[k][i], TALLS[k][i + 1], f - i); };
/** Las dos mitades de la grada, entre corte y corte: [t0(d), t1(d)] con t creciente. Poniente y levante. */
export const MITATS = [[(d) => tall(3, d), (d) => tall(0, d) + 2 * PI], [(d) => tall(1, d), (d) => tall(2, d)]];

// ---------------------------------------------------------------- piedra
const e1 = V(), e2 = V(), nn = V();
/** Cuadrilatero suelto que mira hacia dir. ts: tinte por vertice o uno para todos. */
export function q4(a, b, c, d, m, uv, dir, ts = null) {
  const B = P.bucket(); e1.subVectors(b, a); e2.subVectors(d, a); if (e2.lengthSq() < 1e-6) e2.subVectors(c, a); nn.crossVectors(e1, e2); if (nn.lengthSq() < 1e-10) { e1.subVectors(c, a); nn.crossVectors(e1, e2); } nn.normalize(); const gira = nn.dot(dir) < 0; if (gira) nn.negate();
  const i = [a, b, c, d].map((p, k) => B.v(p, nn, uv[k * 2], uv[k * 2 + 1], ts ? { ...m, tint: ts[k] } : m)); gira ? B.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]) : B.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
}
/** UV de un solo sillar de la textura, para que cada bloque suelto lleve sus propios cantos. r: azar; w: largo del bloque. */
export const uvS = (r, w = 1.2) => { const f = Math.floor(r * 6) % 6, j = r * 97 % 1 < 0.5 ? 0 : 1, a = JUNTS[f][j] + 0.04, b = JUNTS[f][j + 1] - 0.04, l = Math.min(b - a, Math.max(0.5, w)), k = CAR.k; return [a * k, (f * 0.6 + 0.04) * k, (a + l) * k, (f * 0.6 + 0.56) * k]; };
/** Puntos de mas junto a los quiebros: cami() reparte el inglete por todo el tramo y en un lienzo largo torceria los cantos de los sillares. */
export const densa = (p, m = 0.6) => p.flatMap((a, i) => { const b = p[i + 1]; if (!b) return [a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = m / l, q = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; return l > 2.2 * m ? [a, q(k), q(1 - k)] : [a]; });
export const per = (t, k) => [t[0] * k, t[1] * k, t[2] * k];
/** Caja apoyada con el eje largo en (ux, uz), con sillares sueltos por cara. */
export function bloc(x, y, z, ux, uz, l, h, w, r, to, { cap = CAR, baix = false } = {}) {
  const c = (a, b, k) => V(x + ux * a * l / 2 - uz * b * w / 2, y + k * h, z + uz * a * l / 2 + ux * b * w / 2), g = uvS(r, l), g2 = uvS(r * 7.3 % 1, w), m = { layer: cap.layer }, F = (p, uv, d, k) => q4(...p, m, uv, d, [per(to, k * 0.72), per(to, k * 0.72), per(to, k), per(to, k)]), U = (q) => [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]];
  F([c(-1, 1, 0), c(1, 1, 0), c(1, 1, 1), c(-1, 1, 1)], U(g), V(-uz, 0, ux), 1); F([c(1, -1, 0), c(-1, -1, 0), c(-1, -1, 1), c(1, -1, 1)], U(g), V(uz, 0, -ux), 0.94);
  F([c(1, 1, 0), c(1, -1, 0), c(1, -1, 1), c(1, 1, 1)], U(g2), V(ux, 0, uz), 0.97); F([c(-1, -1, 0), c(-1, 1, 0), c(-1, 1, 1), c(-1, -1, 1)], U(g2), V(-ux, 0, -uz), 0.97);
  q4(c(-1, 1, 1), c(1, 1, 1), c(1, -1, 1), c(-1, -1, 1), m, U(g), UP, Array(4).fill(per(to, 1.08))); if (baix) q4(c(-1, 1, 0), c(1, 1, 0), c(1, -1, 0), c(-1, -1, 0), m, U(g), V(0, -1, 0), Array(4).fill(per(to, 0.5)));
}
export const ACER = [0.30, 0.135, 0.075], corten = { layer: L.concrete, tint: ACER }, ferro = { layer: L.galva, tint: [0.62, 0.63, 0.64] }, negre = { layer: L.concrete, tint: [0.035, 0.03, 0.026] };
