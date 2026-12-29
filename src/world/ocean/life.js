// Vida en el mar: veleros, carguero, boyas de la zona de bano, barcas, patines a pedales y gaviotas.
// Todo por codigo, con colores por vertice y una malla instanciada por tipo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, smoothstep, clamp } from '../../core/noise.js';
import { MOVIL } from '../../core/device.js';

/** Caras de lo redondo: en el movil, la mitad. */
const q = (n) => (MOVIL ? Math.max(3, Math.round(n / 2)) : n);

const col = new THREE.Color();
/** Deja solo posicion/normal/color y pinta con un color o con fn(x,y,z,out Color). */
function paint(g, c) {
  if (g.index) g = g.toNonIndexed();
  for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, a = new Float32Array(p.count * 3); if (typeof c !== 'function') col.set(c);
  for (let i = 0; i < p.count; i++) { if (typeof c === 'function') c(p.getX(i), p.getY(i), p.getZ(i), col); a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const box = (w, h, d, x, y, z, c, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
/** Cilindro entre dos puntos. */
function rod(a, b, r0, r1, c, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, false).translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z); return paint(g, c);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Casco por secciones a lo largo de Z (proa en +Z). beam(t), sheer(t) (altura de borda), keel(t); t = 0 popa .. 1 proa.
 * Devuelve casco + cubierta hundida `well` metros.
 */
function hull({ L, beam, sheer, keel, bulge = 0.55, well = 0.12, color, deck, rim, nz = 18, ny = 7, th = 0.07 }) {
  nz = q(nz); ny = q(ny);
  const P = [], idx = [], geos = [];
  for (let i = 0; i <= nz; i++) for (let j = -ny; j <= ny; j++) {
    const t = i / nz, u = Math.abs(j) / ny, y = lerp(keel(t), sheer(t), Math.pow(u, 1.5)), x = Math.sign(j) * beam(t) * Math.pow(u, bulge);
    P.push(x, y, (t - 0.5) * L + (t > 0.8 ? (u - 0.5) * 0.10 * L * ((t - 0.8) / 0.2) : 0));
  }
  const W = 2 * ny + 1;
  for (let i = 0; i < nz; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  const side = new THREE.BufferGeometry(); side.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); side.setIndex(idx); side.computeVertexNormals();
  geos.push(paint(side, color));
  const tr = [], ti = []; for (let j = 0; j < W; j++) tr.push(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); tr.push(0, sheer(0), -L / 2); // espejo de popa
  for (let j = 0; j < W - 1; j++) ti.push(j, j + 1, W); const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tr, 3)); tg.setIndex(ti); tg.computeVertexNormals(); geos.push(paint(tg, color));
  // cubierta y regala
  const D = [], di = [], R = [], ri = [];
  for (let i = 0; i <= nz; i++) {
    const t = i / nz, b = beam(t), y = sheer(t), z = (t - 0.5) * L + (t > 0.8 ? 0.05 * L * ((t - 0.8) / 0.2) : 0), bi = Math.max(0, b - th);
    D.push(-bi, y - well, z, bi, y - well, z);
    R.push(-b, y, z, -bi, y + 0.02, z, -bi, y - well, z, b, y, z, bi, y + 0.02, z, bi, y - well, z);
    if (i < nz) { const a = i * 2; di.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); const q = i * 6; for (const k of [0, 1]) ri.push(q + k, q + k + 6, q + k + 1, q + k + 1, q + k + 6, q + k + 7); for (const k of [3, 4]) ri.push(q + k, q + k + 1, q + k + 6, q + k + 1, q + k + 7, q + k + 6); }
  }
  for (const [p, i, c] of [[D, di, deck], [R, ri, rim]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); geos.push(paint(g, c)); }
  return geos;
}
/** Vela triangular con embolsamiento. a = puno de amura, b = puno de escota, c = tope. */
function sail(a, b, c, belly, color, n = 9, stripe) {
  n = q(n);
  const P = [], idx = [], nrm = new THREE.Vector3().crossVectors(V(0, 0, 0).subVectors(b, a), V(0, 0, 0).subVectors(c, a)).normalize(), p = V(0, 0, 0);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const u = j / n, v = i / n, uu = u * (1 - v); p.copy(a).multiplyScalar(1 - v - uu).addScaledVector(b, uu).addScaledVector(c, v);
    const w = Math.sin(Math.PI * Math.pow(u, 0.75)) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.12)) * belly * (1 - v * 0.5); p.addScaledVector(nrm, w); P.push(p.x, p.y, p.z);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = i * (n + 1) + j; idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  return paint(g, (x, y, z, o) => { o.set(color); if (stripe && y > stripe[0] && y < stripe[1]) o.set(stripe[2]); o.multiplyScalar(0.93 + 0.07 * Math.sin(y * 4.2)); });
}

