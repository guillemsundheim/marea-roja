// Piezas de obra que comparten los mapas con recinto propio (obra_montserrat.js, obra_nuria.js): cinta por una polilinea del plano,
// puntos de una recta y caja suelta. Todo en coordenadas del mundo; se dibuja con el Mesher del terreno.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { lerp } from '../../core/noise.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const sAt = (x, z) => T.project(x, z, {}).s;

/** Extruye prof = [[o, h], ...] por pts = [[x, y, z], ...]: o hacia la derecha de la marcha, h sobre y. Mismo convenio que Mesher.ribbon
 *  (cara vista a la izquierda del perfil). La v de lo vertical es la cota, para que las hiladas queden a nivel. */
export function cinta(M, pts, prof, mats, { solid = false, segs = null, caps = null, uv = 1 } = {}) {
  const n = pts.length, f = typeof prof === 'function' ? prof : () => prof, D = [], R = []; let u = 0;
  for (let i = 0; i < n - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][2] - pts[i][2], l = Math.hypot(dx, dz); D.push([dx / l, dz / l, l]); }
  for (let i = 0; i < n; i++) { const a = D[Math.max(0, i - 1)], b = D[Math.min(n - 2, i)]; let x = -(a[1] + b[1]), z = a[0] + b[0]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const k = 1 / Math.max(0.4, x * -b[1] + z * b[0]); R.push([x * k, z * k]); }
  const P = (i, q) => V(pts[i][0] + R[i][0] * q[0], pts[i][1] + q[1], pts[i][2] + R[i][1] * q[0]);
  for (let i = 0; i < n - 1; i++) {
    const A = f(i), B = f(i + 1), [dx, dz, l] = D[i], sl = (pts[i + 1][1] - pts[i][1]) / l, b = M.bucket(sAt((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][2] + pts[i + 1][2]) / 2)), sp = [], si = [];
    for (let j = 0; j < A.length - 1; j++) {
      const m0 = mats[j]; if (!m0 && !(solid && segs?.[j])) continue; const mt = typeof m0 === 'function' ? m0 : () => m0, m = m0; const a = P(i, A[j]), c = P(i, A[j + 1]), d = P(i + 1, B[j]), e = P(i + 1, B[j + 1]); let o = (A[j + 1][0] - A[j][0] + B[j + 1][0] - B[j][0]) / 2, h = (A[j + 1][1] - A[j][1] + B[j + 1][1] - B[j][1]) / 2; const q = Math.hypot(o, h) || 1; o /= q; h /= q;
      if (m) { const N = V(dz * h - dx * sl * o, o, -dx * h - dz * sl * o).normalize(), pla = Math.abs(o) > Math.abs(h), du = typeof m0 === 'function' ? corre((a.y + c.y + d.y + e.y) / 4) : 0, w = (p, r) => (pla ? r[0] : p.y) * uv, i0 = b.v(a, N, u * uv + du, w(a, A[j]), mt(a, A[j][1])), i1 = b.v(c, N, u * uv + du, w(c, A[j + 1]), mt(c, A[j + 1][1])), i2 = b.v(d, N, (u + l) * uv + du, w(d, B[j]), mt(d, B[j][1])), i3 = b.v(e, N, (u + l) * uv + du, w(e, B[j + 1]), mt(e, B[j + 1][1])); b.idx.push(i0, i1, i2, i1, i3, i2); }
      if (solid && (!segs || segs[j])) { const k = sp.length; sp.push(a, c, d, e); si.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    if (sp.length) M.addSolid(sp, si); u += l;
  }
  if (caps) for (const [i, d, sg] of [[0, D[0], -1], [n - 1, D[n - 2], 1]]) { const q = f(i).map((r) => P(i, r)), N = V(d[0] * sg, 0, d[1] * sg), b = M.bucket(sAt(pts[i][0], pts[i][2])), id = q.map((p, k) => b.v(p, N, f(i)[k][0] * uv, p.y * uv, caps)); for (let k = 1; k < id.length - 1; k++) sg > 0 ? b.idx.push(id[0], id[k], id[k + 1]) : b.idx.push(id[0], id[k + 1], id[k]); }
}
/** Corrimiento de la textura por hiladas de 3 m a cota fija: el dibujo no se repite en columna. */
export const corre = (y) => { const k = Math.sin(Math.floor(y / 3) * 12.9898) * 43758.5453; return (k - Math.floor(k)) * 17; };
/** Puntos cada paso m entre a y b (x, z), con la cota y(x, z). */
export const linia = (a, b, y, pas = 4) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas)), f = typeof y === 'function' ? y : () => y; return Array.from({ length: n + 1 }, (_, i) => { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n); return [x, f(x, z), z]; }); };
/** Caja con el eje largo en (dx, dz): l a lo largo, w a lo ancho, de y0 a y1 sobre p. */
export function caixa(M, s, p, dx, dz, l, w, y0, y1, m) {
  const c = []; for (const y of [y0, y1]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(V(p.x + (dx * u * l - dz * v * w) / 2, p.y + y, p.z + (dz * u * l + dx * v * w) / 2)); M.hexa(s, c, m);
}
