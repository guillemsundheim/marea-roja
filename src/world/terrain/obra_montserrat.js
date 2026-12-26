// Obra de Montserrat: muros y losas del recinto, calle sobre caballete de acero, escalinata y rampa de la placa, plataforma del
// cremallera, viaducto de piedra del torrente y tunel excavado en la roca. Las medidas salen de track.LLOC; los choques, de las
// mismas lineas con las que se dibuja (listas MURS y LLOSES, que levanta physics.js).
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { at } from './mesher.js';
import { PORTAL_A, PORTAL_B, PRETIL, VAULT, bocas, groundAt, tunnelDepth, tunnelLamps } from './layout.js';

const O = T.LLOC, Z = T.ZONES, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), _g = {}, _p = {};
const hwAt = (s) => T.sample(s, 0, {}).hw, ground = (x, z) => groundAt(x, z, _g), groundY = (s, l) => { const p = T.sample(s, l, _p); return ground(p.x, p.z); };
const sAt = (x, z) => T.project(x, z, {}).s;

// ---------------------------------------------------------------- materiales
const PEDRA = { layer: L.masonry, tint: [0.86, 0.91, 1.10] }, CLARA = { layer: L.concrete, tint: [1.30, 1.18, 1.06] }, RUSTICA = { layer: L.cobble, tint: [1.45, 1.30, 1.14] }, FORMIGO = { layer: L.concrete, tint: [0.96, 0.92, 0.88] };
const OMBRA = { layer: L.concrete, tint: [0.52, 0.50, 0.49] }, ACER = { layer: L.concrete, tint: [0.50, 0.76, 1.22] }, ACER2 = { layer: L.concrete, tint: [0.40, 0.62, 1.02] }, VERD = { layer: L.concrete, tint: [0.050, 0.215, 0.165] };
const ROSA = { layer: L.masonry, tint: [1.02, 0.95, 1.14] }, GRISA = { layer: L.masonry, tint: [0.98, 1.10, 1.52] }, GRISB = { layer: L.masonry, tint: [0.84, 0.95, 1.32] }, ESGLAO = { layer: L.concrete, fx: 2, tint: [1.30, 1.17, 1.02] };

/** Barreras rectas para la fisica: [ax, ay, az, bx, by, bz, grueso, alto bajo la linea, alto sobre ella, tipo]. */
export const MURS = [];
/** Losas de seguridad bajo lo que vuela: [s0, s1, lat0, lat1]. */
export const LLOSES = [];
/** Muros que siguen la calzada: [s0, s1, lado, lat de la cara(s), y0, y1, grueso, tipo, paso]. */
export const CADENES = [];
/** Macizos bajo las losas (4 esquinas de arriba): la malla del suelo no llega ahi y una losa sola, sin grueso, se atraviesa de un golpe. */
export const SOLERES = [], solera = (...q) => SOLERES.push(q.flatMap((v) => [v.x, v.y - 0.06, v.z, v.x, v.y - 1.8, v.z]));
/** Barrera por una polilinea [[x, y, z], ...], en piezas de 8 m como mucho. */
function xoc(pts, gruix, baix, alt, tipus = 'wall') {
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 8)), q = (t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t)); for (let j = 0; j < n; j++) MURS.push([...q(j / n), ...q((j + 1) / n), gruix, baix, alt, tipus]); }
}

// ---------------------------------------------------------------- cinta por una polilinea del mapa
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
/** Mamposteria con manchas: chorretones oscuros bajo la cornisa, lienzos mas claros y mas pardos. h: cota bajo el remate. */
const pedra = (p, h = -3) => { const n = fbm((p.x + p.z) / 13, p.y / 7, 3, 151), q = fbm((p.x - p.z) / 31, p.y / 19, 2, 152), k = (1 + 0.34 * n) * (1 - 0.22 * smoothstep(-2.2, -0.5, h)), t = PEDRA.tint; return { layer: L.masonry, tint: [t[0] * k * (1 + 0.10 * q), t[1] * k, t[2] * k * (1 - 0.14 * q)] }; };
/** Cara de un muro cortada en bandas de 3 m a cota fija (la altura de la textura): cada banda se corre de lado y el dibujo no se repite en
 *  columna. [[o, h], ...] de h0 a h1 con talud; y: cota del remate; K: cotas de corte (cortes()). */
const cortes = (hi, lo) => { const o = []; for (let k = Math.ceil(hi / 3) - 1; k * 3 > lo; k--) o.push(k * 3); return o; }, lienzo = (o, h0, h1, talus, y, K) => [...K, -1e9].map((k) => { const h = clamp(k - y, h1, h0); return [o - talus * h, h]; });
const corre = (y) => { const k = Math.sin(Math.floor(y / 3) * 12.9898) * 43758.5453; return (k - Math.floor(k)) * 17; };
/** Puntos cada paso m entre a y b (x, z), con la cota y(x, z). */
const linia = (a, b, y, pas = 4) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas)), f = typeof y === 'function' ? y : () => y; return Array.from({ length: n + 1 }, (_, i) => { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n); return [x, f(x, z), z]; }); };

/** Muro de contencion visto por la derecha de la marcha, desde la cota del borde hasta el terreno, con cornisa moldurada.
 *  Terreno: lo mas bajo al pie. ample: grueso del remate hacia dentro. */