function sailboatGeos() {
  const L = 10.5, wl = (x, y, z, o) => o.set(y < 0.06 ? '#7c1f1c' : y > 0.82 && y < 0.95 ? '#16324f' : '#e9e6dc');
  const g = hull({ L, beam: (t) => 1.62 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.32 + t * 0.70)), 0.8) * (t > 0.98 ? 0.15 : 1), sheer: (t) => 0.98 + 0.34 * t * t, keel: (t) => -0.42 + 0.62 * Math.pow(t, 5) + 0.12 * (1 - t), color: wl, deck: '#9a7448', rim: '#e3dccb', well: 0.05 });
  const cab = new THREE.BoxGeometry(1.7, 0.55, 3.6, 2, 2, 4), q = cab.attributes.position;
  for (let i = 0; i < q.count; i++) if (q.getY(i) > 0.1) { q.setX(i, q.getX(i) * 0.78); q.setZ(i, q.getZ(i) * 0.86 - 0.15); } cab.computeVertexNormals();
  g.push(paint(cab.translate(0, 1.32, 0.7), (x, y, z, o) => o.set('#efece2')));
  g.push(box(1.42, 0.16, 2.2, 0, 1.38, 0.7, '#1b2126'), box(1.5, 0.06, 1.9, 0, 0.98, -2.7, '#7d5a34'));
  const mast = V(0, 1.0, 1.3), top = V(0, 14.2, 1.1);
  g.push(rod(mast, top, 0.085, 0.055, '#c9ccd0', 8), rod(V(0, 2.25, 1.25), V(-0.75, 2.3, -3.6), 0.065, 0.05, '#c9ccd0'));
  for (const [a, b] of [[V(0, 1.35, 5.3), top], [V(0, 1.05, -5.1), top], [V(1.5, 1.1, 0.9), top], [V(-1.5, 1.1, 0.9), top]]) g.push(rod(a, b, 0.014, 0.014, '#8b9096', 3));
  for (const s of [-1, 1]) g.push(rod(V(s * 1.4, 1.45, -4.6), V(s * 1.5, 1.6, 2.6), 0.018, 0.018, '#c9ccd0', 4));
  const p = box(0.42, 0.62, 0.32, 0.35, 1.45, -3.0, '#c23a22'), hd = paint(new THREE.SphereGeometry(0.15, 8, 6).translate(0.35, 1.9, -3.0), '#8b5a3c'); g.push(p, hd); // patron
  const s = [sail(V(0, 2.4, 1.15), V(-0.78, 2.45, -3.6), V(0, 13.9, 1.05), -0.75, '#f6ead9', 10, [11.2, 11.9, '#c8321e']), sail(V(0, 1.6, 5.2), V(-1.25, 2.0, 0.75), V(0, 12.9, 1.3), -0.7, '#f8ecdd', 9)];
  return [mergeGeometries(g), mergeGeometries(s)];
}

