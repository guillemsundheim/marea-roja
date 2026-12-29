// Relieve de la sierra: erosion fluvial (stream power implicito) y de ladera sobre una rejilla de 8 m. Solo lo usa
// bake.mjs: el juego carga el resultado ya horneado. Donde manda la pista (o el mar) las alturas quedan fijas y son
// el nivel de base al que desaguan los torrentes. Con estratos de distinta dureza salen cortados y rellanos.
import * as T from '../../core/track.js';
import { clamp, fbm, lerp, rng, smoothstep } from '../../core/noise.js';
import { RELIEF, farBase } from './layout.js';

const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/** Punto dentro del circuito: ahi no hay sierra. */
function insideLoop(x, z) {
  let c = false; const S = T.S, n = T.N; for (let i = 0, j = n - 8; i < n; j = i, i += 8) if ((S.z[i] > z) !== (S.z[j] > z) && x < ((S.x[j] - S.x[i]) * (z - S.z[i])) / (S.z[j] - S.z[i]) + S.x[i]) c = !c; return c;
}
/** Coordenada estratigrafica: capas suavemente plegadas y basculadas. La misma formula vive en GROUND (materials.js). */
export const strataAt = (x, z, y) => y + 0.06 * x + 0.05 * z + 20 * Math.sin(x / 310 + 1) + 24 * Math.sin(z / 270 + x / 800);
/** Dureza 0..1 de la capa: bancos duros de 12-30 m entre margas. */
export function hardAt(x, z, y) { const t = strataAt(x, z, y) / 62, v = 0.5 + 0.35 * Math.sin(t * 6.283) + 0.3 * Math.sin(t * 16.525 + 1.3); return smoothstep(0.45, 0.80, v); }

