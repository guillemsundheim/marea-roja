// La Punta de Sitges: la iglesia de Sant Bartomeu i Santa Tecla sobre el Baluard, la escalinata, Maricel y la calle que baja
// a la carretera. El suelo es terreno (core/track.js, PUNTA); aqui van modelos, muros, pavimento, casas y mobiliario.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { LAYER as L, TILE } from './assets.js';

const PIEDRA = [0.90, 0.85, 0.755], SOLAR = [0.9, 0.84, 0.74], JUNTA = [0.6, 0.5, 0.42];

/** Cajas de choque en el marco de la fachada: centro y semiejes (tools/blender/props_sitges_*.py). +Z local = hacia la playa. */
export const COLLIDERS = {
  // comunidor, nave, lado norte, abside (2), campanario, portico y anexo del mar
  sg_esglesia: [
    { c: [-10.15, 12.1, -3.58], h: [2.85, 12.75, 3.58] }, { c: [2.85, 8.8, -16.5], h: [10.15, 9.4, 16.5] }, { c: [-10.2, 8, -19.1], h: [2.95, 8.6, 11.95] }, { c: [-1.45, 8.4, -35.1], h: [5.2, 9, 2.1] },
    { c: [-1.45, 8.4, -38.3], h: [2.8, 9, 1.1] }, { c: [8.65, 20, -4.35], h: [4.35, 21, 4.35] }, { c: [-1.65, 3.85, 1.95], h: [3.5, 4.45, 1.97] }, { c: [15.9, 5.3, -16.6], h: [2.95, 5.9, 16.4] },
  ],
  // deja abierto el Raco de la Calma, con su arco (dos pilares y dintel)
  sg_maricel: [
    { c: [2.95, 10, -47.65], h: [4.65, 13, 3.15] }, { c: [3.7, 7, -54.3], h: [3.9, 11, 3.5] }, { c: [5.1, 5, -61.9], h: [3.1, 8.5, 4.1] }, { c: [-8.1, 2, -49.25], h: [3.95, 9, 4.75] },
    { c: [-2.2, 5, -50.2], h: [2, 8, 4.8] }, { c: [-8.1, 0, -58], h: [3.95, 7, 4] }, { c: [-1.1, 3, -59.5], h: [3.1, 8, 4.5] }, { c: [-7.5, -1.6, -68.95], h: [4.55, 5.6, 7.15] },
    { c: [0.2, 0.2, -69.9], h: [3.2, 7.4, 6.2] }, { c: [8.3, 1, -71.05], h: [4.95, 8, 5.05] }, { c: [17.9, 4, -50.9], h: [3.5, 11.5, 3.5], ry: 0.1745 }, { c: [22.21, 1, -51.82], h: [1.25, 8.5, 3.3], ry: 0.1745 },
    { c: [17.8, 2, -57.3], h: [4.25, 10, 4.1] }, { c: [18.35, 2, -64.2], h: [3.9, 9.5, 2.8] }, { c: [17.8, 1.5, -70.2], h: [4.65, 8.7, 3.2] }, { c: [17.7, -1, -74.75], h: [4.4, 6.2, 1.4] },
    { c: [8.55, 2.25, -59.7], h: [0.35, 2.35, 1.5] }, { c: [13.25, 2.25, -59.7], h: [0.35, 2.35, 1.5] }, { c: [10.9, 6.6, -59.7], h: [2.7, 2, 1.5] }, { c: [23.4, -3, -47.45], h: [0.3, 4.1, 1.55] },
  ],
  // en el marco de la ermita: centro de la nave, umbral de la puerta
  sg_ermita: [
    { c: [0, 1.5, 4.78], h: [4.6, 4.5, 0.32] }, { c: [0, 7.3, 4.75], h: [2.2, 1.3, 0.25] }, { c: [0, 1.9, -0.2], h: [4.25, 4.9, 4.8] }, { c: [2.2, 2.4, -6.9], h: [3.3, 5.4, 2.5] },
    { c: [-5.9, 0.35, -4.3], h: [1.7, 3.35, 3.1] }, { c: [0.9, 9.35, -3.3], h: [1.2, 4.2, 1.2] }, { c: [-10.93, 0.3, 4.32], h: [6.53, 3.3, 0.24] }, { c: [10.93, 0.3, 4.32], h: [6.53, 3.3, 0.24] },
    { c: [-17.22, 0.3, 1.5], h: [0.24, 3.3, 3] }, { c: [17.22, 0.3, 1.5], h: [0.24, 3.3, 3] },
  ],
};