function cargoGeo() {
  const r = rng(77), L = 196, g = hull({ L, nz: 26, ny: 8, bulge: 0.18, th: 0.6, well: 1.2, beam: (t) => 14.5 * Math.min(1, Math.pow(Math.sin(Math.PI * clamp((1 - t) * 3.2, 0, 0.5)), 0.9) + 0.02) * (0.86 + 0.14 * smoothstep(0, 0.1, t)), sheer: (t) => 11 + 5 * smoothstep(0.88, 0.97, t), keel: () => -4, color: (x, y, z, o) => o.set(y < 1.6 ? '#6d1f18' : '#1d2a38'), deck: '#4a3a32', rim: '#c9c4b6' });
  const cols = ['#a63a22', '#1f4e79', '#c98a1e', '#3c6b4a', '#7d7f82', '#8c2b33', '#d8d2c2', '#275d6b'];
  for (let b = 0; b < 11; b++) { const z = -44 + b * 12.6; if (z > 78) break; const h = 3 + Math.floor(r() * 4); for (let i = 0; i < 9; i++) { const hh = Math.max(1, h - Math.floor(r() * 2)); for (let k = 0; k < hh; k++) g.push(box(2.4, 2.5, 11.8, (i - 4) * 2.75, 11.4 + k * 2.6, z, cols[Math.floor(r() * cols.length)])); } }
  g.push(box(24, 26, 13, 0, 23, -72, '#e6e2d6'), box(29, 3, 7, 0, 37.5, -70, '#eeeade'), box(27, 1.6, 7.3, 0, 37.7, -69.8, '#14181c'), box(7, 13, 8, 0, 36, -84, '#20486b'), box(7.2, 3, 8.2, 0, 40, -84, '#d9812a'));
  for (let k = 0; k < 7; k++) g.push(box(21, 0.9, 13.2, 0, 13 + k * 3.2, -72, '#2a3036'));
  g.push(rod(V(0, 38, -72), V(0, 52, -72), 0.6, 0.3, '#d8d4c8'), rod(V(0, 15, 88), V(0, 30, 88), 0.6, 0.35, '#d8d4c8'));
  return mergeGeometries(g);
}

function granelerGeo() { // granelero: bodegas con sus tapas, cuatro gruas y la torre a popa
  const L = 178, g = hull({ L, nz: 24, ny: 7, bulge: 0.18, th: 0.6, well: 1.0, beam: (t) => 13.4 * Math.min(1, Math.pow(Math.sin(Math.PI * clamp((1 - t) * 3.4, 0, 0.5)), 0.9) + 0.02) * (0.86 + 0.14 * smoothstep(0, 0.1, t)), sheer: (t) => 9 + 3.5 * smoothstep(0.9, 0.97, t), keel: () => -4, color: (x, y, z, o) => o.set(y < 3.6 ? '#8a2a1c' : '#20603f'), deck: '#6d3a2c', rim: '#cfc9ba' });
  for (let i = 0; i < 5; i++) { const z = -34 + i * 23; g.push(box(17, 2.6, 16, 0, 9.4, z, '#7c4433'), box(17.6, 0.5, 16.6, 0, 10.9, z, '#94543e')); if (i < 4) { const c = z + 11.5; g.push(box(2.6, 17, 2.6, 0, 16.5, c, '#e2ddcf'), box(3.6, 3.4, 4, 0, 25.5, c, '#e8b23a'), rod(V(0, 24.5, c + 1), V(3, 31, c + 21), 0.5, 0.35, '#e8b23a', 4)); } }
  g.push(box(22, 15, 12, 0, 16, -68, '#ece8dc'), box(26, 3, 6, 0, 24.6, -66, '#f2eee2'), box(24, 1.4, 6.3, 0, 24.8, -65.8, '#14181c'), box(5, 9, 6, 0, 26, -76, '#20603f'), rod(V(0, 26, -67), V(0, 37, -67), 0.5, 0.25, '#d8d4c8'));
  for (let k = 0; k < 4; k++) g.push(box(19, 0.8, 12.2, 0, 11 + k * 3.1, -68, '#2a3036'));
  return mergeGeometries(g);
}