function murAlt(M, pts, mat = pedra, { cornisa = 1, talus = 0.03, fons = 0.8 } = {}) {
  const peu = pts.map(([x, y, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l; let g = 1e9; for (const o of [0.1, 0.9, 1.8]) g = Math.min(g, ground(x + nx * o, z + nz * o)); return Math.min(-0.5, g - y - fons); });
  const c = cornisa ? [[-0.32, 0.02], [0.24, 0.02], [0.24, -0.14], [0.14, -0.24], [0.14, -0.34], [0, -0.42]] : [[0, 0.02]];
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = (b[2] - a[2]) / l * 0.3, nz = -(b[0] - a[0]) / l * 0.3; MURS.push([a[0] + nx, a[1], a[2] + nz, b[0] + nx, b[1], b[2] + nz, 0.6, -Math.min(peu[i], peu[i + 1]), 0, 'wall']); }
  const K = cortes(Math.max(...pts.map((p) => p[1])), Math.min(...pts.map((p, i) => p[1] + peu[i]))); cinta(M, pts, (i) => [...c, ...lienzo(0, c.at(-1)[1], Math.min(peu[i], -0.5), talus, pts[i][1], K)], [...(cornisa ? [CLARA, CLARA, CLARA, CLARA, CLARA] : []), ...Array(K.length + 1).fill(mat)]);
}
/** Balaustrada de piedra: zocalo, balaustres, pasamanos y pilastras. pts: linea del borde; se monta 0,22 m hacia dentro (izquierda). */
function balustrada(M, pts, { pilar = 4, alt = 1.02, fi = true } = {}) {
  const c = -0.20; cinta(M, pts, [[c - 0.17, 0], [c - 0.17, 0.2], [c + 0.17, 0.2], [c + 0.17, 0]], [CLARA, CLARA, CLARA]); cinta(M, pts, [[c - 0.13, alt - 0.17], [c - 0.18, alt - 0.09], [c - 0.18, alt], [c + 0.18, alt], [c + 0.18, alt - 0.09], [c + 0.13, alt - 0.17], [c - 0.13, alt - 0.17]], [CLARA, CLARA, CLARA, CLARA, CLARA, OMBRA]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l, n = Math.max(1, Math.round(l / pilar)), s = sAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), q = (t, o = c) => V(lerp(a[0], b[0], t) - dz * o, lerp(a[1], b[1], t), lerp(a[2], b[2], t) + dx * o);
    for (let j = 0; j <= n; j++) { if (j === n && !(fi && i === pts.length - 2)) continue; const p = q(j / n); caixa(M, s, p, dx, dz, 0.44, 0.44, 0, alt + 0.10, PEDRA); caixa(M, s, p, dx, dz, 0.54, 0.54, alt + 0.10, alt + 0.20, CLARA); }
    const k = MOVIL ? 0.62 : 0.40; for (let j = 0; j < n; j++) { const w = l / n - 0.44, m = Math.max(1, Math.round(w / k)); for (let e = 0; e < m; e++) { const t = (j + (0.22 + (w * (e + 0.5)) / m) / (l / n)) / n; balustre(M, s, q(t), dx, dz, 0.2, alt - 0.17); } }
  }
}
/** Balaustre: dos troncos de piramide panza con panza, sin tapas. */
function balustre(M, s, p, dx, dz, y0, y1) {
  const b = M.bucket(s), H = [[y0, 0.055], [lerp(y0, y1, 0.34), 0.095], [y1, 0.045]], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], q = (k, i) => { const [y, w] = H[k], [u, v] = c[i % 4]; return V(p.x + (dx * u - dz * v) * w, p.y + y, p.z + (dz * u + dx * v) * w); };
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const a = [1, 0, -1, 0][(i + 3) % 4] || 0, e = [[0, -1], [1, 0], [0, 1], [-1, 0]][i], N = V(dx * e[0] - dz * e[1], k ? 0.12 : -0.12, dz * e[0] + dx * e[1]).normalize(), A = b.v(q(k, i), N, 0, 0, CLARA), B = b.v(q(k, i + 1), N, 0.15, 0, CLARA), C = b.v(q(k + 1, i + 1), N, 0.15, 0.3, CLARA), D = b.v(q(k + 1, i), N, 0, 0.3, CLARA); b.idx.push(A, C, B, A, D, C); }
}
/** Caja con el eje largo en (dx, dz): l a lo largo, w a lo ancho, de y0 a y1 sobre p. */
function caixa(M, s, p, dx, dz, l, w, y0, y1, m) {
  const c = []; for (const y of [y0, y1]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(V(p.x + (dx * u * l - dz * v * w) / 2, p.y + y, p.z + (dz * u * l + dx * v * w) / 2)); M.hexa(s, c, m);
}
/** Barandilla de hierro: montantes, pasamanos y cuatro barras. o: distancia hacia dentro del borde. */
function barana(M, pts, o = -0.18, alt = 1.1, m = VERD) {
  const tub = (y, w, h) => cinta(M, pts, [[o - w, y], [o - w, y + h], [o + w, y + h], [o + w, y], [o - w, y]], [m, m, m, h > 0.05 ? m : null]);
  tub(alt - 0.07, 0.04, 0.07); for (const y of MOVIL ? [0.22, 0.62] : [0.16, 0.38, 0.60, 0.82]) tub(y, 0.014, 0.028);
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l, n = Math.max(1, Math.round(l / 2)), s = sAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2); for (let j = 0; j < n + (i === pts.length - 2 ? 1 : 0); j++) { const t = j / n; caixa(M, s, V(lerp(a[0], b[0], t) - dz * o, lerp(a[1], b[1], t), lerp(a[2], b[2], t) + dx * o), dx, dz, 0.07, 0.07, 0, alt - 0.05, m); } }
}
/** Pretil macizo de piedra con albardilla. pts: linea del borde de fuera; crece hacia dentro (izquierda). */
function ampit(M, pts, alt = 0.95, g = 0.42, mat = PEDRA, caps = true) {
  cinta(M, pts, [[-g, -0.3], [-g, alt - 0.13], [-g - 0.05, alt - 0.13], [-g - 0.05, alt], [0.05, alt], [0.05, alt - 0.13], [0, alt - 0.13], [0, -0.3]], [mat, CLARA, CLARA, CLARA, CLARA, CLARA, mat], { caps: caps ? mat : null });
}

// ---------------------------------------------------------------- losas
/** Enlosado llano: paneles de unos 6 m, rosa y gris alternos, sobre rectangulos de una rejilla comun. */
function enllosat(M, rects, y, mats, pas = 6, uv = 0.42) {
  for (const [x0, x1, z0, z1] of rects) {
    const X = [x0], Zz = [z0]; for (let v = Math.ceil((x0 + 0.5) / pas) * pas; v < x1 - 0.5; v += pas) X.push(v); X.push(x1); for (let v = Math.ceil((z0 + 0.5) / pas) * pas; v < z1 - 0.5; v += pas) Zz.push(v); Zz.push(z1);
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Zz.length - 1; j++) { const a = X[i], b = X[i + 1], c = Zz[j], d = Zz[j + 1], m = mats(Math.floor((a + 0.1) / pas), Math.floor((c + 0.1) / pas)), gir = m === ROSA; M.quad(sAt((a + b) / 2, (c + d) / 2), V(a, y, d), V(b, y, d), V(b, y, c), V(a, y, c), m, (gir ? [d, a, d, b, c, b, c, a] : [a, -d, b, -d, b, -c, a, -c]).map((v) => v * uv)); }
    M.addSolid([V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0)], [0, 1, 2, 0, 2, 3]); solera(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0));
  }
}
const daus = (i, j) => ((i + j) & 1 ? ROSA : (i & 1) ? GRISA : GRISB);

