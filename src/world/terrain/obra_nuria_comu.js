// Lo que comparten las obras de Nuria (hielo, presa, via, puente, tunel y recinto): materiales, listas de choques y carambanos.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { clamp, fbm, lerp, smoothstep } from '../../core/noise.js';
import { L } from './textures.js';
import { groundAt } from './layout.js';
import { UP, V } from './obra_comu.js';

export const O = T.LLOC, Z = T.ZONES;
const _g = {}, _p = {};
export const hwAt = (s) => T.sample(s, 0, {}).hw, ground = (x, z) => groundAt(x, z, _g), groundY = (s, l) => { const p = T.sample(s, l, _p); return ground(p.x, p.z); };
/** Cota del terreno en (s, l) sobre la calzada de ese mismo punto: lo que hay que dar a un perfil para que toque el suelo. */
export const terraH = (s, l) => { const p = T.sample(s, l, _p), y = p.y; return ground(p.x, p.z) - y; };

// ---------------------------------------------------------------- materiales. Las capas de arena llevan la nieve (DEF.capes)
export const NEU = { layer: L.sand, tint: [1, 1, 1] }, NEU_P = { layer: L.beach, tint: [1, 1, 1] };
export const GRANIT = { layer: L.masonry, tint: [0.74, 0.90, 1.32] }, CARREU = { layer: L.concrete, tint: [0.94, 1.00, 1.12] }, FORMIGO = { layer: L.concrete, tint: [0.64, 0.69, 0.77] };
export const OMBRA = { layer: L.concrete, tint: [0.40, 0.41, 0.44] }, NEGRE = { layer: L.concrete, tint: [0.012, 0.013, 0.016] }, FUSTA = { layer: L.concrete, tint: [0.36, 0.225, 0.135] }, FUSTA2 = { layer: L.concrete, tint: [0.27, 0.165, 0.10] };
export const FERRO = { layer: L.galva, tint: [0.42, 0.43, 0.45] }, ROVELL = { layer: L.concrete, tint: [0.42, 0.115, 0.075] }, GOMA = { layer: L.asphalt, tint: [0.55, 0.55, 0.58] };
/** Mamposteria de granito con lienzos mas claros y mas oscuros y chorretones bajo el remate. h: cota bajo el remate. */
export const granit = (p, h = -3) => { const n = fbm((p.x + p.z) / 13, p.y / 7, 3, 151), q = fbm((p.x - p.z) / 31, p.y / 19, 2, 152), k = (1 + 0.36 * n) * (1 - 0.25 * smoothstep(-2.4, -0.5, h)), t = GRANIT.tint; return { layer: L.masonry, tint: [t[0] * k * (1 + 0.07 * q), t[1] * k, t[2] * k * (1 - 0.06 * q)] }; };
/** Lo mismo para las cintas del circuito, que solo saben el s. */
export const granitS = (s) => { const k = 1 + 0.30 * fbm(s / 11, 5, 3, 153), q = 0.06 * fbm(s / 27, 9, 2, 154), t = GRANIT.tint; return { layer: L.masonry, tint: [t[0] * k * (1 + q), t[1] * k, t[2] * k * (1 - q)] }; };

