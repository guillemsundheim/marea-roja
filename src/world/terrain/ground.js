// Malla del terreno: quadtree estatico (1 m junto a la pista, 64 m en el horizonte), cosido sin grietas y troceado.
// Solo lo usan bake.mjs y bake_movil.mjs. Todos los trozos comparten una unica tabla de vertices.
import * as T from '../../core/track.js';
import { groundAt, masksAt } from './layout.js';

const HALF = 4096, W = 8193;
const BASE = (d) => (d < 27 ? 1 : d < 54 ? 2 : d < 104 ? 4 : d < 400 ? 8 : d < 950 ? 16 : d < 2300 ? 32 : 64), _o = {};
/** Celda mas fina que puede llegar a haber en (x, z). */
export const FINEST = (d, x, z) => (T.detailAt(x, z) ? 1 : BASE(d));
/** true si la malla de celda size se aparta del suelo real mas de tol en algun punto de su interior. */
export function offBy(x, z, size, st, tol) {
  const h = size / 2, y = (a, b) => groundAt(a, b, _o), a = y(x - h, z - h), b = y(x + h, z - h), c = y(x + h, z + h), e = y(x - h, z + h);
  for (let i = 0; i <= size; i += st) for (let j = 0; j <= size; j += st) { const u = i / size, v = j / size; if (Math.abs((a * (1 - u) + b * u) * (1 - v) + (e * (1 - u) + c * u) * v - y(x - h + i, z - h + j)) > tol) return true; }
  return false;
}
/** Borde de una losa de un solar: dentro no hay malla, asi que ahi hacen falta celdas de 1 m, tambien en la malla ligera. */
const _l = {};
export const cantoLosa = (x, z, size) => { const L = T.LLOC, h = size / 2, st = size > 8 ? 2 : 1; if (!L) return false; let a = -1; for (let i = 0; i <= size; i += st) for (let j = 0; j <= size; j += st) { const u = x - h + i, v = z - h + j, p = T.project(u, v, _l), k = L.tapat(u, v, p) ? 1 : L.volat(u, v, p) ? 2 : 0; if (a >= 0 && k !== a) return true; a = k; } return false; };
/** Lado maximo de la celda de centro (x, z) a d metros de la pista: en la Punta y los espigones se parte hasta seguir cada canto. */
export const TARGET = (d, x, z, size) => { const t = BASE(d); if (T.LLOC && size > 1 && size <= 32 && d < 130 && cantoLosa(x, z, size)) return size / 2; return size <= t && size > 1 && size <= 8 && T.detailAt(x, z) && offBy(x, z, size, 1, size > 2 ? 0.12 : T.LLOC?.fi?.(x, z, size) ? 0.1 : 0.3) ? size / 2 : t; };

/** even: parte las celdas que tocan otra de menos de la mitad de lado (el cosido solo sabe salvar un nivel).
 *  target(d, x, z, lado): lado maximo de la celda de centro (x, z) que queda a d metros de la pista; piece(s): lado del trozo para celdas de lado s. */