export function buildRecinte(M) {
  const { PLAZA: P, ATRI: A, ESCALA: E, GRADES: G, RECINTE: R, MIRADOR: Q, AERI: K, COVA: C } = O, y = P.y + 0.02;
  // placa y atrio
  enllosat(M, [[P.x0, E.x0, P.z0, P.z1], [E.x0, E.x1, P.z0, E.z0], [E.x1, P.x1, P.z0, P.z1]], y, daus); enllosat(M, [[A.x0, A.x1, A.z0, A.z1]], y, daus);
  // calle del recinto y pie de las gradas: siguen la rasante de la carretera
  const sX = (x) => { let a = sAt(x, -46) - 12, b = a + 24; for (let i = 0; i < 24; i++) { const s = (a + b) / 2; T.sample(s, -(hwAt(s) + 4.98), _p).x < x ? (a = s) : (b = s); } return a; }; // s donde el borde de la acera pasa por x
  const baix = (v, h) => V(v.x, v.y - h, v.z), carrer = (x0, x1, z0) => { const s0 = sX(x0), s1 = sX(x1), n = Math.round((s1 - s0) / 6), F = []; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), c = T.sample(s, 0, {}), a = T.sample(s, -(c.hw + 4.8), {}); F.push([V(lerp(x0, x1, i / n), c.y + 0.12, z0), V(i === 0 ? x0 : i === n ? x1 : a.x, a.y + 0.105, a.z)]); } // la losa entra un palmo bajo la acera: con la calle en curva las cuerdas no dejan rendija
    { const [a, b] = F[0], [c, d] = F[n]; M.quad(s0, baix(a, 1.2), baix(b, 1.2), b, a, CLARA); M.quad(s1, baix(d, 1.2), baix(c, 1.2), c, d, CLARA); } // faldon por los cantos: en los pasos de cebra la acera baja y por debajo de la losa se veia el cielo
    for (let i = 0; i < n; i++) { const [a, b] = F[i], [c, d] = F[i + 1], k = Math.max(1, Math.round((b.z - a.z) / 12)), s = sAt((b.x + d.x) / 2, -50); M.quad(s, baix(b, 0.4), baix(d, 0.4), d, b, CLARA); for (let j = 0; j < k; j++) { const p = (u, v, t) => V(lerp(u.x, v.x, t), lerp(u.y, v.y, t), lerp(u.z, v.z, t)), q = [p(a, b, (j + 1) / k), p(c, d, (j + 1) / k), p(c, d, j / k), p(a, b, j / k)]; M.quad(s, ...q, (i + j) % 3 ? GRISB : GRISA, q.flatMap((v) => [v.x * 0.5, -v.z * 0.5])); } M.addSolid([b, d, c, a].map((v) => v.clone()), [0, 1, 2, 0, 2, 3]); solera(a, b, c, d); } };
  carrer(R.x0, R.x1 - 3.5, R.z0); carrer(G.x0, G.x1, G.z1 - 12);
  for (let i = 0; i < 5; i++) for (let j = -1; j < 5; j++) { const c = [], s = Z.plaza[0] - 3 + i * 1.4; for (const h of [-0.6, -0.07]) for (const [u, v] of [[0, 0], [1.4, 0], [1.4, 1.4], [0, 1.4]]) { const p = T.sample(s + u, hwAt(s + u) - 0.8 + j * 1.4 + v, {}); c.push(V(p.x, Math.min(p.y - 0.02, ground(p.x, p.z)) + h, p.z)); } M.hexa(s, c, { layer: L.dirt, tint: [0.62, 0.62, 0.66] }); } // bajo la punta de la acera el terreno esta recortado: el mismo suelo, un dedo mas abajo
  { const sE = Z.plaza[1] - 0.2, h = 0.12, k = (l, s = sE) => { const p = T.sample(s, l, {}); return V(p.x, p.y + h, p.z); }, b = k(-hwAt(sE) - 0.5), yy = b.y; let s = sE; while (T.sample(s, -hwAt(s) - 0.5, {}).x < R.x1) s += 0.25; const c = k(-hwAt(s) - 0.5, s); c.x = R.x1; const x0 = R.x1 - 3.5, sA = sX(x0), A = V(x0, T.sample(sA, -(hwAt(sA) + 4.98), {}).y + h, T.sample(sA, -(hwAt(sA) + 4.98), {}).z), D = V(R.x1, yy, R.z0), F = V(x0, yy, R.z0), uv = (...q) => q.flatMap((v) => [v.x * 0.5, -v.z * 0.5]); // cuna donde acaba la acera
    M.quad(sE, A, c, D, F, GRISB, uv(A, c, D, F), true); solera(A, c, D, F); M.quad(sE, A, b, c, c, GRISB, uv(A, b, c, c)); M.quad(sE, baix(A, 0.4), baix(b, 0.4), b, A, CLARA); M.addSolid([A.clone(), b.clone(), c.clone()], [0, 1, 2]); const c2 = V(R.x1 + 1.3, c.y - h - 0.12, c.z + 0.3), D2 = V(R.x1 + 1.3, Math.max(yy - h - 0.12, ground(R.x1 + 1.3, -90) - 0.1), R.z0); M.quad(sE, c, c2, D2, D, CLARA, uv(c, c2, D2, D), true); const b2 = k(-hwAt(sE) + 0.1), c3 = k(-hwAt(s) + 0.1, s); b2.y -= h + 0.03; c3.y -= h + 0.03; M.quad(sE, b, b2, c3, c, CLARA, uv(b, b2, c3, c), true); }
  // muro de la placa hacia la carretera, con la escalinata en medio, y esquina de poniente hasta la rampa
  const Yp = P.y, sud = [[P.x1, P.z1], [E.x1, P.z1]], sud2 = [[E.x0, P.z1], [P.x0, P.z1]], oest = [[P.x0, P.z1], [P.x0, O.PUJADA.c[1] + O.PUJADA.half]];
  const a1 = linia(...sud, Yp), a2 = linia(...sud2, Yp), a3 = linia(...oest, Yp), cant = [...a2, ...a3.slice(1)]; // la cara vista queda a la derecha: se recorren de levante a poniente al reves
  const rev = (p) => p.slice().reverse(); murAlt(M, rev(a1)); murAlt(M, rev(cant)); balustrada(M, rev(a1)); balustrada(M, rev(cant)); xoc(rev(a1).map(([x, h, z]) => [x, h, z - 0.2]), 0.5, 0.4, 1.15); xoc(a2.map(([x, h, z]) => [x, h, z - 0.2]), 0.5, 0.4, 1.15); xoc(a3.map(([x, h, z]) => [x + 0.2, h, z]), 0.5, 0.4, 1.15);
  // cierre por levante: detras de la fachada la placa cae al nivel de la calle
  const l1 = rev(linia([P.x1, P.z0], [P.x1, A.z0], Yp)); murAlt(M, l1); balustrada(M, l1); xoc(l1.map(([x, h, z]) => [x - 0.2, h, z]), 0.5, 0.4, 1.15);
  murAlt(M, rev(linia([P.x1, A.z1], [P.x1, P.z1], Yp)), pedra, { cornisa: 0 }); murAlt(M, rev(linia([A.x1, A.z0], [A.x1, A.z1], Yp)), pedra, { cornisa: 0 }); murAlt(M, linia([A.x0, A.z1], [A.x1, A.z1], Yp), pedra, { cornisa: 0 }); murAlt(M, linia([A.x1, A.z0], [A.x0, A.z0], Yp), pedra, { cornisa: 0 });
  escala(M); pujada(M);
  // mirador: losa, muros hasta la repisa del cremallera y pretil por los tres lados abiertos
  enllosat(M, [[Q.x0, Q.x1, Q.z0, Q.z1]], Q.y + 0.02, (i, j) => ((i + j) & 1 ? GRISA : GRISB));
  const m = [...linia([Q.x0, Q.z0 - 0.6], [Q.x0, Q.z1], Q.y, 6), ...linia([Q.x0, Q.z1], [Q.x1, Q.z1], Q.y, 7).slice(1), ...linia([Q.x1, Q.z1], [Q.x1, Q.z0 + 14], Q.y, 6).slice(1)]; murAlt(M, m, pedra, { talus: 0.04 }); ampit(M, m, 0.95, 0.42); xoc(m.map(([x, h, z]) => [clamp(x, Q.x0 + 0.21, Q.x1 - 0.21), h, Math.min(z, Q.z1 - 0.21)]), 0.44, 0.5, 1.0);
  { // pretil por el lado de la carretera hasta la punta del quitamiedos: sin el, del mirador se salia por detras de la barrera y ladera abajo
    const sR = Z.plaza[1] + 15.5, e = T.sample(sR, hwAt(sR) + 3.5, {}), zN = Q.z0 - 2.5, y = (x, z) => ground(x, z) - 0.05, p = [...linia([Q.x1 + 0.2, Q.z0 + 14], [Q.x1 + 0.2, zN], y, 5), ...linia([Q.x1 + 0.2, zN], [e.x + 8, zN], y, 5).slice(1), ...linia([e.x + 8, zN], [e.x, e.z], y, 3).slice(1)];
    ampit(M, p, 0.95, 0.42); xoc(p, 0.44, 0.6, 1.15); }
  { const s0 = sAt(Q.x0 - 1.8, -48), s1 = Z.plaza[1] + 1, n = 6, F = []; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), a = T.sample(s, hwAt(s) + 4.95, {}), yy = T.sample(s, 0, {}).y + 0.13 * smoothstep(0, 4, Z.plaza[1] - s); F.push([V(a.x, yy, a.z), V(Math.max(Q.x0 + 0.05, a.x + 0.4), Q.y + 0.03, Q.z0 + 4.5)]); } // rampa corta de la acera al mirador
    for (let i = 0; i < n; i++) { const [a, b] = F[i], [c, d] = F[i + 1]; M.quad(s0, b, d, c, a, GRISB, [b, d, c, a].flatMap((v) => [v.x * 0.5, -v.z * 0.5]), true); } }
  // estacion del Aeri: plataforma de hormigon con contrafuertes sobre el espolon
  enllosat(M, [[K.x0, K.x1, K.z0, K.z1]], K.y + 0.02, () => ({ ...FORMIGO, tint: [1.05, 1.0, 0.94] }), 8, 0.6);
  const k = [...linia([K.x0, K.z0], [K.x0, K.z1], K.y, 6), ...linia([K.x0, K.z1], [K.x1, K.z1], K.y, 8).slice(1), ...linia([K.x1, K.z1], [K.x1, K.z0], K.y, 6).slice(1)]; cinta(M, k, (i) => { const [x, , z] = k[i], g = Math.min(ground(x + 1, z + 1), ground(x - 1, z + 1), ground(x, z + 2)) - K.y - 1.5; return [[-0.4, 0.02], [0.35, 0.02], [0.35, -0.55], [0, -0.6], [0.2, Math.min(-1, g)]]; }, [FORMIGO, FORMIGO, OMBRA, { ...FORMIGO, tint: [0.84, 0.81, 0.77] }]);
  for (let x = K.x0 + 1; x <= K.x1; x += 7.5) { const g = ground(x, K.z1 + 2.2) - 1.5, s = sAt(x, K.z1), c = []; for (const [yy, o] of [[g, 2.6], [K.y - 0.6, 0.34]]) for (const [u, v] of [[-0.35, 0], [0.35, 0], [0.35, 1], [-0.35, 1]]) c.push(V(x + u, yy, K.z1 - 0.1 + v * o)); M.hexa(s, c, FORMIGO); }
  // Santa Cova: replaneta empedrada
  enllosat(M, [[C.x0, C.x1, C.z0, C.z1]], C.y + 0.02, () => ({ layer: L.cobble, tint: [1.35, 1.18, 1.02] }), 11, 1);
}
/** Escalinata: peldanos a la vista y rampa lisa para las ruedas. */
function escala(M) {
  const { ESCALA: E, PLAZA: P } = O, y1 = 120.15, N = 52, dz = (E.z1 - E.z0) / N, dy = (P.y - y1) / N, s = sAt((E.x0 + E.x1) / 2, E.z1), X0 = E.x0, X1 = E.x1, u0 = E.x0, u1 = E.x1, tabica = (z, y, h, o = 0) => M.quad(s, V(X0, y, z), V(X1, y, z), V(X1, y + h, z), V(X0, y + h, z), OMBRA2, [u0 + o, o, u1 + o, o, u1 + o, o + h, u0 + o, o + h]); // de la huella al canto de la de arriba: sin hueco por donde ver el cielo
  for (let i = 0; i < N; i++) { const z = E.z0 + i * dz, y = P.y + 0.02 - (i + 0.5) * dy, h = i ? dy : dy / 2, o = (i * 7.31) % 19; tabica(z, y, h, o + 2.7); M.quad(s, V(X0, y, z + dz), V(X1, y, z + dz), V(X1, y, z), V(X0, y, z), i % 13 === 12 ? CLARA2 : ESGLAO, [u0 + o, 0.4 + o, u1 + o, 0.4 + o, u1 + o, o, u0 + o, o]); } // cada huella, su trozo de textura: con el mismo salian rayas de arriba abajo
  tabica(E.z1, y1 - 0.3, dy / 2 + 0.32);
  { const q = [V(E.x0, y1 + 0.03, E.z1), V(E.x1, y1 + 0.03, E.z1), V(E.x1, P.y + 0.03, E.z0), V(E.x0, P.y + 0.03, E.z0)]; M.addSolid(q, [0, 1, 2, 0, 2, 3]); solera(...q); }
  // zancas: muro hasta la placa por los lados del hueco, y por delante, peto que baja con la escalera
  const yE = (z) => lerp(P.y, y1, (z - E.z0) / (E.z1 - E.z0)), alt = (x, dir) => {
    const p = linia([x, E.z0], [x, P.z1], P.y, 4), q = dir > 0 ? p.slice().reverse() : p; // cara vista hacia el hueco
    xoc(q.map(([a, h, z]) => [a - dir * 0.5, h - 0.2, z]), 1.0, 9.4, 0.2); cinta(M, q, (i) => [[-0.30, 0.02], [0.10, 0.02], [0.10, -0.2], [0, -0.26], [0, yE(q[i][2]) - P.y - 0.6]], [CLARA, CLARA, CLARA, pedra]); balustrada(M, q, { pilar: 4 }); xoc(q.map(([a, h, z]) => [a - dir * 0.2, h, z]), 0.5, 0.4, 1.15);
    { const g = 118.8, A = V(x, g, P.z1 + 0.03 * (P.y - g) + 0.03), B = V(x, g, P.z1), t = V(x, P.y - 0.3, P.z1), d = V(x, P.y - 0.3, P.z1 + 0.03); dir > 0 ? M.quad(s, A, B, t, d, PEDRA) : M.quad(s, B, A, d, t, PEDRA); } // esquina: el muro de delante tiene talud y este no
    const c = [], xa = x - dir * 0.02, xb = x + dir * 0.5, z0 = P.z1, z1 = E.z1 - 0.2; for (const [f, up] of [[0, 0], [1, 1]]) for (const [xx, zz] of [[xa, z0], [xb, z0], [xb, z1], [xa, z1]]) c.push(V(xx, up ? yE(zz) + 0.62 : 118.8, zz)); M.hexa(s, c, PEDRA); const t = c.slice(4).map((v) => v.clone()), t2 = t.map((v) => v.clone().setY(v.y + 0.13)); for (const g of [t, t2]) for (let i = 0; i < 4; i++) { g[i].x += (i === 0 || i === 3 ? -dir : dir) * 0.05; } M.hexa(s, [...t, ...t2], CLARA);
    MURS.push([x + dir * 0.24, yE(z0), z0, x + dir * 0.24, yE(z1), z1, 0.5, 0.6, 0.72, 'wall']);
  }; alt(E.x0, 1); alt(E.x1, -1);
}
const OMBRA2 = { layer: L.concrete, tint: [0.98, 0.88, 0.77] }, CLARA2 = { layer: L.concrete, tint: [1.45, 1.32, 1.16] };
/** Rampa de coches a la placa: calzada empedrada, muro y pretil hacia la calle y bordillo contra la ladera. */
function pujada(M) {
  const { a, b, c, half: H } = O.PUJADA, pl = [...linia(a, b, 0, 4), ...linia(b, c, 0, 4).slice(1)].map(([x, , z]) => [x, O.pujada(x, z).y + 0.02, z]); pl[0][1] = Math.min(pl[0][1], ground(a[0], a[1]) + 0.1);
  // por el sur no pisa la acera: el ancho se recorta contra ella
  const amp = pl.map(([x, , z]) => { let o = H; while (o > 0.5) { const p = T.project(x, z + o, _p); if (p.lat < -(p.hw + 4.9) || x < -292) break; o -= 0.25; } return o; });
  const g = { layer: L.cobble, tint: [1.25, 1.12, 1.0] }; cinta(M, pl, (i) => [[-H, 0], [amp[i], 0]], [g], { solid: true }); for (let i = 0; i < pl.length - 1; i++) { const [p, q] = [pl[i], pl[i + 1]]; solera(V(p[0], p[1], p[2] - H), V(p[0], p[1], p[2] + amp[i]), V(q[0], q[1], q[2] - H), V(q[0], q[1], q[2] + amp[i + 1])); }
  { const y = pl[0][1] - 0.05, c = []; for (const Y of [y - 0.5, y]) for (const [u, v] of [[-306, -63], [-289.5, -63], [-289.5, -56.2], [-306, -56.2]]) c.push(V(u, Y, v)); M.hexa(0, c, { layer: L.dirt, tint: [0.48, 0.51, 0.48] }); solera(c[4], c[7], c[5], c[6]); } // al pie, el terreno esta recortado: tierra a ras por los dos lados
  const sud = pl.map(([x, y, z], i) => [x, y, z + amp[i]]), k = sud.findIndex(([x, y, z]) => y - ground(x, z + 1.2) > 0.55), m = sud.slice(Math.max(0, k)); m.at(-1)[0] = O.PLAZA.x0; murAlt(M, m); ampit(M, m, 0.85, 0.4); xoc(m.map(([x, y, z]) => [x, y, z - 0.2]), 0.42, 0.6, 0.9);
  const nord = pl.slice(2).map(([x, y, z]) => [x, y, z - H]); cinta(M, nord, [[-0.35, -0.6], [-0.35, 0.16], [0.05, 0.16], [0.05, -0.1]], [PEDRA, CLARA, PEDRA], { caps: PEDRA }); xoc(nord.map(([x, y, z]) => [x, y, z - 0.15]), 0.4, 0.5, 0.18); // bajo: con 0,45 el coche quedaba colgado de la panza
}