// ---------------------------------------------------------------- choques
/** Barreras rectas: [ax, ay, az, bx, by, bz, grueso, alto bajo la linea, alto sobre ella, tipo]. */
export const MURS = [];
/** Barreras que siguen la calzada: argumentos de phys.chain. */
export const CADENES = [];
/** Macizos convexos bajo lo que es una losa sin grueso: 8 esquinas. */
export const SOLERES = [], solera = (q, g = 1.8) => SOLERES.push(q.flatMap((v) => [v.x, v.y - 0.06, v.z, v.x, v.y - g, v.z]));
/** Barrera por una polilinea [[x, y, z], ...], en piezas de 8 m como mucho. */
export function xoc(pts, gruix, baix, alt, tipus = 'wall') {
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 8)), q = (t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t)); for (let j = 0; j < n; j++) MURS.push([...q(j / n), ...q((j + 1) / n), gruix, baix, alt, tipus]); }
}
export function xocs(phys, R, G) {
  for (const c of CADENES) phys.chain(...c);
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), X = V(), Y = V(), D = V(), r = 0.06;
  for (const [ax, ay, az, bx, by, bz, g, lo, hi, kind] of MURS) {
    D.set(bx - ax, by - ay, bz - az); const l = D.length(); if (l < 0.05) continue; D.divideScalar(l); X.crossVectors(UP, D).normalize(); Y.crossVectors(D, X); q.setFromRotationMatrix(m.makeBasis(X, Y, D)); const c = (hi - lo) / 2;
    phys.add(R.ColliderDesc.roundCuboid(g / 2 - r, (hi + lo) / 2 - r, l / 2 + 0.04, r).setTranslation((ax + bx) / 2 + Y.x * c, (ay + by) / 2 + Y.y * c, (az + bz) / 2 + Y.z * c).setRotation(q), G.rail, { kind }, 0.12, 0.05);
  }
  for (const p of SOLERES) phys.add(R.ColliderDesc.convexHull(new Float32Array(p)), G.world, { kind: 'road' }, 0.8, 0);
}

// ---------------------------------------------------------------- perfiles
/** Perfil espejado para el otro lado de la calzada, con el mismo sentido de caras. */
export const mirall = (side, p) => (side > 0 ? p : p.map(([l, h]) => [-l, h]).reverse());
/** Perfil de un colchon de nieve de ancho a0..a1 sobre la cota y, con h de grueso. */
export const coixi = (a0, a1, y, h) => { const w = a1 - a0; return [[a0 - 0.03, y], [a0 + 0.02, y + h * 0.62], [a0 + w * 0.26, y + h], [a1 - w * 0.26, y + h], [a1 - 0.02, y + h * 0.62], [a1 + 0.03, y]]; };
export const COIXI = Array(5).fill(NEU);
/** Tubo de seccion poligonal entre dos puntos, sin tapas. */
export function tronc(M, s, A, B, r, m, { k = MOVIL ? 5 : 7, r2 = r, tapa = false } = {}) {
  const b = M.bucket(s), d = V().subVectors(B, A), l = d.length(); d.divideScalar(l); const u = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : UP).normalize(), w = V().crossVectors(u, d), id = [];
  for (let i = 0; i <= k; i++) { const a = (i / k) * 2 * Math.PI, n = V().addScaledVector(u, Math.cos(a)).addScaledVector(w, Math.sin(a)); id.push(b.v(A.clone().addScaledVector(n, r), n, 0.11 * i, 0, m), b.v(B.clone().addScaledVector(n, r2), n, 0.11 * i, l, m)); }
  for (let i = 0; i < k; i++) { const q = i * 2; b.idx.push(id[q], id[q + 1], id[q + 2], id[q + 1], id[q + 3], id[q + 2]); }
  if (tapa) for (const [P, n, o, sg] of [[A, d.clone().negate(), 0, 1], [B, d, 1, -1]]) { const c = b.v(P, n, 0, 0, m), e = []; for (let i = 0; i <= k; i++) { const a = (i / k) * 2 * Math.PI; e.push(b.v(P.clone().addScaledVector(u, Math.cos(a) * (o ? r2 : r)).addScaledVector(w, Math.sin(a) * (o ? r2 : r)), n, 0.1, 0.1 * i, m)); } for (let i = 0; i < k; i++) sg > 0 ? b.idx.push(c, e[i], e[i + 1]) : b.idx.push(c, e[i + 1], e[i]); }
}