function buoyGeo() { // boya de balizamiento de bano
  const g = paint(new THREE.SphereGeometry(0.42, q(18), q(12)), (x, y, z, o) => o.set(y > -0.06 && y < 0.05 ? '#9a6a08' : y < -0.12 ? '#6d6a2a' : '#f2b20c'));
  return mergeGeometries([g, rod(V(0, 0.38, 0), V(0, 0.62, 0), 0.07, 0.05, '#c98a06', 8), paint(new THREE.TorusGeometry(0.09, 0.025, q(6), q(12)).translate(0, 0.68, 0), '#5a5a58')]);
}
function markGeo(c) { // baliza de canal
  const g = [paint(new THREE.CylinderGeometry(1.25, 1.4, 0.9, 20).translate(0, 0.15, 0), (x, y, z, o) => o.set(y < 0 ? '#3d3a2c' : c)), paint(new THREE.TorusGeometry(1.32, 0.13, 8, 24).rotateX(Math.PI / 2).translate(0, 0.42, 0), '#1b1b1b')];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.4, b = a + 1.57, p = (h, q, r) => V(Math.cos(q) * r, h, Math.sin(q) * r); g.push(rod(p(0.6, a, 0.95), p(3.4, a, 0.35), 0.05, 0.045, c), rod(p(1.6, a, 0.73), p(1.6, b, 0.73), 0.03, 0.03, c, 4), rod(p(2.6, a, 0.53), p(2.6, b, 0.53), 0.03, 0.03, c, 4), rod(p(0.7, a, 0.93), p(2.6, b, 0.53), 0.025, 0.025, c, 4)); }
  g.push(paint(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 14).translate(0, 3.7, 0), c), paint(new THREE.SphereGeometry(0.16, 10, 8).translate(0, 4.2, 0), '#f7f1d0'));
  return mergeGeometries(g);
}
function rowboatGeo(c1, c2) { // llaut pequeno
  const L = 4.9, g = hull({ L, nz: 14, ny: 6, well: 0.42, th: 0.09, beam: (t) => 0.92 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.81)), 0.75), sheer: (t) => 0.42 + 0.30 * Math.pow(Math.abs(t - 0.4) * 1.6, 2), keel: (t) => -0.22 + 0.30 * Math.pow(t, 5), color: (x, y, z, o) => o.set(y < 0.02 ? '#7c1f1c' : y > 0.36 ? c2 : c1), deck: '#8d6a43', rim: '#6d4a2a' });
  for (const z of [-1.3, 0.1, 1.35]) g.push(box(1.5, 0.05, 0.28, 0, 0.36, z, '#a47a4c'));
  for (const s of [-1, 1]) g.push(rod(V(s * 0.35, 0.44, -1.6), V(s * 0.5, 0.5, 1.4), 0.025, 0.025, '#c9a66b'), box(0.14, 0.02, 0.5, s * 0.33, 0.45, -1.85, '#c9a66b'));
  g.push(box(0.5, 0.18, 0.4, 0.2, 0.2, -0.6, '#2b6a8a'), paint(new THREE.TorusGeometry(0.2, 0.05, q(6), q(16)).rotateX(1.57).translate(-0.3, 0.2, 0.8), '#c9b98a')); return mergeGeometries(g);
}
function pedaloGeo(c1, c2) { // patin a pedales con tobogan
  const g = [];
  for (const s of [-1, 1]) { const h = new THREE.CapsuleGeometry(0.34, 3.1, q(6), q(14)).rotateX(Math.PI / 2).translate(s * 0.72, 0.1, 0), p = h.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 1.2) p.setY(i, p.getY(i) + (p.getZ(i) - 1.2) ** 2 * 0.22); h.computeVertexNormals(); g.push(paint(h, (x, y, z, o) => o.set(y < -0.02 ? '#d8d2c2' : c1))); }
  g.push(box(1.5, 0.09, 2.6, 0, 0.42, -0.1, '#e9e4d6'));
  for (const s of [-1, 1]) g.push(box(0.55, 0.12, 0.55, s * 0.36, 0.62, -0.25, c2), box(0.55, 0.55, 0.1, s * 0.36, 0.9, -0.52, c2), box(0.55, 0.12, 0.5, s * 0.36, 0.62, -0.85, c2));
  g.push(rod(V(-0.55, 0.62, 0.85), V(0.55, 0.62, 0.85), 0.03, 0.03, '#77797c'), rod(V(0, 0.45, 0.45), V(0, 0.85, 0.35), 0.03, 0.03, '#77797c'));
  const sl = new THREE.PlaneGeometry(0.62, 2.5, q(6), q(14)), p = sl.attributes.position; // tobogan
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = p.getY(i) / 2.5 + 0.5; p.setXYZ(i, x, 0.55 + 1.35 * smoothstep(0, 1, t) + Math.pow(Math.abs(x) / 0.31, 4) * 0.16, -1.75 + t * 1.75 - 0.0); } sl.computeVertexNormals();
  const sb = sl.clone(); { const i = sb.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } sb.computeVertexNormals(); sb.translate(0, -0.03, 0); }
  g.push(paint(sl, c2), paint(sb, c2), rod(V(-0.28, 0.45, 0.05), V(-0.28, 1.85, 0.0), 0.03, 0.03, '#d8d8d8'), rod(V(0.28, 0.45, 0.05), V(0.28, 1.85, 0.0), 0.03, 0.03, '#d8d8d8'));
  for (let k = 0; k < 4; k++) g.push(rod(V(-0.28, 0.75 + k * 0.28, 0.03), V(0.28, 0.75 + k * 0.28, 0.03), 0.022, 0.022, '#d8d8d8', 5));
  return mergeGeometries(g);
}