/** Vertice i de la linea quebrada `pts` desplazada d metros a la derecha de su marcha, cortando a inglete en los quiebros. */
function inglete(pts, i, d) {
  const dir = (k) => { const [a, b] = pts[k], u = pts[k + 1][0] - a, v = pts[k + 1][1] - b, n = Math.hypot(u, v); return [-v / n, u / n]; }, a = dir(Math.max(0, i - 1)), b = dir(Math.min(pts.length - 2, i)), x = a[0] + b[0], z = a[1] + b[1], k = 2 / (x * x + z * z);
  return [pts[i][0] + x * k * d, pts[i][1] + z * k * d];
}

export function punta(ctx, { field, solids, edif, put, take, ground }) {
  const T = ctx.track, P = T.PUNTA, { F, x0, x1, z1, stair: e, church: C } = P, r = rng(1882), RY = -Math.PI / 2;
  const G = edif.chunk(300, 30).frame(0, 0, 0, 0), M = TILE[L.masonry], q = {}, lat = (x, z) => T.project(x, z, q).lat;
  /** Marco de la fachada -> mundo. */
  const W = (lx, lz) => [C.x - lz, C.z + lx];
  for (const [x, z, rad] of [[300, 40, 46], [268, 30, 24], [340, 40, 26], [330, 22, 13], [248, 50, 12], [232, 50, 9]]) take(x, z, rad);
  // ---- modelos que comparten origen
  for (const k of ['sg_esglesia', 'sg_maricel', 'sg_escala']) {
    field.add(k, C.x, F, C.z, { ry: RY, cell: 'punta:' + k });
    for (const { c, h, ry = 0 } of COLLIDERS[k] ?? []) { const [x, z] = W(c[0], c[2]); solids.box(x, F + c[1], z, h[0], h[1], h[2], RY + ry, 'static', k); }
  }
  // ---- escalinata: por debajo de los peldaños, una rampa lisa
  const LS = e.x1 - e.x0; solids.ramp(e.x0 - 0.3, e.y - 0.04, (e.z0 + e.z1) / 2, Math.PI / 2, LS + 1.4, e.z1 - e.z0, (t) => Math.max(0, Math.min(1, (t * (LS + 1.4) - 0.3) / LS)) * (F - e.y));
  for (const z of [e.z0 - 0.3, e.z1 + 0.3]) for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; solids.box(e.x0 + t * LS, e.y + t * (F - e.y) - 0.6, z, LS / 12 + 0.05, 1.75, 0.3, 0, 'static', 'baranda'); }

  // ---- muros de mamposteria con antepecho
  const wall = (ax, az, bx, bz, lo, hi, t = 1.4, top = 0.95) => {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), a = Math.atan2(-dz, dx), g = edif.chunk((ax + bx) / 2, (az + bz) / 2).frame((ax + bx) / 2, 0, (az + bz) / 2, a), n = Math.max(1, Math.round(len / 9)), w = len / n, mid = lo + (hi - lo) * 0.52;
    // paños con el aparejo a dos escalas y desplazado, para que la piedra no se repita; un contrafuerte cada dos paños
    for (let i = 0; i < n; i++) for (const [a, b, m] of [[lo, mid, 2.7], [mid, hi, 2]]) {
      const x0 = -len / 2 + i * w, k = 0.9 + 0.13 * r(), col = PIEDRA.map((v, c) => Math.min(1, v * k * (c === 2 ? 0.94 + 0.08 * r() : 1))), U = r() * 9, V = r() * 9, uv = [[U, V], [U + w / m, V], [U + w / m, V + (b - a) / m], [U, V + (b - a) / m]], ao = a === lo ? [0.66, 0.66, 0.95, 0.95] : [0.95, 0.95, 1, 1];
      g.quad([x0 + w, a, -t / 2], [x0, a, -t / 2], [x0, b, -t / 2], [x0 + w, b, -t / 2], L.masonry, m, col, { uv, ao }); g.quad([x0, a, t / 2], [x0 + w, a, t / 2], [x0 + w, b, t / 2], [x0, b, t / 2], L.masonry, m, col, { uv, ao });
      if (i === 0) g.quad([x0, a, -t / 2], [x0, a, t / 2], [x0, b, t / 2], [x0, b, -t / 2], L.masonry, m, col); if (i === n - 1) g.quad([x0 + w, a, t / 2], [x0 + w, a, -t / 2], [x0 + w, b, -t / 2], [x0 + w, b, t / 2], L.masonry, m, col);
      if (i && i % 2 === 0 && a === lo) { g.box(x0, (lo + hi - 1.6) / 2, -t / 2 - 0.2, 1.5, hi - 1.6 - lo, 0.5, L.masonry, 2.1, PIEDRA.map((v) => v * 0.9), 'xXz', 0.7); g.quad([x0 + 0.75, hi - 1.6, -t / 2 - 0.45], [x0 - 0.75, hi - 1.6, -t / 2 - 0.45], [x0 - 0.75, hi - 1, -t / 2], [x0 + 0.75, hi - 1, -t / 2], L.concrete, 2.5, [0.86, 0.79, 0.68]); }
    }
    g.box(0, (Math.max(lo, 0.4) + lo + 2.4) / 2, -t / 2 - 0.12, len + 0.3, 2.4, 0.5, L.masonry, M, [0.8, 0.72, 0.6], 'xXzY', 0.6); g.box(0, hi - 0.45, -t / 2 - 0.05, len + 0.1, 0.22, 0.3, L.concrete, 2.5, [0.86, 0.79, 0.68], 'xXzZYy');
    g.box(0, hi + top / 2, -t / 2 + 0.25, len, top, 0.5, L.masonry, M, PIEDRA, 'xXzZ', 0.9); g.box(0, hi + top + 0.05, -t / 2 + 0.25, len + 0.1, 0.12, 0.66, L.concrete, 2.5, [0.86, 0.79, 0.68], 'xXzZYy');
    g.quad([-len / 2, hi + 0.02, t / 2], [len / 2, hi + 0.02, t / 2], [len / 2, hi + 0.02, 0.5 - t / 2], [-len / 2, hi + 0.02, 0.5 - t / 2], L.concrete, 2.5, SOLAR); // coronacion, hasta el antepecho
    const o = 0.25 - t / 2; solids.box((ax + bx) / 2, (lo + hi) / 2, (az + bz) / 2, len / 2, (hi - lo) / 2, t / 2, a, 'static', 'muralla'); // el choque del antepecho es el de la piedra que se ve
    solids.box((ax + bx) / 2 + Math.sin(a) * o, hi + top / 2, (az + bz) / 2 + Math.cos(a) * o, len / 2, top / 2, 0.33, a, 'static', 'muralla');
  };
  // la cara con antepecho es la -Z local del tramo: se recorren con el exterior a la izquierda
  const zN = (() => { let z = 27; while (z > -4 && T.terraceAt(x0 + 2, z - 1, T.project(x0 + 2, z - 1, q)) > 0) z -= 1; return z - 1; })();
  wall(x0 + 0.6, z1 + 0.1, x0 + 0.6, e.z1 + 0.6, -1, F); wall(x0 + 0.6, e.z0 - 0.6, x0 + 0.6, zN, -1, F);
  wall(325, z1 - 0.6, x0 - 0.1, z1 - 0.6, 2, F); wall(316, 28.6, x1 - 0.2, 28.6, 5, F);
  // ---- pavimento: losas claras de 4 m con cintas de piedra, un dedo por encima del suelo
  const paved = (x, z) => T.terraceAt(x, z, T.project(x, z, q));
  G.frame(0, 0, 0, 0);
  for (let x = x0 + 0.3; x < x1 - 1; x += 4) {
    const a = x, b = Math.min(x + 4, x1 - 0.5), m = (a + b) / 2, s = b > 325 ? 61.6 : z1 - 0.3, y = F + 0.03; let n = 29; if (m < 313) { n = 27; while (n > -6 && Math.abs(paved(a + 0.8, n - 1) - F) < 0.05 && Math.abs(paved(b, n - 1) - F) < 0.05) n -= 1; n -= 0.6; } else if (m > 316) n = 28.4;
    for (let c = s; c > n + 0.01; c -= 4) { const d = Math.max(c - 4, n), k = 0.92 + r() * 0.12, h = y + 0.012; G.quad([a, y, c], [b, y, c], [b, y, d], [a, y, d], L.concrete, 2.5, SOLAR.map((v) => v * k)); G.quad([a, h, c], [b, h, c], [b, h, c - 0.22], [a, h, c - 0.22], L.concrete, 2.5, JUNTA); }
    G.quad([a, y + 0.014, s], [a + 0.22, y + 0.014, s], [a + 0.22, y + 0.014, n], [a, y + 0.014, n], L.concrete, 2.5, JUNTA);
  }
  // rellano al pie de la escalinata, y un peldaño hacia la arena
  { const y = e.y + 0.03, g = edif.chunk(228, 50).frame(0, 0, 0, 0); for (let x = 223.4; x < 235; x += 2.9) for (let z = 45.6; z < 55; z += 2.45) { const k = 0.9 + r() * 0.14; g.quad([x, y, z + 2.41], [x + 2.86, y, z + 2.41], [x + 2.86, y, z], [x, y, z], L.concrete, 2.5, SOLAR.map((v) => v * k)); } g.box(229.2, y - 0.62, 50.5, 11.9, 1.2, 10.1, L.concrete, 2.5, JUNTA, 'xXzZY'); }
  G.box(e.x1 + 0.12, F - 0.1, (e.z0 + e.z1) / 2, 0.56, 0.26, e.z1 - e.z0 - 0.04, L.concrete, 2.5, [0.86, 0.79, 0.68], 'xY'); // umbral entre el ultimo peldaño y el solado
  // ---- calle: adoquinado con canaleta en medio, hasta el borde de la carretera
  {
    // cada vertice va a la cota final del suelo (la calle se funde con el arcen al llegar abajo) y cada columna acaba en el asfalto
    const st = P.street, half = P.half + 0.25, N = 4, K = [0.62, 0.58, 0.54], at = (i, t, d) => { const [A, B] = [inglete(st, i, d), inglete(st, i + 1, d)]; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; }, tope = (w) => lat(w[0], w[1]) - q.hw - 0.12; let prev = null, l = 0;
    const alza = (w) => [w[0], T.heightAt(w[0], w[1]) + 0.05 + 0.07 * Math.min(1, Math.max(0, tope(w)) / 2.5), w[1]];
    for (let i = 0; i < st.length - 1; i++) {
      const n = Math.hypot(st[i + 1][0] - st[i][0], st[i + 1][1] - st[i][1]), k = Math.ceil(n / 1.6);
      for (let j = i ? 1 : 0; j <= k; j++) {
        const row = Array.from({ length: N + 1 }, (_, c) => {
          const d = half * (2 * c / N - 1), w = at(i, j / k, d); if (tope(w) >= 0) return { p: alza(w) }; if (!prev || prev[c].fin) return { p: prev?.[c].p ?? alza(w), fin: true };
          let a = [prev[c].p[0], prev[c].p[2]], b = w; for (let m = 0; m < 9; m++) { const h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (tope(h) >= 0) a = h; else b = h; } return { p: alza(a), fin: true };
        }), v0 = l / 1.8, v1 = (l += j ? n / k : 0) / 1.8;
        if (prev) for (let c = 0; c < N; c++) { if (prev[c].fin && prev[c + 1].fin) continue; const u0 = Math.abs(2 * c / N - 1) * half / 1.8, u1 = Math.abs(2 * (c + 1) / N - 1) * half / 1.8; G.quad(prev[c + 1].p, row[c + 1].p, row[c].p, prev[c].p, L.masonry, M, K, { uv: [[u1, v0], [u1, v1], [u0, v1], [u0, v0]] }); }
        prev = row;
      }
    }
  }
  // ---- pretil ataluzado del lado de la carretera: cierra el desnivel entre la ultima casa y la calle
  {
    const m = 652.4, h0 = T.sample(m, 21.6, {}), st = P.street, D = P.half + 0.3, B = [0.4, 1.55], ST = [0.86, 0.79, 0.68]; let h1 = 21.6; while (true) { const w = T.sample(m, h1 + 0.1, {}); if (T.streetAt(w.x, w.z).d < D || h1 > 34) break; h1 += 0.1; }
    const c = T.sample(m, h1, {}), camino = [[h0.x, h0.z], [c.x, c.z]];
    for (let i = 0; i < st.length - 1; i++) { const a = inglete(st, i, -D), b = inglete(st, i + 1, -D); if (b[0] <= c.x + 0.4) continue; let t = 1; while (t > 0 && lat(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < q.hw + 1.6) t -= 0.02; if (t > 0) camino.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); if (t < 1) break; }
    { const y = F + 0.02, a = T.sample(m, h1 + 1.5, {}), b = T.sample(m - 9, h1 + 1.5, {}), d = T.sample(m - 9, 20, {}); G.quad([b.x, y, b.z], [a.x, y, a.z], [h0.x, y, h0.z], [d.x, y, d.z], L.concrete, 2.5, SOLAR); } // solado del rincon, bajo las losas y el adoquin
    let u = 0; for (let i = 0; i < camino.length - 1; i++) {
      const [ax, az] = camino[i], [bx, bz] = camino[i + 1], n = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(n / 1.7)), ang = Math.atan2(-(bz - az), bx - ax);
      const X = (t, d, y) => { const v = inglete(camino, i, -d), w = inglete(camino, i + 1, -d); return [v[0] + (w[0] - v[0]) * t, y, v[1] + (w[1] - v[1]) * t]; };
      const alt = (t) => { const w = X(t, -0.6, 0); return T.streetY(T.streetAt(w[0], w[2]).l); }, pie = (t) => { const w = X(t, B[1] + 0.3, 0); T.project(w[0], w[2], q); return q.y - 0.35; };
      for (let j = 0; j < k; j++) {
        const t0 = j / k, t1 = (j + 1) / k, y0 = alt(t0), y1 = alt(t1), p0 = pie(t0), p1 = pie(t1), w = n / k, cor = 0.9, s = 1 / 2.2, U = [u * s, (u + w) * s], g = G, kk = 0.94 + 0.1 * r(), col = PIEDRA.map((v) => v * kk), C1 = [y0 + cor, y1 + cor];
        g.quad(X(t0, 0, y0 - 0.3), X(t1, 0, y1 - 0.3), X(t1, 0, C1[1]), X(t0, 0, C1[0]), L.masonry, M, col, { uv: [[U[0], 0], [U[1], 0], [U[1], 0.55], [U[0], 0.55]], ao: [0.75, 0.75, 1, 1] });
        g.quad(X(t1, B[0], y1), X(t0, B[0], y0), X(t0, B[0], C1[0]), X(t1, B[0], C1[1]), L.masonry, M, col, { uv: [[U[1], 3], [U[0], 3], [U[0], 3.4], [U[1], 3.4]] });
        g.quad(X(t1, B[1], p1), X(t0, B[1], p0), X(t0, B[0], y0), X(t1, B[0], y1), L.masonry, M, col, { uv: [[U[1], 3 - (y1 - p1) * s], [U[0], 3 - (y0 - p0) * s], [U[0], 3], [U[1], 3]], ao: [0.62, 0.62, 1, 1] });
        const a0 = -0.07, a1 = B[0] + 0.07, h = 0.13; // albardilla
        g.quad(X(t0, a0, C1[0] + h), X(t1, a0, C1[1] + h), X(t1, a1, C1[1] + h), X(t0, a1, C1[0] + h), L.concrete, 2.5, ST); g.quad(X(t0, a0, C1[0]), X(t1, a0, C1[1]), X(t1, a0, C1[1] + h), X(t0, a0, C1[0] + h), L.concrete, 2.5, ST); g.quad(X(t1, a1, C1[1]), X(t0, a1, C1[0]), X(t0, a1, C1[0] + h), X(t1, a1, C1[1] + h), L.concrete, 2.5, ST);
        if (i === camino.length - 2 && j === k - 1) { g.quad(X(1, 0, p1), X(1, B[1], p1), X(1, B[0], y1), X(1, 0, y1), L.masonry, M, col); g.quad(X(1, 0, y1), X(1, B[0], y1), X(1, B[0], C1[1]), X(1, 0, C1[1]), L.masonry, M, col); g.quad(X(1, a0, C1[1]), X(1, a1, C1[1]), X(1, a1, C1[1] + h), X(1, a0, C1[1] + h), L.concrete, 2.5, ST); }
        const tm = (t0 + t1) / 2, ym = (y0 + y1) / 2, pm = Math.min(p0, p1) - 0.5, a = X(tm, B[1] / 2, 0), b = X(tm, B[0] / 2, 0), al = Math.hypot(X(t1, B[1] / 2, 0)[0] - X(t0, B[1] / 2, 0)[0], X(t1, B[1] / 2, 0)[2] - X(t0, B[1] / 2, 0)[2]) / 2 + 0.03;
        if (ym - 0.25 > pm) solids.box(a[0], (pm + ym - 0.25) / 2, a[2], al, (ym - 0.25 - pm) / 2, B[1] / 2, ang, 'static', 'muralla'); solids.box(b[0], ym + 0.35, b[2], w / 2 + 0.03, 0.7, B[0] / 2 + 0.04, ang, 'static', 'muralla');
        u += w;
      }
    }
  }
  // ---- acera delante de las casas nuevas, del final del paseo a la boca de la calle
  {
    const a = 616.4, b = 676, w = 2.48, g = edif.chunk(305, -4).frame(0, 0, 0, 0), fin = (s) => { if (s < 652.7) return P.row(s) + 0.25; let l = q.hw + 0.2; for (; l < 24; l += 0.25) { const v = T.sample(s, l, {}), k = T.streetAt(v.x, v.z); if (k.d < P.half + 1.5) break; } return l; };
    const at = (s, l) => { const v = T.sample(s, l, {}); T.project(v.x, v.z, q); return [v.x, Math.max(q.y, T.heightAt(v.x, v.z)) + 0.03, v.z]; };
    for (let s = a, f; s < b; s = f) {
      const e = f = s < 652.6 ? Math.min(652.65, s + w) : Math.min(b, s + w), h = T.sample(s, 0, {}).hw + 0.1, L0 = fin(s + 0.06), L1 = fin(e - 0.06); if (s < 652 && s % 7.44 < w) { const v = T.sample(s, h + 2.6, {}); take(v.x, v.z, 3.2); } else if (s >= 652) for (let l = h + 2; l < L0; l += 4) { const v = T.sample(s, l, {}); take(v.x, v.z, 2.6); }
      for (let l = h, k = 0; l < Math.max(L0, L1) - 0.05; l += w, k++) { const c = [Math.min(l, L0), Math.min(l + w - 0.04, L0), Math.min(l + w - 0.04, L1), Math.min(l, L1)], z = 0.9 + r() * 0.14; const V = [at(s, c[1]), at(e - 0.04, c[2]), at(e - 0.04, c[3]), at(s, c[0])]; if (c[1] - c[0] < 0.05) V.push(V.shift()); /* triangulo: la normal sale de las aristas de la primera esquina */ g.quad(...V, L.concrete, 2.5, SOLAR.map((v) => v * z)); }
      const B = (s, l, d) => { const v = at(s, l); v[1] += d; return v; }, BO = [0.86, 0.8, 0.72]; g.quad(B(s, h + 0.05, 0.045), B(e, h + 0.05, 0.045), B(e, h - 0.42, 0.045), B(s, h - 0.42, 0.045), L.concrete, 2.5, BO); g.quad(B(s, h - 0.42, 0.045), B(e, h - 0.42, 0.045), B(e, h - 0.45, -0.05), B(s, h - 0.45, -0.05), L.concrete, 2.5, BO); // bordillo rebajado
    }
  }
  // ---- casas de la carretera: cierran la calle por detras y tapan el desnivel
  {
    let s = 598.5, n = 0; const FACH = ['#f7f3ea', '#f3e3c2', '#fbf8f1', '#efc9a4', '#f6f1e6', '#f2d9a8', '#f8f5ee'], ZOC = ['#2f64a0', null, '#8a8f86', '#b98a4a', null];
    while (s < 652) {
      const nb = [3, 2, 3, 2, 2, 3][n % 6], w = nb * 3.6, m = s + w / 2, p = T.sample(m, P.row(m), {}), floors = [4, 3, 4, 4, 3, 4][n % 6], y = T.sample(m, 0, {}).y + 0.14, c = T.sample(m, 0, {});
      edif.make({ x: p.x, z: p.z, ry: Math.atan2(-c.rx, -c.rz), nb, nd: 3, floors, style: 'pueblo', y, wall: FACH[n % 7], seed: 5100 + n * 17, roof: n % 3 === 1 ? 'azotea' : 'teja', socle: ZOC[n % 5] });
      const o = T.sample(m, P.row(m) + 5.4, {}); take(o.x, o.z, 7.5); edif.chunk(o.x, o.z).frame(o.x, y, o.z, Math.atan2(-c.rx, -c.rz)).box(0, -0.35, 0, w + 0.03, 0.74, 10.83, L.concrete, 2.5, [0.62, 0.57, 0.5], 'xXzZ'); /* cimiento */ s += w + 0.02; n++;
    }
  }
  // ---- mobiliario de la plaza
  const on = (k, x, z, o = {}) => put(k, x, z, { y: F + 0.03, rad: 0, ...o });
  for (const [x, z] of [[264.6, 57.4], [264.6, 60.8]]) { on('sg_cano', x, z, { ry: RY }); solids.box(x, F + 0.6, z, 0.6, 0.6, 1.2, RY, 'static', 'sg_cano'); }
  for (const [x, z] of [[264.3, 19.5], [264.3, 61.4], [292, 61.8], [316, 61.6]]) on('sg_fanal', x, z, { ry: RY });
  on('sg_monument', 288, 23.4, { ry: Math.PI }); solids.box(288, F + 1.5, 23.4, 1.4, 1.6, 1.4, 0, 'static', 'sg_monument');
  for (const [k, x, z, s] of [['palm_b', 265.6, 8.4, 1.15], ['palm_a', 271.5, 6.6, 1.05], ['palm_b', 283.5, 24.4, 1.1], ['palm_a', 293, 24.2, 1]]) on(k, x, z, { ry: r() * 6, s });
  for (const [x, z, a] of [[264.2, 33, RY], [264.2, 14, RY], [300, 62, 0], [308, 62, 0]]) on('bench', x, z, { ry: a });
  for (const [x, z] of [[285.4, 25.6], [290.8, 25.6], [274.6, 60.4]]) on('planter', x, z, { ry: r() * 6 });
  for (const [x, z] of [[281, 25.4], [296, 25.4], [287, 25.8]]) { on('oleander', x, z, { ry: r() * 6, s: 0.8, soft: true }); }
  // jardin en el talud, entre la calle y el muro de Maricel
  for (let i = 0; i < 26; i++) { const x = 324 + r() * 19, z = 12 + r() * 15, k = T.streetAt(x, z), v = r(); if (k.n || k.d < P.half + 1.4 || z > 27.4 || lat(x, z) < q.hw + 2.5) continue; const y = T.heightAt(x, z) - 0.06; field.add(v < 0.45 ? 'oleander' : v < 0.85 ? 'agave' : 'agave_flor', x, y, z, { ry: r() * 6, s: 0.75 + r() * 0.45 }); }
  solids.box(250, 1.2, 59.7, 12.7, 2.9, 5, 0, 'static', 'roca'); // bloques al pie de la escalinata (terrain/rocks.js)
  // sirena al pie del Baluard y agaves entre las rocas
  { const x = 252, z = 36, y = ground(x, z); put('sg_sirena', x, z, { y: y - 0.05, ry: RY, rad: 2 }); solids.cyl(x, y - 0.2, z, 1.0, 1.8, 'sg_sirena'); }
  for (const [x, z, s] of [[258.6, 44.6, 1.5], [257.4, 42.6, 1.2], [259.4, 41, 1.3], [259.8, 8, 1.2], [260, 12, 1]]) field.add('agave', x, ground(x, z) - 0.05, z, { ry: r() * 6, s });
  for (const [x, z, s] of [[255.6, 43.9, 1], [259.7, 38.2, 1.1], [250.2, 44.7, 0.85]]) field.add('agave_flor', x, ground(x, z) - 0.05, z, { ry: r() * 6, s });
  for (const [x, z] of [[260, 45], [259.6, 24], [260, 17]]) field.add('oleander', x, ground(x, z) - 0.08, z, { ry: r() * 6, s: 0.9 });
}

