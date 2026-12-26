// Agujas de Montserrat: haces de dedos redondeados de conglomerado, generados al cargar (ni un fichero). Cada forma es la
// union de varios dedos verticales: en cada cota y rumbo manda el que mas sobresale, y donde se juntan queda el surco.
// Las de la muralla se reparten en serrats (grupos en peine) separados por canales; las que tienen nombre van a mano.
import * as THREE from 'three';
import * as T from '../../core/track.js';
import { MOVIL } from '../../core/device.js';
import { GROUPS } from '../../core/groups.js';
import { clamp, fbm, lerp, rng, smoothstep } from '../../core/noise.js';
import { groundAt } from './layout.js';
import { CellField } from './cells.js';

/**
 * Formas en unidades de su altura. n dedos al azar (o `dits` a mano: x, z, r, h, p), R radio del haz, spread separacion,
 * p punta (alta = cupula roma), bed grosor de los bancos, wide y flat anchura en x y z, neck cota de la cabeza,
 * lean inclinacion hacia +x, slab falda larga hacia -x (una cara vertical y otra tendida: el diente de sierra).
 */
export const FORMES = [
  { seed: 1, n: 6, R: 0.30, spread: 0.62, p: 5, bed: 0.10, wide: 1.5, slab: 0.5 },     // 0-2 muralla
  { seed: 2, n: 7, R: 0.27, spread: 0.70, p: 4.5, bed: 0.13, wide: 1.7, slab: 0.35, lean: 0.05 },
  { seed: 3, n: 5, R: 0.33, spread: 0.55, p: 6, bed: 0.09, wide: 1.3, slab: 0.8, lean: 0.07 },
  { seed: 4, n: 2, R: 0.17, spread: 0.45, p: 6, bed: 0.12, slab: 0.7, lean: 0.06 },    // 3-5 agujas sueltas
  { seed: 5, n: 3, R: 0.19, spread: 0.60, p: 5, bed: 0.10, slab: 1.0, lean: 0.10 },
  { seed: 6, n: 1, R: 0.18, spread: 0, p: 3.4, bed: 0.14, neck: 0.80, nk: 0.5, slab: 0.7 },     // con cabeza
  { seed: 7, n: 4, R: 0.62, spread: 0.60, p: 2.6, bed: 0.22, wide: 1.2 },              // 6 panza baja
  // --- con nombre
  { seed: 8, R: 0.20, bed: 0.13, flat: 1.7, slab: 1.5, dits: [[0, 0, 0.095, 1, 9], [0.045, 0.035, 0.075, 0.69, 6], [-0.05, 0, 0.12, 0.33, 2.4], [0.03, -0.05, 0.13, 0.26, 2.2]] }, // 7 Cavall Bernat: hoja con hombro sobre pedestal
  { seed: 9, R: 0.27, bed: 0.12, dits: [[0, 0, 0.22, 1, 7], [0.17, 0.05, 0.11, 0.80, 5], [0.24, -0.02, 0.09, 0.66, 5], [-0.12, -0.05, 0.15, 0.60, 4]] }, // 8 Momia
  { seed: 10, R: 0.42, bed: 0.12, slab: 0.9, dits: [[0, 0, 0.26, 1, 3], [-0.20, 0.10, 0.15, 0.66, 3.2], [-0.34, 0.14, 0.12, 0.40, 3], [0.16, -0.10, 0.22, 0.74, 3.5]] }, // 9 Elefant: la trompa cae por delante
  { seed: 11, R: 0.40, bed: 0.16, neck: 0.82, slab: 0.4, dits: [[0, 0, 0.105, 1, 4], [-0.04, 0.12, 0.27, 0.68, 2.6], [0.10, -0.06, 0.22, 0.60, 3], [-0.10, 0.02, 0.30, 0.34, 2.4]] }, // 10 Prenyada
  { seed: 12, R: 0.52, bed: 0.15, flat: 0.62, dits: [-3, -2, -1, 0, 1, 2, 3].map((i) => [i * 0.125, 0.02 * (i & 1), 0.10, 0.88 + 0.12 * Math.cos(i * 1.9 + 0.3) - 0.02 * Math.abs(i), 6]) }, // 11 Flautats: tubos de organo
  { seed: 13, R: 0.36, bed: 0.13, slab: 1.6, lean: 0.16, dits: [[0, 0, 0.21, 1, 3.6], [-0.12, 0.04, 0.20, 0.72, 3], [0.05, -0.08, 0.20, 0.80, 4]] }, // 12 Gorra Frigia
  { seed: 14, R: 0.30, bed: 0.18, dits: [[0, 0, 0.29, 1, 2.7], [0.02, 0.05, 0.31, 0.62, 3.2]] }, // 13 Bisbe: huevo liso
];
export const PARET = [0, 1, 2], AGULLA = [3, 4, 5], PANXA = [6];
/** Rocas con nombre: forma, x, z, cota de la cumbre, giro, ancho. */
const NOMS = [
  [7, 532, -152, 250, 1.75, 1.2],                                   // Cavall Bernat, solo en medio de la gran curva: se ve de frente en toda la recta
  [8, -168, -312, 306, 0.2, 1], [9, -236, -338, 320, 0.3, 1], [11, -40, -352, 318, 0.1, 0.9], [10, -300, -372, 312, 0.4, 0.9], // Momia, Elefant, Flautats y Prenyada, detras del monasterio
  [13, -452, -318, 282, 0, 1], [12, -526, -190, 292, 0.5, 0.85], [4, -590, -176, 270, 0.4, 0.8], [3, -628, -190, 262, 0.9, 0.8], // Bisbe, Gorra Frigia y Magdalenes
  [9, 640, -500, 356, 2.2, 1.5], [1, 760, -470, 318, 0.3, 1.3],     // Sant Jeroni
];
/** Canal del funicular de Sant Joan: recta libre de roca. */
const FUNI = { a: [-285, -140], b: [-404, -296], half: 9 };