/** Cola de prioridad (monticulo binario) para el relleno de depresiones. */
class Heap {
  constructor(n) { this.k = new Float32Array(n + 1); this.v = new Int32Array(n + 1); this.n = 0; }
  push(k, v) { let i = ++this.n; while (i > 1 && this.k[i >> 1] > k) { this.k[i] = this.k[i >> 1]; this.v[i] = this.v[i >> 1]; i >>= 1; } this.k[i] = k; this.v[i] = v; }
  pop() { const r = this.v[1], k = this.k[this.n], v = this.v[this.n--]; let i = 1; for (;;) { let c = i * 2; if (c > this.n) break; if (c < this.n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; } this.k[i] = k; this.v[i] = v; return r; }
}

/** Una resolucion: n x n nodos cada dx metros desde -RELIEF.half. h entra como estado inicial y sale erosionado. */
function erode(h, fixed, U, n, dx, { iters, dt, K, m, seed, hard }) {
  const N = n * n, r = rng(seed), fill = new Float32Array(N), rec = new Int32Array(N), rd = new Float32Array(N), A = new Float32Array(N), order = new Int32Array(N), done = new Uint8Array(N), heap = new Heap(N), cell = dx * dx;
  for (let it = 0; it < iters; it++) {
    done.fill(0); heap.n = 0; for (let i = 0; i < N; i++) if (fixed[i]) { fill[i] = h[i]; heap.push(h[i], i); done[i] = 1; }
    let c = 0;
    while (heap.n) {
      const i = heap.pop(), x = i % n, z = (i / n) | 0; order[c++] = i;
      for (const [a, b] of D8) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const j = Z * n + X; if (done[j]) continue; done[j] = 1; fill[j] = Math.max(h[j], fill[i] + 0.002 + 0.004 * r()); heap.push(fill[j], j); }
    }
    for (let q = 0; q < c; q++) { // receptor: maxima pendiente con azar, para que la red no siga la rejilla
      const i = order[q]; A[i] = cell; rec[i] = i; if (fixed[i]) continue; const x = i % n, z = (i / n) | 0; let best = 0;
      for (let k = 0; k < 8; k++) { const X = x + D8[k][0], Z = z + D8[k][1]; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const j = Z * n + X, d = k < 4 ? dx : dx * 1.41421, s = ((fill[i] - fill[j]) / d) * (0.72 + 0.56 * r()); if (s > best) { best = s; rec[i] = j; rd[i] = d; } }
    }
    for (let q = c - 1; q >= 0; q--) { const i = order[q]; if (rec[i] !== i) A[rec[i]] += A[i]; }
    for (let q = 0; q < c; q++) {
      const i = order[q], j = rec[i]; if (j === i) continue; const H = hard ? hardAt((i % n) * dx - RELIEF.half, ((i / n) | 0) * dx - RELIEF.half, h[i]) : 0.4;
      const f = (K * (1.55 - 1.15 * H) * dt * A[i] ** m) / rd[i]; let y = (h[i] + U[i] * dt + f * h[j]) / (1 + f); const Sc = 0.72 + 0.85 * H * H; if (y - h[j] > Sc * rd[i]) y = h[j] + Sc * rd[i]; h[i] = Math.max(y, 2); /* tierra firme */
    }
  }
  return A;
}
const up2 = (a, n) => { // bilineal n -> 2n
  const m = n * 2, o = new Float32Array(m * m); for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) { const X = x >> 1, Z = z >> 1, X1 = Math.min(n - 1, X + (x & 1)), Z1 = Math.min(n - 1, Z + (z & 1)); o[z * m + x] = (a[Z * n + X] + a[Z * n + X1] + a[Z1 * n + X] + a[Z1 * n + X1]) / 4; } return o;
};
/** Deforma el dominio (nada junto a lo fijo): los valles dejan de seguir los 8 rumbos de la rejilla. */
function warp(a, n, dx, e, amp, len, seed) {
  const o = a.slice(); for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
    const i = z * n + x, k = (amp / dx) * smoothstep(0, amp * 3, e[i]); if (!k) continue; const X = clamp(x + k * 1.6 * fbm((x * dx) / len, (z * dx) / len, 2, seed), 0, n - 1.001), Z = clamp(z + k * 1.6 * fbm((x * dx) / len, (z * dx) / len, 2, seed + 50), 0, n - 1.001), ix = Math.floor(X), iz = Math.floor(Z), u = X - ix, v = Z - iz, j = iz * n + ix;
    o[i] = lerp(lerp(a[j], a[j + 1], u), lerp(a[j + n], a[j + n + 1], u), v);
  } return o;
}
function blur(a, n, fixed, k, it) { let b = a.slice(); for (; it--;) { const c = b.slice(); for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; if (fixed?.[i]) continue; b[i] = c[i] + k * ((c[i - 1] + c[i + 1] + c[i - n] + c[i + n]) * 0.2 + (c[i - n - 1] + c[i - n + 1] + c[i + n - 1] + c[i + n + 1]) * 0.05 - c[i]); } } return b; }