// ---------------------------------------------------------------- calle del recinto, lado del valle
export function buildCarrer(M) {
  const C = O.CAVALLET, s0 = sAt(C.m0, -46), s1 = sAt(C.x0, -44), s2 = sAt(C.x1, -48) + 0.2, e = (s) => hwAt(s) + 5, y0 = (s) => T.sample(s, 0, {}).y;
  // muro de piedra con pretil, de la rampa a la torre
  const peu = (s) => { const w = e(s), y = y0(s); return Math.min(-0.9, Math.min(groundY(s, w + 0.4), groundY(s, w + 1.2), groundY(s, w + 2)) - y - 0.8); };
  const ns = Math.round((s1 - s0) / 4), S0 = Array.from({ length: ns + 1 }, (_, i) => lerp(s0, s1, i / ns)), Pm = S0.map((s) => { const p = T.sample(s, e(s), {}); return [p.x, p.y, p.z]; }), G0 = S0.map(peu), K = cortes(Math.max(...Pm.map((p) => p[1])), Math.min(...Pm.map((p, i) => p[1] + G0[i])));
  cinta(M, Pm, (i) => { const g = G0[i], h = 1.02 * smoothstep(-0.2, 3, S0[i] - s0) + 0.05; return [[-0.42, 0.05], [-0.42, h - 0.12], [-0.47, h - 0.12], [-0.47, h], [0.05, h], [0.05, h - 0.12], [0, h - 0.12], [0, -0.02], [0.16, -0.06], [0.16, -0.26], [0.03, -0.38], ...lienzo(0.03, -0.38, g, 0.03, Pm[i][1], K)]; }, [pedra, CLARA, CLARA, CLARA, CLARA, CLARA, pedra, CLARA, CLARA, CLARA, ...Array(K.length + 1).fill(pedra)]);
  CADENES.push([s0 + 0.5, s1, 1, (s) => hwAt(s) + 4.53, -7.5, 1.1, 0.55, 'wall', 4]);
  { const w = e(s1), g = peu(s1 - 1); M.cap(s1, [[2, g], [w + 0.2, g], [w + 0.03, -0.4], [2, -1.1]], PEDRA, 1); } // estribo donde empieza el caballete
  // tablero: imposta de hormigon, viga de borde y panza
  M.ribbon(s1, s2, (s) => { const w = e(s); return [[w - 0.38, 0.05], [w - 0.38, 0.21], [w + 0.12, 0.21], [w + 0.12, -0.66], [w - 0.18, -0.70], [w - 0.18, -1.22], [w - 0.5, -1.22], [w - 0.5, -0.86], [0.2, -0.95]]; }, [CLARA, CLARA, FORMIGO, OMBRA, ACER, ACER2, ACER2, OMBRA], { step: 4 });
  { const w = e(s2); M.cap(s2, [[1, -1.0], [w + 0.12, -0.66], [w + 0.12, -0.05], [1, -0.05]], FORMIGO, 1); M.cap(s2, [[w - 0.38, -0.05], [w + 0.12, -0.05], [w + 0.12, 0.21], [w - 0.38, 0.21]], FORMIGO, 1); }
  const pts = []; for (let s = s1; ; s = Math.min(s2, s + 6)) { const p = T.sample(s, e(s), {}); pts.push([p.x, y0(s) + 0.21, p.z]); if (s >= s2) break; } barana(M, pts, -0.13, 1.0); CADENES.push([s1 - 0.5, s2 + 1, 1, (s) => hwAt(s) + 4.6, -0.3, 1.25, 0.5, 'rail', 4]); LLOSES.push([s1 - 2, s2 + 4, -2, 13]);
  // caballete: tres filas de pilares, riostras a dos o tres alturas y cruces de San Andres
  const n = Math.round((s2 - s1 - 3) / 5.4), fila = (s) => [hwAt(s) + 4.55, hwAt(s) + 0.6, hwAt(s) - 3.4], st = 0.3; let prev = null;
  for (let i = 0; i <= n; i++) {
    const s = lerp(s1 + 2.2, s2 - 1.2, i / n), y = y0(s) - 0.95, f = fila(s).map((l) => ({ l, top: at(s, l, 0).setY(y), g: groundY(s, l) })).filter((q) => y - q.g > 1.1), nv = [], h = y - Math.min(...f.map((q) => q.g)), k = h > 13 ? 3 : h > 6.5 ? 2 : 1; for (let j = 1; j <= k; j++) nv.push(y - 0.35 - ((h - 1.6) * j) / (k + 0.35));
    if (!f.length) { prev = null; continue; }
    for (const q of f) { M.bar(s, V(q.top.x, q.g - 0.4, q.top.z), q.top, st, st, ACER, V(1, 0, 0)); caixa(M, s, V(q.top.x, q.g, q.top.z), 1, 0, 0.8, 0.8, -0.6, 0.28, FORMIGO); }
    M.bar(s, at(s, fila(s)[0] + 0.4, 0).setY(y - 0.2), at(s, 1.4, 0).setY(y - 0.2), 0.26, 0.42, ACER2); // jacena
    for (const v of nv) if (f.length > 1) { const q = f.filter((o) => o.g < v - 0.3); if (q.length > 1) M.bar(s, q[0].top.clone().setY(v), q.at(-1).top.clone().setY(v), 0.16, 0.2, ACER2); }
    if (f.length > 1 && i % 2 === 0) { const [A, B] = f, hi = y - 0.5, lo = Math.max(A.g, B.g) + 0.6; if (hi - lo > 3) M.bar(s, A.top.clone().setY(hi), B.top.clone().setY(lo), 0.1, 0.12, ACER2, V(1, 0, 0)); }
    if (prev) for (let r = 0; r < Math.min(f.length, prev.f.length, 2); r++) {
      const A = prev.f[r], B = f[r]; for (let j = 0; j < Math.min(nv.length, prev.nv.length); j++) if (nv[j] > B.g + 0.3 && prev.nv[j] > A.g + 0.3) M.bar(s, A.top.clone().setY(prev.nv[j]), B.top.clone().setY(nv[j]), 0.14, 0.2, ACER2);
      if (r === 0 && i % 4 === 1) { const c0 = [y - 0.3, ...nv], c1 = [prev.y - 0.3, ...prev.nv]; for (let j = 0; j < Math.min(c0.length, c1.length); j++) { const lo0 = j + 1 < c0.length ? c0[j + 1] : B.g + 0.5, lo1 = j + 1 < c1.length ? c1[j + 1] : A.g + 0.5; if (c0[j] - lo0 < 2) continue; M.bar(s, A.top.clone().setY(c1[j]), B.top.clone().setY(lo0), 0.09, 0.11, ACER2, V(0, 0, 1)); M.bar(s, A.top.clone().setY(lo1), B.top.clone().setY(c0[j]), 0.09, 0.11, ACER2, V(0, 0, 1)); } }
    } prev = { f, nv, y };
  }
  // plataforma del cremallera: losa clara, muro de contencion y albardilla
  const v = []; for (let i = 0; i < O.VIA.length - 1; i++) { const [a, b] = [O.VIA[i], O.VIA[i + 1]], k = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10); for (let j = 0; j < k; j++) v.push([lerp(a[0], b[0], j / k), lerp(a[2], b[2], j / k) + 0.03, lerp(a[1], b[1], j / k)]); } { const q = O.VIA.at(-1); v.push([q[0], q[2] + 0.03, q[1]]); }
  const base = v.map(([x, y, z]) => Math.min(-1.2, Math.min(ground(x, z + 5.2), ground(x, z + 6), ground(x, z + 7)) - y - 0.8));
  cinta(M, v, (i) => [[-4.6, -0.12], [-4.5, 0], [4.18, 0], [4.18, 0.2], [4.62, 0.2], [4.62, -0.08], [4.5, -0.14], [4.5 - 0.03 * base[i], base[i]]], [{ layer: L.concrete, tint: [1.0, 0.95, 0.88] }, { layer: L.concrete, tint: [1.08, 1.02, 0.94] }, CLARA, CLARA, CLARA, OMBRA, PEDRA], { solid: true, segs: [0, 1, 1, 1, 0, 0, 0] });
}