/** falda: alturas que el pie baja a plomo. En la ladera medio pie queda al aire (hasta 1,5 alturas) y, visto desde abajo, por ahi se veia el cielo. */
export function formGeometry(f, seg, rows, falda = 0) {
  const r = rng(900 + f.seed * 31), wide = f.wide ?? 1, dits = [];
  if (f.dits) for (const [x, z, R, h, p] of f.dits) dits.push({ x, z, r: R, h, p, ph: r() * 9 });
  else for (let i = 0; i < f.n; i++) {
    const a = (i / Math.max(1, f.n - 1)) * 6.283 + r() * 0.9, d = i ? f.R * f.spread * (0.75 + 0.6 * r()) : 0; // el mas alto va en el eje: la forma se describe por radios desde el
    dits.push({ x: Math.cos(a) * d * wide, z: Math.sin(a) * d, r: f.R * (f.n === 1 ? 1 : i ? 0.46 + 0.28 * r() : 0.62), h: i ? 0.50 + 0.45 * r() : 1, p: f.p * (0.8 + 0.5 * r()), ph: r() * 9 });
  }
  let seam = 0;
  const at = (t, a) => { // radio en la cota t (0..1) y rumbo a
    const ca = Math.cos(a), sa = Math.sin(a), back = Math.max(0, -ca) ** 1.4; let best = 0.004, second = 0;
    for (const q of dits) {
      const u = t / q.h; if (u >= 1) continue;
      let R = q.r * Math.pow(1 - Math.pow(u, q.p), 0.46) * (1 + 0.24 * (1 - t) ** 2 + 0.34 * (1 - t) ** 8 + (f.slab ?? 0) * back * (1 - u) ** 1.25);
      if (f.neck) R *= 1 - 0.20 * (f.nk ?? 1) * Math.exp(-(((t - f.neck + 0.07) / 0.045) ** 2)) + 0.10 * (f.nk ?? 1) * Math.exp(-(((t - f.neck - 0.07) / 0.07) ** 2));
      const w = t / f.bed + q.ph + 0.5 * fbm(ca * 1.3 + q.ph, sa * 1.3 + t * 3, 2, f.seed), c = Math.abs(Math.sin(w * 3.1416)), k = 0.35 + 0.65 * smoothstep(-0.25, 0.3, fbm(ca * 1.7 + 7, sa * 1.7 + t * 5, 2, 40 + f.seed));
      R *= 1 - 0.13 * k * Math.exp(-c * 9) + 0.02 * c; // bancos abombados con la grieta hundida
      const b = ca * q.x + sa * q.z, h = b * b - (q.x * q.x + q.z * q.z - R * R); if (h < 0) continue; const e = b + Math.sqrt(h); if (e > best) { second = best; best = e; } else if (e > second) second = e;
    }
    const cx = ca * best, cz = sa * best; seam = 1 - smoothstep(0, 0.16, (best - second) / Math.max(best, 0.02)); best *= 1 + 0.10 * fbm(cx * 9 + f.seed, cz * 9 + t * 5, 3, 60) + 0.035 * fbm(cx * 34 + 3, cz * 34 + t * 26, 2, 61);
    return best;
  };
  const pos = [], idx = [], hueco = [];
  for (let j = 0; j <= rows; j++) { const v = j / rows, t = 1 - (1 - v) ** 1.35; for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.283185, R = j === rows ? 0.002 : at(Math.min(t, 0.999), a); hueco.push(j === rows || dits.length === 1 ? 0 : seam); pos.push(Math.cos(a) * R + (f.lean ?? 0) * t * t, t, Math.sin(a) * R * (f.flat ?? 1)); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  if (falda) { const o = pos.length / 3; for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; pos.push(pos[i * 3], -falda, pos[i * 3 + 2]); hueco.push(hueco[i]); idx.push(o + i, i, o + j, o + j, i, j); } }
  return finish(pos, idx, hueco);
}
function finish(pos, idx, hueco) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aHueco', new THREE.BufferAttribute(new Float32Array(hueco), 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }

/** Arco de roca sobre la carretera (Roca Foradada), en metros: x a lo ancho de la calzada, z a lo largo. Hueco de 20 m por 10. */
const ARC = { w: 19, h: 20.5 };
const arcAxis = (u) => { const a = Math.PI * (1 - u), k = 0.62; return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** k * ARC.w * (1 + 0.10 * (1 - Math.sin(a))), Math.sin(a) ** 0.75 * ARC.h - 3]; };
const arcR = (u) => 7.6 + 2.6 * Math.abs(u - 0.5) * 2 + (u > 0.5 ? 1.2 : 0);
export function arcGeometry(seg, rows) {
  const pos = [], idx = [], hueco = [];
  for (let j = 0; j <= rows; j++) {
    const u = 0.0001 + 0.9998 * (j / rows), [x, y] = arcAxis(u), [x1, y1] = arcAxis(Math.min(1, u + 0.004)), [x0, y0] = arcAxis(Math.max(0, u - 0.004)), l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, R = arcR(u);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 6.283185, c = Math.cos(a), s = Math.sin(a), out = c > 0 ? 1.25 + 0.55 * Math.max(0, fbm(x / 9 + 4, s * 2, 2, 81) + 0.2) : 0.80; // por fuera se engorda y hace cabezas; por dentro, hueco limpio
      const px = x + nx * c * R * out, py = y + ny * c * R * out, pz = s * R * 0.92, w = py * 0.16 + 0.4 * fbm(px / 20, pz / 20, 2, 82), g = 1 - 0.10 * Math.exp(-Math.abs(Math.sin(w * 3.1416)) * 9) + 0.12 * fbm(px / 8, py / 8 + pz / 8, 3, 83);
      pos.push(x + (px - x) * g, y + (py - y) * g, pz * g); hueco.push(0.25 * Math.max(0, fbm(px / 6, py / 6 + pz / 5, 2, 84)));
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  return finish(pos, idx, hueco);
}
/** Sitio del arco: { x, y, z, ry } con +X local hacia la derecha de la marcha. */
export function arcAt() { const L = T.LLOC, p = T.project(L.ARC[0], L.ARC[1], {}), q = T.sample(p.s, 0, {}); return { s: p.s, x: q.x, y: q.y, z: q.z, ry: Math.atan2(-q.rz, q.rx) }; }

let plan = null;
/** Reparto: [forma, x, y (pie), z, giro, alto, ancho, choca]. Determinista: lo usan tambien props y las pruebas. */
export function plantAgulles() {
  if (plan) return plan;
  const L = T.LLOC, r = rng(5151), out = [], g = {}, p = {}, pick = (a) => a[Math.floor(r() * a.length)], arc = arcAt();
  const near = (x, z) => T.project(x, z, p), y0 = (x, z, R) => { let m = 1e9; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) m = Math.min(m, groundAt(x + a * R * 0.7, z + b * R * 0.7, g)); return m; };
  const funi = (x, z) => { const u = FUNI.b[0] - FUNI.a[0], v = FUNI.b[1] - FUNI.a[1], t = clamp(((x - FUNI.a[0]) * u + (z - FUNI.a[1]) * v) / (u * u + v * v), 0, 1); return Math.hypot(x - FUNI.a[0] - u * t, z - FUNI.a[1] - v * t); };
  const radius = (k, H, w) => { const f = FORMES[k]; return H * f.R * w * Math.max(f.wide ?? 1, f.flat ?? 1) * 1.2; };
  /** margin: hueco libre entre la roca y el borde de la calzada. */
  const put = (k, x, z, H, w, rot, margin = 5) => {
    const R = radius(k, H, w), q = near(x, z); if (q.dist < q.hw + margin + R || L.keep(x, z, R) || funi(x, z) < FUNI.half + R * 0.8) return false;
    out.push([k, x, y0(x, z, R) - H * 0.05 - 1, z, rot, H, w, q.dist < q.hw + R + 34 ? 1 : 0]); return true;
  };
  for (const [k, x, z, top, rot, w] of NOMS) { const y = y0(x, z, 40) - 4; out.push([k, x, y, z, rot, top - y, w, 0]); }
  const libre = (x, z, R) => NOMS.every((n) => Math.hypot(n[1] - x, n[2] - z) > R * 0.7 + (n[0] === 7 ? 58 : 34));
  // serrats: cada grupo sube hacia su aguja mayor y baja a los lados; entre grupos, una canal con bosque
  const serrats = []; for (let x = -1560; x < 1700;) { const w = 120 + 110 * r(); serrats.push({ x0: x, x1: x + w, top: 0.35 + 0.3 * r(), lean: (r() - 0.35) * 0.9, big: 0.8 + 0.45 * r() }); x += w + 26 + 22 * r(); }
  for (const [fila, back, step, h0, h1] of [[0, 12, 27, 56, 88], [1, 62, 34, 78, 118], [2, 128, 42, 88, 150], [3, 205, 56, 90, 150]]) for (const q of serrats) for (let x = q.x0 + step * 0.4 * r(); x < q.x1; x += step * (0.72 + 0.5 * r())) {
    const u = (x - q.x0) / (q.x1 - q.x0), comb = 0.50 + 0.62 * Math.exp(-(((u - q.top) / 0.34) ** 2)), m = 0.55 + 0.45 * L.mass(x), H = lerp(h0, h1, r()) * comb * q.big * m, z = L.footZ(x) - back + (r() - 0.5) * 18, k = pick(fila && r() < 0.42 ? AGULLA : PARET), w = 0.85 + 0.35 * r();
    if (!libre(x, z, radius(k, H, w))) continue; put(k, x, z, H, w * (k > 2 ? 1.25 : 1), q.lean + (r() - 0.5) * 0.5 + (r() < 0.12 ? 3.1 : 0), 7);
  }
  // agujas y panzas al borde de la subida, por los dos lados, y flanqueando el arco
  { const c = Math.cos(arc.ry), s = Math.sin(arc.ry); for (const [a, b, H, w, k, rot] of [[40, 1, 40, 1.1, 0, 0.3], [-46, -2, 52, 1.1, 1, 2.8], [57, -13, 34, 1, 2, 1], [-66, 10, 38, 1, 2, 0.4], [35, -21, 24, 1, 4, 2], [-37, 20, 27, 1, 3, 0.7]]) { const x = arc.x + a * c + b * s, z = arc.z - a * s + b * c; out.push([k, x, y0(x, z, 10) - 3, z, rot - arc.ry, H, w, 1]); } }
  const [a0, a1] = T.ZONES.agujas; for (let i = 0; i < 64; i++) { const s = a0 + 30 + r() * (a1 - a0 - 50), side = r() < 0.55 ? -1 : 1, hw = T.sample(s, 0, {}).hw, H = r() < 0.5 ? lerp(16, 34, r()) : lerp(34, 58, r()), k = r() < 0.75 ? pick(AGULLA) : 6, w = r() < 0.3 ? 1.5 : 1.1, R = radius(k, k === 6 ? H * 0.45 : H, w), q = T.sample(s, side * (hw + 6 + R + r() ** 1.6 * 46), {}); if (Math.abs(s - arc.s) < 34 || out.some((o) => Math.hypot(o[1] - q.x, o[3] - q.z) < R + 7)) continue; put(k, q.x, q.z, k === 6 ? H * 0.45 : H, w, r() * 6.28, 5); }
  // panzas sueltas en las laderas de abajo, todas mirando al valle
  for (let i = 0; i < 130; i++) { const x = lerp(-820, 860, r()), z = lerp(-20, L.edgeZ(x) + 70, r()), H = lerp(6, 20, r() ** 2), R = radius(6, H, 1); if (fbm(x / 70, z / 70, 2, 91) < 0.02 || out.some((o) => Math.hypot(o[1] - x, o[3] - z) < R + 6)) continue; put(6, x, z, H, 1, (r() - 0.5) * 0.8, 5); }
  return (plan = out);
}

