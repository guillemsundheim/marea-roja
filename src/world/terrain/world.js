// Carga del mundo horneado (public/textures/terrain/mundo.bin, lo genera bake.mjs): relieve erosionado, malla del
// suelo, hierba y rocas. Calcularlo en el arranque costaba mas de 2 s de hilo principal.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { need, traer } from '../../core/need.js';
import { RELIEF, groundAt } from './layout.js';
import { DIR } from './textures.js';
import { FILE, LIGHT, VERSION, decode } from './pack.js';

async function open(file) {
  const buf = await need(async () => new Response((await traer(DIR + file)).body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), u8 = new Uint8Array(buf), hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl)));
  return { u8, hl, head };
}
/** Suelo ligero del movil (bake_movil.mjs): otros trozos sobre los mismos vertices. null si falta o es de otro mundo.bin: se dibuja el fino. */
async function loadLight() {
  try {
    const { u8, hl, head } = await open(LIGHT), idx = decode(u8, 4 + hl, head.n, 4, 3, new Int32Array(head.n)), chunks = []; let a = 0;
    for (const [len, size] of head.chunks) { chunks.push({ idx: Uint32Array.from(idx.subarray(a, a + len)), size }); a += len; } return { head, chunks };
  } catch (e) { console.warn('[terrain] sin suelo ligero:', e.message); return null; }
}

export async function loadWorld() {
  const light = MOVIL ? loadLight() : null, { u8, hl, head } = await open(FILE);
  if (head.version !== VERSION) throw new Error(`${FILE} es de otra version: node src/world/terrain/bake.mjs`);
  let off = 4 + hl; const S = {}; for (const [name, n, bytes, stride] of head.sections) { S[name] = decode(u8, off, n, bytes, stride, new Int32Array(n)); off += n * bytes; }
  // --- relieve: prediccion por el gradiente de la fila anterior ya deshecha en vertical
  const { n, rows } = head.relief, H = new Float32Array(n * n), R = S.relief; for (let j = 0; j < rows; j++) for (let i = 0, o = j * n; i < n; i++, o++) { if (j) R[o] += R[o - n]; H[o] = R[o] / 100 - 40; } H.fill(-30, rows * n);
  RELIEF.n = n; RELIEF.h = H;
  // --- suelo
  const N = head.verts, pos = new Float32Array(N * 3), coast = new Float32Array(N), mask = Uint8Array.from(S.mask);
  for (let i = 0; i < N; i++) { pos[i * 3] = S.x[i] / 2; pos[i * 3 + 1] = S.y[i] / 1000 - 40; pos[i * 3 + 2] = S.z[i] / 2; coast[i] = S.coast[i] / 100; }
  const chunks = []; let a = 0; for (const [len, size] of head.chunks) { chunks.push({ idx: Uint32Array.from(S.idx.subarray(a, a + len)), size }); a += len; }
  const nor = normals(pos, chunks), l = await light, fits = l && l.head.version === VERSION && l.head.verts === N && l.head.fine === a; if (l && !fits) console.warn(`[terrain] ${LIGHT} es de otro ${FILE}: node src/world/terrain/bake_movil.mjs`);
  for (let k = 1; k <= 24; k++) { const i = Math.floor((N * k) / 25), e = Math.abs(groundAt(pos[i * 3], pos[i * 3 + 2], {}) - pos[i * 3 + 1]); if (e > 0.02) { console.warn(`[terrain] ${FILE} no corresponde al trazado actual (${e.toFixed(2)} m): node src/world/terrain/bake.mjs`); break; } }
  return { relief: { H, n, rows, m: head.relief.m, flow: S.flow, cav: S.cav }, ground: { n: N, pos, nor, mask, coast, chunks, drawn: fits ? l.chunks : chunks }, turf: S.turf, rocks: S.rocks, head };
}
/** Normales suaves de la malla entera. */
function normals(pos, chunks) {
  const A = new Float32Array(pos.length); let k = 0;
  for (const { idx } of chunks) for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
    A[a] += X; A[a + 1] += Y; A[a + 2] += Z; A[b] += X; A[b + 1] += Y; A[b + 2] += Z; A[c] += X; A[c + 1] += Y; A[c + 2] += Z;
  }
  const o = new Int16Array((pos.length / 3) * 4); for (let i = 0; i < A.length; i += 3, k += 4) { const l = 32767 / (Math.sqrt(A[i] * A[i] + A[i + 1] * A[i + 1] + A[i + 2] * A[i + 2]) || 1); o[k] = A[i] * l; o[k + 1] = A[i + 1] * l; o[k + 2] = A[i + 2] * l; } return o;
}

/** Textura del relieve para el shader. Capa 0: normal xz, torrente, concavidad. Capa 1: sol (0 = en sombra de otra ladera). */
export function reliefTexture({ H, n, rows, m, flow, cav }, sunDir) {
  const d = new Uint8Array(n * rows * 8), S = n * rows * 4, dx = (2 * RELIEF.half) / n;
  // sombra propagada fila a fila desde el lado del sol (+z): altura del rayo rasante mas alto que pasa por cada nodo
  const kx = sunDir.x / sunDir.z, drop = (dx * Math.hypot(1, kx) * sunDir.y) / Math.hypot(sunDir.x, sunDir.z); let up = new Float32Array(n).fill(-99), row = new Float32Array(n);
  for (let j = rows - 1; j >= 0; j--) {
    for (let i = 0, o = j * n; i < n; i++, o++) {
      const u = Math.min(n - 1.001, Math.max(0, i + kx)), a = u | 0, f = u - a, sh = j < rows - 1 ? up[a] * (1 - f) + up[a + 1] * f - drop : -99, h = H[o], v = Math.min(1, Math.max(0, (h - sh) / 9 + 0.35)); row[i] = Math.max(h, sh); d[S + o * 4] = v * v * (3 - 2 * v) * 255;
      const i0 = i ? o - 1 : o, i1 = i < n - 1 ? o + 1 : o, j0 = j ? o - n : o, j1 = j < rows - 1 ? o + n : o, gx = (H[i0] - H[i1]) / (2 * dx), gz = (H[j0] - H[j1]) / (2 * dx), l = 127 / Math.sqrt(1 + gx * gx + gz * gz), q = Math.min(m * (rows / 2) - 1, (j >> 1) * m + (i >> 1));
      d[o * 4] = 128 + gx * l; d[o * 4 + 1] = 128 + gz * l; d[o * 4 + 2] = flow[q]; d[o * 4 + 3] = cav[q];
    }
    [up, row] = [row, up];
  }
  const t = new THREE.DataArrayTexture(d, n, rows, 2); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  if (!MOVIL) t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // en el movil se queda: hace falta si se pierde el contexto
  return t;
}