export function buildRelief(log = () => {}) {
  const setup = (n) => {
    const dx = (RELIEF.half * 2) / n, h = new Float32Array(n * n), fixed = new Uint8Array(n * n), U = new Float32Array(n * n), p = {}, B = T.BOUNDS;
    for (let k = 0; k < n * n; k++) {
      const x = (k % n) * dx - RELIEF.half, z = ((k / n) | 0) * dx - RELIEF.half, base = farBase(x, z), inB = x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ, dist = inB ? T.project(x, z, p).dist : 999;
      const edge = x <= -RELIEF.half || z <= -RELIEF.half || x >= RELIEF.half - dx || z >= RELIEF.half - dx, shore = farBase.d,
        w = T.still?.(x, z) ? 0 : smoothstep(90, 220, dist); // lejos de la pista la costa baja en cala: si no, la orilla fija dejaria una cresta afilada
      fixed[k] = edge || shore < lerp(46, 14, w) || dist < 78 || (inB && insideLoop(x, z)) || T.still?.(x, z) ? 1 : 0; h[k] = shore > 0 ? lerp(base, Math.min(base, 2.5 + 0.4 * shore), w) : base; if (shore > 46) h[k] = Math.max(h[k], 2.5); U[k] = shore;
    }
    // distancia a lo fijo (chaflan) -> levantamiento
    const e = new Float32Array(n * n).fill(1e9), rel = (i, j, d) => { if (e[j] + d < e[i]) e[i] = e[j] + d; }; for (let i = 0; i < n * n; i++) if (fixed[i]) e[i] = 0;
    for (let z = 1; z < n; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; rel(i, i - 1, dx); rel(i, i - n, dx); rel(i, i - n - 1, dx * 1.414); rel(i, i - n + 1, dx * 1.414); }
    for (let z = n - 2; z >= 0; z--) for (let x = n - 2; x > 0; x--) { const i = z * n + x; rel(i, i + 1, dx); rel(i, i + n, dx); rel(i, i + n + 1, dx * 1.414); rel(i, i + n - 1, dx * 1.414); }
    for (let i = 0; i < n * n; i++) {
      const x = (i % n) * dx - RELIEF.half, z = ((i / n) | 0) * dx - RELIEF.half, wx = x + 260 * fbm(x / 700, z / 700, 2, 301), wz = z + 260 * fbm(x / 700, z / 700, 2, 302);
      const chain = fbm(wx / 1100, wz / 640, 3, 71), pk = fbm(wx / 420, wz / 420, 2, 72); // cadenas alargadas y collados
      const shoreK = smoothstep(14, 380, U[i]); U[i] = fixed[i] ? 0 : (0.35 + 0.65 * smoothstep(0, 320, e[i])) * shoreK * clamp(0.62 + 0.95 * chain + 0.40 * pk + 0.55 * smoothstep(500, 2200, e[i]), 0.10, 2.2) * T.uplift(x, z);
    }
    return { h, fixed, U, dx, n, e };
  };
  let n = 256, s = setup(n), h = s.h; const r = rng(99);
  for (let i = 0; i < n * n; i++) if (!s.fixed[i]) { const x = (i % n) * s.dx, z = ((i / n) | 0) * s.dx; h[i] += s.U[i] * (150 + 190 * fbm(x / 800, z / 800, 5, 310)) + r() * 12; }
  const P = { K: 0.024, m: 0.44, hard: false };
  erode(h, s.fixed, s.U, n, s.dx, { ...P, iters: 70, dt: 9, seed: 1 }); log('256');
  for (const [m2, iters, dt, amp, len] of [[512, 44, 8, 190, 620], [1024, 22, 4, 70, 210]]) {
    h = warp(h, n, s.dx, s.e, amp, len, m2); const u = up2(h, n), q = setup(m2); for (let i = 0; i < m2 * m2; i++) if (q.fixed[i]) u[i] = q.h[i]; else u[i] += (r() - 0.5) * 3; h = u; n = m2; s = q;
    s.A = erode(h, s.fixed, s.U, n, s.dx, { ...P, iters, dt, seed: m2, hard: true }); log(String(m2));
  }
  // laderas: un poco de reptacion redondea el fondo y quita el diente de sierra de la rejilla
  h = blur(h, n, s.fixed, 0.45, 1);
  // mascaras: torrente (area drenada) y concavidad / arista
  const flow = new Float32Array(n * n); for (let i = 0; i < n * n; i++) flow[i] = s.fixed[i] ? 0 : smoothstep(2.7, 4.9, Math.log10(s.A[i])); const fl = blur(flow, n, null, 0.8, 2);
  const lo = blur(h, n, null, 1, 14), cav = new Float32Array(n * n); for (let i = 0; i < n * n; i++) cav[i] = clamp(0.5 + (h[i] - lo[i]) / 26, 0, 1);
  return { h, flow: fl, cav, fixed: s.fixed, n, dx: s.dx };
}