/** Pretil de mamposteria junto a la Santa Cova. */
export function buildPretil(M) {
  const { side, a, b } = PRETIL, c = (s) => side * (hwAt(s) + 1.72), h = (s) => 0.78 * smoothstep(-0.2, 2.2, Math.min(s - a, b - s)) + 0.02, prof = (s) => { const m = c(s), t = 0.24, y = h(s); return [[m - t, -0.5], [m - t, y - 0.1], [m - t - 0.04, y - 0.1], [m - t - 0.04, y], [m + t + 0.04, y], [m + t + 0.04, y - 0.1], [m + t, y - 0.1], [m + t, -0.5]]; };
  M.ribbon(a, b, prof, [RUSTICA, CLARA, CLARA, CLARA, CLARA, CLARA, RUSTICA], { step: 2.5 }); CADENES.push([a + 0.6, b - 0.6, side, (s) => hwAt(s) + 1.46, -0.4, 0.86, 0.5, 'wall', 3]);
}

// ---------------------------------------------------------------- viaducto
export const VIADUCTE = { a: Z.puente?.[0], b: Z.puente?.[1], cara: 1.62, w: 2.12 };
export function buildViaducte(M) {
  const { a, b, w: W } = VIADUCTE, llum = 17.2, pila = 3.2, pas = llum + pila, n = Math.floor((b - a - 12) / pas), s0 = (a + b) / 2 - (n * pas) / 2, r = llum / 2, corona = -1.75, imp = corona - r, w = (s) => hwAt(s) + W, vou = [CLARA, { layer: L.concrete, tint: [1.18, 1.02, 0.88] }];
  const n3 = (s, side) => { const p = T.sample(s, 0, {}); return V(p.rx * side, 0, p.rz * side); }, NA = MOVIL ? 10 : 16, fons = (s, l) => Math.min(groundY(s, l), groundY(s - 1.6, l), groundY(s + 1.6, l)) - T.sample(s).y - 1.2;
  /** Paño vertical en el costado, entre dos s, con cotas sobre la rasante. */
  const pany = (side, sa, sb, la, lb, ta, tb, m, off = 0) => { const B = M.bucket(sa), N = n3((sa + sb) / 2, side), q = [[sa, la], [sb, lb], [sb, tb], [sa, ta]].map(([s, h]) => { const p = at(s, side * (w(s) + off), h); return B.v(p, N, s, p.y, m === PEDRA ? pedra(p, h + 0.4) : m); }); side > 0 ? B.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : B.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); };
  // tablero: canto, imposta y pretiles
  for (const side of [-1, 1]) { const o = side, R = (p) => (o > 0 ? p : p.map(([l, h]) => [-l, h]).reverse()), Rm = (m) => (o > 0 ? m : m.slice().reverse());
    const X = o > 0 ? 18 : 2, obre = (s) => (o > 0 ? 2.5 * smoothstep(0.5, 17, Math.max(a - s, s - b)) : 0); // del lado del monte, el pretil nace abierto dentro del desmonte: nadie se clava en la punta
    M.ribbon(a - X, b + X, (s) => { const f = obre(s), c = hwAt(s) + VIADUCTE.cara + f, e = w(s) + f, k = smoothstep(-X - 0.2, -X + 3.5, Math.min(s - a, b - s)), h = 0.12 + 0.94 * k; return R([[c, 0.02], [c, h - 0.12], [c - 0.05, h - 0.12], [c - 0.05, h], [e + 0.05, h], [e + 0.05, h - 0.12], [e, h - 0.12], [e, 0.02], [e + 0.2, -0.02], [e + 0.2, -0.24], [e + 0.06, -0.36], [e, -0.36]]); }, Rm([PEDRA, CLARA, CLARA, CLARA, CLARA, CLARA, PEDRA, CLARA, CLARA, CLARA, CLARA]), { step: 2.5 });
    CADENES.push([a - X + 1, b + X - 1, side, (s) => hwAt(s) + VIADUCTE.cara - 0.03 + obre(s), -0.3, 1.16, 0.55, 'wall', 4]);
    // timpanos macizos en los arranques
    for (const [u, v] of [[a - 2, s0], [s0 + n * pas, b + 2]]) { const k = Math.max(1, Math.round((v - u) / 3)); for (let i = 0; i < k; i++) { const p = lerp(u, v, i / k), q = lerp(u, v, (i + 1) / k); pany(side, p, q, Math.min(-1, fons(p, side * w(p))), Math.min(-1, fons(q, side * w(q))), -0.34, -0.34, PEDRA); } }
    for (let j = 0; j < n; j++) {
      const c = s0 + (j + 0.5) * pas, e0 = c - r, e1 = c + r, obert = Math.min(groundY(c, side * w(c)), groundY(c, 0)) - T.sample(c).y < -3.6;
      if (!obert) { for (let i = 0; i < 6; i++) { const p = lerp(c - pas / 2, c + pas / 2, i / 6), q = lerp(c - pas / 2, c + pas / 2, (i + 1) / 6); pany(side, p, q, Math.min(-1, fons(p, side * w(p))), Math.min(-1, fons(q, side * w(q))), -0.34, -0.34, PEDRA); } continue; }
      pany(side, c - pas / 2, e0, imp, imp, -0.34, -0.34, PEDRA); pany(side, e1, c + pas / 2, imp, imp, -0.34, -0.34, PEDRA);
      for (let i = 0; i < NA; i++) { const t0 = (Math.PI * i) / NA, t1 = (Math.PI * (i + 1)) / NA, p = [c - r * Math.cos(t0), imp + r * Math.sin(t0)], q = [c - r * Math.cos(t1), imp + r * Math.sin(t1)], R2 = r + 0.78, P = [c - R2 * Math.cos(t0), imp + R2 * Math.sin(t0)], Q = [c - R2 * Math.cos(t1), imp + R2 * Math.sin(t1)];
        pany(side, p[0], q[0], p[1], q[1], -0.34, -0.34, PEDRA);
        { const B = M.bucket(p[0]), N = n3(c, side), m = vou[i & 1], z = [p, q, Q, P].map(([s, h], k) => B.v(at(s, side * (w(s) + 0.07), h), N, s, (k > 1 ? 0.78 : 0) + 0.1, m)); side > 0 ? B.idx.push(z[0], z[1], z[2], z[0], z[2], z[3]) : B.idx.push(z[0], z[2], z[1], z[0], z[3], z[2]); }
        if (side > 0) { const A = at(p[0], -w(p[0]) - 0.07, p[1]), B = at(p[0], w(p[0]) + 0.07, p[1]), C = at(q[0], w(q[0]) + 0.07, q[1]), D = at(q[0], -w(q[0]) - 0.07, q[1]), h = 2 * w(c); M.quad(p[0], D, C, B, A, { ...PEDRA, tint: [0.74, 0.67, 0.61] }, [i + 1, h, i + 1, 0, i, 0, i, h].map((x, k) => (k & 1 ? x : x * ((Math.PI * r) / NA)))); } }
    }
  }
  // pilas con talud, impostas y zocalo
  for (let j = 0; j <= n; j++) {
    const s = s0 + j * pas, c = T.sample(s, 0, {}), ob = [j - 1, j].some((k) => k >= 0 && k < n && Math.min(groundY(s0 + (k + 0.5) * pas, w(s)), groundY(s0 + (k + 0.5) * pas, -w(s)), groundY(s0 + (k + 0.5) * pas, 0)) - T.sample(s0 + (k + 0.5) * pas).y < -3.6); if (!ob) continue;
    const g = Math.min(groundY(s, -w(s)), groundY(s, w(s)), groundY(s, 0), groundY(s - 2, 0), groundY(s + 2, 0)) - c.y - 1.5; if (g > imp - 0.4) { pany(1, s - pila / 2, s + pila / 2, g, g, imp, imp, PEDRA); pany(-1, s - pila / 2, s + pila / 2, g, g, imp, imp, PEDRA); continue; }
    const X = (ds, l, h) => { const p = at(s, l, 0); return V(p.x + c.tx * ds, c.y + h, p.z + c.tz * ds); }, anell = (h, ds, l) => [X(-ds, -l, h), X(ds, -l, h), X(ds, l, h), X(-ds, l, h)], tram = (h0, h1, k0, k1, m) => { const d = pila / 2, A = anell(h0, d + k0, w(s) + k0), B = anell(h1, d + k1, w(s) + k1); for (let i = 0; i < 4; i++) { const q = (i + 1) % 4, u = i & 1 ? 2 * w(s) : pila; M.quad(s, A[q], A[i], B[i], B[q], m, [u, A[q].y, 0, A[i].y, 0, B[i].y, u, B[q].y]); } };
    const T0 = 0.032, k = (h) => T0 * (imp - h); tram(imp - 0.45, imp + 0.05, 0.2, 0.2, CLARA); { const A = anell(imp - 0.45, pila / 2 + 0.2, w(s) + 0.2), B = anell(imp + 0.05, pila / 2 + 0.2, w(s) + 0.2); M.quad(s, A[0], A[1], A[2], A[3], OMBRA); M.quad(s, B[3], B[2], B[1], B[0], CLARA); }
    let h = imp - 0.45; while (h > g) { const q = Math.max(g, h - 11); tram(q, h, k(q), k(h), PEDRA); if (q > g + 3) tram(q, q + 0.35, k(q) + 0.12, k(q) + 0.10, CLARA); h = q; }
  }
  LLOSES.push([a - 1, b + 1, -9, 9]);
}