const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const BLANCOS = ['#f7f4ec', '#fbf9f3', '#f4efe2', '#f9f6ee', '#f6f1e5'].map(lin), COLORES = ['#efd9a8', '#e9bfa0', '#f0dcb8', '#dfe6e2'].map(lin), POSTIGOS = ['#2f64a0', '#3c7d6b', '#5d7f96', '#7a5236', '#e6e0d2', '#4a6a4a'].map(lin);

/** Nucleo antiguo: hileras de casas blancas que suben por detras del paseo. Volumenes con huecos pintados: se ven de lejos. */
export function nucli(ctx, { solids, edif, take, free, ground }) {
  const T = ctx.track, r = rng(1869), pick = (a) => a[Math.floor(r() * a.length)], st = TILE[L.stucco], tj = TILE[L.teja], blanco = [0.93, 0.91, 0.86], fh = 2.95; let n = 0;
  for (const [row, lat, s0, s1] of [[0, 38, 300, 664], [1, 52.5, 306, 660], [2, 68, 316, 652], [3, 84, 330, 640], [4, 101, 352, 622], [5, 119, 380, 600]]) {
    let s = s0 + r() * 4, tira = 3 + Math.floor(r() * 3);
    while (s < s1) {
      const w = 6 + r() * 4.5, d = 7.2 + r() * 2.2, m = s + w / 2, p = T.sample(m, -lat - (r() - 0.5) * 1.4, {}), c = T.sample(m, 0, {}), ry = Math.atan2(c.rx, c.rz) + (r() - 0.5) * 0.05; s += w + (--tira > 0 ? 0.05 : 3.4 + r() * 1.4); if (tira <= 0) tira = 3 + Math.floor(r() * 3);
      if (!free(p.x, p.z, 3.6) || r() < 0.04 + row * 0.03) continue; take(p.x, p.z, Math.hypot(w, d) / 2 - 1.2); n++;
      const co = Math.cos(ry), si = Math.sin(ry); let lo = 1e9, hi = -1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const h = ground(p.x + (co * a * w + si * b * d) / 2, p.z + (-si * a * w + co * b * d) / 2); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const fl = r() < 0.5 ? 2 : 3, y0 = hi + 0.05, top = fl * fh + r() * 0.5, G = edif.chunk(p.x, p.z).frame(p.x, y0, p.z, ry), wall = r() < 0.8 ? pick(BLANCOS) : pick(COLORES), post = pick(POSTIGOS), deep = y0 - lo + 1;
      G.box(0, top / 2, 0, w, top, d, L.stucco, st, wall, 'xXzZ', 0.8); G.box(0, -deep / 2, 0, w + 0.06, deep, d + 0.06, L.masonry, TILE[L.masonry], [0.9, 0.86, 0.8], 'xXzZ', 0.7);
      const hueco = (len, dep, turn) => {
        G.frame(p.x, y0, p.z, ry + turn); const nb = Math.max(1, Math.round(len / 3.1)), z = dep / 2 + 0.03;
        for (let k = 0; k < fl; k++) for (let b = 0; b < nb; b++) {
          if (r() < 0.14) continue; const x = (b - (nb - 1) / 2) * (len / nb), door = k === 0 && b === nb >> 1, hw = door ? 0.55 : 0.48, a = k * fh + (door ? 0 : k && r() < 0.4 ? 0.15 : 0.95), t = k * fh + 2.3, luz = r() < 0.16;
          G.quad([x - hw - 0.12, a, z - 0.012], [x + hw + 0.12, a, z - 0.012], [x + hw + 0.12, t + 0.12, z - 0.012], [x - hw - 0.12, t + 0.12, z - 0.012], L.stucco, st, blanco);
          if (door || r() < 0.42) G.quad([x - hw, a, z], [x + hw, a, z], [x + hw, t, z], [x - hw, t, z], L.louver, 0.6, post);
          else { G.quad([x - hw, a, z], [x + hw, a, z], [x + hw, t, z], [x - hw, t, z], L.gloss, 1, luz ? [1, 0.55, 0.2] : [0.05, 0.07, 0.09], { em: luz ? 0.9 : 0 }); for (const e of [-1, 1]) { const q = x + e * (hw + 0.27); G.quad([q - 0.24, a, z + 0.02], [q + 0.24, a, z + 0.02], [q + 0.24, t, z + 0.02], [q - 0.24, t, z + 0.02], L.louver, 0.6, post); } }
        }
      };
      hueco(w, d, 0); hueco(w, d, Math.PI); hueco(d, w, Math.PI / 2); hueco(d, w, -Math.PI / 2); G.frame(p.x, y0, p.z, ry);
      if (r() < 0.55) { // dos aguas
        const e = d / 2 + 0.35, x1 = w / 2 + 0.12, rise = d * 0.21, U = (2 * x1) / tj, V = Math.hypot(e, rise) / tj, uv = [[0, 0], [U, 0], [U, V], [0, V]], y = top + 0.02, ter = [1, 0.95, 0.9].map((v) => v * (0.88 + r() * 0.12));
        G.quad([-x1, y, e], [x1, y, e], [x1, y + rise, 0], [-x1, y + rise, 0], L.teja, tj, ter, { uv }); G.quad([x1, y, -e], [-x1, y, -e], [-x1, y + rise, 0], [x1, y + rise, 0], L.teja, tj, ter, { uv });
        G.tri([w / 2, top, d / 2], [w / 2, top, -d / 2], [w / 2, y + rise - 0.08, 0], L.stucco, st, wall); G.tri([-w / 2, top, -d / 2], [-w / 2, top, d / 2], [-w / 2, y + rise - 0.08, 0], L.stucco, st, wall); G.quad([-x1, y, -e], [x1, y, -e], [x1, y, e], [-x1, y, e], L.stucco, st, blanco);
        if (r() < 0.5) G.box((r() - 0.5) * w * 0.6, top + rise + 0.2, -d * 0.12, 0.6, 1.4, 0.6, L.stucco, st, blanco);
      } else { // azotea con peto y caseton
        G.quad([-w / 2, top, d / 2], [w / 2, top, d / 2], [w / 2, top, -d / 2], [-w / 2, top, -d / 2], L.tilefloor, 1.2, [0.85, 0.78, 0.7]); for (const e of [-1, 1]) { G.box(0, top + 0.4, e * (d / 2 - 0.1), w, 0.9, 0.2, L.stucco, st, wall, 'xXzZY'); G.box(e * (w / 2 - 0.1), top + 0.4, 0, 0.2, 0.9, d - 0.4, L.stucco, st, wall, 'xXY'); }
        if (r() < 0.6) G.box((r() - 0.5) * w * 0.4, top + 1.15, -d * 0.2, 2.6, 2.3, 2.6, L.stucco, st, wall);
      }
      solids.box(p.x, y0 + (top - deep) / 2, p.z, w / 2, (top + deep) / 2, d / 2, ry, 'static');
    }
  }
  return n;
}