const PIECE = (s) => (s <= 4 ? 160 : s <= 16 ? 512 : 2048);
export function buildGround({ target = TARGET, piece = PIECE, even = false } = {}) {
  // --- hojas del quadtree
  const S = T.S, coarse = []; for (let i = 0; i < T.N; i += 12) coarse.push(S.x[i], S.z[i]);
  const p = {}, B = T.BOUNDS, leaves = [];
  const dist = (x, z, size) => {
    if (size <= 64 && x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ) return T.project(x, z, p).dist;
    let m = 1e18; for (let i = 0; i < coarse.length; i += 2) { const d = (coarse[i] - x) ** 2 + (coarse[i + 1] - z) ** 2; if (d < m) m = d; } return Math.sqrt(m);
  };
  const split = (x, z, size) => {
    const h = size / 2, d = Math.max(0, dist(x + h, z + h, size) - size * 0.7072);
    if (size > 256 || size > target(d, x + h, z + h, size)) { split(x, z, h); split(x + h, z, h); split(x, z + h, h); split(x + h, z + h, h); return; }
    if (Math.hypot(x + h, z + h) > 3900) return;
    const off = z - T.coastZ(x + h); if (off > (Math.abs(x + h) > 860 ? 700 : 190)) return; // mar abierto: lo tapa el oceano
    leaves.push(x, z, size, d);
  };
  split(-HALF, -HALF, HALF * 2);
  if (even) {
    const cells = new Map(), id = (x, z, s) => `${s}|${x}|${z}`, todo = []; for (let i = 0; i < leaves.length; i += 4) { const c = leaves.slice(i, i + 4); cells.set(id(c[0], c[1], c[2]), c); todo.push(c); }
    const over = (x, z, s) => { for (; s <= 256; s *= 2) { const c = cells.get(id(Math.floor(x / s) * s, Math.floor(z / s) * s, s)); if (c) return c; } };
    while (todo.length) {
      const [x, z, s] = todo.pop(); if (!cells.has(id(x, z, s))) continue;
      for (const [a, b] of [[x - 0.25, z], [x + s + 0.25, z], [x, z - 0.25], [x, z + s + 0.25]]) for (let c; (c = over(a, b, s * 4));) {
        const [cx, cz, cs, d] = c, h = cs / 2; cells.delete(id(cx, cz, cs)); for (const [u, v] of [[0, 0], [h, 0], [0, h], [h, h]]) { const k = [cx + u, cz + v, h, d]; cells.set(id(k[0], k[1], h), k); todo.push(k); }
      }
    }
    leaves.length = 0; for (const c of cells.values()) leaves.push(...c);
  }

  // --- vertices compartidos
  const map = new Map(), px = [], py = [], pz = [], mask = [], coast = [], flag = [], g = {}, m = [0, 0, 0, 0, 0];
  const vert = (x, z) => {
    const key = (z + HALF) * W + x + HALF; let i = map.get(key); if (i !== undefined) return i;
    i = px.length; map.set(key, i); const y = groundAt(x, z, g); g.y = y; const d = masksAt(x, z, g, m); const q = g.p;
    px.push(x); py.push(y); pz.push(z); mask.push(m[0], m[1], m[2], 0.5 * (1 + m[3] - m[4])); // el 4o canal lleva borde (0.5..1) o sierra (0.5..0)
     coast.push(Math.max(-60, Math.min(200, d)));
    // 1 = tapado por lo construido, 2 = cubierta del tunel, 4 = dentro del hueco de la boca
    const al = Math.abs(q.lat), sw = T.sidewalk(q.s)[q.lat < 0 ? 0 : 1], bridge = T.inRange(q.s, T.ZONES.puente, -1);
    const L = T.LLOC, pla = L && !g.far ? L.tapat(x, z, q) : false, aire = L?.volat(x, z, q); // losas de los solares; bajo el tablero volado el suelo se ve
    flag.push((pla || !g.lid && !g.far && !bridge && !aire && q.dist < 30 && al < q.hw + (sw || 0.1) - 1.0 ? 1 : 0) | (g.lid ? 2 : 0) | (al < 11.2 && q.dist < 30 ? 4 : 0));
    return i;
  };
  const nl = leaves.length / 4, corner = new Int32Array(nl * 4);
  for (let i = 0; i < nl; i++) { const x = leaves[i * 4], z = leaves[i * 4 + 1], s = leaves[i * 4 + 2]; corner[i * 4] = vert(x, z); corner[i * 4 + 1] = vert(x + s, z); corner[i * 4 + 2] = vert(x + s, z + s); corner[i * 4 + 3] = vert(x, z + s); }
  const has = (x, z) => map.get((z + HALF) * W + x + HALF);

  // --- triangulos por trozo
  const chunks = new Map(), nx = [], ny = [], nz = [];
  const tri = (c, a, b, d) => { // a, b, d en sentido antihorario visto desde arriba
    const fa = flag[a], fb = flag[b], fd = flag[d];
    if (fa & fb & fd & 1) return;                                              // bajo la calzada o la acera
    if (((fa | fb | fd) & 2) && !(fa & fb & fd & 2) && ((fa | fb | fd) & 4)) return; // boca del tunel: la cierra la portada
    c.idx.push(a, b, d);
  };
  for (let i = 0; i < nl; i++) {
    const x = leaves[i * 4], z = leaves[i * 4 + 1], s = leaves[i * 4 + 2], ks = piece(s);
    const key = `${s <= 4 ? 0 : s <= 16 ? 1 : 2}|${Math.floor(x / ks)}|${Math.floor(z / ks)}`; let c = chunks.get(key); if (!c) chunks.set(key, (c = { idx: [], size: s }));
    const [a, b, d, e] = corner.subarray(i * 4, i * 4 + 4), h = s / 2; // a(x,z) b(x+s,z) d(x+s,z+s) e(x,z+s)
    const m0 = s > 1 ? has(x + h, z) : undefined, m1 = s > 1 ? has(x + s, z + h) : undefined, m2 = s > 1 ? has(x + h, z + s) : undefined, m3 = s > 1 ? has(x, z + h) : undefined;
    if (m0 === undefined && m1 === undefined && m2 === undefined && m3 === undefined) {
      if (Math.abs(py[a] - py[d]) < Math.abs(py[b] - py[e])) { tri(c, a, d, b); tri(c, a, e, d); } else { tri(c, a, e, b); tri(c, b, e, d); }
    } else {
      const o = vert(x + h, z + h), ring = [a, m3, e, m2, d, m1, b, m0].filter((v) => v !== undefined);
      for (let k = 0; k < ring.length; k++) tri(c, o, ring[k], ring[(k + 1) % ring.length]);
    }
  }
  // --- renumera por orden de uso (cache de vertices y compresion)
  const map2 = new Int32Array(px.length).fill(-1), ids = [], list = [];
  for (const c of chunks.values()) { if (!c.idx.length) continue; for (let i = 0; i < c.idx.length; i++) { const v = c.idx[i]; if (map2[v] < 0) { map2[v] = ids.length; ids.push(v); } c.idx[i] = map2[v]; } list.push({ idx: Uint32Array.from(c.idx), size: c.size }); }
  const n = ids.length, out = { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mask: new Uint8Array(n * 4), coast: new Float32Array(n), chunks: list };
  ids.forEach((v, i) => { out.x[i] = px[v]; out.y[i] = py[v]; out.z[i] = pz[v]; out.coast[i] = coast[v]; for (let q = 0; q < 4; q++) out.mask[i * 4 + q] = Math.max(0, Math.min(255, mask[v * 4 + q] * 255)); });
  return out;
}