// ---------------------------------------------------------------- hielo: carambanos y cascadas, en mallas propias (brilla, y la obra no)
const BLAU = [0.42, 0.62, 0.72], BLANC = [0.86, 0.93, 0.97];
export class Glac {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  v(p, n, c) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c[0], c[1], c[2]); return this.pos.length / 3 - 1; }
  /** Carambano que cuelga de p: largo l, radio r. */
  caramell(p, l, r, rnd) {
    const k = MOVIL ? 3 : 5, a0 = rnd * 6.28, bx = (rnd - 0.5) * 0.12 * l, bz = (((rnd * 7.3) % 1) - 0.5) * 0.12 * l, F = MOVIL ? [[0, 1], [1, 0.04]] : [[0, 1], [0.45, 0.55], [1, 0.03]], id = [];
    for (const [t, w] of F) for (let i = 0; i <= k; i++) { const a = a0 + (i / k) * 6.283, c = Math.cos(a), z = Math.sin(a), n = V(c, -0.12, z).normalize(), q = 0.25 + 0.75 * t; id.push(this.v(V(p.x + c * r * w + bx * t * t, p.y - l * t, p.z + z * r * w + bz * t * t), n, [0, 1, 2].map((j) => lerp(BLANC[j], BLAU[j], q)))); }
    for (let f = 0; f < F.length - 1; f++) for (let i = 0; i < k; i++) { const q = f * (k + 1) + i; this.idx.push(id[q], id[q + 1], id[q + k + 1], id[q + 1], id[q + k + 2], id[q + k + 1]); }
  }
  /** Fila de carambanos entre A y B: dens por metro, largo hasta l. */
  serrell(A, B, dens, l, seed = 1) {
    const d = A.distanceTo(B), n = Math.max(1, Math.round(d * dens * (MOVIL ? 0.4 : 1))); for (let i = 0; i < n; i++) { const h = (k) => { const q = Math.sin((i + 1) * 12.9898 * k + seed * 78.233) * 43758.5453; return q - Math.floor(q); }, t = (i + h(1)) / n, p = A.clone().lerp(B, t), g = smoothstep(-0.35, 0.45, fbm(t * d / 1.7, seed, 2, 171)), L_ = l * (0.18 + 0.82 * h(2) ** 1.8) * g; if (L_ > 0.09) this.caramell(p, L_, 0.022 + 0.055 * L_, h(3)); }
  }
  /** Lamina: P(i, j) -> punto; nu x nv celdas; blanc(i, j) 0..1. gira: da la vuelta a la cara. */
  lamina(nu, nv, P, blanc, gira = false) {
    const o = this.pos.length / 3, W = nu + 1, q = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) q.push(P(i, j));
    const e1 = V(), e2 = V(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const g = (a, b) => q[clamp(b, 0, nv) * W + clamp(a, 0, nu)]; e1.subVectors(g(i + 1, j), g(i - 1, j)); e2.subVectors(g(i, j + 1), g(i, j - 1)); const n = V().crossVectors(e1, e2).normalize(); if (gira) n.negate(); const b = clamp(blanc(i, j), 0, 1); this.v(q[j * W + i], n, [0, 1, 2].map((k) => lerp(BLAU[k], BLANC[k], b))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * W + i, b = a + 1, c = a + W, d = c + 1; gira ? this.idx.push(a, c, b, b, c, d) : this.idx.push(a, b, c, b, d, c); }
  }
  geometry() { const g = new THREE.BufferGeometry(), f = (a) => new THREE.BufferAttribute(new Float32Array(a), 3); g.setAttribute('position', f(this.pos)); g.setAttribute('normal', f(this.nor)); g.setAttribute('color', f(this.col)); g.setIndex(this.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
/** Una malla por sitio, para que la camara recorte: glac.presa, glac.pont, glac.tunel... */
export const GLAC = {}, glac = (id) => (GLAC[id] ??= new Glac());
export const materialGlac = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.13, metalness: 0, emissive: new THREE.Color(0.030, 0.052, 0.062) }); m.name = 'terrain.glac'; return m; };