export function createAgulles(ctx, root, material, phys) {
  const lods = MOVIL ? [[26, 20], [14, 10], [9, 6]] : [[64, 54], [30, 24], [14, 10]], geos = FORMES.map((f) => lods.map(([a, b]) => formGeometry(f, a, b, 1.6)));
  const kinds = geos.map((l) => ({ lods: l, far: 5000 })); kinds.push({ lods: MOVIL ? [arcGeometry(20, 36)] : [arcGeometry(48, 90), arcGeometry(20, 36)], far: 5000 });
  const field = new CellField(root, 'agulles', material, kinds, { size: 90, lod: MOVIL ? [60, 220] : [150, 520], shadow: MOVIL ? 60 : 260 }); field.sun.copy(ctx.sunDir);
  const list = plantAgulles(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), R = ctx.RAPIER;
  const hull = (pts, x, y, z) => { const d = R.ColliderDesc.convexHull(new Float32Array(pts)); if (d) phys.add(d.setTranslation(x, y, z).setRotation(q), GROUPS.world, { kind: 'wall' }, 0.4, 0.05); };
  for (const [k, x, y, z, rot, H, w, hit] of list) {
    q.setFromAxisAngle(up, rot); field.add(k, M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(H * w, H, H * w)), H * 0.75);
    if (hit) { const a = geos[k][lods.length - 1].attributes.position, pts = []; for (let i = 0; i < a.count; i++) if (a.getY(i) < 0.6) pts.push(a.getX(i) * H * w, a.getY(i) * H, a.getZ(i) * H * w); hull(pts, x, y, z); }
  }
  const A = arcAt(); q.setFromAxisAngle(up, A.ry); field.add(FORMES.length, M.compose(new THREE.Vector3(A.x, A.y, A.z), q, new THREE.Vector3(1, 1, 1)), 34);
  { const g = kinds.at(-1).lods.at(-1).attributes.position, seg = 20, rows = 36; for (let j = 0; j < rows; j += 3) { const pts = []; for (let i = j * seg; i < (j + 4) * seg; i++) pts.push(g.getX(i), g.getY(i), g.getZ(i)); hull(pts, A.x, A.y, A.z); } } // por dovelas: el hueco queda libre
  field.build(); return { count: list.length, field, lateUpdate() { field.update(ctx.camera); } };
}