/** Gaviota: cuerpo torneado + alas de dos tramos que se doblan en el vertex shader (atributo aW = distancia al hombro). */
function gullGeo() {
  const prof = [[0, -0.27], [0.03, -0.25], [0.06, -0.14], [0.075, 0], [0.066, 0.1], [0.045, 0.17], [0.043, 0.21], [0.028, 0.26], [0, 0.275]].map((p) => new THREE.Vector2(...p));
  const body = paint(new THREE.LatheGeometry(prof, q(12)).rotateX(Math.PI / 2), (x, y, z, o) => o.set(z > 0.262 ? '#d99a1c' : y > 0.035 && z < 0.08 ? '#9aa3aa' : '#eceae4'));
  const beak = rod(V(0, 0.0, 0.26), V(0, -0.012, 0.33), 0.014, 0.004, '#e0a21e', 5), tail = [], ti = [0, 1, 2, 2, 1, 3];
  tail.push(-0.03, 0.01, -0.2, 0.03, 0.01, -0.2, -0.085, 0.012, -0.37, 0.085, 0.012, -0.37);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tail, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  const W = [], wi = [], n = 12;
  for (const s of [1, -1]) {
    const b0 = W.length / 3;
    for (let i = 0; i <= n; i++) { // envergadura: brazo hacia delante, mano hacia atras
      const u = i / n, x = u * 0.66, lead = 0.085 + 0.075 * Math.sin(Math.min(u / 0.45, 1) * 1.57) - 0.27 * Math.pow(Math.max(0, u - 0.4) / 0.6, 1.5), ch = lerp(0.165, 0.125, u) * (1 - Math.pow(u, 7)) + 0.004;
      for (let k = 0; k <= 3; k++) { const c = k / 3; W.push(s * (0.04 + x), 0.02 + 0.018 * Math.sin(Math.PI * Math.pow(c, 0.6)), lead - ch * c); }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = b0 + i * 4 + k, c = a + 4; s > 0 ? wi.push(a, a + 1, c, c, a + 1, c + 1) : wi.push(a, c, a + 1, c, c + 1, a + 1); }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); wg.setIndex(wi); wg.computeVertexNormals();
  const wings = paint(wg, (x, y, z, o) => { const u = Math.abs(x) / 0.7; o.set(u > 0.86 ? '#17181a' : '#a3abb1'); if (u <= 0.86) o.lerp(new THREE.Color('#f2f0ea'), smoothstep(0.06, -0.02, z + u * 0.12) * 0.6); });
  const g = mergeGeometries([body, paint(tg, '#f2f0ea'), beak, wings]), c = g.attributes.position.count, w0 = c - wings.attributes.position.count, aw = new Float32Array(c);
  for (let i = w0; i < c; i++) aw[i] = Math.max(0, Math.abs(g.attributes.position.getX(i)) - 0.04) / 0.66;
  g.setAttribute('aW', new THREE.BufferAttribute(aw, 1)); return g;
}