// ---------------------------------------------------------------- tunel
/** Muros guia de las bocas: { d: -1 entrada | +1 salida, side }. Bajan y se abren hacia fuera, y su cara es la del choque. */
const guia = (s) => { const o = Math.max(0, -tunnelDepth(s)); return { l: hwAt(s) + lerp(VAULT.half, 3.5, smoothstep(0.5, 18, o)), h: lerp(1.5, 0.55, smoothstep(2, 19, o)) }; };
export function buildTunelRoca(M) {
  const metall = { layer: L.galva, tint: [0.6, 0.58, 0.55] };
  for (const side of [-1, 1]) M.ribbon(PORTAL_A + 1, PORTAL_B - 1, (s) => { const w = side * (hwAt(s) + VAULT.half - 0.12), q = [[w - 0.2, 4.15], [w + 0.2, 4.15], [w + 0.2, 4.25], [w - 0.2, 4.25], [w - 0.2, 4.15]]; return q.reverse(); }, [metall, metall, metall, metall], { step: 4 });
  for (let i = 0; i < tunnelLamps.length; i++) { const s = PORTAL_A + 4 + i * 11.2; M.box(s, 0, 6.72, [1.9, 0.46, 0.2], metall); M.box(s, 0, 6.60, [1.7, 0.34, 0.07], { layer: L.concrete, fx: 4, tint: [1.0, 0.52, 0.18], glow: 26 }); M.box(s, 0, 7.2, [0.08, 0.08, 1.0], metall); }
  for (const [s0, s1] of [[PORTAL_A - 19, PORTAL_A + 0.6], [PORTAL_B - 0.6, PORTAL_B + 19]]) for (const side of [-1, 1]) {
    M.ribbon(s0, s1, (s) => { const { l, h } = guia(s), p = [[l, -0.4], [l, h - 0.1], [l - 0.04, h - 0.1], [l - 0.04, h], [l + 0.62, h], [l + 0.62, -0.4]]; return side > 0 ? p : p.map(([x, y]) => [-x, y]).reverse(); }, side > 0 ? [RUSTICA, CLARA, CLARA, CLARA, RUSTICA] : [RUSTICA, CLARA, CLARA, CLARA, RUSTICA], { step: 1.6 });
    const f = s0 < PORTAL_A ? s0 : s1, { l, h } = guia(f); M.cap(f, side > 0 ? [[l, -0.4], [l + 0.62, -0.4], [l + 0.62, h], [l, h]] : [[-l - 0.62, -0.4], [-l, -0.4], [-l, h], [-l - 0.62, h]], RUSTICA, f === s0 ? -1 : 1);
    CADENES.push([s0 + 0.3, s1, side, (s) => guia(s).l, -0.4, 1.9, 0.62, 'wall', 2.5]);
  }
  for (const side of [-1, 1]) CADENES.push([PORTAL_A - 0.5, PORTAL_B + 0.5, side, (s) => hwAt(s) + VAULT.half, -0.2, 3.4, 1.4, 'wall', 5]);
}
/** Boveda y bocas sin revestir: geometria para el material de roca (posicion, normal e indice). */
export function geometriaCova() {
  const out = [], K = MOVIL ? 13 : 21, perfil = (hw, k) => { // k = 0..1 de derecha a izquierda por arriba
    const w = hw + VAULT.half, y1 = 2.6, L1 = y1 + 0.5, A = Math.PI * 0.5 * (w + VAULT.top - y1) * 0.98, tot = 2 * L1 + A; let d = k * tot; if (d < L1) return [w, -0.5 + d, 0, 1]; d -= L1; if (d < A) { const a = (d / A) * Math.PI; return [w * Math.cos(a), y1 + (VAULT.top - y1) * Math.sin(a) ** 0.86, Math.sin(a), Math.cos(a)]; } return [-w, y1 - (d - A), 0, -1];
  };
  /** Bulto hacia dentro de la roca (nunca hacia la calzada): lascas grandes y grano. */
  const pic = (s, x, y) => 0.10 + 0.85 * Math.max(0, fbm(s / 5.5, y / 3.2 + x / 6, 3, 141) + 0.22) + 0.28 * Math.abs(fbm(s / 1.9, y / 1.6 + x / 2, 2, 142));
  /** Al pie, la pared nace metida bajo la acera: si no, por la junta se veia el cielo. */
  const surt = (s, l, h) => (h < 0 ? -0.12 : h < 1.5 ? Math.min(0.12, 0.35 * pic(s, l, h)) : pic(s, l, h));
  const malla = (R, C, f, gira, tall = -1) => { /* tall: fila que no se cose con la siguiente */ const g = new THREE.BufferGeometry(), pos = new Float32Array(R * C * 3), idx = []; for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const p = f(i, j); pos.set([p.x, p.y, p.z], (i * C + j) * 3); } for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1 && i !== tall; j++) { const a = i * C + j, b = a + 1, c = a + C, d = c + 1; gira ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aHueco', new THREE.BufferAttribute(new Float32Array(R * C), 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  const st = MOVIL ? 3.2 : 1.7, R = Math.round((PORTAL_B - PORTAL_A) / st) + 1;
  // segunda piel metro y medio por detras, en la misma malla: solo da sombra. Sin ella el sesgo de la sombra dejaba pasar el sol por el pie de la pared
  const F = MOVIL ? 14 : 26;
  out.push(malla(R + F, K, (i, j) => {
    if (i >= R) { const s = lerp(PORTAL_A + 0.3, PORTAL_B - 0.3, (i - R) / (F - 1)), [l, h, up, lado] = perfil(hwAt(s), j / (K - 1)); return at(s, l + lado * 1.5, h + up * 1.3 - (h < 0 ? 1 : 0)); }
    const s = lerp(PORTAL_A - 0.4, PORTAL_B + 0.4, i / (R - 1)), hw = hwAt(s), [l, h, up, lado] = perfil(hw, j / (K - 1)), b = surt(s, l, h); return at(s, l + lado * b, h + up * b * 0.8); }, false, R - 1));
  // boca: anillo de roca que sale recto de la boveda, abomba y vuelve a entrar en el monte (si se abriera de golpe, desde dentro se veria por detras)
  const N = MOVIL ? 7 : 12;
  for (const [s, d] of [[PORTAL_A, -1], [PORTAL_B, 1]]) { const hw = hwAt(s), c = T.sample(s, 0, {});
    out.push(malla(N, K, (i, j) => { if (!i) { const e = s + d * 0.4, [l, h, up, lado] = perfil(hwAt(e), j / (K - 1)), b = surt(e, l, h); return at(e, l + lado * b, h + up * b * 0.8); } /* la misma fila en que acaba la boveda */ const t = i / (N - 1), [l, h, up, lado] = perfil(hw, j / (K - 1)), k = j / (K - 1), alt = Math.sin(Math.PI * k), b0 = surt(s + d * 0.4, l, h), rad = b0 + 13.5 * t ** 1.15 * (0.62 + 0.55 * alt) * smoothstep(-0.06, 0.30, t), sal = d * (0.4 + 2.4 * smoothstep(0, 0.2, t) - 0.5 * t - 9.5 * smoothstep(0.58, 1, t) - 1.8 * alt * t), n = t > 0 ? fbm(k * 9 + s, t * 4.2, 3, 145) : 0, x = l + lado * rad * (1 + 0.16 * n), y = h + up * (rad * 0.9 * (1 + 0.2 * n) - b0 * 0.1) , o = sal + d * 1.5 * n * smoothstep(0, 0.25, t); const p = T.sample(s, x, {}); return V(p.x + c.tx * o, p.y + y, p.z + c.tz * o); }, d < 0)); }
  return out;
}
/** Pie liso a lo largo de los desmontes: la roca es una malla y rascarla a fondo volcaba el coche. La cara va donde la roca empieza a subir (LL):
 *  si las ruedas de fuera llegan a pisarla, el coche se pone de lado. */