/** Que hay en el mar. Cada mapa cambia lo que quiera en DEF.mar.vida; esto es lo de Sitges. D = metros desde la orilla hacia el mar. */
const VIDA = {
  rang: [-500, 330], volta: [-700, 850],                                                                              // x en las que la orilla sirve de referencia; x en las que los veleros viran
  velers: [[-330, 330, 1.2], [60, 210, -1.3], [255, 480, 1.9], [420, 300, 2.2], [760, 520, -1.0], [-60, 760, 1.6]],   // [x, D, rumbo]
  boies: { n: 40, x0: -545, pas: 23, D: 82 },
  balises: [[478, 128, 0.4], [398, 142, 1.4]],                                                                        // [x, z, giro]: roja y verde
  barques: [[402, 26, 0.5], [421, 48, 0.9], [447, 14, 0.2], [472, 36, 1.1], [436, 70, 0.6], [180, null, 0.4, 62]],    // [x, z, giro, D si z es nulo]
  patins: [[-205, 47, 2.4], [-190, 55, 1.1], [68, 50, -0.8]],
  carguer: [-700, 2150],                                                                                              // el que cruza el horizonte
  fondejats: [],                                                                                                      // [x, z, giro, 0 portacontenedores | 1 granelero]: a la espera de entrar en puerto
  gavines: [[-250, 20, 9], [-30, 62, 8], [150, 30, 11], [312, 104, 19], [470, 60, 9], [640, 175, 24]],                // [x, z, altura]
};

export function createLife(ctx, heightAt) {
  const { scene, track } = ctx, X = { ...VIDA, ...track.DEF?.mar?.vida }, group = new THREE.Group(); group.name = 'mar.vida'; const r = rng(1234);
  const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
  const sailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); sailMat.userData.translucency = 0.34;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  const inst = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = !!shadow && !MOVIL; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(o); return o; };

  // ---- flotantes: {x, z, yaw, malla(s), i, medio-largo, medio-ancho, seguimiento de la pendiente}
  const floats = [];
  const off = (x, D) => track.coastZ(x) + D;
  const [hG, sG] = sailboatGeos(), NS = X.velers.length, sh = inst(hG, paintMat, NS), ss = inst(sG, sailMat, NS);
  X.velers.forEach(([x, D, yaw], i) => floats.push({ x, z: off(clamp(x, ...X.rang), D), yaw, m: [sh, ss], i, hl: 4, hw: 1.3, k: 0.7, v: 1.6 + r() * 0.8, heel: 0.10 + r() * 0.08, s: 0.92 + r() * 0.25 }));
  const NB = X.boies.n, bu = inst(buoyGeo(), paintMat, NB); let bi = 0;
  for (let i = 0; i < NB; i++) { const x = X.boies.x0 + i * X.boies.pas; floats.push({ x, z: off(x, X.boies.D + 5 * Math.sin(i * 1.7)), yaw: r() * 6, m: [bu], i: bi++, hl: 0.4, hw: 0.4, k: 1.6, s: 0.95 + r() * 0.15, tilt: 1 }); }
  X.balises.forEach(([x, z, yaw], i) => floats.push({ x, z, yaw, m: [inst(markGeo(['#b3231d', '#1e7a45'][i % 2]), paintMat, 1)], i: 0, hl: 1.2, hw: 1.2, k: 1, s: 1 }));
  const rows = [['#e8e2d0', '#1c5d86'], ['#1f6d72', '#f0e6cf'], ['#b8442a', '#f2e8d2']].map((c) => rowboatGeo(...c)).slice(0, X.barques.length), rb = rows.map((g, n) => inst(g, paintMat, Math.ceil((X.barques.length - n) / 3), true));
  X.barques.forEach(([x, z, yaw, D], n) => floats.push({ x, z: z ?? off(x, D), yaw, m: [rb[n % 3]], i: Math.floor(n / 3), hl: 2, hw: 0.8, k: 1, s: 1, swing: 1 }));
  const pd = [['#e8481f', '#f4c91c'], ['#1597a5', '#f4f0e4'], ['#e33f7a', '#35c0cf']].slice(0, X.patins.length).map((c) => inst(pedaloGeo(...c), paintMat, 1, true));
  X.patins.slice(0, 3).forEach(([x, D, yaw], i) => floats.push({ x, z: off(x, D), yaw, m: [pd[i]], i: 0, hl: 1.6, hw: 0.8, k: 0.9, s: 1, swing: 1 }));

  const cargo = new THREE.Mesh(cargoGeo(), paintMat); cargo.position.set(X.carguer[0], 0, X.carguer[1]); cargo.rotation.y = Math.PI / 2; cargo.frustumCulled = true; group.add(cargo);
  for (const k of [0, 1]) { // fondeados: aproados todos al mismo viento, quietos
    const l = X.fondejats.filter((f) => (f[3] ?? 0) === k); if (!l.length) continue; const o = new THREE.InstancedMesh(k ? granelerGeo() : cargo.geometry, paintMat, l.length); o.name = 'fondejats';
    l.forEach(([x, z, yaw], i) => o.setMatrixAt(i, M.compose(P.set(x, k ? 0 : -1, z), Q.setFromEuler(E.set(0, yaw, 0)), S.setScalar(k ? 0.86 : 0.94)))); S.setScalar(1); o.computeBoundingSphere(); group.add(o);
  }

  // ---- gaviotas
  const NG = MOVIL ? 14 : 30, gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  gm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW; attribute vec2 aFlap;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        { float a = aFlap.y, ph = aFlap.x; float w = aW * 0.66, sg = sign(position.x);
          float arm = 0.16 + a * 0.62 * sin(ph), hand = arm - 0.24 - a * 0.42 * cos(ph);     // la mano va retrasada
          float w1 = min(w, 0.28), w2 = max(0.0, w - 0.28);
          if (aW > 0.0) { transformed.x = sg * (0.04 + w1 * cos(arm) + w2 * cos(hand)); transformed.y += w1 * sin(arm) + w2 * sin(hand); }
          transformed.y -= a * 0.045 * sin(ph); }`);
  };
  const gg = gullGeo(), aF = new THREE.InstancedBufferAttribute(new Float32Array(NG * 2), 2); aF.setUsage(THREE.DynamicDrawUsage); gg.setAttribute('aFlap', aF);
  const gulls = inst(gg, gm, NG, false), birds = [];
  const homes = X.gavines;
  for (let i = 0; i < NG; i++) { const h = homes[i % homes.length]; birds.push({ cx: h[0] + (r() - 0.5) * 60, cz: h[1] + (r() - 0.5) * 30, y: h[2] + r() * 9, R: 9 + r() * 26, e: 0.55 + r() * 0.4, w: (r() < 0.5 ? -1 : 1), v: 7.5 + r() * 3.5, a: r() * 6.28, ph: r() * 6, t: r() * 8, fl: 0, s: 1.25 + r() * 0.35 }); }

  scene.add(group); ctx.render?.registerObject?.(group);
  let tick = 0; const seen = new Map();
  return {
    group, floats,
    update(dt, t) {
      const cam = ctx.camera.position; tick++;
      if (MOVIL && tick % 12 === 3) { // en el pueblo o en el monte no se ve ninguno: una llamada menos por cada clase
        for (const c of seen.values()) c.d = 1e9; for (const f of floats) { const d = Math.hypot(f.x - cam.x, f.z - cam.z); for (const m of f.m) { let c = seen.get(m); if (!c) seen.set(m, (c = { d: 1e9, far: f.v ? 1500 : f.hl < 1 ? 220 : 300 })); if (d < c.d) c.d = d; } }
        for (const [m, c] of seen) m.visible = c.d < c.far; gulls.visible = Math.min(...homes.map((h) => Math.hypot(h[0] - cam.x, h[1] - cam.z))) < 260;
      }
      for (let n = 0; n < floats.length; n++) {
        const f = floats[n], far = Math.abs(f.x - cam.x) + Math.abs(f.z - cam.z);
        if (tick > 2 && far > 130 && (tick + n) % (far > 450 ? 9 : 3)) { if (f.v) { f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt; } continue; }
        if (f.v) { // navegan despacio y viran al alejarse de su zona
          f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt; const D = f.z - track.coastZ(clamp(f.x, ...X.rang));
          const want = D < 190 ? 0 : D > 900 ? Math.PI : null, wx = f.x > X.volta[1] ? -1.5708 : f.x < X.volta[0] ? 1.5708 : null, tgt = want ?? wx; if (tgt !== null) f.yaw += clamp(Math.atan2(Math.sin(tgt - f.yaw), Math.cos(tgt - f.yaw)), -1, 1) * dt * 0.12;
        }
        const yaw = f.yaw + (f.swing ? 0.22 * Math.sin(t * 0.13 + n) : 0), sx = Math.sin(yaw), cx = Math.cos(yaw);
        const hF = heightAt(f.x + sx * f.hl, f.z + cx * f.hl), hB = heightAt(f.x - sx * f.hl, f.z - cx * f.hl), hL = heightAt(f.x + cx * f.hw, f.z - sx * f.hw), hR = heightAt(f.x - cx * f.hw, f.z + sx * f.hw);
        E.set(-Math.atan2(hF - hB, 2 * f.hl) * f.k, yaw, Math.atan2(hL - hR, 2 * f.hw) * f.k * 0.8 + (f.heel ?? 0) + (f.tilt ? 0.18 * Math.sin(t * 1.1 + n) : 0), 'YXZ'); Q.setFromEuler(E);
        P.set(f.x, (hF + hB + hL + hR) * 0.25, f.z); M.compose(P, Q, S.setScalar(f.s)); for (const m of f.m) { m.setMatrixAt(f.i, M); m.instanceMatrix.needsUpdate = true; }
      }
      cargo.position.x += 4.5 * dt; if (cargo.position.x > 2600) cargo.position.x = -2600;
      for (let i = 0; i < NG; i++) {
        const b = birds[i]; b.a += (b.w * b.v * dt) / b.R; b.t -= dt;
        if (b.t < 0) { b.on = !b.on; b.t = b.on ? 1.2 + r() * 2.4 : 2.5 + r() * 6; } // rachas de aleteo entre planeos
        b.fl += ((b.on ? 1 : 0.04) - b.fl) * Math.min(1, dt * 3); b.ph += dt * (b.on ? 17 : 6);
        const c = Math.cos(b.a), s = Math.sin(b.a), x = b.cx + c * b.R, z = b.cz + s * b.R * b.e, y = b.y + Math.sin(b.a * 1.7 + i) * 1.6 + Math.sin(t * 0.31 + i * 2) * 1.2;
        const dx = -s * b.R * b.w, dz = c * b.R * b.e * b.w; E.set(-0.05 - 0.10 * b.fl, Math.atan2(dx, dz), -b.w * 0.42 * (1 - 0.5 * b.fl), 'YXZ'); Q.setFromEuler(E);
        M.compose(P.set(x, y, z), Q, S.setScalar(b.s)); gulls.setMatrixAt(i, M); aF.array[i * 2] = b.ph; aF.array[i * 2 + 1] = b.fl;
      }
      gulls.instanceMatrix.needsUpdate = true; aF.needsUpdate = true;
    },
  };
}