function desmunts(phys) {
  const P = 5, LL = 0.3, q = {}, salta = (s, side) => s < Z.plaza[1] + 4 || s > T.LENGTH - 7 || (s > PORTAL_A - 17 && s < PORTAL_B + 17) || (s > VIADUCTE.a - 10 && s < VIADUCTE.b + 10) || (side > 0 && s > 1888 && s < 1936); // en 1912, la rampa de fango
  for (const side of [-1, 1]) {
    const cara = []; for (let s = 0; s < T.LENGTH; s += P) { const p = T.sample(s, 0, {}); let f = 0, y0 = 0; if (!salta(s, side)) for (let l = 3.1; l < 5.6; l += 0.4) { T.sample(s, side * (p.hw + l), q); const y = T.heightAt(q.x, q.z) - p.y; if (y > LL) { f = l > 3.1 ? l - 0.4 * (y - LL) / (y - y0) : l; break; } y0 = y; } cara.push(f); }
    const n = cara.length, ok = (i) => i >= 0 && i < n && cara[i] > 0, obre = (s) => (bocas.some((b) => b.side === side && Math.abs(s - b.s) < b.w / 2) ? 3.2 : 1.6), m = cara.map((v, i) => (v ? (v * 2 + (ok(i - 1) ? cara[i - 1] : v) + (ok(i + 1) ? cara[i + 1] : v)) / 4 : 0));
    const tram = (a, f0, f1) => phys.chain(a, a + P, side, (s) => hwAt(s) + lerp(f0, f1, (s - a) / P), -0.2, 2.1, 0.9, 'wall', P);
    for (let i = 0; i < n - 1; i++) {
      if (!ok(i) || !ok(i + 1)) continue; const a = i * P, punta = (j, s) => !ok(j) && !salta(s, side), p0 = punta(i - 1, a - P), p1 = punta(i + 2, a + 2 * P);
      tram(a, m[i], m[i + 1]); // las puntas se abren antes de la roca, para no dejar canto; en la boca de un atajo, mas: alli se llega de fuera
      if (p0) tram(a - P, m[i] + obre(a - P), m[i]); if (p1) tram(a + P, m[i + 1], m[i + 1] + obre(a + 2 * P));
    }
  }
}
/** Choques de todo lo anterior. phys: { add, chain }. */
export function fisica(phys, R, G) {
  desmunts(phys); for (const [a, b, side, f, y0, y1, g, k, st] of CADENES) phys.chain(a, b, side, f, y0, y1, g, k, st);
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), X = V(), Y = V(), D = V();
  for (const [ax, ay, az, bx, by, bz, g, lo, hi, kind] of MURS) {
    D.set(bx - ax, by - ay, bz - az); const l = D.length(); if (l < 0.05) continue; D.divideScalar(l); X.crossVectors(UP, D).normalize(); Y.crossVectors(D, X); q.setFromRotationMatrix(m.makeBasis(X, Y, D)); const c = (hi - lo) / 2, r = 0.06;
    phys.add(R.ColliderDesc.roundCuboid(g / 2 - r, (hi + lo) / 2 - r, l / 2 + 0.04, r).setTranslation((ax + bx) / 2 + Y.x * c, (ay + by) / 2 + Y.y * c, (az + bz) / 2 + Y.z * c).setRotation(q), G.rail, { kind }, 0.12, 0.05);
  }
  for (const q of SOLERES) phys.add(R.ColliderDesc.convexHull(new Float32Array(q)), G.world, { kind: 'road' }, 0.8, 0);
  for (const [s0, s1, l0, l1] of LLOSES) { const n = Math.ceil((s1 - s0) / 8); for (let i = 0; i < n; i++) { const a = T.sample(lerp(s0, s1, i / n), (l0 + l1) / 2, {}), b = T.sample(lerp(s0, s1, (i + 1) / n), (l0 + l1) / 2, {}); D.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = D.length(); D.divideScalar(l); X.crossVectors(UP, D).normalize(); Y.crossVectors(D, X); q.setFromRotationMatrix(m.makeBasis(X, Y, D)); phys.add(R.ColliderDesc.cuboid((l1 - l0) / 2, 0.3, l / 2).setTranslation((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.62, (a.z + b.z) / 2).setRotation(q), G.world, { kind: 'road' }, 0.8, 0); } }
  for (const [s, d] of [[PORTAL_A, -1], [PORTAL_B, 1]]) for (const side of [-1, 1]) { const p = T.sample(s + d * 0.8, side * (hwAt(s) + VAULT.half + 3.1), {}); q.setFromAxisAngle(UP, p.heading); phys.add(R.ColliderDesc.roundCuboid(2.95, 4.9, 1.15, 0.12).setTranslation(p.x, p.y + 4.4, p.z).setRotation(q), G.rail, { kind: 'wall' }, 0.2, 0.05); }
}
